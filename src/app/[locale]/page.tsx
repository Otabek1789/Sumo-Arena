import { ArrowRight, BookOpen, Blocks, FlaskConical, Swords, Wrench } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { HeroRobotLoader } from '@/components/layout/HeroRobotLoader';
import { LAB_ITEMS, SECTIONS } from '@/components/lab/registry';
import { buttonClass } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { LESSONS } from '@/content/lessons';
import { CLASSES, PARTS } from '@/core/catalog';
import { ABILITIES } from '@/core/control/abilities';
import { TACTICS } from '@/core/control/tactics';
import { Link } from '@/i18n/navigation';

type L = 'uz' | 'ru' | 'en';

const MODULES = [
  { key: 'academy', href: '/academy', icon: BookOpen },
  { key: 'garage', href: '/garage', icon: Wrench },
  { key: 'brain', href: '/brain', icon: Blocks },
  { key: 'arena', href: '/arena', icon: Swords },
  { key: 'lab', href: '/lab', icon: FlaskConical },
] as const;

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('home');
  const tc = await getTranslations('classes');
  const l = locale as L;
  const mini = CLASSES.MINI;

  const stats: [string, string][] = [
    [String(SECTIONS.length), t('stats.sections')],
    [String(LAB_ITEMS.length + LESSONS.length), t('stats.lessons')],
    [`${PARTS.length}`, t('stats.parts')],
    ['3D', t('stats.sim')],
  ];

  return (
    <div className="mx-auto max-w-[1500px] px-3 pb-10 pt-3 sm:px-4">
      {/* Qahramon: 3D sahna fonda */}
      <HeroRobotLoader
        alt={t('heroAlt')}
        stagesTitle={t('stagesTitle')}
        info={{
          title: t('heroRobot'),
          rows: [
            [t('size'), `${mini.maxLengthMm / 10} × ${mini.maxWidthMm / 10} ${t('cm')}`],
            [t('mass'), `≤ ${mini.maxMassG} ${t('g')}`],
            [t('dohyo'), `⌀ ${mini.dohyoDiameterMm / 10} ${t('cm')}`],
          ],
        }}
        labels={{
          overview: { title: t('stages.overview.title'), text: t('stages.overview.text') },
          inside: { title: t('stages.inside.title'), text: t('stages.inside.text') },
          parts: { title: t('stages.parts.title'), text: t('stages.parts.text') },
          sensors: { title: t('stages.sensors.title'), text: t('stages.sensors.text') },
        }}
      >
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">{t('eyebrow')}</p>
        <h1 className="mt-3 text-4xl font-extrabold leading-[1.05] sm:text-5xl lg:text-6xl">
          {t('title1')} <span className="text-primary">{t('title2')}</span>
        </h1>
        <p className="mt-4 text-base text-muted sm:text-lg">{t('subtitle')}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/academy" className={buttonClass('primary', 'lg')}>
            {t('ctaLearn')} <ArrowRight size={18} aria-hidden />
          </Link>
          <Link href="/garage" className={buttonClass('secondary', 'lg')}>
            <Wrench size={18} aria-hidden /> {t('ctaBuild')}
          </Link>
        </div>
      </HeroRobotLoader>

      {/* Raqamlar */}
      <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([n, label]) => (
          <Card key={label} className="p-6">
            <dt className="order-2 mt-1 text-sm text-muted">{label}</dt>
            <dd className="font-display text-4xl font-extrabold">{n}</dd>
          </Card>
        ))}
      </dl>

      {/* Kirish */}
      <section className="mx-auto max-w-4xl px-2 py-16 text-center sm:py-24" aria-labelledby="intro">
        <h2 id="intro" className="text-3xl font-extrabold leading-tight sm:text-5xl">
          {t('introTitle')}
        </h2>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-muted">{t('introText')}</p>
      </section>

      {/* Beshta bo'lim */}
      <section aria-labelledby="how">
        <h2 id="how" className="px-1 text-2xl font-extrabold sm:text-3xl">
          {t('howTitle')}
        </h2>
        <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {MODULES.map((m, i) => (
            <li key={m.key}>
              <Link href={m.href} className="group block h-full">
                <Card className="h-full p-5 transition-colors group-hover:border-primary-deep group-hover:bg-surface-2">
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/12 text-primary">
                      <m.icon size={22} aria-hidden />
                    </span>
                    <span className="font-display text-3xl font-extrabold text-surface-3" aria-hidden>
                      0{i + 1}
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-bold">{t(`modules.${m.key}.title`)}</h3>
                  <p className="mt-1.5 text-sm text-muted">{t(`modules.${m.key}.text`)}</p>
                </Card>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      {/* Laboratoriya bo'limlari */}
      <section className="mt-16" aria-labelledby="labs">
        <h2 id="labs" className="px-1 text-2xl font-extrabold sm:text-3xl">
          {t('labsTitle')}
        </h2>
        <p className="mt-2 max-w-2xl px-1 text-muted">{t('labsText')}</p>
        <div className="mt-6 grid gap-3 md:grid-cols-2">
          {SECTIONS.map((s) => {
            const items = LAB_ITEMS.filter((x) => x.section === s.id);
            if (items.length === 0) return null;
            return (
              <Card key={s.id} className="flex flex-col p-6">
                <p className="font-mono text-[11px] uppercase tracking-widest text-primary">{t('nLessons', { n: items.length })}</p>
                <h3 className="mt-2 text-2xl font-extrabold">{s.title[l]}</h3>
                <p className="mt-1 text-sm text-muted">{s.text[l]}</p>
                <ul className="mt-4 flex-1 space-y-1.5 text-sm">
                  {items.map((x, i) => (
                    <li key={x.id}>
                      <Link href={`/lab/${x.id}`} className="flex gap-3 rounded-lg px-2 py-1.5 text-ink/90 hover:bg-surface-2 hover:text-ink">
                        <span className="font-mono text-xs text-dim">{String(i + 1).padStart(2, '0')}</span>
                        {x.title[l]}
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link href={`/lab/${items[0].id}`} className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-primary-strong hover:underline">
                  {t('openSection')} <ArrowRight size={15} aria-hidden />
                </Link>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Ustaxona */}
      <section className="mt-16 grid gap-3 lg:grid-cols-2" aria-labelledby="ws">
        <Card className="bg-dohyo p-7 sm:p-10">
          <p className="font-mono text-[11px] uppercase tracking-widest text-primary">{t('wsEyebrow', { n: PARTS.length })}</p>
          <h2 id="ws" className="mt-3 text-3xl font-extrabold sm:text-4xl">
            {t('wsTitle')}
          </h2>
          <p className="mt-3 text-muted">{t('wsText')}</p>
          <ul className="mt-5 space-y-2 text-sm">
            {(['ws1', 'ws2', 'ws3', 'ws4'] as const).map((k) => (
              <li key={k} className="flex gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                {t(k)}
              </li>
            ))}
          </ul>
          <Link href="/garage" className={buttonClass('primary', 'lg', 'mt-7')}>
            <Wrench size={18} aria-hidden /> {t('ctaBuild')}
          </Link>
        </Card>
        <div className="grid gap-3 sm:grid-cols-2">
          <Card className="p-6">
            <h3 className="text-lg font-bold">{t('tacticsTitle', { n: TACTICS.length })}</h3>
            <ul className="mt-3 space-y-1.5 text-sm text-muted">
              {TACTICS.map((x) => (
                <li key={x.id}>{x.name[l]}</li>
              ))}
            </ul>
          </Card>
          <Card className="p-6">
            <h3 className="text-lg font-bold">{t('abilitiesTitle', { n: ABILITIES.length })}</h3>
            <ul className="mt-3 space-y-1.5 text-sm text-muted">
              {ABILITIES.map((x) => (
                <li key={x.id} className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full" style={{ background: x.color }} />
                  {x.secret ? '🔒 ' : ''}
                  {x.name[l]}
                </li>
              ))}
            </ul>
          </Card>
          <Card className="p-6 sm:col-span-2">
            <h3 className="text-lg font-bold">{t('arenaTitle')}</h3>
            <p className="mt-2 text-sm text-muted">{t('arenaText')}</p>
            <Link href="/arena" className={buttonClass('secondary', 'md', 'mt-4')}>
              <Swords size={16} aria-hidden /> {t('ctaFight')}
            </Link>
          </Card>
        </div>
      </section>

      {/* Sinflar */}
      <section className="mt-16" aria-labelledby="classes">
        <h2 id="classes" className="px-1 text-2xl font-extrabold sm:text-3xl">
          {t('classesTitle')}
        </h2>
        <p className="mt-2 max-w-2xl px-1 text-muted">{t('classesText')}</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(['MEGA', 'MINI', 'MICRO', 'NANO'] as const).map((id) => {
            const c = CLASSES[id];
            return (
              <Card key={id} className="p-5">
                <h3 className="font-display text-xl font-extrabold">{tc(`${id}.name`)}</h3>
                <dl className="mt-3 space-y-1.5 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">{t('size')}</dt>
                    <dd className="font-mono font-semibold">
                      {c.maxLengthMm / 10}×{c.maxWidthMm / 10} {t('cm')}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">{t('mass')}</dt>
                    <dd className="font-mono font-semibold">{c.maxMassG >= 1000 ? `${c.maxMassG / 1000} ${t('kg')}` : `${c.maxMassG} ${t('g')}`}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">{t('dohyo')}</dt>
                    <dd className="font-mono font-semibold">
                      ⌀ {c.dohyoDiameterMm / 10} {t('cm')}
                    </dd>
                  </div>
                </dl>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Yakuniy chaqiriq */}
      <section className="bg-dohyo mt-16 rounded-[28px] border border-line px-6 py-16 text-center" aria-labelledby="cta">
        <h2 id="cta" className="text-3xl font-extrabold sm:text-5xl">
          {t('finalTitle')}
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-muted">{t('finalText')}</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/academy" className={buttonClass('primary', 'lg')}>
            {t('ctaLearn')} <ArrowRight size={18} aria-hidden />
          </Link>
          <Link href="/lab" className={buttonClass('secondary', 'lg')}>
            <FlaskConical size={18} aria-hidden /> {t('modules.lab.title')}
          </Link>
        </div>
      </section>

      <footer className="px-1 pt-10 text-sm text-dim">{t('footer')}</footer>
    </div>
  );
}
