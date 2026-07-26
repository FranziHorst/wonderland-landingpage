/* ============================================================
   Studio Wonderland — Scroll-Engine & Interaktionen
   ============================================================ */

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (window.lucide) lucide.createIcons();

/* ------------------------------------------------------------
   Preloader — der Fall beginnt
   ------------------------------------------------------------ */
const preloader = document.getElementById('preloader');
const preloaderLottie = document.getElementById('preloaderLottie');
document.body.classList.add('loading');

function endPreloader() {
  preloader.classList.add('done');
  document.body.classList.remove('loading');
  setTimeout(() => preloader.classList.add('hidden'), 1100);
  document.querySelector('.chapter-marker').classList.add('show');
  document.querySelector('.rabbit-track').classList.add('show');
  onScroll();
}

if (reduceMotion) {
  endPreloader();
} else {
  if (window.lottie && preloaderLottie) {
    const runAnim = lottie.loadAnimation({
      container: preloaderLottie,
      renderer: 'svg',
      loop: true,
      autoplay: true,
      path: 'Davsan.json',
    });
    // Quelldatei läuft sehr knapp bemessen — auf halbes Tempo drosseln
    runAnim.setSpeed(0.5);
  }
  setTimeout(endPreloader, 1700);
}

/* ------------------------------------------------------------
   Tunnel & Drift-Objekte für die Fall-Szene aufbauen
   ------------------------------------------------------------ */
const RINGS = 14;
const tunnel = document.getElementById('tunnel');
if (tunnel) {
  for (let i = 0; i < RINGS; i++) {
    const ring = document.createElement('span');
    ring.className = 'tunnel-ring';
    tunnel.appendChild(ring);
  }
}
const rings = tunnel ? [...tunnel.children] : [];
const driftItems = [...document.querySelectorAll('.drift-item')];

/* ------------------------------------------------------------
   Scroll-Engine: Fortschritt je Szene → CSS-Variable + Beats
   ------------------------------------------------------------ */
const scenes = [...document.querySelectorAll('[data-scene]')];
const chapters = [...document.querySelectorAll('[data-chapter]')];
const chapterNum = document.getElementById('chapterNum');
const chapterName = document.getElementById('chapterName');
const header = document.getElementById('siteHeader');
const topBtn = document.getElementById('topBtn');
const rabbitRunner = document.getElementById('rabbitRunner');
const rabbitFill = document.getElementById('rabbitFill');
const doors = [...document.querySelectorAll('.door')];
const playCards = [...document.querySelectorAll('.play-card')];
const teaPieces = [...document.querySelectorAll('.tea-piece')];
const teaTable = document.querySelector('.tea-table-g');
const teaSvg = document.querySelector('.tea-svg');
const stackBack = document.querySelector('.stack-back');
const stackFront = document.querySelector('.stack-front');

/** --header-h wird sonst leicht falsch (Font-Size-Änderungen, Zeilenumbrüche
    im Menü …) — die reale Höhe messen statt einen Wert zu raten, damit die
    Parallax-Ebenen bündig andocken statt eine Lücke zu lassen. */
function syncHeaderHeight() {
  document.documentElement.style.setProperty('--header-h', header.offsetHeight + 'px');
}
syncHeaderHeight();
window.addEventListener('resize', syncHeaderHeight);

/** "Über mich" und "Kontakt" nutzten beide dieselbe angenommene
    Mindesthöhe (100svh - Header) — sobald der Inhalt einer Seite (z. B.
    das lange About-Foto+Text) darüber hinauswächst, deckt die andere,
    kürzer gebliebene Ebene sie beim Andocken nicht mehr vollständig ab.
    Beide auf die tatsächlich größere der beiden Höhen zwingen. */
