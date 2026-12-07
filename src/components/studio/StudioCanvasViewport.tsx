import { useState, useRef, useEffect } from 'react';
import {
  Columns,
  Download,
  Eye,
  RotateCcw,
  Sliders,
  SplitSquareVertical,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';

export interface LookResult {
  id: string;
  sourceUrl: string;
  renderUrl: string;
  category: string;
  engine: string;
  resolution: string;
  aspectRatio: string;
}

interface StudioCanvasViewportProps {
  currentLook: LookResult;
  isGenerating: boolean;
  historyLooks: LookResult[];
  onSelectLook: (look: LookResult) => void;
}

export function StudioCanvasViewport({
  currentLook,
  isGenerating,
  historyLooks,
  onSelectLook,
}: StudioCanvasViewportProps) {
  const [viewMode, setViewMode] = useState<'COMPARE' | 'SINGLE' | 'SIDE_BY_SIDE'>('COMPARE');
  const [sliderPos, setSliderPos] = useState(50);
  const [isDraggingSlider, setIsDraggingSlider] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);

  // Timer for generation state
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isGenerating) {
      setElapsedSeconds(0);
      interval = setInterval(() => {
        setElapsedSeconds((s) => s + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isGenerating]);

  // Drag logic for split comparison slider
  const handleSliderMove = (clientX: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const percentage = Math.max(5, Math.min(95, (x / rect.width) * 100));
    setSliderPos(percentage);
  };

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (isDraggingSlider) handleSliderMove(e.clientX);
    };
    const onMouseUp = () => setIsDraggingSlider(false);

    if (isDraggingSlider) {
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [isDraggingSlider]);

  const generationStages = [
    'Segmenting garment boundary & fabric weave...',
    'Rigging 3D volumetric drape on chosen model...',
    'Resolving studio lighting, rim highlights & shadows...',
    'Finalizing 4K multi-engine neural upscale...',
  ];
  const currentStageIndex = Math.min(
    generationStages.length - 1,
    Math.floor(elapsedSeconds / 3.5)
  );

  return (
    <div
      className="studio-canvas-root"
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: '#0d0d0d',
        position: 'relative',
        userSelect: 'none',
        overflow: 'hidden',
      }}
    >
      {/* Top Controls Bar */}
      <div
        className="canvas-top-bar"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '8px',
          padding: '10px 14px',
          background: 'rgba(14, 14, 19, 0.9)',
          backdropFilter: 'blur(8px)',
          borderBottom: '1px solid var(--border-subtle)',
          zIndex: 10,
        }}
      >
        {/* View Mode Switcher */}
        <div style={{ display: 'flex', flexWrap: 'wrap', background: 'rgba(255,255,255,0.06)', borderRadius: '6px', padding: '3px', gap: '2px' }}>
          <button
            type="button"
            onClick={() => setViewMode('COMPARE')}
            style={{
              padding: '4px 9px',
              fontSize: '11px',
              fontWeight: viewMode === 'COMPARE' ? 600 : 400,
              background: viewMode === 'COMPARE' ? 'var(--accent-gold)' : 'transparent',
              color: viewMode === 'COMPARE' ? '#08080a' : 'var(--text-secondary)',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              whiteSpace: 'nowrap',
            }}
          >
            <SplitSquareVertical size={13} /> Split Compare
          </button>
          <button
            type="button"
            onClick={() => setViewMode('SINGLE')}
            style={{
              padding: '4px 9px',
              fontSize: '11px',
              fontWeight: viewMode === 'SINGLE' ? 600 : 400,
              background: viewMode === 'SINGLE' ? 'var(--accent-gold)' : 'transparent',
              color: viewMode === 'SINGLE' ? '#08080a' : 'var(--text-secondary)',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              whiteSpace: 'nowrap',
            }}
          >
            <Eye size={13} /> Model Render
          </button>
          <button
            type="button"
            onClick={() => setViewMode('SIDE_BY_SIDE')}
            style={{
              padding: '4px 9px',
              fontSize: '11px',
              fontWeight: viewMode === 'SIDE_BY_SIDE' ? 600 : 400,
              background: viewMode === 'SIDE_BY_SIDE' ? 'var(--accent-gold)' : 'transparent',
              color: viewMode === 'SIDE_BY_SIDE' ? '#08080a' : 'var(--text-secondary)',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              whiteSpace: 'nowrap',
            }}
          >
            <Columns size={13} /> Side-by-Side
          </button>
        </div>

        {/* Look Meta Badge */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', fontSize: '11px' }}>
          <span>{currentLook.category}</span>
          <span>•</span>
          <span style={{ color: 'var(--accent-gold-hover)' }}>{currentLook.engine}</span>
          <span>•</span>
          <span style={{ background: 'rgba(255,255,255,0.1)', padding: '2px 6px', borderRadius: '4px', color: '#fff', fontSize: '10px' }}>
            {currentLook.resolution}
          </span>
        </div>

        {/* Action Link: Download */}
        <div style={{ display: 'flex', gap: '8px' }}>
          <a
            href={currentLook.renderUrl}
            download={`atelier-${currentLook.id}.jpg`}
            style={{
              background: 'rgba(255,255,255,0.1)',
              color: '#fff',
              border: '1px solid var(--border-subtle)',
              padding: '6px 12px',
              borderRadius: '6px',
              fontSize: '11px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              textDecoration: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            <Download size={13} /> Export 4K
          </a>
        </div>
      </div>

      {/* Main Viewport Content */}
      <div
        ref={containerRef}
        style={{
          flex: 1,
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          padding: '16px',
        }}
      >
        <TransformWrapper
          initialScale={1}
          minScale={0.5}
          maxScale={4}
          centerOnInit
          wheel={{ step: 0.1 }}
        >
          {({ zoomIn, zoomOut, resetTransform }) => (
            <>
              {/* Floating Zoom Controls */}
              <div
                style={{
                  position: 'absolute',
                  top: '24px',
                  right: '24px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                  zIndex: 20,
                  background: 'rgba(15,15,15,0.75)',
                  backdropFilter: 'blur(6px)',
                  padding: '6px',
                  borderRadius: '8px',
                  border: '1px solid rgba(255,255,255,0.1)',
                }}
              >
                <button
                  type="button"
                  onClick={() => zoomIn()}
                  style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer', padding: '6px' }}
                  title="Zoom In"
                >
                  <ZoomIn size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => zoomOut()}
                  style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer', padding: '6px' }}
                  title="Zoom Out"
                >
                  <ZoomOut size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => resetTransform()}
                  style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer', padding: '6px' }}
                  title="Reset View"
                >
                  <RotateCcw size={15} />
                </button>
              </div>

              <TransformComponent
                wrapperStyle={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                contentStyle={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                {viewMode === 'COMPARE' && (
                  <div
                    style={{
                      position: 'relative',
                      width: 'min(400px, 84vw)',
                      aspectRatio: '3 / 4',
                      borderRadius: '10px',
                      overflow: 'hidden',
                      border: '1px solid var(--border-subtle)',
                      boxShadow: '0 24px 60px rgba(0,0,0,0.8)',
                    }}
                  >
                    {/* Rendered Image (Base) */}
                    <img
                      src={currentLook.renderUrl}
                      alt="AI Rendered Photoshoot"
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />

                    {/* Source Flat-lay (Clipped on top) */}
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        width: `${sliderPos}%`,
                        overflow: 'hidden',
                        borderRight: '2px solid var(--accent-gold)',
                      }}
                    >
                      <img
                        src={currentLook.sourceUrl}
                        alt="Source Flat-lay"
                        style={{
                          width: 'min(400px, 84vw)',
                          aspectRatio: '3 / 4',
                          maxWidth: 'none',
                          objectFit: 'cover',
                          display: 'block',
                        }}
                      />
                      <span
                        style={{
                          position: 'absolute',
                          top: '12px',
                          left: '12px',
                          background: 'rgba(0,0,0,0.75)',
                          color: '#fff',
                          fontSize: '10px',
                          fontWeight: 600,
                          padding: '3px 8px',
                          borderRadius: '4px',
                          letterSpacing: '0.05em',
                        }}
                      >
                        SOURCE FLAT-LAY
                      </span>
                    </div>

                    <span
                      style={{
                        position: 'absolute',
                        top: '12px',
                        right: '12px',
                        background: 'rgba(8, 8, 10, 0.85)',
                        border: '1px solid rgba(212, 175, 55, 0.45)',
                        color: 'var(--accent-gold-hover)',
                        fontSize: '10px',
                        fontWeight: 600,
                        padding: '3px 8px',
                        borderRadius: '4px',
                        letterSpacing: '0.05em',
                      }}
                    >
                      ATELIER SYNTHESIS
                    </span>

                    {/* Draggable Divider Handle */}
                    <div
                      onMouseDown={() => setIsDraggingSlider(true)}
                      style={{
                        position: 'absolute',
                        top: '50%',
                        left: `${sliderPos}%`,
                        transform: 'translate(-50%, -50%)',
                        width: '32px',
                        height: '32px',
                        borderRadius: '50%',
                        background: '#14141c',
                        border: '1px solid var(--accent-gold)',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.6)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'ew-resize',
                        zIndex: 10,
                      }}
                    >
                      <Sliders size={14} color="#d4af37" />
                    </div>
                  </div>
                )}

                {viewMode === 'SINGLE' && (
                  <div
                    style={{
                      width: 'min(400px, 84vw)',
                      aspectRatio: '3 / 4',
                      borderRadius: '10px',
                      overflow: 'hidden',
                      border: '1px solid var(--border-subtle)',
                      boxShadow: '0 24px 60px rgba(0,0,0,0.8)',
                      position: 'relative',
                    }}
                  >
                    <img
                      src={currentLook.renderUrl}
                      alt="AI Rendered Photoshoot"
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                    <span
                      style={{
                        position: 'absolute',
                        bottom: '14px',
                        left: '14px',
                        background: 'rgba(0,0,0,0.75)',
                        color: '#fff',
                        fontSize: '11px',
                        padding: '4px 10px',
                        borderRadius: '4px',
                      }}
                    >
                      {currentLook.engine} · {currentLook.resolution}
                    </span>
                  </div>
                )}

                {viewMode === 'SIDE_BY_SIDE' && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '16px', alignItems: 'center' }}>
                    <div
                      style={{
                        width: 'min(290px, 42vw)',
                        aspectRatio: '3 / 4',
                        borderRadius: '8px',
                        overflow: 'hidden',
                        boxShadow: '0 16px 40px rgba(0,0,0,0.6)',
                        position: 'relative',
                      }}
                    >
                      <img
                        src={currentLook.sourceUrl}
                        alt="Source Flat-lay"
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                      <span style={{ position: 'absolute', top: '10px', left: '10px', background: 'rgba(0,0,0,0.75)', color: '#fff', fontSize: '10px', padding: '3px 8px', borderRadius: '4px' }}>
                        SOURCE GARMENT
                      </span>
                    </div>

                    <div
                      style={{
                        width: 'min(290px, 42vw)',
                        aspectRatio: '3 / 4',
                        borderRadius: '8px',
                        overflow: 'hidden',
                        boxShadow: '0 16px 40px rgba(0,0,0,0.6)',
                        position: 'relative',
                      }}
                    >
                      <img
                        src={currentLook.renderUrl}
                        alt="AI Rendered"
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                      <span style={{ position: 'absolute', top: '10px', right: '10px', background: 'rgba(8,8,10,0.85)', border: '1px solid rgba(212,175,55,0.45)', color: 'var(--accent-gold-hover)', fontSize: '10px', padding: '3px 8px', borderRadius: '4px' }}>
                        ATELIER RENDER
                      </span>
                    </div>
                  </div>
                )}
              </TransformComponent>
            </>
          )}
        </TransformWrapper>

        {/* Generation in Progress Overlay */}
        {isGenerating && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(10,10,10,0.85)',
              backdropFilter: 'blur(8px)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 30,
              color: '#fff',
              textAlign: 'center',
              padding: '20px',
            }}
          >
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                border: '3px solid rgba(255,255,255,0.15)',
                borderTopColor: '#b58742',
                animation: 'spin 1s linear infinite',
                marginBottom: '20px',
              }}
            />
            <span style={{ fontSize: '11px', letterSpacing: '0.12em', color: '#b58742', textTransform: 'uppercase', fontWeight: 600 }}>
              EDGE SYNTHESIS PIPELINE ACTIVE
            </span>
            <h3 style={{ fontSize: '22px', margin: '8px 0 6px', fontWeight: 500 }}>
              Rendering Photoshoot
            </h3>
            <p style={{ fontSize: '13px', color: '#aaa', margin: '0 0 16px', maxWidth: '360px' }}>
              {generationStages[currentStageIndex]}
            </p>

            <div style={{ background: 'rgba(255,255,255,0.08)', padding: '6px 14px', borderRadius: '999px', fontSize: '12px', fontWeight: 600, color: '#e0dad0' }}>
              Elapsed: 00:{elapsedSeconds < 10 ? `0${elapsedSeconds}` : elapsedSeconds}s
            </div>
          </div>
        )}
      </div>

      {/* Bottom Filmstrip Drawer */}
      <div
        className="canvas-filmstrip"
        style={{
          height: '84px',
          background: 'rgba(18,18,18,0.95)',
          borderTop: '1px solid rgba(255,255,255,0.08)',
          display: 'flex',
          alignItems: 'center',
          padding: '0 16px',
          gap: '12px',
          overflowX: 'auto',
          zIndex: 10,
        }}
      >
        <span style={{ fontSize: '10px', color: '#666', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', whiteSpace: 'nowrap' }}>
          SESSION FILMSTRIP
        </span>

        {historyLooks.map((look) => {
          const isSelected = look.id === currentLook.id;
          return (
            <button
              key={look.id}
              type="button"
              onClick={() => onSelectLook(look)}
              style={{
                width: '46px',
                height: '62px',
                borderRadius: '4px',
                overflow: 'hidden',
                border: isSelected ? '2px solid #b58742' : '1px solid rgba(255,255,255,0.15)',
                padding: 0,
                background: 'transparent',
                cursor: 'pointer',
                flexShrink: 0,
                opacity: isSelected ? 1 : 0.65,
                transition: 'opacity 0.15s ease',
              }}
            >
              <img
                src={look.renderUrl}
                alt={look.id}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
