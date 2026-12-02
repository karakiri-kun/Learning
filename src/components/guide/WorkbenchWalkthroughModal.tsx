import { memo, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Play,
  Sparkles,
  X,
} from 'lucide-react';
import { useActiveGuideState } from '../../context/activeGuideSlice';
import { WORKBENCH_TOUR_STEPS } from '../../utils/interactiveGuideEngine';

interface WorkbenchWalkthroughModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEnsureGuideBarVisible: () => void;
}

export const WorkbenchWalkthroughModal = memo(function WorkbenchWalkthroughModal({
  isOpen,
  onClose,
  onEnsureGuideBarVisible,
}: WorkbenchWalkthroughModalProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const { executeAction } = useActiveGuideState();

  const totalSteps = WORKBENCH_TOUR_STEPS.length;
  const activeStep = WORKBENCH_TOUR_STEPS[stepIndex] ?? WORKBENCH_TOUR_STEPS[0];

  useEffect(() => {
    if (!isOpen) return;
    setStepIndex(0);
  }, [isOpen]);

  // Spotlight the real live workbench region corresponding to the active walkthrough step
  useEffect(() => {
    if (!isOpen) return;
    if (activeStep.target === 'guide-bar') {
      onEnsureGuideBarVisible();
    }

    const selector = `[data-guide-target="${activeStep.target}"]`;
    const targetEl = document.querySelector<HTMLElement>(selector);
    if (!targetEl) return;

    targetEl.setAttribute('data-guide-spotlight', 'true');
    targetEl.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });

    return () => {
      targetEl.removeAttribute('data-guide-spotlight');
    };
  }, [isOpen, activeStep.target, onEnsureGuideBarVisible]);

  // Keyboard navigation while walkthrough is open
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight' && stepIndex < totalSteps - 1) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
          e.preventDefault();
          setStepIndex((i) => Math.min(totalSteps - 1, i + 1));
        }
      } else if (e.key === 'ArrowLeft' && stepIndex > 0) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
          e.preventDefault();
          setStepIndex((i) => Math.max(0, i - 1));
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, stepIndex, totalSteps]);

  if (!isOpen) return null;

  const isFirst = stepIndex === 0;
  const isLast = stepIndex === totalSteps - 1;

  return (
    <section
      aria-label="Interactive Workbench Guide"
      aria-labelledby="workbench-walkthrough-title"
      data-testid="workbench-walkthrough-card"
      className="shrink-0 bg-[#181B23] border-b border-[#E05A2B]/45 px-3 sm:px-4 lg:px-5 py-3 text-[#ECEEF2] animate-pop"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Left: Step metadata + Plain-English Explanation + Shortcut Tip */}
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2 min-w-0">
            <Compass className="w-4 h-4 text-[#E05A2B] shrink-0" aria-hidden="true" />
            <span className="text-[11px] font-mono font-semibold text-[#E05A2B] whitespace-nowrap">
              {activeStep.eyebrow}
            </span>
            <span aria-hidden="true" className="text-[#4B5263]">
              ·
            </span>
            <h2
              id="workbench-walkthrough-title"
              className="font-[var(--font-display)] text-[14px] font-semibold text-white truncate"
            >
              {activeStep.title}
            </h2>
          </div>

          <p className="text-[12.5px] text-[#CBD1DC] leading-relaxed max-w-4xl">
            {activeStep.body}
          </p>

          <p className="flex items-center gap-1.5 text-[11.5px] text-[#98A1B3]">
            <Sparkles className="w-3 h-3 text-[#E05A2B] shrink-0" aria-hidden="true" />
            <span>{activeStep.tip}</span>
          </p>
        </div>

        {/* Right: Try Action + Direct Step Dots + Back/Next + Close */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {activeStep.tryAction && (
            <button
              type="button"
              data-testid="walkthrough-try-btn"
              onClick={() => executeAction(activeStep.tryAction!)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#F8D0C0] hover:text-white bg-[#281E1A] hover:bg-[#35251F] border border-[#E05A2B]/50 rounded-[4px] transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
            >
              <Play className="w-3 h-3 fill-current" aria-hidden="true" />
              <span>Try: {activeStep.tryAction.label}</span>
            </button>
          )}

          <div
            className="flex items-center gap-1.5 px-1"
            role="group"
            aria-label="Walkthrough steps"
          >
            {WORKBENCH_TOUR_STEPS.map((step, idx) => (
              <button
                key={step.id}
                type="button"
                onClick={() => setStepIndex(idx)}
                aria-label={`Go to step ${idx + 1}: ${step.title}`}
                aria-current={idx === stepIndex ? 'step' : undefined}
                className={`h-2 rounded-full transition-all focus-visible:outline-2 focus-visible:outline-[#E05A2B] ${
                  idx === stepIndex
                    ? 'w-5 bg-[#E05A2B]'
                    : idx < stepIndex
                      ? 'w-2 bg-emerald-400/75 hover:bg-emerald-400'
                      : 'w-2 bg-[#363B47] hover:bg-[#525866]'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            disabled={isFirst}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#CBD1DC] hover:text-white disabled:opacity-40 bg-[#20232B] hover:bg-[#2A2E38] border border-[#323640] rounded-[4px] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back</span>
          </button>

          {isLast ? (
            <button
              type="button"
              data-testid="walkthrough-done-btn"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px] transition-colors"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Start Learning</span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="walkthrough-next-btn"
              onClick={() => setStepIndex((i) => Math.min(totalSteps - 1, i + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px] transition-colors"
            >
              <span>Next</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close interactive walkthrough"
            className="p-1.5 text-[#8B92A0] hover:text-white hover:bg-[#242832] rounded transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
});
