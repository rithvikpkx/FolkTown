/**
 * SQLite player profile, finished-avatar, privacy and moderation store (`V-ID-001`, `V-ID-003`,
 * `V-OPS-017`, `V-OPS-018`, `V-OPS-019`, `V-NET-036`).
 *
 * Key invariants:
 * - Every player record is keyed strictly by a 64-character lowercase SHA-256 hex digest of the
 *   client's 43-character device token; raw device tokens are rejected before touching SQLite.
 * - Schema changes apply atomically through numbered forward migrations recorded in
 *   `schema_migrations`.
 * - Only finished compact head assets (`<= 150 KB`, tagged `'selfie'` or `'cartoon'`) are accepted;
 *   raw camera frames and photo image formats (JPEG/PNG/HEIC/WebP/BMP/TIFF/GIF/EXIF/MP4) are
 *   refused on both MIME type and binary magic headers.
 * - `deletePlayerData` immediately removes the player's profile, stored head assets on disk and
 *   reports they filed, while keeping any active moderation ban hash intact.
 */
import { createHash } from 'node:crypto';
import {
  closeSync,
  copyFileSync,
  existsSync,
  fsyncSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { backup, DatabaseSync } from 'node:sqlite';
import { checkName } from '@folktown/shared/net';

/** Latest SQLite schema version applied by `openProfileStore`. */
export const LATEST_SCHEMA_VERSION = 2;

/** Hard cap on uploaded finished avatar head payloads (`150 KB`, `V-NET-036` / `V-OPS-018`). */
export const MAX_AVATAR_ASSET_BYTES = 150 * 1024;

/** Maximum serialized UTF-8 byte length for any JSON profile column. */
const MAX_JSON_COLUMN_BYTES = 64 * 1024;

/** Maximum length for short text fields (`major`, `dorm`, `classYear`, `bodyPreset`, `reason`). */
const MAX_FIELD_CHARS = 160;

const TOKEN_HASH_RE = /^[0-9a-f]{64}$/;
const RAW_DEVICE_TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;
const TAG_RE = /^\d{4}$/;
const STUDENT_NUMBER_RE = /^00\d{8}$/;
const SAFE_PRESET_ID_RE = /^[a-z0-9_-]{1,64}$/;
const CONTROL_CHAR_RE = /\p{Cc}/u;

export type AvatarStyle = 'selfie' | 'cartoon' | 'preset';
export type UploadedAvatarStyle = 'selfie' | 'cartoon';
export type ReportKind = 'name' | 'avatar' | 'behavior';
export type ReportStatus = 'open' | 'resolved' | 'dismissed';

export interface PlayerCosmetics {
  readonly owned: readonly string[];
  readonly equipped: Readonly<Record<string, string>>;
}

export interface PlayerProfile {
  readonly tokenHash: string;
  readonly name: string;
  readonly tag: string;
  readonly studentNumber: string;
  readonly major: string;
  readonly dorm: string;
  readonly classYear: string;
  readonly avatarRef: string | null;
  readonly avatarStyle: AvatarStyle | null;
  readonly bodyPreset: string;
  readonly cosmetics: PlayerCosmetics;
  readonly loadouts: readonly Record<string, unknown>[];
  readonly settings: Readonly<Record<string, unknown>>;
  readonly xp: number;
  readonly level: number;
  readonly stats: Readonly<Record<string, unknown>>;
  readonly questProgress: Readonly<Record<string, unknown>>;
  readonly bestLastStand: Readonly<Record<string, unknown>>;
  readonly recoveryHash: string | null;
  readonly createdAt: number;
  readonly updatedAt: number;
}

export interface UpsertProfileInput {
  readonly tokenHash: string;
  readonly name: string;
  readonly tag?: string;
  readonly studentNumber?: string;
  readonly major: string;
  readonly dorm: string;
  readonly classYear: string;
  readonly avatarRef?: string | null;
  readonly avatarStyle?: AvatarStyle | null;
  readonly bodyPreset?: string;
  readonly cosmetics?: PlayerCosmetics;
  readonly loadouts?: readonly Record<string, unknown>[];
  readonly settings?: Readonly<Record<string, unknown>>;
  readonly xp?: number;
  readonly level?: number;
  readonly stats?: Readonly<Record<string, unknown>>;
  readonly questProgress?: Readonly<Record<string, unknown>>;
  readonly bestLastStand?: Readonly<Record<string, unknown>>;
  readonly recoveryHash?: string | null;
  readonly now?: number;
}

export interface SaveAvatarInput {
  readonly tokenHash: string;
  readonly style: UploadedAvatarStyle;
  readonly payload: Uint8Array;
  readonly mimeType?: string;
  readonly now?: number;
}

export interface SavedAvatarMeta {
  readonly contentHash: string;
  readonly tokenHash: string;
  readonly style: UploadedAvatarStyle;
  readonly byteLength: number;
  readonly fileName: string;
  readonly createdAt: number;
}

export interface AvatarAsset extends SavedAvatarMeta {
  readonly payload: Uint8Array;
}

export interface DeletePlayerResult {
  readonly deletedProfile: boolean;
  readonly deletedAvatarCount: number;
  readonly deletedAvatarFiles: number;
  readonly deletedReportsFiled: number;
}

export interface FileReportInput {
  readonly reporterTokenHash: string;
  readonly targetTokenHash: string;
  readonly kind: ReportKind;
  readonly reason?: string;
  readonly now?: number;
}

export interface PlayerReport {
  readonly id: number;
  readonly reporterTokenHash: string;
  readonly targetTokenHash: string;
  readonly kind: ReportKind;
  readonly reason: string;
  readonly status: ReportStatus;
  readonly createdAt: number;
}

export interface ListReportsFilter {
  readonly status?: ReportStatus;
  readonly targetTokenHash?: string;
}

export interface BanDeviceInput {
  readonly tokenHash: string;
  readonly reason?: string;
  readonly expiresAt?: number | null;
  readonly now?: number;
}

export interface DeviceBan {
  readonly tokenHash: string;
  readonly reason: string;
  readonly createdAt: number;
  readonly expiresAt: number | null;
}

export interface MigrationRecord {
  readonly version: number;
  readonly appliedAt: string;
}

export interface MigrationSpec {
  readonly version: number;
  readonly description: string;
  readonly sql: string;
}

export interface ProfileStoreOptions {
  readonly dbPath: string;
  readonly avatarDir?: string;
  /** Optional ceiling for migration tests constructing historical schema fixtures. */
  readonly maxMigrationVersion?: number;
}

export interface BackupStoreOptions {
  readonly destAvatarDir?: string;
}

export interface BackupStoreResult {
  readonly pageCount: number;
  readonly avatarFilesCopied: number;
}

export interface RestoreStoreOptions {
  readonly backupAvatarDir?: string;
  readonly targetAvatarDir?: string;
}

export interface ProfileStore {
  readonly dbPath: string;
  readonly avatarDir: string;
  schemaVersion(): number;
  appliedMigrations(): MigrationRecord[];
  upsertProfile(input: UpsertProfileInput): PlayerProfile;
  getProfile(tokenHash: string): PlayerProfile | null;
  saveAvatarAsset(input: SaveAvatarInput): SavedAvatarMeta;
  getAvatarAsset(contentHash: string): AvatarAsset | null;
  deletePlayerData(tokenHash: string): DeletePlayerResult;
  fileReport(input: FileReportInput): PlayerReport;
  listReports(filter?: ListReportsFilter): PlayerReport[];
  resolveReport(reportId: number, status: 'resolved' | 'dismissed'): boolean;
  banDevice(input: BanDeviceInput): DeviceBan;
  unbanDevice(tokenHash: string): boolean;
  isDeviceBanned(tokenHash: string, now?: number): boolean;
  getDeviceBan(tokenHash: string, now?: number): DeviceBan | null;
  backupTo(destFile: string, options?: BackupStoreOptions): Promise<BackupStoreResult>;
  close(): void;
}

/** Validation or storage error thrown by `ProfileStore`. Never quotes raw secrets. */
export class ProfileStoreError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'ProfileStoreError';
    this.code = code;
  }
}

