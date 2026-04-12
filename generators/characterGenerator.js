'use strict';
/**
 * characterGenerator.js
 * 플레이어 캐릭터 이미지 프롬프트 생성
 * 스타일: styleConfig.js 기반 동적 조합 (기본값: 픽셀아트 × 포켓몬 느낌)
 */
const { buildStylePrompt, DEFAULT_STYLE_TYPE, DEFAULT_STYLE_THEME } = require('./styleConfig');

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

function buildPrompt(animal, element, rarity, pose, styleType = DEFAULT_STYLE_TYPE, styleTheme = DEFAULT_STYLE_THEME) {
  const cfg   = RARITY_CONFIG[rarity];
  const style = buildStylePrompt(styleType, styleTheme);

  return [
    // ① 품질 앵커 + 스타일 선언 (styleConfig 주입)
    style.prefix,

    // ② 렌더링 방식 (styleConfig 주입)
    style.rendering,

    // ③ 분위기/테마 키워드 (styleConfig 주입)
    style.theme,

    // ④ 조명 / 깊이 (희귀도별 고정)
    `${cfg.lighting},`,
    `subtle ambient occlusion in body crevices,`,
    `rim lighting for depth separation from background,`,
    `glossy specular highlights on eyes and shiny surfaces,`,

    // ⑤ 캐릭터 설정
    `a single original creature based on ${animal} motif,`,
    `elemental type: ${element.type},`,
    `distinctive features: ${element.feature},`,
    `material rendering: ${element.material},`,
    `silhouette: ${cfg.silhouette},`,
    `design extras: ${cfg.extras},`,

    // ⑥ 색상 (스타일 colorBias + 원소 palette 조합)
    `color direction: ${style.meta.colorBias},`,
    `element palette: ${element.palette},`,
    `subtle hue shifting in shadow tones and highlight tones,`,

    // ⑦ 포즈 / 뷰 / 비율
    `${pose},`,
    `cute stylized proportions with large expressive head, compact body,`,
    `large eyes with reflective glossy highlights and detailed iris,`,
    `full body visible, centered composition,`,

    // ⑧ 희귀도 실루엣 / 오라
    `rarity tier: ${rarity} — ${cfg.aura},`,

    // ⑨ 배경
    `clean minimal background, soft neutral gradient or pure white,`,

    // ⑩ 부정 조건 (기본 + 스타일별 negative 합산)
    `no text, no watermark, no border frame, no UI elements,`,
    `no multiple characters, no background scenery or characters,`,
    `no existing Pokémon or copyrighted character designs,`,
    `no villain or evil expression,`,
    style.negative,
  ].join(' ');
}

function generateCharacterData(opts = {}) {
  const result = [];
  let id = 1;
  const seen = new Set();

  // style 옵션 (없으면 기본값)
  const styleType  = opts.styleType  || DEFAULT_STYLE_TYPE;
  const styleTheme = opts.styleTheme || DEFAULT_STYLE_THEME;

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
      const prompt = buildPrompt(animal, element, rarity, pose, styleType, styleTheme);

      result.push({
        id,
        slug,
        rarity,
        parts: { animal, elementType: element.type },
        pose,
        prompt,
        style: { styleType, styleTheme },  // 생성 시 사용된 스타일 기록
        imageUrl: null,
        createdAt: new Date().toISOString(),
      });

      id++;
      i++;
    }
  }

  return result;
}

module.exports = { generateCharacterData, buildPrompt };
