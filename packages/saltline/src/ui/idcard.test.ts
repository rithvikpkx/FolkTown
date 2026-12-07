import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DEVICE_TOKEN_LENGTH,
  DEVICE_TOKEN_STORAGE_KEY,
  formatNameWithTag,
  generateDeviceToken,
  getOrCreateDeviceToken,
  hashDeviceTokenHex,
  isValidDeviceToken,
  studentNumberFromTokenHash,
  tagFromTokenHash,
} from './device-token.js';
import {
  bindCardEditor,
  CLASS_YEARS,
  cardEditHTML,
  cardHTML,
  createIdentityController,
  DORMS,
  IDCARD_STORAGE_KEY,
  MAJORS,
} from './idcard.js';

class MemoryStorage {
  readonly map = new Map<string, string>();

  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }

  removeItem(key: string): void {
    this.map.delete(key);
  }
}

const FORBIDDEN_REAL_TERMS = [/purdue/i, /boilermaker/i, /hoosier/i, /west\s+lafayette/i];

describe('T-0013 · Device token, player name tags and persistent Folk University ID card', () => {
  describe('[cpu] V-ID-001 · Device token & SHA-256 hash', () => {
    it('creates a 43-character base64url token under folktown.device on first launch and keeps it across reloads', () => {
      const storage = new MemoryStorage();
      expect(storage.getItem(DEVICE_TOKEN_STORAGE_KEY)).toBeNull();

      const firstToken = getOrCreateDeviceToken(storage);
      expect(firstToken).toHaveLength(DEVICE_TOKEN_LENGTH);
      expect(firstToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(isValidDeviceToken(firstToken)).toBe(true);
      expect(storage.getItem(DEVICE_TOKEN_STORAGE_KEY)).toBe(firstToken);

      // Simulated page reload reuses the exact stored token
      const reloadedToken = getOrCreateDeviceToken(storage);
      expect(reloadedToken).toBe(firstToken);
    });

    it('produces exact 64-character lowercase SHA-256 hex digests and never leaks raw tokens', () => {
      const vectors = [
        'abc',
        'Ana Lucía',
        generateDeviceToken(),
        generateDeviceToken(),
        'A'.repeat(128),
      ];

      for (const input of vectors) {
        const expected = createHash('sha256').update(input, 'utf8').digest('hex');
        const actual = hashDeviceTokenHex(input);
        expect(actual).toBe(expected);
        expect(actual).toMatch(/^[0-9a-f]{64}$/);
        expect(actual.includes(input)).toBe(false);
      }

      // Simulated server profile store dump keyed by hashDeviceTokenHex contains only 64-char hex
      const rawTokens = Array.from({ length: 16 }, () => generateDeviceToken());
      const simulatedDbRows = rawTokens.map((tok) => ({
        token_hash: hashDeviceTokenHex(tok),
        name: 'Riley',
      }));
      const serializedDump = JSON.stringify(simulatedDbRows);

      for (const raw of rawTokens) {
        expect(serializedDump.includes(raw)).toBe(false);
      }
      for (const row of simulatedDbRows) {
        expect(row.token_hash).toMatch(/^[0-9a-f]{64}$/);
      }
    });
  });

  describe('[cpu] V-ID-002 · Player names and deterministic #NNNN tags', () => {
    it('rejects 1-char, 17-char, and lookalike-letter profanity while accepting "Ana Lucía"', () => {
      const storage = new MemoryStorage();
      const ctrl = createIdentityController({ storage });
      const originalName = ctrl.identity.name;

      // 1-character name rejected
      const tooShort = ctrl.updateIdentity({ name: 'A' });
      expect(tooShort.ok).toBe(false);
      expect(tooShort.problem).toBe('too-short');
      expect(ctrl.identity.name).toBe(originalName);

      // 17-character name rejected
      const tooLong = ctrl.updateIdentity({ name: 'Abcdefghijklmnopq' });
      expect(tooLong.ok).toBe(false);
      expect(tooLong.problem).toBe('too-long');
      expect(ctrl.identity.name).toBe(originalName);

      // Blocked words with Cyrillic/Greek/Latin lookalikes ('ƒυск', 'вітсh'), leetspeak, and spacing
      for (const bad of [
        '\u0192\u03c5\u0441\u043a',
        '\u0432\u0456\u0442\u0441h',
        '5h1t',
        'f u c k',
        'b1tch',
      ]) {
        const blocked = ctrl.updateIdentity({ name: bad });
        expect(blocked.ok).toBe(false);
        expect(blocked.problem).toBe('blocked');
        expect(ctrl.identity.name).toBe(originalName);
      }

      // Accepts "Ana Lucía" (and collapses extra whitespace / NFKC normalizes)
      const accepted = ctrl.updateIdentity({ name: '  Ana   Lucía  ' });
      expect(accepted.ok).toBe(true);
      expect(ctrl.identity.name).toBe('Ana Lucía');
      expect(ctrl.renderCardHTML()).toContain('Ana Lucía');
    });

    it('derives the exact same 4-digit #NNNN tag for the same device token every time', () => {
      const token = generateDeviceToken();
      const hashA = hashDeviceTokenHex(token);
      const hashB = hashDeviceTokenHex(token);

      const tagA = tagFromTokenHash(hashA);
      const tagB = tagFromTokenHash(hashB);
      expect(tagA).toMatch(/^\d{4}$/);
      expect(tagA).toBe(tagB);
      expect(formatNameWithTag('Riley', hashA)).toBe(`Riley#${tagA}`);

      // Raw 43-char token is rejected if passed where a 64-char hash is required
      expect(() => tagFromTokenHash(token)).toThrow(RangeError);
      expect(() => studentNumberFromTokenHash(token)).toThrow(RangeError);
    });
  });

  describe('[cpu] V-ID-006 & V-ID-007 · Persistent editable Folk University ID card', () => {
    it('matches all 21 DORMS against data/names.json and contains zero forbidden real-campus terms', () => {
      expect(MAJORS).toHaveLength(40);
      expect(DORMS).toHaveLength(21);
      expect(CLASS_YEARS).toEqual([
        'Class of 2030',
        'Class of 2029',
        'Class of 2028',
        'Class of 2027',
        'Graduate',
      ]);

      const namesJsonPath = resolve(process.cwd(), 'data/names.json');
      const namesData = JSON.parse(readFileSync(namesJsonPath, 'utf8')) as {
        entries: Array<{ folk: string; kind: string }>;
      };
      const folkDorms = new Set(
        namesData.entries.filter((e) => e.kind === 'dorm').map((e) => e.folk),
      );

      for (const dorm of DORMS) {
        expect(folkDorms.has(dorm)).toBe(true);
      }

      const storage = new MemoryStorage();
      const ctrl = createIdentityController({ storage });

      // Scan rendered card HTML and edit HTML across every major, dorm, and class year
      for (let i = 0; i < MAJORS.length; i++) {
        const major = MAJORS[i] ?? MAJORS[0];
        const dorm = DORMS[i % DORMS.length] ?? DORMS[0];
        const classYear = CLASS_YEARS[i % CLASS_YEARS.length] ?? CLASS_YEARS[0];
        const res = ctrl.updateIdentity({ major, dorm, classYear });
        expect(res.ok).toBe(true);

        const combinedOutput = `${cardHTML(ctrl.identity)}\n${cardEditHTML(ctrl.identity)}`;
        for (const forbidden of FORBIDDEN_REAL_TERMS) {
          expect(combinedOutput).not.toMatch(forbidden);
        }
      }
    });

    it('persists student number, name, major, hall, and year across reloads while keeping student number immutable', () => {
      const storage = new MemoryStorage();
      const session1 = createIdentityController({ storage });

      const initialId = session1.identity.id;
      const initialName = session1.identity.name;
      const initialMajor = session1.identity.major;
      const initialDorm = session1.identity.dorm;
      const initialClassYear = session1.identity.classYear;
      const expectedId = studentNumberFromTokenHash(hashDeviceTokenHex(session1.getDeviceToken()));

      expect(initialId).toMatch(/^00\d{8}$/);
      expect(initialId).toBe(expectedId);

      // Reload without edits renders the exact same student number, name, major, hall, and year
      const session2 = createIdentityController({ storage });
      expect(session2.identity.id).toBe(initialId);
      expect(session2.identity.name).toBe(initialName);
      expect(session2.identity.major).toBe(initialMajor);
      expect(session2.identity.dorm).toBe(initialDorm);
      expect(session2.identity.classYear).toBe(initialClassYear);
      expect(session2.renderCardHTML()).toBe(session1.renderCardHTML());

      // Edit name, major, hall, and classYear (plus attempt to spoof `id`)
      const targetMajor = MAJORS.find((m) => m !== initialMajor) ?? 'Aerospace Engineering';
      const targetDorm = DORMS.find((d) => d !== initialDorm) ?? 'Hill Hall';
      const editResult = session2.updateIdentity({
        id: '0099999999',
        name: 'Ana Lucía',
        major: targetMajor,
        dorm: targetDorm,
        classYear: 'Class of 2028',
      });
      expect(editResult.ok).toBe(true);
      expect(session2.identity.id).toBe(initialId);
      expect(session2.identity.name).toBe('Ana Lucía');
      expect(session2.identity.major).toBe(targetMajor);
      expect(session2.identity.dorm).toBe(targetDorm);
      expect(session2.identity.year).toBe('Junior');
      expect(session2.identity.classOf).toBe(2028);
      expect(session2.identity.classYear).toBe('Class of 2028');

      // Reload after edit keeps updated fields and exact same student number
      const session3 = createIdentityController({ storage });
      expect(session3.identity.id).toBe(initialId);
      expect(session3.identity.name).toBe('Ana Lucía');
      expect(session3.identity.major).toBe(targetMajor);
      expect(session3.identity.dorm).toBe(targetDorm);
      expect(session3.identity.classYear).toBe('Class of 2028');
      expect(session3.renderCardHTML()).toContain(targetMajor);
      expect(session3.renderCardHTML()).toContain(targetDorm);
      expect(session3.renderCardHTML()).toContain('Junior · Class of 2028');

      // Retaking photo updates avatarSeed & persists while student number stays unchanged
      const oldAvatar = session3.identity.avatar;
      session3.retakePhoto();
      expect(session3.identity.id).toBe(initialId);
      expect(session3.identity.avatar).not.toBe(oldAvatar);

      // Re-rolling randomizes fields while student number stays tied to the device token hash
      session3.reroll();
      expect(session3.identity.id).toBe(initialId);

      // Even tampering with `id` inside localStorage['folktown.idcard'] cannot change student number
      const rawCard = JSON.parse(storage.getItem(IDCARD_STORAGE_KEY) ?? '{}') as Record<
        string,
        unknown
      >;
      rawCard.id = '0011111111';
      storage.setItem(IDCARD_STORAGE_KEY, JSON.stringify(rawCard));
      const session4 = createIdentityController({ storage });
      expect(session4.identity.id).toBe(initialId);
    });

    it('wires inline card editor form submit and retake photo handlers cleanly', () => {
      const storage = new MemoryStorage();
      const ctrl = createIdentityController({ storage });
      const immutableId = ctrl.identity.id;

      const listeners = new Map<string, (e: Event) => void>();
      const retakeListeners: Array<(e: Event) => void> = [];
      const errorBox = { textContent: '' };
      const fields: Record<string, { value: string }> = {
        name: { value: 'Riley Chen' },
        major: { value: 'Physics' },
        dorm: { value: 'Tarkton Hall' },
        classYear: { value: 'Graduate' },
      };

      const fakeForm = {
        tagName: 'FORM',
        elements: {
          namedItem: (n: string) => fields[n] ?? null,
        },
        querySelector: (sel: string) => {
          if (sel === '[data-idc-error]') return errorBox;
          if (sel === '[data-idc-retake]') {
            return {
              addEventListener: (_type: string, fn: (e: Event) => void) => {
                retakeListeners.push(fn);
              },
            };
          }
          return null;
        },
        addEventListener: (type: string, fn: (e: Event) => void) => {
          listeners.set(type, fn);
        },
      };

      bindCardEditor(fakeForm, ctrl);
      const onSubmit = listeners.get('submit');
      if (!onSubmit) throw new Error('Expected submit listener on form');

      onSubmit({
        preventDefault() {},
        stopPropagation() {},
      } as unknown as Event);

      expect(errorBox.textContent).toBe('');
      expect(ctrl.identity.name).toBe('Riley Chen');
      expect(ctrl.identity.major).toBe('Physics');
      expect(ctrl.identity.dorm).toBe('Tarkton Hall');
      expect(ctrl.identity.classYear).toBe('Graduate');
      expect(ctrl.identity.classOf).toBeNull();
      expect(ctrl.identity.id).toBe(immutableId);

      // Invalid name surfaces problem text and preserves valid card state
      fields.name = { value: 'X' };
      onSubmit({
        preventDefault() {},
        stopPropagation() {},
      } as unknown as Event);
      expect(errorBox.textContent.length).toBeGreaterThan(0);
      expect(ctrl.identity.name).toBe('Riley Chen');

      // Retake button updates photo and clears error message
      const onRetake = retakeListeners[0];
      if (!onRetake) throw new Error('Expected retake click listener');
      onRetake({ stopPropagation() {} } as unknown as Event);
      expect(errorBox.textContent).toBe('');
      expect(ctrl.identity.id).toBe(immutableId);
    });
  });
});
