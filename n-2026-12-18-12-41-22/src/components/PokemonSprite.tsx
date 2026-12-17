import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  TC,
  TERA_THEME,
  getCanonicalSpeciesId,
  isRegiSynergyMon,
} from '../data/pokemonData';
import type { Pokemon, PokemonType } from '../types/battle';
import { buildBattleSpriteSources } from '../utils/spriteSources';
import { loadDecodedGif, type DecodedGifData } from '../utils/slowGif';

interface PokemonSpriteProps {
  mon: Pokemon;
  isBack: boolean;
  wrapRef: React.RefObject<HTMLDivElement | null>;
  className?: string;
  eyePulseActive?: boolean;
  eyePulseKey?: number;
  ruinousComplete?: boolean;
  regiComplete?: boolean;
}

const ORBIT_NODE_COUNT = 6;

const AshWaterVeil: React.FC<{ blocking: boolean; surge: number }> = ({ blocking, surge }) => {
  const rawId = useId();
  const clipId = `ashVeilClip-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const backGradId = `ashVeilBack-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const frontGradAId = `ashVeilFrontA-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const frontGradBId = `ashVeilFrontB-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  const backStreamRef = useRef<SVGGElement | null>(null);
  const frontStreamRef = useRef<SVGGElement | null>(null);
  const orbitNodeRefs = useRef<Array<HTMLDivElement | null>>([]);
  const blockingRef = useRef(blocking);
  const speedRef = useRef(blocking ? 1150 : 105);
  const frontScrollRef = useRef(0);
  const backScrollRef = useRef(0);
  const orbitAngleRef = useRef(0);

  useEffect(() => {
    blockingRef.current = blocking;
    if (blocking) {
      speedRef.current = Math.max(speedRef.current, 1150);
    }
  }, [blocking]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    const BASE_SPEED = 105; // px/sec leftward flow
    const BLOCK_SPEED = 1150;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const isBlocking = blockingRef.current;
      const targetSpeed = isBlocking ? BLOCK_SPEED : BASE_SPEED;
      const easeRate = isBlocking ? 18 : 1.35;
      speedRef.current += (targetSpeed - speedRef.current) * Math.min(1, dt * easeRate);

      // Front ribbons scroll strictly leftward (-X); back ribbons move rightward (+X) behind
      frontScrollRef.current = (frontScrollRef.current + speedRef.current * dt) % 180;
      backScrollRef.current = (backScrollRef.current + speedRef.current * 0.72 * dt) % 180;
      // Orbital angle increases so front arc (sin > 0) sweeps right -> left horizontally
      orbitAngleRef.current =
        (orbitAngleRef.current + (speedRef.current / 58) * dt) % (Math.PI * 2);

      if (frontStreamRef.current) {
        frontStreamRef.current.setAttribute(
          'transform',
          `translate(${(-frontScrollRef.current).toFixed(2)} 0)`
        );
      }
      if (backStreamRef.current) {
        backStreamRef.current.setAttribute(
          'transform',
          `translate(${(backScrollRef.current - 180).toFixed(2)} 0)`
        );
      }

      for (let i = 0; i < ORBIT_NODE_COUNT; i++) {
        const el = orbitNodeRefs.current[i];
        if (!el) continue;
        const theta = orbitAngleRef.current + (i * Math.PI * 2) / ORBIT_NODE_COUNT;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const rx = 86;
        const ry = i % 2 === 0 ? 28 : 20;
        const x = cosT * rx;
        const y = (i % 2 === 0 ? -12 : 16) + sinT * ry - cosT * 8;
        const isFront = sinT >= 0;
        const sc = isFront ? 0.92 + sinT * 0.34 : 0.62 + (1 + sinT) * 0.16;
        const op = isFront ? 0.78 + sinT * 0.22 : 0.28 + (1 + sinT) * 0.2;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${sc.toFixed(2)})`;
        el.style.opacity = op.toFixed(2);
        el.style.zIndex = isFront ? '7' : '2';
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      className={`ash-water-veil surge-${Math.min(4, surge)}${blocking ? ' blocking' : ''}`}
      aria-hidden="true"
    >
      <div className="ash-water-dome" />
      <svg className="ash-water-streams" viewBox="0 0 170 170">
        <defs>
          <clipPath id={clipId}>
            <circle cx="85" cy="85" r="82" />
          </clipPath>
          <linearGradient id={backGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#0284c7" stopOpacity="0.35" />
            <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0.35" />
          </linearGradient>
          <linearGradient id={frontGradAId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.96" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.98" />
            <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0.88" />
          </linearGradient>
          <linearGradient id={frontGradBId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.72" />
            <stop offset="50%" stopColor="#bae6fd" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.72" />
          </linearGradient>
        </defs>
        <g clipPath={`url(#${clipId})`} transform="rotate(-7 85 85)">
          <g ref={backStreamRef} opacity="0.52">
            <path
              d="M 0 42 Q 45 28 90 42 T 180 42 T 270 42 T 360 42 L 360 56 Q 315 42 270 56 T 180 56 T 90 56 T 0 56 Z"
              fill={`url(#${backGradId})`}
            />
            <path
              d="M 0 112 Q 45 126 90 112 T 180 112 T 270 112 T 360 112 L 360 128 Q 315 142 270 128 T 180 128 T 90 128 T 0 128 Z"
              fill={`url(#${backGradId})`}
            />
          </g>
          <g ref={frontStreamRef}>
            <path
              d="M 0 32 Q 45 48 90 32 T 180 32 T 270 32 T 360 32 L 360 46 Q 315 60 270 46 T 180 46 T 90 46 T 0 46 Z"
              fill={`url(#${frontGradBId})`}
            />
            <path
              d="M 0 76 Q 45 60 90 76 T 180 76 T 270 76 T 360 76 L 360 92 Q 315 78 270 92 T 180 92 T 90 92 T 0 92 Z"
              fill={`url(#${frontGradAId})`}
            />
            <path
              d="M 0 124 Q 45 140 90 124 T 180 124 T 270 124 T 360 124 L 360 138 Q 315 152 270 138 T 180 138 T 90 138 T 0 138 Z"
              fill={`url(#${frontGradAId})`}
            />
          </g>
        </g>
      </svg>
      <div className="ash-water-orbit-wrap">
        {Array.from({ length: ORBIT_NODE_COUNT }, (_, idx) => (
          <div
            key={idx}
            ref={(el) => {
              orbitNodeRefs.current[idx] = el;
            }}
            className="ash-water-orbit-node"
          />
        ))}
      </div>
    </div>
  );
};

interface SpriteSource {
  url: string;
  classes: string[];
  isPixelDot?: boolean;
  isAnimated?: boolean;
}

const SlowAnimatedGif: React.FC<{
  url: string;
  alt: string;
  className: string;
  style: React.CSSProperties;
  slowdown?: number;
  onError: () => void;
}> = ({ url, alt, className, style, slowdown = 2.8, onError }) => {
  const [gifData, setGifData] = useState<DecodedGifData | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let active = true;
    setGifData(null);
    loadDecodedGif(url).then((decoded) => {
      if (!active || !decoded || decoded.frames.length <= 1) return;
      setGifData(decoded);
    });
    return () => {
      active = false;
    };
  }, [url]);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || !gifData || gifData.frames.length === 0) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    let timerId = 0;
    let frameIdx = 0;
    let disposed = false;

    const drawFrame = () => {
      if (disposed) return;
      const frame = gifData.frames[frameIdx];
      ctx.clearRect(0, 0, gifData.width, gifData.height);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(frame.canvas, 0, 0);
      const waitMs = Math.max(85, Math.round(frame.delayMs * slowdown));
      frameIdx = (frameIdx + 1) % gifData.frames.length;
      timerId = window.setTimeout(drawFrame, waitMs);
    };

    drawFrame();
    return () => {
      disposed = true;
      window.clearTimeout(timerId);
    };
  }, [gifData, slowdown]);

  if (!gifData) {
    return (
      <img
        src={url}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={onError}
        className={className}
        style={style}
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      width={gifData.width}
      height={gifData.height}
      role="img"
      aria-label={alt}
      className={`slow-gif-canvas ${className}`.trim()}
      style={style}
    />
  );
};

