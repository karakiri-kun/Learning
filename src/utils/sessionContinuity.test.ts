import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LAST_ACTIVE_SESSION_KEY,
  LESSON_PROGRESS_STORAGE_KEY,
  PROBLEM_DRAFTS_STORAGE_KEY,
  clearLastActiveSession,
  clearMathProblemDraft,
  loadLastActiveSession,
  loadLessonStageProgress,
  loadMathProblemDraft,
  saveLastActiveSession,
  saveLessonStageProgress,
  saveMathProblemDraft,
} from './sessionContinuity';

function installMockLocalStorage(): { restore: () => void; store: Map<string, string> } {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const store = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    key: (idx: number) => Array.from(store.keys())[idx] ?? null,
    get length() {
      return store.size;
    },
  };
  (globalThis as { window?: unknown }).window = { localStorage };
  return {
    store,
    restore: () => {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    },
  };
}

test('sessionContinuity functions are SSR-safe when window is absent', () => {
  assert.equal(loadMathProblemDraft('prob-1'), null);
  assert.equal(loadLessonStageProgress('prob-m1'), null);
  assert.equal(loadLastActiveSession(), null);
  assert.doesNotThrow(() =>
    saveMathProblemDraft('prob-1', {
      answerText: '0.5',
      selectedChoiceId: null,
      hintStage: 1,
      revealedSteps: 1,
    })
  );
  assert.doesNotThrow(() => clearMathProblemDraft('prob-1'));
  assert.doesNotThrow(() =>
    saveLessonStageProgress('prob-m1', {
      chapterId: 'lab',
      completedChapters: ['found-intro'],
      labMissionIdx: 1,
      labMissionComplete: false,
    })
  );
  assert.doesNotThrow(() =>
    saveLastActiveSession({
      url: '/course/probability/module/prob-m1?view=lesson',
      courseId: 'probability',
      label: 'Topic 1 · Lesson',
    })
  );
  assert.doesNotThrow(() => clearLastActiveSession());
});

test('problem drafts save, load, clear-on-empty, clear-on-solve, and evict LRU at 30 items', () => {
  const { store, restore } = installMockLocalStorage();
  try {
    saveMathProblemDraft('prob-1', {
      answerText: '3/8',
      selectedChoiceId: 'c2',
      hintStage: 2,
      revealedSteps: 2,
    });
    const loaded = loadMathProblemDraft('prob-1');
    assert.ok(loaded);
    assert.equal(loaded.answerText, '3/8');
    assert.equal(loaded.selectedChoiceId, 'c2');
    assert.equal(loaded.hintStage, 2);
    assert.equal(loaded.revealedSteps, 2);
    assert.equal(typeof loaded.updatedAt, 'number');

    // Empty / default draft deletes the entry instead of storing noise
    saveMathProblemDraft('prob-1', {
      answerText: '   ',
      selectedChoiceId: null,
      hintStage: 0,
      revealedSteps: 1,
    });
    assert.equal(loadMathProblemDraft('prob-1'), null);

    // Explicit clear (used when problem/trap is solved)
    saveMathProblemDraft('prob-2', {
      answerText: '0.75',
      selectedChoiceId: null,
      hintStage: 0,
      revealedSteps: 1,
    });
    assert.ok(loadMathProblemDraft('prob-2'));
    clearMathProblemDraft('prob-2');
    assert.equal(loadMathProblemDraft('prob-2'), null);

    // LRU cap of 30 items
    const realNow = Date.now;
    let fakeNow = 1_000_000;
    Date.now = () => fakeNow++;
    try {
      for (let i = 0; i < 35; i++) {
        saveMathProblemDraft(`item-${i}`, {
          answerText: `${i}`,
          selectedChoiceId: null,
          hintStage: 0,
          revealedSteps: 1,
        });
      }
      const raw = JSON.parse(store.get(PROBLEM_DRAFTS_STORAGE_KEY) ?? '{}') as Record<
        string,
        unknown
      >;
      assert.equal(Object.keys(raw).length, 30);
      assert.equal(loadMathProblemDraft('item-0'), null);
      assert.equal(loadMathProblemDraft('item-4'), null);
      assert.equal(loadMathProblemDraft('item-5')?.answerText, '5');
      assert.equal(loadMathProblemDraft('item-34')?.answerText, '34');
    } finally {
      Date.now = realNow;
    }
  } finally {
    restore();
  }
});

test('lesson stage progress saves, loads, deduplicates completedChapters, and evicts LRU at 40 modules', () => {
  const { store, restore } = installMockLocalStorage();
  try {
    saveLessonStageProgress('prob-m1', {
      chapterId: 'lab',
      completedChapters: ['found-intro', 'found-intro', 'lab'],
      labMissionIdx: 2,
      labMissionComplete: true,
    });
    const loaded = loadLessonStageProgress('prob-m1');
    assert.ok(loaded);
    assert.equal(loaded.chapterId, 'lab');
    assert.deepEqual(loaded.completedChapters, ['found-intro', 'lab']);
    assert.equal(loaded.labMissionIdx, 2);
    assert.equal(loaded.labMissionComplete, true);

    store.clear();
    const realNow = Date.now;
    let fakeNow = 2_000_000;
    Date.now = () => fakeNow++;
    try {
      for (let i = 0; i < 45; i++) {
        saveLessonStageProgress(`mod-${i}`, {
          chapterId: 'formula',
          completedChapters: ['lab'],
          labMissionIdx: i % 3,
          labMissionComplete: false,
        });
      }
      const raw = JSON.parse(store.get(LESSON_PROGRESS_STORAGE_KEY) ?? '{}') as Record<
        string,
        unknown
      >;
      assert.equal(Object.keys(raw).length, 40);
      assert.equal(loadLessonStageProgress('mod-0'), null);
      assert.equal(loadLessonStageProgress('mod-4'), null);
      assert.equal(loadLessonStageProgress('mod-5')?.chapterId, 'formula');
      assert.equal(loadLessonStageProgress('mod-44')?.labMissionIdx, 44 % 3);
    } finally {
      Date.now = realNow;
    }
  } finally {
    restore();
  }
});

test('lastActiveSession saves, loads, ignores root URL, expires after 24h, and clears cleanly', () => {
  const { store, restore } = installMockLocalStorage();
  try {
    saveLastActiveSession({
      url: '/',
      courseId: 'probability',
      label: 'Home',
    });
    assert.equal(loadLastActiveSession(), null);

    const realNow = Date.now;
    const baseTime = 10_000_000;
    Date.now = () => baseTime;
    try {
      saveLastActiveSession({
        url: '/course/probability/module/prob-m1?item=prob-m1-p1',
        courseId: 'probability',
        label: 'Topic 1 · Problem 1',
      });
      const loaded = loadLastActiveSession();
      assert.ok(loaded);
      assert.equal(loaded.url, '/course/probability/module/prob-m1?item=prob-m1-p1');
      assert.equal(loaded.courseId, 'probability');
      assert.equal(loaded.label, 'Topic 1 · Problem 1');

      // 23h59m later -> still valid
      Date.now = () => baseTime + 24 * 60 * 60_000 - 1_000;
      assert.ok(loadLastActiveSession());

      // >24h later -> expired
      Date.now = () => baseTime + 24 * 60 * 60_000 + 1;
      assert.equal(loadLastActiveSession(), null);

      // Clear removes storage key
      Date.now = () => baseTime;
      clearLastActiveSession();
      assert.equal(store.get(LAST_ACTIVE_SESSION_KEY), undefined);
      assert.equal(loadLastActiveSession(), null);
    } finally {
      Date.now = realNow;
    }
  } finally {
    restore();
  }
});
