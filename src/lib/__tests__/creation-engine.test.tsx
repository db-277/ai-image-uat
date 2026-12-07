// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { SelectField } from '../../components/ui/SelectField';
import { CreateModelModal } from '../../components/studio/CreateModelModal';
import { GenerateLocationModal } from '../../components/studio/GenerateLocationModal';
import { CreationEngine } from '../../routes/app/create';
import {
  AI_ENGINE_OPTIONS,
  ASPECT_RATIO_OPTIONS,
  GENDER_OPTIONS,
  getResolutionCreditCost,
  RESOLUTION_OPTIONS,
} from '../ai-models';

vi.mock('@tanstack/react-router', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router');
  return {
    ...actual,
    Link: ({ children, to, ...props }: { children: React.ReactNode; to: string }) => (
      <a href={to} {...props}>
        {children}
      </a>
    ),
  };
});

describe('Phase 2: Creation Engine & UI Controls', () => {
  it('exposes live Google Gemini image engines, all resolutions, and Kids gender options', () => {
    const providers = new Set(AI_ENGINE_OPTIONS.map((e) => e.provider));
    const modelIds = AI_ENGINE_OPTIONS.map((e) => e.modelId);
    expect(providers.has('Google')).toBe(true);
    expect(modelIds).toEqual(['gemini-nano-banana-2.1']);

    expect(RESOLUTION_OPTIONS.map((r) => r.value)).toEqual(['1K', '2K', '4K']);
    expect(getResolutionCreditCost('1K')).toBe(1);
    expect(getResolutionCreditCost('2K')).toBe(2);
    expect(getResolutionCreditCost('4K')).toBe(4);
    expect(ASPECT_RATIO_OPTIONS.length).toBeGreaterThanOrEqual(7);
    expect(GENDER_OPTIONS.map((g) => g.value)).toContain('Kids — Boys');
    expect(GENDER_OPTIONS.map((g) => g.value)).toContain('Kids — Girls');
  });

  it('SelectField opens custom listbox and triggers onChange without native select', () => {
    const onChange = vi.fn();
    const { container } = render(
      <SelectField value="2K" onChange={onChange}>
        <option value="1K">1K — Fast Draft</option>
        <option value="2K">2K — Standard Catalog</option>
        <option value="4K">4K — Ultra Editorial</option>
      </SelectField>
    );

    expect(container.querySelector('select')).toBeNull();
    const trigger = screen.getByRole('button', { name: /2K — Standard Catalog/i });
    fireEvent.click(trigger);

    const option4k = screen.getByRole('option', { name: /4K — Ultra Editorial/i });
    fireEvent.click(option4k);
    expect(onChange).toHaveBeenCalledWith({ target: { value: '4K' } });
  });

  it('CreateModelModal renders Gender, Build, Skin tone, and Additional description when open', () => {
    render(
      <CreateModelModal
        open={true}
        initialGender="Women"
        creditBalance={250}
        onClose={vi.fn()}
        onSaveModel={vi.fn()}
      />
    );

    expect(screen.getByText('Create a Model')).toBeTruthy();
    expect(screen.getByText(/Build \(Body shape & structure\)/i)).toBeTruthy();
    expect(screen.getByPlaceholderText(/Hair, eyes, distinguishing details/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Generate Portrait/i })).toBeTruthy();
  });

  it('GenerateLocationModal renders Resolution, Aspect ratio, and Location Description when open', () => {
    render(
      <GenerateLocationModal
        open={true}
        creditBalance={250}
        onClose={vi.fn()}
        onSaveLocation={vi.fn()}
      />
    );

    expect(screen.getByText('Generate Location')).toBeTruthy();
    expect(screen.getByPlaceholderText(/sunlit limestone courtyard/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Generate · 5 credits/i })).toBeTruthy();
  });

  it('CreationEngine renders 3-step studio, custom apparel category input, and Kids — Boys models', () => {
    render(<CreationEngine />);

    expect(screen.getByText('Apparel to Catalog Photoshoot')).toBeTruthy();
    expect(screen.queryByText(/Or start with a sample garment/i)).toBeNull();
    expect(screen.queryByText(/Catalog Shot Pack/i)).toBeNull();

    // Switch Apparel Category to Custom
    const categoryTrigger = screen.getByRole('button', { name: /T-Shirt/i });
    fireEvent.click(categoryTrigger);
    fireEvent.click(screen.getByRole('option', { name: /Custom Category/i }));
    expect(screen.getByPlaceholderText(/Write exact apparel type/i)).toBeTruthy();

    // Switch Gender to Kids — Boys
    const genderTrigger = screen.getByRole('button', { name: /^Women$/i });
    fireEvent.click(genderTrigger);
    fireEvent.click(screen.getByRole('option', { name: /Kids — Boys/i }));
    expect(screen.getAllByText('Leo Mercer').length).toBeGreaterThan(0);
  });
});
