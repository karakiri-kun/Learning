import { memo } from 'react';
import { WifiOff } from 'lucide-react';
import { useLanguage } from '../../hooks/useLanguage';
import { usePwaInstallUpdate } from '../../hooks/usePwaInstallUpdate';

export const PwaUpdateBanner = memo(function PwaUpdateBanner() {
  const { isOffline } = usePwaInstallUpdate();
  const { pick } = useLanguage();

  if (!isOffline) return null;

  return (
    <div
      data-testid="pwa-status-banner"
      className="fixed bottom-12 left-4 z-40 flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border-strong)] shadow-xl text-xs"
    >
      <span className="inline-flex items-center gap-1.5 text-amber-300 font-mono">
        <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{pick('Offline Ready', 'Siap Offline')}</span>
      </span>
    </div>
  );
});
