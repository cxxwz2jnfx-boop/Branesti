import '@fontsource/barlow-condensed/400.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/600.css';
import '@fontsource/jetbrains-mono/700.css';
import './ui/styles.css';
import { Engine } from './core/Engine';

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  const uiRoot = document.getElementById('ui-layer') as HTMLElement | null;
  const loadingScreen = document.getElementById('loading-screen') as HTMLElement | null;
  const loadingFill = document.getElementById('loading-bar-fill') as HTMLElement | null;
  const loadingStep = document.getElementById('loading-step') as HTMLElement | null;

  if (!canvas || !uiRoot) {
    throw new Error('Missing #game-canvas or #ui-layer container.');
  }

  const engine = new Engine(canvas, uiRoot);

  await engine.init((pct, stepText) => {
    if (loadingFill) loadingFill.style.width = `${pct}%`;
    if (loadingStep) loadingStep.textContent = stepText;
  });

  if (loadingScreen) {
    loadingScreen.classList.add('fade-out');
    window.setTimeout(() => loadingScreen.remove(), 500);
  }

  window.addEventListener('beforeunload', () => engine.dispose());
}

bootstrap().catch((err) => {
  console.error('Bootstrap error:', err);
  const step = document.getElementById('loading-step');
  if (step) {
    step.textContent = 'Eroare la initializarea motorului grafic WebGL2.';
  }
});
