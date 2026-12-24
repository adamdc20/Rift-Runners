type Kid = Node | string | null | undefined | false;
type Props = Record<string, unknown>;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false || v === null) continue;
    if (k === 'on') for (const [n, f] of Object.entries(v as Record<string, EventListener>)) e.addEventListener(n, f);
    else if (k === 'class') e.className = String(v);
    else if (k === 'style') e.setAttribute('style', String(v));
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids) if (c) e.append(c);
  return e;
}
const PATHS: Record<string, string> = {
  play: 'M7 4.5v15l12-7.5z', next: 'M5 5l7 7-7 7M12 5l7 7-7 7', back: 'M15 5l-7 7 7 7', pause: 'M8 5v14M16 5v14', close: 'M6 6l12 12M18 6L6 18',
  hanger: 'M12 9.5V8.2a2.2 2.2 0 1 0-2.2-2.2M12 9.5l9 7a1.4 1.4 0 0 1-.9 2.5H3.9A1.4 1.4 0 0 1 3 16.5z', sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.500v5',
  flag: 'M6 21V4M6 5c5-3 8 3 13 0v9c-5 3-8-3-13 0', gem: 'M12 2.500l6 7-6 12-6-12zM6 9.500h12', bulb: 'M9 18h6M10 21h4M8.500 15a6 6 0 1 1 7 0c-.6.5-.8 1-.8 1.500H9.300c0-.5-.2-1-.8-1.500z',
  tick: 'M5 12.500l4.500 4.500L19 7', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3', target: 'M12 3a9 9 0 1 0 9 9M12 7.500a4.500 4.500 0 1 0 4.500 4.500M12 12l8-8M17 3.500V7h3.500', star: 'M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z',
  exit: 'M14 4H5v16h9M10 12h11M17 8l4 4-4 4', undo: 'M9 7L4 12l5 5M4 12h10a5 5 0 0 1 0 10h-2', again: 'M20 12a8 8 0 1 1-2.500-5.800M20 3v4.500h-4.500', jump: 'M5 14l7-8 7 8M6 19c4-2.500 8-2.500 12 0', hammer: 'M4 20l9-9M11 5l8 8M14 3l7 7-3 3-7-7z', turn: 'M4 9h16v8H4z',
};
export function icon(name: string): SVGSVGElement {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', `ico ico-${name}`); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', PATHS[name] ?? ''); s.append(p);
  return s;
}
/** Browsers send no `click` for a second finger while a thumb is on the stick, so that finger is handled here. */
export function tap(on: () => void): Record<string, EventListener> {
  let down = -1, done = -1e9;
  return {
    pointerdown: (e) => { const p = e as PointerEvent; if (p.pointerType === 'touch' && !p.isPrimary) down = p.pointerId; },
    pointerup: (e) => {
      const p = e as PointerEvent; if (p.pointerId !== down) return; down = -1;
      const b = e.currentTarget as HTMLButtonElement, r = b.getBoundingClientRect();
      if (b.disabled || p.clientX < r.left || p.clientX > r.right || p.clientY < r.top || p.clientY > r.bottom) return;
      done = performance.now(); on();
    },
    pointercancel: () => { down = -1; },
    click: () => { if (performance.now() - done > 500) on(); },
  };
}
/** A labelled button. Always has text or an aria-label. */
export function btn(cls: string, label: string, ico: string | null, on: () => void, o: { iconAfter?: boolean; iconOnly?: boolean; id?: string; pressed?: boolean; disabled?: boolean } = {}): HTMLButtonElement {
  const t = o.iconOnly ? null : h('span', {}, label), i = ico ? icon(ico) : null;
  return h('button', { type: 'button', class: `btn ${cls}`, 'data-id': o.id, 'aria-label': o.iconOnly ? label : undefined, 'aria-pressed': o.pressed === undefined ? undefined : String(o.pressed), disabled: o.disabled, on: tap(on) }, ...(o.iconAfter ? [t, i] : [i, t]));
}
