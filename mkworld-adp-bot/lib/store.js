import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve('./data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    fs.writeFileSync(STORE_PATH, JSON.stringify({ users: {} }, null, 2), 'utf8');
  }
}

function readStore() {
  ensureStore();
  try {
    return JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
  } catch {
    return { users: {} };
  }
}

function writeStore(data) {
  ensureStore();
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf8');
}

function getUserBucket(store, userId) {
  if (!store.users[userId]) {
    store.users[userId] = {
      races: [],
      memos: {} // key: `${category}:${course}`
    };
  }
  return store.users[userId];
}

export function addRaceRecord(userId, record) {
  const store = readStore();
  const bucket = getUserBucket(store, userId);
  const newRecord = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    createdAt: new Date().toISOString(),
    ...record
  };
  bucket.races.push(newRecord);
  writeStore(store);
  return newRecord;
}

export function getUserRaces(userId, filter = {}) {
  const store = readStore();
  const bucket = getUserBucket(store, userId);
  return bucket.races.filter((r) => {
    if (filter.mode && r.mode !== filter.mode) return false;
    if (filter.season && String(r.season) !== String(filter.season)) return false;
    if (filter.tier && String(r.tier).toLowerCase() !== String(filter.tier).toLowerCase()) return false;
    if (filter.course && !r.course.toLowerCase().includes(String(filter.course).toLowerCase())) return false;
    return true;
  });
}

export function deleteLastRace(userId) {
  const store = readStore();
  const bucket = getUserBucket(store, userId);
  const removed = bucket.races.pop() || null;
  writeStore(store);
  return removed;
}

export function saveCourseMemo(userId, category, course, text) {
  const store = readStore();
  const bucket = getUserBucket(store, userId);
  const key = `${category}:${course.trim()}`;
  bucket.memos[key] = {
    category,
    course: course.trim(),
    text,
    updatedAt: new Date().toISOString()
  };
  writeStore(store);
  return bucket.memos[key];
}

export function getCourseMemo(userId, category, course) {
  const store = readStore();
  const bucket = getUserBucket(store, userId);
  const key = `${category}:${course.trim()}`;
  return bucket.memos[key] || null;
}

export function listCourseMemos(userId, category = null) {
  const store = readStore();
  const bucket = getUserBucket(store, userId);
  return Object.values(bucket.memos).filter((m) => (!category ? true : m.category === category));
}