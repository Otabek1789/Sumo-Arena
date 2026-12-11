'use client';

import { ArrowLeft, ArrowRight, Check, CircleCheck, CircleX, ExternalLink } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { LESSONS, lessonMeta, lessonText, type Block } from '@/content/lessons';
import type { Locale } from '@/core/catalog';
import { QUIZ_PASS } from '@/core/progress';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { useHydrated } from '@/lib/useHydrated';
import { isLessonComplete, useGame } from '@/stores/game';
import { Button, buttonClass } from '../ui/button';
import { Card } from '../ui/card';
import { practiceDone } from './practice';
import { VizAnatomy } from './viz/VizAnatomy';
import { VizClasses } from './viz/VizClasses';
import { VizPush } from './viz/VizPush';
import { VizSensors } from './viz/VizSensors';
import { VizStates } from './viz/VizStates';

const STEPS = ['theory', 'viz', 'code', 'quiz', 'practice'] as const;
type Step = (typeof STEPS)[number];

function Theory({ blocks }: { blocks: Block[] }) {
  return (
    <div className="space-y-4 leading-relaxed">
      {blocks.map((b, i) => {
        if (b.t === 'h') return <h2 key={i} className="pt-2 text-xl font-extrabold">{b.text}</h2>;
        if (b.t === 'p') return <p key={i} className="text-ink/90">{b.text}</p>;
        if (b.t === 'ul')
          return (
            <ul key={i} className="list-disc space-y-1.5 pl-5 text-ink/90 marker:text-primary">
              {b.items.map((x, k) => <li key={k}>{x}</li>)}
            </ul>
          );
        if (b.t === 'note') return <p key={i} className="rounded-xl border border-warn/40 bg-warn/10 p-4 text-sm text-ink">{b.text}</p>;
        return (
          <div key={i} className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead className="bg-surface-2 text-xs uppercase tracking-wide text-muted">
                <tr>{b.head.map((h) => <th key={h} scope="col" className="px-3 py-2 font-semibold">{h}</th>)}</tr>
              </thead>
              <tbody>
                {b.rows.map((r, k) => (
                  <tr key={k} className="border-t border-line">
                    {r.map((c, j) => (j === 0 ? <th key={j} scope="row" className="px-3 py-2 font-bold">{c}</th> : <td key={j} className="px-3 py-2">{c}</td>))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}

/** Arduino C++ uchun juda sodda sintaksis bo'yash */
function CodeBlock({ code }: { code: string }) {
  return (
    <pre className="overflow-x-auto rounded-xl border border-line bg-bg p-4 font-mono text-[13px] leading-relaxed">
      <code>
        {code.split('\n').map((line, i) => {
          const idx = line.indexOf('//');
          const main = idx >= 0 ? line.slice(0, idx) : line;
          const comment = idx >= 0 ? line.slice(idx) : '';
          const parts = main.split(/(\b(?:void|int|float|long|bool|const|unsigned|if|else|return|for|while|switch|case|break|enum|true|false|HIGH|LOW|OUTPUT|INPUT_PULLUP)\b|\b\d+(?:\.\d+)?\b)/);
          return (
            <span key={i} className="block">
              {parts.map((p, k) =>
                /^(void|int|float|long|bool|const|unsigned|if|else|return|for|while|switch|case|break|enum|true|false|HIGH|LOW|OUTPUT|INPUT_PULLUP)$/.test(p) ? (
                  <span key={k} className="text-primary-strong">{p}</span>
                ) : /^\d/.test(p) ? (
                  <span key={k} className="text-warn">{p}</span>
                ) : (
                  <span key={k}>{p}</span>
                ),
              )}
              <span className="text-dim">{comment}</span>
              {'\n'}
            </span>
          );
        })}
      </code>
    </pre>
  );
}

export function LessonView({ slug }: { slug: string }) {
  const t = useTranslations('academy');
  const locale = useLocale() as Locale;
  const hydrated = useHydrated();
  const meta = lessonMeta(slug);
  const text = lessonText(slug, locale);
  const state = useGame((s) => s.lessons[slug]);
  const done = useGame((s) => (meta ? practiceDone(meta.practice, s) : false));
  const markTheory = useGame((s) => s.markTheory);
  const submitQuiz = useGame((s) => s.submitQuiz);
  const completePractice = useGame((s) => s.completePractice);

  const [step, setStep] = useState<Step>('theory');
  const [answers, setAnswers] = useState<(number | null)[]>([null, null, null, null, null]);
  const [checked, setChecked] = useState(false);

  // Amaliy topshiriq bajarilgan bo'lsa, avtomatik hisobga olinadi
  useEffect(() => {
    if (hydrated && done && state?.theory && !state.practice) completePractice(slug);
  }, [hydrated, done, state, slug, completePractice]);

  if (!meta || !text) return <p className="p-8 text-muted">{t('notFound')}</p>;

  const idx = STEPS.indexOf(step);
  const correct = answers.filter((a, i) => a === meta.answers[i]).length;
  const next = LESSONS.find((l) => l.order === meta.order + 1);
  const complete = isLessonComplete(state);
  const stepDone: Record<Step, boolean> = {
    theory: !!state?.theory,
    viz: !!state?.theory,
    code: !!state?.theory,
    quiz: (state?.quizBest ?? 0) >= QUIZ_PASS,
    practice: !!state?.practice,
  };

  const go = (s: Step) => {
    if (step === 'theory') markTheory(slug);
    setStep(s);
    window.scrollTo({ top: 0 });
  };

  const Viz = { push: VizPush, classes: VizClasses, anatomy: VizAnatomy, sensors: VizSensors, states: VizStates }[meta.viz];

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <Link href="/academy" className={buttonClass('ghost', 'sm', '-ml-2')}>
        <ArrowLeft size={16} aria-hidden /> {t('title')}
      </Link>
      <p className="mt-3 text-xs font-bold uppercase tracking-widest text-primary">{t('lessonN', { n: meta.order })} · {t(`tiers.${meta.tier}`)}</p>
      <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">{text.title}</h1>
      <p className="mt-2 text-muted">{text.summary}</p>

      <nav aria-label={t('stepsLabel')} className="mt-6 flex gap-1 overflow-x-auto rounded-xl border border-line bg-surface p-1">
        {STEPS.map((s, i) => (
          <button
            key={s}
            type="button"
            aria-current={step === s ? 'step' : undefined}
            onClick={() => go(s)}
            className={cn('flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold', step === s ? 'bg-primary text-white' : 'text-muted hover:text-ink')}
          >
            {stepDone[s] && hydrated ? <Check size={14} aria-hidden /> : <span className="font-mono text-xs">{i + 1}</span>}
            {t(`steps.${s}`)}
          </button>
        ))}
      </nav>

      <Card className="mt-4 p-5 sm:p-7">
        {step === 'theory' && (
          <>
            <Theory blocks={text.theory} />
            {text.sources && (
              <details className="mt-6 text-sm text-muted">
                <summary className="cursor-pointer font-semibold">{t('sources')}</summary>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {text.sources.map((s) => <li key={s}>{s}</li>)}
                </ul>
                <p className="mt-2">{t('sourcesNote')}</p>
              </details>
            )}
          </>
        )}

        {step === 'viz' && (
          <>
            <p className="mb-5 text-muted">{text.vizIntro}</p>
            <Viz v={text.viz} />
          </>
        )}

        {step === 'code' && (
          <>
            <p className="mb-4 text-muted">{text.codeIntro}</p>
            <CodeBlock code={text.code} />
            <p className="mt-3 text-xs text-dim">{t('codeNote')}</p>
          </>
        )}

        {step === 'quiz' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setChecked(true);
              submitQuiz(slug, correct, 5);
            }}
          >
            <ol className="space-y-6">
              {text.quiz.map((q, i) => (
                <li key={i}>
                  <fieldset disabled={checked}>
                    <legend className="mb-2 font-bold">{i + 1}. {q.q}</legend>
                    <div className="space-y-2">
                      {q.options.map((o, k) => {
                        const picked = answers[i] === k;
                        const right = meta.answers[i] === k;
                        return (
                          <label
                            key={k}
                            className={cn(
                              'flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm',
                              checked && right ? 'border-ok bg-ok/10' : checked && picked ? 'border-primary bg-primary/10' : picked ? 'border-ink bg-surface-2' : 'border-line bg-surface-2 hover:border-dim',
                            )}
                          >
                            <input type="radio" name={`q${i}`} className="h-4 w-4 accent-primary" checked={picked} onChange={() => setAnswers((a) => a.map((x, j) => (j === i ? k : x)))} />
                            <span className="flex-1">{o}</span>
                            {checked && right && <CircleCheck size={18} aria-hidden className="text-ok" />}
                            {checked && picked && !right && <CircleX size={18} aria-hidden className="text-primary" />}
                          </label>
                        );
                      })}
                    </div>
                    {checked && <p className="mt-2 text-sm text-muted">{q.explain}</p>}
                  </fieldset>
                </li>
              ))}
            </ol>
            <div className="mt-6 flex flex-wrap items-center gap-3" aria-live="polite">
              {!checked ? (
                <Button type="submit" disabled={answers.some((a) => a === null)}>{t('check')}</Button>
              ) : (
                <>
                  <p className={cn('font-bold', correct >= QUIZ_PASS ? 'text-ok' : 'text-primary-strong')}>
                    {t('quizResult', { correct, total: 5 })} {correct >= QUIZ_PASS ? t('quizPassed') : t('quizFailed', { need: QUIZ_PASS })}
                  </p>
                  <Button type="button" variant="secondary" onClick={() => { setChecked(false); setAnswers([null, null, null, null, null]); }}>
                    {t('retry')}
                  </Button>
                </>
              )}
            </div>
          </form>
        )}

        {step === 'practice' && (
          <div>
            <h2 className="text-xl font-extrabold">{text.practiceTitle}</h2>
            <p className="mt-2 text-ink/90">{text.practiceText}</p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link href={meta.practiceHref} className={buttonClass('primary')}>
                {t('openPractice')} <ExternalLink size={16} aria-hidden />
              </Link>
              <p className={cn('flex items-center gap-2 text-sm font-bold', hydrated && (done || state?.practice) ? 'text-ok' : 'text-muted')} aria-live="polite">
                {hydrated && (done || state?.practice) ? <><CircleCheck size={18} aria-hidden /> {t('practiceDone')}</> : t('practiceWaiting')}
              </p>
            </div>
            {complete && (
              <div className="animate-rise mt-6 rounded-xl border border-ok/50 bg-ok/10 p-4">
                <p className="font-bold text-ok">{t('lessonComplete')}</p>
                {next && (
                  <Link href={`/academy/${next.slug}`} className={buttonClass('secondary', 'sm', 'mt-3')}>
                    {t('nextLesson')} <ArrowRight size={15} aria-hidden />
                  </Link>
                )}
              </div>
            )}
          </div>
        )}
      </Card>

      <div className="mt-4 flex justify-between">
        <Button variant="ghost" disabled={idx === 0} onClick={() => go(STEPS[idx - 1])}>
          <ArrowLeft size={16} aria-hidden /> {t('prev')}
        </Button>
        {idx < STEPS.length - 1 && (
          <Button onClick={() => go(STEPS[idx + 1])}>
            {t('next')} <ArrowRight size={16} aria-hidden />
          </Button>
        )}
      </div>
    </div>
  );
}
