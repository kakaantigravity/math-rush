/**
 * Sequential Answer Construction & Validation System.
 *
 * Digits must be caught in exact left-to-right order matching targetString.
 * - Single-digit answers validate immediately on the first correct digit.
 * - Multi-digit answers append each matching digit until complete.
 * - Leading zeros are rejected unless the mathematical result itself is "0".
 * - Catching an incorrect digit resets the incomplete collected input.
 */

export class AnswerSystem {
  constructor() {
    this.target = '';
    this.collected = '';
  }

  setTarget(targetString) {
    this.target = String(targetString ?? '').trim();
    this.collected = '';
  }

  reset() {
    this.target = '';
    this.collected = '';
  }

  clearProgress() {
    this.collected = '';
  }

  getNextExpectedDigit() {
    if (!this.target || this.collected.length >= this.target.length) {
      return null;
    }
    return this.target[this.collected.length];
  }

  processDigit(rawDigit) {
    const digit = String(rawDigit);
    if (!/^[0-9]$/.test(digit) || !this.target) {
      return {
        status: 'ignored',
        digit,
        collected: this.collected,
        target: this.target,
      };
    }

    // Explicit leading-zero protection unless the exact answer is "0"
    if (this.collected.length === 0 && digit === '0' && this.target !== '0') {
      this.collected = '';
      return {
        status: 'wrong',
        digit,
        expected: this.getNextExpectedDigit(),
        collected: this.collected,
        target: this.target,
        reason: 'leading_zero',
      };
    }

    const expected = this.getNextExpectedDigit();
    if (digit === expected) {
      this.collected += digit;
      if (this.collected.length === this.target.length) {
        return {
          status: 'complete',
          digit,
          collected: this.collected,
          target: this.target,
        };
      }
      return {
        status: 'digit_correct',
        digit,
        collected: this.collected,
        target: this.target,
      };
    }

    // Incorrect digit: reset collected input so player restarts this answer
    this.collected = '';
    return {
      status: 'wrong',
      digit,
      expected,
      collected: this.collected,
      target: this.target,
      reason: 'mismatch',
    };
  }

  getSlots() {
    const slots = [];
    for (let i = 0; i < this.target.length; i += 1) {
      const filled = i < this.collected.length;
      slots.push({
        index: i,
        value: filled ? this.collected[i] : '',
        filled,
        isNext: i === this.collected.length,
      });
    }
    return slots;
  }
}
