import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

const BELLS_AUDIO_SRC = `${import.meta.env.BASE_URL}assets/aistudio/dragon-studio-bells-jingling-2-372467_aabf2d8e.mp3`;

export const FloatingBellsAudio: React.FC = () => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const userStoppedRef = useRef(false);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const audio = new Audio(BELLS_AUDIO_SRC);
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0.55;
    audioRef.current = audio;

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);

    const removeUnlockListeners = () => {
      window.removeEventListener('pointerdown', handleFirstInteraction, true);
      window.removeEventListener('touchstart', handleFirstInteraction, true);
      window.removeEventListener('keydown', handleFirstInteraction, true);
    };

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

    // Attempt immediate autoplay; if blocked by browser policy, start on the first user gesture
    audio.play().catch(() => {
      if (!userStoppedRef.current) {
        window.addEventListener('pointerdown', handleFirstInteraction, true);
        window.addEventListener('touchstart', handleFirstInteraction, true);
        window.addEventListener('keydown', handleFirstInteraction, true);
      }
    });

    return () => {
      removeUnlockListeners();
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.pause();
      audio.src = '';
      audioRef.current = null;
    };
  }, []);

  const handleToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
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
  );
};
