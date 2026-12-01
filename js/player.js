import { drawImageContain, drawPlayerPlaceholder } from './assets.js';

/**
 * Player Character Controller.
 *
 * Supports smooth horizontal desktop keyboard movement (ArrowLeft / ArrowRight)
 * and responsive horizontal touch/pointer drag on mobile without vertical drift.
 */

export class Player {
  constructor(canvasWidth, canvasHeight) {
    this.canvasWidth = canvasWidth;
    this.canvasHeight = canvasHeight;

    this.width = 112;
    this.height = 128;
    this.padding = 12;
    this.floorMargin = 20;

    this.maxSpeed = 430; // px/sec
    this.accel = 2800;
    this.friction = 2400;

    this.keys = {
      left: false,
      right: false,
    };

    this.touchActive = false;
    this.touchTargetX = null;

    this.flashTimer = 0;
    this.flashColor = null;

    this.reset();
  }

  reset() {
    this.x = (this.canvasWidth - this.width) / 2;
    this.y = this.canvasHeight - this.height - this.floorMargin;
    this.vx = 0;
    this.facing = 1;
    this.keys.left = false;
    this.keys.right = false;
    this.touchActive = false;
    this.touchTargetX = null;
    this.flashTimer = 0;
    this.flashColor = null;
  }

  setKey(direction, isPressed) {
    if (direction === 'left') {
      this.keys.left = isPressed;
    } else if (direction === 'right') {
      this.keys.right = isPressed;
    }
  }

  clearInputs() {
    this.keys.left = false;
    this.keys.right = false;
    this.touchActive = false;
    this.touchTargetX = null;
  }

  startTouchDrag(canvasX) {
    this.touchActive = true;
    this.touchTargetX = this.clampX(canvasX - this.width / 2);
  }

  moveTouchDrag(canvasX) {
    if (!this.touchActive) {
      return;
    }
    this.touchTargetX = this.clampX(canvasX - this.width / 2);
  }

  endTouchDrag() {
    this.touchActive = false;
    this.touchTargetX = null;
  }

  triggerFlash(color, duration = 0.22) {
    this.flashColor = color;
    this.flashTimer = duration;
  }

  clampX(x) {
    const minX = this.padding;
    const maxX = this.canvasWidth - this.width - this.padding;
    return Math.max(minX, Math.min(maxX, x));
  }

  update(dt) {
    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - dt);
      if (this.flashTimer === 0) {
        this.flashColor = null;
      }
    }

    if (this.touchActive && this.touchTargetX !== null) {
      const diff = this.touchTargetX - this.x;
      if (Math.abs(diff) > 1) {
        this.facing = diff >= 0 ? 1 : -1;
      }
      if (Math.abs(diff) <= 0.5) {
        this.x = this.clampX(this.touchTargetX);
      } else {
        // Snappy responsive follow without teleport jitter
        const followRate = Math.min(1, dt * 22);
        this.x = this.clampX(this.x + diff * followRate);
      }
      this.vx = 0;
    } else {
      const moveDir = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);

      if (moveDir !== 0) {
        this.facing = moveDir;
        this.vx += moveDir * this.accel * dt;
        this.vx = Math.max(-this.maxSpeed, Math.min(this.maxSpeed, this.vx));
      } else if (this.vx !== 0) {
        const drop = this.friction * dt;
        if (Math.abs(this.vx) <= drop) {
          this.vx = 0;
        } else {
          this.vx -= Math.sign(this.vx) * drop;
        }
      }

      this.x = this.clampX(this.x + this.vx * dt);
      if (this.x === this.padding || this.x === this.canvasWidth - this.width - this.padding) {
        this.vx = 0;
      }
    }

    // Lock vertical position strictly to ground baseline
    this.y = this.canvasHeight - this.height - this.floorMargin;
  }

  getHitbox() {
    return {
      x: this.x + 12,
      y: this.y + 10,
      width: this.width - 24,
      height: this.height - 16,
    };
  }

  render(ctx, assetManager) {
    const playerSlot = assetManager?.images?.player;
    const drewSprite = drawImageContain(
      ctx,
      playerSlot,
      this.x,
      this.y,
      this.width,
      this.height,
      {
        flipX: this.facing < 0,
        alignBottom: true,
      }
    );

    if (!drewSprite) {
      drawPlayerPlaceholder(
        ctx,
        this.x,
        this.y,
        this.width,
        this.height,
        this.facing,
        this.flashTimer > 0 ? this.flashColor : null
      );
    } else if (this.flashTimer > 0 && this.flashColor) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(Math.round(this.x), Math.round(this.y), this.width, this.height);
      ctx.restore();
    }
  }
}
