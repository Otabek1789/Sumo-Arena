'use client';

import { ArrowLeft, Play, Save } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { requirePart, type Locale } from '@/core/catalog';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { useHydrated } from '@/lib/useHydrated';
import { latestBuild, latestProgram, useGame } from '@/stores/game';
import { Button, buttonClass } from '../ui/button';
import { Card, Chip } from '../ui/card';

const BLOCKLY_KEYS = [
  'CONTROLS_IF_MSG_IF',
  'CONTROLS_IF_MSG_ELSEIF',
  'CONTROLS_IF_MSG_ELSE',
  'CONTROLS_IF_MSG_THEN',
  'CONTROLS_REPEAT_TITLE',
  'CONTROLS_REPEAT_INPUT_DO',
  'CONTROLS_WHILEUNTIL_OPERATOR_WHILE',
  'CONTROLS_WHILEUNTIL_OPERATOR_UNTIL',
  'CONTROLS_WHILEUNTIL_INPUT_DO',
  'LOGIC_OPERATION_AND',
  'LOGIC_OPERATION_OR',
  'LOGIC_NEGATE_TITLE',
  'LOGIC_BOOLEAN_TRUE',
  'LOGIC_BOOLEAN_FALSE',
  'MATH_RANDOM_INT_TITLE',
  'NEW_VARIABLE',
  'VARIABLES_SET',
] as const;

type BlocklyModule = typeof import('./blocks');
type Workspace = import('blockly/core').WorkspaceSvg;

