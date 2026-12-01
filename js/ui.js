/**
 * UI & Screen Controller.
 *
 * Manages Main Menu, Gameplay HUD, Pause Overlay, Game Over Overlay,
 * How To Play Modal, Leaderboard Modal, and custom UI image slots.
 */

export class UIManager {
  constructor(assetManager, audioManager, leaderboardService, storageManager) {
    this.assets = assetManager;
    this.audio = audioManager;
    this.leaderboard = leaderboardService;
    this.storage = storageManager;

    this.elements = {
      screens: {
        menu: document.getElementById('screen-menu'),
        game: document.getElementById('screen-game'),
      },
      overlays: {
        pause: document.getElementById('overlay-pause'),
        gameover: document.getElementById('overlay-gameover'),
        howto: document.getElementById('modal-howto'),
        leaderboard: document.getElementById('modal-leaderboard'),
      },
      logoImg: document.getElementById('menu-logo-img'),
      logoFallback: document.getElementById('menu-logo-fallback'),
      gameOverImg: document.getElementById('gameover-img'),
      gameOverFallback: document.getElementById('gameover-title-fallback'),

      menuHighScore: document.getElementById('menu-high-score'),
      menuStats: document.getElementById('menu-stats'),
      hudScore: document.getElementById('hud-score'),
      hudHighScore: document.getElementById('hud-high-score'),
      hudLevel: document.getElementById('hud-level'),
      hudLives: document.getElementById('hud-lives'),
      hudQuestion: document.getElementById('hud-question'),
      hudAnswerSlots: document.getElementById('hud-answer-slots'),

      finalScore: document.getElementById('final-score'),
      finalHighScore: document.getElementById('final-high-score'),
      newHighBadge: document.getElementById('new-high-badge'),

      playerNameInput: document.getElementById('player-name-input'),
      submitScoreBtn: document.getElementById('btn-submit-score'),
      submitFeedback: document.getElementById('leaderboard-submit-feedback'),
      leaderboardStatus: document.getElementById('leaderboard-status-banner'),
      leaderboardList: document.getElementById('leaderboard-list'),

      soundButtons: document.querySelectorAll('[data-action="toggle-sound"]'),
    };
  }

  init(handlers) {
    this.handlers = handlers;
    this.#applyCustomUiAssets();
    this.syncSoundButtons();

    const savedName = this.storage.getPlayerName();
    if (savedName && this.elements.playerNameInput) {
      this.elements.playerNameInput.value = savedName;
    }

    this.#bindClick('btn-play', () => handlers.onStartGame());
    this.#bindClick('btn-howto', () => this.openModal('howto'));
    this.#bindClick('btn-close-howto', () => this.closeModal('howto'));
    this.#bindClick('btn-leaderboard-menu', () => this.openLeaderboardModal());
    this.#bindClick('btn-close-leaderboard', () => this.closeModal('leaderboard'));

    this.#bindClick('btn-pause', () => handlers.onPauseGame());
    this.#bindClick('btn-resume', () => handlers.onResumeGame());
    this.#bindClick('btn-pause-restart', () => handlers.onRestartGame());
    this.#bindClick('btn-pause-menu', () => handlers.onReturnToMenu());

    this.#bindClick('btn-play-again', () => handlers.onRestartGame());
    this.#bindClick('btn-gameover-menu', () => handlers.onReturnToMenu());

    for (const btn of this.elements.soundButtons) {
      btn.addEventListener('click', () => {
        this.audio.toggle();
        this.syncSoundButtons();
        this.audio.play('buttonClick');
      });
    }

    if (this.elements.submitScoreBtn) {
      this.elements.submitScoreBtn.addEventListener('click', async () => {
        this.audio.play('buttonClick');
        await this.#handleSubmitScore();
      });
    }
  }

