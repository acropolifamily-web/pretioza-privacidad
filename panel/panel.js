"use strict";

// Panel del remate de PRETIOZA. Los datos salen de la función "pretioza-panel" de Supabase,
// que solo responde con la contraseña. Todo texto que viene de los clientes se inserta con
// textContent, nunca como HTML.

const API = "https://zzgfvpkppjjroukgtuiz.supabase.co/functions/v1/pretioza-panel";
const GUARDADO = "pretioza_panel_clave";
const DEMO = new URLSearchParams(location.search).get("demo") === "1";
const BOLSOS = {
  B1: "Bandolera con monedero",
  B2: "Bolso abeja con perlas",
  B3: "Bolso capitoneado con perlas",
  B4: "Bolso de mano con pañoleta",
  B5: "Bolso cofre negro y dorado",
  B6: "Baguette pastel",
  B7: "Bolso jaula dorado",
};

const $ = (id) => document.getElementById(id);
const nf = new Intl.NumberFormat("es-CO");
const num = (n) => nf.format(Number(n) || 0);
const pesos = (n) => "$" + nf.format(Math.round(Number(n) || 0));
const ZONA = "America/Bogota";
const fFechaHora = new Intl.DateTimeFormat("es-CO", {
  timeZone: ZONA, day: "2-digit", month: "2-digit", hour: "numeric", minute: "2-digit", hour12: true,
});
const fHora = new Intl.DateTimeFormat("es-CO", { timeZone: ZONA, hour: "numeric", minute: "2-digit", hour12: true });
const fDiaLargo = new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });

let clave = "";
let dias = 14;
let datos = null;
let visibles = 30;

function leerGuardada() {
  try {
    return localStorage.getItem(GUARDADO) || sessionStorage.getItem(GUARDADO) || "";
  } catch (_) {
    return "";
  }
}
function guardarClave(recordar) {
  try {
    sessionStorage.setItem(GUARDADO, clave);
    if (recordar) localStorage.setItem(GUARDADO, clave);
    else localStorage.removeItem(GUARDADO);
  } catch (_) { /* sin almacenamiento: se pedirá de nuevo */ }
}
function olvidarClave() {
  clave = "";
  try {
    localStorage.removeItem(GUARDADO);
    sessionStorage.removeItem(GUARDADO);
  } catch (_) { /* nada que borrar */ }
}

function el(etiqueta, clase, texto) {
  const e = document.createElement(etiqueta);
  if (clase) e.className = clase;
  if (texto !== undefined && texto !== null) e.textContent = texto;
  return e;
}
function svg(etiqueta, atributos) {
  const e = document.createElementNS("http://www.w3.org/2000/svg", etiqueta);
  for (const k in atributos) e.setAttribute(k, atributos[k]);
  return e;
}
function icono(tipo, signo) {
  const i = el("span", "icono " + tipo, signo);
  i.setAttribute("aria-hidden", "true");
  return i;
}
function diaCorto(fecha) {
  const p = fecha.split("-");
  return p[2] + "/" + p[1];
}
function diaLargo(fecha) {
  return fDiaLargo.format(new Date(fecha + "T00:00:00Z"));
}
function numeroBonito(id) {
  if (/^57\d{10}$/.test(id)) return "+57 " + id.slice(2, 5) + " " + id.slice(5, 8) + " " + id.slice(8);
  if (/^\d+$/.test(id)) return "+" + id;
  return id.indexOf("sim:") === 0 ? "Cliente de ejemplo" : id;
}
function nombreChat(c) {
  const n = numeroBonito(c.chat_id);
  return c.nombre ? c.nombre + " · " + n : n;
}

async function pedir(cuerpo) {
  const res = await fetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(Object.assign({ clave: clave, demo: DEMO }, cuerpo)),
  });
  if (res.status === 401) {
    const e = new Error("clave");
    e.codigo = 401;
    throw e;
  }
  if (!res.ok) throw new Error("servidor");
  return res.json();
}

