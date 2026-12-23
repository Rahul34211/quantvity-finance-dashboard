import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';

console.log('!!! MAIN.TSX START !!!');

const rootElement = document.getElementById('root');
if (rootElement) {
  const root = createRoot(rootElement);
  root.render(
    <StrictMode>
      <App />
    </StrictMode>
  );
  console.log('!!! MAIN.TSX RENDERED !!!');
} else {
  console.error('!!! ROOT MISSING !!!');
}
