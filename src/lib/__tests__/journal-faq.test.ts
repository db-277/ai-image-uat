import { describe, it, expect } from 'vitest'
import { FAQ_DATA, FaqItem } from '../../components/landing/FaqSection'
import { JOURNAL_ARTICLES, JournalArticle } from '../journal-data'

describe('Enterprise FAQ Architecture & Content Integrity', () => {
  it('contains comprehensive FAQ entries across all 4 key enterprise domains', () => {
    expect(FAQ_DATA.length).toBeGreaterThanOrEqual(8)
    const categories = new Set(FAQ_DATA.map((item) => item.category))
    expect(categories.has('Fidelity')).toBe(true)
    expect(categories.has('Licensing')).toBe(true)
    expect(categories.has('Workflow')).toBe(true)
    expect(categories.has('Integration')).toBe(true)
  })

  it('guarantees detailed answers and key highlight tags for every FAQ', () => {
    FAQ_DATA.forEach((item: FaqItem) => {
      expect(item.id).toBeTruthy()
      expect(item.question.length).toBeGreaterThan(15)
      expect(item.answer.length).toBeGreaterThan(50)
      expect(item.highlight).toBeTruthy()
    })
  })

  it('specifically answers gold zari embroidery and fabric preservation', () => {
    const zariFaq = FAQ_DATA.find((item) =>
      item.question.toLowerCase().includes('embroidery') || item.question.toLowerCase().includes('zari')
    )
    expect(zariFaq).toBeDefined()
    expect(zariFaq?.answer).toContain('isolated dual-stream reference pipeline')
    expect(zariFaq?.highlight).toContain('Strict Weave & Color Isolation Lock')
  })

  it('specifically covers commercial licensing and model likeness clearance', () => {
    const licenseFaq = FAQ_DATA.find((item) =>
      item.question.toLowerCase().includes('commercial') || item.question.toLowerCase().includes('licensing')
    )
    expect(licenseFaq).toBeDefined()
    expect(licenseFaq?.answer).toContain('100%')
    expect(licenseFaq?.highlight).toContain('Commercial Exploitation Rights')
  })

  it('specifically specifies Pantone Delta-E color constancy guarantees', () => {
    const colorFaq = FAQ_DATA.find((item) => item.question.toLowerCase().includes('color'))
    expect(colorFaq).toBeDefined()
    expect(colorFaq?.answer).toContain('Delta-E < 1.4')
  })
})

describe('Fashion-Tech Journal & Case Studies Data Integrity', () => {
  it('contains rich empirical publications covering luxury, engineering, and market reports', () => {
    expect(JOURNAL_ARTICLES.length).toBeGreaterThanOrEqual(4)
    const categories = new Set(JOURNAL_ARTICLES.map((a) => a.category))
    expect(categories.has('Case Study')).toBe(true)
    expect(categories.has('AI Engineering')).toBe(true)
    expect(categories.has('Industry Report')).toBe(true)
    expect(categories.has('Color Science')).toBe(true)
  })

  it('verifies deep editorial structure with authors, keyStats, sections, and quotes', () => {
    JOURNAL_ARTICLES.forEach((article: JournalArticle) => {
      expect(article.id).toBeTruthy()
      expect(article.slug).toBeTruthy()
      expect(article.title.length).toBeGreaterThan(20)
      expect(article.subtitle.length).toBeGreaterThan(30)
      expect(article.author.name).toBeTruthy()
      expect(article.author.role).toBeTruthy()
      expect(article.author.avatar.startsWith('https://images.unsplash.com')).toBe(true)
      expect(
        article.coverImage.startsWith('https://images.unsplash.com') ||
          article.coverImage.startsWith('/creatives/')
      ).toBe(true)
      expect(article.keyStats.length).toBeGreaterThanOrEqual(3)
      expect(article.sections.length).toBeGreaterThanOrEqual(2)
      expect(article.tags.length).toBeGreaterThanOrEqual(3)
      expect(article.publishedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    })
  })

  it('validates the tailored outerwear case study metrics', () => {
    const caseStudy = JOURNAL_ARTICLES.find(
      (a) => a.id === 'tailored-outerwear-digital-runway-48-hours'
    )
    expect(caseStudy).toBeDefined()
    expect(caseStudy?.badge).toBe('ENTERPRISE CASE STUDY')
    const fidelityStat = caseStudy?.keyStats.find((s) => s.label.includes('Fidelity'))
    expect(fidelityStat?.value).toBe('99.8%')
    const turnaroundStat = caseStudy?.keyStats.find((s) => s.label.includes('Turnaround'))
    expect(turnaroundStat?.value).toBe('48 Hours')
  })

  it('validates the 2026 photoshoot economics benchmark metrics', () => {
    const benchmark = JOURNAL_ARTICLES.find(
      (a) => a.id === 'photoshoot-economics-benchmark-2026'
    )
    expect(benchmark).toBeDefined()
    const physicalCost = benchmark?.keyStats.find((s) => s.label.includes('Physical Cost'))
    const neuralCost = benchmark?.keyStats.find((s) => s.label.includes('Neural Cost'))
    expect(physicalCost?.value).toBe('$340.00')
    expect(neuralCost?.value).toBe('$12.50')
  })
})
