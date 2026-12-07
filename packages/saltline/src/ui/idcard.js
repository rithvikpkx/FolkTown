// Folk University student ID card: persistent device-linked student identity (`V-ID-001`,
// `V-ID-002`, `V-ID-006`, `V-ID-007`), shown on the title screen (with edit + re-roll controls),
// in the pause menu, and as a small badge in the HUD.
// The identity lives in one place: the `identity` export, mirrored on window.__ft.identity.
// The default avatar is DiceBear "Notionists" (art CC0 by Zoish, code MIT), rendered offline.
import { createAvatar } from '@dicebear/core';
import * as notionists from '@dicebear/notionists';
import { checkName, NAME_PROBLEM_TEXT } from '@folktown/shared/net';
import {
  formatNameWithTag,
  getOrCreateDeviceToken,
  hashDeviceTokenHex,
  studentNumberFromTokenHash,
  tagFromTokenHash,
} from './device-token.js';
import './idcard.css';

export const IDCARD_STORAGE_KEY = 'folktown.idcard';

export const MAJORS = [
  'Mechanical Engineering',
  'Computer Science',
  'Aeronautical and Astronautical Engineering',
  'Electrical Engineering',
  'Agricultural Economics',
  'Nursing',
  'Hospitality and Tourism Management',
  'Biology',
  'Industrial Engineering',
  'Data Science',
  'Aviation Management',
  'Chemical Engineering',
  'Civil Engineering',
  'Psychology',
  'Animal Sciences',
  'Brand Management',
  'Computer Engineering',
  'Biomedical Engineering',
  'Materials Engineering',
  'Nuclear Engineering',
  'Agricultural and Biological Engineering',
  'Construction Management',
  'Professional Flight',
  'Pharmacy',
  'Chemistry',
  'Physics',
  'Mathematics',
  'Statistics',
  'Actuarial Science',
  'Economics',
  'Finance',
  'Accounting',
  'Supply Chain Management',
  'Political Science',
  'Communication',
  'Kinesiology',
  'Food Science',
  'Forestry',
  'Game Development and Design',
  'Cybersecurity',
];

// 21 fictional Folk University residence hall names matching `data/names.json` (`kind === 'dorm'`).
export const DORMS = [
  'Carry Quad South',
  'Airhart Hall',
  'Harris Hall',
  'Hawk Hall',
  'Hill Hall',
  'Laurel Hall North',
  'McCutch Hall',
  'Merriweather Hall',
  'Merriweather South',
  'Owens Hall',
  'Shrieve Hall',
  'Tarkton Hall',
  'Wily Hall',
  'Windham Halls',
  'Frida Porter Hall',
  'Winnie Porter Hall',
  'First Avenue Towers Central',
  'Third Avenue Suites',
  'Gryphon Hall North',
  'Gryphon Hall South',
  'Fuller House',
];

const LEGACY_DORM_ALIASES = {
  'Carry Quad': 'Carry Quad South',
  'Laurel Hall': 'Laurel Hall North',
  'First Avenue Towers': 'First Avenue Towers Central',
};

export const YEARS = [
  { year: 'Freshman', classOf: 2030, classYear: 'Class of 2030' },
  { year: 'Sophomore', classOf: 2029, classYear: 'Class of 2029' },
  { year: 'Junior', classOf: 2028, classYear: 'Class of 2028' },
  { year: 'Senior', classOf: 2027, classYear: 'Class of 2027' },
];

export const GRAD = { year: 'Graduate', classOf: null, classYear: 'Graduate' };

export const CLASS_YEARS = [
  'Class of 2030',
  'Class of 2029',
  'Class of 2028',
  'Class of 2027',
  'Graduate',
];

const MAJOR_SET = new Set(MAJORS);
const DORM_SET = new Set(DORMS);
const PHOTO_CHOICES = new Set(['cartoon', 'stylized', 'selfie']);