const renderTeraEmblem = (type: PokemonType | 0) => {
  switch (type) {
    case '전기':
      return <polygon points="44,12 31,31 41,31 35,48 50,27 40,27" fill="#fff" />;
    case '불꽃':
      return (
        <path
          d="M40 12 C48 21, 52 30, 46 39 C43 43, 37 43, 34 39 C29 32, 33 23, 38 19 C38 24, 41 25, 42 22 C43 18, 41 14, 40 12 Z"
          fill="#fff"
        />
      );
    case '물':
      return (
        <path
          d="M40 13 C47 24, 51 31, 47 38 C45 42, 35 42, 33 38 C29 31, 33 24, 40 13 Z"
          fill="#fff"
        />
      );
    case '얼음':
      return (
        <g stroke="#fff" strokeWidth="3" strokeLinecap="round">
          <line x1="40" y1="14" x2="40" y2="42" />
          <line x1="28" y1="21" x2="52" y2="35" />
          <line x1="52" y1="21" x2="28" y2="35" />
        </g>
      );
    case '풀':
      return (
        <g>
          <path
            d="M40 13 C50 18, 52 32, 40 41 C28 32, 30 18, 40 13 Z"
            fill="#fff"
          />
          <line x1="40" y1="18" x2="40" y2="39" stroke="rgba(22,163,74,0.75)" strokeWidth="2.2" />
        </g>
      );
    case '강철':
      return (
        <polygon
          points="40,14 51,21 51,34 40,41 29,34 29,21"
          fill="none"
          stroke="#fff"
          strokeWidth="3.2"
        />
      );
    case '고스트':
      return (
        <g>
          <path d="M26 28 Q40 16 54 28 Q40 40 26 28 Z" fill="#fff" />
          <circle cx="40" cy="28" r="4" fill="rgba(91,33,182,0.85)" />
        </g>
      );
    case '악':
      return (
        <path
          d="M44 15 A12 12 0 1 0 44 40 A9.5 9.5 0 1 1 44 15 Z"
          fill="#fff"
        />
      );
    case '페어리':
      return (
        <polygon
          points="40,13 43.5,24.5 55,28 43.5,31.5 40,43 36.5,31.5 25,28 36.5,24.5"
          fill="#fff"
        />
      );
    case '비행':
      return (
        <g fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="26,28 40,17 54,28" />
          <polyline points="30,36 40,28 50,36" />
        </g>
      );
    case '땅':
      return <polygon points="25,38 35,20 42,31 47,23 55,38" fill="#fff" />;
    default:
      return <polygon points="40,14 52,28 40,42 28,28" fill="#fff" />;
  }
};

