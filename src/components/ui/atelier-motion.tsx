import React, { useRef, useState } from 'react';
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
} from 'framer-motion';

/**
 * ScrollProgressBar
 * Hairline Champagne Gold scroll storytelling indicator (Skiper / Animmaster inspired).
 */
export const ScrollProgressBar: React.FC<{ className?: string }> = ({ className = '' }) => {
  const shouldReduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  if (shouldReduceMotion) return null;

  return (
    <motion.div
      aria-hidden="true"
      className={`fixed top-0 left-0 right-0 h-[2px] z-[60] origin-left bg-gradient-to-r from-[#09090b] via-[#b8860b] to-[#09090b] pointer-events-none ${className}`}
      style={{ scaleX }}
    />
  );
};

/**
 * SpotlightCard
 * Adapted from Vengeance UI Glow Border / Cursor Card (MIT License).
 * Renders a subtle Champagne Gold cursor-tracking radial spotlight & border gleam.
 */
interface SpotlightCardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  spotlightColor?: string;
}

export const SpotlightCard: React.FC<SpotlightCardProps> = ({
  children,
  className = '',
  onClick,
  spotlightColor = 'rgba(212, 175, 55, 0.16)',
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const [coords, setCoords] = useState({ x: 0, y: 0, active: false });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (shouldReduceMotion || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setCoords({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    });
  };

  return (
    <div
      ref={cardRef}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setCoords((prev) => ({ ...prev, active: false }))}
      className={`relative overflow-hidden transition-colors duration-300 ${className}`}
    >
      {!shouldReduceMotion && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-px transition-opacity duration-300 z-0"
          style={{
            opacity: coords.active ? 1 : 0,
            background: `radial-gradient(420px circle at ${coords.x}px ${coords.y}px, ${spotlightColor}, transparent 65%)`,
          }}
        />
      )}
      <div className="relative z-10 h-full flex flex-col">{children}</div>
    </div>
  );
};

/**
 * MagneticButton
 * Clean-room pointer-attracting wrapper for flagship CTAs (Animmaster / Vengeance inspired).
 */
interface MagneticButtonProps {
  children: React.ReactNode;
  className?: string;
  strength?: number;
}

export const MagneticButton: React.FC<MagneticButtonProps> = ({
  children,
  className = '',
  strength = 0.22,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (shouldReduceMotion || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    setOffset({
      x: (e.clientX - cx) * strength,
      y: (e.clientY - cy) * strength,
    });
  };

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={() => setOffset({ x: 0, y: 0 })}
      animate={shouldReduceMotion ? undefined : { x: offset.x, y: offset.y }}
      transition={{ type: 'spring', stiffness: 260, damping: 20, mass: 0.4 }}
      className={`inline-block ${className}`}
    >
      {children}
    </motion.div>
  );
};

/**
 * KineticText
 * Staggered editorial line reveal (Vengeance UI / Animmaster inspired).
 */
interface KineticTextProps {
  lines: Array<{ text: string; italic?: boolean }>;
  className?: string;
}

export const KineticText: React.FC<KineticTextProps> = ({ lines, className = '' }) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <span className={`inline-block ${className}`}>
      {lines.map((line, i) => (
        <span key={i} className="block overflow-hidden">
          <motion.span
            className="block"
            initial={shouldReduceMotion ? { opacity: 1 } : { y: '105%', opacity: 0 }}
            animate={{ y: '0%', opacity: 1 }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.72,
              delay: shouldReduceMotion ? 0 : 0.08 * i,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            {line.italic ? <em>{line.text}</em> : line.text}
          </motion.span>
        </span>
      ))}
    </span>
  );
};

/**
 * PerspectiveCarousel
 * Adapted from Skiper UI Perspective 3D Carousel (skiper47 pattern).
 * Renders a 3D depth coverflow stage with interactive center focus & flanking tilted slides.
 */
export interface PerspectiveSlide {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  image: string;
  meta: string;
}

interface PerspectiveCarouselProps {
  slides: PerspectiveSlide[];
  activeIndex: number;
  onSelectIndex: (index: number) => void;
  onInspectSlide?: (slide: PerspectiveSlide) => void;
}

