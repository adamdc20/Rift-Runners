/**
 * The only module that touches device storage and app lifecycle.
 * A packaged iOS build can supply another Platform (for example, native storage) without other changes.
 */
export const SAVE_KEY = 'riftrunners.save.v1';
/** Holds a save this version could not read, so a fault or downgrade does not silently destroy it. */
export const BACKUP_KEY = 'riftrunners.save.backup';

export interface Platform {
  storage: {
    /** Await once before load(). Immediate on the web; a native store reads its data here. */
    init(): Promise<void>;
    load(): string | null;
    /** True if written to the device; false if it is only held in memory for this visit. */
    save(s: string): boolean;
    /** Deletes the save and any backup. */
    clear(): void;
    /** Waits for pending writes, retrying a failed one. True if everything is on the device. */
    flush(): Promise<boolean>;
  };
  /** Live: false while saves are only being held in memory. */
  readonly storagePersistent: boolean;
  /** Another tab changed or deleted the save, so this tab's copy is out of date. */
  onExternalChange(cb: () => void): () => void;
  /** Page hidden or closing: save now. Can fire twice per interruption, so callbacks must be repeatable. */
  onSuspend(cb: () => void): () => void;
  /** Fires once after a suspend, when the page is visible again. Losing focus alone never leads to this. */
  onResume(cb: () => void): () => void;
  /** Focus lost, perhaps still visible: release held controls and pause. */
  onBlur(cb: () => void): () => void;
  /** A new random id on every call, e.g. for a mission. Not a device or player identifier. */
  newId(): string;
  prefersReducedMotion(): boolean;
  requestLandscape(): void;
}

/** The parts of `window` used here, so tests can pass a fake. */
export interface WindowLike {
  readonly localStorage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  readonly document?: { readonly visibilityState: string; addEventListener(type: string, cb: () => void): void };
  addEventListener(type: string, cb: (e?: unknown) => void): void;
  matchMedia?(query: string): { matches: boolean };
  readonly crypto?: { randomUUID?(): string; getRandomValues?(bytes: Uint8Array<ArrayBuffer>): unknown };
  readonly screen?: { readonly orientation?: unknown };
}

/** Shallow check only; field-by-field repair belongs to parseSave. Keep the version in step with SaveData. */
function isReadable(raw: string): boolean {
  try {
    return (JSON.parse(raw) as { version?: unknown } | null)?.version === 1;
  } catch {
    return false;
  }
}

export function createPlatform(
  win: WindowLike | undefined = typeof window === 'undefined' ? undefined : window,
): Platform {
  // ---- storage. Every access is guarded: Safari can throw on the property itself, or on write only.
  let memory: string | null = null;
  /** The device copy is out of date (a write or delete failed), so memory is the truth. */
  let memoryOnly = false;
  /** What this tab last read from or wrote to the device. */
  let known: string | null = null;
  let persistent = false;

  const device = () => {
    const store = win?.localStorage;
    if (!store) throw new Error('No device storage');
    return store;
  };
  const attempt = (fn: () => void): boolean => {
    try {
      fn();
      return true;
    } catch {
      return false;
    }
  };

  // Write test using our own key only, putting back whatever was there.
  persistent = attempt(() => {
    const store = device();
    const current = store.getItem(SAVE_KEY);
    store.setItem(SAVE_KEY, current ?? '');
    if (current === null) store.removeItem(SAVE_KEY);
  });

  /** Keeps the first unreadable save only, so later faults cannot replace it. */
  const backUp = (raw: string) => attempt(() => {
    const store = device();
    if (store.getItem(BACKUP_KEY) === null) store.setItem(BACKUP_KEY, raw);
  });

  const storage: Platform['storage'] = {
    init: () => Promise.resolve(),
    load() {
      if (!memoryOnly) {
        attempt(() => { memory = known = device().getItem(SAVE_KEY); });
        if (memory && !isReadable(memory)) backUp(memory);
      }
      return memory;
    },
    save(s) {
      if (s === known && !memoryOnly) return persistent; // nothing new: never overwrite another tab's progress
      memory = known = s;
      persistent = attempt(() => device().setItem(SAVE_KEY, s));
      memoryOnly = !persistent;
      return persistent;
    },
    clear() {
      memory = known = null;
      const saveGone = attempt(() => device().removeItem(SAVE_KEY));
      const backupGone = attempt(() => device().removeItem(BACKUP_KEY));
      memoryOnly = !(saveGone && backupGone);
    },
    flush() {
      if (memoryOnly) {
        if (memory === null) storage.clear();
        else storage.save(memory);
      }
      return Promise.resolve(persistent && !memoryOnly);
    },
  };

  // ---- lifecycle
  const suspendCbs = new Set<() => void>();
  const resumeCbs = new Set<() => void>();
  const blurCbs = new Set<() => void>();
  const externalCbs = new Set<() => void>();
  let suspended = false;

  const run = (cbs: Set<() => void>) => {
    for (const cb of [...cbs]) {
      // One faulty listener must not stop another from saving progress.
      try {
        cb();
      } catch (e) {
        console.error(e);
      }
    }
  };
  const hidden = () => win?.document?.visibilityState === 'hidden';
  const suspend = () => {
    suspended = true;
    run(suspendCbs);
  };
  const checkOutside = () => {
    if (memoryOnly) return;
    let now = known;
    if (attempt(() => { now = device().getItem(SAVE_KEY); }) && now !== known) run(externalCbs);
  };
  const resume = () => {
    if (!suspended || hidden()) return;
    suspended = false;
    checkOutside(); // a frozen tab may have missed the event
    run(resumeCbs);
  };
  const subscribe = (cbs: Set<() => void>, cb: () => void) => {
    const entry = () => cb(); // separate entry, so the same function can subscribe twice
    cbs.add(entry);
    return () => { cbs.delete(entry); };
  };

  win?.document?.addEventListener('visibilitychange', () => (hidden() ? suspend() : resume()));
  win?.addEventListener('pagehide', suspend);
  win?.addEventListener('storage', checkOutside);
  win?.addEventListener('blur', () => run(blurCbs));
  win?.addEventListener('pageshow', resume);
  win?.addEventListener('focus', resume);

  return {
    storage,
    get storagePersistent() { return persistent; },
    onExternalChange: (cb) => subscribe(externalCbs, cb),
    onSuspend: (cb) => subscribe(suspendCbs, cb),
    onResume: (cb) => subscribe(resumeCbs, cb),
    onBlur: (cb) => subscribe(blurCbs, cb),
    newId() {
      try {
        // randomUUID is missing on older iOS and on plain-http test addresses.
        const id = win?.crypto?.randomUUID?.();
        if (id) return id;
      } catch {
        // use the fallback
      }
      const bytes = new Uint8Array(16);
      if (!win?.crypto?.getRandomValues || !attempt(() => win.crypto?.getRandomValues?.(bytes))) {
        for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
      }
      return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    },
    prefersReducedMotion() {
      try {
        return win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      } catch {
        return false;
      }
    },
    requestLandscape() {
      // Not available in iPhone Safari; elsewhere it may be refused outside full screen. The UI shows a rotate prompt.
      try {
        const o = win?.screen?.orientation as { lock?(to: string): Promise<void> | undefined } | undefined;
        o?.lock?.('landscape')?.catch(() => undefined);
      } catch {
        // best effort
      }
    },
  };
}
