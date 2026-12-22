import { memo, useState } from 'react';
import { Plus, Save, X } from 'lucide-react';
import {
  getMathCourseSpec,
  resolveMathCourseIdForModule,
  type MathCourseId,
} from '../../data/courses/mathCourses';
import { buildCustomMathProblemRecord } from '../../data/unifiedProblemBankDb';
import type { MathProblem } from '../../types/course';
import type { CloudCustomProblemRecord } from '../../utils/cloudSyncMerge';
import { evaluateMathExpression } from '../../utils/math/safeMathEvaluator';

interface CustomMathProblemFormProps {
  courseId?: MathCourseId;
  defaultModuleId: string;
  isCloudSignedIn: boolean;
  initialProblem?: MathProblem | null;
  onSave: (problem: MathProblem, cloudRecord: CloudCustomProblemRecord) => void;
  onCancel: () => void;
}

export const CustomMathProblemForm = memo(function CustomMathProblemForm({
  courseId,
  defaultModuleId,
  isCloudSignedIn,
  initialProblem,
  onSave,
  onCancel,
}: CustomMathProblemFormProps) {
  const resolvedCourseId: MathCourseId =
    courseId ?? resolveMathCourseIdForModule(initialProblem?.moduleId ?? defaultModuleId);
  const courseSpec = getMathCourseSpec(resolvedCourseId);
  const courseLabel = courseSpec.title;
  const isEditing = Boolean(initialProblem);
  const initialSpec =
    initialProblem?.answerSpec.kind === 'numeric' ? initialProblem.answerSpec : null;

  const [moduleId, setModuleId] = useState(initialProblem?.moduleId ?? defaultModuleId);
  const [title, setTitle] = useState(initialProblem?.title ?? '');
  const [prompt, setPrompt] = useState(initialProblem?.prompt ?? '');
  const [answerExpr, setAnswerExpr] = useState(
    initialSpec?.canonicalDisplay ?? (initialSpec ? String(initialSpec.expected) : '')
  );
  const [scale, setScale] = useState<'probability' | 'percent' | 'plain'>(
    initialSpec?.scale ?? (resolvedCourseId === 'probability' ? 'probability' : 'plain')
  );
  const [formulaHint, setFormulaHint] = useState(initialProblem?.formulaHint ?? '');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = evaluateMathExpression(answerExpr.trim());
    if (!parsed.ok) {
      setError('Enter a valid numeric answer or expression (e.g. 1/4, 0.25, or 16.67).');
      return;
    }

    try {
      const { problem, cloudRecord } = buildCustomMathProblemRecord(
        {
          courseId: resolvedCourseId,
          moduleId,
          title,
          prompt,
          expectedValue: parsed.value,
          scale,
          canonicalDisplay: answerExpr.trim(),
          formulaHint,
        },
        Date.now(),
        initialProblem?.id
      );
      onSave(problem, cloudRecord);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save custom problem.');
    }
  };

  return (
    <form
      data-testid="custom-math-problem-form"
      onSubmit={handleSubmit}
      className="p-3.5 rounded-md bg-surface-panel border border-white/[0.1] space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold text-ink-primary">
            {isEditing ? `Edit Personal ${courseLabel} Problem` : `Add Problem to ${courseLabel} Bank`}
          </h3>
          <p className="text-[11px] text-[var(--text-muted)]">
            {isCloudSignedIn
              ? 'Saved to your personal bank and synced to Firestore.'
              : 'Saved locally in your bank — sign in anytime to sync to Firestore.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close problem form"
          className="p-1 rounded text-[var(--text-muted)] hover:text-white hover:bg-white/[0.06]"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <label className="space-y-1 text-[11px] text-ink-muted">
          <span>Module</span>
          <select
            value={moduleId}
            onChange={(e) => setModuleId(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded bg-surface-canvas border border-white/[0.1] text-xs text-ink-primary focus:outline-none focus:border-emerald-500"
          >
            {courseSpec.modules.map((m) => (
              <option key={m.id} value={m.id}>
                M{m.number}: {m.shortTitle}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-[11px] text-ink-muted">
          <span>Answer Scale</span>
          <select
            value={scale}
            onChange={(e) => setScale(e.target.value as 'probability' | 'percent' | 'plain')}
            className="w-full px-2.5 py-1.5 rounded bg-surface-canvas border border-white/[0.1] text-xs text-ink-primary focus:outline-none focus:border-emerald-500"
          >
            <option value="probability">Probability (0 to 1)</option>
            <option value="percent">Percentage (0 to 100)</option>
            <option value="plain">Plain numeric value</option>
          </select>
        </label>
      </div>

      <label className="block space-y-1 text-[11px] text-ink-muted">
        <span>Title</span>
        <input
          type="text"
          data-testid="custom-math-title-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Sensor Redundancy Conditional Failure"
          maxLength={140}
          required
          className="w-full px-2.5 py-1.5 rounded bg-surface-canvas border border-white/[0.1] text-xs text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-emerald-500"
        />
      </label>

      <label className="block space-y-1 text-[11px] text-ink-muted">
        <span>Problem Statement</span>
        <textarea
          data-testid="custom-math-prompt-input"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe the setup, given probabilities, and what to compute..."
          rows={3}
          maxLength={1200}
          required
          className="w-full px-2.5 py-1.5 rounded bg-surface-canvas border border-white/[0.1] text-xs text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-emerald-500 resize-y"
        />
      </label>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <label className="space-y-1 text-[11px] text-ink-muted">
          <span>Expected Answer (number or fraction)</span>
          <input
            type="text"
            data-testid="custom-math-answer-input"
            value={answerExpr}
            onChange={(e) => setAnswerExpr(e.target.value)}
            placeholder="e.g. 1/4 or 0.25"
            required
            className="w-full px-2.5 py-1.5 rounded bg-surface-canvas border border-white/[0.1] text-xs font-mono text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-emerald-500"
          />
        </label>

        <label className="space-y-1 text-[11px] text-ink-muted">
          <span>Formula Hint (optional)</span>
          <input
            type="text"
            value={formulaHint}
            onChange={(e) => setFormulaHint(e.target.value)}
            placeholder="e.g. Use Bayes' rule on P(A | B)"
            maxLength={200}
            className="w-full px-2.5 py-1.5 rounded bg-surface-canvas border border-white/[0.1] text-xs text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-emerald-500"
          />
        </label>
      </div>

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
          data-testid="custom-math-save-btn"
          className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors"
        >
          {isEditing ? (
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>{isEditing ? 'Update Problem' : 'Save to Bank'}</span>
        </button>
      </div>
    </form>
  );
});
