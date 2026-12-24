import { useEffect, useRef } from 'react';
import { world } from '../lib/motion';

/**
 * The one WebGL layer. Three.js is fetched after first paint; until it arrives,
 * or if the browser refuses WebGL, the flat photographs stand in.
 */
export default function StageCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;
    import('../stage/Stage')
      .then((m) => (cancelled ? undefined : m.createStage(ref.current!)))
      .then((s) => {
        if (cancelled) s?.();
        else stop = s;
      })
      .catch(() => {
        document.documentElement.dataset.gl = 'off';
      });

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      world.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      world.pointer.y = (e.clientY / window.innerHeight) * -2 + 1;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      cancelled = true;
      stop?.();
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  return <canvas ref={ref} className="stage" aria-hidden="true" />;
}
