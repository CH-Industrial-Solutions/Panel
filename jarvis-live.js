/* =====================================================================
   J.A.R.V.I.S. LIVE COCKPIT · Engine animado 60fps
   - Radar con barrido y objetivos
   - Globo terráqueo 3D wireframe girando + satélites
   - Onda de actividad en vivo
   - Espectro de voz reactivo
   - Flujo de datos hexadecimal en vivo
   - Carrusel orbital rotativo (← / → / clic en índice)
   - Comandos en español + Voz + Tema AZUL / ROJO
   - Notas, Correos, Álbum, Calculadora y Respaldo JSON en modal APPS
   ===================================================================== */
(function () {
  const $ = id => document.getElementById(id);
  const startMs = Date.now();
  const CIRC = 2 * Math.PI * 28; // r=28 -> 175.9
  const MESES = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];
  const DIAS = ["DOMINGO", "LUNES", "MARTES", "MIÉRCOLES", "JUEVES", "VIERNES", "SÁBADO"];

  const KEYS = {
    tema: "jv_tema_v1",
    items: "jv_items_v1",
    notas: "jv_notas_v1",
    correos: "jv_correos_v1"
  };

  function loadJSON(k, fb) {
    try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : fb; } catch { return fb; }
  }
  function saveJSON(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
  }
  function esc(s) {
    return String(s || "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }
  function ini(s) {
    return (s || "?").trim().split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase();
  }

  let toastTimer = null;
  function toast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add("hidden"), 2400);
  }

  function accentHex() {
    return document.documentElement.dataset.tema === "rojo" ? "#ff3838" : "#00d8ff";
  }

  /* ---------- Tema AZUL / ROJO ---------- */
  function setTema(tema) {
    const t = tema === "rojo" ? "rojo" : "azul";
    document.documentElement.dataset.tema = t;
    $("temaAzul")?.classList.toggle("active", t === "azul");
    $("temaRojo")?.classList.toggle("active", t === "rojo");
    localStorage.setItem(KEYS.tema, t);
  }

  /* ---------- Reloj + regla de días ---------- */
  function iniciarDias() {
    const hoy = new Date().getDate();
    $("dayStrip").innerHTML = Array.from({ length: 31 }, (_, i) => {
      const d = i + 1;
      return `<span class="${d === hoy ? "hoy" : ""}">${String(d).padStart(2, "0")}</span>`;
    }).join("");
  }

  let batPct = 100;
  let batCharging = true;
  if (typeof navigator.getBattery === "function") {
    navigator.getBattery().then(b => {
      const upd = () => { batPct = Math.round(b.level * 100); batCharging = b.charging; };
      upd();
      b.addEventListener("levelchange", upd);
      b.addEventListener("chargingchange", upd);
    }).catch(() => {});
  }

  function setGauge(arcId, valId, pct, label) {
    const a = $(arcId), v = $(valId);
    const p = Math.max(0, Math.min(100, Math.round(pct)));
    if (a) {
      a.style.strokeDasharray = String(CIRC);
      a.style.strokeDashoffset = String(CIRC * (1 - p / 100));
    }
    if (v) v.textContent = label != null ? label : `${p}%`;
  }

  function tick() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const ss = String(now.getSeconds()).padStart(2, "0");
    $("clockMain").innerHTML = `${hh}:${mm}<sup>${ss}</sup>`;
    $("clockDate").textContent = `${DIAS[now.getDay()]} · ${now.getDate()} DE ${MESES[now.getMonth()]} · ${now.getFullYear()}`;

    const sec = Math.floor((Date.now() - startMs) / 1000);
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    $("statSession").textContent = h ? `${h}h ${m}m` : `${m}m ${s}s`;
    $("statEstado").textContent = navigator.onLine ? "EN LÍNEA" : "SIN RED";

    if (performance && performance.memory && performance.memory.usedJSHeapSize) {
      const pctMem = (performance.memory.usedJSHeapSize / performance.memory.jsHeapSizeLimit) * 100;
      const mb = Math.round(performance.memory.usedJSHeapSize / 1048576);
      setGauge("gRamArc", "gRamVal", pctMem, `${Math.max(1, Math.round(pctMem))}%`);
      $("statMem").textContent = `${mb} MB`;
    } else {
      setGauge("gRamArc", "gRamVal", 28, "LOCAL");
      $("statMem").textContent = "IDB";
    }

    const totalN = notas.length || 0;
    const hechasN = notas.filter(n => n.done).length;
    const pctN = totalN ? (hechasN / totalN) * 100 : 0;
    setGauge("gNotasArc", "gNotasVal", pctN, `${Math.round(pctN)}%`);
    setGauge("gAccArc", "gAccVal", Math.min(100, (items.length / 12) * 100), `${items.length}`);
    setGauge("gBatArc", "gBatVal", batPct, `${batPct}%${batCharging ? "⚡" : ""}`);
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

  function renderOrbital() {
    const ring = $("orbitRing");
    if (!ring) return;
    ring.innerHTML = "";
    const n = items.length || 1;
    const radius = 170;

    items.forEach((it, idx) => {
      const deg = (idx / n) * 360 - 90; // 0 => arriba
      const rad = (deg * Math.PI) / 180;
      const x = Math.cos(rad) * radius;
      const y = Math.sin(rad) * radius;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "orb-node" + (idx === activeIdx ? " active" : "");
      btn.style.transform = `translate(${x}px, ${y}px)`;
      btn.innerHTML = `<span class="orb-disc">${esc(ini(it.nombre))}</span><span class="orb-label">${esc(it.nombre)}</span>`;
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
      </li>
    `).join("");
    $("indexList").querySelectorAll("li").forEach(li => {
      li.addEventListener("click", () => { activeIdx = +li.dataset.i; updateSelection(); });
    });

    // Favoritos 03 (primeros 8)
    $("favGrid").innerHTML = items.slice(0, 8).map((it, i) => `
      <button type="button" class="fav-tile" data-fi="${i}">
        <span class="fav-ico">${esc(ini(it.nombre))}</span>
        <span>${esc(it.nombre.slice(0, 9))}</span>
      </button>
    `).join("");
    $("favGrid").querySelectorAll("button").forEach(b => {
      b.addEventListener("click", () => abrirItem(items[+b.dataset.fi]));
    });

    updateSelection();
  }

  function updateSelection() {
    if (!items.length) return;
    activeIdx = (activeIdx + items.length) % items.length;
    const it = items[activeIdx];

    // Rotar suavemente el anillo para llevar activeIdx a la posición superior (12 en punto)
    const step = 360 / items.length;
    const rot = -activeIdx * step;
    $("orbitRing").style.transform = `rotate(${rot}deg)`;

    // Contrarrotar cada nodo para que el texto siga derecho
    document.querySelectorAll(".orb-node").forEach((el, i) => {
      const deg = (i / items.length) * 360 - 90;
      const rad = (deg * Math.PI) / 180;
      const x = Math.cos(rad) * 170;
      const y = Math.sin(rad) * 170;
      el.style.transform = `translate(${x}px, ${y}px) rotate(${-rot}deg)`;
      el.classList.toggle("active", i === activeIdx);
    });

    document.querySelectorAll("#indexList li").forEach((el, i) => el.classList.toggle("active", i === activeIdx));

    $("selBadge").textContent = ini(it.nombre);
    $("selNombre").textContent = it.nombre;
    $("selTipo").textContent = it.tipo;
    $("selUrl").textContent = it.url || "Sin ruta";
    $("orbitCounter").textContent = `${String(activeIdx + 1).padStart(2, "0")} / ${String(items.length).padStart(2, "0")}`;
  }

  function abrirItem(it) {
    if (!it) return;
    if (it.url === "#calc") { abrirModalApps("calc"); return; }
    if (it.url === "#notas") { abrirModalApps("notas"); return; }
    if (it.url && /^https?:\/\//i.test(it.url)) {
      window.open(it.url, "_blank", "noopener");
      hablarStatus(`Abriendo ${it.nombre}, señor.`);
    } else {
      toast(`Enlace listo: ${it.url || it.nombre}`);
    }
  }

  /* ---------- Animaciones en vivo (Canvas throttled ~30fps, se pausa oculto) ---------- */
  // 1) Radar con barrido y objetivos
  const blips = [
    { a: 0.9, r: 0.55 }, { a: 2.3, r: 0.72 }, { a: 4.1, r: 0.42 }, { a: 5.2, r: 0.80 }
  ];
  function drawRadar(ctx, w, h, t) {
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 4;
    const ac = accentHex();
    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = ac;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 1;
    [0.33, 0.66, 1].forEach(k => { ctx.beginPath(); ctx.arc(cx, cy, R * k, 0, Math.PI * 2); ctx.stroke(); });
    ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();

    // Barrido
    const ang = t * 1.4;
    ctx.globalAlpha = 0.26;
    ctx.fillStyle = ac;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, R, ang - 0.55, ang);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R);
    ctx.stroke();

    // Blips pulsantes
    blips.forEach((b, i) => {
      const bx = cx + Math.cos(b.a) * R * b.r;
      const by = cy + Math.sin(b.a) * R * b.r;
      const pulse = 0.4 + 0.6 * Math.abs(Math.sin(t * 2 + i));
      ctx.globalAlpha = pulse;
      ctx.fillStyle = ac;
      ctx.beginPath();
      ctx.arc(bx, by, 2.2 + pulse * 1.2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  // 2) Globo terráqueo 3D wireframe girando
  function drawGlobe(ctx, w, h, t) {
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 5;
    const ac = accentHex();
    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = ac;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.55;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();

    // Latitudes
    ctx.globalAlpha = 0.24;
    [-0.6, -0.3, 0, 0.3, 0.6].forEach(lat => {
      const ry = R * Math.sqrt(1 - lat * lat);
      ctx.beginPath();
      ctx.ellipse(cx, cy + lat * R, ry, ry * 0.28, 0, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Longitudes giratorias
    ctx.globalAlpha = 0.35;
    for (let i = 0; i < 6; i++) {
      const phase = ((t * 0.55 + i / 6) % 1) * Math.PI;
      const rx = Math.abs(Math.cos(phase)) * R;
      ctx.beginPath();
      ctx.ellipse(cx, cy, Math.max(1, rx), R, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Satélites orbitando
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#fff";
    for (let s = 0; s < 4; s++) {
      const a = t * (0.9 + s * 0.2) + s * 1.5;
      const sx = cx + Math.cos(a) * (R + 2);
      const sy = cy + Math.sin(a * 0.7) * (R * 0.55);
      ctx.beginPath(); ctx.arc(sx, sy, 2, 0, Math.PI * 2); ctx.fill();
    }
  }

  // 3) Onda de actividad continua
  function drawWave(ctx, w, h, t) {
    const ac = accentHex();
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = ac;
    ctx.globalAlpha = 0.14;
    ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();

    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let x = 0; x < w; x += 3) {
      const y = h / 2 + Math.sin(x * 0.055 + t * 3) * 8 + Math.sin(x * 0.14 - t * 2) * 4;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  let isSpeaking = false;
  function iniciarAnimaciones() {
    const radarC = $("radarCanvas"), globeC = $("globeCanvas"), waveC = $("waveCanvas");
    const rCtx = radarC?.getContext("2d"), gCtx = globeC?.getContext("2d"), wCtx = waveC?.getContext("2d");

    // Crear 22 barras de espectro de voz
    const vb = $("voiceBars");
    const bars = [];
    if (vb) {
      for (let i = 0; i < 22; i++) {
        const el = document.createElement("i");
        vb.appendChild(el);
        bars.push(el);
      }
    }

    let last = 0, lastStream = 0;
    const streamEl = $("dataStream");
    const tags = ["SYS", "CPU", "NET", "MEM", "ACK", "SYN", "ARC"];

    function frame(ts) {
      requestAnimationFrame(frame);
      if (document.hidden || ts - last < 38) return; // ~26 fps ultra-fluido sin calentar GPU
      last = ts;
      const t = ts / 1000;

      if (rCtx) drawRadar(rCtx, radarC.width, radarC.height, t);
      if (gCtx) drawGlobe(gCtx, globeC.width, globeC.height, t);
      if (wCtx) drawWave(wCtx, waveC.width, waveC.height, t);

      // Espectro de voz vivo
      for (let i = 0; i < bars.length; i++) {
        const amp = isSpeaking
          ? 28 + Math.abs(Math.sin(t * 14 + i * 0.6)) * 70
          : 12 + Math.abs(Math.sin(t * 3.2 + i * 0.45)) * 32;
        bars[i].style.height = `${Math.round(amp)}%`;
      }

      // Flujo hexadecimal en vivo cada 450ms
      if (streamEl && ts - lastStream > 450) {
        lastStream = ts;
        const hex = Math.floor(Math.random() * 0xffffff).toString(16).toUpperCase().padStart(6, "0");
        const tag = tags[Math.floor(Math.random() * tags.length)];
        const line = document.createElement("div");
        line.innerHTML = `<b>${tag}</b> 0x${hex} · OK`;
        streamEl.appendChild(line);
        while (streamEl.children.length > 6) streamEl.removeChild(streamEl.firstChild);
      }
    }
    requestAnimationFrame(frame);
  }

  /* ---------- Voz & Órdenes en español ---------- */
  function hablarStatus(texto, speakVoice = false) {
    $("jarvisLine").textContent = texto;
    if (speakVoice && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(texto);
      u.lang = "es-MX";
      u.rate = 0.98;
      isSpeaking = true;
      $("coreSub").textContent = "HABLANDO";
      u.onend = () => { isSpeaking = false; $("coreSub").textContent = "EN ESPERA"; };
      u.onerror = () => { isSpeaking = false; $("coreSub").textContent = "EN ESPERA"; };
      window.speechSynthesis.speak(u);
    } else {
      isSpeaking = true;
      setTimeout(() => { isSpeaking = false; }, 1200);
    }
  }

  function ejecutarOrden(raw) {
    const q = (raw || "").trim();
    if (!q) return;
    const l = q.toLowerCase();

    if (l.includes("rojo")) { setTema("rojo"); hablarStatus("Modo táctico rojo activado, señor."); return; }
    if (l.includes("azul")) { setTema("azul"); hablarStatus("Modo Stark azul restaurado, señor."); return; }
    if (l.startsWith("nueva nota ") || l.startsWith("nota ")) {
      const txt = q.replace(/^(nueva\s+)?nota\s+/i, "").trim();
      if (txt) {
        notas.unshift({ id: Date.now(), texto: txt, done: false });
        saveJSON(KEYS.notas, notas);
        renderNotas();
        tick();
        hablarStatus(`Nota guardada: «${txt}».`);
        return;
      }
    }
    if (l.includes("apps") || l.includes("notas") || l.includes("correo")) { abrirModalApps("notas"); return; }
    if (l.includes("album") || l.includes("álbum") || l.includes("fotos")) { abrirModalApps("album"); return; }
    if (l.includes("calculadora")) { abrirModalApps("calc"); return; }

    // Buscar coincidencia en accesos
    const match = items.find(it => l.includes(it.nombre.toLowerCase()));
    if (match) { abrirItem(match); return; }

    // Por defecto: buscar en Google
    hablarStatus(`Buscando «${q}» en la web, señor.`);
    window.open(`https://www.google.com/search?q=${encodeURIComponent(q)}`, "_blank", "noopener");
  }

  /* ---------- Notas, Correos, Álbum, Calculadora (Modal APPS) ---------- */
  let notas = loadJSON(KEYS.notas, [
    { id: 1, texto: "Revisar accesos orbitales", done: false },
    { id: 2, texto: "Subir J.A.R.V.I.S. Live a GitHub", done: false },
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
      </li>
    `).join("");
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

  /* ---------- Arranque ---------- */
  window.addEventListener("DOMContentLoaded", () => {
    setTema(localStorage.getItem(KEYS.tema) || "azul");
    iniciarDias();
    renderOrbital();
    renderNotas();
    renderCorreos();
    pintarAlb();
    tick();
    setInterval(tick, 1000);
    iniciarAnimaciones();

    $("temaAzul").addEventListener("click", () => setTema("azul"));
    $("temaRojo").addEventListener("click", () => setTema("rojo"));

    $("btnPrev").addEventListener("click", () => { activeIdx--; updateSelection(); });
    $("btnNext").addEventListener("click", () => { activeIdx++; updateSelection(); });
    $("btnOpen").addEventListener("click", () => abrirItem(items[activeIdx]));
    $("btnDel").addEventListener("click", () => {
      if (items.length <= 1) { toast("Deja al menos un acceso"); return; }
      const rem = items.splice(activeIdx, 1)[0];
      activeIdx = Math.max(0, activeIdx - 1);
      saveJSON(KEYS.items, items);
      renderOrbital();
      tick();
      toast(`Eliminado: ${rem.nombre}`);
    });

    // 05 Agregar enlace
    document.querySelectorAll(".seg-tabs button").forEach(b => b.addEventListener("click", () => {
      document.querySelectorAll(".seg-tabs button").forEach(x => x.classList.remove("active"));
      b.classList.add("active");
      addTipo = b.dataset.tipo;
    }));
    $("addForm").addEventListener("submit", e => {
      e.preventDefault();
      const nombre = $("addNombre").value.trim();
      const url = $("addUrl").value.trim();
      if (!nombre) return;
      items.push({ nombre, tipo: addTipo, url });
      activeIdx = items.length - 1;
      saveJSON(KEYS.items, items);
      $("addNombre").value = "";
      $("addUrl").value = "";
      renderOrbital();
      tick();
      hablarStatus(`Acceso «${nombre}» agregado al organizador.`);
    });

    // Centro JARVIS + botón Voz
    $("orbitCore").addEventListener("click", () => {
      const frases = Array.isArray(window.FRASES_USUARIO) && window.FRASES_USUARIO.length
        ? window.FRASES_USUARIO
        : [{ t: "Buenas, señor. Todos los módulos operativos." }];
      hablarStatus(frases[Math.floor(Math.random() * frases.length)].t, true);
    });
    $("btnVoz").addEventListener("click", () => $("orbitCore").click());

    // Barra de órdenes
    $("cmdForm").addEventListener("submit", e => {
      e.preventDefault();
      ejecutarOrden($("cmdInput").value);
      $("cmdInput").value = "";
    });

    // Modal APPS
    $("btnApps").addEventListener("click", () => abrirModalApps("notas"));
    $("mClose").addEventListener("click", () => $("appsModal").classList.add("hidden"));
    $("appsModal").addEventListener("click", e => { if (e.target.id === "appsModal") $("appsModal").classList.add("hidden"); });
    document.querySelectorAll(".modal-tabs button[data-tab]").forEach(b => {
      b.addEventListener("click", () => abrirModalApps(b.dataset.tab));
    });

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
        if (Array.isArray(d.items)) { items = d.items; saveJSON(KEYS.items, items); renderOrbital(); }
        if (Array.isArray(d.notas)) { notas = d.notas; saveJSON(KEYS.notas, notas); renderNotas(); }
        if (Array.isArray(d.correos)) { correos = d.correos; saveJSON(KEYS.correos, correos); renderCorreos(); }
        tick();
        toast("Respaldo restaurado");
      } catch { toast("JSON inválido"); }
    });

    // Atajos de teclado (← → Enter Espacio A T Esc)
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") { $("appsModal").classList.add("hidden"); return; }
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowLeft") { activeIdx--; updateSelection(); }
      else if (e.key === "ArrowRight") { activeIdx++; updateSelection(); }
      else if (e.key === "Enter") { abrirItem(items[activeIdx]); }
      else if (e.key === " ") { e.preventDefault(); $("orbitCore").click(); }
      else if (e.key.toLowerCase() === "a") { abrirModalApps("notas"); }
      else if (e.key.toLowerCase() === "t") { setTema(document.documentElement.dataset.tema === "azul" ? "rojo" : "azul"); }
    });
  });
})();
