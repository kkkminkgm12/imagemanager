'use strict';
/**
 * enemyGenerator.js
 * 적 캐릭터 이미지 프롬프트 데이터 생성
 * 스타일: styleConfig.js 기반 동적 조합 (기본값: 픽셀아트 × 포켓몬 느낌)
 */
const { buildStylePrompt, DEFAULT_STYLE_TYPE, DEFAULT_STYLE_THEME } = require('./styleConfig');

const CREATURE_POOL = {
  easy: [
    { body: 'small lizard',            feature: 'tiny horns',            color: 'olive green' },
    { body: 'round slime',             feature: 'angry eyes',            color: 'purple' },
    { body: 'little bat',              feature: 'fangs',                 color: 'dark gray' },
    { body: 'baby dragon',             feature: 'stubby wings',          color: 'red-orange' },
    { body: 'chibi wolf',              feature: 'spiked collar',         color: 'steel blue' },
    { body: 'small crab',              feature: 'giant claws',           color: 'crimson' },
    { body: 'mini golem',              feature: 'cracked stone skin',    color: 'brown' },
    { body: 'tiny snake',              feature: 'glowing eyes',          color: 'dark green' },
    { body: 'round mushroom creature', feature: 'spore attack',          color: 'red and white' },
    { body: 'small beetle',            feature: 'sharp mandibles',       color: 'black and gold' },
    { body: 'chibi fox',               feature: 'ember tail',            color: 'orange' },
    { body: 'little toad',             feature: 'poison spots',          color: 'teal' },
    { body: 'tiny mole',               feature: 'drill claws',           color: 'dark brown' },
    { body: 'small owl',               feature: 'sharp talons',          color: 'gray and white' },
    { body: 'chibi scorpion',          feature: 'glowing stinger',       color: 'yellow' },
  ],
  normal: [
    { body: 'armored lizard',          feature: 'spiked back',           color: 'dark teal' },
    { body: 'dark wolf warrior',       feature: 'battle scars',          color: 'midnight blue' },
    { body: 'stone golem',             feature: 'glowing core',          color: 'granite gray' },
    { body: 'fire fox',                feature: 'flame mane',            color: 'fiery orange' },
    { body: 'ice bear',                feature: 'frost claws',           color: 'icy blue' },
    { body: 'electric eagle',          feature: 'lightning wings',       color: 'yellow and white' },
    { body: 'lava lizard',             feature: 'magma cracks on skin',  color: 'dark red' },
    { body: 'shadow panther',          feature: 'ghost aura',            color: 'dark purple' },
    { body: 'poison serpent',          feature: 'venomous fangs',        color: 'toxic green' },
    { body: 'steel boar',              feature: 'iron tusks',            color: 'metallic gray' },
    { body: 'storm hawk',              feature: 'thunder beak',          color: 'stormy blue' },
    { body: 'sand scorpion',           feature: 'twin stingers',         color: 'sandy orange' },
    { body: 'deep sea shark',          feature: 'glowing dorsal fin',    color: 'navy blue' },
    { body: 'jungle gorilla',          feature: 'war paint',             color: 'dark brown' },
    { body: 'crystal spider',          feature: 'gem abdomen',           color: 'sapphire blue' },
  ],
  hard: [
    { body: 'frost dragon',            feature: 'blizzard breath',       color: 'ice white and blue' },
    { body: 'lava titan',              feature: 'erupting shoulders',    color: 'molten red' },
    { body: 'storm phoenix',           feature: 'hurricane wings',       color: 'golden yellow' },
    { body: 'shadow chimera',          feature: 'multiple void heads',   color: 'deep black and purple' },
    { body: 'ancient leviathan',       feature: 'coral armor',           color: 'ocean dark blue' },
    { body: 'iron king gorilla',       feature: 'steel crown',           color: 'gunmetal' },
    { body: 'chaos kraken',            feature: 'dark tentacles',        color: 'abyss black' },
    { body: 'plague dragon',           feature: 'toxic miasma cloud',    color: 'sickly green' },
    { body: 'thunder titan beetle',    feature: 'capacitor horns',       color: 'electric blue' },
    { body: 'cursed panther lord',     feature: 'ethereal chains',       color: 'dark violet' },
    { body: 'volcanic golem king',     feature: 'magma crown',           color: 'obsidian black' },
    { body: 'blizzard wyvern',         feature: 'frost spines',          color: 'pale blue' },
    { body: 'venom hydra',             feature: 'three heads',           color: 'swamp green' },
    { body: 'chaos wolf alpha',        feature: 'dark flame mane',       color: 'crimson and black' },
    { body: 'giant war mantis',        feature: 'scythe blades',         color: 'emerald green' },
  ],
  boss: [
    { body: 'dragon emperor',          feature: 'divine golden armor',   color: 'gold and obsidian' },
    { body: 'void destroyer',          feature: 'dimensional rifts',     color: 'cosmic black and purple' },
    { body: 'fallen archangel',        feature: 'shattered dark wings',  color: 'dark gold and crimson' },
    { body: 'chaos god serpent',       feature: 'reality-warping aura',  color: 'prismatic rainbow' },
    { body: 'abyssal overlord',        feature: 'many eyes all over body', color: 'midnight void black' },
    { body: 'immortal phoenix king',   feature: 'eternal flame crown',   color: 'blinding white and gold' },
    { body: 'cosmic titan',            feature: 'galaxy swirling in chest', color: 'nebula purple and blue' },
    { body: 'world tree shadow',       feature: 'corrupted root tendrils', color: 'dark emerald and black' },
    { body: 'fate arbiter',            feature: 'giant scales of judgment', color: 'silver and dark red' },
    { body: 'ancient chaos beast',     feature: 'absolute zero aura',    color: 'void white and black' },
    { body: 'undead dragon god',       feature: 'soul fire eyes',        color: 'bone white and necrotic green' },
    { body: 'storm god',               feature: 'hurricane body',        color: 'electric storm gray' },
    { body: 'time devourer',           feature: 'clock gears fused to body', color: 'brass and shadow' },
    { body: 'darkness incarnate',      feature: 'consuming black hole core', color: 'pure black with red cracks' },
    { body: 'divine tyrant',           feature: 'broken halo and chains', color: 'corrupted gold and dark' },
  ],
};

