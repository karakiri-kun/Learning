import { X } from 'lucide-react';
import { memo } from 'react';
import { Button } from './Button';

export interface ActionInputRowProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  placeholder: string;
  submitLabel: string;
  disabled?: boolean;
  inputAriaLabel: string;
  inputTestId?: string;
  submitTestId?: string;
}

export const ActionInputRow = memo(function ActionInputRow({
  value,
  onChange,
  onSubmit,
  placeholder,
  submitLabel,
  disabled = false,
  inputAriaLabel,
  inputTestId,
  submitTestId,
}: ActionInputRowProps) {
  const canSubmit = !disabled && value.trim().length > 0;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) onSubmit();
      }}
      className="flex gap-2"
    >
      <div className="relative flex-1 min-w-0">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          aria-label={inputAriaLabel}
          data-testid={inputTestId}
          className="w-full rounded-lg border border-subtle bg-surface-canvas px-3 py-1.5 pr-8 text-xs text-ink-primary placeholder:text-ink-muted focus:outline-none focus:border-strong"
        />
        {value.length > 0 && !disabled && (
          <button
            type="button"
            aria-label="Clear input"
            onClick={() => onChange('')}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-primary cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
      <Button
        type="submit"
        variant="secondary"
        size="sm"
        disabled={!canSubmit}
        data-testid={submitTestId}
      >
        {submitLabel}
      </Button>
    </form>
  );
});
