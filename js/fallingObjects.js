import { drawImageContain, drawNumberPlaceholder } from './assets.js';

/**
 * Falling Number Object System.
 *
 * Spawns individual single-digit tiles (0-9) with anti-overlap spacing,
 * gradual difficulty scaling, and balanced playability weighting so the
 * needed digit regularly enters play alongside randomized decoys.
 */

export class FallingObjectsManager {
  constructor(canvasWidth, canvasHeight) {
    this.canvasWidth = canvasWidth;
    this.canvasHeight = canvasHeight;

    this.itemWidth = 68;
    this.itemHeight = 68;
    this.sidePadding = 16;

    this.objects = [];
    this.spawnTimerMs = 0;
    this.nextId = 1;
    this.spawnsSinceNeeded = 0;
  }

  reset() {
    this.objects = [];
    this.spawnTimerMs = 450; // Spawn first digit quickly on game start
    this.spawnsSinceNeeded = 0;
  }

  update(dt, difficultyProfile, nextExpectedDigit) {
    const dtMs = dt * 1000;
    this.spawnTimerMs += dtMs;

    if (
      this.spawnTimerMs >= difficultyProfile.spawnIntervalMs &&
      this.objects.length < difficultyProfile.maxObjects
    ) {
      this.spawnTimerMs = 0;
      this.spawnDigit(difficultyProfile, nextExpectedDigit);
    }

    for (let i = 0; i < this.objects.length; i += 1) {
      const obj = this.objects[i];
      obj.y += obj.speed * dt;
    }

    // Remove consumed items or items that fell off-screen (missed digits have NO penalty)
    this.objects = this.objects.filter(
      (obj) => !obj.consumed && obj.y <= this.canvasHeight + 12
    );
  }

  spawnDigit(difficultyProfile, nextExpectedDigit) {
    const spawnX = this.#chooseNonOverlappingX();
    if (spawnX === null) {
      return null;
    }

    const digit = this.#chooseDigit(nextExpectedDigit);
    const minS = difficultyProfile.fallSpeedMin;
    const maxS = difficultyProfile.fallSpeedMax;
    const speed = minS + Math.random() * (maxS - minS);

    const obj = {
      id: this.nextId++,
      digit,
      x: spawnX,
      y: -this.itemHeight - 4,
      width: this.itemWidth,
      height: this.itemHeight,
      speed,
      consumed: false,
    };

    this.objects.push(obj);
    return obj;
  }

  #chooseDigit(nextExpectedDigit) {
    if (nextExpectedDigit !== null && nextExpectedDigit !== undefined) {
      const expectedStr = String(nextExpectedDigit);
      const expectedOnScreen = this.objects.some(
        (obj) => !obj.consumed && obj.digit === expectedStr && obj.y < this.canvasHeight * 0.72
      );

      // Guarantee playability: if the needed digit isn't near play, boost its spawn chance
      if (!expectedOnScreen && (this.spawnsSinceNeeded >= 2 || Math.random() < 0.45)) {
        this.spawnsSinceNeeded = 0;
        return expectedStr;
      }

      if (Math.random() < 0.25) {
        this.spawnsSinceNeeded = 0;
        return expectedStr;
      }
    }

    this.spawnsSinceNeeded += 1;
    return String(Math.floor(Math.random() * 10));
  }

  #chooseNonOverlappingX() {
    const minX = this.sidePadding;
    const maxX = this.canvasWidth - this.itemWidth - this.sidePadding;
    const minHorizontalGap = this.itemWidth + 10;
    const topDangerZoneY = this.itemHeight * 1.65;

    for (let attempt = 0; attempt < 15; attempt += 1) {
      const candidateX = Math.round(minX + Math.random() * (maxX - minX));
      const overlapsTop = this.objects.some(
        (obj) =>
          obj.y < topDangerZoneY &&
          Math.abs(obj.x - candidateX) < minHorizontalGap
      );
      if (!overlapsTop) {
        return candidateX;
      }
    }

    // Fallback: pick the column with maximum distance from recent top spawns
    let bestX = minX;
    let bestMinDist = -1;
    for (let probe = minX; probe <= maxX; probe += 24) {
      let nearest = Infinity;
      for (const obj of this.objects) {
        if (obj.y < topDangerZoneY) {
          nearest = Math.min(nearest, Math.abs(obj.x - probe));
        }
      }
      if (nearest > bestMinDist) {
        bestMinDist = nearest;
        bestX = probe;
      }
    }
    return bestMinDist >= this.itemWidth * 0.65 ? bestX : null;
  }

  render(ctx, assetManager) {
    for (let i = 0; i < this.objects.length; i += 1) {
      const obj = this.objects[i];
      if (obj.consumed) {
        continue;
      }

      const slot = assetManager?.images?.numbers?.[obj.digit];
      const drewSprite = drawImageContain(
        ctx,
        slot,
        obj.x,
        obj.y,
        obj.width,
        obj.height
      );

      if (!drewSprite) {
        drawNumberPlaceholder(ctx, obj.digit, obj.x, obj.y, obj.width, obj.height);
      }
    }
  }
}