/** Ordered forward schema migrations (`v1` -> `LATEST_SCHEMA_VERSION`). */
export const MIGRATIONS: readonly MigrationSpec[] = [
  {
    version: 1,
    description: 'Initial profiles table keyed by SHA-256 token_hash',
    sql: `
      CREATE TABLE profiles (
        token_hash TEXT PRIMARY KEY CHECK (
          length(token_hash) = 64 AND token_hash GLOB '[0-9a-f]*'
        ),
        name TEXT NOT NULL,
        tag TEXT NOT NULL CHECK (
          length(tag) = 4 AND tag GLOB '[0-9][0-9][0-9][0-9]'
        ),
        student_number TEXT NOT NULL CHECK (
          length(student_number) = 10
          AND student_number GLOB '00[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'
        ),
        major TEXT NOT NULL,
        dorm TEXT NOT NULL,
        class_year TEXT NOT NULL,
        avatar_ref TEXT,
        avatar_style TEXT CHECK (
          avatar_style IS NULL OR avatar_style IN ('selfie', 'cartoon', 'preset')
        ),
        body_preset TEXT NOT NULL DEFAULT 'standard',
        cosmetics_json TEXT NOT NULL DEFAULT '{"owned":[],"equipped":{}}',
        loadouts_json TEXT NOT NULL DEFAULT '[]',
        settings_json TEXT NOT NULL DEFAULT '{}',
        xp INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0),
        level INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
        stats_json TEXT NOT NULL DEFAULT '{}',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      ) STRICT;
    `,
  },
  {
    version: 2,
    description: 'Quest/Last-Stand columns, recovery hash, avatar asset blobs, reports and bans',
    sql: `
      ALTER TABLE profiles ADD COLUMN quest_progress_json TEXT NOT NULL DEFAULT '{}';
      ALTER TABLE profiles ADD COLUMN best_last_stand_json TEXT NOT NULL DEFAULT '{}';
      ALTER TABLE profiles ADD COLUMN recovery_hash TEXT CHECK (
        recovery_hash IS NULL OR (length(recovery_hash) = 64 AND recovery_hash GLOB '[0-9a-f]*')
      );

      CREATE TABLE avatar_blobs (
        content_hash TEXT PRIMARY KEY CHECK (
          length(content_hash) = 64 AND content_hash GLOB '[0-9a-f]*'
        ),
        token_hash TEXT NOT NULL CHECK (
          length(token_hash) = 64 AND token_hash GLOB '[0-9a-f]*'
        ),
        style TEXT NOT NULL CHECK (style IN ('selfie', 'cartoon')),
        byte_length INTEGER NOT NULL CHECK (byte_length > 0 AND byte_length <= 153600),
        file_name TEXT NOT NULL,
        created_at INTEGER NOT NULL
      ) STRICT;

      CREATE INDEX idx_avatar_blobs_token_hash ON avatar_blobs(token_hash);

      CREATE TABLE reports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reporter_token_hash TEXT NOT NULL CHECK (
          length(reporter_token_hash) = 64 AND reporter_token_hash GLOB '[0-9a-f]*'
        ),
        target_token_hash TEXT NOT NULL CHECK (
          length(target_token_hash) = 64 AND target_token_hash GLOB '[0-9a-f]*'
        ),
        kind TEXT NOT NULL CHECK (kind IN ('name', 'avatar', 'behavior')),
        reason TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
        created_at INTEGER NOT NULL
      ) STRICT;

      CREATE INDEX idx_reports_target ON reports(target_token_hash);

      CREATE TABLE bans (
        token_hash TEXT PRIMARY KEY CHECK (
          length(token_hash) = 64 AND token_hash GLOB '[0-9a-f]*'
        ),
        reason TEXT NOT NULL DEFAULT '',
        created_at INTEGER NOT NULL,
        expires_at INTEGER
      ) STRICT;
    `,
  },
];

/** True iff `value` is a 64-character lowercase SHA-256 hex digest (`V-ID-001`). */
export function isTokenHash(value: unknown): value is string {
  return typeof value === 'string' && TOKEN_HASH_RE.test(value);
}

/**
 * Hashes a raw 43-character base64url device token (`folktown.device`) into the 64-character
 * lowercase SHA-256 hex digest keyed in SQLite (`V-ID-001`).
 */
export function hashDeviceToken(rawDeviceToken: string): string {
  if (typeof rawDeviceToken !== 'string' || !RAW_DEVICE_TOKEN_RE.test(rawDeviceToken)) {
    throw new ProfileStoreError(
      'INVALID_DEVICE_TOKEN',
      'Device token must be a 43-character unpadded base64url string',
    );
  }
  return createHash('sha256').update(rawDeviceToken, 'utf8').digest('hex');
}

