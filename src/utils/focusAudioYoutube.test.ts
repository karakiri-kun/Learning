import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FOCUS_AUDIO_PRESETS_KEY,
  addFocusAudioPreset,
  loadFocusAudioPresets,
  mergeFocusAudioPresets,
  parseYoutubeMediaInput,
  removeFocusAudioPreset,
  reorderFocusAudioPresets,
  sanitizeFocusAudioPresets,
  updateFocusAudioPresetTitle,
} from './focusAudioYoutube.ts';
import {
  cycleRepeatMode,
  reorderQueueItem,
  resolveNextTrackIndex,
  resolvePrevTrackIndex,
} from './focusAudioQueue.ts';

function installMemoryLocalStorage() {
  const map = new Map<string, string>();
  const prev = (globalThis as { localStorage?: Storage }).localStorage;
  const mockStorage: Storage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
  return () => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: prev,
      configurable: true,
      writable: true,
    });
  };
}

test('parseYoutubeMediaInput parses supported YouTube URL formats and rejects invalid inputs', () => {
  const videoId = 'jfKfPfyJRdk';
  const listId = 'PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf';

  assert.deepEqual(parseYoutubeMediaInput(`https://www.youtube.com/watch?v=${videoId}`), {
    kind: 'video',
    videoId,
    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`,
  });

  assert.deepEqual(parseYoutubeMediaInput(`https://youtu.be/${videoId}?t=42`), {
    kind: 'video',
    videoId,
    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`,
  });

  assert.deepEqual(parseYoutubeMediaInput(`https://music.youtube.com/watch?v=${videoId}`), {
    kind: 'video',
    videoId,
    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`,
  });

  assert.deepEqual(parseYoutubeMediaInput(`https://youtube.com/shorts/${videoId}`), {
    kind: 'video',
    videoId,
    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`,
  });

  assert.deepEqual(parseYoutubeMediaInput(`https://www.youtube.com/embed/${videoId}`), {
    kind: 'video',
    videoId,
    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`,
  });

  assert.deepEqual(parseYoutubeMediaInput(`https://www.youtube.com/playlist?list=${listId}`), {
    kind: 'playlist',
    playlistId: listId,
    embedUrl: `https://www.youtube-nocookie.com/embed/videoseries?list=${listId}&rel=0&modestbranding=1`,
  });

  assert.deepEqual(
    parseYoutubeMediaInput(`https://www.youtube.com/watch?v=${videoId}&list=${listId}`),
    {
      kind: 'playlist',
      videoId,
      playlistId: listId,
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?list=${listId}&rel=0&modestbranding=1`,
    }
  );

  assert.deepEqual(parseYoutubeMediaInput(videoId), {
    kind: 'video',
    videoId,
    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`,
  });

  // Invalid / non-YouTube inputs
  assert.equal(parseYoutubeMediaInput(''), null);
  assert.equal(parseYoutubeMediaInput('not-a-valid-id'), null);
  assert.equal(parseYoutubeMediaInput('https://example.com/watch?v=jfKfPfyJRdk'), null);
  assert.equal(parseYoutubeMediaInput('https://youtube.com.evil.example/watch?v=jfKfPfyJRdk'), null);
  assert.equal(parseYoutubeMediaInput('javascript:alert(1)'), null);
});

test('Focus audio preset persistence supports add, deduplicate by embedUrl, cap, and remove', () => {
  const restore = installMemoryLocalStorage();
  try {
    assert.deepEqual(loadFocusAudioPresets(), []);

    const v1 = 'jfKfPfyJRdk';
    const afterFirst = addFocusAudioPreset('Lofi Study', `https://www.youtube.com/watch?v=${v1}`);
    assert.equal(afterFirst.length, 1);
    assert.equal(afterFirst[0].title, 'Lofi Study');
    assert.ok(localStorage.getItem(FOCUS_AUDIO_PRESETS_KEY));

    // Adding the same video via short URL deduplicates cleanly
    const afterDup = addFocusAudioPreset('Lofi Duplicate', `https://youtu.be/${v1}`);
    assert.equal(afterDup.length, 1);
    assert.equal(afterDup[0].title, 'Lofi Duplicate');

    // Adding a second distinct video keeps both
    const v2 = '5qap5aO4i9A';
    const afterSecond = addFocusAudioPreset('Chill Beats', `https://www.youtube.com/watch?v=${v2}`);
    assert.equal(afterSecond.length, 2);

    // Invalid URL is ignored without mutating existing presets
    const afterInvalid = addFocusAudioPreset('Bad', 'https://evil.example/audio');
    assert.equal(afterInvalid.length, 2);

    // Remove by id
    const targetId = afterSecond[0].id;
    const afterRemove = removeFocusAudioPreset(targetId);
    assert.equal(afterRemove.length, 1);
    assert.equal(loadFocusAudioPresets().length, 1);
  } finally {
    restore();
  }
});

