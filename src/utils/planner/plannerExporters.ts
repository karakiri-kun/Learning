import type {
  PlannerMetrics,
  ScheduledStudyBlock,
  StudyPlanConfig,
} from '../../types/workbench.ts';
import { formatMinutesAsDuration } from './plannerDateAndDefaults.ts';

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

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Rust Beginner Workbench//Mastery Planner//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Rust Mastery Study Plan',
  ];

  for (const blk of activeBlocks) {
    const dtStart = formatIcsLocalDateTime(blk.date, blk.startTime, 0);
    const dtEnd = formatIcsLocalDateTime(blk.date, blk.startTime, blk.durationMinutes);
    const uid = `${blk.id}@rust-beginner-workbench.local`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:${escapeIcsText(`[Rust Mastery] ${blk.title}`)}`,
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
    '# Rust Mastery Study Plan',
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
