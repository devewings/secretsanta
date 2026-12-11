import React, { useMemo, useState } from 'react';
import { X, Users } from 'lucide-react';
import type { AvatarId, Participant } from '../types/secretSanta';
import { AVATAR_OPTIONS } from '../data/defaultTeam';

interface BulkPasteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (entries: Participant[], mode: 'replace' | 'append') => void;
}

function parseBulkLines(raw: string): { name: string; role: string }[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      // Strip optional leading numbering like "1. " or "- "
      const cleaned = line.replace(/^\s*(?:\d+[.)]\s*|[-*•]\s*)/, '').trim();
      // Support "Name — Role", "Name - Role", or "Name, Role"
      const dashMatch = cleaned.split(/\s+[—–-]\s+/);
      if (dashMatch.length >= 2) {
        return {
          name: dashMatch[0].trim(),
          role: dashMatch.slice(1).join(' - ').trim(),
        };
      }
      const commaMatch = cleaned.split(/\s*,\s*/);
      if (commaMatch.length >= 2) {
        return {
          name: commaMatch[0].trim(),
          role: commaMatch.slice(1).join(', ').trim(),
        };
      }
      return { name: cleaned, role: '' };
    })
    .filter((entry) => entry.name.length > 0);
}

export const BulkPasteModal: React.FC<BulkPasteModalProps> = ({
  isOpen,
  onClose,
  onApply,
}) => {
  const [text, setText] = useState(
    'Saman Madhusanka — Lead Engineer\nAnuradha Sanka — Senior Engineer\nHarun Heshan — Software Engineer'
  );
  const [mode, setMode] = useState<'append' | 'replace'>('append');

  const parsed = useMemo(() => parseBulkLines(text), [text]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsed.length === 0) return;

    const avatars: AvatarId[] = AVATAR_OPTIONS.map((a) => a.id);
    const stamp = Date.now();
    const newParticipants: Participant[] = parsed.map((entry, idx) => ({
      id: `bulk-${stamp}-${idx}`,
      name: entry.name,
      role: entry.role,
      avatar: avatars[idx % avatars.length],
      wishlist: '',
      excludedIds: [],
    }));

    onApply(newParticipants, mode);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2438]/40 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-[#CDE3F5] rounded-2xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E6F1FA]">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-[#F0544F]" />
            <h2 id="bulk-modal-title" className="font-display text-lg font-semibold text-[#0F2438]">
              Bulk Paste Names
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#546E85] hover:text-[#0F2438] hover:bg-[#F0F7FD] transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label
              htmlFor="bulk-paste-textarea"
              className="block text-sm font-medium text-[#0F2438] mb-1.5"
            >
              Paste one person per line
            </label>
            <p className="text-xs text-[#546E85] mb-2.5">
              Supports <code className="font-mono-tabular text-[#0F2438]">Name — Role</code>,{' '}
              <code className="font-mono-tabular text-[#0F2438]">Name, Role</code>, or plain names.
            </p>
            <textarea
              id="bulk-paste-textarea"
              rows={6}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Saman Madhusanka — Lead Engineer&#10;Anuradha Sanka — Senior Engineer"
              className="w-full rounded-xl border border-[#CDE3F5] bg-[#F8FBFF] px-3.5 py-2.5 text-sm text-[#0F2438] placeholder:text-[#94A3B8] focus:border-[#2D8FD5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2D8FD5]/20"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="inline-flex items-center gap-1 p-1 bg-[#F0F7FD] rounded-lg border border-[#DCEEFB]">
              <button
                type="button"
                onClick={() => setMode('append')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'append'
                    ? 'bg-white text-[#0F2438] shadow-xs'
                    : 'text-[#546E85] hover:text-[#0F2438]'
                }`}
              >
                Add to list
              </button>
              <button
                type="button"
                onClick={() => setMode('replace')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'replace'
                    ? 'bg-white text-[#0F2438] shadow-xs'
                    : 'text-[#546E85] hover:text-[#0F2438]'
                }`}
              >
                Replace existing
              </button>
            </div>

            <span className="text-xs font-medium text-[#546E85] tabular-nums">
              {parsed.length} {parsed.length === 1 ? 'person' : 'people'} detected
            </span>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E6F1FA]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#546E85] hover:text-[#0F2438] rounded-lg hover:bg-[#F0F7FD] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={parsed.length === 0}
              className="px-5 py-2 text-sm font-semibold text-white bg-[#F0544F] hover:bg-[#DC423D] disabled:opacity-40 rounded-lg transition-colors cursor-pointer"
            >
              {mode === 'replace' ? 'Replace List' : 'Add Participants'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
