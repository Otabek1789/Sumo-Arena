'use client';

import { ArrowLeft, Boxes, Check, CircleAlert, CircleCheck, Crosshair, Eye, Palette, Play, Plus, Save, ScanEye, Trash2, TriangleAlert, Weight } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useMemo, useState } from 'react';
import {
  CLASSES,
  MAX_BALLAST_G,
  MAX_MAGNETS,
  partsOf,
  requirePart,
  validateBuild,
  type Locale,
  type RobotBuild,
} from '@/core/catalog';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { useHydrated } from '@/lib/useHydrated';
import { latestBuild, useGame } from '@/stores/game';
import { Button, buttonClass } from '../ui/button';
import { Card, Chip, ProgressBar } from '../ui/card';
import { PartThumb } from '../three/PartThumb';
import { modelIdFor } from '../three/realParts';
import { PartList } from './PartList';
import { RadarChart } from './RadarChart';
import { WorkshopPanels } from './WorkshopPanels';

const GarageCanvas = dynamic(() => import('./GarageCanvas'), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-surface-2" />,
});

const SLOTS = ['chassis', 'blade', 'motor', 'wheel', 'battery', 'driver', 'controller', 'distance', 'line', 'extras', 'look'] as const;
type Slot = (typeof SLOTS)[number];

const COLORS = ['#1f2937', '#0f172a', '#450a0a', '#7f1d1d', '#1e3a8a', '#14532d', '#713f12', '#e5e7eb'];
const ACCENTS = ['#ff2d46', '#f5f5f6', '#facc15', '#34d399', '#60a5fa', '#c084fc', '#fb923c'];
const STICKERS = [null, '★', '⚡', '力', '火', '龍', '01', 'UZ'];

function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block text-xs font-semibold text-muted">
      <span className="flex justify-between">
        <span>{label}</span>
        <span className="font-mono text-ink">
          {Math.round(value * 100) / 100}
          {unit}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-1 h-6 w-full cursor-pointer"
      />
    </label>
  );
}