function syncStackHeight() {
  if (!stackBack || !stackFront) return;
  document.documentElement.style.removeProperty('--stack-h');
  // offsetHeight statt getBoundingClientRect(): .stack-back läuft während
  // des Andockens durch eine scale()-Transform, die die Rect-Maße verzerrt,
  // offsetHeight bleibt unabhängig davon die echte Layout-Höhe
  const h = Math.max(stackBack.offsetHeight, stackFront.offsetHeight);
  document.documentElement.style.setProperty('--stack-h', h + 'px');
}
syncStackHeight();
window.addEventListener('resize', syncStackHeight);
// Web-Font lädt evtl. erst nach der ersten Messung — Zeilenumbrüche
// könnten sich dadurch minimal verschieben, einmal nachsynchronisieren
document.fonts?.ready?.then(syncStackHeight);

/** Auf schmalen Screens wird ein Ausschnitt der Tafel gezeigt statt alles
    zu schrumpfen — der Tisch läuft dann aus dem Bild heraus. */
function fitTeaTable() {
  if (!teaSvg) return;
  const w = window.innerWidth;
  if (w >= 900) {
    // 1:1 zur Fensterbreite (wie vorher fest bei 1000px) — Icons bleiben
    // dadurch exakt gleich groß, nur Tuch/Kante reichen weiter raus.
    // Mitte liegt auf der echten Icon-Gruppenmitte (x=550, Icons bei
    // 245–855), nicht auf der alten, leicht versetzten Tuch-Mitte
    // (x=500) — sonst wirken die Icons nicht zentriert. Tuch-Pfad
    // deckt von dort aus ±1210 ab, das ist die sichere Grenze.
    const center = 550;
    const half = Math.min(w, 2420) / 2;
    teaSvg.setAttribute('viewBox', `${(center - half).toFixed(1)} 0 ${(half * 2).toFixed(1)} 300`);
    return;
  }
  // Ausschnitt-Grenzen liegen bewusst in den Lücken zwischen den Icons
  // (Icons stehen bei x=245..785, je 70 breit) — sonst wird eins mitten
  // durchgeschnitten statt sauber am Rand zu enden.
  const box = w >= 620 ? '220 0 660 300'   // alle 7 Icons, mittig gerahmt
            : '325 0 360 300';             // Icons 2–5, sauber beschnitten
  teaSvg.setAttribute('viewBox', box);
}
fitTeaTable();
window.addEventListener('resize', fitTeaTable);

let currentChapter = '';

function sceneProgress(scene) {
  const r = scene.getBoundingClientRect();
  const total = r.height - window.innerHeight;
  return total > 0 ? clamp(-r.top / total, 0, 1) : 0;
}

/** Aktiviert den Beat, dessen Zeitfenster p enthält. */
function driveBeats(container, p) {
  const beats = [...container.querySelectorAll('[data-beat]')];
  if (!beats.length) return -1;
  // Ränder ruhig halten: Beats laufen zwischen 8% und 92% der Szene
  const inner = clamp((p - 0.08) / 0.84, 0, 0.9999);
  const active = Math.floor(inner * beats.length);
  beats.forEach((b, i) => b.classList.toggle('on', i === active));
  return active;
}

function drawFall(p) {
  // Endloser Tunnel: jeder Ring wandert mit eigenem Tiefen-Offset nach vorn
  const speed = 2.6;
  rings.forEach((ring, i) => {
    const depth = ((p * speed) + i / RINGS) % 1;
    const scale = 0.06 + Math.pow(depth, 2.4) * 4.2;
    const opacity = depth < 0.12 ? depth / 0.12 : depth > 0.82 ? (1 - depth) / 0.18 : 1;
    ring.style.transform = `scale(${scale.toFixed(3)}) rotate(${(depth * 40).toFixed(2)}deg)`;
    ring.style.opacity = (opacity * 0.9).toFixed(3);
  });

  driftItems.forEach((item, i) => {
    const depth = ((p * speed * 0.8) + i / driftItems.length) % 1;
    const angle = (i / driftItems.length) * Math.PI * 2 + depth * 0.8;
    const radius = Math.pow(depth, 2.2) * 62; // in vmin
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    const scale = 0.3 + Math.pow(depth, 2) * 2.4;
    const opacity = depth < 0.15 ? depth / 0.15 : depth > 0.8 ? (1 - depth) / 0.2 : 1;
    item.style.transform =
      `translate(calc(-50% + ${x.toFixed(2)}vmin), calc(-50% + ${y.toFixed(2)}vmin)) scale(${scale.toFixed(3)}) rotate(${(depth * 180).toFixed(1)}deg)`;
    item.style.opacity = (opacity * 0.75).toFixed(3);
  });
}

