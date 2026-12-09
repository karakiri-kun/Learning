import { useCallback, useSyncExternalStore } from 'react';
import {
  isAudioMuted,
  playTactileCue,
  setAudioMuted,
  subscribeAudioMute,
  toggleAudioMuted,
} from '../utils/audioChime.ts';

const getServerMutedSnapshot = () => false;

/**
 * Reactive global mute state synced across AppNavRail, TopBar, and browser tabs.
 */
export function useAudioMute() {
  const isMuted = useSyncExternalStore(subscribeAudioMute, isAudioMuted, getServerMutedSnapshot);

  const toggleMute = useCallback(() => {
    const nextMuted = toggleAudioMuted();
    if (!nextMuted) {
      playTactileCue('confidence');
    }
  }, []);

  return {
    isMuted,
    setMuted: setAudioMuted,
    toggleMute,
  };
}
