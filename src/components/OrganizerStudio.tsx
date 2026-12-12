import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  Mail,
  Plus,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  ExternalLink,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { AVATAR_OPTIONS } from '../data/defaultTeam';
import type {
  AvatarId,
  DrawState,
  ExchangeDetails,
  Participant,
} from '../types/secretSanta';
import { buildRevealUrl, cryptoRandomInt } from '../utils/secretSantaCrypto';
import { downloadOrganizerCsv, downloadOrganizerPdf } from '../utils/exportHelpers';
import { WinterAvatar } from './WinterAvatar';
import { ExchangeRingVisualizer } from './ExchangeRingVisualizer';
import { BulkPasteModal } from './BulkPasteModal';

type StudioTab = 'participants' | 'urls' | 'details';
type SentFilter = 'all' | 'sent' | 'unsent';

interface OrganizerStudioProps {
  participants: Participant[];
  exchange: ExchangeDetails;
  draw: DrawState | null;
  drawError: string | null;
  needsRedraw: boolean;
  onUpdateParticipants: (next: Participant[]) => void;
  onResetTeam: () => void;
  onUpdateExchange: (next: ExchangeDetails) => void;
  onRunDraw: () => boolean;
  onToggleSent: (giverId: string) => void;
  onPreviewToken: (token: string) => void;
  onLockStudio: () => void;
  onUpdatePasscode: (newPasscode: string) => Promise<void>;
}

