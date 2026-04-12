'use strict';
const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs   = require('fs');
const https = require('https');

const ROOT_DIR      = path.join(__dirname, '..');
const SCRIPTS_DIR   = path.join(ROOT_DIR, 'scripts');
const OUTPUT_DIR    = path.join(ROOT_DIR, 'scripts', 'output'); // scripts/output 공유
const CHAR_DIR      = path.join(ROOT_DIR, 'assets', 'characters');
const ENEMY_DIR     = path.join(ROOT_DIR, 'assets', 'enemies');
const EGG_DIR       = path.join(ROOT_DIR, 'assets', 'eggs');
const CHAR_JSON     = path.join(OUTPUT_DIR, 'characters.json');
const ENEMY_JSON    = path.join(OUTPUT_DIR, 'enemies.json');
const EGG_JSON      = path.join(OUTPUT_DIR, 'eggs.json');
const CHAR_PROG     = path.join(OUTPUT_DIR, 'char_progress.json');
const ENEMY_PROG    = path.join(OUTPUT_DIR, 'enemy_progress.json');
const EGG_PROG      = path.join(OUTPUT_DIR, 'egg_progress.json');

// ─────────────────────────────────────────────
// 윈도우 생성
// ─────────────────────────────────────────────
function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1000,
    minHeight: 650,
    title: 'InBody Monster - Image Manager',
    backgroundColor: '#0f0f1a',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  win.loadFile(path.join(__dirname, 'index.html'));
  win.setMenuBarVisibility(false);
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });


// ─────────────────────────────────────────────
// 유틸
// ─────────────────────────────────────────────
function ensureDir(p) { if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true }); }
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function readJson(p) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); }
  catch (_) { return null; }
}
function writeJson(p, data) { fs.writeFileSync(p, JSON.stringify(data, null, 2), 'utf8'); }

// imageUrl 필드가 있으면 그 파일명을 사용, 없으면 slug.png 폴백
function resolveFilename(item) {
  if (item.imageUrl) return path.basename(item.imageUrl);
  return `${item.slug}.png`;
}

function countImages(dir, items) {
  if (!fs.existsSync(dir)) return 0;
  return items.filter(e => fs.existsSync(path.join(dir, resolveFilename(e)))).length;
}

// ─────────────────────────────────────────────
// 상태 조회
// ─────────────────────────────────────────────
ipcMain.handle('get-status', () => {
  ensureDir(OUTPUT_DIR);
  ensureDir(CHAR_DIR);
  ensureDir(ENEMY_DIR);
  ensureDir(EGG_DIR);

  // 실제 파일과 JSON 동기화 후 읽기
  const chars   = syncJsonWithFiles(CHAR_JSON,  CHAR_DIR,  'character') || readJson(CHAR_JSON)  || [];
  const enemies = syncJsonWithFiles(ENEMY_JSON, ENEMY_DIR, 'enemy')     || readJson(ENEMY_JSON) || [];
  const eggs    = readJson(EGG_JSON) || [];

  const charDone  = countImages(CHAR_DIR,  chars);
  const enemyDone = countImages(ENEMY_DIR, enemies);
  const eggDone   = countImages(EGG_DIR,   eggs);

  const charByRarity  = {};
  const charDoneByRarity = {};
  chars.forEach(c => {
    charByRarity[c.rarity]     = (charByRarity[c.rarity] || 0) + 1;
    if (fs.existsSync(path.join(CHAR_DIR, resolveFilename(c))))
      charDoneByRarity[c.rarity] = (charDoneByRarity[c.rarity] || 0) + 1;
  });

  const enemyByDiff  = {};
  const enemyDoneByDiff = {};
  enemies.forEach(e => {
    enemyByDiff[e.difficulty]  = (enemyByDiff[e.difficulty] || 0) + 1;
    if (fs.existsSync(path.join(ENEMY_DIR, resolveFilename(e))))
      enemyDoneByDiff[e.difficulty] = (enemyDoneByDiff[e.difficulty] || 0) + 1;
  });

  const eggByRarity  = {};
  const eggDoneByRarity = {};
  eggs.forEach(e => {
    eggByRarity[e.rarity]     = (eggByRarity[e.rarity] || 0) + 1;
    if (fs.existsSync(path.join(EGG_DIR, resolveFilename(e))))
      eggDoneByRarity[e.rarity] = (eggDoneByRarity[e.rarity] || 0) + 1;
  });

  return {
    char:  { total: chars.length,   done: charDone,  byRarity: charByRarity,   doneByRarity: charDoneByRarity },
    enemy: { total: enemies.length, done: enemyDone, byDiff:   enemyByDiff,    doneByDiff:   enemyDoneByDiff  },
    egg:   { total: eggs.length,    done: eggDone,   byRarity: eggByRarity,    doneByRarity: eggDoneByRarity  },
  };
});