const REGI_RUNES: Array<{
  char: string;
  left: string;
  top: string;
  gx: string;
  gy: string;
  delay: string;
  dur: string;
}> = [
  { char: 'Ω', left: '16%', top: '58%', gx: '-14px', gy: '-26px', delay: '0s', dur: '2.2s' },
  { char: 'X', left: '78%', top: '52%', gx: '14px', gy: '-28px', delay: '0.35s', dur: '2.4s' },
  { char: 'Δ', left: '28%', top: '26%', gx: '-10px', gy: '-24px', delay: '0.7s', dur: '2.1s' },
  { char: 'V', left: '68%', top: '28%', gx: '12px', gy: '-22px', delay: '1.05s', dur: '2.5s' },
  { char: 'Σ', left: '48%', top: '16%', gx: '2px', gy: '-30px', delay: '1.4s', dur: '2.0s' },
  { char: 'M', left: '12%', top: '38%', gx: '-16px', gy: '-18px', delay: '1.75s', dur: '2.3s' },
  { char: 'Θ', left: '84%', top: '36%', gx: '16px', gy: '-20px', delay: '0.9s', dur: '2.6s' },
  { char: 'I', left: '54%', top: '72%', gx: '8px', gy: '-24px', delay: '1.9s', dur: '2.2s' },
];

export const RegiGlyphAura: React.FC<{ mon: Pokemon }> = ({ mon }) => {
  const glow = TC[mon.tp[0] ?? '노말'] ?? '#e2e8f0';
  return (
    <div
      className="pointer-events-none"
      style={{ '--regi-glow': glow } as React.CSSProperties}
      aria-hidden="true"
    >
      <div className="regi-body-aura" />
      <div className="regi-glyph-layer">
        {REGI_RUNES.map((r, i) => (
          <span
            key={i}
            className="regi-glyph"
            style={
              {
                left: r.left,
                top: r.top,
                '--gx': r.gx,
                '--gy': r.gy,
                '--gd': r.dur,
                animationDelay: r.delay,
              } as React.CSSProperties
            }
          >
            {r.char}
          </span>
        ))}
      </div>
    </div>
  );
};

