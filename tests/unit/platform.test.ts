import { describe, expect, it, vi } from 'vitest';
import { BACKUP_KEY, createPlatform, SAVE_KEY, type WindowLike } from '../../src/platform/index';

function fakeWindow(over: Partial<WindowLike> = {}) {
  const data = new Map<string, string>();
  const listeners = new Map<string, (() => void)[]>();
  const addEventListener = (type: string, cb: () => void) => { listeners.set(type, [...(listeners.get(type) ?? []), cb]); };
  const doc = { visibilityState: 'visible', addEventListener };
  const store = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); },
    removeItem: (k: string) => { data.delete(k); },
  };
  const win: WindowLike = { localStorage: store, document: doc, addEventListener, ...over };
  const fire = (type: string) => listeners.get(type)?.forEach((cb) => cb());
  const show = (state: 'visible' | 'hidden') => { doc.visibilityState = state; fire('visibilitychange'); };
  return { win, data, store, fire, show };
}
const quota = () => { throw new DOMException('full', 'QuotaExceededError'); };

describe('platform storage', () => {
  it('a second tab neither brings back deleted progress nor overwrites newer progress', () => {
    const { win, data, fire, show } = fakeWindow(), a = createPlatform(win), b = createPlatform(win);
    a.storage.save('old'); b.storage.load(); const told = vi.fn(); b.onExternalChange(told); b.onSuspend(() => { b.storage.save('old'); });
    a.storage.clear(); show('hidden'); expect(data.has(SAVE_KEY)).toBe(false);
    a.storage.save('newer'); show('hidden'); expect(data.get(SAVE_KEY)).toBe('newer');
    fire('storage'); expect(told).toHaveBeenCalledTimes(1);
  });
  it('saves, loads and clears under one key', () => {
    const { win, data } = fakeWindow();
    const p = createPlatform(win);
    expect(data.size).toBe(0);
    expect(p.storagePersistent).toBe(true);
    expect(p.storage.load()).toBeNull();
    expect(p.storage.save('abc')).toBe(true);
    expect([...data]).toEqual([[SAVE_KEY, 'abc']]);
    expect(createPlatform(win).storage.load()).toBe('abc');
    p.storage.clear();
    expect(data.size).toBe(0);
    expect(p.storage.load()).toBeNull();
  });

  it('uses memory when writes hit a private-mode quota', () => {
    const { win, store } = fakeWindow();
    store.setItem = quota;
    const p = createPlatform(win);
    expect(p.storagePersistent).toBe(false);
    expect(p.storage.save('abc')).toBe(false);
    expect(p.storage.load()).toBe('abc');
    p.storage.clear();
    expect(p.storage.load()).toBeNull();
  });

  it('prefers the newest save when a later write fails, then recovers', () => {
    const { win, store, data } = fakeWindow();
    const p = createPlatform(win);
    p.storage.save('old');
    const good = store.setItem;
    store.setItem = quota;
    expect(p.storage.save('new')).toBe(false);
    expect(p.storage.load()).toBe('new');
    expect(p.storagePersistent).toBe(false);
    store.setItem = good;
    expect(p.storage.save('newer')).toBe(true);
    expect(p.storagePersistent).toBe(true);
    expect(data.get(SAVE_KEY)).toBe('newer');
  });

  it('still reads an existing save when storage is full', () => {
    const { win, store, data } = fakeWindow();
    data.set(SAVE_KEY, 'kept');
    store.setItem = quota;
    expect(createPlatform(win).storage.load()).toBe('kept');
  });

  it.each(['{broken', '{"version":2,"xp":900}', 'null', '[]'])('backs up an unreadable save once: %s', (raw) => {
    const { win, data } = fakeWindow();
    data.set(SAVE_KEY, raw);
    const p = createPlatform(win);
    expect(p.storage.load()).toBe(raw);
    expect(data.get(BACKUP_KEY)).toBe(raw);
    data.set(SAVE_KEY, 'other junk');
    p.storage.load();
    expect(data.get(BACKUP_KEY)).toBe(raw);
    p.storage.clear();
    expect(data.size).toBe(0);
  });

  it('makes no backup of a readable or absent save', () => {
    const { win, data } = fakeWindow();
    const p = createPlatform(win);
    p.storage.load();
    p.storage.save('{"version":1}');
    p.storage.load();
    expect([...data.keys()]).toEqual([SAVE_KEY]);
  });

  it('initialises at once, and flush retries failed writes and deletes', async () => {
    const { win, store, data } = fakeWindow();
    const p = createPlatform(win);
    await expect(p.storage.init()).resolves.toBeUndefined();
    p.storage.save('a');
    await expect(p.storage.flush()).resolves.toBe(true);

    const { setItem, removeItem } = store;
    store.setItem = quota;
    p.storage.save('b');
    await expect(p.storage.flush()).resolves.toBe(false);
    store.setItem = setItem;
    await expect(p.storage.flush()).resolves.toBe(true);
    expect(data.get(SAVE_KEY)).toBe('b');

    store.removeItem = quota;
    p.storage.clear();
    await expect(p.storage.flush()).resolves.toBe(false);
    store.removeItem = removeItem;
    await expect(p.storage.flush()).resolves.toBe(true);
    expect(data.size).toBe(0);
    await expect(createPlatform(undefined).storage.flush()).resolves.toBe(false);
  });

  it('survives blocked, missing and undeletable storage, and no window', () => {
    const blocked = fakeWindow().win;
    Object.defineProperty(blocked, 'localStorage', { get() { throw new DOMException('no', 'SecurityError'); } });
    const undeletable = fakeWindow();
    undeletable.store.removeItem = quota;
    for (const w of [blocked, fakeWindow({ localStorage: undefined }).win, undeletable.win, undefined]) {
      const p = createPlatform(w);
      p.storage.save('a');
      expect(p.storage.load()).toBe('a');
      p.storage.clear();
      expect(p.storage.load()).toBeNull();
    }
  });
});

