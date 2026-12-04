import {
  CalendarCheck,
  CalendarDays,
  Check,
  Inbox,
  Mail,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BookingRecord } from '../types/events';
import {
  buildMailtoUrl,
  DayAvailabilityStatus,
  formatDateKeyDisplay,
  getMailtoTargetProps,
  parsePreferredDateKey,
  sanitizePhoneDigits,
} from '../utils/storage';
import { WhatsAppIcon } from './WhatsAppIcon';

interface OwnerBookingsModalProps {
  open: boolean;
  initialTab?: 'dates' | 'all';
  bookings: BookingRecord[];
  availabilityOverrides?: Record<string, DayAvailabilityStatus>;
  emailConfigured: boolean;
  smtpError?: string;
  ownerEmail: string;
  onClose: () => void;
  onToggleStatus: (id: string, nextStatus: 'new' | 'contacted') => void;
  onDeleteBooking: (id: string) => Promise<boolean> | void;
  onDeleteBookedDate?: (dateKey: string) => Promise<boolean> | void;
  onMarkDateBooked?: (dateKey: string) => void;
  onUnblockDateBooked?: (dateKey: string) => void;
}

interface BookedDateGroup {
  dateKey: string;
  displayDate: string;
  items: BookingRecord[];
}

export function OwnerBookingsModal({
  open,
  initialTab = 'dates',
  bookings,
  availabilityOverrides = {},
  emailConfigured,
  smtpError,
  ownerEmail,
  onClose,
  onToggleStatus,
  onDeleteBooking,
  onDeleteBookedDate,
  onMarkDateBooked,
  onUnblockDateBooked,
}: OwnerBookingsModalProps) {
  const [activeTab, setActiveTab] = useState<'dates' | 'all'>(initialTab);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setActionError('');
      setBusyId(null);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const bookedDateGroups = useMemo<BookedDateGroup[]>(() => {
    const grouped = new Map<string, BookingRecord[]>();
    for (const item of bookings) {
      const key = parsePreferredDateKey(item.preferredDate, item.preferredDateKey);
      if (!key) continue;
      const list = grouped.get(key) || [];
      list.push(item);
      grouped.set(key, list);
    }
    return Array.from(grouped.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([dateKey, items]) => ({
        dateKey,
        displayDate: formatDateKeyDisplay(dateKey),
        items,
      }));
  }, [bookings]);

  if (!open) return null;

  const newCount = bookings.filter((b) => b.status === 'new').length;

  const handleSingleDelete = async (id: string) => {
    setActionError('');
    setBusyId(id);
    try {
      const ok = await onDeleteBooking(id);
      if (ok === false) {
        setActionError('Unable to delete booking. Please sign in to Owner Mode again.');
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDateDelete = async (dateKey: string) => {
    if (!onDeleteBookedDate) return;
    setActionError('');
    setBusyId(`date:${dateKey}`);
    try {
      const ok = await onDeleteBookedDate(dateKey);
      if (ok === false) {
        setActionError('Unable to delete booked date. Please sign in to Owner Mode again.');
      }
    } finally {
      setBusyId(null);
    }
  };

  const renderBookingActions = (item: BookingRecord) => {
    const phoneDigits = sanitizePhoneDigits(item.customerPhone || '');
    const replySubject = `Re: Your ${item.occasion} Inquiry — Lumière Twinkle Events`;
    const replyBody = `Hello ${item.customerName},\n\nThank you for reaching out to Lumière Twinkle Events regarding your ${item.occasion}${item.preferredDate ? ` on ${item.preferredDate}` : ''}.\n\n`;
    const mailtoHref = buildMailtoUrl(item.customerEmail, replySubject, replyBody);
    const waHref = phoneDigits
      ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(replyBody)}`
      : '';
    const isDeleting = busyId === item.id;

    return (
      <div className="flex flex-wrap items-center gap-2">
        <a
          href={mailtoHref}
          {...getMailtoTargetProps()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E5B869] hover:bg-[#F3D9A4] text-[#0B0A10] text-xs font-semibold transition-colors"
        >
          <Mail className="w-3.5 h-3.5" />
          <span>Reply Email</span>
        </a>

        {waHref && (
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#22c35e] text-[#0B0A10] text-xs font-semibold transition-colors"
          >
            <WhatsAppIcon className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </a>
        )}

        <button
          type="button"
          onClick={() =>
            onToggleStatus(item.id, item.status === 'new' ? 'contacted' : 'new')
          }
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-white/15 text-xs text-[#D3CCD9] hover:text-[#F5EFE6] hover:bg-white/5 cursor-pointer"
        >
          <Check className="w-3.5 h-3.5 text-[#E5B869]" />
          <span>
            {item.status === 'new' ? 'Mark Contacted' : 'Reopen'}
          </span>
        </button>

        <button
          type="button"
          disabled={isDeleting}
          onClick={() => void handleSingleDelete(item.id)}
          aria-label="Delete booking inquiry"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-400/30 text-xs text-red-300 hover:bg-red-500/15 disabled:opacity-50 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>{isDeleting ? 'Deleting...' : 'Delete'}</span>
        </button>
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-bookings-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl rounded-2xl bg-[#14121C] border border-white/15 p-6 sm:p-8 shadow-2xl my-8 max-h-[88vh] flex flex-col">
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-white/10 shrink-0">
          <div>
            <p className="text-xs font-medium text-[#E5B869] mb-1">
              Owner Access Only · {bookedDateGroups.length} Booked{' '}
              {bookedDateGroups.length === 1 ? 'Date' : 'Dates'} · {newCount} New /{' '}
              {bookings.length} Total
            </p>
            <h2
              id="owner-bookings-title"
              className="font-display text-3xl font-semibold text-[#F5EFE6]"
            >
              {activeTab === 'dates'
                ? 'Customer Booked Dates'
                : 'Customer Booking Messages'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking inbox"
            className="p-2 rounded-lg border border-white/15 text-[#A9A2B3] hover:text-[#F5EFE6] hover:bg-white/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Owner-Only View Tabs */}
        <div className="mt-4 flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('dates')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'dates'
                ? 'bg-[#E5B869] text-[#0B0A10]'
                : 'border border-white/15 bg-[#0B0A10] text-[#D3CCD9] hover:text-[#F5EFE6]'
            }`}
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            <span>Booked Dates Only ({bookedDateGroups.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'all'
                ? 'bg-[#E5B869] text-[#0B0A10]'
                : 'border border-white/15 bg-[#0B0A10] text-[#D3CCD9] hover:text-[#F5EFE6]'
            }`}
          >
            <Inbox className="w-3.5 h-3.5" />
            <span>All Messages ({bookings.length})</span>
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-white/10 bg-[#0B0A10] px-4 py-3 text-xs text-[#D3CCD9] shrink-0">
          {emailConfigured ? (
            <p>
              Automatic Gmail forwarding is active for{' '}
              <span className="text-[#F5EFE6] font-medium">{ownerEmail}</span>.
              Customer-booked dates below are visible only in Owner Access.
            </p>
          ) : (
            <p className="leading-relaxed">
              Every customer booking date is saved here privately for Owner Access.{' '}
              {smtpError ? (
                <span className="text-amber-200">{smtpError}</span>
              ) : (
                <>
                  To also receive instant email notifications at{' '}
                  <span className="text-[#F5EFE6] font-medium">
                    {ownerEmail}
                  </span>
                  , open <span className="text-[#E5B869]">Settings → Secrets</span>{' '}
                  and add <code className="text-[#F3D9A4]">SMTP_USER</code> (
                  {ownerEmail}) and{' '}
                  <code className="text-[#F3D9A4]">SMTP_PASS</code> (a
                  16-character Gmail App Password).
                </>
              )}
            </p>
          )}
        </div>

        {actionError && (
          <p role="alert" className="mt-3 text-xs text-red-400 shrink-0">
            {actionError}
          </p>
        )}

        <div className="mt-5 overflow-y-auto space-y-4 pr-1 flex-1">
          {activeTab === 'dates' ? (
            bookedDateGroups.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-[#0B0A10] p-10 text-center">
                <CalendarDays className="w-7 h-7 text-[#E5B869] mx-auto mb-3" />
                <p className="font-display text-xl text-[#F5EFE6]">
                  No customer-booked dates yet
                </p>
                <p className="text-xs text-[#A9A2B3] mt-1">
                  When a customer books an event on a specific date, that date and
                  their event details will appear here automatically.
                </p>
              </div>
            ) : (
              bookedDateGroups.map((group) => {
                const isMarkedBookedOnCalendar =
                  availabilityOverrides[group.dateKey] === 'booked';
                const isDeletingDate = busyId === `date:${group.dateKey}`;
                return (
                  <div
                    key={group.dateKey}
                    className="rounded-xl border border-[#E5B869]/35 bg-[#0B0A10] p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
                      <div>
                        <p className="text-[11px] font-medium text-[#E5B869] uppercase tracking-wider">
                          Customer Booked Date
                        </p>
                        <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                          {group.displayDate}
                        </h3>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-1 rounded-md bg-[#E5B869]/15 border border-[#E5B869]/35 text-xs font-semibold text-[#F3D9A4] tabular-nums">
                          {group.items.length}{' '}
                          {group.items.length === 1 ? 'Booking' : 'Bookings'}
                        </span>
                        {(onMarkDateBooked || onUnblockDateBooked) && (
                          <button
                            type="button"
                            onClick={() => {
                              if (isMarkedBookedOnCalendar) {
                                onUnblockDateBooked?.(group.dateKey);
                              } else {
                                onMarkDateBooked?.(group.dateKey);
                              }
                            }}
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                              isMarkedBookedOnCalendar
                                ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-300'
                                : 'bg-[#1D1928] hover:bg-[#E5B869] text-[#F3D9A4] hover:text-[#0B0A10] border border-[#E5B869]/40'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>
                              {isMarkedBookedOnCalendar
                                ? 'Blocked (Click to Open)'
                                : 'Block Date on Calendar'}
                            </span>
                          </button>
                        )}
                        {onDeleteBookedDate && (
                          <button
                            type="button"
                            disabled={isDeletingDate}
                            onClick={() => void handleDateDelete(group.dateKey)}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-red-400/35 bg-red-500/10 hover:bg-red-500/20 text-xs font-semibold text-red-300 disabled:opacity-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>
                              {isDeletingDate ? 'Deleting...' : 'Delete Date'}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-3">
                      {group.items.map((item) => (
                        <div
                          key={item.id}
                          className={`rounded-xl border p-4 space-y-2.5 ${
                            item.status === 'new'
                              ? 'border-[#E5B869]/40 bg-[#191624]'
                              : 'border-white/10 bg-[#14121C]'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="font-semibold text-sm text-[#F5EFE6]">
                                {item.customerName}
                              </p>
                              <p className="text-xs text-[#A9A2B3]">
                                {item.customerEmail}
                                {item.customerPhone
                                  ? ` · ${item.customerPhone}`
                                  : ''}
                              </p>
                            </div>
                            <span className="text-[11px] font-medium text-[#E5B869]">
                              {item.status === 'new'
                                ? 'New Booking'
                                : 'Contacted'}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#D3CCD9]">
                            <span>
                              <strong className="text-[#F5EFE6]">Event:</strong>{' '}
                              {item.occasion}
                            </span>
                            {item.timeWindow && (
                              <span>
                                <strong className="text-[#F5EFE6]">Time:</strong>{' '}
                                {item.timeWindow}
                              </span>
                            )}
                            {(item.eventLocation || item.guestCount) && (
                              <span>
                                <strong className="text-[#F5EFE6]">
                                  Location:
                                </strong>{' '}
                                {item.eventLocation ||
                                  `${item.guestCount} guests`}
                              </span>
                            )}
                          </div>

                          {renderBookingActions(item)}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )
          ) : bookings.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-[#0B0A10] p-10 text-center">
              <Inbox className="w-7 h-7 text-[#E5B869] mx-auto mb-3" />
              <p className="font-display text-xl text-[#F5EFE6]">
                No booking messages yet
              </p>
              <p className="text-xs text-[#A9A2B3] mt-1">
                When customers submit the calendar booking form, their requests
                appear here immediately.
              </p>
            </div>
          ) : (
            bookings.map((item) => (
              <div
                key={item.id}
                className={`rounded-xl border p-5 space-y-3 ${
                  item.status === 'new'
                    ? 'border-[#E5B869]/45 bg-[#191624]'
                    : 'border-white/10 bg-[#0B0A10]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-2xl font-semibold text-[#F5EFE6]">
                      {item.customerName}
                    </h3>
                    <p className="text-xs text-[#A9A2B3] mt-0.5">
                      {item.customerEmail}
                      {item.customerPhone ? ` · ${item.customerPhone}` : ''}
                    </p>
                  </div>
                  <div className="text-right text-[11px] text-[#A9A2B3] tabular-nums">
                    <p className="text-[#E5B869] font-medium">
                      {item.status === 'new' ? 'New Inquiry' : 'Contacted'}
                    </p>
                    <p>
                      {new Date(item.createdAt).toLocaleString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs bg-[#0B0A10]/80 rounded-lg border border-white/10 p-3">
                  <div>
                    <span className="text-[#A9A2B3] block">Celebration</span>
                    <span className="text-[#F5EFE6] font-medium">
                      {item.occasion}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#A9A2B3] block">Preferred Date</span>
                    <span className="text-[#F5EFE6] font-medium">
                      {item.preferredDate || 'Flexible'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#A9A2B3] block">Location / Time</span>
                    <span className="text-[#F5EFE6] font-medium">
                      {item.eventLocation ||
                        (item.guestCount ? `${item.guestCount} guests` : 'TBD')}
                      {item.timeWindow ? ` · ${item.timeWindow}` : ''}
                    </span>
                  </div>
                </div>

                {item.notes && (
                  <p className="text-xs text-[#D3CCD9] leading-relaxed bg-[#0B0A10]/60 rounded-lg px-3 py-2 border border-white/5">
                    {item.notes}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-[#A9A2B3]">
                    {item.source} ·{' '}
                    {item.emailedDirectly
                      ? `Emailed to ${ownerEmail}`
                      : 'Saved in Owner Inbox'}
                  </span>

                  {renderBookingActions(item)}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
