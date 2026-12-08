import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  AlmetOpenMode,
  AlmetPresetId,
  AvatarAccentId,
  AvatarExpression,
  CompanionId,
  HairVariantId,
  OutfitId,
} from '../../types';
import { getAvatarAccentMeta } from './constants';
import {
  ALMET_UTAMA,
  AVATAR_INK,
  CHEEK_FILL,
  TSHIRT_INNER,
  getAlmetPresetMeta,
} from './registry';

export type { AvatarExpression } from '../../types';

export type AvatarPose = 'diam' | 'santai' | 'jalan' | 'lompat' | 'sorak' | 'baca' | 'sapa';

interface CompanionAvatarProps {
  companion: CompanionId;
  outfit: OutfitId;
  hairVariant?: HairVariantId;
  accentColor?: AvatarAccentId;
  almetPreset?: AlmetPresetId;
  almetOpenMode?: AlmetOpenMode;
  hasLanyard?: boolean;
  expression?: AvatarExpression;
  pose?: AvatarPose;
  walkPhase?: number; // 0..1 dalam satu siklus jalan
  facing?: 'left' | 'right';
  reducedMotion?: boolean;
  size?: number;
  className?: string;
  alt?: string;
  mode?: 'standalone' | 'svg-group';
  x?: number;
  y?: number;
  scale?: number;
  speechText?: string;
  showBackdrop?: boolean;
  interactive?: boolean;
  onInteract?: () => void;
  handDrawn?: boolean;
}

const INTERACTION_NOTES = ['Halo!', 'Semangat!', 'Yuk jelajah!', 'UNJ!'] as const;

const LINE_INK = '#231F20';
const SKIN_FILL = '#FFE6D5';
const SKIN_SHADOW = '#F3C7AE';
const HAIR_MAIN = '#333538';
const HAIR_SHADE = '#252629';
const HAIR_HIGHLIGHT = '#4D5054';
const JEJE_BOW_FILL = '#86BF5B';
const BLUSH_COLOR = '#F8A99E';
const WAVE_YELLOW = '#FCD53F';

function getOutfitColors(
  companion: CompanionId,
  outfit: OutfitId,
  accentId?: AvatarAccentId,
  almetPresetId?: AlmetPresetId,
) {
  const accentMeta = getAvatarAccentMeta(accentId);
  const almet = getAlmetPresetMeta(almetPresetId);
  const isUno = companion === 'uno';

  switch (outfit) {
    case 'almamater':
      return {
        body: almetPresetId ? almet.utama : ALMET_UTAMA,
        sleeve: almetPresetId ? almet.utama : ALMET_UTAMA,
        collar: almetPresetId ? almet.kerah : ALMET_UTAMA,
        list: almet.list,
        accent: WAVE_YELLOW,
        inner: TSHIRT_INNER,
        tie: '#1A5B36',
        pants: isUno ? '#333437' : '#2D2E31',
        shoes: isUno ? '#6D6E71' : '#2A2B2E',
      };
    case 'hoodie':
      return isUno
        ? {
            body: '#FFE184',
            sleeve: '#FFE184',
            collar: '#FFF3BD',
            list: '#E5BE53',
            accent: '#FFFFFF',
            inner: '#FFFDF5',
            tie: ALMET_UTAMA,
            pants: '#FFE184',
            shoes: SKIN_FILL,
          }
        : {
            body: '#2E6245',
            sleeve: '#2E6245',
            collar: '#26533A',
            list: '#EBF2E8',
            accent: '#EBF2E8',
            inner: '#FFFDF5',
            tie: '#1D422E',
            pants: '#2D2E31',
            shoes: '#2A2B2E',
          };
    case 'kaus':
      return isUno
        ? {
            body: '#FFF0A8',
            sleeve: '#FFF0A8',
            collar: '#FFE07A',
            list: '#E8C55B',
            accent: '#FFFFFF',
            inner: '#FFF8D6',
            tie: '#134E2B',
            pants: '#FFE184',
            shoes: SKIN_FILL,
          }
        : {
            body: '#3C6E4E',
            sleeve: '#FFF9DF',
            collar: '#FFF9DF',
            list: '#B8D688',
            accent: '#B8D688',
            inner: '#FFF9DF',
            tie: '#295038',
            pants: '#3B6D4E',
            shoes: '#2A2B2E',
          };
    case 'kemeja':
      return {
        body: '#FFFFFF',
        sleeve: '#FAF7F0',
        collar: '#FFFFFF',
        list: '#D6D1C4',
        accent: accentId ? accentMeta.swatchHex : '#1A5B36',
        inner: '#E2EFE3',
        tie: '#1A5B36',
        pants: isUno ? '#333437' : '#2D2E31',
        shoes: isUno ? '#6D6E71' : '#2A2B2E',
      };
  }
}

interface Kinematics {
  bodyBobY: number;
  bodyTiltDeg: number;
  leftLegDeg: number;
  rightLegDeg: number;
  leftLegY: number;
  rightLegY: number;
  leftArmDeg: number;
  rightArmDeg: number;
  headTiltDeg: number;
  shadowScaleX: number;
  isCheering: boolean;
}

function computeKinematics(
  pose: AvatarPose,
  walkPhase: number,
  reducedMotion: boolean,
): Kinematics {
  if (pose === 'sorak') {
    return {
      bodyBobY: reducedMotion ? 0 : -4,
      bodyTiltDeg: -1,
      leftLegDeg: -8,
      rightLegDeg: 8,
      leftLegY: -1.5,
      rightLegY: -1.5,
      leftArmDeg: 78,
      rightArmDeg: -78,
      headTiltDeg: -2,
      shadowScaleX: 0.88,
      isCheering: true,
    };
  }

  if (pose === 'lompat') {
    return {
      bodyBobY: reducedMotion ? -2 : -7,
      bodyTiltDeg: 0,
      leftLegDeg: -12,
      rightLegDeg: 12,
      leftLegY: -3,
      rightLegY: -3,
      leftArmDeg: 70,
      rightArmDeg: -70,
      headTiltDeg: 0,
      shadowScaleX: 0.72,
      isCheering: true,
    };
  }

  if (pose === 'sapa') {
    return {
      bodyBobY: 0,
      bodyTiltDeg: -1,
      leftLegDeg: 0,
      rightLegDeg: 0,
      leftLegY: 0,
      rightLegY: 0,
      leftArmDeg: 76,
      rightArmDeg: -6,
      headTiltDeg: -2,
      shadowScaleX: 0.98,
      isCheering: false,
    };
  }

  if (pose === 'baca') {
    return {
      bodyBobY: 0,
      bodyTiltDeg: 1,
      leftLegDeg: -2,
      rightLegDeg: 2,
      leftLegY: 0,
      rightLegY: 0,
      leftArmDeg: -26,
      rightArmDeg: 26,
      headTiltDeg: 3,
      shadowScaleX: 1,
      isCheering: false,
    };
  }

  if (pose === 'jalan' && !reducedMotion) {
    const rad = walkPhase * Math.PI * 2;
    const stride = Math.sin(rad);
    const bounce = Math.abs(stride);
    return {
      bodyBobY: -bounce * 4,
      bodyTiltDeg: stride * 2,
      leftLegDeg: stride * 16,
      rightLegDeg: -stride * 16,
      leftLegY: Math.max(0, -stride * 1.6),
      rightLegY: Math.max(0, stride * 1.6),
      leftArmDeg: -stride * 18,
      rightArmDeg: stride * 18,
      headTiltDeg: Math.cos(rad) * 2,
      shadowScaleX: 1 - bounce * 0.16,
      isCheering: false,
    };
  }

  return {
    bodyBobY: 0,
    bodyTiltDeg: 0,
    leftLegDeg: 0,
    rightLegDeg: 0,
    leftLegY: 0,
    rightLegY: 0,
    leftArmDeg: pose === 'diam' ? 2 : 6,
    rightArmDeg: pose === 'diam' ? -2 : -6,
    headTiltDeg: pose === 'diam' ? 0 : -1.5,
    shadowScaleX: 1,
    isCheering: false,
  };
}

