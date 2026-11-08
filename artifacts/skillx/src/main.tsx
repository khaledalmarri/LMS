import { createRoot } from 'react-dom/client';

import App from './App';
import { ErrorBoundary } from '@/components/error-boundary';

import './index.css';
import { recordLandingVisit } from './lib/visits';
void recordLandingVisit().catch(() => console.warn("Visit recording unavailable; registration will retry."));

// Do this before rendering/pinning the hero. Restoring a previous scroll offset
// can otherwise reopen the page halfway through its full-screen X transition.
const homePath = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';
const startsAtHero = () =>
  (window.location.pathname.replace(/\/$/, '') || '/') === homePath &&
  !window.location.hash;
const resetHomeScroll = () => {
  if (startsAtHero()) {
    window.history.scrollRestoration = 'manual';
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }
};
resetHomeScroll();
// Also handle a page restored from the browser's back/forward cache.
window.addEventListener('pageshow', resetHomeScroll);

createRoot(document.getElementById('root')!, {
  // Keeps caught errors off reportError(), which would raise the dev overlay.
  onCaughtError: (error, errorInfo) => {
    console.error(error, errorInfo.componentStack);
  },
}).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
