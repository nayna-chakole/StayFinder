/**
 * StayFinder Booking Concurrency Lock
 * Serializes simultaneous reservation requests for the same property
 * to prevent double-booking race conditions.
 */

class AsyncLock {
  constructor() {
    this.queues = new Map();
  }

  /**
   * Acquire an async lock for a specific key (e.g. listingId)
   * @param {string} key
   * @returns {Promise<() => void>} Release function
   */
  async acquire(key) {
    const stringKey = String(key);
    let release;
    const nextPromise = new Promise((resolve) => {
      release = resolve;
    });

    const currentPromise = this.queues.get(stringKey) || Promise.resolve();
    this.queues.set(stringKey, currentPromise.then(() => nextPromise));

    await currentPromise;

    return () => {
      release();
      if (this.queues.get(stringKey) === nextPromise) {
        this.queues.delete(stringKey);
      }
    };
  }
}

export const bookingLock = new AsyncLock();

export default bookingLock;