export const PerspectiveCarousel: React.FC<PerspectiveCarouselProps> = ({
  slides,
  activeIndex,
  onSelectIndex,
  onInspectSlide,
}) => {
  const shouldReduceMotion = useReducedMotion();

  const count = slides.length;
  if (count === 0) return null;

  const prev = () => {
    onSelectIndex((activeIndex - 1 + count) % count);
  };

  const next = () => {
    onSelectIndex((activeIndex + 1) % count);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') prev();
    if (e.key === 'ArrowRight') next();
  };

  return (
    <div
      className="relative w-full py-6 select-none focus:outline-none"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      aria-label="3D Perspective Lookbook Carousel"
    >
      {/* 3D Perspective Stage */}
      <div
        className="relative h-[430px] sm:h-[480px] flex items-center justify-center overflow-hidden"
        style={{ perspective: '1250px' }}
      >
        {slides.map((slide, idx) => {
          // Circular shortest-path delta
          let delta = idx - activeIndex;
          if (delta > count / 2) delta -= count;
          if (delta < -count / 2) delta += count;

          const absDelta = Math.abs(delta);
          if (absDelta > 2) return null;

          const isCenter = delta === 0;
          const translateX = delta * 235;
          const translateZ = isCenter ? 0 : -140 * absDelta;
          const rotateY = shouldReduceMotion ? 0 : delta * -18;
          const scale = isCenter ? 1 : 0.84 - absDelta * 0.06;
          const opacity = isCenter ? 1 : Math.max(0.28, 0.72 - absDelta * 0.2);
          const zIndex = 30 - absDelta * 10;

          return (
            <motion.div
              key={slide.id}
              onClick={() => {
                if (isCenter) {
                  onInspectSlide?.(slide);
                } else {
                  onSelectIndex(idx);
                }
              }}
              animate={{
                x: translateX,
                z: translateZ,
                rotateY,
                scale,
                opacity,
              }}
              transition={{
                duration: shouldReduceMotion ? 0.05 : 0.45,
                ease: [0.22, 1, 0.36, 1],
              }}
              style={{
                zIndex,
                transformStyle: 'preserve-3d',
              }}
              className={`absolute w-[270px] sm:w-[320px] h-[400px] sm:h-[440px] rounded-2xl overflow-hidden cursor-pointer border transition-shadow ${
                isCenter
                  ? 'border-[#d4af37]/60 shadow-[0_24px_70px_rgba(0,0,0,0.85),0_0_30px_rgba(212,175,55,0.18)]'
                  : 'border-white/10 shadow-2xl'
              } bg-[#0e0e13]`}
            >
              <img
                src={slide.image}
                alt={slide.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#08080a] via-[#08080a]/25 to-transparent" />

              <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2">
                <span className="px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-md border border-[#d4af37]/40 text-[#e5c992] font-mono text-[9px] uppercase tracking-wider font-semibold">
                  {slide.tag}
                </span>
              </div>

              <div className="absolute bottom-4 left-4 right-4">
                <div className="text-[10px] font-mono text-[#d4af37] uppercase tracking-wider mb-1">
                  {slide.subtitle}
                </div>
                <h3 className="text-lg font-serif text-white leading-snug mb-1.5">
                  {slide.title}
                </h3>
                <div className="text-[11px] font-mono text-zinc-400">{slide.meta}</div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Controls Bar */}
      <div className="mt-4 flex items-center justify-center gap-4">
        <button
          type="button"
          onClick={prev}
          aria-label="Previous look"
          className="px-4 py-1.5 rounded-full bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-xs font-medium text-zinc-800 transition-colors"
        >
          ← Prev
        </button>

        <div className="flex items-center gap-1.5">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                onSelectIndex(idx);
              }}
              aria-label={`Select look ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all ${
                idx === activeIndex
                  ? 'w-6 bg-zinc-950'
                  : 'w-1.5 bg-zinc-300 hover:bg-zinc-500'
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={next}
          aria-label="Next look"
          className="px-4 py-1.5 rounded-full bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-xs font-medium text-zinc-800 transition-colors"
        >
          Next →
        </button>
      </div>
    </div>
  );
};

/**
 * FadeInView
 * Clean staggered scroll-triggered reveal (respects prefers-reduced-motion).
 */
export const FadeInView: React.FC<{
  children: React.ReactNode;
  className?: string;
  delay?: number;
}> = ({ children, className = '', delay = 0 }) => {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
};
