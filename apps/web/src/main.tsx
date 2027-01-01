import '@lexiflow/design/base.css';
import '@lexiflow/popup/highlight.css';
import './styles/shell.css';
import './styles/common.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { keepPagesFresh } from './app/extension-bridge.ts';
import { applySavedSea } from './app/hour.ts';
import { registerOffline } from './app/offline.ts';
import { IN_EXTENSION } from './app/services.ts';
import { startAutoSync } from './app/sync.ts';
import { receiveShared } from './app/shared.ts';

applySavedSea();
await receiveShared();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
startAutoSync();
registerOffline();
if (IN_EXTENSION) keepPagesFresh();
