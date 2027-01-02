// Application-agnostic bridge. Keep platform focus and native IME nodes alive
// across paints. Only one batch may be in flight to the rendering worker.
const worker = new Worker('worker.js', { type: 'module' });
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d', { alpha: false });
const root = document.querySelector('main');
const status = document.querySelector('output');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const nodes = new Map(),
  edits = new Map(),
  queue = [];
let busy = false,
  scheduled = 0,
  lastTime,
  frame,
  drag,
  composing,
  restoring = false;
function fail(error) {
  worker.terminate();
  busy = true;
  status.hidden = false;
  status.setAttribute('role', 'alert');
  status.textContent = String(error);
}
worker.onerror = (e) => fail(e.message);
function schedule() {
  if (!scheduled && !busy && !document.hidden) scheduled = requestAnimationFrame(flush);
}
function send(e) {
  const tail = queue.at(-1);
  if (
    tail?.type === e.type &&
    tail.id === e.id &&
    e.type === 'scroll' &&
    Math.sign(tail.dy) === Math.sign(e.dy)
  )
    tail.dy += e.dy;
  else if (tail?.type === e.type && ['hover', 'resize'].includes(e.type))
    queue[queue.length - 1] = e;
  else queue.push(e);
  schedule();
}
function flush(now) {
  scheduled = 0;
  if (frame?.active)
    queue.unshift({ type: 'tick', ms: Math.max(0, Math.min(60000, Math.round(now - lastTime))) });
  lastTime = now;
  if (!queue.length) return;
  busy = true;
  // A single large edit fits the WASM exchange buffer. Keep a bounded
  // number of small events together, preserving their original order.
  let count = 0,
    size = 0;
  for (const e of queue) {
    size += JSON.stringify(e).length + 1;
    if (count && (count === 128 || size > 300000)) break;
    count++;
  }
  const batch = queue.splice(0, count);
  worker.postMessage(batch);
  for (const e of batch)
    if (e.type === 'edit') {
      const state = edits.get(e.id);
      if (--state.pending === 0 && !nodes.has(e.id)) edits.delete(e.id);
    }
}
function resize() {
  send({ type: 'resize', width: innerWidth, height: innerHeight, reduced: reduce.matches });
  if (frame && frame.size[0] === innerWidth && frame.size[1] === innerHeight) paint(frame);
}
addEventListener('resize', resize);
reduce.addEventListener('change', resize);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) resize();
});
function color(c) {
  return '#' + c.toString(16).padStart(8, '0');
}
function place(el, [x, y, w, h]) {
  Object.assign(el.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
}
function edit(el, id) {
  const state = edits.get(id);
  if (state.value === el.value) return;
  if (el.value.length > el.maxLength) {
    el.value = state.value;
    return;
  }
  state.pending++;
  state.value = el.value;
  send({ type: 'edit', id, value: el.value });
}
function create(n) {
  const id = n.id,
    field = n.role === 'textbox';
  const el = document.createElement(field ? 'input' : 'div');
  el.dataset.id = id;
  if (field) {
    if (!edits.has(id)) edits.set(id, { pending: 0, value: n.value });
    el.value = edits.get(id).value;
    el.maxLength = 65536;
    el.autocomplete = 'off';
    el.spellcheck = false;
    el.addEventListener('compositionstart', () => {
      composing = el;
    });
    el.addEventListener('compositionend', () => {
      composing = null;
      if (el.isConnected) edit(el, id);
    });
    el.addEventListener('input', (e) => {
      if (!e.isComposing && composing !== el) edit(el, id);
    });
  } else if (n.role === 'text') el.textContent = n.label;
  else el.setAttribute('role', n.role);
  const interactive = !['text', 'img'].includes(n.role);
  if (interactive) {
    el.tabIndex = n.role === 'option' ? -1 : 0;
    el.addEventListener('focus', () => {
      if (!restoring) send({ type: 'focus', id, keyboard: el.matches(':focus-visible') });
    });
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (n.role === 'option') {
        e.preventDefault();
        el.parentElement.focus({ preventScroll: true });
        e.stopPropagation();
      }
      if (n.role === 'separator') {
        el.setPointerCapture(e.pointerId);
        drag = { id, x: e.clientX };
      }
      send({ type: 'focus', id, keyboard: false });
    });
    if (['option', 'button', 'switch'].includes(n.role))
      el.addEventListener('click', () => send({ type: 'activate', id }));
  }
  return el;
}
function semantics(f) {
  const keep = new Set();
  const groups = new Map();
  for (const n of f.nodes) {
    const { id, role, label, selected } = n;
    let el = nodes.get(id);
    if (el && el.dataset.kind !== role) {
      el.remove();
      el = null;
    }
    if (!el) {
      el = create(n);
      el.dataset.kind = role;
      nodes.set(id, el);
    }
    const parent = role === 'option' ? nodes.get(id.split('#')[0]) : root;
    if (!groups.has(parent)) groups.set(parent, []);
    groups.get(parent).push(el);
    keep.add(id);
    place(el, n.rect);
    if (role === 'text') el.textContent = label;
    else el.setAttribute('aria-label', label);
    if (role === 'switch') el.setAttribute('aria-checked', selected);
    if (role === 'button' && (selected || el.hasAttribute('aria-pressed')))
      el.setAttribute('aria-pressed', selected);
    if (role === 'separator') el.setAttribute('aria-orientation', 'vertical');
    if (role === 'option') {
      el.setAttribute('aria-selected', selected);
      el.setAttribute('aria-posinset', n.position);
      el.setAttribute('aria-setsize', n.count);
    }
  }
  for (const [id, el] of nodes)
    if (!keep.has(id)) {
      if (composing === el) composing = null;
      el.remove();
      nodes.delete(id);
      if (!edits.get(id)?.pending) edits.delete(id);
    }
  // Reconcile keyed children in display order, including rows entering above
  // the viewport. Move siblings around an active editor to preserve its IME.
  const active = composing || document.activeElement;
  for (const [parent, children] of groups) {
    let next = parent.firstElementChild;
    for (const el of children) {
      if (el !== next && !el.contains(active)) parent.insertBefore(el, next);
      next = el.nextElementSibling;
    }
  }
}
function paint(f) {
  const ratio = devicePixelRatio;
  const w = Math.round(f.size[0] * ratio),
    h = Math.round(f.size[1] * ratio);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  semantics(f);
  for (const op of f.draw) {
    if (op.op === 'end') {
      ctx.restore();
      continue;
    }
    const [x, y, w, h] = op.rect;
    if (op.op === 'box') {
      ctx.fillStyle = color(op.color);
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, op.radius);
      ctx.fill();
    } else if (op.op === 'field') {
      const el = nodes.get(op.id),
        state = edits.get(op.id);
      const inset = x - parseFloat(el.style.left);
      el.style.paddingInline = inset + 'px';
      el.placeholder = op.label;
      el.style.color = color(op.color);
      el.style.setProperty('--muted', color(op.muted));
      if (el !== composing && !state.pending && el.value !== op.value)
        el.value = state.value = op.value;
    } else {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      if (op.op === 'clip') continue;
      ctx.font = (op.bold ? '600 ' : '400 ') + op.size + 'px system-ui, sans-serif';
      ctx.fillStyle = color(op.color);
      ctx.textBaseline = 'middle';
      ctx.fillText(op.text, x, y + h / 2);
      ctx.restore();
    }
  }
  if (!queue.some((e) => e.type === 'focus') && !composing && document.hasFocus()) {
    restoring = true;
    if (f.focus) nodes.get(f.focus)?.focus({ preventScroll: true });
    else if (root.contains(document.activeElement)) document.activeElement.blur();
    restoring = false;
  }
  document.title = f.title;
  root.dataset.hovered = f.hovered || '';
  root.dataset.revision = f.revision;
  root.dataset.active = f.active;
  status.hidden = true;
}
worker.onmessage = ({ data }) => {
  if (data.error) return fail(data.error);
  busy = false;
  if (data.frame) {
    frame = data.frame;
    paint(frame);
  }
  if (queue.length || frame?.active) schedule();
};
root.addEventListener('pointermove', (e) => {
  if (drag) {
    send({ type: 'drag', id: drag.id, dx: e.clientX - drag.x });
    drag.x = e.clientX;
  }
  send({ type: 'hover', point: [e.clientX, e.clientY] });
});
root.addEventListener('pointerleave', () => send({ type: 'hover', point: null }));
root.addEventListener('lostpointercapture', () => {
  drag = null;
});
root.addEventListener('pointerdown', (e) => {
  if (e.target.tabIndex < 0) send({ type: 'focus', id: '', keyboard: false });
});
root.addEventListener(
  'wheel',
  (e) => {
    if (e.ctrlKey) return;
    const list = e.target.closest('[role=listbox]');
    if (!list) return;
    e.preventDefault();
    send({
      type: 'scroll',
      id: list.dataset.id,
      dy: e.deltaY * (e.deltaMode === 1 ? 24 : e.deltaMode === 2 ? list.clientHeight : 1),
    });
  },
  { passive: false }
);
addEventListener('keydown', (e) => {
  if (e.isComposing || composing || e.metaKey || e.ctrlKey || e.altKey) return;
  const key = e.key === ' ' ? 'space' : e.key.toLowerCase().replace(/^arrow/, '');
  if (e.target instanceof HTMLInputElement && !['tab', 'escape'].includes(key)) return;
  if (
    ![
      'tab',
      'escape',
      'space',
      'enter',
      'left',
      'right',
      'up',
      'down',
      'home',
      'end',
      'pagedown',
      'pageup',
    ].includes(key)
  )
    return;
  e.preventDefault();
  send({ type: 'key', key, shift: e.shiftKey });
});
resize();
