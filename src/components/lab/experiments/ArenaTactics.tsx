'use client';

import { useState } from 'react';
import { LAB, LabCanvas, LabLayout, LabNote, LabSeg, LabStat, useLabText, type LabText } from '../kit';

type Goal = 'fire' | 'wall' | 'cover';
type Hit = 'fire' | 'wall' | 'col' | 'open';
type Side = 'front' | 'side' | 'rear';

// Arena 3 × 3 m. Birliklar: metr, radian.
const SIZE = 3;
const BOT = 0.1; // robot yarim eni
const PUSH = 1.2; // bir hujumda itarib bora olinadigan masofa
const FIRE = { x: 2.4, y: 0.7, r: 0.3 };
const COL = { x: 1.3, y: 1.9, r: 0.16 };
const RIVALS = [{ x: 1.9, y: 1.2, a: -2.6 }, { x: 0.9, y: 0.9, a: 0.5 }, { x: 2.2, y: 2.2, a: -1.2 }];
const ARC = (50 * Math.PI) / 180; // raqib qurolining oldingi xavfli yoyi (±50°)
const FONT = 'ui-sans-serif, system-ui, sans-serif';

/** Nurning aylana bilan kesishuvigacha masofa (yo'q bo'lsa Infinity) */
function rayCircle(ox: number, oy: number, dx: number, dy: number, cx: number, cy: number, r: number): number {
  const fx = ox - cx;
  const fy = oy - cy;
  const b = fx * dx + fy * dy;
  const disc = b * b - (fx * fx + fy * fy - r * r);
  if (disc < 0) return Infinity;
  const t = -b - Math.sqrt(disc);
  return t >= 0 ? t : -b + Math.sqrt(disc) >= 0 ? 0 : Infinity;
}

function analyse(mx: number, my: number, rival: { x: number; y: number; a: number }) {
  const dist = Math.hypot(rival.x - mx, rival.y - my) || 0.001;
  const dx = (rival.x - mx) / dist;
  const dy = (rival.y - my) / dist;
  const tx = dx > 0 ? (SIZE - BOT - rival.x) / dx : dx < 0 ? (BOT - rival.x) / dx : Infinity;
  const ty = dy > 0 ? (SIZE - BOT - rival.y) / dy : dy < 0 ? (BOT - rival.y) / dy : Infinity;
  const tWall = Math.max(0, Math.min(tx, ty));
  const tFire = rayCircle(rival.x, rival.y, dx, dy, FIRE.x, FIRE.y, FIRE.r);
  const tCol = rayCircle(rival.x, rival.y, dx, dy, COL.x, COL.y, COL.r + BOT);
  const first = Math.min(tWall, tFire, tCol);
  const hit: Hit = first > PUSH ? 'open' : first === tFire ? 'fire' : first === tCol ? 'col' : 'wall';
  // raqibning old tomoniga nisbatan biz qayerdamiz
  const rel = Math.atan2(my - rival.y, mx - rival.x) - rival.a;
  const off = Math.abs(Math.atan2(Math.sin(rel), Math.cos(rel)));
  const side: Side = off < ARC ? 'front' : off > Math.PI - ARC ? 'rear' : 'side';
  const hidden = rayCircle(mx, my, dx, dy, COL.x, COL.y, COL.r) < dist;
  const inFire = Math.hypot(mx - FIRE.x, my - FIRE.y) < FIRE.r + BOT;
  return { dist, dx, dy, reach: Math.min(first, PUSH), first, hit, side, off, hidden, inFire };
}