const FIRST = [
  'Aiden',
  'Amara',
  'Ava',
  'Ben',
  'Caleb',
  'Chloe',
  'Daniel',
  'Diego',
  'Elena',
  'Ethan',
  'Fatima',
  'Grace',
  'Hannah',
  'Isaac',
  'Jack',
  'Jasmine',
  'Kai',
  'Leah',
  'Liam',
  'Lucas',
  'Maya',
  'Mia',
  'Nathan',
  'Noah',
  'Olivia',
  'Omar',
  'Priya',
  'Quinn',
  'Riley',
  'Rohan',
  'Sara',
  'Sofia',
  'Tyler',
  'Wei',
  'Yuki',
  'Zoe',
  'Arjun',
  'Brooke',
  'Carter',
  'Emma',
  'Gabe',
  'Isla',
  'Jordan',
  'Kofi',
  'Lena',
  'Mateo',
  'Nora',
  'Owen',
];

const LAST = [
  'Anderson',
  'Baker',
  'Chen',
  'Clark',
  'Davis',
  'Diaz',
  'Evans',
  'Fischer',
  'Garcia',
  'Gupta',
  'Hall',
  'Hansen',
  'Ito',
  'Johnson',
  'Kim',
  'Kowalski',
  'Lee',
  'Lopez',
  'Martin',
  'Miller',
  'Nguyen',
  'Novak',
  'Okafor',
  'Olsen',
  'Patel',
  'Price',
  'Reyes',
  'Rossi',
  'Schmidt',
  'Shah',
  'Singh',
  'Smith',
  'Taylor',
  'Thompson',
  'Walker',
  'Wang',
  'Weber',
  'Wilson',
  'Yamamoto',
  'Young',
  'Zhang',
  'Brennan',
  'Moreau',
  'Haddad',
  'Larsen',
  'Mensah',
];

const PHOTO_BG = ['e8e4da', 'cfb991', 'ddd3bf', 'c9c2b2', 'e3d6b8'];

function pick(arr, rng) {
  return arr[Math.floor(rng() * arr.length)];
}

function randomDigits(count, rng) {
  let out = '';
  for (let i = 0; i < count; i++) {
    out += String(Math.floor(rng() * 10));
  }
  return out;
}

function resolveDefaultStorage() {
  try {
    if (typeof globalThis.localStorage !== 'undefined' && globalThis.localStorage !== null) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore storage access errors in restricted contexts.
  }
  return null;
}

function normalizeDormValue(rawDorm) {
  if (typeof rawDorm !== 'string') return null;
  const trimmed = rawDorm.trim();
  const mapped = LEGACY_DORM_ALIASES[trimmed] ?? trimmed;
  return DORM_SET.has(mapped) ? mapped : null;
}

function resolveClassEntry(input) {
  if (input === null) return GRAD;
  if (typeof input === 'number') {
    return YEARS.find((y) => y.classOf === input) ?? null;
  }
  if (typeof input === 'string') {
    const trimmed = input.trim();
    const lower = trimmed.toLowerCase();
    if (lower === 'graduate' || lower === 'graduate student' || lower === 'grad') {
      return GRAD;
    }
    for (const entry of YEARS) {
      if (
        entry.year.toLowerCase() === lower ||
        entry.classYear.toLowerCase() === lower ||
        String(entry.classOf) === trimmed
      ) {
        return entry;
      }
    }
  }
  return null;
}

function isSafePhotoDataUri(uri) {
  return typeof uri === 'string' && /^data:image\/(png|jpeg|webp|svg\+xml)[;,]/i.test(uri);
}

function generateAvatarDataUri(avatarSeed, studentId, photoChoice, photoDataUri) {
  if (
    (photoChoice === 'selfie' || photoChoice === 'stylized') &&
    isSafePhotoDataUri(photoDataUri)
  ) {
    return photoDataUri;
  }
  const bgIndex = Number.parseInt(studentId.slice(-2), 10) % PHOTO_BG.length;
  return createAvatar(notionists, {
    seed: avatarSeed,
    backgroundColor: [PHOTO_BG[Number.isFinite(bgIndex) ? bgIndex : 0]],
    scale: 108,
    translateY: 4,
  }).toDataUri();
}

function splitFirstLast(fullName) {
  const parts = fullName.split(' ');
  const first = parts[0] ?? fullName;
  const last = parts.length > 1 ? parts.slice(1).join(' ') : '';
  return { first, last };
}

