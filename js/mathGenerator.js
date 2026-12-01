/**
 * Mathematical Question Generator & Difficulty Progression.
 *
 * Supports Addition (+) and Subtraction (-) with guaranteed non-negative
 * integer results, dynamic string targets for sequential catching, and
 * duplicate avoidance across recent questions.
 */

const RECENT_HISTORY_LIMIT = 14;

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Computes progressive difficulty settings smoothly from the player's score.
 */
export function getDifficultyProfile(score = 0) {
  const safeScore = Math.max(0, Number(score) || 0);
  const progress = Math.min(safeScore / 300, 1);

  let level = 1;
  let label = 'LV 1';
  if (safeScore >= 120) {
    level = 3;
    label = 'LV 3';
  } else if (safeScore >= 50) {
    level = 2;
    label = 'LV 2';
  }

  const fallSpeedMin = Math.round(85 + progress * 110);
  const fallSpeedMax = Math.round(115 + progress * 140);
  const spawnIntervalMs = Math.round(Math.max(540, 1320 - progress * 720));
  const maxObjects = level === 1 ? 5 : level === 2 ? 7 : 9;

  return {
    level,
    label,
    fallSpeedMin,
    fallSpeedMax,
    spawnIntervalMs,
    maxObjects,
  };
}

export class MathGenerator {
  constructor() {
    this.recentKeys = [];
  }

  reset() {
    this.recentKeys = [];
  }

  generateQuestion(score = 0) {
    const profile = getDifficultyProfile(score);
    let candidate = null;

    for (let attempt = 0; attempt < 25; attempt += 1) {
      candidate = this.#buildByLevel(profile.level);
      const key = `${candidate.a}${candidate.operator}${candidate.b}`;
      if (!this.recentKeys.includes(key)) {
        this.#remember(key);
        return candidate;
      }
    }

    // Fallback if all attempts collided with recent history
    const fallbackKey = `${candidate.a}${candidate.operator}${candidate.b}`;
    this.#remember(fallbackKey);
    return candidate;
  }

  #remember(key) {
    this.recentKeys.push(key);
    if (this.recentKeys.length > RECENT_HISTORY_LIMIT) {
      this.recentKeys.shift();
    }
  }

  #buildByLevel(level) {
    const operator = Math.random() < 0.5 ? '+' : '-';
    let a = 0;
    let b = 0;
    let answer = 0;

    if (level === 1) {
      // Level 1: small numbers, mostly 1-digit and 2-digit non-negative answers
      if (operator === '+') {
        a = randomInt(1, 16);
        b = randomInt(1, 16);
        answer = a + b;
      } else {
        a = randomInt(2, 22);
        b = randomInt(1, a); // guarantees answer >= 0 (includes occasional 0)
        answer = a - b;
      }
    } else if (level === 2) {
      // Level 2: larger numbers, mostly 2-digit answers (10..99)
      if (operator === '+') {
        a = randomInt(12, 54);
        b = randomInt(10, 44);
        answer = a + b;
      } else {
        a = randomInt(25, 98);
        const maxB = Math.max(10, a - 10);
        b = randomInt(8, maxB);
        answer = a - b;
      }
    } else {
      // Level 3: challenging 2-digit and 3-digit answers
      const wantThreeDigit = Math.random() < 0.6;
      if (operator === '+') {
        if (wantThreeDigit) {
          a = randomInt(55, 175);
          b = randomInt(50, 155);
        } else {
          a = randomInt(38, 68);
          b = randomInt(24, 59);
        }
        answer = a + b;
      } else {
        if (wantThreeDigit) {
          a = randomInt(140, 295);
          b = randomInt(18, a - 100);
        } else {
          a = randomInt(105, 195);
          b = randomInt(35, 95);
        }
        answer = a - b;
      }
    }

    // Defensive mathematical invariant check
    const verified = operator === '+' ? a + b : a - b;
    if (verified !== answer || answer < 0) {
      a = 5;
      b = 3;
      answer = 8;
    }

    return {
      a,
      b,
      operator,
      expression: `${a} ${operator} ${b} = ?`,
      answer,
      targetString: String(answer),
      level,
    };
  }
}
