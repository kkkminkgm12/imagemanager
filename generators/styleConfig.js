'use strict';
/**
 * styleConfig.js
 * 이미지 생성 스타일 옵션 시스템
 *
 * 구조:
 *   STYLE_TYPES  — 렌더링 방식 (3D / 2D / 픽셀아트 / 2D픽셀)
 *   STYLE_THEMES — 분위기 테마 (포켓몬 / 디지몬 / 호러 / 판타지 / SF)
 *
 * 확장 포인트: COLOR_TONES, DETAIL_LEVELS, MOOD_MODIFIERS 추가 가능
 *
 * buildStylePrompt(styleType, styleTheme) → { prefix, quality, rendering, negative }
 *   prefix    : 프롬프트 맨 앞에 삽입 (스타일 키워드)
 *   quality   : 품질 앵커 키워드
 *   rendering : 렌더링 방식 서술
 *   negative  : 이 스타일과 어울리지 않는 것 (negative prompt 용)
 */

// ─────────────────────────────────────────────
// 1. 스타일 타입 (렌더링 방식)
// ─────────────────────────────────────────────
const STYLE_TYPES = {
  '3d': {
    id: '3d',
    label: '3D',
    icon: '🎲',
    quality: 'ultra high quality 3D render, octane render, physically based rendering,',
    rendering: [
      'full 3D rendered creature, subsurface scattering on skin and fur,',
      'volumetric lighting, hard and soft shadow casting,',
      'ray-traced reflections on eyes and glossy surfaces,',
      'depth of field, sharp subject with soft background bokeh,',
      'studio-quality 3D game asset, AAA game character model quality,',
      'smooth organic mesh with clean topology, no visible polygon edges,',
    ],
    negative: 'pixel art, flat 2D, hand-drawn, watercolor, sketch, cel-shaded flat look, low polygon, n64 style',
  },
  '2d': {
    id: '2d',
    label: '2D',
    icon: '🎨',
    quality: 'high quality 2D digital illustration, professional game art,',
    rendering: [
      'clean 2D digital illustration, smooth vector-like linework,',
      'cel-shaded coloring with clean flat color fills,',
      'crisp well-defined outlines, 2-4px stroke weight,',
      'smooth gradient shading without dithering,',
      'professional mobile game character art style,',
      'anti-aliased smooth edges, no pixelation,',
    ],
    negative: 'pixel art, dithering, pixelated, 3D render, photorealistic, noisy texture, film grain',
  },
  'pixel': {
    id: 'pixel',
    label: '픽셀아트',
    icon: '👾',
    quality: 'ultra polished premium pixel art, high quality retro game asset,',
    rendering: [
      'crisp sharp pixel art, no anti-aliasing, no blur, no smooth gradients,',
      'pixel cluster shading to simulate soft gradients,',
      'hand-crafted pixel style with clear dithering patterns,',
      'retro game sprite aesthetic, SNES to GBA era quality feel,',
      'limited but carefully chosen color palette, clean dithered transitions,',
      '64x64 to 128x128 effective resolution feel, scalable at any size,',
    ],
    negative: 'smooth gradients, anti-aliasing, blurry, 3D render, photorealistic, oil painting, watercolor',
  },
  '2d-pixel': {
    id: '2d-pixel',
    label: '2D 픽셀',
    icon: '🕹️',
    quality: 'high quality semi-pixel 2D art, polished indie game asset,',
    rendering: [
      'hybrid 2D pixel art style, clean linework with subtle pixel texture,',
      'smooth cel-shaded color areas with pixelated edge details,',
      'inspired by modern pixel-art RPGs and card games,',
      'crisp readable silhouette, bright vibrant color palette,',
      'slight pixel texture overlay on otherwise smooth fills,',
      'professional indie game character design, clear and iconic,',
    ],
    negative: 'full photorealism, 3D render, heavy dithering, muddy colors, excessive noise',
  },
};