/**
 * Tangan chibi 5 jari yang sederhana dan bersih (terbuka saat melambai/sorak, santai saat turun).
 */
function renderChibiHand(side: 'left' | 'right', open: boolean) {
  if (side === 'left') {
    if (open) {
      return (
        <g transform="translate(26.5, 86.5) rotate(-18)">
          <path
            d="M2.8 -3.5 C0.5 -5 -1.5 -3.5 -0.8 -1.2 C-3.2 -2.2 -5 -0.5 -3.5 1.3 C-5.3 1.4 -5.4 3.4 -3.2 3.8 C-4.2 5 -2.7 6.3 -0.8 5.2 C0.2 6.4 2.8 5.8 3.8 3.4 C5 1.8 4.6 -1.5 2.8 -3.5 Z"
            fill={SKIN_FILL}
            stroke={LINE_INK}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
        </g>
      );
    }
    return (
      <g transform="translate(28, 86.5)">
        <path
          d="M2.2 -2.6 C0.4 -3.5 -1.6 -2.6 -2.5 -0.8 C-3.4 0.8 -3.2 3.2 -1.2 4.2 C0.6 5.1 2.8 4.4 3.6 2.6 C4.4 0.8 3.9 -1.6 2.2 -2.6 Z"
          fill={SKIN_FILL}
          stroke={LINE_INK}
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <line x1="-1.2" y1="2.2" x2="-0.2" y2="3.8" stroke={LINE_INK} strokeWidth="1.2" strokeLinecap="round" />
        <line x1="0.7" y1="2.6" x2="1.3" y2="4.1" stroke={LINE_INK} strokeWidth="1.2" strokeLinecap="round" />
      </g>
    );
  }

  if (open) {
    return (
      <g transform="translate(93.5, 86.5) rotate(18)">
        <path
          d="M-2.8 -3.5 C-0.5 -5 1.5 -3.5 0.8 -1.2 C3.2 -2.2 5 -0.5 3.5 1.3 C5.3 1.4 5.4 3.4 3.2 3.8 C4.2 5 2.7 6.3 0.8 5.2 C-0.2 6.4 -2.8 5.8 -3.8 3.4 C-5 1.8 -4.6 -1.5 -2.8 -3.5 Z"
          fill={SKIN_FILL}
          stroke={LINE_INK}
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
      </g>
    );
  }
  return (
    <g transform="translate(92, 86.5)">
      <path
        d="M-2.2 -2.6 C-0.4 -3.5 1.6 -2.6 2.5 -0.8 C3.4 0.8 3.2 3.2 1.2 4.2 C-0.6 5.1 -2.8 4.4 -3.6 2.6 C-4.4 0.8 -3.9 -1.6 -2.2 -2.6 Z"
        fill={SKIN_FILL}
        stroke={LINE_INK}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <line x1="1.2" y1="2.2" x2="0.2" y2="3.8" stroke={LINE_INK} strokeWidth="1.2" strokeLinecap="round" />
      <line x1="-0.7" y1="2.6" x2="-1.3" y2="4.1" stroke={LINE_INK} strokeWidth="1.2" strokeLinecap="round" />
    </g>
  );
}

function renderJejeHairBack(hairVariant: HairVariantId) {
  if (hairVariant === 2) {
    return (
      <g>
        <circle cx="28.5" cy="23" r="10.5" fill={HAIR_MAIN} stroke={LINE_INK} strokeWidth="2.5" />
        <path d="M22 19 Q28.5 15 35 19" stroke={HAIR_SHADE} strokeWidth="1.7" strokeLinecap="round" fill="none" />
        <circle cx="91.5" cy="23" r="10.5" fill={HAIR_MAIN} stroke={LINE_INK} strokeWidth="2.5" />
        <path d="M85 19 Q91.5 15 98 19" stroke={HAIR_SHADE} strokeWidth="1.7" strokeLinecap="round" fill="none" />
        <path
          d="M27 52 C24 62 28 70 33 73 C31 65 32 58 34 52 Z"
          fill={HAIR_MAIN}
          stroke={LINE_INK}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <path
          d="M93 52 C96 62 92 70 87 73 C89 65 88 58 86 52 Z"
          fill={HAIR_MAIN}
          stroke={LINE_INK}
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </g>
    );
  }
  if (hairVariant === 3) {
    return (
      <path
        d="M27 38 C23 52 25 65 36 69 L84 69 C95 65 97 52 93 38 Z"
        fill={HAIR_MAIN}
        stroke={LINE_INK}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    );
  }
  // Variant 1: Rambut hitam panjang bergelombang khas Jeje sesuai referensi
  return (
    <g>
      <path
        d="M28 31 C19 42 17 57 22 69 C15 77 16 90 24 96 C27 101 35 101 40 97 L80 97 C85 101 93 101 96 96 C104 90 105 77 98 69 C103 57 101 42 92 31 Z"
        fill={HAIR_MAIN}
        stroke={LINE_INK}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path
        d="M25 66 Q22 77 27 88 M95 66 Q98 77 93 88"
        stroke={HAIR_SHADE}
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
    </g>
  );
}