function assertTokenHash(value: unknown, label = 'tokenHash'): string {
  if (!isTokenHash(value)) {
    const rawHint =
      typeof value === 'string' && RAW_DEVICE_TOKEN_RE.test(value)
        ? ' (raw 43-character device tokens must be SHA-256 hashed before storage)'
        : '';
    throw new ProfileStoreError(
      'INVALID_TOKEN_HASH',
      `${label} must be a 64-character lowercase SHA-256 hex string${rawHint}`,
    );
  }
  return value;
}

function deriveTagFromHash(tokenHash: string): string {
  const n = Number.parseInt(tokenHash.slice(0, 8), 16) % 10_000;
  return String(n).padStart(4, '0');
}

function deriveStudentNumberFromHash(tokenHash: string): string {
  const n = Number.parseInt(tokenHash.slice(8, 16), 16) % 100_000_000;
  return `00${String(n).padStart(8, '0')}`;
}

function cleanShortField(value: unknown, label: string, allowEmpty = false): string {
  if (typeof value !== 'string') {
    throw new ProfileStoreError('INVALID_FIELD', `${label} must be a string`);
  }
  const trimmed = value.normalize('NFKC').trim();
  if (!allowEmpty && trimmed.length === 0) {
    throw new ProfileStoreError('INVALID_FIELD', `${label} must not be empty`);
  }
  if (trimmed.length > MAX_FIELD_CHARS || CONTROL_CHAR_RE.test(trimmed)) {
    throw new ProfileStoreError(
      'INVALID_FIELD',
      `${label} exceeds ${MAX_FIELD_CHARS} characters or contains control characters`,
    );
  }
  return trimmed;
}

function cleanTimestamp(value: number | undefined, fallback: number): number {
  const ts = value ?? fallback;
  if (!Number.isInteger(ts) || ts < 0 || ts > Number.MAX_SAFE_INTEGER) {
    throw new ProfileStoreError('INVALID_TIMESTAMP', 'Timestamp must be a non-negative integer');
  }
  return ts;
}

function cleanNonNegativeInt(value: number | undefined, fallback: number, label: string): number {
  const n = value ?? fallback;
  if (!Number.isInteger(n) || n < 0 || n > Number.MAX_SAFE_INTEGER) {
    throw new ProfileStoreError('INVALID_INT', `${label} must be a non-negative integer`);
  }
  return n;
}

function serializeBoundedJson(value: unknown, label: string): string {
  const text = JSON.stringify(value);
  if (Buffer.byteLength(text, 'utf8') > MAX_JSON_COLUMN_BYTES) {
    throw new ProfileStoreError(
      'JSON_TOO_LARGE',
      `${label} exceeds ${MAX_JSON_COLUMN_BYTES} bytes`,
    );
  }
  return text;
}

function cleanCosmetics(input: PlayerCosmetics | undefined): PlayerCosmetics {
  if (input === undefined) {
    return { owned: [], equipped: {} };
  }
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new ProfileStoreError('INVALID_FIELD', 'cosmetics must be an object');
  }
  if (!Array.isArray(input.owned) || !input.owned.every((id) => typeof id === 'string')) {
    throw new ProfileStoreError('INVALID_FIELD', 'cosmetics.owned must be a string array');
  }
  if (
    typeof input.equipped !== 'object' ||
    input.equipped === null ||
    Array.isArray(input.equipped)
  ) {
    throw new ProfileStoreError('INVALID_FIELD', 'cosmetics.equipped must be a string map');
  }
  const equipped: Record<string, string> = {};
  for (const [slot, item] of Object.entries(input.equipped)) {
    if (typeof item !== 'string') {
      throw new ProfileStoreError('INVALID_FIELD', `cosmetics.equipped.${slot} must be a string`);
    }
    equipped[slot] = item;
  }
  return { owned: [...input.owned], equipped };
}

function cleanRecordObject(
  value: Readonly<Record<string, unknown>> | undefined,
  label: string,
): Record<string, unknown> {
  if (value === undefined) return {};
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new ProfileStoreError('INVALID_FIELD', `${label} must be a plain object`);
  }
  return { ...value };
}

function cleanLoadouts(
  value: readonly Record<string, unknown>[] | undefined,
): Record<string, unknown>[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    throw new ProfileStoreError('INVALID_FIELD', 'loadouts must be an array');
  }
  return value.map((item, idx) => {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      throw new ProfileStoreError('INVALID_FIELD', `loadouts[${idx}] must be an object`);
    }
    return { ...item };
  });
}

const RAW_CAMERA_MIME_PREFIXES = ['image/', 'video/', 'multipart/'];
const ISO_BMFF_CAMERA_BRANDS = new Set([
  'heic',
  'heix',
  'hevc',
  'hevx',
  'mif1',
  'msf1',
  'avif',
  'avis',
  'mp41',
  'mp42',
  'isom',
  'iso2',
  'qt  ',
  'M4V ',
  '3gp4',
]);

function asciiSlice(bytes: Uint8Array, start: number, end: number): string {
  let out = '';
  const limit = Math.min(bytes.byteLength, end);
  for (let i = start; i < limit; i++) {
    out += String.fromCharCode(bytes[i] ?? 0);
  }
  return out;
}

function containsAsciiSequence(bytes: Uint8Array, needle: string, maxScanBytes: number): boolean {
  const limit = Math.min(bytes.byteLength, maxScanBytes) - needle.length;
  for (let i = 0; i <= limit; i++) {
    let match = true;
    for (let j = 0; j < needle.length; j++) {
      if (bytes[i + j] !== needle.charCodeAt(j)) {
        match = false;
        break;
      }
    }
    if (match) return true;
  }
  return false;
}

/**
 * Returns a human-readable rejection reason if `payload` or `mimeType` looks like a raw camera
 * frame or unprocessed photo upload (`V-OPS-018`, `V-NET-036`), or `null` when clean.
 */