export const OrganizerStudio: React.FC<OrganizerStudioProps> = ({
  participants,
  exchange,
  draw,
  drawError,
  needsRedraw,
  onUpdateParticipants,
  onResetTeam,
  onUpdateExchange,
  onRunDraw,
  onToggleSent,
  onPreviewToken,
  onLockStudio,
  onUpdatePasscode,
}) => {
  const [activeTab, setActiveTab] = useState<StudioTab>(draw ? 'urls' : 'participants');
  const [showSpoilers, setShowSpoilers] = useState(false);
  const [sentFilter, setSentFilter] = useState<SentFilter>('all');
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [openAvatarForId, setOpenAvatarForId] = useState<string | null>(null);
  const [openExclusionForId, setOpenExclusionForId] = useState<string | null>(null);
  const [copiedState, setCopiedState] = useState<{ id: string; kind: 'url' | 'invite' } | null>(null);
  const [isShuffling, setIsShuffling] = useState(false);
  const [shuffleTick, setShuffleTick] = useState(0);
  const [newPasscode, setNewPasscode] = useState('');
  const [passcodeSaved, setPasscodeSaved] = useState(false);

  const studioRef = useRef<HTMLDivElement | null>(null);

  // Close popovers on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-popover-root="true"]')) {
        setOpenAvatarForId(null);
        setOpenExclusionForId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const totalExclusions = useMemo(
    () => participants.reduce((acc, p) => acc + p.excludedIds.length, 0),
    [participants]
  );

  const byId = useMemo(
    () => new Map(participants.map((p) => [p.id, p])),
    [participants]
  );

  const handleDrawClick = () => {
    if (isShuffling) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      const ok = onRunDraw();
      if (ok) setActiveTab('urls');
      return;
    }

    setIsShuffling(true);
    setShowSpoilers(false);
    const interval = window.setInterval(() => {
      setShuffleTick((t) => t + 1);
    }, 110);

    window.setTimeout(() => {
      window.clearInterval(interval);
      const ok = onRunDraw();
      setIsShuffling(false);
      if (ok) {
        setActiveTab('urls');
      }
    }, 850);
  };

  const handleFieldChange = (
    id: string,
    field: 'name' | 'role' | 'wishlist' | 'avatar',
    value: string
  ) => {
    onUpdateParticipants(
      participants.map((p) => (p.id === id ? { ...p, [field]: value } : p))
    );
  };

  const handleToggleExclusion = (giverId: string, targetId: string) => {
    onUpdateParticipants(
      participants.map((p) => {
        if (p.id !== giverId) return p;
        const exists = p.excludedIds.includes(targetId);
        return {
          ...p,
          excludedIds: exists
            ? p.excludedIds.filter((id) => id !== targetId)
            : [...p.excludedIds, targetId],
        };
      })
    );
  };

  const handleAddPerson = () => {
    const avatars: AvatarId[] = AVATAR_OPTIONS.map((a) => a.id);
    const nextAvatar = avatars[participants.length % avatars.length];
    const newPerson: Participant = {
      id: `emp-${Date.now()}-${cryptoRandomInt(999)}`,
      name: '',
      role: '',
      avatar: nextAvatar,
      wishlist: '',
      excludedIds: [],
    };
    onUpdateParticipants([...participants, newPerson]);
  };

  const handleRemovePerson = (id: string) => {
    if (participants.length <= 2) return;
    onUpdateParticipants(
      participants
        .filter((p) => p.id !== id)
        .map((p) => ({
          ...p,
          excludedIds: p.excludedIds.filter((exId) => exId !== id),
        }))
    );
  };

  const handleBulkApply = (entries: Participant[], mode: 'replace' | 'append') => {
    if (mode === 'replace') {
      onUpdateParticipants(entries);
    } else {
      onUpdateParticipants([...participants, ...entries]);
    }
  };

  const handleCopy = async (id: string, kind: 'url' | 'invite', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedState({ id, kind });
      window.setTimeout(() => {
        setCopiedState((curr) =>
          curr?.id === id && curr?.kind === kind ? null : curr
        );
      }, 1800);
    } catch {
      // Fallback ignored if clipboard denied
    }
  };

  const buildInviteMessage = (giverName: string, url: string) => {
    const first = giverName.trim().split(' ')[0] || giverName;
    const lines = [
      `Hi ${first}! Here is your private Secret Santa link for ${exchange.eventTitle || 'our gift exchange'}:`,
      url,
      '',
      [
        exchange.budget ? `Budget: ${exchange.budget}` : '',
        exchange.date ? `Date: ${exchange.date}` : '',
        exchange.location ? `Location: ${exchange.location}` : '',
      ]
        .filter(Boolean)
        .join(' · '),
      'Open the envelope to see who you got (keep it secret!).',
    ].filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''));
    return lines.join('\n');
  };

  const sentCount = draw ? draw.assignments.filter((a) => a.sent).length : 0;
  const unsentCount = draw ? draw.assignments.length - sentCount : 0;

  const filteredAssignments = useMemo(() => {
    if (!draw) return [];
    return draw.assignments.filter((a) => {
      if (sentFilter === 'sent') return a.sent;
      if (sentFilter === 'unsent') return !a.sent;
      return true;
    });
  }, [draw, sentFilter]);

  return (
    <div ref={studioRef} className="relative z-10 min-h-screen flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-[var(--sky-header-bg)] backdrop-blur-md border-b border-[var(--sky-header-border)] transition-colors">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('participants')}
            className="font-display text-xl font-bold tracking-tight text-[var(--sky-ink)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ewings Secret Santa is Here!
          </button>

          {/* Zone 2: Clean single-line text nav links */}
          <nav
            aria-label="Studio sections"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {(
              [
                { id: 'participants', label: 'Participants' },
                { id: 'urls', label: 'Personalized URLs' },
                { id: 'details', label: 'Exchange Details' },
              ] as const
            ).map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'text-[var(--sky-ink)] font-semibold'
                      : 'text-[var(--sky-ink-muted)] hover:text-[var(--sky-ink)]'
                  }`}
                >
                  {tab.label}
                  {isActive && (
                    <span className="absolute inset-x-0 -bottom-[1px] h-0.5 bg-[#F0544F] rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleDrawClick}
              disabled={isShuffling || participants.length < 2}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-[#F0544F] hover:bg-[#DC423D] active:scale-[0.98] disabled:opacity-50 transition-all shadow-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Shuffle className={`w-4 h-4 ${isShuffling ? 'animate-spin' : ''}`} />
              <span>{draw ? 'Redraw Names' : 'Draw Names'}</span>
            </button>
          </div>
        </div>

        {/* Mobile secondary tab row */}
        <div className="md:hidden border-t border-[var(--sky-header-border)] px-4 flex items-center gap-5 overflow-x-auto">
          {(
            [
              { id: 'participants', label: 'Participants' },
              { id: 'urls', label: 'Personalized URLs' },
              { id: 'details', label: 'Exchange Details' },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative py-2.5 text-sm whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-[var(--sky-ink)] font-semibold'
                    : 'text-[var(--sky-ink-muted)]'
                }`}
              >
                {tab.label}
                {isActive && (
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[#F0544F] rounded-full" />
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        {/* Animated Shuffle Overlay */}
        <AnimatePresence>
          {isShuffling && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 flex items-center justify-center bg-[#0F2438]/35 backdrop-blur-xs p-4"
            >
              <motion.div
                initial={{ scale: 0.94, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.96, opacity: 0 }}
                className="bg-white border border-[#CDE3F5] rounded-2xl p-8 max-w-md w-full text-center shadow-xl"
              >
                <div className="flex items-center justify-center gap-2 mb-5">
                  {AVATAR_OPTIONS.map((av, idx) => {
                    const activeIdx = shuffleTick % AVATAR_OPTIONS.length;
                    const highlighted = idx === activeIdx;
                    return (
                      <div
                        key={av.id}
                        className={`transition-transform duration-100 ${
                          highlighted ? 'scale-125 -translate-y-1.5' : 'opacity-65 scale-90'
                        }`}
                      >
                        <WinterAvatar avatar={av.id} size={38} />
                      </div>
                    );
                  })}
                </div>
                <h2 className="font-display text-2xl font-semibold text-[#0F2438]">
                  Shuffling Names Securely
                </h2>
                <p className="text-sm text-[#546E85] mt-1.5">
                  Checking pairing exclusions and sealing personalized winter envelopes...
                </p>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Draw Error Alert */}
        {drawError && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-sm text-[#991B1B]"
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#DC2626]" />
            <span>{drawError}</span>
          </div>
        )}

        {/* Redraw Reminder when participants or exclusions changed after draw */}
        {needsRedraw && draw && !drawError && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white border border-[#F5C2C0] px-4 py-3 text-sm text-[#0F2438]">
            <span>
              Participants or pairing exclusions changed since the last draw. Redraw to issue updated reveal links.
            </span>
            <button
              type="button"
              onClick={handleDrawClick}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#F0544F] text-white hover:bg-[#DC423D] transition-colors whitespace-nowrap cursor-pointer"
            >
              Redraw Now
            </button>
          </div>
        )}

        {/* TAB 1: PARTICIPANTS */}
        {activeTab === 'participants' && (
          <section aria-label="Participants">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
              <div>
                <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--sky-ink)] text-balance">
                  Team &amp; Pairing Rules
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-[var(--sky-ink-muted)] tabular-nums">
                  <span>{participants.length} participants</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {totalExclusions} {totalExclusions === 1 ? 'exclusion' : 'exclusions'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{draw && !needsRedraw ? 'Draw active' : 'Ready to draw'}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsBulkOpen(true)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium bg-white border border-[#CDE3F5] text-[#0F2438] hover:bg-[#F5FAFF] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-[#2D8FD5]" />
                  <span>Bulk Paste Names</span>
                </button>
                <button
                  type="button"
                  onClick={handleAddPerson}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium bg-white border border-[#CDE3F5] text-[#0F2438] hover:bg-[#F5FAFF] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 text-[#F0544F]" />
                  <span>Add Person</span>
                </button>
                <button
                  type="button"
                  onClick={onResetTeam}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium text-[#546E85] hover:text-[#0F2438] hover:bg-white/70 transition-colors whitespace-nowrap cursor-pointer"
                  title="Restore the default 7 team members"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reset Team</span>
                </button>
              </div>
            </div>

            {/* Participant Rows */}
            <div className="bg-white border border-[#CDE3F5] rounded-2xl shadow-sm divide-y divide-[#E6F1FA]">
              <div className="hidden lg:grid lg:grid-cols-12 gap-4 px-5 py-3 text-xs font-semibold text-[#546E85] bg-[#F7FBFF] rounded-t-2xl">
                <div className="col-span-5">Participant</div>
                <div className="col-span-5">Wishlist Hints (Optional)</div>
                <div className="col-span-2 text-right">Exclusions</div>
              </div>

              {participants.map((person, index) => {
                const isAvatarOpen = openAvatarForId === person.id;
                const isExclusionOpen = openExclusionForId === person.id;
                const otherPeople = participants.filter((p) => p.id !== person.id);

                return (
                  <div
                    key={person.id}
                    className="p-4 sm:px-5 grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4 items-center hover:bg-[#FAFDFE] transition-colors"
                  >
                    {/* Avatar + Name */}
                    <div className="lg:col-span-5 flex items-center gap-3">
                      <span className="text-xs font-mono-tabular text-[#94A3B8] w-5 shrink-0">
                        {String(index + 1).padStart(2, '0')}
                      </span>

                      <div className="relative" data-popover-root="true">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenExclusionForId(null);
                            setOpenAvatarForId(isAvatarOpen ? null : person.id);
                          }}
                          className="rounded-full ring-1 ring-[#CDE3F5] hover:ring-[#F0544F] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2D8FD5]"
                          title="Choose winter character avatar"
                          aria-label={`Change avatar for ${person.name || 'participant'}`}
                        >
                          <WinterAvatar avatar={person.avatar} size={42} />
                        </button>

                        {isAvatarOpen && (
                          <div className="absolute left-0 top-12 z-30 w-64 bg-white border border-[#CDE3F5] rounded-xl shadow-lg p-3">
                            <p className="text-xs font-semibold text-[#546E85] mb-2">
                              Select Winter Character
                            </p>
                            <div className="grid grid-cols-4 gap-2">
                              {AVATAR_OPTIONS.map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => {
                                    handleFieldChange(person.id, 'avatar', opt.id);
                                    setOpenAvatarForId(null);
                                  }}
                                  className={`flex flex-col items-center gap-1 p-1.5 rounded-lg border text-[10px] font-medium cursor-pointer transition-colors ${
                                    person.avatar === opt.id
                                      ? 'border-[#F0544F] bg-[#FFF5F5] text-[#0F2438]'
                                      : 'border-transparent hover:bg-[#F4FAFF] text-[#546E85]'
                                  }`}
                                >
                                  <WinterAvatar avatar={opt.id} size={32} />
                                  <span className="truncate w-full text-center">{opt.label}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      <input
                        type="text"
                        value={person.name}
                        onChange={(e) => handleFieldChange(person.id, 'name', e.target.value)}
                        placeholder="Full name"
                        aria-label={`Name for participant ${index + 1}`}
                        className="w-full min-w-0 rounded-lg border border-[#DCEEFB] bg-[#F9FCFF] px-3 py-2 text-sm font-medium text-[#0F2438] placeholder:text-[#94A3B8] focus:border-[#2D8FD5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2D8FD5]/15"
                      />
                    </div>

                    {/* Wishlist */}
                    <div className="lg:col-span-5 pl-8 lg:pl-0">
                      <input
                        type="text"
                        value={person.wishlist}
                        onChange={(e) => handleFieldChange(person.id, 'wishlist', e.target.value)}
                        placeholder="Coffee, desk gadgets, mystery books..."
                        aria-label={`Wishlist hints for ${person.name || `participant ${index + 1}`}`}
                        className="w-full rounded-lg border border-[#DCEEFB] bg-[#F9FCFF] px-3 py-2 text-sm text-[#334155] placeholder:text-[#94A3B8] focus:border-[#2D8FD5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2D8FD5]/15"
                      />
                    </div>

                    {/* Exclusions + Remove */}
                    <div className="lg:col-span-2 pl-8 lg:pl-0 flex items-center justify-between lg:justify-end gap-2">
                      <div className="relative" data-popover-root="true">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenAvatarForId(null);
                            setOpenExclusionForId(isExclusionOpen ? null : person.id);
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                            person.excludedIds.length > 0
                              ? 'border-[#F5B9B7] bg-[#FFF5F5] text-[#C93B36]'
                              : 'border-[#DCEEFB] bg-white text-[#546E85] hover:text-[#0F2438] hover:bg-[#F5FAFF]'
                          }`}
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          <span className="tabular-nums">
                            Exclude ({person.excludedIds.length})
                          </span>
                        </button>

                        {isExclusionOpen && (
                          <div className="absolute right-0 top-11 z-30 w-64 bg-white border border-[#CDE3F5] rounded-xl shadow-lg p-3">
                            <p className="text-xs font-semibold text-[#0F2438] mb-1">
                              Cannot draw:
                            </p>
                            <p className="text-[11px] text-[#546E85] mb-2.5">
                              Select anyone {person.name.split(' ')[0] || 'this person'} must not be matched with.
                            </p>
                            <div className="max-h-48 overflow-y-auto space-y-1">
                              {otherPeople.map((other) => {
                                const checked = person.excludedIds.includes(other.id);
                                return (
                                  <label
                                    key={other.id}
                                    className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-[#F4FAFF] cursor-pointer text-xs text-[#0F2438]"
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => handleToggleExclusion(person.id, other.id)}
                                      className="rounded border-[#94B8D7] text-[#F0544F] focus:ring-[#F0544F]"
                                    />
                                    <span className="truncate">{other.name || 'Unnamed'}</span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemovePerson(person.id)}
                        disabled={participants.length <= 2}
                        title={
                          participants.length <= 2
                            ? 'At least 2 participants are required'
                            : `Remove ${person.name || 'participant'}`
                        }
                        aria-label={`Remove ${person.name || 'participant'}`}
                        className="p-2 rounded-lg text-[#94A3B8] hover:text-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-30 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* TAB 2: PERSONALIZED URLS & EXCHANGE RING */}
        {activeTab === 'urls' && (
          <section aria-label="Personalized URLs">
            {!draw ? (
              <div className="bg-white border border-[#CDE3F5] rounded-2xl p-10 text-center max-w-xl mx-auto shadow-sm">
                <div className="flex justify-center gap-2 mb-5">
                  <WinterAvatar avatar="santa" size={48} />
                  <WinterAvatar avatar="penguin" size={48} />
                  <WinterAvatar avatar="reindeer" size={48} />
                </div>
                <h2 className="font-display text-2xl font-semibold text-[#0F2438]">
                  No Draw Generated Yet
                </h2>
                <p className="text-sm text-[#546E85] mt-2">
                  Run the cryptographically random draw to create spoiler-free personalized reveal URLs for every team member.
                </p>
                <button
                  type="button"
                  onClick={handleDrawClick}
                  className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#F0544F] hover:bg-[#DC423D] transition-colors cursor-pointer"
                >
                  <Shuffle className="w-4 h-4" />
                  <span>Draw Names Now</span>
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
                  <div>
                    <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--sky-ink)] text-balance">
                      Personalized Reveal Links
                    </h1>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-[var(--sky-ink-muted)] tabular-nums">
                      <span>{draw.assignments.length} envelopes sealed</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {sentCount} of {draw.assignments.length} sent
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{showSpoilers ? 'Spoilers visible' : 'Spoiler-free mode'}</span>
                    </div>
                  </div>

                  {/* Toolbar Actions */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowSpoilers((prev) => !prev)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                        showSpoilers
                          ? 'bg-[#FFF5F5] border-[#F5B9B7] text-[#C93B36]'
                          : 'bg-white border-[#CDE3F5] text-[#0F2438] hover:bg-[#F5FAFF]'
                      }`}
                    >
                      {showSpoilers ? (
                        <>
                          <EyeOff className="w-4 h-4" />
                          <span>Hide Spoilers</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-4 h-4 text-[#2D8FD5]" />
                          <span>Show Spoilers</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        downloadOrganizerCsv(participants, draw, exchange, showSpoilers)
                      }
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium bg-white border border-[#CDE3F5] text-[#0F2438] hover:bg-[#F5FAFF] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Download className="w-4 h-4 text-[#2D8FD5]" />
                      <span>Download CSV</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        downloadOrganizerPdf(participants, draw, exchange, showSpoilers)
                      }
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium bg-white border border-[#CDE3F5] text-[#0F2438] hover:bg-[#F5FAFF] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <FileText className="w-4 h-4 text-[#F0544F]" />
                      <span>Download PDF</span>
                    </button>
                  </div>
                </div>

                {/* 2-Column Split: Exchange Ring + Links List */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-5">
                    <ExchangeRingVisualizer
                      participants={participants}
                      draw={draw}
                      showSpoilers={showSpoilers}
                    />
                  </div>

                  <div className="lg:col-span-7 bg-white border border-[#CDE3F5] rounded-2xl shadow-sm overflow-hidden">
                    {/* Filter Header */}
                    <div className="px-5 py-3.5 border-b border-[#E6F1FA] bg-[#F7FBFF] flex flex-wrap items-center justify-between gap-3">
                      <div className="inline-flex items-center gap-1 p-1 bg-[#EBF4FC] rounded-lg">
                        {(
                          [
                            { id: 'all', label: `All (${draw.assignments.length})` },
                            { id: 'unsent', label: `Not Sent (${unsentCount})` },
                            { id: 'sent', label: `Sent (${sentCount})` },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setSentFilter(opt.id)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
                              sentFilter === opt.id
                                ? 'bg-white text-[#0F2438] shadow-xs'
                                : 'text-[#546E85] hover:text-[#0F2438]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      <span className="text-xs text-[#546E85]">
                        Each link works on any device
                      </span>
                    </div>

                    {/* Links List */}
                    {filteredAssignments.length === 0 ? (
                      <div className="p-8 text-center text-sm text-[#546E85]">
                        No participants match the selected filter.
                      </div>
                    ) : (
                      <div className="divide-y divide-[#E6F1FA]">
                        {filteredAssignments.map((assignment) => {
                          const giver = byId.get(assignment.giverId);
                          const receiver = byId.get(assignment.receiverId);
                          if (!giver) return null;

                          const revealUrl = buildRevealUrl(assignment.token);
                          const isUrlCopied =
                            copiedState?.id === giver.id && copiedState.kind === 'url';
                          const isInviteCopied =
                            copiedState?.id === giver.id && copiedState.kind === 'invite';

                          return (
                            <div
                              key={assignment.giverId}
                              className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAFDFE] transition-colors"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <WinterAvatar avatar={giver.avatar} size={42} />
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-[#0F2438] truncate">
                                    {giver.name || 'Unnamed'}
                                  </p>
                                  <p className="text-xs text-[#546E85] truncate">
                                    {showSpoilers && receiver ? (
                                      <span className="text-[#C93B36] font-medium">
                                        Buys for {receiver.name}
                                      </span>
                                    ) : (
                                      <span>Match hidden</span>
                                    )}
                                  </p>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => onToggleSent(giver.id)}
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                                    assignment.sent
                                      ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]'
                                      : 'bg-white border-[#DCEEFB] text-[#546E85] hover:text-[#0F2438]'
                                  }`}
                                >
                                  {assignment.sent && <Check className="w-3.5 h-3.5" />}
                                  <span>{assignment.sent ? 'Sent' : 'Mark Sent'}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleCopy(giver.id, 'url', revealUrl)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#F0F7FD] hover:bg-[#E1F0FB] text-[#0F2438] transition-colors whitespace-nowrap cursor-pointer"
                                >
                                  {isUrlCopied ? (
                                    <>
                                      <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                                      <span>Copied URL</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3.5 h-3.5 text-[#2D8FD5]" />
                                      <span>Copy URL</span>
                                    </>
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopy(
                                      giver.id,
                                      'invite',
                                      buildInviteMessage(giver.name, revealUrl)
                                    )
                                  }
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#F0F7FD] hover:bg-[#E1F0FB] text-[#0F2438] transition-colors whitespace-nowrap cursor-pointer"
                                >
                                  {isInviteCopied ? (
                                    <>
                                      <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                                      <span>Copied Invite</span>
                                    </>
                                  ) : (
                                    <>
                                      <Mail className="w-3.5 h-3.5 text-[#F0544F]" />
                                      <span>Copy Invite</span>
                                    </>
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => onPreviewToken(assignment.token)}
                                  title="Preview this participant's 3D envelope"
                                  aria-label={`Preview envelope for ${giver.name}`}
                                  className="p-1.5 rounded-lg border border-[#DCEEFB] text-[#546E85] hover:text-[#0F2438] hover:bg-[#F5FAFF] transition-colors cursor-pointer"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </section>
        )}

        {/* TAB 3: EXCHANGE DETAILS */}
        {activeTab === 'details' && (
          <section aria-label="Exchange Details">
            <div className="mb-6">
              <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[var(--sky-ink)] text-balance">
                Exchange Details
              </h1>
              <p className="text-sm text-[var(--sky-ink-muted)] mt-1.5">
                These details are embedded into every personalized reveal envelope and PDF keepsake.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 bg-white border border-[#CDE3F5] rounded-2xl p-6 shadow-sm space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="detail-company"
                      className="block text-xs font-semibold text-[#546E85] mb-1.5"
                    >
                      Company / Team Name
                    </label>
                    <input
                      id="detail-company"
                      type="text"
                      value={exchange.companyName}
                      onChange={(e) =>
                        onUpdateExchange({ ...exchange, companyName: e.target.value })
                      }
                      placeholder="Ewings"
                      className="w-full rounded-xl border border-[#CDE3F5] bg-[#F8FBFF] px-3.5 py-2.5 text-sm text-[#0F2438] focus:border-[#2D8FD5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2D8FD5]/15"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="detail-title"
                      className="block text-xs font-semibold text-[#546E85] mb-1.5"
                    >
                      Event Title
                    </label>
                    <input
                      id="detail-title"
                      type="text"
                      value={exchange.eventTitle}
                      onChange={(e) =>
                        onUpdateExchange({ ...exchange, eventTitle: e.target.value })
                      }
                      placeholder="Ewings Secret Santa is Here!"
                      className="w-full rounded-xl border border-[#CDE3F5] bg-[#F8FBFF] px-3.5 py-2.5 text-sm text-[#0F2438] focus:border-[#2D8FD5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2D8FD5]/15"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label
                      htmlFor="detail-budget"
                      className="block text-xs font-semibold text-[#546E85] mb-1.5"
                    >
                      Gift Budget
                    </label>
                    <input
                      id="detail-budget"
                      type="text"
                      value={exchange.budget}
                      onChange={(e) =>
                        onUpdateExchange({ ...exchange, budget: e.target.value })
                      }
                      placeholder="$25 · LKR 7,500"
                      className="w-full rounded-xl border border-[#CDE3F5] bg-[#F8FBFF] px-3.5 py-2.5 text-sm text-[#0F2438] focus:border-[#2D8FD5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2D8FD5]/15"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="detail-date"
                      className="block text-xs font-semibold text-[#546E85] mb-1.5"
                    >
                      Exchange Date
                    </label>
                    <input
                      id="detail-date"
                      type="text"
                      value={exchange.date}
                      onChange={(e) =>
                        onUpdateExchange({ ...exchange, date: e.target.value })
                      }
                      placeholder="December 23, 2026"
                      className="w-full rounded-xl border border-[#CDE3F5] bg-[#F8FBFF] px-3.5 py-2.5 text-sm text-[#0F2438] focus:border-[#2D8FD5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2D8FD5]/15"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="detail-location"
                      className="block text-xs font-semibold text-[#546E85] mb-1.5"
                    >
                      Location &amp; Time
                    </label>
                    <input
                      id="detail-location"
                      type="text"
                      value={exchange.location}
                      onChange={(e) =>
                        onUpdateExchange({ ...exchange, location: e.target.value })
                      }
                      placeholder="Main Lounge · 4:00 PM"
                      className="w-full rounded-xl border border-[#CDE3F5] bg-[#F8FBFF] px-3.5 py-2.5 text-sm text-[#0F2438] focus:border-[#2D8FD5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2D8FD5]/15"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="detail-note"
                    className="block text-xs font-semibold text-[#546E85] mb-1.5"
                  >
                    Organizer Note
                  </label>
                  <textarea
                    id="detail-note"
                    rows={3}
                    value={exchange.organizerNote}
                    onChange={(e) =>
                      onUpdateExchange({ ...exchange, organizerNote: e.target.value })
                    }
                    placeholder="Optional rules, wrapping tips, or party notes..."
                    className="w-full rounded-xl border border-[#CDE3F5] bg-[#F8FBFF] px-3.5 py-2.5 text-sm text-[#0F2438] focus:border-[#2D8FD5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2D8FD5]/15"
                  />
                </div>

                {/* Organizer Passcode Update */}
                <div className="pt-4 border-t border-[#E6F1FA]">
                  <label
                    htmlFor="update-passcode"
                    className="block text-xs font-semibold text-[#546E85] mb-1.5"
                  >
                    Organizer Passcode
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      id="update-passcode"
                      type="password"
                      value={newPasscode}
                      onChange={(e) => {
                        setNewPasscode(e.target.value);
                        if (passcodeSaved) setPasscodeSaved(false);
                      }}
                      placeholder="Set a new organizer passcode..."
                      className="flex-1 min-w-0 rounded-xl border border-[#CDE3F5] bg-[#F8FBFF] px-3.5 py-2 text-sm text-[#0F2438] focus:border-[#2D8FD5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2D8FD5]/15"
                    />
                    <button
                      type="button"
                      disabled={newPasscode.trim().length < 4}
                      onClick={async () => {
                        await onUpdatePasscode(newPasscode.trim());
                        setNewPasscode('');
                        setPasscodeSaved(true);
                        window.setTimeout(() => setPasscodeSaved(false), 2200);
                      }}
                      className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#0F2438] hover:bg-[#1E3A56] text-white disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {passcodeSaved ? 'Passcode Updated' : 'Update Passcode'}
                    </button>
                  </div>
                  <p className="text-[11px] text-[#546E85] mt-1.5">
                    Protects the Organizer Studio if someone opens the root URL without a reveal token.
                  </p>
                </div>
              </div>

              {/* Live Preview Card */}
              <div className="lg:col-span-5 bg-white border border-[#CDE3F5] rounded-2xl p-6 shadow-sm">
                <p className="text-xs font-semibold text-[#F0544F] mb-1">
                  {exchange.companyName || 'Team Exchange'}
                </p>
                <h2 className="font-display text-2xl font-semibold text-[#0F2438]">
                  {exchange.eventTitle || 'Secret Santa Exchange'}
                </h2>

                <div className="mt-5 pt-4 border-t border-[#E6F1FA] space-y-3 text-sm">
                  <div className="flex justify-between gap-4">
                    <span className="text-[#546E85]">Budget</span>
                    <span className="font-medium text-[#0F2438] text-right">
                      {exchange.budget || 'Not specified'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-[#546E85]">Date</span>
                    <span className="font-medium text-[#0F2438] text-right">
                      {exchange.date || 'Not specified'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-[#546E85]">Location</span>
                    <span className="font-medium text-[#0F2438] text-right">
                      {exchange.location || 'Not specified'}
                    </span>
                  </div>
                </div>

                {exchange.organizerNote && (
                  <div className="mt-5 pt-4 border-t border-[#E6F1FA]">
                    <p className="text-xs font-semibold text-[#546E85] mb-1">
                      Note from the organizer
                    </p>
                    <p className="text-sm text-[#334155] leading-relaxed">
                      {exchange.organizerNote}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="max-w-6xl w-full mx-auto px-4 sm:px-6 pb-8 pt-2 flex items-center justify-between text-xs text-[var(--sky-ink-subtle)]">
        <span>Ewings Secret Santa is Here!</span>
        <button
          type="button"
          onClick={onLockStudio}
          className="inline-flex items-center gap-1.5 text-[var(--sky-ink-subtle)] hover:text-[var(--sky-ink)] transition-colors cursor-pointer"
        >
          <Lock className="w-3.5 h-3.5" />
          <span>Lock Studio</span>
        </button>
      </footer>

      <BulkPasteModal
        isOpen={isBulkOpen}
        onClose={() => setIsBulkOpen(false)}
        onApply={handleBulkApply}
      />
    </div>
  );
};
