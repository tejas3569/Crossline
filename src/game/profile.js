import { getRandomCallsign } from './settings.js';

const PROFILE_KEY = 'crossline_profile_v2';
const LAYOUT_KEY = 'crossline_touch_layout_v1';

function makeFriendCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part = '';
  for (let i = 0; i < 6; i++) part += chars[Math.floor(Math.random() * chars.length)];
  return `XL-${part}`;
}

function getDayKey() {
  return new Date().toISOString().slice(0, 10);
}

function getWeekKey() {
  const d = new Date();
  const oneJan = new Date(d.getFullYear(), 0, 1);
  const week = Math.ceil(((d - oneJan) / 86400000 + oneJan.getDay() + 1) / 7);
  return `${d.getFullYear()}-W${week}`;
}

function defaultDailyTasks() {
  return [
    { id: 'd_kills', label: 'Get 5 eliminations', stat: 'kills', progress: 0, target: 5, xp: 120, completed: false },
    { id: 'd_hs', label: 'Land 2 headshots', stat: 'headshots', progress: 0, target: 2, xp: 150, completed: false },
    { id: 'd_match', label: 'Finish 1 match', stat: 'matches', progress: 0, target: 1, xp: 100, completed: false },
  ];
}

function defaultWeeklyTasks() {
  return [
    { id: 'w_kills', label: 'Get 25 eliminations', stat: 'kills', progress: 0, target: 25, xp: 450, completed: false },
    { id: 'w_hs', label: 'Land 10 headshots', stat: 'headshots', progress: 0, target: 10, xp: 500, completed: false },
    { id: 'w_wins', label: 'Win 3 team matches', stat: 'wins', progress: 0, target: 3, xp: 600, completed: false },
  ];
}

export function createFreshProfile(nameOverride = '') {
  return {
    name: nameOverride || getRandomCallsign(),
    friendCode: makeFriendCode(),
    xp: 0,
    level: 1,
    stats: {
      kills: 0,
      deaths: 0,
      headshots: 0,
      matches: 0,
      wins: 0,
    },
    friends: [],
    dailyKey: getDayKey(),
    weeklyKey: getWeekKey(),
    dailyTasks: defaultDailyTasks(),
    weeklyTasks: defaultWeeklyTasks(),
  };
}

export function xpForLevel(level) {
  return 200 + (level - 1) * 120;
}

export function addXp(profile, amount) {
  profile.xp += Math.max(0, Math.round(amount));
  let leveledUp = false;
  while (profile.xp >= xpForLevel(profile.level)) {
    profile.xp -= xpForLevel(profile.level);
    profile.level += 1;
    leveledUp = true;
  }
  return leveledUp;
}

export function loadProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) {
      const fresh = createFreshProfile();
      saveProfile(fresh);
      return fresh;
    }
    const p = { ...createFreshProfile(), ...JSON.parse(raw) };
    p.stats = { ...createFreshProfile().stats, ...(p.stats || {}) };
    if (!Array.isArray(p.friends)) p.friends = [];
    if (p.dailyKey !== getDayKey() || !Array.isArray(p.dailyTasks)) {
      p.dailyKey = getDayKey();
      p.dailyTasks = defaultDailyTasks();
    }
    if (p.weeklyKey !== getWeekKey() || !Array.isArray(p.weeklyTasks)) {
      p.weeklyKey = getWeekKey();
      p.weeklyTasks = defaultWeeklyTasks();
    }
    return p;
  } catch {
    return createFreshProfile();
  }
}

export function saveProfile(profile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore quota/privacy errors
  }
}

/**
 * Records a real gameplay stat event ('kills' | 'deaths' | 'headshots' | 'matches' | 'wins'),
 * advances Daily & Weekly tasks, grants XP automatically on task completion, and saves.
 * Returns array of newly completed task labels.
 */
export function recordProfileEvent(profile, eventStat, delta = 1) {
  if (!profile) return [];
  if (typeof profile.stats[eventStat] === 'number') {
    profile.stats[eventStat] += delta;
  }

  // Base match XP for kills/headshots/matches/wins
  if (eventStat === 'kills') addXp(profile, 20 * delta);
  else if (eventStat === 'headshots') addXp(profile, 15 * delta);
  else if (eventStat === 'matches') addXp(profile, 40 * delta);
  else if (eventStat === 'wins') addXp(profile, 75 * delta);

  const completedNow = [];
  const bumpList = (list) => {
    for (const task of list) {
      if (task.completed || task.stat !== eventStat) continue;
      task.progress = Math.min(task.target, task.progress + delta);
      if (task.progress >= task.target) {
        task.completed = true;
        addXp(profile, task.xp);
        completedNow.push(task);
      }
    }
  };

  bumpList(profile.dailyTasks);
  bumpList(profile.weeklyTasks);
  saveProfile(profile);
  return completedNow;
}

export function addFriend(profile, rawCode, rawName = '') {
  const code = String(rawCode || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12);
  if (code.length < 4) return { ok: false, error: 'Enter a friend code (min 4 characters).' };
  if (code === profile.friendCode) return { ok: false, error: 'You cannot add your own friend code.' };
  if (profile.friends.some((f) => f.code === code)) return { ok: false, error: 'Friend already in your list.' };

  const cleanName = String(rawName || '').trim().slice(0, 16) || `PLAYER-${code.slice(-3)}`;
  profile.friends.unshift({ code, name: cleanName, addedAt: Date.now() });
  saveProfile(profile);
  return { ok: true };
}

export function removeFriend(profile, code) {
  profile.friends = profile.friends.filter((f) => f.code !== code);
  saveProfile(profile);
}

export function loadTouchLayout() {
  try {
    const raw = localStorage.getItem(LAYOUT_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveTouchLayout(layout) {
  try {
    localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout));
  } catch {
    // Ignore
  }
}

export function clearTouchLayout() {
  try {
    localStorage.removeItem(LAYOUT_KEY);
  } catch {
    // Ignore
  }
}