function drawDeck(p) {
  // Karten liegen gestapelt und fächern sich beim Scrollen auf
  const spread = clamp((p - 0.12) / 0.45, 0, 1);
  const eased = 1 - Math.pow(1 - spread, 3);

  if (window.innerWidth <= 520) {
    // Schmale Screens: die angepinnte, auf eine Viewport-Höhe geklemmte
    // Ansicht hängt zu sehr von Safaris variabler Toolbar-Höhe ab (dort
    // wurde zeitweise die unterste Karte abgeschnitten). Statt Karten an
    // die verfügbare Höhe anzupassen, geben wir das Pinning hier auf —
    // die Karten laufen als normaler Block im Fluss durch (siehe CSS
    // @media max-width:520px), Positionierung/Rotation kommt von dort.
    return;
  }

  // Fächerbreite folgt dem Viewport, damit die Randkarten nie herauslaufen
  const gap = clamp(window.innerWidth * 0.28, 92, 285);

  playCards.forEach((card) => {
    const j = Number(card.style.getPropertyValue('--j'));
    const x = j * gap * eased;
    const rot = j * 7 * eased;
    const lift = Math.abs(j) * 14 * eased;
    const rise = (1 - eased) * 30;
    card.style.transform =
      `translate(calc(-50% + ${x.toFixed(1)}px), calc(-50% + ${(lift + rise).toFixed(1)}px)) rotate(${rot.toFixed(2)}deg)`;
    card.style.zIndex = String(10 - Math.abs(j));
  });
}

/** Das Geschirr hebt beim Verlassen des Heros von der Tafel ab und trudelt davon.
    Werte sind SVG-Nutzereinheiten (viewBox 1000 × 300). */
function drawTea() {
  if (!teaPieces.length) return;
  const p = clamp(window.scrollY / (window.innerHeight * 0.85), 0, 1);
  const eased = Math.pow(p, 1.4);
  teaPieces.forEach((piece, i) => {
    const speed = 0.75 + ((i * 7) % 5) * 0.3;
    const dir = i % 2 ? 1 : -1;
    const y = -eased * 340 * speed;
    const x = dir * eased * 60 * (0.4 + ((i * 3) % 4) * 0.3);
    const rot = dir * eased * 190 * speed;
    piece.style.transform =
      `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${rot.toFixed(1)}deg)`;
    piece.style.opacity = clamp(1 - eased * 1.15, 0, 1).toFixed(3);
  });
  teaTable.style.opacity = clamp(1 - eased * 1.4, 0, 1).toFixed(3);
}

/** „Über mich" tritt in die Tiefe zurück, während Kontakt darüber schiebt.
    Fortschritt: Oberkante von Kontakt wandert vom unteren Rand nach oben. */
function drawStack() {
  if (!stackBack || !stackFront) return;
  // Ziel ist die Unterkante der Navigation, nicht der Viewport-Rand —
  // dort kommt die Ebene zum Stehen
  const headerH = parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue('--header-h')
  ) || 0;
  const top = stackFront.getBoundingClientRect().top;
  const travel = window.innerHeight - headerH;
  const p = clamp(1 - (top - headerH) / travel, 0, 1);
  const eased = p * p * (3 - 2 * p);
  stackBack.style.setProperty('--back-scale', (1 - eased * 0.07).toFixed(4));
  stackBack.style.setProperty('--back-fade', (1 - eased * 0.55).toFixed(4));
  // Rundung erst auf den letzten 25 % auslaufen lassen: während des
  // Schiebens bleibt die Kante rund, beim Andocken wird sie bündig
  const r = 30 * clamp((1 - p) / 0.25, 0, 1);
  stackFront.style.setProperty('--front-radius', r.toFixed(1) + 'px');
}

function drawDoors(p) {
  const active = driveBeats(document.querySelector('.doors-copy'), p);
  doors.forEach((door, i) => door.classList.toggle('on', i === active));
}

