import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

interface WordRevealTitleProps {
  as?: 'h1' | 'h2' | 'h3';
  text: string;
  id?: string;
  className?: string;
  stagger?: number;
}

export function WordRevealTitle({
  as = 'h2',
  text,
  id,
  className = '',
  stagger = 0.06,
}: WordRevealTitleProps) {
  const containerRef = useRef<HTMLHeadingElement>(null);
  const words = text.trim().split(/\s+/).filter(Boolean);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) return;

    const ctx = gsap.context(() => {
      const wordNodes = el.querySelectorAll<HTMLElement>('.word-reveal-item');
      if (wordNodes.length === 0) return;

      gsap.fromTo(
        wordNodes,
        {
          yPercent: 110,
          opacity: 0,
        },
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.55,
          stagger,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 98%',
            once: true,
          },
        }
      );
    }, containerRef);

    return () => ctx.revert();
  }, [text, stagger]);

  const Tag = as;

  return (
    <Tag
      ref={containerRef}
      id={id}
      aria-label={text}
      data-testid="gsap-word-title"
      className={className}
    >
      {words.map((word, index) => (
        <span
          key={`${word}-${index}`}
          className="inline-block overflow-hidden align-bottom mr-[0.26em] last:mr-0"
        >
          <span className="word-reveal-item inline-block will-change-transform">
            {word}
          </span>
        </span>
      ))}
    </Tag>
  );
}
