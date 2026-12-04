import {
  ArrowUpRight,
  CalendarCheck,
  ImagePlus,
  Inbox,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  Share2,
  Unlock,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AddPhotosModal } from './components/AddPhotosModal';
import { AvailabilityCalendarSection } from './components/AvailabilityCalendarSection';
import { BrandLogo } from './components/BrandLogo';
import { ExperiencesSection } from './components/ExperiencesSection';
import { FloatingWhatsAppButton } from './components/FloatingWhatsAppButton';
import { InstagramIcon } from './components/InstagramIcon';
import { OwnerAuthModal } from './components/OwnerAuthModal';
import { OwnerBookingsModal } from './components/OwnerBookingsModal';
import { PavilionCanvas } from './components/PavilionCanvas';
import { PhotoGallerySection } from './components/PhotoGallerySection';
import { PhotoLightboxModal } from './components/PhotoLightboxModal';
import { ReviewsSection } from './components/ReviewsSection';
import { TopNav } from './components/TopNav';
import { WhatsAppIcon } from './components/WhatsAppIcon';
import { DEFAULT_EVENT_PHOTOS } from './data/defaultEvents';
import {
  BookingRecord,
  EventCategory,
  EventPhoto,
  WhatsAppConfig,
} from './types/events';
import {
  buildMailtoUrl,
  buildWhatsAppShareUrl,
  buildWhatsAppUrl,
  DayAvailabilityStatus,
  getMailtoTargetProps,
  INSTAGRAM_URL,
  loadAvailabilityOverrides,
  loadWhatsAppConfig,
  OFFICE_ADDRESS,
  OFFICE_MAPS_URL,
  parsePreferredDateKey,
  saveAvailabilityOverrides,
} from './utils/storage';

interface PhotoApiResponse {
  ok?: boolean;
  customPhotos?: EventPhoto[];
  hiddenDefaultIds?: string[];
  error?: string;
}

interface BookingsApiResponse {
  ok?: boolean;
  emailConfigured?: boolean;
  smtpError?: string;
  ownerEmail?: string;
  bookings?: BookingRecord[];
}