export function BrainEditor({ programId }: { programId: string }) {
  const t = useTranslations('brain');
  const tc = useTranslations('common');
  const locale = useLocale() as Locale;
  const hydrated = useHydrated();
  const program = useGame((s) => s.programs.find((p) => p.id === programId));
  const robot = useGame((s) => s.robots.find((r) => r.id === s.activeRobotId) ?? s.robots[0]);
  const saveProgramVersion = useGame((s) => s.saveProgramVersion);
  const renameProgram = useGame((s) => s.renameProgram);
  const setActiveProgram = useGame((s) => s.setActiveProgram);

  const host = useRef<HTMLDivElement>(null);
  const wsRef = useRef<Workspace | null>(null);
  const modRef = useRef<BlocklyModule | null>(null);
  const [code, setCode] = useState('');
  const [dirty, setDirty] = useState(false);
  const [side, setSide] = useState<'help' | 'code'>('help');
  const [ready, setReady] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  const lastVersion = program ? program.versions[program.versions.length - 1].v : 0;
  const exists = !!program;

  // Blockly'ni yuklash va ish maydonini yaratish
  useEffect(() => {
    if (!hydrated || !exists || !host.current) return;
    let disposed = false;
    let observer: ResizeObserver | null = null;

    (async () => {
      const mod = await import('./blocks');
      const msg =
        locale === 'ru'
          ? await import('blockly/msg/ru')
          : locale === 'en'
            ? await import('blockly/msg/en')
            : await import('blockly/msg/uz');
      if (disposed || !host.current) return;
      const { Blockly } = mod;
      // Ba'zi tillarda tarjima to'liq emas: inglizcha ustiga yozamiz
      const en = await import('blockly/msg/en');
      Blockly.setLocale(en as unknown as Record<string, string>);
      Blockly.setLocale(msg as unknown as Record<string, string>);
      // Blockly'ning o'zbekcha tarjimasi to'liq emas — asosiy so'zlarni o'zimiz beramiz
      const own: Record<string, string> = {};
      for (const key of BLOCKLY_KEYS) own[key] = t(`blockly.${key}`);
      Blockly.setLocale(own);
      mod.defineSumoBlocks((k) => t(k));

      const ws = Blockly.inject(host.current, {
        toolbox: mod.sumoToolbox((k) => t(k)),
        theme: mod.sumoTheme(),
        renderer: 'zelos',
        media: '/blockly-media/',
        trashcan: true,
        zoom: { controls: true, wheel: true, startScale: 0.85, maxScale: 1.6, minScale: 0.4 },
        grid: { spacing: 28, length: 2, colour: '#23232c', snap: true },
        move: { scrollbars: true, drag: true, wheel: false },
        maxInstances: { sumo_start: 1, sumo_loop: 1 },
      });
      wsRef.current = ws;
      modRef.current = mod;

      const current = useGame.getState().programs.find((p) => p.id === programId);
      if (current) {
        try {
          Blockly.serialization.workspaces.load(latestProgram(current).workspace as object, ws);
        } catch {
          /* buzilgan ish maydoni — bo'sh holatdan boshlaymiz */
        }
      }
      setCode(mod.generateProgram(ws));
      setDirty(false);
      // Yuklash paytidagi hodisalar "o'zgarish" hisoblanmasin
      const loadedAt = Date.now();

      ws.addChangeListener(Blockly.Events.disableOrphans);
      ws.addChangeListener((e) => {
        if (e.isUiEvent || e.type === Blockly.Events.FINISHED_LOADING || Date.now() - loadedAt < 700) return;
        setCode(mod.generateProgram(ws));
        setDirty(true);
      });

      observer = new ResizeObserver(() => Blockly.svgResize(ws));
      observer.observe(host.current);
      setReady(true);
    })();

    return () => {
      disposed = true;
      observer?.disconnect();
      wsRef.current?.dispose();
      wsRef.current = null;
      setReady(false);
    };
    // lastVersion: eski versiya tiklanganda ish maydoni qayta yuklanadi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, exists, programId, locale]);

  if (!hydrated) return <p className="p-8 text-muted">{tc('loading')}</p>;
  if (!program) {
    return (
      <div className="mx-auto max-w-xl p-8 text-center">
        <p className="text-muted">{t('notFound')}</p>
        <Link href="/brain" className={buttonClass('secondary', 'md', 'mt-4')}>
          <ArrowLeft size={16} aria-hidden /> {t('backToList')}
        </Link>
      </div>
    );
  }

  const save = () => {
    const ws = wsRef.current;
    const mod = modRef.current;
    if (!ws || !mod) return;
    const generated = mod.generateProgram(ws);
    saveProgramVersion(programId, mod.Blockly.serialization.workspaces.save(ws), generated);
    setActiveProgram(programId);
    setDirty(false);
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1800);
  };

  const build = robot ? latestBuild(robot) : null;

  return (
    <div className="mx-auto max-w-[1500px] px-4 py-5">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Link href="/brain" className={buttonClass('ghost', 'sm')} aria-label={t('backToList')}>
          <ArrowLeft size={16} aria-hidden />
        </Link>
        <label className="min-w-0 flex-1">
          <span className="sr-only">{t('programName')}</span>
          <input
            value={program.name}
            maxLength={40}
            onChange={(e) => renameProgram(programId, e.target.value)}
            className="w-full max-w-sm rounded-lg border border-transparent bg-transparent px-2 py-1 font-display text-xl font-extrabold hover:border-line focus:border-line focus:bg-surface"
          />
        </label>
        <Chip>{tc('version', { v: lastVersion })}</Chip>
        {dirty && <Chip className="border-warn/50 text-warn">{t('unsaved')}</Chip>}
        {savedFlash && <Chip className="border-ok/50 text-ok">{t('savedOk')}</Chip>}
        <Button onClick={save} disabled={!ready || !dirty}>
          <Save size={16} aria-hidden /> {tc('save')}
        </Button>
        <Link href="/arena" className={buttonClass('secondary')} onClick={() => dirty && save()}>
          <Play size={16} aria-hidden /> {t('testInArena')}
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="relative overflow-hidden">
          <div ref={host} className="h-[62dvh] min-h-[420px] w-full" aria-label={t('workspace')} />
          {!ready && <p className="absolute inset-0 flex items-center justify-center text-muted">{tc('loading')}</p>}
        </Card>

        <Card className="flex max-h-[62dvh] min-h-[320px] flex-col">
          <div role="tablist" aria-label={t('sideLabel')} className="flex gap-1 border-b border-line p-2">
            {(['help', 'code'] as const).map((id) => (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={side === id}
                onClick={() => setSide(id)}
                className={cn(
                  'rounded-lg px-3 py-2 text-sm font-semibold',
                  side === id ? 'bg-primary text-white' : 'text-muted hover:bg-surface-2 hover:text-ink',
                )}
              >
                {t(`side.${id}`)}
              </button>
            ))}
          </div>
          <div role="tabpanel" className="scrollbar-thin overflow-y-auto p-4 text-sm">
            {side === 'code' ? (
              <>
                <p className="mb-2 text-xs text-muted">{t('codeHint')}</p>
                <pre className="overflow-x-auto rounded-xl bg-bg p-3 font-mono text-[12px] leading-relaxed text-ink">
                  <code>{code.slice(code.indexOf('function* __main'))}</code>
                </pre>
              </>
            ) : (
              <div className="space-y-4">
                <section>
                  <h2 className="mb-1 font-bold">{t('help.howTitle')}</h2>
                  <p className="text-muted">{t('help.how')}</p>
                </section>
                {build && robot && (
                  <section>
                    <h2 className="mb-1 font-bold">{t('help.sensorsTitle', { name: robot.name })}</h2>
                    <ul className="space-y-1">
                      {build.distanceSensors.map((s, i) => (
                        <li key={`d${i}`} className="flex items-center gap-2">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-primary text-[11px] font-bold text-white">{i + 1}</span>
                          <span className="text-muted">
                            {requirePart(s.sku, 'distance').name[locale]} · {s.angleDeg > 0 ? '+' : ''}
                            {s.angleDeg}°
                          </span>
                        </li>
                      ))}
                      {build.lineSensors.map((s, i) => (
                        <li key={`l${i}`} className="flex items-center gap-2">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-warn text-[11px] font-bold text-black">{i + 1}</span>
                          <span className="text-muted">
                            {t('help.lineAt', {
                              fb: s.x >= 0 ? t('help.front') : t('help.rear'),
                              lr: s.y < 0 ? t('help.left') : s.y > 0 ? t('help.right') : t('help.center'),
                            })}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                <section>
                  <h2 className="mb-1 font-bold">{t('help.tipsTitle')}</h2>
                  <ul className="list-disc space-y-1 pl-5 text-muted">
                    <li>{t('help.tip1')}</li>
                    <li>{t('help.tip2')}</li>
                    <li>{t('help.tip3')}</li>
                    <li>{t('help.tip4')}</li>
                  </ul>
                </section>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
