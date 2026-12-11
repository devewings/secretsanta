import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Copy,
  FileDown,
  Gift,
  MapPin,
  Wallet,
  AlertTriangle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { RevealPayload } from '../types/secretSanta';
import { downloadKeepsakePdf } from '../utils/exportHelpers';
import {
  fetchEnvelopeOpenedRemote,
  markEnvelopeOpenedLocally,
  saveEnvelopeOpenedRemote,
  wasEnvelopeOpenedLocally,
} from '../utils/envelopeReceiptStore';
import { WinterAvatar } from './WinterAvatar';

interface RevealEnvelopeViewProps {
  token: string;
  payload: RevealPayload | null;
  isPreviewMode?: boolean;
  onExitToStudio: () => void;
}

type EnvelopePhase = 'sealed' | 'opening' | 'revealed';

export const RevealEnvelopeView: React.FC<RevealEnvelopeViewProps> = ({
  token,
  payload,
  isPreviewMode = false,
  onExitToStudio,
}) => {
  const hasPayload = payload !== null;
  const initiallyOpened = !isPreviewMode && hasPayload && wasEnvelopeOpenedLocally(token);

  const [phase, setPhase] = useState<EnvelopePhase>(() =>
    initiallyOpened ? 'revealed' : 'sealed'
  );
  const [checkingStatus, setCheckingStatus] = useState<boolean>(
    () => !isPreviewMode && hasPayload && !initiallyOpened
  );
  const avatarWrapRef = useRef<HTMLDivElement | null>(null);
  const [copiedReminder, setCopiedReminder] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  useEffect(() => {
    if (isPreviewMode || !hasPayload || initiallyOpened) {
      return;
    }
    let cancelled = false;
    fetchEnvelopeOpenedRemote(token)
      .then((opened) => {
        if (cancelled) return;
        if (opened) {
          setPhase('revealed');
        }
        setCheckingStatus(false);
      })
      .catch(() => {
        if (!cancelled) {
          setCheckingStatus(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token, isPreviewMode, hasPayload, initiallyOpened]);

  if (!payload) {
    return (
      <div className="relative z-10 min-h-[100dvh] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-[#CDE3F5] rounded-2xl p-8 text-center shadow-sm">
          <div className="w-12 h-12 rounded-full bg-[#FEF2F2] text-[#F0544F] flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-semibold text-[#0F2438]">
            Invalid Reveal Link
          </h1>
          <p className="text-sm text-[#546E85] mt-2 leading-relaxed">
            This Secret Santa link appears incomplete or damaged. Ask your organizer to copy your personal reveal URL again.
          </p>
          <button
            type="button"
            onClick={onExitToStudio}
            className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#F0544F] hover:bg-[#DC423D] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isPreviewMode ? 'Back to Studio' : 'Back to Event Home'}</span>
          </button>
        </div>
      </div>
    );
  }

  const handleOpenEnvelope = () => {
    if (phase !== 'sealed') return;
    if (!isPreviewMode) {
      markEnvelopeOpenedLocally(token);
      saveEnvelopeOpenedRemote(token).catch(() => {
        // Structured error already logged inside handleFirestoreError
      });
    }
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setPhase('revealed');
      return;
    }

    setPhase('opening');
    window.setTimeout(() => {
      setPhase('revealed');
    }, 1050);
  };

  const handleCopyReminder = async () => {
    const lines = [
      `My Secret Santa Match (${payload.exchange.eventTitle || 'Gift Exchange'})`,
      `Recipient: ${payload.receiverName}`,
      payload.receiverWishlist ? `Wishlist hints: ${payload.receiverWishlist}` : '',
      payload.exchange.budget ? `Budget: ${payload.exchange.budget}` : '',
      payload.exchange.date ? `Date: ${payload.exchange.date}` : '',
      payload.exchange.location ? `Location: ${payload.exchange.location}` : '',
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedReminder(true);
      window.setTimeout(() => setCopiedReminder(false), 2000);
    } catch {
      // Clipboard denied fallback
    }
  };

  const handleDownloadPdf = async () => {
    if (isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    try {
      const svgEl = avatarWrapRef.current?.querySelector('svg') ?? null;
      await downloadKeepsakePdf(payload, svgEl);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const isFlapOpen = phase === 'opening' || phase === 'revealed';
  const giverFirstName = payload.giverName.trim().split(/\s+/)[0] || payload.giverName;

  const subtleFooter = isPreviewMode ? (
    <button
      type="button"
      onClick={onExitToStudio}
      className="text-xs font-medium text-[#546E85] hover:text-[#0F2438] underline underline-offset-4 cursor-pointer"
    >
      Return to Organizer Studio
    </button>
  ) : (
    <p className="text-xs text-[#546E85]">
      Keep your match secret until the exchange!
    </p>
  );

  return (
    <div className="relative z-10 min-h-[100dvh] flex flex-col">
      {/* Preview Banner when opened from Organizer Studio */}
      {isPreviewMode && (
        <div className="bg-[#0F2438] text-white px-4 py-2.5">
          <div className="max-w-4xl mx-auto flex items-center justify-between gap-4 text-xs sm:text-sm">
            <span>
              Previewing personalized envelope for{' '}
              <strong className="font-semibold">{payload.giverName}</strong>
            </span>
            <button
              type="button"
              onClick={onExitToStudio}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/15 hover:bg-white/25 font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Studio</span>
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 flex flex-col items-stretch sm:items-center justify-start sm:justify-center p-0 sm:px-4 sm:py-10">
        {/* Interactive 3D Envelope or Revealed Match Card */}
        <AnimatePresence mode="wait">
          {checkingStatus ? (
            <motion.div
              key="checking-stage"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
              className="flex-1 sm:flex-initial w-full sm:max-w-lg sm:mx-auto bg-white border-0 sm:border sm:border-[#CDE3F5] rounded-none sm:rounded-3xl shadow-none sm:shadow-lg overflow-hidden flex flex-col"
            >
              <div className="h-2 bg-[#F0544F] shrink-0" />
              <div className="flex-1 p-6 pb-24 sm:p-8 flex flex-col items-center text-center">
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F2438] text-balance">
                  {payload.exchange.eventTitle || 'Ewings Secret Santa'}
                </h1>
                <div className="flex-1 min-h-[260px] flex flex-col items-center justify-center gap-3 text-[#546E85]">
                  <Gift className="w-7 h-7 text-[#F0544F] animate-pulse" />
                  <p className="text-sm font-medium">Loading your envelope...</p>
                </div>
              </div>
            </motion.div>
          ) : phase !== 'revealed' ? (
            <motion.div
              key="envelope-stage"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -16, transition: { duration: 0.25 } }}
              className="flex-1 sm:flex-initial w-full sm:max-w-lg sm:mx-auto bg-white border-0 sm:border sm:border-[#CDE3F5] rounded-none sm:rounded-3xl shadow-none sm:shadow-lg flex flex-col"
            >
              <div className="h-2 bg-[#F0544F] rounded-none sm:rounded-t-3xl shrink-0" />
              <div className="flex-1 p-6 pb-24 sm:p-8 flex flex-col items-center justify-between sm:justify-start">
                <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F2438] text-center text-balance mb-4">
                  {payload.exchange.eventTitle || 'Ewings Secret Santa'}
                </h1>
                <div className="w-full my-auto sm:my-0 flex flex-col items-center">
              {/* 3D Envelope Container */}
              <div className="envelope-scene w-full pt-8 pb-6">
                <div className="relative mx-auto w-full h-[270px] sm:h-[290px] preserve-3d">
                  {/* Back Interior of Envelope */}
                  <div className="absolute inset-0 rounded-2xl bg-[#E3F1FC] border border-[#BFDDF5] shadow-lg overflow-hidden">
                    <div
                      className="absolute inset-0 opacity-45"
                      style={{
                        backgroundImage:
                          'repeating-linear-gradient(135deg, #D2E9FA 0px, #D2E9FA 10px, transparent 10px, transparent 20px)',
                      }}
                    />
                  </div>

                  {/* Sliding Match Card Inside Pocket */}
                  <motion.div
                    initial={{ y: 14, opacity: 0.95 }}
                    animate={
                      isFlapOpen
                        ? { y: -115, opacity: 1 }
                        : { y: 14, opacity: 0.95 }
                    }
                    transition={{
                      delay: isFlapOpen ? 0.34 : 0,
                      duration: 0.62,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="absolute left-5 right-5 top-5 h-[220px] rounded-xl bg-white border border-[#CDE3F5] shadow-md p-5 flex flex-col items-center justify-center text-center"
                    style={{ zIndex: isFlapOpen ? 25 : 10 }}
                  >
                    <WinterAvatar avatar={payload.receiverAvatar} size={56} />
                    <p className="text-xs font-semibold text-[#2D8FD5] mt-2.5">
                      {giverFirstName}, you are buying a gift for
                    </p>
                    <p className="font-display text-2xl font-semibold text-[#0F2438] mt-0.5">
                      {payload.receiverName}
                    </p>
                  </motion.div>

                  {/* Front Pocket (SVG Crisp Folds + Airmail Coral Trim) */}
                  <div
                    className="absolute inset-0 rounded-2xl overflow-hidden pointer-events-none"
                    style={{ zIndex: 20 }}
                  >
                    <svg
                      viewBox="0 0 440 290"
                      preserveAspectRatio="none"
                      className="w-full h-full"
                    >
                      {/* Left & Right side flaps */}
                      <polygon points="0,0 220,152 0,290" fill="#F8FCFF" stroke="#CDE3F5" strokeWidth="1.5" />
                      <polygon points="440,0 220,152 440,290" fill="#F3F9FE" stroke="#CDE3F5" strokeWidth="1.5" />
                      {/* Bottom pocket flap */}
                      <polygon points="0,290 220,136 440,290" fill="#FFFFFF" stroke="#CDE3F5" strokeWidth="1.5" />
                      {/* Coral-red decorative bottom accent rule */}
                      <line x1="24" y1="274" x2="416" y2="274" stroke="#F0544F" strokeWidth="2.5" strokeDasharray="8 6" opacity="0.55" />
                    </svg>

                    {/* Addressed label on pocket */}
                    <div className="absolute bottom-6 inset-x-0 text-center px-6">
                      <p className="text-[11px] font-medium text-[#546E85]">
                        Deliver to <span className="font-semibold text-[#0F2438]">{payload.giverName}</span>
                      </p>
                    </div>
                  </div>

                  {/* Top Triangular Flap (3D RotateX) */}
                  <motion.div
                    initial={{ rotateX: 0 }}
                    animate={{ rotateX: isFlapOpen ? 176 : 0 }}
                    transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
                    style={{
                      transformOrigin: 'top center',
                      transformStyle: 'preserve-3d',
                      zIndex: isFlapOpen ? 5 : 30,
                    }}
                    className="absolute inset-x-0 top-0 h-[168px]"
                  >
                    {/* Front of Top Flap */}
                    <div className="absolute inset-0 backface-hidden">
                      <svg
                        viewBox="0 0 440 168"
                        preserveAspectRatio="none"
                        className="w-full h-full drop-shadow-sm"
                      >
                        <polygon
                          points="0,0 440,0 220,162"
                          fill="#FFFFFF"
                          stroke="#CDE3F5"
                          strokeWidth="1.5"
                        />
                        <polyline
                          points="18,6 220,148 422,6"
                          fill="none"
                          stroke="#E8F4FD"
                          strokeWidth="3"
                        />
                      </svg>

                      {/* Clickable Coral-Red Gift Seal */}
                      <button
                        type="button"
                        onClick={handleOpenEnvelope}
                        aria-label="Break gift seal and open envelope"
                        className="absolute left-1/2 bottom-0 -translate-x-1/2 translate-y-1/4 w-16 h-16 rounded-full bg-[#F0544F] hover:bg-[#DC423D] active:scale-95 text-white shadow-md ring-4 ring-white flex flex-col items-center justify-center transition-all cursor-pointer focus:outline-none focus-visible:ring-[#2D8FD5]"
                      >
                        <Gift className="w-6 h-6" />
                        <span className="text-[9px] font-bold tracking-wider uppercase mt-0.5">
                          Open
                        </span>
                      </button>
                    </div>

                    {/* Inside Back of Top Flap (visible once folded open) */}
                    <div
                      className="absolute inset-0 backface-hidden"
                      style={{ transform: 'rotateX(180deg)' }}
                    >
                      <svg
                        viewBox="0 0 440 168"
                        preserveAspectRatio="none"
                        className="w-full h-full"
                      >
                        <polygon
                          points="0,0 440,0 220,162"
                          fill="#E3F1FC"
                          stroke="#BFDDF5"
                          strokeWidth="1.5"
                        />
                      </svg>
                    </div>
                  </motion.div>
                </div>
              </div>

              {/* Primary CTA Button below envelope */}
              <button
                type="button"
                onClick={handleOpenEnvelope}
                disabled={phase !== 'sealed'}
                className="mt-4 inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl text-base font-semibold text-white bg-[#F0544F] hover:bg-[#DC423D] active:scale-[0.98] disabled:opacity-60 shadow-md transition-all cursor-pointer"
              >
                <Gift className="w-5 h-5" />
                <span>{phase === 'opening' ? 'Opening Envelope...' : 'Find Out Who You Got'}</span>
              </button>

                  <p className="text-xs text-[#546E85] mt-3 text-center">
                    Click the gift seal or button above to reveal your match.
                  </p>
                </div>

                <div className="sm:hidden mt-6 text-center">{subtleFooter}</div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="revealed-card"
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="flex-1 sm:flex-initial w-full sm:max-w-lg sm:mx-auto bg-white border-0 sm:border sm:border-[#CDE3F5] rounded-none sm:rounded-3xl shadow-none sm:shadow-lg overflow-hidden flex flex-col"
            >
              {/* Coral Top Ribbon */}
              <div className="h-2 bg-[#F0544F] shrink-0" />

              <div className="flex-1 flex flex-col justify-between p-6 pb-24 sm:p-8 sm:pb-8">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F2438] text-center text-balance pb-5 mb-6 border-b border-[#E6F1FA]">
                    {payload.exchange.eventTitle || 'Ewings Secret Santa'}
                  </h1>

                  {/* Match Highlight */}
                  <div className="flex flex-col items-center text-center pb-6 border-b border-[#E6F1FA]">
                    <div
                      ref={avatarWrapRef}
                      className="ring-4 ring-[#EAF5FD] rounded-full p-1 bg-white"
                    >
                      <WinterAvatar avatar={payload.receiverAvatar} size={88} />
                    </div>
                  <p className="mt-4 text-sm font-semibold text-[#2D8FD5]">
                    {giverFirstName}, you are buying a gift for
                  </p>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0F2438] mt-1 text-balance">
                    {payload.receiverName}
                  </h2>
                </div>

                {/* Wishlist Hints */}
                <div className="py-5 border-b border-[#E6F1FA]">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[#546E85] mb-1.5">
                    Wishlist Hints
                  </h3>
                  <p className="text-sm text-[#0F2438] leading-relaxed">
                    {payload.receiverWishlist
                      ? payload.receiverWishlist
                      : 'No specific hints listed — feel free to surprise them with something thoughtful!'}
                  </p>
                </div>

                {/* Exchange Metadata */}
                <div className="py-5 space-y-3 text-sm">
                  {payload.exchange.budget && (
                    <div className="flex items-start gap-3">
                      <Wallet className="w-4 h-4 text-[#F0544F] mt-0.5 shrink-0" />
                      <div>
                        <span className="text-[#546E85]">Budget: </span>
                        <span className="font-semibold text-[#0F2438]">
                          {payload.exchange.budget}
                        </span>
                      </div>
                    </div>
                  )}

                  {payload.exchange.date && (
                    <div className="flex items-start gap-3">
                      <Calendar className="w-4 h-4 text-[#2D8FD5] mt-0.5 shrink-0" />
                      <div>
                        <span className="text-[#546E85]">Date: </span>
                        <span className="font-semibold text-[#0F2438]">
                          {payload.exchange.date}
                        </span>
                      </div>
                    </div>
                  )}

                  {payload.exchange.location && (
                    <div className="flex items-start gap-3">
                      <MapPin className="w-4 h-4 text-[#2D8FD5] mt-0.5 shrink-0" />
                      <div>
                        <span className="text-[#546E85]">Location: </span>
                        <span className="font-semibold text-[#0F2438]">
                          {payload.exchange.location}
                        </span>
                      </div>
                    </div>
                  )}

                  {payload.exchange.organizerNote && (
                    <div className="mt-3 rounded-xl bg-[#F4FAFF] border border-[#DCEEFB] px-4 py-3 text-xs sm:text-sm text-[#334155] leading-relaxed">
                      {payload.exchange.organizerNote}
                    </div>
                  )}
                </div>

                </div>

                {/* Action Buttons: Copy Private Reminder & Download PDF Keepsake */}
                <div className="pt-2">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <button
                      type="button"
                      onClick={handleCopyReminder}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#F0F7FD] hover:bg-[#E1F0FB] text-[#0F2438] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {copiedReminder ? (
                        <>
                          <Check className="w-4 h-4 text-[#16A34A]" />
                          <span>Copied Reminder</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4 text-[#2D8FD5]" />
                          <span>Copy Private Reminder</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadPdf}
                      disabled={isDownloadingPdf}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#F0544F] hover:bg-[#DC423D] disabled:opacity-70 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <FileDown className="w-4 h-4" />
                      <span>{isDownloadingPdf ? 'Saving PDF...' : 'Download PDF'}</span>
                    </button>
                  </div>

                  <div className="sm:hidden mt-6 text-center">{subtleFooter}</div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Subtle Desktop Footer */}
        <div className="hidden sm:block mt-8 text-center">{subtleFooter}</div>
      </main>
    </div>
  );
};
