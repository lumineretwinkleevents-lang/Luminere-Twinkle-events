import { ImagePlus, RefreshCw, Upload, X } from 'lucide-react';
import { ChangeEvent, DragEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { EventCategory, EventPhoto } from '../types/events';
import { processImageFileToDataUrl } from '../utils/storage';

interface AddPhotosModalProps {
  open: boolean;
  photoToReplace?: EventPhoto | null;
  onClose: () => void;
  onAddPhotos: (photos: EventPhoto[]) => Promise<void>;
  onReplacePhoto?: (
    targetId: string,
    updated: {
      title: string;
      category: EventCategory;
      dateLabel: string;
      caption: string;
      src: string;
    },
  ) => Promise<void>;
}

interface QueuedFile {
  id: string;
  title: string;
  previewUrl: string;
}

export function AddPhotosModal({
  open,
  photoToReplace,
  onClose,
  onAddPhotos,
  onReplacePhoto,
}: AddPhotosModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [queued, setQueued] = useState<QueuedFile[]>([]);
  const [replaceTitle, setReplaceTitle] = useState('');
  const [replacePreviewUrl, setReplacePreviewUrl] = useState('');
  const [dateLabel, setDateLabel] = useState('November 2026');
  const [caption, setCaption] = useState(
    'Bespoke birthday styling and candlelit celebration by Lumière Twinkle Events.',
  );
  const [isDragging, setIsDragging] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const isReplaceMode = Boolean(photoToReplace);

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    setQueued([]);
    if (photoToReplace) {
      setReplaceTitle(photoToReplace.title);
      setReplacePreviewUrl(photoToReplace.src);
      setDateLabel(photoToReplace.dateLabel);
      setCaption(photoToReplace.caption);
    } else {
      setReplaceTitle('');
      setReplacePreviewUrl('');
      setDateLabel('November 2026');
      setCaption(
        'Bespoke birthday styling and candlelit celebration by Lumière Twinkle Events.',
      );
    }
  }, [open, photoToReplace]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg('');
    const validFiles = Array.from(fileList).filter((f) =>
      f.type.startsWith('image/'),
    );
    if (validFiles.length === 0) {
      setErrorMsg('Please select valid image files (JPG, PNG, or WebP).');
      return;
    }

    try {
      if (isReplaceMode) {
        const dataUrl = await processImageFileToDataUrl(validFiles[0]);
        setReplacePreviewUrl(dataUrl);
        return;
      }

      const processed = await Promise.all(
        validFiles.map(async (file, i) => {
          const dataUrl = await processImageFileToDataUrl(file);
          const cleanName = file.name
            .replace(/\.[^/.]+$/, '')
            .replace(/[-_]+/g, ' ')
            .trim();
          return {
            id: `custom-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
            title: cleanName
              ? cleanName.charAt(0).toUpperCase() + cleanName.slice(1)
              : 'Custom Birthday Event',
            previewUrl: dataUrl,
          };
        }),
      );
      setQueued((prev) => [...prev, ...processed]);
    } catch {
      setErrorMsg('Unable to read one of the selected images. Please try again.');
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    void handleFiles(e.dataTransfer.files);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    void handleFiles(e.target.files);
    e.target.value = '';
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (isReplaceMode && photoToReplace && onReplacePhoto) {
      if (!replaceTitle.trim()) {
        setErrorMsg('Please enter a title for this event photo.');
        return;
      }
      setIsSaving(true);
      try {
        await onReplacePhoto(photoToReplace.id, {
          title: replaceTitle.trim(),
          category: photoToReplace.category,
          dateLabel: dateLabel.trim() || '2026',
          caption: caption.trim() || 'Styled by Lumière Twinkle Events.',
          src: replacePreviewUrl || photoToReplace.src,
        });
        onClose();
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'Could not update event photo.',
        );
      } finally {
        setIsSaving(false);
      }
      return;
    }

    if (queued.length === 0) {
      setErrorMsg('Please select at least one event photo to add.');
      return;
    }

    setIsSaving(true);
    try {
      const now = Date.now();
      const newPhotos: EventPhoto[] = queued.map((item, idx) => ({
        id: item.id,
        title: item.title.trim() || 'Lumière Twinkle Celebration',
        category: 'Milestone Birthdays',
        dateLabel: dateLabel.trim() || '2026',
        caption: caption.trim() || 'Styled by Lumière Twinkle Events.',
        src: item.previewUrl,
        isCustom: true,
        createdAt: now + idx,
      }));
      await onAddPhotos(newPhotos);
      setQueued([]);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not save event photos.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-photos-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-2xl bg-[#14121C] border border-white/15 p-6 sm:p-8 shadow-2xl my-8">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-medium text-[#E5B869] mb-1">
              Gallery &amp; 3D Rotunda Studio
            </p>
            <h2
              id="add-photos-title"
              className="font-display text-3xl font-semibold text-[#F5EFE6]"
            >
              {isReplaceMode ? 'Change Event Photo' : 'Add Your Event Photos'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upload modal"
            className="p-2 rounded-lg border border-white/15 text-[#A9A2B3] hover:text-[#F5EFE6] hover:bg-white/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Drag & Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`rounded-xl border-2 border-dashed p-6 sm:p-8 text-center cursor-pointer transition-colors ${
              isDragging
                ? 'border-[#E5B869] bg-[#E5B869]/10'
                : 'border-white/15 bg-[#0B0A10] hover:border-[#E5B869]/60'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple={!isReplaceMode}
              onChange={handleFileChange}
              className="hidden"
            />
            {isReplaceMode && replacePreviewUrl ? (
              <div className="flex flex-col sm:flex-row items-center gap-4 text-left">
                <img
                  src={replacePreviewUrl}
                  alt={replaceTitle || 'Selected event photo'}
                  className="w-32 h-24 rounded-lg object-cover border border-white/15 shrink-0"
                />
                <div>
                  <p className="text-sm font-medium text-[#F5EFE6]">
                    Click or drop a new image here to replace this photo
                  </p>
                  <p className="text-xs text-[#A9A2B3] mt-1">
                    Updates both the Photo Gallery and the 3D Rotunda frame for
                    all customers.
                  </p>
                </div>
              </div>
            ) : (
              <>
                <Upload className="w-7 h-7 text-[#E5B869] mx-auto mb-3" />
                <p className="text-sm font-medium text-[#F5EFE6]">
                  Click to browse or drag &amp; drop event photos here
                </p>
                <p className="text-xs text-[#A9A2B3] mt-1">
                  Supports multiple JPG, PNG, or WebP files. Photos update both
                  the gallery and the 3D frames for all visitors.
                </p>
              </>
            )}
          </div>

          {isReplaceMode && (
            <div>
              <label
                htmlFor="replace-title"
                className="block text-xs font-medium text-[#D3CCD9] mb-1.5"
              >
                Photo Title
              </label>
              <input
                id="replace-title"
                type="text"
                value={replaceTitle}
                onChange={(e) => setReplaceTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0A10] border border-white/15 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#E5B869]"
              />
            </div>
          )}

          {/* Queued Photo Previews with Editable Titles */}
          {!isReplaceMode && queued.length > 0 && (
            <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
              {queued.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 p-2.5 rounded-lg bg-[#0B0A10] border border-white/10"
                >
                  <img
                    src={item.previewUrl}
                    alt={item.title}
                    className="w-16 h-12 rounded object-cover shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <label className="sr-only" htmlFor={`title-${item.id}`}>
                      Photo title
                    </label>
                    <input
                      id={`title-${item.id}`}
                      type="text"
                      value={item.title}
                      onChange={(e) =>
                        setQueued((prev) =>
                          prev.map((q) =>
                            q.id === item.id ? { ...q, title: e.target.value } : q,
                          ),
                        )
                      }
                      placeholder="Event title"
                      className="w-full px-3 py-1.5 rounded bg-[#14121C] border border-white/10 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#E5B869]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setQueued((prev) => prev.filter((q) => q.id !== item.id))
                    }
                    aria-label="Remove photo from queue"
                    className="p-1.5 text-[#A9A2B3] hover:text-red-400 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Event Metadata Fields */}
          <div>
            <label
              htmlFor="upload-date"
              className="block text-xs font-medium text-[#D3CCD9] mb-1.5"
            >
              Event Date / Season
            </label>
            <input
              id="upload-date"
              type="text"
              value={dateLabel}
              onChange={(e) => setDateLabel(e.target.value)}
              placeholder="e.g. November 2026"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0A10] border border-white/15 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#E5B869]"
            />
          </div>

          <div>
            <label
              htmlFor="upload-caption"
              className="block text-xs font-medium text-[#D3CCD9] mb-1.5"
            >
              Event Description
            </label>
            <textarea
              id="upload-caption"
              rows={2}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0B0A10] border border-white/15 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#E5B869]"
            />
          </div>

          {errorMsg && (
            <p role="alert" className="text-xs text-red-400">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg border border-white/15 text-sm font-medium text-[#D3CCD9] hover:text-[#F5EFE6] hover:bg-white/5 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#E5B869] hover:bg-[#F3D9A4] disabled:opacity-50 text-[#0B0A10] text-sm font-semibold transition-colors cursor-pointer"
            >
              {isReplaceMode ? (
                <>
                  <RefreshCw className="w-4 h-4" />
                  <span>{isSaving ? 'Updating...' : 'Save Photo Changes'}</span>
                </>
              ) : (
                <>
                  <ImagePlus className="w-4 h-4" />
                  <span>
                    {isSaving
                      ? 'Saving Photos...'
                      : `Add ${queued.length || ''} to Gallery & 3D`.trim()}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