const DIFF_CONFIG = {
  easy:   { count: 75, rarity: ['common','uncommon'], pixelSize: '48x48',  spriteNote: 'small cute villain sprite, simple shape, 4-6 colors',                              paletteBase: 'NES 4-color' },
  normal: { count: 75, rarity: ['rare'],              pixelSize: '64x64',  spriteNote: 'medium aggressive villain sprite, bold shape, 6-8 colors',                        paletteBase: 'GBA 8-color' },
  hard:   { count: 75, rarity: ['epic'],              pixelSize: '80x80',  spriteNote: 'large intimidating villain sprite, powerful pose, 8-12 colors, glowing effects',   paletteBase: 'SNES 12-color' },
  boss:   { count: 75, rarity: ['legendary','mythic'], pixelSize: '96x96', spriteNote: 'massive godlike boss sprite, dramatic pose, 14-16 colors, intense aura, sparkles', paletteBase: '16-color max' },
};

const NAMES = {
  easy:   ['야생 고블린','숲의 도마뱀','동굴 박쥐','독버섯 몬스터','진흙 슬라임','작은 늑대','나무 정령','돌 게','독충','모래 두더지','아기 뱀','숲 파리','잡초 괴물','흙 두꺼비','들쥐 전사'],
  normal: ['돌 골렘','용암 리자드','어둠 기사','뇌전 독수리','철갑 멧돼지','독안개 뱀','화염 여우','얼음 곰','모래 전갈','심해 상어','폭풍 매','강철 갑옷 딱정벌레','용사 원숭이','번개 늑대','독사 궁수'],
  hard:   ['서리 드래곤','심연의 크라켄','혼돈의 키메라','지옥의 불사조','철갑 골렘 왕','독룡','어둠의 군주','폭풍 독수리 왕','심해 레비아탄','화염 킹 고릴라','벼락 타이탄 딱정벌레','저주받은 팬서','광기의 하이에나','독버섯 마왕','빙하 상어 군주'],
  boss:   ['타락한 대천사','차원의 파괴자','세계수의 그림자','혼돈의 신','심연의 지배자','불멸의 드래곤 황제','우주의 파괴신','영원의 지배자','운명의 재판관','절대 무의 군주','어둠의 신','혼돈의 군주','파멸의 신','영겁의 지배자','절대악의 화신'],
};

