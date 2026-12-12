import { DEFAULT_EXCHANGE_DETAILS, DEFAULT_PARTICIPANTS } from '../data/defaultTeam';
import type {
  Assignment,
  AvatarId,
  DrawState,
  ExchangeDetails,
  Participant,
  RevealPayload,
} from '../types/secretSanta';

const V1_PREFIX = 'wg1_';
const V2_MAGIC = 0x57;
const STREAM_SECRET = 'WinterGift-NorthPole-2026-SecretSanta-Cipher';
const AVATAR_LIST: AvatarId[] = [
  'santa',
  'snowman',
  'polar-bear',
  'penguin',
  'reindeer',
  'elf',
  'gingerbread',
];
const VALID_AVATARS = new Set<AvatarId>(AVATAR_LIST);

/**
 * Unbiased cryptographically random integer in [0, max).
 */
export function cryptoRandomInt(max: number): number {
  if (max <= 0) {
    throw new Error('max must be positive');
  }
  const range = 0x100000000;
  const limit = range - (range % max);
  const buf = new Uint32Array(1);
  while (true) {
    window.crypto.getRandomValues(buf);
    if (buf[0] < limit) {
      return buf[0] % max;
    }
  }
}

/**
 * In-place Fisher-Yates shuffle backed by window.crypto.getRandomValues.
 */
export function cryptoShuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export interface DrawOutcome {
  ok: true;
  draw: DrawState;
}

export interface DrawFailure {
  ok: false;
  reason: string;
}

/**
 * Generates a cryptographically random Secret Santa matching where:
 * - Every participant gives exactly once
 * - Every participant receives exactly once
 * - No self-matches
 * - All exclusion rules are respected
 */
export function generateSecretSantaDraw(
  participants: Participant[],
  exchange: ExchangeDetails,
  existingSentMap?: Record<string, boolean>
): DrawOutcome | DrawFailure {
  if (participants.length < 2) {
    return {
      ok: false,
      reason: 'Add at least 2 participants to run a Secret Santa draw.',
    };
  }

  const ids = participants.map((p) => p.id);
  const idSet = new Set(ids);

  const allowedByGiver = new Map<string, string[]>();
  for (const giver of participants) {
    const excluded = new Set(giver.excludedIds);
    const allowed = participants
      .filter((candidate) => candidate.id !== giver.id && !excluded.has(candidate.id) && idSet.has(candidate.id))
      .map((candidate) => candidate.id);

    if (allowed.length === 0) {
      return {
        ok: false,
        reason: `${giver.name || 'A participant'} has no eligible recipients left. Remove at least one exclusion for them.`,
      };
    }
    allowedByGiver.set(giver.id, cryptoShuffle(allowed));
  }

  const orderedGivers = cryptoShuffle(participants).sort((a, b) => {
    const lenA = allowedByGiver.get(a.id)?.length ?? 0;
    const lenB = allowedByGiver.get(b.id)?.length ?? 0;
    return lenA - lenB;
  });

  const usedReceivers = new Set<string>();
  const matched = new Map<string, string>();
  let iterations = 0;
  const MAX_ITERATIONS = 60000;

  function backtrack(index: number): boolean {
    if (iterations++ > MAX_ITERATIONS) {
      return false;
    }
    if (index === orderedGivers.length) {
      return true;
    }

    const giver = orderedGivers[index];
    const candidates = allowedByGiver.get(giver.id) ?? [];

    for (const receiverId of candidates) {
      if (usedReceivers.has(receiverId)) continue;

      let deadEnd = false;
      for (let j = index + 1; j < orderedGivers.length; j++) {
        const nextGiver = orderedGivers[j];
        const nextCandidates = allowedByGiver.get(nextGiver.id) ?? [];
        const hasOption = nextCandidates.some(
          (cand) => cand !== receiverId && !usedReceivers.has(cand)
        );
        if (!hasOption) {
          deadEnd = true;
          break;
        }
      }
      if (deadEnd) continue;

      usedReceivers.add(receiverId);
      matched.set(giver.id, receiverId);

      if (backtrack(index + 1)) {
        return true;
      }

      usedReceivers.delete(receiverId);
      matched.delete(giver.id);
    }

    return false;
  }

  const found = backtrack(0);
  if (!found) {
    return {
      ok: false,
      reason:
        'No valid matching exists with the current pairing exclusions. Relax one or two exclusions and try again.',
    };
  }

  const drawId = generateDrawId();
  const byId = new Map(participants.map((p) => [p.id, p]));

  const assignments: Assignment[] = participants.map((giver) => {
    const receiverId = matched.get(giver.id)!;
    const receiver = byId.get(receiverId)!;
    const token = encodeRevealToken({
      giverName: giver.name.trim(),
      giverRole: giver.role.trim(),
      giverAvatar: giver.avatar,
      receiverName: receiver.name.trim(),
      receiverRole: receiver.role.trim(),
      receiverAvatar: receiver.avatar,
      receiverWishlist: receiver.wishlist.trim(),
      exchange,
      drawId,
    });
    return {
      giverId: giver.id,
      receiverId,
      token,
      sent: existingSentMap ? Boolean(existingSentMap[giver.id]) : false,
    };
  });

  return {
    ok: true,
    draw: {
      drawId,
      createdAt: new Date().toISOString(),
      assignments,
    },
  };
}

