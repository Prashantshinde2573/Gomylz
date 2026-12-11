'use client';

import { useEffect, useRef } from 'react';
import styles from '@/app/airlines/airlines.module.css';

/** One normalized rotor surface; the photo, inlet rim and lighting stay fixed. */
export function EngineFan() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');
    if (!element || !context) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const image = new Image();
    let frame = 0, visible = false, loaded = false, disposed = false;
    let angle = 0, last = 0;
    const size = 512, center = size / 2;
    // Measured spinner axis in the original 1672 × 941 photograph.
    const source = { x: 1095, y: 599, width: 214, height: 220 };
    const rotor = document.createElement('canvas');
    rotor.width = rotor.height = size;
    const surface = rotor.getContext('2d')!;
    function draw(time: number) {
      frame = 0;
      if (!loaded || !visible || disposed || motion.matches || document.hidden) { last = 0; return; }
      // Delta time, rather than frame count, keeps speed identical on 60/120 Hz screens.
      if (last) angle = (angle + Math.min(time - last, 50) * Math.PI * 2 / 900) % (Math.PI * 2);
      last = time;
      context!.clearRect(0, 0, size, size);
      context!.save();
      context!.translate(center, center);
      // A short simulated shutter exposure prevents sharp blades strobing between frames.
      for (const [offset, opacity] of [[0, 1], [-0.07, 0.22], [0.07, 0.22]]) {
        context!.save();
        context!.rotate(angle + offset);
        context!.globalAlpha = opacity;
        context!.drawImage(rotor, -center, -center);
        context!.restore();
      }
      context!.restore();
      context!.globalCompositeOperation = 'destination-in';
      const edge = context!.createRadialGradient(center, center, 231, center, center, 248);
      edge.addColorStop(0, '#000'); edge.addColorStop(1, 'transparent');
      context!.fillStyle = edge; context!.fillRect(0, 0, size, size);
      context!.globalCompositeOperation = 'source-over';
      // Keep the photographed spinner/specular highlight fixed on the exact same axis.
      context!.save(); context!.beginPath(); context!.arc(center, center, 58, 0, Math.PI * 2); context!.clip();
      context!.drawImage(rotor, 0, 0); context!.restore();
      frame = requestAnimationFrame(draw);
    }
    function schedule() { if (!frame && loaded && visible && !motion.matches && !document.hidden) frame = requestAnimationFrame(draw); }
    function preference() {
      cancelAnimationFrame(frame); frame = 0; last = 0;
      if (motion.matches) context!.clearRect(0, 0, size, size); else schedule();
    }
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) schedule(); else { cancelAnimationFrame(frame); frame = 0; last = 0; } });
    observer.observe(element);
    image.onload = () => {
      if (disposed) return;
      surface.drawImage(image, source.x, source.y, source.width, source.height, 0, 0, size, size);
      loaded = true; schedule();
    };
    image.src = '/images/airlines/hero-engine.webp';
    motion.addEventListener('change', preference);
    document.addEventListener('visibilitychange', preference);
    return () => { disposed = true; cancelAnimationFrame(frame); observer.disconnect(); image.onload = null; motion.removeEventListener('change', preference); document.removeEventListener('visibilitychange', preference); };
  }, []);
  return <canvas ref={canvas} className={styles.engineFan} width={512} height={512} aria-hidden="true"/>;
}
