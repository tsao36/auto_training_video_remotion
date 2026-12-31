import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Start with the installed fonts, including when the external font service is offline.
function loadStudioFonts() {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=IBM+Plex+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&family=Noto+Serif+TC:wght@500;600;700&display=swap';
  document.head.append(link);
}
window.addEventListener('load', () => {
  if ('requestIdleCallback' in window) requestIdleCallback(loadStudioFonts, {timeout: 2000});
  else setTimeout(loadStudioFonts, 500);
}, {once: true});
