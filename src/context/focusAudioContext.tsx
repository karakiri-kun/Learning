import { createContext, useContext } from 'react';

export interface FocusAudioControlValue {
  isOpen: boolean;
  isActive: boolean;
  onToggle: () => void;
}

export const FocusAudioContext = createContext<FocusAudioControlValue | null>(null);

export function useFocusAudioControl(): FocusAudioControlValue | null {
  return useContext(FocusAudioContext);
}
