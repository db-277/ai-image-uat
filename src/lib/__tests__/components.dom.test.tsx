// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { MotionConfig, motion, useReducedMotion } from 'framer-motion';
import { BeforeAfterSlider } from '../../components/landing/BeforeAfterSlider';
import { FaqSection } from '../../components/landing/FaqSection';
import { CollectionDnaStudio } from '../../routes/app/catalog';
import { CampaignComposer } from '../../routes/app/campaigns';
import { Photoshoot } from '../../routes/app/photoshoot';
import { useStudioStore } from '../../stores/useStudioStore';
import { useAuthStore } from '../../stores/useAuthStore';

const mockNavigate = vi.fn();

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-router')>();
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    Link: ({
      children,
      to,
      ...rest
    }: {
      children: React.ReactNode;
      to?: string;
      [key: string]: unknown;
    }) => (
      <a href={typeof to === 'string' ? to : '#'} {...rest}>
        {children}
      </a>
    ),
  };
});

describe('Phase 2 DOM Component Tests', () => {
  beforeEach(() => {
    mockNavigate.mockReset();
    useStudioStore.getState().resetStudio();
    useAuthStore.getState().setAuth({
      accessToken: 'test',
      refreshToken: 'test',
      tokenType: 'Bearer',
      expiresIn: 3600,
      user: {
        id: 'u1',
        email: 'amelia@studioserein.com',
        fullName: 'Amelia Reed',
        brandName: 'Studio Serein',
        role: 'USER',
        creditBalance: 250,
        emailVerified: true,
        createdAt: new Date().toISOString(),
      },
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('BeforeAfterSlider supports keyboard navigation (ArrowRight, ArrowLeft, Home, End)', () => {
    render(
      <BeforeAfterSlider
        beforeImage="https://example.com/before.jpg"
        afterImage="https://example.com/after.jpg"
      />
    );

    const slider = screen.getByRole('slider', { name: 'Garment compare slider' });
    expect(slider.getAttribute('aria-valuenow')).toBe('50');

    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    expect(slider.getAttribute('aria-valuenow')).toBe('55');

    fireEvent.keyDown(slider, { key: 'ArrowLeft' });
    expect(slider.getAttribute('aria-valuenow')).toBe('50');

    fireEvent.keyDown(slider, { key: 'Home' });
    expect(slider.getAttribute('aria-valuenow')).toBe('0');

    fireEvent.keyDown(slider, { key: 'End' });
    expect(slider.getAttribute('aria-valuenow')).toBe('100');
  });

  it('FaqSection filters by keyword and category and toggles accordion aria-expanded', () => {
    render(<FaqSection />);

    const firstTrigger = screen.getByRole('button', {
      name: /Does ATELIER alter intricate embroidery/i,
    });
    expect(firstTrigger.getAttribute('aria-expanded')).toBe('true');

    const colorTrigger = screen.getByRole('button', {
      name: /How do you guarantee color accuracy/i,
    });
    expect(colorTrigger.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(colorTrigger);
    expect(colorTrigger.getAttribute('aria-expanded')).toBe('true');
    expect(firstTrigger.getAttribute('aria-expanded')).toBe('false');

    const searchInput = screen.getByPlaceholderText(/Search questions/i);
    fireEvent.change(searchInput, { target: { value: 'Delta-E' } });
    expect(screen.getByText(/How do you guarantee color accuracy/i)).toBeTruthy();
    expect(screen.queryByText(/Does ATELIER alter intricate embroidery/i)).toBeNull();
  });

  it('CollectionDnaStudio filters SKUs, opens 4-Shot Plan modal, and adds a new SKU', () => {
    render(<CollectionDnaStudio />);

    expect(screen.getByText('Royal Crimson Banarasi Zari Saree')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Avant-Garde' }));
    expect(screen.getByText('14oz Raw Tokyo Selvedge Denim Jacket')).toBeTruthy();
    expect(screen.queryByText('Royal Crimson Banarasi Zari Saree')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    const viewPlanBtn = screen.getAllByTitle('View 4-Shot Plan')[0];
    fireEvent.click(viewPlanBtn);
    expect(screen.getByText(/4-SHOT EDITORIAL PLAN/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close Plan' }));

    fireEvent.click(screen.getByRole('button', { name: /Add Garment SKU/i }));
    fireEvent.change(screen.getByPlaceholderText(/Ivory Chanderi Silk Angrakha/i), {
      target: { value: 'Midnight Velvet Sherwani' },
    });
    fireEvent.change(screen.getByPlaceholderText(/SS26-055/i), {
      target: { value: 'SS26-099' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save to Collection DNA/i }));

    expect(screen.getByText('Midnight Velvet Sherwani')).toBeTruthy();
    expect(screen.getByText('SS26-099')).toBeTruthy();
  });

  it('CampaignComposer renders clean Garment-to-Instagram Promotional Studio', () => {
    render(<CampaignComposer />);

    expect(screen.getByText('Garment to Ready-to-Post Content')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Create Content \(5 Cr\)/i }));
    expect(screen.getByText(/Step 1 · Pick Your Garment/i)).toBeTruthy();

    // Dropdown for format selection (replaces pill buttons)
    const formatSelect = screen.getByLabelText(/What do you want to create\?/i) as HTMLSelectElement;
    expect(formatSelect.tagName).toBe('SELECT');
    expect(formatSelect.value).toBe('full_pack');
    fireEvent.change(formatSelect, { target: { value: 'reels' } });
    expect(formatSelect.value).toBe('reels');

    // Optional local image/video upload input
    const uploadInput = document.getElementById('campaign-media-upload') as HTMLInputElement;
    expect(uploadInput).toBeTruthy();
    expect(uploadInput.type).toBe('file');
    expect(uploadInput.accept).toContain('image/png');
    expect(uploadInput.accept).toContain('video/mp4');

    // Reference Link / URL field (replaces Competitor Instagram Handle)
    expect(screen.queryByText(/Competitor Instagram Handle/i)).toBeNull();
    const refInput = screen.getByLabelText(/Reference Link \/ URL \(optional\)/i) as HTMLInputElement;
    expect(refInput.type).toBe('url');

    // Analyze Idea & Trends (0 Cr) primary flow + Skip & Create option
    expect(screen.getByRole('button', { name: /Analyze Idea & Trends \(0 Cr\)/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Skip & Create \(5 Cr\)/i })).toBeTruthy();

    fireEvent.change(
      screen.getByPlaceholderText(/Festive mulberry silk saree/i),
      { target: { value: 'Emerald silk saree for Diwali in Surat' } }
    );
    expect(
      (
        screen.getByPlaceholderText(
          /Festive mulberry silk saree/i
        ) as HTMLTextAreaElement
      ).value
    ).toBe('Emerald silk saree for Diwali in Surat');
  });

  it('Photoshoot defaults to Canvas tab and preserves demographic & prompt state across tab switches', () => {
    render(<Photoshoot />);

    const garmentsTab = screen.getByRole('tab', { name: 'Garments' });
    const canvasTab = screen.getByRole('tab', { name: 'Canvas' });
    const parametersTab = screen.getByRole('tab', { name: 'Parameters' });

    expect(canvasTab.getAttribute('aria-selected')).toBe('true');
    expect(garmentsTab.getAttribute('aria-selected')).toBe('false');

    fireEvent.click(garmentsTab);
    expect(garmentsTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: "Men's" }));
    expect(useStudioStore.getState().demographic).toBe('MEN');

    fireEvent.click(parametersTab);
    expect(parametersTab.getAttribute('aria-selected')).toBe('true');
    const promptBox = screen.getByPlaceholderText(/Direct lighting, fabric movement/i) as HTMLTextAreaElement;
    fireEvent.change(promptBox, { target: { value: 'Milan daylight studio bespoke suit test' } });

    fireEvent.click(canvasTab);
    expect(canvasTab.getAttribute('aria-selected')).toBe('true');

    // Switch back to Garments and Parameters to confirm state persisted cleanly
    fireEvent.click(garmentsTab);
    expect(useStudioStore.getState().demographic).toBe('MEN');

    fireEvent.click(parametersTab);
    expect(
      (screen.getByPlaceholderText(/Direct lighting, fabric movement/i) as HTMLTextAreaElement).value
    ).toBe('Milan daylight studio bespoke suit test');
  });

  it('respects prefers-reduced-motion: reduce in CSS stylesheet and Framer Motion MotionConfig', async () => {
    // 1. Mock OS-level prefers-reduced-motion: reduce (Framer Motion queries "(prefers-reduced-motion)")
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    function ReducedMotionProbe() {
      const reduced = useReducedMotion();
      return (
        <motion.div
          data-testid="reduced-motion-box"
          data-reduced={String(Boolean(reduced))}
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
        >
          Reduced Motion Verified
        </motion.div>
      );
    }

    try {
      // 2. Verify CSS @media (prefers-reduced-motion: reduce) rule parses and overrides durations
      const cssPath = path.resolve(process.cwd(), 'src/styles.css');
      const cssSource = fs.readFileSync(cssPath, 'utf8');
      const reducedBlockMatch = cssSource.match(
        /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{([\s\S]*?\})\s*\}/
      );
      expect(reducedBlockMatch).toBeTruthy();
      expect(reducedBlockMatch?.[1]).toContain('animation-duration: 0.01ms !important');
      expect(reducedBlockMatch?.[1]).toContain('transition-duration: 0.01ms !important');
      expect(reducedBlockMatch?.[1]).toContain('scroll-behavior: auto !important');

      // 3. Verify MotionConfig reducedMotion="user" reads matchMedia and activates reduced motion
      render(
        <MotionConfig reducedMotion="user">
          <ReducedMotionProbe />
        </MotionConfig>
      );

      expect(window.matchMedia).toHaveBeenCalled();
      const box = screen.getByTestId('reduced-motion-box');
      expect(box.getAttribute('data-reduced')).toBe('true');
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });
});
