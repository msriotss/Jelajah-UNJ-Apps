import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  AlmetOpenMode,
  AlmetPresetId,
  AvatarAccentId,
  CompanionId,
  OutfitId,
} from '../../types';
import { getAvatarAccentMeta } from './constants';
import {
  AVATAR_INK,
  CHEEK_FILL,
  TSHIRT_INNER,
  getAlmetPresetMeta,
} from './registry';

export type AvatarExpression =
  | 'senang'
  | 'semangat'
  | 'bingung'
  | 'sedih'
  | 'ngantuk'
  | 'kedip';

export type AvatarPose = 'diam' | 'santai' | 'jalan' | 'lompat' | 'sorak' | 'baca' | 'sapa';

interface CompanionAvatarProps {
  companion: CompanionId;
  outfit: OutfitId;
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

const INTERACTION_NOTES = ['Halo!', 'Semangat!', 'Yuk jalan!', 'UNJ!'] as const;

function getOutfitColors(
  outfit: OutfitId,
  accentId?: AvatarAccentId,
  almetPresetId?: AlmetPresetId,
) {
  const accentMeta = getAvatarAccentMeta(accentId);
  const almet = getAlmetPresetMeta(almetPresetId);

  switch (outfit) {
    case 'almamater':
      return {
        body: almet.utama,
        sleeve: almet.utama,
        collar: almet.kerah,
        list: almet.list,
        accent: '#F4C842',
        inner: TSHIRT_INNER,
        pants: '#0A331A',
        shoes: '#C92030',
      };
    case 'kaus':
      return {
        body: '#90C8D4',
        sleeve: '#90C8D4',
        collar: '#F4C842',
        list: AVATAR_INK,
        accent: accentId && accentId !== 'teal' ? accentMeta.swatchHex : '#C92030',
        inner: '#FAF7ED',
        pants: '#0A331A',
        shoes: '#134E2B',
      };
    case 'hoodie':
      return {
        body: '#F4C842',
        sleeve: '#F5EFD6',
        collar: '#FAF7ED',
        list: AVATAR_INK,
        accent: accentId && accentId !== 'kuning' ? accentMeta.swatchHex : '#134E2B',
        inner: '#F5EFD6',
        pants: '#0A331A',
        shoes: '#134E2B',
      };
    case 'kemeja':
      return {
        body: '#FAF7ED',
        sleeve: '#E2EFE3',
        collar: '#FFFFFF',
        list: AVATAR_INK,
        accent: accentId ? accentMeta.swatchHex : '#134E2B',
        inner: '#90C8D4',
        pants: '#0A331A',
        shoes: '#2E7D4B',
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
      bodyTiltDeg: -1.5,
      leftLegDeg: -12,
      rightLegDeg: 14,
      leftLegY: -2,
      rightLegY: -2,
      leftArmDeg: 132,
      rightArmDeg: -132,
      headTiltDeg: -3,
      shadowScaleX: 0.88,
      isCheering: true,
    };
  }

  if (pose === 'lompat') {
    return {
      bodyBobY: reducedMotion ? -2 : -7,
      bodyTiltDeg: 0,
      leftLegDeg: -18,
      rightLegDeg: 18,
      leftLegY: -3,
      rightLegY: -3,
      leftArmDeg: 118,
      rightArmDeg: -118,
      headTiltDeg: 0,
      shadowScaleX: 0.72,
      isCheering: true,
    };
  }

  if (pose === 'sapa') {
    return {
      bodyBobY: 0,
      bodyTiltDeg: -2,
      leftLegDeg: -6,
      rightLegDeg: 10,
      leftLegY: 0,
      rightLegY: -1.5,
      leftArmDeg: 124,
      rightArmDeg: -16,
      headTiltDeg: -4.5,
      shadowScaleX: 0.98,
      isCheering: false,
    };
  }

  if (pose === 'baca') {
    return {
      bodyBobY: 0,
      bodyTiltDeg: 1.2,
      leftLegDeg: -4,
      rightLegDeg: 6,
      leftLegY: 0,
      rightLegY: 0,
      leftArmDeg: -32,
      rightArmDeg: 32,
      headTiltDeg: 3.5,
      shadowScaleX: 1,
      isCheering: false,
    };
  }

  if (pose === 'jalan' && !reducedMotion) {
    const rad = walkPhase * Math.PI * 2;
    const stride = Math.sin(rad);
    const bounce = Math.abs(stride);
    return {
      bodyBobY: -bounce * 4.5,
      bodyTiltDeg: stride * 2.5,
      leftLegDeg: stride * 22,
      rightLegDeg: -stride * 22,
      leftLegY: Math.max(0, -stride * 2),
      rightLegY: Math.max(0, stride * 2),
      leftArmDeg: -stride * 22,
      rightArmDeg: stride * 22,
      headTiltDeg: Math.cos(rad) * 3,
      shadowScaleX: 1 - bounce * 0.18,
      isCheering: false,
    };
  }

  // Pose diam / santai
  return {
    bodyBobY: 0,
    bodyTiltDeg: pose === 'diam' ? 0 : -1.2,
    leftLegDeg: pose === 'diam' ? 0 : -5,
    rightLegDeg: pose === 'diam' ? 0 : 8,
    leftLegY: 0,
    rightLegY: pose === 'diam' ? 0 : -1,
    leftArmDeg: pose === 'diam' ? 8 : 14,
    rightArmDeg: pose === 'diam' ? -8 : -18,
    headTiltDeg: pose === 'diam' ? 0 : -2.5,
    shadowScaleX: 1,
    isCheering: false,
  };
}

function AvatarVectorBody({
  companion,
  outfit,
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
  const colors = getOutfitColors(outfit, accentColor, almetPreset);
  const accentMeta = getAvatarAccentMeta(accentColor);
  const isUno = companion === 'uno';
  const hairFill = isUno ? '#5A3A28' : '#C98A3A';
  const hairDark = isUno ? '#3F271B' : '#9B6524';
  const skinFill = isUno ? '#FFE2C7' : '#FFE4CC';
  const skinShadow = '#F4C3A0';
  const irisFill = isUno ? '#4D3324' : '#134E2B';
  const bgCircle = accentColor
    ? accentMeta.backdropHex
    : isUno
      ? '#E2EFE3'
      : '#FAF7ED';

  const effExpression: AvatarExpression =
    pose === 'sorak' || pose === 'lompat' ? 'semangat' : expression;
  const k = computeKinematics(pose, walkPhase, reducedMotion);
  const shouldBlink =
    allowBlink &&
    !reducedMotion &&
    pose !== 'jalan' &&
    (effExpression === 'senang' || effExpression === 'bingung' || effExpression === 'sedih');

  return (
    <>
      {/* Latar stiker kertas datar tanpa gradasi */}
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
            d="M12 85 Q38 72 62 79 T109 78 A54 54 0 0 1 12 85 Z"
            fill="#79B87E"
          />
          <path
            d="M12 85 Q38 72 62 79 T109 78"
            fill="none"
            stroke={AVATAR_INK}
            strokeWidth="2"
          />
        </>
      )}

      {/* Bayangan di tanah */}
      <g transform={`translate(60, 114) scale(${k.shadowScaleX.toFixed(3)}, 1)`}>
        <ellipse cx="0" cy="0" rx="22" ry="4.5" fill={AVATAR_INK} opacity="0.16" />
      </g>

      {/* Grup tubuh dinamis */}
      <g transform={`translate(0, ${k.bodyBobY.toFixed(2)}) rotate(${k.bodyTiltDeg.toFixed(2)} 60 95)`}>
        {/* Tali ransel Uno */}
        {isUno && (
          <>
            <path
              d="M40 75 Q37 82 39 89"
              stroke={AVATAR_INK}
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <path
              d="M80 75 Q83 82 81 89"
              stroke={AVATAR_INK}
              strokeWidth="4.2"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Kaki kiri */}
        <g transform={`translate(0, ${k.leftLegY.toFixed(2)}) rotate(${k.leftLegDeg.toFixed(2)} 51 94)`}>
          <path
            d="M46 93 C45 99 45 103 46 107 L55 107 C55.5 103 55.5 99 54 93 Z"
            fill={isUno ? colors.pants : skinFill}
            stroke={AVATAR_INK}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <rect x="46.5" y="103.5" width="8" height="3.5" fill="#FFFDF5" />
          <path
            d="M41.5 109.5 C41.5 106 44.5 105 50 105 C54.5 105 56.5 107 56 110 C55.5 112 52 112.5 47 112.5 C43 112.5 41.5 111.3 41.5 109.5 Z"
            fill={colors.shoes}
            stroke={AVATAR_INK}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
        </g>

        {/* Kaki kanan */}
        <g transform={`translate(0, ${k.rightLegY.toFixed(2)}) rotate(${k.rightLegDeg.toFixed(2)} 69 94)`}>
          <path
            d="M66 93 C65 99 65 103 66 107 L75 107 C75.5 103 75.5 99 74 93 Z"
            fill={isUno ? colors.pants : skinFill}
            stroke={AVATAR_INK}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <rect x="66.5" y="103.5" width="8" height="3.5" fill="#FFFDF5" />
          <path
            d="M64 109.5 C63.5 106 66 105 70.5 105 C76 105 78.5 106.5 78.5 109.5 C78.5 111.3 76.5 112.5 72.5 112.5 C67.5 112.5 64.5 111.8 64 109.5 Z"
            fill={colors.shoes}
            stroke={AVATAR_INK}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
        </g>

        {/* Lengan kiri */}
        <g transform={`rotate(${k.leftArmDeg.toFixed(2)} 41 79)`}>
          <path
            d="M42 77 C35 79 31 85 33 91 C34.5 93.5 39 93 41 90 C43 87 43 82 42 77 Z"
            fill={colors.sleeve}
            stroke={AVATAR_INK}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <circle cx="35.5" cy="92.5" r="5" fill={skinFill} stroke={AVATAR_INK} strokeWidth="2.4" />
        </g>

        {/* Lengan kanan */}
        <g transform={`rotate(${k.rightArmDeg.toFixed(2)} 79 79)`}>
          <path
            d="M78 77 C85 79 89 85 87 91 C85.5 93.5 81 93 79 90 C77 87 77 82 78 77 Z"
            fill={colors.sleeve}
            stroke={AVATAR_INK}
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <circle cx="84.5" cy="92.5" r="5" fill={skinFill} stroke={AVATAR_INK} strokeWidth="2.4" />
        </g>

        {/* Rok lipit Jeje di bawah atasan */}
        {!isUno && (
          <>
            <path
              d="M40 92 L80 92 L85 102 Q60 105 35 102 Z"
              fill={colors.pants}
              stroke={AVATAR_INK}
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            <line x1="51" y1="93" x2="49" y2="102" stroke="#E2EFE3" strokeWidth="1.4" opacity="0.45" />
            <line x1="69" y1="93" x2="71" y2="102" stroke="#E2EFE3" strokeWidth="1.4" opacity="0.45" />
          </>
        )}

        {/* Badan baju / almamater */}
        <path
          d={
            isUno
              ? 'M39 98 C38 82 45 72.5 60 72.5 C75 72.5 82 82 81 98 Q60 100.5 39 98 Z'
              : 'M38 94 C39 81 45 72.5 60 72.5 C75 72.5 81 81 82 94 Q60 96 38 94 Z'
          }
          fill={colors.body}
          stroke={AVATAR_INK}
          strokeWidth="2.8"
          strokeLinejoin="round"
        />

        {/* Detail Almamater UNJ (Ditutup vs Dibuka, plus emblem obor dada) */}
        {outfit === 'almamater' && (
          <>
            {almetOpenMode === 'dibuka' ? (
              <>
                {/* Kaus krem dalam saat almamater dibuka */}
                <path
                  d="M52 73 L68 73 L68 96 Q60 97.5 52 96 Z"
                  fill={colors.inner}
                  stroke={AVATAR_INK}
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                {/* Kerah lipat jas almamater */}
                <path
                  d="M47 73 L54 88 L52 73 Z"
                  fill={colors.collar}
                  stroke={AVATAR_INK}
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M73 73 L66 88 L68 73 Z"
                  fill={colors.collar}
                  stroke={AVATAR_INK}
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
              </>
            ) : (
              <>
                {/* Kerah V + dalaman kaus krem saat ditutup */}
                <path
                  d="M54 73 L60 85 L66 73 Z"
                  fill={colors.inner}
                  stroke={AVATAR_INK}
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path
                  d="M48 73 L56 85 L54 73 Z"
                  fill={colors.collar}
                  stroke={AVATAR_INK}
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
                <path
                  d="M72 73 L64 85 L66 73 Z"
                  fill={colors.collar}
                  stroke={AVATAR_INK}
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
                <line x1="60" y1="85" x2="60" y2="97" stroke={colors.list} strokeWidth="2" />
                <circle cx="60" cy="89" r="1.4" fill="#F4C842" stroke={AVATAR_INK} strokeWidth="1" />
                <circle cx="60" cy="94" r="1.4" fill="#F4C842" stroke={AVATAR_INK} strokeWidth="1" />
              </>
            )}

            {/* Emblem obor kecil UNJ di dada kiri pemakai */}
            <g transform="translate(71.5, 84)">
              <circle cx="0" cy="0" r="4.2" fill="#F4C842" stroke={AVATAR_INK} strokeWidth="1.5" />
              <path d="M0 -2.4 C1.3 -1 1.6 0.4 0 2.1 C-1.6 0.4 -1.3 -1 0 -2.4 Z" fill="#C92030" />
            </g>
          </>
        )}

        {outfit === 'kaus' && (
          <>
            <path
              d="M50 73.5 Q60 81.5 70 73.5"
              stroke={colors.collar}
              strokeWidth="3"
              strokeLinecap="round"
            />
            <rect
              x="64"
              y="81"
              width="8.5"
              height="8"
              rx="2.5"
              fill={colors.inner}
              stroke={AVATAR_INK}
              strokeWidth="1.8"
            />
          </>
        )}

        {outfit === 'hoodie' && (
          <>
            <path d="M45 74 Q60 85 75 74" fill={colors.collar} stroke={AVATAR_INK} strokeWidth="2" />
            <line x1="54.5" y1="80" x2="54.5" y2="88" stroke={AVATAR_INK} strokeWidth="2" strokeLinecap="round" />
            <line x1="65.5" y1="80" x2="65.5" y2="88" stroke={AVATAR_INK} strokeWidth="2" strokeLinecap="round" />
            <path
              d="M47 89 H73 L74.5 96 Q60 97.5 45.5 96 Z"
              fill={colors.inner}
              stroke={AVATAR_INK}
              strokeWidth="1.8"
            />
          </>
        )}

        {outfit === 'kemeja' && (
          <>
            <path d="M50 73 L60 81 L70 73" fill={colors.collar} stroke={AVATAR_INK} strokeWidth="1.9" />
            <path
              d="M57.5 80 L62.5 80 L61.2 92 L58.8 92 Z"
              fill={colors.accent}
              stroke={AVATAR_INK}
              strokeWidth="1.6"
            />
          </>
        )}

        {/* Aksesori opsional: Lanyard KTM UNJ */}
        {hasLanyard && (
          <g>
            <path
              d="M52 73 L60 88 L68 73"
              fill="none"
              stroke="#C92030"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect
              x="56"
              y="88"
              width="8"
              height="9.5"
              rx="1.8"
              fill="#FAF7ED"
              stroke={AVATAR_INK}
              strokeWidth="1.7"
            />
            <rect x="57.6" y="90" width="4.8" height="2.4" fill="#134E2B" />
            <rect x="57.6" y="93.5" width="4.8" height="1.5" fill="#F4C842" />
          </g>
        )}

        {/* Buku panduan kampus untuk pose membaca */}
        {pose === 'baca' && (
          <g transform="translate(60, 90) rotate(-3)">
            <path
              d="M-20 -6 L0 -2 L20 -6 L18 11 L0 14.5 L-18 11 Z"
              fill="#FAF7ED"
              stroke={AVATAR_INK}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M-20 -6 L0 -2 L0 14.5 L-18 11 Z"
              fill="#E2EFE3"
              stroke={AVATAR_INK}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M0 -2 L20 -6 L18 11 L0 14.5 Z"
              fill="#FFFDF5"
              stroke={AVATAR_INK}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <line x1="-13" y1="0" x2="-4" y2="2" stroke="#134E2B" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="4" y1="2" x2="13" y2="0" stroke="#134E2B" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        )}

        {/* Leher */}
        <rect
          x="54.5"
          y="65.5"
          width="11"
          height="10"
          rx="4.5"
          fill={skinFill}
          stroke={AVATAR_INK}
          strokeWidth="2.4"
        />
        <ellipse cx="60" cy="69" rx="4.8" ry="1.8" fill={skinShadow} />

        {/* Kepala */}
        <g transform={`rotate(${k.headTiltDeg.toFixed(2)} 60 66)`}>
          {/* Rambut belakang bob Jeje */}
          {!isUno && (
            <path
              d="M27 42 C24 53 26 66 36 69 L84 69 C94 66 96 53 93 42 Z"
              fill={hairDark}
              stroke={AVATAR_INK}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
          )}

          {/* Telinga */}
          <circle cx="30.5" cy="48.5" r="6" fill={skinFill} stroke={AVATAR_INK} strokeWidth="2.5" />
          <path d="M29 47 Q31.5 48.5 29.5 50.5" stroke={skinShadow} strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="89.5" cy="48.5" r="6" fill={skinFill} stroke={AVATAR_INK} strokeWidth="2.5" />
          <path d="M91 47 Q88.5 48.5 90.5 50.5" stroke={skinShadow} strokeWidth="1.6" strokeLinecap="round" />

          {/* Wajah */}
          <path
            d="M60 19.5 C78.5 19.5 89 29.5 89 46 C89 60 77.5 69.5 60 69.5 C42.5 69.5 31 60 31 46 C31 29.5 41.5 19.5 60 19.5 Z"
            fill={skinFill}
            stroke={AVATAR_INK}
            strokeWidth="3"
            strokeLinejoin="round"
          />

          {/* Rambut depan */}
          {isUno ? (
            <>
              <path
                d="M29 44 C28 20 43 12 60 12 C77 12 92 20 91 44 C86 35 80 31 74 35 C71 27 65 25 60 34 C54 25 46 27 41 35 C36 31 32 36 29 44 Z"
                fill={hairFill}
                stroke={AVATAR_INK}
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              <path
                d="M55 13 Q62 4 70 12 Q64 14.5 60 16.5"
                fill={hairFill}
                stroke={AVATAR_INK}
                strokeWidth="2.4"
                strokeLinejoin="round"
              />
            </>
          ) : (
            <>
              <path
                d="M28.5 46 C28.5 21 43 13 60 13 C77 13 91.5 21 91.5 46 C87 38 83 34 78 36 L75 30 L70 34 L63 30 L57 34 L50 30 L45 34 L41 36 C36 34 33 38 28.5 46 Z"
                fill={hairFill}
                stroke={AVATAR_INK}
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
              {/* Pita kecil merah-kuning khas Jeje (tanpa kilau) */}
              <g transform="translate(60, 14)">
                <ellipse cx="-10.5" cy="2" rx="4.2" ry="2.2" transform="rotate(-20 -10.5 2)" fill="#2E7D4B" stroke={AVATAR_INK} strokeWidth="1.5" />
                <ellipse cx="10.5" cy="2" rx="4.2" ry="2.2" transform="rotate(20 10.5 2)" fill="#2E7D4B" stroke={AVATAR_INK} strokeWidth="1.5" />
                <circle cx="-5" cy="0.5" r="4" fill="#C92030" stroke={AVATAR_INK} strokeWidth="1.6" />
                <circle cx="5" cy="0.5" r="4" fill="#F4C842" stroke={AVATAR_INK} strokeWidth="1.6" />
                <circle cx="0" cy="-1" r="3.4" fill="#FAF7ED" stroke={AVATAR_INK} strokeWidth="1.5" />
              </g>
            </>
          )}

          {/* Pipi merona datar tanpa gradasi */}
          <ellipse cx="40.5" cy="54" rx="5.8" ry="3.4" fill={CHEEK_FILL} opacity="0.72" />
          <ellipse cx="79.5" cy="54" rx="5.8" ry="3.4" fill={CHEEK_FILL} opacity="0.72" />

          {/* Alis */}
          {effExpression !== 'sedih' && effExpression !== 'ngantuk' && (
            <>
              <path d="M40.5 39 Q45.5 36.8 49.8 39" stroke={AVATAR_INK} strokeWidth="2" strokeLinecap="round" />
              <path d="M70.2 39 Q74.5 36.8 79.5 39" stroke={AVATAR_INK} strokeWidth="2" strokeLinecap="round" />
            </>
          )}

          {/* Mata */}
          <g className={shouldBlink ? 'chibi-eye-blink' : undefined}>
            {effExpression === 'semangat' ? (
              <>
                <path d="M41 47.5 Q46 41.5 51 47.5" stroke={AVATAR_INK} strokeWidth="3" strokeLinecap="round" />
                <path d="M69 47.5 Q74 41.5 79 47.5" stroke={AVATAR_INK} strokeWidth="3" strokeLinecap="round" />
              </>
            ) : effExpression === 'kedip' ? (
              <>
                <ellipse cx="46" cy="47.5" rx="4.4" ry="5.2" fill={AVATAR_INK} />
                <ellipse cx="46" cy="48.5" rx="2.9" ry="3.2" fill={irisFill} />
                <circle cx="47.5" cy="45.8" r="1.5" fill="#FFFFFF" />
                <path d="M69 47.5 Q74 42.5 79 47.5" stroke={AVATAR_INK} strokeWidth="3" strokeLinecap="round" />
              </>
            ) : effExpression === 'ngantuk' ? (
              <>
                <path d="M41 47.5 Q46 51.2 51 47.5" stroke={AVATAR_INK} strokeWidth="2.6" strokeLinecap="round" />
                <path d="M69 47.5 Q74 51.2 79 47.5" stroke={AVATAR_INK} strokeWidth="2.6" strokeLinecap="round" />
              </>
            ) : effExpression === 'sedih' ? (
              <>
                <ellipse cx="46" cy="48" rx="4" ry="4.6" fill={AVATAR_INK} />
                <ellipse cx="46" cy="48.8" rx="2.5" ry="2.7" fill={irisFill} />
                <circle cx="47.2" cy="46.4" r="1.4" fill="#FFFFFF" />
                <ellipse cx="74" cy="48" rx="4" ry="4.6" fill={AVATAR_INK} />
                <ellipse cx="74" cy="48.8" rx="2.5" ry="2.7" fill={irisFill} />
                <circle cx="75.2" cy="46.4" r="1.4" fill="#FFFFFF" />
                <path d="M41 41.5 L49 39" stroke={AVATAR_INK} strokeWidth="2.2" strokeLinecap="round" />
                <path d="M79 41.5 L71 39" stroke={AVATAR_INK} strokeWidth="2.2" strokeLinecap="round" />
              </>
            ) : (
              <>
                <ellipse cx="46" cy="47.5" rx="4.4" ry="5.2" fill={AVATAR_INK} />
                <ellipse cx="46" cy="48.5" rx="2.9" ry="3.2" fill={irisFill} />
                <circle cx="47.5" cy="45.8" r="1.5" fill="#FFFFFF" />
                <ellipse cx="74" cy="47.5" rx="4.4" ry="5.2" fill={AVATAR_INK} />
                <ellipse cx="74" cy="48.5" rx="2.9" ry="3.2" fill={irisFill} />
                <circle cx="75.5" cy="45.8" r="1.5" fill="#FFFFFF" />
              </>
            )}
          </g>

          {/* Kacamata bundar Uno */}
          {isUno && (
            <g stroke={AVATAR_INK} strokeWidth="2" fill="none">
              <circle cx="46" cy="47.5" r="7.5" />
              <circle cx="74" cy="47.5" r="7.5" />
              <path d="M53.5 47 Q60 45.5 66.5 47" />
            </g>
          )}

          {/* Hidung */}
          <path
            d="M57.6 52.3 Q60 49.4 62.4 52.3 Q60 54.8 57.6 52.3 Z"
            fill="#E68A6B"
            stroke={AVATAR_INK}
            strokeWidth="1.3"
            strokeLinejoin="round"
          />

          {/* Mulut */}
          {effExpression === 'bingung' ? (
            <>
              <path d="M55 59 Q60 56 65 59" stroke={AVATAR_INK} strokeWidth="2.4" strokeLinecap="round" />
              <text
                x="87"
                y="26"
                fill="#C92030"
                fontSize="16"
                fontWeight="700"
                fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
              >
                ?
              </text>
            </>
          ) : effExpression === 'sedih' ? (
            <path d="M54.5 61 Q60 56.5 65.5 61" stroke={AVATAR_INK} strokeWidth="2.4" strokeLinecap="round" />
          ) : effExpression === 'ngantuk' ? (
            <>
              <ellipse cx="60" cy="59.5" rx="3" ry="2" fill="#E59866" stroke={AVATAR_INK} strokeWidth="1.8" />
              <text
                x="87"
                y="27"
                fill="#134E2B"
                fontSize="14"
                fontWeight="700"
                fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
              >
                z
              </text>
            </>
          ) : effExpression === 'semangat' || effExpression === 'kedip' ? (
            <path
              d="M54 56.8 Q60 64.5 66 56.8 Z"
              fill="#F08A78"
              stroke={AVATAR_INK}
              strokeWidth="2"
              strokeLinejoin="round"
            />
          ) : (
            <path d="M55 57.2 Q60 62.2 65 57.2" stroke={AVATAR_INK} strokeWidth="2.4" strokeLinecap="round" />
          )}

          {/* Garis gerak kecil (bukan bintang atau kilau) */}
          {(k.isCheering || pose === 'sapa') && (
            <g stroke="#134E2B" strokeWidth="2.4" strokeLinecap="round">
              <path d="M16 28 L23 31" />
              <path d="M20 20 L25 26" />
            </g>
          )}
        </g>
      </g>
    </>
  );
}

export function CompanionAvatar({
  companion,
  outfit,
  accentColor,
  almetPreset,
  almetOpenMode,
  hasLanyard,
  expression = 'senang',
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
  handDrawn = false,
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
          <g transform="translate(0, -138)">
            <rect
              x={-bubbleWidth / 2}
              y="-28"
              width={bubbleWidth}
              height="40"
              rx="14"
              fill="#FAF7ED"
              stroke={AVATAR_INK}
              strokeWidth="2.6"
            />
            <path
              d="M-8 12 L0 23 L8 12 Z"
              fill="#FAF7ED"
              stroke={AVATAR_INK}
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            <line x1="-6.5" y1="12" x2="6.5" y2="12" stroke="#FAF7ED" strokeWidth="4" />
            <text
              x="0"
              y="-2"
              textAnchor="middle"
              fill={AVATAR_INK}
              fontSize="16"
              fontFamily="Plus Jakarta Sans, sans-serif"
              fontWeight="600"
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
  const wobbleClass = handDrawn ? '' : '';

  const svgNode = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      role="img"
      aria-label={label}
      className={`shrink-0 select-none ${breatheClass} ${wobbleClass} ${className}`}
    >
      <AvatarVectorBody
        companion={companion}
        outfit={outfit}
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
      whileHover={reducedMotion ? undefined : { scale: 1.04, y: -2 }}
      whileTap={reducedMotion ? undefined : { scale: 0.94 }}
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
            className="pointer-events-none absolute -top-3 px-2.5 py-0.5 rounded-full bg-[var(--kuning)] border border-black/10 shadow-md text-[#0A331A] text-xs font-bold z-20 whitespace-nowrap"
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
    accentColor?: AvatarAccentId;
    almetPreset?: AlmetPresetId;
    almetOpenMode?: AlmetOpenMode;
  },
): string {
  const colors = getOutfitColors(outfit, options?.accentColor, options?.almetPreset);
  const accentMeta = getAvatarAccentMeta(options?.accentColor);
  const isUno = companion === 'uno';
  const hairFill = isUno ? '#5A3A28' : '#C98A3A';
  const skinFill = isUno ? '#FFE2C7' : '#FFE4CC';
  const irisFill = isUno ? '#4D3324' : '#134E2B';
  const bgCircle = options?.accentColor
    ? accentMeta.backdropHex
    : isUno
      ? '#E2EFE3'
      : '#FAF7ED';
  const size = options?.size ?? 44;
  const pose = options?.pose ?? 'diam';
  const flipTransform =
    options?.facing === 'left' ? 'transform="scale(-1, 1)" transform-origin="60 60"' : '';
  const walkLegs =
    pose === 'jalan'
      ? `<rect x="44" y="94" width="10" height="12" rx="4" transform="rotate(-16 49 94)" fill="${colors.pants}" stroke="${AVATAR_INK}" stroke-width="2.6"/><rect x="66" y="94" width="10" height="12" rx="4" transform="rotate(16 71 94)" fill="${colors.pants}" stroke="${AVATAR_INK}" stroke-width="2.6"/>`
      : `<rect x="46" y="94" width="10" height="11" rx="4" fill="${colors.pants}" stroke="${AVATAR_INK}" stroke-width="2.6"/><rect x="64" y="94" width="10" height="11" rx="4" fill="${colors.pants}" stroke="${AVATAR_INK}" stroke-width="2.6"/>`;

  return `<svg width="${size}" height="${size}" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="60" cy="60" r="54" fill="${bgCircle}" stroke="${AVATAR_INK}" stroke-width="4.5"/>
    <g ${flipTransform}>
      ${walkLegs}
      <path d="M38 97 C38 80 46 73 60 73 C74 73 82 80 82 97 Z" fill="${colors.body}" stroke="${AVATAR_INK}" stroke-width="2.8"/>
      ${
        outfit === 'almamater' && options?.almetOpenMode === 'dibuka'
          ? `<path d="M52 73 L68 73 L68 96 Q60 97.5 52 96 Z" fill="${colors.inner}" stroke="${AVATAR_INK}" stroke-width="2"/>`
          : ''
      }
      <path d="M60 20 C78 20 89 30 89 46 C89 60 77 69 60 69 C43 69 31 60 31 46 C31 30 42 20 60 20 Z" fill="${skinFill}" stroke="${AVATAR_INK}" stroke-width="3"/>
      ${
        isUno
          ? `<path d="M29 44 C28 21 43 13 60 13 C77 13 92 21 91 44 C86 35 80 31 74 34 C71 27 64 26 59 33 C53 26 45 27 41 34 C36 31 32 36 29 44 Z" fill="${hairFill}" stroke="${AVATAR_INK}" stroke-width="2.8"/>`
          : `<path d="M28.5 46 C28.5 21 43 13 60 13 C77 13 91.5 21 91.5 46 C87 38 83 34 78 36 L75 30 L70 34 L63 30 L57 34 L50 30 L45 34 L41 36 C36 34 33 38 28.5 46 Z" fill="${hairFill}" stroke="${AVATAR_INK}" stroke-width="2.8"/><circle cx="55" cy="14" r="3.8" fill="#C92030" stroke="${AVATAR_INK}" stroke-width="1.5"/><circle cx="65" cy="14" r="3.8" fill="#F4C842" stroke="${AVATAR_INK}" stroke-width="1.5"/>`
      }
      <ellipse cx="41" cy="54" rx="5" ry="2.6" fill="${CHEEK_FILL}" opacity="0.72"/>
      <ellipse cx="79" cy="54" rx="5" ry="2.6" fill="${CHEEK_FILL}" opacity="0.72"/>
      <ellipse cx="46" cy="48" rx="4.2" ry="4.8" fill="${AVATAR_INK}"/>
      <ellipse cx="46" cy="48.8" rx="2.7" ry="3" fill="${irisFill}"/>
      <circle cx="47.3" cy="46.4" r="1.4" fill="#FFFFFF"/>
      <ellipse cx="74" cy="48" rx="4.2" ry="4.8" fill="${AVATAR_INK}"/>
      <ellipse cx="74" cy="48.8" rx="2.7" ry="3" fill="${irisFill}"/>
      <circle cx="75.3" cy="46.4" r="1.4" fill="#FFFFFF"/>
      <path d="M58 52.3 Q60 49.5 62 52.3 Q60 54.5 58 52.3 Z" fill="#E68A6B"/>
      ${
        isUno
          ? `<circle cx="46" cy="48" r="7.2" stroke="${AVATAR_INK}" stroke-width="2" fill="none"/><circle cx="74" cy="48" r="7.2" stroke="${AVATAR_INK}" stroke-width="2" fill="none"/><path d="M53.2 47.5 Q60 46 66.8 47.5" stroke="${AVATAR_INK}" stroke-width="2"/>`
          : ''
      }
      <path d="M55 57 Q60 62 65 57" stroke="${AVATAR_INK}" stroke-width="2.4" stroke-linecap="round" fill="none"/>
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
