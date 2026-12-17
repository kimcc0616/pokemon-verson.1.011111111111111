import React, { useState } from 'react';
import type { ProtagonistMeta } from '../types/battle';

interface MultiProtagonistSpriteProps {
  character: ProtagonistMeta;
  className?: string;
}

export const MultiProtagonistSprite: React.FC<MultiProtagonistSpriteProps> = ({
  character,
  className = '',
}) => {
  const [idxState, setIdxState] = useState<{ id: string; idx: number }>({
    id: character.id,
    idx: 0,
  });

  const idx = idxState.id === character.id ? idxState.idx : 0;
  const showFallback = idx >= character.sprites.length;

  return (
    <div className={`pointer-events-none flex items-end justify-center ${className}`}>
      {!showFallback ? (
        <img
          key={`${character.id}|${character.sprites[idx]}`}
          src={character.sprites[idx]}
          alt={character.name}
          referrerPolicy="no-referrer"
          onError={() =>
            setIdxState((prev) => ({
              id: character.id,
              idx: (prev.id === character.id ? prev.idx : 0) + 1,
            }))
          }
          className="w-full h-full object-contain [image-rendering:pixelated] drop-shadow-[0_4px_6px_rgba(15,23,42,0.6)]"
        />
      ) : (
        <svg
          className="w-[76px] h-[96px]"
          viewBox="0 0 16 22"
          shapeRendering="crispEdges"
          aria-label={character.name}
        >
          <rect x="4" y="1" width="8" height="3" fill={character.accent} />
          <rect x="3" y="3" width="10" height="2" fill={character.accent} />
          <rect x="4" y="5" width="8" height="4" fill="#fde68a" />
          <rect x="3" y="9" width="10" height="6" fill={character.accent} />
          <rect x="6" y="9" width="4" height="6" fill="#f8fafc" />
          <rect x="4" y="15" width="8" height="5" fill="#1e293b" />
        </svg>
      )}
    </div>
  );
};
