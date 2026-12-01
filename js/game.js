import {
  drawBackgroundPlaceholder,
  drawImageContain,
} from './assets.js';
import { Player } from './player.js';
import { FallingObjectsManager } from './fallingObjects.js';
import { detectPlayerCatches } from './collision.js';
import { MathGenerator, getDifficultyProfile } from './mathGenerator.js';
import { AnswerSystem } from './answerSystem.js';

/**
 * Main Game Loop & State Orchestrator.
 */

export const LOGICAL_WIDTH = 480;
export const LOGICAL_HEIGHT = 640;
const STARTING_LIVES = 3;
const POINTS_PER_ANSWER = 10;

export class Game {
  constructor({ canvas, assets, ui, audio, storage }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.assets = assets;
    this.ui = ui;
    this.audio = audio;
    this.storage = storage;

    this.canvas.width = LOGICAL_WIDTH;
    this.canvas.height = LOGICAL_HEIGHT;
    this.ctx.imageSmoothingEnabled = false;

    this.player = new Player(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    this.fallingObjects = new FallingObjectsManager(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    this.mathGenerator = new MathGenerator();
    this.answerSystem = new AnswerSystem();

    this.state = 'menu'; // 'menu' | 'playing' | 'paused' | 'gameover'
    this.score = 0;
    this.highScore = this.storage.getHighScore();
    this.lives = STARTING_LIVES;
    this.answersCompleted = 0;
    this.isNewHighScore = false;
    this.currentQuestion = null;

    this.floatingPopups = [];
    this.screenShakeTimer = 0;
    this.rafId = null;
    this.lastTimestamp = 0;
    this.activePointerId = null;

    this.#bindInputs();
  }

  init() {
    this.ui.init({
      onStartGame: () => this.startNewGame(),
      onPauseGame: () => this.pauseGame(),
      onResumeGame: () => this.resumeGame(),
      onRestartGame: () => this.startNewGame(),
      onReturnToMenu: () => this.returnToMenu(),
    });

    this.ui.showMainMenu(this.highScore);
    this.render();
  }

  startNewGame() {
    this.score = 0;
    this.lives = STARTING_LIVES;
    this.answersCompleted = 0;
    this.isNewHighScore = false;
    this.highScore = this.storage.getHighScore();
    this.floatingPopups = [];
    this.screenShakeTimer = 0;

    this.mathGenerator.reset();
    this.player.reset();
    this.fallingObjects.reset();

    this.loadNextQuestion();
    this.ui.updateLives(this.lives, STARTING_LIVES);
    this.ui.showGameplay();

    this.state = 'playing';
    this.#startLoop();
  }

  pauseGame() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.player.clearInputs();
    this.activePointerId = null;
    this.ui.showPauseOverlay();
  }

  resumeGame() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.lastTimestamp = performance.now();
    this.ui.hidePauseOverlay();
    this.#startLoop();
  }

  returnToMenu() {
    this.state = 'menu';
    this.player.clearInputs();
    this.fallingObjects.reset();
    this.floatingPopups = [];
    this.activePointerId = null;
    this.#stopLoop();
    this.ui.showMainMenu(this.highScore);
    this.render();
  }

  loadNextQuestion() {
    this.currentQuestion = this.mathGenerator.generateQuestion(this.score);
    this.answerSystem.setTarget(this.currentQuestion.targetString);

    const profile = getDifficultyProfile(this.score);
    this.ui.updateScore(this.score, this.highScore, profile.label);
    this.ui.updateQuestion(this.currentQuestion.expression);
    this.ui.updateAnswerSlots(this.answerSystem.getSlots());
  }

  triggerGameOver() {
    this.state = 'gameover';
    this.player.clearInputs();
    this.activePointerId = null;
    this.#stopLoop();

    if (this.score > this.highScore) {
      this.highScore = this.score;
      this.isNewHighScore = true;
    }
    this.storage.saveHighScore(this.highScore);
    this.storage.recordGameFinished(this.answersCompleted);

    this.audio.play('gameOver');
    this.render();

    this.ui.showGameOverOverlay({
      score: this.score,
      highScore: this.highScore,
      isNewHighScore: this.isNewHighScore,
    });
  }

  #startLoop() {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now) => {
      if (this.state !== 'playing') {
        this.rafId = null;
        return;
      }
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      // Cap dt to prevent large physics jumps after tab switches
      const dt = Math.min(rawDt, 0.05);

      this.update(dt);
      this.render();

      if (this.state === 'playing') {
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.rafId = null;
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  #stopLoop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  update(dt) {
    if (this.state !== 'playing') return;

    if (this.screenShakeTimer > 0) {
      this.screenShakeTimer = Math.max(0, this.screenShakeTimer - dt);
    }

    const difficulty = getDifficultyProfile(this.score);
    const nextDigit = this.answerSystem.getNextExpectedDigit();

    this.player.update(dt);
    this.fallingObjects.update(dt, difficulty, nextDigit);

    const catches = detectPlayerCatches(
      this.player.getHitbox(),
      this.fallingObjects.objects
    );

    for (const caught of catches) {
      if (this.state !== 'playing') break;
      this.#handleCaughtDigit(caught);
    }

    this.#updatePopups(dt);
  }