function makeRandomCardFields(rng = Math.random) {
  const first = pick(FIRST, rng);
  const last = pick(LAST, rng);
  const y = rng() < 0.08 ? GRAD : pick(YEARS, rng);
  const seed = `${first}-${last}-${randomDigits(6, rng)}`;
  return {
    first,
    last,
    name: `${first} ${last}`,
    major: pick(MAJORS, rng),
    dorm: pick(DORMS, rng),
    year: y.year,
    classOf: y.classOf,
    classYear: y.classYear,
    avatarSeed: seed,
    avatarStyle: 'notionists',
    photoChoice: 'cartoon',
    photoDataUri: null,
  };
}

function serializeIdentityRecord(record) {
  return JSON.stringify({
    v: 1,
    name: record.name,
    major: record.major,
    dorm: record.dorm,
    year: record.year,
    classOf: record.classOf,
    classYear: record.classYear,
    avatarSeed: record.avatarSeed,
    avatarStyle: record.avatarStyle,
    photoChoice: record.photoChoice,
    photoDataUri: record.photoDataUri ?? null,
  });
}

function parseSavedFields(rawJson) {
  if (typeof rawJson !== 'string' || rawJson.length === 0) return null;
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== 'object') return null;

    const checkedName = typeof parsed.name === 'string' ? checkName(parsed.name) : null;
    if (!checkedName?.ok) return null;

    const major =
      typeof parsed.major === 'string' && MAJOR_SET.has(parsed.major) ? parsed.major : null;
    const dorm = normalizeDormValue(parsed.dorm);
    const classEntry = resolveClassEntry(parsed.classYear ?? parsed.classOf ?? parsed.year);
    if (!major || !dorm || !classEntry) return null;

    const avatarSeed =
      typeof parsed.avatarSeed === 'string' && parsed.avatarSeed.length > 0
        ? parsed.avatarSeed.slice(0, 128)
        : `${checkedName.name}-000001`;
    const photoChoice = PHOTO_CHOICES.has(parsed.photoChoice) ? parsed.photoChoice : 'cartoon';
    const photoDataUri = isSafePhotoDataUri(parsed.photoDataUri) ? parsed.photoDataUri : null;
    const { first, last } = splitFirstLast(checkedName.name);

    return {
      first,
      last,
      name: checkedName.name,
      major,
      dorm,
      year: classEntry.year,
      classOf: classEntry.classOf,
      classYear: classEntry.classYear,
      avatarSeed,
      avatarStyle: 'notionists',
      photoChoice,
      photoDataUri,
    };
  } catch {
    return null;
  }
}

const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
  );
export const fmtId = (id) => `${id.slice(0, 4)} ${id.slice(4, 7)} ${id.slice(7)}`;
export const classLine = (i) =>
  i.classOf ? `${i.year} \u00b7 Class of ${i.classOf}` : i.classYear || i.year;

// Original emblem: a stylised F on a shield, old gold on black.
const EMBLEM = `<svg class="idc-emblem" viewBox="0 0 40 46" aria-hidden="true"><path d="M20 1 38 7v15c0 11-7.6 19.4-18 23C9.6 41.4 2 33 2 22V7z" fill="#0a0908" stroke="#CFB991" stroke-width="2.4"/><path d="M13 11h15v5h-9.4v5.2h8v5h-8V36H13z" fill="#CFB991"/></svg>`;

// Code-39-looking barcode drawn from the ID digits (decorative, not scannable).
function barcode(id) {
  let x = 0;
  let bars = '';
  const seq = `*${id}*`;
  for (let c = 0; c < seq.length; c++) {
    const code = seq[c] === '*' ? 7 : Number(seq[c]);
    for (let b = 0; b < 5; b++) {
      const wide = ((code + 3) * (b + 1) * 7) % 5 < 2;
      const w = wide ? 3 : 1;
      if (b % 2 === 0) bars += `<rect x="${x}" y="0" width="${w}" height="20"/>`;
      x += w + 1;
    }
    x += 2;
  }
  return `<svg class="idc-bars" viewBox="0 0 ${x} 20" preserveAspectRatio="none" aria-hidden="true"><g fill="#0a0908">${bars}</g></svg>`;
}

/**
 * Renders the Folk University student ID card HTML (`V-ID-006`).
 */