// ─────────────────────────────────────────────
// 데이터 생성 (JSON only, 이미지 X)
// ─────────────────────────────────────────────
ipcMain.handle('generate-data', async (_, type, opts) => {
  try {
    if (type === 'character') {
      const { generateCharacterData } = require('./generators/characterGenerator');
      const chars = generateCharacterData(opts);
      writeJson(CHAR_JSON, chars);
      return { ok: true, count: chars.length };
    } else if (type === 'egg') {
      const { generateEggData } = require('./generators/eggGenerator');
      const eggs = generateEggData({ countPerRarity: opts.countPerRarity || 1 });
      writeJson(EGG_JSON, eggs);
      return { ok: true, count: eggs.length };
    } else {
      const { generateEnemyData } = require('./generators/enemyGenerator');
      const enemies = generateEnemyData(opts);
      writeJson(ENEMY_JSON, enemies);
      return { ok: true, count: enemies.length };
    }
  } catch (e) {
    return { ok: false, error: e.message };
  }
});

// ─────────────────────────────────────────────
// Pollinations AI 이미지 1장 생성 (429 재시도 포함)
// ─────────────────────────────────────────────
function fetchImageOnce(prompt, negativeExtra = '', signal = null) {
  return new Promise((resolve, reject) => {
    // abort 신호가 이미 발동됐으면 즉시 거부
    if (signal?.aborted) return reject(new Error('cancelled'));

    const encoded  = encodeURIComponent(prompt);
    const negative = encodeURIComponent(
      'realistic,photorealistic,3d render,photo,blurry,ugly,text,watermark,' +
      'smooth shading,gradient,anti-aliasing,soft edges' + negativeExtra
    );
    const options = {
      hostname: 'image.pollinations.ai',
      path: `/prompt/${encoded}?width=512&height=512&nologo=true&model=flux&negative=${negative}`,
      method: 'GET',
      headers: { 'User-Agent': 'inbody-monster-manager/1.0' },
    };
    const req = https.request(options, (res) => {
      const follow = (url) => {
        const u = new URL(url);
        const r2 = https.request({ hostname: u.hostname, path: u.pathname + u.search, method: 'GET' }, (r2) => {
          const chunks = [];
          r2.on('data', c => chunks.push(c));
          r2.on('end', () => {
            const buf = Buffer.concat(chunks);
            if (buf.length < 1000) return reject(new Error('image too small'));
            resolve(buf);
          });
        });
        r2.on('error', reject).end();
        // abort 시 follow 요청도 중단
        signal?.addEventListener('abort', () => { try { r2.destroy(); } catch (_) {} reject(new Error('cancelled')); });
      };

      if (res.statusCode === 301 || res.statusCode === 302) return follow(res.headers.location);
      if (res.statusCode === 429) return reject(new Error('HTTP 429'));
      if (res.statusCode !== 200) return reject(new Error(`HTTP ${res.statusCode}`));

      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        if (buf.length < 1000) return reject(new Error('image too small'));
        resolve(buf);
      });
    });
    req.on('error', reject);
    req.setTimeout(90000, () => { req.destroy(); reject(new Error('timeout')); });
    req.end();

    // abort 신호 수신 시 진행 중인 요청 즉시 파괴
    signal?.addEventListener('abort', () => {
      try { req.destroy(); } catch (_) {}
      reject(new Error('cancelled'));
    });
  });
}