export const ScarecrowSvg: React.FC<{ className?: string }> = ({ className = 'w-full h-full' }) => (
  <svg
    viewBox="0 0 160 176"
    className={`z-[1] overflow-visible drop-shadow-[0_8px_12px_rgba(15,23,42,0.58)] ${className}`}
    role="img"
    aria-label="훈련용 허수아비"
  >
    <defs>
      <clipPath id="dummyHeadClip">
        <circle cx="80" cy="56" r="21.5" />
      </clipPath>
      <linearGradient id="dummyWoodGrad" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#9a5b25" />
        <stop offset="52%" stopColor="#78350f" />
        <stop offset="100%" stopColor="#451a03" />
      </linearGradient>
      <linearGradient id="dummyHeadGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#f59e0b" />
        <stop offset="55%" stopColor="#d97706" />
        <stop offset="100%" stopColor="#92400e" />
      </linearGradient>
      <linearGradient id="dummyTunicGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#d97706" />
        <stop offset="55%" stopColor="#b45309" />
        <stop offset="100%" stopColor="#78350f" />
      </linearGradient>
      <linearGradient id="dummyHatGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#fef08a" />
        <stop offset="48%" stopColor="#facc15" />
        <stop offset="100%" stopColor="#ca8a04" />
      </linearGradient>
      <linearGradient id="dummyDiagShadow" x1="0" y1="0" x2="0.7" y2="1">
        <stop offset="0%" stopColor="#1c0a02" stopOpacity="0.82" />
        <stop offset="68%" stopColor="#2c1205" stopOpacity="0.62" />
        <stop offset="100%" stopColor="#451a03" stopOpacity="0.46" />
      </linearGradient>
    </defs>

    {/* Ground Shadow & Grass Tufts */}
    <ellipse cx="80" cy="164" rx="40" ry="8" fill="rgba(28, 25, 23, 0.34)" className="dummy-ground-shadow" />
    <g stroke="#3f6212" strokeWidth="2.8" strokeLinecap="round" fill="none">
      <path d="M56 164 Q51 153 45 149" />
      <path d="M63 164 Q60 151 62 145" />
      <path d="M97 164 Q101 151 99 146" />
      <path d="M104 164 Q110 154 115 150" />
    </g>

    {/* Wooden Post Base */}
    <rect x="72" y="114" width="16" height="51" rx="4" fill="url(#dummyWoodGrad)" stroke="#3b1706" strokeWidth="2.8" />
    <path d="M77 120 L77 160 M83 125 L83 158" stroke="#451a03" strokeWidth="1.6" strokeOpacity="0.55" />

    {/* Animated Trainer-Style Body Group */}
    <g className="dummy-anim-body">
      {/* Upper Wooden Spine Behind Tunic */}
      <rect x="73" y="62" width="14" height="58" rx="4" fill="url(#dummyWoodGrad)" stroke="#3b1706" strokeWidth="2.6" />

      {/* Left Crossbar Arm + Straw Cuff */}
      <g className="dummy-anim-arm-l">
        <rect x="14" y="81" width="60" height="12" rx="5" fill="#92400e" stroke="#3b1706" strokeWidth="2.8" />
        <line x1="26" y1="85" x2="62" y2="85" stroke="#b45309" strokeWidth="1.8" strokeLinecap="round" />
        {/* Twine Wrap on Left Arm */}
        <path d="M36 80 L34 94 M41 80 L39 94" stroke="#f59e0b" strokeWidth="2.6" strokeLinecap="round" />
        {/* Burlap Sleeve Cuff & Flying Straw Hand */}
        <rect x="20" y="79" width="12" height="16" rx="3" fill="#b45309" stroke="#3b1706" strokeWidth="2.2" />
        <g stroke="#facc15" strokeWidth="3" strokeLinecap="round">
          <line x1="16" y1="84" x2="3" y2="75" />
          <line x1="15" y1="87" x2="1" y2="88" />
          <line x1="16" y1="90" x2="5" y2="99" />
          <line x1="17" y1="82" x2="8" y2="70" />
        </g>
      </g>

      {/* Right Crossbar Arm + Straw Cuff */}
      <g className="dummy-anim-arm-r">
        <rect x="86" y="81" width="60" height="12" rx="5" fill="#92400e" stroke="#3b1706" strokeWidth="2.8" />
        <line x1="98" y1="85" x2="134" y2="85" stroke="#b45309" strokeWidth="1.8" strokeLinecap="round" />
        {/* Twine Wrap on Right Arm */}
        <path d="M119 80 L121 94 M124 80 L126 94" stroke="#f59e0b" strokeWidth="2.6" strokeLinecap="round" />
        <rect x="128" y="79" width="12" height="16" rx="3" fill="#b45309" stroke="#3b1706" strokeWidth="2.2" />
        <g stroke="#facc15" strokeWidth="3" strokeLinecap="round">
          <line x1="144" y1="84" x2="157" y2="75" />
          <line x1="145" y1="87" x2="159" y2="88" />
          <line x1="144" y1="90" x2="155" y2="99" />
          <line x1="143" y1="82" x2="152" y2="70" />
        </g>
      </g>

      {/* Stuffed Burlap Tunic Torso */}
      <path
        d="M48 76 L112 76 L119 126 Q80 135 41 126 Z"
        fill="url(#dummyTunicGrad)"
        stroke="#3b1706"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* Tunic Creases & Patch */}
      <path d="M56 84 Q58 106 53 121 M104 84 Q102 106 107 121" stroke="#78350f" strokeWidth="2" strokeLinecap="round" fill="none" />
      <g transform="rotate(6 97 104)">
        <rect x="88" y="94" width="18" height="18" rx="3" fill="#eab308" stroke="#451a03" strokeWidth="2" />
        <path d="M90 98 L93 95 M103 110 L106 107 M90 109 L93 112" stroke="#451a03" strokeWidth="1.6" strokeLinecap="round" />
      </g>

      {/* Training Target Bullseye Board */}
      <g transform="translate(69, 102)">
        <circle cx="0" cy="0" r="14.5" fill="#fef3c7" stroke="#451a03" strokeWidth="2.4" />
        <circle cx="0" cy="0" r="11" fill="#fef3c7" stroke="#dc2626" strokeWidth="3" />
        <circle cx="0" cy="0" r="5" fill="#dc2626" />
        {/* Training Sword Scuff Lines */}
        <line x1="-8" y1="-6" x2="6" y2="7" stroke="#78350f" strokeWidth="1.3" strokeOpacity="0.45" strokeLinecap="round" />
      </g>

      {/* Rope Sash + Hanging Straw Skirt */}
      <g className="dummy-anim-skirt">
        <path d="M42 120 Q80 128 118 120 L118 128 Q80 136 42 128 Z" fill="#f59e0b" stroke="#451a03" strokeWidth="2.4" />
        <circle cx="96" cy="127" r="4.5" fill="#d97706" stroke="#451a03" strokeWidth="2" />
        <path d="M95 130 L92 144 M99 130 L103 142" stroke="#d97706" strokeWidth="3.5" strokeLinecap="round" />
        <g stroke="#fde047" strokeWidth="3" strokeLinecap="round">
          <line x1="49" y1="129" x2="43" y2="145" />
          <line x1="60" y1="132" x2="57" y2="148" />
          <line x1="71" y1="133" x2="70" y2="150" />
          <line x1="82" y1="133" x2="84" y2="149" />
          <line x1="110" y1="129" x2="116" y2="144" />
        </g>
      </g>

      {/* Straw Collar & Red Training Scarf */}
      <g stroke="#fde047" strokeWidth="3" strokeLinecap="round">
        <line x1="56" y1="73" x2="46" y2="85" />
        <line x1="66" y1="75" x2="61" y2="88" />
        <line x1="79" y1="76" x2="79" y2="90" />
        <line x1="92" y1="75" x2="97" y2="88" />
        <line x1="103" y1="73" x2="112" y2="85" />
      </g>
      <path d="M58 72 Q80 81 102 72 L99 81 Q80 89 61 81 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="2.2" />

      {/* Head & Tilted Straw Hat Group */}
      <g className="dummy-anim-head">
        {/* Burlap Sack Head */}
        <circle cx="80" cy="56" r="22" fill="url(#dummyHeadGrad)" stroke="#3b1706" strokeWidth="3" />
        {/* Head Cloth Stitch Seam */}
        <path d="M80 35 Q83 56 80 77" stroke="#92400e" strokeWidth="1.6" strokeDasharray="3 3" fill="none" />

        {/* Stitched X Eyes + Subtle Glow + Stitched Smile */}
        <g stroke="#1c1917" strokeWidth="2.8" strokeLinecap="round">
          <line x1="66" y1="51" x2="73" y2="58" />
          <line x1="73" y1="51" x2="66" y2="58" />
          <line x1="87" y1="51" x2="94" y2="58" />
          <line x1="94" y1="51" x2="87" y2="58" />
        </g>
        <path d="M67 66 Q80 73 93 65" fill="none" stroke="#1c1917" strokeWidth="2.6" strokeLinecap="round" />
        <line x1="71" y1="65" x2="70" y2="71" stroke="#1c1917" strokeWidth="2" strokeLinecap="round" />
        <line x1="77" y1="66" x2="77" y2="72" stroke="#1c1917" strokeWidth="2" strokeLinecap="round" />
        <line x1="83" y1="66" x2="83" y2="72" stroke="#1c1917" strokeWidth="2" strokeLinecap="round" />
        <line x1="89" y1="64" x2="90" y2="70" stroke="#1c1917" strokeWidth="2" strokeLinecap="round" />

        {/* Crisp Diagonal Shadow Cast Across the Face by the Straw Hat */}
        <g clipPath="url(#dummyHeadClip)">
          <polygon points="50,28 112,28 112,72 50,47" fill="url(#dummyDiagShadow)" />
          <line x1="54" y1="47.5" x2="108" y2="71.5" stroke="#1c0a02" strokeOpacity="0.35" strokeWidth="1.8" />
          {/* Faint Amber Eye Gleam Under Shadow */}
          <circle cx="69.5" cy="54.5" r="1.8" fill="#fde047" fillOpacity="0.9" />
        </g>

        {/* Jauntily Tilted Conical Straw Hat */}
        <g transform="rotate(9 80 35)">
          {/* Hat Underside Shadow Rim */}
          <ellipse cx="80" cy="36" rx="40" ry="8.5" fill="#a16207" stroke="#451a03" strokeWidth="2.6" />
          {/* Cone Body */}
          <path d="M80 4 L43 34 Q80 41 117 34 Z" fill="url(#dummyHatGrad)" stroke="#713f12" strokeWidth="2.6" strokeLinejoin="round" />
          {/* Straw Weave Texture Ribs */}
          <g stroke="#b45309" strokeWidth="1.5" strokeOpacity="0.48" strokeLinecap="round">
            <line x1="80" y1="6" x2="55" y2="35" />
            <line x1="80" y1="6" x2="67" y2="36" />
            <line x1="80" y1="6" x2="80" y2="37" />
            <line x1="80" y1="6" x2="93" y2="36" />
            <line x1="80" y1="6" x2="105" y2="35" />
          </g>
          {/* Straggling Brim Straw Fibers */}
          <g stroke="#fde047" strokeWidth="2.2" strokeLinecap="round">
            <line x1="41" y1="34" x2="35" y2="37" />
            <line x1="119" y1="34" x2="125" y2="37" />
            <line x1="80" y1="4" x2="77" y2="0" />
            <line x1="80" y1="4" x2="84" y2="1" />
          </g>
          {/* Crimson Headband & Fluttering Ribbon Tails */}
          <path d="M51 28 Q80 34 109 28 L111 32 Q80 39 49 32 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.8" />
          <path d="M108 30 Q120 35 127 44 M107 32 Q116 40 120 49" stroke="#dc2626" strokeWidth="3.2" strokeLinecap="round" fill="none" className="dummy-anim-ribbon" />
        </g>
      </g>
    </g>
  </svg>
);

