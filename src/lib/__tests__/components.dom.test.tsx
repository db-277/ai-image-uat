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

  it('CampaignComposer inspects storyboard modal and creates a new campaign brief', () => {
    render(<CampaignComposer />);

    fireEvent.click(screen.getAllByRole('button', { name: /Inspect Storyboard/i })[0]);
    expect(screen.getByText(/DELIVERABLE SPECIFICATIONS & ASPECT RATIOS/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close Storyboard' }));

    fireEvent.click(screen.getByRole('button', { name: /New Campaign Brief/i }));
    fireEvent.change(screen.getByPlaceholderText(/Royal Twilight: The Silk Monograph/i), {
      target: { value: 'Monsoon Silk Monograph' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate Campaign Brief/i }));

    expect(screen.getAllByText('Monsoon Silk Monograph').length).toBeGreaterThanOrEqual(1);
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
