import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import {
  NATIVE_CALENDAR_CHANGED_EVENT,
  NATIVE_CALENDAR_STORAGE_KEY,
  addNativeCalendarEvent,
  buildNativeEventsFromChessDrills,
  deleteNativeCalendarEvent,
  hasNativeCalendarSource,
  loadNativeCalendarEvents,
  pruneRemainingEventsBySource,
  replaceNativeCalendarEventsBySource,
  saveNativeCalendarEvents,
  summarizeNativeCalendarProgress,
  toggleNativeCalendarEvent,
} from './nativeCalendarStore.ts';

function installMockWindow() {
  const store = new Map<string, string>();
  const dispatched: string[] = [];
  const mockWindow = {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    },
    dispatchEvent: (event: { type: string }) => {
      dispatched.push(event.type);
      return true;
    },
  };
  (globalThis as unknown as { window: typeof mockWindow }).window = mockWindow;
  return { store, dispatched };
}

describe('nativeCalendarStore', () => {
  let mock: ReturnType<typeof installMockWindow>;

  beforeEach(() => {
    mock = installMockWindow();
  });

  it('adds, toggles, and deletes events while dispatching change events', () => {
    const added = addNativeCalendarEvent({
      dateKey: '2026-12-30',
      startTime: '09:30',
      durationMinutes: 45,
      title: 'Linear Algebra Review',
      detail: 'Eigenvalues practice',
      category: 'study',
    });
    assert.equal(added.length, 1);
    assert.equal(added[0].completed, false);
    assert.equal(added[0].title, 'Linear Algebra Review');
    assert.ok(mock.store.has(NATIVE_CALENDAR_STORAGE_KEY));
    assert.ok(mock.dispatched.includes(NATIVE_CALENDAR_CHANGED_EVENT));

    const toggled = toggleNativeCalendarEvent(added[0].id);
    assert.equal(toggled[0].completed, true);

    const remaining = deleteNativeCalendarEvent(added[0].id);
    assert.equal(remaining.length, 0);
    assert.equal(loadNativeCalendarEvents().length, 0);
  });

  it('deduplicates and replaces prior events with the same sourceId', () => {
    addNativeCalendarEvent({
      dateKey: '2026-12-30',
      startTime: '08:00',
      durationMinutes: 30,
      title: 'Manual Event',
      detail: 'Keep me',
      category: 'custom',
    });

    const firstBatch = buildNativeEventsFromChessDrills({
      player: 'Hikaru',
      playerKey: 'hikaru',
      weeklyHours: 3,
      startDate: new Date(2026, 11, 29),
      drills: [
        { id: 'd1', title: 'Endgame', detail: 'Lucena position', completed: false },
        { id: 'd2', title: 'Tactics', detail: 'Pin motifs', completed: false },
      ],
    });
    replaceNativeCalendarEventsBySource('chess-dossier:hikaru', firstBatch);
    assert.equal(loadNativeCalendarEvents().length, 3);

    const secondBatch = buildNativeEventsFromChessDrills({
      player: 'Hikaru',
      playerKey: 'hikaru',
      weeklyHours: 3,
      startDate: new Date(2026, 11, 29),
      drills: [{ id: 'd3', title: 'Openings', detail: 'Sicilian Najdorf', completed: false }],
    });
    const replaced = replaceNativeCalendarEventsBySource('chess-dossier:hikaru', secondBatch);
    assert.equal(replaced.length, 2);
    assert.ok(replaced.some((e) => e.title === 'Manual Event'));
    assert.ok(replaced.some((e) => e.title.includes('Openings')));
    assert.ok(!replaced.some((e) => e.title.includes('Endgame')));
  });

  it('tracks source presence with hasNativeCalendarSource and replaces prefixed dossier sources', () => {
    const sourceId = 'chess-dossier:hikaru:dossier-1';
    assert.equal(hasNativeCalendarSource(sourceId), false);
    const events = buildNativeEventsFromChessDrills({
      player: 'Hikaru',
      playerKey: 'hikaru',
      dossierId: 'dossier-1',
      weeklyHours: 3,
      startDate: new Date(2026, 11, 29),
      drills: [{ id: 'd1', title: 'Endgame', detail: 'Lucena position', completed: false }],
    });
    replaceNativeCalendarEventsBySource('chess-dossier:hikaru', events);
    assert.equal(hasNativeCalendarSource(sourceId), true);
    assert.equal(hasNativeCalendarSource('chess-dossier:hikaru:dossier-2'), false);

    const nextEvents = buildNativeEventsFromChessDrills({
      player: 'Hikaru',
      playerKey: 'hikaru',
      dossierId: 'dossier-2',
      weeklyHours: 3,
      startDate: new Date(2026, 11, 29),
      drills: [{ id: 'd2', title: 'Tactics', detail: 'Pin motifs', completed: false }],
    });
    replaceNativeCalendarEventsBySource('chess-dossier:hikaru', nextEvents);
    assert.equal(hasNativeCalendarSource(sourceId), false);
    assert.equal(hasNativeCalendarSource('chess-dossier:hikaru:dossier-2'), true);
  });

  it('builds chess drill events on days +1, +3, +5 at 19:00', () => {
    const startDate = new Date(2026, 11, 1); // Dec 1, 2026
    const events = buildNativeEventsFromChessDrills({
      player: 'Magnus',
      playerKey: 'magnus',
      weeklyHours: 3,
      startDate,
      drills: [
        { id: '1', title: 'Drill A', detail: 'Detail A', completed: false },
        { id: '2', title: 'Drill B', detail: 'Detail B', completed: true },
        { id: '3', title: 'Drill C', detail: '', completed: false },
      ],
    });
    assert.equal(events.length, 3);
    assert.deepEqual(
      events.map((e) => e.dateKey),
      ['2026-12-02', '2026-12-04', '2026-12-06']
    );
    assert.ok(events.every((e) => e.startTime === '19:00'));
    assert.ok(events.every((e) => e.category === 'chess'));
    assert.ok(events.every((e) => e.sourceId === 'chess-dossier:magnus'));
    assert.equal(events[1].completed, true);
    assert.equal(events[2].detail, 'Drill C');
    assert.equal(events[0].durationMinutes, 60);
  });

  it('caps stored events at 200', () => {
    const many = Array.from({ length: 215 }, (_, idx) => ({
      id: `bulk-${idx}`,
      dateKey: '2026-12-30',
      startTime: '10:00',
      durationMinutes: 30,
      title: `Event ${idx}`,
      detail: '',
      category: 'custom' as const,
      completed: false,
    }));
    const saved = saveNativeCalendarEvents(many);
    assert.equal(saved.length, 200);
  });

  it('summarizes completed and scheduled minutes with optional sourcePrefix', () => {
    const events = [
      {
        id: 'c1',
        dateKey: '2026-12-01',
        startTime: '19:00',
        durationMinutes: 45,
        title: 'Drill 1',
        detail: '',
        category: 'chess' as const,
        completed: true,
        sourceId: 'chess-dossier:alice:d1',
      },
      {
        id: 'c2',
        dateKey: '2026-12-03',
        startTime: '19:00',
        durationMinutes: 60,
        title: 'Drill 2',
        detail: '',
        category: 'chess' as const,
        completed: false,
        sourceId: 'chess-dossier:alice:d1',
      },
      {
        id: 'm1',
        dateKey: '2026-12-02',
        startTime: '10:00',
        durationMinutes: 30,
        title: 'Other Study',
        detail: '',
        category: 'study' as const,
        completed: true,
      },
    ];
    const filtered = summarizeNativeCalendarProgress(events, 'chess-dossier:alice');
    assert.deepEqual(filtered, {
      totalEvents: 2,
      completedEvents: 1,
      scheduledMinutes: 105,
      completedMinutes: 45,
      remainingEvents: 1,
    });
    const all = summarizeNativeCalendarProgress(events);
    assert.equal(all.totalEvents, 3);
    assert.equal(all.completedMinutes, 75);
  });

  it('prunes uncompleted future events by sourcePrefix while keeping completed history', () => {
    saveNativeCalendarEvents([
      {
        id: 'c1',
        dateKey: '2026-12-01',
        startTime: '19:00',
        durationMinutes: 45,
        title: 'Done Drill',
        detail: '',
        category: 'chess',
        completed: true,
        sourceId: 'chess-dossier:alice:d1',
      },
      {
        id: 'c2',
        dateKey: '2026-12-03',
        startTime: '19:00',
        durationMinutes: 60,
        title: 'Stale Drill',
        detail: '',
        category: 'chess',
        completed: false,
        sourceId: 'chess-dossier:alice:d1',
      },
      {
        id: 'm1',
        dateKey: '2026-12-04',
        startTime: '10:00',
        durationMinutes: 30,
        title: 'Manual Event',
        detail: '',
        category: 'custom',
        completed: false,
      },
    ]);
    const remaining = pruneRemainingEventsBySource('chess-dossier:alice');
    assert.deepEqual(
      remaining.map((e) => e.id),
      ['c1', 'm1']
    );
  });
});
