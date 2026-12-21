import { useCallback, useEffect, useRef, useState } from 'react';
import type { FocusAudioRepeatMode } from '../../utils/focusAudioQueue';
import type { YoutubeMediaTarget } from '../../utils/focusAudioYoutube';
import {
  loadYoutubeIframeApi,
  YTPlayerState,
  type YTPlayer,
} from '../../utils/youtubeIframeApi';

function syncPlaylistModes(
  player: YTPlayer | null,
  target: YoutubeMediaTarget | null,
  repeatMode: FocusAudioRepeatMode,
  shuffle: boolean
) {
  if (!player || target?.kind !== 'playlist') return;
  try {
    player.setLoop(repeatMode === 'all');
    player.setShuffle(shuffle);
  } catch {
    // Player may still be initializing its internal playlist controller.
  }
}

interface UseYoutubeFocusPlayerParams {
  activeTarget: YoutubeMediaTarget | null;
  repeatMode: FocusAudioRepeatMode;
  shuffle: boolean;
  onTrackEnded: () => void;
  onTitleResolved?: (title: string) => void;
  onPlayingStateChange?: (isPlaying: boolean) => void;
}

export function useYoutubeFocusPlayer({
  activeTarget,
  repeatMode,
  shuffle,
  onTrackEnded,
  onTitleResolved,
  onPlayingStateChange,
}: UseYoutubeFocusPlayerParams) {
  const [playerError, setPlayerError] = useState<string | null>(null);

  const playerHostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const playerReadyRef = useRef(false);
  const activeTargetRef = useRef<YoutubeMediaTarget | null>(activeTarget);
  const repeatModeRef = useRef<FocusAudioRepeatMode>(repeatMode);
  const shuffleRef = useRef(shuffle);
  const onTrackEndedRef = useRef(onTrackEnded);
  const onTitleResolvedRef = useRef(onTitleResolved);
  const onPlayingStateChangeRef = useRef(onPlayingStateChange);

  useEffect(() => {
    activeTargetRef.current = activeTarget;
  }, [activeTarget]);

  useEffect(() => {
    onTrackEndedRef.current = onTrackEnded;
  }, [onTrackEnded]);

  useEffect(() => {
    onTitleResolvedRef.current = onTitleResolved;
  }, [onTitleResolved]);

  useEffect(() => {
    onPlayingStateChangeRef.current = onPlayingStateChange;
  }, [onPlayingStateChange]);

  useEffect(() => {
    repeatModeRef.current = repeatMode;
    syncPlaylistModes(playerRef.current, activeTargetRef.current, repeatMode, shuffleRef.current);
  }, [repeatMode]);

  useEffect(() => {
    shuffleRef.current = shuffle;
    syncPlaylistModes(playerRef.current, activeTargetRef.current, repeatModeRef.current, shuffle);
  }, [shuffle]);

  const applyTarget = useCallback((target: YoutubeMediaTarget) => {
    const player = playerRef.current;
    if (!player || !playerReadyRef.current) return;
    try {
      if (target.kind === 'playlist' && target.playlistId) {
        player.loadPlaylist({ listType: 'playlist', list: target.playlistId, index: 0 });
        syncPlaylistModes(player, target, repeatModeRef.current, shuffleRef.current);
      } else if (target.videoId) {
        player.loadVideoById(target.videoId);
      }
    } catch {
      setPlayerError('Could not load this YouTube track in the player.');
    }
  }, []);

  const destroyPlayer = useCallback(() => {
    playerReadyRef.current = false;
    if (playerRef.current) {
      try {
        playerRef.current.destroy();
      } catch {
        // Ignore teardown errors from detached iframes.
      }
      playerRef.current = null;
    }
    if (playerHostRef.current) {
      playerHostRef.current.replaceChildren();
    }
    setPlayerError(null);
  }, []);

  const stepPlaylist = useCallback((direction: 'prev' | 'next') => {
    try {
      if (direction === 'prev') {
        playerRef.current?.previousVideo();
      } else {
        playerRef.current?.nextVideo();
      }
    } catch {
      // Ignore if player is not ready.
    }
  }, []);

  const togglePlayPause = useCallback(() => {
    const player = playerRef.current;
    if (!player || !playerReadyRef.current) return;
    try {
      const state = player.getPlayerState?.();
      if (state === YTPlayerState.PLAYING) {
        player.pauseVideo();
      } else {
        player.playVideo();
      }
    } catch {
      // Ignore if player is not ready.
    }
  }, []);

  const hasActiveTarget = activeTarget !== null;

  useEffect(() => {
    if (!hasActiveTarget) {
      playerReadyRef.current = false;
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // Ignore teardown errors.
        }
        playerRef.current = null;
      }
      return;
    }

    if (playerRef.current) return;

    let cancelled = false;
    void loadYoutubeIframeApi()
      .then((YT) => {
        if (cancelled || !playerHostRef.current || !activeTargetRef.current) return;
        const initialTarget = activeTargetRef.current;
        const mountNode = document.createElement('div');
        playerHostRef.current.replaceChildren(mountNode);

        playerRef.current = new YT.Player(mountNode, {
          host: 'https://www.youtube-nocookie.com',
          width: '100%',
          height: '100%',
          videoId: initialTarget.kind === 'video' ? initialTarget.videoId : undefined,
          playerVars: {
            rel: 0,
            modestbranding: 1,
            autoplay: 1,
            ...(initialTarget.kind === 'playlist' && initialTarget.playlistId
              ? { listType: 'playlist', list: initialTarget.playlistId }
              : {}),
          },
          events: {
            onReady: (event) => {
              if (cancelled) return;
              playerReadyRef.current = true;
              const current = activeTargetRef.current;
              if (current?.kind === 'playlist' && current.playlistId) {
                syncPlaylistModes(event.target, current, repeatModeRef.current, shuffleRef.current);
              }
              try {
                const title = event.target.getVideoData?.()?.title?.trim();
                if (title) {
                  onTitleResolvedRef.current?.(title);
                }
              } catch {
                // Ignore metadata read errors before video loads.
              }
            },
            onStateChange: (event) => {
              if (cancelled) return;
              onPlayingStateChangeRef.current?.(event.data === YTPlayerState.PLAYING);
              if (event.data === YTPlayerState.PLAYING || event.data === YTPlayerState.CUED) {
                try {
                  const title = event.target.getVideoData?.()?.title?.trim();
                  if (title) {
                    onTitleResolvedRef.current?.(title);
                  }
                } catch {
                  // Ignore metadata read errors.
                }
              }
              if (event.data !== YTPlayerState.ENDED) return;
              const current = activeTargetRef.current;
              if (repeatModeRef.current === 'one' && current?.kind === 'video') {
                event.target.seekTo(0, true);
                event.target.playVideo();
                return;
              }
              onTrackEndedRef.current();
            },
            onError: () => {
              if (!cancelled) {
                setPlayerError('YouTube could not play this item (it may restrict embedding).');
              }
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) {
          setPlayerError('Unable to load YouTube Player API. Check your connection or CSP.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [hasActiveTarget]);

  useEffect(() => {
    return () => {
      playerReadyRef.current = false;
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // Ignore unmount errors.
        }
        playerRef.current = null;
      }
    };
  }, []);

  return {
    playerHostRef,
    playerError,
    setPlayerError,
    applyTarget,
    destroyPlayer,
    stepPlaylist,
    togglePlayPause,
  };
}