export default function App() {
  const [customPhotos, setCustomPhotos] = useState<EventPhoto[]>([]);
  const [hiddenDefaultIds, setHiddenDefaultIds] = useState<string[]>([]);
  const [whatsappConfig] = useState<WhatsAppConfig>(() =>
    loadWhatsAppConfig(),
  );
  // Owner session token stored strictly in React memory (never localStorage/sessionStorage)
  const [ownerToken, setOwnerToken] = useState<string | null>(null);
  const [ownerModalOpen, setOwnerModalOpen] = useState(false);
  const [ownerModalMode, setOwnerModalMode] = useState<'login' | 'change'>(
    'login',
  );
  const [bookingsModalOpen, setBookingsModalOpen] = useState(false);
  const [bookingsModalTab, setBookingsModalTab] = useState<'dates' | 'all'>('dates');
  const [ownerBookings, setOwnerBookings] = useState<BookingRecord[]>([]);
  const [availabilityOverrides, setAvailabilityOverrides] = useState<
    Record<string, DayAvailabilityStatus>
  >(() => loadAvailabilityOverrides());
  const [emailConfigured, setEmailConfigured] = useState(false);
  const [smtpError, setSmtpError] = useState<string | undefined>(undefined);
  const [serverOwnerEmail, setServerOwnerEmail] = useState(
    'lumineretwinkleevents@gmail.com',
  );

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [photoToReplace, setPhotoToReplace] = useState<EventPhoto | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<EventPhoto | null>(null);
  const [focusedPhotoId, setFocusedPhotoId] = useState<string | null>(null);

  const isOwner = Boolean(ownerToken);

  useEffect(() => {
    void fetch('/api/availability')
      .then(
        (res) =>
          res.json() as Promise<{
            ok?: boolean;
            overrides?: Record<string, DayAvailabilityStatus>;
          }>,
      )
      .then((data) => {
        if (data.ok && data.overrides) {
          setAvailabilityOverrides((prev) => ({ ...prev, ...data.overrides }));
        }
      })
      .catch(() => {
        // Keep local overrides if offline
      });
  }, []);

  const handleSetDateStatus = useCallback(
    (dateKey: string, status: DayAvailabilityStatus) => {
      if (!isOwner || !ownerToken) return;
      setAvailabilityOverrides((prev) => {
        const updated = { ...prev, [dateKey]: status };
        saveAvailabilityOverrides(updated);
        return updated;
      });

      void fetch('/api/availability', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({ dateKey, status }),
      }).catch(() => {
        // Ignore network errors cleanly
      });
    },
    [isOwner, ownerToken],
  );

  const fetchOwnerBookings = useCallback(async (token: string) => {
    try {
      const res = await fetch('/api/bookings', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as BookingsApiResponse;
      if (res.ok && data.ok) {
        setOwnerBookings(data.bookings || []);
        setEmailConfigured(Boolean(data.emailConfigured));
        setSmtpError(data.smtpError);
        if (data.ownerEmail) setServerOwnerEmail(data.ownerEmail);
      }
    } catch {
      // Ignore network failures cleanly
    }
  }, []);

  useEffect(() => {
    if (!ownerToken) {
      setOwnerBookings([]);
      setBookingsModalOpen(false);
      return;
    }
    void fetchOwnerBookings(ownerToken);
  }, [ownerToken, fetchOwnerBookings]);

  // Load shared gallery photos from server so all customers see owner photo updates
  useEffect(() => {
    void fetch('/api/photos')
      .then((res) => res.json() as Promise<PhotoApiResponse>)
      .then((data) => {
        if (data.ok) {
          setCustomPhotos(data.customPhotos || []);
          setHiddenDefaultIds(data.hiddenDefaultIds || []);
        }
      })
      .catch(() => {
        // Fallback to default curated photos if offline
      });
  }, []);

  const allPhotos = useMemo(() => {
    const visibleDefaults = DEFAULT_EVENT_PHOTOS.filter(
      (p) => !hiddenDefaultIds.includes(p.id),
    );
    return [...customPhotos, ...visibleDefaults];
  }, [customPhotos, hiddenDefaultIds]);

  const in3DRotundaIds = useMemo(
    () => new Set(allPhotos.slice(0, 7).map((p) => p.id)),
    [allPhotos],
  );

  const applyPhotoStoreUpdate = (data: PhotoApiResponse) => {
    if (data.customPhotos) setCustomPhotos(data.customPhotos);
    if (data.hiddenDefaultIds) setHiddenDefaultIds(data.hiddenDefaultIds);
  };

  const parsePhotoApiResponse = async (res: Response): Promise<PhotoApiResponse> => {
    const text = await res.text();
    if (!text) return {};
    try {
      return JSON.parse(text) as PhotoApiResponse;
    } catch {
      return {
        ok: false,
        error:
          res.status === 413
            ? 'Uploaded photos are too large. Please try smaller image files or fewer photos at once.'
            : 'Unexpected response from server while saving photos.',
      };
    }
  };

  const handleAddPhotos = async (newPhotos: EventPhoto[]) => {
    if (!isOwner || !ownerToken) return;
    // Upload in small batches of up to 3 photos to keep every request fast and well below size limits
    const batchSize = 3;
    const batches: EventPhoto[][] = [];
    for (let i = 0; i < newPhotos.length; i += batchSize) {
      batches.push(newPhotos.slice(i, i + batchSize));
    }
    // Send from last batch to first so prepended order on server matches queued order
    for (let i = batches.length - 1; i >= 0; i--) {
      const res = await fetch('/api/photos', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({ photos: batches[i] }),
      });
      const data = await parsePhotoApiResponse(res);
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Unable to save uploaded photos.');
      }
      applyPhotoStoreUpdate(data);
    }
  };

  const handleReplacePhotoSubmit = async (
    targetId: string,
    updated: {
      title: string;
      category: EventCategory;
      dateLabel: string;
      caption: string;
      src: string;
    },
  ) => {
    if (!isOwner || !ownerToken) return;
    const res = await fetch(`/api/photos/${encodeURIComponent(targetId)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify(updated),
    });
    const data = await parsePhotoApiResponse(res);
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Unable to update photo.');
    }
    applyPhotoStoreUpdate(data);
  };

  const handleDeletePhoto = async (id: string) => {
    if (!isOwner || !ownerToken) return;
    try {
      const res = await fetch(`/api/photos/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${ownerToken}`,
        },
      });
      const data = (await res.json()) as PhotoApiResponse;
      if (res.ok && data.ok) {
        applyPhotoStoreUpdate(data);
        if (lightboxPhoto?.id === id) {
          setLightboxPhoto(null);
        }
      }
    } catch {
      // Ignore network errors cleanly
    }
  };

  const handleRestoreDefaults = async () => {
    if (!isOwner || !ownerToken) return;
    try {
      const res = await fetch('/api/photos/restore-defaults', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${ownerToken}`,
        },
      });
      const data = (await res.json()) as PhotoApiResponse;
      if (res.ok && data.ok) {
        applyPhotoStoreUpdate(data);
      }
    } catch {
      // Ignore network errors cleanly
    }
  };

  const handleViewIn3D = useCallback((photoId: string) => {
    const el = document.getElementById('pavilion');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    setFocusedPhotoId(photoId);
  }, []);

  const handleClearFocusedPhotoId = useCallback(() => {
    setFocusedPhotoId(null);
  }, []);

  const handleToggleBookingStatus = async (
    id: string,
    nextStatus: 'new' | 'contacted',
  ) => {
    if (!isOwner || !ownerToken) return;
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = (await res.json()) as BookingsApiResponse;
      if (res.ok && data.ok && data.bookings) {
        setOwnerBookings(data.bookings);
      }
    } catch {
      // Ignore network errors cleanly
    }
  };

  const handleDeleteBooking = async (id: string): Promise<boolean> => {
    if (!isOwner || !ownerToken) return false;
    try {
      const res = await fetch(`/api/bookings/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      if (res.status === 401) {
        setOwnerToken(null);
        setOwnerModalMode('login');
        setOwnerModalOpen(true);
        return false;
      }
      const data = (await res.json()) as BookingsApiResponse;
      if (res.ok && data.ok && data.bookings) {
        setOwnerBookings(data.bookings);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const handleDeleteBookingsForDate = async (
    dateKey: string,
  ): Promise<boolean> => {
    if (!isOwner || !ownerToken) return false;
    try {
      const res = await fetch(
        `/api/bookings/date/${encodeURIComponent(dateKey)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${ownerToken}` },
        },
      );
      if (res.status === 401) {
        setOwnerToken(null);
        setOwnerModalMode('login');
        setOwnerModalOpen(true);
        return false;
      }
      const data = (await res.json()) as BookingsApiResponse;
      if (res.ok && data.ok && data.bookings) {
        setOwnerBookings(data.bookings);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const newBookingsCount = ownerBookings.filter((b) => b.status === 'new').length;
  const bookedDatesCount = useMemo(() => {
    if (!isOwner) return 0;
    const keys = new Set<string>();
    for (const b of ownerBookings) {
      const k = parsePreferredDateKey(b.preferredDate, b.preferredDateKey);
      if (k) keys.add(k);
    }
    return keys.size;
  }, [isOwner, ownerBookings]);

  return (
    <div className="min-h-screen bg-[#0B0A10] text-[#F5EFE6]">
      <TopNav whatsappConfig={whatsappConfig} />

      {isOwner && (
        <div className="bg-[#1D1928] border-b border-[#E5B869]/35 px-6 py-2.5">
          <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-[#F3D9A4] font-medium">
              Owner Mode Unlocked — View booked dates, booking messages,
              photos, and calendar dates.
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (ownerToken) void fetchOwnerBookings(ownerToken);
                  setBookingsModalTab('dates');
                  setBookingsModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-[#E5B869]/60 bg-[#E5B869]/15 text-[#F3D9A4] font-semibold hover:bg-[#E5B869] hover:text-[#0B0A10] transition-colors cursor-pointer"
              >
                <CalendarCheck className="w-3.5 h-3.5" />
                <span>Booked Dates ({bookedDatesCount})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (ownerToken) void fetchOwnerBookings(ownerToken);
                  setBookingsModalTab('all');
                  setBookingsModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-[#E5B869]/50 bg-[#14121C] text-[#F3D9A4] font-semibold hover:bg-[#272236] transition-colors cursor-pointer"
              >
                <Inbox className="w-3.5 h-3.5 text-[#E5B869]" />
                <span>
                  Booking Inbox
                  {newBookingsCount > 0 ? ` (${newBookingsCount} New)` : ''}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPhotoToReplace(null);
                  setUploadModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#E5B869] text-[#0B0A10] font-semibold hover:bg-[#F3D9A4] transition-colors cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>Add / Change Photos</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOwnerModalMode('change');
                  setOwnerModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-[#E5B869]/40 text-[#F3D9A4] hover:bg-white/10 transition-colors cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Change Password</span>
              </button>
              <button
                type="button"
                onClick={() => setOwnerToken(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-[#E5B869]/40 text-[#F5EFE6] hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Lock Owner Mode</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <main>
        <PavilionCanvas
          photos={allPhotos}
          whatsappConfig={whatsappConfig}
          focusedPhotoId={focusedPhotoId}
          onClearFocusedPhotoId={handleClearFocusedPhotoId}
          onOpenLightbox={(photo) => setLightboxPhoto(photo)}
        />

        <PhotoGallerySection
          photos={allPhotos}
          whatsappConfig={whatsappConfig}
          isOwner={isOwner}
          hasHiddenDefaults={hiddenDefaultIds.length > 0}
          onOpenUploadModal={() => {
            setPhotoToReplace(null);
            setUploadModalOpen(true);
          }}
          onReplacePhoto={(photo) => {
            setPhotoToReplace(photo);
            setUploadModalOpen(true);
          }}
          onDeletePhoto={(id) => void handleDeletePhoto(id)}
          onRestoreDefaults={() => void handleRestoreDefaults()}
          onSelectPhotoLightbox={(photo) => setLightboxPhoto(photo)}
          onViewIn3D={handleViewIn3D}
        />

        <ExperiencesSection whatsappConfig={whatsappConfig} />

        <AvailabilityCalendarSection
          whatsappConfig={whatsappConfig}
          isOwner={isOwner}
          ownerToken={ownerToken}
          overrides={availabilityOverrides}
          onSetDateStatus={handleSetDateStatus}
          ownerBookings={isOwner ? ownerBookings : []}
          onBookingCreated={() => {
            if (ownerToken) void fetchOwnerBookings(ownerToken);
          }}
          onOpenBookedDatesModal={() => {
            if (ownerToken) void fetchOwnerBookings(ownerToken);
            setBookingsModalTab('dates');
            setBookingsModalOpen(true);
          }}
          onDeleteBooking={handleDeleteBooking}
          onDeleteBookedDate={handleDeleteBookingsForDate}
        />

        <ReviewsSection isOwner={isOwner} ownerToken={ownerToken} />
      </main>

      <footer className="border-t border-white/10 bg-[#0B0A10] py-12 px-6">
        <div className="max-w-[1280px] mx-auto space-y-8">
          <div className="rounded-2xl border border-[#E5B869]/25 bg-[#14121C] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-[#E5B869]/12 border border-[#E5B869]/30 flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5 text-[#E5B869]" />
              </div>
              <div>
                <p className="text-xs font-medium text-[#E5B869] tracking-wide mb-1">
                  Office Location
                </p>
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#F5EFE6]">
                  Lumière Twinkle Events
                </h3>
                <p className="text-xs sm:text-sm text-[#A9A2B3] mt-1">
                  {OFFICE_ADDRESS}
                </p>
              </div>
            </div>

            <a
              href={OFFICE_MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#E5B869] hover:bg-[#F3D9A4] text-[#0B0A10] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <MapPin className="w-4 h-4 shrink-0" />
              <span>Open in Google Maps</span>
              <ArrowUpRight className="w-4 h-4 shrink-0" />
            </a>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#A9A2B3]">
            <div className="flex items-center gap-3">
              <BrandLogo sizeClass="w-10 h-10" />
              <div>
                <span className="font-display text-lg font-semibold text-[#F5EFE6]">
                  Lumière Twinkle Events
                </span>
                <span className="mx-2" aria-hidden="true">
                  ·
                </span>
                <span>Bespoke Birthday Parties &amp; Spatial Celebration Styling</span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <a href="#pavilion" className="hover:text-[#F5EFE6] transition-colors">
                Home
              </a>
              <a href="#gallery" className="hover:text-[#F5EFE6] transition-colors">
                Photo Gallery
              </a>
              <a
                href="#availability"
                className="hover:text-[#F5EFE6] transition-colors"
              >
                Availability
              </a>
              <a href="#reviews" className="hover:text-[#F5EFE6] transition-colors">
                Reviews
              </a>
              <a
                href={buildWhatsAppUrl(
                  whatsappConfig,
                  'Hello Lumière Twinkle Events! I would like to book a bespoke birthday celebration.',
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[#E5B869] hover:text-[#F3D9A4] transition-colors whitespace-nowrap"
              >
                <WhatsAppIcon className="w-3.5 h-3.5 text-[#25D366]" />
                <span>Booking on WhatsApp</span>
              </a>
              <a
                href={buildMailtoUrl(
                  whatsappConfig.email,
                  'Birthday Celebration Message — Lumière Twinkle Events',
                  'Hello Lumière Twinkle Events,\n\nI would like to send a message regarding planning a celebration with your team.\n',
                )}
                {...getMailtoTargetProps()}
                className="inline-flex items-center gap-1.5 hover:text-[#F5EFE6] transition-colors whitespace-nowrap"
              >
                <Mail className="w-3.5 h-3.5 text-[#E5B869]" />
                <span>Message on Mail</span>
              </a>
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-[#F5EFE6] transition-colors whitespace-nowrap"
              >
                <InstagramIcon className="w-3.5 h-3.5" />
                <span>See Reviews on Instagram</span>
              </a>
              <a
                href={OFFICE_MAPS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-[#F5EFE6] transition-colors whitespace-nowrap"
              >
                <MapPin className="w-3.5 h-3.5 text-[#E5B869]" />
                <span>Office Location</span>
              </a>
              <a
                href={buildWhatsAppShareUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 hover:text-[#F5EFE6] transition-colors whitespace-nowrap"
              >
                <Share2 className="w-3.5 h-3.5 text-[#25D366]" />
                <span>Share Website</span>
              </a>
              {isOwner ? (
                <button
                  type="button"
                  onClick={() => setOwnerToken(null)}
                  className="inline-flex items-center gap-1.5 text-[#F3D9A4] hover:text-[#F5EFE6] transition-colors cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Lock Owner Mode</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setOwnerModalMode('login');
                    setOwnerModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 text-[#A9A2B3] hover:text-[#F5EFE6] transition-colors cursor-pointer"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Owner Access</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </footer>

      <FloatingWhatsAppButton whatsappConfig={whatsappConfig} />

      <OwnerAuthModal
        open={ownerModalOpen}
        initialMode={ownerModalMode}
        onClose={() => setOwnerModalOpen(false)}
        onAuthenticated={(token) => setOwnerToken(token)}
      />

      {isOwner && (
        <AddPhotosModal
          open={uploadModalOpen}
          photoToReplace={photoToReplace}
          onClose={() => {
            setUploadModalOpen(false);
            setPhotoToReplace(null);
          }}
          onAddPhotos={handleAddPhotos}
          onReplacePhoto={handleReplacePhotoSubmit}
        />
      )}

      {isOwner && (
        <OwnerBookingsModal
          open={bookingsModalOpen}
          initialTab={bookingsModalTab}
          bookings={ownerBookings}
          availabilityOverrides={availabilityOverrides}
          emailConfigured={emailConfigured}
          smtpError={smtpError}
          ownerEmail={serverOwnerEmail}
          onClose={() => setBookingsModalOpen(false)}
          onToggleStatus={(id, nextStatus) =>
            void handleToggleBookingStatus(id, nextStatus)
          }
          onDeleteBooking={handleDeleteBooking}
          onDeleteBookedDate={handleDeleteBookingsForDate}
          onMarkDateBooked={(dateKey) => handleSetDateStatus(dateKey, 'booked')}
          onUnblockDateBooked={(dateKey) =>
            handleSetDateStatus(dateKey, 'available')
          }
        />
      )}

      <PhotoLightboxModal
        photo={lightboxPhoto}
        whatsappConfig={whatsappConfig}
        canViewIn3D={
          lightboxPhoto ? in3DRotundaIds.has(lightboxPhoto.id) : false
        }
        onClose={() => setLightboxPhoto(null)}
        onViewIn3D={handleViewIn3D}
      />
    </div>
  );
}
