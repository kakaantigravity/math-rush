/**
 * Centralized DKV Custom Asset Configuration & Safe Loader.
 *
 * Replace any path in ASSET_CONFIG to swap in custom pixel-art PNGs or MP3s.
 * Missing assets never crash the game; neutral temporary placeholders are
 * rendered on the canvas or via CSS until custom artwork is supplied.
 */

export const ASSET_CONFIG = {
  images: {
    player: 'assets/characters/player.png',
    background: 'assets/backgrounds/classroom.png',
    logo: 'assets/ui/logo.png',
    gameOver: 'assets/ui/game-over.png',
    numbers: {
      '0': 'assets/objects/numbers/number-0.png',
      '1': 'assets/objects/numbers/number-1.png',
      '2': 'assets/objects/numbers/number-2.png',
      '3': 'assets/objects/numbers/number-3.png',
      '4': 'assets/objects/numbers/number-4.png',
      '5': 'assets/objects/numbers/number-5.png',
      '6': 'assets/objects/numbers/number-6.png',
      '7': 'assets/objects/numbers/number-7.png',
      '8': 'assets/objects/numbers/number-8.png',
      '9': 'assets/objects/numbers/number-9.png',
    },
    buttons: {
      play: 'assets/ui/buttons/play.png',
      pause: 'assets/ui/buttons/pause.png',
      restart: 'assets/ui/buttons/restart.png',
      menu: 'assets/ui/buttons/menu.png',
    },
  },
  audio: {
    correct: 'assets/audio/correct.mp3',
    wrong: 'assets/audio/wrong.mp3',
    answerComplete: 'assets/audio/answer-complete.mp3',
    gameOver: 'assets/audio/game-over.mp3',
    buttonClick: 'assets/audio/button-click.mp3',
  },
};

function createEmptySlot(path) {
  return {
    path,
    img: null,
    loaded: false,
    width: 0,
    height: 0,
  };
}

export class AssetManager {
  constructor(config = ASSET_CONFIG) {
    this.config = config;
    this.images = {
      player: createEmptySlot(config.images.player),
      background: createEmptySlot(config.images.background),
      logo: createEmptySlot(config.images.logo),
      gameOver: createEmptySlot(config.images.gameOver),
      numbers: {},
      buttons: {},
    };

    for (const [digit, path] of Object.entries(config.images.numbers)) {
      this.images.numbers[digit] = createEmptySlot(path);
    }
    for (const [key, path] of Object.entries(config.images.buttons)) {
      this.images.buttons[key] = createEmptySlot(path);
    }
  }

  /**
   * Loads a single image slot safely. Missing files resolve cleanly with loaded=false.
   */
  loadImageSlot(slot) {
    return new Promise((resolve) => {
      if (!slot || !slot.path) {
        resolve(slot);
        return;
      }

      const img = new Image();
      img.onload = () => {
        slot.img = img;
        slot.loaded = img.naturalWidth > 0 && img.naturalHeight > 0;
        slot.width = img.naturalWidth;
        slot.height = img.naturalHeight;
        resolve(slot);
      };
      img.onerror = () => {
        slot.img = null;
        slot.loaded = false;
        resolve(slot);
      };
      img.src = slot.path;
    });
  }

  async preloadAll() {
    const tasks = [
      this.loadImageSlot(this.images.player),
      this.loadImageSlot(this.images.background),
      this.loadImageSlot(this.images.logo),
      this.loadImageSlot(this.images.gameOver),
      ...Object.values(this.images.numbers).map((slot) => this.loadImageSlot(slot)),
      ...Object.values(this.images.buttons).map((slot) => this.loadImageSlot(slot)),
    ];
    await Promise.all(tasks);
    return this.getStatusSummary();
  }

  getStatusSummary() {
    const loadedNumbers = Object.values(this.images.numbers).filter((s) => s.loaded).length;
    return {
      player: this.images.player.loaded,
      background: this.images.background.loaded,
      logo: this.images.logo.loaded,
      gameOver: this.images.gameOver.loaded,
      numbersLoaded: loadedNumbers,
      numbersTotal: Object.keys(this.images.numbers).length,
    };
  }
}

