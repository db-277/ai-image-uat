import { useEffect } from 'react';
import { Check, Flame, Info, Loader2, Sparkles, Wand2, Zap } from 'lucide-react';

export interface AiEngineOption {
  id: string;
  name: string;
  badge: string;
  fidelityScore: number;
  description: string;
}

export const AI_ENGINES: AiEngineOption[] = [
  {
    id: 'seedream-5-5',
    name: 'Seedream 5.5',
    badge: 'FASHION SOTA',
    fidelityScore: 99.2,
    description: 'Sub-mm fabric texture, zari weave, silk sheen',
  },
  {
    id: 'gemini-2-1',
    name: 'Google Gemini 2.1',
    badge: 'DYNAMIC LIGHT',
    fidelityScore: 98.4,
    description: 'Multi-directional studio shadows & skin subsurface',
  },
  {
    id: 'gpt-image-2-5',
    name: 'GPT Image 2.5',
    badge: 'EDITORIAL',
    fidelityScore: 97.9,
    description: 'Complex editorial posing & structured tailoring',
  },
  {
    id: 'fal-flux-pro',
    name: 'Fal.ai Flux Pro',
    badge: 'FAST ITERATION',
    fidelityScore: 96.8,
    description: 'Rapid prototyping & swift colorway exploration',
  },
];

export const PROMPT_TAGS = [
  'Dramatic rim light',
  'Soft diffused sunlight',
  'Subtle wind in hair',
  'Editorial Vogue cover',
  'Crisp textile macro',
  'Minimalist concrete shadows',
];

interface InspectorPanelProps {
  selectedEngineId: string;
  onSelectEngine: (id: string) => void;
  resolution: '1K' | '2K' | '4K';
  onSelectResolution: (res: '1K' | '2K' | '4K') => void;
  aspectRatio: string;
  onSelectAspectRatio: (ratio: string) => void;
  prompt: string;
  onPromptChange: (prompt: string) => void;
  creditBalance: number;
  isGenerating: boolean;
  canSubmit: boolean;
  onGenerate: () => void;
}

