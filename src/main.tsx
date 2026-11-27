/**
 * StayFinder Root Client Entry Proxy
 */

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from '../client/src/App.jsx';
import '../client/src/index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