const POSES = ['battle stance','attack pose','roaring pose','charging forward','leaping attack','power up glowing','rage mode','ready to strike','menacing idle','intimidating glare'];

function calcRarity(difficulty, index) {
  const r = DIFF_CONFIG[difficulty].rarity;
  if (r.length === 1) return r[0];
  if (difficulty === 'easy') return (index % 5 < 2) ? 'common' : 'uncommon';
  return (index % 2 === 0) ? 'legendary' : 'mythic';
}

function buildPrompt(difficulty, creature, rarity, pose, styleType = DEFAULT_STYLE_TYPE, styleTheme = DEFAULT_STYLE_THEME) {
  const cfg   = DIFF_CONFIG[difficulty];
  const style = buildStylePrompt(styleType, styleTheme);

  return [
    // ① 품질 앵커 + 스타일 선언 (styleConfig 주입)
    style.prefix,

    // ② 렌더링 방식 (styleConfig 주입)
    style.rendering,

    // ③ 분위기/테마 (적 특성에 맞게 어두운 방향으로 고정 오버라이드)
    `menacing villain creature design, fierce and threatening expression,`,
    `${style.meta.mood} visual direction,`,

    // ④ 캐릭터 설정 (난이도별)
    `${cfg.pixelSize} sprite feel, ${cfg.spriteNote},`,
    `a single villain monster: ${creature.body},`,
    `distinctive feature: ${creature.feature},`,
    `color scheme: ${creature.color} (mood: ${style.meta.colorBias}),`,

    // ⑤ 포즈
    `${pose}, fierce glowing eyes,`,
    `full body visible, front-facing, centered composition,`,

    // ⑥ 색상 팔레트 제약
    `limited ${cfg.paletteBase} palette,`,

    // ⑦ 배경
    `white background, bold black pixel outline,`,

    // ⑧ 부정 조건 (기본 + 스타일별 negative 합산)
    `no text, no watermark, no border frame, no multiple creatures,`,
    `no cute friendly expression, no smiling, no happy face,`,
    style.negative,
  ].join(' ');
}

function generateEnemyData(opts = {}) {
  const result = [];
  let id = 1;

  // style 옵션 (없으면 기본값)
  const styleType  = opts.styleType  || DEFAULT_STYLE_TYPE;
  const styleTheme = opts.styleTheme || DEFAULT_STYLE_THEME;

  for (const diff of ['easy', 'normal', 'hard', 'boss']) {
    const cfg   = DIFF_CONFIG[diff];
    const pool  = CREATURE_POOL[diff];
    const count = opts.countPerDiff ? opts.countPerDiff : cfg.count;
    const names = NAMES[diff];

    for (let i = 0; i < count; i++) {
      const creature = pool[i % pool.length];
      const rarity   = calcRarity(diff, i);
      const pose     = POSES[Math.floor(i / pool.length) % POSES.length];
      const slug     = `enemy_${diff}_${String(id).padStart(3, '0')}`;
      const prompt   = buildPrompt(diff, creature, rarity, pose, styleType, styleTheme);

      result.push({
        id,
        slug,
        difficulty: diff,
        rarity,
        name:     names[i % names.length],
        creature: `${creature.body} (${creature.feature})`,
        prompt,
        style: { styleType, styleTheme },  // 생성 시 사용된 스타일 기록
        imageUrl: null,
        createdAt: new Date().toISOString(),
      });
      id++;
    }
  }

  return result;
}

module.exports = { generateEnemyData, buildPrompt };
