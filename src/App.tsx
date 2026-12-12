import { useEffect, useMemo, useState } from 'react';
import { DEFAULT_EXCHANGE_DETAILS, DEFAULT_PARTICIPANTS } from './data/defaultTeam';
import type { DrawState, ExchangeDetails, Participant } from './types/secretSanta';
import {
  decodeRevealToken,
  encodeRevealToken,
  generateSecretSantaDraw,
} from './utils/secretSantaCrypto';
import { SnowfallCanvas } from './components/SnowfallCanvas';
import { OrganizerStudio } from './components/OrganizerStudio';
import { RevealEnvelopeView } from './components/RevealEnvelopeView';
import { ParticipantPortalView } from './components/ParticipantPortalView';
import { FloatingBellsAudio } from './components/FloatingBellsAudio';
import { applyTimeOfDaySkyTheme } from './utils/skyTheme';

const STORAGE_KEY = 'wintergift_studio_state_v1';
const SESSION_UNLOCK_KEY = 'ewings_organizer_unlocked';
const PASSCODE_HASH_KEY = 'ewings_organizer_passcode_hash';
// SHA-256 of default organizer passcode "ewings2026"
const DEFAULT_PASSCODE_HASH = 'a0eaac0053939a456078caa5768e0be6c9a06c6786e5d5ea8ef2d614c177f839';

async function hashPasscode(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value.trim());
  if (window.crypto?.subtle) {
    const digest = await window.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback FNV-1a hex if subtle crypto is unavailable
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193);
  }
  return `fnv-${(h >>> 0).toString(16)}`;
}

interface PersistedStudioState {
  participants: Participant[];
  exchange: ExchangeDetails;
  draw: DrawState | null;
  needsRedraw: boolean;
}

// Refresh tokens cleanly without changing existing pairings when metadata updates or legacy wg1_ tokens are migrated
function refreshTokensForExistingDraw(
  nextParticipants: Participant[],
  nextExchange: ExchangeDetails,
  currentDraw: DrawState | null
): { draw: DrawState | null; needsRedraw: boolean } {
  if (!currentDraw) {
    return { draw: null, needsRedraw: false };
  }

  const byId = new Map(nextParticipants.map((p) => [p.id, p]));
  const assignmentByGiver = new Map(currentDraw.assignments.map((a) => [a.giverId, a]));

  const sameCount = currentDraw.assignments.length === nextParticipants.length;
  const allPresent = nextParticipants.every((p) => assignmentByGiver.has(p.id));
  if (!sameCount || !allPresent) {
    return { draw: currentDraw, needsRedraw: true };
  }

  let exclusionViolated = false;
  const updatedAssignments = currentDraw.assignments.map((assignment) => {
    const giver = byId.get(assignment.giverId);
    const receiver = byId.get(assignment.receiverId);
    if (!giver || !receiver) {
      exclusionViolated = true;
      return assignment;
    }
    if (giver.excludedIds.includes(receiver.id) || giver.id === receiver.id) {
      exclusionViolated = true;
    }

    const freshToken = encodeRevealToken({
      giverName: giver.name.trim(),
      giverRole: giver.role.trim(),
      giverAvatar: giver.avatar,
      receiverName: receiver.name.trim(),
      receiverRole: receiver.role.trim(),
      receiverAvatar: receiver.avatar,
      receiverWishlist: receiver.wishlist.trim(),
      exchange: nextExchange,
      drawId: currentDraw.drawId,
    });

    return { ...assignment, token: freshToken };
  });

  return {
    draw: { ...currentDraw, assignments: updatedAssignments },
    needsRedraw: exclusionViolated,
  };
}

