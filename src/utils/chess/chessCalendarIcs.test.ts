import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildGoogleCalendarEventUrl,
  computeDrillSessionMinutes,
  exportChessDrillsToIcs,
  getDrillStartDate,
} from './chessCalendarIcs.ts';

test('exportChessDrillsToIcs emits valid RFC 5545 calendar with alarms and escaping', () => {
  const startDate = new Date(2026, 11, 20, 12, 0, 0);
  const ics = exportChessDrillsToIcs({
    player: 'Alice',
    weeklyHours: 3,
    startDate,
    drills: [
      {
        id: 'drill-1',
        title: 'Forks, Pins; Skewers',
        detail: 'Line 1\nLine 2, focus\\precision',
        completed: false,
      },
      {
        id: 'drill-2',
        title: 'Rook Endgames',
        detail: 'Practice Lucena & Philidor.',
        completed: true,
      },
    ],
  });

  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /VERSION:2\.0\r\n/);
  assert.match(ics, /PRODID:-\/\/Mastery Workbench\/\/Chess Coach\/\/EN\r\n/);
  assert.equal((ics.match(/BEGIN:VEVENT/g) ?? []).length, 2);
  assert.equal((ics.match(/TRIGGER:-PT10M/g) ?? []).length, 2);
  assert.match(ics, /SUMMARY:Chess Drill \(Alice\): Forks\\, Pins\\; Skewers/);
  assert.match(ics, /DESCRIPTION:Line 1\\nLine 2\\, focus\\\\precision/);
  assert.match(ics, /DTSTART:20261221T190000\r\n/);
  assert.match(ics, /DTSTART:20261223T190000\r\n/);
  assert.match(ics, /END:VCALENDAR\r\n$/);
});

test('computeDrillSessionMinutes clamps sessions between 30 and 90 minutes', () => {
  assert.equal(computeDrillSessionMinutes(0.5, 3), 30);
  assert.equal(computeDrillSessionMinutes(3, 3), 60);
  assert.equal(computeDrillSessionMinutes(10, 2), 90);
});

test('buildGoogleCalendarEventUrl builds zero-OAuth template link', () => {
  const start = getDrillStartDate(0, new Date(2026, 11, 20, 8, 0, 0));
  const url = buildGoogleCalendarEventUrl({
    title: 'Chess Drill: Tactics',
    details: 'Solve 20 puzzles.',
    startDate: start,
    durationMinutes: 45,
  });

  assert.ok(url.startsWith('https://calendar.google.com/calendar/render?'));
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get('action'), 'TEMPLATE');
  assert.equal(parsed.searchParams.get('text'), 'Chess Drill: Tactics');
  assert.equal(parsed.searchParams.get('details'), 'Solve 20 puzzles.');
  assert.equal(parsed.searchParams.get('dates'), '20261221T190000/20261221T194500');
});
