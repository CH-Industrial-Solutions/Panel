/* =====================================================================
   J.A.R.V.I.S. LIVE COCKPIT · motor (sin voz, sin Python)
   - Núcleo molecular 3D (canvas) que gira solo y se arrastra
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
  let items = loadJSON(KEYS.items, DEFAULT_ITEMS);
  let activeIdx = 0;
  let addTipo = "WEB";
  let editIdx = null;     // índice que se está editando en 05
  let addLogoData = null; // logo elegido en 05 (dataURL reducido)

  /* Guardado único de enlaces: navegador + carpeta (txt/csv) */
  function saveItems() {
    saveJSON(KEYS.items, items);
    programarArchivos();
  }

  const discHTML = it => it.logo ? `<img src="${esc(it.logo)}" alt="">` : esc(ini(it.nombre));

  function radioOrbita() {
    const w = $("orbitWrap")?.clientWidth || 440;
    return Math.round(w * 170 / 440);
  }

  function renderOrbital() {
    const ring = $("orbitRing");
    if (!ring) return;
    ring.innerHTML = "";
    items.forEach((it, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "orb-node" + (idx === activeIdx ? " active" : "") + (it.logo && it.solo ? " solo" : "");
      btn.dataset.tipNombre = it.nombre;
      btn.dataset.tipSub = it.url || it.tipo;
      btn.innerHTML = `<span class="orb-disc">${discHTML(it)}</span><span class="orb-label">${esc(it.nombre)}</span>`;
      btn.addEventListener("click", () => {
        if (idx === activeIdx) abrirItem(it);
        else { activeIdx = idx; updateSelection(); }
      });
      ring.appendChild(btn);
    });

    // Índice 06
    $("idxCount").textContent = String(items.length);
    $("indexList").innerHTML = items.map((it, i) => `
      <li class="${i === activeIdx ? "active" : ""}" data-i="${i}">
        <em>${String(i + 1).padStart(2, "0")}</em>
        <span>${esc(it.nombre)}</span>
        <small>${esc(it.tipo)}</small>
      </li>`).join("");
    $("indexList").querySelectorAll("li").forEach(li => {
      li.addEventListener("click", () => { activeIdx = +li.dataset.i; updateSelection(); });
      li.addEventListener("dblclick", () => abrirItem(items[+li.dataset.i]));
    });

    // Favoritos 03 (primeros 8)
    $("favGrid").innerHTML = items.slice(0, 8).map((it, i) => `
      <button type="button" class="fav-tile${it.logo && it.solo ? " solo" : ""}" data-fi="${i}" data-tip-nombre="${esc(it.nombre)}" data-tip-sub="${esc(it.url || it.tipo)}">
        <span class="fav-ico">${discHTML(it)}</span>
        <span class="fav-nom">${esc(it.nombre.length > 9 ? it.nombre.slice(0, 8) + "…" : it.nombre)}</span>
      </button>`).join("");
    $("favGrid").querySelectorAll("button").forEach(b => {
      b.addEventListener("click", () => abrirItem(items[+b.dataset.fi]));
    });

    updateSelection();
  }

  function updateSelection() {
    if (!items.length) return;
    activeIdx = (activeIdx + items.length) % items.length;
    const it = items[activeIdx];
    const R = radioOrbita();

    const step = 360 / items.length;
    const rot = -activeIdx * step;
    $("orbitRing").style.transform = `rotate(${rot}deg)`;
    document.querySelectorAll(".orb-node").forEach((el, i) => {
      const rad = (((i / items.length) * 360 - 90) * Math.PI) / 180;
      el.style.transform = `translate(${Math.cos(rad) * R}px, ${Math.sin(rad) * R}px) rotate(${-rot}deg)`;
      el.classList.toggle("active", i === activeIdx);
    });
    document.querySelectorAll("#indexList li").forEach((el, i) => el.classList.toggle("active", i === activeIdx));

    $("selBadge").innerHTML = discHTML(it);
    $("selNombre").textContent = it.nombre;
    $("selTipo").textContent = it.tipo;
    $("selUrl").textContent = it.url || "Sin ruta";
    $("orbitCounter").textContent = `${String(activeIdx + 1).padStart(2, "0")} / ${String(items.length).padStart(2, "0")}`;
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
      "# Formato: NOMBRE | TIPO | DIRECCIÓN",
      "# Puedes editar este archivo a mano: el panel lo lee al abrirse.",
      ""
    ];
    for (const t of ["WEB", "APP", "CARPETA"]) {
      const grupo = items.filter(it => (it.tipo || "WEB") === t);
      if (!grupo.length) continue;
      lineas.push(`## ${t}`);
      grupo.forEach(it => lineas.push(`${it.nombre} | ${t} | ${it.url || ""}`));
      lineas.push("");
    }
    const otros = items.filter(it => !["WEB", "APP", "CARPETA"].includes(it.tipo || "WEB"));
    otros.forEach(it => lineas.push(`${it.nombre} | ${it.tipo} | ${it.url || ""}`));
    return lineas.join("\r\n");
  }

  function textoCSV() {
    const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const filas = ["sep=,", "Nombre,Tipo,Direccion"];
    items.forEach(it => filas.push([q(it.nombre), q(it.tipo), q(it.url)].join(",")));
    return "\ufeff" + filas.join("\r\n");
  }

  function parseTXT(txt) {
    const out = [];
    for (const raw of txt.split(/\r?\n/)) {
      const l = raw.trim();
      if (!l || l.startsWith("#")) continue;
      const p = l.split("|").map(s => s.trim());
      if (!p[0]) continue;
      const tipo = (p[1] || "WEB").toUpperCase();
      out.push({ nombre: p[0].slice(0, 40), tipo: ["WEB", "APP", "CARPETA"].includes(tipo) ? tipo : "WEB", url: p.slice(2).join(" | ") });
    }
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
      items = leidos.map(it => {
        const prev = logos.get(norm(it.nombre));
        return prev && prev.logo ? { ...it, logo: prev.logo, solo: prev.solo } : it;
      });
      activeIdx = 0;
      saveJSON(KEYS.items, items);
      renderOrbital(); tick();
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

  /* Núcleo molecular: esfera de puntos conectados (fibonacci) con giro y arrastre */
  const orb = { pts: [], rx: -0.35, ry: 0, vx: 0, vy: 0.0045, drag: false, lx: 0, ly: 0, movio: false };
  function iniciarOrbe() {
    const N = 170, golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = golden * i;
      orb.pts.push([Math.cos(th) * r, y, Math.sin(th) * r]);
    }
    // Pares de vecinos cercanos (se calculan una vez)
    orb.pares = [];
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      const a = orb.pts[i], b = orb.pts[j];
      const d = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
      if (d < 0.085) orb.pares.push([i, j]);
    }
    const c = $("orbCanvas");
    c.addEventListener("pointerdown", e => { orb.drag = true; orb.movio = false; orb.lx = e.clientX; orb.ly = e.clientY; c.setPointerCapture(e.pointerId); });
    c.addEventListener("pointermove", e => {
      if (!orb.drag) return;
      const dx = e.clientX - orb.lx, dy = e.clientY - orb.ly;
      if (Math.abs(dx) + Math.abs(dy) > 2) orb.movio = true;
      orb.ry += dx * 0.01; orb.rx += dy * 0.01;
      orb.vy = dx * 0.002; orb.vx = dy * 0.002;
      orb.lx = e.clientX; orb.ly = e.clientY;
    });
    c.addEventListener("pointerup", () => {
      orb.drag = false;
      if (!orb.movio) fraseNucleo();
    });
  }

  function drawOrb(ctx, w, h, t) {
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.42;
    const ac = accentHex();
    ctx.clearRect(0, 0, w, h);
    if (!orb.drag) {
      orb.ry += orb.vy * (activo ? 3 : 1);
      orb.rx += orb.vx;
      orb.vx *= 0.96;
      orb.vy += (0.0045 - orb.vy) * 0.02; // vuelve al giro normal
    }
    const cxr = Math.cos(orb.rx), sxr = Math.sin(orb.rx), cyr = Math.cos(orb.ry), syr = Math.sin(orb.ry);
    const pulso = 1 + Math.sin(t * (activo ? 7 : 1.6)) * (activo ? 0.035 : 0.015);
    const P = orb.pts.map(([x, y, z]) => {
      const x1 = x * cyr + z * syr, z1 = -x * syr + z * cyr;
      const y2 = y * cxr - z1 * sxr, z2 = y * sxr + z1 * cxr;
      return [cx + x1 * R * pulso, cy + y2 * R * pulso, z2];
    });
    // Halo
    const g = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R * 1.25);
    g.addColorStop(0, ac + "55"); g.addColorStop(0.55, ac + "14"); g.addColorStop(1, "transparent");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.25, 0, Math.PI * 2); ctx.fill();
    // Enlaces
    ctx.strokeStyle = ac; ctx.lineWidth = 0.7;
    for (const [i, j] of orb.pares) {
      const a = P[i], b = P[j], z = (a[2] + b[2]) / 2;
      ctx.globalAlpha = 0.08 + (z + 1) * 0.22;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    // Nodos
    ctx.fillStyle = "#fff";
    for (const p of P) {
      const k = (p[2] + 1) / 2;
      ctx.globalAlpha = 0.25 + k * 0.75;
      ctx.beginPath(); ctx.arc(p[0], p[1], 0.8 + k * 1.9, 0, Math.PI * 2); ctx.fill();
    }
    // Anillo ecuatorial que gira
    ctx.globalAlpha = 0.55; ctx.strokeStyle = ac; ctx.lineWidth = 1.4;
    ctx.setLineDash([10, 8]); ctx.lineDashOffset = -t * 30;
    ctx.beginPath(); ctx.ellipse(cx, cy, R * 1.1, R * 0.32, -0.35, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = 1;
  }

  let activo = false, activoT = null;
  function marcarActivo(ms) {
    activo = true;
    $("coreSub").textContent = "PROCESANDO";
    clearTimeout(activoT);
    activoT = setTimeout(() => { activo = false; $("coreSub").textContent = "EN ESPERA"; }, ms);
  }

  function iniciarAnimaciones() {
    const radarC = $("radarCanvas"), globeC = $("globeCanvas"), waveC = $("waveCanvas"), orbC = $("orbCanvas");
    const rCtx = radarC?.getContext("2d"), gCtx = globeC?.getContext("2d"), wCtx = waveC?.getContext("2d"), oCtx = orbC?.getContext("2d");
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
      if (oCtx) drawOrb(oCtx, orbC.width, orbC.height, t);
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
      responder("Órdenes: abre <enlace> · nota <texto> · buscar <texto> · youtube <texto> · informe · notas · album · calculadora · carpeta · pantalla completa · tema rojo/azul · hora.");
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
    if (match) { activeIdx = items.indexOf(match); updateSelection(); abrirItem(match); return; }

    responder(`No encontré «${q}» entre sus enlaces. Use «buscar ${q}» para buscarlo en la web, señor.`);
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
      .map(it => ({ k: it.tipo, t: it.nombre, s: it.url || "", run: () => { activeIdx = items.indexOf(it); updateSelection(); abrirItem(it); } }));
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
    const porTipo = ["WEB", "APP", "CARPETA"].map(t => [t, items.filter(it => it.tipo === t).length]);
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
          <h4>Enlaces por tipo</h4>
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
  const cerrarModales = () => { $("appsModal").classList.add("hidden"); $("informeModal").classList.add("hidden"); };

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

  function setTipo(t) {
    addTipo = t;
    document.querySelectorAll(".seg-tabs button").forEach(x => x.classList.toggle("active", x.dataset.tipo === t));
  }

  function modoEditar(idx) {
    const it = items[idx];
    if (!it) return;
    editIdx = idx;
    $("addNombre").value = it.nombre;
    $("addUrl").value = it.url || "";
    setTipo(it.tipo || "WEB");
    addLogoData = it.logo || null;
    $("addSolo").checked = !!it.solo;
    $("addLogoTxt").textContent = it.logo ? "✓ LOGO (CAMBIAR)" : "⊕ LOGO (OPCIONAL)";
    $("addTitulo").textContent = `Editar · ${it.nombre}`;
    $("addSubmit").textContent = "✓ GUARDAR CAMBIOS";
    $("addCancel").classList.remove("hidden");
    $("addNombre").focus();
  }

  function limpiarForm() {
    editIdx = null; addLogoData = null;
    $("addNombre").value = ""; $("addUrl").value = ""; $("addSolo").checked = false; $("addLogo").value = "";
    $("addLogoTxt").textContent = "⊕ LOGO (OPCIONAL)";
    $("addTitulo").textContent = "Agregar enlace";
    $("addSubmit").textContent = "+ AGREGAR AL ORGANIZADOR";
    $("addCancel").classList.add("hidden");
  }

  /* ---------- Arranque ---------- */
  window.addEventListener("DOMContentLoaded", () => {
    setTema(localStorage.getItem(KEYS.tema) || "azul");
    iniciarDias();
    iniciarDial();
    iniciarOrbe();
    renderOrbital();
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
    $("btnOpen").addEventListener("click", () => abrirItem(items[activeIdx]));
    $("btnEdit").addEventListener("click", () => modoEditar(activeIdx));
    $("btnDel").addEventListener("click", () => {
      if (items.length <= 1) { toast("Deja al menos un acceso"); return; }
      const it = items[activeIdx];
      if (!confirm(`¿Eliminar «${it.nombre}» del organizador?`)) return;
      items.splice(activeIdx, 1);
      activeIdx = Math.max(0, activeIdx - 1);
      if (editIdx != null) limpiarForm();
      saveItems(); renderOrbital(); tick();
      toast(`Eliminado: ${it.nombre}`);
    });

    // 05 Agregar / editar
    document.querySelectorAll(".seg-tabs button").forEach(b => b.addEventListener("click", () => setTipo(b.dataset.tipo)));
    $("addLogo").addEventListener("change", async e => {
      const f = e.target.files?.[0];
      if (!f) return;
      try { addLogoData = await reducirLogo(f); $("addLogoTxt").textContent = `✓ ${f.name}`; }
      catch { toast("No se pudo leer esa imagen"); }
    });
    $("addCancel").addEventListener("click", limpiarForm);
    $("addForm").addEventListener("submit", e => {
      e.preventDefault();
      const nombre = $("addNombre").value.trim();
      const url = $("addUrl").value.trim();
      if (!nombre) return;
      const datos = { nombre, tipo: addTipo, url };
      if (addLogoData) { datos.logo = addLogoData; datos.solo = $("addSolo").checked; }
      if (editIdx != null) {
        items[editIdx] = datos;
        activeIdx = editIdx;
        responder(`Enlace «${nombre}» actualizado, señor.`);
      } else {
        items.push(datos);
        activeIdx = items.length - 1;
        responder(`Acceso «${nombre}» agregado al organizador.`);
      }
      limpiarForm();
      saveItems(); renderOrbital(); tick();
    });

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
      else if (a === "tema") alternarTema();
      else if (a === "pantalla") pantallaCompleta();
    }));

    // Modales
    $("mClose").addEventListener("click", () => $("appsModal").classList.add("hidden"));
    $("infClose").addEventListener("click", () => $("informeModal").classList.add("hidden"));
    ["appsModal", "informeModal"].forEach(id => $(id).addEventListener("click", e => { if (e.target.id === id) $(id).classList.add("hidden"); }));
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
        if (Array.isArray(d.items)) { items = d.items; saveItems(); renderOrbital(); }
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
      else if (e.key === "Enter") { abrirItem(items[activeIdx]); }
      else if (e.key === " ") { e.preventDefault(); fraseNucleo(); }
      else if (k === "a") abrirModalApps("notas");
      else if (k === "t") alternarTema();
      else if (k === "i") abrirInforme();
      else if (k === "f") pantallaCompleta();
    });
  });
})();
