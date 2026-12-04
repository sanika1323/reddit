import './index.css';
import '@fontsource/cinzel/latin-700.css';
import '@fontsource/cormorant-garamond/latin-500.css';
import './ui/landing.css';
import './ui/splash.css';

import { requestExpandedMode } from '@devvit/web/client';
import { StrictMode, type MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { Title } from './ui/Title';

// Inline feed card: no three.js here — just a still of the estate, rendered from
// our own scene, so the feed stays fast. Tapping opens the full game.

export const Splash = () => {
  const open = (e: MouseEvent) => requestExpandedMode(e.nativeEvent, 'game');
  return (
    <div className="noge-splash" onClick={open} role="button" aria-label="Open No One Gets Out">
      <div className="noge-splash-bg" aria-hidden />
      <div className="noge-splash-shade" aria-hidden />
      <div className="noge-grain" aria-hidden />
      <div className="noge-splash-ui">
        <Title />
        <button type="button" className="noge-item is-active noge-splash-cta" onClick={(e) => { e.stopPropagation(); open(e); }}>
          <span className="noge-item-orn" aria-hidden />
          Answer the call
          <span className="noge-item-orn" aria-hidden />
        </button>
        <p className="noge-splash-meta">A new night at Blackwell Estate, every day</p>
      </div>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
