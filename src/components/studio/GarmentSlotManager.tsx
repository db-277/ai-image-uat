import { useRef } from 'react';
import { Check, CloudUpload, Image as Sparkles, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ClothingType, DemographicsCategory } from '../../lib/api/types';
import {
  APPAREL_ITEMS,
  getApparelItemsByDemographic,
  MASTER_PRESETS,
  ApparelCategoryItem,
} from '../../lib/apparel-taxonomy';

interface GarmentSlotManagerProps {
  clothingType: ClothingType;
  onClothingTypeChange: (type: ClothingType) => void;
  demographic: DemographicsCategory;
  onDemographicChange: (demographic: DemographicsCategory) => void;
  garments: Record<string, string>;
  onGarmentUpload: (slotId: string, dataUrl: string) => void;
  onGarmentRemove: (slotId: string) => void;
}

export function GarmentSlotManager({
  clothingType,
  onClothingTypeChange,
  demographic,
  onDemographicChange,
  garments,
  onGarmentUpload,
  onGarmentRemove,
}: GarmentSlotManagerProps) {
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const availableApparels = getApparelItemsByDemographic(demographic);
  const currentApparel: ApparelCategoryItem = APPAREL_ITEMS[clothingType] || availableApparels[0] || APPAREL_ITEMS.SAREE;

  const handleFileProcess = (slotId: string, file?: File) => {
    if (!file) return;

    // 1. Format check
    const validTypes = ['image/png', 'image/jpeg', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      toast.error('Invalid format. Please upload PNG, JPG, or WEBP.');
      return;
    }

    // 2. Size check: max 30MB
    if (file.size > 30 * 1024 * 1024) {
      toast.error('File size exceeds 30MB limit.');
      return;
    }

    // Read file as data URL
    const reader = new FileReader();
    reader.onload = (e) => {
      if (typeof e.target?.result === 'string') {
        onGarmentUpload(slotId, e.target.result);
        toast.success(`Uploaded ${file.name}`);
      }
    };
    reader.readAsDataURL(file);
  };

  const loadPreset = (preset: typeof MASTER_PRESETS[0]) => {
    onDemographicChange(preset.demographic);
    onClothingTypeChange(preset.clothingType);
    onGarmentUpload(preset.slotId, preset.url);
    toast.success(`Loaded preset: ${preset.name}`);
  };

  return (
    <div className="garment-slot-manager" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Demographic Selector Tabs */}
      <div>
        <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
          GENDER / DEMOGRAPHIC
        </span>
        <div style={{ display: 'flex', background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: '6px', padding: '2px', gap: '2px' }}>
          {[
            { id: 'WOMEN', label: "Women's" },
            { id: 'MEN', label: "Men's" },
            { id: 'KIDS', label: 'Kids' },
            { id: 'UNIVERSAL', label: 'Universal' },
          ].map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => {
                const newDemo = d.id as DemographicsCategory;
                onDemographicChange(newDemo);
                const firstForDemo = getApparelItemsByDemographic(newDemo)[0];
                if (firstForDemo) onClothingTypeChange(firstForDemo.type);
              }}
              style={{
                flex: 1,
                fontSize: '11px',
                padding: '6px 0',
                borderRadius: '4px',
                border: 'none',
                background: demographic === d.id ? 'var(--accent-gold)' : 'transparent',
                color: demographic === d.id ? '#08080a' : 'var(--text-secondary)',
                fontWeight: demographic === d.id ? 600 : 400,
                cursor: 'pointer',
              }}
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>

      {/* Apparel Category Dropdown */}
      <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
        APPAREL CATEGORY
        <select
          value={clothingType}
          onChange={(e) => onClothingTypeChange(e.target.value as ClothingType)}
          style={{
            height: '38px',
            borderRadius: '6px',
            border: '1px solid var(--border-strong)',
            padding: '0 10px',
            background: 'var(--bg-elevated)',
            color: 'var(--text-primary)',
            fontSize: '13px',
            fontWeight: 500,
          }}
        >
          {availableApparels.map((item) => (
            <option key={item.type} value={item.type}>
              {item.displayName} ({item.groupName})
            </option>
          ))}
        </select>
      </label>

      {/* Quick 1-Click Master Presets */}
      <div style={{ background: 'var(--bg-elevated)', padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
          <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <Sparkles size={12} color="var(--accent-gold)" /> Studio Test Presets
          </span>
        </div>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {MASTER_PRESETS.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => loadPreset(p)}
              style={{
                fontSize: '11px',
                padding: '4px 8px',
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-secondary)',
                borderRadius: '4px',
                cursor: 'pointer',
                fontWeight: 500,
              }}
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {/* Dynamic Slots for Current Apparel Item */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {currentApparel.slots.map((slot) => {
          const isUploaded = Boolean(garments[slot.id]);
          const currentUrl = garments[slot.id];

          return (
            <div
              key={slot.id}
              style={{
                borderRadius: '8px',
                border: isUploaded ? '1px solid var(--accent-gold)' : '1px dashed var(--border-strong)',
                background: isUploaded ? 'rgba(212, 175, 55, 0.08)' : 'var(--bg-elevated)',
                padding: '12px',
                position: 'relative',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  {slot.label}{' '}
                  {slot.required ? (
                    <span style={{ color: 'var(--accent-gold)', fontSize: '10px' }}>(Required)</span>
                  ) : (
                    <span style={{ color: 'var(--text-muted)', fontSize: '10px' }}>(Optional)</span>
                  )}
                </span>
                {isUploaded ? (
                  <span style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#6ee7b7', fontWeight: 600 }}>
                    <Check size={12} /> Ready
                  </span>
                ) : (
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Empty</span>
                )}
              </div>

              {isUploaded ? (
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                  <img
                    src={currentUrl}
                    alt={slot.label}
                    style={{
                      width: '56px',
                      height: '74px',
                      objectFit: 'cover',
                      borderRadius: '6px',
                      border: '1px solid var(--border-subtle)',
                    }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ margin: '0 0 6px', fontSize: '12px', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      High-resolution drape ready
                    </p>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={() => fileInputRefs.current[slot.id]?.click()}
                        style={{
                          fontSize: '11px',
                          padding: '3px 8px',
                          background: 'var(--bg-surface)',
                          border: '1px solid var(--border-strong)',
                          color: 'var(--text-primary)',
                          borderRadius: '4px',
                          cursor: 'pointer',
                        }}
                      >
                        Replace
                      </button>
                      <button
                        type="button"
                        onClick={() => onGarmentRemove(slot.id)}
                        style={{
                          fontSize: '11px',
                          padding: '3px 8px',
                          background: 'rgba(248, 113, 113, 0.1)',
                          border: '1px solid rgba(248, 113, 113, 0.35)',
                          color: '#fca5a5',
                          borderRadius: '4px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '3px',
                        }}
                      >
                        <Trash2 size={11} /> Remove
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleFileProcess(slot.id, e.dataTransfer.files[0]);
                  }}
                  onClick={() => fileInputRefs.current[slot.id]?.click()}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '16px 12px',
                    cursor: 'pointer',
                    textAlign: 'center',
                    background: 'rgba(255,255,255,0.02)',
                    borderRadius: '6px',
                  }}
                >
                  <CloudUpload size={20} color="var(--accent-gold)" style={{ marginBottom: '6px' }} />
                  <strong style={{ fontSize: '12px', color: 'var(--text-primary)' }}>Drop flat-lay or click to upload</strong>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>{slot.hint}</span>
                  <small style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '4px' }}>PNG, JPG, WEBP up to 30MB</small>
                </div>
              )}

              <input
                ref={(el) => {
                  fileInputRefs.current[slot.id] = el;
                }}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                hidden
                onChange={(e) => handleFileProcess(slot.id, e.target.files?.[0])}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
