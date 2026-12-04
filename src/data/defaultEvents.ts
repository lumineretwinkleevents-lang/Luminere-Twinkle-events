import {
  ClientTestimonial,
  EventPhoto,
  PartyExperience,
} from '../types/events';

export const DEFAULT_EVENT_PHOTOS: EventPhoto[] = [
  {
    id: 'curated-grand-soiree',
    title: 'Candlelit 30th Courtyard Dinner',
    category: 'Milestone Birthdays',
    dateLabel: 'Autumn 2026',
    caption:
      'Long oak dining table dressed in ivory garden roses, crystal coupes, and warm brass taper candlesticks beneath courtyard twinkle canopies.',
    src: '/src/assets/images/event_grand_soiree_1795954836192.jpg',
    isCustom: false,
    createdAt: 1795954836192,
  },
  {
    id: 'curated-floral-arch',
    title: 'White Orchid Arch & Champagne Tower',
    category: 'Twilight Soirées',
    dateLabel: 'Summer 2026',
    caption:
      'Asymmetrical white phalaenopsis orchid and blush rose sculpture framing a five-tier crystal champagne coupe tower at dusk.',
    src: '/src/assets/images/event_floral_arch_1795954836508.jpg',
    isCustom: false,
    createdAt: 1795954836508,
  },
  {
    id: 'curated-kids-wonderland',
    title: 'Garden Canopy Children’s Picnic',
    category: 'Kids Wonderland',
    dateLabel: 'Spring 2026',
    caption:
      'Handcrafted low oak picnic table inside a scalloped canvas pavilion with ceramic tableware, linen floor cushions, and wildflower posies.',
    src: '/src/assets/images/event_kids_wonderland_1795954839725.jpg',
    isCustom: false,
    createdAt: 1795954839725,
  },
  {
    id: 'curated-rooftop-twilight',
    title: 'Skyline Lantern Birthday Lounge',
    category: 'Twilight Soirées',
    dateLabel: 'Late Summer 2026',
    caption:
      'Rooftop terrace illuminated by warm rice-paper lanterns, midnight velvet banquettes, and an artisan marble grazing spread.',
    src: '/src/assets/images/event_rooftop_twilight_1795954837690.jpg',
    isCustom: false,
    createdAt: 1795954837690,
  },
  {
    id: 'curated-cake-table',
    title: 'Pressed Botanical Three-Tier Cake',
    category: 'Custom Cakes & Florals',
    dateLabel: 'Winter 2026',
    caption:
      'Sculptural white buttercream centerpiece adorned with pressed pansies and tall beeswax tapers on a fluted travertine plinth.',
    src: '/src/assets/images/event_cake_table_1795954837865.jpg',
    isCustom: false,
    createdAt: 1795954837865,
  },
];

