/**
 * Local Persistence Module (localStorage).
 *
 * Safely stores and retrieves high score, sound preference, player name,
 * and basic cumulative progress stats across browser sessions.
 */

const STORAGE_KEYS = {
  highScore: 'math_rush_high_score',
  soundEnabled: 'math_rush_sound_enabled',
  playerName: 'math_rush_player_name',
  stats: 'math_rush_stats',
};

export class StorageManager {
  constructor() {
    this.available = this.#checkAvailability();
  }

  #checkAvailability() {
    try {
      const testKey = '__math_rush_test__';
      window.localStorage.setItem(testKey, '1');
      window.localStorage.removeItem(testKey);
      return true;
    } catch {
      return false;
    }
  }

  getHighScore() {
    if (!this.available) return 0;
    const raw = window.localStorage.getItem(STORAGE_KEYS.highScore);
    const parsed = Number.parseInt(raw || '0', 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  }

  saveHighScore(score) {
    if (!this.available) return false;
    const safeScore = Math.max(0, Math.floor(Number(score) || 0));
    const current = this.getHighScore();
    if (safeScore >= current) {
      window.localStorage.setItem(STORAGE_KEYS.highScore, String(safeScore));
      return true;
    }
    return false;
  }

  getSoundEnabled() {
    if (!this.available) return true;
    const raw = window.localStorage.getItem(STORAGE_KEYS.soundEnabled);
    if (raw === null) return true;
    return raw === 'true';
  }

  saveSoundEnabled(enabled) {
    if (!this.available) return;
    window.localStorage.setItem(STORAGE_KEYS.soundEnabled, String(Boolean(enabled)));
  }

  getPlayerName() {
    if (!this.available) return '';
    return window.localStorage.getItem(STORAGE_KEYS.playerName) || '';
  }

  savePlayerName(name) {
    if (!this.available) return;
    const clean = String(name || '').trim().slice(0, 16);
    window.localStorage.setItem(STORAGE_KEYS.playerName, clean);
  }

  getStats() {
    const defaults = { gamesPlayed: 0, totalSolved: 0 };
    if (!this.available) return defaults;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.stats);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return {
        gamesPlayed: Number(parsed.gamesPlayed) || 0,
        totalSolved: Number(parsed.totalSolved) || 0,
      };
    } catch {
      return defaults;
    }
  }

  recordGameFinished(answersSolvedThisRun) {
    if (!this.available) return;
    const stats = this.getStats();
    stats.gamesPlayed += 1;
    stats.totalSolved += Math.max(0, Number(answersSolvedThisRun) || 0);
    window.localStorage.setItem(STORAGE_KEYS.stats, JSON.stringify(stats));
  }
}
