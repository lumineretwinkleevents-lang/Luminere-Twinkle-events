import { Box, X } from 'lucide-react';
import { useEffect } from 'react';
import { EventPhoto, WhatsAppConfig } from '../types/events';
import { buildWhatsAppUrl } from '../utils/storage';
import { WhatsAppIcon } from './WhatsAppIcon';

interface PhotoLightboxModalProps {
  photo: EventPhoto | null;
  whatsappConfig: WhatsAppConfig;
  canViewIn3D: boolean;
  onClose: () => void;
  onViewIn3D: (photoId: string) => void;
}

export function PhotoLightboxModal({
  photo,
  whatsappConfig,
  canViewIn3D,
  onClose,
  onViewIn3D,
}: PhotoLightboxModalProps) {
  useEffect(() => {
    if (!photo) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [photo, onClose]);

  if (!photo) return null;

  const inquiryText = `Hello Lumière Twinkle Events! I love the "${photo.title}" (${photo.category}) setup from your gallery and would like to inquire about booking a similar birthday celebration.`;
  const whatsappUrl = buildWhatsAppUrl(whatsappConfig, inquiryText);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lightbox-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 sm:p-8"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl rounded-2xl bg-[#14121C] border border-white/15 overflow-hidden shadow-2xl">
        <div className="relative bg-[#0B0A10] max-h-[65vh] flex items-center justify-center overflow-hidden">
          <img
            src={photo.src}
            alt={photo.title}
            referrerPolicy="no-referrer"
            className="w-full max-h-[65vh] object-contain"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close photo lightbox"
            className="absolute top-4 right-4 w-10 h-10 rounded-lg bg-[#0B0A10]/85 border border-white/15 text-[#F5EFE6] hover:bg-[#E5B869] hover:text-[#0B0A10] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#E5B869] mb-1">
              <span>{photo.category}</span>
              <span aria-hidden="true">·</span>
              <span>{photo.dateLabel}</span>
            </div>
            <h3
              id="lightbox-title"
              className="font-display text-2xl sm:text-3xl font-semibold text-[#F5EFE6]"
            >
              {photo.title}
            </h3>
            <p className="text-sm text-[#A9A2B3] mt-1 max-w-xl">
              {photo.caption}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {canViewIn3D && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onViewIn3D(photo.id);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-white/15 bg-[#0B0A10] hover:bg-[#1D1928] text-sm font-medium text-[#F5EFE6] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Box className="w-4 h-4 text-[#E5B869]" />
                <span>View in 3D</span>
              </button>
            )}
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#E5B869] hover:bg-[#F3D9A4] text-[#0B0A10] text-sm font-semibold whitespace-nowrap shrink-0"
            >
              <WhatsAppIcon className="w-4 h-4" />
              <span>Book This Style</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