// ---------------------------------------------------------------- descripción emergente
const tipEl = $("tip");
function tip(nodo, valor, texto, ancla) {
  const mostrar = () => {
    tipEl.replaceChildren(el("strong", null, valor), el("span", null, texto));
    tipEl.hidden = false;
    const r = (ancla || nodo).getBoundingClientRect();
    const t = tipEl.getBoundingClientRect();
    let x = r.left + r.width / 2 - t.width / 2;
    x = Math.max(6, Math.min(x, window.innerWidth - t.width - 6));
    let y = r.top - t.height - 8;
    if (y < 6) y = r.bottom + 8;
    tipEl.style.left = x + "px";
    tipEl.style.top = y + "px";
  };
  const ocultar = () => {
    tipEl.hidden = true;
  };
  nodo.addEventListener("pointerenter", mostrar);
  nodo.addEventListener("pointerleave", ocultar);
  nodo.addEventListener("focus", mostrar);
  nodo.addEventListener("blur", ocultar);
}
window.addEventListener("scroll", () => {
  tipEl.hidden = true;
}, { passive: true });

// ---------------------------------------------------------------- piezas
function tabla(nodo, cabeceras, filas, numericas) {
  const thead = el("thead");
  const trh = el("tr");
  cabeceras.forEach((c, i) => {
    const th = el("th", numericas.indexOf(i) >= 0 ? "n" : null, c);
    th.scope = "col";
    trh.append(th);
  });
  thead.append(trh);
  const tbody = el("tbody");
  for (const fila of filas) {
    const tr = el("tr");
    fila.forEach((v, i) => tr.append(el("td", numericas.indexOf(i) >= 0 ? "n" : null, v)));
    tbody.append(tr);
  }
  nodo.replaceChildren(thead, tbody);
}

function pasoBonito(max) {
  const pasos = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000];
  for (const p of pasos) if (max / p <= 4) return p;
  return Math.ceil(max / 4);
}

// Columnas por día: una sola serie, una sola escala.
function columnas(cont, filas, campo, nombre) {
  cont.replaceChildren();
  const W = Math.max(cont.clientWidth, 260);
  const H = 160;
  const m = { arriba: 20, derecha: 6, abajo: 22, izquierda: 34 };
  const pw = W - m.izquierda - m.derecha;
  const ph = H - m.arriba - m.abajo;
  const vals = filas.map((f) => Number(f[campo]) || 0);
  const max = Math.max(1, ...vals);
  const paso = pasoBonito(max);
  const tope = Math.ceil(max / paso) * paso;
  const s = svg("svg", { width: W, height: H, viewBox: "0 0 " + W + " " + H, role: "group", "aria-label": nombre + " por día" });

  for (let v = 0; v <= tope; v += paso) {
    const y = m.arriba + ph - (v / tope) * ph;
    s.append(svg("line", { x1: m.izquierda, x2: W - m.derecha, y1: y, y2: y, class: v === 0 ? "eje" : "rejilla" }));
    const t = svg("text", { x: m.izquierda - 6, y: y + 4, "text-anchor": "end", class: "marca-eje" });
    t.textContent = num(v);
    s.append(t);
  }

  const banda = pw / filas.length;
  const ancho = Math.max(2, Math.min(24, banda - 2));
  const iMax = vals.indexOf(Math.max(...vals));
  const ultimo = filas.length - 1;
  const cadaX = Math.max(1, Math.ceil(filas.length / Math.max(1, Math.floor(pw / 46))));

  filas.forEach((f, i) => {
    const v = vals[i];
    const cx = m.izquierda + banda * i + banda / 2;
    const h = (v / tope) * ph;
    const x = cx - ancho / 2;
    const y = m.arriba + ph - h;
    const g = svg("g", { class: "col", tabindex: "0", role: "img", "aria-label": diaLargo(f.fecha) + ": " + num(v) + " " + nombre });
    const zona = svg("rect", { x: m.izquierda + banda * i, y: m.arriba, width: banda, height: ph, class: "zona" });
    g.append(zona);
    let ancla = zona;
    if (v > 0) {
      const r = Math.min(4, ancho / 2, h);
      const d = "M" + x + "," + (y + h) + " V" + (y + r) + " Q" + x + "," + y + " " + (x + r) + "," + y +
        " H" + (x + ancho - r) + " Q" + (x + ancho) + "," + y + " " + (x + ancho) + "," + (y + r) + " V" + (y + h) + " Z";
      ancla = svg("path", { d: d, class: "barra" });
      g.append(ancla);
    }
    tip(g, num(v), nombre + " · " + diaLargo(f.fecha), ancla);
    s.append(g);

    if ((ultimo - i) % cadaX === 0) {
      const t = svg("text", { x: cx, y: H - 6, "text-anchor": "middle", class: "marca-eje" });
      t.textContent = diaCorto(f.fecha);
      s.append(t);
    }
    // Solo se rotula el valor más alto y el del último día.
    const esMax = i === iMax && v > 0;
    const esUltimo = i === ultimo && v > 0 && i !== iMax && Math.abs(ultimo - iMax) * banda > 28;
    if (esMax || esUltimo) {
      const t = svg("text", { x: cx, y: y - 5, "text-anchor": "middle", class: "valor-col" });
      t.textContent = num(v);
      s.append(t);
    }
  });
  cont.append(s);
}

