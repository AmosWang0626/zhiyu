import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { LearningProvider } from './store';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LearningProvider>
      <App />
    </LearningProvider>
  </StrictMode>,
);
