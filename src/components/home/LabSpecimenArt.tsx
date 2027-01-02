import { memo, type ReactElement } from 'react';
import type { InteractiveLabId } from '../../utils/labRegistry';

interface LabSpecimenArtProps {
  labId: InteractiveLabId;
}

interface LabSpecimenSpec {
  accentColor: string;
  render: (accentColor: string) => ReactElement;
}

function ChessWorkbenchSpecimen({ accentColor }: { accentColor: string }) {
  const files = ['e', 'f', 'g', 'h'];
  const ranks = ['8', '7', '6', '5'];
  const cellSize = 18;
  const boardX = 28;
  const boardY = 12;

  return (
    <svg
      viewBox="0 0 320 112"
      fill="none"
      aria-hidden="true"
      className="w-full h-full select-none"
    >
      {/* Subtle precision grid */}
      <path
        d="M0 28H320M0 56H320M0 84H320M64 0V112M128 0V112M192 0V112M256 0V112"
        stroke="currentColor"
        strokeOpacity="0.06"
        strokeWidth="1"
      />

      {/* 4x4 Tactical mini-board quadrant */}
      <rect
        x={boardX - 1}
        y={boardY - 1}
        width={cellSize * 4 + 2}
        height={cellSize * 4 + 2}
        rx="4"
        fill="currentColor"
        fillOpacity="0.03"
        stroke="currentColor"
        strokeOpacity="0.16"
        strokeWidth="1"
      />

      {ranks.map((rank, rIdx) =>
        files.map((file, fIdx) => {
          const isDark = (rIdx + fIdx) % 2 === 1;
          const x = boardX + fIdx * cellSize;
          const y = boardY + rIdx * cellSize;
          const isOrigin = file === 'e' && rank === '5';
          const isTarget = file === 'f' && rank === '7';
          const isForkedKing = file === 'h' && rank === '8';
          const isForkedRook = file === 'd' && rank === '8';

          return (
            <rect
              key={`${file}${rank}`}
              x={x}
              y={y}
              width={cellSize}
              height={cellSize}
              fill={
                isTarget
                  ? accentColor
                  : isOrigin
                    ? accentColor
                    : isForkedKing || isForkedRook
                      ? '#34D399'
                      : 'currentColor'
              }
              fillOpacity={
                isTarget
                  ? '0.28'
                  : isOrigin
                    ? '0.12'
                    : isDark
                      ? '0.09'
                      : '0.02'
              }
            />
          );
        })
      )}

      {/* Rank & file labels */}
      {ranks.map((rank, rIdx) => (
        <text
          key={`r-${rank}`}
          x={boardX - 7}
          y={boardY + rIdx * cellSize + 12}
          textAnchor="end"
          fill="currentColor"
          fillOpacity="0.42"
          fontSize="7"
          fontFamily="ui-monospace, monospace"
        >
          {rank}
        </text>
      ))}
      {files.map((file, fIdx) => (
        <text
          key={`f-${file}`}
          x={boardX + fIdx * cellSize + cellSize / 2}
          y={boardY + cellSize * 4 + 9}
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.42"
          fontSize="7"
          fontFamily="ui-monospace, monospace"
        >
          {file}
        </text>
      ))}

      {/* Tactical knight fork arrow (e5 -> f7) */}
      <path
        d="M37 75 L37 39 L52 39"
        stroke={accentColor}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity="0.9"
      />
      <path
        d="M48 35 L54 39 L48 43"
        stroke={accentColor}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="37" cy="75" r="2.5" fill={accentColor} fillOpacity="0.7" />
      <circle cx="55" cy="39" r="3" fill={accentColor} />

      {/* Fork threat ray to h8 king square */}
      <path
        d="M55 39 L91 21"
        stroke="#34D399"
        strokeWidth="1.4"
        strokeDasharray="2.5 2.5"
        strokeOpacity="0.85"
      />
      <circle cx="91" cy="21" r="2.5" fill="#34D399" fillOpacity="0.9" />

      {/* Tactical move tag */}
      <rect
        x="122"
        y="22"
        width="54"
        height="22"
        rx="4"
        fill={accentColor}
        fillOpacity="0.14"
        stroke={accentColor}
        strokeOpacity="0.55"
        strokeWidth="1"
      />
      <text
        x="149"
        y="36"
        textAnchor="middle"
        fill={accentColor}
        fontSize="10"
        fontFamily="ui-monospace, monospace"
        fontWeight="700"
      >
        Nf7+
      </text>

      {/* Secondary tactical line */}
      <text
        x="122"
        y="59"
        fill="currentColor"
        fillOpacity="0.75"
        fontSize="9"
        fontFamily="ui-monospace, monospace"
      >
        18. Nf7+ Kh8
      </text>
      <text
        x="122"
        y="74"
        fill="currentColor"
        fillOpacity="0.45"
        fontSize="8.5"
        fontFamily="ui-monospace, monospace"
      >
        19. Nxd8 Rxd8
      </text>

      {/* Vertical engine evaluation bar */}
      <rect
        x="266"
        y="16"
        width="10"
        height="68"
        rx="3"
        fill="currentColor"
        fillOpacity="0.08"
        stroke="currentColor"
        strokeOpacity="0.16"
        strokeWidth="1"
      />
      <rect
        x="267"
        y="26"
        width="8"
        height="57"
        rx="2"
        fill="#34D399"
        fillOpacity="0.82"
      />
      <text
        x="284"
        y="30"
        fill="#34D399"
        fontSize="9.5"
        fontFamily="ui-monospace, monospace"
        fontWeight="700"
      >
        +3.4
      </text>
      <text
        x="284"
        y="43"
        fill="currentColor"
        fillOpacity="0.48"
        fontSize="7.5"
        fontFamily="ui-monospace, monospace"
      >
        EVAL
      </text>

      {/* Bottom monospace caption */}
      <path d="M16 94H304" stroke="currentColor" strokeOpacity="0.08" />
      <text
        x="160"
        y="105"
        textAnchor="middle"
        fill="currentColor"
        fillOpacity="0.58"
        fontSize="8.2"
        fontFamily="ui-monospace, monospace"
      >
        PGN · LOZZA · TACTICS · PvP
      </text>
    </svg>
  );
}

