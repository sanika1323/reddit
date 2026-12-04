import './index.css';
import '@fontsource/cinzel/latin-600.css';
import '@fontsource/cinzel/latin-700.css';
import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-500-italic.css';
import '@fontsource/cormorant-garamond/latin-600.css';
import './ui/landing.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Landing } from './ui/Landing';

// The estate plaque is painted onto a canvas with Cinzel, so wait (briefly) for the font.
const fontsReady = Promise.race([
  Promise.all([
    document.fonts.load('600 70px "Cinzel"'),
    document.fonts.load('700 70px "Cinzel"'),
    document.fonts.load('500 20px "Cormorant Garamond"'),
  ]),
  new Promise((resolve) => window.setTimeout(resolve, 1500)),
]);

void fontsReady.then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Landing />
    </StrictMode>
  );
});
