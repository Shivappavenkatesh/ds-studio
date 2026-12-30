// DS Studio accounts: usernames, scrypt-hashed passwords, roles and project access in <data folder>/users.json.
// Shared by the server (serve.mjs) and the command line (users.mjs). Passwords are never stored or logged.
import { randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const dataDir = process.env.DS_STUDIO_DATA || join(homedir(), '.ds-studio');
export const usersFile = join(dataDir, 'users.json');
export const MIN_PASSWORD = 12;
const NAME = /^[a-z0-9][a-z0-9._-]{1,31}$/;

export const validName = (name) => NAME.test(String(name));
const hash = (password, salt) => scryptSync(String(password), salt, 64);

let cache = { mtime: -1, users: [] };
/** All accounts. Re-read when the file changes, so accounts added from the command line work without a restart. */
export function readUsers() {
  let mtime = 0;
  try {
    mtime = statSync(usersFile).mtimeMs;
  } catch {
    return (cache = { mtime: 0, users: [] }).users;
  }
  if (mtime !== cache.mtime) {
    try {
      const data = JSON.parse(readFileSync(usersFile, 'utf8'));
      cache = { mtime, users: Array.isArray(data.users) ? data.users : [] };
    } catch {
      cache = { mtime, users: [] };
    }
  }
  return cache.users;
}
function writeUsers(users) {
  mkdirSync(dataDir, { recursive: true });
  const tmp = `${usersFile}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify({ users }, null, 2));
  renameSync(tmp, usersFile);
  cache = { mtime: -1, users: [] };
}
export const findUser = (name) => readUsers().find((u) => u.name === String(name).toLowerCase());

/** Why a new password can't be used, or null. */
export function passwordProblem(name, password) {
  const p = String(password);
  if (p.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters.`;
  if (p.toLowerCase().includes(String(name).toLowerCase())) return 'Don’t put your username in your password.';
  return null;
}

/** Checks a username and password. Takes the same time whether or not the account exists. */
export function verify(name, password) {
  const u = findUser(name);
  const salt = u ? Buffer.from(u.salt, 'base64') : randomBytes(16);
  const got = hash(password, salt);
  const want = u ? Buffer.from(u.hash, 'base64') : randomBytes(64);
  return timingSafeEqual(got, want) && !!u ? u : null;
}

/** Sets a password (new account or existing one). `changed` lets sign-ins made before the change be ended. */
export function setPassword(name, password) {
  const n = String(name).toLowerCase();
  if (!validName(n)) throw new Error('Usernames are 2–32 characters: lowercase letters, digits, dot, dash or underscore.');
  const problem = passwordProblem(n, password);
  if (problem) throw new Error(problem);
  const salt = randomBytes(16);
  const users = readUsers().filter((u) => u.name !== n);
  const prev = findUser(n);
  const now = Date.now();
  // Role and project access stay as they were: a new password changes only the sign-in.
  users.push({ ...(prev ?? {}), name: n, salt: salt.toString('base64'), hash: hash(password, salt).toString('base64'), created: prev?.created ?? new Date(now).toISOString(), changed: now });
  users.sort((a, b) => a.name.localeCompare(b.name));
  writeUsers(users);
  return now;
}

export function removeUser(name) {
  const n = String(name).toLowerCase();
  const users = readUsers();
  if (!users.some((u) => u.name === n)) return false;
  writeUsers(users.filter((u) => u.name !== n));
  return true;
}

/** A random password that is easy to read aloud and type: four groups of five letters and digits. */
export function randomPassword() {
  const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from({ length: 4 }, () => Array.from({ length: 5 }, () => ALPHA[randomInt(ALPHA.length)]).join('')).join('-');
}

/** Changes one account's role and project access (see src/roles.ts). Returns the updated account, or null. */
export function updateUser(name, patch) {
  const n = String(name).toLowerCase();
  const users = readUsers().map((u) => ({ ...u }));
  const u = users.find((x) => x.name === n);
  if (!u) return null;
  if (patch.role !== undefined) u.role = patch.role;
  if (patch.access !== undefined) {
    u.access = { ...(u.access ?? {}) };
    for (const [project, level] of Object.entries(patch.access)) {
      if (level === null) delete u.access[project];
      else u.access[project] = level;
    }
    if (!Object.keys(u.access).length) delete u.access;
  }
  writeUsers(users);
  return u;
}

// Every change to people, roles and access, newest last: who did it, when, and what changed.
export const peopleLogFile = join(dataDir, 'people-log.json');
export function readPeopleLog() {
  try {
    const xs = JSON.parse(readFileSync(peopleLogFile, 'utf8'));
    return Array.isArray(xs) ? xs : [];
  } catch {
    return [];
  }
}
export function logPeople(by, text, at = new Date().toISOString()) {
  const xs = [...readPeopleLog(), { at, by, text }].slice(-500);
  mkdirSync(dataDir, { recursive: true });
  const tmp = `${peopleLogFile}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(xs, null, 2));
  renameSync(tmp, peopleLogFile);
}