function barra(valor, max) {
  const pista = el("div", "pista");
  const b = el("div", "barra-h");
  b.style.width = (valor / max) * 86 + "%";
  pista.append(b, el("span", "valor", num(valor)));
  return pista;
}

// ---------------------------------------------------------------- secciones

// Conexión del WhatsApp en Wasender, según la última revisión del vigilante.
// Devuelve desde cuándo está caído, o null si está bien o no hay una revisión reciente.
function pintarWhatsApp() {
  const cont = $("estado-wa");
  const w = datos.whatsapp;
  const edad = w && w.revisado ? Date.now() - new Date(w.revisado).getTime() : Infinity;
  if (!(edad < 20 * 60 * 1000)) {
    cont.hidden = true;
    return null;
  }
  const bien = w.estado === "connected";
  cont.replaceChildren(
    icono(bien ? "bien" : "critico", bien ? "✓" : "×"),
    document.createTextNode(bien ? "WhatsApp conectado" : "WhatsApp desconectado"),
  );
  cont.hidden = false;
  return bien ? null : new Date(w.caida || w.revisado);
}

function pintarEstado() {
  const caido = pintarWhatsApp();
  const cont = $("estado-bot");
  const modo = datos.modo;
  const def = modo === "activo"
    ? ["bien", "✓", "Bot activo"]
    : modo === "prueba" ? ["alerta", "!", "Bot en prueba"] : ["critico", "×", "Bot apagado"];
  cont.replaceChildren(icono(def[0], def[1]), document.createTextNode(def[2]));

  // Interruptor general: apaga o enciende el bot para todos los clientes.
  const apagado = modo !== "activo" && modo !== "prueba";
  const interruptor = $("interruptor");
  interruptor.textContent = apagado ? "Encender el bot" : "Apagar el bot";
  interruptor.className = apagado ? "boton principal" : "boton peligro";
  interruptor.dataset.encender = String(apagado);
  interruptor.disabled = false;
  interruptor.hidden = false;

  const aviso = $("aviso");
  aviso.className = apagado || caido ? "aviso fallo" : "aviso";
  let texto = "";
  if (apagado) {
    texto = "El bot está apagado: no le responde a ningún cliente. Los mensajes que lleguen mientras tanto no quedan en este panel.";
  } else if (caido) {
    texto = "WhatsApp está desconectado de Wasender desde las " + fHora.format(caido) +
      ": el bot no recibe ni responde mensajes. Entra a wasenderapi.com y vuelve a conectar la sesión escaneando el código QR desde WhatsApp Business. Mientras tanto los mensajes siguen llegando al celular: respóndelos a mano.";
  } else if (DEMO) {
    texto = "Estás viendo datos de ejemplo, no clientes reales.";
  } else if (modo === "prueba") {
    texto = "El bot está en prueba: solo responde a tus números. Lo que aparece aquí son tus propias pruebas.";
  }
  aviso.textContent = texto;
  aviso.hidden = texto === "";
}