function FinanceWorkbenchSpecimen({ accentColor }: { accentColor: string }) {
  return (
    <svg
      viewBox="0 0 320 112"
      fill="none"
      aria-hidden="true"
      className="w-full h-full select-none"
    >
      {/* Subtle precision grid */}
      <path
        d="M0 28H320M0 56H320M0 84H320M64 0V112M128 0V112M192 0V112M256 0V112"
        stroke="currentColor"
        strokeOpacity="0.06"
        strokeWidth="1"
      />

      {/* Baseline axis */}
      <path d="M22 86H272" stroke="currentColor" strokeOpacity="0.16" strokeWidth="1" />

      {/* Dashed horizontal target goal line */}
      <path
        d="M22 34H272"
        stroke="#34D399"
        strokeOpacity="0.72"
        strokeWidth="1.2"
        strokeDasharray="4 3"
      />
      <text
        x="26"
        y="29"
        fill="#34D399"
        fontSize="7.5"
        fontFamily="ui-monospace, monospace"
        fontWeight="600"
      >
        GOAL
      </text>

      {/* P10-P90 Monte Carlo confidence cone */}
      <polygon
        points="22,78 78,66 142,50 206,33 266,18 266,72 206,70 142,72 78,75 22,78"
        fill={accentColor}
        fillOpacity="0.14"
      />

      {/* Outer P90 & P10 dashed bounds */}
      <path
        d="M22 78 Q142 50 266 18"
        stroke={accentColor}
        strokeOpacity="0.38"
        strokeWidth="1.1"
        strokeDasharray="2.5 2.5"
      />
      <path
        d="M22 78 Q142 73 266 72"
        stroke={accentColor}
        strokeOpacity="0.32"
        strokeWidth="1.1"
        strokeDasharray="2.5 2.5"
      />

      {/* P50 median growth curve */}
      <path
        d="M22 78 C78 70 138 61 206 50 C230 46 249 43 266 40"
        stroke={accentColor}
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Endpoint percentile dots & labels */}
      <circle cx="266" cy="18" r="2.8" fill={accentColor} fillOpacity="0.65" />
      <text
        x="275"
        y="21"
        fill="currentColor"
        fillOpacity="0.65"
        fontSize="8.5"
        fontFamily="ui-monospace, monospace"
      >
        P90
      </text>

      <circle cx="266" cy="40" r="3.5" fill={accentColor} />
      <text
        x="275"
        y="43"
        fill={accentColor}
        fontSize="9"
        fontFamily="ui-monospace, monospace"
        fontWeight="700"
      >
        P50
      </text>

      <circle cx="266" cy="72" r="2.8" fill="currentColor" fillOpacity="0.45" />
      <text
        x="275"
        y="75"
        fill="currentColor"
        fillOpacity="0.52"
        fontSize="8.5"
        fontFamily="ui-monospace, monospace"
      >
        P10
      </text>

      {/* Origin dot */}
      <circle cx="22" cy="78" r="2.5" fill="currentColor" fillOpacity="0.6" />

      {/* Bottom monospace caption */}
      <path d="M16 94H304" stroke="currentColor" strokeOpacity="0.08" />
      <text
        x="160"
        y="105"
        textAnchor="middle"
        fill="currentColor"
        fillOpacity="0.58"
        fontSize="8.2"
        fontFamily="ui-monospace, monospace"
      >
        IDR · RUNWAY · P10 / P50 / P90 · MONTE CARLO
      </text>
    </svg>
  );
}

