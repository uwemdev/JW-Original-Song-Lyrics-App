import AsyncStorage from '@react-native-async-storage/async-storage';

export const LISTENING_STATS_KEY = '@listening_stats_v1';
export const RECENTLY_PLAYED_KEY = '@recently_played_songs_v1';
const MAX_RECENTLY_PLAYED = 15;

const DEFAULT_STATS = {
  totalSeconds: 0,
  totalPlays: 0,
  songPlays: {},
  categoryPlays: {},
  activeDays: [],
  quizHighScore: null,
};

let writeQueue = Promise.resolve();

export function toLocalDateKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatListeningTime(totalSeconds = 0) {
  const secs = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  if (secs < 60) {
    return `${secs}s`;
  }
  const totalMins = Math.floor(secs / 60);
  if (totalMins < 60) {
    return `${totalMins}m`;
  }
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

function parseDateKey(key) {
  const [y, m, d] = String(key).split('-').map((n) => parseInt(n, 10));
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function addDays(date, delta) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() + delta);
  return copy;
}

export function computeStreaks(activeDays = [], referenceDate = new Date()) {
  if (!Array.isArray(activeDays) || activeDays.length === 0) {
    return { currentStreak: 0, bestStreak: 0 };
  }

  const uniqueSet = new Set(activeDays.filter(Boolean));
  const sortedKeys = Array.from(uniqueSet).sort();

  // Best streak across all recorded days
  let bestStreak = 0;
  let running = 0;
  let prevDate = null;

  for (const key of sortedKeys) {
    const dt = parseDateKey(key);
    if (!dt) continue;
    if (prevDate) {
      const diffDays = Math.round((dt - prevDate) / (24 * 60 * 60 * 1000));
      running = diffDays === 1 ? running + 1 : 1;
    } else {
      running = 1;
    }
    if (running > bestStreak) bestStreak = running;
    prevDate = dt;
  }

  // Current streak: counts back from today, or from yesterday if user hasn't listened yet today
  const todayKey = toLocalDateKey(referenceDate);
  const yesterdayKey = toLocalDateKey(addDays(referenceDate, -1));

  let cursorDate = null;
  if (uniqueSet.has(todayKey)) {
    cursorDate = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  } else if (uniqueSet.has(yesterdayKey)) {
    cursorDate = addDays(referenceDate, -1);
  }

  let currentStreak = 0;
  while (cursorDate) {
    const key = toLocalDateKey(cursorDate);
    if (uniqueSet.has(key)) {
      currentStreak += 1;
      cursorDate = addDays(cursorDate, -1);
    } else {
      break;
    }
  }

  return { currentStreak, bestStreak: Math.max(bestStreak, currentStreak) };
}

export function buildWeekDays(activeDays = [], referenceDate = new Date()) {
  const uniqueSet = new Set(Array.isArray(activeDays) ? activeDays : []);
  const todayKey = toLocalDateKey(referenceDate);
  const labels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  // Find Monday of current week (getDay(): 0=Sun..6=Sat)
  const dayOfWeek = referenceDate.getDay();
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = addDays(referenceDate, diffToMonday);

  return labels.map((label, idx) => {
    const d = addDays(monday, idx);
    const key = toLocalDateKey(d);
    return {
      label,
      dateKey: key,
      done: uniqueSet.has(key),
      isToday: key === todayKey,
    };
  });
}

export function computeListeningSummary(rawStats, referenceDate = new Date()) {
  const stats = {
    ...DEFAULT_STATS,
    ...(rawStats || {}),
    songPlays: (rawStats && rawStats.songPlays) || {},
    categoryPlays: (rawStats && rawStats.categoryPlays) || {},
    activeDays: Array.isArray(rawStats?.activeDays) ? rawStats.activeDays : [],
  };

  const { currentStreak, bestStreak } = computeStreaks(stats.activeDays, referenceDate);
  const weekDays = buildWeekDays(stats.activeDays, referenceDate);

  const topSongs = Object.entries(stats.songPlays)
    .map(([id, info]) => ({
      id,
      count: info?.count || 0,
      title: info?.title || 'Original Song',
      category_name: info?.category_name || 'Original Songs',
      feature_image_url: info?.feature_image_url || null,
      mp3_url: info?.mp3_url || null,
      lyrics: info?.lyrics || null,
      writeup: info?.writeup || null,
      category_id: info?.category_id || null,
      lastPlayedAt: info?.lastPlayedAt || null,
    }))
    .filter((s) => s.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const topCategoryEntry = Object.entries(stats.categoryPlays)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])[0];

  return {
    currentStreak,
    bestStreak,
    weekDays,
    totalSeconds: stats.totalSeconds || 0,
    formattedTime: formatListeningTime(stats.totalSeconds || 0),
    totalPlays: stats.totalPlays || 0,
    topCategory: topCategoryEntry ? topCategoryEntry[0] : 'None yet',
    topSongs,
    quizHighScore: stats.quizHighScore || null,
    activeDaysCount: new Set(stats.activeDays).size,
  };
}