const T = {
  uz: {
    canvas: "Jangovar arena yuqoridan: olov forsunkasi, kolonna, raqib va uning xavfli old yoyi. Ko'k robotni sudrang — itarish chizig'i raqib qayerga borib tushishini ko'rsatadi",
    goal: 'Taktika', fire: 'Olovga haydash', wall: 'Devorga qisish', cover: 'Kolonna panasi',
    next: 'Raqibning boshqa joylashuvi', drag: 'sudrang', you: 'siz', rival: 'raqib', jet: 'olov', column: 'kolonna', danger: 'qurol zonasi',
    sSide: 'Hujum tomoni', front: 'old (qurolga qarshi)', side: 'yon', rear: 'orqa', sPush: 'Itarish chizig\'i', hFire: 'olovga', hWall: 'devorga', hCol: 'kolonnaga', hOpen: "ochiq maydon", m: 'm',
    sSight: "Raqib sizni ko'radimi", seen: "ha, ko'radi", hidden: "yo'q — kolonna to'sgan", sDist: 'Raqibgacha', verdict: 'Xulosa',
    dFire: "Raqib siz bilan forsunka orasida bo'lsin: shunda oddiy itarish uni olovga olib boradi.",
    dWall: "Raqibni eng yaqin devorga tirab qo'ying — u yerda manevr qila olmaydi. Ko'p reglamentlarda qisib turish vaqti cheklangan (odatda 10 s gacha).",
    dCover: "Kolonna raqib sensorining ko'rish chizig'ini to'sadi. Yashirinib, zarba masofasida kuting va u burilganda yondan chiqing.",
    vFront: "Yomon: to'g'ri raqib quroliga qarab boryapsiz. Yon yoki orqadan kiring.", vSelf: "Yomon: o'zingiz olov zonasida turibsiz.",
    vCol: "Yo'lda kolonna — raqib unga tiralib qoladi.", vMiss: "Itarish chizig'i forsunkaga tushmayapti.", vFar: "Nishon itarish masofasidan ({n} m) uzoqda.",
    vFireOk: "A'lo: raqib to'g'ri olov zonasiga boradi.", vWallOk: "A'lo: raqib devorga qisiladi.", vWallNo: "Itarish chizig'i devorga yetmayapti.",
    vSeen: "Raqib sizni ko'rib turibdi — kolonna orqasiga o'ting.", vCoverFar: "Yashirindingiz, lekin zarba uchun juda uzoq (1,5 m dan yaqin turing).", vCoverOk: "A'lo: yashirin va zarba masofasidasiz.",
    sportTitle: 'Bu sumo emas — xavfsizlik',
    sport: "Robot-sumoda arena xavflari va qurol yo'q; bu yerda ko'rsatilgan taktikalar jangovar robotlar sportiga tegishli. Haqiqiy jangovar robot va olovli arena xavfli: ular faqat sertifikatlangan yopiq arenada, kattalar nazoratida ishlatiladi. Bu tajriba pozitsiya geometriyasini tushunish uchun.",
    noteTitle: "Nimaga e'tibor berish kerak",
    note: "Itarish yo'nalishini siz emas, sizning joylashuvingiz belgilaydi: raqib har doim sizdan qarama-qarshi tomonga suriladi. Shuning uchun avval joy tanlanadi, keyin hujum qilinadi. Uch shart bir vaqtda bajarilishi kerak: chiziq nishonga tushsin, yo'lda to'siq bo'lmasin va siz raqib qurolining oldida turmang. Raqibning joylashuvini almashtiring — har bir pozitsiyada hamma taktika ham ishlamaydi, yaxshi haydovchi vaziyatga mosini tanlaydi.",
  },
  ru: {
    canvas: 'Боевая арена сверху: огненная форсунка, колонна, соперник и его опасная передняя дуга. Перетаскивайте синего робота — линия толчка показывает, куда попадёт соперник',
    goal: 'Тактика', fire: 'Загнать в огонь', wall: 'Прижать к стене', cover: 'Укрытие за колонной',
    next: 'Другое положение соперника', drag: 'тяните', you: 'вы', rival: 'соперник', jet: 'огонь', column: 'колонна', danger: 'зона оружия',
    sSide: 'Сторона атаки', front: 'спереди (на оружие)', side: 'сбоку', rear: 'сзади', sPush: 'Линия толчка', hFire: 'в огонь', hWall: 'в стену', hCol: 'в колонну', hOpen: 'открытое поле', m: 'м',
    sSight: 'Видит ли вас соперник', seen: 'да, видит', hidden: 'нет — мешает колонна', sDist: 'До соперника', verdict: 'Вывод',
    dFire: 'Соперник должен оказаться между вами и форсункой: тогда обычный толчок приведёт его в огонь.',
    dWall: 'Прижмите соперника к ближайшей стене — там он не может маневрировать. Во многих регламентах время удержания ограничено (обычно до 10 с).',
    dCover: 'Колонна перекрывает линию обзора датчика соперника. Спрячьтесь, ждите на дистанции удара и выходите сбоку, когда он повернётся.',
    vFront: 'Плохо: вы едете прямо на оружие соперника. Заходите сбоку или сзади.', vSelf: 'Плохо: вы сами стоите в зоне огня.',
    vCol: 'На пути колонна — соперник упрётся в неё.', vMiss: 'Линия толчка не попадает в форсунку.', vFar: 'Цель дальше дистанции толчка ({n} м).',
    vFireOk: 'Отлично: соперник едет прямо в зону огня.', vWallOk: 'Отлично: соперник будет прижат к стене.', vWallNo: 'Линия толчка не доходит до стены.',
    vSeen: 'Соперник вас видит — уйдите за колонну.', vCoverFar: 'Вы спрятались, но слишком далеко для удара (держитесь ближе 1,5 м).', vCoverOk: 'Отлично: вы скрыты и на дистанции удара.',
    sportTitle: 'Это не сумо — безопасность',
    sport: 'В робо-сумо нет ни ловушек арены, ни оружия; показанные здесь тактики относятся к боям роботов. Настоящий боевой робот и арена с огнём опасны: их используют только в сертифицированной закрытой арене под присмотром взрослых. Этот опыт — о геометрии позиции.',
    noteTitle: 'На что обратить внимание',
    note: 'Направление толчка задаёте не вы, а ваше положение: соперник всегда сдвигается в сторону, противоположную вам. Поэтому сначала выбирают место, а потом атакуют. Одновременно должны выполняться три условия: линия попадает в цель, на пути нет препятствий, и вы не стоите перед оружием соперника. Смените положение соперника — не каждая тактика работает в каждой позиции, хороший пилот выбирает подходящую.',
  },
  en: {
    canvas: 'Combat arena from above: a fire jet, a column, the opponent and its dangerous front arc. Drag the blue robot — the push line shows where the opponent will end up',
    goal: 'Tactic', fire: 'Herd into fire', wall: 'Pin on the wall', cover: 'Column cover',
    next: 'Another opponent position', drag: 'drag', you: 'you', rival: 'opponent', jet: 'fire', column: 'column', danger: 'weapon zone',
    sSide: 'Attack side', front: 'front (into the weapon)', side: 'side', rear: 'rear', sPush: 'Push line', hFire: 'into fire', hWall: 'into the wall', hCol: 'into the column', hOpen: 'open floor', m: 'm',
    sSight: 'Can the opponent see you', seen: 'yes', hidden: 'no — the column blocks it', sDist: 'Distance to opponent', verdict: 'Verdict',
    dFire: 'Put the opponent between you and the jet: then a plain push carries it into the fire.',
    dWall: 'Drive the opponent into the nearest wall — it cannot manoeuvre there. Many rulebooks limit how long a pin may last (often up to 10 s).',
    dCover: 'The column blocks the line of sight of the opponent\'s sensor. Hide, wait within striking distance and come out on its side when it turns.',
    vFront: 'Bad: you are driving straight into the opponent\'s weapon. Come from the side or rear.', vSelf: 'Bad: you are standing in the fire zone yourself.',
    vCol: 'A column is in the way — the opponent will stop against it.', vMiss: 'The push line does not reach the jet.', vFar: 'The target is beyond pushing distance ({n} m).',
    vFireOk: 'Great: the opponent goes straight into the fire zone.', vWallOk: 'Great: the opponent gets pinned on the wall.', vWallNo: 'The push line does not reach a wall.',
    vSeen: 'The opponent can see you — get behind the column.', vCoverFar: 'Hidden, but too far to strike (stay within 1.5 m).', vCoverOk: 'Great: hidden and within striking distance.',
    sportTitle: 'This is not sumo — safety',
    sport: 'Robot sumo has no arena hazards and no weapons; the tactics shown here belong to combat robotics. A real combat robot and a fire arena are dangerous: they are run only in a certified enclosed arena with adult supervision. This experiment is about the geometry of positioning.',
    noteTitle: 'What to notice',
    note: 'The push direction is set not by you but by where you stand: the opponent always moves directly away from you. So you pick the position first and attack second. Three conditions must hold at once: the line reaches the target, nothing is in the way, and you are not in front of the opponent\'s weapon. Switch the opponent position — not every tactic works everywhere, and a good driver picks the one that fits.',
  },
} satisfies LabText<Record<string, string>>;

