import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { WhatsAppConfig } from '../types/events';
import { buildWhatsAppUrl } from '../utils/storage';
import { BrandLogo } from './BrandLogo';
import { WhatsAppIcon } from './WhatsAppIcon';

interface TopNavProps {
  whatsappConfig: WhatsAppConfig;
}

export function TopNav({ whatsappConfig }: TopNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const whatsappUrl = buildWhatsAppUrl(whatsappConfig);

  return (
    <header className="sticky top-0 z-40 bg-[#0B0A10]/95 border-b border-white/10">
      <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark & Emblem */}
        <a
          href="#pavilion"
          className="inline-flex items-center gap-3 font-display text-2xl font-semibold tracking-tight text-[#F5EFE6] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5B869] rounded"
        >
          <BrandLogo sizeClass="w-9 h-9" />
          <span>Lumière Twinkle</span>
        </a>

        {/* Zone 2: 4 concise single-line navigation links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-8 text-sm font-medium text-[#A9A2B3]"
        >
          <a
            href="#pavilion"
            className="hover:text-[#F5EFE6] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#E5B869]"
          >
            Home
          </a>
          <a
            href="#gallery"
            className="hover:text-[#F5EFE6] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#E5B869]"
          >
            Event Photos
          </a>
          <a
            href="#experiences"
            className="hover:text-[#F5EFE6] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#E5B869]"
          >
            Experiences
          </a>
          <a
            href="#availability"
            className="hover:text-[#F5EFE6] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#E5B869]"
          >
            Availability
          </a>
          <a
            href="#reviews"
            className="hover:text-[#F5EFE6] transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:border-[#E5B869]"
          >
            Reviews
          </a>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-[#0B0A10] bg-[#E5B869] hover:bg-[#F3D9A4] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5EFE6]"
          >
            <WhatsAppIcon className="w-4 h-4" />
            <span>Book on WhatsApp</span>
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-white/15 text-[#F5EFE6] hover:bg-white/5 transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Mobile Navigation"
          className="md:hidden border-t border-white/10 bg-[#14121C] px-6 py-4 flex flex-col gap-3 text-sm font-medium text-[#F5EFE6]"
        >
          <a
            href="#pavilion"
            onClick={() => setMobileOpen(false)}
            className="py-2 hover:text-[#E5B869] transition-colors"
          >
            Home
          </a>
          <a
            href="#gallery"
            onClick={() => setMobileOpen(false)}
            className="py-2 hover:text-[#E5B869] transition-colors"
          >
            Event Photos
          </a>
          <a
            href="#experiences"
            onClick={() => setMobileOpen(false)}
            className="py-2 hover:text-[#E5B869] transition-colors"
          >
            Experiences
          </a>
          <a
            href="#availability"
            onClick={() => setMobileOpen(false)}
            className="py-2 hover:text-[#E5B869] transition-colors"
          >
            Availability
          </a>
          <a
            href="#reviews"
            onClick={() => setMobileOpen(false)}
            className="py-2 hover:text-[#E5B869] transition-colors"
          >
            Reviews
          </a>
        </nav>
      )}
    </header>
  );
}
