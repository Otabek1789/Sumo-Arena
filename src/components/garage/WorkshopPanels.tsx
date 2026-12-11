'use client';

// Ustaxonaning o'ng ustuni: robotni tekshirish (0–100 ball), boshqaruv tizimi (taktika) va maxsus qobiliyatlar.

import { CircleAlert, CircleCheck, ClipboardCheck, Lock, Sparkles, TriangleAlert } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import type { BuildIssue, Locale, RobotBuild, RobotStats } from '@/core/catalog';
import { ABILITIES, TRIGGERS, abilityDef, type AbilityId, type AbilityPick, type TriggerId } from '@/core/control/abilities';
import { DEFAULT_CONTROL, TACTICS, type TacticId } from '@/core/control/tactics';
import { cn } from '@/lib/cn';
import { useGame } from '@/stores/game';
import { LabSlider, useLabText, type LabText } from '../lab/kit';
import { Button } from '../ui/button';
import { Card } from '../ui/card';

const TEXT: LabText<Record<string, string>> = {
  uz: {
    checkTitle: 'Baholash', checkIntro: "Detallarni o'zingiz tanlang va joylashtiring. Hakam oxirida robotni tekshiradi: xatolarni, umumiy bahoni va har bir qismning sumo qoidalariga mosligini ko'rsatadi.",
    checkBtn: 'Robotni tekshirish', score: 'Umumiy baho', of: '/ 100', stale: "Robot o'zgardi — qayta tekshiring.",
    gradeA: "A'lo: jangga tayyor robot", gradeB: 'Yaxshi: hali kuchaytirish mumkin', gradeC: "O'rtacha: zaif joylari bor", gradeD: 'Jangga tayyor emas',
    cMove: 'Robot harakatlana oladi (motor, drayver, batareya mos)', cMoveNo: 'Robot qoidaga mos emas — xatolarni tuzating',
    cPush: 'Itarish kuchi', cSpeed: 'Tezlik', cSense: "Raqibni ko'rish", cLine: 'Chegarani sezish', cBlade: 'Pichoq', cStable: 'Barqarorlik', cMass: "Og'irlikdan foydalanish",
    controlTitle: 'Boshqaruv tizimi', tactic: 'Taktika', attack: 'Hujum masofasi', style: 'Uslub', styleLow: 'ehtiyotkor', styleHigh: 'tajovuzkor',
    styleHint: "Ehtiyotkor robot sekinroq yuradi va chegarada to'xtashga ulguradi; tajovuzkor robot to'liq tezlikda yuradi, lekin ringdan chiqib ketishi osonroq.",
    controlNote: "Arenada «Robot taktikasi» tanlansa, shu sozlamalar ishlaydi. O'z algoritmingizni yozmoqchi bo'lsangiz — «Miya» bo'limida bloklar bilan dasturlang.",
    abTitle: 'Maxsus qobiliyatlar', abIntro: "Har bir robotda 2 ta. Faqat arenaning «Arkada» rejimida ishlaydi. Robot qobiliyatni o'zi, siz tanlagan shart bajarilganda ishga tushiradi. Raqib uni ishlatilguncha ko'rmaydi.",
    slot: 'Qobiliyat', none: "Tanlanmagan", when: 'Qachon ishga tushadi', uses: 'Bir raundda', times: 'marta', sec: 's', locked: 'Sirli qobiliyat — ochish uchun:', lockFirstWin: 'arenada birinchi g\'alaba', lockMedium: "o'rta botni yengish",
  },
  ru: {
    checkTitle: 'Оценка', checkIntro: 'Самостоятельно выберите и разместите детали. Судья проверит робота в конце: покажет ошибки, общую оценку и соответствие каждого узла правилам сумо.',
    checkBtn: 'Проверить робота', score: 'Общая оценка', of: '/ 100', stale: 'Робот изменился — проверьте заново.',
    gradeA: 'Отлично: робот готов к бою', gradeB: 'Хорошо: ещё можно усилить', gradeC: 'Средне: есть слабые места', gradeD: 'К бою не готов',
    cMove: 'Робот может двигаться (мотор, драйвер и батарея совместимы)', cMoveNo: 'Робот не соответствует правилам — исправьте ошибки',
    cPush: 'Сила толкания', cSpeed: 'Скорость', cSense: 'Обнаружение соперника', cLine: 'Обнаружение границы', cBlade: 'Нож', cStable: 'Устойчивость', cMass: 'Использование массы',
    controlTitle: 'Система управления', tactic: 'Тактика', attack: 'Дистанция атаки', style: 'Стиль', styleLow: 'осторожный', styleHigh: 'агрессивный',
    styleHint: 'Осторожный робот едет медленнее и успевает остановиться у края; агрессивный едет на полной скорости, но ему легче вылететь с ринга.',
    controlNote: 'Эти настройки работают, если на арене выбрано «Тактика робота». Хотите свой алгоритм — запрограммируйте блоками в разделе «Мозг».',
    abTitle: 'Специальные способности', abIntro: 'У каждого робота их 2. Работают только в режиме арены «Аркада». Робот включает способность сам, когда выполняется выбранное вами условие. Соперник не видит её, пока она не сработает.',
    slot: 'Способность', none: 'Не выбрана', when: 'Когда срабатывает', uses: 'За раунд', times: 'раз', sec: 'с', locked: 'Секретная способность — чтобы открыть:', lockFirstWin: 'первая победа на арене', lockMedium: 'победить среднего бота',
  },
  en: {
    checkTitle: 'Evaluation', checkIntro: 'Choose and place the parts yourself. At the end the judge inspects the robot: errors, an overall score and how each part fits the sumo rules.',
    checkBtn: 'Inspect robot', score: 'Overall score', of: '/ 100', stale: 'The robot has changed — inspect it again.',
    gradeA: 'Excellent: ready to fight', gradeB: 'Good: can still be improved', gradeC: 'Fair: it has weak spots', gradeD: 'Not ready to fight',
    cMove: 'The robot can move (motor, driver and battery match)', cMoveNo: 'The robot breaks the rules — fix the errors',
    cPush: 'Pushing force', cSpeed: 'Speed', cSense: 'Seeing the opponent', cLine: 'Sensing the edge', cBlade: 'Blade', cStable: 'Stability', cMass: 'Use of the weight limit',
    controlTitle: 'Control system', tactic: 'Tactic', attack: 'Attack distance', style: 'Style', styleLow: 'careful', styleHigh: 'aggressive',
    styleHint: 'A careful robot drives slower and can stop at the edge; an aggressive one runs at full speed but leaves the ring more easily.',
    controlNote: 'These settings apply when "Robot tactic" is selected in the arena. To write your own algorithm, program it with blocks in the Brain section.',
    abTitle: 'Special abilities', abIntro: "Each robot has 2. They work only in the arena's Arcade mode. The robot fires an ability by itself when the condition you chose is met. The opponent cannot see it until it is used.",
    slot: 'Ability', none: 'Not chosen', when: 'When it fires', uses: 'Per round', times: 'times', sec: 's', locked: 'Secret ability — to unlock:', lockFirstWin: 'win your first arena match', lockMedium: 'beat the medium bot',
  },
};

