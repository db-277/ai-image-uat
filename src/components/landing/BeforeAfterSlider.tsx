import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Sparkles, SlidersHorizontal, Image as ImageIcon } from 'lucide-react';

interface BeforeAfterSliderProps {
  beforeImage: string;
  afterImage: string;
  beforeLabel?: string;
  afterLabel?: string;
  category?: string;
  aspectRatio?: string;
}

export function clampPosition(pos: number): number {
  return Math.max(0, Math.min(100, Math.round(pos * 10) / 10));
}

export const BeforeAfterSlider: React.FC<BeforeAfterSliderProps> = ({
  beforeImage,
  afterImage,
  beforeLabel = 'SOURCE FLAT-LAY',
  afterLabel = 'STUDIO RENDER · 4K',
  category = 'HAUTE COUTURE / SILK DRAPE',
  aspectRatio = '4/5',
}) => {
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMove = useCallback((clientX: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const rawPos = (x / rect.width) * 100;
    setSliderPosition(clampPosition(rawPos));
  }, []);

  const handleTouchMove = useCallback((e: TouchEvent) => {
    if (!isDragging) return;
    handleMove(e.touches[0].clientX);
  }, [isDragging, handleMove]);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging) return;
    handleMove(e.clientX);
  }, [isDragging, handleMove]);

  const handleEnd = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleEnd);
      window.addEventListener('touchmove', handleTouchMove);
      window.addEventListener('touchend', handleEnd);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleEnd);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleEnd);
    };
  }, [isDragging, handleMouseMove, handleTouchMove, handleEnd]);

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') {
      setSliderPosition((prev) => clampPosition(prev - 5));
    } else if (e.key === 'ArrowRight') {
      setSliderPosition((prev) => clampPosition(prev + 5));
    } else if (e.key === 'Home') {
      setSliderPosition(0);
    } else if (e.key === 'End') {
      setSliderPosition(100);
    }
  };

  return (
    <div className="w-full select-none">
      <div className="flex items-center justify-between mb-3 text-xs font-mono">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          <span className="text-slate-400 font-semibold uppercase">{category}</span>
        </div>
        <div className="text-[11px] text-slate-400">
          Hold & drag divider · or use <kbd className="px-1 py-0.5 rounded bg-white/10 text-slate-300">←</kbd> <kbd className="px-1 py-0.5 rounded bg-white/10 text-slate-300">→</kbd>
        </div>
      </div>

      <div
        ref={containerRef}
        role="slider"
        aria-valuenow={sliderPosition}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Garment compare slider"
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onMouseDown={(e) => {
          setIsDragging(true);
          handleMove(e.clientX);
        }}
        onTouchStart={(e) => {
          setIsDragging(true);
          handleMove(e.touches[0].clientX);
        }}
        style={{ aspectRatio }}
        className="relative w-full overflow-hidden rounded-2xl border border-white/15 bg-black cursor-ew-resize focus:outline-none focus:ring-2 focus:ring-emerald-400/50 shadow-2xl"
      >
        {/* Right Image: Studio Render (Underneath) */}
        <img
          src={afterImage}
          alt={afterLabel}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />

        {/* Right Label */}
        <div className="absolute top-4 right-4 z-10 px-3 py-1.5 rounded-full bg-black/70 backdrop-blur-md border border-white/15 text-[10px] font-mono font-semibold tracking-wider text-emerald-400 uppercase flex items-center gap-1.5">
          <Sparkles size={12} />
          {afterLabel}
        </div>

        {/* Left Image: Flat-lay (Clipped by slider position) */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ width: `${sliderPosition}%` }}
        >
          <img
            src={beforeImage}
            alt={beforeLabel}
            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
            style={{ width: containerRef.current?.offsetWidth || '100%', maxWidth: 'none' }}
          />

          {/* Left Label */}
          <div className="absolute top-4 left-4 z-10 px-3 py-1.5 rounded-full bg-black/70 backdrop-blur-md border border-white/15 text-[10px] font-mono font-semibold tracking-wider text-slate-300 uppercase flex items-center gap-1.5">
            <ImageIcon size={12} />
            {beforeLabel}
          </div>
        </div>

        {/* 2px Vertical Divider Line */}
        <div
          className="absolute top-0 bottom-0 w-[2px] bg-[#d4af37] z-20 shadow-[0_0_18px_rgba(212,175,55,0.8)] pointer-events-none"
          style={{ left: `${sliderPosition}%` }}
        >
          {/* Centered Circular Handle */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#121118] text-[#d4af37] shadow-[0_4px_20px_rgba(0,0,0,0.8)] border border-[#d4af37]/60 flex items-center justify-center pointer-events-none">
            <SlidersHorizontal size={13} className="rotate-90" />
          </div>
        </div>
      </div>
    </div>
  );
};
