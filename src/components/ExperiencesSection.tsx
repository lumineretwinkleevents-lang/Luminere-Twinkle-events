import {
  ArrowUpRight,
  Baby,
  Briefcase,
  Cake,
  Camera,
  ClipboardList,
  Gem,
  Heart,
  MoonStar,
  PartyPopper,
  Plane,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PARTY_EXPERIENCES } from '../data/defaultEvents';
import { ServiceIconKey, WhatsAppConfig } from '../types/events';
import { buildWhatsAppUrl } from '../utils/storage';
import { WhatsAppIcon } from './WhatsAppIcon';

interface ExperiencesSectionProps {
  whatsappConfig: WhatsAppConfig;
}

function ServiceIcon({ iconKey }: { iconKey?: ServiceIconKey }) {
  const cls = 'w-6 h-6 text-[#E5B869]';
  switch (iconKey) {
    case 'cake':
      return <Cake className={cls} />;
    case 'gem':
      return <Gem className={cls} />;
    case 'heart':
      return <Heart className={cls} />;
    case 'party':
      return <PartyPopper className={cls} />;
    case 'baby':
      return <Baby className={cls} />;
    case 'sun':
      return <Sun className={cls} />;
    case 'briefcase':
      return <Briefcase className={cls} />;
    case 'plane':
      return <Plane className={cls} />;
    case 'moon':
      return <MoonStar className={cls} />;
    case 'camera':
      return <Camera className={cls} />;
    case 'clipboard':
      return <ClipboardList className={cls} />;
    case 'sparkles':
    default:
      return <Sparkles className={cls} />;
  }
}

function AnimatedStat({
  target,
  suffix,
  label,
}: {
  target: number;
  suffix: string;
  label: string;
}) {
  const [value, setValue] = useState(target);
  const hasAnimatedRef = useRef(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !hasAnimatedRef.current) {
          hasAnimatedRef.current = true;
          const start = performance.now();
          const duration = 900;
          const tick = (now: number) => {
            const progress = Math.min(1, (now - start) / duration);
            const eased = 1 - Math.pow(1 - progress, 3);
            setValue(Math.max(1, Math.round(eased * target)));
            if (progress < 1) {
              requestAnimationFrame(tick);
            } else {
              setValue(target);
            }
          };
          requestAnimationFrame(tick);
          observer.disconnect();
        }
      },
      { threshold: 0.35 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [target]);

  return (
    <div
      ref={ref}
      className="rounded-2xl border border-[#E5B869]/25 bg-[#14121C] px-3 py-5 sm:py-6 text-center"
    >
      <div className="font-display text-3xl sm:text-4xl font-bold text-[#E5B869] tabular-nums leading-none">
        {value}
        {suffix}
      </div>
      <div className="text-xs text-[#A9A2B3] mt-2 tracking-wide">{label}</div>
    </div>
  );
}

export function ExperiencesSection({ whatsappConfig }: ExperiencesSectionProps) {
  return (
    <section
      id="experiences"
      className="py-20 sm:py-24 px-6 border-b border-white/10 bg-[#0F0D16]"
    >
      <div className="max-w-[1280px] mx-auto space-y-24">
        {/* 01. What We Do — 4-Column Signature Services Grid (leads Experiences directly) */}
        <div>
          <div className="text-center max-w-2xl mx-auto mb-14">
            <p className="text-xs font-medium uppercase tracking-[0.22em] text-[#E5B869] mb-2">
              What We Do
            </p>
            <h2
              className="font-display text-3xl sm:text-5xl font-semibold text-[#F5EFE6] tracking-tight leading-tight"
              style={{ textWrap: 'balance' }}
            >
              Our Signature Services
            </h2>
            <p className="text-sm sm:text-base text-[#A9A2B3] mt-3 leading-relaxed">
              Tailored celebration planning, styled and executed with the same
              care from the first sketch to the final toast.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {PARTY_EXPERIENCES.map((exp) => {
              const packageMessage = `Hello Lumière Twinkle Events! I am interested in "${exp.title}". Please share package details.`;
              const url = buildWhatsAppUrl(whatsappConfig, packageMessage);

              return (
                <a
                  key={exp.index}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group rounded-[20px] border border-[#E5B869]/20 bg-[#14121C] px-6 py-8 flex flex-col justify-between transition-all duration-300 hover:-translate-y-2 hover:border-[#E5B869] hover:shadow-[0_20px_40px_rgba(229,184,105,0.15)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5B869]"
                >
                  <div>
                    <div className="w-[52px] h-[52px] rounded-[14px] bg-[#E5B869]/12 border border-[#E5B869]/20 flex items-center justify-center mb-5 shrink-0 transition-colors group-hover:bg-[#E5B869]/20">
                      <ServiceIcon iconKey={exp.iconKey} />
                    </div>

                    <h3 className="font-display text-2xl font-semibold text-[#F5EFE6] group-hover:text-[#F3D9A4] transition-colors mb-2.5">
                      {exp.title}
                    </h3>
                    <p className="text-sm text-[#A9A2B3] leading-relaxed mb-6">
                      {exp.description}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-white/10 flex items-center justify-between text-xs font-semibold text-[#E5B869] group-hover:text-[#F3D9A4]">
                    <span className="inline-flex items-center gap-1.5">
                      <WhatsAppIcon className="w-3.5 h-3.5 text-[#25D366]" />
                      <span>Booking on WhatsApp</span>
                    </span>
                    <ArrowUpRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </a>
              );
            })}
          </div>
        </div>

        {/* 02. About Us + Animated Stats + Editorial Showcase */}
        <div className="border-t border-white/10 pt-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-medium uppercase tracking-[0.22em] text-[#E5B869]">
              About Us
            </p>
            <h3
              className="font-display text-3xl sm:text-5xl font-semibold text-[#F5EFE6] tracking-tight leading-tight"
              style={{ textWrap: 'balance' }}
            >
              Creating Magic in Every Detail
            </h3>
            <p className="text-sm sm:text-base text-[#D3CCD9] leading-relaxed">
              We believe every milestone celebration tells its own story. From
              intimate candlelit birthday dinners and joyful pastel baby
              showers to grand wedding stages and twilight rooftop lounges,
              Lumière Twinkle Events transforms your vision into unforgettable
              memories.
            </p>

            <div className="grid grid-cols-3 gap-3.5 sm:gap-5 pt-4">
              <AnimatedStat target={140} suffix="+" label="Events Planned" />
              <AnimatedStat target={5} suffix="+" label="Years Experience" />
              <AnimatedStat target={98} suffix="%" label="Client Satisfaction" />
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative rounded-3xl overflow-hidden border border-[#E5B869]/25 bg-[#14121C] aspect-[4/5] max-h-[520px] w-full">
              <img
                src="/src/assets/images/event_floral_arch_1795954836508.jpg"
                alt="Signature orchid arch and champagne tower celebration by Lumière Twinkle Events"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#0B0A10] via-[#0B0A10]/20 to-transparent"
                aria-hidden="true"
              />
              <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs text-[#E5B869] font-medium">
                    Signature Spatial Styling
                  </p>
                  <p className="font-display text-2xl font-semibold text-[#F5EFE6]">
                    Lumière Twinkle Atelier
                  </p>
                </div>
                <a
                  href={buildWhatsAppUrl(
                    whatsappConfig,
                    'Hello Lumière Twinkle Events! I would love to book a celebration consultation.',
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E5B869] hover:bg-[#F3D9A4] text-[#0B0A10] text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  <WhatsAppIcon className="w-3.5 h-3.5" />
                  <span>Book Consultation</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
