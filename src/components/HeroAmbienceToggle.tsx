import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { AMBIENCE_TRACKS, AMBIENCE_VOLUME } from '../data/menuData';

interface HeroAmbienceToggleProps {
  onChange: (active: boolean) => void;
}

export function HeroAmbienceToggle({ onChange }: HeroAmbienceToggleProps) {
  const [active, setActive] = useState(false);
  const trackIndexRef = useRef(0);
  const audiosRef = useRef<HTMLAudioElement[] | null>(null);

  const getAudios = useCallback(() => {
    if (!audiosRef.current) {
      audiosRef.current = AMBIENCE_TRACKS.map((src, index) => {
        const audio = new Audio(src);
        audio.volume = AMBIENCE_VOLUME;
        audio.addEventListener('ended', () => {
          trackIndexRef.current = (trackIndexRef.current + 1) % AMBIENCE_TRACKS.length;
          const next = audiosRef.current?.[trackIndexRef.current];
          next?.play().catch(() => {});
        });
        if (index === 0) {
          audio.preload = 'none';
        }
        return audio;
      });
    }
    return audiosRef.current;
  }, []);

  const toggle = () => {
    const audios = getAudios();
    if (active) {
      audios[trackIndexRef.current]?.pause();
      trackIndexRef.current = 0;
      audios.forEach((audio) => {
        audio.currentTime = 0;
      });
      setActive(false);
      onChange(false);
    } else {
      audios[trackIndexRef.current]?.play().catch(() => {});
      setActive(true);
      onChange(true);
    }
  };

  useEffect(() => {
    return () => {
      audiosRef.current?.forEach((audio) => {
        audio.pause();
        audio.src = '';
      });
      audiosRef.current = null;
    };
  }, []);

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={active ? 'Pause kitchen ambience' : 'Play kitchen ambience'}
      title={active ? 'Sushi shuffle paused' : 'Start the roll'}
      className="group absolute bottom-4 right-4 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-black/40 text-white/90 backdrop-blur-sm transition-colors hover:bg-black/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber"
    >
      <span className="pointer-events-none absolute bottom-full right-0 mb-2 whitespace-nowrap rounded-full bg-black/70 px-2.5 py-1 font-label text-[11px] font-medium text-white opacity-0 shadow-sm backdrop-blur-sm transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100">
        {active ? 'Sushi shuffle paused' : 'Start the roll'}
      </span>
      {active ? (
        <Pause className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Play className="h-4 w-4 translate-x-px" aria-hidden="true" />
      )}
    </button>
  );
}
