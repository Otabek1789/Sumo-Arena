/* js/perf.js */
/* Grafika sifati nazorati. Asosiy qoida: tasvir doim TINIQ bo'lsin.
   - Odatda 3D sahnalar ekranning to'liq aniqligida (devicePixelRatio, ko'pi bilan 2), silliqlash va soyalar bilan chiziladi.
   - Faqat kadrlar UZOQ vaqt davomida juda sekin bo'lsa (≈ 22 kadr/s dan past), sifat bir pog'ona pasayadi;
     ekran aniqligidan (1.0) pastga tushmaydi, shuning uchun tasvir xiralashmaydi.
   - Tezlik tiklansa, sifat ham qaytadi. Hech narsa keyingi tashrifga "eslab qolinmaydi".
   - Videokarta tezlatishi umuman yo'q bo'lsa (dasturiy chizish), soyalar va silliqlash o'chiriladi. */
window.SumoPerf = (() => {
  /* eski versiya saqlagan "past sifat" belgisini tozalash */
  try { localStorage.removeItem('sumoarena.gfx'); } catch (e) { /* xotira yopiq */ }

  let software = false;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl') || c.getContext('experimental-webgl');
    if (!gl) software = true;
    else {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
      if (/swiftshader|llvmpipe|software|basic render/i.test(name)) software = true;
      const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    }
  } catch (e) { /* aniqlab bo'lmadi — oddiy rejim */ }

  const maxRatio = () => (software ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  const minRatio = () => Math.min(1, maxRatio()); /* ekran aniqligidan pastga tushmaydi — tasvir xiralashmasin */

  return {
    /* true — faqat dasturiy chizishda (videokartasiz) */
    get low() { return software; },
    ratio: maxRatio,
    /* Har kadrda chaqiriladi. Sekinlik barqaror bo'lsagina sifatni pasaytiradi, tezlashsa — qaytaradi. */
    governor(renderer, scene) {
      const start = performance.now();
      let ratio = renderer.getPixelRatio(), last = 0, acc = 0, n = 0, slow = 0, fast = 0, shadowsOff = false, locked = false, raised = false;
      const setShadows = (on) => {
        renderer.shadowMap.enabled = on;
        scene.traverse((o) => { if (o.isLight && o.shadow && o.userData.sumoShadow !== undefined) o.castShadow = on && o.userData.sumoShadow; if (o.material) [].concat(o.material).forEach((m) => { m.needsUpdate = true; }); });
      };
      scene.traverse((o) => { if (o.isLight && o.shadow) o.userData.sumoShadow = !!o.castShadow; });
      return () => {
        const now = performance.now(), d = now - last; last = now;
        if (now - start < 3000) return;          /* yuklanish va shader kompilyatsiyasi — hisobga olinmaydi */
        if (d > 600 || d <= 0) return;           /* varaq fonda turgan yoki birinchi kadr */
        acc += d; n++;
        if (n < 45) return;
        const avg = acc / n; acc = 0; n = 0;
        if (avg > 45) { slow++; fast = 0; } else if (avg < 19) { fast++; slow = 0; } else { slow = 0; fast = 0; }
        if (slow >= 2) {
          slow = 0; if (raised) locked = true;   /* ko'tarilgandan keyin yana sekinlashdi — boshqa ko'tarilmaydi */
          const min = minRatio();
          if (ratio > min + 0.01) { ratio = Math.max(min, ratio > 1.5 ? 1.5 : ratio > 1.25 ? 1.25 : min); renderer.setPixelRatio(ratio); }
          else if (!shadowsOff && renderer.shadowMap.enabled) { shadowsOff = true; setShadows(false); }
        } else if (fast >= 4 && !locked) {
          fast = 0;
          if (shadowsOff) { shadowsOff = false; raised = true; setShadows(true); }
          else if (ratio < maxRatio() - 0.01) { ratio = Math.min(maxRatio(), ratio + 0.25); raised = true; renderer.setPixelRatio(ratio); }
        }
      };
    },
  };
})();
