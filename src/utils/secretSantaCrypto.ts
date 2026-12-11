import type {
  Assignment,
  AvatarId,
  DrawState,
  ExchangeDetails,
  Participant,
  RevealPayload,
} from '../types/secretSanta';

const TOKEN_PREFIX = 'wg1_';
const STREAM_SECRET = 'WinterGift-NorthPole-2026-SecretSanta-Cipher';
const VALID_AVATARS = new Set<AvatarId>([
  'santa',
  'snowman',
  'polar-bear',
  'penguin',
  'reindeer',
  'elf',
  'gingerbread',
]);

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

  // Build allowed receivers per giver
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

  // Order givers using Minimum Remaining Values (fewest valid choices first) with random tie-break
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

      // Forward check: ensure no remaining unassigned giver loses their last option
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

interface CompactPayload {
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

export function encodeRevealToken(payload: RevealPayload): string {
  const compact: CompactPayload = {
    gn: payload.giverName,
    gr: payload.giverRole,
    ga: payload.giverAvatar,
    rn: payload.receiverName,
    rr: payload.receiverRole,
    ra: payload.receiverAvatar,
    rw: payload.receiverWishlist,
    ec: payload.exchange.companyName,
    et: payload.exchange.eventTitle,
    eb: payload.exchange.budget,
    ed: payload.exchange.date,
    el: payload.exchange.location,
    eo: payload.exchange.organizerNote,
    id: payload.drawId,
  };

  const plainBytes = new TextEncoder().encode(JSON.stringify(compact));
  const [c0, c1] = computeChecksum(plainBytes);
  const salt = new Uint8Array(2);
  window.crypto.getRandomValues(salt);

  const keystream = deriveKeystream(salt[0], salt[1], plainBytes.length + 2);
  const output = new Uint8Array(2 + plainBytes.length + 2);
  output[0] = salt[0];
  output[1] = salt[1];

  for (let i = 0; i < plainBytes.length; i++) {
    output[2 + i] = plainBytes[i] ^ keystream[i];
  }
  output[2 + plainBytes.length] = c0 ^ keystream[plainBytes.length];
  output[2 + plainBytes.length + 1] = c1 ^ keystream[plainBytes.length + 1];

  return TOKEN_PREFIX + toBase64Url(output);
}

export function decodeRevealToken(token: string): RevealPayload | null {
  try {
    const trimmed = token.trim();
    if (!trimmed.startsWith(TOKEN_PREFIX)) {
      return null;
    }

    const raw = fromBase64Url(trimmed.slice(TOKEN_PREFIX.length));
    if (raw.length < 6) {
      return null;
    }

    const salt0 = raw[0];
    const salt1 = raw[1];
    const encryptedLen = raw.length - 4;
    const keystream = deriveKeystream(salt0, salt1, encryptedLen + 2);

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

    const parsed = JSON.parse(new TextDecoder().decode(plainBytes)) as Partial<CompactPayload>;
    if (!parsed.gn || !parsed.rn) {
      return null;
    }

    const giverAvatar: AvatarId =
      parsed.ga && VALID_AVATARS.has(parsed.ga) ? parsed.ga : 'santa';
    const receiverAvatar: AvatarId =
      parsed.ra && VALID_AVATARS.has(parsed.ra) ? parsed.ra : 'snowman';

    return {
      giverName: parsed.gn,
      giverRole: parsed.gr ?? '',
      giverAvatar,
      receiverName: parsed.rn,
      receiverRole: parsed.rr ?? '',
      receiverAvatar,
      receiverWishlist: parsed.rw ?? '',
      exchange: {
        companyName: parsed.ec ?? '',
        eventTitle: parsed.et ?? 'Secret Santa Exchange',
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

export function buildRevealUrl(token: string): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('reveal', token);
  return url.toString();
}
