import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import '@fontsource/roboto/latin-400.css';
import '@fontsource/roboto/latin-500.css';
import '@fontsource/roboto/latin-500-italic.css';
import '@fontsource/roboto/latin-700.css';
import '@fontsource/roboto/latin-900.css';
import { App } from './main';
import './styles.css';

const root = document.getElementById('root')!;
const initialYear = Number(root.dataset.prerendered ?? new Date().getFullYear());
const app = <StrictMode><App initialYear={initialYear} /></StrictMode>;

if (root.hasAttribute('data-prerendered')) hydrateRoot(root, app);
else createRoot(root).render(app);