$("interruptor").addEventListener("click", async () => {
  const boton = $("interruptor");
  const encender = boton.dataset.encender === "true";
  const pregunta = encender
    ? "¿Encender el bot? Volverá a responderle a todos los clientes que escriban."
    : "¿Apagar el bot? Dejará de responderle a TODOS los clientes hasta que lo vuelvas a encender.\n\nLos anuncios siguen corriendo: si ya no quieres que te escriban, páusalos aparte.";
  if (!window.confirm(pregunta)) return;
  boton.disabled = true;
  try {
    await pedir({ accion: "encender", encendido: encender });
  } catch (e) {
    window.alert("No se pudo cambiar. Inténtalo de nuevo.");
  }
  await cargar();
});

// Marca una referencia como agotada o la vuelve a activar; el bot lo sabe de inmediato.
async function cambiarAgotado(ref, agotado) {
  const pregunta = agotado
    ? "¿Marcar " + ref + " como agotado? El bot dejará de venderlo y ofrecerá los demás.\n\nRecuerda pausar también su anuncio."
    : "¿Volver a activar " + ref + "? El bot lo ofrecerá de nuevo.";
  if (!window.confirm(pregunta)) return;
  try {
    await pedir({ accion: "agotar", referencia: ref, agotado: agotado });
  } catch (e) {
    window.alert("No se pudo cambiar. Inténtalo de nuevo.");
  }
  await cargar();
}

function pintarCifras() {
  const t = datos.totales;
  const compraron = Number(datos.embudo.compraron) || 0;
  const porcentaje = t.clientes > 0 ? Math.round((compraron / t.clientes) * 100) : 0;
  const lista = [
    ["Clientes que escribieron", num(t.clientes), ""],
    ["Mensajes recibidos", num(t.mensajes), ""],
    ["Ventas", num(t.ventas), num(t.unidades) + (Number(t.unidades) === 1 ? " bolso" : " bolsos")],
    ["Vendido en bolsos", pesos(t.vendido_bolsos), "Con envíos: " + pesos(t.vendido_total)],
    ["Clientes que compraron", porcentaje + "%", num(compraron) + " de " + num(t.clientes)],
    ["Gasto del bot", "US$" + (Number(t.gasto_usd) || 0).toFixed(2).replace(".", ","), num(t.respuestas_bot) + " respuestas"],
  ];
  $("cifras").replaceChildren(...lista.map((c) => {
    const d = el("div", "cifra");
    d.append(el("div", "cifra-nombre", c[0]), el("div", "cifra-valor", c[1]));
    if (c[2]) d.append(el("div", "cifra-nota", c[2]));
    return d;
  }));
}

function pintarDias() {
  const tarjeta = $("tarjeta-dias");
  const filas = datos.dias;
  // Con un solo día las cifras de arriba ya lo dicen todo.
  tarjeta.hidden = filas.length < 2;
  if (tarjeta.hidden) return;
  columnas($("g-mensajes"), filas, "mensajes", "mensajes recibidos");
  columnas($("g-clientes"), filas, "clientes_nuevos", "clientes nuevos");
  columnas($("g-ventas"), filas, "ventas", "ventas");
  tabla(
    $("t-dias"),
    ["Día", "Mensajes", "Clientes nuevos", "Ventas", "Vendido en bolsos"],
    filas.slice().reverse().map((f) => [diaLargo(f.fecha), num(f.mensajes), num(f.clientes_nuevos), num(f.ventas), pesos(f.vendido_bolsos)]),
    [1, 2, 3, 4],
  );
}