function onScroll() {
  const doc = document.documentElement;
  const max = doc.scrollHeight - window.innerHeight;
  const global = max > 0 ? window.scrollY / max : 0;

  // Kaninchen am rechten Rand
  if (rabbitRunner) {
    const top = window.innerHeight * 0.12;
    const bottom = window.innerHeight * 0.88 - 30;
    rabbitRunner.style.top = top + global * (bottom - top) + 'px';
    rabbitFill.style.height = (global * 100).toFixed(2) + '%';
  }

  header.classList.toggle('scrolled', window.scrollY > 24);
  topBtn.classList.toggle('show', window.scrollY > window.innerHeight * 0.9);

  // Szenen
  if (!reduceMotion) {
    drawTea();
    drawStack();
    scenes.forEach((scene) => {
      const p = sceneProgress(scene);
      scene.style.setProperty('--p', p.toFixed(4));
      if (scene.classList.contains('scene-fall')) {
        drawFall(p);
        driveBeats(scene.querySelector('.scene-copy'), p);
      } else if (scene.classList.contains('scene-deck')) {
        drawDeck(p);
      } else if (scene.classList.contains('scene-doors')) {
        drawDoors(p);
      }
    });
  }

  // Kapitelmarke: das Kapitel, dessen Bereich die Bildschirmmitte schneidet.
  // Rückwärts, damit bei überlagerten Sektionen (Kontakt über Über mich)
  // die vordere gewinnt statt der angepinnten dahinter.
  const mid = window.innerHeight / 2;
  for (let i = chapters.length - 1; i >= 0; i--) {
    const ch = chapters[i];
    const r = ch.getBoundingClientRect();
    if (r.top <= mid && r.bottom >= mid) {
      const num = ch.dataset.chapter;
      if (num !== currentChapter) {
        currentChapter = num;
        chapterNum.textContent = num;
        chapterName.textContent = ch.dataset.chapterName;
      }
      break;
    }
  }
}

let ticking = false;
window.addEventListener('scroll', () => {
  if (!ticking) {
    ticking = true;
    requestAnimationFrame(() => { onScroll(); ticking = false; });
  }
}, { passive: true });
window.addEventListener('resize', onScroll);
onScroll();

/* ------------------------------------------------------------
   Reveal on scroll
   ------------------------------------------------------------ */
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  });
}, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

/* ------------------------------------------------------------
   Projekt-Overlay: die aufgedeckte Karte
   Hover/Fokus zeigt weiter die kurze Kartenrückseite als Vorschau,
   Klick öffnet die volle Fallstudie mit den Inhalten von studiowonderland.de.
   ------------------------------------------------------------ */
