import { useRef } from 'react';
import { flushSync } from 'react-dom';
import { haptic } from './haptics.js';

/** Réorganisation par glisser-déposer (poignée ≡), à la souris comme au doigt */
export function useDragSort(onDrop) {
  const drag = useRef(null);

  function onPointerDown(e, id, container) {
    if (e.button && e.button !== 0) return;
    const rows = [...container.querySelectorAll(':scope > .drag-row')];
    const idx = rows.findIndex((r) => r.dataset.id === id);
    if (idx < 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const rects = rows.map((r) => r.getBoundingClientRect());
    drag.current = { id, rows, rects, idx, target: idx, startY: e.clientY, el: rows[idx] };
    rows[idx].classList.add('dragging');
    rows.forEach((r, i) => { if (i !== idx) r.style.transition = 'transform .25s cubic-bezier(.32,.72,0,1)'; });
    haptic('heavy');
  }
  function onPointerMove(e) {
    const d = drag.current;
    if (!d) return;
    const dy = e.clientY - d.startY;
    d.el.style.transform = `translateY(${dy}px) scale(1.02)`;
    const center = d.rects[d.idx].top + d.rects[d.idx].height / 2 + dy;
    let target = d.idx;
    d.rects.forEach((r, i) => {
      const mid = r.top + r.height / 2;
      if (i < d.idx && center < mid) target = Math.min(target, i);
      if (i > d.idx && center > mid) target = Math.max(target, i);
    });
    if (target !== d.target) haptic();
    d.target = target;
    const h = d.rects[d.idx].height;
    d.rows.forEach((r, i) => {
      if (i === d.idx) return;
      let shift = 0;
      if (d.idx < target && i > d.idx && i <= target) shift = -h;
      if (d.idx > target && i < d.idx && i >= target) shift = h;
      r.style.transform = shift ? `translateY(${shift}px)` : '';
    });
  }
  function onPointerUp() {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    const ids = d.rows.map((r) => r.dataset.id);
    const [moved] = ids.splice(d.idx, 1);
    ids.splice(d.target, 0, moved);
    flushSync(() => { if (d.target !== d.idx) onDrop(ids); });
    d.rows.forEach((r) => { r.style.transition = 'none'; r.style.transform = ''; r.classList.remove('dragging'); });
    requestAnimationFrame(() => d.rows.forEach((r) => { r.style.transition = ''; }));
  }
  return { onPointerDown, onPointerMove, onPointerUp };
}

