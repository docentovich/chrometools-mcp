/**
 * DOM observer for short-lived UI feedback (toasts, inline errors) that the
 * APOM delta cannot see: APOM tracks only interactive nodes and is sampled
 * once, while a toast is a plain text node that may appear 900 ms after the
 * click and vanish 3 s later.
 *
 * A MutationObserver is installed in the page (and the active frame) before
 * the action, records added/removed text nodes with timestamps, and is read
 * back after an observation window.
 */

export const DEFAULT_OBSERVE_MS = 3000;
export const MAX_OBSERVE_MS = 10000;
const EVAL_TIMEOUT_MS = 3000;

/**
 * Browser side. Must be self-contained: Puppeteer serializes it.
 * @param {string} token
 * @param {{maxEvents?: number, ring?: boolean}} opts
 */
function installDomWatch(token, opts) {
  const W = window.__ctDomWatch__ || (window.__ctDomWatch__ = {});
  if (W[token]) { try { W[token].stop(); } catch (e) { /* ignore */ } }

  const maxEvents = opts.maxEvents || 300;
  const ring = !!opts.ring;
  const now = () => performance.timeOrigin + performance.now();
  const SKIP = /^(SCRIPT|STYLE|LINK|META|NOSCRIPT|TEMPLATE|SVG|PATH|G|USE|DEFS|BR|HEAD|TITLE)$/i;
  const ITEM_SEL = '[role="option"],[role="menuitem"],li,a,button,[role="row"],tr';

  const state = {
    events: [],
    dropped: 0,
    recs: new Map(),        // element -> record (added during the window)
    pids: new WeakMap(),    // parent element -> numeric id (for bulk grouping)
    nextPid: 1,
    nextRec: 1,
    timers: new Set(),
    stopped: false,
  };

  function push(ev) {
    if (state.events.length >= maxEvents) {
      if (ring) { state.events.shift(); state.dropped++; }
      else { state.dropped++; return; }
    }
    state.events.push(ev);
  }

  function clean(s) {
    return String(s || '').replace(/[ \t\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
  }

  function shortClass(el) {
    const raw = typeof el.className === 'string' ? el.className : (el.getAttribute && el.getAttribute('class')) || '';
    const list = raw.split(/\s+/).filter(Boolean);
    if (!list.length) return '';
    // Transition / notification classes are the useful signal; keep them first.
    const sig = list.filter(c => /enter|exit|appear|leave|notif|toast|snack|message|alert|error|warn/i.test(c));
    const rest = list.filter(c => !sig.includes(c));
    return sig.concat(rest).slice(0, 3).join('.');
  }

  function desc(el) {
    if (!el || el.nodeType !== 1) return '';
    const tag = el.tagName.toLowerCase();
    const id = el.id && !/^\d|[:\s]/.test(el.id) ? '#' + el.id : '';
    const cls = shortClass(el);
    return tag + id + (cls ? '.' + cls : '');
  }

  function pathOf(el) {
    const parts = [];
    let cur = el;
    for (let i = 0; cur && cur.nodeType === 1 && i < 4; i++) {
      parts.unshift(desc(cur));
      if (cur.id) break;
      cur = cur.parentElement;
    }
    return parts.join(' > ');
  }

  function pidOf(parent) {
    if (!parent) return 0;
    let id = state.pids.get(parent);
    if (!id) { id = state.nextPid++; state.pids.set(parent, id); }
    return id;
  }

  function positioning(el) {
    let cur = el;
    for (let i = 0; cur && cur.nodeType === 1 && i < 8; i++) {
      let cs;
      try { cs = getComputedStyle(cur); } catch (e) { return {}; }
      if (cs.position === 'fixed' || cs.position === 'absolute' || cs.position === 'sticky') {
        const z = parseInt(cs.zIndex, 10);
        if (cs.position === 'fixed' || !isNaN(z)) {
          return { pos: cs.position, z: isNaN(z) ? null : z };
        }
      }
      cur = cur.parentElement;
    }
    return {};
  }

  function isRendered(el) {
    try {
      if (!el.isConnected) return false;
      if (!el.getClientRects().length) return false;
      const cs = getComputedStyle(el);
      return cs.visibility !== 'hidden' && cs.display !== 'none';
    } catch (e) { return false; }
  }

  function textOf(el, detached) {
    const t = detached ? el.textContent : (el.innerText != null ? el.innerText : el.textContent);
    return clean(t).substring(0, 300);
  }

  function baseInfo(el, parent) {
    return {
      tag: el.tagName.toLowerCase(),
      cls: shortClass(el),
      role: el.getAttribute('role') || null,
      live: el.getAttribute('aria-live') || null,
      path: pathOf(el),
      pid: pidOf(parent),
      parentDesc: desc(parent),
    };
  }

  function emitAppeared(rec) {
    const el = rec.el;
    const text = textOf(el, false);
    if (!text || !isRendered(el)) return false;
    rec.text = text;
    rec.emitted = true;
    let items = 0;
    try { items = el.querySelectorAll(ITEM_SEL).length; } catch (e) { /* ignore */ }
    const p = positioning(el);
    rec.ev = Object.assign({ t: now(), kind: 'appeared', text, items, rec: rec.id }, rec.info, p,
      { cls: shortClass(el) });
    push(rec.ev);
    return true;
  }

  function scheduleRead(rec) {
    // React often inserts an empty wrapper and fills it on the next tick;
    // CSSTransition may start with display:none. Re-read a few times.
    const delays = [0, 50, 300, 1000];
    const tryRead = (i) => {
      if (state.stopped || rec.emitted || rec.removed) return;
      if (emitAppeared(rec)) return;
      if (i + 1 < delays.length) {
        const h = setTimeout(() => { state.timers.delete(h); tryRead(i + 1); }, delays[i + 1]);
        state.timers.add(h);
      }
    };
    tryRead(0);
  }

  function findRec(node) {
    let cur = node && node.nodeType === 1 ? node : node && node.parentElement;
    for (let i = 0; cur && i < 40; i++) {
      const r = state.recs.get(cur);
      if (r && !r.removed) return r;
      cur = cur.parentElement;
    }
    return null;
  }

  function onTextChange(rec) {
    if (!rec.emitted) { scheduleRead(rec); return; }
    const text = textOf(rec.el, false);
    if (!text || text === rec.text) return;
    if (now() - rec.ev.t < 500) { rec.ev.text = text; rec.text = text; return; }
    rec.text = text;
    push(Object.assign({}, rec.ev, { t: now(), kind: 'textChanged', text }));
  }

  function onAdded(node, parent) {
    if (node.nodeType === 3) {
      // Text inserted into an existing element (inline error filled in).
      const rec = findRec(parent);
      if (rec) { onTextChange(rec); return; }
      if (!clean(node.textContent)) return;
      if (parent && parent.nodeType === 1 && !SKIP.test(parent.tagName)) {
        const text = textOf(parent, false);
        if (text && text.length <= 300 && isRendered(parent)) {
          push(Object.assign({ t: now(), kind: 'textChanged', text, items: 0 },
            baseInfo(parent, parent.parentElement), positioning(parent)));
        }
      }
      return;
    }
    if (node.nodeType !== 1 || SKIP.test(node.tagName)) return;
    const anc = findRec(parent);
    if (anc) { onTextChange(anc); return; } // keep only top-most added nodes
    if (state.recs.size > 2000) return;
    const rec = { id: state.nextRec++, el: node, info: baseInfo(node, parent), emitted: false, removed: false, text: '' };
    state.recs.set(node, rec);
    scheduleRead(rec);
  }

  function onRemoved(node, parent) {
    if (node.nodeType !== 1 || SKIP.test(node.tagName)) return;
    let matched = false;
    for (const [el, rec] of state.recs) {
      if (rec.removed) continue;
      if (el === node || node.contains(el)) {
        rec.removed = true;
        matched = true;
        if (rec.emitted) {
          push(Object.assign({}, rec.ev, { t: now(), kind: 'removed', cls: shortClass(el) || rec.ev.cls }));
        }
      }
    }
    if (matched) return;
    // Pre-existing element removed (dialog closed, error cleared).
    const text = textOf(node, true);
    if (!text) return;
    let items = 0;
    try { items = node.querySelectorAll(ITEM_SEL).length; } catch (e) { /* ignore */ }
    push(Object.assign({ t: now(), kind: 'removed', text, items, preexisting: true }, baseInfo(node, parent)));
  }

  const obs = new MutationObserver((muts) => {
    if (state.stopped) return;
    for (const m of muts) {
      if (m.type === 'childList') {
        m.removedNodes.forEach(n => onRemoved(n, m.target));
        m.addedNodes.forEach(n => onAdded(n, m.target));
      } else if (m.type === 'characterData') {
        const rec = findRec(m.target);
        if (rec) onTextChange(rec);
      }
    }
  });
  obs.observe(document.documentElement, { childList: true, subtree: true, characterData: true });

  W[token] = {
    startedAt: now(),
    url: location.href,
    read(stop) {
      const events = state.events.slice();
      const dropped = state.dropped;
      if (stop) this.stop();
      return { events, dropped, url: location.href };
    },
    stop() {
      state.stopped = true;
      try { obs.disconnect(); } catch (e) { /* ignore */ }
      state.timers.forEach(h => clearTimeout(h));
      state.timers.clear();
      state.recs.clear();
      delete W[token];
    },
  };
  return true;
}

/** Browser side: read (and optionally stop) a watch. */
function readDomWatch(token, stop) {
  const w = window.__ctDomWatch__ && window.__ctDomWatch__[token];
  if (!w) return { missing: true, url: location.href };
  return w.read(stop);
}

function withTimeout(promise, ms, what) {
  let h;
  return Promise.race([
    promise,
    new Promise((_, reject) => { h = setTimeout(() => reject(new Error(`${what} timed out after ${ms}ms`)), ms); }),
  ]).finally(() => clearTimeout(h));
}

/**
 * Frames to observe: the active frame and, if it differs, the top page
 * (a form in an iframe often raises its toast in the top document).
 */
export function framesFor(page, ctx, which = 'all') {
  const top = page.mainFrame();
  const active = ctx || top;
  if (which === 'top') return [{ frame: top, label: 'top' }];
  if (which === 'active' || active === top) return [{ frame: active, label: active === top ? 'top' : 'frame' }];
  return [{ frame: active, label: 'frame' }, { frame: top, label: 'top' }];
}

/**
 * Install observers. Never throws: failures are reported in handle.errors.
 */
export async function startDomObserver(frames, { token, ring = false, maxEvents } = {}) {
  const handle = {
    token: token || `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    frames: [],
    errors: [],
  };
  for (const f of frames) {
    try {
      await withTimeout(f.frame.evaluate(installDomWatch, handle.token, { ring, maxEvents }), EVAL_TIMEOUT_MS, 'DOM observer install');
      handle.frames.push(f);
    } catch (e) {
      handle.errors.push(`${f.label}: ${e.message}`);
    }
  }
  return handle;
}

/**
 * Read events from every frame of the handle. With stop=true observers are removed.
 * Returns { events (sorted, each with .frame), dropped, partial, notes }.
 */
export async function readDomObserver(handle, { stop = true } = {}) {
  const out = { events: [], dropped: 0, partial: false, notes: [...handle.errors], frameCount: handle.frames.length };
  if (handle.errors.length) out.partial = true;
  for (const f of handle.frames) {
    try {
      if (f.frame.isDetached && f.frame.isDetached()) throw new Error('frame detached');
      const r = await withTimeout(f.frame.evaluate(readDomWatch, handle.token, stop), EVAL_TIMEOUT_MS, 'DOM observer read');
      if (r.missing) {
        out.partial = true;
        out.notes.push(`${f.label}: page navigated during observation, events partial`);
        continue;
      }
      out.dropped += r.dropped || 0;
      for (const ev of r.events) out.events.push(Object.assign(ev, { frame: f.label }));
    } catch (e) {
      out.partial = true;
      out.notes.push(`${f.label}: ${/context was destroyed|detached|Target closed/i.test(e.message) ? 'page navigated during observation, events partial' : e.message}`);
    }
  }
  out.events.sort((a, b) => a.t - b.t);
  return out;
}

export function clampObserveMs(ms) {
  if (ms == null || isNaN(ms)) return DEFAULT_OBSERVE_MS;
  return Math.max(0, Math.min(MAX_OBSERVE_MS, Math.round(ms)));
}

const NOTIF_CLASS = /enter|exit|appear|notif|toast|snack|message|alert/i;

function oneLine(text, max = 160) {
  const s = String(text || '').replace(/\n+/g, ' / ');
  return s.length > max ? s.substring(0, max - 3) + '...' : s;
}

function tagLabel(ev, multiFrame) {
  const bits = [ev.tag + (ev.cls ? '.' + ev.cls.split('.').slice(0, 2).join('.') : '')];
  bits.push(ev.role ? `role=${ev.role}` : 'no role');
  if (ev.live) bits.push(`aria-live=${ev.live}`);
  if (ev.pos === 'fixed') bits.push('fixed');
  else if (ev.pos && ev.z != null) bits.push(`${ev.pos} z=${ev.z}`);
  if (ev.items >= 8) bits.push(`${ev.items} items`);
  if (multiFrame) bits.push(ev.frame === 'top' ? 'top page' : 'iframe');
  return `[${bits.join(', ')}]`;
}

/**
 * Turn raw events into text lines. startedAt is the epoch ms the action started.
 * Returns { lines, notifications } where lines already include notifications.
 */
export function formatDomEvents(result, { startedAt, windowMs, filter, maxLines = 40 } = {}) {
  let events = result.events;
  if (filter) {
    let re = null;
    const m = /^\/(.+)\/([a-z]*)$/.exec(filter);
    if (m) { try { re = new RegExp(m[1], m[2].includes('i') ? m[2] : m[2] + 'i'); } catch (e) { re = null; } }
    const needle = filter.toLowerCase();
    events = events.filter(ev => re ? re.test(ev.text) : String(ev.text || '').toLowerCase().includes(needle));
  }
  // Label the frame whenever more than one frame was observed, so a toast
  // raised in the top page by an iframe form is visibly from the top page.
  const multiFrame = (result.frameCount || 0) > 1 || new Set(events.map(e => e.frame)).size > 1;
  const rel = (t) => `+${Math.max(0, Math.round(t - startedAt))}ms`;

  // Bulk inserts/removals under one parent (lists, menus) -> one summary line.
  const groupKey = (ev) => `${ev.frame}|${ev.kind}|${ev.pid}`;
  const counts = new Map();
  for (const ev of events) {
    if (ev.kind === 'textChanged') continue;
    const k = groupKey(ev);
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  const BULK = 8;

  const lines = [];
  const seenBulk = new Set();
  let last = null;
  for (const ev of events) {
    const k = groupKey(ev);
    if (ev.kind !== 'textChanged' && counts.get(k) > BULK) {
      if (seenBulk.has(k)) continue;
      seenBulk.add(k);
      const n = counts.get(k);
      const sign = ev.kind === 'appeared' ? '+' : '-';
      lines.push({ ev, text: `${rel(ev.t)} ${ev.kind} ${sign}${n} elements in ${ev.parentDesc || '?'}${multiFrame ? ` (${ev.frame})` : ''}, first: "${oneLine(ev.text, 60)}"` });
      last = null;
      continue;
    }
    const key = `${ev.kind}|${ev.text}`;
    if (last && last.key === key) {
      last.count++;
      last.line.text = last.base + ` x${last.count}`;
      continue;
    }
    const verb = ev.kind === 'textChanged' ? 'text' : ev.kind;
    const base = `${rel(ev.t)} ${verb.padEnd(8)} ${tagLabel(ev, multiFrame)} "${oneLine(ev.text, ev.kind === 'removed' ? 80 : 160)}"`;
    const line = { ev, text: base };
    lines.push(line);
    last = { key, count: 1, base, line };
  }

  // Notification-like: appeared with text and either gone within the window,
  // positioned over content, or with transition/notification classes.
  const goneAt = new Map();
  for (const ev of events) if (ev.kind === 'removed' && ev.rec) goneAt.set(`${ev.frame}|${ev.rec}`, ev.t);
  const notifications = [];
  const notifSeen = new Set();
  for (const ev of events) {
    if (ev.kind !== 'appeared' || !ev.text || ev.items >= BULK) continue;
    if (counts.get(groupKey(ev)) > BULK) continue;
    if (ev.text.length < 3) continue;
    const gone = goneAt.get(`${ev.frame}|${ev.rec}`);
    const overlay = ev.pos === 'fixed' || (ev.pos === 'absolute' && ev.z != null && ev.z >= 10);
    const cls = NOTIF_CLASS.test(ev.cls || '') || ev.role === 'alert' || ev.role === 'status' || !!ev.live;
    if (!(gone != null || overlay || cls)) continue;
    if (notifSeen.has(ev.text)) continue;
    notifSeen.add(ev.text);
    notifications.push({
      text: ev.text,
      appearedMs: Math.round(ev.t - startedAt),
      goneMs: gone != null ? Math.round(gone - startedAt) : null,
    });
  }

  let out = lines.map(l => l.text);
  if (out.length > maxLines) {
    const more = out.length - maxLines;
    out = out.slice(0, maxLines);
    out.push(`... (${more} more)`);
  }
  if (result.dropped) out.push(`... (${result.dropped} events dropped, buffer full)`);
  for (const n of notifications) {
    out.push(`Looks like a notification: "${oneLine(n.text, 200)}" (appeared +${n.appearedMs}ms${n.goneMs != null ? `, gone +${n.goneMs}ms` : ', still visible'})`);
  }
  for (const note of result.notes || []) out.push(`Note: ${note}`);
  return { lines: out, notifications, eventCount: events.length };
}

/**
 * Run an action with a DOM observer around it.
 * @param {object} p
 * @param {Page} p.page
 * @param {Frame} p.ctx active frame
 * @param {boolean} p.enabled
 * @param {number} [p.observeMs]
 * @param {Function} fn the action; its return value is passed through
 * @returns {Promise<{result: any, domText: string|null, dom: object|null}>}
 */
export async function observeAction({ page, ctx, enabled, observeMs }, fn) {
  if (!enabled) return { result: await fn(), domText: null, dom: null };
  const windowMs = clampObserveMs(observeMs);
  const handle = await startDomObserver(framesFor(page, ctx, 'all'));
  const startedAt = Date.now();
  let result;
  try {
    result = await fn();
  } catch (e) {
    readDomObserver(handle, { stop: true }).catch(() => {});
    throw e;
  }
  const rest = startedAt + windowMs - Date.now();
  if (rest > 0) await new Promise(r => setTimeout(r, rest));
  const raw = await readDomObserver(handle, { stop: true });
  const fmt = formatDomEvents(raw, { startedAt, windowMs });
  const header = `** DOM EVENTS (${windowMs}ms) **`;
  const domText = fmt.eventCount === 0 && fmt.lines.every(l => l.startsWith('Note:'))
    ? [`${header} none`, ...fmt.lines].join('\n')
    : [header, ...fmt.lines].join('\n');
  return { result, domText, dom: { lines: fmt.lines, notifications: fmt.notifications } };
}

/** Append text to the first text content item of an MCP tool result. */
export function appendToResult(result, text) {
  if (!text) return result;
  if (result && Array.isArray(result.content)) {
    const first = result.content.find(c => c.type === 'text');
    if (first) first.text += '\n\n' + text;
    else result.content.unshift({ type: 'text', text });
  }
  return result;
}
