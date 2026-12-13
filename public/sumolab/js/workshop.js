/* js/workshop.js */
/* Раздел 4: конструирование робота — гараж, мастерская, инструкции и наклейки. */
(() => {
  const { h, slider, select, seg, card, bar, stat } = UI;
  const G = () => window.Garage, P = (id) => Parts3D.byId(id);
  const TAGTXT = { требуетсяli: 'Обязательная деталь', foydali: 'Полезная деталь', 'mos-emas': 'Не подходит', taqiqlangan: 'Запрещено правилами' };
  const TAGCLS = { требуетсяli: 'ok', foydali: 'info', 'mos-emas': 'mid', taqiqlangan: 'no' };
  const icon = (d, s = 14) => h('span', { 'aria-hidden': 'true', html: `<svg width="${s}" height="${s}" viewBox="0 0 16 16"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>` });
  const ICON = { play: 'M4 2.5 L13 8 L4 13.5 Z', save: 'M3 2h8l2 2v10H3z M5 2v4h6V2 M5 14v-4h6v4', copy: 'M5 5h8v9H5z M3 11V2h8', trash: 'M3 4h10 M6 4V2.5h4V4 M4.5 4l.7 9.5h5.6L11.5 4', edit: 'M10.5 2.5l3 3L6 13H3v-3z', plus: 'M8 3v10M3 8h10', back: 'M10 3L5 8l5 5', next: 'M6 3l5 5-5 5', book: 'M2.5 3h4.5a1 1 0 0 1 1 1v9.5a1 1 0 0 0-1-1H2.5z M13.5 3H9a1 1 0 0 0-1 1v9.5a1 1 0 0 1 1-1h4.5z' };

  /* ===================== Garaj ===================== */
  Lessons.add({
    section: 'build', id: 'garage', title: 'Гараж', short: 'Сохранённые роботы и шаблоны', full: true,
    intro: "Bu yerda siz yasagan robotlar saqlanadi. Новый роботni noldan или shablondan boshlang, eskisini tahrirlang или arenaga chiqaring. Роботы сохраняются в этом браузере; для переноса на другой компьютер скопируйте код робота.",
    mount(body) {
      const wrap = h('div', { class: 'page' }); body.append(wrap);
      const grid = h('div', { class: 'gcards' });
      const tpl = h('div', { class: 'gcards' });
      const codeIn = h('textarea', { id: 'impCode', rows: 3, placeholder: 'SUMO1:… kodini shu yerga joylang' });
      const impMsg = h('p', { style: 'margin:6px 0 0;font-size:13px;color:var(--muted)' });
      wrap.append(
        h('div', { style: 'display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:12px' },
          h('div', null, h('div', { class: 'lbl' }, 'Мои роботы'), h('h2', { style: 'margin:4px 0 0;font-size:26px;letter-spacing:-.02em' }, 'Сохранённые роботы')),
          h('div', { class: 'btns' }, h('a', { class: 'btn pri', href: '/build/workshop/new-empty' }, icon(ICON.plus), 'Создать робота с нуля'), h('a', { class: 'btn', href: '/build/arena' }, icon(ICON.play), 'На арену'))),
        grid,
        h('div', null, h('div', { class: 'lbl', style: 'margin-top:12px' }, 'Начать с шаблона'), h('h2', { style: 'margin:4px 0 12px;font-size:22px;letter-spacing:-.02em' }, 'Готовые шаблоны')),
        tpl,
        h('div', { class: 'card read', style: 'max-width:720px' }, h('h3', null, 'Импорт по коду'),
          h('p', null, "Если друг прислал код робота, вставьте его сюда — робот появится в вашем гараже."),
          h('label', { for: 'impCode', class: 'lbl' }, 'Код робота'), codeIn,
          h('div', { class: 'btns', style: 'margin-top:8px' }, UI.btn("Импортировать", () => {
            try { const s = G().importCode(codeIn.value); if (!G().save(s, { label: 'Импортирован' })) { impMsg.textContent = "Saqlab bo'lmadi: brauzer xotirasi to'lgan или bloklangan"; return; } codeIn.value = ''; impMsg.textContent = `«${s.name}» добавлен в гараж.`; render(); }
            catch (e) { impMsg.textContent = e.message; }
          }, 'primary')), impMsg));

      /* "Bo'sh (noldan)" kartasi yo'q: uning vazifasini tepadagi "Robotni noldan yaratish" tugmasi bajaradi */
      G().TEMPLATES.filter(t => t.key !== 'empty').forEach(t => {
        const img = h('img', { alt: t.name + ' shabloni', loading: 'lazy', decoding: 'async' });
        tpl.append(h('article', { class: 'gcard' }, h('div', { class: 'thumb' }, img),
          h('div', { class: 'body' }, h('b', { style: 'font-size:15px' }, t.name), h('p', { style: 'margin:0;font-size:13px;color:var(--muted)' }, t.desc),
            h('div', { class: 'acts' }, h('a', { class: 'btn sm pri', href: '/build/workshop/new-' + t.key }, 'Использовать шаблон')))));
        /* shablon rasmi — oldindan chizilgan fayl (3D ishga tushmaydi); fayl topilmasa, joyida chiziladi */
        img.onerror = () => { img.onerror = null; G().thumbInto(img, t.make()); }; img.src = G().tplThumb(t.key);
      });

      const armed = {};
      function render() {
        grid.innerHTML = '';
        const list = G().list();
        if (!list.length) { grid.append(h('div', { class: 'note', style: 'grid-column:1/-1' }, "Пока нет сохранённых роботов. Выберите один из шаблонов ниже или начните сборку с нуля.")); return; }
        list.forEach(s => {
          const a = G().analyze(s, G().sizeOf(s)); const img = h('img', { alt: s.name });
          const del = UI.btn(armed[s.id] ? "Да, удалить" : '', () => {
            if (!armed[s.id]) { armed[s.id] = true; render(); setTimeout(() => { armed[s.id] = false; render(); }, 3500); return; }
            G().remove(s.id); delete armed[s.id]; G().toast(`"${s.name}" o'chirildi`); render();
          }, 'sm danger');
          if (!armed[s.id]) { del.append(icon(ICON.trash)); del.setAttribute('aria-label', "O'chirish"); }
          grid.append(h('article', { class: 'gcard' }, h('div', { class: 'thumb' }, img),
            h('div', { class: 'body' },
              h('div', { style: 'display:flex;justify-content:space-between;gap:8px;align-items:center' }, h('b', { style: 'font-size:16px' }, s.name), h('span', { class: 'pill ' + (a.ready ? 'ok' : a.stats.canMove ? 'mid' : 'no') }, a.ready ? 'Готов к бою' : a.stats.canMove ? 'Нарушение правил' : 'Не может двигаться')),
              h('div', { class: 'mono', style: 'font-size:12px;color:var(--dim)' }, `${a.mass} g · baho ${a.score} · ${G().fmtDate(s.updated)}`),
              h('div', { class: 'acts' },
                h('a', { class: 'btn sm pri', href: '/build/workshop/' + s.id }, icon(ICON.edit), 'Tahrirlash'),
                h('a', { class: 'btn sm', href: '/build/arena/' + s.id }, icon(ICON.play), 'На арену'),
                UI.btn('Копия', () => { const c = G().duplicate(s.id); G().toast(`"${c.name}" создан`); render(); }, 'sm'),
                UI.btn('Код', () => copyCode(s), 'sm'),
                del))));
          G().thumbInto(img, s);
        });
      }
      render();
      return () => { };
    },
  });

  function copyCode(spec) {
    const code = G().exportCode(spec);
    const fallback = () => { const ta = h('textarea', { readonly: true, rows: 3, style: 'position:fixed;left:50%;top:40%;transform:translateX(-50%);width:min(600px,90vw);z-index:70' }); ta.value = code; document.body.append(ta); ta.select(); G().toast('Кодni belgilab nusxalang (Ctrl+C)'); ta.addEventListener('blur', () => ta.remove()); };
    try { navigator.clipboard.writeText(code).then(() => G().toast("Робот kodi nusxalandi"), fallback); } catch (e) { fallback(); }
  }

  /* ===================== Ustaxona ===================== */
  Lessons.add({
    section: 'build', id: 'workshop', title: 'Мастерская', short: "Роботni noldan yig'ish", full: true, noHead: true,
    mount(body, arg) {
      const Gx = G();
      let spec, note = '';
      if (arg && arg.startsWith('new-')) { const t = Gx.TEMPLATES.find(x => x.key === arg.slice(4)) || Gx.TEMPLATES[0]; spec = t.make(); note = t.key === 'empty' ? '' : `"${t.name}" shablonidan nusxa olindi.`; }
      else if (arg) { spec = Gx.get(arg); if (!spec) { spec = Gx.blank(); note = 'Робот topilmadi — yangisi ochildi.'; } }
      else { const d = Gx.loadDraft(); spec = d && d.slots ? d : Gx.blank('Мой робот'); if (d) note = 'Oxirgi qoralama tiklandi.'; }
      spec = JSON.parse(JSON.stringify(spec)); if (!spec.history) spec.history = [];
      const saved = Gx.get(spec.id);
      /* qoralamada versiyalar tarixi saqlanmaydi — garajdagi nusxadan olinadi */
      if (saved && !spec.history.length) spec.history = JSON.parse(JSON.stringify(saved.history || []));
      /* qoralama garajdagi nusxadan farq qilsa, u "saqlanmagan" hisoblanadi */
      const body0 = (x) => JSON.stringify([x.name, x.color, x.slots, x.extras, x.stickers, x.abilities || [], x.brain, x.offsets || {}]);
      if (!Array.isArray(spec.abilities)) spec.abilities = [];
      let checked = false, stale = false, moveKey = null;
      let dirty = !saved || body0(saved) !== body0(spec), alive = true, selSlot = null, mode = 'glass', stk = { id: 'flame', s: 2.4, r: 0 }, stkF = { pack: 'all', q: '' };
      const tut = { on: arg === 'new-empty', idx: 0, fb: '' };
      const STEPS = Gx.SLOTS.map(s => ({ kind: 'slot', slot: s })).concat([{ kind: 'stickers' }, { kind: 'strategy' }, { kind: 'save' }]);

      /* --- karkas --- */
      const nameIn = h('input', { type: 'text', id: 'rName', maxlength: 24, 'aria-label': 'Название робота' }); nameIn.value = spec.name;
      const status = h('span', { class: 'mono', style: 'font-size:12px;color:var(--dim)' });
      const sw = h('div', { class: 'swatches', role: 'group', 'aria-label': 'Цвет корпуса' });
      const tutBtn = UI.btn('', () => { tut.on = !tut.on; if (tut.on) gotoStep(firstUndone()); renderAll(); }, 'sm');
      const top = h('div', { class: 'card glass', style: 'display:flex;flex-wrap:wrap;align-items:center;gap:12px 18px' },
        h('a', { href: '/build/garage', class: 'btn sm', 'aria-label': 'Вернуться в гараж' }, icon(ICON.back), 'Гараж'),
        h('div', { style: 'flex:1 1 220px;min-width:0;display:flex;flex-direction:column;gap:2px' }, h('label', { for: 'rName', class: 'lbl' }, 'Название робота'), nameIn),
        h('div', { style: 'display:flex;flex-direction:column;gap:4px' }, h('span', { class: 'lbl' }, 'Цвет корпуса'), sw),
        h('div', { style: 'display:flex;flex-direction:column;gap:6px;align-items:flex-end;margin-left:auto' }, status,
          h('div', { class: 'btns' }, tutBtn, UI.btn('', () => doSave(), 'sm primary'), h('a', { class: 'btn sm', href: '#', onclick: (e) => { e.preventDefault(); if (doSave(true)) SumoNav.go('/build/arena/' + spec.id); } }, icon(ICON.play), 'Испытать на арене'))));
      top.querySelector('.btn.primary').append(icon(ICON.save), 'Сохранить');
      Gx.COLORS.forEach(c => sw.append(h('button', { type: 'button', class: 'sw', style: `background:${c}`, 'aria-label': 'Цвет ' + c, 'data-c': c, onclick: () => { spec.color = c; change(true); } })));

      const guide = h('div', { class: 'guidebox', 'aria-live': 'polite' });
      const slotList = h('div', { style: 'display:flex;flex-direction:column;gap:6px' });
      const left = h('div', { class: 'col left' }, guide, card('Detallar', slotList));
      const canvas = h('canvas', { 'aria-label': "3D-модель робота. Перетаскивайте, чтобы вращать; нажмите на деталь, чтобы выбрать её." });
      const modeSeg = seg({ options: [['solid', 'Закрытый корпус'], ['glass', "Прозрачный корпус"], ['move', 'Расположение'], ['sticker', 'Наклейка']], value: mode, onChange: m => { mode = m; applyMode(); } });
      const viz = h('div', { class: 'viz', style: 'height:min(60vh,580px)' }, canvas, h('div', { class: 'overlay' }, modeSeg.el), h('div', { class: 'hint', id: 'vHint' }, "Перетаскивайте для вращения · нажмите на деталь, чтобы выбрать её"));
      const picker = h('div', { class: 'card read' });
      const mid = h('div', { class: 'col' }, viz, picker);
      const scoreEl = h('div'), checksEl = h('div', { class: 'checks' }), stratEl = h('div'), saveEl = h('div'), abilEl = h('div');
      const right = h('div', { class: 'col' }, card('Оценка', scoreEl), card("Требования соревнований", checksEl), card('Система управления', stratEl), card('Специальные способности', abilEl), card('Сохранённые версии', saveEl));
      body.append(h('div', { class: 'page' }, top, note ? h('div', { class: 'note' }, note) : null, h('div', { class: 'ws' }, left, mid, right)));

      /* --- 3D-сцена --- */
      const v = Gx.viewer(canvas, { th: 0.85, ph: 1.0, r: 34, ty: 2.6, auto: 0.1, minR: 12, maxR: 80 });
      let robot = null, selHelper = null;
      const ringFloor = new THREE.Mesh(new THREE.CircleGeometry(16, 64), new THREE.MeshStandardMaterial({ color: 0x0f1013, roughness: 0.6 })); ringFloor.rotation.x = -Math.PI / 2; ringFloor.position.y = -0.01; ringFloor.receiveShadow = true; v.scene.add(ringFloor);
      function rebuild() {
        if (robot) { v.scene.remove(robot.root); Gx.freeTree(robot.root); }
        robot = Gx.build3D(spec); v.scene.add(robot.root); robot.root.traverse(o => { if (o.isMesh) o.castShadow = true; }); applyMode(); highlight();
        if (selSlot === 'move') openPicker('move');
      }
      function applyMode() {
        if (!robot) return; robot.setShellMode(mode === 'glass' ? 'glass' : 'solid');
        const hint = document.getElementById('vHint');
        if (hint) hint.textContent = mode === 'sticker' ? (spec.slots.shell ? 'Наклейкаni korpusning istalgan joyiga bosing' : "Сначала добавьте корпус — наклейка крепится к нему") : 'Перетаскивайте для вращения · нажмите на деталь, чтобы выбрать её';
        if (hint && mode === 'move') hint.textContent = "Перетаскивайте деталь мышью, чтобы переместить её · перетаскивайте пустое место, чтобы вращать модель";
        if (mode === 'sticker') openPicker('stickers');
        if (mode === 'move' && selSlot !== 'move') openPicker('move');
      }
      /* --- joylashuv: деталиni ko'chirish --- */
      const LIM = 8;
      const clampO = (o) => { o[0] = Math.max(-LIM, Math.min(LIM, o[0])); o[1] = Math.max(-2, Math.min(6, o[1])); o[2] = Math.max(-LIM, Math.min(LIM, o[2])); return o; };
      const snap = (x) => Math.round(x * 4) / 4;
      const offOf = (k) => ((spec.offsets || {})[k] || [0, 0, 0, 0]).slice();
      function setOff(k, o) { spec.offsets = spec.offsets || {}; if (o.every(x => !x)) delete spec.offsets[k]; else spec.offsets[k] = clampO(o).map(x => +x.toFixed(3)); change(true); }
      function keyName(k) {
        if (k === 'deck') return 'Верхняя площадка (акрил)';
        const hld = robot && robot.items[k], pid = hld && hld.userData.part; if (!pid) return k;
        const side = /L$/.test(k) ? ' (chap)' : /R$/.test(k) && k !== 'power' && k !== 'driver' ? " (o'ng)" : '';
        return P(pid).name + side;
      }
      let mdrag = null;
      const rayOf = (e) => { const b = canvas.getBoundingClientRect(); const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1), v.cam); return rc; };
      canvas.addEventListener('pointerdown', (e) => {
        if (mode !== 'move' || !robot) return;
        const hit = v.raycast(e, [robot.root]).find(x => { let o = x.object; while (o && !o.userData.key) o = o.parent; return o && o.userData.key !== 'chassis'; });
        if (!hit) return;
        let o = hit.object; while (o && !o.userData.key) o = o.parent;
        const key = o.userData.key; moveKey = key; v.locked = true;
        mdrag = { key, plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -hit.point.y), start: hit.point.clone(), pos: robot.items[key].position.clone(), base: offOf(key), dx: 0, dz: 0 };
        robot.wires.visible = false; openPicker('move');
      });
      canvas.addEventListener('pointermove', (e) => {
        if (!mdrag) return; const p = new THREE.Vector3();
        if (!rayOf(e).ray.intersectPlane(mdrag.plane, p)) return;
        mdrag.dx = snap(p.x - mdrag.start.x); mdrag.dz = snap(p.z - mdrag.start.z);
        const o = clampO([mdrag.base[0] + mdrag.dx, mdrag.base[1], mdrag.base[2] + mdrag.dz]);
        robot.items[mdrag.key].position.set(mdrag.pos.x + o[0] - mdrag.base[0], mdrag.pos.y, mdrag.pos.z + o[2] - mdrag.base[2]); highlight();
      });
      const endDrag = () => {
        if (!mdrag) return; v.locked = false; const d = mdrag; mdrag = null;
        if (d.dx || d.dz) { const o = d.base; o[0] += d.dx; o[2] += d.dz; setOff(d.key, o); } else { robot.wires.visible = true; openPicker('move'); }
      };
      canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);
      const keyToSlot = (k) => k.startsWith('motor') ? 'motors' : k.startsWith('drive') ? 'drive' : k.startsWith('line') ? 'line' : k.startsWith('extra') ? 'extras' : k === 'deck' ? null : k;
      v.onClick = (e) => {
        if (!robot || mode === 'move') return;
        if (mode === 'sticker' && robot.shell) {
          const hit = v.raycast(e, [robot.shell]).find(x => x.object.userData.isShell);
          if (hit) {
            const p = robot.shell.worldToLocal(hit.point.clone()); /* korpus bir tekis cho'zilmagan (x va y bo'yicha masshtab har xil): normal vektori normal-matritsa bilan o'tkaziladi, aks holda qiya yuzalarda stiker korpusga botib qolardi */
            const n = hit.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld)).normalize();
            if (spec.stickers.length >= 12) { Gx.toast("Можно наклеить не более 12 наклеек"); return; }
            spec.stickers.push({ id: stk.id, p: [+p.x.toFixed(3), +p.y.toFixed(3), +p.z.toFixed(3)], n: [+n.x.toFixed(3), +n.y.toFixed(3), +n.z.toFixed(3)], s: stk.s, r: stk.r });
            change(true); return;
          }
        }
        const hit = v.raycast(e, [robot.root])[0]; if (!hit) return;
        let o = hit.object; while (o && !o.userData.key) o = o.parent; if (!o) return;
        const sl = keyToSlot(o.userData.key); if (sl) openPicker(sl);
      };
      function highlight() {
        if (selHelper) { v.scene.remove(selHelper); selHelper.geometry.dispose(); selHelper = null; }
        if (!robot || !selSlot) return;
        if (selSlot === 'move' && !(moveKey && robot.items[moveKey])) return;
        const keys = selSlot === 'move' ? [moveKey] : selSlot === 'extras' ? Object.keys(robot.items).filter(k => k.startsWith('extra')) : ({ motors: ['motorL', 'motorR'], drive: ['driveL', 'driveR'], line: ['lineL', 'lineR'] }[selSlot] || [selSlot]);
        const b = new THREE.Box3(); keys.forEach(k => robot.items[k] && b.expandByObject(robot.items[k]));
        if (!b.isEmpty()) { b.expandByScalar(0.15); selHelper = new THREE.Box3Helper(b, 0xF2F4F7); v.scene.add(selHelper); }
      }

      /* --- slotlar ro'yxati --- */
      function slotValueName(s) {
        const v = spec.slots[s.id]; if (!v) return null;
        const n = Gx.optCount(v, s); return P(Gx.optPart(v)).name + (n > 1 ? ' × ' + n : '');
      }
      function renderSlots() {
        slotList.innerHTML = '';
        const guideId = tut.on ? (STEPS[tut.idx].kind === 'slot' ? STEPS[tut.idx].slot.id : STEPS[tut.idx].kind) : null;
        const item = (id, title, sub, img, req) => {
          const b = h('button', { type: 'button', class: 'slot' + (selSlot === id ? ' sel' : '') + (guideId === id ? ' guide' : ''), onclick: () => openPicker(id) },
            img ? h('img', { src: img, alt: '' }) : h('span', { class: 'ph' }),
            h('span', { class: 'tx' }, h('b', null, title), h('small', null, sub)));
          if (req) b.append(h('span', { class: 'pill ' + (req === 'ok' ? 'ok' : req === 'need' ? 'no' : 'mid'), style: 'margin-left:auto' }, req === 'ok' ? '✓' : req === 'need' ? 'требуется' : '—'));
          slotList.append(b);
        };
        for (const s of Gx.SLOTS) {
          const v = spec.slots[s.id], nm = slotValueName(s);
          item(s.id, s.name, nm || (s.req ? 'Tanlanmagan' : "Ixtiyoriy · tanlanmagan"), v ? Gx.partThumb(Gx.optPart(v)) : null, v ? 'ok' : s.req ? 'need' : 'opt');
        }
        item('extras', "Дополнительные детали", spec.extras.length ? spec.extras.length + '  шт.: ' + spec.extras.map(e => P(e).name).join(', ') : "Необязательно · нет", spec.extras[0] ? Gx.partThumb(spec.extras[0]) : null);
        item('stickers', 'Наклейки', spec.stickers.length ? spec.stickers.length + ' ta yopishtirilgan' : "Необязательно · нет", null);
      }

      /* --- tanlash paneli --- */
      function feedback(id) {
        const p = P(id);
        const pre = { требуетсяli: "Подходит. ", foydali: 'Работает. ', 'mos-emas': 'Внимание: ', taqiqlangan: 'Запрещено! ' }[p.tag];
        return pre + p.why;
      }
      function partInfo(id) {
        const p = P(id);
        return h('div', { style: 'display:flex;flex-direction:column;gap:6px;margin-top:12px;padding-top:12px;border-top:1px solid var(--line)' },
          h('div', { style: 'display:flex;gap:8px;align-items:center;flex-wrap:wrap' }, h('b', { style: 'font-size:15px' }, p.name), checked ? h('span', { class: 'pill ' + TAGCLS[p.tag] }, TAGTXT[p.tag]) : null, h('span', { class: 'mono', style: 'font-size:12px;color:var(--dim)' }, `${p.mass} g · ${p.size} · ${p.volt} · ${p.price}`)),
          h('p', { style: 'margin:0;color:var(--muted);font-size:14px' }, p.desc),
          checked ? h('p', { style: 'margin:0;font-size:14px' }, h('b', null, 'Для сумо: '), p.why) : null);
      }
      function openPicker(id) {
        selSlot = id; picker.innerHTML = '';
        if (id === 'move') {
          picker.append(h('h3', { style: 'margin:0' }, 'Расположение'), h('p', { style: 'margin:6px 0 10px;color:var(--muted);font-size:14px' }, "Detallarni o'zingiz joylashtiring: sudrang или tanlab, tugmalar bilan suring (0,5 sm qadam). Робот 10 × 10 sm dan chiqmasligi требуется — hakam tekshiruvi o'lchamni o'lchaydi."));
          const keys = robot ? Object.keys(robot.items).filter(k => k !== 'chassis') : [];
          const chips = h('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px' });
          keys.forEach(k => chips.append(h('button', { type: 'button', class: 'btn sm' + (moveKey === k ? ' primary' : ''), onclick: () => { moveKey = k; openPicker('move'); } }, keyName(k), (spec.offsets || {})[k] ? h('span', { 'aria-hidden': 'true', style: 'opacity:.6' }, ' •') : null)));
          picker.append(chips);
          if (moveKey && robot && robot.items[moveKey]) {
            const o = offOf(moveKey), nudge = (i, d) => { const n = offOf(moveKey); n[i] += d; if (i === 3) n[3] = (((Math.round(n[3] / (Math.PI / 2)) % 4) + 4) % 4) * Math.PI / 2; setOff(moveKey, n); };
            const b = (t, fn, lbl) => UI.btn(t, fn, 'sm');
            picker.append(h('div', { style: 'display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap' }, h('b', null, keyName(moveKey)), h('span', { class: 'mono', style: 'font-size:12px;color:var(--dim)' }, `x ${o[0] >= 0 ? '+' : ''}${o[0].toFixed(1)} · y ${o[1] >= 0 ? '+' : ''}${o[1].toFixed(1)} · z ${o[2] >= 0 ? '+' : ''}${o[2].toFixed(1)} sm · ${Math.round(o[3] * 180 / Math.PI)}°`)),
              h('div', { style: 'display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-top:8px' },
                b('Oldinga', () => nudge(0, 0.5)), b('Orqaga', () => nudge(0, -0.5)), b('Chapga', () => nudge(2, 0.5)), b("O'ngga", () => nudge(2, -0.5)),
                b('Yuqoriga', () => nudge(1, 0.5)), b('Pastga', () => nudge(1, -0.5)), b('Burish 90°', () => nudge(3, Math.PI / 2)), b('Joyiga qaytarish', () => setOff(moveKey, [0, 0, 0, 0]))));
          }
          if (spec.offsets && Object.keys(spec.offsets).length) picker.append(h('div', { class: 'btns', style: 'margin-top:10px' }, UI.btn('Вернуть всё на место', () => { spec.offsets = {}; change(true); }, 'sm danger')));
          renderSlots(); highlight(); return;
        }
        const s = Gx.SLOTS.find(x => x.id === id);
        if (s) {
          const cur = spec.slots[s.id];
          picker.append(h('div', { style: 'display:flex;justify-content:space-between;gap:10px;align-items:baseline;flex-wrap:wrap' }, h('h3', { style: 'margin:0' }, s.name + (s.count > 1 ? ' (×' + s.count + ')' : '')), cur && !s.req ? UI.btn('Удалить', () => { delete spec.slots[s.id]; change(true); openPicker(id); }, 'sm') : cur ? UI.btn("Освободить слот", () => { delete spec.slots[s.id]; change(true); openPicker(id); }, 'sm') : null));
          picker.append(h('p', { style: 'margin:6px 0 12px;color:var(--muted);font-size:14px' }, s.guide));
          const grid = h('div', { class: 'picker' });
          s.opts.forEach(o => {
            const pid = Gx.optPart(o), p = P(pid), n = o.includes(':') ? +o.split(':')[1] : null;
            grid.append(h('button', { type: 'button', class: 'opt' + (cur === o ? ' on' : ''), 'aria-pressed': cur === o, onclick: () => {
              /* korpus almashsa, tomdagi stikerlar yangi korpus balandligiga ko'chadi (aks holda ichida qolib ketardi yoki havoda osilib turardi) */
              if (s.id === 'shell' && cur !== o) { const top = Gx.shellTop(o); spec.stickers.forEach(t => { if (t.n[1] > 0.9) t.p[1] = top; }); }
              spec.slots[s.id] = o; change(true); openPicker(id); } },
              h('img', { src: Gx.partThumb(pid), alt: '' }), h('b', null, n ? `${p.name} — ${n} ta` : p.name), h('small', null, `${p.mass * (n || s.count || 1)} g`)));
          });
          picker.append(grid);
          if (cur) picker.append(partInfo(Gx.optPart(cur)));
        } else if (id === 'extras') {
          picker.append(h('h3', { style: 'margin:0' }, "Дополнительные детали"), h('p', { style: 'margin:6px 0 10px;color:var(--muted);font-size:14px' }, "Можно добавить любую деталь, но каждая увеличивает массу. Одни компоненты полезны, другие только создают лишнюю нагрузку или вовсе запрещены."));
          const chips = h('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px' });
          spec.extras.forEach((e, i) => chips.append(h('button', { type: 'button', class: 'btn sm', 'aria-label': P(e).name + ' — olib tashlash', onclick: () => { spec.extras.splice(i, 1); change(true); openPicker('extras'); } }, P(e).name, h('span', { 'aria-hidden': 'true', style: 'opacity:.6' }, ' ×'))));
          if (spec.extras.length) picker.append(chips);
          const grid = h('div', { class: 'picker' }); picker.append(grid);
          const ids = Parts3D.PARTS.map(p => p.id); let i = 0;
          (function more() {
            const end = Math.min(ids.length, i + 6);
            for (; i < end; i++) { const p = P(ids[i]); grid.append(h('button', { type: 'button', class: 'opt', onclick: () => { if (spec.extras.length >= 12) { Gx.toast("Можно добавить не более 12 дополнительных деталей"); return; } spec.extras.push(p.id); change(true); openPicker('extras'); } },
              h('img', { src: Gx.partThumb(p.id), alt: '' }), h('b', null, p.name), h('small', null, `+${p.mass} g`))); }
            if (i < ids.length && alive && selSlot === 'extras') setTimeout(more, 0);
          })();
        } else if (id === 'stickers') {
          picker.append(h('h3', { style: 'margin:0' }, 'Наклейки'), h('p', { style: 'margin:6px 0 10px;color:var(--muted);font-size:14px' }, spec.slots.shell ? "Выберите наклейку, затем нажмите на нужное место корпуса. Перед размещением настройте размер и угол поворота." : "Наклейки крепятся к корпусу — сначала \"Korpus\" slotiga korpus qo'shing."));
          const pal = h('div', { class: 'stk', role: 'group', 'aria-label': 'Выбор наклейки', style: 'max-height:300px;overflow:auto;padding:2px' });
          const packs = h('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px' });
          const q = h('input', { type: 'text', id: 'stkQ', placeholder: 'Поиск: 67, орёл, флаг…', 'aria-label': 'Наклейка qidirish' }); q.value = stkF.q;
          { const fi = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => { const f = fi.files && fi.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { const im = new Image(); im.onload = () => { const cv = document.createElement('canvas'); cv.width = cv.height = 192; const cx = cv.getContext('2d'), k = Math.min(im.width, im.height); cx.drawImage(im, (im.width - k) / 2, (im.height - k) / 2, k, k, 0, 0, 192, 192); Parts3D.addCustomSticker(cv.toDataURL('image/png'), f.name).then(() => { stkF.pack = 'custom'; openPicker('stickers'); }).catch(() => { }); }; im.src = rd.result; }; rd.readAsDataURL(f); } });
            packs.append(fi, h('button', { type: 'button', class: 'btn sm', onclick: () => fi.click() }, '＋ Свой стикер')); }
          [['all', 'Все']].concat(Object.entries(Parts3D.STICKER_PACKS)).forEach(([k, n]) => packs.append(h('button', { type: 'button', class: 'btn sm' + (stkF.pack === k ? ' primary' : ''), onclick: () => { stkF.pack = k; openPicker('stickers'); } }, n)));
          const drawPal = () => {
            pal.innerHTML = ''; const qq = stkF.q.trim().toLowerCase();
            const list = Parts3D.STICKERS.filter(st => (stkF.pack === 'all' || st.pack === stkF.pack) && (!qq || st.name.toLowerCase().includes(qq) || st.id.toLowerCase().includes(qq) || (window.SumoI18n ? SumoI18n.tr(st.name) : '').toLowerCase().includes(qq)));
            if (!list.length) pal.append(h('p', { style: 'grid-column:1/-1;color:var(--muted);font-size:13px' }, 'Hech narsa topilmadi.'));
            list.forEach(st => { const c = h('canvas', { width: 80, height: 80, 'aria-hidden': 'true' }); c.getContext('2d').drawImage(Parts3D.stickerCanvas(st.id, 80), 0, 0); pal.append(h('button', { type: 'button', class: stk.id === st.id ? 'on' : '', title: st.name, 'aria-label': st.name, 'aria-pressed': stk.id === st.id, onclick: (e) => { stk.id = st.id; const me = e.currentTarget; if (mode !== 'sticker') { mode = 'sticker'; modeSeg.set('sticker', true); applyMode(); } [...pal.children].forEach(b => b.classList.toggle('on', b === me)); } }, c)); });
          };
          q.addEventListener('input', () => { stkF.q = q.value; drawPal(); });
          drawPal();
          picker.append(packs, q, h('div', { style: 'height:8px' }), pal, h('p', { class: 'mono', style: 'margin:6px 0 0;font-size:11.5px;color:var(--dim)' }, Parts3D.STICKERS.length + ' ta stiker'),
            slider({ label: "Размер", min: 1.2, max: 4, step: 0.1, value: stk.s, unit: 'sm', fmt: x => x.toFixed(1), onInput: x => stk.s = x }).el,
            slider({ label: 'Угол', min: -180, max: 180, step: 5, value: Math.round(stk.r * 180 / Math.PI), unit: '°', onInput: x => stk.r = x * Math.PI / 180 }).el);
          if (spec.stickers.length) {
            const l = h('div', { style: 'display:flex;flex-wrap:wrap;gap:6px' });
            spec.stickers.forEach((t, i) => l.append(h('button', { type: 'button', class: 'btn sm', onclick: () => { spec.stickers.splice(i, 1); change(true); openPicker('stickers'); } }, (Parts3D.STICKERS.find(x => x.id === t.id) || {}).name || t.id, h('span', { 'aria-hidden': 'true', style: 'opacity:.6' }, ' ×'))));
            picker.append(h('div', { class: 'lbl', style: 'margin:10px 0 6px' }, 'Установленные наклейки (нажмите, чтобы убрать)'), l);
          }
          if (mode !== 'sticker' && spec.slots.shell) { mode = 'sticker'; modeSeg.set('sticker', true); applyMode(); }
        }
        renderSlots(); highlight();
      }

      /* --- o'ng ustun --- */
      function renderRight() {
        const a = Gx.analyze(spec, robot ? robot.size : null), st = a.stats;
        scoreEl.innerHTML = '';
        const m = Gx.mass(spec);
        const mLim = a.massLimit || 500; const massBar = bar('Масса', a.mass > mLim ? 'var(--bad)' : 'var(--text)'); massBar.set(a.mass / mLim, a.mass + ' / ' + mLim + ' г');
        const checkBtn = UI.btn(checked ? 'Проверить ещё раз' : 'Проверить робота', () => { checked = true; stale = false; renderAll(); if (selSlot) openPicker(selSlot); checksEl.closest('.card').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 'primary');
        checkBtn.style.width = '100%';
        if (!checked) {
          scoreEl.append(h('p', { style: 'margin:0 0 8px;font-size:13px;color:var(--muted)' }, "Самостоятельно выберите и разместите детали. Судья проверит робота в конце: покажет ошибки, оценку и соответствие каждого компонента правилам сумо."), massBar.el, checkBtn);
        } else {
          scoreEl.append(h('div', { style: 'display:flex;align-items:baseline;gap:10px' }, h('span', { class: 'mono', style: 'font-size:44px;font-weight:500;letter-spacing:-.03em;line-height:1' }, String(a.score)), h('span', { style: 'color:var(--dim)' }, '/ 100'),
            h('span', { class: 'pill ' + (a.ready ? 'ok' : st.canMove ? 'mid' : 'no'), style: 'margin-left:auto' }, a.ready ? 'Готов к бою' : st.canMove ? 'Нарушение правил' : 'Не может двигаться')));
          const bars = [['Сила толкания', st.push / 650, '≈ ' + st.push + ' гс', 'var(--text)'], ['Скорость', st.maxV / 120, st.maxV + ' см/с', 'var(--text)'], ['Дальность обнаружения', st.range / 70, st.range ? st.range + ' см' : "нет", 'var(--beam)'], ['Датчики линии', st.lineN / 2, st.lineN + ' / 2', 'var(--text)']];
          scoreEl.append(massBar.el); bars.forEach(([n, f, t, c]) => { const b = bar(n, c); b.set(f, t); scoreEl.append(b.el); });
          if (stale) scoreEl.append(h('p', { style: 'margin:6px 0;font-size:12.5px;color:var(--mid-t)' }, "После проверки робот был изменён — проверьте его ещё раз."));
          scoreEl.append(checkBtn);
        }
        scoreEl.append(h('details', { style: 'margin-top:8px;font-size:13px;color:var(--muted)' }, h('summary', { style: 'cursor:pointer' }, 'Состав массы'), h('div', { style: 'display:grid;grid-template-columns:1fr auto;gap:2px 12px;margin-top:6px' }, m.items.map(([n, g]) => [h('span', null, n), h('span', { class: 'mono' }, g + ' г')]))));
        checksEl.innerHTML = ''; checksEl.closest('.card').hidden = !checked;
        if (checked) {
          const order = { n: 0, w: 1, y: 2 }, list = a.checks.slice().sort((x, y) => order[x.lvl] - order[y.lvl]);
          const nErr = list.filter(c => c.lvl === 'n').length, nW = list.filter(c => c.lvl === 'w').length;
          checksEl.append(h('p', { style: 'margin:0 0 4px;font-size:13.5px;font-weight:600' }, nErr ? `${nErr} ошибок, ${nW} предупреждений` : nW ? `Ошибок нет, ${nW} предупреждений` : "Ошибок нет — отличный робот!"));
          list.forEach(c => checksEl.append(h('div', { class: c.lvl }, h('i', { 'aria-hidden': 'true' }, c.lvl === 'y' ? '✓' : c.lvl === 'n' ? '✕' : '!'), h('span', null, c.text))));
          const bad = Object.values(spec.slots).map(Gx.optPart).concat(spec.extras).filter(Boolean).map(P).filter(p => p.tag === 'mos-emas' || p.tag === 'taqiqlangan');
          if (bad.length) { checksEl.append(h('div', { class: 'lbl', style: 'margin-top:8px' }, "Что нужно изменить")); [...new Set(bad)].forEach(p => checksEl.append(h('div', { class: p.tag === 'taqiqlangan' ? 'n' : 'w' }, h('i', { 'aria-hidden': 'true' }, p.tag === 'taqiqlangan' ? '✕' : '!'), h('span', null, h('b', null, p.name + ': '), p.why)))); }
        }
        stratEl.innerHTML = '';
        stratEl.append(select({ label: 'Strategiya', value: spec.brain.strategy, options: Object.entries(Gx.STRATS), onChange: x => { spec.brain.strategy = x; change(false); renderRight(); } }).el,
          h('p', { style: 'margin:0;font-size:13px;color:var(--muted)' }, Sim.STRATS[spec.brain.strategy].desc),
          slider({ label: 'Дистанция атаки', min: 10, max: 70, step: 5, value: spec.brain.attack, unit: 'sm', onInput: x => { spec.brain.attack = x; change(false); } }).el,
          st.range && spec.brain.attack > st.range ? h('p', { style: 'margin:0;font-size:12.5px;color:var(--mid-t)' }, `Ваш датчик обнаруживает объекты только до ${st.range} см.`) : '');
        renderAbil();
        saveEl.innerHTML = '';
        saveEl.append(h('div', { class: 'btns' }, UI.btn('Сохранить', () => doSave(), 'sm primary'), UI.btn('Сохранить копию', () => { if (!doSave(true)) return; const c = Gx.duplicate(spec.id); if (c) { Gx.toast(`"${c.name}" создан`); SumoNav.go('/build/workshop/' + c.id); } }, 'sm'), UI.btn('Кодni nusxalash', () => copyCode(spec), 'sm')));
        saveEl.append(h('p', { style: 'margin:8px 0 4px;font-size:12.5px;color:var(--muted)' }, "Har bir o'zgarish avtomatik qoralamaga yoziladi. \"Saqlash\" garajga versiya sifatida yozadi (oxirgi 10 tasi)."));
        if (spec.history && spec.history.length) {
          const l = h('div', { style: 'display:flex;flex-direction:column;gap:4px;max-height:200px;overflow:auto' });
          spec.history.forEach((hv, i) => l.append(h('div', { class: 'prow' }, h('span', { class: 'nm', style: 'font-weight:500' }, hv.label || 'Saqlandi'), h('span', { class: 'meta mono' }, Gx.fmtDate(hv.at)),
            i === 0 ? h('span', { class: 'meta' }, 'текущая') : UI.btn('Восстановить', () => { const hist = spec.history; spec = Object.assign(JSON.parse(JSON.stringify(hv.spec)), { history: hist, id: spec.id }); nameIn.value = spec.name; change(true); Gx.toast('Версия восстановлена — не забудьте сохранить изменения'); }, 'sm'))));
          saveEl.append(h('div', { class: 'lbl', style: 'margin:8px 0 4px' }, 'Versiyalar'), l);
        }
      }
      function renderAbil() {
        const A = window.Abilities; abilEl.innerHTML = '';
        abilEl.append(h('p', { style: 'margin:0 0 8px;font-size:13px;color:var(--muted)' }, "Har robotga 2 ta. Faqat arenaning \"Arkada\" rejimida ishlaydi. Робот qobiliyatni o'zi, siz tanlagan shart bajarilganda ishlatadi. Raqib uni ishlatilguncha ko'rmaydi."));
        for (let i = 0; i < 2; i++) {
          const cur = spec.abilities[i], def = cur && A.byId(cur.id), other = spec.abilities[1 - i];
          const sel = h('select', { id: 'abil' + i, 'aria-label': (i + 1) + '-qobiliyat' }, h('option', { value: '' }, '— tanlanmagan —'),
            A.LIST.map(a => { const lock = !A.unlocked(a.id), o = h('option', { value: a.id }, a.name + (lock ? ' — yopiq' : '')); if (lock || (other && other.id === a.id)) o.disabled = true; return o; }));
          sel.value = cur ? cur.id : '';
          sel.addEventListener('change', () => { if (!sel.value) spec.abilities.splice(i, 1); else spec.abilities[i] = { id: sel.value, trigger: A.byId(sel.value).def }; spec.abilities = spec.abilities.filter(Boolean); change(false); });
          const box = h('div', { style: 'display:flex;flex-direction:column;gap:6px;padding:10px;border-radius:12px;border:1px solid var(--line);background:var(--soft);margin-bottom:8px' }, h('label', { for: 'abil' + i, class: 'lbl' }, (i + 1) + '-qobiliyat'), sel);
          if (def) {
            const tr = h('select', { id: 'trig' + i, 'aria-label': 'Ishga tushish sharti' }, def.trig.map(t => h('option', { value: t }, A.TRIGGERS[t]))); tr.value = cur.trigger || def.def;
            tr.addEventListener('change', () => { cur.trigger = tr.value; change(false); });
            const need = def.need(spec);
            box.append(h('label', { for: 'trig' + i, class: 'lbl', style: 'margin-top:2px' }, 'Qachon ishlatadi'), tr,
              h('p', { style: 'margin:0;font-size:13px' }, def.desc + ` (${def.uses} marta)`),
              h('p', { style: 'margin:0;font-size:12.5px;color:var(--muted)' }, 'Fizika: ' + def.science),
              need ? h('p', { style: 'margin:0;font-size:12.5px;color:var(--mid-t)' }, '! ' + need + ' — busiz ishlamaydi') : h('p', { style: 'margin:0;font-size:12.5px;color:var(--ok-t)' }, '✓ Talab bajarilgan'));
          }
          abilEl.append(box);
        }
        const locked = A.LIST.filter(a => !A.unlocked(a.id));
        if (locked.length) abilEl.append(h('details', { style: 'font-size:13px;color:var(--muted)' }, h('summary', { style: 'cursor:pointer' }, `Закрытый корпус qobiliyatlar (${locked.length})`),
          h('div', { style: 'display:flex;flex-direction:column;gap:4px;margin-top:6px' }, locked.map(a => h('div', null, h('b', { style: 'color:var(--text)' }, a.name + ': '), A.ACH[a.secret].how)))));
      }
      function doSave(silent) {
        spec.name = (nameIn.value.trim() || 'Nomsiz robot').slice(0, 24);
        const ok = Gx.save(spec, { label: Gx.get(spec.id) ? 'Saqlandi' : 'Yaratildi' }); dirty = !ok;
        /* saqlanmagan bo'lsa, jim rejimda ham aytiladi: aks holda o'quvchi arenaga eski robot bilan chiqib qolardi */
        if (!ok) { Gx.toast("Saqlab bo'lmadi: brauzer xotirasi to'lgan или bloklangan"); renderStatus(); return false; }
        if (!silent) Gx.toast(`"${spec.name}" saqlandi`);
        if (tut.on && STEPS[tut.idx].kind === 'save') tut.fb = 'Робот garajga saqlandi. Endi uni arenada sinab ko\'ring!';
        renderStatus(); renderRight(); renderGuide(); return true;
      }
      function renderStatus() { status.textContent = dirty ? "Есть несохранённые изменения" : 'Сохранено · ' + Gx.fmtDate(spec.updated); [...sw.children].forEach(b => b.classList.toggle('on', b.dataset.c === spec.color)); tutBtn.innerHTML = ''; tutBtn.append(icon(ICON.book), tut.on ? "Qo'llanmani yopish" : "Qo'llanma"); }

      /* --- qo'llanma --- */
      function stepDone(i) {
        const st = STEPS[i];
        if (st.kind === 'slot') return !!spec.slots[st.slot.id];
        if (st.kind === 'stickers') return spec.stickers.length > 0;
        if (st.kind === 'strategy') return !!tut.stratSeen;
        return !dirty && !!Gx.get(spec.id);
      }
      const firstUndone = () => { for (let i = 0; i < STEPS.length; i++) if (!stepDone(i) && (STEPS[i].kind !== 'slot' || STEPS[i].slot.req)) return i; return STEPS.length - 1; };
      function gotoStep(i) {
        tut.idx = Math.max(0, Math.min(STEPS.length - 1, i)); tut.fb = '';
        const st = STEPS[tut.idx];
        if (st.kind === 'slot') openPicker(st.slot.id); else if (st.kind === 'stickers') openPicker('stickers'); else if (st.kind === 'strategy') { tut.stratSeen = true; }
        renderGuide(); renderSlots();
      }
      function renderGuide() {
        guide.hidden = !tut.on; if (!tut.on) return; guide.innerHTML = '';
        const st = STEPS[tut.idx], n = tut.idx + 1;
        let title, text;
        if (st.kind === 'slot') { title = st.slot.name; text = st.slot.guide + (st.slot.req ? '' : ' Этот шаг необязателен.'); }
        else if (st.kind === 'stickers') { title = 'Наклейки'; text = "Придайте роботу индивидуальность: выберите наклейку и нажмите на корпус. Этот шаг можно пропустить."; }
        else if (st.kind === 'strategy') { title = 'Система управления'; text = "В панели справа \"Робот miyasi\" panelida strategiya va hujum masofasini tanlang. Дистанция атаки sensoringiz ko'ra oladigan masofadan katta bo'lmasin."; }
        else { title = 'Saqlash va arena'; text = "Kerak bo'lsa, \"Joylashuv\" rejimida деталиni ko'chiring. Keyin o'ngdagi \"Проверить робота\" tugmasini bosing — hakam xatolarni aytadi. Tuzating, \"Saqlash\" ni bosing va \"Испытать на арене\" — robotingiz jangga chiqadi!"; }
        const done = stepDone(tut.idx), optional = st.kind !== 'slot' || !st.slot.req;
        guide.append(h('div', { class: 'lbl' }, `Qo'llanma · ${n} / ${STEPS.length}`), h('h3', null, title), h('p', null, text));
        if (tut.fb) guide.append(h('p', { style: 'margin-top:8px;color:var(--text)' }, tut.fb));
        guide.append(h('div', { class: 'btns', style: 'margin-top:12px' },
          UI.btn('', () => gotoStep(tut.idx - 1), 'sm'),
          tut.idx < STEPS.length - 1 ? UI.btn(done ? 'Следующий шаг' : optional ? "Пропустить" : 'Сначала выберите', () => gotoStep(tut.idx + 1), 'sm' + (done ? ' primary' : '')) : UI.btn('На арену!', () => { if (doSave(true)) SumoNav.go('/build/arena/' + spec.id); }, 'sm primary')));
        const back = guide.querySelector('.btns .btn'); back.append(icon(ICON.back)); back.setAttribute('aria-label', 'Предыдущий шаг'); back.disabled = tut.idx === 0;
        const nx = guide.querySelectorAll('.btns .btn')[1]; if (nx && !done && !optional) nx.disabled = true;
      }

      /* --- o'zgarish --- */
      let rebuildT = 0;
      function change(geom) {
        spec.name = (nameIn.value.trim() || 'Nomsiz robot').slice(0, 24);
        dirty = true; Gx.saveDraft(spec); if (checked) stale = true;
        /* Saqlanmagan ish yo'qolmasin: manzil qoralama rejimiga o'tadi. Sahifa qayta yuklansa (til almashtirish, F5),
           ustaxona shablonni qaytadan ochmaydi, shu qoralamani tiklaydi. */
        if (location.pathname !== '/build/workshop') { try { history.replaceState(null, '', '/build/workshop'); } catch (e) { /* e'tiborsiz */ } }
        if (geom) rebuild(); /* darhol: tekshiruv har doim yangi o'lcham bilan ishlaydi */
        renderSlots(); renderStatus(); renderRight(); renderGuide();
      }
      nameIn.addEventListener('input', () => change(false));
      function renderAll() { renderSlots(); renderStatus(); renderRight(); renderGuide(); }

      rebuild(); renderAll();
      const missing = Gx.SLOTS.find(s => !spec.slots[s.id] && s.req);
      if (tut.on) gotoStep(0); else openPicker(missing ? missing.id : 'chassis');
      return () => { alive = false; if (robot) Gx.freeTree(robot.root); v.dispose(); };
    },
  });
})();