const PROJECTS = {
  volkswagen: {
    suit: 'spade', red: false,
    client: 'Volkswagen',
    title: 'E-Mobility Webtools',
    timeline: '8 Wochen',
    role: 'UX/UI Design & Research',
    lead: 'Eine Toolbox aus drei Web-Rechnern, die Kaufinteressent:innen die Angst vor der Elektromobilität nimmt — Reichweite, Ladezeit und Kosten auf einen Blick.',
    challenge: '„Wie weit komme ich wirklich?" und „Wie lange muss ich laden?" sind die zwei Fragen, die jede E-Auto-Kaufentscheidung blockieren. Technische Angaben zu Batteriekapazität und Ladekurven sind für Laien kaum greifbar.',
    approach: 'Aus Wettbewerbsanalyse und Stakeholder-Workshops entstanden drei Simulatoren für Reichweite, Ladezeit und Kosten. High-Fidelity-Wireframes wurden mit einem Marktforschungsinstitut nutzergetestet, die Diagramme so lange vereinfacht, bis sie auf den ersten Blick verständlich waren.',
    quote: 'Gute UX bei technischen Produkten zeigt nur die entscheidungsrelevanten Daten — nicht alle verfügbaren.',
    result: 'Drei nutzergetestete Tools, die aus Skepsis eine konkrete Kaufentscheidung machen — vom Rechenrätsel zum vertrauenswürdigen Wegweiser.',
    tags: ['UX Research', 'Interface Design', 'Usability Testing'],
  },
  datahub: {
    suit: 'heart', red: true,
    client: 'DataHub Europe · Deutsche Bahn & schwarz digits',
    title: 'Interaktive Web Experience',
    timeline: '6 Wochen',
    role: 'UX/UI Design & Research',
    lead: 'Eine interaktive Messe-Experience für den Digital-Gipfel 2024 — eröffnet von Bundeskanzler Scholz sowie den Minister:innen Wissing und Habeck.',
    challenge: 'Hochrangige Entscheider:innen und Messebesucher:innen mit einem komplexen technischen Thema erreichen — in wenigen Minuten und ohne Fachwissen vorauszusetzen.',
    approach: 'Enge Abstimmung mit Deutsche Bahn und schwarz digits definierte Kernbotschaften und Use Cases. Prototypen wurden unter Zeitdruck getestet und live unter Messebedingungen simuliert — gegliedert in drei Ebenen: Einführungsvideo, interaktive NFC-Use-Cases (AuditGPT, RiskGPT) und vertiefende Erklärvideos.',
    quote: 'Bei Präsentationen vor politischen Entscheider:innen darf nichts dem Zufall überlassen werden — jede Interaktion muss auf Anhieb funktionieren.',
    result: 'Eine geschichtete Reise, die Besucher:innen selbst entscheiden lässt, wie tief sie einsteigen — Storytelling trifft auf handfeste Anwendungsfälle.',
    tags: ['Interactive Experience', 'Rapid Prototyping', 'Content-Strategie'],
  },
  ihk: {
    suit: 'club', red: false,
    client: 'IHK Berlin',
    title: 'Zukunftsbild Berlin 2035',
    timeline: '4 Wochen · 2023',
    role: 'UX/UI Design & Research',
    lead: 'Eine barrierefreie Storytelling-Website für den Ausschuss „Nachhaltige Metropole" — Vision für Berlins Entwicklung bis 2035.',
    challenge: 'Eine inhaltsstarke Website von Grund auf so gestalten, dass sie WCAG 2.1 AA erfüllt — gleichberechtigter Zugang für alle Bürger:innen, inklusive Menschen mit Behinderung.',
    approach: 'In direkten Lernsessions mit blinden Nutzer:innen wurden Screenreader, Tastaturnavigation und Braillezeilen erlebbar. Barrierefreiheit floss von Anfang an ins Fundament des Designs statt nachträglich aufgesetzt zu werden — laufend mit Screenreadern gegengetestet, inklusive Leitfaden fürs Redaktionsteam.',
    quote: 'Barrierefreiheit ist keine Feature-Checkliste, sondern eine Design-Philosophie.',
    result: 'Eine vollständig WCAG-2.1-AA-konforme Website mit semantischem Fundament, präzisen ARIA-Labels, kompletter Tastaturbedienung und flexibler Typografie.',
    tags: ['Barrierefreiheit', 'Accessibility Testing', 'Content Design'],
  },
};

const overlay = document.getElementById('projectOverlay');
const overlayPanel = overlay?.querySelector('.project-overlay-panel');
const ovSuit = document.getElementById('ovSuit');
const ovClient = document.getElementById('ovClient');
const ovTitle = document.getElementById('ovTitle');
const ovTimeline = document.getElementById('ovTimeline');
const ovRole = document.getElementById('ovRole');
const ovLead = document.getElementById('ovLead');
const ovChallenge = document.getElementById('ovChallenge');
const ovApproach = document.getElementById('ovApproach');
const ovQuote = document.getElementById('ovQuote');
const ovResult = document.getElementById('ovResult');
const ovTags = document.getElementById('ovTags');
let overlayTrigger = null;

function renderProject(key) {
  const p = PROJECTS[key];
  if (!p || !overlay) return;
  // Bleibt bewusst neutral (ink-mute) für alle drei — die Farbe steckt
  // schon in der fliegenden Karte, hier soll sie nicht noch mal wechseln.
  ovSuit.innerHTML = `<i data-lucide="${p.suit}"></i>`;
  ovClient.textContent = p.client;
  ovTitle.textContent = p.title;
  ovTimeline.textContent = p.timeline;
  ovRole.textContent = p.role;
  ovLead.textContent = p.lead;
  ovChallenge.textContent = p.challenge;
  ovApproach.textContent = p.approach;
  ovQuote.textContent = '„' + p.quote + '"';
  ovResult.textContent = p.result;
  ovTags.innerHTML = p.tags.map((t) => `<li>${t}</li>`).join('');
  if (window.lucide) lucide.createIcons();
}