interface Row {
  label: string;
  got: number;
  max: number;
}

/** Hakam bahosi: 0–100. Har bir mezon robotning haqiqiy ko'rsatkichlaridan hisoblanadi. */
export function judge(build: RobotBuild, stats: RobotStats | null, valid: boolean, maxMassG: number, t: Record<string, string>): { score: number; rows: Row[] } {
  if (!stats) return { score: 0, rows: [] };
  const r = stats.radar;
  const rows: Row[] = [
    { label: valid ? t.cMove : t.cMoveNo, got: valid ? 20 : 0, max: 20 },
    { label: t.cPush, got: Math.round((r.push / 100) * 20), max: 20 },
    { label: t.cSpeed, got: Math.round((Math.min(r.speed, 70) / 70) * 12), max: 12 },
    { label: t.cSense, got: Math.min(14, build.distanceSensors.length * 5 + Math.round(r.sensing / 25)), max: 14 },
    { label: t.cLine, got: Math.min(12, build.lineSensors.length * 4), max: 12 },
    { label: t.cBlade, got: build.blade ? 6 : 0, max: 6 },
    { label: t.cStable, got: Math.round((r.stability / 100) * 8), max: 8 },
    { label: t.cMass, got: Math.round(Math.min(1, stats.massG / maxMassG) * 8), max: 8 },
  ];
  const raw = rows.reduce((a, x) => a + x.got, 0);
  return { score: Math.max(0, Math.min(100, valid ? raw : Math.min(raw, 45))), rows };
}