// ─────────────────────────────────────────────
// 2. 스타일 테마 (분위기)
// ─────────────────────────────────────────────
const STYLE_THEMES = {
  'pokemon': {
    id: 'pokemon',
    label: '포켓몬 느낌',
    icon: '⚡',
    keywords: [
      'inspired by monster-collecting game aesthetic, fully original design,',
      'cute friendly creature with expressive large eyes and clear emotional read,',
      'compact rounded chibi proportions, large head relative to body,',
      'warm pastel-dominant color palette with vibrant accent colors,',
      'clean readable silhouette that reads well at small sizes,',
      'family-friendly fun creature design, approachable and memorable,',
    ],
    mood: 'cheerful, adventurous, friendly',
    colorBias: 'warm pastel base with vivid elemental accent colors',
  },
  'digimon': {
    id: 'digimon',
    label: '디지몬 느낌',
    icon: '🔱',
    keywords: [
      'inspired by digital monster aesthetic, fully original design,',
      'more angular and mechanical design language mixed with organic creature forms,',
      'bolder geometric armor-like features, angular details on joints and back,',
      'dramatic contrast between organic soft parts and hard mechanical elements,',
      'slightly more mature and edgy creature design while remaining expressive,',
      'strong defined musculature, confident battle-ready stance,',
    ],
    mood: 'powerful, determined, intense',
    colorBias: 'bold primary colors with metallic accents and sharp contrast',
  },
  'horror': {
    id: 'horror',
    label: '호러',
    icon: '💀',
    keywords: [
      'dark horror creature design, unsettling and eerie atmosphere,',
      'twisted anatomy with disturbing proportions, uncanny valley feel,',
      'grim dark color palette, deep shadows with sickly highlight accents,',
      'visible decay, rot, or corruption elements on creature surface,',
      'multiple eyes or misplaced facial features, body horror aesthetic,',
      'gothic nightmare creature, threatening and grotesque design,',
    ],
    mood: 'sinister, terrifying, grotesque',
    colorBias: 'desaturated dark tones with sickly green, blood red, or void black accents',
  },
  'fantasy': {
    id: 'fantasy',
    label: '판타지',
    icon: '🐉',
    keywords: [
      'high fantasy creature design, epic magical aesthetic,',
      'ornate decorative details: runes, scrollwork, arcane symbols on body,',
      'flowing magical energy effects, elemental aura manifestations,',
      'rich jewel-tone color palette evoking medieval fantasy,',
      'majestic and mythological creature feel, lore-rich design,',
      'intricate pattern work inspired by medieval bestiary illuminations,',
    ],
    mood: 'majestic, mystical, epic',
    colorBias: 'deep jewel tones — sapphire, emerald, gold, crimson with magical glow accents',
  },
  'scifi': {
    id: 'scifi',
    label: 'SF',
    icon: '🚀',
    keywords: [
      'science fiction creature design, futuristic bio-mechanical aesthetic,',
      'cybernetic implants and bioluminescent markings on creature,',
      'sleek hi-tech surface textures: carbon fiber, titanium plating, neon circuits,',
      'cool-toned color palette with neon accent glow lines,',
      'alien biology meets advanced technology fusion design,',
      'holographic data patterns, energy conduit veins, sensor array features,',
    ],
    mood: 'futuristic, alien, technological',
    colorBias: 'dark navy / steel gray base with electric blue, cyan, or neon purple bioluminescent accents',
  },
};

// ─────────────────────────────────────────────
// 3. 확장 포인트 — 색감 / 디테일 수준 (추후 추가용)
// ─────────────────────────────────────────────
// const COLOR_TONES = { ... };    // 따뜻한 / 차가운 / 모노크롬 등
// const DETAIL_LEVELS = { ... };  // 단순 / 보통 / 복잡 등
// const MOOD_MODIFIERS = { ... }; // 귀여운 / 어두운 / 위엄있는 등

// ─────────────────────────────────────────────
// 4. 기본값
// ─────────────────────────────────────────────
const DEFAULT_STYLE_TYPE  = 'pixel';
const DEFAULT_STYLE_THEME = 'pokemon';

// ─────────────────────────────────────────────
// 5. 프롬프트 빌더 (핵심)
// ─────────────────────────────────────────────
/**
 * buildStylePrompt(styleType, styleTheme)
 *
 * @param {string} styleType  — 'pixel' | '2d-pixel' | '2d' | '3d'
 * @param {string} styleTheme — 'pokemon' | 'digimon' | 'horror' | 'fantasy' | 'scifi'
 * @returns {{
 *   prefix:    string,  // 프롬프트 최상단 삽입용 (품질+스타일 선언)
 *   rendering: string,  // 렌더링 방식 서술 블록
 *   theme:     string,  // 분위기 키워드 블록
 *   negative:  string,  // negative prompt 용
 *   meta: { styleType, styleTheme, typeLabel, themeLabel }
 * }}
 */
function buildStylePrompt(styleType = DEFAULT_STYLE_TYPE, styleTheme = DEFAULT_STYLE_THEME) {
  const type  = STYLE_TYPES[styleType]   || STYLE_TYPES[DEFAULT_STYLE_TYPE];
  const theme = STYLE_THEMES[styleTheme] || STYLE_THEMES[DEFAULT_STYLE_THEME];

  return {
    prefix:    `${type.quality} ${theme.keywords[0]}`,
    rendering: type.rendering.join(' '),
    theme:     theme.keywords.slice(1).join(' '),
    negative:  type.negative,
    meta: {
      styleType:  type.id,
      styleTheme: theme.id,
      typeLabel:  type.label,
      themeLabel: theme.label,
      mood:       theme.mood,
      colorBias:  theme.colorBias,
    },
  };
}

// ─────────────────────────────────────────────
// exports
// ─────────────────────────────────────────────
module.exports = {
  STYLE_TYPES,
  STYLE_THEMES,
  DEFAULT_STYLE_TYPE,
  DEFAULT_STYLE_THEME,
  buildStylePrompt,
};
