"use client";
import { useEffect, useRef, useState } from 'react';

interface TimerProps {
  seconds: number;
  onComplete?: () => void;
  autoStart?: boolean;
  paused?: boolean;
  resetSignal?: number;
}

export function Timer({ seconds, onComplete, autoStart = true, paused = false, resetSignal = 0 }: TimerProps) {
  const [remaining, setRemaining] = useState(seconds);
  const [running, setRunning] = useState(autoStart && !paused);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    if (running) {
      intervalRef.current = window.setInterval(() => {
        setRemaining((r) => {
          if (r <= 1) {
            window.clearInterval(intervalRef.current!);
            onComplete?.();
            setRunning(false);
            return 0;
          }
          return r - 1;
        });
      }, 1000);
    } else if (intervalRef.current) {
      window.clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
    };
  }, [running, onComplete]);

  // Reset timer whenever seconds or resetSignal change
  useEffect(() => {
    queueMicrotask(() => {
      setRemaining(seconds);
      setRunning(autoStart && !paused);
    });
  }, [seconds, resetSignal, autoStart, paused]);

  // Pause/resume reactions
  useEffect(() => {
    queueMicrotask(() => {
      if (paused) {
        setRunning(false);
      } else if (!paused && remaining > 0) {
        setRunning(true);
      }
    });
  }, [paused, remaining]);

  const pause = () => {
    setRunning(false);
  };

  const resume = () => {
    if (remaining > 0 && !paused) {
      setRunning(true);
    }
  };

  const reset = () => {
    setRemaining(seconds);
    setRunning(autoStart && !paused);
  };

  const progress = 1 - remaining / seconds;

  return (
    <div className="w-full flex flex-col gap-2">
      <div className="flex items-center justify-between text-sm">
  <span>Time left: {remaining}s</span>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={pause}
            aria-label="Pause timer"
            className="px-2 py-1 rounded bg-zinc-300 text-xs"
          >
            Pause
          </button>
          <button
            type="button"
            onClick={resume}
            aria-label="Resume timer"
            className="px-2 py-1 rounded bg-zinc-300 text-xs"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={reset}
            aria-label="Reset timer"
            className="px-2 py-1 rounded bg-zinc-300 text-xs"
          >
            Reset
          </button>
        </div>
      </div>
      <div className="h-2 w-full rounded bg-zinc-200 overflow-hidden">
        <div
          className="h-full bg-indigo-600 transition-all"
          style={{ width: `${progress * 100}%` }}
        />
      </div>
    </div>
  );
}