export function WorkshopPanels({ robotId, build, stats, issues, valid, maxMassG }: { robotId: string; build: RobotBuild; stats: RobotStats | null; issues: BuildIssue[]; valid: boolean; maxMassG: number }) {
  const t = useLabText(TEXT);
  const tg = useTranslations('garage');
  const locale = useLocale() as Locale;
  const control = useGame((s) => s.robots.find((r) => r.id === robotId)?.control) ?? { ...DEFAULT_CONTROL, abilities: [] };
  const badges = useGame((s) => s.badges);
  const setRobotControl = useGame((s) => s.setRobotControl);
  const [checkedKey, setCheckedKey] = useState<string | null>(null);

  const key = JSON.stringify(build);
  const result = judge(build, stats, valid, maxMassG, t);
  const fresh = checkedKey === key;
  const grade = result.score >= 85 ? t.gradeA : result.score >= 65 ? t.gradeB : result.score >= 45 ? t.gradeC : t.gradeD;
  const tactic = TACTICS.find((x) => x.id === control.tactic) ?? TACTICS[0];
  const picks: (AbilityPick | null)[] = [control.abilities[0] ?? null, control.abilities[1] ?? null];
  const unlocked = (id: AbilityId) => {
    const secret = abilityDef(id)?.secret;
    return !secret || !!badges[secret];
  };
  const setPick = (slot: number, pick: AbilityPick | null) => {
    const next = [...picks];
    next[slot] = pick;
    setRobotControl(robotId, { abilities: next.filter((x): x is AbilityPick => x !== null) });
  };
  const select = 'h-10 w-full rounded-lg border border-line bg-surface-2 px-2 text-sm text-ink';

  return (
    <>
      {/* Baholash */}
      <Card className="p-4">
        <h2 className="mb-1 flex items-center gap-2 text-sm font-bold">
          <ClipboardCheck size={18} aria-hidden className="text-primary" /> {t.checkTitle}
        </h2>
        <p className="text-xs text-muted">{t.checkIntro}</p>
        <Button className="mt-3 w-full" variant={fresh ? 'secondary' : 'primary'} onClick={() => setCheckedKey(key)}>
          {t.checkBtn}
        </Button>
        {checkedKey && !fresh && <p className="mt-2 text-xs text-warn">{t.stale}</p>}
        {fresh && (
          <div className="animate-rise mt-4" aria-live="polite">
            <div className="flex items-end justify-between">
              <span className="text-sm font-semibold">{t.score}</span>
              <span className="font-display text-4xl font-extrabold leading-none">
                {result.score}
                <span className="ml-1 text-sm font-semibold text-muted">{t.of}</span>
              </span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-surface-3">
              <div className={cn('h-full rounded-full transition-[width] duration-700', result.score >= 65 ? 'bg-ok' : result.score >= 45 ? 'bg-warn' : 'bg-primary')} style={{ width: `${result.score}%` }} />
            </div>
            <p className="mt-2 text-sm font-bold">{grade}</p>
            <ul className="mt-3 space-y-1.5 text-xs">
              {result.rows.map((row) => {
                const ratio = row.got / row.max;
                const Icon = ratio >= 0.7 ? CircleCheck : ratio >= 0.35 ? TriangleAlert : CircleAlert;
                return (
                  <li key={row.label} className="flex items-start gap-2">
                    <Icon size={14} aria-hidden className={cn('mt-0.5 shrink-0', ratio >= 0.7 ? 'text-ok' : ratio >= 0.35 ? 'text-warn' : 'text-primary')} />
                    <span className="flex-1 text-ink/90">{row.label}</span>
                    <span className="font-mono text-muted">
                      {row.got}/{row.max}
                    </span>
                  </li>
                );
              })}
              {issues.map((i, k) => (
                <li key={k} className={cn('flex items-start gap-2', i.level === 'error' ? 'text-primary-strong' : 'text-warn')}>
                  {i.level === 'error' ? <CircleAlert size={14} aria-hidden className="mt-0.5 shrink-0" /> : <TriangleAlert size={14} aria-hidden className="mt-0.5 shrink-0" />}
                  <span>{tg(`issues.${i.code}`, i.params)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      {/* Boshqaruv tizimi */}
      <Card className="space-y-3 p-4">
        <h2 className="text-sm font-bold">{t.controlTitle}</h2>
        <label className="block text-xs font-semibold text-muted">
          {t.tactic}
          <select value={control.tactic} onChange={(e) => setRobotControl(robotId, { tactic: e.target.value as TacticId })} className={cn(select, 'mt-1')}>
            {TACTICS.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name[locale]}
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs leading-relaxed text-muted">{tactic.text[locale]}</p>
        <LabSlider label={t.attack} value={control.attackCm} min={10} max={70} unit="sm" onChange={(v) => setRobotControl(robotId, { attackCm: v })} />
        <div>
          <LabSlider label={`${t.style}: ${control.style < 50 ? t.styleLow : t.styleHigh}`} value={control.style} min={0} max={100} step={5} onChange={(v) => setRobotControl(robotId, { style: v })} />
          <p className="mt-1 text-xs text-dim">{t.styleHint}</p>
        </div>
        <p className="rounded-lg bg-surface-2 p-2.5 text-xs text-muted">{t.controlNote}</p>
      </Card>

      {/* Maxsus qobiliyatlar */}
      <Card className="space-y-3 p-4">
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <Sparkles size={18} aria-hidden className="text-warn" /> {t.abTitle}
        </h2>
        <p className="text-xs text-muted">{t.abIntro}</p>
        {picks.map((pick, slot) => {
          const def = pick ? abilityDef(pick.id) : undefined;
          const other = picks[1 - slot]?.id;
          return (
            <div key={slot} className="rounded-xl border border-line bg-surface-2 p-3" style={def ? { borderColor: `${def.color}80` } : undefined}>
              <label className="block text-xs font-semibold text-muted">
                {t.slot} {slot + 1}
                <select
                  value={pick?.id ?? ''}
                  onChange={(e) => {
                    const d = abilityDef(e.target.value);
                    setPick(slot, d ? { id: d.id, trigger: d.triggers[0] } : null);
                  }}
                  className={cn(select, 'mt-1 bg-surface')}
                >
                  <option value="">{t.none}</option>
                  {ABILITIES.map((a) => (
                    <option key={a.id} value={a.id} disabled={a.id === other || !unlocked(a.id)}>
                      {unlocked(a.id) ? a.name[locale] : `🔒 ${a.name[locale]}`}
                    </option>
                  ))}
                </select>
              </label>
              {def && pick && (
                <>
                  <p className="mt-2 text-xs text-ink/90">{def.text[locale]}</p>
                  <p className="mt-1 text-xs italic text-dim">{def.science[locale]}</p>
                  <label className="mt-2 block text-xs font-semibold text-muted">
                    {t.when}
                    <select value={pick.trigger} onChange={(e) => setPick(slot, { id: pick.id, trigger: e.target.value as TriggerId })} className={cn(select, 'mt-1 bg-surface')}>
                      {def.triggers.map((tr) => (
                        <option key={tr} value={tr}>
                          {TRIGGERS[tr][locale]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p className="mt-2 font-mono text-[11px] text-muted">
                    {def.dur} {t.sec} · {t.uses}: {def.uses} {t.times}
                  </p>
                </>
              )}
            </div>
          );
        })}
        {ABILITIES.some((a) => a.secret && !badges[a.secret]) && (
          <ul className="space-y-1 text-xs text-dim">
            {ABILITIES.filter((a) => a.secret && !badges[a.secret]).map((a) => (
              <li key={a.id} className="flex items-center gap-1.5">
                <Lock size={12} aria-hidden /> {a.name[locale]} — {t.locked} {a.secret === 'first_win' ? t.lockFirstWin : t.lockMedium}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