test('parseYoutubeMediaInput rescues Mix/Radio URLs with a seed video and rejects Mix-only URLs', () => {
  const videoId = 'dQw4w9WgXcQ';
  assert.deepEqual(
    parseYoutubeMediaInput(`https://www.youtube.com/watch?v=${videoId}&list=RD${videoId}`),
    {
      kind: 'video',
      videoId,
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`,
      mixListStripped: true,
    }
  );

  assert.deepEqual(
    parseYoutubeMediaInput(`https://music.youtube.com/watch?v=${videoId}&list=RDMM${videoId}`),
    {
      kind: 'video',
      videoId,
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`,
      mixListStripped: true,
    }
  );

  assert.equal(parseYoutubeMediaInput(`https://www.youtube.com/playlist?list=RD${videoId}`), null);
  assert.equal(parseYoutubeMediaInput(`https://www.youtube.com/playlist?list=RDMM${videoId}`), null);
});

test('focusAudioQueue helpers cover repeat cycling, next/prev resolution, deterministic shuffle, and reordering', () => {
  assert.equal(cycleRepeatMode('off'), 'all');
  assert.equal(cycleRepeatMode('all'), 'one');
  assert.equal(cycleRepeatMode('one'), 'off');

  assert.equal(
    resolveNextTrackIndex({ currentIndex: 0, total: 0, repeatMode: 'off', shuffle: false }),
    null
  );
  assert.equal(
    resolveNextTrackIndex({ currentIndex: 1, total: 3, repeatMode: 'one', shuffle: true }),
    1
  );
  assert.equal(
    resolveNextTrackIndex({ currentIndex: 0, total: 3, repeatMode: 'off', shuffle: false }),
    1
  );
  assert.equal(
    resolveNextTrackIndex({ currentIndex: 2, total: 3, repeatMode: 'off', shuffle: false }),
    null
  );
  assert.equal(
    resolveNextTrackIndex({ currentIndex: 2, total: 3, repeatMode: 'all', shuffle: false }),
    0
  );

  // Deterministic shuffle must never return currentIndex when total > 1
  assert.equal(
    resolveNextTrackIndex({
      currentIndex: 1,
      total: 3,
      repeatMode: 'off',
      shuffle: true,
      rng: () => 0,
    }),
    0
  );
  assert.equal(
    resolveNextTrackIndex({
      currentIndex: 1,
      total: 3,
      repeatMode: 'off',
      shuffle: true,
      rng: () => 0.99,
    }),
    2
  );

  assert.equal(resolvePrevTrackIndex({ currentIndex: 0, total: 0, repeatMode: 'off' }), null);
  assert.equal(resolvePrevTrackIndex({ currentIndex: 2, total: 3, repeatMode: 'off' }), 1);
  assert.equal(resolvePrevTrackIndex({ currentIndex: 0, total: 3, repeatMode: 'all' }), 2);
  assert.equal(resolvePrevTrackIndex({ currentIndex: 0, total: 3, repeatMode: 'off' }), 0);

  assert.deepEqual(reorderQueueItem(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a']);
  assert.deepEqual(reorderQueueItem(['a', 'b', 'c'], 2, 0), ['c', 'a', 'b']);
  assert.deepEqual(reorderQueueItem(['a', 'b', 'c'], -1, 1), ['a', 'b', 'c']);
});

test('reorderFocusAudioPresets persists reordered queue items', () => {
  const restore = installMemoryLocalStorage();
  try {
    addFocusAudioPreset('First', 'https://www.youtube.com/watch?v=jfKfPfyJRdk');
    addFocusAudioPreset('Second', 'https://www.youtube.com/watch?v=5qap5aO4i9A');
    addFocusAudioPreset('Third', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    // addFocusAudioPreset prepends, so initial order is [Third, Second, First]
    const reordered = reorderFocusAudioPresets(0, 2);
    assert.deepEqual(
      reordered.map((p) => p.title),
      ['Second', 'First', 'Third']
    );
    assert.deepEqual(
      loadFocusAudioPresets().map((p) => p.title),
      ['Second', 'First', 'Third']
    );
  } finally {
    restore();
  }
});

test('updateFocusAudioPresetTitle persists resolved track title for matching preset', () => {
  const restore = installMemoryLocalStorage();
  try {
    const added = addFocusAudioPreset('', 'https://www.youtube.com/watch?v=hDz5oUodoTY');
    assert.equal(added[0].title, 'YouTube (hDz5oUodoTY)');

    const updated = updateFocusAudioPresetTitle(added[0].id, '  Ambient Study Beats  ');
    assert.equal(updated[0].title, 'Ambient Study Beats');
    assert.equal(loadFocusAudioPresets()[0].title, 'Ambient Study Beats');

    // Blank title is ignored without mutating
    const unchanged = updateFocusAudioPresetTitle(added[0].id, '   ');
    assert.equal(unchanged[0].title, 'Ambient Study Beats');
  } finally {
    restore();
  }
});

test('sanitizeFocusAudioPresets validates entries, clamps titles to 120 chars, deduplicates by embedUrl, and caps at 20', () => {
  const longTitle = 'A'.repeat(160);
  const raw = [
    null,
    { id: 'bad-url', title: 'Evil', url: 'https://evil.example/watch?v=jfKfPfyJRdk', createdAt: 10 },
    { id: 'bad-time', title: 'NaN', url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk', createdAt: NaN },
    { id: 'v1-a', title: longTitle, url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk', createdAt: 100 },
    { id: 'v1-b', title: 'Duplicate Short URL', url: 'https://youtu.be/jfKfPfyJRdk', createdAt: 200 },
    { id: 'v2', title: '   ', url: 'https://www.youtube.com/watch?v=5qap5aO4i9A', createdAt: 50 },
    ...Array.from({ length: 25 }, (_, i) => ({
      id: `cap-${i}`,
      title: `Track ${i}`,
      url: `https://www.youtube.com/watch?v=${String(i).padStart(11, 'x')}`,
      createdAt: 300 + i,
    })),
  ];

  const clean = sanitizeFocusAudioPresets(raw);
  assert.equal(clean.length, 20);
  assert.equal(clean[0].id, 'v1-a');
  assert.equal(clean[0].title.length, 120);
  assert.equal(clean[1].id, 'v2');
  assert.equal(clean[1].title, 'YouTube (5qap5aO4i9A)');
  assert.equal(clean.some((item) => item.id === 'v1-b'), false);
  assert.deepEqual(sanitizeFocusAudioPresets('not-an-array'), []);
});

test('mergeFocusAudioPresets deduplicates by embedUrl, prefers real titles over fallbacks, and sorts newest first', () => {
  const local = [
    {
      id: 'local-fallback',
      title: 'YouTube (jfKfPfyJRdk)',
      url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk',
      createdAt: 500,
    },
    {
      id: 'local-only',
      title: 'Local Synthwave',
      url: 'https://www.youtube.com/watch?v=5qap5aO4i9A',
      createdAt: 300,
    },
  ];
  const cloud = [
    {
      id: 'cloud-real',
      title: 'Lofi Girl Radio',
      url: 'https://youtu.be/jfKfPfyJRdk',
      createdAt: 400,
    },
    {
      id: 'cloud-playlist-fallback',
      title: 'YouTube Playlist',
      url: 'https://www.youtube.com/playlist?list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf',
      createdAt: 200,
    },
    {
      id: 'cloud-only',
      title: 'Cloud Piano',
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      createdAt: 600,
    },
  ];

  const merged = mergeFocusAudioPresets(local, cloud);
  assert.equal(merged.length, 4);
  assert.deepEqual(
    merged.map((p) => p.title),
    ['Cloud Piano', 'Lofi Girl Radio', 'Local Synthwave', 'YouTube Playlist']
  );
  // Real title kept newer createdAt from duplicate pair
  assert.equal(merged[1].createdAt, 500);
});