export function InspectorPanel({
  selectedEngineId,
  onSelectEngine,
  resolution,
  onSelectResolution,
  aspectRatio,
  onSelectAspectRatio,
  prompt,
  onPromptChange,
  creditBalance,
  isGenerating,
  canSubmit,
  onGenerate,
}: InspectorPanelProps) {
  // Resolution credit cost calculation
  const resolutionCredits: Record<'1K' | '2K' | '4K', number> = {
    '1K': 1,
    '2K': 2,
    '4K': 4,
  };
  const estimatedCost = resolutionCredits[resolution] || 2;
  const hasSufficientCredits = creditBalance >= estimatedCost;

  // Keyboard shortcut: Cmd+Enter or Ctrl+Enter to generate
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        if (canSubmit && !isGenerating && hasSufficientCredits) {
          e.preventDefault();
          onGenerate();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canSubmit, isGenerating, hasSufficientCredits, onGenerate]);

  const addTag = (tag: string) => {
    if (prompt.includes(tag)) return;
    const separator = prompt.trim() ? ', ' : '';
    onPromptChange(prompt.trim() + separator + tag);
  };

  return (
    <div
      className="studio-inspector-panel"
      style={{
        width: '360px',
        borderLeft: '1px solid #ebe6df',
        background: '#fff',
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
      }}
    >
      <div style={{ flex: 1, overflowY: 'auto', padding: '20px' }}>
        {/* Header */}
        <div style={{ marginBottom: '16px' }}>
          <span className="eyebrow" style={{ color: '#b58742' }}>RENDER PARAMETERS</span>
          <h3 style={{ fontSize: '18px', margin: '4px 0 0' }}>AI Synthesis Engine</h3>
        </div>

        {/* Engine Selector */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px' }}>
          {AI_ENGINES.map((engine) => {
            const isSelected = selectedEngineId === engine.id;
            return (
              <div
                key={engine.id}
                onClick={() => onSelectEngine(engine.id)}
                style={{
                  border: isSelected ? '2px solid #1b4d3e' : '1px solid #e2ddd4',
                  background: isSelected ? '#f7faf8' : '#fff',
                  borderRadius: '8px',
                  padding: '10px 12px',
                  cursor: 'pointer',
                  transition: 'border-color 0.15s ease',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <strong style={{ fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {engine.name}
                  </strong>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: '10px', background: '#eadecb', padding: '2px 6px', borderRadius: '4px', fontWeight: 600 }}>
                      {engine.badge}
                    </span>
                    {isSelected && <Check size={14} color="#1b4d3e" />}
                  </div>
                </div>
                <p style={{ margin: 0, fontSize: '11px', color: '#666', lineHeight: 1.3 }}>
                  {engine.description}
                </p>
              </div>
            );
          })}
        </div>

        {/* Resolution / Quality Tier */}
        <div style={{ marginBottom: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#333' }}>OUTPUT RESOLUTION</span>
            <span style={{ fontSize: '11px', color: '#b58742', fontWeight: 600 }}>{estimatedCost} Credit(s)</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
            {(['1K', '2K', '4K'] as const).map((res) => {
              const isSelected = resolution === res;
              return (
                <button
                  key={res}
                  type="button"
                  onClick={() => onSelectResolution(res)}
                  style={{
                    padding: '8px 4px',
                    borderRadius: '6px',
                    border: isSelected ? '2px solid #1b4d3e' : '1px solid #d4cebe',
                    background: isSelected ? '#1b4d3e' : '#fff',
                    color: isSelected ? '#fff' : '#111',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '2px',
                  }}
                >
                  <span>{res}</span>
                  <small style={{ fontSize: '10px', opacity: 0.8 }}>
                    {res === '1K' ? '1 Cr' : res === '2K' ? '2 Cr' : '4 Cr'}
                  </small>
                </button>
              );
            })}
          </div>
        </div>

        {/* Aspect Ratio */}
        <div style={{ marginBottom: '20px' }}>
          <span style={{ fontSize: '12px', fontWeight: 600, color: '#333', display: 'block', marginBottom: '8px' }}>
            ASPECT RATIO
          </span>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
            {['3:4', '1:1', '9:16'].map((r) => {
              const isSelected = aspectRatio === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => onSelectAspectRatio(r)}
                  style={{
                    padding: '8px 4px',
                    borderRadius: '6px',
                    border: isSelected ? '2px solid #1b4d3e' : '1px solid #d4cebe',
                    background: isSelected ? '#f7faf8' : '#fff',
                    color: isSelected ? '#1b4d3e' : '#333',
                    fontSize: '12px',
                    fontWeight: isSelected ? 600 : 500,
                    cursor: 'pointer',
                  }}
                >
                  {r}
                </button>
              );
            })}
          </div>
        </div>

        {/* Art Direction Prompt */}
        <div style={{ marginBottom: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#333' }}>ART DIRECTION PROMPT</span>
            <span style={{ fontSize: '10px', color: '#888' }}>{prompt.length}/300</span>
          </div>
          <textarea
            value={prompt}
            onChange={(e) => onPromptChange(e.target.value)}
            rows={3}
            placeholder="Direct lighting, fabric movement, atmosphere..."
            style={{
              width: '100%',
              borderRadius: '6px',
              border: '1px solid #d4cebe',
              padding: '8px 10px',
              fontSize: '12px',
              lineHeight: 1.4,
              resize: 'vertical',
            }}
          />

          {/* Prompt Chips */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginTop: '8px' }}>
            {PROMPT_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => addTag(tag)}
                style={{
                  fontSize: '10px',
                  padding: '3px 8px',
                  borderRadius: '999px',
                  border: '1px solid #e0d8ca',
                  background: '#fcfaf6',
                  color: '#555',
                  cursor: 'pointer',
                }}
              >
                + {tag}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Sticky Action Footer */}
      <div
        style={{
          padding: '16px 20px',
          borderTop: '1px solid #ebe6df',
          background: '#faf8f5',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px' }}>
          <span style={{ color: '#666' }}>
            Cost: <strong style={{ color: '#b58742' }}>{estimatedCost} Cr</strong>
          </span>
          <span style={{ color: '#666' }}>
            Balance: <strong style={{ color: hasSufficientCredits ? '#1b4d3e' : '#d9383a' }}>{creditBalance} Cr</strong>
          </span>
        </div>

        {!hasSufficientCredits && (
          <div style={{ fontSize: '11px', color: '#d9383a', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <Info size={12} /> Insufficient credits. Please top up your wallet.
          </div>
        )}

        <button
          type="button"
          onClick={onGenerate}
          disabled={!canSubmit || isGenerating || !hasSufficientCredits}
          style={{
            height: '44px',
            borderRadius: '6px',
            border: 'none',
            background: !canSubmit || isGenerating || !hasSufficientCredits ? '#a8a299' : '#111111',
            color: '#fff',
            fontSize: '13px',
            fontWeight: 600,
            cursor: !canSubmit || isGenerating || !hasSufficientCredits ? 'not-allowed' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            transition: 'background 0.15s ease',
          }}
        >
          {isGenerating ? (
            <>
              <Loader2 size={16} className="animate-spin" /> Synthesizing...
            </>
          ) : (
            <>
              <Sparkles size={15} color="#b58742" /> Generate Photoshoot · ⌘↵
            </>
          )}
        </button>
      </div>
    </div>
  );
}
