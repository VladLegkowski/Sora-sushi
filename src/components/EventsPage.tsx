import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Fish,
  MessageCircle,
  Send,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { SushiImage } from './SushiImage';
import { kitchenWhatsAppUrl } from '../utils/whatsapp';
import { EventInquiryDraft } from '../types';

const EVENTS_BANNER_URL = '/src/assets/images/private-events-banner.jpeg';

const EVENT_FORMATS = [
  {
    id: 'omakase',
    icon: Fish,
    title: 'Intimate Omakase Night',
    guests: '4–8 Guests',
    rate: 'From €75 / £65 per guest',
    description:
      'Multi-course nigiri, sashimi & signature rolls prepared live in your kitchen or dining room.',
    inclusions: [
      'Morning fish market sourcing',
      'Ceramic tableware',
      'Full kitchen cleanup',
    ],
  },
  {
    id: 'catering',
    icon: Sparkles,
    title: 'Villa & Yacht Platter Catering',
    guests: '8–25 Guests',
    rate: 'From €55 / £48 per guest',
    description:
      'Curated sushi platters, hosomaki, and artisan rolls delivered or assembled on-site for celebrations, boat days, and gatherings.',
    inclusions: [
      'Custom menu planning',
      'Eco-luxury presentation trays',
      'Condiments',
    ],
  },
  {
    id: 'workshop',
    icon: UtensilsCrossed,
    title: 'Interactive Sushi Workshop',
    guests: '4–12 Guests',
    rate: 'From €85 / £72 per guest',
    description:
      'Hands-on rolling session for birthdays, hen/stag weekends, or team retreats.',
    inclusions: [
      'Bamboo mats & ingredients',
      'Step-by-step guidance',
      'A feast of everything you roll',
    ],
  },
];

const BOOKING_STEPS = [
  {
    number: '01',
    title: 'Share Your Date & Vibe',
    copy: 'Tell me your guest count, location, and dietary preferences.',
  },
  {
    number: '02',
    title: 'Custom Menu Proposal',
    copy: 'Within 24 hours, receive a tailored menu and transparent quote in EUR or GBP.',
  },
  {
    number: '03',
    title: 'I Bring the Kitchen to You',
    copy: 'Fresh morning fish, authentic prep, live rolling, and spotless cleanup—you just pour the drinks.',
  },
];

const GUEST_COUNT_OPTIONS = ['4–6', '7–12', '13–20', '20+'];

const EXPERIENCE_TYPE_OPTIONS = [
  'Intimate Omakase',
  'Villa / Yacht Catering',
  'Sushi Workshop',
  'Custom Event',
];

const DIAL_CODES = [
  { label: '+34', value: '+34' },
  { label: '+350', value: '+350' },
  { label: '+44', value: '+44' },
];

interface FormState {
  fullName: string;
  dialCode: string;
  contact: string;
  eventDate: string;
  guests: string;
  experienceType: string;
  notes: string;
}

const EMPTY_FORM: FormState = {
  fullName: '',
  dialCode: '+34',
  contact: '',
  eventDate: '',
  guests: '4–6',
  experienceType: 'Intimate Omakase',
  notes: '',
};

// Converts the DD/MM/YYYY display format into the ISO yyyy-mm-dd the
// database stores, or null when the string isn't a complete valid date.
function eventDateToIso(value: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return null;
  const [, day, month, year] = match;
  return `${year}-${month}-${day}`;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_PATTERN = /^(\d{2})\/(\d{2})\/(\d{4})$/;

function startOfToday(): Date {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return now;
}

// Normalizes raw typing into the strict numeric DD/MM/YYYY display format:
// "1212" -> "12/12", "25122026" -> "25/12/2026".
function formatEventDateInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  const day = digits.slice(0, 2);
  const month = digits.slice(2, 4);
  const year = digits.slice(4, 8);
  let value = day;
  if (month || day.length === 2) value += '/';
  if (month) value += month;
  if (year || month.length === 2) value += '/';
  if (year) value += year;
  return value;
}