// 429 시 최대 4회 재시도, 지수 백오프 — signal로 sleep 도중에도 취소 가능
async function fetchImage(prompt, negativeExtra = '', onRetry = null, signal = null) {
  const DELAYS = [30000, 60000, 120000, 180000];
  let lastErr;
  for (let i = 0; i <= DELAYS.length; i++) {
    if (signal?.aborted) throw new Error('cancelled');
    try {
      return await fetchImageOnce(prompt, negativeExtra, signal);
    } catch (e) {
      if (e.message === 'cancelled') throw e; // stop 즉시 전파
      lastErr = e;
      if (e.message === 'HTTP 429' && i < DELAYS.length) {
        const waitSec = DELAYS[i] / 1000;
        if (onRetry) onRetry(`⏳ 429 rate limit — waiting ${waitSec}s before retry ${i + 1}...`);
        // sleep 도중에도 abort 신호 오면 즉시 탈출
        await new Promise((res, rej) => {
          const t = setTimeout(res, DELAYS[i]);
          signal?.addEventListener('abort', () => { clearTimeout(t); rej(new Error('cancelled')); });
        });
      } else {
        throw e;
      }
    }
  }
  throw lastErr;
}

// ─────────────────────────────────────────────
// 이미지 생성 작업 (스트리밍 진행률)
// ─────────────────────────────────────────────
let cancelFlag = false;
let currentAbortController = null; // 현재 진행 중인 요청 abort용

ipcMain.handle('cancel-generation', () => {
  cancelFlag = true;
  if (currentAbortController) currentAbortController.abort(); // 진행 중 요청 즉시 중단
  return true;
});

