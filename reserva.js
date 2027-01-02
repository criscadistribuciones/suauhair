// Reserva de citas en suauhair.es. Las horas y las citas están en la agenda del salón (app.suauhair.es, src/worker.js del proyecto byerizos).
// Si la agenda no contesta o las reservas están cerradas (SITIO_CERRADO), en su lugar sale el enlace de WhatsApp.
(() => {
  const API = window.SUAU_API ?? "https://app.suauhair.es";
  const $ = (s) => document.querySelector(s), form = $("#reserva");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  const dia = (f) => new Date(f + "T12:00:00"), txt = (f, o) => dia(f).toLocaleDateString("es-ES", o);
  const largo = (f) => txt(f, { weekday: "long", day: "numeric", month: "long" });
  const SERV = {
    alisado: { api: "alisado", nombre: "Alisado completo", precio: () => "según tu pelo" },
    retoque: { api: "alisado", nombre: "Retoque de raíz", precio: () => { const v = Object.values(e.retoque || {}); return v.length ? `de ${Math.min(...v)} a ${Math.max(...v)}\u00a0€` : ""; } },
    botox: { api: "botox", nombre: "Bótox capilar", precio: () => (e.precios?.botox ? `${e.precios.botox} €` : "") },
    spa: { api: "spa", nombre: "Spa capilar", precio: () => (e.precios?.spa ? `${e.precios.spa} €` : "") },
  };
  const e = { servicio: null, dias: {}, mes: null, fecha: null, hora: null, meses: null, ella: null, opciones: [], clave: "", turno: 0 };

  const pedir = async (ruta, cuerpo) => {
    const r = await fetch(API + ruta, cuerpo && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
    return { estado: r.status, ok: r.ok, ...(await r.json().catch(() => ({}))) };
  };
  const cerrada = () => { form.hidden = true; $("#reserva-wa").hidden = false; };

  // ---------- servicio, día y hora ----------
  function pintarServicios() {
    $("#r-servicios").innerHTML = Object.entries(SERV).map(([k, s]) => `<label class="r-op"><input type="radio" name="servicio" value="${k}"${k === e.servicio ? " checked" : ""}><span>${s.nombre}</span><b>${s.precio()}</b></label>`).join("");
  }
  async function cargar() {
    const turno = ++e.turno, s = SERV[e.servicio];
    try {
      const d = await pedir("/api/disponibilidad" + (s ? "?servicio=" + s.api : ""));
      if (turno !== e.turno) return;
      if (!d.ok) return cerrada();
      Object.assign(e, { dias: d.dias || {}, precios: d.precios, retoque: d.retoque, senal: d.senal });
    } catch { if (turno === e.turno) cerrada(); return; }
    if (!e.dias[e.fecha]?.includes(e.hora)) e.hora = null;
    if (!e.dias[e.fecha]) e.fecha = null;
    pintarServicios();
    pintarDias();
    resumen();
  }
  function pintarDias() {
    if (!e.servicio) { $("#r-meses").innerHTML = ""; $("#r-dias").innerHTML = `<p class="r-nota">Elige primero un servicio.</p>`; $("#r-horas").innerHTML = ""; return; }
    const fechas = Object.keys(e.dias).sort(), meses = [...new Set(fechas.map((f) => f.slice(0, 7)))];
    if (!fechas.length) { $("#r-meses").innerHTML = ""; $("#r-horas").innerHTML = ""; $("#r-dias").innerHTML = `<p class="r-nota">Ahora mismo no quedan horas libres. Apúntate a la lista de espera y te avisamos.</p>`; return; }
    if (!meses.includes(e.mes)) e.mes = e.fecha ? e.fecha.slice(0, 7) : meses[0];
    const boton = (clase, dato, v, on, html) => `<button type="button" class="${clase}" data-${dato}="${v}" aria-pressed="${on}">${html}</button>`;
    $("#r-meses").innerHTML = meses.map((m) => boton("r-chip", "mes", m, m === e.mes, txt(m + "-01", { month: "long" }))).join("");
    $("#r-dias").innerHTML = fechas.filter((f) => f.startsWith(e.mes)).map((f) => boton("r-dia", "fecha", f, f === e.fecha, `<small>${txt(f, { weekday: "short" })}</small><b>${dia(f).getDate()}</b>`)).join("");
    $("#r-horas").innerHTML = e.fecha ? e.dias[e.fecha].map((h) => boton("r-chip", "hora", h, h === e.hora, h)).join("") : `<p class="r-nota">Elige un día y te enseñamos las horas.</p>`;
  }
  // Meses naturales desde su último alisado, si la hemos reconocido
  const mesesFicha = () => { const a = e.ella?.alisado; return a && e.fecha ? +e.fecha.slice(0, 4) * 12 + +e.fecha.slice(5, 7) - (+a.slice(0, 4) * 12 + +a.slice(5, 7)) : null; };
  function resumen() {
    const s = SERV[e.servicio], ficha = mesesFicha(), m = e.retoque?.[ficha] ? ficha : e.meses;
    $("#r-retoque").hidden = e.servicio !== "retoque";
    $("#r-meses-caja").hidden = !!e.retoque?.[ficha];
    $("#r-retoque-nota").textContent = e.servicio !== "retoque" ? "" : e.retoque?.[ficha] ? `Para el día de tu cita habrán pasado ${ficha} ${ficha === 1 ? "mes" : "meses"} desde tu último alisado.`
      : e.meses === 7 ? "Cuando han pasado más de 6 meses toca alisado completo. Elige «Alisado completo», por favor." : "Solo alisamos lo que ha crecido. El precio depende de los meses que hayan pasado: lo confirmamos en el salón.";
    $("#s-servicio").textContent = s ? s.nombre : "—";
    $("#s-fecha").textContent = e.fecha && e.hora ? `${largo(e.fecha)}, ${e.hora}` : "—";
    $("#s-precio").textContent = !s ? "—" : e.servicio === "retoque" && e.retoque?.[m] ? `${e.retoque[m]} €` : s.precio();
    $("#s-nota").textContent = e.servicio === "alisado" ? "Depende del largo y las características de tu cabello: te lo decimos en el salón antes de empezar." : "";
  }
  form.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-mes], [data-fecha], [data-hora]");
    if (!b) return;
    if (b.dataset.mes) e.mes = b.dataset.mes;
    if (b.dataset.fecha) { e.fecha = b.dataset.fecha; e.hora = null; }
    if (b.dataset.hora) e.hora = b.dataset.hora;
    const sel = b.dataset.mes ? `[data-mes="${e.mes}"]` : b.dataset.fecha ? `[data-fecha="${e.fecha}"]` : `[data-hora="${e.hora}"]`;
    quitarFallo(); pintarDias(); resumen();
    form.querySelector(sel)?.focus({ preventScroll: true });
  });
  function elegir(k) { e.servicio = k; quitarFallo(); pintarServicios(); resumen(); cargar(); }
  $("#r-servicios").addEventListener("change", (ev) => { elegir(ev.target.value); $(`#r-servicios [value="${e.servicio}"]`).focus({ preventScroll: true }); });
  $("#r-ultimo").addEventListener("change", (ev) => { e.meses = +ev.target.value || null; quitarFallo(); resumen(); });
  document.addEventListener("click", (ev) => { const a = ev.target.closest("[data-reservar]"); if (a && !form.hidden) elegir(a.dataset.reservar); });

  // ---------- datos: con el teléfono y el cumpleaños la reconocemos ----------
  const tel = () => $("#r-tel").value.replace(/[^\d+]/g, ""), telBien = () => { const n = tel().replace(/\D/g, "").length; return n >= 9 && n <= 15; };
  const nac = () => ($("#r-nac-d").value && $("#r-nac-m").value ? `${$("#r-nac-m").value}-${$("#r-nac-d").value}` : "");
  const nacBien = () => !nac() || +$("#r-nac-d").value <= new Date(2000, +$("#r-nac-m").value, 0).getDate();
  function pintarElla(preguntar) {
    $("#r-nueva").hidden = !!e.ella || preguntar;
    const caja = $("#r-ella");
    caja.hidden = !(e.ella || preguntar);
    caja.innerHTML = e.ella ? `<p><b>Hola otra vez, ${esc(e.ella.nombre)}.</b> Ya tenemos tus datos.</p><button type="button" class="r-link" data-soy="no">No soy yo</button>`
      : preguntar ? `<p>Ya nos conocemos. ¿Eres tú?</p>${e.opciones.map((o, i) => `<button type="button" class="r-chip" data-soy="${i}">Sí, soy ${esc(o.nombre)}</button>`).join("")} <button type="button" class="r-chip" data-soy="no">No, soy otra persona</button>` : "";
    resumen();
  }
  async function reconocer() {
    const clave = telBien() && nac() && nacBien() ? tel() + nac() : "";
    if (clave === e.clave) return;
    Object.assign(e, { clave, ella: null, opciones: [] });
    if (!clave) return pintarElla(false);
    try { const r = await pedir("/api/clienta", { telefono: tel(), nacimiento: nac() }); if (e.clave !== clave) return; e.opciones = r.clientas || []; } catch { /* escribe sus datos */ }
    pintarElla(e.opciones.length > 0);
  }
  for (const s of ["#r-tel", "#r-nac-d", "#r-nac-m"]) $(s).addEventListener("change", reconocer);
  $("#r-ella").addEventListener("click", (ev) => {
    const v = ev.target.closest("[data-soy]")?.dataset.soy;
    if (v == null) return;
    e.ella = v === "no" ? null : e.opciones[+v];
    if (v === "no") e.opciones = [];
    quitarFallo(); pintarElla(false);
    if (v === "no") $("#r-nombre").focus();
  });

  // ---------- envío ----------
  function quitarFallo() { $("#r-error")?.remove(); form.querySelectorAll("[aria-invalid]").forEach((x) => x.removeAttribute("aria-invalid")); }
  function fallo(sel, t) {
    quitarFallo();
    const el = $(sel), p = document.createElement("p");
    p.id = "r-error"; p.className = "r-error"; p.setAttribute("role", "alert"); p.textContent = t;
    (el.closest("label") || el).after(p);
    const foco = el.matches("input, select") ? el : el.querySelector("input, button");
    if (el.matches("input, select")) el.setAttribute("aria-invalid", "true");
    foco?.focus({ preventScroll: true });
    p.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function hecho(titulo, t) {
    form.hidden = true;
    $("#reserva-hecha").hidden = false;
    $("#rh-titulo").textContent = titulo; $("#rh-texto").textContent = t;
    $("#rh-titulo").focus();
    $("#reservar").scrollIntoView({ behavior: "smooth" });
  }
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (!e.servicio) return fallo("#r-servicios", "Elige un servicio.");
    if (e.servicio === "retoque" && !e.retoque?.[mesesFicha()]) {
      if (!e.meses) return fallo("#r-ultimo", "Dinos cuánto hace de tu último alisado.");
      if (e.meses === 7) return fallo("#r-ultimo", "Con más de 6 meses toca alisado completo: elígelo arriba, por favor.");
    }
    if (!e.fecha) return fallo("#r-dias", "Elige un día.");
    if (!e.hora) return fallo("#r-horas", "Elige una hora.");
    if (!telBien()) return fallo("#r-tel", tel() ? "Revisa tu teléfono: faltan o sobran números." : "Escribe tu teléfono.");
    if (!nacBien()) return fallo("#r-nac-d", "Revisa el día: ese mes no lo tiene.");
    await reconocer();
    if (!$("#r-ella").hidden && !e.ella) return fallo("#r-ella", "Dinos si eres tú.");
    if (!e.ella) {
      if ($("#r-nombre").value.trim().length < 2) return fallo("#r-nombre", "Escribe tu nombre.");
      if ($("#r-ap1").value.trim().length < 2) return fallo("#r-ap1", "Escribe tu primer apellido.");
    }
    if (!$("#r-acepto").checked) return fallo("#r-acepto", "Acepta la política de privacidad para reservar.");
    quitarFallo();
    const b = $("#r-enviar");
    b.disabled = true; b.textContent = "Reservando…";
    try {
      const r = await pedir("/api/citas", {
        servicio: SERV[e.servicio].api, retoque: e.servicio === "retoque", meses: e.meses, fecha: e.fecha, hora: e.hora, telefono: tel(), codigo: $("#r-codigo").value.trim(), notas: $("#r-notas").value.trim(),
        ...(e.ella ? { clienta: e.ella.ref } : { nombre: $("#r-nombre").value.trim(), apellido1: $("#r-ap1").value.trim(), apellido2: $("#r-ap2").value.trim(), nacimiento: nac() ? "0000-" + nac() : undefined, procedencia: $("#r-procedencia").value || undefined }),
      });
      if (r.ok && r.pago_url) { location.href = r.pago_url; return; }
      if (r.ok) return hecho("Cita reservada", `Te esperamos el ${largo(e.fecha)} a las ${e.hora} para tu ${SERV[e.servicio].nombre.toLowerCase()}. Te enviamos los detalles por WhatsApp.`);
      if (r.estado === 409) await cargar();
      if (r.estado === 410) { e.clave = ""; e.ella = null; await reconocer(); }
      fallo("#r-enviar", r.error || "No se ha podido reservar. Inténtalo de nuevo.");
    } catch { fallo("#r-enviar", "Sin conexión. Revisa internet e inténtalo de nuevo."); } finally { b.disabled = false; b.textContent = "Reservar cita"; }
  });

  // ---------- lista de espera ----------
  const espera = $("#espera");
  $("#r-espera").addEventListener("click", () => { espera.hidden = false; if (e.servicio) $("#e-servicio").value = SERV[e.servicio].api; if (!$("#e-tel").value) $("#e-tel").value = $("#r-tel").value; $("#e-nombre").focus(); });
  espera.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const err = $("#e-error"), b = $("#e-enviar");
    err.textContent = $("#e-nombre").value.trim().length < 2 ? "Escribe tu nombre." : $("#e-tel").value.replace(/\D/g, "").length < 9 ? "Escribe tu teléfono." : !$("#e-acepto").checked ? "Marca la casilla para que podamos escribirte." : "";
    if (err.textContent) return;
    b.disabled = true;
    try {
      const r = await pedir("/api/espera", { nombre: $("#e-nombre").value.trim(), telefono: $("#e-tel").value.trim(), servicio: $("#e-servicio").value, fecha: $("#e-fecha").value, franja: $("#e-franja").value, acepto: true });
      if (!r.ok) { err.textContent = r.error || "No se ha podido apuntar. Inténtalo de nuevo."; return; }
      espera.hidden = true;
      hecho("Ya estás en la lista de espera", "Si se libera una hora que te encaje, te escribimos por WhatsApp.");
    } catch { err.textContent = "Sin conexión. Revisa internet e inténtalo de nuevo."; } finally { b.disabled = false; }
  });
  $("#rh-otra").addEventListener("click", () => { $("#reserva-hecha").hidden = true; form.hidden = false; form.reset(); Object.assign(e, { servicio: null, fecha: null, hora: null, mes: null, meses: null, ella: null, opciones: [], clave: "" }); pintarElla(false); cargar(); });

  $("#r-nac-d").insertAdjacentHTML("beforeend", Array.from({ length: 31 }, (_, i) => `<option value="${String(i + 1).padStart(2, "0")}">${i + 1}</option>`).join(""));
  $("#r-nac-m").insertAdjacentHTML("beforeend", Array.from({ length: 12 }, (_, i) => `<option value="${String(i + 1).padStart(2, "0")}">${txt(`2026-${String(i + 1).padStart(2, "0")}-01`, { month: "long" })}</option>`).join(""));
  $("#e-fecha").min = new Date().toISOString().slice(0, 10);
  pintarServicios(); pintarDias(); resumen(); cargar();
  const pedido = new URLSearchParams(location.search).get("servicio"); // suauhair.es/?servicio=spa#reservar
  if (SERV[pedido]) elegir(pedido);
})();
