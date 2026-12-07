import { useId, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { AvatarAccentId, CompanionId, OutfitId } from '../../types';
import { getAvatarAccentMeta } from './constants';

export type AvatarExpression =
  | 'senang'
  | 'semangat'
  | 'bingung'
  | 'sedih'
  | 'ngantuk'
  | 'kedip';
export type AvatarPose = 'diam' | 'santai' | 'jalan' | 'sorak' | 'baca' | 'sapa';

interface CompanionAvatarProps {
  companion: CompanionId;
  outfit: OutfitId;
  accentColor?: AvatarAccentId;
  expression?: AvatarExpression;
  pose?: AvatarPose;
  walkPhase?: number; // 0..1 dalam satu siklus jalan (0.6 detik)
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
}

const INK = '#3D2B22';

const INTERACTION_EMOTES = ['✨', '♥', '♪', '★'] as const;

function getOutfitColors(outfit: OutfitId, accentId?: AvatarAccentId) {
  const accentMeta = getAvatarAccentMeta(accentId);
  switch (outfit) {
    case 'almamater':
      return {
        body: '#2E5A44',
        sleeve: '#264D39',
        collar: '#FFFDF7',
        accent: accentId && accentId !== 'green' ? accentMeta.swatchHex : '#F7CA52',
        inner: '#FFF8EA',
        pants: '#34413B',
        shoes: '#9E3E37',
      };
    case 'kaus':
      return {
        body: '#5D9CEC',
        sleeve: '#4B89DA',
        collar: '#F7CA52',
        accent: accentId && accentId !== 'green' ? accentMeta.swatchHex : '#C34A42',
        inner: '#FFFDF7',
        pants: '#3F4D5A',
        shoes: '#D98C3A',
      };
    case 'hoodie':
      return {
        body: '#F7CA52',
        sleeve: '#E8B73E',
        collar: '#FFF9E8',
        accent: accentId && accentId !== 'gold' ? accentMeta.swatchHex : '#2E5A44',
        inner: '#DF9F2C',
        pants: '#36584B',
        shoes: '#2C3D35',
      };
    case 'kemeja':
      return {
        body: '#E3F1FA',
        sleeve: '#CEE4F5',
        collar: '#FFFFFF',
        accent: accentId ? accentMeta.swatchHex : '#2E5A44',
        inner: '#89BCE8',
        pants: '#2F3B47',
        shoes: '#784838',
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
      bodyBobY: reducedMotion ? 0 : -3.5,
      bodyTiltDeg: -1.5,
      leftLegDeg: -12,
      rightLegDeg: 14,
      leftLegY: -2,
      rightLegY: -2,
      leftArmDeg: 132,
      rightArmDeg: -132,
      headTiltDeg: -3,
      shadowScaleX: 0.9,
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
      leftArmDeg: 122,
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

  // Pose santai / diam: tetap hidup & berpose natural (tidak kaku berdiri lurus)
  return {
    bodyBobY: 0,
    bodyTiltDeg: -1.2,
    leftLegDeg: -5,
    rightLegDeg: 8,
    leftLegY: 0,
    rightLegY: -1,
    leftArmDeg: 14,
    rightArmDeg: -18,
    headTiltDeg: -2.8,
    shadowScaleX: 1,
    isCheering: false,
  };
}

function AvatarVectorBody({
  companion,
  outfit,
  accentColor,
  expression,
  pose = 'diam',
  walkPhase = 0,
  reducedMotion = false,
  showBackdrop = true,
  uid = 'av',
  allowBlink = true,
}: {
  companion: CompanionId;
  outfit: OutfitId;
  accentColor?: AvatarAccentId;
  expression: AvatarExpression;
  pose?: AvatarPose;
  walkPhase?: number;
  reducedMotion?: boolean;
  showBackdrop?: boolean;
  uid?: string;
  allowBlink?: boolean;
}) {
  const colors = getOutfitColors(outfit, accentColor);
  const accentMeta = getAvatarAccentMeta(accentColor);
  const isUno = companion === 'uno';
  const hairFill = isUno ? '#5A3A28' : '#C98A3A';
  const hairDark = isUno ? '#3F271B' : '#9B6524';
  const hairHighlight = isUno ? '#845940' : '#E8B866';
  const skinFill = isUno ? '#FFE2C7' : '#FFE4CC';
  const skinShadow = '#F4C3A0';
  const irisFill = isUno ? '#4D3324' : '#2C5C88';
  const bgCircle = accentColor
    ? accentMeta.backdropHex
    : isUno
      ? '#DDECD7'
      : '#FDF0C8';

  const effExpression: AvatarExpression = pose === 'sorak' ? 'semangat' : expression;
  const k = computeKinematics(pose, walkPhase, reducedMotion);
  const shouldBlink =
    allowBlink &&
    !reducedMotion &&
    pose !== 'jalan' &&
    (effExpression === 'senang' || effExpression === 'bingung' || effExpression === 'sedih');

  const blushGradId = `${uid}-blush`;
  const skyGradId = `${uid}-sky`;

  return (
    <>
      <defs>
        <radialGradient id={blushGradId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#F2857E" stopOpacity="0.72" />
          <stop offset="70%" stopColor="#F4978E" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#F4978E" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={skyGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={bgCircle} />
          <stop offset="100%" stopColor="#F4F6E8" />
        </linearGradient>
      </defs>

      {/* Latar pastel lembut bergaya buku cerita */}
      {showBackdrop && (
        <>
          <circle
            cx="60"
            cy="60"
            r="56"
            fill={`url(#${skyGradId})`}
            stroke={accentMeta.ringHex}
            strokeOpacity="0.38"
            strokeWidth="2.5"
          />
          <path
            d="M14 82 Q36 68 62 76 T108 74 A54 54 0 0 1 14 82 Z"
            fill="#A8CBB7"
            opacity="0.38"
          />
          <circle cx="26" cy="30" r="3" fill="#FFFDF6" opacity="0.8" />
          <circle cx="94" cy="28" r="2.2" fill="#F7CA52" opacity="0.75" />
        </>
      )}

      {/* Bayangan di tanah */}
      <g transform={`translate(60, 114) scale(${k.shadowScaleX.toFixed(3)}, 1)`}>
        <ellipse cx="0" cy="0" rx="23" ry="4.6" fill={INK} opacity={showBackdrop ? 0.14 : 0.24} />
      </g>

      {/* Grup tubuh dinamis */}
      <g transform={`translate(0, ${k.bodyBobY.toFixed(2)}) rotate(${k.bodyTiltDeg.toFixed(2)} 60 95)`}>
        {/* Tali ransel Uno yang mengintip di bahu */}
        {isUno && (
          <>
            <path
              d="M40 75 Q37 82 39 89"
              stroke="#284B37"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <path
              d="M80 75 Q83 82 81 89"
              stroke="#284B37"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Kaki kiri melangkah organik */}
        <g transform={`translate(0, ${k.leftLegY.toFixed(2)}) rotate(${k.leftLegDeg.toFixed(2)} 51 94)`}>
          <path
            d="M46 93 C45 99 45 103 46 107 L55 107 C55.5 103 55.5 99 54 93 Z"
            fill={colors.pants}
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Kaos kaki kecil */}
          <rect x="46.5" y="103.5" width="8" height="3.5" fill="#FFFDF8" />
          {/* Sepatu bulat nyaman */}
          <path
            d="M41.5 109.5 C41.5 106 44.5 105 50 105 C54.5 105 56.5 107 56 110 C55.5 112 52 112.5 47 112.5 C43 112.5 41.5 111.3 41.5 109.5 Z"
            fill={colors.shoes}
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M43 110.5 Q49 111.5 54.5 110.5" stroke="#FFFDF8" strokeWidth="1.2" strokeLinecap="round" opacity="0.85" />
        </g>

        {/* Kaki kanan melangkah organik */}
        <g transform={`translate(0, ${k.rightLegY.toFixed(2)}) rotate(${k.rightLegDeg.toFixed(2)} 69 94)`}>
          <path
            d="M66 93 C65 99 65 103 66 107 L75 107 C75.5 103 75.5 99 74 93 Z"
            fill={colors.pants}
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <rect x="66.5" y="103.5" width="8" height="3.5" fill="#FFFDF8" />
          <path
            d="M64 109.5 C63.5 106 66 105 70.5 105 C76 105 78.5 106.5 78.5 109.5 C78.5 111.3 76.5 112.5 72.5 112.5 C67.5 112.5 64.5 111.8 64 109.5 Z"
            fill={colors.shoes}
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M65.5 110.5 Q71 111.5 77 110.5" stroke="#FFFDF8" strokeWidth="1.2" strokeLinecap="round" opacity="0.85" />
        </g>

        {/* Lengan kiri melengkung (non-kaku) */}
        <g transform={`rotate(${k.leftArmDeg.toFixed(2)} 41 79)`}>
          <path
            d="M42 77 C35 79 31 85 33 91 C34.5 93.5 39 93 41 90 C43 87 43 82 42 77 Z"
            fill={colors.sleeve}
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <circle cx="35.5" cy="92.5" r="5" fill={skinFill} stroke={INK} strokeWidth="2" />
        </g>

        {/* Lengan kanan melengkung */}
        <g transform={`rotate(${k.rightArmDeg.toFixed(2)} 79 79)`}>
          <path
            d="M78 77 C85 79 89 85 87 91 C85.5 93.5 81 93 79 90 C77 87 77 82 78 77 Z"
            fill={colors.sleeve}
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <circle cx="84.5" cy="92.5" r="5" fill={skinFill} stroke={INK} strokeWidth="2" />
        </g>

        {/* Badan & Siluet Baju (A-line ringan untuk Jeje, kasual untuk Uno) */}
        {isUno ? (
          <path
            d="M39 98 C38 82 45 72.5 60 72.5 C75 72.5 82 82 81 98 Q60 100.5 39 98 Z"
            fill={colors.body}
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
        ) : (
          <path
            d="M36 99 C38 82 45 72.5 60 72.5 C75 72.5 82 82 84 99 Q72 102 60 101 Q48 102 36 99 Z"
            fill={colors.body}
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
        )}

        {/* Detail Kostum */}
        {outfit === 'almamater' && (
          <>
            <path d="M53 73 L60 90 L67 73 Z" fill={colors.inner} stroke={INK} strokeWidth="1.7" />
            <path d="M48 73 L55 87 L53 73" fill={colors.body} stroke={INK} strokeWidth="1.5" />
            <path d="M72 73 L65 87 L67 73" fill={colors.body} stroke={INK} strokeWidth="1.5" />
            <circle cx="71" cy="86" r="3.4" fill={colors.accent} stroke={INK} strokeWidth="1.4" />
            {!isUno && (
              <path
                d="M54 78 L60 81 L66 78 L64 83 L60 81 L56 83 Z"
                fill="#C34A42"
                stroke={INK}
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
            )}
          </>
        )}

        {outfit === 'kaus' && (
          <>
            <path
              d="M50 73.5 Q60 81.5 70 73.5"
              stroke={colors.collar}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <rect
              x="64"
              y="83"
              width="8.5"
              height="8"
              rx="2.5"
              fill={colors.inner}
              stroke={INK}
              strokeWidth="1.5"
            />
            <path
              d="M40 94 Q60 97.5 80 94"
              stroke={colors.accent}
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.85"
            />
          </>
        )}

        {outfit === 'hoodie' && (
          <>
            <path d="M45 74 Q60 85 75 74" fill={colors.collar} stroke={INK} strokeWidth="1.7" />
            <line x1="54.5" y1="80" x2="54.5" y2="89" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
            <line x1="65.5" y1="80" x2="65.5" y2="89" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
            <path
              d="M46 91 H74 L76 98.5 Q60 100 44 98.5 Z"
              fill={colors.inner}
              stroke={INK}
              strokeWidth="1.6"
            />
          </>
        )}

        {outfit === 'kemeja' && (
          <>
            <path d="M50 73 L60 81 L70 73" fill={colors.collar} stroke={INK} strokeWidth="1.7" />
            <path
              d="M57.5 80 L62.5 80 L61.2 93 L58.8 93 Z"
              fill={colors.accent}
              stroke={INK}
              strokeWidth="1.4"
            />
          </>
        )}

        {/* Buku panduan kampus untuk pose membaca */}
        {pose === 'baca' && (
          <g transform="translate(60, 90) rotate(-3)">
            <path
              d="M-20 -6 L0 -2 L20 -6 L18 11 L0 14.5 L-18 11 Z"
              fill="#FFFDF6"
              stroke={INK}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M-20 -6 L0 -2 L0 14.5 L-18 11 Z"
              fill="#F3EFE0"
              stroke={INK}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path
              d="M0 -2 L20 -6 L18 11 L0 14.5 Z"
              fill="#FFFFFF"
              stroke={INK}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <line x1="-13" y1="0" x2="-4" y2="2" stroke="#2E5A44" strokeWidth="1.6" strokeLinecap="round" />
            <line x1="-12" y1="4.5" x2="-4" y2="6" stroke="#8FA899" strokeWidth="1.4" strokeLinecap="round" />
            <line x1="4" y1="2" x2="13" y2="0" stroke="#2E5A44" strokeWidth="1.6" strokeLinecap="round" />
            <line x1="4" y1="6" x2="12" y2="4.5" stroke="#8FA899" strokeWidth="1.4" strokeLinecap="round" />
          </g>
        )}

        {/* Leher + bayangan lembut bawah dagu */}
        <rect
          x="54.5"
          y="65.5"
          width="11"
          height="10"
          rx="4.5"
          fill={skinFill}
          stroke={INK}
          strokeWidth="2"
        />
        <ellipse cx="60" cy="69" rx="5" ry="2" fill={skinShadow} opacity="0.8" />

        {/* Kepala dengan kemiringan natural */}
        <g transform={`rotate(${k.headTiltDeg.toFixed(2)} 60 66)`}>
          {/* Rambut belakang bob lembut untuk Jeje */}
          {!isUno && (
            <path
              d="M27 42 C24 53 26 66 36 69 L84 69 C94 66 96 53 93 42 Z"
              fill={hairDark}
              stroke={INK}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          )}

          {/* Telinga bulat lembut + lekukan dalam */}
          <circle cx="30.5" cy="48.5" r="6" fill={skinFill} stroke={INK} strokeWidth="2.1" />
          <path d="M29 47 Q31.5 48.5 29.5 50.5" stroke={skinShadow} strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="89.5" cy="48.5" r="6" fill={skinFill} stroke={INK} strokeWidth="2.1" />
          <path d="M91 47 Q88.5 48.5 90.5 50.5" stroke={skinShadow} strokeWidth="1.6" strokeLinecap="round" />

          {/* Siluet wajah pipi chubby lembut (bukan kotak kaku) */}
          <path
            d="M60 19.5 C78.5 19.5 89 29.5 89 46 C89 60 77.5 69.5 60 69.5 C42.5 69.5 31 60 31 46 C31 29.5 41.5 19.5 60 19.5 Z"
            fill={skinFill}
            stroke={INK}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />

          {/* Poni & Mahkota Rambut */}
          {isUno ? (
            <>
              <path
                d="M29 44 C28 20 43 12 60 12 C77 12 92 20 91 44 C86 35 80 31 74 35 C71 27 65 25 60 34 C54 25 46 27 41 35 C36 31 32 36 29 44 Z"
                fill={hairFill}
                stroke={INK}
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
              {/* Jambul ceria */}
              <path
                d="M55 13 Q62 4 70 12 Q64 14.5 60 16.5"
                fill={hairFill}
                stroke={INK}
                strokeWidth="2"
                strokeLinejoin="round"
              />
              {/* Kilau zig-zag khas villager */}
              <path
                d="M38 25 L43 21 L47 25 L52 20 L57 24 L62 19.5 L67 24 L72 20.5 L77 25"
                stroke={hairHighlight}
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.78"
              />
            </>
          ) : (
            <>
              <path
                d="M28.5 46 C28.5 21 43 13 60 13 C77 13 91.5 21 91.5 46 C87 38 83 34 78 36 L75 30 L70 34 L63 30 L57 34 L50 30 L45 34 L41 36 C36 34 33 38 28.5 46 Z"
                fill={hairFill}
                stroke={INK}
                strokeWidth="2.3"
                strokeLinejoin="round"
              />
              {/* Kilau zig-zag hangat */}
              <path
                d="M38 26 L43 22 L47 26 L52 21 L57 25 L62 21 L67 25 L72 21.5 L77 26"
                stroke={hairHighlight}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.82"
              />
              {/* Mahkota bunga kecil khas Jeje */}
              <g transform="translate(60, 14)">
                <ellipse cx="-11" cy="2" rx="4.5" ry="2.2" transform="rotate(-22 -11 2)" fill="#4D8755" stroke={INK} strokeWidth="1.2" />
                <ellipse cx="11" cy="2" rx="4.5" ry="2.2" transform="rotate(22 11 2)" fill="#4D8755" stroke={INK} strokeWidth="1.2" />
                <circle cx="-5.5" cy="0.5" r="4.3" fill="#C34A42" stroke={INK} strokeWidth="1.4" />
                <circle cx="-5.5" cy="0.5" r="1.5" fill="#F7CA52" />
                <circle cx="5.5" cy="0.5" r="4.3" fill="#F7CA52" stroke={INK} strokeWidth="1.4" />
                <circle cx="5.5" cy="0.5" r="1.5" fill="#FFFDF8" />
                <circle cx="0" cy="-1.2" r="3.6" fill="#FFFDF8" stroke={INK} strokeWidth="1.3" />
                <circle cx="0" cy="-1.2" r="1.3" fill="#E59866" />
              </g>
            </>
          )}

          {/* Pipi merona radial lembut */}
          <ellipse cx="40" cy="54" rx="7" ry="4.4" fill={`url(#${blushGradId})`} />
          <ellipse cx="80" cy="54" rx="7" ry="4.4" fill={`url(#${blushGradId})`} />

          {/* Alis ekspresif */}
          {effExpression !== 'sedih' && effExpression !== 'ngantuk' && (
            <>
              <path d="M40.5 39 Q45.5 36.8 49.8 39" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
              <path d="M70.2 39 Q74.5 36.8 79.5 39" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
            </>
          )}

          {/* Mata hidup dengan iris berwarna, kilau ganda, & kedip alami */}
          <g className={shouldBlink ? 'chibi-eye-blink' : undefined}>
            {effExpression === 'semangat' ? (
              <>
                <path d="M41 47.5 Q46 41.5 51 47.5" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
                <path d="M69 47.5 Q74 41.5 79 47.5" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
              </>
            ) : effExpression === 'kedip' ? (
              <>
                <ellipse cx="46" cy="47.5" rx="4.4" ry="5.2" fill={INK} />
                <ellipse cx="46" cy="48.5" rx="3" ry="3.4" fill={irisFill} />
                <circle cx="47.5" cy="45.8" r="1.6" fill="#FFFFFF" />
                <circle cx="44.5" cy="49.8" r="0.8" fill="#FFFFFF" opacity="0.88" />
                {!isUno && <path d="M40.8 45 Q42.5 42.5 45.5 42.5" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />}
                <path d="M69 47.5 Q74 42.5 79 47.5" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
              </>
            ) : effExpression === 'ngantuk' ? (
              <>
                <path d="M41 47.5 Q46 51.2 51 47.5" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
                <path d="M69 47.5 Q74 51.2 79 47.5" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
                <path d="M42 40.5 L50 41.8" stroke={INK} strokeWidth="1.7" strokeLinecap="round" opacity="0.7" />
                <path d="M70 41.8 L78 40.5" stroke={INK} strokeWidth="1.7" strokeLinecap="round" opacity="0.7" />
              </>
            ) : effExpression === 'sedih' ? (
              <>
                <ellipse cx="46" cy="48" rx="4" ry="4.6" fill={INK} />
                <ellipse cx="46" cy="48.8" rx="2.6" ry="2.8" fill={irisFill} />
                <circle cx="47.2" cy="46.4" r="1.4" fill="#FFFFFF" />
                <ellipse cx="74" cy="48" rx="4" ry="4.6" fill={INK} />
                <ellipse cx="74" cy="48.8" rx="2.6" ry="2.8" fill={irisFill} />
                <circle cx="75.2" cy="46.4" r="1.4" fill="#FFFFFF" />
                <path d="M41 41.5 L49 39" stroke={INK} strokeWidth="2" strokeLinecap="round" />
                <path d="M79 41.5 L71 39" stroke={INK} strokeWidth="2" strokeLinecap="round" />
                <path d="M79.5 52 Q81.5 55 79.5 58 Q77.5 55 79.5 52 Z" fill="#60A5FA" />
              </>
            ) : (
              <>
                <ellipse cx="46" cy="47.5" rx="4.4" ry="5.2" fill={INK} />
                <ellipse cx="46" cy="48.5" rx="3" ry="3.4" fill={irisFill} />
                <circle cx="47.5" cy="45.8" r="1.6" fill="#FFFFFF" />
                <circle cx="44.5" cy="49.8" r="0.8" fill="#FFFFFF" opacity="0.88" />
                <ellipse cx="74" cy="47.5" rx="4.4" ry="5.2" fill={INK} />
                <ellipse cx="74" cy="48.5" rx="3" ry="3.4" fill={irisFill} />
                <circle cx="75.5" cy="45.8" r="1.6" fill="#FFFFFF" />
                <circle cx="72.5" cy="49.8" r="0.8" fill="#FFFFFF" opacity="0.88" />
                {!isUno && (
                  <>
                    <path d="M40.5 44.5 Q42.2 42 45 42" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
                    <path d="M79.5 44.5 Q77.8 42 75 42" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
                  </>
                )}
              </>
            )}
          </g>

          {/* Kacamata bundar khas Uno */}
          {isUno && (
            <g stroke={INK} strokeWidth="1.65" fill="none" opacity="0.88">
              <circle cx="46" cy="47.5" r="7.5" />
              <circle cx="74" cy="47.5" r="7.5" />
              <path d="M53.5 47 Q60 45.5 66.5 47" />
            </g>
          )}

          {/* Hidung imut bulat khas chibi Animal Crossing */}
          <path
            d="M57.6 52.3 Q60 49.4 62.4 52.3 Q60 54.8 57.6 52.3 Z"
            fill="#E68A6B"
            stroke={INK}
            strokeWidth="1.15"
            strokeLinejoin="round"
          />

          {/* Mulut sesuai ekspresi */}
          {effExpression === 'bingung' ? (
            <>
              <path d="M55 59 Q60 56 65 59" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
              <text
                x="87"
                y="26"
                fill="#C34A42"
                fontSize="16"
                fontWeight="800"
                fontFamily="Bricolage Grotesque, Plus Jakarta Sans, sans-serif"
              >
                ?
              </text>
            </>
          ) : effExpression === 'sedih' ? (
            <path d="M54.5 61 Q60 56.5 65.5 61" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
          ) : effExpression === 'ngantuk' ? (
            <>
              <ellipse cx="60" cy="59.5" rx="3" ry="2" fill="#E59866" stroke={INK} strokeWidth="1.7" />
              <text
                x="87"
                y="27"
                fill="#2E5A44"
                fontSize="14"
                fontWeight="800"
                fontFamily="Bricolage Grotesque, Plus Jakarta Sans, sans-serif"
              >
                z
              </text>
            </>
          ) : effExpression === 'semangat' || effExpression === 'kedip' ? (
            <path
              d="M54 56.8 Q60 64.5 66 56.8 Z"
              fill="#F08A78"
              stroke={INK}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          ) : (
            <path d="M55 57.2 Q60 62.2 65 57.2" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
          )}

          {/* Percikan ceria khas ilustrasi */}
          {(k.isCheering || pose === 'baca' || pose === 'sapa') && (
            <g>
              <path d="M16 27 L23 31" stroke="#F7CA52" strokeWidth="2.6" strokeLinecap="round" />
              <path d="M20 19 L25 26" stroke="#F7CA52" strokeWidth="2.6" strokeLinecap="round" />
              {k.isCheering && (
                <path
                  d="M95 19 L97 14 L99 19 L104 21 L99 23 L97 28 L95 23 L90 21 Z"
                  fill="#F7CA52"
                  stroke={INK}
                  strokeWidth="1.4"
                />
              )}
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
}: CompanionAvatarProps) {
  const uid = useId().replace(/:/g, '');
  const [bursts, setBursts] = useState<{ id: number; emote: string; offsetX: number }[]>([]);

  if (mode === 'svg-group') {
    const labelText = speechText ? speechText.slice(0, 32) : '';
    const bubbleWidth = Math.max(132, labelText.length * 8.6 + 30);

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
              rx="16"
              fill="#FFFDF8"
              stroke="#2E5A44"
              strokeWidth="2.8"
            />
            <path
              d="M-8 12 L0 24 L8 12 Z"
              fill="#FFFDF8"
              stroke="#2E5A44"
              strokeWidth="2.8"
              strokeLinejoin="round"
            />
            <line x1="-7" y1="12" x2="7" y2="12" stroke="#FFFDF8" strokeWidth="4" />
            <text
              x="0"
              y="-3"
              textAnchor="middle"
              fill="#26221C"
              fontSize="14"
              fontWeight="700"
              fontFamily="Bricolage Grotesque, Plus Jakarta Sans, sans-serif"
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
              expression={expression}
              pose={pose}
              walkPhase={walkPhase}
              reducedMotion={reducedMotion}
              showBackdrop={showBackdrop ?? false}
              uid={uid}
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
        accentColor={accentColor}
        expression={expression}
        pose={pose}
        walkPhase={walkPhase}
        reducedMotion={reducedMotion}
        showBackdrop={showBackdrop ?? true}
        uid={uid}
        allowBlink={size >= 44}
      />
    </svg>
  );

  if (!interactive) {
    return svgNode;
  }

  const triggerReaction = () => {
    const id = Date.now() + Math.random();
    const emote = INTERACTION_EMOTES[Math.floor(Math.random() * INTERACTION_EMOTES.length)];
    const offsetX = Math.round((Math.random() - 0.5) * 42);
    setBursts((prev) => [...prev.slice(-3), { id, emote, offsetX }]);
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((item) => item.id !== id));
    }, 850);
    onInteract?.();
  };

  return (
    <motion.button
      type="button"
      onClick={triggerReaction}
      whileHover={reducedMotion ? undefined : { scale: 1.06, y: -3, rotate: -1.5 }}
      whileTap={reducedMotion ? undefined : { scale: 0.92, rotate: 3 }}
      aria-label={label}
      className="relative inline-flex items-center justify-center rounded-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2E5A44]"
    >
      <AnimatePresence>
        {bursts.map((burst) => (
          <motion.span
            key={burst.id}
            aria-hidden="true"
            initial={{ opacity: 0, y: 0, x: burst.offsetX, scale: 0.5 }}
            animate={{ opacity: [0, 1, 0], y: -34, scale: [0.6, 1.25, 0.9] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            className="pointer-events-none absolute -top-1 text-base font-extrabold text-[#C34A42] dark:text-[#F7CA52] drop-shadow-xs z-20"
          >
            {burst.emote}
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
  },
): string {
  const colors = getOutfitColors(outfit, options?.accentColor);
  const accentMeta = getAvatarAccentMeta(options?.accentColor);
  const isUno = companion === 'uno';
  const hairFill = isUno ? '#5A3A28' : '#C98A3A';
  const skinFill = isUno ? '#FFE2C7' : '#FFE4CC';
  const irisFill = isUno ? '#4D3324' : '#2C5C88';
  const bgCircle = options?.accentColor
    ? accentMeta.backdropHex
    : isUno
      ? '#DDECD7'
      : '#FDF0C8';
  const size = options?.size ?? 44;
  const pose = options?.pose ?? 'diam';
  const flipTransform =
    options?.facing === 'left' ? 'transform="scale(-1, 1)" transform-origin="60 60"' : '';
  const cheerStar =
    pose === 'sorak'
      ? `<path d="M96 18 L99 11 L102 18 L109 21 L102 24 L99 31 L96 24 L89 21 Z" fill="#F7CA52" stroke="${INK}" stroke-width="2"/>`
      : '';
  const walkLegs =
    pose === 'jalan'
      ? `<rect x="44" y="94" width="10" height="12" rx="4" transform="rotate(-16 49 94)" fill="${colors.pants}" stroke="${INK}" stroke-width="2.4"/><rect x="66" y="94" width="10" height="12" rx="4" transform="rotate(16 71 94)" fill="${colors.pants}" stroke="${INK}" stroke-width="2.4"/>`
      : `<rect x="46" y="94" width="10" height="11" rx="4" fill="${colors.pants}" stroke="${INK}" stroke-width="2.4"/><rect x="64" y="94" width="10" height="11" rx="4" fill="${colors.pants}" stroke="${INK}" stroke-width="2.4"/>`;

  return `<svg width="${size}" height="${size}" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="60" cy="60" r="54" fill="${bgCircle}" stroke="#2E5A44" stroke-width="4.5"/>
    <g ${flipTransform}>
      ${walkLegs}
      <path d="M38 97 C38 80 46 73 60 73 C74 73 82 80 82 97 Z" fill="${colors.body}" stroke="${INK}" stroke-width="2.6"/>
      <path d="M60 20 C78 20 89 30 89 46 C89 60 77 69 60 69 C43 69 31 60 31 46 C31 30 42 20 60 20 Z" fill="${skinFill}" stroke="${INK}" stroke-width="2.8"/>
      ${
        isUno
          ? `<path d="M29 44 C28 21 43 13 60 13 C77 13 92 21 91 44 C86 35 80 31 74 34 C71 27 64 26 59 33 C53 26 45 27 41 34 C36 31 32 36 29 44 Z" fill="${hairFill}" stroke="${INK}" stroke-width="2.5"/>`
          : `<path d="M28.5 46 C28.5 21 43 13 60 13 C77 13 91.5 21 91.5 46 C87 38 83 34 78 36 L75 30 L70 34 L63 30 L57 34 L50 30 L45 34 L41 36 C36 34 33 38 28.5 46 Z" fill="${hairFill}" stroke="${INK}" stroke-width="2.5"/><circle cx="55" cy="14" r="3.8" fill="#C34A42" stroke="${INK}" stroke-width="1.3"/><circle cx="65" cy="14" r="3.8" fill="#F7CA52" stroke="${INK}" stroke-width="1.3"/>`
      }
      <ellipse cx="41" cy="54" rx="5" ry="2.6" fill="#F4978E" opacity="0.65"/>
      <ellipse cx="79" cy="54" rx="5" ry="2.6" fill="#F4978E" opacity="0.65"/>
      <ellipse cx="46" cy="48" rx="4.2" ry="4.8" fill="${INK}"/>
      <ellipse cx="46" cy="48.8" rx="2.7" ry="3" fill="${irisFill}"/>
      <circle cx="47.3" cy="46.4" r="1.4" fill="#FFFFFF"/>
      <ellipse cx="74" cy="48" rx="4.2" ry="4.8" fill="${INK}"/>
      <ellipse cx="74" cy="48.8" rx="2.7" ry="3" fill="${irisFill}"/>
      <circle cx="75.3" cy="46.4" r="1.4" fill="#FFFFFF"/>
      <path d="M58 52.3 Q60 49.5 62 52.3 Q60 54.5 58 52.3 Z" fill="#E68A6B"/>
      ${
        isUno
          ? `<circle cx="46" cy="48" r="7.2" stroke="${INK}" stroke-width="1.8" fill="none"/><circle cx="74" cy="48" r="7.2" stroke="${INK}" stroke-width="1.8" fill="none"/><path d="M53.2 47.5 Q60 46 66.8 47.5" stroke="${INK}" stroke-width="1.8"/>`
          : ''
      }
      <path d="M55 57 Q60 62 65 57" stroke="${INK}" stroke-width="2.3" stroke-linecap="round" fill="none"/>
      ${cheerStar}
    </g>
  </svg>`;
}

export const ChibiAvatar = CompanionAvatar;
