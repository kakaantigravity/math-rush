/**
 * Reliable Axis-Aligned Bounding Box (AABB) collision helpers.
 * Ensures each falling object can trigger at most one catch event.
 */

export function rectsIntersect(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

/**
 * Checks active falling objects against the player's catch hitbox.
 * Returns an array of newly caught objects and marks them consumed immediately
 * to prevent duplicate collision events.
 */
export function detectPlayerCatches(playerHitbox, fallingObjects) {
  const caught = [];

  for (let i = 0; i < fallingObjects.length; i += 1) {
    const obj = fallingObjects[i];
    if (obj.consumed) {
      continue;
    }

    const objHitbox = {
      x: obj.x + 4,
      y: obj.y + 4,
      width: Math.max(8, obj.width - 8),
      height: Math.max(8, obj.height - 8),
    };

    if (rectsIntersect(playerHitbox, objHitbox)) {
      obj.consumed = true;
      caught.push(obj);
    }
  }

  return caught;
}
