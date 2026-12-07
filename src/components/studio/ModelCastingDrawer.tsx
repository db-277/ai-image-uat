import { useState } from 'react';
import {
  Check,
  Loader2,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';

export type ModelGender = 'WOMEN' | 'MEN' | 'KIDS_GIRLS' | 'KIDS_BOYS' | 'UNISEX';

export interface ModelPersona {
  id: string;
  name: string;
  gender: ModelGender;
  ethnicity: 'Indian' | 'Western' | 'East Asian' | 'African' | 'Middle Eastern' | 'Latino';
  ageGroup: 'Kids (4-8)' | 'Youth (9-14)' | 'Young Adult (18-25)' | 'Adult Editorial (26-35)' | 'Mature Luxury (36-50)';
  height: string;
  bodyType: 'Petite' | 'Slim Editorial' | 'Athletic / Muscular' | 'Curvy / Plus Size' | 'Classic Tailored';
  hair: string;
  skinTone: string;
  expression: string;
  specialty: string;
  image: string;
  isCustom?: boolean;
}

export const CASTING_ROSTER: ModelPersona[] = [
  // ==========================================
  // WOMEN'S CASTING ROSTER
  // ==========================================
  {
    id: 'priya-sharma',
    name: 'Priya Sharma',
    gender: 'WOMEN',
    ethnicity: 'Indian',
    ageGroup: 'Adult Editorial (26-35)',
    height: "5'9\"",
    bodyType: 'Slim Editorial',
    hair: 'Deep Espresso Wave',
    skinTone: 'Warm Caramel',
    expression: 'Regal Stoic Gaze',
    specialty: 'Banarasi, Kanjeevaram & Bridal Drape',
    image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=600&q=85',
  },
  {
    id: 'ananya-roy',
    name: 'Ananya Roy',
    gender: 'WOMEN',
    ethnicity: 'Indian',
    ageGroup: 'Young Adult (18-25)',
    height: "5'10\"",
    bodyType: 'Slim Editorial',
    hair: 'Sleek Obsidian',
    skinTone: 'Rich Olive',
    expression: 'Direct Editorial Eye Contact',
    specialty: 'Contemporary Lehenga & Fusion Editorial',
    image: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=600&q=85',
  },
  {
    id: 'kiara-sen',
    name: 'Kiara Sen',
    gender: 'WOMEN',
    ethnicity: 'Indian',
    ageGroup: 'Adult Editorial (26-35)',
    height: "5'8\"",
    bodyType: 'Curvy / Plus Size',
    hair: 'Soft Textured Curls',
    skinTone: 'Golden Honey',
    expression: 'Warm Gentle Smile',
    specialty: 'Daily Kurti, Chanderi & Casual Silk',
    image: 'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&w=600&q=85',
  },
  {
    id: 'chloe-dubois',
    name: 'Chloé Dubois',
    gender: 'WOMEN',
    ethnicity: 'Western',
    ageGroup: 'Adult Editorial (26-35)',
    height: "5'11\"",
    bodyType: 'Slim Editorial',
    hair: 'Honey Blonde Bob',
    skinTone: 'Fair Porcelain',
    expression: 'High Fashion Pout',
    specialty: 'Parisian Haute Couture & Slip Dresses',
    image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=85',
  },
  {
    id: 'sofia-rossi',
    name: 'Sofia Rossi',
    gender: 'WOMEN',
    ethnicity: 'Western',
    ageGroup: 'Mature Luxury (36-50)',
    height: "5'10\"",
    bodyType: 'Classic Tailored',
    hair: 'Chestnut Waves',
    skinTone: 'Sun-kissed Olive',
    expression: 'Confident Mature Smile',
    specialty: 'Milan Runway & Tailored Suits',
    image: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=600&q=85',
  },
  {
    id: 'maya-johnson',
    name: 'Maya Johnson',
    gender: 'WOMEN',
    ethnicity: 'African',
    ageGroup: 'Young Adult (18-25)',
    height: "5'11\"",
    bodyType: 'Athletic / Muscular',
    hair: 'Sculpted Braids',
    skinTone: 'Deep Ebony',
    expression: 'Striking Runway Profile',
    specialty: 'High-Fashion Contrast & Structural Gowns',
    image: 'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=600&q=85',
  },

  // ==========================================
  // MEN'S CASTING ROSTER
  // ==========================================
  {
    id: 'aarav-patel',
    name: 'Aarav Patel',
    gender: 'MEN',
    ethnicity: 'Indian',
    ageGroup: 'Adult Editorial (26-35)',
    height: "6'1\"",
    bodyType: 'Classic Tailored',
    hair: 'Textured Fade with Short Quiff',
    skinTone: 'Warm Caramel',
    expression: 'Strong Jawline Stoic Gaze',
    specialty: 'Bespoke Double-Breasted Suits & Royal Sherwanis',
    image: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=600&q=85',
  },
  {
    id: 'kabir-malhotra',
    name: 'Kabir Malhotra',
    gender: 'MEN',
    ethnicity: 'Indian',
    ageGroup: 'Young Adult (18-25)',
    height: "6'0\"",
    bodyType: 'Athletic / Muscular',
    hair: 'Undercut Fade with Natural Curls',
    skinTone: 'Golden Wheatish',
    expression: 'Charismatic Candid Smile',
    specialty: 'Contemporary Bandhgala & Casual Linen Shirts',
    image: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=600&q=85',
  },
  {
    id: 'julian-vance',
    name: 'Julian Vance',
    gender: 'MEN',
    ethnicity: 'Western',
    ageGroup: 'Adult Editorial (26-35)',
    height: "6'2\"",
    bodyType: 'Slim Editorial',
    hair: 'Swept Back Dark Ash',
    skinTone: 'Fair Warm Neutral',
    expression: 'Chiseled Sartorial Look',
    specialty: 'Savile Row Tailoring & Tuxedos',
    image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=85',
  },
  {
    id: 'kenji-sato',
    name: 'Kenji Sato',
    gender: 'MEN',
    ethnicity: 'East Asian',
    ageGroup: 'Young Adult (18-25)',
    height: "6'0\"",
    bodyType: 'Slim Editorial',
    hair: 'Textured Shag Crop',
    skinTone: 'Natural Light Ochre',
    expression: 'Minimalist Tokyo Runway',
    specialty: 'Streetwear Hoodies, Bomber Jackets & Denim',
    image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=600&q=85',
  },
  {
    id: 'marcus-sterling',
    name: 'Marcus Sterling',
    gender: 'MEN',
    ethnicity: 'African',
    ageGroup: 'Adult Editorial (26-35)',
    height: "6'3\"",
    bodyType: 'Athletic / Muscular',
    hair: 'Clean Buzzcut',
    skinTone: 'Deep Mocha',
    expression: 'Intense Editorial Focus',
    specialty: 'High-Fashion Athleisure & Bold Suiting',
    image: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=600&q=85',
  },

  // ==========================================
  // KIDS' CASTING ROSTER (GIRLS & BOYS)
  // ==========================================
  {
    id: 'zoe-kids',
    name: 'Zoe Martin',
    gender: 'KIDS_GIRLS',
    ethnicity: 'Western',
    ageGroup: 'Kids (4-8)',
    height: "4'1\"",
    bodyType: 'Petite',
    hair: 'Golden Chestnut Curls',
    skinTone: 'Fair Peaches and Cream',
    expression: 'Joyful Playful Giggle',
    specialty: 'Girls Party Frocks, Tulle Dresses & Casualwear',
    image: 'https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?auto=format&fit=crop&w=600&q=85',
  },
  {
    id: 'diya-kids',
    name: 'Diya Verma',
    gender: 'KIDS_GIRLS',
    ethnicity: 'Indian',
    ageGroup: 'Kids (4-8)',
    height: "4'2\"",
    bodyType: 'Petite',
    hair: 'Long Braided Dark Brown',
    skinTone: 'Warm Honey',
    expression: 'Bright Sparkling Smile',
    specialty: 'Mini Lehengas, Festive Anarkalis & Frocks',
    image: 'https://images.unsplash.com/photo-1596870230751-ebdfce98ec42?auto=format&fit=crop&w=600&q=85',
  },
  {
    id: 'leo-kids',
    name: 'Léo Dubois',
    gender: 'KIDS_BOYS',
    ethnicity: 'Western',
    ageGroup: 'Kids (4-8)',
    height: "4'3\"",
    bodyType: 'Petite',
    hair: 'Sandy Blonde Tousled',
    skinTone: 'Fair Neutral',
    expression: 'Playful Inquisitive Gaze',
    specialty: 'Boys Casual Polos, Shorts & Dungarees',
    image: 'https://images.unsplash.com/photo-1543332164-6e82f355badc?auto=format&fit=crop&w=600&q=85',
  },
  {
    id: 'arjun-kids',
    name: 'Arjun Singhania',
    gender: 'KIDS_BOYS',
    ethnicity: 'Indian',
    ageGroup: 'Youth (9-14)',
    height: "4'8\"",
    bodyType: 'Slim Editorial',
    hair: 'Neat Side Part',
    skinTone: 'Golden Caramel',
    expression: 'Confident Gentle Smile',
    specialty: 'Kids Festive Kurta Pajama & Party Shirts',
    image: 'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?auto=format&fit=crop&w=600&q=85',
  },
];

interface ModelCastingDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  selectedModelId: string;
  onSelectModel: (model: ModelPersona) => void;
  activeGender?: ModelGender;
  onGenderChange?: (gender: ModelGender) => void;
}

