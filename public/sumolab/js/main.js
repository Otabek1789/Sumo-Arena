/* js/main.js */
/* Navigatsiya: /bo'lim/dars (toza manzil, History API; eski "#/bo'lim/dars" havolalari ham ochiladi). "full" darslar (bosh sahifa, ustaxona, arena) dars tablarisiz, butun kenglikda ochiladi.
   Qo'shimcha: o'tilgan darslar hisobi (localStorage), dars hisoblagichi va "oldingi / keyingi dars" tugmalari. */
(() => {
  const { h } = UI;
  const secEl = document.getElementById('sections');
  const lesEl = document.getElementById('lessons');
  const layout = document.getElementById('layout');
  const body = document.getElementById('lessonBody');
  const head = document.getElementById('lessonHead');
  const titleEl = document.getElementById('lessonTitle');
  const introEl = document.getElementById('lessonIntro');
  const crumbEl = document.getElementById('crumb');
  const countEl = document.getElementById('lessonCount');
  const pagerEl = document.getElementById('pager');
  const progEl = document.getElementById('railProg');
  const dotsEl = document.getElementById('lessonDots');
  const artEl = document.getElementById('headArt');
  let cleanup = null, current = null, currentArg = null;

  const LANG = (window.SumoI18n && window.SumoI18n.lang) || 'uz';
  const T = {
    lesson: { uz: 'Dars', ru: 'Урок', en: 'Lesson' },
    prev: { uz: '← Oldingi dars', ru: '← Предыдущий урок', en: '← Previous lesson' },
    next: { uz: 'Keyingi dars →', ru: 'Следующий урок →', en: 'Next lesson →' },
    done: { uz: "O'tilgan darslar", ru: 'Пройдено уроков', en: 'Lessons done' },
    build: { uz: "Endi robot yig'amiz →", ru: 'Теперь соберём робота →', en: "Now let's build a robot →" },
  };
  const t = (k) => T[k][LANG] || T[k].uz;

  /* --- O'tilgan darslar --- */
  const KEY = 'sumoarena.visited';
  let visited = new Set();
  try { visited = new Set(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch (e) { /* xotira yopiq bo'lsa — hisobsiz ishlaydi */ }
  const keyOf = (l) => l.section + '/' + l.id;
  const countable = () => Lessons.list.filter(l => l.section !== 'home');
  /* Bo'limlar tartibida, faqat oddiy (full bo'lmagan) darslar ketma-ketligi */
  const flow = () => Lessons.sections.flatMap(s => Lessons.list.filter(l => l.section === s.id && !l.full));

  function drawProgress() {
    if (!progEl) return;
    const all = countable(), n = all.filter(l => visited.has(keyOf(l))).length;
    progEl.innerHTML = '';
    progEl.append(h('div', { class: 'rp-top' }, h('span', null, t('done')), h('b', null, n + ' / ' + all.length)),
      h('div', { class: 'rp-bar' }, h('i', { style: `width:${all.length ? Math.round(n / all.length * 100) : 0}%` })));
  }

  Lessons.sections.forEach(s => {
    if (s.hidden) return;
    const b = h('button', { type: 'button', 'data-id': s.id, html: (s.svg || '') + '<span>' + s.title + '</span>' });
    b.addEventListener('click', () => {
      const first = Lessons.list.find(l => l.section === s.id);
      go(`/${s.id}/${first.id}`);
    });
    secEl.append(b);
  });

  /* Manzilni almashtirish: sahifa qayta yuklanmaydi, brauzerning "orqaga" tugmasi ishlaydi. */
  function go(path, replace) {
    if (path !== location.pathname) { try { history[replace ? 'replaceState' : 'pushState'](null, '', path + location.search); } catch (e) { location.href = path; return; } }
    route();
  }
  window.SumoNav = { go };

  function route() {
    /* Eski havola (#/bo'lim/dars) ochilsa — toza manzilga almashtiramiz */
    if ((location.hash || '').startsWith('#/')) { try { history.replaceState(null, '', location.hash.slice(1) + location.search); } catch (e) { /* e'tiborsiz */ } }
    const [, sec, id, arg] = location.pathname.split('/');
    let lesson = Lessons.list.find(l => l.section === sec && l.id === id);
    if (!lesson) lesson = Lessons.list.find(l => l.section === sec) || Lessons.list.find(l => l.section === 'home') || Lessons.list[0];
    /* Manzil har doim to'liq va to'g'ri ko'rinishga keltiriladi: bosh sahifa — "/", "/robots" yoki xato dars nomi — bo'limning birinchi darsi.
       Aks holda manzil satrida noto'g'ri havola qolib, "orqaga" tugmasi bir marta "ishlamay" qolardi */
    const canon = lesson.section === 'home' ? '/' : '/' + lesson.section + '/' + lesson.id + (arg ? '/' + arg : '');
    if (location.pathname !== canon) { try { history.replaceState(null, '', canon + location.search); } catch (e) { /* e'tiborsiz */ } }
    if (lesson === current && arg === currentArg) return;
    const first = !current;
    current = lesson; currentArg = arg;
    const section = Lessons.sections.find(s => s.id === lesson.section);
    if (lesson.section !== 'home' && !visited.has(keyOf(lesson))) {
      visited.add(keyOf(lesson));
      try { localStorage.setItem(KEY, JSON.stringify([...visited])); } catch (e) { /* e'tiborsiz */ }
    }
    drawProgress();
    document.body.dataset.sec = lesson.section;

    [...secEl.children].forEach(b => b.classList.toggle('on', b.dataset.id === lesson.section));
    layout.classList.toggle('full', !!lesson.full);
    lesEl.innerHTML = '';
    const inSec = Lessons.list.filter(l => l.section === lesson.section);
    if (!lesson.full) {
      inSec.forEach((l, i) => {
        const seen = visited.has(keyOf(l)) && l !== lesson;
        lesEl.append(h('a', { href: `/${l.section}/${l.id}`, class: (l === lesson ? 'on' : '') + (seen ? ' seen' : ''), 'aria-current': l === lesson ? 'page' : null },
          h('span', { class: 'n' }, seen ? '✓' : String(i + 1).padStart(2, '0')), h('span', null, l.title)));
      });
      const on = lesEl.querySelector('a.on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'center' });
    }

    if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } cleanup = null; }
    body.innerHTML = '';
    head.hidden = !!lesson.noHead;
    crumbEl.textContent = section.title;
    const idx = inSec.indexOf(lesson);
    head.dataset.n = String(idx + 1).padStart(2, '0');
    if (countEl) countEl.textContent = lesson.full ? '' : `${t('lesson')} ${idx + 1} / ${inSec.length}`;
    if (artEl) artEl.innerHTML = section.svg || '';
    if (dotsEl) {
      dotsEl.innerHTML = '';
      if (!lesson.full) inSec.forEach((l, i) => dotsEl.append(h('a', { href: `/${l.section}/${l.id}`, class: l === lesson ? 'on' : visited.has(keyOf(l)) ? 'seen' : '', title: l.title, 'aria-label': l.title })));
    }
    titleEl.textContent = lesson.title;
    introEl.innerHTML = lesson.intro || '';
    document.title = (lesson.section === 'home' ? 'SumoArena — robot-sumo maktabi' : lesson.title + ' — SumoArena');
    try { cleanup = lesson.mount(body, arg ? decodeURIComponent(arg) : null) || null; }
    catch (e) { console.error(e); body.append(h('div', { class: 'warn' }, 'Ошибка: ' + e.message)); }

    /* Oldingi / keyingi dars */
    if (pagerEl) {
      pagerEl.innerHTML = ''; pagerEl.hidden = !!lesson.full;
      if (!lesson.full) {
        const seq = flow(), k = seq.indexOf(lesson), prev = seq[k - 1], next = seq[k + 1];
        const link = (l, label, cls) => h('a', { class: 'pg ' + cls, href: `/${l.section}/${l.id}` }, h('small', { 'data-no-i18n': '' }, label), h('b', null, l.title));
        pagerEl.append(prev ? link(prev, t('prev'), 'prev') : h('span'));
        pagerEl.append(next ? link(next, t('next'), 'next') : h('a', { class: 'pg next', href: '/build/garage' }, h('small', { 'data-no-i18n': '' }, t('next')), h('b', { 'data-no-i18n': '' }, t('build'))));
      }
    }
    window.scrollTo(0, 0);
    /* klaviatura bilan ishlovchilar uchun: bosilgan havola qayta chizilganda fokus yo'qolmasin — yangi sahifa boshiga o'tadi */
    if (!first) { const tg = lesson.noHead || lesson.section === 'home' ? body : titleEl; tg.tabIndex = -1; try { tg.focus({ preventScroll: true }); } catch (e) { /* e'tiborsiz */ } }
  }

  /* Ichki havolalar: sahifani qayta yuklamasdan ochiladi (Ctrl/o'rta tugma bilan yangi oynada ochish saqlanadi) */
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target || a.hasAttribute('download')) return;
    const href = a.getAttribute('href');
    if (!href || href[0] !== '/' || href[1] === '/' || href.startsWith('/sumolab/')) return;
    e.preventDefault();
    go(href);
  });
  window.addEventListener('popstate', route);
  window.addEventListener('hashchange', route);
  route();
})();