function validateForm(form: FormState): Partial<Record<keyof FormState, string>> {
  const errors: Partial<Record<keyof FormState, string>> = {};

  if (form.fullName.trim().length < 2) {
    errors.fullName = 'Please add your full name so we know who to reply to.';
  }

  const contact = form.contact.trim();
  const contactDigits = contact.replace(/\D/g, '');
  const isEmail = EMAIL_PATTERN.test(contact);
  const isPhone = contactDigits.length >= 7;
  if (!contact) {
    errors.contact = 'Add an email or WhatsApp number so we can reach you.';
  } else if (!isEmail && !isPhone) {
    errors.contact = 'Enter a valid email address or phone number.';
  }

  const dateMatch = DATE_PATTERN.exec(form.eventDate);
  if (!dateMatch) {
    errors.eventDate = 'Enter a date as DD/MM/YYYY.';
  } else {
    const [, day, month, year] = dateMatch;
    const parsed = new Date(Number(year), Number(month) - 1, Number(day));
    const isRealDate =
      parsed.getFullYear() === Number(year) &&
      parsed.getMonth() === Number(month) - 1 &&
      parsed.getDate() === Number(day);
    if (!isRealDate) {
      errors.eventDate = 'That date doesn’t exist — check the day and month.';
    } else if (parsed < startOfToday()) {
      errors.eventDate = 'Please choose a date in the future.';
    }
  }

  return errors;
}

