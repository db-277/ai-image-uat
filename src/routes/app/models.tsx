import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  ArrowRight,
  Check,
  Filter,
  Info,
  Loader2,
  Plus,
  Search,
  Sparkles,
  UserCheck,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import {
  CASTING_ROSTER,
  ModelPersona,
  ModelGender,
} from '../../components/studio/ModelCastingDrawer';
import { useStudioStore } from '../../stores/useStudioStore';
import { useAuthStore } from '../../stores/useAuthStore';

export const Route = createFileRoute('/app/models')({ component: Models });

export function Models() {
  const navigate = useNavigate();
  const setSelectedModelId = useStudioStore((s) => s.setSelectedModelId);
  const setDemographic = useStudioStore((s) => s.setDemographic);
  const creditBalance = useAuthStore((s) => s.creditBalance);
  const updateCreditBalance = useAuthStore((s) => s.updateCreditBalance);

  const [roster, setRoster] = useState<ModelPersona[]>(CASTING_ROSTER);
  const [filterGender, setFilterGender] = useState<ModelGender | 'ALL'>('ALL');
  const [filterEthnicity, setFilterEthnicity] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Persona Customizer & Generator Modal state
  const [isGeneratorOpen, setIsGeneratorOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newGender, setNewGender] = useState<ModelGender>('WOMEN');
  const [newEthnicity, setNewEthnicity] = useState<ModelPersona['ethnicity']>('Indian');
  const [newAgeGroup, setNewAgeGroup] = useState<ModelPersona['ageGroup']>('Adult Editorial (26-35)');
  const [newBodyType, setNewBodyType] = useState<ModelPersona['bodyType']>('Slim Editorial');
  const [newSkinTone, setNewSkinTone] = useState('Warm Caramel');
  const [newSpecialty, setNewSpecialty] = useState('High-Fashion Suiting & Modern Couture');
  const [isGenerating, setIsGenerating] = useState(false);

  // Filter logic
  const filtered = roster.filter((m) => {
    if (filterGender !== 'ALL' && m.gender !== filterGender) return false;
    if (filterEthnicity !== 'ALL' && m.ethnicity !== filterEthnicity) return false;
    if (searchQuery && !m.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  const handleUseInStudio = (model: ModelPersona) => {
    setSelectedModelId(model.id);
    if (model.gender === 'MEN') {
      setDemographic('MEN');
    } else if (model.gender.startsWith('KIDS')) {
      setDemographic('KIDS');
    } else {
      setDemographic('WOMEN');
    }
    toast.success(`${model.name} (${model.gender.replace('_', ' ')}) selected for your studio photoshoot.`);
    navigate({ to: '/app/photoshoot' });
  };

  const handleCreatePersonaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      toast.error('Please enter a name for your persona.');
      return;
    }

    if (creditBalance < 1) {
      toast.error('Insufficient credits. Custom avatar synthesis requires 1 credit.');
      return;
    }

    setIsGenerating(true);
    try {
      updateCreditBalance(creditBalance - 1);

      await new Promise((resolve) => setTimeout(resolve, 2000));

      const created: ModelPersona = {
        id: `custom-avatar-${Date.now()}`,
        name: newName,
        gender: newGender,
        ethnicity: newEthnicity,
        ageGroup: newAgeGroup,
        height: newGender.startsWith('KIDS') ? "4'2\"" : newGender === 'MEN' ? "6'1\"" : "5'10\"",
        bodyType: newBodyType,
        hair: 'Custom Tailored Styling',
        skinTone: newSkinTone,
        expression: 'Direct Editorial Gaze',
        specialty: newSpecialty,
        image:
          newGender === 'MEN'
            ? 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=600&q=85'
            : newGender.startsWith('KIDS')
            ? 'https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?auto=format&fit=crop&w=600&q=85'
            : 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=85',
        isCustom: true,
      };

      setRoster([created, ...roster]);
      toast.success(`AI Model Avatar "${newName}" successfully synthesized (-1 Credit).`);
      setIsGeneratorOpen(false);
      setNewName('');
    } catch {
      toast.error('Failed to generate model persona.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="page-stack">
      {/* Studio Header */}
      <div className="studio-heading">
        <div>
          <div className="eyebrow">GLOBAL CASTING & IDENTITY SUITE</div>
          <h1>
            People in your <em>visual world.</em>
          </h1>
          <p>
            Customise models across all genders (Women, Men, Girls, Boys) with authentic drape physics,
            natural skin tones, and versatile styling.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            type="button"
            className="button button-dark"
            onClick={() => setIsGeneratorOpen(true)}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Plus size={15} /> Customise New Avatar
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          background: '#fff',
          padding: '14px 18px',
          borderRadius: '10px',
          border: '1px solid #ebe6df',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: '220px' }}>
          <Search size={15} color="#888" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search casting roster by name or specialty..."
            style={{ border: 'none', outline: 'none', fontSize: '13px', width: '100%' }}
          />
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          {/* Gender Filter */}
          <div style={{ display: 'flex', background: '#f5f2eb', borderRadius: '6px', padding: '2px' }}>
            {[
              { id: 'ALL', label: 'All Genders' },
              { id: 'WOMEN', label: "Women's" },
              { id: 'MEN', label: "Men's" },
              { id: 'KIDS_GIRLS', label: 'Girls' },
              { id: 'KIDS_BOYS', label: 'Boys' },
            ].map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setFilterGender(g.id as any)}
                style={{
                  fontSize: '11px',
                  padding: '5px 10px',
                  borderRadius: '4px',
                  border: 'none',
                  background: filterGender === g.id ? '#1b4d3e' : 'transparent',
                  color: filterGender === g.id ? '#fff' : '#444',
                  fontWeight: filterGender === g.id ? 600 : 400,
                  cursor: 'pointer',
                }}
              >
                {g.label}
              </button>
            ))}
          </div>

          {/* Ethnicity Filter */}
          <div style={{ display: 'flex', background: '#f5f2eb', borderRadius: '6px', padding: '2px' }}>
            {['ALL', 'Indian', 'Western', 'East Asian', 'African'].map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => setFilterEthnicity(e)}
                style={{
                  fontSize: '11px',
                  padding: '5px 10px',
                  borderRadius: '4px',
                  border: 'none',
                  background: filterEthnicity === e ? '#111' : 'transparent',
                  color: filterEthnicity === e ? '#fff' : '#444',
                  fontWeight: filterEthnicity === e ? 600 : 400,
                  cursor: 'pointer',
                }}
              >
                {e === 'ALL' ? 'All' : e}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Casting Cards Grid */}
      <div
        className="model-library-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
          gap: '20px',
        }}
      >
        {filtered.map((model) => (
          <article
            key={model.id}
            style={{
              background: '#fff',
              borderRadius: '10px',
              border: '1px solid #ebe6df',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
            }}
          >
            <div style={{ position: 'relative', paddingTop: '125%' }}>
              <img
                src={model.image}
                alt={model.name}
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
              />
              <span
                style={{
                  position: 'absolute',
                  top: '10px',
                  left: '10px',
                  background: 'rgba(0,0,0,0.7)',
                  color: '#fff',
                  fontSize: '10px',
                  fontWeight: 600,
                  padding: '3px 8px',
                  borderRadius: '4px',
                }}
              >
                {model.gender.replace('_', ' ')} · {model.ethnicity.toUpperCase()}
              </span>
            </div>

            <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between' }}>
              <div>
                <h3 style={{ margin: '0 0 4px', fontSize: '16px' }}>{model.name}</h3>
                <span style={{ fontSize: '12px', color: '#666', display: 'block', marginBottom: '8px' }}>
                  Height: {model.height} · Tone: {model.skinTone} · Build: {model.bodyType}
                </span>
                <p style={{ margin: '0 0 14px', fontSize: '11px', color: '#888', lineHeight: 1.4 }}>
                  {model.specialty}
                </p>
              </div>

              <button
                type="button"
                className="button button-outline button-full"
                onClick={() => handleUseInStudio(model)}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '12px' }}
              >
                Cast in Studio <ArrowRight size={13} />
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Customise / Generate AI Avatar Modal */}
      {isGeneratorOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.65)',
            backdropFilter: 'blur(5px)',
            zIndex: 200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
          onClick={() => setIsGeneratorOpen(false)}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: '14px',
              padding: '28px',
              maxWidth: '520px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 24px 60px rgba(0,0,0,0.25)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <span className="eyebrow" style={{ color: '#b58742' }}>NEURAL IDENTITY CUSTOMIZER</span>
                <h2 style={{ fontSize: '18px', margin: '4px 0 0' }}>Customise New AI Avatar</h2>
              </div>
              <button
                type="button"
                onClick={() => setIsGeneratorOpen(false)}
                style={{ background: '#f5f5f5', border: 'none', borderRadius: '50%', width: '30px', height: '30px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleCreatePersonaSubmit}>
              <label style={{ display: 'block', marginBottom: '12px', fontSize: '12px', fontWeight: 600 }}>
                Persona Name
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Kabir Vance"
                  required
                  style={{ width: '100%', height: '38px', borderRadius: '6px', border: '1px solid #d4cebe', padding: '0 10px', marginTop: '4px' }}
                />
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                <label style={{ fontSize: '12px', fontWeight: 600 }}>
                  Gender / Demographic
                  <select
                    value={newGender}
                    onChange={(e) => setNewGender(e.target.value as any)}
                    style={{ width: '100%', height: '38px', borderRadius: '6px', border: '1px solid #d4cebe', padding: '0 8px', marginTop: '4px' }}
                  >
                    <option value="WOMEN">Women's Fashion</option>
                    <option value="MEN">Men's Suiting & Casual</option>
                    <option value="KIDS_GIRLS">Girls (Youth)</option>
                    <option value="KIDS_BOYS">Boys (Youth)</option>
                    <option value="UNISEX">Unisex / Androgynous</option>
                  </select>
                </label>

                <label style={{ fontSize: '12px', fontWeight: 600 }}>
                  Heritage / Ethnicity
                  <select
                    value={newEthnicity}
                    onChange={(e) => setNewEthnicity(e.target.value as any)}
                    style={{ width: '100%', height: '38px', borderRadius: '6px', border: '1px solid #d4cebe', padding: '0 8px', marginTop: '4px' }}
                  >
                    <option value="Indian">Indian Subcontinent</option>
                    <option value="Western">Western / European</option>
                    <option value="East Asian">East Asian</option>
                    <option value="African">African Diaspora</option>
                    <option value="Middle Eastern">Middle Eastern</option>
                    <option value="Latino">Latino / Hispanic</option>
                  </select>
                </label>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                <label style={{ fontSize: '12px', fontWeight: 600 }}>
                  Age Group
                  <select
                    value={newAgeGroup}
                    onChange={(e) => setNewAgeGroup(e.target.value as any)}
                    style={{ width: '100%', height: '38px', borderRadius: '6px', border: '1px solid #d4cebe', padding: '0 8px', marginTop: '4px' }}
                  >
                    <option value="Kids (4-8)">Kids (4-8)</option>
                    <option value="Youth (9-14)">Youth (9-14)</option>
                    <option value="Young Adult (18-25)">Young Adult (18-25)</option>
                    <option value="Adult Editorial (26-35)">Adult Editorial (26-35)</option>
                    <option value="Mature Luxury (36-50)">Mature Luxury (36-50)</option>
                  </select>
                </label>

                <label style={{ fontSize: '12px', fontWeight: 600 }}>
                  Body Silhouette
                  <select
                    value={newBodyType}
                    onChange={(e) => setNewBodyType(e.target.value as any)}
                    style={{ width: '100%', height: '38px', borderRadius: '6px', border: '1px solid #d4cebe', padding: '0 8px', marginTop: '4px' }}
                  >
                    <option value="Slim Editorial">Slim Editorial</option>
                    <option value="Classic Tailored">Classic Tailored</option>
                    <option value="Athletic / Muscular">Athletic / Muscular</option>
                    <option value="Curvy / Plus Size">Curvy / Plus Size</option>
                    <option value="Petite">Petite</option>
                  </select>
                </label>
              </div>

              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600 }}>
                  Skin Tone Reference
                  <select
                    value={newSkinTone}
                    onChange={(e) => setNewSkinTone(e.target.value)}
                    style={{ width: '100%', height: '38px', borderRadius: '6px', border: '1px solid #d4cebe', padding: '0 8px', marginTop: '4px' }}
                  >
                    <option value="Fair Porcelain">Fair Porcelain (Cool)</option>
                    <option value="Warm Ivory">Warm Ivory (Neutral)</option>
                    <option value="Golden Honey">Golden Honey (Warm)</option>
                    <option value="Rich Olive">Rich Olive (Warm Olive)</option>
                    <option value="Warm Caramel">Warm Caramel (Deep Golden)</option>
                    <option value="Deep Mocha">Deep Mocha (Warm Espresso)</option>
                    <option value="Rich Ebony">Rich Ebony (Neutral Deep)</option>
                  </select>
                </label>
              </div>

              <label style={{ display: 'block', marginBottom: '16px', fontSize: '12px', fontWeight: 600 }}>
                Specialty Styling / Signature Apparel
                <input
                  type="text"
                  value={newSpecialty}
                  onChange={(e) => setNewSpecialty(e.target.value)}
                  placeholder="e.g. Savile Row Double-Breasted Suiting & Evening Wear"
                  style={{ width: '100%', height: '38px', borderRadius: '6px', border: '1px solid #d4cebe', padding: '0 10px', marginTop: '4px' }}
                />
              </label>

              <div style={{ background: '#fbf9f4', padding: '10px 12px', borderRadius: '6px', border: '1px solid #ede8de', marginBottom: '18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px' }}>
                <span style={{ color: '#666' }}>Synthesis Cost:</span>
                <strong style={{ color: '#b58742' }}>1 Creation Credit</strong>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  className="button button-outline"
                  style={{ flex: 1 }}
                  onClick={() => setIsGeneratorOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="button button-dark"
                  style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                  disabled={isGenerating}
                >
                  {isGenerating ? (
                    <>
                      <Loader2 size={15} className="animate-spin" /> Customising...
                    </>
                  ) : (
                    <>
                      <Sparkles size={14} color="#b58742" /> Customise & Save
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