export function detectRawPhotoReason(payload: Uint8Array, mimeType?: string): string | null {
  if (mimeType !== undefined) {
    const normalized = mimeType.trim().toLowerCase();
    for (const prefix of RAW_CAMERA_MIME_PREFIXES) {
      if (normalized.startsWith(prefix)) {
        return `raw media MIME type '${normalized}' is not permitted`;
      }
    }
  }
  const len = payload.byteLength;
  if (len >= 3 && payload[0] === 0xff && payload[1] === 0xd8 && payload[2] === 0xff) {
    return 'raw JPEG photo stream is not permitted';
  }
  if (
    len >= 8 &&
    payload[0] === 0x89 &&
    payload[1] === 0x50 &&
    payload[2] === 0x4e &&
    payload[3] === 0x47 &&
    payload[4] === 0x0d &&
    payload[5] === 0x0a &&
    payload[6] === 0x1a &&
    payload[7] === 0x0a
  ) {
    return 'raw PNG image is not permitted';
  }
  if (len >= 6) {
    const head6 = asciiSlice(payload, 0, 6);
    if (head6 === 'GIF87a' || head6 === 'GIF89a') {
      return 'raw GIF image is not permitted';
    }
  }
  if (len >= 2 && payload[0] === 0x42 && payload[1] === 0x4d) {
    return 'raw BMP image is not permitted';
  }
  if (
    len >= 4 &&
    ((payload[0] === 0x49 && payload[1] === 0x49 && payload[2] === 0x2a && payload[3] === 0x00) ||
      (payload[0] === 0x4d && payload[1] === 0x4d && payload[2] === 0x00 && payload[3] === 0x2a))
  ) {
    return 'raw TIFF image is not permitted';
  }
  if (len >= 12 && asciiSlice(payload, 0, 4) === 'RIFF') {
    const riffKind = asciiSlice(payload, 8, 12);
    if (riffKind === 'WEBP' || riffKind === 'AVI ') {
      return `raw RIFF ${riffKind.trim()} media is not permitted`;
    }
  }
  if (len >= 12 && asciiSlice(payload, 4, 8) === 'ftyp') {
    const brand = asciiSlice(payload, 8, 12);
    if (ISO_BMFF_CAMERA_BRANDS.has(brand)) {
      return `raw ISO-BMFF '${brand.trim()}' camera container is not permitted`;
    }
  }
  if (containsAsciiSequence(payload, 'Exif\0\0', 4096)) {
    return 'EXIF camera metadata is not permitted in avatar assets';
  }
  return null;
}

