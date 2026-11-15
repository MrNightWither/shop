'use strict';

/* NightWither Shop – Slider und Scroll-Bewegung (15.11.2026)
   Läuft nach shop.js und fasst dessen Daten nicht an.
   Zurücksetzen: in index.html die zwei Zeilen mit „bewegung“ entfernen. */
(() => {
  const ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hatBeobachter = 'IntersectionObserver' in window;
  const STAFFEL_MS = 70;      // Abstand zwischen Geschwistern beim Einblenden
  const STAFFEL_MAX = 6;
  const ZIEH_SCHWELLE_PX = 4; // ab hier gilt eine Mausbewegung als Ziehen
  const NS = 'http://www.w3.org/2000/svg';

  function neu(tag, klasse, text) {
    const n = document.createElement(tag);
    if (klasse) n.className = klasse;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function pfeil(pfad) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', pfad);
    svg.append(p);
    return svg;
  }

  // Nur einmal je Bild arbeiten, egal wie oft der Browser das Ereignis meldet
  function gedrosselt(fn) {
    let wartet = false;
    return () => {
      if (wartet) return;
      wartet = true;
      requestAnimationFrame(() => { wartet = false; fn(); });
    };
  }

  /* ---------- Einblenden beim Scrollen ---------- */
  function einblenden() {
    if (ruhig || !hatBeobachter) return;
    const gruppen = [
      ['.coll-head h2, .steps h2, .faq h2', 'rv-h'],
      ['.coll-meta, .coll-discord, .story-text p, .faq details, .facts li, .foot-brand, .foot-links, .foot-copy', 'rv']
    ];
    const beobachter = new IntersectionObserver((eintraege) => {
      eintraege.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('rv-in');
        beobachter.unobserve(e.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    gruppen.forEach(([auswahl, klasse]) => {
      document.querySelectorAll(auswahl).forEach((n) => {
        const platz = [...n.parentElement.children].filter((c) => c.matches(auswahl)).indexOf(n);
        if (klasse === 'rv-h') {
          const huelle = neu('span', 'rv-hi');
          huelle.append(...n.childNodes);
          n.append(huelle);
        }
        n.classList.add(klasse);
        n.style.setProperty('--rv-d', `${Math.min(platz, STAFFEL_MAX) * STAFFEL_MS}ms`);
        beobachter.observe(n);
      });
    });
  }

  /* ---------- Ablauf früher zeigen (vorher erst, wenn 35 % sichtbar waren) ---------- */
  function ablaufFrueher() {
    const steps = document.querySelector('.steps');
    if (!steps || !hatBeobachter) return;
    const beobachter = new IntersectionObserver((eintraege) => {
      if (!eintraege.some((e) => e.isIntersecting)) return;
      steps.classList.add('in');
      beobachter.disconnect();
    }, { threshold: 0.08 });
    beobachter.observe(steps);
  }

  /* ---------- Goldene Fortschrittslinie ---------- */
  function fortschritt() {
    const bar = document.getElementById('bar');
    if (!bar) return;
    const setzen = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.setProperty('--prog', max > 0 ? Math.min(1, window.scrollY / max).toFixed(4) : '0');
    };
    const melden = gedrosselt(setzen);
    window.addEventListener('scroll', melden, { passive: true });
    window.addEventListener('resize', melden);
    setzen();
  }

  /* ---------- Kollektion als Slider, solange nur „Bald“-Karten da sind ---------- */
  function kollektionSlider() {
    const grid = document.getElementById('grid');
    if (!grid) return;

    const daumen = neu('i');
    const linie = neu('div', 'slider-line');
    linie.append(daumen);
    const zaehler = neu('span', 'slider-count');
    const zurueck = neu('button', 'slider-btn zurueck');
    zurueck.type = 'button';
    zurueck.setAttribute('aria-label', 'Zurück');
    zurueck.append(pfeil('M14 6l-6 6 6 6'));
    const vor = neu('button', 'slider-btn vor');
    vor.type = 'button';
    vor.setAttribute('aria-label', 'Weiter');
    vor.append(pfeil('M10 6l6 6-6 6'));
    const nav = neu('div', 'slider-nav');
    nav.append(linie, zaehler, zurueck, vor);
    nav.hidden = true;
    grid.after(nav);

    const aktiv = () => grid.classList.contains('is-slider');
    const schritt = () => {
      const karte = grid.querySelector('.card');
      if (!karte) return grid.clientWidth;
      return karte.getBoundingClientRect().width + (parseFloat(getComputedStyle(grid).columnGap) || 0);
    };
    const ende = () => grid.scrollWidth - grid.clientWidth;

    const stand = () => {
      if (!aktiv()) return;
      const max = ende();
      const anteil = Math.min(1, grid.clientWidth / grid.scrollWidth);
      const weg = max > 0 ? Math.min(1, grid.scrollLeft / max) : 0;
      daumen.style.width = `${anteil * 100}%`;
      daumen.style.transform = `translateX(${weg * (1 / anteil - 1) * 100}%)`;
      const anzahl = grid.children.length;
      const platz = weg > 0.995 ? anzahl : Math.min(anzahl, Math.round(grid.scrollLeft / schritt()) + 1);
      const zahl = neu('b', '', String(platz).padStart(2, '0'));
      zaehler.replaceChildren(zahl, ` / ${String(anzahl).padStart(2, '0')}`);
      zurueck.disabled = grid.scrollLeft < 2;
      vor.disabled = grid.scrollLeft > max - 2;
    };
    const melden = gedrosselt(stand);

    // shop.js baut die Karten neu, wenn eine Kategorie gewählt wird – dann neu entscheiden
    const pruefen = () => {
      const an = grid.querySelectorAll('.card.soon').length > 1;
      grid.classList.toggle('is-slider', an);
      nav.hidden = !an;
      if (an) {
        grid.scrollLeft = 0;
        grid.tabIndex = 0;
        grid.setAttribute('role', 'region');
        grid.setAttribute('aria-label', 'Kategorien der Kollektion, seitlich blätterbar');
      } else {
        grid.removeAttribute('tabindex');
        grid.removeAttribute('role');
        grid.removeAttribute('aria-label');
      }
      stand();
    };
    new MutationObserver(pruefen).observe(grid, { childList: true });

    const blaettern = (richtung) => grid.scrollBy({ left: richtung * schritt(), behavior: ruhig ? 'auto' : 'smooth' });
    zurueck.addEventListener('click', () => blaettern(-1));
    vor.addEventListener('click', () => blaettern(1));
    grid.addEventListener('scroll', melden, { passive: true });
    window.addEventListener('resize', melden);

    // Mit der Maus ziehen (am Handy wischt der Browser von selbst)
    let zieht = false, bewegt = false, startX = 0, startLinks = 0;
    grid.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || !aktiv()) return;
      zieht = true; bewegt = false; startX = e.clientX; startLinks = grid.scrollLeft;
    });
    window.addEventListener('pointermove', (e) => {
      if (!zieht) return;
      const dx = e.clientX - startX;
      if (!bewegt && Math.abs(dx) > ZIEH_SCHWELLE_PX) { bewegt = true; grid.classList.add('zieht'); }
      if (bewegt) grid.scrollLeft = startLinks - dx;
    });
    const loslassen = () => {
      if (!zieht) return;
      zieht = false;
      if (!bewegt) return;
      const s = schritt();
      grid.scrollTo({ left: Math.min(ende(), Math.round(grid.scrollLeft / s) * s), behavior: ruhig ? 'auto' : 'smooth' });
      setTimeout(() => grid.classList.remove('zieht'), 450);
    };
    window.addEventListener('pointerup', loslassen);
    window.addEventListener('pointercancel', loslassen);

    pruefen();
  }

  function start() {
    einblenden();
    ablaufFrueher();
    fortschritt();
    kollektionSlider();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
