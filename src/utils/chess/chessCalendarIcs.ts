/**
 * Universal Zero-OAuth Calendar Export (`src/utils/chess/chessCalendarIcs.ts`).
 * Generates RFC 5545 `.ics` files and 1-click Google Calendar template URLs
 * for weekly chess training drills without requiring OAuth.
 */

import type { ChessDossierDrill } from './chessDossierStore.ts';

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function formatIcsLocalDateTime(date: Date): string {
  return (
    `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}` +
    `T${pad2(date.getHours())}${pad2(date.getMinutes())}${pad2(date.getSeconds())}`
  );
}

function formatIcsUtcStamp(date: Date): string {
  return (
    `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}` +
    `T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`
  );
}

export function computeDrillSessionMinutes(weeklyHours: number, drillCount: number): number {
  const safeCount = Math.max(1, drillCount);
  const raw = Math.round((Math.max(0.5, weeklyHours) * 60) / safeCount);
  return Math.min(90, Math.max(30, raw));
}

export function getDrillStartDate(index: number, baseDate: Date = new Date()): Date {
  const offsets = [1, 3, 5];
  const dayOffset = offsets[index] ?? index * 2 + 1;
  const start = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate() + dayOffset,
    19,
    0,
    0,
    0
  );
  return start;
}

export function exportChessDrillsToIcs(params: {
  readonly player: string;
  readonly weeklyHours: number;
  readonly drills: readonly ChessDossierDrill[];
  readonly startDate?: Date;
}): string {
  const baseDate = params.startDate ?? new Date();
  const dtStamp = formatIcsUtcStamp(baseDate);
  const durationMinutes = computeDrillSessionMinutes(params.weeklyHours, params.drills.length);
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mastery Workbench//Chess Coach//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];

  params.drills.forEach((drill, idx) => {
    const start = getDrillStartDate(idx, baseDate);
    const end = new Date(start.getTime() + durationMinutes * 60_000);
    const uid = `chess-drill-${idx + 1}-${dtStamp}@mastery-workbench`;
    const summary = `Chess Drill (${params.player}): ${drill.title}`;
    const description = drill.detail || drill.title;

    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART:${formatIcsLocalDateTime(start)}`,
      `DTEND:${formatIcsLocalDateTime(end)}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
      'BEGIN:VALARM',
      'TRIGGER:-PT10M',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(`Upcoming: ${drill.title}`)}`,
      'END:VALARM',
      'END:VEVENT'
    );
  });

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

export function buildGoogleCalendarEventUrl(params: {
  readonly title: string;
  readonly details: string;
  readonly startDate: Date;
  readonly durationMinutes: number;
}): string {
  const end = new Date(params.startDate.getTime() + params.durationMinutes * 60_000);
  const dates = `${formatIcsLocalDateTime(params.startDate)}/${formatIcsLocalDateTime(end)}`;
  const search = new URLSearchParams({
    action: 'TEMPLATE',
    text: params.title,
    details: params.details,
    dates,
  });
  return `https://calendar.google.com/calendar/render?${search.toString()}`;
}
