import { useEffect, useState } from 'react';

/**
 * Mantém a tela acesa (Screen Wake Lock API) enquanto o app estiver em primeiro plano,
 * liberando o bloqueio automaticamente após `timeoutMinutes` minutos sem interação
 * (padrão: 5 minutos; 0 = sempre acesa sem expirar).
 * Qualquer toque, rolagem ou tecla reinicia a contagem de 5 minutos.
 */
export function useWakeLock(enabled = true, timeoutMinutes = 5) {
  const suportado = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  const [ativo, setAtivo] = useState(false);
  const [expirouPorInatividade, setExpirouPorInatividade] = useState(false);

  useEffect(() => {
    if (!enabled || !suportado) return;
    let lock: WakeLockSentinel | null = null;
    let cancelado = false;
    let timerId: number | undefined;
    let ultimoReset = 0;

    const liberar = () => {
      if (lock) {
        const atual = lock;
        lock = null;
        atual.release().catch(() => {});
      }
      setAtivo(false);
    };

    const agendarTimeout = () => {
      window.clearTimeout(timerId);
      if (timeoutMinutes > 0) {
        timerId = window.setTimeout(() => {
          setExpirouPorInatividade(true);
          liberar();
        }, timeoutMinutes * 60 * 1000);
      }
    };

    const pedir = async () => {
      try {
        if (document.visibilityState !== 'visible' || cancelado) return;
        agendarTimeout();
        if (lock && !lock.released) {
          setAtivo(true);
          setExpirouPorInatividade(false);
          return;
        }
        const l = await navigator.wakeLock.request('screen');
        if (cancelado) {
          l.release().catch(() => {});
          return;
        }
        lock = l;
        setAtivo(true);
        setExpirouPorInatividade(false);
        l.addEventListener('release', () => {
          if (lock === l) lock = null;
          setAtivo(false);
        });
      } catch {
        setAtivo(false);
      }
    };

    const aoInteragir = () => {
      const agora = Date.now();
      // Evita reiniciar mais de 1x por segundo durante rolagem contínua
      if (agora - ultimoReset < 1000) return;
      ultimoReset = agora;
      if (document.visibilityState === 'visible') {
        pedir();
      }
    };

    pedir();

    const onVis = () => {
      if (document.visibilityState === 'visible') {
        pedir();
      } else {
        window.clearTimeout(timerId);
        liberar();
      }
    };

    const eventos: (keyof WindowEventMap)[] = ['pointerdown', 'touchstart', 'scroll', 'keydown', 'wheel'];
    document.addEventListener('visibilitychange', onVis);
    for (const ev of eventos) {
      window.addEventListener(ev, aoInteragir, { passive: true, capture: true });
    }

    return () => {
      cancelado = true;
      window.clearTimeout(timerId);
      document.removeEventListener('visibilitychange', onVis);
      for (const ev of eventos) {
        window.removeEventListener(ev, aoInteragir, { capture: true });
      }
      liberar();
    };
  }, [enabled, suportado, timeoutMinutes]);

  return { ativo, suportado, expirouPorInatividade };
}
