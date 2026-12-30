import { useState } from 'react';
import { Recycle } from 'lucide-react';
import { IDEA_IMAGES } from '../data/catalog';
import type { ImageKey } from '../types';

interface IdeaImageProps {
  imageKey: ImageKey;
  className?: string;
  alt?: string;
}

export function IdeaImage({ imageKey, className = 'w-full h-full object-cover', alt }: IdeaImageProps) {
  const [failed, setFailed] = useState(false);
  const meta = IDEA_IMAGES[imageKey] ?? IDEA_IMAGES.desk_organizer;

  if (failed) {
    return (
      <div className={`bg-[#edf4ef] text-[#14532d] flex flex-col items-center justify-center p-4 text-center ${className}`}>
        <Recycle className="w-8 h-8 mb-2 opacity-70" aria-hidden="true" />
        <span className="text-xs font-medium tracking-tight">{meta.label}</span>
      </div>
    );
  }

  return (
    <img
      src={meta.src}
      alt={alt || meta.alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