function pintarBolsos() {
  const agotados = Array.isArray(datos.agotados) ? datos.agotados : [];
  const lista = (datos.bolsos || []).slice().sort((a, b) => b.preguntaron - a.preguntaron || a.ref.localeCompare(b.ref));
  const max = Math.max(1, ...lista.map((b) => Number(b.preguntaron) || 0));
  $("bolsos").replaceChildren(...lista.map((b) => {
    const fila = el("div", "fila tres");
    fila.tabIndex = 0;
    const nombre = el("div", "nombre");
    nombre.append(el("strong", null, b.ref), document.createTextNode(" " + (BOLSOS[b.ref] || "")));
    const estaAgotado = agotados.indexOf(b.ref) >= 0;
    if (estaAgotado) nombre.append(el("span", "agotado", "Agotado"));
    const pista = barra(Number(b.preguntaron) || 0, max);
    const extra = el("div", "extra", "Llegaron por su anuncio: " + num(b.por_anuncio) + " · Compraron: " + num(b.compraron));
    const cambiar = el("button", "enlace", estaAgotado ? "Volver a activar" : "Marcar agotado");
    cambiar.type = "button";
    cambiar.addEventListener("click", () => cambiarAgotado(b.ref, !estaAgotado));
    extra.append(cambiar);
    fila.append(nombre, pista, extra);
    tip(fila, num(b.preguntaron), "clientes preguntaron por " + b.ref + " · " + num(b.compraron) + " lo compraron", pista.firstChild);
    return fila;
  }));
  tabla(
    $("t-bolsos"),
    ["Bolso", "Preguntaron", "Llegaron por su anuncio", "Compraron", "Unidades vendidas"],
    lista.map((b) => [b.ref + " " + (BOLSOS[b.ref] || ""), num(b.preguntaron), num(b.por_anuncio), num(b.compraron), num(b.unidades)]),
    [1, 2, 3, 4],
  );
}

function pintarEmbudo() {
  const e = datos.embudo;
  const total = Number(e.escribieron) || 0;
  const pasos = [
    ["Escribieron", e.escribieron],
    ["Pidieron el catálogo", e.catalogo],
    ["Llegaron al resumen del pedido", e.resumen],
    ["Compraron", e.compraron],
  ];
  const max = Math.max(1, total);
  $("embudo").replaceChildren(...pasos.map((p, i) => {
    const valor = Number(p[1]) || 0;
    const fila = el("div", "fila");
    fila.tabIndex = 0;
    const nombre = el("div", "nombre", p[0]);
    const parte = total > 0 ? Math.round((valor / total) * 100) : 0;
    if (i > 0 && total > 0) nombre.append(el("span", "nota", " · " + parte + "% de los que escribieron"));
    const pista = barra(valor, max);
    fila.append(nombre, pista);
    tip(fila, num(valor), i === 0 ? "clientes escribieron" : "clientes · " + parte + "% de los que escribieron", pista.firstChild);
    return fila;
  }));
}

function etiqueta(tipo, signo, texto) {
  if (!tipo) return el("span", "etiqueta simple", texto);
  const e = el("span", "etiqueta");
  e.append(icono(tipo, signo), document.createTextNode(texto));
  return e;
}

function filaChat(c) {
  const b = el("button", "chat");
  b.type = "button";
  const arriba = el("div", "chat-arriba");
  arriba.append(el("strong", null, nombreChat(c)), el("span", "hora", c.ultimo ? fFechaHora.format(new Date(c.ultimo)) : ""));
  const etiquetas = el("div", "chat-etiquetas");
  if (c.pausado) etiquetas.append(etiqueta("critico", "!", "En pausa: atiéndelo tú"));
  if (c.consulta) etiquetas.append(etiqueta("alerta", "?", "Espera un dato tuyo"));
  if (c.vendido) etiquetas.append(etiqueta("bien", "✓", "Compró"));
  else if (c.catalogo) etiquetas.append(etiqueta(null, null, "Recibió el catálogo"));
  for (const r of c.refs || []) etiquetas.append(el("span", "ref", r));
  b.append(arriba);
  if (etiquetas.childNodes.length > 0) b.append(etiquetas);
  b.append(el("div", "chat-texto", c.ultimo_texto || ""));
  b.addEventListener("click", () => abrirChat(c));
  return b;
}