export const PokemonSprite: React.FC<PokemonSpriteProps> = ({
  mon,
  isBack,
  wrapRef,
  className = '',
  eyePulseActive = false,
  eyePulseKey = 0,
  ruinousComplete = false,
  regiComplete = false,
}) => {
  const sources = useMemo<SpriteSource[]>(() => {
    if (mon.customSpriteUrl) {
      return [{ url: mon.customSpriteUrl, classes: [], isPixelDot: false, isAnimated: true }];
    }
    return buildBattleSpriteSources(mon.id, mon.sd, mon.shiny, isBack).map((s) => ({
      url: s.url,
      classes: s.flip ? ['flip'] : [],
      isPixelDot: s.isPixelDot,
      isAnimated: s.isAnimated,
    }));
  }, [mon.customSpriteUrl, mon.id, mon.sd, mon.shiny, isBack]);

  const spriteIdentity = `${mon.customSpriteUrl ?? ''}|${mon.id}|${mon.sd}|${mon.shiny ? 1 : 0}|${isBack ? 1 : 0}`;
  const [stepState, setStepState] = useState<{ key: string; step: number }>({
    key: spriteIdentity,
    step: 0,
  });

  const step = stepState.key === spriteIdentity ? stepState.step : 0;

  const handleError = () => {
    setStepState((prev) => ({
      key: spriteIdentity,
      step: (prev.key === spriteIdentity ? prev.step : 0) + 1,
    }));
  };

  const current = sources[step];
  const teraType = mon.tt || mon.tp[0] || '노말';
  const teraTheme = TERA_THEME[teraType];
  const isRegiAuraActive = regiComplete && isRegiSynergyMon(mon) && !mon.isDummy;
  const regiGlowColor = TC[mon.tp[0] ?? '노말'] ?? '#e2e8f0';

  const canonId = getCanonicalSpeciesId(mon.id);
  const showAmbientWeatherTrioFx = !mon.isDummy && !mon.illusionTarget && mon.hp > 0;
  const isPrimalGroudonFx =
    showAmbientWeatherTrioFx && (mon.id === 10078 || (Boolean(mon.primal) && canonId === 383));
  const isPrimalKyogreFx =
    showAmbientWeatherTrioFx && (mon.id === 10077 || (Boolean(mon.primal) && canonId === 382));
  const isMegaRayquazaFx =
    showAmbientWeatherTrioFx && (mon.id === 10079 || (Boolean(mon.mRay) && canonId === 384));
  const isEternamaxFx =
    !mon.isDummy && !mon.illusionTarget && (mon.id === 10190 || mon.sd === 'eternatus-eternamax');
  const staticPixelAnimClass =
    !mon.customSpriteUrl && current && !current.isAnimated
      ? isEternamaxFx
        ? 'pixel-dot-emax'
        : 'pixel-dot-idle'
      : '';

  const wrapClasses = [
    'sw',
    isBack ? 'sw-p' : 'sw-e',
    mon.tera ? 'tera' : '',
    mon.shadow ? 'shadow-mon' : '',
    ruinousComplete ? 'ruinous-mon' : '',
    isRegiAuraActive ? 'regi-aura-mon' : '',
    mon.berserkZygarde ? 'berserk-zygarde' : '',
    mon.sts === 'FRZ' ? 'frz' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const isBerserkPerfect =
    mon.berserkPerfect || mon.id === 10120 || mon.sd === 'zygarde-complete';
  const leftEyeUx = isBerserkPerfect ? 0.401 : 0.397;
  const leftEyeUy = isBerserkPerfect ? 0.161 : 0.342;

  return (
    <div
      ref={wrapRef}
      className={wrapClasses}
      style={
        mon.tera
          ? ({
              '--s': mon.sc,
              '--tera-c1': teraTheme.primary,
              '--tera-c2': teraTheme.secondary,
              ...(isRegiAuraActive ? { '--regi-glow': regiGlowColor } : {}),
            } as React.CSSProperties)
          : ({
              '--s': mon.sc,
              ...(isRegiAuraActive ? { '--regi-glow': regiGlowColor } : {}),
            } as React.CSSProperties)
      }
    >
      {mon.berserkZygarde && (
        <svg
          width="0"
          height="0"
          className="absolute w-0 h-0 overflow-hidden pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <filter id="berserk-crimson-matrix" colorInterpolationFilters="sRGB">
              <feColorMatrix
                in="SourceGraphic"
                type="matrix"
                result="killCyanGreen"
                values="
                  0.72  0.40  0.36  0 -0.02
                  2.00 -0.50 -0.50  0  0
                  2.00 -0.50 -0.50  0  0
                  0     0     0     1  0
                "
              />
              <feColorMatrix
                in="SourceGraphic"
                type="matrix"
                result="killOrangeYellow"
                values="
                   0.72  0.40  0.36 0 -0.02
                  -0.45 -0.05  1.50 0  0
                  -0.45 -0.05  1.50 0  0
                   0     0     0    1  0
                "
              />
              <feBlend in="killCyanGreen" in2="killOrangeYellow" mode="darken" />
            </filter>
          </defs>
        </svg>
      )}
      <div className="absolute bottom-[2px] left-1/2 -translate-x-1/2 w-[82px] h-[16px] bg-slate-900/35 rounded-full z-0" />
      {mon.shadow && (
        <>
          <div className="shadow-wisp" />
          <div className="shadow-wisp" style={{ animationDelay: '0.65s' }} />
        </>
      )}
      {ruinousComplete && (
        <>
          <div className="ruinous-core" />
          <div className="ruinous-aura-ring" />
          <div className="ruinous-wisp w1" />
          <div className="ruinous-wisp w2" />
          <div className="ruinous-wisp w3" />
        </>
      )}
      {isRegiAuraActive && <RegiGlyphAura mon={mon} />}
      {isPrimalGroudonFx && (
        <div className="primal-body-particles fire" aria-hidden="true">
          {Array.from({ length: 7 }, (_, idx) => (
            <span
              key={idx}
              className="primal-fire-particle"
              style={
                {
                  left: `${10 + ((idx * 23) % 80)}%`,
                  bottom: `${12 + ((idx * 27) % 56)}%`,
                  animationDelay: `${(idx * 0.24).toFixed(2)}s`,
                  animationDuration: `${(1.3 + (idx % 3) * 0.3).toFixed(2)}s`,
                  '--dx': `${((idx % 2 === 0 ? 1 : -1) * (8 + (idx % 4) * 4))}px`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}
      {isPrimalKyogreFx && (
        <div className="primal-body-particles water" aria-hidden="true">
          {Array.from({ length: 7 }, (_, idx) => (
            <span
              key={idx}
              className="primal-water-particle"
              style={
                {
                  left: `${8 + ((idx * 25) % 82)}%`,
                  bottom: `${14 + ((idx * 24) % 56)}%`,
                  animationDelay: `${(idx * 0.26).toFixed(2)}s`,
                  animationDuration: `${(1.6 + (idx % 3) * 0.3).toFixed(2)}s`,
                  '--dx': `${((idx % 2 === 0 ? -1 : 1) * (9 + (idx % 4) * 4))}px`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}
      {isMegaRayquazaFx && (
        <div className="mega-ray-particles" aria-hidden="true">
          {Array.from({ length: 7 }, (_, idx) => {
            const ang = (idx / 7) * Math.PI * 2;
            const dist = 54 + (idx % 3) * 18;
            return (
              <span
                key={idx}
                className="mega-ray-starlight"
                style={
                  {
                    left: `${42 + Math.cos(ang) * 14}%`,
                    top: `${42 + Math.sin(ang) * 14}%`,
                    animationDelay: `${(idx * 0.16).toFixed(2)}s`,
                    animationDuration: `${(1.45 + (idx % 3) * 0.35).toFixed(2)}s`,
                    '--tx': `${(Math.cos(ang) * dist).toFixed(1)}px`,
                    '--ty': `${(Math.sin(ang) * dist - 14).toFixed(1)}px`,
                  } as React.CSSProperties
                }
              />
            );
          })}
        </div>
      )}
      {isEternamaxFx && mon.hp > 0 && (
        <div className="emax-body-particles" aria-hidden="true">
          <div className="emax-core-aura" />
          {Array.from({ length: 8 }, (_, idx) => (
            <span
              key={idx}
              className="emax-mote"
              style={
                {
                  left: `${8 + ((idx * 19) % 84)}%`,
                  bottom: `${14 + ((idx * 23) % 66)}%`,
                  animationDelay: `${(idx * 0.22).toFixed(2)}s`,
                  animationDuration: `${(1.45 + (idx % 3) * 0.28).toFixed(2)}s`,
                  '--dx': `${((idx % 2 === 0 ? 1 : -1) * (10 + (idx % 3) * 5))}px`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}
      {(mon.ashWaterVeilHits ?? 0) > 0 && (
        <AshWaterVeil
          blocking={Boolean(mon.ashWaterVeilBlocking)}
          surge={mon.ashWaterVeilSurge ?? 1}
        />
      )}
      {mon.berserkZygarde && eyePulseActive && eyePulseKey > 0 && (
        <svg
          key={`aura-${eyePulseKey}`}
          className="berserk-surge-aura"
          viewBox="0 0 180 180"
          style={
            isBerserkPerfect
              ? {
                  top: 'calc(100% - 48% * var(--s, 1))',
                  width: '232px',
                  height: '232px',
                }
              : undefined
          }
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="berserkOuterAura" cx="50%" cy="50%" r="50%">
              <stop offset="36%" stopColor="#7f1d1d" stopOpacity="0" />
              <stop offset="62%" stopColor="#991b1b" stopOpacity="0.6" />
              <stop offset="82%" stopColor="#dc2626" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#09090b" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="90" cy="90" r="84" fill="url(#berserkOuterAura)" />
          <circle
            cx="90"
            cy="90"
            r="74"
            fill="none"
            stroke="#450a0a"
            strokeWidth="6"
            opacity="0.78"
          />
          <circle
            cx="90"
            cy="90"
            r="64"
            fill="none"
            stroke="#991b1b"
            strokeWidth="4.2"
            opacity="0.92"
          />
          <circle
            cx="90"
            cy="90"
            r="52"
            fill="none"
            stroke="#dc2626"
            strokeWidth="2.8"
            opacity="0.88"
          />
        </svg>
      )}
      {mon.berserkZygarde && !isBack && eyePulseActive && eyePulseKey > 0 && (
        <svg
          key={`eye-${eyePulseKey}`}
          className="berserk-eye-pitch"
          viewBox="0 0 120 120"
          style={{
            left: `calc(50% + ${(leftEyeUx - 0.5) * 100}% * var(--s, 1))`,
            top: `calc(100% - ${(1 - leftEyeUy) * 100}% * var(--s, 1))`,
          }}
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="berserkEyeGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fecaca" stopOpacity="1" />
              <stop offset="22%" stopColor="#dc2626" stopOpacity="0.96" />
              <stop offset="52%" stopColor="#7f1d1d" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#09090b" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="60" cy="60" r="52" fill="url(#berserkEyeGlow)" />
          <circle
            cx="60"
            cy="60"
            r="26"
            fill="none"
            stroke="#991b1b"
            strokeWidth="3.2"
            opacity="0.9"
          />
          <polygon
            points="60,4 64,54 116,60 64,66 60,116 56,66 4,60 56,54"
            fill="#991b1b"
            opacity="0.95"
          />
          <polygon
            points="60,16 62.5,56 104,60 62.5,64 60,104 57.5,64 16,60 57.5,56"
            fill="#ef4444"
          />
          <circle cx="60" cy="60" r="6" fill="#fef2f2" />
        </svg>
      )}
      <svg className="crown" viewBox="0 0 80 60" aria-hidden="true">
        <polygon
          points="40,2 53,24 76,20 60,44 20,44 4,20 27,24"
          fill={teraTheme.secondary}
          fillOpacity="0.9"
          stroke={teraTheme.primary}
          strokeWidth="2.5"
        />
        <polygon
          points="40,7 50,25 68,22 55,41 25,41 12,22 30,25"
          fill={teraTheme.primary}
          fillOpacity="0.32"
        />
        {renderTeraEmblem(teraType)}
      </svg>
      {mon.isDummy || mon.sd === 'dummy-scarecrow' ? (
        <ScarecrowSvg className="shrink-0 w-[166px] h-[182px] sm:w-[202px] sm:h-[222px] object-contain" />
      ) : current ? (
        (mon.id === 10088 || mon.sd === 'lopunny-mega') &&
        current.url.toLowerCase().endsWith('.gif') ? (
          <SlowAnimatedGif
            key={`${spriteIdentity}|${current.url}`}
            url={current.url}
            alt={mon.nm}
            onError={handleError}
            className={current.classes.join(' ')}
            slowdown={2.8}
            style={
              {
                '--s': mon.sc,
                ...(mon.customSpriteUrl || current.isPixelDot === false
                  ? { imageRendering: 'auto' }
                  : {}),
              } as React.CSSProperties
            }
          />
        ) : (
          <img
            key={`${spriteIdentity}|${current.url}`}
            src={current.url}
            alt={mon.nm}
            referrerPolicy="no-referrer"
            onError={handleError}
            className={[...current.classes, staticPixelAnimClass].filter(Boolean).join(' ')}
            style={
              {
                '--s': mon.sc,
                ...(mon.customSpriteUrl || current.isPixelDot === false
                  ? { imageRendering: 'auto' }
                  : {}),
                ...(!isBack && mon.id === 150 ? { left: '-18px' } : {}),
              } as React.CSSProperties
            }
          />
        )
      ) : (
        <div
          className={`text-[64px] leading-none z-[1] ${mon.dm}`}
          role="img"
          aria-label={mon.nm}
        >
          {mon.em}
        </div>
      )}
    </div>
  );
};
