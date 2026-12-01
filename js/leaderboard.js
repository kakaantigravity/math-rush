/**
 * Level 3 Online Leaderboard Architecture (Supabase / Firebase Ready).
 *
 * Online synchronization remains intentionally DISABLED until real backend
 * credentials and configuration are supplied below.
 */

export const LEADERBOARD_CONFIG = {
  enabled: false,
  provider: 'none', // Set to 'supabase' or 'firebase' when configured
  supabase: {
    url: '',
    anonKey: '',
    table: 'math_rush_leaderboard',
  },
  firebase: {
    apiKey: '',
    authDomain: '',
    projectId: '',
    collection: 'math_rush_leaderboard',
  },
};

export class LeaderboardService {
  constructor(config = LEADERBOARD_CONFIG) {
    this.config = config;
  }

  isConfigured() {
    if (!this.config.enabled) {
      return false;
    }
    if (this.config.provider === 'supabase') {
      return Boolean(this.config.supabase.url && this.config.supabase.anonKey);
    }
    if (this.config.provider === 'firebase') {
      return Boolean(this.config.firebase.apiKey && this.config.firebase.projectId);
    }
    return false;
  }

  getStatusMessage() {
    if (!this.isConfigured()) {
      return 'Online leaderboard is disabled. Add Supabase or Firebase credentials in js/leaderboard.js to enable cloud sync.';
    }
    return `Connected provider: ${this.config.provider}`;
  }

  sanitizePlayerName(name) {
    return String(name || '')
      .replace(/[^\w\s-]/g, '')
      .trim()
      .slice(0, 16);
  }

  async submitScore(playerName, score, metadata = {}) {
    const cleanName = this.sanitizePlayerName(playerName);
    if (!cleanName) {
      return {
        ok: false,
        configured: this.isConfigured(),
        message: 'Please enter a player name (1-16 characters).',
      };
    }

    if (!this.isConfigured()) {
      return {
        ok: false,
        configured: false,
        playerName: cleanName,
        score: Number(score) || 0,
        metadata,
        message:
          'Online submission is disabled until Supabase or Firebase credentials are configured in js/leaderboard.js.',
      };
    }

    // Future provider dispatch:
    // if (this.config.provider === 'supabase') return this.#submitToSupabase(cleanName, score, metadata);
    // if (this.config.provider === 'firebase') return this.#submitToFirebase(cleanName, score, metadata);
    return {
      ok: false,
      configured: false,
      message: 'No valid leaderboard provider selected.',
    };
  }

  async fetchLeaderboard(limit = 10) {
    if (!this.isConfigured()) {
      return {
        ok: false,
        configured: false,
        limit,
        entries: [],
        message:
          'Online leaderboard unavailable. Configure Supabase or Firebase in js/leaderboard.js to load global scores.',
      };
    }

    // Future provider dispatch:
    // if (this.config.provider === 'supabase') return this.#fetchFromSupabase(limit);
    // if (this.config.provider === 'firebase') return this.#fetchFromFirebase(limit);
    return {
      ok: false,
      configured: false,
      entries: [],
      message: 'No valid leaderboard provider selected.',
    };
  }
}