async function readRawStats() {
  try {
    const raw = await AsyncStorage.getItem(LISTENING_STATS_KEY);
    if (!raw) return { ...DEFAULT_STATS, songPlays: {}, categoryPlays: {}, activeDays: [] };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_STATS,
      ...parsed,
      songPlays: parsed.songPlays || {},
      categoryPlays: parsed.categoryPlays || {},
      activeDays: Array.isArray(parsed.activeDays) ? parsed.activeDays : [],
    };
  } catch {
    return { ...DEFAULT_STATS, songPlays: {}, categoryPlays: {}, activeDays: [] };
  }
}

function enqueueUpdate(mutator) {
  writeQueue = writeQueue
    .then(async () => {
      const stats = await readRawStats();
      const updated = mutator(stats);
      await AsyncStorage.setItem(LISTENING_STATS_KEY, JSON.stringify(updated));
      return updated;
    })
    .catch(() => null);
  return writeQueue;
}

export function recordSongPlay(song) {
  if (!song || !song.id) return Promise.resolve();
  const todayKey = toLocalDateKey();
  const catName = song.categories?.name || song.category_name || 'Original Songs';

  return enqueueUpdate((stats) => {
    const prevSong = stats.songPlays[song.id] || { count: 0 };
    stats.totalPlays = (stats.totalPlays || 0) + 1;
    stats.songPlays[song.id] = {
      count: (prevSong.count || 0) + 1,
      title: song.title || prevSong.title || 'Original Song',
      category_name: catName,
      category_id: song.category_id || prevSong.category_id || null,
      feature_image_url: song.feature_image_url || prevSong.feature_image_url || null,
      mp3_url: song.mp3_url || prevSong.mp3_url || null,
      lyrics: song.lyrics || prevSong.lyrics || null,
      writeup: song.writeup || prevSong.writeup || null,
      lastPlayedAt: new Date().toISOString(),
    };
    stats.categoryPlays[catName] = (stats.categoryPlays[catName] || 0) + 1;
    if (!stats.activeDays.includes(todayKey)) {
      stats.activeDays = [...stats.activeDays, todayKey].slice(-400);
    }
    return stats;
  });
}

export function recordListeningSeconds(seconds) {
  const sec = Math.floor(Number(seconds) || 0);
  if (sec <= 0) return Promise.resolve();
  const todayKey = toLocalDateKey();

  return enqueueUpdate((stats) => {
    stats.totalSeconds = (stats.totalSeconds || 0) + sec;
    if (!stats.activeDays.includes(todayKey)) {
      stats.activeDays = [...stats.activeDays, todayKey].slice(-400);
    }
    return stats;
  });
}

export function recordQuizScore(score, total = 5) {
  const s = Number(score) || 0;
  const t = Math.max(1, Number(total) || 5);
  return enqueueUpdate((stats) => {
    const prev = stats.quizHighScore;
    const prevRatio = prev ? prev.score / Math.max(1, prev.total) : -1;
    const newRatio = s / t;
    if (!prev || newRatio > prevRatio || (newRatio === prevRatio && s > prev.score)) {
      stats.quizHighScore = {
        score: s,
        total: t,
        updatedAt: new Date().toISOString(),
      };
    }
    return stats;
  });
}

export async function getListeningSummary() {
  const raw = await readRawStats();
  return computeListeningSummary(raw, new Date());
}

export async function clearListeningStats() {
  writeQueue = writeQueue.then(async () => {
    await AsyncStorage.removeItem(LISTENING_STATS_KEY);
  });
  return writeQueue;
}

export async function getRecentlyPlayed() {
  try {
    const raw = await AsyncStorage.getItem(RECENTLY_PLAYED_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordRecentlyPlayed(song) {
  if (!song || !song.id) return Promise.resolve([]);
  const entry = {
    id: song.id,
    title: song.title || 'Original Song',
    category_id: song.category_id || null,
    category_name: song.categories?.name || song.category_name || null,
    categories: song.categories || (song.category_name ? { name: song.category_name } : null),
    feature_image_url: song.feature_image_url || null,
    mp3_url: song.mp3_url || null,
    lyrics: song.lyrics || null,
    writeup: song.writeup || null,
    is_published: song.is_published !== false,
    playedAt: new Date().toISOString(),
  };

  writeQueue = writeQueue
    .then(async () => {
      const existing = await getRecentlyPlayed();
      const filtered = existing.filter((item) => String(item.id) !== String(song.id));
      const updated = [entry, ...filtered].slice(0, MAX_RECENTLY_PLAYED);
      await AsyncStorage.setItem(RECENTLY_PLAYED_KEY, JSON.stringify(updated));
      return updated;
    })
    .catch(() => []);
  return writeQueue;
}

export async function clearRecentlyPlayed() {
  writeQueue = writeQueue.then(async () => {
    await AsyncStorage.removeItem(RECENTLY_PLAYED_KEY);
  });
  return writeQueue;
}
