import { ClothingType, DemographicsCategory } from './api/types';

export interface GarmentSlotSpec {
  id: string;
  label: string;
  required: boolean;
  hint: string;
}

export interface ApparelCategoryItem {
  type: ClothingType;
  displayName: string;
  description: string;
  demographic: DemographicsCategory;
  groupName: string;
  defaultGender: 'WOMEN' | 'MEN' | 'KIDS_GIRLS' | 'KIDS_BOYS' | 'UNISEX';
  slots: GarmentSlotSpec[];
  defaultPrompt: string;
  sampleGarment?: {
    name: string;
    slotId: string;
    url: string;
  };
}

export const APPAREL_ITEMS: Record<ClothingType, ApparelCategoryItem> = {
  // =========================================================================
  // WOMEN'S ETHNIC APPAREL
  // =========================================================================
  SAREE: {
    type: 'SAREE',
    displayName: 'Saree & Pallu Drape',
    description: 'Traditional Indian draped 6-yard saree with pallu and border detailing',
    demographic: 'WOMEN',
    groupName: 'Indian Ethnic Wear',
    defaultGender: 'WOMEN',
    slots: [
      { id: 'saree_main', label: 'Main Saree / Pallu', required: true, hint: 'Flat-lay or ghost mannequin showing pleats & pallu' },
      { id: 'saree_blouse', label: 'Blouse / Choli', required: false, hint: 'Matching or contrasting designer blouse' },
    ],
    defaultPrompt: 'Authentic Banarasi silk saree drape, crisp pleats falling naturally at waist, rich zari pallu resting elegantly over left shoulder, realistic fabric sheen.',
    sampleGarment: {
      name: 'Crimson Banarasi Saree',
      slotId: 'saree_main',
      url: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=600&q=85',
    },
  },
  BLOUSE: {
    type: 'BLOUSE',
    displayName: 'Ethnic Designer Blouse',
    description: 'Cropped ethnic blouse with custom necklines and sleeve embroidery',
    demographic: 'WOMEN',
    groupName: 'Indian Ethnic Wear',
    defaultGender: 'WOMEN',
    slots: [
      { id: 'blouse_front', label: 'Blouse Front', required: true, hint: 'Front view of embroidered blouse' },
      { id: 'blouse_back', label: 'Blouse Back', required: false, hint: 'Back cut-out or tassel tie details' },
    ],
    defaultPrompt: 'Intricate zardozi embroidery blouse, sharp sweetheart neckline, tailored sleeve fit, natural textile tension.',
  },
  LEHNGA_CHOLI: {
    type: 'LEHNGA_CHOLI',
    displayName: 'Lehenga Choli Set',
    description: 'Flared bridal or festive lehenga skirt with fitted choli and dupatta',
    demographic: 'WOMEN',
    groupName: 'Indian Ethnic Wear',
    defaultGender: 'WOMEN',
    slots: [
      { id: 'lehenga_skirt', label: 'Lehenga Skirt', required: true, hint: 'Flared skirt flat-lay or mannequin' },
      { id: 'lehenga_choli', label: 'Choli Top', required: true, hint: 'Fitted choli/blouse flat-lay' },
      { id: 'lehenga_dupatta', label: 'Dupatta Drape', required: false, hint: 'Optional sheer organza or silk dupatta' },
    ],
    defaultPrompt: 'Grand flared raw silk lehenga with 360-degree kalidar flare, intricate hand-embroidered border, tailored choli, flowing dupatta drape.',
    sampleGarment: {
      name: 'Emerald Bridal Lehenga',
      slotId: 'lehenga_skirt',
      url: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=600&q=85',
    },
  },
  KURTI: {
    type: 'KURTI',
    displayName: 'Kurti / Tunic Set',
    description: 'A-line or straight-cut ethnic kurti with matching bottomwear',
    demographic: 'WOMEN',
    groupName: 'Indian Ethnic Wear',
    defaultGender: 'WOMEN',
    slots: [
      { id: 'kurti_top', label: 'Kurti Top', required: true, hint: 'Printed or embroidered kurti flat-lay' },
      { id: 'kurti_bottom', label: 'Bottom (Pants/Palazzo)', required: false, hint: 'Straight pants, churidar, or palazzo' },
      { id: 'dupatta', label: 'Dupatta', required: false, hint: 'Matching stole or dupatta' },
    ],
    defaultPrompt: 'Breezy chanderi cotton kurti with delicate threadwork on yoke, natural drape, tailored cigarette trousers.',
  },
  ANARKALI: {
    type: 'ANARKALI',
    displayName: 'Anarkali Flared Suit',
    description: 'Floor-length or calf-length flared anarkali suit with bodice detailing',
    demographic: 'WOMEN',
    groupName: 'Indian Ethnic Wear',
    defaultGender: 'WOMEN',
    slots: [
      { id: 'anarkali_gown', label: 'Anarkali Gown/Bodice', required: true, hint: 'Full flared anarkali garment' },
      { id: 'anarkali_bottom', label: 'Churidar Bottom', required: false, hint: 'Gathered churidar pants' },
      { id: 'dupatta', label: 'Dupatta', required: false, hint: 'Embroidered dupatta' },
    ],
    defaultPrompt: 'Regal layered georgette anarkali with sweeping flare, fitted bodice, sheer sleeves with gota patti borders.',
  },
  SALWAR_KAMEEZ: {
    type: 'SALWAR_KAMEEZ',
    displayName: 'Salwar Kameez Set',
    description: 'Classic Punjabi salwar suit with pleated salwar and kameez tunic',
    demographic: 'WOMEN',
    groupName: 'Indian Ethnic Wear',
    defaultGender: 'WOMEN',
    slots: [
      { id: 'kameez_top', label: 'Kameez Top', required: true, hint: 'Kameez front flat-lay' },
      { id: 'salwar_bottom', label: 'Salwar Bottom', required: true, hint: 'Pleated salwar or patiala' },
      { id: 'dupatta', label: 'Dupatta', required: false, hint: 'Flowing dupatta' },
    ],
    defaultPrompt: 'Vibrant silk salwar kameez, pleated patiala fall, delicate mirror-work accents, natural lifestyle lighting.',
  },
  SHARARA: {
    type: 'SHARARA',
    displayName: 'Sharara Suit Set',
    description: 'Short kurti or peplum paired with dramatic flared tiered sharara pants',
    demographic: 'WOMEN',
    groupName: 'Indian Ethnic Wear',
    defaultGender: 'WOMEN',
    slots: [
      { id: 'sharara_top', label: 'Kurti / Peplum Top', required: true, hint: 'Fitted top flat-lay' },
      { id: 'sharara_bottom', label: 'Flared Sharara Pants', required: true, hint: 'Tiered flared sharara bottom' },
    ],
    defaultPrompt: 'Pastel festive sharara suit, tiered flared silhouette with golden zari piping, modern luxury palace courtyard lighting.',
  },
  PALAZZO: {
    type: 'PALAZZO',
    displayName: 'Palazzo Suit Set',
    description: 'Comfortable ethnic kurta or crop top paired with wide-leg palazzo pants',
    demographic: 'WOMEN',
    groupName: 'Indian Ethnic Wear',
    defaultGender: 'WOMEN',
    slots: [
      { id: 'palazzo_top', label: 'Top / Kurta', required: true, hint: 'Ethnic top flat-lay' },
      { id: 'palazzo_bottom', label: 'Wide-Leg Palazzo', required: true, hint: 'Flared palazzo trousers' },
    ],
    defaultPrompt: 'Effortless silk-blend palazzo suit, relaxed wide-leg drape, contemporary high-fashion minimalist aesthetics.',
  },
  KAFTAN: {
    type: 'KAFTAN',
    displayName: 'Resort / Ethnic Kaftan',
    description: 'Flowing silhouette with drawstring waist, kimono sleeves, and vibrant prints',
    demographic: 'WOMEN',
    groupName: 'Indian Ethnic Wear',
    defaultGender: 'WOMEN',
    slots: [
      { id: 'kaftan_main', label: 'Kaftan Garment', required: true, hint: 'Full kaftan flat-lay' },
    ],
    defaultPrompt: 'Luxurious silk satin kaftan with bohemian floral print, fluid sleeve drape, cinched waist tassel tie, warm resort sunlight.',
  },
  GOWN: {
    type: 'GOWN',
    displayName: 'Ethnic / Red Carpet Gown',
    description: 'Sweeping evening gown or Indo-Western fusion gown with trail',
    demographic: 'WOMEN',
    groupName: 'Indian Ethnic Wear',
    defaultGender: 'WOMEN',
    slots: [
      { id: 'gown_main', label: 'Full Gown', required: true, hint: 'One-piece evening gown' },
      { id: 'gown_trail', label: 'Trail / Cape Add-on', required: false, hint: 'Sheer cape or detachable trail' },
    ],
    defaultPrompt: 'High-fashion sculpted couture gown with dramatic structural trail, micro-pleated bodice, cinematic studio lighting.',
  },

  // =========================================================================
  // WOMEN'S WESTERN APPAREL
  // =========================================================================
  DRESS: {
    type: 'DRESS',
    displayName: 'Western Dress (Mini/Midi/Maxi)',
    description: 'Contemporary western dress, slip dress, cocktail dress, or wrap dress',
    demographic: 'WOMEN',
    groupName: 'Western Contemporary',
    defaultGender: 'WOMEN',
    slots: [
      { id: 'dress_main', label: 'Dress (Front)', required: true, hint: 'Flat-lay or ghost mannequin of dress' },
      { id: 'dress_back', label: 'Dress (Back/Cutout)', required: false, hint: 'Back strap or zipper details' },
    ],
    defaultPrompt: 'Bias-cut emerald satin slip dress, natural body drape following waist and hips, subtle fabric shimmer, Milanese loft daylight.',
    sampleGarment: {
      name: 'Emerald Silk Midi Dress',
      slotId: 'dress_main',
      url: 'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&w=600&q=85',
    },
  },
  TOP: {
    type: 'TOP',
    displayName: 'Blouse, Crop Top & Knitwear',
    description: 'Women’s designer tops, camisoles, knitwear, and evening blouses',
    demographic: 'WOMEN',
    groupName: 'Western Contemporary',
    defaultGender: 'WOMEN',
    slots: [
      { id: 'top_main', label: 'Top Garment', required: true, hint: 'Blouse or top flat-lay' },
      { id: 'bottom_complement', label: 'Complementary Pants/Skirt', required: false, hint: 'Optional paired trousers or denim' },
    ],
    defaultPrompt: 'Crisp ivory poplin wrap top with exaggerated cuffs, paired with high-waisted tailored trousers, clean editorial focus.',
  },
  T_SHIRT_WOMEN: {
    type: 'T_SHIRT_WOMEN',
    displayName: "Women's Casual T-Shirt",
    description: 'Fitted or oversized casual cotton graphic or plain tee',
    demographic: 'WOMEN',
    groupName: 'Western Contemporary',
    defaultGender: 'WOMEN',
    slots: [
      { id: 'tshirt_front', label: 'T-Shirt Front', required: true, hint: 'T-shirt flat-lay' },
    ],
    defaultPrompt: 'Heavyweight organic cotton jersey t-shirt, relaxed boxy silhouette, crisp ribbed crewneck, effortless street style.',
  },
  SHIRT_WOMEN: {
    type: 'SHIRT_WOMEN',
    displayName: "Women's Tailored Shirt",
    description: 'Silk or cotton button-down shirt with structured collar',
    demographic: 'WOMEN',
    groupName: 'Western Contemporary',
    defaultGender: 'WOMEN',
    slots: [
      { id: 'shirt_front', label: 'Button-Down Shirt', required: true, hint: 'Collared shirt flat-lay' },
    ],
    defaultPrompt: 'Oversized crisp white poplin shirt, unbuttoned collar, rolled sleeves, subtle fabric tension, studio softbox illumination.',
  },
  JUMPSUIT: {
    type: 'JUMPSUIT',
    displayName: 'Tailored Jumpsuit / Playsuit',
    description: 'One-piece wide-leg or utility jumpsuit with belt detail',
    demographic: 'WOMEN',
    groupName: 'Western Contemporary',
    defaultGender: 'WOMEN',
    slots: [
      { id: 'jumpsuit_main', label: 'Full Jumpsuit', required: true, hint: 'One-piece garment flat-lay' },
    ],
    defaultPrompt: 'Architectural crepe jumpsuit with deep V-neckline, wide-leg trousers skimming the floor, cinched belt, powerful runway stance.',
  },
  SKIRT: {
    type: 'SKIRT',
    displayName: 'Skirt (Pleated / Slip / Pencil)',
    description: 'Feminine skirts across mini, midi, and pleated maxi styles',
    demographic: 'WOMEN',
    groupName: 'Western Contemporary',
    defaultGender: 'WOMEN',
    slots: [
      { id: 'skirt_main', label: 'Skirt Garment', required: true, hint: 'Skirt flat-lay' },
      { id: 'top_complement', label: 'Complementary Top', required: false, hint: 'Optional tucked shirt or sweater' },
    ],
    defaultPrompt: 'Pleated metallic accordion midi skirt, dynamic fabric movement during walking stride, paired with cashmere knit.',
  },
  JEANS_WOMEN: {
    type: 'JEANS_WOMEN',
    displayName: "Women's Denim & Jeans",
    description: 'High-waisted, straight, wide-leg, or flare denim trousers',
    demographic: 'WOMEN',
    groupName: 'Western Contemporary',
    defaultGender: 'WOMEN',
    slots: [
      { id: 'jeans_main', label: 'Denim Jeans', required: true, hint: 'Denim flat-lay showing wash and pocket placement' },
    ],
    defaultPrompt: 'Vintage wash rigid cotton denim, clean high-waisted fit, authentic seam fading and hardware, casual Parisian styling.',
  },
  TROUSERS_WOMEN: {
    type: 'TROUSERS_WOMEN',
    displayName: "Women's Tailored Trousers",
    description: 'Pleated front, straight-leg, or wide-leg palazzo trousers',
    demographic: 'WOMEN',
    groupName: 'Western Contemporary',
    defaultGender: 'WOMEN',
    slots: [
      { id: 'trousers_main', label: 'Trousers', required: true, hint: 'Pants flat-lay showing waistband & pleats' },
    ],
    defaultPrompt: 'High-waisted fluid wool trousers with deep front pleats, sharp pressed center crease, pooling cleanly over heels.',
  },
  CO_ORD_SET: {
    type: 'CO_ORD_SET',
    displayName: 'Matching Co-ord 2-Piece Set',
    description: 'Coordinated matching print or textured top and bottom duo',
    demographic: 'WOMEN',
    groupName: 'Western Contemporary',
    defaultGender: 'WOMEN',
    slots: [
      { id: 'coord_top', label: 'Top Piece', required: true, hint: 'Matching top/blazer' },
      { id: 'coord_bottom', label: 'Bottom Piece', required: true, hint: 'Matching skirt/trousers' },
    ],
    defaultPrompt: 'Tailored tweed co-ord set with cropped blazer and matching A-line skirt, gold button accents, high-fashion campaign lighting.',
  },

  // =========================================================================
  // MEN'S APPAREL (TAILORING, CASUAL, STREETWEAR, ETHNIC)
  // =========================================================================
  BLAZER_SUIT: {
    type: 'BLAZER_SUIT',
    displayName: 'Tailored Suit / Blazer Jacket',
    description: 'Double-breasted or single-breasted sartorial suit blazer with lapel roll',
    demographic: 'MEN',
    groupName: "Men's Tailoring & Suiting",
    defaultGender: 'MEN',
    slots: [
      { id: 'blazer_jacket', label: 'Suit Blazer / Jacket', required: true, hint: 'Blazer flat-lay showing lapel, buttons, and canvas roll' },
      { id: 'suit_trousers', label: 'Matching Trousers', required: false, hint: 'Matching tailored trousers' },
      { id: 'inner_shirt', label: 'Dress Shirt / Turtleneck', required: false, hint: 'Crisp collared shirt or fine knitwear' },
    ],
    defaultPrompt: 'Bespoke charcoal wool double-breasted suit, peak lapels, sharp shoulder expression, horn buttons, Savile Row precision tailoring.',
    sampleGarment: {
      name: 'Charcoal Double-Breasted Suit',
      slotId: 'blazer_jacket',
      url: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=600&q=85',
    },
  },
  SHIRT: {
    type: 'SHIRT',
    displayName: "Men's Oxford / Casual Shirt",
    description: 'Crisp button-down dress shirt or relaxed linen casual shirt',
    demographic: 'MEN',
    groupName: "Men's Topwear",
    defaultGender: 'MEN',
    slots: [
      { id: 'shirt_main', label: 'Men’s Shirt', required: true, hint: 'Front flat-lay showing collar and placket' },
    ],
    defaultPrompt: 'Pure linen sky-blue button-down shirt, natural relaxed creases, subtle chest roll, warm Mediterranean sunlight.',
  },
  T_SHIRT: {
    type: 'T_SHIRT',
    displayName: "Men's Heavyweight T-Shirt",
    description: 'Boxy streetwear or classic crewneck heavyweight cotton tee',
    demographic: 'MEN',
    groupName: "Men's Topwear",
    defaultGender: 'MEN',
    slots: [
      { id: 'tshirt_front', label: 'T-Shirt Front', required: true, hint: 'Crewneck t-shirt flat-lay' },
    ],
    defaultPrompt: '280gsm heavyweight combed cotton black t-shirt, clean drop shoulder seam, structured collar band, studio dramatic rim light.',
  },
  POLO: {
    type: 'POLO',
    displayName: "Men's Knit Polo Shirt",
    description: 'Pique cotton or fine-gauge merino knit collared polo',
    demographic: 'MEN',
    groupName: "Men's Topwear",
    defaultGender: 'MEN',
    slots: [
      { id: 'polo_front', label: 'Polo Shirt', required: true, hint: 'Polo flat-lay with collar laid flat' },
    ],
    defaultPrompt: 'Fine merino knit polo shirt in olive green, ribbed hem, genuine mother-of-pearl buttons, clean minimal Scandinavian mood.',
  },
  HOODIE_SWEATSHIRT: {
    type: 'HOODIE_SWEATSHIRT',
    displayName: 'Streetwear Hoodie / Sweatshirt',
    description: 'Fleece-lined oversized hoodie with kangaroo pocket and double-layer hood',
    demographic: 'MEN',
    groupName: "Men's Topwear",
    defaultGender: 'MEN',
    slots: [
      { id: 'hoodie_front', label: 'Hoodie / Sweatshirt', required: true, hint: 'Hoodie flat-lay showing chest print or plain fleece' },
    ],
    defaultPrompt: 'Oversized 450gsm fleece hoodie in washed vintage grey, thick double-lined hood, relaxed slouch drape, Tokyo Shibuya street aesthetic.',
    sampleGarment: {
      name: 'Washed Grey Streetwear Hoodie',
      slotId: 'hoodie_front',
      url: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=600&q=85',
    },
  },
  JACKET_COAT: {
    type: 'JACKET_COAT',
    displayName: 'Jacket, Leather & Overcoat',
    description: 'Wool overcoat, leather biker jacket, bomber jacket, or puffer',
    demographic: 'MEN',
    groupName: "Men's Topwear",
    defaultGender: 'MEN',
    slots: [
      { id: 'jacket_front', label: 'Jacket / Outerwear', required: true, hint: 'Outerwear garment flat-lay' },
      { id: 'inner_layer', label: 'Inner Layer', required: false, hint: 'T-shirt or sweater beneath jacket' },
    ],
    defaultPrompt: 'Supple full-grain leather bomber jacket, silver zip hardware, ribbed cuffs, moody filmic editorial lighting.',
  },
  JEANS: {
    type: 'JEANS',
    displayName: "Men's Denim Jeans",
    description: 'Selvedge, straight-leg, slim, or relaxed skater denim',
    demographic: 'MEN',
    groupName: "Men's Bottomwear",
    defaultGender: 'MEN',
    slots: [
      { id: 'jeans_front', label: 'Men’s Jeans', required: true, hint: 'Denim flat-lay' },
    ],
    defaultPrompt: '14oz raw selvedge indigo denim jeans, straight-leg cut, subtle honeycombs and whiskers, paired with clean leather boots.',
  },
  TROUSERS: {
    type: 'TROUSERS',
    displayName: "Men's Chinos & Formal Trousers",
    description: 'Tailored dress trousers, pleat-front pants, or utility cargos',
    demographic: 'MEN',
    groupName: "Men's Bottomwear",
    defaultGender: 'MEN',
    slots: [
      { id: 'trousers_front', label: 'Trousers / Chinos', required: true, hint: 'Trousers flat-lay' },
    ],
    defaultPrompt: 'Single-pleat tailored trousers in sand beige wool-cotton blend, relaxed taper, pressed center crease.',
  },
  SHORTS: {
    type: 'SHORTS',
    displayName: "Men's Casual / Tailored Shorts",
    description: 'Chino shorts, linen drawstring shorts, or athletic swim shorts',
    demographic: 'MEN',
    groupName: "Men's Bottomwear",
    defaultGender: 'MEN',
    slots: [
      { id: 'shorts_front', label: 'Shorts', required: true, hint: 'Shorts flat-lay' },
    ],
    defaultPrompt: 'Tailored linen shorts hitting just above knee, drawstring waistband, breezy summer resort vibe.',
  },
  TRACKSUIT: {
    type: 'TRACKSUIT',
    displayName: 'Tracksuit / Activewear Set',
    description: 'Sportswear track jacket and matching joggers',
    demographic: 'MEN',
    groupName: "Men's Bottomwear",
    defaultGender: 'MEN',
    slots: [
      { id: 'track_top', label: 'Track Jacket', required: true, hint: 'Zip jacket flat-lay' },
      { id: 'track_bottom', label: 'Track Pants / Joggers', required: true, hint: 'Matching sweatpants flat-lay' },
    ],
    defaultPrompt: 'Technical nylon tracksuit with subtle piping accents, athletic posture, modern gym studio aesthetic.',
  },

  // Men's Ethnic
  KURTA_MEN: {
    type: 'KURTA_MEN',
    displayName: "Men's Kurta & Pajama",
    description: 'Classic silk or linen kurta with mandarin collar and pajama',
    demographic: 'MEN',
    groupName: "Men's Ethnic Wear",
    defaultGender: 'MEN',
    slots: [
      { id: 'kurta_top', label: 'Kurta Garment', required: true, hint: 'Men’s kurta flat-lay' },
      { id: 'kurta_bottom', label: 'Churidar / Pajama', required: false, hint: 'Cotton or silk pajama' },
    ],
    defaultPrompt: 'Raw silk men’s kurta in ivory, subtle threadwork on placket, mandarin collar closure, regal festive courtyard portrait.',
  },
  SHERWANI: {
    type: 'SHERWANI',
    displayName: 'Regal Wedding Sherwani',
    description: 'Groom wedding sherwani with brocade weave, stole, and safa',
    demographic: 'MEN',
    groupName: "Men's Ethnic Wear",
    defaultGender: 'MEN',
    slots: [
      { id: 'sherwani_coat', label: 'Sherwani Coat', required: true, hint: 'Embroidered sherwani coat flat-lay' },
      { id: 'sherwani_bottom', label: 'Churidar / Dhoti', required: false, hint: 'Silk churidar bottom' },
      { id: 'stole', label: 'Stole / Dupatta', required: false, hint: 'Velvet or silk stole' },
    ],
    defaultPrompt: 'Handcrafted gold zardozi sherwani on rich cream jamawar silk, royal heritage palace pillar backdrop, dignified poise.',
  },
  NEHRU_JACKET: {
    type: 'NEHRU_JACKET',
    displayName: 'Nehru / Modi Bandi Jacket',
    description: 'Sleeveless tailored ethnic jacket worn over kurta or shirt',
    demographic: 'MEN',
    groupName: "Men's Ethnic Wear",
    defaultGender: 'MEN',
    slots: [
      { id: 'nehru_jacket', label: 'Nehru Jacket', required: true, hint: 'Sleeveless jacket flat-lay' },
      { id: 'inner_kurta', label: 'Underneath Kurta/Shirt', required: false, hint: 'Kurta or shirt flat-lay' },
    ],
    defaultPrompt: 'Textured matka silk Nehru jacket in deep burgundy, welt pockets, brass buttons, worn over crisp white linen kurta.',
  },

  // =========================================================================
  // KIDS' APPAREL (BOYS, GIRLS, TODDLERS)
  // =========================================================================
  KIDS_TSHIRT: {
    type: 'KIDS_TSHIRT',
    displayName: "Kids' Graphic / Polo T-Shirt",
    description: 'Cheerful and playful children’s t-shirt in soft organic cotton',
    demographic: 'KIDS',
    groupName: "Kids' Apparel",
    defaultGender: 'KIDS_BOYS',
    slots: [
      { id: 'kids_tee_front', label: 'Kids T-Shirt', required: true, hint: 'T-shirt flat-lay' },
    ],
    defaultPrompt: 'Vibrant organic cotton kids t-shirt, cheerful playful smile, natural bright daylight studio, candid cheerful child model.',
  },
  KIDS_SHIRT: {
    type: 'KIDS_SHIRT',
    displayName: "Boys' Casual / Party Shirt",
    description: 'Smart printed or checked shirt for young boys',
    demographic: 'KIDS',
    groupName: "Kids' Apparel",
    defaultGender: 'KIDS_BOYS',
    slots: [
      { id: 'kids_shirt_front', label: 'Boy’s Shirt', required: true, hint: 'Shirt flat-lay' },
    ],
    defaultPrompt: 'Smart casual linen-blend boy’s button-down shirt, rolled sleeves, playful cheerful expression, bright soft studio light.',
  },
  KIDS_DRESS: {
    type: 'KIDS_DRESS',
    displayName: "Girls' Party Frock / Floral Dress",
    description: 'Whimsical floral print or tulle party dress for girls',
    demographic: 'KIDS',
    groupName: "Kids' Apparel",
    defaultGender: 'KIDS_GIRLS',
    slots: [
      { id: 'kids_dress_main', label: 'Girl’s Dress / Frock', required: true, hint: 'Dress flat-lay showing skirts & bow' },
    ],
    defaultPrompt: 'Pastel tulle party frock for young girl, ribbon waistband, soft natural fabric movement, cheerful playful laughter, warm garden light.',
  },
  KIDS_KURTA: {
    type: 'KIDS_KURTA',
    displayName: "Kids' Festive Kurta Set",
    description: 'Festive cotton or silk mini kurta pajama for boys or girls',
    demographic: 'KIDS',
    groupName: "Kids' Apparel",
    defaultGender: 'KIDS_BOYS',
    slots: [
      { id: 'kids_kurta_main', label: 'Kids Kurta', required: true, hint: 'Kurta flat-lay' },
      { id: 'kids_pajama', label: 'Pajama / Dhoti', required: false, hint: 'Matching bottom' },
    ],
    defaultPrompt: 'Bright yellow festive cotton kurta pajama for child, golden block print motifs, joyful festive mood, candid natural child smile.',
  },
  KIDS_LEHENGA: {
    type: 'KIDS_LEHENGA',
    displayName: "Girls' Festive Mini Lehenga",
    description: 'Adorable festive lehenga choli for young girls with light dupatta',
    demographic: 'KIDS',
    groupName: "Kids' Apparel",
    defaultGender: 'KIDS_GIRLS',
    slots: [
      { id: 'kids_lehenga_skirt', label: 'Mini Lehenga Skirt', required: true, hint: 'Skirt flat-lay' },
      { id: 'kids_lehenga_top', label: 'Choli Top', required: true, hint: 'Choli top flat-lay' },
    ],
    defaultPrompt: 'Lightweight pink silk festive lehenga for girl, delicate gota border, comfortable non-restricting fit, bright cheerful studio portrait.',
  },
  KIDS_SHORTS: {
    type: 'KIDS_SHORTS',
    displayName: "Kids' Shorts / Dungarees",
    description: 'Casual denim or cotton play shorts for children',
    demographic: 'KIDS',
    groupName: "Kids' Apparel",
    defaultGender: 'KIDS_BOYS',
    slots: [
      { id: 'kids_shorts_main', label: 'Kids Shorts', required: true, hint: 'Shorts flat-lay' },
    ],
    defaultPrompt: 'Comfortable elastic-waist cotton twill kids shorts, playful casual setting, authentic child energy.',
  },
  ROMPER: {
    type: 'ROMPER',
    displayName: 'Toddler Romper / Onesie',
    description: 'Soft organic cotton one-piece baby or toddler romper',
    demographic: 'KIDS',
    groupName: "Kids' Apparel",
    defaultGender: 'KIDS_GIRLS',
    slots: [
      { id: 'romper_main', label: 'Romper / Onesie', required: true, hint: 'One-piece romper flat-lay' },
    ],
    defaultPrompt: 'Ultra-soft waffle knit organic cotton romper, gentle warm nursery ambient lighting, sweet and natural toddler pose.',
  },
  DUNGAREES: {
    type: 'DUNGAREES',
    displayName: 'Kids Denim Dungarees Set',
    description: 'Classic denim overalls paired with inner t-shirt',
    demographic: 'KIDS',
    groupName: "Kids' Apparel",
    defaultGender: 'KIDS_BOYS',
    slots: [
      { id: 'dungarees_main', label: 'Dungarees Overalls', required: true, hint: 'Overalls flat-lay' },
      { id: 'inner_tee', label: 'Inner T-Shirt', required: false, hint: 'Striped or plain tee' },
    ],
    defaultPrompt: 'Classic washed denim kids dungarees with metal buckle straps, striped cotton tee underneath, playful creative studio backdrop.',
  },

  // =========================================================================
  // UNIVERSAL & CUSTOM SETS
  // =========================================================================
  PAIR: {
    type: 'PAIR',
    displayName: 'Universal 2-Piece Ensemble',
    description: 'Any matching or contrasting Topwear + Bottomwear combination',
    demographic: 'UNIVERSAL',
    groupName: 'Universal Sets',
    defaultGender: 'UNISEX',
    slots: [
      { id: 'pair_top', label: 'Top Garment', required: true, hint: 'Shirt, jacket, blouse, or sweater' },
      { id: 'pair_bottom', label: 'Bottom Garment', required: true, hint: 'Pants, skirt, denim, or shorts' },
    ],
    defaultPrompt: 'High-end contemporary fashion silhouette, seamless integration between top and bottom garment, natural physical gravity and drapery.',
  },
  TOPWEAR: {
    type: 'TOPWEAR',
    displayName: 'Universal Topwear Only',
    description: 'Single upper-body garment for any gender or demographic',
    demographic: 'UNIVERSAL',
    groupName: 'Universal Sets',
    defaultGender: 'UNISEX',
    slots: [
      { id: 'top_main', label: 'Topwear Garment', required: true, hint: 'Upper body garment flat-lay' },
    ],
    defaultPrompt: 'Precision-rendered topwear with authentic fabric texture, neckline contour, and shoulder drape.',
  },
  BOTTOMWEAR: {
    type: 'BOTTOMWEAR',
    displayName: 'Universal Bottomwear Only',
    description: 'Single lower-body garment for any gender or demographic',
    demographic: 'UNIVERSAL',
    groupName: 'Universal Sets',
    defaultGender: 'UNISEX',
    slots: [
      { id: 'bottom_main', label: 'Bottomwear Garment', required: true, hint: 'Lower body garment flat-lay' },
    ],
    defaultPrompt: 'Flawlessly tailored bottomwear with accurate seam rise, drape, fabric weight, and hemline pooling.',
  },
  FULL_BODY_SET: {
    type: 'FULL_BODY_SET',
    displayName: 'Head-to-Toe Complete Outfit',
    description: 'Full-body coordinated outfit including outerwear and styling',
    demographic: 'UNIVERSAL',
    groupName: 'Universal Sets',
    defaultGender: 'UNISEX',
    slots: [
      { id: 'full_outfit', label: 'Complete Outfit', required: true, hint: 'Head-to-toe full apparel layout' },
    ],
    defaultPrompt: 'Complete editorial fashion ensemble, harmonious color palette, cinematic lighting, Vogue runway presentation.',
  },
};

