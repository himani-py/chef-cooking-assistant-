"use client";
import { useEffect, useState, useCallback, useRef } from 'react';
import { useVoiceOutput, VoiceBubble } from './components/VoiceOutput';
import { VoiceInput } from './components/VoiceInput';
import { RecipeDisplay } from './components/RecipeDisplay';
import { fetchRecipe } from '../lib/gemini';
import type { Recipe, ConversationPhase, Step } from './components/types';

const TIME_REGEX = /(\d+)\s*(second|seconds|min|minute|minutes)/i;

function timeToSeconds(time: string | number): number {
  if (typeof time === 'number') return time;
  if (!time) return 0;
  const match = time.match(TIME_REGEX);
  if (!match) return 0;
  const value = parseInt(match[1], 10);
  const unit = match[2].toLowerCase();
  return unit.startsWith('min') ? value * 60 : value;
}

export default function Home() {
  const assistantName = 'Chef';
  const wakePhrase = 'hi chef';
  const listeningRef = useRef(false);
  // Mute flag to ignore any speech recognition results while assistant is speaking
  const isMutedRef = useRef(false);
  const { speak, isSpeaking } = useVoiceOutput(() => {
    // Speech queue finished: unmute and reopen mic promptly
    isMutedRef.current = false;
    setListening(true);
    listeningRef.current = true;
    console.log('[Page] All speech ended -> mic ON');
  });
  const [phase, setPhaseInternal] = useState<ConversationPhase>('wake');
  const phaseRef = useRef<ConversationPhase>('wake');
  const [activated, setActivatedInternal] = useState(false); // becomes true after wake phrase detected
  const activatedRef = useRef<boolean>(false);
  const [listeningInternal, setListeningInternal] = useState(false);
  
  const setListening = useCallback((val: boolean) => {
    setListeningInternal(val);
    listeningRef.current = val;
  }, []);
  
  const listening = listeningInternal;
  
  // Wrapper to log all phase changes
  const setPhase = useCallback((newPhase: ConversationPhase) => {
    console.log('🔄 Phase change:', phaseRef.current, '→', newPhase);
    setPhaseInternal(newPhase);
    phaseRef.current = newPhase; // keep ref in sync immediately
  }, []);

  const setActivated = useCallback((newVal: boolean) => {
    setActivatedInternal(newVal);
    activatedRef.current = newVal;
  }, []);
  const [messages, setMessages] = useState<{ role: 'siri' | 'user'; text: string }[]>([]);
  const [name, setName] = useState<string | null>(null); // used for greeting only
  const [dish, setDish] = useState<string>(''); // used to hold chosen dish
  const [recipe, setRecipeInternal] = useState<Recipe | null>(null);
  const recipeRef = useRef<Recipe | null>(null);
  const [currentStep, setCurrentStepInternal] = useState<number>(-1);
  const currentStepRef = useRef<number>(-1);
  const [error, setError] = useState<string | null>(null);
  const [timerPaused, setTimerPaused] = useState(false);
  const [timerResetSignal, setTimerResetSignal] = useState(0);

  const setRecipe = useCallback((newRecipe: Recipe | null) => {
    setRecipeInternal(newRecipe);
    recipeRef.current = newRecipe;
  }, []);

  const setCurrentStep = useCallback((newStep: number) => {
    setCurrentStepInternal(newStep);
    currentStepRef.current = newStep;
  }, []);

  // Helper to add assistant message and speak it
  const assistantSay = useCallback(
    (text: string, opts?: { flush?: boolean }) => {
      // Mute & close mic immediately before queuing speech
      if (!isMutedRef.current) {
        isMutedRef.current = true;
      }
      if (listeningRef.current) {
        setListening(false);
        listeningRef.current = false;
      }
      setMessages((m) => [...m, { role: 'siri', text }]);
      speak(text, opts);
    },
    [speak, setListening]
  );

  const userSay = useCallback((text: string) => {
    setMessages((m) => [...m, { role: 'user', text }]);
  }, []);

  const speakStep = useCallback(
    (step: Step, index: number, mode: 'normal' | 'repeat' = 'normal') => {
      const prefix = mode === 'repeat' ? `Repeating Step ${index + 1}` : `Step ${index + 1}`;
      const seconds = timeToSeconds(step.time);
      
      let message = `${prefix}: ${step.task}`;
      if (seconds > 0) {
        const durationText = typeof step.time === 'number' ? `${step.time} seconds` : step.time;
        message += `. This step should take ${durationText}. The timer has started.`;
      }
      
      assistantSay(message);
      return seconds;
    },
    [assistantSay]
  );

  // Wake word listening: auto start listening on mount
  useEffect(() => {
    queueMicrotask(() => {
      setListening(true);
      // We only want this to run once on mount.
      setMessages((m) => [...m, { role: 'siri', text: `Say "Hi Chef" to begin.` }]);
      speak(`Say "Hi Chef" to begin.`);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // keep phaseRef updated if phase changes via any other path
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const handleResult = useCallback(
    async (final: string) => {
      const currentPhase = phaseRef.current;
      const isActivated = activatedRef.current;
      console.log('handleResult called with:', final, 'Current phase(ref):', currentPhase, 'activated(ref):', isActivated);
      if (!final) return;
      // Ignore any transcripts captured while assistant is speaking
      if (isMutedRef.current) {
        console.log('[Page] Ignoring transcript during assistant speech:', final);
        return;
      }
      userSay(final);

      const normalized = final.toLowerCase();

      // Helper: fully clear current recipe context & (optionally) messages.
      const abortRecipe = (prompt: string) => {
        // Clear all recipe-related state and memory
        setRecipe(null);
        recipeRef.current = null;
        setCurrentStep(-1);
        currentStepRef.current = -1;
        setDish('');
        setTimerPaused(false);
        setTimerResetSignal((k) => k + 1);
        setError(null);
        setPhase('askDish');
        // Clear recipe memory from browser localStorage
        if (typeof window !== 'undefined') {
          localStorage.removeItem('cooking_assistant_recipe');
          localStorage.removeItem('cooking_assistant_dish');
          localStorage.removeItem('cooking_assistant_current_step');
        }
        // Hard mute & stop mic while abort prompt is spoken
        if (listeningRef.current) {
          setListening(false);
          listeningRef.current = false;
        }
        isMutedRef.current = true;
        // Clear all messages first, then add abort prompt after a small delay
        setMessages([]);
        // Use setTimeout to ensure state is cleared before speaking
        setTimeout(() => {
          setMessages([{ role: 'siri', text: prompt }]);
          // Flush any queued speech, remain muted until onAllSpeechEnd callback reopens mic
          speak(prompt, { flush: true, delayMs: 120 });
        }, 50);
      };

      // Global abort command (after activation): user wants to quit current recipe (fuzzy synonyms)
      if (isActivated && (
        normalized.includes('finished') ||
        normalized.includes('finish') ||
        normalized.includes('quit') ||
        normalized.includes('done') ||
        normalized.includes('stop') ||
        normalized.includes('end') ||
        normalized.includes('new dish')
      )) {
        abortRecipe(recipeRef.current ? 'Recipe ended. What would you like to cook next?' : 'What would you like to cook?');
        return;
      }

      // Activation phase: only listen for wake phrase until activated
      if (!isActivated) {
        if (normalized.includes(wakePhrase)) {
          setActivated(true);
          const stored = typeof window !== 'undefined' ? localStorage.getItem('cooking_assistant_name') : null;
          if (stored) {
            setName(stored);
            setPhase('askDish');
            assistantSay(`Hello ${stored}, what do you want to cook today?`);
          } else {
            setPhase('askName');
            assistantSay(`Hi I am ${assistantName} your cooking assistant what is your name`);
          }
        } else {
          console.log('Ignored pre-activation speech:', final);
        }
        return;
      }

      // Effective phase: if activated but still somehow 'wake' or 'init', treat as 'askDish'
      const effectivePhase = (currentPhase === 'wake' || currentPhase === 'init') ? 'askDish' : currentPhase;

      if (effectivePhase === 'askName') {
        const cleaned = final.split(/\s+/)[0];
        setName(cleaned);
        localStorage.setItem('cooking_assistant_name', cleaned);
        assistantSay(`Hello ${cleaned}! What do you want to cook today?`);
        setPhase('askDish');
        return;
      }

      if (effectivePhase === 'askDish') {
        setDish(final);
        assistantSay(`Let me fetch a recipe for ${final}...`);
        setPhase('fetching');
        try {
          console.log('About to fetch recipe for:', final);
          const r = await fetchRecipe(final);
          console.log('✅ Recipe fetched successfully:', JSON.stringify(r, null, 2));
          console.log('Recipe has ingredients:', r.ingredients?.length, 'steps:', r.steps?.length);
          setRecipe(r);
          console.log('Recipe state updated, moving to ingredients phase');
          setPhase('ingredients');
          assistantSay('Here are the ingredients.');
          for (const ing of r.ingredients) {
            assistantSay(`${ing.name}: ${ing.quantity}`);
          }
          setTimeout(() => {
            assistantSay('We will go step by step. Say "next" when ready.');
            setPhase('steps');
            setCurrentStep(0);
            speakStep(r.steps[0], 0);
          }, 2000 + r.ingredients.length * 1200);
        } catch (e) {
          console.error('Recipe fetch error:', e);
          const msg = e instanceof Error ? e.message : 'Failed to fetch recipe';
          setError(msg);
          // Check if it's an invalid dish name error
          if (msg.includes('INVALID_DISH_NAME') || msg.includes('400')) {
            assistantSay(`Sorry, "${final}" is not a valid dish name. Please tell me a real dish you want to cook.`);
          } else {
            assistantSay('Sorry, I could not fetch that recipe. Please try another dish.');
          }
          setPhase('askDish');
        }
        return;
      }

      if (effectivePhase === 'steps') {
        const stepRecipe = recipeRef.current;
        const stepIndex = currentStepRef.current;

        if (stepRecipe && stepIndex >= 0) {
          const cmd = normalized;
          if (cmd.includes('help')) {
            assistantSay('Commands: next, repeat, back, pause, resume, ingredients, help.');
          } else if (cmd.includes('ingredients')) {
            assistantSay('Here are the ingredients again:');
            stepRecipe.ingredients.forEach((ing) => {
              assistantSay(`${ing.name}: ${ing.quantity}`);
            });
          } else if (cmd.includes('pause')) {
            const step = stepRecipe.steps[stepIndex];
            const hasTimer = timeToSeconds(step.time) > 0;
            if (!hasTimer) {
              assistantSay('This step has no timer to pause.');
            } else if (timerPaused) {
              assistantSay('Timer is already paused.');
            } else {
              setTimerPaused(true);
              assistantSay('Timer paused. Say resume to continue.');
            }
          } else if (cmd.includes('resume')) {
            const step = stepRecipe.steps[stepIndex];
            const hasTimer = timeToSeconds(step.time) > 0;
            if (!hasTimer) {
              assistantSay('There is no timer to resume for this step.');
            } else if (!timerPaused) {
              assistantSay('Timer is already running.');
            } else {
              setTimerPaused(false);
              assistantSay('Resuming timer.');
            }
          } else if (cmd.includes('back')) {
            const prevIndex = stepIndex - 1;
            if (prevIndex >= 0) {
              setCurrentStep(prevIndex);
              setTimerPaused(false);
              setTimerResetSignal((key) => key + 1);
              speakStep(stepRecipe.steps[prevIndex], prevIndex);
            } else {
              assistantSay('Already at the first step.');
            }
          } else if (cmd.includes('repeat')) {
            setTimerPaused(false);
            setTimerResetSignal((key) => key + 1);
            speakStep(stepRecipe.steps[stepIndex], stepIndex, 'repeat');
          } else if (cmd.includes('restart')) {
            assistantSay('Restarting the recipe from the beginning.');
            setCurrentStep(0);
            setTimerPaused(false);
            setTimerResetSignal((key) => key + 1);
            speakStep(stepRecipe.steps[0], 0);
          } else if (cmd.includes('next')) {
            const nextIndex = stepIndex + 1;
            if (nextIndex < stepRecipe.steps.length) {
              setCurrentStep(nextIndex);
// ... existing code ...
              setTimerResetSignal((key) => key + 1);
            }
          }
        }
      }
    },
    [assistantSay, userSay, timerPaused, speakStep, speak, setListening]
  );

  // Auto-sync mic with speaking state (failsafe): if speaking just began ensure mic off; if speaking ended and not muted reopen
  useEffect(() => {
    if (isSpeaking) {
      if (listeningRef.current) {
        setListening(false);
        listeningRef.current = false;
        console.log('[Page] isSpeaking true -> mic forced OFF');
      }
      // Ensure muted flag is set while speaking
      if (!isMutedRef.current) isMutedRef.current = true;
    } else {
      // Speaking ended: if not muted, reopen
      if (!isMutedRef.current && !listeningRef.current) {
        setListening(true);
        listeningRef.current = true;
        console.log('[Page] isSpeaking false & not muted -> mic ON');
      }
    }
  }, [isSpeaking, setListening]);

  console.log('Page render - recipe state:', recipe ? `${recipe.dish} (${recipe.ingredients.length} ingredients, ${recipe.steps.length} steps)` : 'null', 'phase:', phase);

  return (
    <div className="min-h-screen w-full flex flex-col items-center bg-linear-to-br from-zinc-50 to-zinc-200 py-6 sm:py-10 px-3 sm:px-6 md:px-8">
      <div className="w-full max-w-xl sm:max-w-2xl md:max-w-4xl bg-white shadow-lg rounded-2xl p-4 sm:p-6 md:p-8 flex flex-col gap-3 sm:gap-4">
        <h1 className="text-2xl sm:text-3xl font-bold text-center text-zinc-800 leading-tight">🍳 {assistantName} – Your Voice Cooking Assistant</h1>
        <p className="text-xs sm:text-sm text-center text-zinc-600">
          Say <strong>&quot;{wakePhrase}&quot;</strong> to start cooking.
        </p>
        <div className="flex flex-wrap gap-2 text-xs sm:text-sm text-zinc-700">
          {name && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 shadow-sm">
              <strong className="font-medium">Name:</strong> {name}
            </span>
          )}
          {dish && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 shadow-sm">
              <strong className="font-medium">Dish:</strong> {dish}
            </span>
          )}
          {recipe && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 shadow-sm">
              <strong className="font-medium">Steps:</strong> {recipe.steps.length}
            </span>
          )}
        </div>
        <div className="flex flex-col gap-2 max-h-[36vh] sm:max-h-[40vh] overflow-y-auto pr-1">
          {messages.map((m, i) => (
            <VoiceBubble key={i} role={m.role} text={m.text.replace(/Siri/g, assistantName)} />
          ))}
          {error && <div className="text-red-600 text-sm">{error}</div>}
        </div>
        <VoiceInput
          onResult={handleResult}
          listening={listening}
          setListening={setListening}
          placeholder={phase === 'askDish' ? 'Dish name…' : 'Say "Hi Chef"…'}
          isSpeaking={isSpeaking}
        />
        {recipe && phase === 'steps' && (
          <RecipeDisplay
            recipe={recipe}
            currentStepIndex={currentStep}
            onNext={() => handleResult('next')}
            onRepeat={() => handleResult('repeat')}
            paused={timerPaused}
            resetSignal={timerResetSignal}
            onTimerComplete={(stepIndex) => {
              assistantSay(`Timer finished for step ${stepIndex + 1}. Say next when ready.`);
            }}
          />
        )}
      </div>
    </div>
  );
}