function generateDrawId(): string {
  const bytes = new Uint8Array(4);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function deriveKeystream(salt0: number, salt1: number, length: number): Uint8Array {
  const secretBytes = new TextEncoder().encode(STREAM_SECRET);
  const stream = new Uint8Array(length);
  let state = ((salt0 << 8) | salt1) ^ 0x9e3779b9;

  for (let i = 0; i < length; i++) {
    const sec = secretBytes[i % secretBytes.length];
    state = (Math.imul(state ^ sec, 0x45d9f3b) + (i * 31 + 17)) >>> 0;
    stream[i] = ((state >>> 16) ^ (state >>> 8) ^ state) & 0xff;
  }
  return stream;
}

function computeChecksum(bytes: Uint8Array): [number, number] {
  let a = 0x13;
  let b = 0x57;
  for (let i = 0; i < bytes.length; i++) {
    a = (a + bytes[i]) & 0xff;
    b = (b + a + (bytes[i] ^ (i & 0xff))) & 0xff;
  }
  return [a, b];
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function writeVarUint(out: number[], value: number): void {
  let v = value >>> 0;
  while (v >= 0x80) {
    out.push((v & 0x7f) | 0x80);
    v >>>= 7;
  }
  out.push(v);
}

function readVarUint(bytes: Uint8Array, offsetRef: { pos: number }): number | null {
  let result = 0;
  let shift = 0;
  while (offsetRef.pos < bytes.length) {
    const b = bytes[offsetRef.pos++];
    result |= (b & 0x7f) << shift;
    if ((b & 0x80) === 0) {
      return result;
    }
    shift += 7;
    if (shift > 28) return null;
  }
  return null;
}

function writeString(out: number[], text: string, encoder: TextEncoder): void {
  const encoded = encoder.encode(text);
  writeVarUint(out, encoded.length);
  for (let i = 0; i < encoded.length; i++) {
    out.push(encoded[i]);
  }
}

function readString(
  bytes: Uint8Array,
  offsetRef: { pos: number },
  decoder: TextDecoder
): string | null {
  const len = readVarUint(bytes, offsetRef);
  if (len === null || offsetRef.pos + len > bytes.length) {
    return null;
  }
  const slice = bytes.subarray(offsetRef.pos, offsetRef.pos + len);
  offsetRef.pos += len;
  return decoder.decode(slice);
}

function findPresetPersonIndex(name: string, role: string): number {
  return DEFAULT_PARTICIPANTS.findIndex(
    (p) => p.name === name && p.role === role
  );
}

/**
 * Encodes a self-contained compact binary reveal token (~12 chars for default roster,
 * and compact binary packing for custom names/wishlists/exchange details).
 */
export function encodeRevealToken(payload: RevealPayload): string {
  const encoder = new TextEncoder();
  const out: number[] = [];

  out.push(V2_MAGIC);

  // Bitmask for exchange details matching DEFAULT_EXCHANGE_DETAILS (0 = default, 1 = custom)
  const ex = payload.exchange;
  const exFields: (keyof ExchangeDetails)[] = [
    'companyName',
    'eventTitle',
    'budget',
    'date',
    'location',
    'organizerNote',
  ];
  let flags = 0;
  exFields.forEach((key, idx) => {
    if (ex[key] !== DEFAULT_EXCHANGE_DETAILS[key]) {
      flags |= 1 << idx;
    }
  });
  out.push(flags);

  // Pack both avatars (0..6) into 1 byte
  const gaIdx = Math.max(0, AVATAR_LIST.indexOf(payload.giverAvatar));
  const raIdx = Math.max(0, AVATAR_LIST.indexOf(payload.receiverAvatar));
  out.push(((gaIdx & 0x07) << 3) | (raIdx & 0x07));

  // Giver (1 byte preset index if unchanged, else 0x00 + strings)
  const giverPreset = findPresetPersonIndex(payload.giverName, payload.giverRole);
  if (giverPreset >= 0) {
    out.push(0x80 | giverPreset);
  } else {
    out.push(0x00);
    writeString(out, payload.giverName, encoder);
    writeString(out, payload.giverRole, encoder);
  }

  // Receiver (1 byte preset index if unchanged, else 0x00 + strings)
  const receiverPreset = findPresetPersonIndex(payload.receiverName, payload.receiverRole);
  if (receiverPreset >= 0) {
    out.push(0x80 | receiverPreset);
  } else {
    out.push(0x00);
    writeString(out, payload.receiverName, encoder);
    writeString(out, payload.receiverRole, encoder);
  }

  // Wishlist (1 byte 0 if empty)
  writeString(out, payload.receiverWishlist, encoder);

  // Custom exchange fields only
  exFields.forEach((key, idx) => {
    if ((flags & (1 << idx)) !== 0) {
      writeString(out, ex[key], encoder);
    }
  });

  const plainBytes = new Uint8Array(out);
  const [c0] = computeChecksum(plainBytes);
  const salt = new Uint8Array(2);
  window.crypto.getRandomValues(salt);

  const keystream = deriveKeystream(salt[0], salt[1], plainBytes.length + 1);
  const encrypted = new Uint8Array(2 + plainBytes.length + 1);
  encrypted[0] = salt[0];
  encrypted[1] = salt[1];

  for (let i = 0; i < plainBytes.length; i++) {
    encrypted[2 + i] = plainBytes[i] ^ keystream[i];
  }
  encrypted[2 + plainBytes.length] = c0 ^ keystream[plainBytes.length];

  return toBase64Url(encrypted);
}

interface CompactV1Payload {
  gn: string;
  gr: string;
  ga: AvatarId;
  rn: string;
  rr: string;
  ra: AvatarId;
  rw: string;
  ec: string;
  et: string;
  eb: string;
  ed: string;
  el: string;
  eo: string;
  id: string;
}

function decodeV1Token(trimmed: string): RevealPayload | null {
  try {
    const raw = fromBase64Url(trimmed.slice(V1_PREFIX.length));
    if (raw.length < 6) return null;

    const encryptedLen = raw.length - 4;
    const keystream = deriveKeystream(raw[0], raw[1], encryptedLen + 2);
    const plainBytes = new Uint8Array(encryptedLen);
    for (let i = 0; i < encryptedLen; i++) {
      plainBytes[i] = raw[2 + i] ^ keystream[i];
    }

    const decodedC0 = raw[2 + encryptedLen] ^ keystream[encryptedLen];
    const decodedC1 = raw[2 + encryptedLen + 1] ^ keystream[encryptedLen + 1];
    const [expectedC0, expectedC1] = computeChecksum(plainBytes);
    if (decodedC0 !== expectedC0 || decodedC1 !== expectedC1) {
      return null;
    }

    const parsed = JSON.parse(new TextDecoder().decode(plainBytes)) as Partial<CompactV1Payload>;
    if (!parsed.gn || !parsed.rn) return null;

    return {
      giverName: parsed.gn,
      giverRole: parsed.gr ?? '',
      giverAvatar: parsed.ga && VALID_AVATARS.has(parsed.ga) ? parsed.ga : 'santa',
      receiverName: parsed.rn,
      receiverRole: parsed.rr ?? '',
      receiverAvatar: parsed.ra && VALID_AVATARS.has(parsed.ra) ? parsed.ra : 'snowman',
      receiverWishlist: parsed.rw ?? '',
      exchange: {
        companyName: parsed.ec ?? '',
        eventTitle:
          !parsed.et || parsed.et === 'Ewings Secret Santa'
            ? 'Ewings Secret Santa is Here!'
            : parsed.et,
        budget: parsed.eb ?? '',
        date: parsed.ed ?? '',
        location: parsed.el ?? '',
        organizerNote: parsed.eo ?? '',
      },
      drawId: parsed.id ?? '',
    };
  } catch {
    return null;
  }
}

function decodeV2Token(trimmed: string): RevealPayload | null {
  try {
    const raw = fromBase64Url(trimmed);
    if (raw.length < 8) return null;

    const encryptedLen = raw.length - 3;
    const keystream = deriveKeystream(raw[0], raw[1], encryptedLen + 1);
    const plainBytes = new Uint8Array(encryptedLen);
    for (let i = 0; i < encryptedLen; i++) {
      plainBytes[i] = raw[2 + i] ^ keystream[i];
    }

    const decodedC0 = raw[2 + encryptedLen] ^ keystream[encryptedLen];
    const [expectedC0] = computeChecksum(plainBytes);
    if (decodedC0 !== expectedC0 || plainBytes[0] !== V2_MAGIC) {
      return null;
    }

    const decoder = new TextDecoder();
    const ref = { pos: 1 };
    const flags = plainBytes[ref.pos++];
    const avatarByte = plainBytes[ref.pos++];
    const giverAvatar = AVATAR_LIST[(avatarByte >> 3) & 0x07] ?? 'santa';
    const receiverAvatar = AVATAR_LIST[avatarByte & 0x07] ?? 'snowman';

    const readPerson = (): { name: string; role: string } | null => {
      if (ref.pos >= plainBytes.length) return null;
      const tag = plainBytes[ref.pos++];
      if ((tag & 0x80) !== 0) {
        const preset = DEFAULT_PARTICIPANTS[tag & 0x7f];
        if (!preset) return null;
        return { name: preset.name, role: preset.role };
      }
      const name = readString(plainBytes, ref, decoder);
      const role = readString(plainBytes, ref, decoder);
      if (name === null || role === null) return null;
      return { name, role };
    };

    const giver = readPerson();
    const receiver = readPerson();
    const wishlist = readString(plainBytes, ref, decoder);
    if (!giver || !receiver || wishlist === null) {
      return null;
    }

    const exchange: ExchangeDetails = { ...DEFAULT_EXCHANGE_DETAILS };
    const exFields: (keyof ExchangeDetails)[] = [
      'companyName',
      'eventTitle',
      'budget',
      'date',
      'location',
      'organizerNote',
    ];
    for (let idx = 0; idx < exFields.length; idx++) {
      if ((flags & (1 << idx)) !== 0) {
        const val = readString(plainBytes, ref, decoder);
        if (val === null) return null;
        exchange[exFields[idx]] = val;
      }
    }

    return {
      giverName: giver.name,
      giverRole: giver.role,
      giverAvatar,
      receiverName: receiver.name,
      receiverRole: receiver.role,
      receiverAvatar,
      receiverWishlist: wishlist,
      exchange,
      drawId: '',
    };
  } catch {
    return null;
  }
}

export function decodeRevealToken(token: string): RevealPayload | null {
  const trimmed = token.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith(V1_PREFIX)) {
    return decodeV1Token(trimmed);
  }
  return decodeV2Token(trimmed);
}

export function buildRevealUrl(token: string): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('r', token);
  return url.toString();
}