ipcMain.handle('start-generation', async (event, type, opts) => {
  cancelFlag = false;
  currentAbortController = new AbortController();
  const { signal } = currentAbortController;
  ensureDir(type === 'character' ? CHAR_DIR : ENEMY_DIR);
  ensureDir(OUTPUT_DIR);

  const jsonPath  = type === 'character' ? CHAR_JSON  : type === 'egg' ? EGG_JSON  : ENEMY_JSON;
  const progPath  = type === 'character' ? CHAR_PROG  : type === 'egg' ? EGG_PROG  : ENEMY_PROG;
  const imgDir    = type === 'character' ? CHAR_DIR   : type === 'egg' ? EGG_DIR   : ENEMY_DIR;
  const negExtra  = type === 'enemy'
    ? ',cute friendly,happy smile,smiling,kawaii'
    : type === 'egg'
    ? ',creature,character,animal,person,bird,chicken,collage'
    : ',villain,monster,scary,evil';

  // egg은 항상 6개 고정
  let items = readJson(jsonPath);

  // 스타일이 지정된 경우: 기존 데이터의 스타일과 비교해서 다르면 프롬프트 재생성
  const styleChanged = opts.styleType && items && items.length > 0 &&
    (items[0].style?.styleType  !== opts.styleType ||
     items[0].style?.styleTheme !== opts.styleTheme);

  const needRegen = !items || items.length === 0 || styleChanged;

  if (needRegen) {
    const reason = styleChanged ? `🎨 스타일 변경 감지 (${opts.styleType} × ${opts.styleTheme}) — 프롬프트 재생성 중...` : '⚙️ Generating data JSON...';
    event.sender.send('generation-progress', { type: 'log', msg: reason });
    try {
      if (type === 'character') {
        const { generateCharacterData } = require('./generators/characterGenerator');
        items = generateCharacterData({
          count:      opts.charCount   || 300,
          styleType:  opts.styleType,
          styleTheme: opts.styleTheme,
        });
      } else if (type === 'egg') {
        const { generateEggData } = require('./generators/eggGenerator');
        items = generateEggData({ countPerRarity: opts.countPerRarity || 1 });
      } else {
        const { generateEnemyData } = require('./generators/enemyGenerator');
        items = generateEnemyData({
          countPerDiff: opts.countPerDiff || 75,
          styleType:    opts.styleType,
          styleTheme:   opts.styleTheme,
        });
      }
      writeJson(jsonPath, items);
      event.sender.send('generation-progress', { type: 'log', msg: `✅ Data ready: ${items.length} items` });
    } catch (e) {
      return { ok: false, error: 'Data generation failed: ' + e.message };
    }
  }

  const progress = readJson(progPath) || { done: [], failed: [] };

  // 필터링
  // 스타일 변경 시 자동으로 전체 재생성 (reset=true 효과)
  const forceReset = opts.reset || styleChanged;
  let targets = items;
  if (opts.difficulty) targets = targets.filter(e => e.difficulty === opts.difficulty);
  if (opts.rarity)     targets = targets.filter(e => e.rarity     === opts.rarity);
  if (forceReset)      { /* 전부 재생성 */ }
  else targets = targets.filter(e => !fs.existsSync(path.join(imgDir, resolveFilename(e))));

  if (opts.limit) targets = targets.slice(0, opts.limit);

  let success = 0, fail = 0;
  const total = targets.length;

  event.sender.send('generation-progress', { type: 'start', total });

  for (const item of targets) {
    if (cancelFlag) {
      event.sender.send('generation-progress', { type: 'cancelled' });
      break;
    }

    event.sender.send('generation-progress', {
      type: 'item-start',
      slug: item.slug,
      name: item.name,
      rarity: item.rarity || item.difficulty,
    });

    try {
      const buf = await fetchImage(item.prompt, negExtra, (msg) => {
        event.sender.send('generation-progress', { type: 'retry', slug: item.slug, msg });
      }, signal);
      fs.writeFileSync(path.join(imgDir, `${item.slug}.png`), buf);

      const idx = items.findIndex(i => i.id === item.id);
      if (idx !== -1) items[idx].imageUrl = `assets/${type === 'character' ? 'characters' : 'enemies'}/${item.slug}.png`;

      if (!progress.done.includes(item.id)) progress.done.push(item.id);
      progress.failed = progress.failed.filter(id => id !== item.id);

      success++;
      event.sender.send('generation-progress', { type: 'item-done', slug: item.slug, success: true });
      // 8초 대기 도중에도 abort 신호 오면 즉시 탈출
      await new Promise((res, rej) => {
        const t = setTimeout(res, 8000);
        signal.addEventListener('abort', () => { clearTimeout(t); rej(new Error('cancelled')); });
      });

    } catch (e) {
      if (e.message === 'cancelled') {
        event.sender.send('generation-progress', { type: 'cancelled' });
        break;
      }
      fail++;
      if (!progress.failed.includes(item.id)) progress.failed.push(item.id);
      event.sender.send('generation-progress', { type: 'item-done', slug: item.slug, success: false, error: e.message });
      await sleep(1000);
    }
  }

  progress.lastRun = new Date().toISOString();
  writeJson(progPath, progress);
  writeJson(jsonPath, items);

  // require map 갱신 (enemy만)
  if (type === 'enemy') {
    try {
      require(path.join(SCRIPTS_DIR, 'updateEnemyRequireMap.js'));
    } catch (_) {}
  }

  event.sender.send('generation-progress', { type: 'done', success, fail, total });
  return { ok: true, success, fail };
});

