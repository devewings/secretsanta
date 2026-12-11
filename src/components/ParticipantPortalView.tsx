import React, { useState } from 'react';
import { ArrowRight, Calendar, Lock, MapPin, Wallet, X } from 'lucide-react';
import { AVATAR_OPTIONS } from '../data/defaultTeam';
import type { ExchangeDetails } from '../types/secretSanta';
import { WinterAvatar } from './WinterAvatar';

interface ParticipantPortalViewProps {
  exchange: ExchangeDetails;
  onVerifyPasscode: (passcode: string) => Promise<boolean>;
}

export const ParticipantPortalView: React.FC<ParticipantPortalViewProps> = ({
  exchange,
  onVerifyPasscode,
}) => {
  const [showOrganizerModal, setShowOrganizerModal] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [passcodeError, setPasscodeError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const handlePasscodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim()) {
      setPasscodeError('Enter the organizer passcode.');
      return;
    }
    setChecking(true);
    setPasscodeError(null);
    const ok = await onVerifyPasscode(passcode);
    setChecking(false);
    if (!ok) {
      setPasscodeError('Incorrect passcode. Please try again.');
    }
  };

  const closeModal = () => {
    setShowOrganizerModal(false);
    setPasscode('');
    setPasscodeError(null);
  };

  const hasEventMeta = Boolean(exchange.budget || exchange.date || exchange.location);

  return (
    <div className="relative z-10 min-h-screen flex flex-col">
      {/* Minimal Top Bar */}
      <header className="w-full max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
        <span className="font-display text-lg font-bold tracking-tight text-[#0F2438] whitespace-nowrap shrink-0">
          {exchange.eventTitle || 'Ewings Secret Santa'}
        </span>
        <button
          type="button"
          onClick={() => setShowOrganizerModal(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-[#546E85] hover:text-[#0F2438] hover:bg-white/80 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Lock className="w-3.5 h-3.5" />
          <span>Organizer Access</span>
        </button>
      </header>

      {/* Public Festive Event Content */}
      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-xl bg-white border border-[#CDE3F5] rounded-3xl shadow-lg overflow-hidden">
          <div className="h-2 bg-[#F0544F]" />

          <div className="p-7 sm:p-10 text-center">
            <div className="flex items-center justify-center -space-x-2 mb-6">
              {AVATAR_OPTIONS.map((av) => (
                <div
                  key={av.id}
                  className="rounded-full ring-2 ring-white bg-white shadow-xs"
                  title={av.label}
                >
                  <WinterAvatar avatar={av.id} size={44} />
                </div>
              ))}
            </div>

            {exchange.companyName && (
              <p className="text-xs font-semibold tracking-wide text-[#F0544F] mb-1.5">
                {exchange.companyName}
              </p>
            )}
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0F2438] text-balance">
              {exchange.eventTitle || 'Ewings Secret Santa'}
            </h1>
            <p className="text-sm sm:text-[15px] text-[#546E85] mt-3 leading-relaxed max-w-md mx-auto">
              Open the personal link sent to you by the organizer to unwrap your winter envelope and see who you are gifting this year.
            </p>

            {/* Public Exchange Details */}
            {hasEventMeta && (
              <div className="mt-8 pt-6 border-t border-[#E6F1FA] grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
                {exchange.budget && (
                  <div className="flex items-start gap-2.5">
                    <Wallet className="w-4 h-4 text-[#F0544F] mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs text-[#546E85]">Budget</p>
                      <p className="text-sm font-semibold text-[#0F2438] mt-0.5">
                        {exchange.budget}
                      </p>
                    </div>
                  </div>
                )}

                {exchange.date && (
                  <div className="flex items-start gap-2.5">
                    <Calendar className="w-4 h-4 text-[#2D8FD5] mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs text-[#546E85]">Date</p>
                      <p className="text-sm font-semibold text-[#0F2438] mt-0.5">
                        {exchange.date}
                      </p>
                    </div>
                  </div>
                )}

                {exchange.location && (
                  <div className="flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-[#2D8FD5] mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs text-[#546E85]">Location</p>
                      <p className="text-sm font-semibold text-[#0F2438] mt-0.5">
                        {exchange.location}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {exchange.organizerNote && (
              <p className="mt-6 pt-5 border-t border-[#E6F1FA] text-xs sm:text-sm text-[#546E85] leading-relaxed">
                {exchange.organizerNote}
              </p>
            )}
          </div>
        </div>
      </main>

      {/* Passcode Modal — only shown when Organizer Access is clicked */}
      {showOrganizerModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2438]/40 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="organizer-modal-title"
        >
          <div className="w-full max-w-sm bg-white border border-[#CDE3F5] rounded-2xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E6F1FA]">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#F0544F]" />
                <h2
                  id="organizer-modal-title"
                  className="font-display text-lg font-semibold text-[#0F2438]"
                >
                  Organizer Access
                </h2>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close organizer login"
                className="p-1.5 rounded-lg text-[#546E85] hover:text-[#0F2438] hover:bg-[#F0F7FD] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handlePasscodeSubmit} className="p-5 space-y-4">
              <div>
                <label
                  htmlFor="organizer-passcode"
                  className="block text-xs font-semibold text-[#546E85] mb-1.5"
                >
                  Enter organizer passcode
                </label>
                <input
                  id="organizer-passcode"
                  type="password"
                  value={passcode}
                  onChange={(e) => {
                    setPasscode(e.target.value);
                    if (passcodeError) setPasscodeError(null);
                  }}
                  placeholder="Passcode"
                  autoFocus
                  className="w-full rounded-xl border border-[#CDE3F5] bg-[#F8FBFF] px-3.5 py-2.5 text-sm text-[#0F2438] placeholder:text-[#94A3B8] focus:border-[#2D8FD5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2D8FD5]/15"
                />
                {passcodeError && (
                  <p className="mt-1.5 text-xs text-[#DC2626]">{passcodeError}</p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-3.5 py-2 rounded-xl text-sm font-medium text-[#546E85] hover:text-[#0F2438] hover:bg-[#F0F7FD] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={checking}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-[#0F2438] hover:bg-[#1E3A56] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>Unlock</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
