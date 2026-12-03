import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BadgeIndianRupee,
  BadgeCheck,
  CloudSun,
  Flower2,
  Handshake,
  Leaf,
  MapPin,
  Mic,
  Quote,
  Sparkles,
  Sprout,
  Star,
  Truck,
  UserCheck,
  ShoppingBasket,
  Wheat,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { platformImpact } from '../lib/service.js';
import { db } from '../lib/db.js';
import { img } from '../lib/images.js';
import { CROP_LIBRARY, cropImageFor } from '../data/seed.js';
import { SafeImage, StarRating } from '../components/ui.jsx';

const fadeUp = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.45, ease: 'easeOut' },
};

/** Anime-style floating decorative element (gentle looping drift). */
function FloatingBit({ children, className = '', delay = 0, duration = 6, y = 12, rotate = 0 }) {
  return (
    <motion.span
      aria-hidden="true"
      initial={{ y: 0, rotate: 0 }}
      animate={{ y: [0, -y, 0], rotate: [0, rotate, 0] }}
      transition={{ duration, repeat: Infinity, ease: 'easeInOut', delay }}
      className={className}
    >
      {children}
    </motion.span>
  );
}

// Anime / Studio-Ghibli inspired illustrations for the spotlight gallery.
const SPOTLIGHT = [
  {
    key: 'spot1',
    prompt:
      'anime style illustration of a cheerful young Indian farmer harvesting fresh vegetables in a lush green field, studio ghibli inspired, soft pastel colors, warm golden sunlight, wholesome, highly detailed',
  },
  {
    key: 'spot2',
    prompt:
      'anime style illustration of a smiling Indian farmer speaking into a smartphone with glowing voice waves and sparkles, studio ghibli inspired, cozy village background, warm evening colors, whimsical',
  },
  {
    key: 'spot3',
    prompt:
      'anime style illustration of a tiny green delivery truck arriving at a village home with baskets of fresh farm vegetables, studio ghibli inspired, gentle morning light, wholesome, charming',
  },
];

function inr(n) {
  if (n >= 100000) return `₹${(n / 100000).toFixed(1)}L`;
  if (n >= 1000) return `₹${(n / 1000).toFixed(1)}K`;
  return `₹${Math.round(n)}`;
}

