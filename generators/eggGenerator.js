'use strict';
/**
 * eggGenerator.js
 * 등급별 알(egg) Midjourney 수준 고퀄리티 프롬프트 생성
 *
 * 핵심 원칙:
 * - 숫자 수치 없음, 모든 강도는 비주얼 묘사로 표현
 * - 열기 전이 더 기대되는 "보상 + 기대감" 설계
 * - 등급이 높을수록 압도적으로 차이가 남
 */

const EGG_RARITY_CONFIG = {
  common: {
    shell:    'smooth matte white porcelain shell, faint pearl luster, clean unbroken oval form',
    glow:     'barely perceptible soft white halo resting close to the shell surface, like moonlight on still water',
    aura:     'no visible aura, serene stillness surrounds the egg',
    particles:'single tiny dust mote drifting near the shell, almost invisible',
    pattern:  'hairline thin etched oval ring pattern on shell, subtle as a whisper',
    energy:   'quiet dormant energy, peaceful and patient, no visible power',
    lighting: 'gentle diffused top light, soft shadow underneath, minimal contrast',
    mood:     'humble origins, simple beauty, a beginning',
  },
  uncommon: {
    shell:    'smooth jade-green shell with organic texture, living moss undertone, warm healthy sheen',
    glow:     'soft steady green glow blooming outward from shell like sunlight through leaves, visible breathing rhythm',
    aura:     'wispy tendrils of natural green mist curling upward from base of egg, gentle life energy rising',
    particles:'small bright green leaf-shaped sparks drifting lazily around the egg, as if weightless',
    pattern:  'thin vine and leaf tracery carved into shell surface, glowing faintly at the edges',
    energy:   'warm life force stirring within, the pulse of nature waking up',
    lighting: 'warm morning light from above, soft rim glow from below, light spilling onto dark ground',
    mood:     'something alive inside, growth ready to happen',
  },
  rare: {
    shell:    'deep sapphire blue shell with glossy wet sheen, subtle electric crackling on surface, cool metallic undertone',
    glow:     'bright electric blue halo radiating outward in clear rings, like light through deep water, steady but charged',
    aura:     'flowing arcs of blue energy circling the egg in smooth orbits, leaving faint light trails behind',
    particles:'cascading bright blue sparks raining upward around the egg like rising embers from cold fire',
    pattern:  'ripple wave engravings across the shell surface glowing icy blue, concentric energy rings visible',
    energy:   'contained kinetic power humming beneath the shell, electricity waiting to be released',
    lighting: 'strong cool rim light slicing across the dark, deep shadow contrast, specular highlight sharp as glass',
    mood:     'power held back by a thin shell, anticipation of something fast and brilliant',
  },
  epic: {
    shell:    'dark amethyst purple shell veined with bright violet cracks of inner light, ancient and dense',
    glow:     'intense pulsing violet aura surging outward in waves, like a heartbeat of dark magic, deep and hypnotic',
    aura:     'swirling vortex of purple and indigo energy wrapping around the egg, arcane sigils forming and dissolving in the mist',
    particles:'dense spiral of glowing purple motes orbiting in tight formation, crackling arcs jumping between them',
    pattern:  'intricate runic glyphs engraved across shell surface blazing violet light, sacred geometry layered underneath',
    energy:   'overwhelming arcane pressure seeping through shell cracks, forbidden power barely contained',
    lighting: 'dramatic underlighting in deep purple, rim light blazing violet, shadow dramatic as a stage',
    mood:     'dangerous power, ancient secret, the feeling of something forbidden about to break free',
  },
  legendary: {
    shell:    'radiant molten gold shell luminous from within, surface like polished sunlight, divine warmth emanating',
    glow:     'blinding sacred golden light erupting outward in long sweeping rays like a sunrise, cannot look directly at it',
    aura:     'massive golden halo surrounding the entire egg like a divine crown, warm light flooding the scene in all directions',
    particles:'torrential golden stardust showering upward and outward, glittering light flares bursting like fireworks in slow motion',
    pattern:  'sacred geometry mandala blazing across shell in white-gold light, divine sigils rotating slowly around it',
    energy:   'celestial power overflowing the shell, divine heat and light too great to fully contain, air shimmering around it',
    lighting: 'self-illuminated from within, casting golden light onto everything around it, deep dramatic shadow beyond the halo',
    mood:     'awe, reverence, the feeling of holding something that should not exist in mortal hands',
  },
  mythic: {
    shell:    'pale crimson shell fractured with void cracks bleeding prismatic light, translucent sections revealing shifting cosmos within',
    glow:     'reality-distorting light erupting from every crack, cycling through deep red rose violet white in slow prismatic waves, space bending near the shell',
    aura:     'massive cosmic energy field warping the space around the egg, stars and nebula fragments visible inside the aura, reality tearing at the edges',
    particles:'stars and burning energy shards orbiting in chaotic rings, cosmic rune symbols materializing and dissolving, void fragments drifting like ash from a dying star',
    pattern:  'shell surface showing a miniature cosmos inside the cracks, impossible geometry etched across it, the universe contained in an egg',
    energy:   'transcendent force beyond comprehension pressing outward, the boundary between the egg and reality itself is dissolving',
    lighting: 'multi-directional prismatic self-illumination, every crack a light source, casting colored shadows in impossible directions',
    mood:     'overwhelming, terrifying beauty, the feeling that the universe is about to change, you cannot look away',
  },
};

const RARITY_LIST = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];

function buildEggPrompt(rarity) {
  const cfg = EGG_RARITY_CONFIG[rarity];
  return [
    // ① 품질 + 스타일 앵커
    `ultra polished premium fantasy game asset,`,
    `high-quality stylized 2D digital illustration, game item art style,`,
    `single egg object centered composition, clean silhouette on dark background,`,
    `no collage, unified single design, masterful hand-crafted detail,`,

    // ② 알 형태 + 껍데기
    `${cfg.shell},`,

    // ③ 빛 + 글로우
    `${cfg.glow},`,

    // ④ 오라 + 에너지 흐름
    `${cfg.aura},`,

    // ⑤ 파티클
    `${cfg.particles},`,

    // ⑥ 표면 문양
    `${cfg.pattern},`,

    // ⑦ 에너지 설명
    `${cfg.energy},`,

    // ⑧ 조명
    `${cfg.lighting},`,

    // ⑨ 분위기
    `mood: ${cfg.mood},`,

    // ⑩ 배경
    `deep dark void background to maximize visual impact of glow and light,`,
    `background so dark it absorbs all ambient light, making the egg glow feel explosive,`,

    // ⑪ 부정 조건
    `no text, no watermark, no border frame, no UI overlay, no numbers,`,
    `no multiple eggs, no creatures, no characters, no scenery, no collage,`,
    `no photorealistic photo render, no 3D CGI look, no anime style,`,
    `no chicken, no bird, no animal features visible`,
  ].join(' ');
}

function generateEggData(opts = {}) {
  const countPerRarity = Math.max(1, opts.countPerRarity || 1);
  const result = [];
  let id = 1;
  for (const rarity of RARITY_LIST) {
    for (let i = 0; i < countPerRarity; i++) {
      const suffix = countPerRarity === 1 ? '' : `_${String(i + 1).padStart(3, '0')}`;
      result.push({
        id,
        slug:     `egg_${rarity}${suffix}`,
        rarity,
        prompt:   buildEggPrompt(rarity),
        imageUrl: null,
        createdAt: new Date().toISOString(),
      });
      id++;
    }
  }
  return result;
}

module.exports = { generateEggData };
