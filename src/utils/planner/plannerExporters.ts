import type { CourseId } from '../../types/course.ts';
import type {
  PlannerMetrics,
  ScheduledStudyBlock,
  StudyPlanConfig,
} from '../../types/workbench.ts';
import { formatMinutesAsDuration } from './plannerDateAndDefaults.ts';

const COURSE_BRANDING: Record<CourseId, { prefix: string; planTitle: string }> = {
  rust: { prefix: '[Rust Mastery]', planTitle: 'Rust Mastery Study Plan' },
  ieee754: { prefix: '[IEEE 754]', planTitle: 'IEEE 754 Mastery Study Plan' },
  probability: { prefix: '[Probability]', planTitle: 'Probability & Stochastics Study Plan' },
  'signals-systems': { prefix: '[Signals & Systems]', planTitle: 'Signals & Systems Study Plan' },
  'linear-algebra': { prefix: '[Linear Algebra]', planTitle: 'Linear Algebra Study Plan' },
  'engineering-math': { prefix: '[MA2072]', planTitle: 'Engineering Mathematics IA Study Plan' },
  microprocessor: { prefix: '[EL3012]', planTitle: 'Microprocessor Systems Study Plan' },
  'german-reading': { prefix: '[GER-101]', planTitle: 'German for Reading Study Plan' },
};

function resolveCoursePrefix(courseId?: CourseId): string {
  return COURSE_BRANDING[courseId ?? 'rust']?.prefix ?? '[Mastery Workbench]';
}

function resolvePlanTitle(blocks: readonly ScheduledStudyBlock[]): string {
  if (blocks.length === 0) return COURSE_BRANDING.rust.planTitle;
  const courseIds = new Set<CourseId>(blocks.map((b) => b.courseId ?? 'rust'));
  if (courseIds.size === 1) {
    const [only] = courseIds;
    return COURSE_BRANDING[only]?.planTitle ?? 'Mastery Workbench Study Plan';
  }
  return 'Mastery Workbench Study Plan';
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function formatIcsLocalDateTime(dateKey: string, hhmm: string, addMinutes: number = 0): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = hhmm.split(':').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, hh || 19, mm || 0, 0, 0);
  if (addMinutes !== 0) dt.setMinutes(dt.getMinutes() + addMinutes);
  const yyyy = dt.getFullYear();
  const mon = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  const hrs = String(dt.getHours()).padStart(2, '0');
  const mins = String(dt.getMinutes()).padStart(2, '0');
  return `${yyyy}${mon}${day}T${hrs}${mins}00`;
}

export function exportStudyPlanToIcs(
  blocks: readonly ScheduledStudyBlock[],
  now: Date = new Date()
): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const activeBlocks = blocks.filter((b) => b.status !== 'completed');
  const calName = resolvePlanTitle(activeBlocks.length > 0 ? activeBlocks : blocks);

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mastery Workbench//Study Planner//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calName)}`,
  ];

  for (const blk of activeBlocks) {
    const dtStart = formatIcsLocalDateTime(blk.date, blk.startTime, 0);
    const dtEnd = formatIcsLocalDateTime(blk.date, blk.startTime, blk.durationMinutes);
    const uid = `${blk.id}@rust-beginner-workbench.local`;
    const prefix = resolveCoursePrefix(blk.courseId);
    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:${escapeIcsText(`${prefix} ${blk.title}`)}`,
      `DESCRIPTION:${escapeIcsText(`${blk.subtitle} (${blk.durationMinutes} min focused block)`)}`,
      'BEGIN:VALARM',
      'TRIGGER:-PT10M',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(`Starting in 10 min: ${blk.title}`)}`,
      'END:VALARM',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

export function exportStudyPlanToMarkdown(
  blocks: readonly ScheduledStudyBlock[],
  config: StudyPlanConfig,
  metrics: PlannerMetrics
): string {
  const byDate = new Map<string, ScheduledStudyBlock[]>();
  const sorted = [...blocks].sort((a, b) =>
    `${a.date}T${a.startTime}`.localeCompare(`${b.date}T${b.startTime}`)
  );
  for (const blk of sorted) {
    const list = byDate.get(blk.date) ?? [];
    list.push(blk);
    byDate.set(blk.date, list);
  }

  const lines: string[] = [
    `# ${resolvePlanTitle(blocks)}`,
    '',
    `- **Daily Budget:** ${config.dailyMinutes} min/day (${config.focusBlockMinutes}m focus / ${config.breakMinutes}m break)`,
    `- **Enforcement:** ${config.enforcementMode === 'strict' ? 'Strict Lock-In' : config.enforcementMode === 'firm' ? 'Firm Accountability' : 'Guided Pace'}`,
    `- **Projected Finish:** ${metrics.projectedFinishDate ?? 'Unscheduled'}`,
    `- **Remaining Focus Work:** ${formatMinutesAsDuration(metrics.totalRemainingMinutes)} (${metrics.remainingScheduledBlocks} blocks)`,
    '',
  ];

  for (const [dateKey, dayBlocks] of byDate.entries()) {
    const dayTotal = dayBlocks.reduce((acc, b) => acc + b.durationMinutes, 0);
    lines.push(`## ${dateKey} (${formatMinutesAsDuration(dayTotal)})`, '');
    for (const blk of dayBlocks) {
      const checked = blk.status === 'completed' ? 'x' : ' ';
      lines.push(
        `- [${checked}] **${blk.startTime}** (${blk.durationMinutes}m) — ${blk.title} · _${blk.subtitle}_`
      );
    }
    lines.push('');
  }

  return `${lines.join('\n')}\n`;
}

export function exportStudyPlanToJson(
  blocks: readonly ScheduledStudyBlock[],
  config: StudyPlanConfig,
  metrics: PlannerMetrics
): string {
  return JSON.stringify(
    {
      schemaVersion: 1,
      source: 'rust-beginner-workbench',
      exportedAt: new Date().toISOString(),
      config,
      metrics,
      blocks,
    },
    null,
    2
  );
}