// ─────────────────────────────────────────────
// 선택 이미지만 재생성
// ─────────────────────────────────────────────
ipcMain.handle('start-generation-selected', async (event, type, slugs, styleOpts = {}) => {
  if (!slugs || slugs.length === 0) return { ok: false, error: 'No slugs provided' };
  cancelFlag = false;
  currentAbortController = new AbortController();
  const { signal } = currentAbortController;

  const jsonPath = type === 'character' ? CHAR_JSON : type === 'egg' ? EGG_JSON : ENEMY_JSON;
  const imgDir   = type === 'character' ? CHAR_DIR  : type === 'egg' ? EGG_DIR  : ENEMY_DIR;
  const negExtra = type === 'enemy'
    ? ',cute friendly,happy smile,smiling,kawaii'
    : type === 'egg'
    ? ',creature,character,animal,person,bird,chicken,collage'
    : ',villain,monster,scary,evil';

  // 재생성 시 스타일 옵션이 전달되면 styleConfig로 프롬프트 앞부분만 교체
  const rebuildPrompt = (item) => {
    if (!styleOpts.styleType && !styleOpts.styleTheme) return item.prompt;
    try {
      // require 캐시 제거 후 최신 모듈 로드
      const scPath = require.resolve('./generators/styleConfig');
      delete require.cache[scPath];
      const { buildStylePrompt } = require('./generators/styleConfig');
      const style = buildStylePrompt(styleOpts.styleType, styleOpts.styleTheme);

      // 기존 프롬프트에서 스타일 관련 앞부분을 새 스타일로 교체
      // 캐릭터/적 공통: prefix + rendering + theme 블록을 기존 프롬프트 앞에 붙이고
      // 기존 캐릭터 고유 설정(동물/원소/희귀도 등)은 그대로 유지
      const corePrompt = [
        style.prefix,
        style.rendering,
        style.theme,
        // 기존 프롬프트에서 캐릭터 고유 정보만 추출 (creature/animal 이후 부분)
        (() => {
          const p = item.prompt || '';
          // "a single" 또는 "a single villain" 이후 부분 추출
          const match = p.match(/a single (?:villain |original )?(?:creature|monster|character).+/s);
          return match ? match[0] : p;
        })(),
        style.negative,
      ].join(' ');

      return corePrompt;
    } catch (err) {
      // 실패 시 기존 프롬프트 유지
      return item.prompt;
    }
  };

  const allItems = readJson(jsonPath) || [];
  const targets  = allItems.filter(i => slugs.includes(i.slug));

  if (targets.length === 0) return { ok: false, error: 'No matching items found' };

  event.sender.send('generation-progress', { type: 'start', total: targets.length });

  let success = 0, fail = 0;
  for (const item of targets) {
    if (cancelFlag) {
      event.sender.send('generation-progress', { type: 'cancelled' });
      break;
    }

    event.sender.send('generation-progress', {
      type: 'item-start',
      slug: item.slug,
      name: item.name,
      rarity: item.rarity || item.difficulty,
    });

    try {
      const prompt = rebuildPrompt(item);
      const buf = await fetchImage(prompt, negExtra, (msg) => {
        event.sender.send('generation-progress', { type: 'retry', slug: item.slug, msg });
      }, signal);
      // 재생성이므로 기존 파일 무조건 덮어씀 (resolveFilename으로 실제 파일명 사용)
      fs.writeFileSync(path.join(imgDir, resolveFilename(item)), buf);
      success++;
      event.sender.send('generation-progress', { type: 'item-done', slug: item.slug, success: true });
      // 8초 대기 도중에도 abort 신호 오면 즉시 탈출
      await new Promise((res, rej) => {
        const t = setTimeout(res, 8000);
        signal.addEventListener('abort', () => { clearTimeout(t); rej(new Error('cancelled')); });
      });
    } catch (e) {
      if (e.message === 'cancelled') {
        event.sender.send('generation-progress', { type: 'cancelled' });
        break;
      }
      fail++;
      event.sender.send('generation-progress', { type: 'item-done', slug: item.slug, success: false, error: e.message });
      await sleep(1000);
    }
  }

  if (type === 'enemy') {
    try {
      const p = path.join(SCRIPTS_DIR, 'updateEnemyRequireMap.js');
      delete require.cache[require.resolve(p)];
      require(p);
    } catch (_) {}
  }

  event.sender.send('generation-progress', { type: 'done', success, fail, total: targets.length });
  return { ok: true, success, fail };
});

