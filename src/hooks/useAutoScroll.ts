import { useEffect, useRef } from 'react';

/**
 * Rolagem automática do elemento indicado. Velocidade 1–10, proporcional ao
 * tamanho da fonte (linhas por tempo, não pixels).
 */
export function useAutoScroll(el: HTMLElement | null | undefined, playing: boolean, velocidade: number, fontSize: number, onFim?: () => void) {
  const fimRef = useRef(onFim);
  fimRef.current = onFim;

  useEffect(() => {
    if (!playing || !el) return;
    let raf = 0;
    let last = performance.now();
    let acumulado = el.scrollTop;
    const pxPorSegundo = velocidade * 5 * (fontSize / 18);

    const step = (t: number) => {
      const dt = Math.min(100, t - last);
      last = t;
      // Se o usuário rolou manualmente, continua a partir de onde ele parou
      if (Math.abs(el.scrollTop - acumulado) > 2) acumulado = el.scrollTop;
      acumulado += (pxPorSegundo * dt) / 1000;
      el.scrollTop = acumulado;
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 1) {
        fimRef.current?.();
        return;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [el, playing, velocidade, fontSize]);
}