/**
 * Draws an image inside a target bounding box while preserving its original
 * aspect ratio (no stretching) and enforcing crisp nearest-neighbor scaling.
 */
export function drawImageContain(ctx, slot, x, y, boxW, boxH, options = {}) {
  if (!slot || !slot.loaded || !slot.img) {
    return false;
  }

  const { flipX = false, alignBottom = false } = options;
  const imgW = slot.width;
  const imgH = slot.height;
  if (imgW <= 0 || imgH <= 0) {
    return false;
  }

  const scale = Math.min(boxW / imgW, boxH / imgH);
  const drawW = Math.round(imgW * scale);
  const drawH = Math.round(imgH * scale);
  const drawX = Math.round(x + (boxW - drawW) / 2);
  const drawY = alignBottom
    ? Math.round(y + (boxH - drawH))
    : Math.round(y + (boxH - drawH) / 2);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (flipX) {
    ctx.translate(drawX + drawW, drawY);
    ctx.scale(-1, 1);
    ctx.drawImage(slot.img, 0, 0, drawW, drawH);
  } else {
    ctx.drawImage(slot.img, drawX, drawY, drawW, drawH);
  }
  ctx.restore();
  return true;
}

/**
 * Draws a neutral background placeholder grid when classroom.png is missing.
 */
export function drawBackgroundPlaceholder(ctx, width, height) {
  ctx.save();
  ctx.fillStyle = '#232830';
  ctx.fillRect(0, 0, width, height);

  // Subtle neutral pixel grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.lineWidth = 1;
  const step = 32;
  for (let gx = step; gx < width; gx += step) {
    ctx.beginPath();
    ctx.moveTo(gx + 0.5, 0);
    ctx.lineTo(gx + 0.5, height);
    ctx.stroke();
  }
  for (let gy = step; gy < height; gy += step) {
    ctx.beginPath();
    ctx.moveTo(0, gy + 0.5);
    ctx.lineTo(width, gy + 0.5);
    ctx.stroke();
  }

  // Floor baseline indicator
  ctx.fillStyle = '#1b1f26';
  ctx.fillRect(0, height - 34, width, 34);
  ctx.fillStyle = '#38414f';
  ctx.fillRect(0, height - 34, width, 3);

  // Neutral slot label
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BG SLOT: assets/backgrounds/classroom.png', width / 2, height / 2);
  ctx.restore();
}

/**
 * Draws a neutral rectangular placeholder for the player character.
 */
export function drawPlayerPlaceholder(ctx, x, y, width, height, facing = 1, flashColor = null) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  ctx.save();
  ctx.fillStyle = flashColor || '#4f6d7a';
  ctx.fillRect(rx, ry, width, height);

  // Pixel border
  ctx.strokeStyle = '#d9e2ec';
  ctx.lineWidth = 3;
  ctx.strokeRect(rx + 1.5, ry + 1.5, width - 3, height - 3);

  // Simple top catch-tray bar & facing notch
  ctx.fillStyle = '#e2b714';
  ctx.fillRect(rx + 8, ry + 8, width - 16, 10);

  const notchX = facing >= 0 ? rx + width - 18 : rx + 8;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(notchX, ry + 26, 10, 10);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PLAYER', rx + width / 2, ry + height - 18);
  ctx.restore();
}

/**
 * Draws a neutral pixel-tile placeholder for a falling digit (0-9).
 */
export function drawNumberPlaceholder(ctx, digit, x, y, width, height) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  ctx.save();

  ctx.fillStyle = '#2d333b';
  ctx.fillRect(rx, ry, width, height);

  ctx.strokeStyle = '#adbac7';
  ctx.lineWidth = 3;
  ctx.strokeRect(rx + 1.5, ry + 1.5, width - 3, height - 3);

  ctx.fillStyle = '#444c56';
  ctx.fillRect(rx + 5, ry + 5, width - 10, 6);

  ctx.fillStyle = '#f0f6fc';
  ctx.font = `bold ${Math.round(height * 0.56)}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(digit), rx + width / 2, ry + height / 2 + 2);
  ctx.restore();
}
