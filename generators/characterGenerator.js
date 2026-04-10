'use strict';
/**
 * characterGenerator.js
 * 플레이어 캐릭터 이미지 프롬프트 생성
 * 스타일: 고퀄리티 픽셀아트 — 반사실적 조명/재질, 희귀도별 실루엣 변화
 */

const RARITY_LIST = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];

const ANIMAL_MOTIFS = [
  'fox', 'cat', 'bear cub', 'rabbit', 'lizard', 'wolf pup', 'turtle',
  'frog', 'bird', 'mouse', 'dragon hatchling', 'owl', 'deer', 'beaver',
  'seal', 'penguin', 'crab', 'snail', 'hamster', 'panda',
];

const ELEMENT_TYPES = [
  { type: 'fire',     feature: 'small flame on tail tip, ember sparks floating nearby',         material: 'fur with glowing ember veins, hot shimmer on edges',      palette: 'deep crimson, vivid orange, warm cream, ashy dark gray' },
  { type: 'water',    feature: 'water droplet crest on forehead, fins on cheeks',               material: 'smooth wet scales with specular highlight, translucent fins', palette: 'deep ocean blue, teal, icy white, dark navy shadow' },
  { type: 'grass',    feature: 'leaf crown on head, small vine coiled around one arm',          material: 'soft moss-covered hide, leafy texture with vein detail',  palette: 'rich forest green, lime highlight, earthy brown, cream' },
  { type: 'electric', feature: 'lightning bolt tail, static sparks on cheeks and shoulders',    material: 'short bristly fur with charged golden tips, crackling aura', palette: 'vivid yellow, electric white, dark charcoal, gold' },
  { type: 'psychic',  feature: 'glowing third eye on forehead, floating geometric crystal shards', material: 'smooth silken skin with inner light glow, translucent aura', palette: 'soft rose pink, lavender, bright white, deep violet shadow' },
  { type: 'earth',    feature: 'rocky crystal spines on back, stone-patterned armored belly',   material: 'rough stone texture with mineral glint, cracked surface detail', palette: 'warm ochre, stone gray, sand beige, deep brown shadow' },
  { type: 'wind',     feature: 'feathered wings on back, swirling air wisps circling body',     material: 'light hollow-bone feathers with iridescent sheen',         palette: 'sky blue, white, pale gray, soft cyan highlight' },
  { type: 'dark',     feature: 'shadow cloak draped on back, crescent moon mark on forehead',   material: 'void-absorbing dark fur, subtle starlight flecks embedded', palette: 'deep obsidian, dark purple, cold silver, pale moon white' },
  { type: 'ice',      feature: 'ice crystal horn, snowflake etch on chest and paw pads',        material: 'frost-covered fur with refracted prismatic highlight on crystals', palette: 'glacial blue-white, pale cyan, deep ice navy, bright specular white' },
  { type: 'normal',   feature: 'oversized fluffy tail, soft pastel spots on belly',             material: 'dense plush fur with layered depth shading, velvet texture', palette: 'warm beige, cream, dusty rose, soft warm shadow brown' },
];

// 희귀도별 실루엣 변화 규칙
const RARITY_CONFIG = {
  common: {
    silhouette: 'simple compact rounded body, no extra appendages, clear clean outline',
    extras:     'natural creature, no special markings',
    aura:       'no aura',
    lighting:   'soft directional top-left light, 4-level shading depth',
    count: 60,
  },
  uncommon: {
    silhouette: 'slightly elongated body with one distinctive feature variation, slightly complex outline',
    extras:     'subtle pattern or marking variation on body surface',
    aura:       'very faint soft outline glow',
    lighting:   'clear top-left directional light, 4-level shading, soft rim light',
    count: 60,
  },
  rare: {
    silhouette: 'medium build with two visible special features extending from body',
    extras:     'patterned surface detail, secondary color accent markings',
    aura:       'subtle elemental particle effect floating around body',
    lighting:   'strong top-left directional light, 5-level shading, visible rim lighting',
    count: 60,
  },
  epic: {
    silhouette: 'powerful build with major silhouette extension: wings or horns or cape or armor plating',
    extras:     'complex surface pattern, glowing markings along body',
    aura:       'visible glowing elemental energy aura surrounding body',
    lighting:   'dramatic top-left key light, 5-level shading, strong contrast rim light, ambient occlusion in crevices',
    count: 50,
  },
  legendary: {
    silhouette: 'majestic large form with multiple silhouette extensions: wings and horns and flowing energy tail',
    extras:     'intricate divine pattern on body, radiant glowing eyes, sacred geometry motif',
    aura:       'radiant halo of elemental energy, divine light rays emanating outward',
    lighting:   'high contrast cinematic lighting, 6-level shading, strong rim light, glowing self-illumination on markings',
    count: 40,
  },
  mythic: {
    silhouette: 'otherworldly transcendent form, unique impossible anatomy: translucent body parts or void cracks or celestial geometry',
    extras:     'cosmic or divine transformation, prismatic color shift across body, reality-distortion visual effects',
    aura:       'blinding prismatic cosmic aura, void fractures with inner light, stars or runes orbiting body',
    lighting:   'self-illuminated form, multi-directional magical light sources, extreme contrast, 6-level shading',
    count: 30,
  },
};

