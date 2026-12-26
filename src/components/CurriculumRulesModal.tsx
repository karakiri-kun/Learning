import { useEffect, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { DEFAULT_CURRICULUM_RULES } from '../data/curriculum';
import { useLanguage } from '../hooks/useLanguage';
import { useModalFocusTrap } from '../hooks/useModalFocusTrap';
import { LanguageToggleButton } from './navigation/LanguageToggleButton';
import { validateCurriculumImport } from '../utils/specGuard';
import type { WorkbenchProgressBackup } from '../utils/progressBackup';
import type { CurriculumRules } from '../types/workbench';
import { RulesEditorTabs } from './rules/RulesEditorTabs';
import { ProgressBackupTab } from './rules/ProgressBackupTab';
import { LocalAiSettingsTab } from './rules/LocalAiSettingsTab';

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
  isMaintainer?: boolean;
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
  onExportProgress: () => WorkbenchProgressBackup | Promise<WorkbenchProgressBackup>;
  onImportProgress: (backup: WorkbenchProgressBackup) => void;
  onResetAllProgress: () => void;
  onOpenWhatsNew?: () => void;
  onSave: (nextRules: CurriculumRules) => void;
  onClose: () => void;
}

export function CurriculumRulesModal({
  isOpen,
  isMaintainer = false,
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
  const { t, pick } = useLanguage();
  const [activeTab, setActiveTab] = useState<'rules' | 'notes' | 'json' | 'progress' | 'local-ai'>(
    isMaintainer ? 'rules' : 'progress'
  );
  const [allowedText, setAllowedText] = useState('');
  const [forbiddenText, setForbiddenText] = useState('');
  const [lessonNotes, setLessonNotes] = useState<Record<number, string>>({});
  const [importJsonText, setImportJsonText] = useState('');
  const [progressJsonText, setProgressJsonText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmResetProgress, setConfirmResetProgress] = useState(false);
  const [snapshotRefreshToken, setSnapshotRefreshToken] = useState(0);
  const dialogRef = useModalFocusTrap<HTMLDivElement>(isOpen, onClose);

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
    setActiveTab((prev) => {
      if (!isMaintainer && (prev === 'rules' || prev === 'notes' || prev === 'json')) {
        return 'progress';
      }
      return prev;
    });
  }, [isMaintainer, isOpen, rules]);

  if (!isOpen) return null;

  const buildDraftRules = (): CurriculumRules => ({
    version: rules.version || 1,
    allowedSyntax: allowedText.split('\n').map((line) => line.trim()).filter(Boolean),
    forbiddenConcepts: forbiddenText.split('\n').map((line) => line.trim()).filter(Boolean),
    lessonNotes,
  });

  const handleSave = () => {
    if (activeTab === 'json') {
      const validated = validateCurriculumImport(importJsonText);
      if (!validated.ok) return setErrorMsg(validated.error);
      onSave(validated.rules);
      return onClose();
    }
    const draft = buildDraftRules();
    if (draft.allowedSyntax.length === 0) return setErrorMsg('Please keep at least one allowed syntax rule.');
    if (draft.forbiddenConcepts.length === 0) return setErrorMsg('Please keep at least one forbidden concept rule.');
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

  const switchToTab = (next: 'rules' | 'notes' | 'json' | 'progress' | 'local-ai') => {
    setErrorMsg(null);
    setStatusMsg(null);
    setConfirmResetProgress(false);
    if (next === 'json') {
      setImportJsonText(JSON.stringify(buildDraftRules(), null, 2));
    }
    setActiveTab(next);
  };

  const handleDownloadProgressBackup = async () => {
    const backup = await onExportProgress();
    downloadJsonFile(JSON.stringify(backup, null, 2), 'rust-workbench-progress-backup.json');
    setErrorMsg(null);
    setStatusMsg('Progress backup JSON downloaded.');
  };

  const handleExportAnkiTsv = async () => {
    const [exp, ger, store, backup] = await Promise.all([
      import('../utils/export/knowledgeExporters'),
      import('../data/courses/germanReading/germanSyntaxLabData'),
      import('../utils/fsrs/fsrsStorage'),
      onExportProgress(),
    ]);
    const deck = backup.fsrsDeck ?? store.loadFsrsDeckFromStorage();
    const { content, cardCount } = exp.buildAnkiTsvExport({ deck, germanSentences: ger.SYNTAX_SENTENCES });
    exp.triggerTextFileDownload('mastery-workbench-anki.tsv', content, 'text/tab-separated-values;charset=utf-8');
    setErrorMsg(null);
    setStatusMsg(`Exported ${cardCount} active card(s) to Anki (.tsv).`);
  };

  const handleExportObsidianMd = async () => {
    const [exp, crib, store, backup] = await Promise.all([
      import('../utils/export/knowledgeExporters'),
      import('../utils/fsrs/fsrsCribSheet'),
      import('../utils/fsrs/fsrsStorage'),
      onExportProgress(),
    ]);
    const deck = backup.fsrsDeck ?? store.loadFsrsDeckFromStorage();
    const cribSheet = crib.buildPersonalizedCribSheet({ deck, mathProgressByCourse: backup.mathProgress });
    exp.triggerTextFileDownload('mastery-workbench-study-pack.md', exp.buildObsidianMarkdownStudyPack({ deck, cribSheet }), 'text/markdown;charset=utf-8');
    setErrorMsg(null);
    setStatusMsg('Exported Obsidian Markdown study pack (.md).');
  };

  const handleCopyProgressBackup = async () => {
    const payload = JSON.stringify(await onExportProgress(), null, 2);
    try {
      await navigator.clipboard.writeText(payload);
      setErrorMsg(null);
      setStatusMsg('Progress backup JSON copied to clipboard.');
    } catch {
      setProgressJsonText(payload);
      setStatusMsg('Clipboard unavailable — backup JSON loaded below so you can copy it.');
    }
  };

  const captureSafetySnapshot = async (reason: 'pre-import' | 'pre-reset') => {
    try {
      const [{ captureRestorePoint }, currentBackup] = await Promise.all([
        import('../utils/storage/restorePointDb'),
        onExportProgress(),
      ]);
      await captureRestorePoint(reason, currentBackup);
      setSnapshotRefreshToken((n) => n + 1);
    } catch { /* best-effort safety snapshot; never block user action */ }
  };

  const applyValidatedProgress = async (rawJson: string) => {
    const { validateProgressBackup } = await import('../utils/progressBackup');
    const validated = validateProgressBackup(rawJson);
    if (!validated.ok) {
      setErrorMsg(validated.error);
      setStatusMsg(null);
      return;
    }
    await captureSafetySnapshot('pre-import');
    onImportProgress(validated.data);
    setErrorMsg(null);
    const migratedNote = validated.data.upgradeReport?.migratedLessonIds.length
      ? ` Legacy IEEE 754 progress was automatically shifted to Lessons ${validated.data.upgradeReport.migratedLessonIds.join(', ')}.`
      : '';
    const plannerNote = validated.data.plannerState?.isConfigured
      ? ` Study Planner (${validated.data.plannerState.config.dailyMinutes}m/day) restored & reconciled.`
      : '';
    setStatusMsg(`Restored ${validated.data.completedLessons.length} lessons and ${validated.data.completedTaskIds.length} guided steps.${plannerNote}${migratedNote}`);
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
      void applyValidatedProgress(content);
    };
    reader.readAsText(file);
  };

  const handleApplyPastedProgress = () => {
    if (!progressJsonText.trim()) {
      setErrorMsg('Paste a progress backup JSON payload first or upload a backup file.');
      return;
    }
    void applyValidatedProgress(progressJsonText);
  };

  const handleConfirmedResetProgress = async () => {
    await captureSafetySnapshot('pre-reset');
    onResetAllProgress();
    setConfirmResetProgress(false);
    setProgressJsonText('');
    setErrorMsg(null);
    setStatusMsg('All saved progress, editor buffers, and Q&A history have been reset.');
  };

  const tabs: Array<{ id: 'rules' | 'notes' | 'json' | 'progress' | 'local-ai'; label: string }> = [
    { id: 'progress', label: t('prefs.tab.progress') },
    { id: 'local-ai', label: t('prefs.tab.localAi') },
    ...(isMaintainer
      ? [
          { id: 'rules' as const, label: t('prefs.tab.syntaxRules') },
          { id: 'notes' as const, label: t('prefs.tab.lessonNotes') },
          { id: 'json' as const, label: pick('JSON Export / Import', 'Ekspor / Impor JSON') },
        ]
      : []),
  ];

  const effectiveTab =
    !isMaintainer && (activeTab === 'rules' || activeTab === 'notes' || activeTab === 'json') ? 'progress' : activeTab;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="curriculum-modal-title"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-3xl max-h-[88vh] bg-surface-panel border border-strong rounded-lg flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-subtle flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 id="curriculum-modal-title" className="text-base font-semibold text-ink-primary">
              {isMaintainer ? t('prefs.maintainerTitle') : t('prefs.title')}
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              {isMaintainer
                ? pick(
                    'Manage language, progress backups, local AI settings, or maintainer curriculum overrides.',
                    'Atur bahasa, cadangan progres, pengaturan AI lokal, atau aturan kurikulum.'
                  )
                : pick(
                    'Switch language, back up or restore your saved progress, and adjust local AI settings.',
                    'Ganti bahasa, cadangkan atau pulihkan progres belajarmu, dan atur AI lokal.'
                  )}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isMaintainer ? 'Close Preferences & Curriculum Rules modal' : 'Close Preferences modal'}
            className="min-h-9 min-w-9 inline-flex items-center justify-center p-1.5 text-ink-muted hover:text-white hover:bg-surface-overlay rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Sub-Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-subtle flex items-center justify-between gap-3 flex-wrap shrink-0">
          <div
            role="tablist"
            aria-label="Preferences sections"
            className="flex items-center gap-1 bg-surface-canvas p-1 rounded-md border border-subtle max-w-full overflow-x-auto"
          >
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={effectiveTab === tab.id}
                onClick={() => switchToTab(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-[4px] transition-colors whitespace-nowrap shrink-0 ${
                  effectiveTab === tab.id
                    ? 'bg-surface-interactive text-white'
                    : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {isMaintainer && effectiveTab !== 'progress' && effectiveTab !== 'local-ai' && (
            <button
              type="button"
              onClick={handleResetDefaults}
              className="text-xs text-ink-muted hover:text-ink-primary flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset to Official Defaults</span>
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Global Language Switcher Card */}
          <div className="p-3.5 rounded-md bg-surface-canvas border border-subtle flex items-center justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-ink-primary">
                {t('prefs.languageSection')}
              </div>
              <p className="text-xs text-ink-muted mt-0.5">
                {t('prefs.languageHelp')}
              </p>
            </div>
            <LanguageToggleButton variant="segmented" />
          </div>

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

          {effectiveTab === 'local-ai' ? (
            <LocalAiSettingsTab />
          ) : effectiveTab === 'progress' ? (
            <ProgressBackupTab
              progressSummary={progressSummary}
              plannerSummary={plannerSummary}
              progressJsonText={progressJsonText}
              setProgressJsonText={setProgressJsonText}
              confirmResetProgress={confirmResetProgress}
              setConfirmResetProgress={setConfirmResetProgress}
              onDownloadProgressBackup={handleDownloadProgressBackup}
              onExportAnkiTsv={handleExportAnkiTsv}
              onExportObsidianMd={handleExportObsidianMd}
              onCopyProgressBackup={handleCopyProgressBackup}
              onProgressFileUpload={handleProgressFileUpload}
              onApplyPastedProgress={handleApplyPastedProgress}
              onConfirmedResetProgress={() => { void handleConfirmedResetProgress(); }}
              onExportProgress={onExportProgress}
              onRestoreBackupJson={applyValidatedProgress}
              snapshotRefreshToken={snapshotRefreshToken}
              onOpenWhatsNew={onOpenWhatsNew}
            />
          ) : (
            <RulesEditorTabs
              activeTab={effectiveTab}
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
        <div className="px-5 py-3.5 border-t border-subtle bg-surface-panel flex items-center justify-end gap-2.5 shrink-0">
          {effectiveTab === 'progress' || effectiveTab === 'local-ai' ? (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-white bg-[var(--course-accent)] hover:brightness-110 rounded-[4px] transition-colors"
            >
              Done
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-ink-secondary hover:text-white bg-surface-elevated hover:bg-surface-interactive border border-strong rounded-[4px] transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-4 py-2 text-xs font-semibold text-white bg-[var(--course-accent)] hover:brightness-110 rounded-[4px] transition-colors"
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
