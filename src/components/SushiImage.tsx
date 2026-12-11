import { useState } from 'react';
import { Utensils } from 'lucide-react';

interface SushiImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function SushiImage({ src, alt, className = '' }: SushiImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-primary/15 via-surface-container-low to-secondary/15 text-on-surface-variant p-4 text-center ${className}`}
      >
        <Utensils className="w-6 h-6 text-primary/70" aria-hidden="true" />
        <span className="font-label text-xs text-on-surface-variant line-clamp-2 max-w-[180px]">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
