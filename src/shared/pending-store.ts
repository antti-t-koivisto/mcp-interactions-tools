/** Generic pending-promise store for blocking tools. */
export class PendingStore {
  private pending = new Map<string, { resolve: (result: { key: string; value: string }) => void }>();

  /** Create a Promise that blocks until resolve() is called for this key. */
  wait(key: string): Promise<{ key: string; value: string }> {
    return new Promise<{ key: string; value: string }>((resolve) => {
      this.pending.set(key, { resolve });
    });
  }

  /** Resolve a pending Promise by key. Returns true if found. */
  resolve(key: string, result: { key: string; value: string }): boolean {
    const entry = this.pending.get(key);
    if (entry) {
      entry.resolve(result);
      this.pending.delete(key);
      return true;
    }
    return false;
  }

  has(key: string): boolean {
    return this.pending.has(key);
  }
}