function ScheduleWorkbenchSpecimen({ accentColor }: { accentColor: string }) {
  const days = ['MON', 'TUE', 'WED', 'THU', 'FRI'];
  const colW = 36;
  const colGap = 4;
  const startX = 18;
  const startY = 20;

  return (
    <svg viewBox="0 0 320 112" fill="none" aria-hidden="true" className="w-full h-full select-none">
      <path d="M0 28H320M0 56H320M0 84H320M64 0V112M128 0V112M192 0V112M256 0V112" stroke="currentColor" strokeOpacity="0.06" strokeWidth="1" />
      {days.map((day, dIdx) => {
        const x = startX + dIdx * (colW + colGap);
        return (
          <g key={day}>
            <text x={x + colW / 2} y="14" textAnchor="middle" fill={dIdx === 2 ? accentColor : 'currentColor'} fillOpacity={dIdx === 2 ? '0.95' : '0.45'} fontSize="7" fontFamily="ui-monospace, monospace" fontWeight={dIdx === 2 ? '700' : '400'}>{day}</text>
            <rect x={x} y={startY} width={colW} height="66" rx="4" fill="currentColor" fillOpacity="0.03" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1" />
          </g>
        );
      })}
      <rect x={startX + 3} y={startY + 5} width={colW - 6} height="16" rx="2.5" fill="currentColor" fillOpacity="0.12" />
      <rect x={startX + 3} y={startY + 26} width={colW - 6} height="22" rx="2.5" fill="#34D399" fillOpacity="0.22" stroke="#34D399" strokeOpacity="0.4" strokeWidth="0.8" />
      <rect x={startX + 43} y={startY + 12} width={colW - 6} height="20" rx="2.5" fill="currentColor" fillOpacity="0.12" />
      <rect x={startX + 43} y={startY + 38} width={colW - 6} height="18" rx="2.5" fill="currentColor" fillOpacity="0.09" />
      <rect x={startX + 83} y={startY + 8} width={colW - 6} height="30" rx="3" fill={accentColor} fillOpacity="0.28" stroke={accentColor} strokeOpacity="0.9" strokeWidth="1.2" />
      <rect x={startX + 83} y={startY + 44} width={colW - 6} height="14" rx="2.5" fill="currentColor" fillOpacity="0.1" />
      <rect x={startX + 123} y={startY + 16} width={colW - 6} height="18" rx="2.5" fill="currentColor" fillOpacity="0.12" />
      <rect x={startX + 123} y={startY + 40} width={colW - 6} height="20" rx="2.5" fill="currentColor" fillOpacity="0.08" />
      <rect x={startX + 163} y={startY + 6} width={colW - 6} height="16" rx="2.5" fill="currentColor" fillOpacity="0.1" />
      <rect x={startX + 163} y={startY + 28} width={colW - 6} height="24" rx="2.5" fill="currentColor" fillOpacity="0.12" />
      <path d="M226 16V86" stroke="currentColor" strokeOpacity="0.1" strokeWidth="1" />
      <circle cx="268" cy="48" r="26" stroke="currentColor" strokeOpacity="0.12" strokeWidth="4" />
      <circle cx="268" cy="48" r="26" stroke={accentColor} strokeWidth="4" strokeLinecap="round" strokeDasharray="118 164" transform="rotate(-90 268 48)" />
      <text x="268" y="51" textAnchor="middle" fill="currentColor" fontSize="11" fontFamily="ui-monospace, monospace" fontWeight="700">25:00</text>
      <text x="268" y="61" textAnchor="middle" fill={accentColor} fontSize="6.5" fontFamily="ui-monospace, monospace" fontWeight="600">FOCUS</text>
      <path d="M16 94H304" stroke="currentColor" strokeOpacity="0.08" />
      <text x="160" y="105" textAnchor="middle" fill="currentColor" fillOpacity="0.58" fontSize="8.2" fontFamily="ui-monospace, monospace">GOALS · CALENDAR · STUDY PLAN</text>
    </svg>
  );
}

const LAB_SPECIMENS: Record<InteractiveLabId, LabSpecimenSpec> = {
  'chess-workbench': {
    accentColor: '#38BDF8',
    render: (accentColor) => <ChessWorkbenchSpecimen accentColor={accentColor} />,
  },
  'finance-workbench': {
    accentColor: '#E5A93C',
    render: (accentColor) => <FinanceWorkbenchSpecimen accentColor={accentColor} />,
  },
  'schedule-workbench': {
    accentColor: '#A78BFA',
    render: (accentColor) => <ScheduleWorkbenchSpecimen accentColor={accentColor} />,
  },
};

export const LabSpecimenArt = memo(function LabSpecimenArt({
  labId,
}: LabSpecimenArtProps) {
  const specimen = LAB_SPECIMENS[labId];

  return (
    <div
      className="relative h-[104px] w-full rounded-lg overflow-hidden border border-white/[0.06] text-ink-primary"
      style={{
        background: `radial-gradient(circle at 80% 18%, color-mix(in srgb, ${specimen.accentColor} 14%, transparent), transparent 68%), rgba(7, 10, 16, 0.55)`,
      }}
    >
      <div className="w-full h-full transition-transform duration-200 ease-out group-hover:scale-[1.02]">
        {specimen.render(specimen.accentColor)}
      </div>
    </div>
  );
});