/**
 * Helper to fetch apparel items grouped by demographic
 */
export function getApparelItemsByDemographic(demographic: DemographicsCategory): ApparelCategoryItem[] {
  return Object.values(APPAREL_ITEMS).filter(
    (item) => item.demographic === demographic || item.demographic === 'UNIVERSAL'
  );
}

/**
 * Master Presets across Men, Women, and Kids for immediate 1-click test drives
 */
export const MASTER_PRESETS = [
  // Men's Tailoring
  {
    name: 'Bespoke Double-Breasted Suit',
    demographic: 'MEN' as DemographicsCategory,
    clothingType: 'BLAZER_SUIT' as ClothingType,
    slotId: 'blazer_jacket',
    gender: 'MEN' as const,
    modelId: 'aarav-patel',
    url: 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=600&q=85',
  },
  // Men's Streetwear
  {
    name: 'Washed Grey Streetwear Hoodie',
    demographic: 'MEN' as DemographicsCategory,
    clothingType: 'HOODIE_SWEATSHIRT' as ClothingType,
    slotId: 'hoodie_front',
    gender: 'MEN' as const,
    modelId: 'kenji-sato',
    url: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=600&q=85',
  },
  // Women's Ethnic
  {
    name: 'Crimson Banarasi Saree',
    demographic: 'WOMEN' as DemographicsCategory,
    clothingType: 'SAREE' as ClothingType,
    slotId: 'saree_main',
    gender: 'WOMEN' as const,
    modelId: 'priya-sharma',
    url: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=600&q=85',
  },
  // Women's Western
  {
    name: 'Emerald Silk Slip Midi Dress',
    demographic: 'WOMEN' as DemographicsCategory,
    clothingType: 'DRESS' as ClothingType,
    slotId: 'dress_main',
    gender: 'WOMEN' as const,
    modelId: 'chloe-dubois',
    url: 'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&w=600&q=85',
  },
  // Women's Bridal Lehenga
  {
    name: 'Emerald Raw Silk Bridal Lehenga',
    demographic: 'WOMEN' as DemographicsCategory,
    clothingType: 'LEHNGA_CHOLI' as ClothingType,
    slotId: 'lehenga_skirt',
    gender: 'WOMEN' as const,
    modelId: 'ananya-roy',
    url: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=600&q=85',
  },
  // Kids Girl Dress
  {
    name: 'Girl’s Floral Party Frock',
    demographic: 'KIDS' as DemographicsCategory,
    clothingType: 'KIDS_DRESS' as ClothingType,
    slotId: 'kids_dress_main',
    gender: 'KIDS_GIRLS' as const,
    modelId: 'zoe-kids',
    url: 'https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?auto=format&fit=crop&w=600&q=85',
  },
];