function renderHairFront(companion: CompanionId, hairVariant: HairVariantId) {
  if (companion === 'uno') {
    if (hairVariant === 2) {
      return (
        <g>
          <path
            d="M26.5 46 C25.5 21 40 10.5 60 10.5 C80 10.5 94.5 21 93.5 46 C90 39 85.5 36 82 40 L78.5 44 C75.5 37 70 31 62 36 C60.8 31 60 27 60 24 C60 27 59.2 31 58 36 C50 31 44.5 37 41.5 44 L38 40 C34.5 36 30 39 26.5 46 Z"
            fill={HAIR_MAIN}
            stroke={LINE_INK}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path
            d="M44 21 Q52 17 58 21 M62 21 Q68 17 76 21"
            stroke={HAIR_HIGHLIGHT}
            strokeWidth="1.6"
            strokeLinecap="round"
            fill="none"
          />
        </g>
      );
    }
    if (hairVariant === 3) {
      return (
        <g>
          <path
            d="M25 45 C23 33 28 23 36 17 L43 12 L50 14 L59 8.5 L66 13 L74 10 L83 16 C90 22 96 32 95 45 C91 40 86 38 82 43 L77 37 L72 44 L66 37 L60 44 L54 37 L48 44 L43 37 L38 43 C34 38 29 40 25 45 Z"
            fill={HAIR_MAIN}
            stroke={LINE_INK}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path
            d="M43 21 Q58 16 76 21"
            stroke={HAIR_HIGHLIGHT}
            strokeWidth="1.6"
            strokeLinecap="round"
            fill="none"
          />
        </g>
      );
    }
    // Variant 1: Rambut hitam berantakan (messy tuft + side spikes) persis karakter Uno referensi
    return (
      <g>
        <path
          d="M27.5 45 C25 40 23.5 34.5 26 29 C23 26.5 24 22.5 28 21.5 C31 15 39 11 49 11 L53 6.5 L59.5 10.5 L65 6.8 L70 11 C80 11 89 15.5 92 22 C96 23 97 27 94 29.5 C96.5 35 95 40.5 92.5 45 C89 37 84 34.5 80 39 L75 33.5 L68.5 41 L62 32 L57 41.5 L51 34 L44 41 L38 35 C34 36 30.5 39.5 27.5 45 Z"
          fill={HAIR_MAIN}
          stroke={LINE_INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path
          d="M42 20.5 Q56 15.5 74 20"
          stroke={HAIR_HIGHLIGHT}
          strokeWidth="1.7"
          strokeLinecap="round"
          fill="none"
        />
      </g>
    );
  }

  // Jeje: Poni bersih + rambut sisi membingkai wajah + pita hijau dengan titik putih mutiara di kanan penonton
  const bangsPath =
    hairVariant === 3
      ? 'M27 46 C26 21 40 11 60 11 C80 11 94 21 93 46 C88 38 83 37 78 42 L72 34 L64 41 L57 34 L49 41 L42 36 C36 37 31 39 27 46 Z'
      : hairVariant === 2
        ? 'M27 46 C26 21 40 11 60 11 C80 11 94 21 93 46 C88 38 83 36 78 41 L71 34 L63 40 L57 33 L49 40 L41 35 C35 36 31 39 27 46 Z'
        : 'M26.5 47 C25.5 20.5 40 10.5 60 10.5 C80 10.5 94.5 20.5 93.5 47 C89 39 84 37 79 42 L73 33.5 L65 41 L58 33.5 L50 41 L42 35.5 C36 37 31 40 26.5 47 Z';

  return (
    <g>
      <path
        d={bangsPath}
        fill={HAIR_MAIN}
        stroke={LINE_INK}
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path
        d="M44 19.5 Q58 15.5 74 19.5"
        stroke={HAIR_HIGHLIGHT}
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
      />
      {/* Pita hijau Jeje dengan pusat putih mutiara */}
      <g transform="translate(77.5, 25.5) rotate(14)">
        <path
          d="M-6.5 -3 L0 0 L-6.5 3 Q-8.2 0 -6.5 -3 Z"
          fill={JEJE_BOW_FILL}
          stroke={LINE_INK}
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <path
          d="M6.5 -3 L0 0 L6.5 3 Q8.2 0 6.5 -3 Z"
          fill={JEJE_BOW_FILL}
          stroke={LINE_INK}
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <circle cx="0" cy="0" r="2.1" fill="#FFFFFF" stroke={LINE_INK} strokeWidth="1.4" />
      </g>
    </g>
  );
}

function renderEyesAndBrows(
  companion: CompanionId,
  effExpression: AvatarExpression,
  shouldBlink: boolean,
) {
  const isUno = companion === 'uno';
  const irisDark = isUno ? '#B66A0D' : '#4E823D';
  const irisMid = isUno ? '#E79F24' : '#78B25D';
  const irisLight = isUno ? '#F8CC54' : '#BBE088';

  const drawSparkleEye = (cx: number, cy: number, isLeftEye: boolean, radiusScale = 1) => (
    <g transform={`translate(${cx}, ${cy}) scale(${radiusScale})`}>
      <ellipse cx="0" cy="0" rx="5.3" ry="6" fill={LINE_INK} />
      <ellipse cx="0" cy="0.6" rx="4.1" ry="4.7" fill={irisMid} />
      <path d="M-3.9 -0.8 A4 4 0 0 1 3.9 -0.8 L3.4 -2.3 Q0 -3.5 -3.4 -2.3 Z" fill={irisDark} />
      <ellipse cx="0" cy="2.6" rx="2.8" ry="1.65" fill={irisLight} />
      <circle cx="0" cy="0.2" r="1.55" fill={LINE_INK} opacity="0.72" />
      <circle cx="-1.9" cy="-2.2" r="1.85" fill="#FFFFFF" />
      <circle cx="1.9" cy="1.8" r="0.95" fill="#FFFFFF" />
      {!isUno && (
        <path
          d={isLeftEye ? 'M-5.2 -2.6 Q-6.2 -4.5 -4.2 -5.2' : 'M5.2 -2.6 Q6.2 -4.5 4.2 -5.2'}
          stroke={LINE_INK}
          strokeWidth="1.6"
          strokeLinecap="round"
          fill="none"
        />
      )}
    </g>
  );

  if (effExpression === 'datar') {
    return (
      <g>
        <path d="M39 40.5 H50" stroke={LINE_INK} strokeWidth="1.9" strokeLinecap="round" />
        <path d="M70 40.5 H81" stroke={LINE_INK} strokeWidth="1.9" strokeLinecap="round" />
        {[45, 75].map((cx) => (
          <g key={cx} transform={`translate(${cx}, 48.5)`}>
            <ellipse cx="0" cy="0.8" rx="4.9" ry="3.8" fill={irisMid} />
            <ellipse cx="0" cy="1.9" rx="3.1" ry="1.6" fill={irisLight} />
            <rect x="-5.5" y="-5" width="11" height="5" fill={SKIN_FILL} />
            <path d="M-5.2 0 H5.2" stroke={LINE_INK} strokeWidth="2.2" strokeLinecap="round" />
            <path d="M-4.9 0 A4.9 3.8 0 0 0 4.9 0" stroke={LINE_INK} strokeWidth="1.8" fill="none" />
            <circle cx="-2" cy="1.1" r="0.95" fill="#FFFFFF" />
          </g>
        ))}
      </g>
    );
  }

  if (effExpression === 'marah') {
    return (
      <g>
        {drawSparkleEye(45.5, 48, true, 0.94)}
        {drawSparkleEye(74.5, 48, false, 0.94)}
        <path d="M39.5 40.5 L51 44.2" stroke={LINE_INK} strokeWidth="2.3" strokeLinecap="round" />
        <path d="M80.5 40.5 L69 44.2" stroke={LINE_INK} strokeWidth="2.3" strokeLinecap="round" />
      </g>
    );
  }

  if (effExpression === 'nangis' || effExpression === 'sedih') {
    return (
      <g>
        <path d="M39 42.5 Q45 39.5 50 38.5" stroke={LINE_INK} strokeWidth="2.1" strokeLinecap="round" fill="none" />
        <path d="M81 42.5 Q75 39.5 70 38.5" stroke={LINE_INK} strokeWidth="2.1" strokeLinecap="round" fill="none" />
        {drawSparkleEye(45.5, 48.5, true, 0.96)}
        {drawSparkleEye(74.5, 48.5, false, 0.96)}
        {effExpression === 'nangis' && (
          <g>
            <path
              d="M39 51 C35 54 34 61 36.5 64 C39 65 42.5 61 43 54 Z"
              fill="#BFEAFF"
              stroke="#6DB6DE"
              strokeWidth="1.3"
              opacity="0.92"
            />
            <path
              d="M81 51 C85 54 86 61 83.5 64 C81 65 77.5 61 77 54 Z"
              fill="#BFEAFF"
              stroke="#6DB6DE"
              strokeWidth="1.3"
              opacity="0.92"
            />
            <circle cx="42" cy="51.8" r="1.7" fill="#FFFFFF" />
            <circle cx="78" cy="51.8" r="1.7" fill="#FFFFFF" />
          </g>
        )}
      </g>
    );
  }

  if (effExpression === 'semangat') {
    return (
      <g>
        <path d="M40.5 39 Q45.5 36.5 50.5 39" stroke={LINE_INK} strokeWidth="1.9" strokeLinecap="round" fill="none" />
        <path d="M69.5 39 Q74.5 36.5 79.5 39" stroke={LINE_INK} strokeWidth="1.9" strokeLinecap="round" fill="none" />
        <path d="M40 48.5 Q45.5 41.5 51 48.5" stroke={LINE_INK} strokeWidth="2.8" strokeLinecap="round" fill="none" />
        <path d="M69 48.5 Q74.5 41.5 80 48.5" stroke={LINE_INK} strokeWidth="2.8" strokeLinecap="round" fill="none" />
      </g>
    );
  }

  if (effExpression === 'ngantuk') {
    return (
      <g>
        <path d="M40 48.5 Q45.5 52.5 51 48.5" stroke={LINE_INK} strokeWidth="2.5" strokeLinecap="round" fill="none" />
        <path d="M69 48.5 Q74.5 52.5 80 48.5" stroke={LINE_INK} strokeWidth="2.5" strokeLinecap="round" fill="none" />
      </g>
    );
  }

  if (effExpression === 'kedip') {
    return (
      <g>
        <path d="M40.5 39 Q45.5 36.8 50 39" stroke={LINE_INK} strokeWidth="1.9" strokeLinecap="round" fill="none" />
        <path d="M70 39 Q74.5 36.8 79.5 39" stroke={LINE_INK} strokeWidth="1.9" strokeLinecap="round" fill="none" />
        {drawSparkleEye(45.5, 48, true)}
        <path d="M69.5 48.2 Q74.5 42.5 79.5 48.2" stroke={LINE_INK} strokeWidth="2.7" strokeLinecap="round" fill="none" />
      </g>
    );
  }

  return (
    <g className={shouldBlink ? 'chibi-eye-blink' : undefined}>
      <path d="M40.5 39 Q45.5 36.8 50 39" stroke={LINE_INK} strokeWidth="1.8" strokeLinecap="round" fill="none" />
      <path d="M70 39 Q74.5 36.8 79.5 39" stroke={LINE_INK} strokeWidth="1.8" strokeLinecap="round" fill="none" />
      {drawSparkleEye(45.5, 48, true)}
      {drawSparkleEye(74.5, 48, false)}
    </g>
  );
}

function renderMouthAndFX(effExpression: AvatarExpression) {
  switch (effExpression) {
    case 'ceria':
    case 'semangat':
      return (
        <>
          <path
            d="M55 55.2 Q60 63.5 65 55.2 Z"
            fill="#C96460"
            stroke={LINE_INK}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M56.6 59.5 Q60 62.2 63.4 59.5" fill="#F4A39D" />
        </>
      );
    case 'nangis':
      return (
        <>
          <path
            d="M53.5 58.8 C54.5 55.5 65.5 55.5 66.5 58.8 C67 61.5 63.5 62.8 60 61.8 C56.5 62.8 53 61.5 53.5 58.8 Z"
            fill="#E8746C"
            stroke={LINE_INK}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <g fill="#BFEAFF" stroke="#5A9FC8" strokeWidth="1.2">
            <ellipse cx="97.5" cy="54" rx="2.4" ry="1.4" transform="rotate(-25 97.5 54)" />
            <ellipse cx="101.5" cy="59.5" rx="2.6" ry="1.5" transform="rotate(15 101.5 59.5)" />
          </g>
        </>
      );
    case 'datar':
      return (
        <>
          <path d="M57 58 H63" stroke={LINE_INK} strokeWidth="2" strokeLinecap="round" />
          <path
            d="M96 57.5 C96 55.5 99.5 55.5 99.5 58 C99.5 60.8 94.5 60.8 94.5 57.2 C94.5 53.5 101 53 101.5 57.5"
            fill="none"
            stroke={LINE_INK}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </>
      );
    case 'marah':
      return (
        <>
          <path
            d="M55.5 59.5 Q60 55.5 64.5 59.5 Q60 61.2 55.5 59.5 Z"
            fill="#E06E68"
            stroke={LINE_INK}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <g stroke="#D94D33" strokeWidth="2.1" strokeLinecap="round" fill="none">
            <path d="M77 24 Q79.5 27.5 83 27.5" />
            <path d="M85.5 23.5 Q83.5 27.5 87 30.5" />
            <path d="M76.5 31.5 Q80 29.5 83.5 33" />
          </g>
          <path
            d="M95 57 C93 57 92.5 54.5 94.5 54 C95.5 52 99 52 99.5 54.5 C101.5 54.8 101.2 57.5 99 57.5 Z"
            fill="#FFFDF8"
            stroke={LINE_INK}
            strokeWidth="1.4"
          />
        </>
      );
    case 'sedih':
      return (
        <path
          d="M55.5 60 Q60 56.5 64.5 60"
          stroke={LINE_INK}
          strokeWidth="2.1"
          strokeLinecap="round"
          fill="none"
        />
      );
    case 'bingung':
      return (
        <>
          <path
            d="M56 58.5 Q60 56.5 64 58.5"
            stroke={LINE_INK}
            strokeWidth="2.1"
            strokeLinecap="round"
            fill="none"
          />
          <text
            x="92"
            y="29"
            fill="#C92030"
            fontSize="15"
            fontWeight="700"
            fontFamily="Poppins, sans-serif"
          >
            ?
          </text>
        </>
      );
    case 'ngantuk':
      return (
        <>
          <ellipse cx="60" cy="58.5" rx="2.5" ry="1.8" fill="#E69285" stroke={LINE_INK} strokeWidth="1.5" />
          <text
            x="91"
            y="29"
            fill="#17633B"
            fontSize="13"
            fontWeight="700"
            fontFamily="Poppins, sans-serif"
          >
            z
          </text>
        </>
      );
    case 'kedip':
    case 'senang':
    default:
      return (
        <path
          d="M55.5 56.8 Q60 60.8 64.5 56.8"
          stroke={LINE_INK}
          strokeWidth="2.1"
          strokeLinecap="round"
          fill="none"
        />
      );
  }
}

function AvatarVectorBody({
  companion,
  outfit,
  hairVariant = 1,
  accentColor,
  almetPreset,
  almetOpenMode = 'ditutup',
  hasLanyard = false,
  expression,
  pose = 'diam',
  walkPhase = 0,
  reducedMotion = false,
  showBackdrop = true,
  allowBlink = true,
}: {
  companion: CompanionId;
  outfit: OutfitId;
  hairVariant?: HairVariantId;
  accentColor?: AvatarAccentId;
  almetPreset?: AlmetPresetId;
  almetOpenMode?: AlmetOpenMode;
  hasLanyard?: boolean;
  expression: AvatarExpression;
  pose?: AvatarPose;
  walkPhase?: number;
  reducedMotion?: boolean;
  showBackdrop?: boolean;
  allowBlink?: boolean;
}) {
  const colors = getOutfitColors(companion, outfit, accentColor, almetPreset);
  const accentMeta = getAvatarAccentMeta(accentColor);
  const isUno = companion === 'uno';
  const bgCircle = accentColor
    ? accentMeta.backdropHex
    : isUno
      ? '#FFF7E0'
      : '#E9F4EA';

  const effExpression: AvatarExpression =
    pose === 'sorak' || pose === 'lompat'
      ? expression === 'marah' || expression === 'nangis' || expression === 'datar'
        ? expression
        : 'ceria'
      : expression;

  const k = computeKinematics(pose, walkPhase, reducedMotion);
  const shouldBlink =
    allowBlink &&
    !reducedMotion &&
    pose !== 'jalan' &&
    (effExpression === 'ceria' || effExpression === 'senang' || effExpression === 'bingung');

  const isWavingLeft = pose === 'sapa' || pose === 'sorak' || pose === 'lompat';
  const isWavingRight = pose === 'sorak' || pose === 'lompat';
  const hasWhiteCuff = outfit === 'almamater' || outfit === 'kemeja';

  return (
    <>
      {showBackdrop && (
        <>
          <circle
            cx="60"
            cy="60"
            r="55.5"
            fill={bgCircle}
            stroke={AVATAR_INK}
            strokeWidth="3"
          />
          <path
            d="M12 89 Q38 79 62 84 T109 82 A54 54 0 0 1 12 89 Z"
            fill="#8DC792"
            opacity="0.7"
          />
        </>
      )}

      {/* Bayangan alas lembut */}
      <g transform={`translate(60, 113.5) scale(${k.shadowScaleX.toFixed(3)}, 1)`}>
        <ellipse cx="0" cy="0" rx="22" ry="3.8" fill={LINE_INK} opacity="0.14" />
      </g>

      {/* Tanda lambaian kuning cerah khas pose sapa */}
      {pose === 'sapa' && (
        <g fill={WAVE_YELLOW}>
          <path d="M12.5 54 L20.5 59.5 L19 61.8 L11.2 57.5 Z" />
          <path d="M10.5 64 L19.5 65.2 L19.2 67.6 L10.2 67.2 Z" />
        </g>
      )}

      {/* Grup tubuh chibi */}
      <g transform={`translate(0, ${k.bodyBobY.toFixed(2)}) rotate(${k.bodyTiltDeg.toFixed(2)} 60 95)`}>
        {/* Rambut belakang Jeje */}
        {!isUno && (
          <g transform={`rotate(${k.headTiltDeg.toFixed(2)} 60 64)`}>
            {renderJejeHairBack(hairVariant)}
          </g>
        )}

        {/* Kaki kiri */}
        <g transform={`translate(0, ${k.leftLegY.toFixed(2)}) rotate(${k.leftLegDeg.toFixed(2)} 50 93)`}>
          {isUno && (outfit === 'hoodie' || outfit === 'kaus') ? (
            <>
              <rect
                x="44"
                y="92"
                width="13.5"
                height="12"
                rx="4.5"
                fill={colors.pants}
                stroke={LINE_INK}
                strokeWidth="2.3"
              />
              <line x1="46.5" y1="93" x2="46.5" y2="102" stroke="#FFFFFF" strokeWidth="1.6" />
              <path
                d="M45 103 C44.5 109.5 47 112.5 51.2 112.5 C55 112.5 56.5 109.5 56 103 Z"
                fill={SKIN_FILL}
                stroke={LINE_INK}
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
            </>
          ) : isUno ? (
            <>
              {/* Celana panjang hitam Uno */}
              <path
                d="M43 90 H59.5 V109.5 H41.5 Z"
                fill={colors.pants}
                stroke={LINE_INK}
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              {/* Sepatu gelap Uno */}
              <path
                d="M42 109.5 H59 C59 113 55 114 50.5 114 C46 114 42 112.8 42 109.5 Z"
                fill={colors.shoes}
                stroke={LINE_INK}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
            </>
          ) : (
            <>
              {/* Kaki Jeje + kaus kaki putih + sepatu hitam */}
              <path
                d="M44.5 96 H56.5 V105.5 H44.5 Z"
                fill={SKIN_FILL}
                stroke={LINE_INK}
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
              <path
                d="M44.5 104 H56.5 V108.5 H44.5 Z"
                fill="#FFFFFF"
                stroke={LINE_INK}
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M44 108 C44 112 46.8 113.5 50.5 113.5 C54.2 113.5 56.8 112 56.8 108 Z"
                fill={colors.shoes}
                stroke={LINE_INK}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
            </>
          )}
        </g>

        {/* Kaki kanan */}
        <g transform={`translate(0, ${k.rightLegY.toFixed(2)}) rotate(${k.rightLegDeg.toFixed(2)} 70 93)`}>
          {isUno && (outfit === 'hoodie' || outfit === 'kaus') ? (
            <>
              <rect
                x="62.5"
                y="92"
                width="13.5"
                height="12"
                rx="4.5"
                fill={colors.pants}
                stroke={LINE_INK}
                strokeWidth="2.3"
              />
              <line x1="73.5" y1="93" x2="73.5" y2="102" stroke="#FFFFFF" strokeWidth="1.6" />
              <path
                d="M64 103 C63.5 109.5 65 112.5 68.8 112.5 C73 112.5 75.5 109.5 75 103 Z"
                fill={SKIN_FILL}
                stroke={LINE_INK}
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
            </>
          ) : isUno ? (
            <>
              <path
                d="M60.5 90 H77 L78.5 109.5 H60.5 Z"
                fill={colors.pants}
                stroke={LINE_INK}
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
              <path
                d="M61 109.5 H78 C78 112.8 74 114 69.5 114 C65 114 61 113 61 109.5 Z"
                fill={colors.shoes}
                stroke={LINE_INK}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
            </>
          ) : (
            <>
              <path
                d="M63.5 96 H75.5 V105.5 H63.5 Z"
                fill={SKIN_FILL}
                stroke={LINE_INK}
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
              <path
                d="M63.5 104 H75.5 V108.5 H63.5 Z"
                fill="#FFFFFF"
                stroke={LINE_INK}
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M63.2 108 C63.2 112 65.8 113.5 69.5 113.5 C73.2 113.5 76 112 76 108 Z"
                fill={colors.shoes}
                stroke={LINE_INK}
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
            </>
          )}
        </g>

        {/* Lengan kiri + cuff putih + tangan 5 jari */}
        <g transform={`rotate(${k.leftArmDeg.toFixed(2)} 42 73)`}>
          {renderChibiHand('left', isWavingLeft)}
          {hasWhiteCuff && (
            <path
              d="M32 80.5 L35.8 84.3 L33.5 86.4 L29.8 82.6 Z"
              fill="#FFFFFF"
              stroke={LINE_INK}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          )}
          <path
            d="M42.5 71 L30 81.2 L34.8 86 L45.5 78.5 Z"
            fill={colors.sleeve}
            stroke={LINE_INK}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {!isUno && outfit === 'hoodie' && (
            <>
              <line x1="34" y1="78" x2="37.5" y2="83.5" stroke="#FFFFFF" strokeWidth="1.4" />
              <line x1="36.5" y1="76.5" x2="40" y2="82" stroke="#FFFFFF" strokeWidth="1.4" />
            </>
          )}
          {isUno && outfit === 'kaus' && (
            <line x1="33.5" y1="78" x2="37.5" y2="83.5" stroke="#F4C842" strokeWidth="1.8" />
          )}
        </g>

        {/* Lengan kanan + cuff putih + tangan 5 jari */}
        <g transform={`rotate(${k.rightArmDeg.toFixed(2)} 78 73)`}>
          {renderChibiHand('right', isWavingRight)}
          {hasWhiteCuff && (
            <path
              d="M88 80.5 L84.2 84.3 L86.5 86.4 L90.2 82.6 Z"
              fill="#FFFFFF"
              stroke={LINE_INK}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          )}
          <path
            d="M77.5 71 L90 81.2 L85.2 86 L74.5 78.5 Z"
            fill={colors.sleeve}
            stroke={LINE_INK}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {!isUno && outfit === 'hoodie' && (
            <>
              <line x1="86" y1="78" x2="82.5" y2="83.5" stroke="#FFFFFF" strokeWidth="1.4" />
              <line x1="83.5" y1="76.5" x2="80" y2="82" stroke="#FFFFFF" strokeWidth="1.4" />
            </>
          )}
          {isUno && outfit === 'kaus' && (
            <line x1="86.5" y1="78" x2="82.5" y2="83.5" stroke="#F4C842" strokeWidth="1.8" />
          )}
        </g>

        {/* Rok lipit hitam Jeje */}
        {!isUno && (
          <>
            <path
              d="M42.5 88.5 L77.5 88.5 L83.5 101 Q60 103.5 36.5 101 Z"
              fill={outfit === 'kaus' ? '#3B6D4E' : colors.pants}
              stroke={LINE_INK}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            {outfit === 'kaus' ? (
              <g stroke="#649C76" strokeWidth="1.5" opacity="0.85">
                <line x1="48" y1="89" x2="45" y2="102" />
                <line x1="60" y1="89" x2="60" y2="102.5" />
                <line x1="72" y1="89" x2="75" y2="102" />
                <line x1="39" y1="95" x2="81" y2="95" />
                <line x1="37" y1="99" x2="83" y2="99" />
              </g>
            ) : (
              <g stroke="#17181A" strokeWidth="1.4" opacity="0.75">
                <line x1="47" y1="90" x2="43.5" y2="101.2" />
                <line x1="53.5" y1="90" x2="52" y2="102" />
                <line x1="60" y1="90" x2="60" y2="102.2" />
                <line x1="66.5" y1="90" x2="68" y2="102" />
                <line x1="73" y1="90" x2="76.5" y2="101.2" />
              </g>
            )}
          </>
        )}

        {/* Badan Baju / Blazer */}
        <path
          d={
            isUno
              ? 'M42 91 C41 78 46.5 69.5 60 69.5 C73.5 69.5 79 78 78 91 Q60 92.5 42 91 Z'
              : 'M42.5 90 C41.5 77.5 47 69.5 60 69.5 C73 69.5 78.5 77.5 77.5 90 Q60 91.5 42.5 90 Z'
          }
          fill={colors.body}
          stroke={LINE_INK}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {/* Detail Seragam Almamater Blazer UNJ */}
        {outfit === 'almamater' && (
          <>
            {almetOpenMode === 'dibuka' ? (
              <>
                <path
                  d="M54 70 L66 70 L66 90.5 Q60 91.5 54 90.5 Z"
                  fill="#FFFFFF"
                  stroke={LINE_INK}
                  strokeWidth="1.8"
                />
                <path
                  d="M58.4 71.5 L61.6 71.5 L62.2 84.5 L60 88.5 L57.8 84.5 Z"
                  fill={colors.tie}
                  stroke={LINE_INK}
                  strokeWidth="1.3"
                  strokeLinejoin="round"
                />
                <path
                  d="M53.5 70 L58 75 L55.5 77 L53.5 72 Z"
                  fill="#FFFFFF"
                  stroke={LINE_INK}
                  strokeWidth="1.3"
                  strokeLinejoin="round"
                />
                <path
                  d="M66.5 70 L62 75 L64.5 77 L66.5 72 Z"
                  fill="#FFFFFF"
                  stroke={LINE_INK}
                  strokeWidth="1.3"
                  strokeLinejoin="round"
                />
                <path d="M49 70 L55.5 85 L54 70 Z" fill={colors.collar} stroke={LINE_INK} strokeWidth="1.6" strokeLinejoin="round" />
                <path d="M71 70 L64.5 85 L66 70 Z" fill={colors.collar} stroke={LINE_INK} strokeWidth="1.6" strokeLinejoin="round" />
              </>
            ) : (
              <>
                {/* V-neck kemeja putih & dasi hijau */}
                <path
                  d="M54 70 L60 82 L66 70 Z"
                  fill="#FFFFFF"
                  stroke={LINE_INK}
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
                <path
                  d="M58.4 71 L61.6 71 L61.8 78.5 L60 81.5 L58.2 78.5 Z"
                  fill={colors.tie}
                  stroke={LINE_INK}
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M54.5 70 L58.3 74.5 L56.5 76 L54.2 71.8 Z"
                  fill="#FFFFFF"
                  stroke={LINE_INK}
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M65.5 70 L61.7 74.5 L63.5 76 L65.8 71.8 Z"
                  fill="#FFFFFF"
                  stroke={LINE_INK}
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
                {/* Kerah blazer berlekuk */}
                <path
                  d="M49.5 70 L53 76.5 L51 77.5 L59.5 82.5 L54 70 Z"
                  fill={colors.collar}
                  stroke={LINE_INK}
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                <path
                  d="M70.5 70 L67 76.5 L69 77.5 L60.5 82.5 L66 70 Z"
                  fill={colors.collar}
                  stroke={LINE_INK}
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                {/* Garis tengah + kancing tunggal */}
                <line x1="60" y1="82" x2="60" y2="91" stroke={LINE_INK} strokeWidth="1.6" />
                <circle cx="60" cy="85" r="1.45" fill="#2A2B2E" stroke={LINE_INK} strokeWidth="0.8" />
                {/* Dua saku blazer kiri dan kanan */}
                <rect x="44.8" y="83.6" width="8.8" height="2.4" rx="0.7" fill={colors.list} stroke={LINE_INK} strokeWidth="1.3" />
                <rect x="66.4" y="83.6" width="8.8" height="2.4" rx="0.7" fill={colors.list} stroke={LINE_INK} strokeWidth="1.3" />
              </>
            )}
            {/* Emblem kuning wreath UNJ di dada kiri pemakai (kanan penonton) */}
            <g transform="translate(69.5, 78.6)">
              <circle cx="0" cy="0" r="3.4" fill="none" stroke={WAVE_YELLOW} strokeWidth="1.7" strokeDasharray="13 2.5" />
              <path d="M0 -2.1 L1.6 1.2 L0 2.1 L-1.6 1.2 Z" fill={WAVE_YELLOW} />
            </g>
          </>
        )}

        {outfit === 'hoodie' && (
          <>
            <path d="M48 71 Q60 78 72 71" fill={colors.collar} stroke={LINE_INK} strokeWidth="1.8" />
            <line x1="55" y1="75.5" x2="55" y2="84" stroke={colors.accent} strokeWidth="1.8" strokeLinecap="round" />
            <line x1="65" y1="75.5" x2="65" y2="84" stroke={colors.accent} strokeWidth="1.8" strokeLinecap="round" />
            <path
              d="M50 84 H70 L72 90 Q60 91.5 48 90 Z"
              fill={colors.body}
              stroke={LINE_INK}
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
          </>
        )}

        {outfit === 'kaus' && isUno && (
          <>
            <path d="M51 70 L60 76.5 L69 70" fill={colors.collar} stroke={LINE_INK} strokeWidth="1.8" strokeLinejoin="round" />
            <line x1="60" y1="76.5" x2="60" y2="82.5" stroke={LINE_INK} strokeWidth="1.6" />
            <circle cx="60" cy="78.5" r="0.9" fill={LINE_INK} />
            <circle cx="60" cy="81.2" r="0.9" fill={LINE_INK} />
            <rect x="65" y="78" width="6.5" height="6" rx="1.4" fill="#FFF8D6" stroke={LINE_INK} strokeWidth="1.4" />
            <line x1="42.5" y1="89.5" x2="77.5" y2="89.5" stroke="#FFE07A" strokeWidth="2.4" />
          </>
        )}

        {outfit === 'kaus' && !isUno && (
          <>
            <rect x="47" y="70" width="26" height="10" rx="3" fill={colors.inner} stroke={LINE_INK} strokeWidth="1.6" />
            <rect x="49.5" y="70" width="4.2" height="14" fill="#3B6D4E" stroke={LINE_INK} strokeWidth="1.5" />
            <rect x="66.3" y="70" width="4.2" height="14" fill="#3B6D4E" stroke={LINE_INK} strokeWidth="1.5" />
            <rect x="48.5" y="77.5" width="23" height="12" rx="2" fill="#3B6D4E" stroke={LINE_INK} strokeWidth="1.8" />
            <path d="M56.5 82 L60 83.8 L56.5 85.5 Z" fill={JEJE_BOW_FILL} stroke={LINE_INK} strokeWidth="1.1" />
            <path d="M63.5 82 L60 83.8 L63.5 85.5 Z" fill={JEJE_BOW_FILL} stroke={LINE_INK} strokeWidth="1.1" />
          </>
        )}

        {outfit === 'kemeja' && (
          <>
            <path d="M51 70 L60 79 L69 70" fill="#FFFFFF" stroke={LINE_INK} strokeWidth="1.8" strokeLinejoin="round" />
            <path d="M58.3 71.5 L61.7 71.5 L61.3 87.5 L60 89 L58.7 87.5 Z" fill={colors.accent} stroke={LINE_INK} strokeWidth="1.3" strokeLinejoin="round" />
          </>
        )}

        {/* Lanyard KTM UNJ opsional */}
        {hasLanyard && (
          <g>
            <path
              d="M53 70.5 L60 84.5 L67 70.5"
              fill="none"
              stroke="#C92030"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect x="56.5" y="84.5" width="7" height="8.5" rx="1.5" fill="#FAF7ED" stroke={LINE_INK} strokeWidth="1.5" />
            <rect x="58" y="86.2" width="4" height="2" fill="#17633B" />
            <rect x="58" y="89.2" width="4" height="1.4" fill={WAVE_YELLOW} />
          </g>
        )}

        {/* Buku panduan kampus untuk pose membaca */}
        {pose === 'baca' && (
          <g transform="translate(60, 87) rotate(-3)">
            <path
              d="M-19 -5 L0 -1.5 L19 -5 L17 10 L0 13.5 L-17 10 Z"
              fill="#FAF7ED"
              stroke={LINE_INK}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path d="M-19 -5 L0 -1.5 L0 13.5 L-17 10 Z" fill="#E2EFE3" stroke={LINE_INK} strokeWidth="1.6" />
            <path d="M0 -1.5 L19 -5 L17 10 L0 13.5 Z" fill="#FFFDF5" stroke={LINE_INK} strokeWidth="1.6" />
          </g>
        )}

        {/* Leher mungil */}
        <rect
          x="55"
          y="63.5"
          width="10"
          height="8.5"
          rx="4"
          fill={SKIN_FILL}
          stroke={LINE_INK}
          strokeWidth="2.2"
        />
        <ellipse cx="60" cy="66.5" rx="4.2" ry="1.4" fill={SKIN_SHADOW} />

        {/* Kepala bulat chibi */}
        <g transform={`rotate(${k.headTiltDeg.toFixed(2)} 60 64)`}>
          {/* Telinga mungil */}
          <circle cx="30" cy="48.5" r="5" fill={SKIN_FILL} stroke={LINE_INK} strokeWidth="2.4" />
          <circle cx="90" cy="48.5" r="5" fill={SKIN_FILL} stroke={LINE_INK} strokeWidth="2.4" />

          {/* Wajah bulat */}
          <path
            d="M60 18 C79 18 90.5 29 90.5 45.5 C90.5 59.5 77.5 67 60 67 C42.5 67 29.5 59.5 29.5 45.5 C29.5 29 41 18 60 18 Z"
            fill={SKIN_FILL}
            stroke={LINE_INK}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />

          {/* Pipi merona lembut */}
          <ellipse cx="41" cy="54" rx="5.5" ry="3" fill={BLUSH_COLOR} opacity="0.65" />
          <ellipse cx="79" cy="54" rx="5.5" ry="3" fill={BLUSH_COLOR} opacity="0.65" />

          {/* Mata & Alis */}
          {renderEyesAndBrows(companion, effExpression, shouldBlink)}

          {/* Rambut depan + poni + pita Jeje */}
          {renderHairFront(companion, hairVariant)}

          {/* Mulut & Efek ekspresi */}
          {renderMouthAndFX(effExpression)}
        </g>
      </g>
    </>
  );
}

export function CompanionAvatar({
  companion,
  outfit,
  hairVariant = 1,
  accentColor,
  almetPreset,
  almetOpenMode,
  hasLanyard,
  expression = 'ceria',
  pose = 'diam',
  walkPhase = 0,
  facing = 'right',
  reducedMotion = false,
  size = 96,
  className = '',
  alt,
  mode = 'standalone',
  x = 0,
  y = 0,
  scale = 1,
  speechText,
  showBackdrop,
  interactive = false,
  onInteract,
}: CompanionAvatarProps) {
  const [notes, setNotes] = useState<{ id: number; text: string; offsetX: number }[]>([]);

  if (mode === 'svg-group') {
    const labelText = speechText ? speechText.slice(0, 34) : '';
    const bubbleWidth = Math.max(138, labelText.length * 8.4 + 28);

    return (
      <g
        transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${scale})`}
        className={`pointer-events-none ${className}`}
      >
        {labelText && (
          <g transform="translate(0, -136)">
            <rect
              x={-bubbleWidth / 2}
              y="-28"
              width={bubbleWidth}
              height="38"
              rx="14"
              fill="#FAF7ED"
              stroke={AVATAR_INK}
              strokeWidth="2.5"
            />
            <path
              d="M-8 10 L0 21 L8 10 Z"
              fill="#FAF7ED"
              stroke={AVATAR_INK}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <line x1="-6.5" y1="10" x2="6.5" y2="10" stroke="#FAF7ED" strokeWidth="4" />
            <text
              x="0"
              y="-3"
              textAnchor="middle"
              fill={AVATAR_INK}
              fontSize="15"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="700"
            >
              {labelText}
            </text>
          </g>
        )}

        <g
          style={{
            transform: facing === 'left' ? 'scaleX(-1)' : 'scaleX(1)',
            transition: reducedMotion ? undefined : 'transform 120ms ease',
            transformOrigin: '0px 0px',
          }}
        >
          <g transform="translate(-60, -114)">
            <AvatarVectorBody
              companion={companion}
              outfit={outfit}
              hairVariant={hairVariant}
              accentColor={accentColor}
              almetPreset={almetPreset}
              almetOpenMode={almetOpenMode}
              hasLanyard={hasLanyard}
              expression={expression}
              pose={pose}
              walkPhase={walkPhase}
              reducedMotion={reducedMotion}
              showBackdrop={showBackdrop ?? false}
              allowBlink={false}
            />
          </g>
        </g>
      </g>
    );
  }

  const label = alt ?? `Karakter pendamping ${companion === 'uno' ? 'Uno' : 'Jeje'}`;
  const breatheClass =
    !reducedMotion && pose !== 'jalan' && size >= 64 ? 'chibi-idle-breathe' : '';

  const svgNode = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      role="img"
      aria-label={label}
      className={`shrink-0 select-none ${breatheClass} ${className}`}
    >
      <AvatarVectorBody
        companion={companion}
        outfit={outfit}
        hairVariant={hairVariant}
        accentColor={accentColor}
        almetPreset={almetPreset}
        almetOpenMode={almetOpenMode}
        hasLanyard={hasLanyard}
        expression={expression}
        pose={pose}
        walkPhase={walkPhase}
        reducedMotion={reducedMotion}
        showBackdrop={showBackdrop ?? true}
        allowBlink={size >= 44}
      />
    </svg>
  );

  if (!interactive) {
    return svgNode;
  }

  const triggerReaction = () => {
    const id = Date.now() + Math.random();
    const text = INTERACTION_NOTES[Math.floor(Math.random() * INTERACTION_NOTES.length)];
    const offsetX = Math.round((Math.random() - 0.5) * 40);
    setNotes((prev) => [...prev.slice(-2), { id, text, offsetX }]);
    window.setTimeout(() => {
      setNotes((prev) => prev.filter((item) => item.id !== id));
    }, 850);
    onInteract?.();
  };

  return (
    <motion.button
      type="button"
      onClick={triggerReaction}
      whileHover={reducedMotion ? undefined : { scale: 1.07, y: -4, rotate: -1.5 }}
      whileTap={reducedMotion ? undefined : { scale: 0.91, y: 2 }}
      transition={{ type: 'spring', stiffness: 420, damping: 18 }}
      aria-label={label}
      className="relative inline-flex items-center justify-center rounded-full cursor-pointer"
    >
      <AnimatePresence>
        {notes.map((note) => (
          <motion.span
            key={note.id}
            aria-hidden="true"
            initial={{ opacity: 0, y: 0, x: note.offsetX }}
            animate={{ opacity: [0, 1, 0], y: -28 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            className="pointer-events-none absolute -top-3 px-2.5 py-0.5 rounded-full bg-[var(--kuning)] border border-black/15 shadow-md text-[#0A331A] text-xs font-bold z-20 whitespace-nowrap"
          >
            {note.text}
          </motion.span>
        ))}
      </AnimatePresence>
      {svgNode}
    </motion.button>
  );
}

/**
 * Menghasilkan markup SVG ringkas untuk L.divIcon pada Peta Nyata (Leaflet).
 */
export function buildCompanionMarkerSvg(
  companion: CompanionId,
  outfit: OutfitId,
  options?: {
    pose?: AvatarPose;
    facing?: 'left' | 'right';
    size?: number;
    hairVariant?: HairVariantId;
    accentColor?: AvatarAccentId;
    almetPreset?: AlmetPresetId;
    almetOpenMode?: AlmetOpenMode;
  },
): string {
  const colors = getOutfitColors(companion, outfit, options?.accentColor, options?.almetPreset);
  const accentMeta = getAvatarAccentMeta(options?.accentColor);
  const isUno = companion === 'uno';
  const irisFill = isUno ? '#E79F24' : '#78B25D';
  const bgCircle = options?.accentColor
    ? accentMeta.backdropHex
    : isUno
      ? '#FFF7E0'
      : '#E9F4EA';
  const size = options?.size ?? 44;
  const pose = options?.pose ?? 'diam';
  const flipTransform =
    options?.facing === 'left' ? 'transform="scale(-1, 1)" transform-origin="60 60"' : '';
  const walkLegs =
    pose === 'jalan'
      ? `<rect x="44" y="92" width="12" height="14" rx="3" transform="rotate(-14 49 92)" fill="${colors.pants}" stroke="${LINE_INK}" stroke-width="2.4"/><rect x="64" y="92" width="12" height="14" rx="3" transform="rotate(14 71 92)" fill="${colors.pants}" stroke="${LINE_INK}" stroke-width="2.4"/>`
      : `<rect x="44" y="92" width="13" height="13" rx="3" fill="${colors.pants}" stroke="${LINE_INK}" stroke-width="2.4"/><rect x="63" y="92" width="13" height="13" rx="3" fill="${colors.pants}" stroke="${LINE_INK}" stroke-width="2.4"/>`;

  return `<svg width="${size}" height="${size}" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="60" cy="60" r="54" fill="${bgCircle}" stroke="${AVATAR_INK}" stroke-width="4.5"/>
    <g ${flipTransform}>
      ${!isUno ? `<path d="M28 31 C19 44 18 74 28 96 L92 96 C102 74 101 44 92 31 Z" fill="${HAIR_MAIN}" stroke="${LINE_INK}" stroke-width="2.6"/>` : ''}
      ${walkLegs}
      <path d="M42 91 C41 78 47 70 60 70 C73 70 79 78 78 91 Z" fill="${colors.body}" stroke="${LINE_INK}" stroke-width="2.5"/>
      <path d="M54 70 L60 82 L66 70 Z" fill="#FFFFFF" stroke="${LINE_INK}" stroke-width="1.6"/>
      <path d="M58.5 71 L61.5 71 L60 81 Z" fill="${colors.tie}"/>
      <circle cx="69.5" cy="78.5" r="2.8" fill="none" stroke="${WAVE_YELLOW}" stroke-width="1.5"/>
      <path d="M60 18 C79 18 90.5 29 90.5 45.5 C90.5 59.5 77.5 67 60 67 C42.5 67 29.5 59.5 29.5 45.5 C29.5 29 41 18 60 18 Z" fill="${SKIN_FILL}" stroke="${LINE_INK}" stroke-width="2.6"/>
      <ellipse cx="41" cy="54" rx="5.5" ry="3" fill="${CHEEK_FILL}" opacity="0.65"/>
      <ellipse cx="79" cy="54" rx="5.5" ry="3" fill="${CHEEK_FILL}" opacity="0.65"/>
      <ellipse cx="45.5" cy="48" rx="4.7" ry="5.4" fill="${LINE_INK}"/>
      <ellipse cx="45.5" cy="48.5" rx="3.5" ry="4" fill="${irisFill}"/>
      <circle cx="43.8" cy="46.2" r="1.55" fill="#FFFFFF"/>
      <ellipse cx="74.5" cy="48" rx="4.7" ry="5.4" fill="${LINE_INK}"/>
      <ellipse cx="74.5" cy="48.5" rx="3.5" ry="4" fill="${irisFill}"/>
      <circle cx="72.8" cy="46.2" r="1.55" fill="#FFFFFF"/>
      <path d="M27 45 C26 20 40 10.5 60 10.5 C80 10.5 94 20 93 45 C89 37 83 35 79 40 L73 34 L65 41 L58 34 L50 41 L42 36 C36 37 31 39 27 45 Z" fill="${HAIR_MAIN}" stroke="${LINE_INK}" stroke-width="2.6"/>
      ${
        !isUno
          ? `<g transform="translate(77.5, 25.5) rotate(14)"><path d="M-6 -2.8 L0 0 L-6 2.8 Z" fill="${JEJE_BOW_FILL}" stroke="${LINE_INK}" stroke-width="1.6"/><path d="M6 -2.8 L0 0 L6 2.8 Z" fill="${JEJE_BOW_FILL}" stroke="${LINE_INK}" stroke-width="1.6"/><circle cx="0" cy="0" r="1.9" fill="#FFFFFF" stroke="${LINE_INK}" stroke-width="1.3"/></g>`
          : ''
      }
      <path d="M55.5 56.8 Q60 60.8 64.5 56.8" stroke="${LINE_INK}" stroke-width="2.1" stroke-linecap="round" fill="none"/>
    </g>
  </svg>`;
}

/**
 * Mengekspor SVG avatar yang dirender ke PNG transparan/berlatar untuk dipakai sebagai ikon profil atau unduhan.
 */
export async function exportSvgElementToPngDataUrl(
  svgEl: SVGSVGElement,
  exportSize = 512,
): Promise<string> {
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('width', String(exportSize));
  clone.setAttribute('height', String(exportSize));
  clone.removeAttribute('class');
  const serialized = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Gagal merender SVG ke PNG'));
      image.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = exportSize;
    canvas.height = exportSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Kanvas tidak tersedia');
    ctx.drawImage(img, 0, 0, exportSize, exportSize);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const ChibiAvatar = CompanionAvatar;
