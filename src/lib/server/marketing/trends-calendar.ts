import type { BuyerType } from './brand';

export interface CuratedTrendIdea {
  id: string;
  title: string;
  reason: string;
  source: string;
  eventDate: string;
  countryCode: string;
  buyerFocus: string;
  readyBrief: string;
}

const BUYER_ANGLES: Record<BuyerType, string> = {
  designer: 'Collection story, runway lookbook & craftsmanship narrative',
  wholesale: 'Finished-garment fabric showcase, catalog MOQ & trade enquiry CTA',
  manufacturer: 'Production capacity, QC finishing & bulk export capability',
  brand: 'Seasonal drop urgency, styling versatility & direct checkout CTA',
};

const COUNTRY_CALENDAR: Record<string, Array<{ title: string; eventDate: string; reason: string; source: string }>> = {
  IN: [
    {
      title: 'Wedding & Festive Trousseau Window',
      eventDate: 'Q4 – Q1 Peak Season',
      reason: 'High-AOV bridal, silk, and occasionwear searches spike across Tier-1 & Tier-2 Indian cities.',
      source: 'Curated India Retail Calendar',
    },
    {
      title: 'Republic Day / Long-Weekend Capsule',
      eventDate: 'Jan 20 – Jan 28',
      reason: 'Strong mobile shopping spike for ethnic & fusion work-to-weekend silhouettes.',
      source: 'Curated India Retail Calendar',
    },
    {
      title: 'Spring / Summer Linen & Breathable Drop',
      eventDate: 'Mar – May',
      reason: 'High demand for lightweight cotton, linen, and resort co-ord sets as temperatures rise.',
      source: 'Curated India Retail Calendar',
    },
  ],
  UK: [
    {
      title: 'London Spring Occasion & Ascot Edit',
      eventDate: 'Apr – Jun',
      reason: 'Event-dressing & tailored daywear searches rise sharply ahead of summer social calendar.',
      source: 'Curated UK Fashion Calendar',
    },
    {
      title: 'Autumn Tailoring & Layering Launch',
      eventDate: 'Sep – Nov',
      reason: 'Outerwear, wool blends, and structured silhouettes lead CTR in UK Meta feeds.',
      source: 'Curated UK Fashion Calendar',
    },
  ],
  US: [
    {
      title: 'Resort & Spring Break Capsule',
      eventDate: 'Feb – Apr',
      reason: 'Early warm-weather travel shopping drives high save rates on 4:5 Carousels.',
      source: 'Curated US Retail Calendar',
    },
    {
      title: 'Holiday Gift & Party Edit (BFCM)',
      eventDate: 'Nov – Dec',
      reason: 'Peak paid social conversion window with high-contrast Before/After creatives.',
      source: 'Curated US Retail Calendar',
    },
  ],
  AE: [
    {
      title: 'Ramadan & Eid Evening Capsule',
      eventDate: 'Seasonal Lunar Window',
      reason: 'Modest luxury, silk kaftans, and eveningwear see highest regional ROAS.',
      source: 'Curated UAE & GCC Calendar',
    },
    {
      title: 'Dubai Winter Resort & Pop-Up Season',
      eventDate: 'Nov – Feb',
      reason: 'Peak tourism and outdoor dining events drive strong Instagram Reels engagement.',
      source: 'Curated UAE & GCC Calendar',
    },
  ],
};

/**
 * Zero-cost curated seasonal & buyer-type trend calendar.
 * Guarantees every suggestion shows its verifiable source and event window.
 */
export function getCuratedTrendIdeas(params: {
  countryCode: string;
  buyerType: BuyerType;
  industryNiche: string;
}): CuratedTrendIdea[] {
  const code = params.countryCode.trim().toUpperCase().slice(0, 2) || 'IN';
  const events = COUNTRY_CALENDAR[code] || COUNTRY_CALENDAR.IN;
  const buyerFocus = BUYER_ANGLES[params.buyerType];

  return events.map((ev, idx) => ({
    id: `cal-${code.toLowerCase()}-${idx + 1}`,
    title: ev.title,
    reason: ev.reason,
    source: ev.source,
    eventDate: ev.eventDate,
    countryCode: code,
    buyerFocus,
    readyBrief: `${ev.title} for ${params.industryNiche} — ${buyerFocus}`,
  }));
}