export function cardHTML(i) {
  const avatarSrc =
    i.avatar ||
    generateAvatarDataUri(i.avatarSeed || i.name, i.id, i.photoChoice || 'cartoon', i.photoDataUri);
  return `<div class="idc-card" role="img" aria-label="Folk University student ID: ${esc(i.name)}, ${esc(i.major)}, ${esc(i.dorm)}, ${esc(classLine(i))}">
  <div class="idc-head">${EMBLEM}<div class="idc-uni"><b>FOLK UNIVERSITY</b><span>Folktown</span></div><div class="idc-kind">Student</div></div>
  <div class="idc-body">
    <div class="idc-photo"><img alt="" src="${esc(avatarSrc)}"></div>
    <div class="idc-fields">
      <div class="idc-name">${esc(i.name)}</div>
      <dl>
        <div><dt>ID</dt><dd class="idc-mono">${esc(fmtId(i.id))}</dd></div>
        <div><dt>Major</dt><dd>${esc(i.major)}</dd></div>
        <div><dt>Residence</dt><dd>${esc(i.dorm)}</dd></div>
        <div><dt>Class</dt><dd>${esc(classLine(i))}</dd></div>
      </dl>
    </div>
  </div>
  <div class="idc-strip">${barcode(i.id)}<span class="idc-mono">${esc(i.id)}</span></div>
</div>`;
}

/**
 * Renders the inline Folk University ID card editor controls (`V-ID-007`).
 * Student number (`i.id`) is displayed read-only and cannot be edited.
 */
export function cardEditHTML(i) {
  const majorOptions = MAJORS.map(
    (m) => `<option value="${esc(m)}"${m === i.major ? ' selected' : ''}>${esc(m)}</option>`,
  ).join('');
  const dormOptions = DORMS.map(
    (d) => `<option value="${esc(d)}"${d === i.dorm ? ' selected' : ''}>${esc(d)}</option>`,
  ).join('');
  const activeClassYear = i.classYear || (i.classOf ? `Class of ${i.classOf}` : 'Graduate');
  const yearOptions = CLASS_YEARS.map(
    (cy) =>
      `<option value="${esc(cy)}"${cy === activeClassYear ? ' selected' : ''}>${esc(cy)}</option>`,
  ).join('');

  return `<form class="idc-edit-form" aria-label="Edit Folk University student ID" style="display:grid;gap:6px;width:100%;padding:10px;border:1px solid rgba(207,185,145,.45);border-radius:8px;background:rgba(11,10,8,.92);color:#e8e4da;font-size:12px;">
  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
    <span style="color:#CFB991;letter-spacing:.12em;text-transform:uppercase;font-weight:600;">Student ID</span>
    <span class="idc-mono" data-idc-readonly-id>${esc(fmtId(i.id))} · #${esc(i.tag || '0000')}</span>
  </div>
  <label style="display:grid;gap:2px;">
    <span>Name</span>
    <input type="text" name="name" value="${esc(i.name)}" minlength="2" maxlength="16" autocomplete="off" spellcheck="false">
  </label>
  <label style="display:grid;gap:2px;">
    <span>Major</span>
    <select name="major">${majorOptions}</select>
  </label>
  <label style="display:grid;gap:2px;">
    <span>Residence Hall</span>
    <select name="dorm">${dormOptions}</select>
  </label>
  <label style="display:grid;gap:2px;">
    <span>Class Year</span>
    <select name="classYear">${yearOptions}</select>
  </label>
  <div class="idc-edit-error" data-idc-error role="alert" style="min-height:14px;color:#e57373;"></div>
  <div style="display:flex;gap:6px;justify-content:flex-end;">
    <button type="button" class="btn small" data-idc-retake>Retake photo</button>
    <button type="submit" class="btn small" data-idc-save>Save ID</button>
  </div>
</form>`;
}

/**
 * Creates a persistent, device-token-backed Folk University ID card controller (`V-ID-001`,
 * `V-ID-002`, `V-ID-006`, `V-ID-007`).
 */
