import { createFileRoute } from '@tanstack/react-router';
import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import {
  Check,
  ChevronDown,
  ChevronRight,
  FileCode,
  RotateCcw,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { useAuthStore } from '../../stores/useAuthStore';
import { useStudioStore } from '../../stores/useStudioStore';
import { DemographicsCategory } from '../../lib/api/types';
import {
  GarmentSlotManager,
} from '../../components/studio/GarmentSlotManager';
import {
  ModelCastingDrawer,
  CASTING_ROSTER,
} from '../../components/studio/ModelCastingDrawer';
import {
  StudioCanvasViewport,
  LookResult,
} from '../../components/studio/StudioCanvasViewport';
import {
  InspectorPanel,
  AI_ENGINES,
} from '../../components/studio/InspectorPanel';
import {
  APPAREL_ITEMS,
  MASTER_PRESETS,
} from '../../lib/apparel-taxonomy';
import {
  buildApparelSynthesisPrompt,
} from '../../lib/prompt-engine';

export const Route = createFileRoute('/app/photoshoot')({ component: Photoshoot });

export const POSES = [
  { id: 'standing-frontal', name: 'Frontal Editorial', framing: 'FULL_BODY', icon: '🧍' },
  { id: 'editorial-turn', name: '45° Sartorial Turn', framing: 'FULL_BODY', icon: '💃' },
  { id: 'walking-motion', name: 'Walking Stride', framing: 'FULL_BODY', icon: '🚶' },
  { id: 'bust-portrait', name: 'Chest / Bust Portrait', framing: 'UPPER_BODY', icon: '👤' },
  { id: 'drape-focus', name: 'Textile Macro Close-up', framing: 'CLOSE_UP', icon: '🔍' },
];

export const ENVIRONMENTS = [
  { id: 'daylight-studio', name: 'Milan Daylight Studio', desc: 'Soft directional diffused window daylight' },
  { id: 'haussmann-salon', name: 'Parisian Haussmann Salon', desc: 'Gilded molding, herringbone parquet flooring' },
  { id: 'minimal-concrete', name: 'Architectural Minimalist', desc: 'Brutalist concrete gallery with dramatic raking light' },
  { id: 'golden-hour-loft', name: 'SoHo Sunset Loft', desc: 'Warm amber sunlight, long cast shadows' },
  { id: 'shibuya-street', name: 'Tokyo Shibuya Neon', desc: 'Urban night reflections, moody cinematic tones' },
];

const INITIAL_LOOKS: LookResult[] = [
  {
    id: 'look-suit-01',
    category: "Men's Tailoring",
    sourceUrl: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=800&q=85',
    renderUrl: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=800&q=85',
    engine: 'Seedream 5.5',
    resolution: '4K',
    aspectRatio: '3:4',
  },
  {
    id: 'look-banarasi-02',
    category: 'Ethnic Saree',
    sourceUrl: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=85',
    renderUrl: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=800&q=85',
    engine: 'Google Gemini 2.1',
    resolution: '4K',
    aspectRatio: '3:4',
  },
  {
    id: 'look-streetwear-03',
    category: "Men's Streetwear",
    sourceUrl: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=800&q=85',
    renderUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=800&q=85',
    engine: 'GPT Image 2.5',
    resolution: '2K',
    aspectRatio: '3:4',
  },
  {
    id: 'look-dress-04',
    category: "Women's Western",
    sourceUrl: 'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&w=800&q=85',
    renderUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=85',
    engine: 'Fal.ai Flux Pro',
    resolution: '2K',
    aspectRatio: '3:4',
  },
  {
    id: 'look-kids-05',
    category: "Kids' Fashion",
    sourceUrl: 'https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?auto=format&fit=crop&w=800&q=85',
    renderUrl: 'https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?auto=format&fit=crop&w=800&q=85',
    engine: 'Seedream 5.5',
    resolution: '4K',
    aspectRatio: '3:4',
  },
];

export function Photoshoot() {
  const creditBalance = useAuthStore((s) => s.creditBalance);
  const updateCreditBalance = useAuthStore((s) => s.updateCreditBalance);

  // Studio Store bindings
  const demographic = useStudioStore((s) => s.demographic);
  const setDemographic = useStudioStore((s) => s.setDemographic);
  const clothingType = useStudioStore((s) => s.clothingType);
  const setClothingType = useStudioStore((s) => s.setClothingType);
  const selectedModelId = useStudioStore((s) => s.selectedModelId);
  const setSelectedModelId = useStudioStore((s) => s.setSelectedModelId);
  const selectedPoseId = useStudioStore((s) => s.selectedPoseId);
  const setSelectedPoseId = useStudioStore((s) => s.setSelectedPoseId);
  const selectedEngineId = useStudioStore((s) => s.selectedAiModelId);
  const setSelectedEngineId = useStudioStore((s) => s.setSelectedAiModelId);
  const resolution = useStudioStore((s) => s.resolution);
  const setResolution = useStudioStore((s) => s.setResolution);
  const aspectRatio = useStudioStore((s) => s.aspectRatio);
  const setAspectRatio = useStudioStore((s) => s.setAspectRatio);
  const prompt = useStudioStore((s) => s.artDirectionPrompt);
  const setPrompt = useStudioStore((s) => s.setArtDirectionPrompt);
  const garments = useStudioStore((s) => s.garments);
  const setGarmentSlot = useStudioStore((s) => s.setGarmentSlot);
  const removeGarmentSlot = useStudioStore((s) => s.removeGarmentSlot);
  const resetStudio = useStudioStore((s) => s.resetStudio);

  // Local state for UI
  const [mobilePanel, setMobilePanel] = useState<'garments' | 'canvas' | 'parameters'>('canvas');
  const [isCastingModalOpen, setIsCastingModalOpen] = useState(false);
  const [selectedEnvironment, setSelectedEnvironment] = useState('daylight-studio');
  const [selectedFraming, setSelectedFraming] = useState<'ALL' | 'FULL_BODY' | 'UPPER_BODY' | 'CLOSE_UP'>('ALL');
  const [isGenerating, setIsGenerating] = useState(false);
  const [showPromptInspector, setShowPromptInspector] = useState(false);

  // Viewport looks
  const [historyLooks, setHistoryLooks] = useState<LookResult[]>(INITIAL_LOOKS);
  const [activeLook, setActiveLook] = useState<LookResult>(INITIAL_LOOKS[0]);

  // Current selected model
  const activeModel = CASTING_ROSTER.find((m) => m.id === selectedModelId) || CASTING_ROSTER[0];

  // Current apparel definition
  const currentApparelDef = APPAREL_ITEMS[clothingType] || APPAREL_ITEMS.SAREE;

  // Sync default prompt on category change if empty or using default
  useEffect(() => {
    if (!prompt || prompt.length < 15) {
      setPrompt(currentApparelDef.defaultPrompt);
    }
  }, [clothingType, currentApparelDef, prompt, setPrompt]);

  // Sync model selection with demographic when demographic switches
  const handleDemographicSwitch = (newDemo: DemographicsCategory) => {
    setDemographic(newDemo);
    if (newDemo === 'MEN') {
      const maleModel = CASTING_ROSTER.find((m) => m.gender === 'MEN');
      if (maleModel) setSelectedModelId(maleModel.id);
    } else if (newDemo === 'KIDS') {
      const kidModel = CASTING_ROSTER.find((m) => m.gender.startsWith('KIDS'));
      if (kidModel) setSelectedModelId(kidModel.id);
    } else if (newDemo === 'WOMEN') {
      const femaleModel = CASTING_ROSTER.find((m) => m.gender === 'WOMEN');
      if (femaleModel) setSelectedModelId(femaleModel.id);
    }
  };

  // Required slots check for current clothing type
  const requiredSlots = currentApparelDef.slots.filter((s) => s.required);
  const hasUploadedRequiredGarment =
    requiredSlots.length > 0
      ? requiredSlots.every((s) => Boolean(garments[s.id]))
      : Object.keys(garments).length > 0;

  // Can submit if required garment is present or sample exists
  const canSubmit = hasUploadedRequiredGarment || Object.keys(garments).length > 0;

  // Compile the backend-preserved prompt
  const compiledBackendPrompt = buildApparelSynthesisPrompt({
    clothingType,
    model: activeModel,
    userPrompt: prompt,
    engineName: AI_ENGINES.find((e) => e.id === selectedEngineId)?.name || 'Seedream 5.5',
    resolution,
    aspectRatio,
    environmentName: ENVIRONMENTS.find((e) => e.id === selectedEnvironment)?.name,
    framing: selectedFraming === 'ALL' ? 'FULL_BODY' : selectedFraming,
    uploadedSlotIds: Object.keys(garments),
  });

  const handleGenerate = async () => {
    const costMap: Record<string, number> = { '1K': 1, '2K': 2, '4K': 4 };
    const cost = costMap[resolution] || 2;

    if (creditBalance < cost) {
      toast.error('Insufficient credits to run this photoshoot.');
      return;
    }

    setIsGenerating(true);
    const primaryGarmentUrl =
      Object.values(garments)[0] ||
      currentApparelDef.sampleGarment?.url ||
      MASTER_PRESETS[0].url;

    try {
      // Deduct credits optimistically
      const newBal = creditBalance - cost;
      updateCreditBalance(newBal);

      // Simulate edge multi-engine synthesis (3.5s)
      await new Promise((resolve) => setTimeout(resolve, 3500));

      const newLook: LookResult = {
        id: `look-${Date.now().toString().slice(-4)}`,
        category: currentApparelDef.displayName,
        sourceUrl: primaryGarmentUrl,
        renderUrl: activeModel.image, // synthesized render with active model persona
        engine: AI_ENGINES.find((e) => e.id === selectedEngineId)?.name || 'Seedream 5.5',
        resolution,
        aspectRatio,
      };

      setHistoryLooks((prev) => [newLook, ...prev]);
      setActiveLook(newLook);
      toast.success(`${currentApparelDef.displayName} successfully synthesized for ${activeModel.name}! (-${cost} Credits)`);
    } catch {
      toast.error('Failed to complete generation.');
    } finally {
      setIsGenerating(false);
    }
  };

  const filteredPoses = POSES.filter((p) => {
    if (selectedFraming === 'ALL') return true;
    return p.framing === selectedFraming;
  });

  return (
    <div className="photoshoot-studio-shell">
      {/* ========================================================= */}
      {/* TABLET & MOBILE VIEW SWITCHER (<= 1024px)                 */}
      {/* ========================================================= */}
      <div className="studio-mobile-tabs" role="tablist" aria-label="Studio workspace views">
        {(
          [
            { id: 'garments', label: 'Garments' },
            { id: 'canvas', label: 'Canvas' },
            { id: 'parameters', label: 'Parameters' },
          ] as const
        ).map((tab) => {
          const active = mobilePanel === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMobilePanel(tab.id)}
              style={{
                padding: '8px 10px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: active ? 600 : 500,
                border: active ? '1px solid var(--accent-gold)' : '1px solid var(--border-subtle)',
                background: active ? 'rgba(212, 175, 55, 0.16)' : 'var(--bg-elevated)',
                color: active ? 'var(--accent-gold-hover)' : 'var(--text-secondary)',
                cursor: 'pointer',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ========================================================= */}
      {/* LEFT RAIL: Garments, Casting, Poses & Environment         */}
      {/* ========================================================= */}
      <aside
        className={`studio-left-rail ${mobilePanel !== 'garments' ? 'studio-panel-hidden-mobile' : ''}`}
      >
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <span className="eyebrow" style={{ color: 'var(--accent-gold)' }}>MULTI-GENDER & APPAREL STUDIO</span>
            <h2 style={{ fontSize: '18px', margin: '2px 0 0', color: 'var(--text-primary)' }}>Creative Orchestration</h2>
          </div>
          <button
            type="button"
            onClick={resetStudio}
            style={{
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-strong)',
              color: 'var(--text-secondary)',
              padding: '5px 10px',
              borderRadius: '6px',
              fontSize: '11px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            <RotateCcw size={12} /> Reset
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '18px', display: 'flex', flexDirection: 'column', gap: '22px' }}>
          {/* Section 1: Garment Upload Slots */}
          <section>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '12px' }}>
              <span style={{ fontSize: '11px', background: 'var(--accent-gold)', color: '#08080a', width: '18px', height: '18px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>1</span>
              <strong style={{ fontSize: '13px', color: 'var(--text-primary)' }}>Apparel & Garment Input</strong>
            </div>

            <GarmentSlotManager
              clothingType={clothingType}
              onClothingTypeChange={setClothingType}
              demographic={demographic}
              onDemographicChange={handleDemographicSwitch}
              garments={garments}
              onGarmentUpload={(slotId, url) => setGarmentSlot(slotId, url)}
              onGarmentRemove={(slotId) => removeGarmentSlot(slotId)}
            />
          </section>

          {/* Section 2: Model Persona & Custom Avatar */}
          <section>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '11px', background: 'var(--accent-gold)', color: '#08080a', width: '18px', height: '18px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>2</span>
                <strong style={{ fontSize: '13px', color: 'var(--text-primary)' }}>AI Avatar ({activeModel.gender.replace('_', ' ')})</strong>
              </div>
              <button
                type="button"
                onClick={() => setIsCastingModalOpen(true)}
                style={{
                  fontSize: '11px',
                  color: 'var(--accent-gold-hover)',
                  fontWeight: 600,
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  textDecoration: 'underline',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '3px',
                }}
              >
                <Wand2 size={12} /> Customise / Change
              </button>
            </div>

            {/* Active Model Card */}
            <button
              type="button"
              onClick={() => setIsCastingModalOpen(true)}
              style={{
                width: '100%',
                textAlign: 'left',
                display: 'flex',
                gap: '12px',
                padding: '10px',
                borderRadius: '8px',
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
                cursor: 'pointer',
                alignItems: 'center',
              }}
            >
              <img
                src={activeModel.image}
                alt={activeModel.name}
                style={{ width: '52px', height: '66px', objectFit: 'cover', borderRadius: '4px' }}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong style={{ fontSize: '13px', display: 'block', color: 'var(--text-primary)' }}>{activeModel.name}</strong>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  {activeModel.gender.replace('_', ' ')} · {activeModel.ethnicity} · {activeModel.height}
                </span>
                <p style={{ margin: '4px 0 0', fontSize: '11px', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {activeModel.expression} · {activeModel.specialty}
                </p>
              </div>
              <ChevronRight size={16} color="var(--text-muted)" />
            </button>
          </section>

          {/* Section 3: Pose & Framing */}
          <section>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontSize: '11px', background: 'var(--accent-gold)', color: '#08080a', width: '18px', height: '18px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>3</span>
                <strong style={{ fontSize: '13px', color: 'var(--text-primary)' }}>Pose & Framing</strong>
              </div>
            </div>

            {/* Framing Filter Tabs */}
            <div style={{ display: 'flex', background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: '6px', padding: '2px', marginBottom: '10px' }}>
              {(['ALL', 'FULL_BODY', 'UPPER_BODY', 'CLOSE_UP'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setSelectedFraming(f)}
                  style={{
                    flex: 1,
                    fontSize: '10px',
                    padding: '5px 0',
                    borderRadius: '4px',
                    border: 'none',
                    background: selectedFraming === f ? 'rgba(212, 175, 55, 0.18)' : 'transparent',
                    color: selectedFraming === f ? 'var(--accent-gold-hover)' : 'var(--text-muted)',
                    fontWeight: selectedFraming === f ? 600 : 400,
                    cursor: 'pointer',
                  }}
                >
                  {f === 'ALL' ? 'All' : f === 'FULL_BODY' ? 'Full' : f === 'UPPER_BODY' ? 'Bust' : 'Macro'}
                </button>
              ))}
            </div>

            {/* Poses List */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              {filteredPoses.map((p) => {
                const isSelected = selectedPoseId === p.id || (!selectedPoseId && p.id === 'standing-frontal');
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPoseId(p.id)}
                    style={{
                      padding: '8px',
                      borderRadius: '6px',
                      border: isSelected ? '1px solid var(--accent-gold)' : '1px solid var(--border-subtle)',
                      background: isSelected ? 'rgba(212, 175, 55, 0.12)' : 'var(--bg-elevated)',
                      color: isSelected ? 'var(--accent-gold-hover)' : 'var(--text-secondary)',
                      textAlign: 'left',
                      cursor: 'pointer',
                      fontSize: '11px',
                      fontWeight: isSelected ? 600 : 400,
                    }}
                  >
                    <span style={{ fontSize: '14px', marginRight: '6px' }}>{p.icon}</span>
                    {p.name}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Section 4: Environment & Atmosphere */}
          <section>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '10px' }}>
              <span style={{ fontSize: '11px', background: 'var(--accent-gold)', color: '#08080a', width: '18px', height: '18px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>4</span>
              <strong style={{ fontSize: '13px', color: 'var(--text-primary)' }}>Studio Atmosphere</strong>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {ENVIRONMENTS.map((env) => {
                const isSelected = selectedEnvironment === env.id;
                return (
                  <button
                    key={env.id}
                    type="button"
                    onClick={() => setSelectedEnvironment(env.id)}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      padding: '8px 10px',
                      borderRadius: '6px',
                      border: isSelected ? '1px solid var(--accent-gold)' : '1px solid var(--border-subtle)',
                      background: isSelected ? 'rgba(212, 175, 55, 0.12)' : 'var(--bg-elevated)',
                      color: 'var(--text-primary)',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: '12px', color: isSelected ? 'var(--accent-gold-hover)' : 'var(--text-primary)' }}>{env.name}</strong>
                      {isSelected && <Check size={12} color="var(--accent-gold)" />}
                    </div>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginTop: '2px' }}>
                      {env.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Predefined Backend Prompt Inspector Accordion */}
          <section style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '16px' }}>
            <button
              type="button"
              onClick={() => setShowPromptInspector(!showPromptInspector)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: 'var(--bg-elevated)',
                border: '1px solid rgba(212, 175, 55, 0.35)',
                padding: '8px 12px',
                borderRadius: '6px',
                fontSize: '11px',
                fontWeight: 600,
                color: 'var(--accent-gold-hover)',
                cursor: 'pointer',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <FileCode size={13} /> View Compiled Backend Prompt
              </span>
              <ChevronDown
                size={13}
                style={{ transform: showPromptInspector ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}
              />
            </button>

            {showPromptInspector && (
              <div
                style={{
                  marginTop: '8px',
                  background: '#050507',
                  color: '#a7f3d0',
                  border: '1px solid var(--border-subtle)',
                  padding: '12px',
                  borderRadius: '6px',
                  fontSize: '10px',
                  fontFamily: 'monospace',
                  lineHeight: 1.4,
                  maxHeight: '180px',
                  overflowY: 'auto',
                  whiteSpace: 'pre-wrap',
                }}
              >
                {compiledBackendPrompt}
              </div>
            )}
          </section>
        </div>
      </aside>

      {/* ========================================================= */}
      {/* CENTER CANVAS: Zoom, Pan, Split-Slider & Filmstrip (flex-1) */}
      {/* ========================================================= */}
      <main
        className={`studio-canvas-main ${mobilePanel !== 'canvas' ? 'studio-panel-hidden-mobile' : ''}`}
      >
        <StudioCanvasViewport
          currentLook={activeLook}
          isGenerating={isGenerating}
          historyLooks={historyLooks}
          onSelectLook={setActiveLook}
        />
      </main>

      {/* ========================================================= */}
      {/* RIGHT RAIL: Multi-Engine Inspector & Synthesis Lock       */}
      {/* ========================================================= */}
      <InspectorPanel
        className={mobilePanel !== 'parameters' ? 'studio-panel-hidden-mobile' : ''}
        selectedEngineId={selectedEngineId}
        onSelectEngine={setSelectedEngineId}
        resolution={resolution}
        onSelectResolution={setResolution}
        aspectRatio={aspectRatio}
        onSelectAspectRatio={(ratio) => setAspectRatio(ratio as '9:16' | '1:1' | '4:5' | '3:4')}
        prompt={prompt}
        onPromptChange={setPrompt}
        creditBalance={creditBalance}
        isGenerating={isGenerating}
        canSubmit={canSubmit}
        onGenerate={handleGenerate}
      />

      {/* Sticky Mobile/Tablet Quick Generate Bar when viewing Canvas or Garments */}
      {mobilePanel !== 'parameters' && (
        <div
          className="lg:hidden sticky bottom-0 z-20 px-3 py-2.5 flex items-center justify-between gap-3"
          style={{
            background: 'rgba(14, 14, 19, 0.95)',
            backdropFilter: 'blur(12px)',
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            <strong style={{ color: 'var(--text-primary)' }}>{resolution}</strong> · {creditBalance} Cr avail.
          </div>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={!canSubmit || isGenerating || creditBalance < ({ '1K': 1, '2K': 2, '4K': 4 }[resolution] || 2)}
            style={{
              padding: '9px 16px',
              borderRadius: '999px',
              border: 'none',
              background: !canSubmit || isGenerating ? 'rgba(255,255,255,0.12)' : 'var(--accent-gold)',
              color: !canSubmit || isGenerating ? 'var(--text-muted)' : '#08080a',
              fontSize: '12px',
              fontWeight: 600,
              cursor: !canSubmit || isGenerating ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <Sparkles size={14} />
            <span>{isGenerating ? 'Synthesizing...' : 'Generate'}</span>
          </button>
        </div>
      )}

      {/* Multi-Gender Model Casting & Avatar Customizer Drawer */}
      <ModelCastingDrawer
        isOpen={isCastingModalOpen}
        onClose={() => setIsCastingModalOpen(false)}
        selectedModelId={selectedModelId}
        activeGender={
          demographic === 'MEN'
            ? 'MEN'
            : demographic === 'KIDS'
            ? 'KIDS_GIRLS'
            : 'WOMEN'
        }
        onSelectModel={(m) => {
          setSelectedModelId(m.id);
          toast.success(`Selected model avatar: ${m.name}`);
        }}
      />
    </div>
  );
}