  #bindClick(id, callback) {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('click', () => {
      this.audio.play('buttonClick');
      callback();
    });
  }

  #applyCustomUiAssets() {
    const logoSlot = this.assets?.images?.logo;
    if (logoSlot && logoSlot.loaded && this.elements.logoImg) {
      this.elements.logoImg.src = logoSlot.path;
      this.elements.logoImg.hidden = false;
      if (this.elements.logoFallback) this.elements.logoFallback.hidden = true;
    }

    const goSlot = this.assets?.images?.gameOver;
    if (goSlot && goSlot.loaded && this.elements.gameOverImg) {
      this.elements.gameOverImg.src = goSlot.path;
      this.elements.gameOverImg.hidden = false;
      if (this.elements.gameOverFallback) this.elements.gameOverFallback.hidden = true;
    }
  }

  syncSoundButtons() {
    const on = this.audio.isEnabled();
    for (const btn of this.elements.soundButtons) {
      btn.textContent = on ? 'SFX: ON' : 'SFX: OFF';
      btn.setAttribute('aria-pressed', String(on));
      btn.classList.toggle('is-muted', !on);
    }
  }

  showMainMenu(highScore) {
    this.elements.screens.menu.classList.add('is-active');
    this.elements.screens.game.classList.remove('is-active');
    this.hideAllOverlays();
    this.updateMenuInfo(highScore);
  }

  showGameplay() {
    this.elements.screens.menu.classList.remove('is-active');
    this.elements.screens.game.classList.add('is-active');
    this.hideAllOverlays();
  }

  showPauseOverlay() {
    this.elements.overlays.pause.hidden = false;
  }

  hidePauseOverlay() {
    this.elements.overlays.pause.hidden = true;
  }

  showGameOverOverlay({ score, highScore, isNewHighScore }) {
    this.lastFinalScore = score;
    this.elements.finalScore.textContent = String(score);
    this.elements.finalHighScore.textContent = String(highScore);
    this.elements.newHighBadge.hidden = !isNewHighScore;
    if (this.elements.submitFeedback) {
      this.elements.submitFeedback.textContent = '';
      this.elements.submitFeedback.className = 'status-note';
    }
    this.elements.overlays.gameover.hidden = false;
  }

  hideAllOverlays() {
    this.elements.overlays.pause.hidden = true;
    this.elements.overlays.gameover.hidden = true;
    this.elements.overlays.howto.hidden = true;
    this.elements.overlays.leaderboard.hidden = true;
  }

  openModal(name) {
    if (this.elements.overlays[name]) {
      this.elements.overlays[name].hidden = false;
    }
  }

  closeModal(name) {
    if (this.elements.overlays[name]) {
      this.elements.overlays[name].hidden = true;
    }
  }

  async openLeaderboardModal() {
    this.openModal('leaderboard');
    if (this.elements.leaderboardStatus) {
      this.elements.leaderboardStatus.textContent = this.leaderboard.getStatusMessage();
    }
    const result = await this.leaderboard.fetchLeaderboard(10);
    if (this.elements.leaderboardList) {
      this.elements.leaderboardList.innerHTML = '';
      if (!result.ok || result.entries.length === 0) {
        const li = document.createElement('li');
        li.className = 'leaderboard-empty';
        li.textContent = result.message;
        this.elements.leaderboardList.appendChild(li);
      } else {
        result.entries.forEach((entry, idx) => {
          const li = document.createElement('li');
          li.textContent = `#${idx + 1} ${entry.name} — ${entry.score}`;
          this.elements.leaderboardList.appendChild(li);
        });
      }
    }
  }

  async #handleSubmitScore() {
    const rawName = this.elements.playerNameInput?.value || '';
    this.storage.savePlayerName(rawName);
    const result = await this.leaderboard.submitScore(rawName, this.lastFinalScore || 0);
    if (this.elements.submitFeedback) {
      this.elements.submitFeedback.textContent = result.message;
      this.elements.submitFeedback.className = result.ok
        ? 'status-note is-success'
        : 'status-note is-info';
    }
  }

  updateMenuInfo(highScore) {
    if (this.elements.menuHighScore) {
      this.elements.menuHighScore.textContent = String(highScore);
    }
    if (this.elements.menuStats) {
      const stats = this.storage.getStats();
      this.elements.menuStats.textContent = `RUNS: ${stats.gamesPlayed} | SOLVED: ${stats.totalSolved}`;
    }
  }

  updateScore(score, highScore, levelLabel) {
    this.elements.hudScore.textContent = String(score);
    this.elements.hudHighScore.textContent = String(highScore);
    if (levelLabel) {
      this.elements.hudLevel.textContent = levelLabel;
    }
  }

  updateLives(lives, maxLives = 3) {
    const container = this.elements.hudLives;
    container.innerHTML = '';
    for (let i = 0; i < maxLives; i += 1) {
      const pip = document.createElement('span');
      pip.className = i < lives ? 'life-pip is-full' : 'life-pip is-empty';
      pip.setAttribute('aria-hidden', 'true');
      pip.textContent = i < lives ? '♥' : '♡';
      container.appendChild(pip);
    }
    container.setAttribute('aria-label', `Lives remaining: ${lives} of ${maxLives}`);
  }

  updateQuestion(expression) {
    this.elements.hudQuestion.textContent = expression;
  }

  updateAnswerSlots(slots, animState = '') {
    const container = this.elements.hudAnswerSlots;
    container.innerHTML = '';
    container.classList.remove('is-shake', 'is-pulse');

    if (animState === 'shake') {
      void container.offsetWidth;
      container.classList.add('is-shake');
    } else if (animState === 'pulse') {
      void container.offsetWidth;
      container.classList.add('is-pulse');
    }

    for (const slot of slots) {
      const box = document.createElement('span');
      box.className = 'answer-slot';
      if (slot.filled) {
        box.classList.add('is-filled');
      } else if (slot.isNext) {
        box.classList.add('is-next');
      }
      box.textContent = slot.filled ? slot.value : '_';
      container.appendChild(box);
    }
  }
}
