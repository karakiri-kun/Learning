import { memo, useState } from 'react';
import { Plus, Save, X } from 'lucide-react';
import {
  buildCustomCodeDrillRecord,
  type CustomCodeDrillPayload,
} from '../../data/unifiedProblemBankDb';
import { getCourseDisplayLessonNumber } from '../../hooks/progress/courseLessonScope';
import type { LessonSpec } from '../../types/workbench';
import type { CloudCustomProblemRecord } from '../../utils/cloudSyncMerge';

interface CustomCodeProblemFormProps {
  courseId: 'rust' | 'ieee754';
  courseTitle: string;
  lessons: readonly LessonSpec[];
  defaultLessonId: number;
  isCloudSignedIn: boolean;
  initialDrill?: CustomCodeDrillPayload | null;
  onSave: (drill: CustomCodeDrillPayload, cloudRecord: CloudCustomProblemRecord) => void;
  onCancel: () => void;
}

const DEFAULT_RUST_STARTER = `fn main() {
    // Write or fix your Rust code below
    let value = 42;
    println!("value = {}", value);
}`;

const DEFAULT_IEEE_STARTER = `fn main() {
    let x: f32 = 1.5_f32;
    let bits: u32 = x.to_bits();
    println!("bits = 0x{:08x}", bits);
}`;

export const CustomCodeProblemForm = memo(function CustomCodeProblemForm({
  courseId,
  courseTitle,
  lessons,
  defaultLessonId,
  isCloudSignedIn,
  initialDrill,
  onSave,
  onCancel,
}: CustomCodeProblemFormProps) {
  const isEditing = Boolean(initialDrill);
  const [lessonId, setLessonId] = useState<number>(initialDrill?.lessonId ?? defaultLessonId);
  const [title, setTitle] = useState(initialDrill?.title ?? '');
  const [prompt, setPrompt] = useState(initialDrill?.prompt ?? '');
  const [starterCode, setStarterCode] = useState(
    initialDrill?.starterCode ?? (courseId === 'ieee754' ? DEFAULT_IEEE_STARTER : DEFAULT_RUST_STARTER)
  );
  const [expectedOutputHint, setExpectedOutputHint] = useState(
    initialDrill?.expectedOutputHint ?? ''
  );
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const { drill, cloudRecord } = buildCustomCodeDrillRecord(
        {
          courseId,
          lessonId,
          title,
          prompt,
          starterCode,
          expectedOutputHint,
        },
        Date.now(),
        initialDrill?.id
      );
      onSave(drill, cloudRecord);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save custom drill.');
    }
  };

  return (
    <form
      data-testid={`custom-code-problem-form-${courseId}`}
      onSubmit={handleSubmit}
      className="p-3.5 rounded-md bg-surface-panel border border-white/[0.1] space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold text-ink-primary">
            {isEditing ? `Edit Personal ${courseTitle} Drill` : `Add Drill to ${courseTitle} Bank`}
          </h3>
          <p className="text-[11px] text-[var(--text-muted)]">
            {isCloudSignedIn
              ? 'Saved to your personal bank and synced to Firestore.'
              : 'Saved locally — sign in anytime to sync across devices.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close drill form"
          className="p-1 rounded text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06]"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <label className="space-y-1 text-[11px] text-ink-muted">
          <span>Lesson</span>
          <select
            value={lessonId}
            onChange={(e) => setLessonId(Number(e.target.value))}
            className="w-full px-2.5 py-1.5 rounded bg-surface-canvas border border-white/[0.1] text-xs text-ink-primary focus:outline-none focus:border-white/25"
          >
            {lessons.map((l) => {
              const displayNum = getCourseDisplayLessonNumber(l.id, courseId);
              return (
                <option key={l.id} value={l.id}>
                  L{displayNum}: {l.title}
                </option>
              );
            })}
          </select>
        </label>

        <label className="space-y-1 text-[11px] text-ink-muted">
          <span>Expected Output / Check Hint (optional)</span>
          <input
            type="text"
            value={expectedOutputHint}
            onChange={(e) => setExpectedOutputHint(e.target.value)}
            placeholder="e.g. prints bits = 0x3fc00000"
            maxLength={160}
            className="w-full px-2.5 py-1.5 rounded bg-surface-canvas border border-white/[0.1] text-xs font-mono text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-white/25"
          />
        </label>
      </div>

      <label className="block space-y-1 text-[11px] text-ink-muted">
        <span>Drill Title</span>
        <input
          type="text"
          data-testid="custom-code-title-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={
            courseId === 'ieee754'
              ? 'e.g. Unpack Subnormal Minimum f32'
              : 'e.g. Fix Shadowing Type Mismatch'
          }
          maxLength={140}
          required
          className="w-full px-2.5 py-1.5 rounded bg-surface-canvas border border-white/[0.1] text-xs text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-white/25"
        />
      </label>

      <label className="block space-y-1 text-[11px] text-ink-muted">
        <span>Task Instructions</span>
        <textarea
          data-testid="custom-code-prompt-input"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe what to implement, debug, or prove with rustc..."
          rows={2}
          maxLength={1200}
          required
          className="w-full px-2.5 py-1.5 rounded bg-surface-canvas border border-white/[0.1] text-xs text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-white/25 resize-y"
        />
      </label>

      <label className="block space-y-1 text-[11px] text-ink-muted">
        <span>Starter Rust Code</span>
        <textarea
          data-testid="custom-code-starter-input"
          value={starterCode}
          onChange={(e) => setStarterCode(e.target.value)}
          rows={5}
          maxLength={8000}
          required
          className="w-full px-2.5 py-1.5 rounded bg-surface-canvas border border-white/[0.1] text-xs font-mono text-ink-primary focus:outline-none focus:border-white/25 resize-y"
        />
      </label>

      {error && (
        <p role="alert" className="text-xs text-amber-300">
          {error}
        </p>
      )}

      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="px-2.5 py-1.5 rounded text-xs text-ink-muted hover:text-white"
        >
          Cancel
        </button>
        <button
          type="submit"
          data-testid="custom-code-save-btn"
          style={{ backgroundColor: 'var(--course-accent)' }}
          className="px-3 py-1.5 rounded hover:opacity-90 text-xs font-semibold text-surface-canvas inline-flex items-center gap-1.5 transition-opacity"
        >
          {isEditing ? (
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{isEditing ? 'Update Drill' : 'Save to Bank'}</span>
        </button>
      </div>
    </form>
  );
});
