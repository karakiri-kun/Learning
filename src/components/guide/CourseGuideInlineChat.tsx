import { memo } from 'react';
import {
  UnifiedGuideChatSection,
  type GuideChatQuickPrompt,
} from './UnifiedGuideChatSection';

export type CourseGuideQuickPrompt = GuideChatQuickPrompt;

export interface CourseGuideInlineChatProps {
  courseTitle: string;
  courseContextPrefix: string;
  quickPrompts: readonly CourseGuideQuickPrompt[];
  placeholder: string;
  hideHeader?: boolean;
  fillHeight?: boolean;
  prefillRequest?: { text: string; seq: number; autoSend?: boolean } | null;
  onClose: () => void;
}

/**
 * Thin course-scoped adapter around UnifiedGuideChatSection so all courses share
 * a single token-harmonized Guide conversation stream and composer implementation.
 */
export const CourseGuideInlineChat = memo(function CourseGuideInlineChat({
  courseTitle,
  courseContextPrefix,
  quickPrompts,
  placeholder,
  hideHeader = false,
  fillHeight = false,
  prefillRequest,
  onClose,
}: CourseGuideInlineChatProps) {
  return (
    <div
      className={
        fillHeight
          ? 'h-full bg-[var(--surface-panel)]'
          : 'border-t border-[var(--border-subtle)] bg-[var(--surface-panel)]'
      }
    >
      <UnifiedGuideChatSection
        courseTitle={courseTitle}
        courseContextPrefix={courseContextPrefix}
        customQuickPrompts={quickPrompts}
        placeholder={placeholder}
        sectionTestId="course-conductor-inline-chat"
        compact
        hideHeader={hideHeader}
        fillHeight={fillHeight}
        prefillRequest={prefillRequest}
        onClose={onClose}
      />
    </div>
  );
});