// ─────────────────────────────────────────────
// JSON ↔ 실제 파일 동기화
// JSON에 없는 파일을 스캔해서 items에 추가하고 저장
// ─────────────────────────────────────────────
function syncJsonWithFiles(jsonPath, imgDir, type) {
  if (!fs.existsSync(imgDir)) return;
  const items = readJson(jsonPath) || [];

  // JSON에 등록된 파일명 Set
  const registered = new Set(items.map(i => resolveFilename(i)));

  // 실제 디렉터리의 png 파일 스캔
  const files = fs.readdirSync(imgDir).filter(f => f.endsWith('.png'));
  let changed = false;

  for (const fname of files) {
    if (registered.has(fname)) continue; // 이미 등록됨

    // 파일명에서 rarity/difficulty 파싱: char_rare_042.png → rarity=rare, slug=char_rare_042
    const slug = fname.replace('.png', '');
    const parts = slug.split('_');

    let newItem = null;
    if (type === 'character' && parts[0] === 'char') {
      const rarity = parts[1] || 'common';
      newItem = {
        id: items.length + 1,
        slug,
        rarity,
        prompt: '',
        style: {},
        imageUrl: `assets/characters/${fname}`,
        createdAt: new Date().toISOString(),
      };
    } else if (type === 'enemy' && parts[0] === 'enemy') {
      const difficulty = parts[1] || 'easy';
      newItem = {
        id: items.length + 1,
        slug,
        difficulty,
        name: slug,
        prompt: '',
        style: {},
        imageUrl: `assets/enemies/${fname}`,
        createdAt: new Date().toISOString(),
      };
    }

    if (newItem) {
      items.push(newItem);
      registered.add(fname);
      changed = true;
    }
  }

  if (changed) writeJson(jsonPath, items);
  return items;
}

// ─────────────────────────────────────────────
// 이미지 목록 조회
// ─────────────────────────────────────────────
ipcMain.handle('get-images', (_, type, filter) => {
  const jsonPath = type === 'character' ? CHAR_JSON : type === 'egg' ? EGG_JSON  : ENEMY_JSON;
  const imgDir   = type === 'character' ? CHAR_DIR  : type === 'egg' ? EGG_DIR   : ENEMY_DIR;

  // 실제 파일과 JSON 동기화 (egg 제외 — egg는 고정 6개)
  let items;
  if (type !== 'egg') {
    items = syncJsonWithFiles(jsonPath, imgDir, type) || readJson(jsonPath) || [];
  } else {
    items = readJson(jsonPath) || [];
  }

  let filtered = items;
  if (filter.rarity)     filtered = filtered.filter(i => i.rarity     === filter.rarity);
  if (filter.difficulty) filtered = filtered.filter(i => i.difficulty === filter.difficulty);
  if (filter.onlyDone)   filtered = filtered.filter(i => fs.existsSync(path.join(imgDir, resolveFilename(i))));
  if (filter.onlyMissing)filtered = filtered.filter(i => !fs.existsSync(path.join(imgDir, resolveFilename(i))));

  // 등급/난이도 순서로 그룹 정렬 (특정 필터가 없을 때)
  const noSpecificFilter = !filter.rarity && !filter.difficulty;
  if (noSpecificFilter && filtered.length > 0) {
    const ORDER = {
      // character rarity
      common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4, mythic: 5,
      // enemy difficulty
      easy: 0, normal: 1, hard: 2, boss: 3,
    };
    filtered.sort((a, b) => {
      const ka = a.rarity || a.difficulty || 'common';
      const kb = b.rarity || b.difficulty || 'common';
      const orderDiff = (ORDER[ka] ?? 9) - (ORDER[kb] ?? 9);
      if (orderDiff !== 0) return orderDiff;
      return (a.id ?? 0) - (b.id ?? 0);
    });
  }

  return filtered.map(i => {
    const fname = resolveFilename(i);
    const fullPath = path.join(imgDir, fname);
    const exists = fs.existsSync(fullPath);
    return {
      ...i,
      hasImage: exists,
      imagePath: exists ? fullPath : null,
    };
  });
});

// ─────────────────────────────────────────────
// 이미지 삭제
// ─────────────────────────────────────────────
ipcMain.handle('delete-image', (_, type, slug) => {
  const imgDir = type === 'character' ? CHAR_DIR : type === 'egg' ? EGG_DIR : ENEMY_DIR;
  const p = path.join(imgDir, `${slug}.png`);
  if (fs.existsSync(p)) { fs.unlinkSync(p); return true; }
  return false;
});

