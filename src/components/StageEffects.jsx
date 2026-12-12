'use client';
import { useEffect } from 'react';

/** Inclinación suave con el puntero. Solo en escritorio con puntero fino y sin «reducir movimiento». */
export default function StageEffects() {
  useEffect(() => {
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!fine || reduce) return undefined;
    const stage = document.querySelector('[data-stage]');
    const scene = stage?.querySelector('.stage-3d');
    if (!stage || !scene) return undefined;

    let cancelled = false;
    let teardown = () => {};
    const start = async () => {
      const { animate } = await import('motion');
      if (cancelled) return;
      const spring = { type: 'spring', stiffness: 60, damping: 18 };
      const onMove = (event) => {
        const box = stage.getBoundingClientRect();
        const x = ((event.clientX - box.left) / box.width) * 2 - 1;
        const y = ((event.clientY - box.top) / box.height) * 2 - 1;
        animate(scene, { rotateY: x * 6, rotateX: y * -4 }, spring);
      };
      const onLeave = () => animate(scene, { rotateY: 0, rotateX: 0 }, spring);
      stage.addEventListener('pointermove', onMove);
      stage.addEventListener('pointerleave', onLeave);
      teardown = () => {
        stage.removeEventListener('pointermove', onMove);
        stage.removeEventListener('pointerleave', onLeave);
      };
    };
    const idle = window.requestIdleCallback ?? ((cb) => setTimeout(cb, 1500));
    const cancelIdle = window.cancelIdleCallback ?? clearTimeout;
    const handle = idle(start);
    return () => { cancelled = true; cancelIdle(handle); teardown(); };
  }, []);
  return null;
}