function pintarChats() {
  const lista = datos.chats || [];
  $("sub-chats").textContent = lista.length === 0
    ? "Todavía no hay conversaciones en este periodo."
    : num(lista.length) + (lista.length === 1 ? " conversación" : " conversaciones") + ", de la más reciente a la más antigua. Toca una para leerla.";
  const nodos = lista.slice(0, visibles).map(filaChat);
  if (lista.length > visibles) {
    const mas = el("button", "boton mas", "Ver más");
    mas.type = "button";
    mas.addEventListener("click", () => {
      visibles += 30;
      pintarChats();
    });
    nodos.push(mas);
  }
  $("chats").replaceChildren(...nodos);
}

function pintarVentas() {
  const lista = datos.ventas || [];
  $("sin-ventas").hidden = lista.length > 0;
  $("t-ventas").hidden = lista.length === 0;
  if (lista.length === 0) return;
  tabla(
    $("t-ventas"),
    ["Pedido", "Fecha", "Cliente", "Ciudad", "Bolsos", "Pago", "Envío", "Total"],
    lista.map((v) => [
      "PZ-" + String(v.id).padStart(4, "0"),
      fFechaHora.format(new Date(v.fecha)),
      v.nombre || "",
      [v.ciudad, v.departamento].filter(Boolean).join(", "),
      (v.articulos || []).map((a) => a.referencia + (a.cantidad > 1 ? " ×" + a.cantidad : "")).join(", "),
      v.pago || "",
      pesos(v.envio),
      pesos(v.total),
    ]),
    [6, 7],
  );
}

function pintar() {
  pintarEstado();
  pintarCifras();
  pintarDias();
  pintarBolsos();
  pintarEmbudo();
  pintarChats();
  pintarVentas();
  $("actualizado").textContent = "Actualizado a las " + fHora.format(new Date(datos.generado)) +
    " · Las cifras cuentan desde que el bot atiende los chats.";
  document.querySelectorAll(".filtros button").forEach((b) => {
    b.setAttribute("aria-pressed", String(Number(b.dataset.dias) === dias));
  });
}

// ---------------------------------------------------------------- conversación
const dlg = $("conv");
let abierto = null; // { chat_id, mensajes, pausadoHasta, compro }

// Dice en qué está el bot con ese chat y ajusta el botón de pausar o reanudar.
function pintarEstadoChat() {
  const boton = $("conv-pausa");
  if (!abierto) {
    boton.hidden = true;
    return;
  }
  const hasta = abierto.pausadoHasta ? new Date(abierto.pausadoHasta) : null;
  const enPausa = hasta !== null && hasta > new Date();
  let estado = "";
  if (enPausa) {
    estado = hasta.getUTCFullYear() > 2090
      ? " · El bot está en pausa en este chat hasta que lo reanudes"
      : " · El bot está en pausa en este chat hasta las " + fHora.format(hasta);
  } else if (abierto.compro) {
    estado = " · Ya compró: el bot solo le responde cuándo llega el pedido";
  }
  $("conv-sub").textContent = num(abierto.mensajes) + " mensajes" + estado;
  boton.textContent = enPausa ? "Reanudar el bot aquí" : "Pausar el bot aquí";
  boton.dataset.pausar = String(!enPausa);
  boton.disabled = false;
  boton.hidden = false;
}

$("conv-pausa").addEventListener("click", async () => {
  if (!abierto) return;
  const boton = $("conv-pausa");
  boton.disabled = true;
  try {
    const r = await pedir({ accion: "pausar", chat_id: abierto.chat_id, pausar: boton.dataset.pausar === "true" });
    abierto.pausadoHasta = r.pausado_hasta;
    pintarEstadoChat();
    cargar();
  } catch (e) {
    boton.disabled = false;
    $("conv-sub").textContent = "No se pudo cambiar la pausa. Inténtalo de nuevo.";
  }
});

