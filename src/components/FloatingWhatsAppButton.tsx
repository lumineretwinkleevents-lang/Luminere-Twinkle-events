import { WhatsAppConfig } from '../types/events';
import { buildWhatsAppUrl } from '../utils/storage';
import { WhatsAppIcon } from './WhatsAppIcon';

interface FloatingWhatsAppButtonProps {
  whatsappConfig: WhatsAppConfig;
}

export function FloatingWhatsAppButton({
  whatsappConfig,
}: FloatingWhatsAppButtonProps) {
  const url = buildWhatsAppUrl(whatsappConfig);

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Booking on WhatsApp with Lumière Twinkle Events at ${whatsappConfig.displayPhone}`}
      className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2.5 h-11 px-4 rounded-xl bg-[#25D366] hover:bg-[#22c35e] text-[#0B0A10] text-xs sm:text-sm font-semibold shadow-2xl transition-transform duration-150 hover:-translate-y-0.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5EFE6]"
    >
      <WhatsAppIcon className="w-4 h-4 shrink-0" />
      <span className="hidden sm:inline">Booking on WhatsApp</span>
    </a>
  );
}