/* --- Die Karte fliegt aus dem Deck an den Slot neben dem Overlay (FLIP) --- */
const ovSlot = document.getElementById('ovSlot');
let flyingCard = null;
let flyStart = null;

/** Die Scroll-Engine setzt ein Inline-Transform mit Rotation — die übernehmen
    wir als Startwert, damit die Karte nicht sichtbar springt. */
function readRotation(el) {
  // Desktop dreht per inline transform (Scroll-Engine), Mobile per
  // eigenständiger CSS-"rotate"-Property (siehe @media max-width:520px) —
  // beide Fälle abdecken, sonst startet der Kartenklon beim Losfliegen
  // sichtbar ungedreht und "springt".
  const cssRotate = getComputedStyle(el).rotate;
  if (cssRotate && cssRotate !== 'none') {
    const m = /(-?[\d.]+)deg/.exec(cssRotate);
    if (m) return parseFloat(m[1]);
  }
  const m2 = /rotate\(([-\d.]+)deg\)/.exec(el.style.transform || '');
  return m2 ? parseFloat(m2[1]) : 0;
}

function cardGeometry(card) {
  const r = card.getBoundingClientRect();
  return {
    // Mittelpunkt der (ggf. rotierten) Karte — die Bounding-Box ist bei
    // Rotation größer als die Karte, ihr Zentrum stimmt aber
    cx: r.left + r.width / 2,
    cy: r.top + r.height / 2,
    w: card.offsetWidth,
    h: card.offsetHeight,
    rot: readRotation(card),
  };
}

function launchCard(card) {
  if (reduceMotion || !ovSlot) return;
  const g = cardGeometry(card);
  flyStart = g;

  const clone = card.cloneNode(true);
  clone.classList.add('flying-card');
  clone.setAttribute('aria-hidden', 'true');
  clone.setAttribute('tabindex', '-1');
  clone.style.cssText =
    `left:${g.cx - g.w / 2}px; top:${g.cy - g.h / 2}px; width:${g.w}px; height:${g.h}px;` +
    `transform: rotate(${g.rot}deg);`;
  document.body.appendChild(clone);
  flyingCard = clone;
  card.style.visibility = 'hidden';

  // Ziel erst messen, wenn das Overlay sichtbar ist und der Slot Platz hat
  requestAnimationFrame(() => requestAnimationFrame(aimCard));
}

/** Setzt die fliegende Karte auf den Slot — auch nach Resize, da der Slot
    dann an anderer Stelle und in anderer Größe sitzt. */
function aimCard() {
  if (!flyingCard || !flyStart || !ovSlot) return;
  const g = flyStart;
  const s = ovSlot.getBoundingClientRect();
  const scale = s.width / g.w;
  const dx = (s.left + s.width / 2) - g.cx;
  const dy = (s.top + s.height / 2) - g.cy;
  flyingCard.style.transform = `translate(${dx}px, ${dy}px) scale(${scale}) rotate(0deg)`;
}
window.addEventListener('resize', aimCard);

function returnCard(onDone) {
  if (!flyingCard || !flyStart) { onDone?.(); return; }
  const clone = flyingCard;
  const card = overlayTrigger;
  flyingCard = null;
  clone.style.transform = `rotate(${flyStart.rot}deg)`;
  let finished = false;
  const done = () => {
    if (finished) return;
    finished = true;
    clone.remove();
    // Erst sichtbar machen, dann fokussieren — ein unsichtbares Element
    // nimmt keinen Fokus an
    if (card) card.style.visibility = '';
    onDone?.();
  };
  clone.addEventListener('transitionend', done, { once: true });
  // Falls die Transition nicht feuert (Tab im Hintergrund o. ä.)
  setTimeout(done, 800);
}

