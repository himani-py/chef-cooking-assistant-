"use client";
import { useEffect, useRef, useState } from 'react';

interface VoiceInputProps {
  onResult: (finalTranscript: string) => void;
  listening: boolean;
  setListening: (v: boolean) => void;
  placeholder?: string;
  allowTextFallback?: boolean;
  isSpeaking?: boolean;
}

export function VoiceInput({
  onResult,
  listening,
  setListening,
  placeholder = 'Speak or type...',
  allowTextFallback = true,
  isSpeaking = false,
}: VoiceInputProps) {
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const isStartingRef = useRef<boolean>(false);
  const isRunningRef = useRef<boolean>(false);
  const isSpeakingRef = useRef<boolean>(isSpeaking);
  const [support, setSupport] = useState<boolean>(true);
  const [tempTranscript, setTempTranscript] = useState('');

  // Keep isSpeakingRef in sync with isSpeaking prop
  useEffect(() => {
    isSpeakingRef.current = isSpeaking;
  }, [isSpeaking]);

  useEffect(() => {
    const SpeechRec: typeof SpeechRecognition | undefined =
      (window as unknown as { SpeechRecognition?: typeof SpeechRecognition; webkitSpeechRecognition?: typeof SpeechRecognition }).SpeechRecognition ||
      (window as unknown as { SpeechRecognition?: typeof SpeechRecognition; webkitSpeechRecognition?: typeof SpeechRecognition }).webkitSpeechRecognition;
    if (!SpeechRec) {
      // Defer setState via microtask to avoid synchronous effect warning
      queueMicrotask(() => setSupport(false));
      return;
    }
    const recognition: SpeechRecognition = new SpeechRec();
  // Use continuous mode so we can capture wake phrase and follow-up commands hands-free
  recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    (recognition as any).onstart = () => {
      isRunningRef.current = true;
      isStartingRef.current = false;
    };

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      // Don't process results if the assistant is speaking (use ref to get current value)
      if (isSpeakingRef.current) {
        console.log('[VoiceInput] Ignoring recognition result - assistant is speaking (via ref)');
        return;
      }
      
      // Double-check with speechSynthesis API as well
      if (typeof window !== 'undefined' && window.speechSynthesis && window.speechSynthesis.speaking) {
        console.log('[VoiceInput] Ignoring recognition result - speech synthesis is speaking');
        return;
      }
      
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          console.log('[VoiceInput] Final transcript:', transcript.trim());
          onResult(transcript.trim());
          setTempTranscript('');
        } else {
          interim += transcript;
        }
      }
      setTempTranscript(interim);
    };

    recognition.onend = () => {
      isStartingRef.current = false;
      isRunningRef.current = false;
      // Only restart if we're explicitly in listening mode
      // Check the listening prop, not a stale closure
      setTimeout(() => {
        // Double-check: only restart if still supposed to be listening
        const shouldRestart = recognitionRef.current && !isStartingRef.current && !isRunningRef.current;
        if (shouldRestart) {
          // Access listening state through a check - we'll rely on the useEffect to handle state changes
          // Don't auto-restart here to avoid picking up assistant's voice
          console.log('[VoiceInput] Recognition ended, waiting for explicit restart');
        }
      }, 100);
    };

    recognitionRef.current = recognition;
  }, [onResult, setListening]);

  useEffect(() => {
    const recognition = recognitionRef.current;
    if (!recognition) return;

    if (listening) {
      // Only start if not already in the process of starting or running
      if (!isStartingRef.current && !isRunningRef.current) {
        try {
          console.log('[VoiceInput] Starting recognition');
          isStartingRef.current = true;
          recognition.start();
        } catch (e) {
          isStartingRef.current = false;
          // Already started or other error - ignore
          const err = e as Error;
          if (!err.message?.includes('already started')) {
            console.warn('Recognition start error:', err);
          }
        }
      }
    } else {
      // Stop recognition immediately when listening is false
      console.log('[VoiceInput] Stopping recognition');
      isStartingRef.current = false;
      isRunningRef.current = false;
      try {
        recognition.stop();
      } catch (e) {
        // Ignore errors when stopping
      }
    }
  }, [listening]);

  return (
    <div className="flex flex-col gap-2 w-full">
      {support ? (
        <div className="text-xs text-zinc-500">{listening ? 'Listening…' : 'Mic Idle'}</div>
      ) : (
        <div className="text-xs text-red-600">Voice API unavailable. Use text input.</div>
      )}
      {allowTextFallback && (
        <input
          type="text"
          aria-label="Text input fallback"
            className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          placeholder={placeholder}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              const value = (event.target as HTMLInputElement).value.trim();
              if (value) {
                onResult(value);
                (event.target as HTMLInputElement).value = '';
              }
            }
          }}
        />
      )}
      <button
        type="button"
        aria-label={listening ? 'Stop listening' : 'Start listening'}
        onClick={() => setListening(!listening)}
        className={`fixed bottom-4 sm:bottom-6 right-4 sm:right-6 h-14 w-14 sm:h-16 sm:w-16 rounded-full shadow-lg flex items-center justify-center transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-400 ${
          listening ? 'bg-red-600 hover:bg-red-700' : 'bg-indigo-600 hover:bg-indigo-700'
        } text-white text-sm sm:text-base`}
      >
        {listening ? 'Stop' : 'Mic'}
      </button>
      {tempTranscript && (
        <div className="text-xs italic text-zinc-500" aria-live="polite">{tempTranscript}</div>
      )}
    </div>
  );
}