async function abrirChat(c) {
  abierto = null;
  pintarEstadoChat();
  $("conv-titulo").textContent = nombreChat(c);
  $("conv-sub").textContent = "Cargando la conversación…";
  const cuerpo = $("conv-cuerpo");
  cuerpo.replaceChildren();
  const wa = $("conv-wa");
  wa.hidden = !/^\d+$/.test(c.chat_id);
  if (!wa.hidden) wa.href = "https://wa.me/" + c.chat_id;
  dlg.showModal();
  try {
    const r = await pedir({ accion: "chat", chat_id: c.chat_id });
    abierto = {
      chat_id: c.chat_id,
      mensajes: r.mensajes.length,
      pausadoHasta: r.chat.pausado_hasta,
      compro: r.ventas.length > 0,
    };
    pintarEstadoChat();
    cuerpo.replaceChildren(...r.mensajes.map((m) => {
      const tipo = m.rol === "cliente" ? "cliente" : m.rol === "bot" ? "bot" : "nota";
      const d = el("div", "msj " + tipo);
      const quien = tipo === "nota" ? "Nota interna · " : tipo === "bot" ? "Bot · " : "";
      d.append(el("span", null, m.texto), el("time", null, quien + fFechaHora.format(new Date(m.creado))));
      return d;
    }));
    cuerpo.scrollTop = cuerpo.scrollHeight;
  } catch (e) {
    $("conv-sub").textContent = "No se pudo cargar la conversación.";
  }
}
$("conv-cerrar").addEventListener("click", () => dlg.close());
dlg.addEventListener("click", (ev) => {
  if (ev.target === dlg) dlg.close();
});

// ---------------------------------------------------------------- carga y entrada
function mostrarEntrada(mensaje) {
  $("app").hidden = true;
  $("entrada").hidden = false;
  const err = $("error-entrada");
  err.textContent = mensaje || "";
  err.hidden = !mensaje;
  $("clave").value = "";
  $("clave").focus();
}

async function cargar() {
  document.body.classList.add("cargando");
  try {
    const nuevos = await pedir({ accion: "resumen", dias: dias });
    datos = nuevos;
    $("entrada").hidden = true;
    $("app").hidden = false;
    pintar();
    return true;
  } catch (e) {
    if (e.codigo === 401) {
      olvidarClave();
      mostrarEntrada("La contraseña no es correcta.");
    } else if ($("app").hidden) {
      mostrarEntrada("No se pudo conectar. Revisa tu internet e inténtalo de nuevo.");
    } else {
      const aviso = $("aviso");
      aviso.className = "aviso fallo";
      aviso.textContent = "No se pudo actualizar. Lo que ves es lo último que se cargó.";
      aviso.hidden = false;
    }
    return false;
  } finally {
    document.body.classList.remove("cargando");
  }
}

$("form-entrada").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  clave = $("clave").value.trim();
  if (clave === "") return;
  const recordar = $("recordar").checked;
  const escrita = clave;
  if (await cargar()) {
    clave = escrita;
    guardarClave(recordar);
  }
});

$("salir").addEventListener("click", () => {
  olvidarClave();
  datos = null;
  mostrarEntrada("");
});
$("actualizar").addEventListener("click", () => cargar());
document.querySelectorAll(".filtros button").forEach((b) => {
  b.addEventListener("click", () => {
    dias = Number(b.dataset.dias);
    visibles = 30;
    cargar();
  });
});

let espera = 0;
window.addEventListener("resize", () => {
  clearTimeout(espera);
  espera = setTimeout(() => {
    if (datos && !$("app").hidden) pintarDias();
  }, 150);
});

// Se actualiza solo cada 2 minutos mientras la pestaña esté a la vista.
setInterval(() => {
  if (datos && !$("app").hidden && !dlg.open && document.visibilityState === "visible") cargar();
}, 120000);

clave = leerGuardada();
if (clave) cargar();
else mostrarEntrada("");