export default function ArenaTactics() {
  const t = useLabText(T);
  const [goal, setGoal] = useState<Goal>('fire');
  const [idx, setIdx] = useState(0);
  const [me, setMe] = useState({ x: 0.5, y: 2.5 });
  const rival = RIVALS[idx];
  const a = analyse(me.x, me.y, rival);

  let ok = false;
  let verdict: string;
  if (goal === 'cover') {
    ok = a.hidden && a.dist <= 1.5;
    verdict = !a.hidden ? t.vSeen : ok ? t.vCoverOk : t.vCoverFar;
  } else if (a.inFire) verdict = t.vSelf;
  else if (a.side === 'front') verdict = t.vFront;
  else if (a.hit === 'col') verdict = t.vCol;
  else if (a.hit === 'open') verdict = t.vFar.replace('{n}', String(PUSH));
  else if (goal === 'fire') {
    ok = a.hit === 'fire';
    verdict = ok ? t.vFireOk : t.vMiss;
  } else {
    ok = a.hit === 'wall';
    verdict = ok ? t.vWallOk : t.vWallNo;
  }
  const hitText = { fire: t.hFire, wall: t.hWall, col: t.hCol, open: t.hOpen }[a.hit];

  const frame = (w: number, h: number) => {
    const s = Math.min(w, h) - 20;
    return { s, ox: (w - s) / 2, oy: (h - s) / 2, k: s / SIZE };
  };
  const onPointer = (x: number, y: number, w: number, h: number) => {
    const f = frame(w, h);
    const mx = Math.max(BOT, Math.min(SIZE - BOT, (x - f.ox) / f.k));
    const my = Math.max(BOT, Math.min(SIZE - BOT, (y - f.oy) / f.k));
    if (Math.hypot(mx - COL.x, my - COL.y) < COL.r + BOT || Math.hypot(mx - rival.x, my - rival.y) < BOT * 2.2) return;
    setMe({ x: mx, y: my });
  };

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, now: number) => {
    const { s, ox, oy, k } = frame(w, h);
    const X = (m: number) => ox + m * k;
    const Y = (m: number) => oy + m * k;
    ctx.fillStyle = LAB.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = LAB.dohyo;
    ctx.fillRect(ox, oy, s, s);
    ctx.strokeStyle = LAB.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i < 6; i++) {
      ctx.moveTo(X(i / 2), oy); ctx.lineTo(X(i / 2), oy + s);
      ctx.moveTo(ox, Y(i / 2)); ctx.lineTo(ox + s, Y(i / 2));
    }
    ctx.stroke();
    ctx.strokeStyle = goal === 'wall' ? LAB.warn : LAB.muted;
    ctx.lineWidth = 3;
    ctx.strokeRect(ox, oy, s, s);
    ctx.font = `600 ${w < 420 ? 9 : 11}px ${FONT}`;
    ctx.textAlign = 'center';
    // olov forsunkasi
    const burning = now % 5 < 2.2;
    const glow = burning ? 0.3 + 0.1 * Math.sin(now * 23) : 0.06;
    const g = ctx.createRadialGradient(X(FIRE.x), Y(FIRE.y), 0, X(FIRE.x), Y(FIRE.y), FIRE.r * k);
    g.addColorStop(0, `rgba(255,170,60,${glow * 2})`);
    g.addColorStop(1, `rgba(255,45,70,${glow})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(X(FIRE.x), Y(FIRE.y), FIRE.r * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = LAB.primary;
    ctx.lineWidth = goal === 'fire' ? 2.5 : 1.5;
    ctx.stroke();
    ctx.fillStyle = LAB.primary;
    ctx.fillText(t.jet, X(FIRE.x), Y(FIRE.y - FIRE.r) - 5);
    // kolonna
    ctx.beginPath();
    ctx.arc(X(COL.x), Y(COL.y), COL.r * k, 0, Math.PI * 2);
    ctx.fillStyle = LAB.line;
    ctx.fill();
    ctx.strokeStyle = goal === 'cover' ? LAB.warn : LAB.muted;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = LAB.muted;
    ctx.fillText(t.column, X(COL.x), Y(COL.y + COL.r) + 13);
    // raqib qurolining xavfli yoyi
    ctx.beginPath();
    ctx.moveTo(X(rival.x), Y(rival.y));
    ctx.arc(X(rival.x), Y(rival.y), 0.55 * k, rival.a - ARC, rival.a + ARC);
    ctx.closePath();
    ctx.fillStyle = a.side === 'front' && goal !== 'cover' ? 'rgba(255,45,70,0.32)' : 'rgba(255,45,70,0.14)';
    ctx.fill();
    ctx.fillStyle = LAB.primary;
    ctx.fillText(t.danger, X(rival.x + Math.cos(rival.a) * 0.68), Y(rival.y + Math.sin(rival.a) * 0.68) + 4);
    // ko'rish chizig'i
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = a.hidden ? LAB.ok : LAB.dim;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(X(me.x), Y(me.y));
    ctx.lineTo(X(rival.x), Y(rival.y));
    ctx.stroke();
    if (goal !== 'cover') {
      // itarish chizig'i va raqibning "sharpasi"
      const ex = rival.x + a.dx * a.reach;
      const ey = rival.y + a.dy * a.reach;
      ctx.strokeStyle = ok ? LAB.ok : LAB.warn;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(X(rival.x), Y(rival.y));
      ctx.lineTo(X(ex), Y(ey));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(X(ex), Y(ey), 5, 0, Math.PI * 2);
      ctx.fillStyle = ok ? LAB.ok : LAB.warn;
      ctx.fill();
      const p = Math.min(1, ((now % 2.4) / 2.4) * 1.3);
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = LAB.primary;
      ctx.beginPath();
      ctx.roundRect(X(rival.x + a.dx * a.reach * p - BOT), Y(rival.y + a.dy * a.reach * p - BOT), BOT * 2 * k, BOT * 2 * k, 3);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = ok ? LAB.ok : LAB.warn;
      ctx.fillText(`${a.reach.toFixed(2)} ${t.m}`, X((rival.x + ex) / 2) + 14, Y((rival.y + ey) / 2) - 8);
    }
    ctx.setLineDash([]);
    const bot = (x: number, y: number, ang: number, col: string, label: string) => {
      ctx.save();
      ctx.translate(X(x), Y(y));
      ctx.rotate(ang);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(-BOT * k, -BOT * k, BOT * 2 * k, BOT * 2 * k, 3);
      ctx.fill();
      ctx.fillStyle = LAB.ink;
      ctx.fillRect(BOT * k * 0.6, -BOT * k, BOT * k * 0.4, BOT * 2 * k);
      ctx.restore();
      ctx.fillStyle = col;
      ctx.fillText(label, X(x), Y(y + BOT) + 13);
    };
    bot(rival.x, rival.y, rival.a, LAB.primary, t.rival);
    bot(me.x, me.y, Math.atan2(a.dy, a.dx), LAB.info, `${t.you} · ${t.drag}`);
    ctx.textAlign = 'right';
    ctx.fillStyle = LAB.muted;
    ctx.fillText(`${SIZE} × ${SIZE} ${t.m}`, ox + s - 6, oy + s - 7);
  };

  return (
    <LabLayout
      stage={<LabCanvas draw={draw} aspect={1} label={t.canvas} onPointer={onPointer} />}
      controls={
        <>
          <LabSeg label={t.goal} options={(['fire', 'wall', 'cover'] as const).map((g) => ({ value: g, label: t[g] }))} value={goal} onChange={setGoal} />
          <p className="text-sm leading-relaxed text-ink/90">{goal === 'fire' ? t.dFire : goal === 'wall' ? t.dWall : t.dCover}</p>
          <div className="grid grid-cols-2 gap-2">
            <LabStat label={t.sSide} value={<span className="text-sm">{t[a.side]} · {Math.round((a.off * 180) / Math.PI)}°</span>} tone={a.side === 'front' ? 'bad' : 'ok'} />
            <LabStat label={t.sPush} value={<span className="text-sm">{hitText} · {a.reach.toFixed(2)} {t.m}</span>} />
            <LabStat label={t.sSight} value={<span className="text-sm">{a.hidden ? t.hidden : t.seen}</span>} tone={a.hidden ? 'ok' : undefined} />
            <LabStat label={t.sDist} value={`${a.dist.toFixed(2)} ${t.m}`} />
          </div>
          <LabStat label={t.verdict} value={<span className="text-sm">{verdict}</span>} tone={ok ? 'ok' : 'warn'} />
          <button type="button" className="rounded-lg border border-line px-3 py-2 text-sm font-semibold text-ink" onClick={() => setIdx((idx + 1) % RIVALS.length)}>{t.next}</button>
        </>
      }
      notes={
        <>
          <LabNote title={t.sportTitle}>{t.sport}</LabNote>
          <LabNote title={t.noteTitle}>{t.note}</LabNote>
        </>
      }
    />
  );
}
