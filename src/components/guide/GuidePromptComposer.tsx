import {
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import { ImagePlus, Loader2, Send, X } from 'lucide-react';
import type { MentorImageAttachmentInput } from '../../hooks/useMasteryMentor';

interface GuidePromptComposerProps {
  input: string;
  onInputChange: (next: string) => void;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  placeholder: string;
  ariaLabel: string;
  isLoading: boolean;
  onSubmit: (attachment: MentorImageAttachmentInput | null) => void;
}

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function GuidePromptComposer({
  input,
  onInputChange,
  inputRef,
  placeholder,
  ariaLabel,
  isLoading,
  onSubmit,
}: GuidePromptComposerProps) {
  const [attachment, setAttachment] = useState<MentorImageAttachmentInput | null>(null);
  const [isCompressing, setIsCompressing] = useState<boolean>(false);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const processImageFile = async (file: File) => {
    setAttachError(null);
    setIsCompressing(true);
    try {
      const { compressImageToDataUrl } = await import('../../utils/ai/imageResizeClient');
      const compressed = await compressImageToDataUrl(file);
      const label = file.name?.trim() || 'pasted-image.jpg';
      setAttachment({
        dataUrl: compressed.dataUrl,
        label: label.slice(0, 80),
        width: compressed.width,
        height: compressed.height,
        byteSize: compressed.byteSize,
      });
    } catch (err) {
      setAttachError(err instanceof Error ? err.message : 'Could not attach image.');
    } finally {
      setIsCompressing(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      void processImageFile(file);
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          void processImageFile(file);
          return;
        }
      }
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (Array.from(e.dataTransfer.types).includes('Files')) {
      e.preventDefault();
      if (!isDragOver) setIsDragOver(true);
    }
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsDragOver(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processImageFile(file);
    }
  };

  const canSend = !isLoading && !isCompressing && (input.trim().length >= 2 || attachment !== null);

  const handleTriggerSubmit = () => {
    if (!canSend) return;
    const currentAttachment = attachment;
    setAttachment(null);
    setAttachError(null);
    onSubmit(currentAttachment);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleTriggerSubmit();
    }
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={
        isDragOver
          ? 'pt-1 shrink-0 space-y-1.5 rounded-[4px] ring-1 ring-[var(--course-accent)] bg-[var(--course-accent)]/5 p-1 transition-colors'
          : 'pt-1 shrink-0 space-y-1.5'
      }
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleFileChange}
        className="hidden"
        aria-hidden="true"
      />

      {attachment && (
        <div
          data-testid="guide-vision-attachment-preview"
          className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-[4px] bg-surface-canvas border border-strong"
        >
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={attachment.dataUrl}
              alt={attachment.label}
              className="w-10 h-10 object-cover rounded-[3px] border border-subtle shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-ink-primary truncate">
                {attachment.label}
              </div>
              <div className="text-[11px] text-ink-muted">
                {attachment.width}×{attachment.height} · {formatByteSize(attachment.byteSize)} · Local Gemma 4
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setAttachment(null);
              setAttachError(null);
            }}
            aria-label="Remove attached image"
            title="Remove attached image"
            className="p-1 text-ink-muted hover:text-white hover:bg-white/[0.08] rounded-[4px] shrink-0 transition-colors"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {attachError && (
        <p role="alert" className="text-[11px] text-rose-300 px-1">
          {attachError}
        </p>
      )}

      <div className="flex items-end gap-1.5">
        <button
          type="button"
          disabled={isLoading || isCompressing}
          onClick={() => fileInputRef.current?.click()}
          aria-label="Attach homework or diagram image"
          title="Attach image (PNG, JPEG, WebP — or paste / drop)"
          className="h-[52px] w-9 text-ink-secondary hover:text-white bg-surface-canvas hover:bg-surface-interactive disabled:opacity-50 border border-strong rounded-[4px] transition-colors flex items-center justify-center shrink-0"
        >
          {isCompressing ? (
            <Loader2 className="w-4 h-4 animate-spin text-[var(--course-accent)]" aria-hidden="true" />
          ) : (
            <ImagePlus className="w-4 h-4" aria-hidden="true" />
          )}
        </button>

        <textarea
          id="unified-guide-composer-input"
          ref={inputRef}
          rows={2}
          value={input}
          onChange={(e) => onInputChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          placeholder={
            attachment
              ? 'Ask about this image (or press Ask for step-by-step Socratic review)...'
              : placeholder
          }
          aria-label={ariaLabel}
          className="flex-1 resize-none px-3 py-2 text-xs text-ink-primary placeholder:text-ink-muted bg-surface-canvas border border-strong focus:border-[var(--course-accent)] rounded-[4px] focus:outline-none leading-relaxed"
        />

        <button
          type="button"
          disabled={!canSend}
          onClick={handleTriggerSubmit}
          aria-label="Send message to Guide"
          className="h-[52px] px-3.5 text-xs font-semibold text-white bg-[var(--course-accent)] hover:brightness-110 disabled:bg-surface-interactive disabled:text-ink-muted rounded-[4px] transition-colors flex items-center justify-center gap-1.5 shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--course-accent)]"
        >
          <Send className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Ask</span>
        </button>
      </div>
    </div>
  );
}
