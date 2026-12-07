import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

interface KomaSanMascotProps {
  size?: number;
  waving?: boolean;
  interactive?: boolean;
  handDrawn?: boolean;
  className?: string;
}

const INK = '#0B3B3E';
const TEAL = '#00646A';
const KUNING = '#FFDB00';
const MERAH = '#D9202F';
const KREM = '#FFF4CF';
const PIPI = '#F4A7A0';

export function KomaSanMascot({
  size = 76,
  waving = true,
  interactive = true,
  handDrawn = false,
  className = '',
}: KomaSanMascotProps) {
  const [winkCount, setWinkCount] = useState(0);

  const mascotSvg = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      role="img"
      aria-label="Maskot kotak pos Koma-san Jelajah UNJ"
      className={`shrink-0 select-none ${waving ? 'chibi-idle-breathe' : ''} ${
        handDrawn ? 'hand-drawn-wobble' : ''
      } ${className}`}
    >
      {/* Bayangan tanah datar */}
      <ellipse cx="60" cy="109" rx="34" ry="5" fill={INK} opacity="0.15" />

      {/* Tiang kotak pos */}
      <rect
        x="52"
        y="84"
        width="16"
        height="24"
        rx="5"
        fill={TEAL}
        stroke={INK}
        strokeWidth="2.5"
      />

      {/* Bendera kecil di samping kanan kotak pos */}
      <motion.g
        style={{ originX: '92px', originY: '62px' }}
        animate={waving ? { rotate: [-6, 12, -6] } : undefined}
        transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
      >
        <line
          x1="92"
          y1="62"
          x2="92"
          y2="34"
          stroke={INK}
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M92 34 L110 40 L92 47 Z"
          fill={MERAH}
          stroke={INK}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </motion.g>

      {/* Badan utama kotak pos Koma-san */}
      <path
        d="M28 54 C28 31 42 20 60 20 C78 20 92 31 92 54 V84 C92 88.4 88.4 92 84 92 H36 C31.6 92 28 88.4 28 84 Z"
        fill={KREM}
        stroke={INK}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />

      {/* Atap lengkung teal UNJ */}
      <path
        d="M28 49 C28 29 42 20 60 20 C78 20 92 29 92 49 C78 44 42 44 28 49 Z"
        fill={TEAL}
        stroke={INK}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />

      {/* Lubang surat dengan amplop kecil mengintip */}
      <rect x="40" y="34" width="40" height="7" rx="3.5" fill={INK} />
      <motion.g
        animate={waving ? { y: [0, -1.6, 0] } : undefined}
        transition={{ repeat: Infinity, duration: 2.6, ease: 'easeInOut' }}
      >
        <path
          d="M46 37 L53 27 L74 27 L67 37 Z"
          fill={KUNING}
          stroke={INK}
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M52 27 L60 33 L73 27"
          stroke={INK}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </motion.g>

      {/* Mata datar dengan kedipan alami */}
      <g className={waving ? 'chibi-eye-blink' : undefined}>
        <circle cx="47" cy="61" r="4.2" fill={INK} />
        <circle cx="48.3" cy="59.4" r="1.4" fill="#FFFFFF" />
        <circle cx="73" cy="61" r="4.2" fill={INK} />
        <circle cx="74.3" cy="59.4" r="1.4" fill="#FFFFFF" />
      </g>

      {/* Pipi datar */}
      <ellipse cx="38.5" cy="67.5" rx="4.6" ry="2.5" fill={PIPI} />
      <ellipse cx="81.5" cy="67.5" rx="4.6" ry="2.5" fill={PIPI} />

      {/* Senyum ramah */}
      <path
        d="M53 68 Q60 75 67 68"
        stroke={INK}
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
      />

      {/* Emblem lingkaran kuning */}
      <circle cx="60" cy="82" r="6" fill={KUNING} stroke={INK} strokeWidth="2" />
      <circle cx="60" cy="82" r="2.5" fill={MERAH} />
    </svg>
  );

  if (!interactive) {
    return mascotSvg;
  }

  return (
    <motion.button
      type="button"
      onClick={() => setWinkCount((c) => c + 1)}
      whileTap={{ scale: 0.94 }}
      aria-label="Ketuk maskot Koma-san untuk menyapa"
      className="relative inline-flex items-center justify-center rounded-2xl cursor-pointer"
    >
      <AnimatePresence>
        {winkCount > 0 && (
          <motion.span
            key={winkCount}
            aria-hidden="true"
            initial={{ opacity: 0, y: 0 }}
            animate={{ opacity: [0, 1, 0], y: -22 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.65 }}
            className="pointer-events-none font-hand absolute -top-2 right-0 text-[13px] font-bold text-[var(--text-primary)] bg-[var(--kuning)] border-2 border-[var(--border-card)] rounded-lg px-1.5"
          >
            Halo!
          </motion.span>
        )}
      </AnimatePresence>
      {mascotSvg}
    </motion.button>
  );
}