export function createIdentityController({
  storage = resolveDefaultStorage(),
  rng = Math.random,
  fillRandomBytes,
  target = {},
  onSync,
} = {}) {
  const listeners = new Set();

  let deviceToken = getOrCreateDeviceToken(storage, fillRandomBytes);
  let tokenHash = hashDeviceTokenHex(deviceToken);
  let immutableStudentId = studentNumberFromTokenHash(tokenHash);
  let playerTag = tagFromTokenHash(tokenHash);

  function persist(record) {
    if (!storage || typeof storage.setItem !== 'function') return;
    try {
      storage.setItem(IDCARD_STORAGE_KEY, serializeIdentityRecord(record));
    } catch {
      // Ignore storage quota errors.
    }
  }

  function applyDerivedAndAvatar(fields) {
    const avatar = generateAvatarDataUri(
      fields.avatarSeed,
      immutableStudentId,
      fields.photoChoice,
      fields.photoDataUri,
    );
    Object.assign(target, {
      first: fields.first,
      last: fields.last,
      name: fields.name,
      id: immutableStudentId,
      tag: playerTag,
      nameWithTag: formatNameWithTag(fields.name, tokenHash),
      tokenHash,
      major: fields.major,
      dorm: fields.dorm,
      year: fields.year,
      classOf: fields.classOf,
      classYear: fields.classYear,
      avatarSeed: fields.avatarSeed,
      avatarStyle: fields.avatarStyle ?? 'notionists',
      photoChoice: fields.photoChoice ?? 'cartoon',
      photoDataUri: fields.photoDataUri ?? null,
      avatar,
    });
    return target;
  }

  function notify() {
    for (const fn of listeners) fn(target);
    if (typeof onSync === 'function') onSync(target);
  }

  function reloadFromStorage(overrideStorage = storage) {
    deviceToken = getOrCreateDeviceToken(overrideStorage, fillRandomBytes);
    tokenHash = hashDeviceTokenHex(deviceToken);
    immutableStudentId = studentNumberFromTokenHash(tokenHash);
    playerTag = tagFromTokenHash(tokenHash);

    let savedRaw = null;
    if (overrideStorage && typeof overrideStorage.getItem === 'function') {
      try {
        savedRaw = overrideStorage.getItem(IDCARD_STORAGE_KEY);
      } catch {
        savedRaw = null;
      }
    }

    const loaded = parseSavedFields(savedRaw);
    if (loaded) {
      applyDerivedAndAvatar(loaded);
    } else {
      const generated = makeRandomCardFields(rng);
      applyDerivedAndAvatar(generated);
      if (overrideStorage && typeof overrideStorage.setItem === 'function') {
        try {
          overrideStorage.setItem(IDCARD_STORAGE_KEY, serializeIdentityRecord(target));
        } catch {
          // Ignore storage write errors.
        }
      }
    }
    notify();
    return target;
  }

  function updateIdentity(patch = {}) {
    if (!patch || typeof patch !== 'object') {
      return {
        ok: false,
        problem: 'invalid-patch',
        message: 'Invalid update payload',
        identity: target,
      };
    }

    let nextName = target.name;
    if (patch.name !== undefined) {
      const checked = checkName(String(patch.name));
      if (!checked.ok) {
        return {
          ok: false,
          problem: checked.problem,
          message: NAME_PROBLEM_TEXT[checked.problem],
          cleanedName: checked.name,
          identity: target,
        };
      }
      nextName = checked.name;
    }

    let nextMajor = target.major;
    if (patch.major !== undefined) {
      if (typeof patch.major !== 'string' || !MAJOR_SET.has(patch.major)) {
        return {
          ok: false,
          problem: 'invalid-major',
          message: 'Choose a major from the Folk University list',
          identity: target,
        };
      }
      nextMajor = patch.major;
    }

    let nextDorm = target.dorm;
    if (patch.dorm !== undefined) {
      const resolvedDorm = normalizeDormValue(patch.dorm);
      if (!resolvedDorm) {
        return {
          ok: false,
          problem: 'invalid-dorm',
          message: 'Choose a Folk University residence hall',
          identity: target,
        };
      }
      nextDorm = resolvedDorm;
    }

    let nextClassEntry = {
      year: target.year,
      classOf: target.classOf,
      classYear: target.classYear,
    };
    const rawYearInput =
      patch.classYear !== undefined
        ? patch.classYear
        : patch.year !== undefined
          ? patch.year
          : patch.classOf !== undefined
            ? patch.classOf
            : undefined;
    if (rawYearInput !== undefined) {
      const resolvedClass = resolveClassEntry(rawYearInput);
      if (!resolvedClass) {
        return {
          ok: false,
          problem: 'invalid-year',
          message: 'Choose Class of 2027–2030 or Graduate',
          identity: target,
        };
      }
      nextClassEntry = resolvedClass;
    }

    let nextPhotoChoice = target.photoChoice;
    if (patch.photoChoice !== undefined) {
      if (!PHOTO_CHOICES.has(patch.photoChoice)) {
        return {
          ok: false,
          problem: 'invalid-photo',
          message: 'Invalid photo mode',
          identity: target,
        };
      }
      nextPhotoChoice = patch.photoChoice;
    }

    let nextPhotoDataUri = target.photoDataUri;
    if (patch.photoDataUri !== undefined) {
      if (patch.photoDataUri !== null && !isSafePhotoDataUri(patch.photoDataUri)) {
        return {
          ok: false,
          problem: 'invalid-photo',
          message: 'Invalid photo image data',
          identity: target,
        };
      }
      nextPhotoDataUri = patch.photoDataUri;
    }

    const nextAvatarSeed =
      typeof patch.avatarSeed === 'string' && patch.avatarSeed.length > 0
        ? patch.avatarSeed.slice(0, 128)
        : target.avatarSeed;

    const { first, last } = splitFirstLast(nextName);
    // Note: `patch.id` is intentionally ignored — student number `id` is immutable (`V-ID-007`).
    applyDerivedAndAvatar({
      first,
      last,
      name: nextName,
      major: nextMajor,
      dorm: nextDorm,
      year: nextClassEntry.year,
      classOf: nextClassEntry.classOf,
      classYear: nextClassEntry.classYear,
      avatarSeed: nextAvatarSeed,
      avatarStyle: 'notionists',
      photoChoice: nextPhotoChoice,
      photoDataUri: nextPhotoDataUri,
    });
    persist(target);
    notify();
    return { ok: true, identity: target };
  }

  function retakePhoto() {
    const nextSeed = `${target.name}-${randomDigits(6, rng)}`;
    return updateIdentity({
      avatarSeed: nextSeed,
      photoChoice: 'cartoon',
      photoDataUri: null,
    });
  }

  function reroll() {
    const generated = makeRandomCardFields(rng);
    applyDerivedAndAvatar(generated);
    persist(target);
    notify();
    return target;
  }

  function onIdentity(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  reloadFromStorage(storage);

  return {
    identity: target,
    getDeviceToken: () => deviceToken,
    getTokenHash: () => tokenHash,
    updateIdentity,
    retakePhoto,
    reroll,
    reload: reloadFromStorage,
    onIdentity,
    renderCardHTML: () => cardHTML(target),
    renderEditHTML: () => cardEditHTML(target),
  };
}

/**
 * Wires DOM event listeners for an inline `.idc-edit-form` container (`V-ID-007`).
 */
export function bindCardEditor(container, controller) {
  const form = container.tagName === 'FORM' ? container : container.querySelector('.idc-edit-form');
  if (!form) return;

  const errorEl = form.querySelector('[data-idc-error]');
  const retakeBtn = form.querySelector('[data-idc-retake]');

  if (retakeBtn) {
    retakeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      controller.retakePhoto();
      if (errorEl) errorEl.textContent = '';
    });
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const nameInput = form.elements?.namedItem?.('name') ?? form.querySelector('[name="name"]');
    const majorSelect = form.elements?.namedItem?.('major') ?? form.querySelector('[name="major"]');
    const dormSelect = form.elements?.namedItem?.('dorm') ?? form.querySelector('[name="dorm"]');
    const yearSelect =
      form.elements?.namedItem?.('classYear') ?? form.querySelector('[name="classYear"]');

    const result = controller.updateIdentity({
      name: nameInput ? nameInput.value : undefined,
      major: majorSelect ? majorSelect.value : undefined,
      dorm: dormSelect ? dormSelect.value : undefined,
      classYear: yearSelect ? yearSelect.value : undefined,
    });

    if (!result.ok) {
      if (errorEl) errorEl.textContent = result.message || 'Invalid student ID fields';
      return;
    }
    if (errorEl) errorEl.textContent = '';
  });
}

