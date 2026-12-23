/* =====================================================================
   J.A.R.V.I.S. LIVE COCKPIT · motor (sin voz, sin Python)
   - Núcleo tipo reactor (SVG) con órbita giratoria de enlaces
   - Carrusel orbital de enlaces (← / → / clic en índice)
   - Reloj circular + calendario del mes
   - Barra de órdenes en español con sugerencias (Ctrl+K)
   - Carpeta de enlaces: Enlaces.txt + Enlaces.csv (Excel) siempre al día
   - Informe del sistema, pantalla completa, dock inferior
   - Notas, Correos, Álbum, Calculadora y Respaldo JSON (modal APPS)
   ===================================================================== */
(function () {
  const $ = id => document.getElementById(id);
  const startMs = Date.now();
  const MESES = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];
  const DIAS = ["DOMINGO", "LUNES", "MARTES", "MIÉRCOLES", "JUEVES", "VIERNES", "SÁBADO"];
  const INI_DIA = ["D", "L", "M", "X", "J", "V", "S"];

  const KEYS = {
    tema: "jv_tema_v1",
    items: "jv_items_v1",
    notas: "jv_notas_v1",
    correos: "jv_correos_v1"
  };
  const ARCH_TXT = "Enlaces.txt";
  const ARCH_CSV = "Enlaces.csv";

  function loadJSON(k, fb) {
    try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : fb; } catch { return fb; }
  }
  function saveJSON(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch { toast("Memoria del navegador llena: quita algunos logos"); }
  }
  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function ini(s) {
    return (s || "?").trim().split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase();
  }
  const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  let toastTimer = null;
  function toast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add("hidden"), 2600);
  }

  function accentHex() {
    return document.documentElement.dataset.tema === "rojo" ? "#ff3838" : "#00d8ff";
  }

  /* ---------- IndexedDB: recordar la carpeta de enlaces ---------- */
  function idb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open("jarvis-live", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("kv");
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function kvGet(k) {
    try {
      const db = await idb();
      return await new Promise(res => {
        const q = db.transaction("kv").objectStore("kv").get(k);
        q.onsuccess = () => res(q.result);
        q.onerror = () => res(undefined);
      });
    } catch { return undefined; }
  }
  async function kvSet(k, v) {
    try {
      const db = await idb();
      await new Promise((res, rej) => {
        const tx = db.transaction("kv", "readwrite");
        tx.objectStore("kv").put(v, k);
        tx.oncomplete = res; tx.onerror = () => rej(tx.error);
      });
    } catch {}
  }

  /* ---------- Tema AZUL / ROJO ---------- */
  function setTema(tema) {
    const t = tema === "rojo" ? "rojo" : "azul";
    document.documentElement.dataset.tema = t;
    $("temaAzul")?.classList.toggle("active", t === "azul");
    $("temaRojo")?.classList.toggle("active", t === "rojo");
    localStorage.setItem(KEYS.tema, t);
  }
  const alternarTema = () => setTema(document.documentElement.dataset.tema === "azul" ? "rojo" : "azul");

  /* ---------- Calendario del mes ---------- */
  function iniciarDias() {
    const now = new Date();
    const y = now.getFullYear(), m = now.getMonth(), hoy = now.getDate();
    const total = new Date(y, m + 1, 0).getDate();
    let html = `<span class="mes">${MESES[m]}</span>`;
    for (let d = 1; d <= total; d++) {
      const wd = new Date(y, m, d).getDay();
      const cls = ["d"];
      if (d === hoy) cls.push("hoy");
      if (wd === 0 || wd === 6) cls.push("fin");
      html += `<span class="${cls.join(" ")}"><small>${INI_DIA[wd]}</small>${String(d).padStart(2, "0")}</span>`;
    }
    $("dayStrip").innerHTML = html;
    iniciarDias._dia = hoy;
  }

  /* ---------- Reloj circular + indicadores ---------- */
  const DIAL_C = 2 * Math.PI * 70;
  function iniciarDial() {
    const g = $("dialTicks");
    const ns = "http://www.w3.org/2000/svg";
    for (let i = 0; i < 60; i++) {
      const l = document.createElementNS(ns, "line");
      const big = i % 5 === 0;
      const a = (i / 60) * Math.PI * 2;
      const r1 = big ? 60 : 63, r2 = 66;
      l.setAttribute("x1", 80 + Math.cos(a) * r1); l.setAttribute("y1", 80 + Math.sin(a) * r1);
      l.setAttribute("x2", 80 + Math.cos(a) * r2); l.setAttribute("y2", 80 + Math.sin(a) * r2);
      if (big) l.setAttribute("class", "big");
      g.appendChild(l);
    }
    $("dialSec").style.strokeDasharray = String(DIAL_C);
    try { $("dialZona").textContent = (Intl.DateTimeFormat().resolvedOptions().timeZone || "HORA LOCAL").split("/").pop().replace(/_/g, " ").toUpperCase(); } catch {}
  }

  let batPct = 100, batCharging = true;
  if (typeof navigator.getBattery === "function") {
    navigator.getBattery().then(b => {
      const upd = () => { batPct = Math.round(b.level * 100); batCharging = b.charging; };
      upd();
      b.addEventListener("levelchange", upd);
      b.addEventListener("chargingchange", upd);
    }).catch(() => {});
  }

  function sesionTxt() {
    const sec = Math.floor((Date.now() - startMs) / 1000);
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return h ? `${h}h ${m}m` : `${m}m ${s}s`;
  }

  function tick() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const ss = now.getSeconds();
    $("clockMain").textContent = `${hh}:${mm}`;
    $("clockSec").textContent = String(ss).padStart(2, "0");
    $("clockDia").textContent = DIAS[now.getDay()];
    $("clockDate").textContent = `${now.getDate()} DE ${MESES[now.getMonth()]} · ${now.getFullYear()}`;
    const dial = $("dialSec");
    // Al volver a 0 se reinicia sin animar hacia atrás
    if (ss === 0) { dial.style.transition = "none"; dial.style.strokeDashoffset = String(DIAL_C); void dial.offsetWidth; dial.style.transition = ""; }
    else dial.style.strokeDashoffset = String(DIAL_C * (1 - ss / 60));
    if (now.getDate() !== iniciarDias._dia) iniciarDias();

    const st = sesionTxt();
    $("statSession").textContent = st;
    $("topSesion").textContent = `SESIÓN ${st} · MODO LOCAL`;
    $("statEstado").textContent = navigator.onLine ? "EN LÍNEA" : "SIN RED";
    if (performance && performance.memory && performance.memory.usedJSHeapSize) {
      $("statMem").textContent = `${Math.round(performance.memory.usedJSHeapSize / 1048576)} MB`;
    }

    const totalN = notas.length || 0;
    const hechasN = notas.filter(n => n.done).length;
    const pctN = totalN ? Math.round((hechasN / totalN) * 100) : 0;
    $("gNotasVal").textContent = `${hechasN}/${totalN}`;
    $("gNotasBar").style.width = pctN + "%";
    $("gAccVal").textContent = String(items.length);
    $("gAccBar").style.width = Math.min(100, (items.length / 16) * 100) + "%";
    $("gBatVal").textContent = `${batPct}%${batCharging ? " ⚡" : ""}`;
    $("gBatBar").style.width = batPct + "%";
  }

  /* ---------- Datos de Accesos (Carrusel Orbital) ---------- */
  const DEFAULT_ITEMS = [
    { nombre: "YouTube", tipo: "WEB", url: "https://www.youtube.com" },
    { nombre: "Gmail", tipo: "WEB", url: "https://mail.google.com" },
    { nombre: "GitHub", tipo: "WEB", url: "https://github.com" },
    { nombre: "ChatGPT", tipo: "WEB", url: "https://chatgpt.com" },
    { nombre: "Google", tipo: "WEB", url: "https://www.google.com" },
    { nombre: "LinkedIn", tipo: "WEB", url: "https://www.linkedin.com" },
    { nombre: "Calculadora", tipo: "APP", url: "#calc" },
    { nombre: "Notas", tipo: "APP", url: "#notas" }
  ];
  // Lista propia del Organizador (06) y de los Accesos destacados (05)
  const DEFAULT_ORGANIZADOR = [
    { nombre: "Outlook", tipo: "WEB", url: "https://outlook.office.com" },
    { nombre: "Teams", tipo: "WEB", url: "https://teams.microsoft.com" },
    { nombre: "OneDrive", tipo: "WEB", url: "https://onedrive.live.com" },
    { nombre: "SharePoint", tipo: "WEB", url: "https://www.office.com/launch/sharepoint" },
    { nombre: "Excel", tipo: "WEB", url: "https://www.office.com/launch/excel" },
    { nombre: "Drive", tipo: "WEB", url: "https://drive.google.com" },
    { nombre: "WhatsApp", tipo: "WEB", url: "https://web.whatsapp.com" },
    { nombre: "Maps", tipo: "WEB", url: "https://maps.google.com" },
    { nombre: "Traductor", tipo: "WEB", url: "https://translate.google.com" },
    { nombre: "Calendario", tipo: "WEB", url: "https://calendar.google.com" }
  ].map(it => ({ ...it, lugar: "organizador" }));
  const DEFAULT_DESTACADOS = [
    { nombre: "Microsoft 365", tipo: "WEB", url: "https://www.office.com" },
    { nombre: "Clima", tipo: "WEB", url: "https://www.google.com/search?q=clima" }
  ].map(it => ({ ...it, lugar: "destacado" }));
  const LUGARES = ["orbita", "organizador", "destacado"];
  const NOMBRE_LUGAR = { orbita: "Órbita", organizador: "Organizador", destacado: "Destacado" };
  const MAX_DEST = 4, POR_PAG = 9;

  let items = loadJSON(KEYS.items, DEFAULT_ITEMS).map(it => ({ ...it, lugar: LUGARES.includes(it.lugar) ? it.lugar : "orbita" }));
  // Primera vez con esta versión: se agregan los enlaces de ejemplo del organizador y destacados
  if (!localStorage.getItem("jv_org_v1")) {
    if (!items.some(it => it.lugar === "organizador")) items.push(...DEFAULT_ORGANIZADOR);
    if (!items.some(it => it.lugar === "destacado")) items.push(...DEFAULT_DESTACADOS);
    localStorage.setItem("jv_org_v1", "1");
    saveJSON(KEYS.items, items);
  }
  let activeIdx = 0;
  const lista = lugar => items.filter(it => it.lugar === lugar);
  const orbita = () => lista("orbita");

  /* Guardado único de enlaces: navegador + carpeta (txt/csv) */
  function saveItems() {
    saveJSON(KEYS.items, items);
    programarArchivos();
  }

  /* Icono: logo propio > icono oficial del sitio (favicon) > iniciales */
  function hostDe(url) {
    try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? u.hostname : ""; } catch { return ""; }
  }
  function discHTML(it) {
    if (it.logo) return `<img src="${esc(it.logo)}" alt="">`;
    const h = hostDe(it.url);
    if (h) return `<img class="fav-auto" src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(h)}&sz=64" data-ini="${esc(ini(it.nombre))}" alt="">`;
    return `<span class="ico-ini">${esc(ini(it.nombre))}</span>`;
  }
  // Sin internet o sin icono: se cambian por las iniciales
  document.addEventListener("error", e => {
    const img = e.target;
    if (img instanceof HTMLImageElement && img.classList.contains("fav-auto")) {
      const s = document.createElement("span");
      s.className = "ico-ini"; s.textContent = img.dataset.ini || "?";
      img.replaceWith(s);
    } else if (img instanceof SVGImageElement && img.classList.contains("fav-auto")) {
      const t = document.createElementNS("http://www.w3.org/2000/svg", "text");
      t.setAttribute("class", "letra"); t.textContent = img.dataset.ini || "?";
      img.replaceWith(t);
    }
  }, true);

  /* ---------- Órbita SVG (estilo reactor): giro suave con inercia ---------- */
  const NS = "http://www.w3.org/2000/svg";
  const R_ORB = 330, SUAVIZADO = 0.16;
  const giro = { theta: 0, objetivo: 0 };
  function svgEl(tag, attrs = {}, padre = null) {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (padre) padre.appendChild(e);
    return e;
  }
  const pasoOrb = () => 360 / Math.max(orbita().length, 1);

  function construirDeco() {
    const t = $("anilloTicks");
    for (let i = 0; i < 120; i++) {
      const largo = i % 10 === 0;
      svgEl("line", { x1: 0, y1: largo ? -470 : -478, x2: 0, y2: -492, class: "tick" + (largo ? " largo" : ""), transform: `rotate(${i * 3})` }, t);
    }
    const f = $("ticksFinos");
    for (let i = 0; i < 72; i++) svgEl("line", { x1: 0, y1: -204, x2: 0, y2: i % 6 ? -212 : -222, class: "tick", transform: `rotate(${i * 5})` }, f);
    const b = $("bobinas");
    for (let i = 0; i < 12; i++) svgEl("rect", { x: -13, y: -154, width: 26, height: 30, rx: 3, class: "bobina", transform: `rotate(${i * 30})` }, b);
  }

  // Icono del nodo: logo propio > icono web automático > iniciales
  function iconoSVG(it, padre) {
    const h = hostDe(it.url);
    if (it.logo) { svgEl("image", { href: it.logo, x: -43, y: -43, width: 86, height: 86, "clip-path": "url(#clipNodo)", preserveAspectRatio: "xMidYMid slice" }, padre); return; }
    if (h) { svgEl("image", { href: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(h)}&sz=64`, x: -24, y: -24, width: 48, height: 48, class: "fav-auto", "data-ini": ini(it.nombre) }, padre); return; }
    svgEl("text", { class: "letra" }, padre).textContent = ini(it.nombre);
  }

  function aplicarGiro() {
    const cont = $("items");
    cont.setAttribute("transform", `rotate(${giro.theta})`);
    const p = pasoOrb();
    cont.querySelectorAll(".item").forEach(el => {
      el.querySelector(".recto").setAttribute("transform", `rotate(${-(+el.dataset.i * p + giro.theta)})`);
    });
  }

  function animarGiro() {
    const d = giro.objetivo - giro.theta;
    if (Math.abs(d) > 0.02) { giro.theta += d * SUAVIZADO; aplicarGiro(); }
    else if (d !== 0) { giro.theta = giro.objetivo; aplicarGiro(); }
    requestAnimationFrame(animarGiro);
  }

  // Lleva el objetivo de giro al enlace activo por el camino más corto
  function girarA(i) {
    let obj = -i * pasoOrb();
    obj += Math.round((giro.objetivo - obj) / 360) * 360;
    giro.objetivo = obj;
  }

  function iniciarOrbita() {
    construirDeco();
    const svg = $("orbita");
    const anguloDe = e => {
      const r = svg.getBoundingClientRect();
      return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI;
    };
    let drag = null;
    svg.addEventListener("pointerdown", e => {
      if (e.button !== 0 || e.target.closest("#nucleo")) return;
      drag = { a: anguloDe(e), acum: 0, base: giro.objetivo, x: e.clientX, y: e.clientY, movido: false, item: e.target.closest(".item") };
      svg.setPointerCapture(e.pointerId);
    });
    svg.addEventListener("pointermove", e => {
      if (!drag) return;
      if (!drag.movido && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) { drag.movido = true; svg.classList.add("arrastrando"); }
      if (!drag.movido) return;
      const a = anguloDe(e);
      let d = a - drag.a; if (d > 180) d -= 360; if (d < -180) d += 360;
      drag.acum += d; drag.a = a;
      giro.objetivo = drag.base + drag.acum; giro.theta = giro.objetivo; aplicarGiro();
      const n = orbita().length;
      const sel = n ? ((Math.round(-giro.objetivo / pasoOrb()) % n) + n) % n : 0;
      if (sel !== activeIdx) { activeIdx = sel; updateSelection(false); }
    });
    const soltar = () => {
      if (!drag) return;
      svg.classList.remove("arrastrando");
      if (drag.movido) { giro.objetivo = Math.round(giro.objetivo / pasoOrb()) * pasoOrb(); }
      else if (drag.item) {
        const i = +drag.item.dataset.i;
        if (i === activeIdx) abrirItem(orbita()[i]); else { activeIdx = i; updateSelection(); }
      }
      drag = null;
    };
    svg.addEventListener("pointerup", soltar);
    svg.addEventListener("pointercancel", soltar);

    let ultimo = 0;
    document.querySelector(".hud-stage").addEventListener("wheel", e => {
      e.preventDefault();
      const ahora = performance.now();
      if (ahora - ultimo < 90) return;
      ultimo = ahora;
      activeIdx += (e.deltaY > 0 || e.deltaX > 0) ? 1 : -1;
      updateSelection();
    }, { passive: false });

    $("nucleo").addEventListener("click", fraseNucleo);
    $("nucleo").addEventListener("keydown", e => { if (e.key === "Enter") { e.stopPropagation(); fraseNucleo(); } });
    requestAnimationFrame(animarGiro);
  }

  function renderTodo() {
    renderOrbital();
    renderDestacados();
    renderOrganizador();
    if (!$("configModal").classList.contains("hidden")) renderCfgLista();
  }

  function renderOrbital() {
    const cont = $("items");
    if (!cont) return;
    cont.innerHTML = "";
    const orb = orbita();
    const p = pasoOrb();
    const escala = orb.length > 14 ? Math.max(0.65, 14 / orb.length) : 1;
    orb.forEach((it, i) => {
      const pos = svgEl("g", { class: "item" + (it.solo ? " solo" : ""), "data-i": i, transform: `rotate(${i * p}) translate(0 ${-R_ORB})` }, cont);
      const recto = svgEl("g", { class: "recto" }, pos);
      const nodo = svgEl("g", { class: "nodo", transform: `scale(${escala})` }, recto);
      const interior = svgEl("g", { "data-tip-nombre": it.nombre, "data-tip-sub": it.url || it.tipo }, nodo);
      svgEl("circle", { r: 54, class: "aro-nodo" }, interior);
      svgEl("circle", { r: 44, class: "fondo-nodo" }, interior);
      iconoSVG(it, interior);
      const nom = svgEl("text", { y: 80, class: "nombre" }, nodo);
      nom.textContent = it.nombre.length > 14 ? it.nombre.slice(0, 13) + "…" : it.nombre;
      svgEl("text", { y: 98, class: "tipo" }, nodo).textContent = it.tipo || "WEB";
    });
    giro.objetivo = Math.round(giro.objetivo / p) * p;
    giro.theta = giro.objetivo;
    aplicarGiro();

    // Favoritos 03 (primeros 8 de la órbita)
    $("favGrid").innerHTML = orb.slice(0, 8).map((it, i) => `
      <button type="button" class="fav-tile${it.logo && it.solo ? " solo" : ""}" data-fi="${i}" data-tip-nombre="${esc(it.nombre)}" data-tip-sub="${esc(it.url || it.tipo)}">
        <span class="fav-ico">${discHTML(it)}</span>
        <span class="fav-nom">${esc(it.nombre.length > 9 ? it.nombre.slice(0, 8) + "…" : it.nombre)}</span>
      </button>`).join("");
    $("favGrid").querySelectorAll("button").forEach(b => {
      b.addEventListener("click", () => abrirItem(orb[+b.dataset.fi]));
    });

    updateSelection();
  }

  function updateSelection(girar = true) {
    const orb = orbita();
    if (!orb.length) {
      $("selBadge").textContent = "+";
      $("selNombre").textContent = "Sin enlaces en la órbita";
      $("selTipo").textContent = "—";
      $("selUrl").textContent = "Agrégalos desde ⚙ Configuración";
      $("orbitCounter").textContent = "00 / 00";
      return;
    }
    activeIdx = (activeIdx + orb.length) % orb.length;
    const it = orb[activeIdx];
    if (girar) girarA(activeIdx);
    document.querySelectorAll("#items .item").forEach(el => el.classList.toggle("sel", +el.dataset.i === activeIdx));

    $("selBadge").innerHTML = discHTML(it);
    $("selNombre").textContent = it.nombre;
    $("selTipo").textContent = it.tipo;
    $("selUrl").textContent = it.url || "Sin ruta";
    $("orbitCounter").textContent = `${String(activeIdx + 1).padStart(2, "0")} / ${String(orb.length).padStart(2, "0")}`;
  }

  /* ---------- 05 Accesos destacados (4 botones anchos) ---------- */
  function renderDestacados() {
    const dest = lista("destacado").slice(0, MAX_DEST);
    const cont = $("destList");
    cont.innerHTML = "";
    for (let i = 0; i < MAX_DEST; i++) {
      const it = dest[i];
      const b = document.createElement("button");
      b.type = "button";
      if (it) {
        b.className = "dest-btn";
        b.dataset.tipNombre = it.nombre;
        b.dataset.tipSub = it.url || it.tipo;
        b.innerHTML = `<span class="d-ico">${discHTML(it)}</span><span class="d-txt"><b>${esc(it.nombre)}</b><small>${esc(it.url || "Sin dirección")}</small></span><span class="d-edit" title="Editar">✎</span>`;
        b.addEventListener("click", e => {
          if (e.target.closest(".d-edit")) abrirConfig(it);
          else abrirItem(it);
        });
      } else {
        b.className = "dest-btn libre";
        b.innerHTML = `<span class="d-ico">+</span><span class="d-txt"><b>Espacio libre</b><small>Clic para agregar un acceso destacado</small></span>`;
        b.addEventListener("click", () => abrirConfig(null, "destacado"));
      }
      cont.appendChild(b);
    }
  }

  /* ---------- 06 Organizador: 9 por página, con páginas ---------- */
  let orgPag = 0;
  function totalPaginas() { return Math.max(1, Math.ceil((lista("organizador").length + 1) / POR_PAG)); }

  function renderOrganizador() {
    const org = lista("organizador");
    const pags = totalPaginas();
    orgPag = Math.min(orgPag, pags - 1);
    const track = $("orgTrack");
    track.innerHTML = "";
    for (let p = 0; p < pags; p++) {
      const page = document.createElement("div");
      page.className = "org-page";
      for (let k = 0; k < POR_PAG; k++) {
        const i = p * POR_PAG + k;
        const it = org[i];
        const b = document.createElement("button");
        b.type = "button";
        if (it) {
          b.className = "org-tile" + (it.solo ? " solo" : "");
          b.dataset.tipNombre = it.nombre;
          b.dataset.tipSub = it.url || it.tipo;
          b.innerHTML = `<span class="o-ico">${discHTML(it)}</span><span class="o-nom">${esc(it.nombre)}</span>`;
          b.addEventListener("click", () => { if (!orgSwipe.movio) abrirItem(it); });
          b.addEventListener("contextmenu", e => { e.preventDefault(); abrirConfig(it); });
        } else if (i === org.length) {
          b.className = "org-tile libre";
          b.innerHTML = `<span class="o-ico">+</span><span class="o-nom">Agregar</span>`;
          b.addEventListener("click", () => { if (!orgSwipe.movio) abrirConfig(null, "organizador"); });
        } else {
          b.className = "org-tile libre";
          b.style.visibility = "hidden";
          b.tabIndex = -1;
        }
        page.appendChild(b);
      }
      track.appendChild(page);
    }
    $("orgDots").innerHTML = Array.from({ length: pags }, (_, p) => `<i class="${p === orgPag ? "on" : ""}" data-p="${p}" title="Página ${p + 1}"></i>`).join("");
    irPagina(orgPag, false);
  }

  function irPagina(p, animar = true) {
    const pags = totalPaginas();
    orgPag = Math.max(0, Math.min(pags - 1, p));
    const track = $("orgTrack");
    if (!animar) track.style.transition = "none";
    track.style.transform = `translateX(${-orgPag * 100}%)`;
    if (!animar) { void track.offsetWidth; track.style.transition = ""; }
    $("orgPag").textContent = `${orgPag + 1} / ${pags}`;
    $("orgDots").querySelectorAll("i").forEach((d, i) => d.classList.toggle("on", i === orgPag));
    $("orgPrev").disabled = orgPag === 0;
    $("orgNext").disabled = orgPag === pags - 1;
  }

  // Desplazar páginas: botones, puntos, rueda del mouse y arrastre
  const orgSwipe = { x: 0, activo: false, movio: false };
  function iniciarOrganizador() {
    $("orgPrev").addEventListener("click", () => irPagina(orgPag - 1));
    $("orgNext").addEventListener("click", () => irPagina(orgPag + 1));
    $("orgDots").addEventListener("click", e => { const d = e.target.closest("i[data-p]"); if (d) irPagina(+d.dataset.p); });
    const view = $("orgView");
    let ruedaT = 0;
    view.addEventListener("wheel", e => {
      e.preventDefault();
      if (Date.now() - ruedaT < 380) return;
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(d) < 8) return;
      ruedaT = Date.now();
      irPagina(orgPag + (d > 0 ? 1 : -1));
    }, { passive: false });
    view.addEventListener("pointerdown", e => { orgSwipe.x = e.clientX; orgSwipe.activo = true; orgSwipe.movio = false; });
    view.addEventListener("pointermove", e => {
      if (!orgSwipe.activo) return;
      const dx = e.clientX - orgSwipe.x;
      if (Math.abs(dx) > 8) {
        orgSwipe.movio = true;
        const t = $("orgTrack");
        t.style.transition = "none";
        t.style.transform = `translateX(calc(${-orgPag * 100}% + ${dx}px))`;
      }
    });
    const soltar = e => {
      if (!orgSwipe.activo) return;
      orgSwipe.activo = false;
      const dx = e.clientX - orgSwipe.x;
      $("orgTrack").style.transition = "";
      if (orgSwipe.movio && Math.abs(dx) > 40) irPagina(orgPag + (dx < 0 ? 1 : -1));
      else irPagina(orgPag);
      setTimeout(() => { orgSwipe.movio = false; }, 0);
    };
    view.addEventListener("pointerup", soltar);
    view.addEventListener("pointerleave", soltar);
  }

  function abrirItem(it) {
    if (!it) return;
    if (it.url === "#calc") { abrirModalApps("calc"); return; }
    if (it.url === "#notas") { abrirModalApps("notas"); return; }
    if (it.url && /^(https?:|mailto:|ms-[a-z-]+:|file:)/i.test(it.url)) {
      window.open(it.url, "_blank", "noopener");
      responder(`Abriendo ${it.nombre}, señor.`);
    } else if (it.url && /^[a-z]:\\|^\\\\/i.test(it.url)) {
      // Ruta de Windows: se convierte a file:/// (Edge abre carpetas y archivos locales)
      window.open("file:///" + it.url.replace(/\\/g, "/"), "_blank", "noopener");
      responder(`Abriendo ${it.nombre}, señor.`);
    } else {
      toast(it.url ? `Dirección no reconocida: ${it.url}` : `«${it.nombre}» no tiene dirección. Use ✎ para asignarla.`);
    }
  }

  /* ---------- Carpeta de enlaces: Enlaces.txt + Enlaces.csv ---------- */
  const carpeta = { dir: null, ok: false, ultimo: null, t: null };

  function pintarCarpeta() {
    const b = $("linkBadge"), txt = $("linkBadgeTxt");
    b.classList.toggle("ok", carpeta.ok);
    b.classList.toggle("pend", !!carpeta.dir && !carpeta.ok);
    if (carpeta.ok) {
      txt.textContent = `ENLACES: ${carpeta.dir.name.toUpperCase()}`;
      b.title = `Se guardan ${ARCH_TXT} y ${ARCH_CSV} en «${carpeta.dir.name}»${carpeta.ultimo ? " · último guardado " + carpeta.ultimo.toLocaleTimeString("es-MX") : ""}. Clic para cambiar de carpeta.`;
      $("statTxt").textContent = "TXT + CSV";
    } else if (carpeta.dir) {
      txt.textContent = "RECONECTAR CARPETA";
      b.title = `Clic para dar permiso de nuevo a «${carpeta.dir.name}»`;
      $("statTxt").textContent = "PENDIENTE";
    } else {
      txt.textContent = "ELEGIR CARPETA DE ENLACES";
      b.title = "Elige una carpeta: ahí se guardará Enlaces.txt (y Enlaces.csv para Excel) con todos tus enlaces.";
      $("statTxt").textContent = "MEMORIA";
    }
  }

  function textoTXT() {
    const f = new Date().toLocaleString("es-MX");
    const lineas = [
      "# J.A.R.V.I.S. · Enlaces guardados",
      `# Actualizado: ${f}`,
      "# Formato: NOMBRE | TIPO | DIRECCIÓN | UBICACIÓN",
      "# UBICACIÓN: orbita, organizador o destacado (máx. 4 destacados)",
      "# Puedes editar este archivo a mano: el panel lo lee al conectar la carpeta.",
      ""
    ];
    for (const lugar of LUGARES) {
      const grupo = lista(lugar);
      if (!grupo.length) continue;
      lineas.push(`## ${NOMBRE_LUGAR[lugar].toUpperCase()}`);
      grupo.forEach(it => lineas.push(`${it.nombre} | ${it.tipo || "WEB"} | ${it.url || ""} | ${lugar}`));
      lineas.push("");
    }
    return lineas.join("\r\n");
  }

  function textoCSV() {
    const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const filas = ["sep=,", "Nombre,Tipo,Direccion,Ubicacion"];
    LUGARES.forEach(l => lista(l).forEach(it => filas.push([q(it.nombre), q(it.tipo), q(it.url), q(NOMBRE_LUGAR[l])].join(","))));
    return "\ufeff" + filas.join("\r\n");
  }

  // Compatible con el formato anterior (sin UBICACIÓN): esos enlaces van a la órbita
  function parseTXT(txt) {
    const out = [];
    let conLugar = false;
    for (const raw of txt.split(/\r?\n/)) {
      const l = raw.trim();
      if (!l || l.startsWith("#")) continue;
      const p = l.split("|").map(s => s.trim());
      if (!p[0]) continue;
      const tipo = (p[1] || "WEB").toUpperCase();
      let lugar = "orbita";
      const ult = norm(p[p.length - 1] || "");
      if (p.length >= 4 && LUGARES.includes(ult)) { lugar = ult; p.pop(); conLugar = true; }
      out.push({ nombre: p[0].slice(0, 40), tipo: ["WEB", "APP", "CARPETA"].includes(tipo) ? tipo : "WEB", url: p.slice(2).join(" | "), lugar });
    }
    out.conLugar = conLugar;
    return out;
  }

  async function escribir(dir, nombre, contenido) {
    const fh = await dir.getFileHandle(nombre, { create: true });
    const w = await fh.createWritable();
    await w.write(contenido);
    await w.close();
  }

  function programarArchivos() {
    if (!carpeta.ok) return;
    clearTimeout(carpeta.t);
    carpeta.t = setTimeout(guardarArchivos, 400);
  }

  async function guardarArchivos() {
    if (!carpeta.ok) return;
    try {
      await escribir(carpeta.dir, ARCH_TXT, textoTXT());
      await escribir(carpeta.dir, ARCH_CSV, textoCSV());
      carpeta.ultimo = new Date();
      pintarCarpeta();
    } catch (e) {
      carpeta.ok = false; pintarCarpeta();
      toast("No se pudo guardar en la carpeta de enlaces: " + e.message);
    }
  }

  /* Al conectar: si la carpeta ya tiene Enlaces.txt, se cargan sus enlaces (conserva los logos por nombre) */
  async function conectarCarpeta() {
    carpeta.ok = true;
    let leidos = null;
    try {
      const f = await (await carpeta.dir.getFileHandle(ARCH_TXT)).getFile();
      leidos = parseTXT(await f.text());
    } catch { /* aún no existe */ }
    if (leidos && leidos.length) {
      const logos = new Map(items.map(it => [norm(it.nombre), it]));
      const nuevos = leidos.map(it => {
        const prev = logos.get(norm(it.nombre));
        return prev && prev.logo ? { ...it, logo: prev.logo, solo: prev.solo } : it;
      });
      // Archivo antiguo sin ubicación: reemplaza la órbita y conserva organizador/destacados
      items = leidos.conLugar ? nuevos : [...nuevos, ...items.filter(it => it.lugar !== "orbita")];
      let d = 0;
      items = items.filter(it => it.lugar !== "destacado" || ++d <= MAX_DEST);
      activeIdx = 0; orgPag = 0;
      saveJSON(KEYS.items, items);
      renderTodo(); tick();
      responder(`Carpeta «${carpeta.dir.name}» conectada. Cargué ${items.length} enlaces de ${ARCH_TXT}.`);
    } else {
      responder(`Carpeta «${carpeta.dir.name}» conectada. Ahí guardaré ${ARCH_TXT} y ${ARCH_CSV}.`);
    }
    pintarCarpeta();
    await guardarArchivos();
  }

  async function elegirCarpeta() {
    if (!window.showDirectoryPicker) { toast("Este navegador no permite elegir carpetas. Usa Microsoft Edge o Chrome."); return; }
    try {
      const dir = await window.showDirectoryPicker({ id: "jarvis-enlaces", mode: "readwrite" });
      carpeta.dir = dir;
      await kvSet("carpeta_enlaces", dir);
      await conectarCarpeta();
    } catch (e) {
      if (e.name !== "AbortError") toast("No se pudo abrir la carpeta: " + e.message);
    }
  }

  async function clicCarpeta() {
    if (carpeta.dir && !carpeta.ok) {
      try {
        if ((await carpeta.dir.requestPermission({ mode: "readwrite" })) === "granted") { await conectarCarpeta(); return; }
      } catch {}
      toast("Sin permiso para la carpeta. Elige otra.");
    }
    await elegirCarpeta();
  }

  async function restaurarCarpeta() {
    const dir = await kvGet("carpeta_enlaces");
    if (!dir) { pintarCarpeta(); return; }
    carpeta.dir = dir;
    try {
      if ((await dir.queryPermission({ mode: "readwrite" })) === "granted") { await conectarCarpeta(); return; }
    } catch {}
    pintarCarpeta(); // queda «RECONECTAR CARPETA» (el navegador exige un clic)
  }

  /* ---------- Nombre flotante al pasar el cursor ---------- */
  function iniciarTooltip() {
    const tip = $("hoverTip");
    let actual = null;
    document.addEventListener("mouseover", e => {
      const el = e.target.closest("[data-tip-nombre]");
      if (el === actual) return;
      actual = el;
      if (!el) { tip.classList.add("hidden"); return; }
      tip.innerHTML = `${esc(el.dataset.tipNombre)}${el.dataset.tipSub ? `<small>${esc(el.dataset.tipSub)}</small>` : ""}`;
      const r = el.getBoundingClientRect();
      tip.style.left = `${r.left + r.width / 2}px`;
      tip.style.top = `${Math.max(34, r.top - 6)}px`;
      tip.classList.remove("hidden");
    });
    document.addEventListener("scroll", () => tip.classList.add("hidden"), true);
  }

  /* ---------- Animaciones en vivo (~26 fps, se pausa oculto) ---------- */
  const blips = [{ a: 0.9, r: 0.55 }, { a: 2.3, r: 0.72 }, { a: 4.1, r: 0.42 }, { a: 5.2, r: 0.80 }];
  function drawRadar(ctx, w, h, t) {
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 4;
    const ac = accentHex();
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = ac; ctx.globalAlpha = 0.22; ctx.lineWidth = 1;
    [0.33, 0.66, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx, cy, R * k, 0, Math.PI * 2); ctx.stroke(); });
    ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();
    const ang = t * 1.4;
    ctx.globalAlpha = 0.26; ctx.fillStyle = ac;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, ang - 0.55, ang); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R); ctx.stroke();
    blips.forEach((b, i) => {
      const pulse = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i));
      ctx.globalAlpha = pulse; ctx.fillStyle = ac;
      ctx.beginPath(); ctx.arc(cx + Math.cos(b.a) * R * b.r, cy + Math.sin(b.a) * R * b.r, 2.2 + pulse * 1.2, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function drawGlobe(ctx, w, h, t) {
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 5;
    const ac = accentHex();
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = ac; ctx.lineWidth = 1; ctx.globalAlpha = 0.55;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 0.24;
    [-0.6, -0.3, 0, 0.3, 0.6].forEach(lat => {
      const ry = R * Math.sqrt(1 - lat * lat);
      ctx.beginPath(); ctx.ellipse(cx, cy + lat * R, ry, ry * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
    });
    ctx.globalAlpha = 0.35;
    for (let i = 0; i < 6; i++) {
      const phase = ((t * 0.55 + i / 6) % 1) * Math.PI;
      ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(1, Math.abs(Math.cos(phase)) * R), R, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.fillStyle = "#fff";
    for (let s = 0; s < 4; s++) {
      const a = t * (0.9 + s * 0.2) + s * 1.5;
      ctx.beginPath(); ctx.arc(cx + Math.cos(a) * (R + 2), cy + Math.sin(a * 0.7) * (R * 0.55), 2, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawWave(ctx, w, h, t) {
    const ac = accentHex();
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = ac; ctx.globalAlpha = 0.14;
    ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
    ctx.globalAlpha = 0.9; ctx.lineWidth = 1.6;
    const amp = activo ? 1.9 : 1;
    ctx.beginPath();
    for (let x = 0; x < w; x += 3) {
      const y = h / 2 + (Math.sin(x * 0.055 + t * 3) * 8 + Math.sin(x * 0.14 - t * 2) * 4) * amp * 0.8;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke(); ctx.globalAlpha = 1;
  }

  let activo = false, activoT = null;
  function marcarActivo(ms) {
    activo = true;
    $("coreSub").textContent = "PROCESANDO";
    $("nucleo").classList.add("hablando");
    clearTimeout(activoT);
    activoT = setTimeout(() => { activo = false; $("coreSub").textContent = "EN ESPERA"; $("nucleo").classList.remove("hablando"); }, ms);
  }

  function iniciarAnimaciones() {
    const radarC = $("radarCanvas"), globeC = $("globeCanvas"), waveC = $("waveCanvas");
    const rCtx = radarC?.getContext("2d"), gCtx = globeC?.getContext("2d"), wCtx = waveC?.getContext("2d");
    const vb = $("voiceBars");
    const bars = [];
    for (let i = 0; i < 22; i++) { const el = document.createElement("i"); vb.appendChild(el); bars.push(el); }

    let last = 0, lastStream = 0;
    const streamEl = $("dataStream");
    const tags = ["SYS", "CPU", "NET", "MEM", "ACK", "SYN", "ARC"];

    function frame(ts) {
      requestAnimationFrame(frame);
      if (document.hidden || ts - last < 38) return;
      last = ts;
      const t = ts / 1000;
      if (rCtx) drawRadar(rCtx, radarC.width, radarC.height, t);
      if (gCtx) drawGlobe(gCtx, globeC.width, globeC.height, t);
      if (wCtx) drawWave(wCtx, waveC.width, waveC.height, t);
      for (let i = 0; i < bars.length; i++) {
        const amp = activo ? 28 + Math.abs(Math.sin(t * 14 + i * 0.6)) * 70 : 12 + Math.abs(Math.sin(t * 3.2 + i * 0.45)) * 32;
        bars[i].style.height = `${Math.round(amp)}%`;
      }
      if (streamEl && ts - lastStream > 450) {
        lastStream = ts;
        const hex = Math.floor(Math.random() * 0xffffff).toString(16).toUpperCase().padStart(6, "0");
        const line = document.createElement("div");
        line.innerHTML = `<b>${tags[Math.floor(Math.random() * tags.length)]}</b> 0x${hex} · OK`;
        streamEl.appendChild(line);
        while (streamEl.children.length > 6) streamEl.removeChild(streamEl.firstChild);
      }
    }
    requestAnimationFrame(frame);
  }

  /* ---------- Respuestas de JARVIS (texto, sin voz) ---------- */
  function responder(texto) {
    const el = $("jarvisLine");
    clearInterval(responder._t);
    el.textContent = "";
    el.classList.add("escribiendo");
    marcarActivo(Math.min(4000, 600 + texto.length * 30));
    let i = 0;
    responder._t = setInterval(() => {
      el.textContent += texto[i++] || "";
      if (i >= texto.length) { clearInterval(responder._t); el.classList.remove("escribiendo"); }
    }, 18);
  }

  function fraseNucleo() {
    const frases = Array.isArray(window.FRASES_USUARIO) && window.FRASES_USUARIO.length
      ? window.FRASES_USUARIO
      : [{ t: "Todos los módulos operativos, señor." }];
    const f = frases[Math.floor(Math.random() * frases.length)];
    responder(f.a ? `${f.t} — ${f.a}` : f.t);
  }

  function saludo() {
    const h = new Date().getHours();
    const m = h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches";
    const pend = notas.filter(n => !n.done).length;
    return `${m}, señor. Sistemas en línea. ${items.length} enlaces listos${pend ? ` y ${pend} nota(s) pendiente(s)` : ""}. Escriba «ayuda» para ver las órdenes.`;
  }

  /* ---------- Órdenes en español + sugerencias ---------- */
  const ORDENES = [
    { k: "abre", ej: "abre YouTube", d: "Abre un enlace por su nombre" },
    { k: "nota", ej: "nota revisar pedidos", d: "Guarda una nota nueva" },
    { k: "buscar", ej: "buscar clima en Monterrey", d: "Busca en Google" },
    { k: "youtube", ej: "youtube música", d: "Busca en YouTube" },
    { k: "informe", ej: "informe", d: "Abre el informe del sistema" },
    { k: "configuracion", ej: "configuracion", d: "Edita todos los enlaces" },
    { k: "notas", ej: "notas", d: "Abre tus notas" },
    { k: "album", ej: "album", d: "Abre el álbum" },
    { k: "calculadora", ej: "calculadora", d: "Abre la calculadora" },
    { k: "carpeta", ej: "carpeta", d: "Elige la carpeta de enlaces" },
    { k: "pantalla", ej: "pantalla completa", d: "Entra o sale de pantalla completa" },
    { k: "tema", ej: "tema rojo", d: "Cambia el color (azul / rojo)" },
    { k: "hora", ej: "hora", d: "Dice la hora y la fecha" },
    { k: "ayuda", ej: "ayuda", d: "Lista de órdenes" }
  ];

  function ejecutarOrden(raw) {
    const q = (raw || "").trim();
    if (!q) return;
    const l = norm(q);
    const resto = q.replace(/^\S+\s*/, "").trim();

    if (/^(ayuda|comandos|ordenes|\?)$/.test(l)) {
      responder("Órdenes: abre <enlace> · nota <texto> · buscar <texto> · youtube <texto> · informe · configuracion · notas · album · calculadora · carpeta · pantalla completa · tema rojo/azul · hora.");
      return;
    }
    if (/\brojo\b/.test(l) && /^(tema|modo|rojo)/.test(l)) { setTema("rojo"); responder("Modo táctico rojo activado, señor."); return; }
    if (/\bazul\b/.test(l) && /^(tema|modo|azul)/.test(l)) { setTema("azul"); responder("Modo Stark azul restaurado, señor."); return; }
    if (/^tema$/.test(l)) { alternarTema(); responder("Tema cambiado, señor."); return; }
    if (/^(nueva\s+)?nota\s+/.test(l)) {
      const txt = q.replace(/^(nueva\s+)?nota\s+/i, "").trim();
      if (txt) {
        notas.unshift({ id: Date.now(), texto: txt, done: false });
        saveJSON(KEYS.notas, notas); renderNotas(); tick();
        responder(`Nota guardada: «${txt}».`);
        return;
      }
    }
    if (/^(buscar|busca|google)\s+/.test(l) && resto) {
      window.open(`https://www.google.com/search?q=${encodeURIComponent(resto)}`, "_blank", "noopener");
      responder(`Buscando «${resto}» en Google, señor.`); return;
    }
    if (/^youtube\s+/.test(l) && resto) {
      window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(resto)}`, "_blank", "noopener");
      responder(`Buscando «${resto}» en YouTube, señor.`); return;
    }
    if (/^(informe|reporte|tablero|estado)$/.test(l)) { abrirInforme(); responder("Informe del sistema en pantalla, señor."); return; }
    if (/^pantalla/.test(l)) { pantallaCompleta(); return; }
    if (/^(config|configuracion|configurar|ajustes|editar enlaces)$/.test(l)) { abrirConfig(); responder("Panel de configuración abierto, señor."); return; }
    if (/^(carpeta|enlaces|carpeta de enlaces)$/.test(l)) { clicCarpeta(); return; }
    if (/^(hora|fecha|que hora es)/.test(l)) {
      const d = new Date();
      responder(`Son las ${d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })} del ${d.toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" })}, señor.`);
      return;
    }
    if (/^(apps|notas)$/.test(l) || /^correo/.test(l)) { abrirModalApps(/^correo/.test(l) ? "correos" : "notas"); return; }
    if (/^(album|fotos)$/.test(l)) { abrirModalApps("album"); return; }
    if (/^calculadora$/.test(l)) { abrirModalApps("calc"); return; }

    // Abrir un enlace por nombre («abre youtube» o solo «youtube»)
    const nombre = norm(q.replace(/^(abre|abrir|abra|ir a|ve a)\s+/i, ""));
    const match = items.find(it => norm(it.nombre) === nombre)
      || items.find(it => norm(it.nombre).startsWith(nombre))
      || items.find(it => nombre.includes(norm(it.nombre)) || norm(it.nombre).includes(nombre));
    if (match) { enfocar(match); abrirItem(match); return; }

    responder(`No encontré «${q}» entre sus enlaces. Use «buscar ${q}» para buscarlo en la web, señor.`);
  }

  // Lleva la vista al enlace: gira la órbita o cambia de página en el organizador
  function enfocar(it) {
    if (it.lugar === "orbita") { activeIdx = orbita().indexOf(it); updateSelection(); }
    else if (it.lugar === "organizador") irPagina(Math.floor(lista("organizador").indexOf(it) / POR_PAG));
  }

  /* Sugerencias mientras se escribe */
  let sugs = [], sugSel = 0;
  function sugerir() {
    const v = $("cmdInput").value.trim();
    const ul = $("cmdSug");
    if (!v) { ul.classList.add("hidden"); sugs = []; return; }
    const n = norm(v);
    const nombre = norm(v.replace(/^(abre|abrir|abra)\s+/i, ""));
    const enl = items.filter(it => norm(it.nombre).includes(nombre)).slice(0, 6)
      .map(it => ({ k: it.tipo, t: it.nombre, s: it.url || "", run: () => { enfocar(it); abrirItem(it); } }));
    const ord = ORDENES.filter(o => o.k.startsWith(n.split(" ")[0]) || norm(o.ej).startsWith(n)).slice(0, 4)
      .map(o => ({ k: "ORDEN", t: o.ej, s: o.d, run: null, fill: o.ej }));
    sugs = [...enl, ...ord];
    if (!sugs.length) sugs = [{ k: "WEB", t: `buscar ${v}`, s: "Buscar en Google", run: () => ejecutarOrden(`buscar ${v}`) }];
    sugSel = 0;
    ul.innerHTML = sugs.map((s, i) => `<li class="${i === 0 ? "sel" : ""}" data-i="${i}"><span class="k">${esc(s.k)}</span><span class="t">${esc(s.t)}</span><small>${esc(s.s)}</small></li>`).join("");
    ul.classList.remove("hidden");
  }
  function usarSug(i) {
    const s = sugs[i];
    if (!s) return false;
    $("cmdSug").classList.add("hidden");
    if (s.run) { s.run(); $("cmdInput").value = ""; return true; }
    ejecutarOrden(s.fill); $("cmdInput").value = "";
    return true;
  }

  /* ---------- Informe del sistema ---------- */
  function abrirInforme() {
    const porTipo = [...["WEB", "APP", "CARPETA"].map(t => [t, items.filter(it => it.tipo === t).length]), ...LUGARES.map(l => [NOMBRE_LUGAR[l].toUpperCase(), lista(l).length])];
    const maxT = Math.max(1, ...porTipo.map(p => p[1]));
    const sinDir = items.filter(it => !it.url);
    const conLogo = items.filter(it => it.logo).length;
    const pend = notas.filter(n => !n.done), hechas = notas.length - pend.length;
    const pctN = notas.length ? Math.round(hechas / notas.length * 100) : 0;
    const albumN = Array.isArray(window.ALBUM_FIJO) ? window.ALBUM_FIJO.length : 0;
    const estadoCarpeta = carpeta.ok
      ? `<span class="inf-ok">● Conectada: ${esc(carpeta.dir.name)}</span>${carpeta.ultimo ? `<br><small>Último guardado ${carpeta.ultimo.toLocaleTimeString("es-MX")}</small>` : ""}`
      : carpeta.dir ? `<span class="inf-warn">● Pendiente de permiso: ${esc(carpeta.dir.name)}</span>` : `<span class="inf-warn">● Sin carpeta (enlaces solo en el navegador)</span>`;

    $("infFecha").textContent = new Date().toLocaleString("es-MX", { dateStyle: "full", timeStyle: "short" }).toUpperCase();
    $("infBody").innerHTML = `
      <div class="inf-kpis">
        <div class="inf-kpi"><b>${items.length}</b><span>Enlaces</span><small>${conLogo} con logo · ${sinDir.length} sin dirección</small></div>
        <div class="inf-kpi"><b>${pend.length}</b><span>Notas pendientes</span><small>${hechas} ejecutadas · ${pctN}% completado</small></div>
        <div class="inf-kpi"><b>${correos.length}</b><span>Correos guardados</span><small>En el panel de APPS</small></div>
        <div class="inf-kpi"><b>${albumN}</b><span>Imágenes del álbum</span><small>Sesión activa ${sesionTxt()}</small></div>
      </div>
      <div class="inf-cols">
        <div class="inf-sec">
          <h4>Enlaces por tipo y ubicación</h4>
          ${porTipo.map(([t, n]) => `<div class="inf-bar"><span>${t}</span><div class="tr"><i style="width:${(n / maxT) * 100}%"></i></div><b>${n}</b></div>`).join("")}
          <h4 style="margin-top:12px">Carpeta de enlaces</h4>
          <div style="font-size:13px;line-height:1.5">${estadoCarpeta}</div>
        </div>
        <div class="inf-sec">
          <h4>Notas pendientes</h4>
          <ul class="inf-list">${pend.length ? pend.slice(0, 12).map(n => `<li><span>${esc(n.texto)}</span></li>`).join("") : `<li><span class="inf-ok">Sin pendientes, señor.</span></li>`}</ul>
          <h4 style="margin-top:12px">Enlaces sin dirección</h4>
          <ul class="inf-list">${sinDir.length ? sinDir.map(it => `<li><span>${esc(it.nombre)}</span><small>${esc(it.tipo)}</small></li>`).join("") : `<li><span class="inf-ok">Todos tienen dirección.</span></li>`}</ul>
        </div>
      </div>`;
    $("informeModal").classList.remove("hidden");
  }

  /* ---------- Pantalla completa ---------- */
  function pantallaCompleta() {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else document.documentElement.requestFullscreen?.().catch(() => toast("El navegador no permitió la pantalla completa"));
  }
  document.addEventListener("fullscreenchange", () => {
    const on = !!document.fullscreenElement;
    $("dockFsTxt").textContent = on ? "SALIR PANTALLA" : "PANTALLA COMPLETA";
    document.querySelector('[data-dock="pantalla"]')?.classList.toggle("on", on);
    setTimeout(updateSelection, 60);
  });

  /* ---------- Notas, Correos, Álbum, Calculadora (Modal APPS) ---------- */
  let notas = loadJSON(KEYS.notas, [
    { id: 1, texto: "Revisar accesos orbitales", done: false },
    { id: 2, texto: "Elegir la carpeta de enlaces", done: false },
    { id: 3, texto: "Activar modo Rojo / Azul", done: true }
  ]);
  let correos = loadJSON(KEYS.correos, []);

  function renderNotas() {
    const ul = $("mNotasList");
    if (!ul) return;
    ul.innerHTML = notas.map(n => `
      <li class="${n.done ? "done" : ""}">
        <input type="checkbox" data-id="${n.id}" ${n.done ? "checked" : ""}>
        <span>${esc(n.texto)}</span>
        <button class="btn-ghost" data-del="${n.id}">✕</button>
      </li>`).join("");
    ul.querySelectorAll("input").forEach(cb => cb.addEventListener("change", () => {
      const it = notas.find(x => x.id == cb.dataset.id);
      if (it) it.done = cb.checked;
      saveJSON(KEYS.notas, notas); renderNotas(); tick();
    }));
    ul.querySelectorAll("button[data-del]").forEach(b => b.addEventListener("click", () => {
      notas = notas.filter(x => x.id != b.dataset.del);
      saveJSON(KEYS.notas, notas); renderNotas(); tick();
    }));
  }

  function renderCorreos() {
    const ul = $("mMailList");
    if (!ul) return;
    ul.innerHTML = correos.length
      ? correos.map((c, i) => `<li><span>✉ ${esc(c)}</span><button class="btn-ghost" data-i="${i}">✕</button></li>`).join("")
      : `<li style="opacity:.6"><span>Sin correos guardados aún</span></li>`;
    ul.querySelectorAll("button[data-i]").forEach(b => b.addEventListener("click", () => {
      correos.splice(+b.dataset.i, 1); saveJSON(KEYS.correos, correos); renderCorreos();
    }));
  }

  const albumImgs = Array.isArray(window.ALBUM_FIJO) && window.ALBUM_FIJO.length
    ? [...window.ALBUM_FIJO]
    : ["assets/fondos-predeterminados/blue-jarvis-hud.jpg"];
  let albIdx = 0;
  function pintarAlb() {
    $("mAlbImg").src = albumImgs[albIdx];
    $("mAlbPos").textContent = `${albIdx + 1} / ${albumImgs.length}`;
  }

  function abrirModalApps(tab = "notas") {
    $("appsModal").classList.remove("hidden");
    document.querySelectorAll(".modal-tabs button").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
    document.querySelectorAll(".m-pane").forEach(p => p.classList.toggle("active", p.id === `pane-${tab}`));
    if (tab === "notas") renderNotas();
    if (tab === "correos") renderCorreos();
    if (tab === "album") pintarAlb();
  }
  const cerrarModales = () => ["appsModal", "informeModal", "configModal"].forEach(id => $(id).classList.add("hidden"));

  /* ---------- 05 Agregar / editar enlace (con logo opcional) ---------- */
  function reducirLogo(file) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => {
        const S = 96, c = document.createElement("canvas");
        c.width = c.height = S;
        const ctx = c.getContext("2d");
        const k = Math.max(S / img.width, S / img.height);
        const w = img.width * k, h = img.height * k;
        ctx.drawImage(img, (S - w) / 2, (S - h) / 2, w, h);
        URL.revokeObjectURL(img.src);
        res(c.toDataURL("image/png"));
      };
      img.onerror = () => rej(new Error("imagen no válida"));
      img.src = URL.createObjectURL(file);
    });
  }

  /* ---------- Panel de configuración: lista + editor ---------- */
  const cfg = { sel: null, tipo: "WEB", logo: undefined, filtro: "todos", lugarNuevo: "organizador" };

  function setTipo(t) {
    cfg.tipo = t;
    document.querySelectorAll("#cfgTipo button").forEach(x => x.classList.toggle("active", x.dataset.tipo === t));
  }

  function abrirConfig(it = null, lugarNuevo = null) {
    cerrarModales();
    $("configModal").classList.remove("hidden");
    if (it) cfgCargar(it);
    else cfgNuevo(lugarNuevo || (cfg.filtro !== "todos" ? cfg.filtro : "organizador"));
    renderCfgLista();
    setTimeout(() => $("cfgNombre").focus(), 30);
  }

  function renderCfgLista() {
    const q = norm($("cfgBuscar").value.trim());
    const grupos = cfg.filtro === "todos" ? LUGARES : [cfg.filtro];
    const ul = $("cfgLista");
    ul.innerHTML = "";
    grupos.forEach(lugar => {
      const del = lista(lugar);
      const vis = del.filter(it => !q || norm(it.nombre + " " + (it.url || "")).includes(q));
      const extra = lugar === "destacado" ? ` · ${del.length}/${MAX_DEST}` : "";
      const h = document.createElement("li");
      h.className = "grupo";
      h.textContent = `${NOMBRE_LUGAR[lugar]} (${del.length})${extra}`;
      ul.appendChild(h);
      vis.forEach(it => {
        const pos = del.indexOf(it);
        const li = document.createElement("li");
        li.className = "it" + (it === cfg.sel ? " sel" : "");
        li.innerHTML = `<span class="l-ico">${discHTML(it)}</span>
          <span class="l-txt"><b>${esc(it.nombre)}</b><small>${esc(it.url || it.tipo)}</small></span>
          <span class="l-mov"><button type="button" data-m="-1" title="Subir" ${pos === 0 || q ? "disabled" : ""}>▲</button><button type="button" data-m="1" title="Bajar" ${pos === del.length - 1 || q ? "disabled" : ""}>▼</button></span>`;
        li.addEventListener("click", e => {
          const m = e.target.closest("button[data-m]");
          if (m) { e.stopPropagation(); moverItem(it, +m.dataset.m); return; }
          cfgCargar(it); renderCfgLista();
        });
        ul.appendChild(li);
      });
      if (!vis.length) {
        const v = document.createElement("li");
        v.className = "vacio";
        v.textContent = q ? "Sin coincidencias" : "Sin enlaces";
        ul.appendChild(v);
      }
    });
    const n = l => lista(l).length;
    $("cfgResumen").textContent = `${items.length} ENLACES · ÓRBITA ${n("orbita")} · ORGANIZADOR ${n("organizador")} · DESTACADOS ${n("destacado")}/${MAX_DEST}`;
    ul.querySelector(".sel")?.scrollIntoView({ block: "nearest" });
  }

  // Cambia el orden dentro de la misma ubicación
  function moverItem(it, dir) {
    const del = lista(it.lugar);
    const otro = del[del.indexOf(it) + dir];
    if (!otro) return;
    const a = items.indexOf(it), b = items.indexOf(otro);
    [items[a], items[b]] = [items[b], items[a]];
    saveItems(); renderTodo();
  }

  function cfgPreview() {
    const tmp = { nombre: $("cfgNombre").value.trim() || "?", url: $("cfgUrl").value.trim(), tipo: cfg.tipo };
    const logo = cfg.logo === undefined ? cfg.sel?.logo : cfg.logo;
    if (logo) tmp.logo = logo;
    $("cfgIcono").innerHTML = discHTML(tmp);
    $("cfgLogoTxt").textContent = logo ? "✓ LOGO PROPIO (CAMBIAR)" : "⊕ SUBIR LOGO PROPIO";
    $("cfgLogoQuitar").disabled = !logo;
  }

  function cfgCargar(it) {
    cfg.sel = it; cfg.logo = undefined;
    $("cfgNombre").value = it.nombre;
    $("cfgUrl").value = it.url || "";
    $("cfgLugar").value = it.lugar;
    $("cfgSolo").checked = !!it.solo;
    $("cfgLogo").value = "";
    setTipo(it.tipo || "WEB");
    $("cfgTitulo").textContent = `Editar · ${it.nombre}`;
    $("cfgSub").textContent = `${NOMBRE_LUGAR[it.lugar]} · ${it.tipo}`;
    $("cfgGuardar").textContent = "✓ GUARDAR CAMBIOS";
    $("cfgAbrir").disabled = false;
    $("cfgEliminar").disabled = false;
    cfgPreview();
  }

  function cfgNuevo(lugar = "organizador") {
    cfg.sel = null; cfg.logo = undefined;
    $("cfgNombre").value = ""; $("cfgUrl").value = "";
    $("cfgLugar").value = lugar;
    $("cfgSolo").checked = false;
    $("cfgLogo").value = "";
    setTipo("WEB");
    $("cfgTitulo").textContent = "Nuevo enlace";
    $("cfgSub").textContent = `Se agregará a: ${NOMBRE_LUGAR[lugar]}`;
    $("cfgGuardar").textContent = "+ AGREGAR";
    $("cfgAbrir").disabled = true;
    $("cfgEliminar").disabled = true;
    cfgPreview();
  }

  function cfgGuardar() {
    const nombre = $("cfgNombre").value.trim();
    if (!nombre) { $("cfgNombre").focus(); return; }
    const lugar = $("cfgLugar").value;
    const ocupados = lista("destacado").filter(x => x !== cfg.sel).length;
    if (lugar === "destacado" && ocupados >= MAX_DEST) {
      toast(`Los ${MAX_DEST} accesos destacados están ocupados. Mueve o elimina uno primero.`);
      return;
    }
    const logo = cfg.logo === undefined ? cfg.sel?.logo : cfg.logo;
    const datos = { nombre, tipo: cfg.tipo, url: $("cfgUrl").value.trim(), lugar };
    if (logo) datos.logo = logo;
    if ($("cfgSolo").checked) datos.solo = true;
    let it;
    if (cfg.sel) {
      it = cfg.sel;
      const cambioLugar = it.lugar !== lugar;
      Object.keys(it).forEach(k => delete it[k]);
      Object.assign(it, datos);
      if (cambioLugar) { items.splice(items.indexOf(it), 1); items.push(it); }
      responder(`Enlace «${nombre}» actualizado, señor.`);
    } else {
      it = datos;
      items.push(it);
      responder(`Acceso «${nombre}» agregado a ${NOMBRE_LUGAR[lugar]}.`);
    }
    if (lugar === "orbita") activeIdx = orbita().indexOf(it);
    if (lugar === "organizador") orgPag = Math.floor(lista("organizador").indexOf(it) / POR_PAG);
    saveItems();
    cfgCargar(it);
    renderTodo(); tick();
    toast("Guardado");
  }

  function eliminarItem(it) {
    if (!it || !confirm(`¿Eliminar «${it.nombre}»?`)) return false;
    items.splice(items.indexOf(it), 1);
    activeIdx = Math.max(0, activeIdx - (it.lugar === "orbita" ? 1 : 0));
    saveItems(); renderTodo(); tick();
    toast(`Eliminado: ${it.nombre}`);
    return true;
  }

  function iniciarConfig() {
    document.querySelectorAll("#cfgTipo button").forEach(b => b.addEventListener("click", () => { setTipo(b.dataset.tipo); cfgPreview(); }));
    $("cfgFiltros").querySelectorAll("button[data-f]").forEach(b => b.addEventListener("click", () => {
      cfg.filtro = b.dataset.f;
      $("cfgFiltros").querySelectorAll("button").forEach(x => x.classList.toggle("active", x === b));
      renderCfgLista();
    }));
    $("cfgBuscar").addEventListener("input", renderCfgLista);
    $("cfgNuevo").addEventListener("click", () => { cfgNuevo(cfg.filtro !== "todos" ? cfg.filtro : "organizador"); renderCfgLista(); $("cfgNombre").focus(); });
    ["cfgNombre", "cfgUrl"].forEach(id => $(id).addEventListener("input", cfgPreview));
    $("cfgLugar").addEventListener("change", () => { if (!cfg.sel) $("cfgSub").textContent = `Se agregará a: ${NOMBRE_LUGAR[$("cfgLugar").value]}`; });
    $("cfgLogo").addEventListener("change", async e => {
      const f = e.target.files?.[0];
      if (!f) return;
      try { cfg.logo = await reducirLogo(f); cfgPreview(); }
      catch { toast("No se pudo leer esa imagen"); }
    });
    $("cfgLogoQuitar").addEventListener("click", () => { cfg.logo = null; $("cfgSolo").checked = false; cfgPreview(); });
    $("cfgForm").addEventListener("submit", e => { e.preventDefault(); cfgGuardar(); });
    $("cfgAbrir").addEventListener("click", () => { if (cfg.sel) abrirItem(cfg.sel); });
    $("cfgEliminar").addEventListener("click", () => {
      if (eliminarItem(cfg.sel)) { cfgNuevo(); renderCfgLista(); }
    });
    $("cfgClose").addEventListener("click", () => $("configModal").classList.add("hidden"));
    $("destConfig").addEventListener("click", () => abrirConfig(null, "destacado"));
    $("destConfig").addEventListener("keydown", e => { if (e.key === "Enter") abrirConfig(null, "destacado"); });
  }

  /* ---------- Arranque ---------- */
  window.addEventListener("DOMContentLoaded", () => {
    setTema(localStorage.getItem(KEYS.tema) || "azul");
    iniciarDias();
    iniciarDial();
    iniciarOrbita();
    renderTodo();
    renderNotas();
    renderCorreos();
    pintarAlb();
    tick();
    setInterval(tick, 1000);
    iniciarAnimaciones();
    iniciarTooltip();
    pintarCarpeta();
    restaurarCarpeta();
    setTimeout(() => responder(saludo()), 400);
    window.addEventListener("resize", () => updateSelection());

    $("temaAzul").addEventListener("click", () => setTema("azul"));
    $("temaRojo").addEventListener("click", () => setTema("rojo"));
    $("linkBadge").addEventListener("click", clicCarpeta);

    $("btnPrev").addEventListener("click", () => { activeIdx--; updateSelection(); });
    $("btnNext").addEventListener("click", () => { activeIdx++; updateSelection(); });
    const actual = () => orbita()[activeIdx];
    $("btnOpen").addEventListener("click", () => abrirItem(actual()));
    $("btnEdit").addEventListener("click", () => abrirConfig(actual() || null, "orbita"));
    $("btnDel").addEventListener("click", () => eliminarItem(actual()));

    iniciarOrganizador();
    iniciarConfig();

    // Barra de órdenes con sugerencias
    const inp = $("cmdInput");
    inp.addEventListener("input", sugerir);
    inp.addEventListener("keydown", e => {
      const ul = $("cmdSug");
      if (ul.classList.contains("hidden") || !sugs.length) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        sugSel = (sugSel + (e.key === "ArrowDown" ? 1 : -1) + sugs.length) % sugs.length;
        ul.querySelectorAll("li").forEach((li, i) => li.classList.toggle("sel", i === sugSel));
      } else if (e.key === "Tab") {
        e.preventDefault();
        const s = sugs[sugSel];
        inp.value = s.fill || (s.k === "ORDEN" ? s.t : `abre ${s.t}`);
        sugerir();
      } else if (e.key === "Escape") { ul.classList.add("hidden"); }
    });
    inp.addEventListener("blur", () => setTimeout(() => $("cmdSug").classList.add("hidden"), 150));
    $("cmdSug").addEventListener("mousedown", e => {
      const li = e.target.closest("li[data-i]");
      if (li) { e.preventDefault(); usarSug(+li.dataset.i); }
    });
    $("cmdForm").addEventListener("submit", e => {
      e.preventDefault();
      const ul = $("cmdSug");
      // Si hay una sugerencia elegida con flechas (distinta de la primera), se usa esa
      if (!ul.classList.contains("hidden") && sugSel > 0 && usarSug(sugSel)) return;
      ul.classList.add("hidden");
      ejecutarOrden(inp.value);
      inp.value = "";
    });

    // Dock inferior
    document.querySelectorAll("[data-dock]").forEach(b => b.addEventListener("click", () => {
      const a = b.dataset.dock;
      if (a === "apps") abrirModalApps("notas");
      else if (a === "album") abrirModalApps("album");
      else if (a === "carpeta") clicCarpeta();
      else if (a === "informe") abrirInforme();
      else if (a === "config") abrirConfig();
      else if (a === "tema") alternarTema();
      else if (a === "pantalla") pantallaCompleta();
    }));

    // Modales
    $("mClose").addEventListener("click", () => $("appsModal").classList.add("hidden"));
    $("infClose").addEventListener("click", () => $("informeModal").classList.add("hidden"));
    ["appsModal", "informeModal", "configModal"].forEach(id => $(id).addEventListener("click", e => { if (e.target.id === id) $(id).classList.add("hidden"); }));
    document.querySelectorAll(".modal-tabs button[data-tab]").forEach(b => b.addEventListener("click", () => abrirModalApps(b.dataset.tab)));

    // Notas en modal
    $("mNotaForm").addEventListener("submit", e => {
      e.preventDefault();
      const v = $("mNotaInput").value.trim();
      if (!v) return;
      notas.unshift({ id: Date.now(), texto: v, done: false });
      $("mNotaInput").value = "";
      saveJSON(KEYS.notas, notas); renderNotas(); tick();
    });

    // Correos en modal
    const dz = $("mMailDrop");
    ["dragenter", "dragover"].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.style.borderColor = "#fff"; }));
    ["dragleave", "drop"].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.style.borderColor = ""; }));
    dz.addEventListener("drop", e => {
      const files = [...(e.dataTransfer?.files || [])];
      const txt = e.dataTransfer?.getData("text");
      if (files.length) files.forEach(f => correos.unshift(f.name));
      else if (txt) correos.unshift(txt.slice(0, 80));
      saveJSON(KEYS.correos, correos); renderCorreos();
    });

    // Álbum en modal
    $("mAlbPrev").addEventListener("click", () => { albIdx = (albIdx - 1 + albumImgs.length) % albumImgs.length; pintarAlb(); });
    $("mAlbNext").addEventListener("click", () => { albIdx = (albIdx + 1) % albumImgs.length; pintarAlb(); });

    // Calculadora en modal
    let cExpr = "";
    document.querySelectorAll(".calc-keys button").forEach(b => b.addEventListener("click", () => {
      const k = b.dataset.k;
      if (k === "C") { cExpr = ""; $("mCalcVal").textContent = "0"; return; }
      if (k === "=") {
        try {
          const clean = cExpr.replace(/[^0-9+\-*/.()]/g, "");
          const r = Function(`"use strict"; return (${clean})`)();
          cExpr = String(Number.isFinite(r) ? +r.toFixed(8) : 0);
          $("mCalcVal").textContent = cExpr;
        } catch { $("mCalcVal").textContent = "Error"; cExpr = ""; }
        return;
      }
      cExpr += k;
      $("mCalcVal").textContent = cExpr;
    }));

    // Respaldo JSON
    $("mExport").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify({ items, notas, correos }, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "respaldo-jarvis-live.json";
      a.click();
    });
    $("mImport").addEventListener("change", async e => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const d = JSON.parse(await f.text());
        if (Array.isArray(d.items)) { items = d.items.map(it => ({ ...it, lugar: LUGARES.includes(it.lugar) ? it.lugar : "orbita" })); saveItems(); renderTodo(); }
        if (Array.isArray(d.notas)) { notas = d.notas; saveJSON(KEYS.notas, notas); renderNotas(); }
        if (Array.isArray(d.correos)) { correos = d.correos; saveJSON(KEYS.correos, correos); renderCorreos(); }
        tick();
        toast("Respaldo restaurado");
      } catch { toast("JSON inválido"); }
    });

    // Atajos de teclado
    document.addEventListener("keydown", e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); inp.focus(); inp.select(); return; }
      if (e.key === "Escape") { cerrarModales(); return; }
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const k = e.key.toLowerCase();
      if (e.key === "ArrowLeft") { activeIdx--; updateSelection(); }
      else if (e.key === "ArrowRight") { activeIdx++; updateSelection(); }
      else if (e.key === "Enter") { abrirItem(actual()); }
      else if (k === "c") abrirConfig();
      else if (e.key === "PageDown") irPagina(orgPag + 1);
      else if (e.key === "PageUp") irPagina(orgPag - 1);
      else if (e.key === " ") { e.preventDefault(); fraseNucleo(); }
      else if (k === "a") abrirModalApps("notas");
      else if (k === "t") alternarTema();
      else if (k === "i") abrirInforme();
      else if (k === "f") pantallaCompleta();
    });
  });
})();
