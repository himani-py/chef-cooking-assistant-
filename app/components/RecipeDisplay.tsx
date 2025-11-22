"use client";
import { Recipe, Step } from './types';
import { Timer } from './Timer';
import { VoiceBubble } from './VoiceOutput';
// No local state currently required.
import { motion, AnimatePresence } from 'framer-motion';

interface RecipeDisplayProps {
  recipe: Recipe;
  currentStepIndex: number;
  onNext: () => void;
  onRepeat: () => void;
  voiceEnabled?: boolean;
  speaking?: boolean;
  paused?: boolean;
  resetSignal?: number;
  onTimerComplete?: (stepIndex: number) => void;
}

function parseSeconds(time: string | number): number {
  if (typeof time === 'number') return time;
  if (!time) return 0;
  const match = time.match(/(\d+)\s*(second|seconds|min|minute|minutes)/i);
  if (!match) return 0;
  const value = parseInt(match[1], 10);
  const unit = match[2].toLowerCase();
  if (unit.startsWith('min')) return value * 60;
  return value;
}

export function RecipeDisplay({
  recipe,
  currentStepIndex,
  onNext,
  onRepeat,
  voiceEnabled = true,
  speaking = false,
  paused = false,
  resetSignal = 0,
  onTimerComplete,
}: RecipeDisplayProps) {
  console.log('RecipeDisplay rendered with recipe:', recipe?.dish, 'ingredients:', recipe?.ingredients?.length, 'steps:', recipe?.steps?.length, 'currentStepIndex:', currentStepIndex);
  // Ingredients remain visible for now; remove unused state to satisfy linter.

  const step: Step | undefined = recipe.steps[currentStepIndex];
  const seconds = step ? parseSeconds(step.time) : 0;

  return (
    <div className="flex flex-col w-full gap-6">
      <section>
        <h2 className="text-base sm:text-lg font-semibold mb-2">Ingredients</h2>
        <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          <AnimatePresence initial={false}>
            {recipe.ingredients.map((ing, i) => (
              <motion.div
                key={ing.name + i}
                layout
                initial={{ opacity: 0, y: 12, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -12, scale: 0.9 }}
                transition={{ duration: 0.3 }}
                className="rounded-lg border border-zinc-200 bg-white p-3 text-xs shadow-sm"
              >
                <div className="font-medium">{ing.name}</div>
                <div className="text-zinc-600">{ing.quantity}</div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </section>

      <section>
        <h2 className="text-base sm:text-lg font-semibold mb-2">Steps</h2>
        <div className="flex flex-col gap-3 max-h-[38vh] overflow-y-auto pr-1">
          <AnimatePresence mode="popLayout">
            {recipe.steps.map((s, i) => (
              <motion.div
                key={s.task + i}
                layout
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 16 }}
                transition={{ duration: 0.25 }}
                className={`rounded-lg border p-3 text-sm ${
                  i === currentStepIndex
                    ? 'border-indigo-500 bg-indigo-50 shadow-sm'
                    : 'border-zinc-200 bg-white'
                }`}
              >
                <div className="font-medium">Step {i + 1}</div>
                <div>{s.task}</div>
                {s.time ? (
                  <div className="text-xs text-zinc-500">Time: {s.time}</div>
                ) : null}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </section>

      {step && seconds > 0 && (
        <div>
          <Timer
            seconds={seconds}
            paused={paused}
            resetSignal={resetSignal}
            onComplete={() => onTimerComplete?.(currentStepIndex)}
          />
        </div>
      )}

      <div className="flex gap-2 flex-wrap mt-2">
        <button
          type="button"
          onClick={onNext}
          className="px-4 py-2 rounded-md bg-indigo-600 text-white text-sm w-full sm:w-auto"
        >
          Next
        </button>
        <button
          type="button"
          onClick={onRepeat}
          className="px-4 py-2 rounded-md bg-zinc-300 text-sm w-full sm:w-auto"
        >
          Repeat
        </button>
      </div>

      <div className="mt-2 sm:mt-4">
        <VoiceBubble
          role="siri"
          text={speaking ? 'Speaking…' : voiceEnabled ? 'Awaiting command: next/repeat/pause/resume/back/help' : 'Voice disabled'}
        />
      </div>
    </div>
  );
}