const POSES = [
  'front-facing idle pose, slight weight shift to one leg',
  'three-quarter view standing, head slightly turned toward viewer',
  'front view with one arm slightly raised, confident stance',
  'three-quarter view with tail prominently visible',
  'front-facing with puffed chest, proud expression',
  'three-quarter battle-ready stance, low center of gravity',
  'front view sitting upright, alert posture',
  'slight three-quarter view, wide curious eyes, relaxed arms',
  'front-facing with arms slightly out, welcoming pose',
  'three-quarter view looking upward slightly, hopeful expression',
];

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

function buildPrompt(animal, element, rarity, pose) {
  const cfg = RARITY_CONFIG[rarity];

  return [
    // ① 품질 앵커
    `ultra polished premium game asset,`,
    `high-quality pixel art creature character,`,

    // ② 스타일
    `inspired by classic monster-collecting games but fully original, not copying any existing character,`,
    `high-resolution pixel art (64x64 to 128x128 feel),`,
    `crisp sharp pixels, no blur, no anti-aliasing, no smooth gradients,`,
    `hand-crafted pixel style, semi-realistic rendering within pixel constraints,`,

    // ③ 조명 / 깊이
    `${cfg.lighting},`,
    `subtle ambient occlusion in body crevices,`,
    `rim lighting for depth separation from background,`,
    `glossy specular highlights on eyes and shiny surfaces,`,
    `pixel cluster shading to simulate soft gradients,`,

    // ④ 캐릭터 설정
    `a single original creature based on ${animal} motif,`,
    `elemental type: ${element.type},`,
    `distinctive features: ${element.feature},`,
    `material rendering: ${element.material},`,
    `silhouette: ${cfg.silhouette},`,
    `design extras: ${cfg.extras},`,

    // ⑤ 색상
    `controlled rich color palette — ${element.palette},`,
    `subtle hue shifting in shadow tones and highlight tones,`,

    // ⑥ 포즈 / 뷰 / 비율
    `${pose},`,
    `cute stylized proportions with large expressive head, compact body,`,
    `large eyes with reflective glossy highlights and detailed iris,`,
    `full body visible, centered composition,`,

    // ⑦ 희귀도 실루엣 / 오라
    `rarity tier: ${rarity} — ${cfg.aura},`,

    // ⑧ 배경
    `clean minimal background, soft neutral gradient or pure white,`,

    // ⑨ 부정 조건
    `no text, no watermark, no border frame, no UI elements,`,
    `no multiple characters, no background scenery or characters,`,
    `no existing Pokémon or copyrighted character designs,`,
    `no photorealistic rendering, no 3D look, no oil painting, no watercolor,`,
    `no villain or evil expression`,
  ].join(' ');
}

function generateCharacterData(opts = {}) {
  const result = [];
  let id = 1;
  const seen = new Set();

  for (const rarity of RARITY_LIST) {
    const cfg   = RARITY_CONFIG[rarity];
    const count = opts.count ? Math.floor(opts.count / 6) : cfg.count;

    let i = 0, attempts = 0;
    while (i < count && attempts < count * 30) {
      attempts++;
      const animal  = pick(ANIMAL_MOTIFS);
      const element = pick(ELEMENT_TYPES);
      const key     = `${rarity}|${animal}|${element.type}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const pose   = POSES[i % POSES.length];
      const slug   = `char_${rarity}_${String(id).padStart(3, '0')}`;
      const prompt = buildPrompt(animal, element, rarity, pose);

      result.push({
        id,
        slug,
        rarity,
        parts: { animal, elementType: element.type },
        pose,
        prompt,
        imageUrl: null,
        createdAt: new Date().toISOString(),
      });

      id++;
      i++;
    }
  }

  return result;
}

module.exports = { generateCharacterData };