// ─────────────────────────────────────────────
// 앱용 파일명으로 재명명 (등급별 001부터 재번호링)
// char_uncommon_051.png → char_uncommon_001.png
// enemy_normal_075.png  → enemy_normal_001.png
// ─────────────────────────────────────────────
ipcMain.handle('rename-for-app', (_, type) => {
  const imgDir  = type === 'character' ? CHAR_DIR : type === 'egg' ? EGG_DIR : ENEMY_DIR;
  const jsonPath = type === 'character' ? CHAR_JSON : type === 'egg' ? EGG_JSON : ENEMY_JSON;

  const groups = {};  // { rarity/difficulty → [fname, ...] sorted }

  const files = fs.readdirSync(imgDir)
    .filter(f => f.endsWith('.png'))
    .sort();

  // 그룹핑
  for (const fname of files) {
    let key;
    if (type === 'character') {
      const m = fname.match(/^char_(common|uncommon|rare|epic|legendary|mythic)_/);
      key = m ? m[1] : null;
    } else if (type === 'enemy') {
      const m = fname.match(/^enemy_(easy|normal|hard|boss)_/);
      key = m ? m[1] : null;
    } else {
      // egg: egg_common.png 등 — 이미 올바른 형식이므로 스킵
      return { ok: true, renamed: 0, message: 'Egg files do not need renaming.' };
    }
    if (!key) continue;
    if (!groups[key]) groups[key] = [];
    groups[key].push(fname);
  }

  let renamed = 0;
  const renameMap = {};  // oldName → newName

  for (const [key, fnames] of Object.entries(groups)) {
    fnames.forEach((fname, i) => {
      const num = String(i + 1).padStart(3, '0');
      const newName = type === 'character'
        ? `char_${key}_${num}.png`
        : `enemy_${key}_${num}.png`;

      if (fname !== newName) {
        renameMap[fname] = newName;
      }
    });
  }

  // 충돌 없이 안전하게 rename: 임시명 → 최종명 2패스
  const tmp = (name) => '__tmp__' + name;

  // 1패스: 기존 파일 → 임시명
  for (const [oldName] of Object.entries(renameMap)) {
    const oldPath = path.join(imgDir, oldName);
    const tmpPath = path.join(imgDir, tmp(oldName));
    if (fs.existsSync(oldPath)) fs.renameSync(oldPath, tmpPath);
  }

  // 2패스: 임시명 → 최종명
  for (const [oldName, newName] of Object.entries(renameMap)) {
    const tmpPath = path.join(imgDir, tmp(oldName));
    const newPath = path.join(imgDir, newName);
    if (fs.existsSync(tmpPath)) {
      fs.renameSync(tmpPath, newPath);
      renamed++;
    }
  }

  // JSON imageUrl 재갱신 (실제 파일 기준으로 재매핑)
  const RARITY_ORDER = type === 'character'
    ? ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic']
    : ['easy', 'normal', 'hard', 'boss'];

  const renamedFiles = fs.readdirSync(imgDir).filter(f => f.endsWith('.png')).sort();
  const byGroup = Object.fromEntries(RARITY_ORDER.map(r => [r, []]));
  for (const fname of renamedFiles) {
    const m = type === 'character'
      ? fname.match(/^char_(common|uncommon|rare|epic|legendary|mythic)_\d+\.png$/)
      : fname.match(/^enemy_(easy|normal|hard|boss)_\d+\.png$/);
    if (m) byGroup[m[1]].push(fname);
  }

  const items = readJson(jsonPath) || [];
  const idxMap = Object.fromEntries(RARITY_ORDER.map(r => [r, 0]));
  for (const item of items) {
    const grp = item.rarity || item.difficulty;
    const pool = byGroup[grp] || [];
    const i = idxMap[grp] ?? 0;
    const assetType = type === 'character' ? 'characters' : type === 'enemy' ? 'enemies' : type + 's';
    item.imageUrl = i < pool.length ? `assets/${assetType}/${pool[i]}` : null;
    if (item.imageUrl) idxMap[grp]++;
  }
  writeJson(jsonPath, items);

  return { ok: true, renamed, total: Object.keys(renameMap).length };
});

// ─────────────────────────────────────────────
// require map 수동 갱신
// ─────────────────────────────────────────────
ipcMain.handle('update-require-map', () => {
  try {
    // 캐시 제거 후 재실행
    const p = path.join(SCRIPTS_DIR, 'updateEnemyRequireMap.js');
    delete require.cache[require.resolve(p)];
    require(p);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});