export function GarageEditor({ robotId }: { robotId: string }) {
  const t = useTranslations('garage');
  const tc = useTranslations('common');
  const tcl = useTranslations('classes');
  const locale = useLocale() as Locale;
  const hydrated = useHydrated();
  const robot = useGame((s) => s.robots.find((r) => r.id === robotId));
  const saveRobotVersion = useGame((s) => s.saveRobotVersion);
  const restoreRobotVersion = useGame((s) => s.restoreRobotVersion);
  const renameRobot = useGame((s) => s.renameRobot);

  const [build, setBuild] = useState<RobotBuild | null>(null);
  const [dirty, setDirty] = useState(false);
  const [slot, setSlot] = useState<Slot>('chassis');
  const [showSensors, setShowSensors] = useState(true);
  const [showCom, setShowCom] = useState(true);
  const [xray, setXray] = useState(false);
  const [explode, setExplode] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  const lastVersion = robot ? robot.versions[robot.versions.length - 1].v : 0;
  useEffect(() => {
    if (robot) {
      setBuild(structuredClone(latestBuild(robot)));
      setDirty(false);
    }
    // Faqat robot yoki uning oxirgi versiyasi o'zgarganda qayta yuklaymiz
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [robotId, lastVersion, hydrated]);

  const check = useMemo(() => (build ? validateBuild(build) : null), [build]);

  if (!hydrated) return <p className="p-8 text-muted">{tc('loading')}</p>;
  if (!robot || !build || !check) {
    return (
      <div className="mx-auto max-w-xl p-8 text-center">
        <p className="text-muted">{t('notFound')}</p>
        <Link href="/garage" className={buttonClass('secondary', 'md', 'mt-4')}>
          <ArrowLeft size={16} aria-hidden /> {t('backToList')}
        </Link>
      </div>
    );
  }

  const cls = CLASSES[build.weightClass];
  const stats = check.stats;
  const chassis = requirePart(build.chassis, 'chassis');
  const controller = requirePart(build.controller, 'controller');
  const blade = build.blade ? requirePart(build.blade, 'blade') : null;
  const halfL = chassis.lengthMm / 2;
  const halfW = chassis.widthMm / 2;
  const bladeLen = blade ? blade.lengthMm : 0;
  const errors = check.issues.filter((i) => i.level === 'error');
  const warnings = check.issues.filter((i) => i.level === 'warning');
  const overSize = errors.some((i) => i.code === 'overLength' || i.code === 'overWidth');

  const update = (patch: Partial<RobotBuild>) => {
    setBuild((b) => (b ? { ...b, ...patch } : b));
    setDirty(true);
  };

  const setChassis = (sku: string | null) => {
    if (!sku) return;
    const next = requirePart(sku, 'chassis');
    // Sensorlarni yangi shassi o'lchamiga mutanosib ko'chiramiz
    const kx = next.lengthMm / chassis.lengthMm;
    const ky = next.widthMm / chassis.widthMm;
    update({
      chassis: sku,
      distanceSensors: build.distanceSensors.map((s) => ({ ...s, x: Math.round(s.x * kx), y: Math.round(s.y * ky) })),
      lineSensors: build.lineSensors.map((s) => ({ x: Math.round(s.x * kx), y: Math.round(s.y * ky) })),
    });
  };

  const save = () => {
    saveRobotVersion(robotId, build);
    setDirty(false);
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1800);
  };

  const allDistance = partsOf('distance', build.weightClass);
  const motor = requirePart(build.motor, 'motor');
  const wheel = requirePart(build.wheel, 'wheel');
  const battery = requirePart(build.battery, 'battery');
  const driver = requirePart(build.driver, 'driver');
  const magnet = build.magnet ? requirePart(build.magnet, 'magnet') : null;
  const linePart = partsOf('line', build.weightClass)[0];

  // Har bir slot: tanlangan detal (rasmi bilan) va holati
  const slotInfo: Record<Slot, { model: string | null; value: string; required: boolean; filled: boolean }> = {
    chassis: { model: modelIdFor(chassis), value: chassis.name[locale], required: true, filled: true },
    blade: { model: blade ? modelIdFor(blade) : null, value: blade ? blade.name[locale] : t('none'), required: false, filled: !!blade },
    motor: { model: modelIdFor(motor), value: `${build.motorCount} × ${motor.name[locale]}`, required: true, filled: true },
    wheel: { model: modelIdFor(wheel), value: wheel.name[locale], required: true, filled: true },
    battery: { model: modelIdFor(battery), value: battery.name[locale], required: true, filled: true },
    driver: { model: modelIdFor(driver), value: driver.name[locale], required: true, filled: true },
    controller: { model: modelIdFor(controller), value: controller.name[locale], required: true, filled: true },
    distance: {
      model: build.distanceSensors[0] ? modelIdFor(requirePart(build.distanceSensors[0].sku, 'distance')) : null,
      value: t('countN', { n: build.distanceSensors.length }),
      required: true,
      filled: build.distanceSensors.length > 0,
    },
    line: { model: build.lineSensors.length && linePart ? modelIdFor(linePart) : null, value: t('countN', { n: build.lineSensors.length }), required: true, filled: build.lineSensors.length > 0 },
    extras: { model: magnet ? modelIdFor(magnet) : null, value: `${build.ballastG} ${t('units.g')}${magnet ? ` · ${build.magnetCount} × ${magnet.name[locale]}` : ''}`, required: false, filled: build.ballastG > 0 || !!magnet },
    look: { model: null, value: build.sticker ?? build.color, required: false, filled: true },
  };
  const toggles = [
    [showSensors, setShowSensors, Eye, 'showSensors'],
    [showCom, setShowCom, Crosshair, 'showCom'],
    [xray, setXray, ScanEye, 'showInside'],
    [explode, setExplode, Boxes, 'explode'],
  ] as const;

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-5">
      {/* Yuqori panel */}
      <Card className="mb-4 flex flex-wrap items-center gap-3 p-3">
        <Link href="/garage" className={buttonClass('secondary', 'sm')}>
          <ArrowLeft size={16} aria-hidden /> {t('title')}
        </Link>
        <label className="min-w-0 flex-1">
          <span className="sr-only">{t('robotName')}</span>
          <input
            value={robot.name}
            maxLength={40}
            onChange={(e) => renameRobot(robotId, e.target.value)}
            className="w-full max-w-sm rounded-lg border border-line bg-surface-2 px-3 py-2 font-display text-lg font-extrabold focus:border-dim"
          />
        </label>
        <Chip>{tcl(`${build.weightClass}.name`)}</Chip>
        {dirty && <Chip className="border-warn/50 text-warn">{t('unsaved')}</Chip>}
        {savedFlash && <Chip className="border-ok/50 text-ok">{t('savedOk')}</Chip>}
        <label className="flex items-center gap-2 text-xs font-semibold text-muted">
          <span className="sr-only sm:not-sr-only">{t('versions')}</span>
          <select
            value={lastVersion}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (v !== lastVersion && (!dirty || window.confirm(t('discardConfirm')))) restoreRobotVersion(robotId, v);
            }}
            className="h-9 rounded-lg border border-line bg-surface px-2 text-sm text-ink"
          >
            {[...robot.versions].reverse().map((v) => (
              <option key={v.v} value={v.v}>
                {tc('version', { v: v.v })}
                {v.note ? ` (${v.note})` : ''}
              </option>
            ))}
          </select>
        </label>
        <Button onClick={save} disabled={!dirty}>
          <Save size={16} aria-hidden /> {tc('save')}
        </Button>
        <Link href="/arena" className={buttonClass('secondary')} onClick={() => dirty && save()}>
          <Play size={16} aria-hidden /> {t('testInArena')}
        </Link>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[270px_minmax(0,1fr)] xl:grid-cols-[270px_minmax(0,1fr)_340px]">
        {/* Chap ustun: detal slotlari */}
        <Card className="h-fit p-3">
          <h2 className="mb-2 px-1 text-sm font-bold">{t('slotsTitle')}</h2>
          <ul className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-1">
            {SLOTS.map((id) => {
              const info = slotInfo[id];
              const active = slot === id;
              return (
                <li key={id}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSlot(id)}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-xl border p-2 text-left transition-colors',
                      active ? 'border-ink bg-surface-2' : 'border-line bg-surface hover:border-dim',
                    )}
                  >
                    {info.model ? (
                      <PartThumb modelId={info.model} alt="" className="h-11 w-11 rounded-lg" />
                    ) : (
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-dashed border-line text-dim">
                        {id === 'look' ? <Palette size={18} aria-hidden /> : id === 'extras' ? <Weight size={18} aria-hidden /> : <Plus size={16} aria-hidden />}
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold">{t(`slots.${id}`)}</span>
                      <span className="block truncate text-xs text-muted">{info.value}</span>
                    </span>
                    {info.filled ? (
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ok/20 text-ok">
                        <Check size={12} aria-hidden />
                        <span className="sr-only">{t('chosen')}</span>
                      </span>
                    ) : (
                      <span className={cn('shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold', info.required ? 'bg-primary/20 text-primary-strong' : 'bg-surface-3 text-muted')}>
                        {info.required ? t('required') : t('optional')}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>

        {/* O'rta ustun: 3D ko'rinish va tanlangan slot variantlari */}
        <div className="min-w-0 space-y-4">
          <Card className="relative overflow-hidden">
            <div className="h-[320px] sm:h-[440px]" aria-label={t('preview')} role="img">
              <GarageCanvas build={build} showSensors={showSensors} showCom={showCom} over={overSize} offsetX={bladeLen / 2000} xray={xray || explode} explode={explode ? 0.5 : 0} />
            </div>
            <div className="absolute inset-x-3 top-3 flex flex-wrap justify-end gap-1.5">
              {toggles.map(([on, set, Icon, key]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => set(!on)}
                  className={cn(
                    'flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold backdrop-blur',
                    on ? 'border-ink bg-ink text-black' : 'border-line bg-bg/70 text-muted hover:text-ink',
                  )}
                >
                  <Icon size={14} aria-hidden /> {t(key)}
                </button>
              ))}
            </div>
            <p className="absolute bottom-2 left-3 rounded-md bg-bg/70 px-2 py-1 font-mono text-[11px] text-dim">{t('limitHint')}</p>
          </Card>

          <Card className="p-4" id="garage-panel">
            <h2 className="text-lg font-extrabold">{t(`slots.${slot}`)}</h2>
            <p className="mb-4 mt-1 text-sm text-muted">{t(`guide.${slot}`)}</p>
            <div className="space-y-5">
              {slot === 'chassis' && <PartList category="chassis" weightClass={build.weightClass} selected={build.chassis} onSelect={setChassis} legend={t('cat.chassis')} />}
              {slot === 'blade' && <PartList category="blade" weightClass={build.weightClass} selected={build.blade} onSelect={(sku) => update({ blade: sku })} allowNone legend={t('cat.blade')} />}
              {slot === 'motor' && (
                <>
                  <PartList category="motor" weightClass={build.weightClass} selected={build.motor} onSelect={(sku) => sku && update({ motor: sku })} legend={t('cat.motor')} />
                  {build.weightClass === 'MEGA' && (
                    <fieldset>
                      <legend className="mb-2 text-sm font-bold">{t('motorCount')}</legend>
                      <div className="flex gap-2">
                        {([2, 4] as const).map((n) => (
                          <Button key={n} size="sm" variant={build.motorCount === n ? 'primary' : 'secondary'} aria-pressed={build.motorCount === n} onClick={() => update({ motorCount: n })}>
                            {t('motorsN', { n })}
                          </Button>
                        ))}
                      </div>
                    </fieldset>
                  )}
                </>
              )}
              {slot === 'wheel' && (
                <>
                  <PartList category="wheel" weightClass={build.weightClass} selected={build.wheel} onSelect={(sku) => sku && update({ wheel: sku })} legend={t('cat.wheel')} />
                  {build.motorCount === 2 && <Slider label={t('axleX')} value={build.axleX} min={-1} max={1} step={0.05} onChange={(v) => update({ axleX: v })} />}
                </>
              )}
              {slot === 'battery' && (
                <>
                  <PartList category="battery" weightClass={build.weightClass} selected={build.battery} onSelect={(sku) => sku && update({ battery: sku })} legend={t('cat.battery')} />
                  <Slider label={t('batteryX')} value={build.batteryX} min={-1} max={1} step={0.05} onChange={(v) => update({ batteryX: v })} />
                </>
              )}
              {slot === 'driver' && <PartList category="driver" weightClass={build.weightClass} selected={build.driver} onSelect={(sku) => sku && update({ driver: sku })} legend={t('cat.driver')} />}
              {slot === 'controller' && <PartList category="controller" weightClass={build.weightClass} selected={build.controller} onSelect={(sku) => sku && update({ controller: sku })} legend={t('cat.controller')} />}

              {slot === 'distance' && (
                <fieldset className="space-y-3">
                  <legend className="mb-1 text-sm font-bold">
                    {t('cat.distance')} ({build.distanceSensors.length}/{controller.maxDistanceSensors})
                  </legend>
                  <p className="text-xs text-muted">{t('distanceHint')}</p>
                  <div className="flex flex-wrap gap-2">
                    {allDistance.map((p) => (
                      <button
                        key={p.sku}
                        type="button"
                        disabled={build.distanceSensors.length >= controller.maxDistanceSensors}
                        onClick={() => update({ distanceSensors: [...build.distanceSensors, { sku: p.sku, x: Math.round(halfL - 6), y: 0, angleDeg: 0 }] })}
                        className="flex items-center gap-2 rounded-xl border border-line bg-surface-2 p-1.5 pr-3 text-left text-xs font-semibold hover:border-dim disabled:opacity-40"
                      >
                        <PartThumb modelId={modelIdFor(p)} alt="" className="h-12 w-12 rounded-lg" />
                        <span>
                          <Plus size={12} aria-hidden className="mr-1 inline" />
                          {p.name[locale]}
                        </span>
                      </button>
                    ))}
                  </div>
                  {build.distanceSensors.map((s, i) => (
                    <div key={i} className="rounded-xl border border-line bg-surface-2 p-3">
                      <div className="mb-2 flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-primary text-xs font-bold text-white">{i + 1}</span>
                        <label className="min-w-0 flex-1">
                          <span className="sr-only">{t('sensorType')}</span>
                          <select
                            value={s.sku}
                            onChange={(e) => update({ distanceSensors: build.distanceSensors.map((x, k) => (k === i ? { ...x, sku: e.target.value } : x)) })}
                            className="h-9 w-full rounded-lg border border-line bg-surface px-2 text-sm"
                          >
                            {allDistance.map((p) => (
                              <option key={p.sku} value={p.sku}>
                                {p.name[locale]}
                              </option>
                            ))}
                          </select>
                        </label>
                        <Button size="sm" variant="ghost" aria-label={t('removeSensor', { n: i + 1 })} onClick={() => update({ distanceSensors: build.distanceSensors.filter((_, k) => k !== i) })}>
                          <Trash2 size={15} aria-hidden />
                        </Button>
                      </div>
                      <div className="grid gap-x-4 gap-y-1 sm:grid-cols-3">
                        <Slider label={t('posX')} unit={` ${t('units.mm')}`} value={s.x} min={-halfL} max={halfL} onChange={(v) => update({ distanceSensors: build.distanceSensors.map((x, k) => (k === i ? { ...x, x: v } : x)) })} />
                        <Slider label={t('posY')} unit={` ${t('units.mm')}`} value={s.y} min={-halfW} max={halfW} onChange={(v) => update({ distanceSensors: build.distanceSensors.map((x, k) => (k === i ? { ...x, y: v } : x)) })} />
                        <Slider label={t('angle')} unit="°" value={s.angleDeg} min={-180} max={180} step={5} onChange={(v) => update({ distanceSensors: build.distanceSensors.map((x, k) => (k === i ? { ...x, angleDeg: v } : x)) })} />
                      </div>
                    </div>
                  ))}
                </fieldset>
              )}

              {slot === 'line' && (
                <fieldset className="space-y-3">
                  <legend className="mb-1 text-sm font-bold">
                    {t('cat.line')} ({build.lineSensors.length}/{controller.maxLineSensors})
                  </legend>
                  <p className="text-xs text-muted">{t('lineHint')}</p>
                  {build.lineSensors.map((s, i) => (
                    <div key={i} className="rounded-xl border border-line bg-surface-2 p-3">
                      <div className="mb-1 flex items-center justify-between">
                        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-warn text-xs font-bold text-black">{i + 1}</span>
                        <Button size="sm" variant="ghost" aria-label={t('removeSensor', { n: i + 1 })} onClick={() => update({ lineSensors: build.lineSensors.filter((_, k) => k !== i) })}>
                          <Trash2 size={15} aria-hidden />
                        </Button>
                      </div>
                      <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
                        <Slider label={t('posX')} unit={` ${t('units.mm')}`} value={s.x} min={-halfL} max={halfL + bladeLen} onChange={(v) => update({ lineSensors: build.lineSensors.map((x, k) => (k === i ? { ...x, x: v } : x)) })} />
                        <Slider label={t('posY')} unit={` ${t('units.mm')}`} value={s.y} min={-halfW} max={halfW} onChange={(v) => update({ lineSensors: build.lineSensors.map((x, k) => (k === i ? { ...x, y: v } : x)) })} />
                      </div>
                    </div>
                  ))}
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" disabled={build.lineSensors.length >= controller.maxLineSensors} onClick={() => update({ lineSensors: [...build.lineSensors, { x: Math.round(halfL - 2), y: 0 }] })}>
                      <Plus size={15} aria-hidden /> {t('addSensor')}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        const x = Math.round(halfL - 2);
                        const y = Math.round(halfW - 5);
                        update({ lineSensors: [{ x, y: -y }, { x, y }, { x: -x, y: -y }, { x: -x, y }].slice(0, controller.maxLineSensors) });
                      }}
                    >
                      {t('lineCorners')}
                    </Button>
                  </div>
                </fieldset>
              )}

              {slot === 'extras' && (
                <>
                  <fieldset className="space-y-2">
                    <legend className="mb-1 text-sm font-bold">{t('ballast')}</legend>
                    <Slider label={t('ballastMass')} unit={` ${t('units.g')}`} value={build.ballastG} min={0} max={MAX_BALLAST_G[build.weightClass]} step={build.weightClass === 'MEGA' ? 25 : 5} onChange={(v) => update({ ballastG: v })} />
                    <Slider label={t('ballastX')} value={build.ballastX} min={-1} max={1} step={0.05} onChange={(v) => update({ ballastX: v })} />
                  </fieldset>
                  {cls.magnetsAllowed ? (
                    <>
                      <PartList category="magnet" weightClass={build.weightClass} selected={build.magnet} onSelect={(sku) => update({ magnet: sku, magnetCount: sku ? Math.max(1, build.magnetCount) : 0 })} allowNone legend={t('cat.magnet')} />
                      {build.magnet && <Slider label={t('magnetCount')} value={build.magnetCount} min={1} max={MAX_MAGNETS} onChange={(v) => update({ magnetCount: v })} />}
                    </>
                  ) : (
                    <p className="rounded-xl border border-line bg-surface-2 p-3 text-sm text-muted">{t('magnetsNotAllowed')}</p>
                  )}
                </>
              )}

              {slot === 'look' && (
                <>
                  <fieldset>
                    <legend className="mb-2 text-sm font-bold">{t('color')}</legend>
                    <div className="flex flex-wrap gap-2">
                      {COLORS.map((c) => (
                        <button key={c} type="button" aria-label={`${t('color')} ${c}`} aria-pressed={build.color === c} onClick={() => update({ color: c })} className={cn('h-10 w-10 rounded-full border-2', build.color === c ? 'border-ink' : 'border-line')} style={{ background: c }} />
                      ))}
                    </div>
                  </fieldset>
                  <fieldset>
                    <legend className="mb-2 text-sm font-bold">{t('accent')}</legend>
                    <div className="flex flex-wrap gap-2">
                      {ACCENTS.map((c) => (
                        <button key={c} type="button" aria-label={`${t('accent')} ${c}`} aria-pressed={build.accent === c} onClick={() => update({ accent: c })} className={cn('h-10 w-10 rounded-full border-2', build.accent === c ? 'border-ink' : 'border-line')} style={{ background: c }} />
                      ))}
                    </div>
                  </fieldset>
                  <fieldset>
                    <legend className="mb-2 text-sm font-bold">{t('sticker')}</legend>
                    <div className="flex flex-wrap gap-2">
                      {STICKERS.map((s) => (
                        <button key={s ?? 'none'} type="button" aria-pressed={build.sticker === s} onClick={() => update({ sticker: s })} className={cn('flex h-11 min-w-11 items-center justify-center rounded-lg border-2 bg-surface-2 px-2 text-lg font-bold', build.sticker === s ? 'border-ink' : 'border-line')}>
                          {s ?? t('none')}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                </>
              )}
            </div>
          </Card>
        </div>

        {/* O'ng ustun: baholash */}
        <div className="space-y-4 lg:col-span-2 xl:col-span-1">
          <Card className="p-4" aria-live="polite">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-bold">
              {errors.length === 0 ? (
                <>
                  <CircleCheck size={18} aria-hidden className="text-ok" /> {t('valid', { cls: tcl(`${build.weightClass}.name`) })}
                </>
              ) : (
                <>
                  <CircleAlert size={18} aria-hidden className="text-primary" /> {t('invalid', { n: errors.length })}
                </>
              )}
            </h2>
            {stats && (
              <div className="mb-3">
                <div className="mb-1 flex justify-between text-sm">
                  <span className="font-semibold">{t('mass')}</span>
                  <span className={cn('font-mono', stats.massG > cls.maxMassG ? 'text-primary-strong' : 'text-ink')}>
                    {stats.massG} / {cls.maxMassG} {t('units.g')}
                  </span>
                </div>
                <ProgressBar value={stats.massG / cls.maxMassG} label={t('mass')} />
              </div>
            )}
            <ul className="space-y-1.5 text-sm">
              {errors.map((i, k) => (
                <li key={`e${k}`} className="flex gap-2 text-primary-strong">
                  <CircleAlert size={16} aria-hidden className="mt-0.5 shrink-0" />
                  <span>{t(`issues.${i.code}`, i.params)}</span>
                </li>
              ))}
              {warnings.map((i, k) => (
                <li key={`w${k}`} className="flex gap-2 text-warn">
                  <TriangleAlert size={16} aria-hidden className="mt-0.5 shrink-0" />
                  <span>{t(`issues.${i.code}`, i.params)}</span>
                </li>
              ))}
            </ul>
          </Card>

          <WorkshopPanels robotId={robotId} build={build} stats={stats} issues={check.issues} valid={check.valid} maxMassG={cls.maxMassG} />

          {stats && (
            <Card className="p-4">
              <RadarChart
                title={t('radarTitle')}
                axes={[
                  { label: t('radar.speed'), value: stats.radar.speed },
                  { label: t('radar.acceleration'), value: stats.radar.acceleration },
                  { label: t('radar.push'), value: stats.radar.push },
                  { label: t('radar.traction'), value: stats.radar.traction },
                  { label: t('radar.stability'), value: stats.radar.stability },
                  { label: t('radar.sensing'), value: stats.radar.sensing },
                ]}
              />
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                {[
                  [t('size'), `${stats.lengthMm}×${stats.widthMm}×${stats.heightMm} ${t('units.mm')}`],
                  [t('stat.speed'), `${stats.maxSpeedMs} ${t('units.ms')}`],
                  [t('stat.acceleration'), `${stats.accelerationMs2} ${t('units.ms2')}`],
                  [t('stat.push'), `${stats.pushForceN} ${t('units.n')}`],
                  [t('stat.motorForce'), `${stats.motorForceN} ${t('units.n')}`],
                  [t('stat.traction'), `${stats.tractionN} ${t('units.n')}`],
                  [t('stat.com'), `x ${stats.comXMm}, h ${stats.comHMm} ${t('units.mm')}`],
                  [t('stat.wheelLoad'), `${Math.round(stats.wheelLoadShare * 100)}%`],
                ].map(([k, v]) => (
                  <div key={k} className="flex flex-col">
                    <dt className="text-xs text-muted">{k}</dt>
                    <dd className="font-mono text-sm font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
