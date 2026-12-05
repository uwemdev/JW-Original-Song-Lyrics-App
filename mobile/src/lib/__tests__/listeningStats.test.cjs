const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadListeningStatsModule() {
  const filePath = path.resolve(__dirname, '../listeningStats.js');
  let src = fs.readFileSync(filePath, 'utf8');

  // Replace ESM imports/exports for Node vm execution
  src = src
    .replace(/import AsyncStorage from '@react-native-async-storage\/async-storage';/, 'const AsyncStorage = globalThis.__mockAsyncStorage;')
    .replace(/export const /g, 'const ')
    .replace(/export async function /g, 'async function ')
    .replace(/export function /g, 'function ');

  src += `
    module.exports = {
      LISTENING_STATS_KEY,
      toLocalDateKey,
      formatListeningTime,
      computeStreaks,
      buildWeekDays,
      computeListeningSummary,
      recordSongPlay,
      recordListeningSeconds,
      recordQuizScore,
      getListeningSummary,
      clearListeningStats,
      getRecentlyPlayed,
      recordRecentlyPlayed,
      clearRecentlyPlayed,
    };
  `;

  const storageMap = new Map();
  globalThis.__mockAsyncStorage = {
    getItem: async (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: async (k, v) => storageMap.set(k, String(v)),
    removeItem: async (k) => storageMap.delete(k),
  };

  const mod = { exports: {} };
  const fn = new vm.Script(src, { filename: filePath });
  const context = vm.createContext({
    module: mod,
    exports: mod.exports,
    globalThis,
    Date,
    Math,
    Set,
    Array,
    Object,
    String,
    Number,
    JSON,
    Promise,
  });
  fn.runInContext(context);
  return mod.exports;
}

test('formatListeningTime formats seconds, minutes, and hours cleanly', () => {
  const { formatListeningTime } = loadListeningStatsModule();
  assert.equal(formatListeningTime(45), '45s');
  assert.equal(formatListeningTime(125), '2m');
  assert.equal(formatListeningTime(3600), '1h');
  assert.equal(formatListeningTime(5100), '1h 25m');
});

test('computeStreaks calculates current and best streaks accurately', () => {
  const { computeStreaks } = loadListeningStatsModule();
  const ref = new Date(2026, 11, 5); // Dec 5, 2026
  const res = computeStreaks(
    ['2026-11-20', '2026-11-21', '2026-11-22', '2026-11-23', '2026-12-03', '2026-12-04', '2026-12-05'],
    ref
  );
  assert.equal(res.currentStreak, 3);
  assert.equal(res.bestStreak, 4);
});

test('computeStreaks preserves streak if listened yesterday but not yet today', () => {
  const { computeStreaks } = loadListeningStatsModule();
  const ref = new Date(2026, 11, 5);
  const res = computeStreaks(['2026-12-03', '2026-12-04'], ref);
  assert.equal(res.currentStreak, 2);
  assert.equal(res.bestStreak, 2);
});

test('recordSongPlay, recordListeningSeconds, and recordQuizScore update summary', async () => {
  const stats = loadListeningStatsModule();
  await stats.clearListeningStats();

  await stats.recordSongPlay({ id: 's1', title: 'Song One', category_name: 'Original Songs' });
  await stats.recordSongPlay({ id: 's1', title: 'Song One', category_name: 'Original Songs' });
  await stats.recordSongPlay({ id: 's2', title: 'Song Two', category_name: 'Kids' });
  await stats.recordListeningSeconds(180);
  await stats.recordQuizScore(4, 5);
  await stats.recordQuizScore(3, 5); // Should not overwrite higher 4/5

  const summary = await stats.getListeningSummary();
  assert.equal(summary.totalPlays, 3);
  assert.equal(summary.totalSeconds, 180);
  assert.equal(summary.formattedTime, '3m');
  assert.equal(summary.topCategory, 'Original Songs');
  assert.equal(summary.topSongs[0].id, 's1');
  assert.equal(summary.topSongs[0].count, 2);
  assert.equal(summary.quizHighScore.score, 4);
  assert.equal(summary.currentStreak, 1);
});

test('recordRecentlyPlayed deduplicates, caps at 15, and preserves order', async () => {
  const stats = loadListeningStatsModule();
  await stats.clearRecentlyPlayed();

  for (let i = 1; i <= 17; i += 1) {
    await stats.recordRecentlyPlayed({ id: `s${i}`, title: `Song ${i}` });
  }
  await stats.recordRecentlyPlayed({ id: 's5', title: 'Song 5' });

  const recent = await stats.getRecentlyPlayed();
  assert.equal(recent.length, 15);
  assert.equal(recent[0].id, 's5');
  assert.equal(recent[1].id, 's17');

  await stats.clearRecentlyPlayed();
  const cleared = await stats.getRecentlyPlayed();
  assert.equal(cleared.length, 0);
});