function loadInitialState(): PersistedStudioState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedStudioState>;
      if (Array.isArray(parsed.participants) && parsed.participants.length >= 2) {
        const exchange = parsed.exchange ?? DEFAULT_EXCHANGE_DETAILS;
        const migratedExchange: ExchangeDetails = {
          ...exchange,
          companyName:
            exchange.companyName === 'Engineering & QA Team'
              ? DEFAULT_EXCHANGE_DETAILS.companyName
              : exchange.companyName,
          eventTitle:
            exchange.eventTitle === 'Winter Secret Santa 2026' ||
            exchange.eventTitle === 'Ewings Secret Santa'
              ? DEFAULT_EXCHANGE_DETAILS.eventTitle
              : exchange.eventTitle,
        };
        const exchangeChanged =
          migratedExchange.companyName !== exchange.companyName ||
          migratedExchange.eventTitle !== exchange.eventTitle;
        const storedDraw = parsed.draw ?? null;
        const hasLegacyTokens = Boolean(
          storedDraw?.assignments.some((a) => a.token.startsWith('wg1_'))
        );
        const migrated =
          storedDraw && (hasLegacyTokens || exchangeChanged)
            ? refreshTokensForExistingDraw(parsed.participants, migratedExchange, storedDraw)
            : { draw: storedDraw, needsRedraw: Boolean(parsed.needsRedraw) };

        return {
          participants: parsed.participants,
          exchange: migratedExchange,
          draw: migrated.draw,
          needsRedraw: Boolean(parsed.needsRedraw) || migrated.needsRedraw,
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return {
    participants: DEFAULT_PARTICIPANTS,
    exchange: DEFAULT_EXCHANGE_DETAILS,
    draw: null,
    needsRedraw: false,
  };
}

function getRevealParamFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('r') ?? params.get('reveal');
  const trimmed = raw?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

export default function App() {
  const [urlToken, setUrlToken] = useState<string | null>(() => getRevealParamFromUrl());
  const [previewToken, setPreviewToken] = useState<string | null>(null);
  const [studioState, setStudioState] = useState<PersistedStudioState>(() => loadInitialState());
  const [drawError, setDrawError] = useState<string | null>(null);
  const [isStudioUnlocked, setIsStudioUnlocked] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(SESSION_UNLOCK_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const syncSky = () => applyTimeOfDaySkyTheme(new Date());
    syncSky();
    const intervalId = window.setInterval(syncSky, 60_000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncSky();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setUrlToken(getRevealParamFromUrl());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(studioState));
    } catch {
      // Ignore quota errors
    }
  }, [studioState]);

  const activeToken = previewToken ?? urlToken;
  const decodedPayload = useMemo(
    () => (activeToken ? decodeRevealToken(activeToken) : null),
    [activeToken]
  );

  const handleUpdateParticipants = (nextParticipants: Participant[]) => {
    setDrawError(null);
    setStudioState((prev) => {
      const refreshed = refreshTokensForExistingDraw(
        nextParticipants,
        prev.exchange,
        prev.draw
      );
      return {
        ...prev,
        participants: nextParticipants,
        draw: refreshed.draw,
        needsRedraw: refreshed.needsRedraw,
      };
    });
  };

  const handleUpdateExchange = (nextExchange: ExchangeDetails) => {
    setStudioState((prev) => {
      const refreshed = refreshTokensForExistingDraw(
        prev.participants,
        nextExchange,
        prev.draw
      );
      return {
        ...prev,
        exchange: nextExchange,
        draw: refreshed.draw,
        needsRedraw: refreshed.needsRedraw,
      };
    });
  };

  const handleResetTeam = () => {
    setDrawError(null);
    setStudioState((prev) => ({
      ...prev,
      participants: DEFAULT_PARTICIPANTS,
      draw: null,
      needsRedraw: false,
    }));
  };

  const handleRunDraw = (): boolean => {
    const emptyName = studioState.participants.some((p) => p.name.trim().length === 0);
    if (emptyName) {
      setDrawError('Please fill in a name for every participant before running the draw.');
      return false;
    }

    const existingSentMap: Record<string, boolean> = {};
    studioState.draw?.assignments.forEach((a) => {
      existingSentMap[a.giverId] = a.sent;
    });

    const result = generateSecretSantaDraw(
      studioState.participants,
      studioState.exchange,
      existingSentMap
    );

    if (!result.ok) {
      setDrawError(result.reason);
      return false;
    }

    setDrawError(null);
    setStudioState((prev) => ({
      ...prev,
      draw: result.draw,
      needsRedraw: false,
    }));
    return true;
  };

  const handleToggleSent = (giverId: string) => {
    setStudioState((prev) => {
      if (!prev.draw) return prev;
      return {
        ...prev,
        draw: {
          ...prev.draw,
          assignments: prev.draw.assignments.map((a) =>
            a.giverId === giverId ? { ...a, sent: !a.sent } : a
          ),
        },
      };
    });
  };

  const handleExitReveal = () => {
    if (previewToken) {
      setPreviewToken(null);
      return;
    }
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete('r');
    cleanUrl.searchParams.delete('reveal');
    window.history.pushState({}, '', cleanUrl.toString());
    setUrlToken(null);
  };

  const handleVerifyPasscode = async (passcode: string): Promise<boolean> => {
    const enteredHash = await hashPasscode(passcode);
    let storedHash = DEFAULT_PASSCODE_HASH;
    try {
      storedHash = window.localStorage.getItem(PASSCODE_HASH_KEY) || DEFAULT_PASSCODE_HASH;
    } catch {
      // Fallback to default hash
    }
    // Also allow fallback comparison if subtle crypto was unavailable when default hash was computed
    const valid =
      enteredHash === storedHash ||
      (!window.crypto?.subtle && passcode.trim() === 'ewings2026');
    if (valid) {
      try {
        window.sessionStorage.setItem(SESSION_UNLOCK_KEY, '1');
      } catch {
        // Ignore session storage errors
      }
      setIsStudioUnlocked(true);
    }
    return valid;
  };

  const handleLockStudio = () => {
    try {
      window.sessionStorage.removeItem(SESSION_UNLOCK_KEY);
    } catch {
      // Ignore
    }
    setIsStudioUnlocked(false);
  };

  const handleUpdatePasscode = async (newPasscode: string): Promise<void> => {
    const nextHash = await hashPasscode(newPasscode);
    try {
      window.localStorage.setItem(PASSCODE_HASH_KEY, nextHash);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <SnowfallCanvas />
      <FloatingBellsAudio />
      {activeToken !== null ? (
        <RevealEnvelopeView
          key={activeToken}
          token={activeToken}
          payload={decodedPayload}
          isPreviewMode={previewToken !== null}
          onExitToStudio={handleExitReveal}
        />
      ) : isStudioUnlocked ? (
        <OrganizerStudio
          participants={studioState.participants}
          exchange={studioState.exchange}
          draw={studioState.draw}
          drawError={drawError}
          needsRedraw={studioState.needsRedraw}
          onUpdateParticipants={handleUpdateParticipants}
          onResetTeam={handleResetTeam}
          onUpdateExchange={handleUpdateExchange}
          onRunDraw={handleRunDraw}
          onToggleSent={handleToggleSent}
          onPreviewToken={(token) => setPreviewToken(token)}
          onLockStudio={handleLockStudio}
          onUpdatePasscode={handleUpdatePasscode}
        />
      ) : (
        <ParticipantPortalView
          exchange={studioState.exchange}
          onVerifyPasscode={handleVerifyPasscode}
        />
      )}
    </div>
  );
}