describe('platform lifecycle', () => {
  function setup() {
    const w = fakeWindow();
    const p = createPlatform(w.win);
    const suspend = vi.fn();
    const resume = vi.fn();
    return { ...w, p, suspend, resume, offSuspend: p.onSuspend(suspend), offResume: p.onResume(resume) };
  }

  it('suspends on hidden and pagehide', () => {
    const { show, fire, suspend } = setup();
    show('hidden');
    fire('pagehide');
    expect(suspend).toHaveBeenCalledTimes(2);
  });

  it('reports blur separately, with no suspend or resume', () => {
    const { p, fire, suspend, resume } = setup();
    const blur = vi.fn();
    const off = p.onBlur(blur);
    fire('blur');
    fire('focus');
    expect(blur).toHaveBeenCalledTimes(1);
    expect(suspend).not.toHaveBeenCalled();
    expect(resume).not.toHaveBeenCalled();
    off();
    fire('blur');
    expect(blur).toHaveBeenCalledTimes(1);
  });

  it.each(['focus', 'pageshow'])('resumes once on %s', (type) => {
    const { fire, resume } = setup();
    fire(type);
    expect(resume).not.toHaveBeenCalled(); // first load is not a resume
    fire('pagehide');
    fire(type);
    fire(type);
    expect(resume).toHaveBeenCalledTimes(1);
  });

  it('waits until visible, then resumes once', () => {
    const { show, fire, resume } = setup();
    show('hidden');
    fire('focus');
    expect(resume).not.toHaveBeenCalled();
    show('visible');
    fire('focus');
    expect(resume).toHaveBeenCalledTimes(1);
  });

  it('unsubscribes, and one failing listener does not block others', () => {
    const { p, fire, suspend, resume, offSuspend, offResume } = setup();
    offSuspend();
    offResume();
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    p.onSuspend(() => { throw new Error('boom'); });
    const later = vi.fn();
    p.onSuspend(later);
    fire('pagehide');
    fire('focus');
    expect(later).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledTimes(1);
    expect(suspend).not.toHaveBeenCalled();
    expect(resume).not.toHaveBeenCalled();
    log.mockRestore();
  });
});

describe('platform device features', () => {
  it('reads reduced motion safely', () => {
    expect(createPlatform(fakeWindow({ matchMedia: () => ({ matches: true }) }).win).prefersReducedMotion()).toBe(true);
    expect(createPlatform(fakeWindow().win).prefersReducedMotion()).toBe(false);
    expect(createPlatform(fakeWindow({ matchMedia: () => { throw new Error(); } }).win).prefersReducedMotion()).toBe(false);
  });

  it('makes a different id each time, whatever the browser supports, and stores nothing', () => {
    const c = globalThis.crypto;
    const broken = () => { throw new Error('insecure context'); };
    for (const crypto of [
      { randomUUID: () => c.randomUUID() },
      { getRandomValues: (b: Uint8Array<ArrayBuffer>) => c.getRandomValues(b) },
      { randomUUID: broken, getRandomValues: broken },
      undefined,
    ]) {
      const { win, data } = fakeWindow({ crypto });
      const p = createPlatform(win);
      const ids = Array.from({ length: 200 }, () => p.newId());
      expect(new Set(ids).size).toBe(200);
      for (const id of ids) expect(id).toMatch(/^[0-9a-f-]{32,36}$/);
      expect(data.size).toBe(0);
    }
  });

  it('asks for landscape without throwing or leaving a rejected promise', async () => {
    const lock = vi.fn(() => Promise.reject(new Error('unsupported')));
    createPlatform(fakeWindow({ screen: { orientation: { lock } } }).win).requestLandscape();
    expect(lock).toHaveBeenCalledWith('landscape');
    await new Promise((r) => setTimeout(r, 0)); // vitest fails the run on an unhandled rejection
    for (const orientation of [undefined, {}, { lock() { throw new Error(); } }]) {
      createPlatform(fakeWindow({ screen: { orientation } }).win).requestLandscape();
    }
    createPlatform(undefined).requestLandscape();
  });
});
