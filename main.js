'use strict';
const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs   = require('fs');
const https = require('https');

const ROOT_DIR      = path.join(__dirname, '..');
const SCRIPTS_DIR   = path.join(ROOT_DIR, 'scripts');
const OUTPUT_DIR    = path.join(__dirname, 'output');          // image-manager 전용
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

function countImages(dir, items) {
  if (!fs.existsSync(dir)) return 0;
  return items.filter(e => fs.existsSync(path.join(dir, `${e.slug}.png`))).length;
}

// ─────────────────────────────────────────────
// 상태 조회
// ─────────────────────────────────────────────
ipcMain.handle('get-status', () => {
  ensureDir(OUTPUT_DIR);
  ensureDir(CHAR_DIR);
  ensureDir(ENEMY_DIR);
  ensureDir(EGG_DIR);

  const chars   = readJson(CHAR_JSON)  || [];
  const enemies = readJson(ENEMY_JSON) || [];
  const eggs    = readJson(EGG_JSON)   || [];

  const charDone  = countImages(CHAR_DIR,  chars);
  const enemyDone = countImages(ENEMY_DIR, enemies);
  const eggDone   = countImages(EGG_DIR,   eggs);

  const charByRarity  = {};
  const charDoneByRarity = {};
  chars.forEach(c => {
    charByRarity[c.rarity]     = (charByRarity[c.rarity] || 0) + 1;
    if (fs.existsSync(path.join(CHAR_DIR, `${c.slug}.png`)))
      charDoneByRarity[c.rarity] = (charDoneByRarity[c.rarity] || 0) + 1;
  });

  const enemyByDiff  = {};
  const enemyDoneByDiff = {};
  enemies.forEach(e => {
    enemyByDiff[e.difficulty]  = (enemyByDiff[e.difficulty] || 0) + 1;
    if (fs.existsSync(path.join(ENEMY_DIR, `${e.slug}.png`)))
      enemyDoneByDiff[e.difficulty] = (enemyDoneByDiff[e.difficulty] || 0) + 1;
  });

  const eggByRarity  = {};
  const eggDoneByRarity = {};
  eggs.forEach(e => {
    eggByRarity[e.rarity]     = (eggByRarity[e.rarity] || 0) + 1;
    if (fs.existsSync(path.join(EGG_DIR, `${e.slug}.png`)))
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
      const eggs = generateEggData();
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
function fetchImageOnce(prompt, negativeExtra = '') {
  return new Promise((resolve, reject) => {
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
        https.request({ hostname: u.hostname, path: u.pathname + u.search, method: 'GET' }, (r2) => {
          const chunks = [];
          r2.on('data', c => chunks.push(c));
          r2.on('end', () => {
            const buf = Buffer.concat(chunks);
            if (buf.length < 1000) return reject(new Error('image too small'));
            resolve(buf);
          });
        }).on('error', reject).end();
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
  });
}

// 429 시 최대 4회 재시도, 지수 백오프
async function fetchImage(prompt, negativeExtra = '', onRetry = null) {
  const DELAYS = [30000, 60000, 120000, 180000]; // 30초, 1분, 2분, 3분
  let lastErr;
  for (let i = 0; i <= DELAYS.length; i++) {
    try {
      return await fetchImageOnce(prompt, negativeExtra);
    } catch (e) {
      lastErr = e;
      if (e.message === 'HTTP 429' && i < DELAYS.length) {
        const waitSec = DELAYS[i] / 1000;
        if (onRetry) onRetry(`⏳ 429 rate limit — waiting ${waitSec}s before retry ${i + 1}...`);
        await sleep(DELAYS[i]);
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

ipcMain.handle('cancel-generation', () => { cancelFlag = true; return true; });

ipcMain.handle('start-generation', async (event, type, opts) => {
  cancelFlag = false;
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
  const requestedTotal = type === 'character'
    ? (opts.charCount || 300)
    : type === 'egg'
    ? 6
    : (opts.countPerDiff || 75) * 4;
  const needRegen = !items || items.length === 0;

  if (needRegen) {
    event.sender.send('generation-progress', { type: 'log', msg: '⚙️ Generating data JSON...' });
    try {
      if (type === 'character') {
        const { generateCharacterData } = require('./generators/characterGenerator');
        items = generateCharacterData({ count: opts.charCount || 300 });
      } else if (type === 'egg') {
        const { generateEggData } = require('./generators/eggGenerator');
        items = generateEggData();
      } else {
        const { generateEnemyData } = require('./generators/enemyGenerator');
        items = generateEnemyData({ countPerDiff: opts.countPerDiff || 75 });
      }
      writeJson(jsonPath, items);
      event.sender.send('generation-progress', { type: 'log', msg: `✅ Data ready: ${items.length} items` });
    } catch (e) {
      return { ok: false, error: 'Data generation failed: ' + e.message };
    }
  }

  const progress = readJson(progPath) || { done: [], failed: [] };

  // 필터링
  let targets = items;
  if (opts.difficulty) targets = targets.filter(e => e.difficulty === opts.difficulty);
  if (opts.rarity)     targets = targets.filter(e => e.rarity     === opts.rarity);
  if (opts.reset)      { /* 전부 재생성 */ }
  else targets = targets.filter(e => !fs.existsSync(path.join(imgDir, `${e.slug}.png`)));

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
      });
      fs.writeFileSync(path.join(imgDir, `${item.slug}.png`), buf);

      const idx = items.findIndex(i => i.id === item.id);
      if (idx !== -1) items[idx].imageUrl = `assets/${type === 'character' ? 'characters' : 'enemies'}/${item.slug}.png`;

      if (!progress.done.includes(item.id)) progress.done.push(item.id);
      progress.failed = progress.failed.filter(id => id !== item.id);

      success++;
      event.sender.send('generation-progress', { type: 'item-done', slug: item.slug, success: true });
      await sleep(8000); // 8초 간격으로 요청 (429 방지)

    } catch (e) {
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
ipcMain.handle('start-generation-selected', async (event, type, slugs) => {
  if (!slugs || slugs.length === 0) return { ok: false, error: 'No slugs provided' };
  cancelFlag = false;

  const jsonPath = type === 'character' ? CHAR_JSON : type === 'egg' ? EGG_JSON : ENEMY_JSON;
  const imgDir   = type === 'character' ? CHAR_DIR  : type === 'egg' ? EGG_DIR  : ENEMY_DIR;
  const negExtra = type === 'enemy'
    ? ',cute friendly,happy smile,smiling,kawaii'
    : type === 'egg'
    ? ',creature,character,animal,person,bird,chicken,collage'
    : ',villain,monster,scary,evil';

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
      const buf = await fetchImage(item.prompt, negExtra, (msg) => {
        event.sender.send('generation-progress', { type: 'retry', slug: item.slug, msg });
      });
      fs.writeFileSync(path.join(imgDir, `${item.slug}.png`), buf);
      success++;
      event.sender.send('generation-progress', { type: 'item-done', slug: item.slug, success: true });
      await sleep(8000);
    } catch (e) {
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
// 이미지 목록 조회
// ─────────────────────────────────────────────
ipcMain.handle('get-images', (_, type, filter) => {
  const jsonPath = type === 'character' ? CHAR_JSON : type === 'egg' ? EGG_JSON  : ENEMY_JSON;
  const imgDir   = type === 'character' ? CHAR_DIR  : type === 'egg' ? EGG_DIR   : ENEMY_DIR;
  const items    = readJson(jsonPath) || [];

  let filtered = items;
  if (filter.rarity)     filtered = filtered.filter(i => i.rarity     === filter.rarity);
  if (filter.difficulty) filtered = filtered.filter(i => i.difficulty === filter.difficulty);
  if (filter.onlyDone)   filtered = filtered.filter(i => fs.existsSync(path.join(imgDir, `${i.slug}.png`)));
  if (filter.onlyMissing)filtered = filtered.filter(i => !fs.existsSync(path.join(imgDir, `${i.slug}.png`)));

  return filtered.slice(0, 200).map(i => ({
    ...i,
    hasImage: fs.existsSync(path.join(imgDir, `${i.slug}.png`)),
    imagePath: fs.existsSync(path.join(imgDir, `${i.slug}.png`))
      ? path.join(imgDir, `${i.slug}.png`)
      : null,
  }));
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
