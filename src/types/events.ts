export type EventCategory =
  | 'Milestone Birthdays'
  | 'Kids Wonderland'
  | 'Twilight Soirées'
  | 'Custom Cakes & Florals';

export interface EventPhoto {
  id: string;
  title: string;
  category: EventCategory;
  dateLabel: string;
  caption: string;
  src: string;
  isCustom?: boolean;
  createdAt: number;
}

export interface WhatsAppConfig {
  phoneNumber: string;
  displayPhone: string;
  defaultGreeting: string;
  studioLocation: string;
  email: string;
}

export type CameraPreset = 'overview' | 'cake' | 'rotunda' | 'chandelier';

export type LightingMood = 'candlelight' | 'champagne' | 'midnight';

export type ServiceIconKey =
  | 'cake'
  | 'gem'
  | 'heart'
  | 'sparkles'
  | 'baby'
  | 'briefcase'
  | 'sun'
  | 'plane'
  | 'camera'
  | 'moon'
  | 'party'
  | 'clipboard';

export interface PartyExperience {
  index: string;
  title: string;
  subtitle: string;
  description: string;
  deliverables: string[];
  guestRange: string;
  iconKey?: ServiceIconKey;
  featuredSpan?: boolean;
}

export interface ClientTestimonial {
  quote: string;
  author: string;
  occasion: string;
  outcome: string;
}

export interface BookingRecord {
  id: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  occasion: string;
  eventLocation?: string;
  guestCount?: string;
  preferredDate: string;
  preferredDateKey?: string;
  timeWindow: string;
  notes: string;
  source: string;
  createdAt: number;
  status: 'new' | 'contacted';
  emailedDirectly: boolean;
}

export interface CustomerReview {
  id: string;
  author: string;
  occasion?: string;
  rating: number;
  quote: string;
  dateLabel: string;
  createdAt: number;
  isCustom?: boolean;
}
