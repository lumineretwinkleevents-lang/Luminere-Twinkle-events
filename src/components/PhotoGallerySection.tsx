import {
  Box,
  Expand,
  ImagePlus,
  Mail,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { EventPhoto, WhatsAppConfig } from '../types/events';
import {
  buildMailtoUrl,
  buildWhatsAppUrl,
  getMailtoTargetProps,
  INSTAGRAM_URL,
} from '../utils/storage';
import { InstagramIcon } from './InstagramIcon';
import { WhatsAppIcon } from './WhatsAppIcon';

interface PhotoGallerySectionProps {
  photos: EventPhoto[];
  whatsappConfig: WhatsAppConfig;
  isOwner: boolean;
  hasHiddenDefaults: boolean;
  onOpenUploadModal: () => void;
  onReplacePhoto: (photo: EventPhoto) => void;
  onDeletePhoto: (id: string) => void;
  onRestoreDefaults: () => void;
  onSelectPhotoLightbox: (photo: EventPhoto) => void;
  onViewIn3D: (photoId: string) => void;
}

function ResilientEventImage({
  src,
  alt,
  title,
}: {
  src: string;
  alt: string;
  title: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#1D1928] to-[#0B0A10] p-6 text-center">
        <Sparkles className="w-7 h-7 text-[#E5B869] mb-2" />
        <span className="font-display text-lg text-[#F5EFE6]">{title}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
    />
  );
}

export function PhotoGallerySection({
  photos,
  whatsappConfig,
  isOwner,
  hasHiddenDefaults,
  onOpenUploadModal,
  onReplacePhoto,
  onDeletePhoto,
  onRestoreDefaults,
  onSelectPhotoLightbox,
  onViewIn3D,
}: PhotoGallerySectionProps) {
  const filteredPhotos = photos;

  const in3DRotundaIds = useMemo(
    () => new Set(photos.slice(0, 7).map((p) => p.id)),
    [photos],
  );

  return (
    <section
      id="gallery"
      className="py-20 sm:py-24 px-6 border-b border-white/10 bg-[#0B0A10]"
    >
      <div className="max-w-[1280px] mx-auto">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#E5B869] tracking-wide mb-2">
              01. Curated Portfolio &amp; Celebrations
            </p>
            <h2
              className="font-display text-3xl sm:text-5xl font-semibold text-[#F5EFE6] tracking-tight leading-tight"
              style={{ textWrap: 'balance' }}
            >
              Event Photo Gallery
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <span className="text-xs text-[#A9A2B3] tabular-nums">
              {photos.length} {photos.length === 1 ? 'Photograph' : 'Photographs'}
            </span>
            {isOwner && hasHiddenDefaults && (
              <button
                type="button"
                onClick={onRestoreDefaults}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-white/15 bg-[#14121C] hover:bg-[#1D1928] text-[#D3CCD9] hover:text-[#F5EFE6] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#E5B869]" />
                <span>Restore Sample Photos</span>
              </button>
            )}
            {isOwner && (
              <button
                type="button"
                onClick={onOpenUploadModal}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#E5B869] hover:bg-[#F3D9A4] text-[#0B0A10] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5EFE6]"
              >
                <ImagePlus className="w-4 h-4" />
                <span>Add Event Photos</span>
              </button>
            )}
          </div>
        </div>

        {/* Gallery Bar: All + WhatsApp, Mail, and Instagram links */}
        <div
          aria-label="Gallery view and direct contact links"
          className="flex flex-wrap items-center gap-2.5 pb-3 mb-10 border-b border-white/10"
        >
          <span className="px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium bg-[#1D1928] text-[#F3D9A4] border border-[#E5B869]/35 whitespace-nowrap shrink-0">
            All
          </span>

          <a
            href={buildWhatsAppUrl(
              whatsappConfig,
              'Hello Lumière Twinkle Events! I would like to book a bespoke birthday celebration.',
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-white/15 bg-[#14121C] hover:border-[#E5B869]/60 hover:bg-[#1D1928] text-xs sm:text-sm font-medium text-[#F5EFE6] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5B869]"
          >
            <WhatsAppIcon className="w-4 h-4 text-[#25D366] shrink-0" />
            <span>Booking on WhatsApp</span>
          </a>

          <a
            href={buildMailtoUrl(
              whatsappConfig.email,
              'Birthday Celebration Message — Lumière Twinkle Events',
              'Hello Lumière Twinkle Events,\n\nI would like to send a message regarding planning a celebration with your team.\n',
            )}
            {...getMailtoTargetProps()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-white/15 bg-[#14121C] hover:border-[#E5B869]/60 hover:bg-[#1D1928] text-xs sm:text-sm font-medium text-[#F5EFE6] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5B869]"
          >
            <Mail className="w-4 h-4 text-[#E5B869] shrink-0" />
            <span>Message on Mail</span>
          </a>

          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-white/15 bg-[#14121C] hover:border-[#E5B869]/60 hover:bg-[#1D1928] text-xs sm:text-sm font-medium text-[#F5EFE6] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5B869]"
          >
            <InstagramIcon className="w-4 h-4 shrink-0" />
            <span>See Reviews on Instagram</span>
          </a>
        </div>

        {/* Gallery Grid or Empty State */}
        {filteredPhotos.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-[#14121C] py-16 px-6 text-center">
            <p className="font-display text-2xl text-[#F5EFE6] mb-2">
              No event photos yet
            </p>
            <p className="text-sm text-[#A9A2B3] max-w-md mx-auto mb-6">
              {isOwner
                ? 'Upload your own birthday setup, cake table, or floral arch photos to showcase them in the 3D rotunda and gallery.'
                : 'Check back soon for new celebration photography.'}
            </p>
            {isOwner && (
              <button
                type="button"
                onClick={onOpenUploadModal}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#E5B869] hover:bg-[#F3D9A4] text-[#0B0A10] text-sm font-semibold transition-colors cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" />
                <span>Upload Your First Photo</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPhotos.map((photo, index) => {
              const isFeatured = index === 0;
              const isMountedIn3D = in3DRotundaIds.has(photo.id);
              return (
                <article
                  key={photo.id}
                  className={`group relative rounded-xl overflow-hidden border border-white/10 bg-[#14121C] flex flex-col ${
                    isFeatured ? 'md:col-span-2 lg:col-span-2' : ''
                  }`}
                >
                  <div
                    className={`relative w-full overflow-hidden bg-[#14121C] ${
                      isFeatured ? 'aspect-[16/9]' : 'aspect-[4/3]'
                    }`}
                  >
                    <ResilientEventImage
                      src={photo.src}
                      alt={`${photo.title} — ${photo.category}`}
                      title={photo.title}
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />

                    {/* Top-right functional actions */}
                    <div className="absolute top-3 right-3 flex flex-wrap items-center justify-end gap-2">
                      {isMountedIn3D && (
                        <button
                          type="button"
                          onClick={() => onViewIn3D(photo.id)}
                          title="Focus this photo in the 3D Pavilion"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#0B0A10]/85 hover:bg-[#E5B869] text-[#F5EFE6] hover:text-[#0B0A10] border border-white/15 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Box className="w-3.5 h-3.5" />
                          <span>View in 3D</span>
                        </button>
                      )}
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => onReplacePhoto(photo)}
                          title="Replace or edit this photo"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#0B0A10]/85 hover:bg-[#E5B869] text-[#F5EFE6] hover:text-[#0B0A10] border border-white/15 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Replace</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onSelectPhotoLightbox(photo)}
                        aria-label={`Inspect ${photo.title}`}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-[#0B0A10]/85 hover:bg-[#E5B869] text-[#F5EFE6] hover:text-[#0B0A10] border border-white/15 transition-colors cursor-pointer"
                      >
                        <Expand className="w-3.5 h-3.5" />
                      </button>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => onDeletePhoto(photo.id)}
                          aria-label={`Remove ${photo.title}`}
                          title="Remove photo from gallery"
                          className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-[#0B0A10]/85 hover:bg-red-500 text-[#F5EFE6] border border-white/15 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectPhotoLightbox(photo)}
                      className="absolute bottom-0 left-0 right-0 p-5 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#E5B869]"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#E5B869] mb-1">
                        <span>{photo.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{photo.dateLabel}</span>
                      </div>
                      <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#F5EFE6] leading-snug">
                        {photo.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#D3CCD9] line-clamp-2 mt-1">
                        {photo.caption}
                      </p>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
