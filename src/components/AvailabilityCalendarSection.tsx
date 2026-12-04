import {
  Calendar,
  CalendarCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Lock,
  Mail,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { BookingRecord, WhatsAppConfig } from '../types/events';
import {
  BookingSubmissionResult,
  buildInstagramDmUrl,
  buildMailtoUrl,
  buildWhatsAppUrl,
  DayAvailabilityStatus,
  formatDateKeyDisplay,
  getMailtoTargetProps,
  INSTAGRAM_HANDLE,
  INSTAGRAM_URL,
  parsePreferredDateKey,
  sanitizePhoneDigits,
  submitBookingEmail,
} from '../utils/storage';
import { InstagramIcon } from './InstagramIcon';
import { WhatsAppIcon } from './WhatsAppIcon';

interface AvailabilityCalendarSectionProps {
  whatsappConfig: WhatsAppConfig;
  isOwner: boolean;
  ownerToken: string | null;
  overrides: Record<string, DayAvailabilityStatus>;
  onSetDateStatus: (dateKey: string, status: DayAvailabilityStatus) => void;
  ownerBookings?: BookingRecord[];
  onBookingCreated?: () => void;
  onOpenBookedDatesModal?: () => void;
  onDeleteBooking?: (id: string) => Promise<boolean> | void;
  onDeleteBookedDate?: (dateKey: string) => Promise<boolean> | void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TIME_WINDOWS = ['Morning Party', 'Evening Party'];
const EVENT_STYLES = [
  'Corporate and conference',
  'Anniversary event',
  'Baby shower events',
  'Birthday party',
  'Bridal show management',
  "Children's party planning",
  'Get together events',
  'Corporate events',
  'Retirement party planning',
  'Birthday decorations',
  'School event planning',
  'Wedding and engagement',
  'Saree & Dhoti ceremony',
  'Cradle ceremony',
  'Mehendi & Haldi',
];

function toDateKey(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function getBaselineStatus(
  year: number,
  monthIndex: number,
  day: number,
): DayAvailabilityStatus {
  const date = new Date(year, monthIndex, day);
  const dow = date.getDay();
  const hash = (year * 31 + (monthIndex + 1) * 17 + day * 13) % 10;

  if (dow === 6) {
    if (hash <= 3) return 'booked';
    if (hash <= 6) return 'limited';
    return 'available';
  }
  if (dow === 5 || dow === 0) {
    if (hash <= 1) return 'booked';
    if (hash <= 4) return 'limited';
    return 'available';
  }
  return hash === 0 ? 'limited' : 'available';
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function AvailabilityCalendarSection({
  whatsappConfig,
  isOwner,
  ownerToken,
  overrides,
  onSetDateStatus,
  ownerBookings = [],
  onBookingCreated,
  onOpenBookedDatesModal,
  onDeleteBooking,
  onDeleteBookedDate,
}: AvailabilityCalendarSectionProps) {
  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const minYear = today.getFullYear();
  const maxYear = today.getFullYear() + 3;
  const yearOptions = useMemo(
    () => Array.from({ length: maxYear - minYear + 1 }, (_, i) => minYear + i),
    [minYear, maxYear],
  );

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [manageMode, setManageMode] = useState(false);
  const [showBookedDatesOnly, setShowBookedDatesOnly] = useState(false);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);

  useEffect(() => {
    if (!isOwner) {
      setManageMode(false);
      setShowBookedDatesOnly(false);
      setDeletingKey(null);
    }
  }, [isOwner]);

  const bookingsByDateKey = useMemo(() => {
    if (!isOwner) return {} as Record<string, BookingRecord[]>;
    const map: Record<string, BookingRecord[]> = {};
    for (const item of ownerBookings) {
      const key = parsePreferredDateKey(item.preferredDate, item.preferredDateKey);
      if (!key) continue;
      if (!map[key]) map[key] = [];
      map[key].push(item);
    }
    return map;
  }, [isOwner, ownerBookings]);

  const bookedDateEntries = useMemo(() => {
    if (!isOwner) return [] as Array<{ dateKey: string; displayDate: string; items: BookingRecord[] }>;
    return Object.entries(bookingsByDateKey)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([dateKey, items]) => ({
        dateKey,
        displayDate: formatDateKeyDisplay(dateKey),
        items,
      }));
  }, [isOwner, bookingsByDateKey]);

  const viewDate = useMemo(
    () => new Date(viewYear, viewMonth, 1),
    [viewYear, viewMonth],
  );

  const monthLabel = viewDate.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const canGoPrev = viewYear > minYear || viewMonth > 0;
  const canGoNext = viewYear < maxYear || viewMonth < 11;

  const handlePrevMonth = () => {
    if (!canGoPrev) return;
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (!canGoNext) return;
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();

  const defaultSelectedKey = useMemo(() => {
    for (let offset = 1; offset <= 21; offset++) {
      const candidate = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() + offset,
      );
      const key = toDateKey(
        candidate.getFullYear(),
        candidate.getMonth(),
        candidate.getDate(),
      );
      const status =
        overrides[key] ??
        getBaselineStatus(
          candidate.getFullYear(),
          candidate.getMonth(),
          candidate.getDate(),
        );
      if (status !== 'booked') return key;
    }
    return toDateKey(today.getFullYear(), today.getMonth(), today.getDate() + 2);
  }, [today, overrides]);

  const [selectedKey, setSelectedKey] = useState<string>(defaultSelectedKey);
  const [timeWindow, setTimeWindow] = useState(TIME_WINDOWS[0]);
  const [eventStyle, setEventStyle] = useState(EVENT_STYLES[0]);
  const [eventLocation, setEventLocation] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [emailSubmitting, setEmailSubmitting] = useState(false);
  const [emailError, setEmailError] = useState('');
  const [emailResult, setEmailResult] =
    useState<BookingSubmissionResult | null>(null);

  const getStatusForDate = (
    year: number,
    month: number,
    day: number,
  ): DayAvailabilityStatus => {
    const key = toDateKey(year, month, day);
    return overrides[key] ?? getBaselineStatus(year, month, day);
  };

  const cycleDateStatus = (key: string, current: DayAvailabilityStatus) => {
    if (!isOwner || !ownerToken) return;
    const order: DayAvailabilityStatus[] = ['available', 'limited', 'booked'];
    const next = order[(order.indexOf(current) + 1) % order.length];
    onSetDateStatus(key, next);
  };

  const jumpToDateKey = (dateKey: string) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
    if (!match) return;
    const year = Number(match[1]);
    const monthIndex = Number(match[2]) - 1;
    if (year >= minYear && year <= maxYear) {
      setViewYear(year);
      setViewMonth(monthIndex);
    }
    setSelectedKey(dateKey);
    setEmailResult(null);
  };

  const monthSummary = useMemo(() => {
    let open = 0;
    let limited = 0;
    let booked = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const cellDate = new Date(viewYear, viewMonth, d);
      if (cellDate < today) continue;
      const st = getStatusForDate(viewYear, viewMonth, d);
      if (st === 'available') open++;
      else if (st === 'limited') limited++;
      else booked++;
    }
    return { open, limited, booked };
  }, [daysInMonth, viewYear, viewMonth, today, overrides]);

  const selectedDateDisplay = useMemo(() => {
    const [y, m, d] = selectedKey.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  }, [selectedKey]);

  const selectedStatus = useMemo(() => {
    const [y, m, d] = selectedKey.split('-').map(Number);
    return getStatusForDate(y, m - 1, d);
  }, [selectedKey, overrides]);

  const selectedDayBookings = useMemo(
    () => (isOwner ? bookingsByDateKey[selectedKey] || [] : []),
    [isOwner, bookingsByDateKey, selectedKey],
  );

  const requestMessage = [
    `Hello Lumière Twinkle Events!`,
    clientName.trim() ? `Name: ${clientName.trim()}` : null,
    clientEmail.trim() ? `Email: ${clientEmail.trim()}` : null,
    clientPhone.trim() ? `Phone: ${clientPhone.trim()}` : null,
    `Requested Date: ${selectedDateDisplay}`,
    `Preferred Time: ${timeWindow}`,
    `Celebration Type: ${eventStyle}`,
    eventLocation.trim() ? `Location: ${eventLocation.trim()}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  const whatsappRequestUrl = buildWhatsAppUrl(whatsappConfig, requestMessage);
  const instagramRequestUrl = buildInstagramDmUrl();
  const mailSubject = `${eventStyle} on ${selectedDateDisplay}${clientName.trim() ? ` - ${clientName.trim()}` : ''}`;
  const mailBody = [
    `Hi Lumiere Twinkle Events,`,
    '',
    `I would like to check availability and book this celebration:`,
    `Event Date: ${selectedDateDisplay}`,
    `Time Window: ${timeWindow}`,
    `Event Style: ${eventStyle}`,
    eventLocation.trim() ? `Location: ${eventLocation.trim()}` : null,
    clientName.trim() ? `Name: ${clientName.trim()}` : null,
    clientPhone.trim() ? `Phone: ${clientPhone.trim()}` : null,
    clientEmail.trim() ? `Email: ${clientEmail.trim()}` : null,
    '',
    `Thank you!`,
  ]
    .filter((line) => line !== null)
    .join('\n');
  const mailtoFallbackUrl = buildMailtoUrl(
    whatsappConfig.email,
    mailSubject,
    mailBody,
  );

  const handleSendDateEmail = async (e: FormEvent) => {
    e.preventDefault();
    setEmailError('');
    setEmailResult(null);

    if (!clientName.trim()) {
      setEmailError('Please enter your name to send the booking request.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail.trim())) {
      setEmailError('Please enter a valid email address so we can reply.');
      return;
    }

    setEmailSubmitting(true);
    const result = await submitBookingEmail(
      {
        customerName: clientName.trim(),
        customerEmail: clientEmail.trim(),
        customerPhone: clientPhone.trim(),
        occasion: eventStyle,
        eventLocation: eventLocation.trim(),
        preferredDate: selectedDateDisplay,
        preferredDateKey: selectedKey,
        timeWindow,
        notes: 'Date hold request submitted from the Upcoming Availability Calendar.',
        source: 'Availability Calendar',
      },
      whatsappConfig.email,
    );
    setEmailSubmitting(false);

    if (!result.ok) {
      setEmailError(result.error || 'Unable to prepare booking email.');
      return;
    }
    setEmailResult(result);
    onBookingCreated?.();
  };

  return (
    <section
      id="availability"
      className="py-20 sm:py-24 px-6 border-b border-white/10 bg-[#0B0A10]"
    >
      <div className="max-w-[1280px] mx-auto">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#E5B869] tracking-wide mb-2">
              04. Upcoming Event Availability
            </p>
            <h2
              className="font-display text-3xl sm:text-5xl font-semibold text-[#F5EFE6] tracking-tight leading-tight"
              style={{ textWrap: 'balance' }}
            >
              Reserve Your Celebration Date
            </h2>
            <p className="text-sm sm:text-base text-[#A9A2B3] mt-3 leading-relaxed">
              Select any open or limited date on our upcoming calendar to send a
              date-hold request via email, WhatsApp, or Instagram message.
            </p>
          </div>

          {isOwner && (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowBookedDatesOnly((prev) => !prev)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showBookedDatesOnly
                    ? 'bg-[#E5B869] text-[#0B0A10] border-[#E5B869]'
                    : 'bg-[#1D1928] text-[#F3D9A4] border-[#E5B869]/45 hover:bg-[#272236]'
                }`}
              >
                <CalendarCheck className="w-3.5 h-3.5" />
                <span>
                  Booked Dates Only ({bookedDateEntries.length})
                </span>
              </button>

              <button
                type="button"
                onClick={() => setManageMode((prev) => !prev)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  manageMode
                    ? 'bg-[#E5B869] text-[#0B0A10] border-[#E5B869]'
                    : 'bg-[#14121C] text-[#D3CCD9] border-white/15 hover:text-[#F5EFE6]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>
                  {manageMode
                    ? 'Done Editing Availability'
                    : 'Manage Calendar Dates'}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Owner-Only: Dedicated Customer Booked Dates Panel */}
        {isOwner && showBookedDatesOnly && (
          <div className="mb-8 rounded-2xl border border-[#E5B869]/45 bg-[#14121C] p-6 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/10">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E5B869] mb-1">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Owner Access Only · Customer Booked Dates</span>
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#F5EFE6]">
                  Dates Booked by Customers ({bookedDateEntries.length})
                </h3>
              </div>

              {onOpenBookedDatesModal && (
                <button
                  type="button"
                  onClick={onOpenBookedDatesModal}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E5B869] hover:bg-[#F3D9A4] text-[#0B0A10] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Open Full Booked Dates View</span>
                </button>
              )}
            </div>

            {bookedDateEntries.length === 0 ? (
              <p className="text-sm text-[#A9A2B3] py-4">
                No customer-booked dates have been submitted yet. When a customer
                books a date, it will appear here and highlight on your calendar.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {bookedDateEntries.map(({ dateKey, displayDate, items }) => {
                  const isBlockedOnCalendar = overrides[dateKey] === 'booked';
                  return (
                    <div
                      key={dateKey}
                      className="rounded-xl border border-[#E5B869]/35 bg-[#0B0A10] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/10">
                        <div>
                          <p className="font-display text-xl font-semibold text-[#F5EFE6]">
                            {displayDate}
                          </p>
                          <p className="text-xs text-[#E5B869] tabular-nums">
                            {items.length} customer{' '}
                            {items.length === 1 ? 'booking' : 'bookings'}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => jumpToDateKey(dateKey)}
                            className="px-2.5 py-1 rounded-md border border-white/15 bg-[#14121C] hover:border-[#E5B869] text-[11px] font-medium text-[#F5EFE6] transition-colors cursor-pointer"
                          >
                            Show on Calendar
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onSetDateStatus(
                                dateKey,
                                isBlockedOnCalendar ? 'available' : 'booked',
                              )
                            }
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                              isBlockedOnCalendar
                                ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-300'
                                : 'bg-[#E5B869] hover:bg-[#F3D9A4] text-[#0B0A10]'
                            }`}
                          >
                            {isBlockedOnCalendar ? 'Blocked (Open)' : 'Block Date'}
                          </button>
                          {onDeleteBookedDate && (
                            <button
                              type="button"
                              disabled={deletingKey === `date:${dateKey}`}
                              onClick={async () => {
                                setDeletingKey(`date:${dateKey}`);
                                try {
                                  await onDeleteBookedDate(dateKey);
                                } finally {
                                  setDeletingKey(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-red-400/35 bg-red-500/10 hover:bg-red-500/20 text-[11px] font-semibold text-red-300 disabled:opacity-50 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>
                                {deletingKey === `date:${dateKey}`
                                  ? 'Deleting...'
                                  : 'Delete Date'}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                        {items.map((item) => {
                          const digits = sanitizePhoneDigits(
                            item.customerPhone || '',
                          );
                          return (
                            <div
                              key={item.id}
                              className="rounded-lg border border-white/10 bg-[#14121C] p-3 text-xs space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-[#F5EFE6]">
                                  {item.customerName}
                                </span>
                                <span className="text-[11px] text-[#E5B869]">
                                  {item.timeWindow || 'Flexible'}
                                </span>
                              </div>
                              <p className="text-[#D3CCD9]">{item.occasion}</p>
                              <p className="text-[#A9A2B3]">
                                {item.customerEmail}
                                {item.customerPhone
                                  ? ` · ${item.customerPhone}`
                                  : ''}
                              </p>
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                {digits ? (
                                  <a
                                    href={`https://wa.me/${digits}?text=${encodeURIComponent(
                                      `Hello ${item.customerName}, thank you for booking ${item.occasion} on ${displayDate} with Lumière Twinkle Events.`,
                                    )}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#25D366] hover:underline"
                                  >
                                    <WhatsAppIcon className="w-3 h-3" />
                                    <span>Message on WhatsApp</span>
                                  </a>
                                ) : (
                                  <span />
                                )}
                                {onDeleteBooking && (
                                  <button
                                    type="button"
                                    disabled={deletingKey === item.id}
                                    onClick={async () => {
                                      setDeletingKey(item.id);
                                      try {
                                        await onDeleteBooking(item.id);
                                      } finally {
                                        setDeletingKey(null);
                                      }
                                    }}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-red-400/30 text-[11px] text-red-300 hover:bg-red-500/15 disabled:opacity-50 cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    <span>
                                      {deletingKey === item.id
                                        ? 'Deleting...'
                                        : 'Delete'}
                                    </span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left: Simplified Interactive Calendar */}
          <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#14121C] p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 mb-5 border-b border-white/10">
                <div>
                  <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#F5EFE6]">
                    {monthLabel}
                  </h3>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#A9A2B3] mt-1 tabular-nums">
                    <span>{monthSummary.open} Open</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#E5B869]">
                      {monthSummary.limited} Limited
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{monthSummary.booked} Booked</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="sr-only" htmlFor="calendar-month-select">
                    Select month
                  </label>
                  <select
                    id="calendar-month-select"
                    value={viewMonth}
                    onChange={(e) => setViewMonth(Number(e.target.value))}
                    className="h-9 px-2.5 rounded-lg border border-white/15 bg-[#0B0A10] text-xs font-medium text-[#F5EFE6] hover:border-[#E5B869] focus:outline-none focus:border-[#E5B869] cursor-pointer"
                  >
                    {MONTH_NAMES.map((name, idx) => (
                      <option key={name} value={idx}>
                        {name}
                      </option>
                    ))}
                  </select>

                  <label className="sr-only" htmlFor="calendar-year-select">
                    Select year
                  </label>
                  <select
                    id="calendar-year-select"
                    value={viewYear}
                    onChange={(e) => setViewYear(Number(e.target.value))}
                    className="h-9 px-2.5 rounded-lg border border-white/15 bg-[#0B0A10] text-xs font-medium text-[#F5EFE6] hover:border-[#E5B869] focus:outline-none focus:border-[#E5B869] tabular-nums cursor-pointer"
                  >
                    {yearOptions.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    disabled={!canGoPrev}
                    onClick={handlePrevMonth}
                    aria-label="Previous month"
                    className="w-9 h-9 rounded-lg border border-white/15 bg-[#0B0A10] text-[#F5EFE6] hover:border-[#E5B869] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={!canGoNext}
                    onClick={handleNextMonth}
                    aria-label="Next month"
                    className="w-9 h-9 rounded-lg border border-white/15 bg-[#0B0A10] text-[#F5EFE6] hover:border-[#E5B869] disabled:opacity-35 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {isOwner && manageMode && (
                <div className="mb-4 rounded-lg border border-[#E5B869]/35 bg-[#E5B869]/10 px-4 py-2.5 text-xs text-[#F3D9A4]">
                  Owner calendar edit mode active: click any upcoming date cell
                  to cycle between Open, Limited, and Booked.
                </div>
              )}

              {isOwner && showBookedDatesOnly && (
                <div className="mb-4 rounded-lg border border-[#E5B869]/35 bg-[#1D1928] px-4 py-2.5 text-xs text-[#F3D9A4]">
                  Owner Booked Dates Filter active: only dates with customer
                  bookings are highlighted below. Tap a highlighted date to view
                  details.
                </div>
              )}

              <div className="grid grid-cols-7 gap-2 mb-2">
                {WEEKDAYS.map((day) => (
                  <div
                    key={day}
                    className="text-center text-xs font-medium text-[#A9A2B3] py-1"
                  >
                    {day}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-2">
                {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
                  <div key={`empty-${idx}`} aria-hidden="true" />
                ))}

                {Array.from({ length: daysInMonth }).map((_, idx) => {
                  const day = idx + 1;
                  const cellDate = new Date(viewYear, viewMonth, day);
                  const isPast = cellDate < today;
                  const key = toDateKey(viewYear, viewMonth, day);
                  const status = getStatusForDate(viewYear, viewMonth, day);
                  const isSelected = selectedKey === key && !isPast;

                  const dayBookings = isOwner
                    ? bookingsByDateKey[key] || []
                    : [];
                  const hasCustomerBooking = isOwner && dayBookings.length > 0;
                  const dimmedByBookedFilter =
                    isOwner && showBookedDatesOnly && !hasCustomerBooking;

                  const statusLabel = isPast
                    ? 'Past'
                    : status === 'available'
                      ? 'Open'
                      : status === 'limited'
                        ? '1 Left'
                        : 'Booked';

                  const canEdit = isOwner && manageMode;
                  const disabled =
                    isPast ||
                    (!canEdit && status === 'booked' && !hasCustomerBooking);

                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        if (canEdit) {
                          cycleDateStatus(key, status);
                          return;
                        }
                        setSelectedKey(key);
                        setEmailResult(null);
                      }}
                      aria-label={`${viewDate.toLocaleDateString('en-US', {
                        month: 'long',
                      })} ${day}, ${viewYear} — ${statusLabel}${
                        hasCustomerBooking
                          ? `, ${dayBookings.length} customer booking`
                          : ''
                      }`}
                      className={`min-h-[60px] sm:min-h-[68px] rounded-xl border p-2 flex flex-col items-start justify-between text-left transition-all tabular-nums ${
                        dimmedByBookedFilter ? 'opacity-25' : ''
                      } ${
                        isPast
                          ? 'border-white/5 bg-[#0B0A10]/40 text-[#5B5566] cursor-not-allowed'
                          : isSelected
                            ? 'border-[#E5B869] bg-[#E5B869] text-[#0B0A10] cursor-pointer'
                            : hasCustomerBooking
                              ? 'border-[#E5B869] bg-[#1D1928] text-[#F5EFE6] ring-1 ring-[#E5B869]/50 hover:bg-[#272236] cursor-pointer'
                              : status === 'booked'
                                ? 'border-white/5 bg-[#0B0A10]/70 text-[#6B6477] cursor-not-allowed'
                                : status === 'limited'
                                  ? 'border-[#E5B869]/35 bg-[#1D1928] text-[#F5EFE6] hover:border-[#E5B869] cursor-pointer'
                                  : 'border-white/10 bg-[#0B0A10] text-[#F5EFE6] hover:border-[#E5B869]/70 cursor-pointer'
                      }`}
                    >
                      <div className="w-full flex items-start justify-between gap-1">
                        <span className="text-sm font-semibold leading-none">
                          {day}
                        </span>
                        {hasCustomerBooking && (
                          <span
                            title={`${dayBookings.length} customer ${
                              dayBookings.length === 1 ? 'booking' : 'bookings'
                            } (Owner Only)`}
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold leading-none ${
                              isSelected
                                ? 'bg-[#0B0A10] text-[#E5B869]'
                                : 'bg-[#E5B869] text-[#0B0A10]'
                            }`}
                          >
                            {dayBookings.length}
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-[10px] font-medium leading-none ${
                          isPast
                            ? 'text-[#5B5566]'
                            : isSelected
                              ? 'text-[#0B0A10]'
                              : hasCustomerBooking
                                ? 'text-[#F3D9A4]'
                                : status === 'limited'
                                  ? 'text-[#E5B869]'
                                  : status === 'booked'
                                    ? 'text-[#6B6477] line-through'
                                    : 'text-[#A9A2B3]'
                        }`}
                      >
                        {hasCustomerBooking ? 'Booked Req' : statusLabel}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Owner-Only Selected Day Bookings Quick Preview */}
              {isOwner && selectedDayBookings.length > 0 && (
                <div className="mt-5 rounded-xl border border-[#E5B869]/40 bg-[#0B0A10] p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E5B869]">
                      <Lock className="w-3.5 h-3.5" />
                      <span>
                        Owner View · {selectedDayBookings.length} Customer{' '}
                        {selectedDayBookings.length === 1
                          ? 'Booking'
                          : 'Bookings'}{' '}
                        on {selectedDateDisplay}
                      </span>
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {onDeleteBookedDate && (
                        <button
                          type="button"
                          disabled={deletingKey === `date:${selectedKey}`}
                          onClick={async () => {
                            setDeletingKey(`date:${selectedKey}`);
                            try {
                              await onDeleteBookedDate(selectedKey);
                            } finally {
                              setDeletingKey(null);
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-red-400/35 text-[11px] font-medium text-red-300 hover:bg-red-500/15 disabled:opacity-50 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>
                            {deletingKey === `date:${selectedKey}`
                              ? 'Deleting...'
                              : 'Delete Date'}
                          </span>
                        </button>
                      )}
                      {onOpenBookedDatesModal && (
                        <button
                          type="button"
                          onClick={onOpenBookedDatesModal}
                          className="text-[11px] font-medium text-[#F3D9A4] hover:underline cursor-pointer"
                        >
                          View All Booked Dates
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                    {selectedDayBookings.map((b) => (
                      <div
                        key={b.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-xs rounded-lg bg-[#14121C] border border-white/10 px-3 py-2"
                      >
                        <div>
                          <span className="font-semibold text-[#F5EFE6]">
                            {b.customerName}
                          </span>
                          <span className="text-[#A9A2B3]">
                            {' '}
                            · {b.occasion} ({b.timeWindow || 'Flexible'})
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] text-[#E5B869]">
                            {b.customerPhone || b.customerEmail}
                          </span>
                          {onDeleteBooking && (
                            <button
                              type="button"
                              disabled={deletingKey === b.id}
                              onClick={async () => {
                                setDeletingKey(b.id);
                                try {
                                  await onDeleteBooking(b.id);
                                } finally {
                                  setDeletingKey(null);
                                }
                              }}
                              aria-label={`Delete booking by ${b.customerName}`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-red-400/30 text-[11px] text-red-300 hover:bg-red-500/15 disabled:opacity-50 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>
                                {deletingKey === b.id ? '...' : 'Delete'}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-6 pt-5 border-t border-white/10 flex flex-wrap items-center gap-5 text-xs text-[#A9A2B3]">
              <span className="inline-flex items-center gap-2">
                <span className="w-3 h-3 rounded border border-white/20 bg-[#0B0A10]" />
                <span>Open Date</span>
              </span>
              <span className="inline-flex items-center gap-2 text-[#E5B869]">
                <span className="w-3 h-3 rounded border border-[#E5B869]/60 bg-[#1D1928]" />
                <span>1 Slot Remaining</span>
              </span>
              <span className="inline-flex items-center gap-2 text-[#6B6477]">
                <span className="w-3 h-3 rounded border border-white/10 bg-[#0B0A10]/70" />
                <span>Booked</span>
              </span>
              {isOwner && (
                <span className="inline-flex items-center gap-2 text-[#F3D9A4]">
                  <span className="w-3 h-3 rounded bg-[#E5B869]" />
                  <span>Customer Booked (Owner Only)</span>
                </span>
              )}
            </div>
          </div>

          {/* Right: Selected Date Request via Email, WhatsApp & Instagram */}
          <form
            onSubmit={handleSendDateEmail}
            className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#14121C] p-6 sm:p-8 flex flex-col justify-between gap-5"
          >
            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-[#E5B869] mb-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Selected Celebration Date</span>
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#F5EFE6]">
                  {selectedDateDisplay}
                </h3>
                <p className="text-xs text-[#A9A2B3] mt-1 inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-[#E5B869]" />
                  <span>
                    {selectedStatus === 'limited'
                      ? '1 evening production slot remaining'
                      : selectedStatus === 'booked'
                        ? 'Currently booked (select another open date)'
                        : 'Open for custom birthday party styling'}
                  </span>
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="cal-name"
                    className="block text-xs font-medium text-[#D3CCD9] mb-1"
                  >
                    Your Name
                  </label>
                  <input
                    id="cal-name"
                    type="text"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3 py-2 rounded-lg bg-[#0B0A10] border border-white/15 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#E5B869]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cal-email"
                    className="block text-xs font-medium text-[#D3CCD9] mb-1"
                  >
                    Your Email
                  </label>
                  <input
                    id="cal-email"
                    type="email"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3 py-2 rounded-lg bg-[#0B0A10] border border-white/15 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#E5B869]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="cal-phone"
                    className="block text-xs font-medium text-[#D3CCD9] mb-1"
                  >
                    Phone / WhatsApp
                  </label>
                  <input
                    id="cal-phone"
                    type="tel"
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="+91 ..."
                    className="w-full px-3 py-2 rounded-lg bg-[#0B0A10] border border-white/15 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#E5B869]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cal-location"
                    className="block text-xs font-medium text-[#D3CCD9] mb-1"
                  >
                    Location
                  </label>
                  <input
                    id="cal-location"
                    type="text"
                    value={eventLocation}
                    onChange={(e) => setEventLocation(e.target.value)}
                    placeholder="City, venue, or area"
                    maxLength={140}
                    className="w-full px-3 py-2 rounded-lg bg-[#0B0A10] border border-white/15 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#E5B869]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="cal-time-window"
                  className="block text-xs font-medium text-[#D3CCD9] mb-1"
                >
                  Preferred Time Window
                </label>
                <div className="relative">
                  <Clock className="w-4 h-4 text-[#E5B869] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    id="cal-time-window"
                    value={timeWindow}
                    onChange={(e) => setTimeWindow(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0B0A10] border border-white/15 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#E5B869]"
                  >
                    {TIME_WINDOWS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="cal-event-style"
                  className="block text-xs font-medium text-[#D3CCD9] mb-1"
                >
                  Event Style
                </label>
                <select
                  id="cal-event-style"
                  value={eventStyle}
                  onChange={(e) => setEventStyle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0A10] border border-white/15 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#E5B869]"
                >
                  {EVENT_STYLES.map((style) => (
                    <option key={style} value={style}>
                      {style}
                    </option>
                  ))}
                </select>
              </div>

              {emailError && (
                <p role="alert" className="text-xs text-red-400">
                  {emailError}
                </p>
              )}

              {emailResult && (
                <div className="rounded-xl border border-[#E5B869]/40 bg-[#0B0A10] p-4 text-xs text-[#F5EFE6] space-y-2.5">
                  <p className="font-medium text-emerald-300 leading-relaxed">
                    {emailResult.emailedDirectly
                      ? `Booking details sent directly to ${emailResult.ownerEmail} and saved for our team.`
                      : `Booking details saved for ${emailResult.ownerEmail}. Tap below to send directly from your Mail app:`}
                  </p>
                  {!emailResult.emailedDirectly && (
                    <a
                      href={mailtoFallbackUrl}
                      {...getMailtoTargetProps()}
                      className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-lg bg-[#E5B869] hover:bg-[#F3D9A4] text-[#0B0A10] text-sm font-semibold transition-colors shadow-lg text-center"
                    >
                      <Mail className="w-4 h-4 shrink-0" />
                      <span>Click Here to Send in Mail App</span>
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="submit"
                disabled={emailSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#E5B869] hover:bg-[#F3D9A4] disabled:opacity-50 text-[#0B0A10] text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                <Mail className="w-4 h-4" />
                <span>
                  {emailSubmitting ? 'Sending Message...' : 'Message on Mail'}
                </span>
              </button>

              <a
                href={whatsappRequestUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1D1928] hover:bg-[#272236] border border-white/15 text-[#F5EFE6] text-sm font-medium transition-colors whitespace-nowrap"
              >
                <WhatsAppIcon className="w-4 h-4 text-[#25D366]" />
                <span>Request Date on WhatsApp</span>
              </a>

              <a
                href={instagramRequestUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1D1928] hover:bg-[#272236] border border-white/15 text-[#F5EFE6] text-sm font-medium transition-colors whitespace-nowrap"
              >
                <InstagramIcon className="w-4 h-4 shrink-0" />
                <span>Instagram Message</span>
              </a>

              <p className="text-[11px] text-center text-[#A9A2B3] tabular-nums">
                {whatsappConfig.email} · {whatsappConfig.displayPhone} ·{' '}
                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#E5B869] transition-colors"
                >
                  @{INSTAGRAM_HANDLE}
                </a>
              </p>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
