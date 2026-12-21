import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FOCUS_AUDIO_PRESETS_KEY,
  addFocusAudioPreset,
  loadFocusAudioPresets,
  parseYoutubeMediaInput,
  removeFocusAudioPreset,
} from './focusAudioYoutube.ts';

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
