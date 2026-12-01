import { AssetManager } from './assets.js';
import { StorageManager } from './storage.js';
import { AudioManager } from './audio.js';
import { LeaderboardService } from './leaderboard.js';
import { UIManager } from './ui.js';
import { Game } from './game.js';

/**
 * Application Bootstrapper.
 */

async function bootstrap() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) {
    throw new Error('Game canvas element #game-canvas not found.');
  }

  const storage = new StorageManager();
  const assets = new AssetManager();
  const audio = new AudioManager(storage);
  const leaderboard = new LeaderboardService();

  // Safely preload optional custom artwork & audio slots without blocking startup on missing files
  await Promise.all([assets.preloadAll(), audio.preloadAll()]);

  const ui = new UIManager(assets, audio, leaderboard, storage);
  const game = new Game({ canvas, assets, ui, audio, storage });

  game.init();

  // Expose debug handle for QA verification & asset status inspection
  window.__MATH_RUSH__ = {
    game,
    assets,
    storage,
    leaderboard,
  };
}

document.addEventListener('DOMContentLoaded', () => {
  bootstrap().catch((err) => {
    console.error('Failed to initialize MATH RUSH:', err);
  });
});
