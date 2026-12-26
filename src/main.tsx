import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { initPwaServiceWorker } from './hooks/usePwaInstallUpdate.ts';
import { installVitePreloadErrorRecovery } from './utils/chunkLoadRecovery.ts';
import './index.css';

installVitePreloadErrorRecovery();
initPwaServiceWorker();

const googleFontsLink = document.getElementById('google-fonts-css');
if (googleFontsLink instanceof HTMLLinkElement && googleFontsLink.media !== 'all') {
  googleFontsLink.media = 'all';
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
