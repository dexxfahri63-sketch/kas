import { useCallback, useEffect, useRef } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

interface UseLenisScrollOptions {
  refreshKey?: string | boolean;
  resetKey?: string;
  locked?: boolean;
}

export function useLenisScroll(options?: UseLenisScrollOptions | string | boolean) {
  const normalized: UseLenisScrollOptions =
    typeof options === 'object' && options !== null ? options : { refreshKey: options };
  const { refreshKey, resetKey, locked = false } = normalized;

  const lenisRef = useRef<Lenis | null>(null);
  const lockedRef = useRef(locked);
  lockedRef.current = locked;
  const previousResetKeyRef = useRef<string | undefined>(resetKey);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      ScrollTrigger.refresh();
      return;
    }

    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.5,
    });

    lenisRef.current = lenis;
    if (lockedRef.current) {
      lenis.stop();
    }

    const handleScroll = () => {
      ScrollTrigger.update();
    };
    lenis.on('scroll', handleScroll);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.off('scroll', handleScroll);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Pause Lenis and lock underlying document scroll when full-screen overlays/modals are open
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const lenis = lenisRef.current;

    if (locked) {
      lenis?.stop();
      const prevHtmlOverflow = document.documentElement.style.overflow;
      const prevBodyOverflow = document.body.style.overflow;
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';

      return () => {
        document.documentElement.style.overflow = prevHtmlOverflow;
        document.body.style.overflow = prevBodyOverflow;
        if (lenisRef.current) {
          lenisRef.current.start();
          lenisRef.current.resize();
        }
      };
    }

    lenis?.start();
    lenis?.resize();
    return undefined;
  }, [locked]);

  // Reset scroll position to top and recalculate Lenis height when switching routes/portals
  useEffect(() => {
    if (resetKey === undefined || previousResetKeyRef.current === resetKey) {
      return;
    }
    previousResetKeyRef.current = resetKey;

    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true, force: true });
      lenisRef.current.resize();
    }

    const rafId = window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      lenisRef.current?.scrollTo(0, { immediate: true, force: true });
      lenisRef.current?.resize();
      ScrollTrigger.refresh();
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [resetKey]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      lenisRef.current?.resize();
      ScrollTrigger.refresh();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [refreshKey]);

  const scrollToTopImmediate = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0, { immediate: true, force: true });
      lenisRef.current.resize();
    }
  }, []);

  const scrollToTarget = useCallback((target: string | number) => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, { offset: -76 });
      return;
    }
    if (typeof target === 'string') {
      const el = document.querySelector(target);
      el?.scrollIntoView({ behavior: 'auto' });
    } else {
      window.scrollTo(0, target);
    }
  }, []);

  return { scrollToTarget, scrollToTopImmediate };
}