export function EventsPage({
  onSubmitInquiry,
}: {
  onSubmitInquiry: (draft: EventInquiryDraft) => Promise<boolean>;
}) {
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const whatsappHref = useMemo(    () =>
      kitchenWhatsAppUrl(
        'Hi Elena! I would like to host a private sushi night — can we check a date?'
      ),
    []
  );

  const updateField = (field: keyof FormState) => (
    event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    const value = event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    const nextErrors = validateForm(form);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    const isoDate = eventDateToIso(form.eventDate);
    if (isoDate === null) return;
    const isEmail = EMAIL_PATTERN.test(form.contact.trim());
    const contact = isEmail
      ? form.contact.trim()
      : `${form.dialCode} ${form.contact.trim()}`;
    setSubmitting(true);
    setSubmitError(null);
    const ok = await onSubmitInquiry({
      fullName: form.fullName,
      contact,
      eventDate: isoDate,
      guests: form.guests,
      experienceType: form.experienceType,
      notes: form.notes,
    });
    setSubmitting(false);
    if (ok) {
      setSubmitted(true);
    } else {
      setSubmitError(
        'Something went wrong sending your inquiry — please try again or message on WhatsApp.'
      );
    }
  };

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setErrors({});
    setSubmitted(false);
    setSubmitError(null);
  };

  const inputClass = (hasError: boolean) =>
    `w-full min-h-[44px] rounded-[10px] bg-surface-container-lowest border px-3.5 py-2.5 font-body text-[14px] text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 transition-colors ${
      hasError
        ? 'border-error focus:ring-error'
        : 'border-outline-variant focus:ring-secondary/70 hover:border-outline'
    }`;

  // Selects share the exact text-input box (same min-height, padding, radius)
  // with a custom chevron instead of the native dropdown chrome.
  const selectClass = `${inputClass(false)} appearance-none pr-9`;

  const selectChevron = (
    <ChevronDown
      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-on-surface-variant"
      aria-hidden="true"
    />
  );

  const labelClass = 'font-label text-[13px] font-semibold text-on-surface';
  const errorTextClass = 'font-body text-[12px] leading-[18px] text-error';

  const scrollToInquiry = () => {
    document.getElementById('inquire')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <main className="flex-1 w-full flex flex-col gap-10 md:gap-14 py-6 md:py-10">
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section className="relative w-full rounded-2xl overflow-hidden border border-outline-variant min-h-[340px] md:min-h-[460px] aspect-[16/9] max-h-[560px] flex flex-col justify-end bg-deep-charcoal">
        <SushiImage
          src={EVENTS_BANNER_URL}
          alt="Pixel-art private sushi table set for a cozy omakase evening"
          className="absolute inset-0 w-full h-full object-cover"
        />
        {/* Same bottom-to-top dark scrim as the main hero so typography stays crisp */}
        <div className="absolute inset-x-0 bottom-0 h-4/5 bg-gradient-to-t from-[#1E1916] via-[#1E1916]/55 to-transparent" />
        <div
          className="absolute top-4 left-4 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-success-container/90 text-on-success-container font-label text-[11px] md:text-[12px] font-semibold backdrop-blur-sm"
        >
          <span className="w-2 h-2 rounded-full shrink-0 bg-success" aria-hidden="true" />
          Now Booking 2026/2027 Private Dates
        </div>
        <div className="relative z-10 p-4 md:p-8 flex flex-col gap-2 md:gap-2.5">
          <h1 className="font-headline text-[28px] leading-[32px] md:text-[40px] md:leading-[44px] tracking-[-0.5px] text-on-surface text-balance">
            Private Sushi Chef, At Your Table
          </h1>
          <p className="font-body text-[14px] md:text-[16px] leading-[22px] text-on-surface-variant max-w-prose">
            Live hand-rolled omakase, villa dinners, and yacht catering across La
            Línea, Gibraltar, Alcaidesa &amp; Sotogrande.
          </p>
          <div className="mt-1.5">
            <button
              type="button"
              onClick={scrollToInquiry}
              className="inline-flex items-center gap-2 rounded-[10px] bg-secondary text-on-secondary px-4 py-2.5 font-label text-[13px] font-semibold hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber"
            >
              <CalendarDays className="w-4 h-4" aria-hidden="true" />
              Request a Date
            </button>
          </div>
        </div>
      </section>

      {/* ── Three Event Formats ──────────────────────────────────────────── */}
      <section className="flex flex-col gap-6 md:gap-8">
        <div className="flex flex-col gap-2">
          <h2 className="font-headline text-[26px] md:text-[32px] leading-tight tracking-[-0.5px] text-on-surface">
            Three Ways to Host
          </h2>
          <p className="font-body text-[14px] md:text-[16px] text-on-surface-variant max-w-2xl">
            Pick the format that fits your evening—every booking starts with fresh
            morning fish and ends with a spotless kitchen.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5">
          {EVENT_FORMATS.map((format) => (
            <article
              key={format.id}
              className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 md:p-6 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="w-10 h-10 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center">
                  <format.icon className="w-5 h-5" aria-hidden="true" />
                </span>
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container font-label text-[11px] font-semibold whitespace-nowrap">
                  {format.guests}
                </span>
              </div>
              <h3 className="font-headline text-[17px] md:text-[18px] leading-snug text-on-surface">
                {format.title}
              </h3>
              <p className="font-mono text-[12.5px] font-medium text-secondary">
                {format.rate}
              </p>
              <p className="font-body text-[13.5px] md:text-[14px] leading-[21px] text-on-surface-variant">
                {format.description}
              </p>
              <ul className="mt-auto flex flex-col gap-1.5 pt-1 border-t border-outline-variant/60">
                {format.inclusions.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 font-body text-[13px] leading-[20px] text-on-surface"
                  >
                    <CheckCircle2
                      className="w-4 h-4 mt-0.5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span>Includes {item.toLowerCase()}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      {/* ── How a Private Booking Works ──────────────────────────────────── */}
      <section className="flex flex-col gap-6 md:gap-8">
        <div className="flex flex-col gap-2">
          <h2 className="font-headline text-[26px] md:text-[32px] leading-tight tracking-[-0.5px] text-on-surface">
            How a Private Booking Works
          </h2>
        </div>
        <ol className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5">
          {BOOKING_STEPS.map((step) => (
            <li
              key={step.number}
              className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 md:p-6 flex flex-col gap-2"
            >
              <span className="font-mono text-[13px] font-medium tracking-[2px] text-primary">
                {step.number}
              </span>
              <h3 className="font-headline text-[16px] md:text-[17px] leading-snug text-on-surface">
                {step.title}
              </h3>
              <p className="font-body text-[13.5px] leading-[21px] text-on-surface-variant">
                {step.copy}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {/* ── Event Inquiry Form ───────────────────────────────────────────── */}
      <section id="inquire" className="scroll-mt-20 flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h2 className="font-headline text-[26px] md:text-[32px] leading-tight tracking-[-0.5px] text-on-surface">
            Request a Date
          </h2>
          <p className="font-body text-[14px] md:text-[16px] text-on-surface-variant max-w-2xl">
            Tell me about your event and I’ll reply within 24 hours with a
            tailored menu and quote in EUR or GBP.
          </p>
        </div>

        {submitted ? (
          <div
            role="status"
            className="rounded-2xl border border-primary/40 bg-primary-container p-6 md:p-10 flex flex-col items-center gap-4 text-center"
          >
            <span className="w-14 h-14 rounded-full bg-primary text-on-primary flex items-center justify-center">
              <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
            </span>
            <h3 className="font-headline text-[22px] md:text-[26px] leading-snug text-on-primary-container text-balance">
              Thank you — your table is on my calendar!
            </h3>
            <p className="font-body text-[14px] md:text-[16px] leading-[22px] text-on-primary-container/90 max-w-md text-center">
              Your inquiry is in. Every private date gets a personal reply within
              24 hours with a custom menu and a transparent quote in EUR or GBP.
              Get the rice ready!
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-[10px] border border-on-primary-container/40 text-on-primary-container px-4 py-2.5 font-label text-[13px] font-semibold hover:bg-on-primary-container/10 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  Message on WhatsApp
                </a>
              )}
              <button
                type="button"
                onClick={resetForm}
                className="font-label text-[13px] font-semibold text-on-primary-container/80 hover:text-on-primary-container underline underline-offset-4 transition-colors"
              >
                Send another inquiry
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 md:p-8 flex flex-col gap-5"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">
              {/* Full Name */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="event-name" className={labelClass}>
                  Full Name
                </label>
                <input
                  id="event-name"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder="e.g. Carmen Ruiz"
                  value={form.fullName}
                  onChange={updateField('fullName')}
                  aria-invalid={Boolean(errors.fullName)}
                  className={inputClass(Boolean(errors.fullName))}
                />
                {errors.fullName && <p className={errorTextClass}>{errors.fullName}</p>}
              </div>

              {/* Email or WhatsApp Number */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="event-contact" className={labelClass}>
                  Email or WhatsApp Number
                </label>
                <div className="flex gap-2">
                  <div className="relative shrink-0 w-[86px]">
                    <select
                      aria-label="Country code"
                      value={form.dialCode}
                      onChange={updateField('dialCode')}
                      className="w-full h-[44px] rounded-[10px] bg-surface-container-low border border-outline-variant px-2.5 font-mono text-[13px] text-on-surface appearance-none focus:outline-none focus:ring-2 focus:ring-secondary/70 hover:border-outline transition-colors"
                    >
                      {DIAL_CODES.map((code) => (
                        <option key={code.value} value={code.value}>
                          {code.label}
                        </option>
                      ))}
                    </select>
                    {selectChevron}
                  </div>
                  <input
                    id="event-contact"
                    name="contact"
                    type="text"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="you@email.com or 600 123 456"
                    value={form.contact}
                    onChange={updateField('contact')}
                    aria-invalid={Boolean(errors.contact)}
                    className={`${inputClass(Boolean(errors.contact))} min-w-0 flex-1`}
                  />
                </div>
                {errors.contact && <p className={errorTextClass}>{errors.contact}</p>}
              </div>

              {/* Event Date — plain numeric text field in DD/MM/YYYY format,
                  deliberately not a native date picker so no calendar UI can open */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="event-date" className={labelClass}>
                  Event Date
                </label>
                <input
                  id="event-date"
                  name="eventDate"
                  type="text"
                  inputMode="numeric"
                  pattern="\d{2}/\d{2}/\d{4}"
                  maxLength={10}
                  placeholder="DD/MM/YYYY"
                  value={form.eventDate}
                  onChange={(event) => {
                    const formatted = formatEventDateInput(event.target.value);
                    setForm((prev) => ({ ...prev, eventDate: formatted }));
                    setErrors((prev) => {
                      if (!prev.eventDate) return prev;
                      const next = { ...prev };
                      delete next.eventDate;
                      return next;
                    });
                  }}
                  aria-invalid={Boolean(errors.eventDate)}
                  className={`${inputClass(Boolean(errors.eventDate))} font-mono tabular-nums`}
                />
                {errors.eventDate && <p className={errorTextClass}>{errors.eventDate}</p>}
              </div>

              {/* Estimated Guest Count */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="event-guests" className={labelClass}>
                  Estimated Guest Count
                </label>
                <div className="relative">
                  <select
                    id="event-guests"
                    name="guests"
                    value={form.guests}
                    onChange={updateField('guests')}
                    className={selectClass}
                  >
                    {GUEST_COUNT_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option} Guests
                      </option>
                    ))}
                  </select>
                  {selectChevron}
                </div>
              </div>

              {/* Experience Type */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="event-experience" className={labelClass}>
                  Experience Type
                </label>
                <div className="relative">
                  <select
                    id="event-experience"
                    name="experienceType"
                    value={form.experienceType}
                    onChange={updateField('experienceType')}
                    className={selectClass}
                  >
                    {EXPERIENCE_TYPE_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  {selectChevron}
                </div>
              </div>

              {/* Dietary Notes */}
              <div className="flex flex-col gap-1.5 md:col-span-2">
                <label htmlFor="event-notes" className={labelClass}>
                  Dietary Notes &amp; Menu Wishes
                </label>
                <textarea
                  id="event-notes"
                  name="notes"
                  rows={4}
                  placeholder="Allergies, vegetarian options, celebration cakes, favorite rolls…"
                  value={form.notes}
                  onChange={updateField('notes')}
                  className={`${inputClass(false)} resize-y`}
                />
              </div>
            </div>

            <div className="flex flex-col items-start gap-3 pt-1">
              {submitError && (
                <p className="font-body text-[13px] leading-[19px] text-error">
                  {submitError}
                </p>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-[10px] bg-secondary text-on-secondary px-5 py-3 font-label text-[14px] font-semibold hover:opacity-90 disabled:opacity-60 disabled:hover:opacity-60 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber"
              >
                <Fish className="w-4 h-4" aria-hidden="true" />
                {submitting ? 'Sending…' : 'Send Event Inquiry'}
              </button>
              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-label text-[13px] font-semibold text-on-surface-variant hover:text-on-surface underline decoration-outline underline-offset-4 transition-colors"
                >
                  Or message directly on WhatsApp
                </a>
              )}
            </div>
          </form>
        )}
      </section>

      {/* ── Bottom CTA back to menu ──────────────────────────────────────── */}
      <section className="rounded-2xl bg-primary text-on-primary p-6 md:p-10 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
        <div className="flex flex-col gap-2">
          <h2 className="font-headline text-[24px] md:text-[30px] leading-tight tracking-[-0.5px] text-balance">
            Not hosting yet? Order tonight instead.
          </h2>
          <p className="font-body text-[14px] md:text-[16px] text-on-primary/85">
            Fresh batches rolled to order and delivered across the bay.
          </p>
        </div>
        <a
          href="/#menu"
          className="inline-flex self-start md:self-center items-center gap-2 rounded-[10px] bg-secondary text-on-secondary px-5 py-3 font-label text-[14px] font-semibold whitespace-nowrap hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-primary"
        >
          Explore the Menu
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </a>
      </section>
    </main>
  );
}