function openProject(key, trigger) {
  if (!PROJECTS[key] || !overlay) return;
  renderProject(key);
  overlayTrigger = trigger || null;
  overlay.classList.add('show');
  overlay.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');
  overlayPanel.scrollTop = 0;
  overlayPanel.focus();
  if (trigger) launchCard(trigger);
  document.addEventListener('keydown', onOverlayKeydown);
}

function closeProject() {
  if (!overlay || !overlay.classList.contains('show')) return;
  overlay.classList.remove('show');
  overlay.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('modal-open');
  document.removeEventListener('keydown', onOverlayKeydown);
  const trigger = overlayTrigger;
  returnCard(() => trigger?.focus());
  if (reduceMotion) trigger?.focus();
}

function onOverlayKeydown(ev) {
  if (ev.key === 'Escape') { closeProject(); return; }
  // Fokus innerhalb des Dialogs halten, solange er offen ist
  if (ev.key === 'Tab') {
    const focusable = overlayPanel.querySelectorAll('button, a[href]');
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
    else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
  }
}

// Ohne Maus/Hover gibt es keine Vorschau der Rückseite vor dem Klick —
// erster Tap dreht die Karte nur um (zeigt "Mehr Details"), erst ein
// zweiter Tap auf dieselbe Karte öffnet das Overlay. Auf Geräten mit
// echtem Hover (Desktop) hat man die Rückseite schon vor dem Klick
// gesehen, da öffnet der erste Klick direkt.
const canHover = matchMedia('(hover: hover) and (pointer: fine)').matches;
let flippedCard = null;

playCards.forEach((card) => {
  card.addEventListener('click', () => {
    if (canHover) {
      openProject(card.dataset.project, card);
      return;
    }
    if (flippedCard === card) {
      flippedCard.classList.remove('is-flipped');
      flippedCard = null;
      openProject(card.dataset.project, card);
      return;
    }
    if (flippedCard) flippedCard.classList.remove('is-flipped');
    card.classList.add('is-flipped');
    flippedCard = card;
  });
});
overlay?.querySelectorAll('[data-overlay-close]').forEach((el) => {
  el.addEventListener('click', closeProject);
});

/* ------------------------------------------------------------
   Mobile Navigation
   ------------------------------------------------------------ */
const burger = document.getElementById('navBurger');
burger.addEventListener('click', () => {
  const open = header.classList.toggle('menu-open');
  burger.setAttribute('aria-expanded', String(open));
  burger.setAttribute('aria-label', open ? 'Menü schließen' : 'Menü öffnen');
});
document.querySelectorAll('.nav-links a').forEach((link) => {
  link.addEventListener('click', () => {
    header.classList.remove('menu-open');
    burger.setAttribute('aria-expanded', 'false');
  });
});

topBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

/* ------------------------------------------------------------
   Easter Egg: „alice" tippen lässt Karten regnen
   ------------------------------------------------------------ */
let typed = '';
window.addEventListener('keydown', (ev) => {
  if (ev.target.matches('input, textarea')) return;
  typed = (typed + ev.key.toLowerCase()).slice(-5);
  if (typed === 'alice') cardRain();
});

function cardRain() {
  const suits = ['♠', '♥', '♦', '♣'];
  const colors = ['#ede9e1', '#d4505e', '#a394dd', '#5ad7c3'];
  for (let i = 0; i < 36; i++) {
    const s = document.createElement('span');
    s.textContent = suits[i % 4];
    const fall = 2.5 + Math.random() * 2;
    s.style.cssText = `
      position: fixed; z-index: 99; pointer-events: none;
      left: ${Math.random() * 100}vw; top: -5vh;
      font-size: ${14 + Math.random() * 22}px; color: ${colors[i % 4]};
      transition: transform ${fall}s ease-in, opacity .5s ease ${fall}s;
    `;
    document.body.appendChild(s);
    requestAnimationFrame(() => {
      s.style.transform = `translateY(115vh) rotate(${(Math.random() - 0.5) * 540}deg)`;
      s.style.opacity = '0';
    });
    setTimeout(() => s.remove(), (fall + 1) * 1000);
  }
}
