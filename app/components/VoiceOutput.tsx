"use client";
import { useCallback, useRef, useState } from 'react';
import { motion } from 'framer-motion';

// Enhanced voice output with a simple FIFO queue so rapid successive calls (ingredients, etc.) are spoken fully.
export function useVoiceOutput(onAllSpeechEnd?: () => void) {
  const queueRef = useRef<SpeechSynthesisUtterance[]>([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const isSpeakingRef = useRef(false);

  const playNext = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setIsSpeaking(false);
      isSpeakingRef.current = false;
      onAllSpeechEnd?.();
      return;
    }

    const nextUtterance = queueRef.current.shift();

    if (nextUtterance) {
      nextUtterance.onend = () => {
        // De-reference onend to prevent memory leaks in some browsers
        nextUtterance.onend = null;
        playNext();
      };
      console.log('[VoiceOutput] Speaking:', nextUtterance.text);
      window.speechSynthesis.speak(nextUtterance);
    } else {
      // Queue is empty
      setIsSpeaking(false);
      isSpeakingRef.current = false;
      onAllSpeechEnd?.();
    }
  }, [onAllSpeechEnd]);

  const speak = useCallback((text: string, opts?: { flush?: boolean; delayMs?: number }) => {
    if (typeof window === 'undefined' || !('speechSynthesis'in window)) {
      console.warn('speechSynthesis not available');
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1;
    utterance.pitch = 1;

    const enqueue = () => {
      queueRef.current.push(utterance);
      if (!isSpeakingRef.current) {
        setIsSpeaking(true);
        isSpeakingRef.current = true;
        playNext();
      }
    };

    if (opts?.flush) {
      console.log('[VoiceOutput] Flushing queue and cancelling speech.');
      window.speechSynthesis.cancel();
      queueRef.current = [];

      // If it was speaking, the cancel will trigger onend handlers which might call playNext.
      // By setting isSpeaking to false here, we ensure the next call to playNext will start fresh.
      setIsSpeaking(false);
      isSpeakingRef.current = false;

      // A small delay helps some browsers process the cancel before the next speak call.
      setTimeout(enqueue, opts.delayMs ?? 50);
    } else {
      enqueue();
    }
  }, [playNext]);

  return { speak, isSpeaking };
}

interface VoiceBubbleProps {
  role: 'siri' | 'user';
  text: string;
}

export function VoiceBubble({ role, text }: VoiceBubbleProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.95 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className={`max-w-xl w-full px-4 py-3 rounded-2xl text-sm shadow-sm mb-2 ${
        role === 'siri'
          ? 'bg-indigo-600 text-white self-start'
          : 'bg-zinc-200 text-zinc-900 self-end'
      }`}
    >
      {text}
    </motion.div>
  );
}
