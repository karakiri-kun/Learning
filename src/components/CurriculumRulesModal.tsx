import { useEffect, useRef, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { DEFAULT_CURRICULUM_RULES } from '../data/curriculum';
import { validateCurriculumImport } from '../utils/specGuard';
import {
  validateProgressBackup,
  type WorkbenchProgressBackup,
} from '../utils/progressBackup';
import type { CurriculumRules } from '../types/workbench';
import { RulesEditorTabs } from './rules/RulesEditorTabs';
import { ProgressBackupTab } from './rules/ProgressBackupTab';

const MAX_UPLOAD_BYTES = 512 * 1024; // 512 KB cap for imported JSON files

function downloadJsonFile(payload: string, filename: string): void {
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

interface CurriculumRulesModalProps {
  isOpen: boolean;
  rules: CurriculumRules;
  progressSummary: {
    completedLessons: number;
    totalLessons: number;
    completedTasks: number;
    totalTasks: number;
    savedQuirks: number;
  };
  plannerSummary?: {
    isConfigured: boolean;
    dailyMinutes: number;
    scheduledBlocks: number;
    totalFocusedMinutes: number;
  };
  onExportProgress: () => WorkbenchProgressBackup;
  onImportProgress: (backup: WorkbenchProgressBackup) => void;
  onResetAllProgress: () => void;
  onOpenWhatsNew?: () => void;
  onSave: (nextRules: CurriculumRules) => void;
  onClose: () => void;
}

export function CurriculumRulesModal({
  isOpen,
  rules,
  progressSummary,
  plannerSummary,
  onExportProgress,
  onImportProgress,
  onResetAllProgress,
  onOpenWhatsNew,
  onSave,
  onClose,
}: CurriculumRulesModalProps) {
  const [activeTab, setActiveTab] = useState<'rules' | 'notes' | 'json' | 'progress'>('rules');
  const [allowedText, setAllowedText] = useState('');
  const [forbiddenText, setForbiddenText] = useState('');
  const [lessonNotes, setLessonNotes] = useState<Record<number, string>>({});
  const [importJsonText, setImportJsonText] = useState('');
  const [progressJsonText, setProgressJsonText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmResetProgress, setConfirmResetProgress] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    setAllowedText(rules.allowedSyntax.join('\n'));
    setForbiddenText(rules.forbiddenConcepts.join('\n'));
    setLessonNotes({ ...rules.lessonNotes });
    setImportJsonText(JSON.stringify(rules, null, 2));
    setProgressJsonText('');
    setErrorMsg(null);
    setStatusMsg(null);
    setCopied(false);
    setConfirmResetProgress(false);
  }, [isOpen, rules]);

  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const rafId = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });

    const getFocusableElements = (): HTMLElement[] => {
      const container = dialogRef.current;
      if (!container) return [];
      const candidates = container.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      return Array.from(candidates).filter((el) => {
        const style = window.getComputedStyle(el);
        return style.display !== 'none' && style.visibility !== 'hidden';
      });
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key === 'Tab') {
        const focusables = getFocusableElements();
        if (focusables.length === 0) {
          event.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (!active || !dialogRef.current?.contains(active)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
          return;
        }

        if (event.shiftKey && active === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && active === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
      const prev = previousFocusRef.current;
      if (prev && prev.isConnected) {
        prev.focus();
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const buildDraftRules = (): CurriculumRules => ({
    version: rules.version || 1,
    allowedSyntax: allowedText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean),
    forbiddenConcepts: forbiddenText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean),
    lessonNotes,
  });

  const handleSave = () => {
    if (activeTab === 'json') {
      const validated = validateCurriculumImport(importJsonText);
      if (!validated.ok) {
        setErrorMsg(validated.error);
        return;
      }
      onSave(validated.rules);
      onClose();
      return;
    }

    const draft = buildDraftRules();
    if (draft.allowedSyntax.length === 0) {
      setErrorMsg('Please keep at least one allowed syntax rule.');
      return;
    }
    if (draft.forbiddenConcepts.length === 0) {
      setErrorMsg('Please keep at least one forbidden concept rule.');
      return;
    }

    setErrorMsg(null);
    onSave(draft);
    onClose();
  };

  const handleResetDefaults = () => {
    setAllowedText(DEFAULT_CURRICULUM_RULES.allowedSyntax.join('\n'));
    setForbiddenText(DEFAULT_CURRICULUM_RULES.forbiddenConcepts.join('\n'));
    setLessonNotes({ ...DEFAULT_CURRICULUM_RULES.lessonNotes });
    setImportJsonText(JSON.stringify(DEFAULT_CURRICULUM_RULES, null, 2));
    setErrorMsg(null);
  };

  const handleExportDownload = () => {
    const payload = activeTab === 'json' ? importJsonText : JSON.stringify(buildDraftRules(), null, 2);
    downloadJsonFile(payload, 'rust-workbench-curriculum-rules.json');
  };

  const handleCopyJson = async () => {
    const payload = JSON.stringify(buildDraftRules(), null, 2);
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setErrorMsg('Clipboard access was unavailable; you can copy directly from the JSON tab.');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      setErrorMsg('Uploaded curriculum file exceeds the 512 KB safety limit.');
      setStatusMsg(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setImportJsonText(content);
      const result = validateCurriculumImport(content);
      if (!result.ok) {
        setErrorMsg(result.error);
        return;
      }
      setAllowedText(result.rules.allowedSyntax.join('\n'));
      setForbiddenText(result.rules.forbiddenConcepts.join('\n'));
      setLessonNotes({ ...result.rules.lessonNotes });
      setErrorMsg(null);
    };
    reader.readAsText(file);
  };

  const switchToTab = (next: 'rules' | 'notes' | 'json' | 'progress') => {
    setErrorMsg(null);
    setStatusMsg(null);
    setConfirmResetProgress(false);
    if (next === 'json') {
      setImportJsonText(JSON.stringify(buildDraftRules(), null, 2));
    }
    setActiveTab(next);
  };

  const handleDownloadProgressBackup = () => {
    downloadJsonFile(JSON.stringify(onExportProgress(), null, 2), 'rust-workbench-progress-backup.json');
    setErrorMsg(null);
    setStatusMsg('Progress backup JSON downloaded.');
  };

  const handleCopyProgressBackup = async () => {
    const payload = JSON.stringify(onExportProgress(), null, 2);
    try {
      await navigator.clipboard.writeText(payload);
      setErrorMsg(null);
      setStatusMsg('Progress backup JSON copied to clipboard.');
    } catch {
      setProgressJsonText(payload);
      setStatusMsg('Clipboard unavailable — backup JSON loaded below so you can copy it.');
    }
  };

  const applyValidatedProgress = (rawJson: string) => {
    const validated = validateProgressBackup(rawJson);
    if (!validated.ok) {
      setErrorMsg(validated.error);
      setStatusMsg(null);
      return;
    }
    onImportProgress(validated.data);
    setErrorMsg(null);
    const migratedNote =
      validated.data.upgradeReport && validated.data.upgradeReport.migratedLessonIds.length > 0
        ? ` Legacy IEEE 754 progress was automatically shifted to Lessons ${validated.data.upgradeReport.migratedLessonIds.join(', ')}.`
        : '';
    const plannerNote = validated.data.plannerState?.isConfigured
      ? ` Study Planner (${validated.data.plannerState.config.dailyMinutes}m/day) restored & reconciled.`
      : '';
    setStatusMsg(
      `Restored ${validated.data.completedLessons.length} lessons and ${validated.data.completedTaskIds.length} guided steps.${plannerNote}${migratedNote}`
    );
  };

  const handleProgressFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      setErrorMsg('Uploaded progress backup file exceeds the 512 KB safety limit.');
      setStatusMsg(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setProgressJsonText(content);
      applyValidatedProgress(content);
    };
    reader.readAsText(file);
  };

  const handleApplyPastedProgress = () => {
    if (!progressJsonText.trim()) {
      setErrorMsg('Paste a progress backup JSON payload first or upload a backup file.');
      return;
    }
    applyValidatedProgress(progressJsonText);
  };

  const handleConfirmedResetProgress = () => {
    onResetAllProgress();
    setConfirmResetProgress(false);
    setProgressJsonText('');
    setErrorMsg(null);
    setStatusMsg('All saved progress, editor buffers, and Q&A history have been reset.');
  };

  const tabs: Array<{ id: 'rules' | 'notes' | 'json' | 'progress'; label: string }> = [
    { id: 'rules', label: 'Syntax Rules' },
    { id: 'notes', label: 'Lesson Notes' },
    { id: 'json', label: 'JSON Export / Import' },
    { id: 'progress', label: 'Progress & Data' },
  ];

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="curriculum-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-3xl max-h-[88vh] bg-[#16181D] border border-[#2F3440] rounded-lg flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#252932] flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 id="curriculum-modal-title" className="text-base font-semibold text-[#F3F4F6]">
              Edit Curriculum Rules
            </h2>
            <p className="text-xs text-[#9CA3AF] mt-0.5">
              Changes are saved to localStorage and injected into every AI Coding Coach prompt.
            </p>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close Edit Curriculum Rules modal"
            className="p-1.5 text-[#9CA3AF] hover:text-white hover:bg-[#242832] rounded transition-colors focus-visible:outline-2 focus-visible:outline-[#E05A2B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Sub-Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-[#24272E] flex items-center justify-between gap-3 flex-wrap shrink-0">
          <div
            role="tablist"
            aria-label="Curriculum rules sections"
            className="flex items-center gap-1 bg-[#111214] p-1 rounded-md border border-[#24272E] max-w-full overflow-x-auto"
          >
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => switchToTab(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tab.id
                    ? 'bg-[#262932] text-white'
                    : 'text-[#9CA3AF] hover:text-[#ECEEF2]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab !== 'progress' && (
            <button
              type="button"
              onClick={handleResetDefaults}
              className="text-xs text-[#9CA3AF] hover:text-[#ECEEF2] flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset to Official Defaults</span>
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-md bg-red-500/10 border border-red-500/35 text-xs text-red-200"
            >
              {errorMsg}
            </div>
          )}

          {statusMsg && (
            <div
              role="status"
              className="p-3 rounded-md bg-emerald-500/10 border border-emerald-500/35 text-xs text-emerald-200"
            >
              {statusMsg}
            </div>
          )}

          {activeTab === 'progress' ? (
            <ProgressBackupTab
              progressSummary={progressSummary}
              plannerSummary={plannerSummary}
              progressJsonText={progressJsonText}
              setProgressJsonText={setProgressJsonText}
              confirmResetProgress={confirmResetProgress}
              setConfirmResetProgress={setConfirmResetProgress}
              onDownloadProgressBackup={handleDownloadProgressBackup}
              onCopyProgressBackup={handleCopyProgressBackup}
              onProgressFileUpload={handleProgressFileUpload}
              onApplyPastedProgress={handleApplyPastedProgress}
              onConfirmedResetProgress={handleConfirmedResetProgress}
              onOpenWhatsNew={onOpenWhatsNew}
            />
          ) : (
            <RulesEditorTabs
              activeTab={activeTab}
              allowedText={allowedText}
              setAllowedText={setAllowedText}
              forbiddenText={forbiddenText}
              setForbiddenText={setForbiddenText}
              lessonNotes={lessonNotes}
              setLessonNotes={setLessonNotes}
              importJsonText={importJsonText}
              setImportJsonText={setImportJsonText}
              copied={copied}
              onCopyJson={handleCopyJson}
              onExportDownload={handleExportDownload}
              onFileUpload={handleFileUpload}
            />
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#252932] bg-[#14161A] flex items-center justify-end gap-2.5 shrink-0">
          {activeTab === 'progress' ? (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px] transition-colors"
            >
              Done
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-[#C4C9D4] hover:text-white bg-[#1E2128] hover:bg-[#272B34] border border-[#2E333E] rounded-[4px] transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#E05A2B] hover:bg-[#EB6A3D] rounded-[4px] transition-colors"
              >
                Save Rules
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
