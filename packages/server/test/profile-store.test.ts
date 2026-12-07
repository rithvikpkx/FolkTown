import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import {
  detectRawPhotoReason,
  hashDeviceToken,
  isTokenHash,
  LATEST_SCHEMA_VERSION,
  MAX_AVATAR_ASSET_BYTES,
  MIGRATIONS,
  openProfileStore,
  ProfileStoreError,
  restoreFrom,
} from '../src/profile-store.ts';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const PROFILE_STORE_SRC = resolve(THIS_DIR, '../src/profile-store.ts');

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'ft-profile-store-'));
  tempDirs.push(dir);
  return dir;
}

function makeRawDeviceToken(seedByte: number): string {
  const bytes = Buffer.alloc(32);
  for (let i = 0; i < 32; i++) {
    bytes[i] = (seedByte * 37 + i * 13 + 7) & 0xff;
  }
  return bytes.toString('base64url');
}

function makeFinishedHeadBundle(seed: number, byteLength = 4096): Uint8Array {
  const out = new Uint8Array(byteLength);
  // Custom compact head asset magic: 'FTHD' + version 1 (not a raw image/camera format)
  out[0] = 0x46; // 'F'
  out[1] = 0x54; // 'T'
  out[2] = 0x48; // 'H'
  out[3] = 0x44; // 'D'
  out[4] = 0x01;
  for (let i = 5; i < byteLength; i++) {
    out[i] = (seed * 31 + i * 17) & 0xff;
  }
  return out;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir !== undefined) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('SQLite ProfileStore (T-0023: V-ID-001, V-ID-003, V-OPS-017, V-OPS-018, V-OPS-019)', () => {
  it('V-ID-001 & V-ID-003: persists full player profile across close/reopen and stores only 64-char SHA-256 hex hashes', () => {
    const dir = makeTempDir();
    const dbPath = join(dir, 'profiles.db');
    const avatarDir = join(dir, 'avatars');

    const rawToken = randomBytes(32).toString('base64url');
    expect(rawToken).toHaveLength(43);

    const tokenHash = hashDeviceToken(rawToken);
    expect(tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(isTokenHash(tokenHash)).toBe(true);
    expect(isTokenHash(rawToken)).toBe(false);

    const recoveryHash = createHash('sha256').update('ABCD-EFGH-JKLM-NPQR').digest('hex');
    const headPayload = makeFinishedHeadBundle(11, 12_288);

    const store1 = openProfileStore({ dbPath, avatarDir });
    const savedAvatar = store1.saveAvatarAsset({
      tokenHash,
      style: 'cartoon',
      payload: headPayload,
      mimeType: 'application/octet-stream',
      now: 1_765_000_100_000,
    });

    const created = store1.upsertProfile({
      tokenHash,
      name: 'Riley',
      tag: '4821',
      studentNumber: '0048210934',
      major: 'Aeronautical and Astronautical Engineering',
      dorm: 'Carry Quad South',
      classYear: 'Class of 2028',
      avatarRef: savedAvatar.contentHash,
      avatarStyle: 'cartoon',
      bodyPreset: 'athletic-b',
      cosmetics: {
        owned: ['jacket-gold', 'visor-black', 'charm-bell'],
        equipped: { torso: 'jacket-gold', head: 'visor-black' },
      },
      loadouts: [
        { slot: 0, primary: 'carbine-m4', sidearm: 'pistol-9', melee: 'hammer', perk: 'fleet' },
        { slot: 1, primary: 'marksman-dmr', sidearm: 'revolver', melee: 'knife', perk: 'focus' },
      ],
      settings: {
        fovHorizontalDeg: 95,
        mouseSensitivity: 1.4,
        invertY: false,
        hideSelfieFaces: true,
      },
      xp: 48_750,
      level: 27,
      stats: {
        matchesPlayed: 84,
        wins: 31,
        eliminations: 612,
        deaths: 405,
        assists: 149,
      },
      questProgress: {
        daily_bell_tower: { progress: 3, target: 3, completed: true },
        weekly_engineering_quad: { progress: 7, target: 10, completed: false },
      },
      bestLastStand: {
        arena: 'engineering_fountain',
        wave: 19,
        score: 28_400,
        durationSec: 942,
      },
      recoveryHash,
      now: 1_765_000_200_000,
    });

    // Reject raw 43-char base64url device tokens on every API surface (V-ID-001)
    expect(() =>
      store1.upsertProfile({
        tokenHash: rawToken,
        name: 'Riley',
        major: 'Computer Science',
        dorm: 'Airhart Hall',
        classYear: 'Class of 2029',
      }),
    ).toThrow(ProfileStoreError);
    expect(() => store1.getProfile(rawToken)).toThrow(ProfileStoreError);
    expect(() =>
      store1.saveAvatarAsset({
        tokenHash: rawToken,
        style: 'selfie',
        payload: headPayload,
      }),
    ).toThrow(ProfileStoreError);
    expect(() => store1.deletePlayerData(rawToken)).toThrow(ProfileStoreError);
    expect(() =>
      store1.banDevice({
        tokenHash: rawToken,
        reason: 'raw token test',
      }),
    ).toThrow(ProfileStoreError);

    // Student number is immutable once assigned (V-ID-007)
    expect(() =>
      store1.upsertProfile({
        tokenHash,
        name: 'Riley',
        studentNumber: '0099999999',
        major: 'Computer Science',
        dorm: 'Airhart Hall',
        classYear: 'Class of 2028',
      }),
    ).toThrow(/studentNumber cannot be changed/);

    store1.close();

    // Simulate container restart by opening a fresh ProfileStore against the same SQLite file
    const store2 = openProfileStore({ dbPath, avatarDir });
    try {
      const loaded = store2.getProfile(tokenHash);
      expect(loaded).not.toBeNull();
      expect(loaded).toEqual(created);

      const loadedAvatar = store2.getAvatarAsset(savedAvatar.contentHash);
      if (loadedAvatar === null) {
        throw new Error('Expected avatar asset after restart');
      }
      expect(loadedAvatar.style).toBe('cartoon');
      expect(loadedAvatar.byteLength).toBe(headPayload.byteLength);
      expect(Buffer.from(loadedAvatar.payload)).toEqual(Buffer.from(headPayload));
    } finally {
      store2.close();
    }

    // Inspect raw SQLite rows and raw file bytes to verify zero raw device tokens exist (V-ID-001)
    const rawDb = new DatabaseSync(dbPath, { readOnly: true });
    try {
      const profileHashes = rawDb.prepare('SELECT token_hash FROM profiles').all() as Array<{
        token_hash: string;
      }>;
      expect(profileHashes).toHaveLength(1);
      for (const row of profileHashes) {
        expect(row.token_hash).toMatch(/^[0-9a-f]{64}$/);
        expect(row.token_hash).not.toBe(rawToken);
      }
    } finally {
      rawDb.close();
    }

    const dbBinaryText = readFileSync(dbPath).toString('latin1');
    expect(dbBinaryText).not.toContain(rawToken);
    expect(dbBinaryText).toContain(tokenHash);
  });

  it('V-OPS-017: upgrades both an empty database and a populated v1 fixture database to latest schema with zero data loss', () => {
    const dir = makeTempDir();

    // 1. Empty database upgrade -> LATEST_SCHEMA_VERSION
    const emptyDbPath = join(dir, 'empty.db');
    const emptyStore = openProfileStore({ dbPath: emptyDbPath });
    expect(emptyStore.schemaVersion()).toBe(LATEST_SCHEMA_VERSION);
    expect(emptyStore.appliedMigrations().map((m) => m.version)).toEqual(
      MIGRATIONS.map((m) => m.version),
    );
    emptyStore.close();

    // 2. Populated v1 fixture database upgraded to v2 (LATEST_SCHEMA_VERSION) with zero data loss
    const v1DbPath = join(dir, 'fixture-v1.db');
    const tokenA = hashDeviceToken(makeRawDeviceToken(1));
    const tokenB = hashDeviceToken(makeRawDeviceToken(2));

    const v1Store = openProfileStore({
      dbPath: v1DbPath,
      maxMigrationVersion: 1,
    });
    expect(v1Store.schemaVersion()).toBe(1);

    const v1ProfileA = v1Store.upsertProfile({
      tokenHash: tokenA,
      name: 'Morgan',
      tag: '1042',
      studentNumber: '0010428877',
      major: 'Mechanical Engineering',
      dorm: 'Harris Hall',
      classYear: 'Class of 2027',
      avatarRef: 'preset-pilot',
      avatarStyle: 'preset',
      bodyPreset: 'tall-a',
      cosmetics: { owned: ['hat-knit'], equipped: { head: 'hat-knit' } },
      loadouts: [{ slot: 0, primary: 'smg-9' }],
      settings: { fovHorizontalDeg: 90 },
      xp: 12_300,
      level: 11,
      stats: { wins: 9, eliminations: 140 },
      now: 1_760_000_000_000,
    });

    const v1ProfileB = v1Store.upsertProfile({
      tokenHash: tokenB,
      name: 'Jordan',
      tag: '7731',
      studentNumber: '0077310012',
      major: 'Physics',
      dorm: 'Hawk Hall',
      classYear: 'Graduate',
      xp: 900,
      level: 3,
      stats: { wins: 1, eliminations: 14 },
      now: 1_760_000_500_000,
    });
    v1Store.close();

    // Reopen without maxMigrationVersion -> runs forward migration v1 -> v2
    const upgraded = openProfileStore({ dbPath: v1DbPath });
    try {
      expect(upgraded.schemaVersion()).toBe(LATEST_SCHEMA_VERSION);
      expect(upgraded.appliedMigrations().map((m) => m.version)).toEqual([1, 2]);

      const afterA = upgraded.getProfile(tokenA);
      const afterB = upgraded.getProfile(tokenB);
      expect(afterA).toEqual({
        ...v1ProfileA,
        questProgress: {},
        bestLastStand: {},
        recoveryHash: null,
      });
      expect(afterB).toEqual({
        ...v1ProfileB,
        questProgress: {},
        bestLastStand: {},
        recoveryHash: null,
      });

      if (afterA === null) {
        throw new Error('Expected migrated profile A');
      }
      // Verify newly added v2 columns and tables work seamlessly after upgrade
      const updatedA = upgraded.upsertProfile({
        tokenHash: tokenA,
        name: afterA.name,
        major: afterA.major,
        dorm: afterA.dorm,
        classYear: afterA.classYear,
        questProgress: { tour_campus: { completed: true } },
        bestLastStand: { wave: 12 },
        now: 1_760_001_000_000,
      });
      expect(updatedA.questProgress).toEqual({ tour_campus: { completed: true } });
      expect(updatedA.bestLastStand).toEqual({ wave: 12 });
      expect(updatedA.xp).toBe(12_300);
      expect(updatedA.studentNumber).toBe('0010428877');
    } finally {
      upgraded.close();
    }
  });

  it('V-OPS-017: performs an online backupTo + restoreFrom drill into a clean directory with full data and avatar fidelity', async () => {
    const dir = makeTempDir();
    const liveDir = join(dir, 'live');
    const backupDir = join(dir, 'backup');
    const restoredDir = join(dir, 'restored');

    const token1 = hashDeviceToken(makeRawDeviceToken(10));
    const token2 = hashDeviceToken(makeRawDeviceToken(20));
    const bannedToken = hashDeviceToken(makeRawDeviceToken(30));

    const liveStore = openProfileStore({
      dbPath: join(liveDir, 'profiles.db'),
      avatarDir: join(liveDir, 'avatars'),
    });

    const avatar1 = liveStore.saveAvatarAsset({
      tokenHash: token1,
      style: 'selfie',
      payload: makeFinishedHeadBundle(77, 24_576),
      now: 1_765_100_000_000,
    });

    const profile1 = liveStore.upsertProfile({
      tokenHash: token1,
      name: 'Casey',
      major: 'Electrical Engineering',
      dorm: 'Carry Quad East',
      classYear: 'Class of 2029',
      avatarRef: avatar1.contentHash,
      avatarStyle: 'selfie',
      xp: 5400,
      level: 8,
      stats: { eliminations: 88 },
      now: 1_765_100_001_000,
    });

    const profile2 = liveStore.upsertProfile({
      tokenHash: token2,
      name: 'Taylor',
      major: 'Chemistry',
      dorm: 'Carry Quad West',
      classYear: 'Class of 2030',
      xp: 1800,
      level: 4,
      now: 1_765_100_002_000,
    });

    const report = liveStore.fileReport({
      reporterTokenHash: token1,
      targetTokenHash: bannedToken,
      kind: 'behavior',
      reason: 'Griefing spawn exit',
      now: 1_765_100_003_000,
    });
    liveStore.banDevice({
      tokenHash: bannedToken,
      reason: 'Confirmed abuse',
      now: 1_765_100_004_000,
    });

    const drillStartMs = performance.now();
    const backupDbPath = join(backupDir, 'nightly-profiles.db');
    const backupResult = await liveStore.backupTo(backupDbPath);
    expect(backupResult.pageCount).toBeGreaterThan(0);
    expect(backupResult.avatarFilesCopied).toBe(1);

    // Mutate live store AFTER backup to verify point-in-time snapshot isolation
    liveStore.upsertProfile({
      tokenHash: token2,
      name: 'Taylor',
      major: 'Mathematics',
      dorm: 'Carry Quad West',
      classYear: 'Class of 2030',
      xp: 99_999,
      level: 50,
      now: 1_765_100_999_000,
    });
    liveStore.close();

    const restoredDbPath = join(restoredDir, 'profiles.db');
    const restoredStore = restoreFrom(backupDbPath, restoredDbPath);
    const drillElapsedMs = performance.now() - drillStartMs;

    try {
      // Restore drill completes in milliseconds (<< 30 minutes = 1,800,000 ms, V-OPS-017)
      expect(drillElapsedMs).toBeLessThan(30 * 60 * 1000);
      expect(restoredStore.getProfile(token1)).toEqual(profile1);
      expect(restoredStore.getProfile(token2)).toEqual(profile2);

      const restoredAvatar = restoredStore.getAvatarAsset(avatar1.contentHash);
      if (restoredAvatar === null) {
        throw new Error('Expected restored avatar asset');
      }
      expect(restoredAvatar.byteLength).toBe(24_576);
      expect(Buffer.from(restoredAvatar.payload)).toEqual(
        Buffer.from(makeFinishedHeadBundle(77, 24_576)),
      );

      expect(restoredStore.listReports()).toEqual([report]);
      expect(restoredStore.isDeviceBanned(bannedToken, 1_765_100_005_000)).toBe(true);
    } finally {
      restoredStore.close();
    }
  });

  it('V-OPS-018 & V-NET-036: rejects raw camera photos and >150 KB payloads, deletes all player rows/files on deletePlayerData, and keeps zero age/birth-date fields', () => {
    const dir = makeTempDir();
    const dbPath = join(dir, 'privacy.db');
    const avatarDir = join(dir, 'avatars');
    const store = openProfileStore({ dbPath, avatarDir });

    const playerHash = hashDeviceToken(makeRawDeviceToken(41));
    const otherHash = hashDeviceToken(makeRawDeviceToken(42));
    const bannedSelfDeleteHash = hashDeviceToken(makeRawDeviceToken(43));

    try {
      // 1. Reject oversized (> 150 KB) and empty payloads
      const maxAllowed = makeFinishedHeadBundle(3, MAX_AVATAR_ASSET_BYTES);
      const savedMax = store.saveAvatarAsset({
        tokenHash: playerHash,
        style: 'selfie',
        payload: maxAllowed,
      });
      expect(savedMax.byteLength).toBe(MAX_AVATAR_ASSET_BYTES);

      const oversized = makeFinishedHeadBundle(4, MAX_AVATAR_ASSET_BYTES + 1);
      expect(() =>
        store.saveAvatarAsset({
          tokenHash: playerHash,
          style: 'selfie',
          payload: oversized,
        }),
      ).toThrow(/exceeds 153600 B cap/);

      expect(() =>
        store.saveAvatarAsset({
          tokenHash: playerHash,
          style: 'cartoon',
          payload: new Uint8Array(0),
        }),
      ).toThrow(/must not be empty/);

      // 2. Reject raw camera frames & unprocessed photo formats by MIME type AND magic bytes
      const rawJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
      const rawPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
      const rawWebp = new TextEncoder().encode('RIFF\x24\x00\x00\x00WEBPVP8 ');
      const rawHeic = new TextEncoder().encode('\x00\x00\x00\x18ftypheic\x00\x00\x00\x00');
      const rawMp4Frame = new TextEncoder().encode('\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00');
      const embeddedExif = new Uint8Array(64);
      embeddedExif.set([0x46, 0x54, 0x48, 0x44], 0);
      embeddedExif.set([0x45, 0x78, 0x69, 0x66, 0x00, 0x00], 16); // 'Exif\0\0'

      for (const badPayload of [rawJpeg, rawPng, rawWebp, rawHeic, rawMp4Frame, embeddedExif]) {
        expect(detectRawPhotoReason(badPayload)).not.toBeNull();
        expect(() =>
          store.saveAvatarAsset({
            tokenHash: playerHash,
            style: 'selfie',
            payload: badPayload,
          }),
        ).toThrow(ProfileStoreError);
      }

      for (const badMime of [
        'image/jpeg',
        'image/png',
        'image/heic',
        'video/webm',
        'multipart/form-data',
      ]) {
        expect(() =>
          store.saveAvatarAsset({
            tokenHash: playerHash,
            style: 'cartoon',
            payload: makeFinishedHeadBundle(9, 1024),
            mimeType: badMime,
          }),
        ).toThrow(/not permitted/);
      }

      // 3. Replace avatar -> old unreferenced file is cleaned up, latest head file exists on disk
      const finalHead = store.saveAvatarAsset({
        tokenHash: playerHash,
        style: 'cartoon',
        payload: makeFinishedHeadBundle(55, 8192),
      });
      expect(existsSync(join(avatarDir, savedMax.fileName))).toBe(false);
      expect(existsSync(join(avatarDir, finalHead.fileName))).toBe(true);

      store.upsertProfile({
        tokenHash: playerHash,
        name: 'Avery',
        major: 'Industrial Design',
        dorm: 'Airhart Hall',
        classYear: 'Class of 2028',
        avatarRef: finalHead.contentHash,
        avatarStyle: 'cartoon',
        settings: { hideSelfieFaces: false },
      });
      store.fileReport({
        reporterTokenHash: playerHash,
        targetTokenHash: otherHash,
        kind: 'name',
        reason: 'Test report from player',
      });

      // Call delete-my-data (V-OPS-018) and confirm rows and files on disk are completely gone
      const deleted = store.deletePlayerData(playerHash);
      expect(deleted).toEqual({
        deletedProfile: true,
        deletedAvatarCount: 1,
        deletedAvatarFiles: 1,
        deletedReportsFiled: 1,
      });
      expect(store.getProfile(playerHash)).toBeNull();
      expect(store.getAvatarAsset(finalHead.contentHash)).toBeNull();
      expect(existsSync(join(avatarDir, finalHead.fileName))).toBe(false);
      expect(readdirSync(avatarDir)).toEqual([]);
      expect(store.listReports()).toEqual([]);

      // Ensure a banned user cannot unban themselves via deletePlayerData
      store.upsertProfile({
        tokenHash: bannedSelfDeleteHash,
        name: 'Quinn',
        major: 'History',
        dorm: 'Harris Hall',
        classYear: 'Class of 2029',
      });
      store.banDevice({
        tokenHash: bannedSelfDeleteHash,
        reason: 'Severe harassment',
        now: 1_765_200_000_000,
      });
      store.deletePlayerData(bannedSelfDeleteHash);
      expect(store.getProfile(bannedSelfDeleteHash)).toBeNull();
      expect(store.isDeviceBanned(bannedSelfDeleteHash, 1_765_200_001_000)).toBe(true);

      // 4. Schema & source scan: zero age / birth-date / birthday / dob columns or fields (V-OPS-018)
      const rawDb = new DatabaseSync(dbPath, { readOnly: true });
      try {
        const tables = rawDb
          .prepare("SELECT name, sql FROM sqlite_master WHERE type = 'table'")
          .all() as Array<{ name: string; sql: string | null }>;
        expect(tables.length).toBeGreaterThanOrEqual(4);
        const forbiddenFieldPattern = /\b(age|birth|birthdate|birth_date|birthday|dob|age_gate)\b/i;
        for (const table of tables) {
          expect(table.name).not.toMatch(forbiddenFieldPattern);
          expect(table.sql ?? '').not.toMatch(forbiddenFieldPattern);
          if (!table.name.startsWith('sqlite_')) {
            const cols = rawDb.prepare(`PRAGMA table_info(${table.name})`).all() as Array<{
              name: string;
            }>;
            for (const col of cols) {
              expect(col.name).not.toMatch(forbiddenFieldPattern);
            }
          }
        }

        const storeSrc = readFileSync(PROFILE_STORE_SRC, 'utf8');
        expect(storeSrc).not.toMatch(forbiddenFieldPattern);
      } finally {
        rawDb.close();
      }
    } finally {
      store.close();
    }
  });

  it('V-OPS-019: enforces checkName profanity/length rules on upsertProfile and manages reports and expiring/permanent bans', () => {
    const dir = makeTempDir();
    const store = openProfileStore({ dbPath: join(dir, 'moderation.db') });

    const reporter = hashDeviceToken(makeRawDeviceToken(61));
    const offender = hashDeviceToken(makeRawDeviceToken(62));

    try {
      // Rejects 1-char, 17-char, and profane lookalike names via shared checkName
      expect(() =>
        store.upsertProfile({
          tokenHash: offender,
          name: 'A',
          major: 'Biology',
          dorm: 'Hawk Hall',
          classYear: 'Class of 2028',
        }),
      ).toThrow(/too-short/);

      expect(() =>
        store.upsertProfile({
          tokenHash: offender,
          name: 'SeventeenCharName',
          major: 'Biology',
          dorm: 'Hawk Hall',
          classYear: 'Class of 2028',
        }),
      ).toThrow(/too-long/);

      expect(() =>
        store.upsertProfile({
          tokenHash: offender,
          name: '5h1tHead',
          major: 'Biology',
          dorm: 'Hawk Hall',
          classYear: 'Class of 2028',
        }),
      ).toThrow(/blocked/);

      // Report workflow + temporary and permanent ban lifecycle
      const r1 = store.fileReport({
        reporterTokenHash: reporter,
        targetTokenHash: offender,
        kind: 'avatar',
        reason: 'Inappropriate custom avatar',
        now: 1000,
      });
      expect(r1.status).toBe('open');
      expect(store.listReports({ status: 'open', targetTokenHash: offender })).toHaveLength(1);

      store.banDevice({
        tokenHash: offender,
        reason: '24h suspension',
        now: 2000,
        expiresAt: 5000,
      });
      expect(store.isDeviceBanned(offender, 3000)).toBe(true);
      expect(store.isDeviceBanned(offender, 5000)).toBe(false);

      expect(store.resolveReport(r1.id, 'resolved')).toBe(true);
      expect(store.listReports({ status: 'open' })).toHaveLength(0);
      expect(store.listReports({ status: 'resolved' })[0]?.id).toBe(r1.id);

      expect(store.unbanDevice(offender)).toBe(true);
      expect(store.isDeviceBanned(offender, 3000)).toBe(false);
    } finally {
      store.close();
    }
  });
});