function writeAtomicFile(filePath: string, bytes: Uint8Array): void {
  mkdirSync(dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  try {
    const fd = openSync(tmpPath, 'wx', 0o600);
    try {
      writeFileSync(fd, bytes);
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    renameSync(tmpPath, filePath);
  } catch (err) {
    try {
      rmSync(tmpPath, { force: true });
    } catch {
      // Preserve primary write error.
    }
    throw err;
  }
}

/** Applies forward migrations up to `maxVersion` inside atomic SQLite transactions. */
export function applyMigrations(
  db: DatabaseSync,
  maxVersion: number = LATEST_SCHEMA_VERSION,
): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL
    ) STRICT;
  `);

  const rows = db.prepare('SELECT version FROM schema_migrations ORDER BY version ASC').all();
  const applied = new Set<number>(rows.map((r) => Number(r.version)));

  const recordStmt = db.prepare(
    'INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)',
  );

  for (const migration of MIGRATIONS) {
    if (migration.version > maxVersion) break;
    if (applied.has(migration.version)) continue;

    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(migration.sql);
      recordStmt.run(migration.version, new Date().toISOString());
      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // Ignore rollback error if SQLite already rolled back.
      }
      throw err;
    }
  }
}

function rowToProfile(row: Record<string, unknown>): PlayerProfile {
  return {
    tokenHash: String(row.token_hash),
    name: String(row.name),
    tag: String(row.tag),
    studentNumber: String(row.student_number),
    major: String(row.major),
    dorm: String(row.dorm),
    classYear: String(row.class_year),
    avatarRef:
      row.avatar_ref === null || row.avatar_ref === undefined ? null : String(row.avatar_ref),
    avatarStyle:
      row.avatar_style === null || row.avatar_style === undefined
        ? null
        : (String(row.avatar_style) as AvatarStyle),
    bodyPreset: String(row.body_preset),
    cosmetics: JSON.parse(String(row.cosmetics_json)) as PlayerCosmetics,
    loadouts: JSON.parse(String(row.loadouts_json)) as Record<string, unknown>[],
    settings: JSON.parse(String(row.settings_json)) as Record<string, unknown>,
    xp: Number(row.xp),
    level: Number(row.level),
    stats: JSON.parse(String(row.stats_json)) as Record<string, unknown>,
    questProgress:
      row.quest_progress_json === undefined
        ? {}
        : (JSON.parse(String(row.quest_progress_json)) as Record<string, unknown>),
    bestLastStand:
      row.best_last_stand_json === undefined
        ? {}
        : (JSON.parse(String(row.best_last_stand_json)) as Record<string, unknown>),
    recoveryHash:
      row.recovery_hash === null || row.recovery_hash === undefined
        ? null
        : String(row.recovery_hash),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

function rowToReport(row: Record<string, unknown>): PlayerReport {
  return {
    id: Number(row.id),
    reporterTokenHash: String(row.reporter_token_hash),
    targetTokenHash: String(row.target_token_hash),
    kind: String(row.kind) as ReportKind,
    reason: String(row.reason),
    status: String(row.status) as ReportStatus,
    createdAt: Number(row.created_at),
  };
}

function rowToBan(row: Record<string, unknown>): DeviceBan {
  return {
    tokenHash: String(row.token_hash),
    reason: String(row.reason),
    createdAt: Number(row.created_at),
    expiresAt:
      row.expires_at === null || row.expires_at === undefined ? null : Number(row.expires_at),
  };
}

function defaultAvatarDirFor(dbPath: string): string {
  if (dbPath === ':memory:') {
    throw new ProfileStoreError(
      'AVATAR_DIR_REQUIRED',
      'avatarDir is required when dbPath is :memory:',
    );
  }
  return join(dirname(dbPath), 'avatars');
}

/** Opens (or creates) a versioned SQLite `ProfileStore` on disk. */
export function openProfileStore(options: ProfileStoreOptions): ProfileStore {
  const dbPath = options.dbPath;
  if (typeof dbPath !== 'string' || dbPath.trim().length === 0) {
    throw new ProfileStoreError('INVALID_DB_PATH', 'dbPath must be a non-empty string');
  }
  const avatarDir = options.avatarDir ?? defaultAvatarDirFor(dbPath);
  if (dbPath !== ':memory:') {
    mkdirSync(dirname(dbPath), { recursive: true });
  }
  mkdirSync(avatarDir, { recursive: true });

  const db = new DatabaseSync(dbPath, {
    enableForeignKeyConstraints: true,
    timeout: 5000,
  });

  let closed = false;
  try {
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA synchronous = NORMAL;');
    db.exec('PRAGMA foreign_keys = ON;');
    applyMigrations(db, options.maxMigrationVersion ?? LATEST_SCHEMA_VERSION);
  } catch (err) {
    db.close();
    throw err;
  }

  function ensureOpen(): void {
    if (closed) {
      throw new ProfileStoreError('STORE_CLOSED', 'ProfileStore is closed');
    }
  }

  function removeUnreferencedAvatarFile(contentHash: string, fileName: string): boolean {
    const stillUsed = db
      .prepare('SELECT 1 AS used FROM avatar_blobs WHERE content_hash = ? LIMIT 1')
      .get(contentHash);
    if (stillUsed !== undefined) return false;
    const filePath = join(avatarDir, fileName);
    try {
      if (lstatSync(filePath).isFile()) {
        unlinkSync(filePath);
        return true;
      }
    } catch {
      // Missing file is already gone.
    }
    return false;
  }

  return {
    dbPath,
    avatarDir,

    schemaVersion(): number {
      ensureOpen();
      const row = db
        .prepare('SELECT COALESCE(MAX(version), 0) AS version FROM schema_migrations')
        .get();
      return Number(row?.version ?? 0);
    },

    appliedMigrations(): MigrationRecord[] {
      ensureOpen();
      const rows = db
        .prepare('SELECT version, applied_at FROM schema_migrations ORDER BY version ASC')
        .all();
      return rows.map((r) => ({
        version: Number(r.version),
        appliedAt: String(r.applied_at),
      }));
    },

    upsertProfile(input: UpsertProfileInput): PlayerProfile {
      ensureOpen();
      const tokenHash = assertTokenHash(input.tokenHash, 'tokenHash');
      const checkedName = checkName(input.name);
      if (!checkedName.ok) {
        throw new ProfileStoreError(
          'INVALID_NAME',
          `Display name failed validation (${checkedName.problem})`,
        );
      }

      const existingRow = db
        .prepare('SELECT * FROM profiles WHERE token_hash = ?')
        .get(tokenHash) as Record<string, unknown> | undefined;
      const existing = existingRow === undefined ? null : rowToProfile(existingRow);

      const tag = input.tag ?? existing?.tag ?? deriveTagFromHash(tokenHash);
      if (!TAG_RE.test(tag)) {
        throw new ProfileStoreError('INVALID_TAG', 'tag must be a 4-digit string');
      }

      const studentNumber =
        input.studentNumber ?? existing?.studentNumber ?? deriveStudentNumberFromHash(tokenHash);
      if (!STUDENT_NUMBER_RE.test(studentNumber)) {
        throw new ProfileStoreError(
          'INVALID_STUDENT_NUMBER',
          'studentNumber must be 10 digits starting with 00',
        );
      }
      if (existing !== null && studentNumber !== existing.studentNumber) {
        throw new ProfileStoreError(
          'IMMUTABLE_STUDENT_NUMBER',
          'studentNumber cannot be changed once created',
        );
      }

      const major = cleanShortField(input.major, 'major');
      const dorm = cleanShortField(input.dorm, 'dorm');
      const classYear = cleanShortField(input.classYear, 'classYear');
      const bodyPreset = cleanShortField(
        input.bodyPreset ?? existing?.bodyPreset ?? 'standard',
        'bodyPreset',
      );

      const avatarStyle =
        input.avatarStyle === undefined ? (existing?.avatarStyle ?? null) : input.avatarStyle;
      if (
        avatarStyle !== null &&
        avatarStyle !== 'selfie' &&
        avatarStyle !== 'cartoon' &&
        avatarStyle !== 'preset'
      ) {
        throw new ProfileStoreError('INVALID_AVATAR_STYLE', 'Unsupported avatarStyle');
      }

      const avatarRef =
        input.avatarRef === undefined ? (existing?.avatarRef ?? null) : input.avatarRef;
      if (avatarRef !== null) {
        if (typeof avatarRef !== 'string') {
          throw new ProfileStoreError('INVALID_AVATAR_REF', 'avatarRef must be a string or null');
        }
        const validRef =
          TOKEN_HASH_RE.test(avatarRef) ||
          (avatarStyle === 'preset' && SAFE_PRESET_ID_RE.test(avatarRef));
        if (!validRef) {
          throw new ProfileStoreError(
            'INVALID_AVATAR_REF',
            'avatarRef must be a 64-char content hash (or a safe preset id when avatarStyle is preset)',
          );
        }
      }

      const recoveryHash =
        input.recoveryHash === undefined ? (existing?.recoveryHash ?? null) : input.recoveryHash;
      if (recoveryHash !== null) {
        assertTokenHash(recoveryHash, 'recoveryHash');
      }

      const cosmetics = cleanCosmetics(input.cosmetics ?? existing?.cosmetics);
      const loadouts = cleanLoadouts(input.loadouts ?? existing?.loadouts);
      const settings = cleanRecordObject(input.settings ?? existing?.settings, 'settings');
      const stats = cleanRecordObject(input.stats ?? existing?.stats, 'stats');
      const questProgress = cleanRecordObject(
        input.questProgress ?? existing?.questProgress,
        'questProgress',
      );
      const bestLastStand = cleanRecordObject(
        input.bestLastStand ?? existing?.bestLastStand,
        'bestLastStand',
      );

      const xp = cleanNonNegativeInt(input.xp, existing?.xp ?? 0, 'xp');
      const level = cleanNonNegativeInt(input.level, existing?.level ?? 1, 'level');
      if (level < 1) {
        throw new ProfileStoreError('INVALID_INT', 'level must be >= 1');
      }

      const now = cleanTimestamp(input.now, Date.now());
      const createdAt = existing?.createdAt ?? now;
      const updatedAt = Math.max(createdAt, now);

      const cosmeticsJson = serializeBoundedJson(cosmetics, 'cosmetics');
      const loadoutsJson = serializeBoundedJson(loadouts, 'loadouts');
      const settingsJson = serializeBoundedJson(settings, 'settings');
      const statsJson = serializeBoundedJson(stats, 'stats');
      const questProgressJson = serializeBoundedJson(questProgress, 'questProgress');
      const bestLastStandJson = serializeBoundedJson(bestLastStand, 'bestLastStand');

      if (this.schemaVersion() >= 2) {
        db.prepare(
          `
          INSERT INTO profiles (
            token_hash, name, tag, student_number, major, dorm, class_year,
            avatar_ref, avatar_style, body_preset,
            cosmetics_json, loadouts_json, settings_json,
            xp, level, stats_json, quest_progress_json, best_last_stand_json, recovery_hash,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(token_hash) DO UPDATE SET
            name = excluded.name,
            tag = excluded.tag,
            major = excluded.major,
            dorm = excluded.dorm,
            class_year = excluded.class_year,
            avatar_ref = excluded.avatar_ref,
            avatar_style = excluded.avatar_style,
            body_preset = excluded.body_preset,
            cosmetics_json = excluded.cosmetics_json,
            loadouts_json = excluded.loadouts_json,
            settings_json = excluded.settings_json,
            xp = excluded.xp,
            level = excluded.level,
            stats_json = excluded.stats_json,
            quest_progress_json = excluded.quest_progress_json,
            best_last_stand_json = excluded.best_last_stand_json,
            recovery_hash = excluded.recovery_hash,
            updated_at = excluded.updated_at
          `,
        ).run(
          tokenHash,
          checkedName.name,
          tag,
          studentNumber,
          major,
          dorm,
          classYear,
          avatarRef,
          avatarStyle,
          bodyPreset,
          cosmeticsJson,
          loadoutsJson,
          settingsJson,
          xp,
          level,
          statsJson,
          questProgressJson,
          bestLastStandJson,
          recoveryHash,
          createdAt,
          updatedAt,
        );
      } else {
        db.prepare(
          `
          INSERT INTO profiles (
            token_hash, name, tag, student_number, major, dorm, class_year,
            avatar_ref, avatar_style, body_preset,
            cosmetics_json, loadouts_json, settings_json,
            xp, level, stats_json, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(token_hash) DO UPDATE SET
            name = excluded.name,
            tag = excluded.tag,
            major = excluded.major,
            dorm = excluded.dorm,
            class_year = excluded.class_year,
            avatar_ref = excluded.avatar_ref,
            avatar_style = excluded.avatar_style,
            body_preset = excluded.body_preset,
            cosmetics_json = excluded.cosmetics_json,
            loadouts_json = excluded.loadouts_json,
            settings_json = excluded.settings_json,
            xp = excluded.xp,
            level = excluded.level,
            stats_json = excluded.stats_json,
            updated_at = excluded.updated_at
          `,
        ).run(
          tokenHash,
          checkedName.name,
          tag,
          studentNumber,
          major,
          dorm,
          classYear,
          avatarRef,
          avatarStyle,
          bodyPreset,
          cosmeticsJson,
          loadoutsJson,
          settingsJson,
          xp,
          level,
          statsJson,
          createdAt,
          updatedAt,
        );
      }

      const saved = this.getProfile(tokenHash);
      if (saved === null) {
        throw new ProfileStoreError('READBACK_FAILED', 'Failed to load profile after upsert');
      }
      return saved;
    },

    getProfile(tokenHash: string): PlayerProfile | null {
      ensureOpen();
      const validHash = assertTokenHash(tokenHash, 'tokenHash');
      const row = db.prepare('SELECT * FROM profiles WHERE token_hash = ?').get(validHash) as
        | Record<string, unknown>
        | undefined;
      return row === undefined ? null : rowToProfile(row);
    },

    saveAvatarAsset(input: SaveAvatarInput): SavedAvatarMeta {
      ensureOpen();
      const tokenHash = assertTokenHash(input.tokenHash, 'tokenHash');
      if (input.style !== 'selfie' && input.style !== 'cartoon') {
        throw new ProfileStoreError(
          'INVALID_AVATAR_STYLE',
          "Avatar style must be 'selfie' or 'cartoon'",
        );
      }
      if (!(input.payload instanceof Uint8Array)) {
        throw new ProfileStoreError(
          'INVALID_AVATAR_PAYLOAD',
          'Avatar payload must be a Uint8Array',
        );
      }
      const byteLength = input.payload.byteLength;
      if (byteLength === 0) {
        throw new ProfileStoreError('EMPTY_AVATAR_PAYLOAD', 'Avatar payload must not be empty');
      }
      if (byteLength > MAX_AVATAR_ASSET_BYTES) {
        throw new ProfileStoreError(
          'AVATAR_TOO_LARGE',
          `Avatar payload (${byteLength} B) exceeds ${MAX_AVATAR_ASSET_BYTES} B cap`,
        );
      }
      const photoReason = detectRawPhotoReason(input.payload, input.mimeType);
      if (photoReason !== null) {
        throw new ProfileStoreError('RAW_PHOTO_REJECTED', photoReason);
      }

      const contentHash = createHash('sha256').update(input.payload).digest('hex');
      const fileName = `${contentHash}.bin`;
      const filePath = join(avatarDir, fileName);
      const createdAt = cleanTimestamp(input.now, Date.now());

      writeAtomicFile(filePath, input.payload);

      const priorBlobs = db
        .prepare('SELECT content_hash, file_name FROM avatar_blobs WHERE token_hash = ?')
        .all(tokenHash) as Array<{ content_hash: string; file_name: string }>;

      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('DELETE FROM avatar_blobs WHERE token_hash = ? AND content_hash != ?').run(
          tokenHash,
          contentHash,
        );
        db.prepare(
          `
          INSERT INTO avatar_blobs (content_hash, token_hash, style, byte_length, file_name, created_at)
          VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(content_hash) DO UPDATE SET
            token_hash = excluded.token_hash,
            style = excluded.style,
            byte_length = excluded.byte_length,
            file_name = excluded.file_name,
            created_at = excluded.created_at
          `,
        ).run(contentHash, tokenHash, input.style, byteLength, fileName, createdAt);

        db.prepare(
          `
          UPDATE profiles
          SET avatar_ref = ?, avatar_style = ?, updated_at = MAX(updated_at, ?)
          WHERE token_hash = ?
          `,
        ).run(contentHash, input.style, createdAt, tokenHash);

        db.exec('COMMIT');
      } catch (err) {
        try {
          db.exec('ROLLBACK');
        } catch {
          // Already rolled back.
        }
        throw err;
      }

      for (const oldBlob of priorBlobs) {
        if (oldBlob.content_hash !== contentHash) {
          removeUnreferencedAvatarFile(String(oldBlob.content_hash), String(oldBlob.file_name));
        }
      }

      return {
        contentHash,
        tokenHash,
        style: input.style,
        byteLength,
        fileName,
        createdAt,
      };
    },

    getAvatarAsset(contentHash: string): AvatarAsset | null {
      ensureOpen();
      const validHash = assertTokenHash(contentHash, 'contentHash');
      const row = db.prepare('SELECT * FROM avatar_blobs WHERE content_hash = ?').get(validHash) as
        | Record<string, unknown>
        | undefined;
      if (row === undefined) return null;

      const fileName = String(row.file_name);
      const filePath = join(avatarDir, fileName);
      let payload: Uint8Array;
      try {
        const buf = readFileSync(filePath);
        payload = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
      } catch {
        return null;
      }

      return {
        contentHash: String(row.content_hash),
        tokenHash: String(row.token_hash),
        style: String(row.style) as UploadedAvatarStyle,
        byteLength: Number(row.byte_length),
        fileName,
        createdAt: Number(row.created_at),
        payload,
      };
    },

    deletePlayerData(tokenHash: string): DeletePlayerResult {
      ensureOpen();
      const validHash = assertTokenHash(tokenHash, 'tokenHash');

      const blobs = db
        .prepare('SELECT content_hash, file_name FROM avatar_blobs WHERE token_hash = ?')
        .all(validHash) as Array<{ content_hash: string; file_name: string }>;

      const profileRow = db
        .prepare('SELECT avatar_ref, avatar_style FROM profiles WHERE token_hash = ?')
        .get(validHash) as { avatar_ref: string | null; avatar_style: string | null } | undefined;

      let deletedProfile = false;
      let deletedAvatarCount = 0;
      let deletedReportsFiled = 0;

      db.exec('BEGIN IMMEDIATE');
      try {
        const profChanges = db.prepare('DELETE FROM profiles WHERE token_hash = ?').run(validHash);
        deletedProfile = Number(profChanges.changes) > 0;

        const blobChanges = db
          .prepare('DELETE FROM avatar_blobs WHERE token_hash = ?')
          .run(validHash);
        deletedAvatarCount = Number(blobChanges.changes);

        const repChanges = db
          .prepare('DELETE FROM reports WHERE reporter_token_hash = ?')
          .run(validHash);
        deletedReportsFiled = Number(repChanges.changes);

        // Active device bans in `bans` are intentionally preserved so a banned user cannot
        // clear their ban by calling delete-my-data (`V-OPS-018` / `V-OPS-019`).
        db.exec('COMMIT');
      } catch (err) {
        try {
          db.exec('ROLLBACK');
        } catch {
          // Already rolled back.
        }
        throw err;
      }

      let deletedAvatarFiles = 0;
      const candidateFiles = new Map<string, string>();
      for (const blob of blobs) {
        candidateFiles.set(String(blob.content_hash), String(blob.file_name));
      }
      if (
        profileRow?.avatar_ref &&
        TOKEN_HASH_RE.test(profileRow.avatar_ref) &&
        !candidateFiles.has(profileRow.avatar_ref)
      ) {
        candidateFiles.set(profileRow.avatar_ref, `${profileRow.avatar_ref}.bin`);
      }

      for (const [hash, fileName] of candidateFiles) {
        if (removeUnreferencedAvatarFile(hash, fileName)) {
          deletedAvatarFiles++;
        }
      }

      if (dbPath !== ':memory:') {
        db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
      }

      return {
        deletedProfile,
        deletedAvatarCount,
        deletedAvatarFiles,
        deletedReportsFiled,
      };
    },

    fileReport(input: FileReportInput): PlayerReport {
      ensureOpen();
      const reporterTokenHash = assertTokenHash(input.reporterTokenHash, 'reporterTokenHash');
      const targetTokenHash = assertTokenHash(input.targetTokenHash, 'targetTokenHash');
      if (reporterTokenHash === targetTokenHash) {
        throw new ProfileStoreError(
          'INVALID_REPORT',
          'Cannot file a report against same tokenHash',
        );
      }
      if (input.kind !== 'name' && input.kind !== 'avatar' && input.kind !== 'behavior') {
        throw new ProfileStoreError('INVALID_REPORT_KIND', 'Unsupported report kind');
      }
      const reason = cleanShortField(input.reason ?? '', 'reason', true);
      const createdAt = cleanTimestamp(input.now, Date.now());

      const res = db
        .prepare(
          `
          INSERT INTO reports (reporter_token_hash, target_token_hash, kind, reason, status, created_at)
          VALUES (?, ?, ?, ?, 'open', ?)
          `,
        )
        .run(reporterTokenHash, targetTokenHash, input.kind, reason, createdAt);

      const id = Number(res.lastInsertRowid);
      const row = db.prepare('SELECT * FROM reports WHERE id = ?').get(id) as
        | Record<string, unknown>
        | undefined;
      if (row === undefined) {
        throw new ProfileStoreError('READBACK_FAILED', 'Failed to read inserted report');
      }
      return rowToReport(row);
    },

    listReports(filter?: ListReportsFilter): PlayerReport[] {
      ensureOpen();
      if (filter?.targetTokenHash !== undefined) {
        assertTokenHash(filter.targetTokenHash, 'targetTokenHash');
      }
      if (
        filter?.status !== undefined &&
        filter.status !== 'open' &&
        filter.status !== 'resolved' &&
        filter.status !== 'dismissed'
      ) {
        throw new ProfileStoreError('INVALID_REPORT_STATUS', 'Unsupported report status');
      }

      if (filter?.status !== undefined && filter.targetTokenHash !== undefined) {
        const rows = db
          .prepare(
            'SELECT * FROM reports WHERE status = ? AND target_token_hash = ? ORDER BY id ASC',
          )
          .all(filter.status, filter.targetTokenHash);
        return rows.map((r) => rowToReport(r as Record<string, unknown>));
      }
      if (filter?.status !== undefined) {
        const rows = db
          .prepare('SELECT * FROM reports WHERE status = ? ORDER BY id ASC')
          .all(filter.status);
        return rows.map((r) => rowToReport(r as Record<string, unknown>));
      }
      if (filter?.targetTokenHash !== undefined) {
        const rows = db
          .prepare('SELECT * FROM reports WHERE target_token_hash = ? ORDER BY id ASC')
          .all(filter.targetTokenHash);
        return rows.map((r) => rowToReport(r as Record<string, unknown>));
      }

      const rows = db.prepare('SELECT * FROM reports ORDER BY id ASC').all();
      return rows.map((r) => rowToReport(r as Record<string, unknown>));
    },

    resolveReport(reportId: number, status: 'resolved' | 'dismissed'): boolean {
      ensureOpen();
      if (!Number.isInteger(reportId) || reportId < 1) {
        throw new ProfileStoreError('INVALID_REPORT_ID', 'reportId must be a positive integer');
      }
      if (status !== 'resolved' && status !== 'dismissed') {
        throw new ProfileStoreError('INVALID_REPORT_STATUS', 'Invalid resolution status');
      }
      const res = db.prepare('UPDATE reports SET status = ? WHERE id = ?').run(status, reportId);
      return Number(res.changes) > 0;
    },

    banDevice(input: BanDeviceInput): DeviceBan {
      ensureOpen();
      const tokenHash = assertTokenHash(input.tokenHash, 'tokenHash');
      const reason = cleanShortField(input.reason ?? '', 'reason', true);
      const createdAt = cleanTimestamp(input.now, Date.now());
      const expiresAt =
        input.expiresAt === undefined || input.expiresAt === null
          ? null
          : cleanTimestamp(input.expiresAt, createdAt);

      db.prepare(
        `
        INSERT INTO bans (token_hash, reason, created_at, expires_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(token_hash) DO UPDATE SET
          reason = excluded.reason,
          created_at = excluded.created_at,
          expires_at = excluded.expires_at
        `,
      ).run(tokenHash, reason, createdAt, expiresAt);

      return { tokenHash, reason, createdAt, expiresAt };
    },

    unbanDevice(tokenHash: string): boolean {
      ensureOpen();
      const validHash = assertTokenHash(tokenHash, 'tokenHash');
      const res = db.prepare('DELETE FROM bans WHERE token_hash = ?').run(validHash);
      return Number(res.changes) > 0;
    },

    getDeviceBan(tokenHash: string, now: number = Date.now()): DeviceBan | null {
      ensureOpen();
      const validHash = assertTokenHash(tokenHash, 'tokenHash');
      const row = db.prepare('SELECT * FROM bans WHERE token_hash = ?').get(validHash) as
        | Record<string, unknown>
        | undefined;
      if (row === undefined) return null;
      const ban = rowToBan(row);
      if (ban.expiresAt !== null && ban.expiresAt <= now) {
        return null;
      }
      return ban;
    },

    isDeviceBanned(tokenHash: string, now: number = Date.now()): boolean {
      return this.getDeviceBan(tokenHash, now) !== null;
    },

    async backupTo(
      destFile: string,
      backupOptions?: BackupStoreOptions,
    ): Promise<BackupStoreResult> {
      ensureOpen();
      if (typeof destFile !== 'string' || destFile.trim().length === 0) {
        throw new ProfileStoreError('INVALID_BACKUP_PATH', 'destFile must be a non-empty string');
      }
      mkdirSync(dirname(destFile), { recursive: true });
      rmSync(destFile, { force: true });
      rmSync(`${destFile}-wal`, { force: true });
      rmSync(`${destFile}-shm`, { force: true });

      const pageCount = await backup(db, destFile);

      let avatarFilesCopied = 0;
      if (this.schemaVersion() >= 2) {
        const destAvatarDir = backupOptions?.destAvatarDir ?? `${destFile}.avatars`;
        const blobRows = db
          .prepare('SELECT file_name FROM avatar_blobs ORDER BY content_hash ASC')
          .all() as Array<{ file_name: string }>;
        if (blobRows.length > 0 || backupOptions?.destAvatarDir !== undefined) {
          mkdirSync(destAvatarDir, { recursive: true });
        }
        for (const row of blobRows) {
          const fileName = String(row.file_name);
          const srcPath = join(avatarDir, fileName);
          if (existsSync(srcPath)) {
            copyFileSync(srcPath, join(destAvatarDir, fileName));
            avatarFilesCopied++;
          }
        }
      }

      return { pageCount, avatarFilesCopied };
    },

    close(): void {
      if (closed) return;
      closed = true;
      db.close();
    },
  };
}

/**
 * Restores a backed-up SQLite profile database (and its companion `.avatars` head files if
 * present) into `targetDbPath`, runs integrity verification and any pending migrations, and
 * returns the opened `ProfileStore` (`V-OPS-017`).
 */
export function restoreFrom(
  backupFile: string,
  targetDbPath: string,
  options?: RestoreStoreOptions,
): ProfileStore {
  if (!existsSync(backupFile) || !lstatSync(backupFile).isFile()) {
    throw new ProfileStoreError('BACKUP_NOT_FOUND', `Backup file not found: ${backupFile}`);
  }
  if (typeof targetDbPath !== 'string' || targetDbPath.trim().length === 0) {
    throw new ProfileStoreError('INVALID_DB_PATH', 'targetDbPath must be a non-empty string');
  }

  rmSync(`${targetDbPath}-wal`, { force: true });
  rmSync(`${targetDbPath}-shm`, { force: true });
  const backupBytes = readFileSync(backupFile);
  writeAtomicFile(
    targetDbPath,
    new Uint8Array(backupBytes.buffer, backupBytes.byteOffset, backupBytes.byteLength),
  );

  const srcAvatarDir = options?.backupAvatarDir ?? `${backupFile}.avatars`;
  const dstAvatarDir = options?.targetAvatarDir ?? defaultAvatarDirFor(targetDbPath);
  mkdirSync(dstAvatarDir, { recursive: true });
  if (existsSync(srcAvatarDir) && lstatSync(srcAvatarDir).isDirectory()) {
    for (const entry of readdirSync(srcAvatarDir)) {
      if (!entry.endsWith('.bin')) continue;
      const srcFile = join(srcAvatarDir, entry);
      if (lstatSync(srcFile).isFile()) {
        copyFileSync(srcFile, join(dstAvatarDir, entry));
      }
    }
  }

  const checkDb = new DatabaseSync(targetDbPath, { readOnly: true });
  try {
    const checkRow = checkDb.prepare('PRAGMA quick_check').get() as
      | { quick_check?: string }
      | undefined;
    if (checkRow?.quick_check !== 'ok') {
      throw new ProfileStoreError(
        'CORRUPT_BACKUP',
        `Restored database failed PRAGMA quick_check (${String(checkRow?.quick_check)})`,
      );
    }
  } finally {
    checkDb.close();
  }

  return openProfileStore({
    dbPath: targetDbPath,
    avatarDir: dstAvatarDir,
  });
}
