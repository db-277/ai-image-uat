import { creativeAssetUrl } from './creatives-cdn';

export type EnvironmentCategory = 'Studio' | 'Architectural' | 'Outdoor' | 'Venue';

export interface StudioEnvironmentOption {
  id: string;
  name: string;
  category: EnvironmentCategory;
  previewImage: string;
  promptDirective: string;
}

export const STUDIO_ENVIRONMENTS: StudioEnvironmentOption[] = [
  {
    id: 'pure-white',
    name: 'Pure White E-Commerce',
    category: 'Studio',
    previewImage: creativeAssetUrl('/creatives/env-pure-white.jpg'),
    promptDirective:
      'Seamless pure #FFFFFF infinity cyclorama cove studio, even commercial softbox key and fill lighting, subtle natural floor contact shadow, zero background distractions.',
  },
  {
    id: 'warm-plaster',
    name: 'Warm Plaster & Micro-Cement',
    category: 'Studio',
    previewImage: creativeAssetUrl('/creatives/env-warm-plaster.jpg'),
    promptDirective:
      'Minimalist studio with warm sand-beige textured limewash plaster backdrop and smooth micro-cement floor, soft directional window daylight, natural organic warmth.',
  },
  {
    id: 'hard-shadow',
    name: 'Sculptural Hard-Shadow Studio',
    category: 'Studio',
    previewImage: creativeAssetUrl('/creatives/env-hard-shadow.jpg'),
    promptDirective:
      'Off-white chalk studio backdrop with crisp diagonal architectural sunlight shadow across the wall and floor, sculptural high-fashion lighting contrast.',
  },
  {
    id: 'brutalist-concrete',
    name: 'Brutalist Architectural Concrete',
    category: 'Architectural',
    previewImage: creativeAssetUrl('/creatives/env-brutalist-concrete.jpg'),
    promptDirective:
      'Raw modernist exposed concrete colonnade and clean architectural stone plaza, soft overcast daylight, crisp geometric lines, editorial depth.',
  },
  {
    id: 'travertine-arches',
    name: 'Curved Travertine & Arches',
    category: 'Architectural',
    previewImage: creativeAssetUrl('/creatives/env-travertine-arches.jpg'),
    promptDirective:
      'Luxury minimalist architectural setting with curved warm travertine stone archways and monolithic stone steps, warm diffused Mediterranean bounce light.',
  },
  {
    id: 'golden-beach',
    name: 'Golden Hour Beach Shore',
    category: 'Outdoor',
    previewImage: creativeAssetUrl('/creatives/env-golden-beach.jpg'),
    promptDirective:
      'Serene sandy beach shoreline at golden hour sunset, warm low-angle sunlight highlighting fabric drape and natural breeze, soft ocean horizon bokeh.',
  },
  {
    id: 'parisian-street',
    name: 'Parisian Haussmann Street',
    category: 'Outdoor',
    previewImage: creativeAssetUrl('/creatives/env-parisian-street.jpg'),
    promptDirective:
      'Quiet European Haussmann limestone boulevard with wrought-iron balconies and clean stone sidewalk, soft overcast editorial daylight.',
  },
  {
    id: 'courtyard-cafe',
    name: 'Minimalist Courtyard Cafe',
    category: 'Outdoor',
    previewImage: creativeAssetUrl('/creatives/env-courtyard-cafe.jpg'),
    promptDirective:
      'Sunlit minimalist European stone courtyard cafe terrace with warm stone walls and dappled natural tree shadows, grounded lifestyle realism.',
  },
  {
    id: 'glass-conservatory',
    name: 'Botanical Glass Conservatory',
    category: 'Venue',
    previewImage: creativeAssetUrl('/creatives/env-glass-conservatory.jpg'),
    promptDirective:
      'Airy black-iron and glass botanical conservatory atrium with soft diffused overhead daylight, clean stone floor, and subtle indoor greenery.',
  },
  {
    id: 'heritage-palace',
    name: 'Heritage Sandstone Palace',
    category: 'Venue',
    previewImage: creativeAssetUrl('/creatives/env-heritage-palace.jpg'),
    promptDirective:
      'Sunlit heritage carved sandstone palace courtyard with graceful arches and warm golden architectural bounce light, clean sandstone floor.',
  },
];

export function resolveEnvironmentPrompt(backdropName: string): string {
  const found = STUDIO_ENVIRONMENTS.find(
    (env) => env.name.toLowerCase() === backdropName.trim().toLowerCase()
  );
  if (found) {
    return `${found.name} (${found.category}) — ${found.promptDirective}`;
  }
  return `${backdropName}, balanced editorial lighting, natural floor plane and cast shadows, sharp focus`;
}
