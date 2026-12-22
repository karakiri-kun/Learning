import type { ChangeEvent, Dispatch, SetStateAction } from 'react';
import { Check, Copy, Download, Upload } from 'lucide-react';
import { DEFAULT_LESSONS } from '../../data/curriculum';

interface RulesEditorTabsProps {
  activeTab: 'rules' | 'notes' | 'json';
  allowedText: string;
  setAllowedText: (value: string) => void;
  forbiddenText: string;
  setForbiddenText: (value: string) => void;
  lessonNotes: Record<number, string>;
  setLessonNotes: Dispatch<SetStateAction<Record<number, string>>>;
  importJsonText: string;
  setImportJsonText: (value: string) => void;
  copied: boolean;
  onCopyJson: () => void;
  onExportDownload: () => void;
  onFileUpload: (e: ChangeEvent<HTMLInputElement>) => void;
}

export function RulesEditorTabs({
  activeTab,
  allowedText,
  setAllowedText,
  forbiddenText,
  setForbiddenText,
  lessonNotes,
  setLessonNotes,
  importJsonText,
  setImportJsonText,
  copied,
  onCopyJson,
  onExportDownload,
  onFileUpload,
}: RulesEditorTabsProps) {
  if (activeTab === 'rules') {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label
            htmlFor="allowed-syntax-input"
            className="block text-xs font-semibold text-ink-primary"
          >
            Allowed Beginner Syntax (one rule per line)
          </label>
          <textarea
            id="allowed-syntax-input"
            rows={12}
            value={allowedText}
            onChange={(e) => setAllowedText(e.target.value)}
            className="w-full rounded-md bg-surface-canvas border border-subtle p-3 text-xs font-mono leading-relaxed text-ink-primary focus:outline-none focus:border-[var(--course-accent)]"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="forbidden-concepts-input"
            className="block text-xs font-semibold text-ink-primary"
          >
            Strictly Forbidden Concepts (one rule per line)
          </label>
          <textarea
            id="forbidden-concepts-input"
            rows={12}
            value={forbiddenText}
            onChange={(e) => setForbiddenText(e.target.value)}
            className="w-full rounded-md bg-surface-canvas border border-subtle p-3 text-xs font-mono leading-relaxed text-ink-primary focus:outline-none focus:border-[var(--course-accent)]"
          />
        </div>
      </div>
    );
  }

  if (activeTab === 'notes') {
    return (
      <div className="space-y-4">
        {DEFAULT_LESSONS.map((lesson) => (
          <div key={lesson.id} className="space-y-1.5">
            <label
              htmlFor={`lesson-note-${lesson.id}`}
              className="block text-xs font-semibold text-ink-primary"
            >
              Lesson {lesson.id}: {lesson.title}{' '}
              <span className="font-mono font-normal text-[var(--course-accent)]">
                ({lesson.sections.join(', ')})
              </span>
            </label>
            <textarea
              id={`lesson-note-${lesson.id}`}
              rows={2}
              value={lessonNotes[lesson.id] ?? ''}
              onChange={(e) =>
                setLessonNotes((prev) => ({
                  ...prev,
                  [lesson.id]: e.target.value,
                }))
              }
              className="w-full rounded-md bg-surface-canvas border border-subtle p-2.5 text-xs leading-relaxed text-ink-primary focus:outline-none focus:border-[var(--course-accent)]"
            />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-xs text-ink-muted">
          Paste a curriculum JSON configuration below, upload a file, or export your current
          rules.
        </span>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onCopyJson}
            className="px-3 py-1.5 text-xs font-medium text-ink-primary bg-surface-overlay hover:bg-surface-interactive border border-strong rounded-[4px] flex items-center gap-1.5 whitespace-nowrap"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{copied ? 'Copied' : 'Copy JSON'}</span>
          </button>

          <button
            type="button"
            onClick={onExportDownload}
            className="px-3 py-1.5 text-xs font-medium text-ink-primary bg-surface-overlay hover:bg-surface-interactive border border-strong rounded-[4px] flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export JSON</span>
          </button>

          <label className="px-3 py-1.5 text-xs font-medium text-ink-primary bg-surface-overlay hover:bg-surface-interactive border border-strong rounded-[4px] flex items-center gap-1.5 whitespace-nowrap cursor-pointer">
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Import File</span>
            <input
              type="file"
              accept="application/json,.json"
              onChange={onFileUpload}
              className="sr-only"
            />
          </label>
        </div>
      </div>

      <label htmlFor="curriculum-json-textarea" className="sr-only">
        Curriculum Rules JSON
      </label>
      <textarea
        id="curriculum-json-textarea"
        rows={14}
        value={importJsonText}
        onChange={(e) => setImportJsonText(e.target.value)}
        spellCheck={false}
        className="w-full rounded-md bg-surface-canvas border border-subtle p-3 text-xs font-mono leading-relaxed text-ink-primary focus:outline-none focus:border-[var(--course-accent)]"
      />
    </div>
  );
}