export default function Landing() {
  const { t } = useLanguage();
  const { user, role } = useAuth();
  const impact = platformImpact();
  const reviews = db.list('reviews');
  const avgPlatformRating = reviews.length
    ? reviews.reduce((s, r) => s + (r.rating || 0), 0) / reviews.length
    : 4.6;

  const features = [
    { icon: Sprout, title: t('landing.f1Title'), body: t('landing.f1Body') },
    { icon: MapPin, title: t('landing.f2Title'), body: t('landing.f2Body') },
    { icon: Handshake, title: t('landing.f3Title'), body: t('landing.f3Body') },
    { icon: Star, title: t('landing.f4Title'), body: t('landing.f4Body') },
    { icon: Mic, title: t('landing.f5Title'), body: t('landing.f5Body') },
    { icon: BadgeIndianRupee, title: t('landing.f6Title'), body: t('landing.f6Body') },
  ];

  const steps = [t('landing.step1'), t('landing.step2'), t('landing.step3'), t('landing.step4'), t('landing.step5')];
  const spotlight = SPOTLIGHT.map((s) => ({ label: t(`landing.${s.key}`), src: img(s.prompt, 'portrait_4_3') }));
  const marquee = CROP_LIBRARY.slice(0, 10);

  return (
    <div className="overflow-hidden">
      {/* ---------------------------------------------------------- Hero */}
      <section className="relative overflow-hidden">
        <video
          src="/videos/hero-bg.mp4"
          autoPlay
          loop
          muted
          playsInline
          poster="/images/agritech-hero-cinematic.jpg"
          aria-hidden="true"
          className="absolute inset-0 -z-20 h-full w-full object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-forest-950/85 via-forest-950/65 to-forest-950/40" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-forest-950/60 via-transparent to-forest-950/30" />

        <div className="container-x grid items-center gap-12 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:py-20">
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }}>
            <span className="chip border border-white/30 bg-white/90 text-forest-900 backdrop-blur">
              <Sparkles size={13} /> {t('landing.badge')}
            </span>

            <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-white drop-shadow-sm sm:text-5xl lg:text-[3.4rem]">
              {t('landing.heroTitle')}{' '}
              <span className="text-leaf-400">
                {t('landing.heroTitleAccent')}
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-cream-100/90 sm:text-lg">
              {t('landing.heroSubtitle')}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link to="/marketplace" className="btn-primary px-5 py-3 text-base">
                {t('landing.ctaPrimary')} <ArrowRight size={17} />
              </Link>
              <Link to="/register" className="btn bg-white/90 px-5 py-3 text-base text-forest-950 shadow-soft hover:bg-white">
                <Sprout size={17} /> {t('landing.ctaSecondary')}
              </Link>
              {!user && (
                <Link to="/assistant" className="btn-accent px-5 py-3 text-base">
                  <Mic size={17} /> {t('nav.assistant')}
                </Link>
              )}
              {user && (
                <Link
                  to={role === 'farmer' ? '/farmer' : role === 'employee' ? '/employee' : '/customer'}
                  className="btn-accent px-5 py-3 text-base"
                >
                  {t('nav.dashboard')} <ArrowRight size={17} />
                </Link>
              )}
            </div>

            <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4">
              {[
                { label: t('landing.statFarmers'), value: impact.farmers },
                { label: t('landing.statCrops'), value: db.list('crops').length },
                { label: t('landing.statSavings'), value: inr(impact.savings || 0) },
              ].map((s) => (
                <div key={s.label} className="rounded-2xl border border-white/35 bg-white/90 px-3 py-3 shadow-soft backdrop-blur">
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-forest-950/60">{s.label}</dt>
                  <dd className="mt-1 font-display text-xl font-extrabold text-forest-800">{s.value}</dd>
                </div>
              ))}
            </dl>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="relative"
          >
            <div className="relative overflow-hidden rounded-4xl border border-forest-100 shadow-soft">
              <SafeImage
                src="/images/agritech-hero-cinematic.jpg"
                alt="Karnataka farmland"
                rounded="rounded-4xl"
                className="h-[24rem] w-full sm:h-[30rem]"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-forest-950/85 to-transparent p-5">
                <div className="flex items-center gap-3 rounded-2xl bg-white/12 p-3 backdrop-blur-md">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-leaf-500 text-forest-950">
                    <CloudSun size={20} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-cream-100/70">
                      {t('nav.assistant')}
                    </p>
                    <p className="truncate text-sm font-bold text-white">“{t('assistant.s1')}”</p>
                  </div>
                </div>
              </div>
            </div>

            <motion.div
              animate={{ y: [0, -10, 0] }}
              transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute -left-5 top-10 hidden rounded-2xl border border-forest-100 bg-white p-3 shadow-soft sm:block"
            >
              <p className="text-[11px] font-semibold uppercase tracking-wide text-forest-950/50">
                {t('dash.yourPrice')}
              </p>
              <p className="font-display text-lg font-extrabold text-forest-800">₹24/kg</p>
              <p className="text-[11px] text-forest-950/45">
                {t('dash.mandiPrice')}: <span className="line-through">₹32</span>
              </p>
            </motion.div>

            <motion.div
              animate={{ y: [0, 12, 0] }}
              transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute -right-4 bottom-24 hidden rounded-2xl border border-forest-100 bg-white p-3 shadow-soft sm:block"
            >
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-forest-100 text-forest-700">
                  <Truck size={15} />
                </span>
                <div>
                  <p className="text-[11px] font-semibold text-forest-950/50">{t('nav.map')}</p>
                  <p className="text-sm font-bold text-forest-800">6.8 km</p>
                </div>
              </div>
            </motion.div>

            {/* anime-style floating accents around the hero image */}
            <FloatingBit
              className="pointer-events-none absolute -right-5 top-8 z-10 hidden h-12 w-12 place-items-center rounded-2xl bg-leaf-400/90 text-forest-950 shadow-soft sm:grid"
              duration={6}
            >
              <Leaf size={22} />
            </FloatingBit>
            <FloatingBit
              className="pointer-events-none absolute -left-4 bottom-10 z-10 hidden h-11 w-11 place-items-center rounded-2xl bg-amber-300 text-amber-900 shadow-soft sm:grid"
              delay={1.2}
              duration={7}
              y={16}
              rotate={12}
            >
              <Wheat size={20} />
            </FloatingBit>
            <FloatingBit
              className="pointer-events-none absolute -top-4 left-8 z-10 hidden h-10 w-10 place-items-center rounded-full bg-white text-leaf-600 shadow-soft sm:grid"
              delay={0.6}
              duration={5}
              y={10}
            >
              <Flower2 size={18} />
            </FloatingBit>
          </motion.div>
        </div>
      </section>

      {/* -------------------------------------------------- Crop marquee */}
      <section className="border-y border-forest-100 bg-cream-50 py-6">
        <div className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-cream-50 to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-cream-50 to-transparent" />
          <motion.div
            className="flex w-max gap-4"
            animate={{ x: ['0%', '-50%'] }}
            transition={{ duration: 30, repeat: Infinity, ease: 'linear' }}
          >
            {[...marquee, ...marquee].map((c, i) => (
              <div
                key={`${c.key}-${i}`}
                className="relative h-24 w-36 shrink-0 overflow-hidden rounded-2xl border border-forest-100 shadow-card"
              >
                <SafeImage
                  src={cropImageFor(c.key)}
                  alt={c.en}
                  rounded="rounded-2xl"
                  fallbackSeed={i}
                  className="h-full w-full"
                />
                <span className="absolute bottom-1.5 left-1.5 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-bold text-forest-800 backdrop-blur">
                  {c.en}
                </span>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* -------------------------------------------------- Crop Reveal Showcase */}
      <section className="container-x pt-12 pb-4">
        <motion.div
          {...fadeUp}
          className="relative overflow-hidden rounded-4xl border border-white/40 bg-forest-950 text-white shadow-soft"
        >
          <div className="grid items-center lg:grid-cols-[1.25fr_0.75fr]">
            <div className="relative aspect-video w-full overflow-hidden bg-black">
              <video
                src="/videos/crop-reveal.mp4"
                autoPlay
                loop
                muted
                playsInline
                poster="/images/agritech-hero-cinematic.jpg"
                className="h-full w-full object-cover"
              />
              <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-forest-950/80 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-leaf-400 backdrop-blur">
                <Sparkles size={12} /> {t('landing.revealTag')}
              </span>
            </div>

            <div className="p-6 sm:p-8 space-y-4">
              <span className="chip bg-leaf-400/20 text-leaf-400 border border-leaf-400/30">
                {t('landing.revealChip')}
              </span>
              <h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                {t('landing.revealTitle')}
              </h2>
              <p className="text-sm leading-relaxed text-cream-100/80">
                {t('landing.revealBody')}
              </p>
              <div className="flex flex-wrap gap-2.5 pt-1">
                <Link to="/harvest-calendar" className="btn-primary btn-sm">
                  {t('landing.revealCta1')} <ArrowRight size={14} />
                </Link>
                <Link to="/marketplace" className="btn bg-white/15 border border-white/25 text-white hover:bg-white/25 btn-sm">
                  {t('landing.revealCta2')}
                </Link>
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* -------------------------------------------------- Dedicated Portals */}
      <section className="container-x py-12">
        <div className="mx-auto max-w-2xl text-center mb-8 rounded-3xl bg-white/85 px-6 py-5 shadow-xs backdrop-blur">
          <span className="chip border border-emerald-200 bg-emerald-50 text-emerald-800">
            {t('landing.portalsChip')}
          </span>
          <h2 className="mt-3 section-title">{t('landing.portalsTitle')}</h2>
          <p className="mt-2 text-forest-950/65">
            {t('landing.portalsSub')}
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          <Link
            to="/farmer"
            className="card card-pad group flex flex-col justify-between border-2 border-transparent transition hover:-translate-y-1 hover:border-emerald-500 hover:shadow-soft"
          >
            <div>
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-100 text-emerald-800">
                <Sprout size={22} />
              </span>
              <h3 className="mt-4 font-display text-lg font-extrabold text-forest-950">{t('landing.pFarmerTitle')}</h3>
              <p className="mt-2 text-sm text-forest-950/65 leading-relaxed">
                {t('landing.pFarmerBody')}
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700 group-hover:underline">
              {t('landing.pFarmerCta')} <ArrowRight size={15} />
            </span>
          </Link>

          <Link
            to="/employee"
            className="card card-pad group flex flex-col justify-between border-2 border-emerald-200 bg-emerald-50/30 transition hover:-translate-y-1 hover:border-emerald-600 hover:shadow-soft"
          >
            <div>
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-700 text-white">
                <UserCheck size={22} />
              </span>
              <h3 className="mt-4 font-display text-lg font-extrabold text-forest-950">
                {t('landing.pEmpTitle')}
              </h3>
              <p className="mt-2 text-sm text-forest-950/65 leading-relaxed">
                {t('landing.pEmpBody')}
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700 group-hover:underline">
              {t('landing.pEmpCta')} <ArrowRight size={15} />
            </span>
          </Link>

          <Link
            to="/customer"
            className="card card-pad group flex flex-col justify-between border-2 border-transparent transition hover:-translate-y-1 hover:border-emerald-500 hover:shadow-soft"
          >
            <div>
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-amber-100 text-amber-800">
                <ShoppingBasket size={22} />
              </span>
              <h3 className="mt-4 font-display text-lg font-extrabold text-forest-950">{t('landing.pCustTitle')}</h3>
              <p className="mt-2 text-sm text-forest-950/65 leading-relaxed">
                {t('landing.pCustBody')}
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700 group-hover:underline">
              {t('landing.pCustCta')} <ArrowRight size={15} />
            </span>
          </Link>
        </div>
      </section>

      {/* ------------------------------------------------------- Features */}
      <section className="container-x py-14">
        <motion.div {...fadeUp} className="mx-auto max-w-2xl text-center">
          <h2 className="section-title">{t('landing.featureTitle')}</h2>
          <p className="mt-3 text-forest-950/65">{t('landing.featureSubtitle')}</p>
        </motion.div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              {...fadeUp}
              transition={{ ...fadeUp.transition, delay: i * 0.05 }}
              className="card card-pad transition hover:-translate-y-1 hover:shadow-soft"
            >
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-leaf-400/25 to-forest-500/20 text-forest-700">
                <f.icon size={20} />
              </span>
              <h3 className="mt-4 font-display text-base font-bold text-forest-950">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-forest-950/65">{f.body}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------- Spotlight */}
      <section className="container-x pb-4">
        <motion.div {...fadeUp} className="mx-auto max-w-2xl text-center">
          <h2 className="section-title">{t('landing.spotlightTitle')}</h2>
          <p className="mt-3 text-forest-950/65">{t('landing.spotlightSubtitle')}</p>
        </motion.div>

        <div className="mt-10 grid gap-5 sm:grid-cols-3">
          {spotlight.map((s, i) => (
            <motion.div
              key={s.label}
              {...fadeUp}
              transition={{ ...fadeUp.transition, delay: i * 0.08 }}
              whileHover={{ y: -6, rotate: i % 2 ? 1.2 : -1.2 }}
              className="group relative overflow-hidden rounded-4xl border border-forest-100 shadow-card"
            >
              <SafeImage
                src={s.src}
                alt={s.label}
                rounded="rounded-4xl"
                fallbackSeed={i + 1}
                className="h-64 w-full"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-forest-950/75 via-forest-950/5 to-transparent" />
              <FloatingBit
                className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-white/85 text-amber-500 shadow-soft backdrop-blur"
                delay={i * 0.5}
                duration={4 + i}
                y={6}
              >
                <Sparkles size={15} />
              </FloatingBit>
              <span className="absolute inset-x-0 bottom-0 p-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white backdrop-blur">
                  {s.label}
                </span>
              </span>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------- How it works */}
      <section className="bg-forest-950 py-16 text-cream-100">
        <div className="container-x">
          <motion.h2 {...fadeUp} className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
            {t('landing.howTitle')}
          </motion.h2>
          <div className="mt-9 grid gap-4 md:grid-cols-5">
            {steps.map((step, i) => (
              <motion.div
                key={step}
                {...fadeUp}
                transition={{ ...fadeUp.transition, delay: i * 0.06 }}
                className="relative rounded-3xl border border-cream-100/12 bg-white/[0.04] p-5"
              >
                <span className="font-display text-3xl font-extrabold text-leaf-400/80">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <p className="mt-3 text-sm font-medium leading-relaxed text-cream-100/85">{step}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------- Voice block */}
      <section className="container-x py-16">
        <motion.div {...fadeUp} className="card grid items-center gap-8 overflow-hidden lg:grid-cols-2">
          <div className="card-pad">
            <div className="flex flex-wrap items-center gap-2">
              <span className="chip bg-forest-100 text-forest-800">
                <Mic size={13} /> {t('nav.assistant')}
              </span>
              <span className="chip bg-amber-100 font-bold text-amber-800">Voice-First AI</span>
            </div>
            <h2 className="mt-4 font-display text-2xl font-extrabold tracking-tight text-forest-950 sm:text-3xl">
              {t('landing.voiceTitle')}
            </h2>
            <p className="mt-3 text-forest-950/70">{t('landing.voiceBody')}</p>
            <ul className="mt-5 space-y-2.5">
              {[t('assistant.s1'), t('assistant.s2'), t('assistant.s3'), t('assistant.s4')].map((q) => (
                <li key={q} className="flex items-start gap-2 text-sm text-forest-950/75">
                  <BadgeCheck size={16} className="mt-0.5 shrink-0 text-leaf-600" />
                  “{q}”
                </li>
              ))}
            </ul>
            <Link to="/assistant" className="btn-primary mt-6">
              {t('dash.openAssistant')} <ArrowRight size={16} />
            </Link>
          </div>
          <div className="p-5 lg:p-7">
            <div className="relative overflow-hidden rounded-3xl border border-forest-100">
              <SafeImage
                src={img(
                  'anime style illustration of a smiling Indian farmer talking into a smartphone, glowing voice waves and floating sparkles, studio ghibli inspired, green fields at sunset, warm pastel colors, whimsical and wholesome',
                  'landscape_4_3'
                )}
                alt="Farmer using the assistant"
                rounded="rounded-3xl"
                className="h-64 w-full lg:h-80"
              />
              <FloatingBit
                className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-2xl bg-white/85 text-leaf-600 shadow-soft backdrop-blur"
                duration={5}
                y={10}
              >
                <Mic size={20} />
              </FloatingBit>
              <FloatingBit
                className="absolute bottom-4 left-4 grid h-9 w-9 place-items-center rounded-full bg-amber-300/90 text-amber-900 shadow-soft"
                delay={1}
                duration={6}
                y={8}
              >
                <Sparkles size={16} />
              </FloatingBit>
            </div>
          </div>
        </motion.div>
      </section>

      {/* ---------------------------------------------------------- Trust */}
      <section className="container-x pb-6">
        <motion.div {...fadeUp} className="card card-pad flex flex-col items-center gap-4 text-center sm:flex-row sm:justify-between sm:text-left">
          <div className="flex items-center gap-4">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-amber-100 text-amber-600">
              <Quote size={22} />
            </span>
            <div>
              <p className="font-display text-lg font-extrabold text-forest-950">
                {avgPlatformRating.toFixed(1)} / 5 {t('landing.avgRatingLabel')}
              </p>
              <p className="text-sm text-forest-950/60">
                {reviews.length} {t('landing.verifiedReviewsLabel')}
              </p>
            </div>
          </div>
          <StarRating value={Math.round(avgPlatformRating)} size={20} />
        </motion.div>
      </section>

      {/* ------------------------------------------------------- CTA band */}
      <section className="container-x py-14">
        <motion.div
          {...fadeUp}
          className="relative overflow-hidden rounded-4xl bg-gradient-to-br from-forest-800 via-forest-700 to-leaf-600 p-8 text-white sm:p-12"
        >
          <div className="absolute -right-10 -top-10 h-52 w-52 rounded-full bg-white/10 blur-2xl" />
          <div className="relative max-w-2xl">
            <h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              {t('landing.ctaBandTitle')}
            </h2>
            <p className="mt-3 text-white/85">{t('landing.ctaBandBody')}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/register" className="btn bg-white px-5 py-3 text-base text-forest-900 hover:bg-cream-100">
                <Sprout size={17} /> {t('nav.register')}
              </Link>
              <Link
                to="/marketplace"
                className="btn border border-white/35 bg-white/10 px-5 py-3 text-base text-white hover:bg-white/20"
              >
                {t('nav.marketplace')} <ArrowRight size={17} />
              </Link>
            </div>
          </div>
        </motion.div>
      </section>
    </div>
  );
}