// ---------------------------------------------------------------------------
// Default browser singleton & DOM mount lifecycle
// ---------------------------------------------------------------------------

const mounts = []; // { el, kind, editorWrap? }

export const identity = {};

const defaultController = createIdentityController({
  target: identity,
  onSync: sync,
});

export function reroll() {
  return defaultController.reroll();
}

export function updateIdentity(patch) {
  return defaultController.updateIdentity(patch);
}

export function retakePhoto() {
  return defaultController.retakePhoto();
}

export function reloadIdentity(storage) {
  return defaultController.reload(storage);
}

export function onIdentity(fn) {
  return defaultController.onIdentity(fn);
}

export function getDeviceToken() {
  return defaultController.getDeviceToken();
}

if (typeof window !== 'undefined') {
  if (!window.__ft) window.__ft = {};
  const ft = window.__ft;
  ft.identity = identity;
  ft.rerollIdentity = reroll;
  ft.updateIdentity = updateIdentity;
}

function sync() {
  if (typeof document === 'undefined') return;
  for (const m of mounts) {
    if (m.kind === 'badge') {
      m.el.innerHTML = `<img alt="" src="${esc(identity.avatar)}"><span><b>${esc(identity.name)}</b><i>${esc(identity.year)}</i></span>`;
    } else {
      const old = m.el.querySelector('.idc-card');
      const tmp = document.createElement('div');
      tmp.innerHTML = cardHTML(identity);
      if (old) old.replaceWith(tmp.firstChild);
      else m.el.prepend(tmp.firstChild);

      if (m.editorWrap && !m.editorWrap.hidden) {
        const ro = m.editorWrap.querySelector('[data-idc-readonly-id]');
        if (ro) ro.textContent = `${fmtId(identity.id)} · #${identity.tag}`;
      }
    }
  }
}

