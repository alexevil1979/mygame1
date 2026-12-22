import './styles/main.css';
import { GameManager } from './gameplay/GameManager';
import { UIManager } from './ui/UIManager';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
const uiRoot = document.getElementById('ui-root') as HTMLElement | null;

if (!canvas || !uiRoot) {
  throw new Error('Required DOM mount nodes (#game-canvas, #ui-root) not found.');
}

const gameManager = new GameManager(canvas);
new UIManager(uiRoot, gameManager);

// Expose read-only debug handle for QA verification
(window as unknown as Record<string, unknown>).__CROWD_EVOLUTION__ = {
  getState: () => gameManager.state,
  getMode: () => gameManager.activeMode,
  getArmyCount: () => gameManager.army.getTotalCount(),
  getLevel: () => gameManager.activeLevel.levelNumber,
};
