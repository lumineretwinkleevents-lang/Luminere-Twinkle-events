import {
  ChevronDown,
  Home,
  Mail,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Share2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPavilionScene, PavilionController } from '../three/pavilionScene';
import { EventPhoto, WhatsAppConfig } from '../types/events';
import {
  buildMailtoUrl,
  buildWhatsAppShareUrl,
  buildWhatsAppUrl,
  getMailtoTargetProps,
  INSTAGRAM_URL,
} from '../utils/storage';
import { InstagramIcon } from './InstagramIcon';
import { WhatsAppIcon } from './WhatsAppIcon';

interface PavilionCanvasProps {
  photos: EventPhoto[];
  whatsappConfig: WhatsAppConfig;
  focusedPhotoId: string | null;
  onClearFocusedPhotoId: () => void;
  onOpenLightbox: (photo: EventPhoto) => void;
}

export function PavilionCanvas({
  photos,
  whatsappConfig,
  focusedPhotoId,
  onClearFocusedPhotoId,
  onOpenLightbox,
}: PavilionCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<PavilionController | null>(null);

  const [autoRotate, setAutoRotate] = useState(true);
  const [selected3DPhoto, setSelected3DPhoto] = useState<EventPhoto | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const initialPhotosRef = useRef(photos);

  // Mount Three.js WebGL scene once inside dedicated empty mountRef container
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const controller = createPavilionScene(container, initialPhotosRef.current, {
      onSelectPhoto: (photo) => {
        setSelected3DPhoto(photo);
        setAutoRotate(false);
      },
      onContextLostChange: (lost) => {
        setContextLost(lost);
      },
    });
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  // Sync updated photos dynamically onto the 3D Rotunda frames
  useEffect(() => {
    controllerRef.current?.syncPhotos(photos);
  }, [photos]);

  // Handle external "View in 3D" focus triggers from the gallery below
  useEffect(() => {
    if (!focusedPhotoId) return;
    controllerRef.current?.focusPhotoById(focusedPhotoId);
    setAutoRotate(false);
    onClearFocusedPhotoId();
  }, [focusedPhotoId, onClearFocusedPhotoId]);

  const handleResetView = () => {
    setSelected3DPhoto(null);
    controllerRef.current?.setCameraPreset('overview');
    controllerRef.current?.setAutoRotate(true);
    setAutoRotate(true);
  };

  const handleToggleSpin = () => {
    const next = !autoRotate;
    setAutoRotate(next);
    controllerRef.current?.setAutoRotate(next);
  };

  return (
    <section
      id="pavilion"
      aria-label="Interactive 3D Birthday Celebration Pavilion"
      className="relative w-full h-[76vh] min-h-[500px] sm:h-[85vh] sm:min-h-[600px] max-h-[920px] bg-[#0B0A10] overflow-hidden border-b border-white/10"
    >
      {/* Isolated WebGL Mount Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Graceful WebGL Context Loss Fallback */}
      {contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0A0A0A] p-8 text-center">
          <div className="max-w-md space-y-4">
            <h2 className="font-display text-3xl text-white">
              3D Pavilion Paused
            </h2>
            <p className="text-sm text-neutral-400">
              Your browser temporarily suspended the 3D graphics context. You can
              continue browsing all event photos and booking options below.
            </p>
            <a
              href="#gallery"
              className="inline-flex items-center px-5 py-2.5 rounded-lg bg-white hover:bg-neutral-200 text-[#0A0A0A] text-sm font-semibold transition-colors"
            >
              View Event Photo Gallery
            </a>
          </div>
        </div>
      )}

      {/* Accessible Screen-Reader Heading (keeps 3D front page completely unobstructed) */}
      <h1 className="sr-only">
        Lumière Twinkle Events — Interactive 3D Celebration Pavilion
      </h1>

      {/* Compact Page 1 Contact Links (WhatsApp, Mail, Instagram with logos) */}
      <div
        aria-label="Direct Contact Links"
        className="absolute top-4 left-4 sm:top-5 sm:left-6 z-20 flex flex-col items-start gap-2"
      >
        <a
          href={buildWhatsAppUrl(
            whatsappConfig,
            'Hello Lumière Twinkle Events! I would like to book a bespoke birthday celebration.',
          )}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[#0A0B12]/95 hover:bg-[#141724] border border-white/15 text-xs font-medium text-neutral-100 shadow-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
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
          className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[#0A0B12]/95 hover:bg-[#141724] border border-white/15 text-xs font-medium text-neutral-100 shadow-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <Mail className="w-4 h-4 text-[#E5B869] shrink-0" />
          <span>Message on Mail</span>
        </a>

        <a
          href={INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[#0A0B12]/95 hover:bg-[#141724] border border-white/15 text-xs font-medium text-neutral-100 shadow-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <InstagramIcon className="w-4 h-4 shrink-0" />
          <span>See Reviews on Instagram</span>
        </a>
      </div>

      {/* Compact Top-Right Share Website on WhatsApp */}
      <div className="absolute top-4 right-4 sm:top-5 sm:right-6 z-20">
        <a
          href={buildWhatsAppShareUrl()}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Share this website on WhatsApp"
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0A0B12]/95 hover:bg-[#141724] border border-white/15 text-xs font-medium text-neutral-100 shadow-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <Share2 className="w-3.5 h-3.5 text-[#25D366] shrink-0" />
          <span>Share Website</span>
        </a>
      </div>

      {/* Compact Customer 3D Controls (Bottom-Left) */}
      <div
        aria-label="3D View Controls"
        className="absolute bottom-5 left-4 sm:left-6 z-20 flex flex-col items-start gap-1.5"
      >
        <div className="inline-flex items-center gap-1 p-1.5 rounded-xl bg-[#0A0B12]/95 border border-white/15 shadow-xl">
          <button
            type="button"
            onClick={() => {
              setAutoRotate(false);
              controllerRef.current?.nudgeAzimuth(-Math.PI / 5);
            }}
            title="Rotate Left"
            aria-label="Rotate 3D view left"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-neutral-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setAutoRotate(false);
              controllerRef.current?.nudgeAzimuth(Math.PI / 5);
            }}
            title="Rotate Right"
            aria-label="Rotate 3D view right"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-neutral-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <RotateCw className="w-4 h-4" />
          </button>
          <div className="h-4 w-px bg-white/15 mx-0.5" aria-hidden="true" />
          <button
            type="button"
            onClick={() => controllerRef.current?.zoomBy(0.78)}
            title="Zoom In"
            aria-label="Zoom in 3D view"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-neutral-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => controllerRef.current?.zoomBy(1.28)}
            title="Zoom Out"
            aria-label="Zoom out 3D view"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-neutral-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <div className="h-4 w-px bg-white/15 mx-0.5" aria-hidden="true" />
          <button
            type="button"
            onClick={handleToggleSpin}
            title={autoRotate ? 'Pause Rotation' : 'Play Rotation'}
            aria-label={autoRotate ? 'Pause 3D auto-rotation' : 'Play 3D auto-rotation'}
            className={`w-8 h-8 inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
              autoRotate
                ? 'bg-white/15 text-white'
                : 'text-neutral-300 hover:text-white hover:bg-white/10'
            }`}
          >
            {autoRotate ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={handleResetView}
            title="Reset Camera View"
            aria-label="Reset 3D camera view"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-neutral-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
          </button>
        </div>
        <span className="hidden sm:inline-block px-2 py-0.5 rounded bg-[#0A0B12]/80 text-[11px] text-neutral-300">
          Drag to orbit · Scroll to zoom · Click photo
        </span>
      </div>

      {/* Compact Scroll Down Button */}
      {!selected3DPhoto && (
        <button
          type="button"
          onClick={() => {
            document
              .getElementById('gallery')
              ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
          aria-label="Scroll down to view event photos and services"
          className="absolute bottom-20 right-4 sm:bottom-5 sm:left-1/2 sm:-translate-x-1/2 sm:right-auto z-20 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0A0B12]/95 hover:bg-[#141724] border border-[#E5B869]/40 text-xs font-medium text-[#F5EFE6] shadow-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5B869]"
        >
          <span>Scroll Down</span>
          <ChevronDown className="w-3.5 h-3.5 text-[#E5B869]" />
        </button>
      )}

      {/* Selected 3D Frame Detail Strip (shows only when a 3D frame is clicked) */}
      {selected3DPhoto && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-20 w-[min(560px,92vw)] bg-[#0F0F0F] border border-white/25 rounded-xl p-4 shadow-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-neutral-300">
              <span>{selected3DPhoto.category}</span>
              <span aria-hidden="true">·</span>
              <span>{selected3DPhoto.dateLabel}</span>
            </div>
            <h2 className="font-display text-xl font-semibold text-white truncate">
              {selected3DPhoto.title}
            </h2>
            <p className="text-xs text-neutral-400 line-clamp-2 mt-0.5">
              {selected3DPhoto.caption}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenLightbox(selected3DPhoto)}
              className="px-3 py-1.5 rounded-lg bg-white hover:bg-neutral-200 text-[#0A0A0A] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Expand Photo
            </button>
            <button
              type="button"
              onClick={handleResetView}
              aria-label="Close frame preview and reset camera"
              className="p-1.5 rounded-lg border border-white/20 text-neutral-300 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