function mountCard(parent, before, kind, withControls) {
  const el = document.createElement('div');
  el.className = `idc-wrap idc-${kind}`;
  let editorWrap = null;

  if (withControls) {
    const actions = document.createElement('div');
    actions.className = 'idc-actions';
    actions.style.display = 'flex';
    actions.style.gap = '8px';
    actions.style.order = '2';

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn small idc-edit-toggle';
    editBtn.textContent = 'Edit ID';
    editBtn.setAttribute('aria-expanded', 'false');

    const rerollBtn = document.createElement('button');
    rerollBtn.type = 'button';
    rerollBtn.className = 'btn small idc-reroll';
    rerollBtn.textContent = 'Re-roll student';
    rerollBtn.setAttribute('aria-label', 'Re-roll student identity');
    rerollBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      reroll();
    });

    editorWrap = document.createElement('div');
    editorWrap.className = 'idc-editor';
    editorWrap.style.order = '3';
    editorWrap.style.width = '100%';
    editorWrap.hidden = true;

    editBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const willShow = editorWrap.hidden;
      editorWrap.hidden = !willShow;
      editBtn.setAttribute('aria-expanded', String(willShow));
      if (willShow) {
        editorWrap.innerHTML = cardEditHTML(identity);
        bindCardEditor(editorWrap, defaultController);
      }
    });

    actions.append(editBtn, rerollBtn);
    el.append(actions, editorWrap);
  }

  parent.insertBefore(el, before || null);
  mounts.push({ el, kind, editorWrap });
}

function tryMount() {
  if (typeof document === 'undefined') return false;
  const ui = document.getElementById('ui');
  if (!ui) return false;
  const title = ui.querySelector('.m-title .m-title-main');
  if (title && !title.querySelector('.idc-wrap')) {
    title.classList.add('has-idc');
    mountCard(title, title.querySelector('.m-actions'), 'title', true);
  }
  const paused = ui.querySelector('[data-s="paused"]');
  if (paused && !paused.querySelector('.idc-wrap')) {
    mountCard(paused, paused.querySelector('.m-actions'), 'paused', true);
  }
  const hud = ui.querySelector('.hud');
  if (hud && !hud.querySelector('.idc-badge')) {
    const el = document.createElement('div');
    el.className = 'idc-badge';
    el.setAttribute('aria-hidden', 'true');
    hud.append(el);
    mounts.push({ el, kind: 'badge', editorWrap: null });
  }
  sync();
  return !!(title && paused && hud);
}

// The menu and HUD are built by hud.js during boot; mount as soon as they exist in browser tabs.
if (typeof document !== 'undefined' && !tryMount() && typeof MutationObserver !== 'undefined') {
  const obs = new MutationObserver(() => {
    if (tryMount()) obs.disconnect();
  });
  obs.observe(document.getElementById('app') || document.documentElement, {
    childList: true,
    subtree: true,
  });
}