export const PARTY_EXPERIENCES: PartyExperience[] = [
  {
    index: '01.',
    iconKey: 'cake',
    title: 'Birthday Events',
    subtitle: '21st · 30th · 40th · Milestone Dinners',
    description:
      'Themed celebrations designed around the guest of honor, from candlelit dinners to vibrant balloon pavilions.',
    deliverables: [
      '3D spatial floorplan & lighting design',
      'Custom balloon arch & floral styling',
      'Full venue setup & midnight strike',
    ],
    guestRange: '16 – 120 Guests',
  },
  {
    index: '02.',
    iconKey: 'gem',
    title: 'Wedding Planning',
    subtitle: 'Full-Service Luxury Celebrations',
    description:
      'End-to-end planning, floral stage architecture, and guest hospitality for a wedding that feels entirely yours.',
    deliverables: [
      'Bespoke mandap & floral arch design',
      'Vendor curation & timeline management',
      'On-site production direction',
    ],
    guestRange: '50 – 500 Guests',
  },
  {
    index: '03.',
    iconKey: 'heart',
    title: 'Engagement',
    subtitle: 'Romantic Ring Ceremonies',
    description:
      'Romantic decor, crystal chandeliers, and custom stage styling crafted for the moment you say yes.',
    deliverables: [
      'Floral ring & candlelit backdrop',
      'Warm ambient lighting choreography',
      'Sweetheart seating & plinth florals',
    ],
    guestRange: '30 – 200 Guests',
  },
  {
    index: '04.',
    iconKey: 'party',
    title: 'Reception',
    subtitle: 'Grand Evening Galas',
    description:
      'Grand, luminous receptions built around your celebration story with champagne towers and live entertainment staging.',
    deliverables: [
      'Grand entrance & stage lighting',
      'Velvet lounge clusters & dining tables',
      'Crystal champagne coupe tower',
    ],
    guestRange: '60 – 400 Guests',
  },
  {
    index: '05.',
    iconKey: 'baby',
    title: 'Baby Shower',
    subtitle: 'Pastel Canopies & Welcome Parties',
    description:
      'Soft, joyful balloon and floral setups tailored to welcome your little one with warmth and elegance.',
    deliverables: [
      'Pastel organic balloon garland arch',
      'Custom dessert cart & cake plinth',
      'Keepsake photo corner styling',
    ],
    guestRange: '15 – 75 Guests',
  },
  {
    index: '06.',
    iconKey: 'sun',
    title: 'Haldi & Mehendi',
    subtitle: 'Vibrant Pre-Wedding Rituals',
    description:
      'Vibrant, tradition-rich marigold, cane, and floral styling crafted for joyful daytime pre-wedding celebrations.',
    deliverables: [
      'Fresh marigold & jasmine installations',
      'Canopy seating & colorful cushions',
      'Traditional brass & floral photo swing',
    ],
    guestRange: '25 – 150 Guests',
  },
  {
    index: '07.',
    iconKey: 'briefcase',
    title: 'Corporate Events',
    subtitle: 'Launches · Galas · Team Milestones',
    description:
      'Polished, on-brand spatial experiences for executive dinners, product launches, and annual company celebrations.',
    deliverables: [
      'Branded stage & lighting atmosphere',
      'Cocktail lounge & banquet layouts',
      'Seamless guest flow coordination',
    ],
    guestRange: '20 – 300 Guests',
  },
  {
    index: '08.',
    iconKey: 'plane',
    title: 'Destination Celebrations',
    subtitle: 'Resorts · Private Villas · Estates',
    description:
      'Full-service celebration production wherever your milestone takes you, handled from initial concept to final toast.',
    deliverables: [
      'Multi-day venue & decor logistics',
      'Coordinated welcome & farewell dinners',
      'Dedicated on-site production crew',
    ],
    guestRange: '30 – 250 Guests',
  },
  {
    index: '09.',
    iconKey: 'moon',
    title: 'Twilight Rooftop Lounges',
    subtitle: 'Dusk Terraces & Velvet Bars',
    description:
      'Warm rice-paper lantern canopies, velvet modular lounge seating, and skyline bar setups engineered for evening mingling.',
    deliverables: [
      'Overhead warm lantern & starlight rigging',
      'Velvet banquette seating & marble tables',
      'Custom cocktail menu signage',
    ],
    guestRange: '25 – 150 Guests',
  },
  {
    index: '10.',
    iconKey: 'sparkles',
    title: 'Bespoke Decoration',
    subtitle: 'Cakes · Florals · Balloon Arches',
    description:
      'Statement focal installations combining multi-tier custom cakes, fluted travertine plinths, and fresh floral arches.',
    deliverables: [
      'Multi-tier custom cake coordination',
      'Fluted stone & brass plinth rentals',
      'Fresh seasonal floral & balloon styling',
    ],
    guestRange: 'Intimate to Grand',
  },
  {
    index: '11.',
    iconKey: 'camera',
    title: 'Photography Coordination',
    subtitle: 'Editorial Photo & Film Teams',
    description:
      'Seamless coordination with trusted photographers and videographers so every golden-hour moment is captured.',
    deliverables: [
      'Lighting cues synced for photography',
      'Curated portrait backdrop staging',
      'Shot-list & timeline alignment',
    ],
    guestRange: 'All Celebrations',
  },
  {
    index: '12.',
    iconKey: 'clipboard',
    title: 'Event Consultation',
    subtitle: 'Vision · Styling · Budget Planning',
    description:
      'Expert 1-on-1 guidance to shape your celebration theme, color palette, guest flow, and decor within your budget.',
    deliverables: [
      'Custom moodboard & color palette',
      'Venue walkthrough & space layout',
      'Transparent itemised production plan',
    ],
    guestRange: 'Private Session',
  },
];

export const CLIENT_TESTIMONIALS: ClientTestimonial[] = [
  {
    quote:
      'Walking into the courtyard felt like stepping inside a warm film set. Every brass taper and orchid stem was placed with quiet precision, and our guests talked about the tablescape for months.',
    author: 'Amara & Julian Vance',
    occasion: '35th Courtyard Birthday Dinner · 48 Guests',
    outcome: 'Full floral canopy & four-course candlelit styling completed in 4 hours',
  },
  {
    quote:
      'Instead of plastic party clutter, Lumière Twinkle built a canvas garden pavilion with real timber tables and wildflowers. Both the children and the parents never wanted to leave.',
    author: 'Claire Lin-Desai',
    occasion: '4th Birthday Garden Picnic · 28 Guests',
    outcome: 'Custom canopy lounge, dessert plinth, and keepsake station',
  },
  {
    quote:
      'Planning everything over WhatsApp was effortless. They sent layout previews, matched our rooftop terrace lighting to dusk, and had the champagne tower ready before the first guest arrived.',
    author: 'Marcus & Elena Thorne',
    occasion: '40th Rooftop Cocktail Soirée · 85 Guests',
    outcome: 'Lantern rigging, velvet lounge seating, and champagne tower production',
  },
  {
    quote:
      'From the engagement florals to the warm lighting around the cake table, everything looked like it came straight out of an editorial magazine. Completely stress-free for our family.',
    author: 'Ananya & Kabir Mehta',
    occasion: 'Engagement & Milestone Celebration · 110 Guests',
    outcome: 'Full floral arch, gold chandelier rigging, and cake stage styling',
  },
];