export function ModelCastingDrawer({
  isOpen,
  onClose,
  selectedModelId,
  onSelectModel,
  activeGender = 'WOMEN',
  onGenderChange,
}: ModelCastingDrawerProps) {
  const [roster, setRoster] = useState<ModelPersona[]>(CASTING_ROSTER);
  const [filterGender, setFilterGender] = useState<ModelGender | 'ALL'>(activeGender);
  const [filterEthnicity, setFilterEthnicity] = useState<string>('ALL');

  // Custom Avatar Creator state
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customGender, setCustomGender] = useState<ModelGender>(activeGender);
  const [customEthnicity, setCustomEthnicity] = useState<ModelPersona['ethnicity']>('Indian');
  const [customAgeGroup, setCustomAgeGroup] = useState<ModelPersona['ageGroup']>('Adult Editorial (26-35)');
  const [customBodyType, setCustomBodyType] = useState<ModelPersona['bodyType']>('Slim Editorial');
  const [customSkinTone, setCustomSkinTone] = useState('Warm Caramel');
  const [customHair] = useState('Textured Waves');
  const [customExpression, setCustomExpression] = useState('Direct Editorial Gaze');
  const [isSynthesizing, setIsSynthesizing] = useState(false);

  if (!isOpen) return null;

  const filtered = roster.filter((m) => {
    if (filterGender !== 'ALL' && m.gender !== filterGender) return false;
    if (filterEthnicity !== 'ALL' && m.ethnicity !== filterEthnicity) return false;
    return true;
  });

  const handleGenderTabClick = (g: ModelGender | 'ALL') => {
    setFilterGender(g);
    if (g !== 'ALL' && onGenderChange) {
      onGenderChange(g);
    }
  };

  const handleCreateCustomAvatar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) {
      toast.error('Please enter a name for your custom avatar.');
      return;
    }

    setIsSynthesizing(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 2000));

      const newAvatar: ModelPersona = {
        id: `custom-avatar-${Date.now()}`,
        name: customName,
        gender: customGender,
        ethnicity: customEthnicity,
        ageGroup: customAgeGroup,
        height: customGender.startsWith('KIDS') ? "4'2\"" : customGender === 'MEN' ? "6'1\"" : "5'10\"",
        bodyType: customBodyType,
        hair: customHair,
        skinTone: customSkinTone,
        expression: customExpression,
        specialty: `Tailored for ${customGender} · ${customEthnicity}`,
        image:
          customGender === 'MEN'
            ? 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=600&q=85'
            : customGender.startsWith('KIDS')
            ? 'https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?auto=format&fit=crop&w=600&q=85'
            : 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=85',
        isCustom: true,
      };

      setRoster([newAvatar, ...roster]);
      onSelectModel(newAvatar);
      toast.success(`Custom avatar "${customName}" saved and selected!`);
      setIsCustomizing(false);
      onClose();
    } catch {
      toast.error('Could not synthesize avatar.');
    } finally {
      setIsSynthesizing(false);
    }
  };

  return (
    <div
      className="model-casting-modal-backdrop"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.65)',
        backdropFilter: 'blur(5px)',
        zIndex: 200,
        display: 'flex',
        justifyContent: 'flex-end',
      }}
      onClick={onClose}
    >
      <div
        className="model-casting-drawer-content"
        style={{
          width: '620px',
          maxWidth: '92vw',
          height: '100%',
          background: 'var(--bg-surface)',
          boxShadow: '-8px 0 32px rgba(0,0,0,0.25)',
          display: 'flex',
          flexDirection: 'column',
          padding: '24px',
          overflowY: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div>
            <span className="eyebrow" style={{ color: '#b58742' }}>MULTI-GENDER CASTING SUITE</span>
            <h2 style={{ fontSize: '20px', margin: '4px 0 0' }}>Select or Customise Model Avatar</h2>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="button button-small button-dark"
              onClick={() => setIsCustomizing(true)}
              style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px' }}
            >
              <Wand2 size={13} /> Customise Avatar
            </button>
            <button
              type="button"
              onClick={onClose}
              style={{ background: 'var(--bg-elevated)', border: 'none', borderRadius: '50%', width: '32px', height: '32px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Gender Filter Tabs */}
        <div style={{ marginBottom: '12px' }}>
          <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
            GENDER / DEMOGRAPHIC
          </span>
          <div style={{ display: 'flex', background: 'var(--bg-elevated)', borderRadius: '8px', padding: '3px', gap: '3px' }}>
            {[
              { id: 'ALL', label: 'All Genders' },
              { id: 'WOMEN', label: "Women's" },
              { id: 'MEN', label: "Men's" },
              { id: 'KIDS_GIRLS', label: 'Girls' },
              { id: 'KIDS_BOYS', label: 'Boys' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleGenderTabClick(tab.id as ModelGender | 'ALL')}
                style={{
                  flex: 1,
                  fontSize: '11px',
                  padding: '6px 4px',
                  borderRadius: '6px',
                  border: 'none',
                  background: filterGender === tab.id ? 'var(--accent-gold)' : 'transparent',
                  color: filterGender === tab.id ? '#fff' : '#444',
                  fontWeight: filterGender === tab.id ? 600 : 400,
                  cursor: 'pointer',
                  textAlign: 'center',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Ethnicity Filter Chips */}
        <div style={{ display: 'flex', gap: '6px', marginBottom: '18px', flexWrap: 'wrap' }}>
          {['ALL', 'Indian', 'Western', 'East Asian', 'African'].map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => setFilterEthnicity(e)}
              style={{
                fontSize: '11px',
                padding: '3px 10px',
                borderRadius: '999px',
                border: filterEthnicity === e ? '1px solid #111' : '1px solid #e0dad0',
                background: filterEthnicity === e ? '#111' : '#fff',
                color: filterEthnicity === e ? '#fff' : '#666',
                cursor: 'pointer',
              }}
            >
              {e === 'ALL' ? 'All Ethnicities' : e}
            </button>
          ))}
        </div>

        {/* Persona Roster Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', flex: 1 }}>
          {filtered.map((persona) => {
            const isSelected = selectedModelId === persona.id;
            return (
              <div
                key={persona.id}
                onClick={() => {
                  onSelectModel(persona);
                  onClose();
                }}
                style={{
                  border: isSelected ? '2px solid #1b4d3e' : '1px solid #e5dfd5',
                  borderRadius: '8px',
                  overflow: 'hidden',
                  cursor: 'pointer',
                  background: isSelected ? '#f7faf8' : '#fff',
                  position: 'relative',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <div style={{ position: 'relative', paddingTop: '133%' }}>
                  <img
                    src={persona.image}
                    alt={persona.name}
                    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  {isSelected && (
                    <span
                      style={{
                        position: 'absolute',
                        top: '8px',
                        right: '8px',
                        background: 'var(--accent-gold)',
                        color: '#fff',
                        borderRadius: '50%',
                        width: '24px',
                        height: '24px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 2,
                      }}
                    >
                      <Check size={14} />
                    </span>
                  )}
                  <span
                    style={{
                      position: 'absolute',
                      top: '8px',
                      left: '8px',
                      background: 'rgba(0,0,0,0.65)',
                      color: '#fff',
                      fontSize: '10px',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      fontWeight: 600,
                    }}
                  >
                    {persona.gender.replace('_', ' ')}
                  </span>
                  <div
                    style={{
                      position: 'absolute',
                      bottom: 0,
                      left: 0,
                      right: 0,
                      background: 'linear-gradient(to top, rgba(0,0,0,0.85) 0%, transparent 100%)',
                      padding: '24px 10px 8px',
                      color: '#fff',
                    }}
                  >
                    <strong style={{ fontSize: '14px', display: 'block' }}>{persona.name}</strong>
                    <span style={{ fontSize: '11px', opacity: 0.9 }}>
                      {persona.ethnicity} · {persona.height} · {persona.ageGroup.split(' ')[0]}
                    </span>
                  </div>
                </div>

                <div style={{ padding: '10px', background: 'var(--bg-surface)', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <p style={{ margin: '0 0 8px', fontSize: '11px', color: 'var(--text-muted)', lineHeight: 1.3 }}>
                    {persona.specialty}
                  </p>
                  <div style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                    <span>Build: {persona.bodyType}</span>
                    <span>Tone: {persona.skinTone}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Customise Avatar Modal Overlay */}
        {isCustomizing && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0,0,0,0.7)',
              backdropFilter: 'blur(5px)',
              zIndex: 300,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px',
            }}
            onClick={() => setIsCustomizing(false)}
          >
            <div
              style={{
                background: 'var(--bg-surface)',
                borderRadius: '14px',
                padding: '26px',
                maxWidth: '520px',
                width: '100%',
                maxHeight: '90vh',
                overflowY: 'auto',
                boxShadow: '0 24px 60px rgba(0,0,0,0.3)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <div>
                  <span className="eyebrow" style={{ color: '#b58742' }}>STUDIO CUSTOMIZER</span>
                  <h3 style={{ fontSize: '18px', margin: '4px 0 0' }}>Build Your Custom AI Model</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCustomizing(false)}
                  style={{ background: 'var(--bg-elevated)', border: 'none', borderRadius: '50%', width: '30px', height: '30px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <X size={15} />
                </button>
              </div>

              <form onSubmit={handleCreateCustomAvatar}>
                <label style={{ display: 'block', marginBottom: '12px', fontSize: '12px', fontWeight: 600 }}>
                  Avatar / Persona Name
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="e.g. Kiara Vance"
                    required
                    style={{ width: '100%', height: '38px', borderRadius: '6px', border: '1px solid #d4cebe', padding: '0 10px', marginTop: '4px' }}
                  />
                </label>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 600 }}>
                    Gender / Demographic
                    <select
                      value={customGender}
                      onChange={(e) => setCustomGender(e.target.value as ModelGender)}
                      style={{ width: '100%', height: '38px', borderRadius: '6px', border: '1px solid #d4cebe', padding: '0 8px', marginTop: '4px' }}
                    >
                      <option value="WOMEN">Women's Fashion</option>
                      <option value="MEN">Men's Tailoring & Casual</option>
                      <option value="KIDS_GIRLS">Girls (Youth)</option>
                      <option value="KIDS_BOYS">Boys (Youth)</option>
                      <option value="UNISEX">Unisex / Androgynous</option>
                    </select>
                  </label>

                  <label style={{ fontSize: '12px', fontWeight: 600 }}>
                    Heritage / Ethnicity
                    <select
                      value={customEthnicity}
                      onChange={(e) => setCustomEthnicity(e.target.value as ModelPersona['ethnicity'])}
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
                    Age Category
                    <select
                      value={customAgeGroup}
                      onChange={(e) => setCustomAgeGroup(e.target.value as ModelPersona['ageGroup'])}
                      style={{ width: '100%', height: '38px', borderRadius: '6px', border: '1px solid #d4cebe', padding: '0 8px', marginTop: '4px' }}
                    >
                      <option value="Kids (4-8)">Kids (4-8 years)</option>
                      <option value="Youth (9-14)">Youth (9-14 years)</option>
                      <option value="Young Adult (18-25)">Young Adult (18-25)</option>
                      <option value="Adult Editorial (26-35)">Adult Editorial (26-35)</option>
                      <option value="Mature Luxury (36-50)">Mature Luxury (36-50)</option>
                    </select>
                  </label>

                  <label style={{ fontSize: '12px', fontWeight: 600 }}>
                    Body Silhouette
                    <select
                      value={customBodyType}
                      onChange={(e) => setCustomBodyType(e.target.value as ModelPersona['bodyType'])}
                      style={{ width: '100%', height: '38px', borderRadius: '6px', border: '1px solid #d4cebe', padding: '0 8px', marginTop: '4px' }}
                    >
                      <option value="Slim Editorial">Slim Editorial Runway</option>
                      <option value="Classic Tailored">Classic Tailored</option>
                      <option value="Athletic / Muscular">Athletic / Muscular</option>
                      <option value="Curvy / Plus Size">Curvy / Plus Size</option>
                      <option value="Petite">Petite</option>
                    </select>
                  </label>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 600 }}>
                    Skin Tone & Undertone
                    <select
                      value={customSkinTone}
                      onChange={(e) => setCustomSkinTone(e.target.value)}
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

                  <label style={{ fontSize: '12px', fontWeight: 600 }}>
                    Facial Expression
                    <select
                      value={customExpression}
                      onChange={(e) => setCustomExpression(e.target.value)}
                      style={{ width: '100%', height: '38px', borderRadius: '6px', border: '1px solid #d4cebe', padding: '0 8px', marginTop: '4px' }}
                    >
                      <option value="Direct Editorial Gaze">Direct Editorial Gaze</option>
                      <option value="Soft Warm Smile">Soft Warm Smile</option>
                      <option value="Runway Stoic">Runway Stoic</option>
                      <option value="Candid Playful Glance">Candid Playful Glance</option>
                    </select>
                  </label>
                </div>

                <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
                  <button
                    type="button"
                    className="button button-outline"
                    style={{ flex: 1 }}
                    onClick={() => setIsCustomizing(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="button button-dark"
                    style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                    disabled={isSynthesizing}
                  >
                    {isSynthesizing ? (
                      <>
                        <Loader2 size={15} className="animate-spin" /> Customising...
                      </>
                    ) : (
                      <>
                        <Sparkles size={14} color="#b58742" /> Save & Use Avatar
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
