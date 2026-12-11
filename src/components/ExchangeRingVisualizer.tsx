import React, { useMemo, useState } from 'react';
import { EyeOff, ArrowRight } from 'lucide-react';
import type { DrawState, Participant } from '../types/secretSanta';
import { WinterAvatar } from './WinterAvatar';

interface ExchangeRingVisualizerProps {
  participants: Participant[];
  draw: DrawState;
  showSpoilers: boolean;
}

export const ExchangeRingVisualizer: React.FC<ExchangeRingVisualizerProps> = ({
  participants,
  draw,
  showSpoilers,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const count = participants.length;
  const center = 200;
  const radius = count <= 4 ? 120 : count <= 8 ? 136 : 146;

  const positions = useMemo(() => {
    return participants.map((p, index) => {
      const angle = (index / Math.max(1, count)) * Math.PI * 2 - Math.PI / 2;
      return {
        participant: p,
        x: center + radius * Math.cos(angle),
        y: center + radius * Math.sin(angle),
        angle,
      };
    });
  }, [participants, count, radius]);

  const posById = useMemo(
    () => new Map(positions.map((pos) => [pos.participant.id, pos])),
    [positions]
  );

  const assignmentByGiver = useMemo(
    () => new Map(draw.assignments.map((a) => [a.giverId, a])),
    [draw.assignments]
  );

  const assignmentByReceiver = useMemo(
    () => new Map(draw.assignments.map((a) => [a.receiverId, a])),
    [draw.assignments]
  );

  const activeParticipant = selectedId
    ? participants.find((p) => p.id === selectedId) ?? null
    : null;
  const activeOutgoing = activeParticipant
    ? assignmentByGiver.get(activeParticipant.id) ?? null
    : null;
  const activeIncoming = activeParticipant
    ? assignmentByReceiver.get(activeParticipant.id) ?? null
    : null;
  const activeTarget = activeOutgoing
    ? participants.find((p) => p.id === activeOutgoing.receiverId) ?? null
    : null;
  const activeSource = activeIncoming
    ? participants.find((p) => p.id === activeIncoming.giverId) ?? null
    : null;

  return (
    <div className="bg-white border border-[#CDE3F5] rounded-2xl p-6 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-3 mb-4">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#0F2438]">
            Exchange Ring Visualizer
          </h3>
          <p className="text-sm text-[#546E85] mt-0.5">
            {showSpoilers
              ? 'Click any team member to trace who they give to and receive from.'
              : 'Pairings are concealed to keep the draw spoiler-free.'}
          </p>
        </div>
        <span className="text-xs font-medium text-[#546E85] tabular-nums">
          {count} participants · {draw.assignments.filter((a) => a.sent).length}/{count} sent
        </span>
      </div>

      {/* Ring Canvas */}
      <div className="relative mx-auto w-full max-w-[440px] aspect-square select-none">
        <svg
          viewBox="0 0 400 400"
          className="w-full h-full overflow-visible"
          aria-label="Secret Santa exchange ring"
        >
          <defs>
            <marker
              id="arrow-muted"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#94B8D7" />
            </marker>
            <marker
              id="arrow-coral"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 9 5 L 0 9 z" fill="#F0544F" />
            </marker>
            <marker
              id="arrow-sky"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 9 5 L 0 9 z" fill="#2D8FD5" />
            </marker>
          </defs>

          {/* Subtle winter-sky base ring */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="#DCEEFB"
            strokeWidth="2"
            strokeDasharray={showSpoilers ? undefined : '6 6'}
          />

          {/* Spoiler edges */}
          {showSpoilers &&
            draw.assignments.map((assignment) => {
              const from = posById.get(assignment.giverId);
              const to = posById.get(assignment.receiverId);
              if (!from || !to) return null;

              const isOutgoing = selectedId === assignment.giverId;
              const isIncoming = selectedId === assignment.receiverId;
              const hasSelection = selectedId !== null;

              // Compute shortened start/end points so arrows stop cleanly outside avatar circle
              const dx = to.x - from.x;
              const dy = to.y - from.y;
              const dist = Math.hypot(dx, dy) || 1;
              const pad = 31;
              const sx = from.x + (dx / dist) * pad;
              const sy = from.y + (dy / dist) * pad;
              const ex = to.x - (dx / dist) * pad;
              const ey = to.y - (dy / dist) * pad;

              // Curve slightly toward the ring center to prevent overlapping opposite edges
              const midX = (sx + ex) / 2;
              const midY = (sy + ey) / 2;
              const cx = midX + (center - midX) * 0.28;
              const cy = midY + (center - midY) * 0.28;

              let stroke = '#94B8D7';
              let strokeWidth = 1.6;
              let opacity = hasSelection ? 0.22 : 0.72;
              let marker = 'url(#arrow-muted)';

              if (isOutgoing) {
                stroke = '#F0544F';
                strokeWidth = 2.8;
                opacity = 1;
                marker = 'url(#arrow-coral)';
              } else if (isIncoming) {
                stroke = '#2D8FD5';
                strokeWidth = 2.4;
                opacity = 0.95;
                marker = 'url(#arrow-sky)';
              }

              return (
                <path
                  key={assignment.giverId}
                  d={`M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}`}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                  opacity={opacity}
                  markerEnd={marker}
                  className="transition-opacity duration-200"
                />
              );
            })}
        </svg>

        {/* Center Info Hub */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="w-36 rounded-2xl bg-[#F5FAFF]/95 border border-[#DCEEFB] px-3 py-2.5 text-center shadow-xs">
            {!showSpoilers ? (
              <>
                <EyeOff className="w-4 h-4 text-[#546E85] mx-auto mb-1" />
                <p className="text-xs font-semibold text-[#0F2438]">Spoilers Hidden</p>
                <p className="text-[11px] text-[#546E85] mt-0.5 leading-tight">
                  Toggle Show Spoilers to trace paths
                </p>
              </>
            ) : activeParticipant && activeTarget ? (
              <>
                <p className="text-[11px] font-medium text-[#546E85] truncate">
                  {activeParticipant.name.split(' ')[0]}
                </p>
                <p className="text-xs font-semibold text-[#F0544F] mt-0.5 flex items-center justify-center gap-1">
                  <ArrowRight className="w-3 h-3 shrink-0" />
                  <span className="truncate">{activeTarget.name.split(' ')[0]}</span>
                </p>
                {activeSource && (
                  <p className="text-[11px] text-[#2D8FD5] mt-0.5 truncate">
                    From {activeSource.name.split(' ')[0]}
                  </p>
                )}
              </>
            ) : (
              <>
                <p className="text-xs font-semibold text-[#0F2438]">Complete Ring</p>
                <p className="text-[11px] text-[#546E85] mt-0.5 leading-tight">
                  Select any person around the circle
                </p>
              </>
            )}
          </div>
        </div>

        {/* Participant Avatar Nodes */}
        {positions.map(({ participant, x, y }) => {
          const assignment = assignmentByGiver.get(participant.id);
          const isSelected = selectedId === participant.id;
          const isTarget = showSpoilers && activeOutgoing?.receiverId === participant.id;
          const isSource = showSpoilers && activeIncoming?.giverId === participant.id;

          const firstName = participant.name.trim().split(' ')[0] || 'Member';

          return (
            <button
              key={participant.id}
              type="button"
              onClick={() => setSelectedId((prev) => (prev === participant.id ? null : participant.id))}
              style={{
                left: `${(x / 400) * 100}%`,
                top: `${(y / 400) * 100}%`,
              }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 group flex flex-col items-center focus:outline-none`}
              aria-pressed={isSelected}
              title={`${participant.name} (${participant.role || 'Team Member'})`}
            >
              <span
                className={`relative rounded-full p-0.5 transition-transform duration-150 group-hover:scale-105 ${
                  isSelected
                    ? 'ring-2 ring-[#F0544F] ring-offset-2 ring-offset-white scale-105'
                    : isTarget
                    ? 'ring-2 ring-[#F0544F] bg-white'
                    : isSource
                    ? 'ring-2 ring-[#2D8FD5] bg-white'
                    : 'ring-1 ring-[#CDE3F5] bg-white'
                }`}
              >
                <WinterAvatar avatar={participant.avatar} size={42} />
                {assignment?.sent && (
                  <span
                    className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#16A34A] border-2 border-white"
                    title="Invite marked as sent"
                  />
                )}
              </span>
              <span
                className={`mt-1 px-1.5 py-0.5 rounded bg-white/95 text-[11px] font-semibold leading-none whitespace-nowrap shadow-xs border ${
                  isSelected
                    ? 'border-[#F0544F] text-[#F0544F]'
                    : 'border-[#DCEEFB] text-[#0F2438]'
                }`}
              >
                {firstName}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Inspector Bar */}
      {showSpoilers && activeParticipant && activeTarget && (
        <div className="mt-4 pt-3 border-t border-[#E6F1FA] flex flex-wrap items-center justify-between gap-2 text-xs text-[#334155]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[#0F2438]">{activeParticipant.name}</span>
            <span className="text-[#94A3B8]">·</span>
            <span className="text-[#F0544F] font-medium">
              Gives to {activeTarget.name}
            </span>
            {activeSource && (
              <>
                <span className="text-[#94A3B8]">·</span>
                <span className="text-[#2D8FD5] font-medium">
                  Receives from {activeSource.name}
                </span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="text-[#546E85] hover:text-[#0F2438] underline cursor-pointer"
          >
            Clear selection
          </button>
        </div>
      )}
    </div>
  );
};
