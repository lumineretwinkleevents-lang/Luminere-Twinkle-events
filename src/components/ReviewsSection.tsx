import { ArrowUpRight, Check, Star, Trash2 } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { CustomerReview } from '../types/events';
import { INSTAGRAM_URL } from '../utils/storage';
import { InstagramIcon } from './InstagramIcon';

interface ReviewsSectionProps {
  isOwner: boolean;
  ownerToken: string | null;
}

const RATING_LABELS: Record<number, string> = {
  1: '1 / 5 Stars — Fair',
  2: '2 / 5 Stars — Good',
  3: '3 / 5 Stars — Very Good',
  4: '4 / 5 Stars — Great',
  5: '5 / 5 Stars — Exceptional',
};

function StarRow({
  rating,
  sizeClass = 'w-4 h-4',
}: {
  rating: number;
  sizeClass?: string;
}) {
  return (
    <div
      className="inline-flex items-center gap-1"
      aria-label={`${rating} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${sizeClass} ${
            n <= rating
              ? 'fill-[#E5B869] text-[#E5B869]'
              : 'text-white/20 fill-transparent'
          }`}
        />
      ))}
    </div>
  );
}

export function ReviewsSection({ isOwner, ownerToken }: ReviewsSectionProps) {
  const [customReviews, setCustomReviews] = useState<CustomerReview[]>([]);
  const [author, setAuthor] = useState('');
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [quote, setQuote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  useEffect(() => {
    void fetch('/api/reviews')
      .then((res) => res.json() as Promise<{ ok?: boolean; reviews?: CustomerReview[] }>)
      .then((data) => {
        if (data.ok && Array.isArray(data.reviews)) {
          setCustomReviews(data.reviews);
        }
      })
      .catch(() => {
        // Keep default verified reviews if offline
      });
  }, []);

  const allReviews = customReviews;

  const averageRating = useMemo(() => {
    if (allReviews.length === 0) return '5.0';
    const sum = allReviews.reduce((acc, r) => acc + r.rating, 0);
    return (sum / allReviews.length).toFixed(1);
  }, [allReviews]);

  const roundedAverageStars = useMemo(() => {
    if (allReviews.length === 0) return 5;
    return Math.round(
      allReviews.reduce((acc, r) => acc + r.rating, 0) / allReviews.length,
    );
  }, [allReviews]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmittedSuccess(false);

    if (!author.trim()) {
      setErrorMsg('Please enter your name.');
      return;
    }
    if (quote.trim().length < 5) {
      setErrorMsg('Please write a short review (at least 5 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          author: author.trim(),
          rating,
          quote: quote.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        reviews?: CustomerReview[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Unable to post your review right now.');
        return;
      }
      if (Array.isArray(data.reviews)) {
        setCustomReviews(data.reviews);
      }
      setAuthor('');
      setQuote('');
      setRating(5);
      setSubmittedSuccess(true);
    } catch {
      setErrorMsg('Unable to reach server to post your review.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteReview = async (id: string) => {
    if (!isOwner || !ownerToken) return;
    try {
      const res = await fetch(`/api/reviews/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      const data = (await res.json()) as {
        ok?: boolean;
        reviews?: CustomerReview[];
      };
      if (res.ok && data.ok && Array.isArray(data.reviews)) {
        setCustomReviews(data.reviews);
      }
    } catch {
      // Ignore network errors cleanly
    }
  };

  const activeStarValue = hoverRating || rating;

  return (
    <section
      id="reviews"
      className="py-20 sm:py-24 px-6 border-b border-white/10 bg-[#0F0D16]"
    >
      <div className="max-w-[1280px] mx-auto">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#E5B869] tracking-wide mb-2">
              05. Client Reviews &amp; Ratings
            </p>
            <h2
              className="font-display text-3xl sm:text-5xl font-semibold text-[#F5EFE6] tracking-tight leading-tight"
              style={{ textWrap: 'balance' }}
            >
              5-Star Client Reviews
            </h2>
            <p className="text-sm sm:text-base text-[#A9A2B3] mt-3 leading-relaxed">
              Share your experience with Lumière Twinkle Events or read how
              guests rated our birthday parties, florals, and event styling.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <div className="rounded-xl border border-[#E5B869]/30 bg-[#14121C] px-4 py-2.5 flex items-center gap-3">
              <span className="font-display text-2xl font-bold text-[#E5B869] tabular-nums leading-none">
                {averageRating}
              </span>
              <div>
                <StarRow rating={roundedAverageStars} sizeClass="w-3.5 h-3.5" />
                <p className="text-[11px] text-[#A9A2B3] tabular-nums mt-0.5">
                  {allReviews.length === 0
                    ? 'No Reviews Yet'
                    : `${allReviews.length} ${allReviews.length === 1 ? 'Client Review' : 'Client Reviews'}`}
                </p>
              </div>
            </div>

            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#E5B869]/35 bg-[#14121C] hover:border-[#E5B869] text-xs font-semibold text-[#E5B869] hover:text-[#F3D9A4] transition-colors whitespace-nowrap"
            >
              <InstagramIcon className="w-4 h-4 shrink-0" />
              <span>See Reviews on Instagram</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Interactive 5-Star Review Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-5 rounded-2xl border border-[#E5B869]/25 bg-[#14121C] p-6 sm:p-8 space-y-4"
          >
            <div>
              <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#F5EFE6]">
                Write a Review
              </h3>
              <p className="text-xs text-[#A9A2B3] mt-1">
                Tap the stars below to rate your celebration experience.
              </p>
            </div>

            <div>
              <span className="block text-xs font-medium text-[#D3CCD9] mb-2">
                Your Star Rating
              </span>
              <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B0A10] px-4 py-3">
                <div
                  className="flex items-center gap-1.5"
                  onMouseLeave={() => setHoverRating(0)}
                >
                  {[1, 2, 3, 4, 5].map((star) => {
                    const filled = star <= activeStarValue;
                    return (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        onMouseEnter={() => setHoverRating(star)}
                        aria-label={`Rate ${star} out of 5 stars`}
                        aria-pressed={rating === star}
                        className="p-1 rounded-md transition-transform duration-150 hover:scale-110 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5B869]"
                      >
                        <Star
                          className={`w-6 h-6 transition-colors ${
                            filled
                              ? 'fill-[#E5B869] text-[#E5B869]'
                              : 'text-white/25 fill-transparent'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
                <span className="text-xs font-medium text-[#E5B869] tabular-nums">
                  {RATING_LABELS[activeStarValue]}
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="review-author"
                className="block text-xs font-medium text-[#D3CCD9] mb-1"
              >
                Your Name
              </label>
              <input
                id="review-author"
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Full name"
                maxLength={80}
                className="w-full px-3 py-2 rounded-lg bg-[#0B0A10] border border-white/15 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#E5B869]"
              />
            </div>

            <div>
              <label
                htmlFor="review-quote"
                className="block text-xs font-medium text-[#D3CCD9] mb-1"
              >
                Your Experience
              </label>
              <textarea
                id="review-quote"
                rows={4}
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
                placeholder="Tell future clients about the decor, cake stage, balloons, or team coordination..."
                maxLength={600}
                className="w-full px-3 py-2.5 rounded-lg bg-[#0B0A10] border border-white/15 text-sm text-[#F5EFE6] focus:outline-none focus:border-[#E5B869] resize-y"
              />
            </div>

            {errorMsg && (
              <p role="alert" className="text-xs text-red-400">
                {errorMsg}
              </p>
            )}

            {submittedSuccess && (
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-200 flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Thank you! Your review is now live on the page.</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#E5B869] hover:bg-[#F3D9A4] disabled:opacity-50 text-[#0B0A10] text-sm font-semibold transition-colors cursor-pointer"
            >
              <Star className="w-4 h-4 fill-[#0B0A10]" />
              <span>
                {submitting
                  ? 'Submitting Review...'
                  : `Post ${rating}-Star Review`}
              </span>
            </button>
          </form>

          {/* Right: Client Reviews Grid or Clean Empty State */}
          <div className="lg:col-span-7">
            {allReviews.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#14121C] p-10 sm:p-12 text-center flex flex-col items-center justify-center min-h-[320px]">
                <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-[#E5B869]/30 bg-[#E5B869]/10 px-4 py-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className="w-4 h-4 fill-[#E5B869] text-[#E5B869]"
                    />
                  ))}
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#F5EFE6]">
                  Fresh Reviews Coming Soon
                </h3>
                <p className="text-sm text-[#A9A2B3] mt-2.5 max-w-md leading-relaxed">
                  Be the first guest or host to leave a 5-star review using the
                  form. Every submitted review appears right here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {allReviews.map((review) => (
                  <article
                    key={review.id}
                    className="rounded-2xl border border-white/10 bg-[#14121C] p-6 flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <StarRow rating={review.rating} sizeClass="w-4 h-4" />
                        {isOwner && review.isCustom && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteReview(review.id)}
                            aria-label={`Delete review by ${review.author}`}
                            title="Remove review"
                            className="p-1.5 rounded-md border border-white/10 text-[#A9A2B3] hover:text-red-400 hover:border-red-400/40 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <p className="text-sm text-[#F5EFE6] leading-relaxed">
                        “{review.quote}”
                      </p>
                    </div>

                    <div className="border-t border-white/10 pt-4 flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-[#E5B869]/18 border border-[#E5B869]/35 flex items-center justify-center text-[#E5B869] font-display text-base font-semibold shrink-0">
                        {review.author.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#F5EFE6] truncate">
                          {review.author}
                        </p>
                        <p className="text-xs text-[#A9A2B3] truncate">
                          {review.dateLabel}
                        </p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