  #handleCaughtDigit(caught) {
    const result = this.answerSystem.processDigit(caught.digit);
    const popupX = this.player.x + this.player.width / 2;
    const popupY = this.player.y - 10;

    if (result.status === 'digit_correct') {
      this.audio.play('correct');
      this.player.triggerFlash('#4ade80', 0.16);
      this.#spawnPopup(`+${result.digit}`, popupX, popupY, '#4ade80');
      this.ui.updateAnswerSlots(this.answerSystem.getSlots(), 'pulse');
      return;
    }

    if (result.status === 'complete') {
      this.score += POINTS_PER_ANSWER;
      this.answersCompleted += 1;

      if (this.score > this.highScore) {
        this.highScore = this.score;
        this.isNewHighScore = true;
        this.storage.saveHighScore(this.highScore);
      }

      this.audio.play('answerComplete');
      this.player.triggerFlash('#facc15', 0.24);
      this.#spawnPopup(`+${POINTS_PER_ANSWER}!`, popupX, popupY, '#facc15');
      this.loadNextQuestion();
      return;
    }

    if (result.status === 'wrong') {
      this.lives = Math.max(0, this.lives - 1);
      this.screenShakeTimer = 0.22;
      this.audio.play('wrong');
      this.player.triggerFlash('#f87171', 0.28);
      this.#spawnPopup('-1 LIFE', popupX, popupY, '#f87171');
      this.ui.updateLives(this.lives, STARTING_LIVES);
      this.ui.updateAnswerSlots(this.answerSystem.getSlots(), 'shake');

      if (this.lives <= 0) {
        this.triggerGameOver();
      }
    }
  }

  #spawnPopup(text, x, y, color) {
    this.floatingPopups.push({
      text,
      x,
      y,
      color,
      life: 0.75,
      maxLife: 0.75,
    });
  }

  #updatePopups(dt) {
    for (const p of this.floatingPopups) {
      p.y -= 48 * dt;
      p.life -= dt;
    }
    this.floatingPopups = this.floatingPopups.filter((p) => p.life > 0);
  }

  render() {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;
    ctx.save();

    if (this.screenShakeTimer > 0) {
      const mag = 4;
      const ox = Math.round((Math.random() - 0.5) * mag * 2);
      const oy = Math.round((Math.random() - 0.5) * mag * 2);
      ctx.translate(ox, oy);
    }

    // Background layer (custom classroom.png or neutral placeholder)
    const bgSlot = this.assets?.images?.background;
    if (bgSlot && bgSlot.loaded && bgSlot.img) {
      ctx.fillStyle = '#1b1f26';
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      drawImageContain(ctx, bgSlot, 0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    } else {
      drawBackgroundPlaceholder(ctx, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }

    // Active game entities
    if (this.state !== 'menu') {
      this.fallingObjects.render(ctx, this.assets);
      this.player.render(ctx, this.assets);
      this.#renderPopups(ctx);
    }

    ctx.restore();
  }

  #renderPopups(ctx) {
    for (const p of this.floatingPopups) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#0d1117';
      ctx.fillText(p.text, Math.round(p.x) + 2, Math.round(p.y) + 2);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, Math.round(p.x), Math.round(p.y));
      ctx.restore();
    }
  }

  #clientXToCanvasX(clientX) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0) return LOGICAL_WIDTH / 2;
    return ((clientX - rect.left) / rect.width) * LOGICAL_WIDTH;
  }

  #bindInputs() {
    window.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        if (this.state === 'playing') e.preventDefault();
        this.player.setKey('left', true);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        if (this.state === 'playing') e.preventDefault();
        this.player.setKey('right', true);
      } else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (this.state === 'playing') {
          this.pauseGame();
        } else if (this.state === 'paused') {
          this.resumeGame();
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        this.player.setKey('left', false);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        this.player.setKey('right', false);
      }
    });

    window.addEventListener('blur', () => {
      this.player.clearInputs();
    });

    // Pointer / Touch drag controls on the canvas
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.state !== 'playing') return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      this.activePointerId = e.pointerId;
      if (this.canvas.setPointerCapture) {
        try {
          this.canvas.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if capture is unsupported
        }
      }
      this.player.startTouchDrag(this.#clientXToCanvasX(e.clientX));
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.state !== 'playing') return;
      if (this.activePointerId !== e.pointerId) return;
      e.preventDefault();
      this.player.moveTouchDrag(this.#clientXToCanvasX(e.clientX));
    });

    const stopPointer = (e) => {
      if (this.activePointerId !== e.pointerId) return;
      this.activePointerId = null;
      this.player.endTouchDrag();
    };

    this.canvas.addEventListener('pointerup', stopPointer);
    this.canvas.addEventListener('pointercancel', stopPointer);
  }
}
