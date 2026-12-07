import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';

interface KomaSanMascotProps {
  size?: number;
  waving?: boolean;
  interactive?: boolean;
  className?: string;
}

const INK = '#3D2B22';

export function KomaSanMascot({
  size = 76,
  waving = true,
  interactive = true,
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
      className={`shrink-0 select-none ${waving ? 'chibi-idle-breathe' : ''} ${className}`}
    >
      {/* Bayangan tanah */}
      <ellipse cx="60" cy="109" rx="34" ry="5.5" fill="#2E5A44" opacity="0.16" />

      {/* Tiang kotak pos */}
      <rect
        x="52"
        y="84"
        width="16"
        height="24"
        rx="5"
        fill="#2E5A44"
        stroke={INK}
        strokeWidth="2.3"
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
          fill="#C34A42"
          stroke={INK}
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
      </motion.g>

      {/* Badan utama kotak pos Koma-san */}
      <path
        d="M28 54 C28 31 42 20 60 20 C78 20 92 31 92 54 V84 C92 88.4 88.4 92 84 92 H36 C31.6 92 28 88.4 28 84 Z"
        fill="#FFF9EB"
        stroke={INK}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {/* Atap lengkung hijau UNJ */}
      <path
        d="M28 49 C28 29 42 20 60 20 C78 20 92 29 92 49 C78 44 42 44 28 49 Z"
        fill="#2E5A44"
        stroke={INK}
        strokeWidth="2.4"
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
          fill="#F7CA52"
          stroke={INK}
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M52 27 L60 33 L73 27"
          stroke={INK}
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </motion.g>

      {/* Mata berkilau ramah dengan kedipan alami */}
      <g className={waving ? 'chibi-eye-blink' : undefined}>
        <circle cx="47" cy="61" r="4.2" fill={INK} />
        <circle cx="48.3" cy="59.4" r="1.5" fill="#FFFFFF" />
        <circle cx="73" cy="61" r="4.2" fill={INK} />
        <circle cx="74.3" cy="59.4" r="1.5" fill="#FFFFFF" />
      </g>

      {/* Pipi merona */}
      <ellipse cx="38.5" cy="67.5" rx="4.8" ry="2.6" fill="#F4978E" opacity="0.7" />
      <ellipse cx="81.5" cy="67.5" rx="4.8" ry="2.6" fill="#F4978E" opacity="0.7" />

      {/* Senyum ramah */}
      <path
        d="M53 68 Q60 75 67 68"
        stroke={INK}
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
      />

      {/* Emblem hati di bawah kotak pos */}
      <circle cx="60" cy="82" r="6" fill="#F7CA52" stroke={INK} strokeWidth="1.7" />
      <path
        d="M60 85.2 C60 85.2 56.5 82.9 56.5 80.7 C56.5 79.6 57.4 78.8 58.4 78.8 C59.1 78.8 59.7 79.2 60 79.7 C60.3 79.2 60.9 78.8 61.6 78.8 C62.6 78.8 63.5 79.6 63.5 80.7 C63.5 82.9 60 85.2 60 85.2 Z"
        fill="#C34A42"
      />
    </svg>
  );

  if (!interactive) {
    return mascotSvg;
  }

  return (
    <motion.button
      type="button"
      onClick={() => setWinkCount((c) => c + 1)}
      whileHover={{ scale: 1.07, rotate: -3 }}
      whileTap={{ scale: 0.92, rotate: 4 }}
      aria-label="Ketuk maskot Koma-san untuk menyapa"
      className="relative inline-flex items-center justify-center rounded-2xl cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44]"
    >
      <AnimatePresence>
        {winkCount > 0 && (
          <motion.span
            key={winkCount}
            aria-hidden="true"
            initial={{ opacity: 0, y: 0, scale: 0.6 }}
            animate={{ opacity: [0, 1, 0], y: -24, scale: [0.7, 1.2, 1] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7 }}
            className="pointer-events-none absolute -top-2 right-1 text-sm font-extrabold text-[#C34A42]"
          >
            ♥
          </motion.span>
        )}
      </AnimatePresence>
      {mascotSvg}
    </motion.button>
  );
}
