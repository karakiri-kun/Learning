import { memo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Info,
  MessageSquare,
  Timer,
} from 'lucide-react';
import { usePlannerTopBarState } from '../../context/WorkbenchContext';
import { formatSecondsClock } from '../../utils/studyPlannerEngine';
import {
  CourseGuideInlineChat,
  type CourseGuideQuickPrompt,
} from './CourseGuideInlineChat';

interface AppCourseConductorProps {
  courseTitle: string;
  courseCode: string;
  accentColor: string;
  statusLine: string;
  directiveText: string;
  primaryActionLabel: string;
  onPrimaryAction: () => void;
  courseContextPrefix: string;
  quickPrompts: readonly CourseGuideQuickPrompt[];
  chatPlaceholder: string;
}

/**
 * Unified slim 1-row full-width Proactive Guide bar for Probability, Linear Algebra, and Signals.
 * Shares exact geometry and calm restraint with ProactiveSessionConductor (no duplicate Study Plan button).
 */
export const AppCourseConductor = memo(function AppCourseConductor({
  courseTitle,
  courseCode,
  accentColor,
  statusLine,
  directiveText,
  primaryActionLabel,
  onPrimaryAction,
  courseContextPrefix,
  quickPrompts,
  chatPlaceholder,
}: AppCourseConductorProps) {
  const {
    isConfigured,
    dailyMinutes,
    todayFocusedMinutes,
    todayCompletedCount,
    todayTotalBlocks,
    timer,
    onOpenPlanTab,
  } = usePlannerTopBarState();

  const [isAskGuideOpen, setIsAskGuideOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);

  const isTimerActive = timer.phase !== 'idle';

  return (
    <section
      aria-label={`${courseTitle} Proactive Study Guide`}
      data-testid="app-course-conductor"
      className="bg-[#13161D] border-b border-white/[0.07] shrink-0"
    >
      <div
        className="h-[2px] w-full"
        style={{ background: `linear-gradient(90deg, ${accentColor}, transparent 65%)` }}
        aria-hidden="true"
      />

      <div className="min-h-[42px] px-4 lg:px-5 py-1.5 flex items-center justify-between gap-3 flex-wrap lg:flex-nowrap">
        {/* Left: Quiet Context + Crisp 1-Line Next Step */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="flex items-center gap-1.5 shrink-0 text-xs">
            <BookOpen className="w-3.5 h-3.5 shrink-0" style={{ color: accentColor }} aria-hidden="true" />
            <span className="font-semibold text-[#F5F7FA] whitespace-nowrap">Guide</span>
            <span aria-hidden="true" className="text-white/20">
              ·
            </span>
            {isTimerActive ? (
              <button
                type="button"
                onClick={onOpenPlanTab}
                className="font-mono tabular-nums text-[#F8D0C0] hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Timer className="w-3 h-3 shrink-0" style={{ color: accentColor }} aria-hidden="true" />
                <span>{formatSecondsClock(timer.remainingSeconds)}</span>
              </button>
            ) : (
              <span className="text-[#9BA3B0] whitespace-nowrap hidden sm:inline">
                {courseCode}
              </span>
            )}
          </div>

          <span aria-hidden="true" className="text-white/15 hidden sm:inline shrink-0">
            /
          </span>

          <p className="text-xs sm:text-[13px] text-[#DCE1EB] truncate min-w-0">{directiveText}</p>
        </div>

        {/* Right: Single Course-Accented Action + Quiet Details + Ask Guide */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="course-conductor-primary-cta"
            onClick={onPrimaryAction}
            className="px-2.5 py-1 rounded-md text-xs font-medium text-[#DCE1EB] hover:text-white bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <span>{primaryActionLabel}</span>
            <ArrowRight className="w-3 h-3 shrink-0" style={{ color: accentColor }} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              setIsDetailsOpen((v) => !v);
              setIsAskGuideOpen(false);
            }}
            aria-expanded={isDetailsOpen}
            aria-label="Toggle study session details"
            className={`px-2 py-1 text-xs font-medium rounded-md inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
              isDetailsOpen
                ? 'bg-white/[0.09] text-white'
                : 'text-[#9BA3B0] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">Details</span>
          </button>

          <button
            type="button"
            data-testid="course-conductor-ask-guide-btn"
            aria-expanded={isAskGuideOpen}
            onClick={() => {
              setIsAskGuideOpen((v) => !v);
              setIsDetailsOpen(false);
            }}
            className={`px-2.5 py-1 text-xs font-medium rounded-md inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              isAskGuideOpen
                ? 'bg-white/[0.1] text-white'
                : 'text-[#CBD1DC] hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 shrink-0" style={{ color: accentColor }} aria-hidden="true" />
            <span>Ask Coach</span>
            {isAskGuideOpen ? (
              <ChevronUp className="w-3 h-3 text-[#8B92A0]" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3 h-3 text-[#8B92A0]" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Details Strip */}
      {isDetailsOpen && (
        <div className="px-4 lg:px-5 py-2.5 border-t border-white/[0.06] bg-[#101319] flex items-center justify-between gap-4 flex-wrap text-xs text-[#9BA3B0]">
          <span>{statusLine}</span>
          <div className="flex items-center gap-4 flex-wrap">
            <span>
              Focused today:{' '}
              <strong className="font-mono tabular-nums text-[#ECEEF2]">{todayFocusedMinutes}m</strong>
              {isConfigured ? ` / ${dailyMinutes}m` : ''}
            </span>
            <span>
              Blocks today:{' '}
              <strong className="font-mono tabular-nums text-[#ECEEF2]">
                {todayCompletedCount}/{todayTotalBlocks}
              </strong>
            </span>
            <button
              type="button"
              onClick={onOpenPlanTab}
              style={{ color: accentColor }}
              className="font-medium hover:brightness-125"
            >
              Open Study Plan →
            </button>
          </div>
        </div>
      )}

      {isAskGuideOpen && (
        <CourseGuideInlineChat
          courseTitle={courseTitle}
          courseContextPrefix={courseContextPrefix}
          quickPrompts={quickPrompts}
          placeholder={chatPlaceholder}
          onClose={() => setIsAskGuideOpen(false)}
        />
      )}
    </section>
  );
});
