import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

const BELLS_AUDIO_SRC = `${import.meta.env.BASE_URL}assets/aistudio/whatsapp-audio-2026-12-12-at-94401-am_3JRILOjc_09251053.mp3`;

const UNLOCK_EVENTS: Array<keyof WindowEventMap> = [
  'click',
  'pointerdown',
  'touchstart',
  'touchend',
  'mousedown',
  'keydown',
  'scroll',
];

export const FloatingBellsAudio: React.FC = () => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const userStoppedRef = useRef(false);
  const unlockAttachedRef = useRef(false);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.loop = true;
    audio.volume = 0.55;

    const handlePlay = () => {
      setIsPlaying(true);
      removeUnlockListeners();
    };
    const handlePause = () => setIsPlaying(false);

    const handleFirstInteraction = (event: Event) => {
      if (userStoppedRef.current) {
        removeUnlockListeners();
        return;
      }
      if (event.target instanceof Node && buttonRef.current?.contains(event.target)) {
        return;
      }
      audio
        .play()
        .then(() => {
          removeUnlockListeners();
        })
        .catch(() => {
          // Wait for the next gesture if the browser still rejects playback
        });
    };

    const addUnlockListeners = () => {
      if (unlockAttachedRef.current || userStoppedRef.current) return;
      unlockAttachedRef.current = true;
      for (const eventName of UNLOCK_EVENTS) {
        window.addEventListener(eventName, handleFirstInteraction, {
          capture: true,
          passive: true,
        });
      }
    };

    const removeUnlockListeners = () => {
      if (!unlockAttachedRef.current) return;
      unlockAttachedRef.current = false;
      for (const eventName of UNLOCK_EVENTS) {
        window.removeEventListener(eventName, handleFirstInteraction, true);
      }
    };

    const tryPlay = () => {
      if (userStoppedRef.current) return;
      if (!audio.paused) {
        setIsPlaying(true);
        removeUnlockListeners();
        return;
      }
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            setIsPlaying(true);
            removeUnlockListeners();
          })
          .catch(() => {
            addUnlockListeners();
          });
      }
    };

    const handleCanPlay = () => {
      if (!userStoppedRef.current && audio.paused) {
        tryPlay();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !userStoppedRef.current && audio.paused) {
        tryPlay();
      }
    };

    audio.addEventListener('play', handlePlay);
    audio.addEventListener('playing', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handlePause);
    audio.addEventListener('canplay', handleCanPlay);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    tryPlay();

    return () => {
      removeUnlockListeners();
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('playing', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handlePause);
      audio.removeEventListener('canplay', handleCanPlay);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      audio.pause();
    };
  }, []);

  const handleToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const audio = audioRef.current;
    if (!audio) return;

    if (!audio.paused) {
      userStoppedRef.current = true;
      audio.pause();
      audio.currentTime = 0;
    } else {
      userStoppedRef.current = false;
      audio.play().catch(() => {
        setIsPlaying(false);
      });
    }
  };

  return (
    <>
      <audio
        ref={audioRef}
        src={BELLS_AUDIO_SRC}
        autoPlay
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
        className="hidden"
      />
      <button
        ref={buttonRef}
        type="button"
        onClick={handleToggle}
        aria-pressed={isPlaying}
        aria-label={isPlaying ? 'Stop jingle bells audio' : 'Play jingle bells audio'}
        title={isPlaying ? 'Stop sound' : 'Play sound'}
        className={`fixed bottom-5 right-5 z-40 w-12 h-12 rounded-full flex items-center justify-center shadow-lg transition-all duration-150 active:scale-95 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2D8FD5] focus-visible:ring-offset-2 ${
          isPlaying
            ? 'bg-[#F0544F] hover:bg-[#DC423D] text-white ring-2 ring-white'
            : 'bg-white hover:bg-[#F4FAFF] text-[#0F2438] border border-[#CDE3F5]'
        }`}
      >
        {isPlaying ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
      </button>
    </>
  );
};
