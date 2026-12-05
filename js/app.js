// ============================================================
//  TURNOS PELUQUERÍA — lógica de la app
//  Secciones: datos · color y contraste · notificaciones ·
//  validación · acciones · calendario · recordatorios ·
//  reportes · render · navegación · eventos · inicio
// ============================================================

const CLAVE_STORAGE = "turnosPeluKB";
const TEMA_POR_DEFECTO = { primario: "#1976b2", fondo: "#f4f7fb" };
const FONDO_OSCURO = "#0e1420";
const TEXTO_CLARO = "#1f1a17";
const HEX_VALIDO = /^#[0-9a-f]{6}$/i;
const REGEX_TEL = /^\d{8,13}$/;
const $ = id => document.getElementById(id);

// ============================================================
//  1. DATOS
// ============================================================
function datosIniciales() {
  return {
    negocio: {
      nombre: "Mi Peluquería",
      plantilla: "Hola {cliente}! Te recordamos tu turno de {servicio} hoy a las {hora}. ¡Te esperamos en {negocio}! ✂️",
      tono: "tono-1",
    },
    tema: { ...TEMA_POR_DEFECTO },
    modo: "claro",
    servicios: [
      { id: 1, nombre: "Corte de pelo", precio: 6000, duracion: 30 },
      { id: 2, nombre: "Corte + barba", precio: 8500, duracion: 45 },
      { id: 3, nombre: "Color", precio: 18000, duracion: 120 },
      { id: 4, nombre: "Brushing", precio: 5000, duracion: 40 },
    ],
    clientes: [],
    turnos: [],
  };
}

let db = datosIniciales();
let servicioEditandoId = null;
let periodoReporte = "semana";
let mesVisto = null; // { anio, mes } con mes de 0 a 11

function normalizarDb(datos) {
  const base = datosIniciales();
  const tema = { ...base.tema, ...(datos.tema || {}) };
  if (!HEX_VALIDO.test(tema.primario)) tema.primario = TEMA_POR_DEFECTO.primario;
  if (!HEX_VALIDO.test(tema.fondo)) tema.fondo = TEMA_POR_DEFECTO.fondo;
  return {
    negocio: { ...base.negocio, ...(datos.negocio || {}) },
    tema,
    modo: datos.modo === "oscuro" ? "oscuro" : "claro",
    servicios: Array.isArray(datos.servicios) ? datos.servicios : base.servicios,
    clientes: Array.isArray(datos.clientes) ? datos.clientes : [],
    turnos: Array.isArray(datos.turnos) ? datos.turnos : [],
  };
}

function cargarDatos() {
  try {
    const guardado = localStorage.getItem(CLAVE_STORAGE);
    if (guardado) db = normalizarDb(JSON.parse(guardado));
  } catch (e) {
    // Sin almacenamiento disponible: la app funciona sin persistir
  }
}

function guardarDatos() {
  try {
    localStorage.setItem(CLAVE_STORAGE, JSON.stringify(db));
  } catch (e) {}
}

// ============================================================
//  2. COLOR Y CONTRASTE
// ============================================================
function hexARgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Mezcla dos colores: t = 0 devuelve a, t = 1 devuelve b
function mezclar(a, b, t) {
  const A = hexARgb(a);
  const B = hexARgb(b);
  return "#" + A.map((v, i) =>
    Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")
  ).join("");
}

function esOscuro(hex) {
  const [r, g, b] = hexARgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) < 140;
}

// Luminancia relativa según WCAG
function luminancia(hex) {
  const [r, g, b] = hexARgb(hex).map(v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Relación de contraste WCAG (de 1:1 a 21:1). Texto normal exige 4,5:1 como mínimo.
function contraste(a, b) {
  const [claro, oscuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (oscuro + 0.05);
}

function renderAvisos(lista) {
  $("avisosContraste").innerHTML = lista
    .map(texto => `<p class="aviso">${escapar(texto)}</p>`)
    .join("");
}

function aplicarTema() {
  const primario = db.tema.primario;
  const oscuroActivo = db.modo === "oscuro";
  const fondo = oscuroActivo ? FONDO_OSCURO : db.tema.fondo;
  const esFondoOscuro = esOscuro(fondo);

  const colorTextoBoton = contraste(primario, "#ffffff") >= contraste(primario, TEXTO_CLARO)
    ? "#ffffff"
    : TEXTO_CLARO;
  const suave = esFondoOscuro
    ? mezclar(primario, fondo, 0.7)
    : mezclar(primario, "#ffffff", 0.88);

  document.documentElement.dataset.modo = db.modo;
  const estilo = document.documentElement.style;
  // Le avisa al navegador si la página es clara u oscura, para que no la invierta sola
  // (con el modo oscuro del celular activado, Chrome y Safari pueden oscurecer el fondo
  // y dejar el texto oscuro, sin contraste)
  estilo.colorScheme = esFondoOscuro ? "dark" : "light";
  estilo.setProperty("--primario", primario);
  estilo.setProperty("--primario-2", mezclar(primario, "#ffffff", 0.35));
  estilo.setProperty("--primario-oscuro", mezclar(primario, "#000000", 0.3));
  estilo.setProperty("--primario-suave", suave);
  estilo.setProperty("--primario-texto", colorTextoBoton);
  estilo.setProperty("--fondo", fondo);

  if (esFondoOscuro) {
    estilo.setProperty("--superficie", mezclar(fondo, "#ffffff", 0.09));
    estilo.setProperty("--input-fondo", mezclar(fondo, "#ffffff", 0.05));
    estilo.setProperty("--neutro", mezclar(fondo, "#ffffff", 0.14));
    estilo.setProperty("--borde", mezclar(fondo, "#ffffff", 0.2));
    estilo.setProperty("--texto", "#eef2f8");
    estilo.setProperty("--texto-suave", "#9aa6b8");
  } else {
    estilo.setProperty("--superficie", "#ffffff");
    estilo.setProperty("--input-fondo", "#fcfbfa");
    estilo.setProperty("--neutro", "#efe9e4");
    estilo.setProperty("--borde", "#e3dbd4");
    estilo.setProperty("--texto", TEXTO_CLARO);
    estilo.setProperty("--texto-suave", "#6f655f");
  }

  // Avisos de accesibilidad: se comprueba el contraste real de los colores elegidos
  const avisos = [];
  const ratioBoton = contraste(primario, colorTextoBoton);
  if (ratioBoton < 4.5) {
    avisos.push(`Los botones tienen poco contraste (${ratioBoton.toFixed(1)}:1). Conviene un color principal más oscuro o más claro. El mínimo recomendado es 4,5:1.`);
  }
  const ratioPestana = contraste(primario, suave);
  if (ratioPestana < 4.5) {
    avisos.push(`La pestaña activa tiene poco contraste (${ratioPestana.toFixed(1)}:1). Probá con otro color principal.`);
  }
  renderAvisos(avisos);
}

// Vista previa sin guardar: aplica los colores del formulario al instante
function aplicarTemaPrevia(primario, fondo) {
  const anterior = db.tema;
  db.tema = { primario, fondo };
  aplicarTema();
  db.tema = anterior;
}

function cargarColoresEnFormulario() {
  $("colorPrimario").value = db.tema.primario;
  $("colorFondo").value = db.tema.fondo;
  $("modoOscuro").checked = db.modo === "oscuro";
}

// ============================================================
//  3. NOTIFICACIONES Y DIÁLOGOS
// ============================================================
function toast(mensaje, tipo = "ok") {
  const contenedor = $("toasts");
  const el = document.createElement("div");
  el.className = `toast ${tipo}`;
  el.setAttribute("role", tipo === "error" ? "alert" : "status");
  el.textContent = mensaje;
  contenedor.appendChild(el);
  setTimeout(() => {
    el.classList.add("salir");
    el.addEventListener("animationend", () => el.remove(), { once: true });
  }, 2600);
}

let teclaModal = null;

// Diálogo propio: devuelve una promesa (true = confirmar, false = cancelar).
// Atrapa el foco dentro del diálogo y lo cierra con Escape.
function confirmar(mensaje) {
  return new Promise(resolve => {
    const modal = $("modal");
    const si = $("modalSi");
    const no = $("modalNo");
    const focoPrevio = document.activeElement;

    $("modalTexto").textContent = mensaje;
    modal.hidden = false;

    const cerrar = valor => {
      modal.hidden = true;
      si.onclick = null;
      no.onclick = null;
      modal.onclick = null;
      document.removeEventListener("keydown", teclaModal);
      teclaModal = null;
      if (focoPrevio && focoPrevio.focus) focoPrevio.focus();
      resolve(valor);
    };

    teclaModal = e => {
      if (e.key === "Escape") {
        e.preventDefault();
        cerrar(false);
      } else if (e.key === "Tab") {
        e.preventDefault();
        const botones = [no, si];
        const i = botones.indexOf(document.activeElement);
        const siguiente = e.shiftKey
          ? botones[i <= 0 ? botones.length - 1 : i - 1]
          : botones[(i + 1) % botones.length];
        siguiente.focus();
      }
    };

    document.addEventListener("keydown", teclaModal);
    si.onclick = () => cerrar(true);
    no.onclick = () => cerrar(false);
    modal.onclick = e => { if (e.target === modal) cerrar(false); };
    si.focus();
  });
}

// ============================================================
//  4. VALIDACIÓN EN LOS FORMULARIOS
// ============================================================
function marcarError(campo, mensaje) {
  const contenedor = campo.closest(".campo");
  campo.setAttribute("aria-invalid", "true");

  let error = contenedor.querySelector(".error-campo");
  if (!error) {
    error = document.createElement("span");
    error.className = "error-campo";
    error.id = `${campo.id}-error`;
    campo.setAttribute("aria-describedby", error.id);
    contenedor.appendChild(error);
  }
  error.textContent = mensaje;
  contenedor.classList.add("invalido");
}

function limpiarError(campo) {
  const contenedor = campo.closest(".campo");
  campo.removeAttribute("aria-invalid");
  campo.removeAttribute("aria-describedby");
  if (!contenedor) return;
  contenedor.classList.remove("invalido");
  const error = contenedor.querySelector(".error-campo");
  if (error) error.remove();
}

function limpiarErroresForm(form) {
  form.querySelectorAll("input, select, textarea").forEach(limpiarError);
}

// Cada validador devuelve los datos limpios, o null si hay errores
function validarFormCliente() {
  const form = $("formCliente");
  limpiarErroresForm(form);
  const nombre = $("nombreCli");
  const tel = $("telCli");
  let primero = null;

  if (!nombre.value.trim()) {
    marcarError(nombre, "Ingresá el nombre del cliente");
    primero = nombre;
  }
  const telLimpio = tel.value.replace(/[\s-]/g, "");
  if (!REGEX_TEL.test(telLimpio)) {
    marcarError(tel, "Ingresá solo números, entre 8 y 13 dígitos");
    primero = primero || tel;
  }
  if (primero) { primero.focus(); return null; }
  return { nombre: nombre.value.trim(), tel: telLimpio };
}

function validarFormServicio() {
  const form = $("formServicio");
  limpiarErroresForm(form);
  const nombre = $("servicioNombre");
  const precio = $("servicioPrecio");
  const duracion = $("servicioDuracion");
  let primero = null;

  if (!nombre.value.trim()) {
    marcarError(nombre, "Ingresá el nombre del servicio");
    primero = nombre;
  }
  if (precio.value === "" || Number(precio.value) < 0) {
    marcarError(precio, "El precio no puede ser negativo");
    primero = primero || precio;
  }
  const dur = Number(duracion.value);
  if (duracion.value === "" || dur < 5 || dur > 480) {
    marcarError(duracion, "Entre 5 y 480 minutos");
    primero = primero || duracion;
  }
  if (primero) { primero.focus(); return null; }
  return { nombre: nombre.value.trim(), precio: Number(precio.value), duracion: dur };
}

function validarFormTurno() {
  const form = $("formTurno");
  limpiarErroresForm(form);
  const cliente = $("selCliente");
  const servicio = $("selServicio");
  const fecha = $("fecha");
  const hora = $("hora");
  let primero = null;

  if (!cliente.value) {
    marcarError(cliente, db.clientes.length ? "Elegí un cliente" : "Primero cargá un cliente en la pestaña Clientes");
    primero = cliente;
  }
  if (!servicio.value) {
    marcarError(servicio, db.servicios.length ? "Elegí un servicio" : "Primero cargá un servicio en la pestaña Servicios");
    primero = primero || servicio;
  }
  if (!fecha.value) {
    marcarError(fecha, "Elegí una fecha");
    primero = primero || fecha;
  } else if (fecha.value < hoyISO()) {
    marcarError(fecha, "La fecha ya pasó. Elegí una fecha de hoy en adelante");
    primero = primero || fecha;
  }
  if (!hora.value) {
    marcarError(hora, "Elegí una hora");
    primero = primero || hora;
  }
  if (primero) { primero.focus(); return null; }
  return {
    clienteId: Number(cliente.value),
    servicioId: Number(servicio.value),
    fecha: fecha.value,
    hora: hora.value,
  };
}

function validarFormNegocio() {
  const form = $("formNegocio");
  limpiarErroresForm(form);
  const nombre = $("negocioNombre");
  const plantilla = $("negocioPlantilla");
  let primero = null;

  if (!nombre.value.trim()) {
    marcarError(nombre, "Ingresá el nombre del negocio");
    primero = nombre;
  }
  if (!plantilla.value.trim()) {
    marcarError(plantilla, "Escribí el mensaje de recordatorio");
    primero = primero || plantilla;
  }
  if (primero) { primero.focus(); return null; }
  return { nombre: nombre.value.trim(), plantilla: plantilla.value.trim(), tono: $("negocioTono").value };
}

// Mientras el usuario corrige un campo, se quita su error
document.addEventListener("input", e => {
  if (e.target.closest && e.target.closest(".campo.invalido")) limpiarError(e.target);
});

// ============================================================
//  5. HELPERS
// ============================================================
// Fecha en hora local (toISOString usaría UTC y podría dar el día siguiente de noche)
const fechaISO = d =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const hoyISO = () => fechaISO(new Date());
const pesos = n => "$ " + Number(n || 0).toLocaleString("es-AR");
// Iniciales para el avatar de cada cliente: "Ana García" -> "AG"
const iniciales = nombre =>
  String(nombre || "").trim().split(/\s+/).slice(0, 2).map(p => p[0] || "").join("").toUpperCase();
const nuevoId = () => Date.now() + Math.floor(Math.random() * 1000);

// Convierte "AAAA-MM-DD" a Date local
function parsearISO(s) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

// Estado vacío con título y ayuda; el ícono lo pone el CSS (.vacio::before)
function vacio(titulo, detalle) {
  return `<div class="vacio"><strong>${escapar(titulo)}</strong><small>${escapar(detalle)}</small></div>`;
}

function escapar(texto) {
  const div = document.createElement("div");
  div.textContent = texto == null ? "" : String(texto);
  return div.innerHTML;
}

function linkWhatsApp(tel, texto) {
  const numero = String(tel).replace(/\D/g, "");
  return "https://wa.me/54" + numero + "?text=" + encodeURIComponent(texto);
}

function buscarServicio(id) {
  return db.servicios.find(s => s.id === id)
    || { nombre: "(servicio eliminado)", precio: 0, duracion: 0 };
}

function buscarCliente(id) {
  return db.clientes.find(c => c.id === id) || { nombre: "(sin cliente)", tel: "" };
}

function armarMensaje(cliente, servicio, hora) {
  return db.negocio.plantilla
    .replaceAll("{cliente}", cliente.nombre)
    .replaceAll("{servicio}", servicio.nombre)
    .replaceAll("{hora}", hora)
    .replaceAll("{negocio}", db.negocio.nombre);
}

function saludoSegunHora() {
  const h = new Date().getHours();
  if (h < 12) return "Buenos días";
  if (h < 20) return "Buenas tardes";
  return "Buenas noches";
}

// ============================================================
//  6. ACCIONES
// ============================================================

// --- Turnos ---
function cambiarEstado(id, estado, metodo) {
  const turno = db.turnos.find(t => t.id === id);
  if (!turno) return;
  turno.estado = estado;
  if (metodo) turno.metodoPago = metodo;
  guardarDatos();
  render();
}

async function borrarTurno(id) {
  if (!(await confirmar("¿Borrar este turno?"))) return;
  db.turnos = db.turnos.filter(t => t.id !== id);
  guardarDatos();
  toast("Turno borrado");
  render();
}

function hayConflicto(fecha, hora) {
  return db.turnos.some(t => t.fecha === fecha && t.hora === hora && t.estado === "pendiente");
}

function alternarConfirmado(id) {
  const turno = db.turnos.find(t => t.id === id);
  if (!turno) return;
  turno.confirmado = !turno.confirmado;
  guardarDatos();
  render();
}

// --- Clientes ---
async function borrarCliente(id) {
  const cli = buscarCliente(id);
  const cantTurnos = db.turnos.filter(t => t.clienteId === id).length;
  const aviso = cantTurnos
    ? `¿Borrar a ${cli.nombre} y sus ${cantTurnos} turno(s)?`
    : `¿Borrar a ${cli.nombre}?`;
  if (!(await confirmar(aviso))) return;
  db.clientes = db.clientes.filter(c => c.id !== id);
  db.turnos = db.turnos.filter(t => t.clienteId !== id);
  guardarDatos();
  toast("Cliente borrado");
  render();
}

// --- Servicios ---
function cargarServicioEnFormulario(id) {
  const s = db.servicios.find(x => x.id === id);
  if (!s) return;
  servicioEditandoId = id;
  $("servicioId").value = s.id;
  $("servicioNombre").value = s.nombre;
  $("servicioPrecio").value = s.precio;
  $("servicioDuracion").value = s.duracion;
  $("tituloFormServicio").textContent = "Editar servicio";
  $("cancelarServicio").hidden = false;
  limpiarErroresForm($("formServicio"));
  $("servicioNombre").focus();
}

function resetFormularioServicio() {
  servicioEditandoId = null;
  $("formServicio").reset();
  limpiarErroresForm($("formServicio"));
  $("servicioId").value = "";
  $("tituloFormServicio").textContent = "Nuevo servicio";
  $("cancelarServicio").hidden = true;
}

function guardarServicio(datos) {
  if (servicioEditandoId !== null) {
    const s = db.servicios.find(x => x.id === servicioEditandoId);
    if (s) Object.assign(s, datos);
    toast("Servicio actualizado");
  } else {
    db.servicios.push({ id: nuevoId(), ...datos });
    toast("Servicio agregado");
  }
  guardarDatos();
  resetFormularioServicio();
  render();
}

async function borrarServicio(id) {
  const s = buscarServicio(id);
  const enUso = db.turnos.filter(t => t.servicioId === id).length;
  const aviso = enUso
    ? `¿Borrar "${s.nombre}"? Los ${enUso} turno(s) que lo usan quedarán sin servicio asignado.`
    : `¿Borrar "${s.nombre}"?`;
  if (!(await confirmar(aviso))) return;
  db.servicios = db.servicios.filter(x => x.id !== id);
  if (servicioEditandoId === id) resetFormularioServicio();
  guardarDatos();
  toast("Servicio borrado");
  render();
}

// --- Ajustes ---
function cargarAjustes() {
  $("negocioNombre").value = db.negocio.nombre;
  $("negocioPlantilla").value = db.negocio.plantilla;
  $("negocioTono").value = db.negocio.tono;
  $("tituloNegocio").textContent = db.negocio.nombre;
  cargarColoresEnFormulario();
  aplicarTema();
}

function guardarAjustes({ nombre, plantilla, tono }) {
  db.negocio.nombre = nombre;
  db.negocio.plantilla = plantilla;
  db.negocio.tono = TONOS.some(t => t.id === tono) ? tono : "tono-1";
  guardarDatos();
  cargarAjustes();
  toast("Datos guardados");
}

function guardarApariencia(primario, fondo) {
  db.tema = { primario, fondo };
  guardarDatos();
  aplicarTema();
  toast("Apariencia guardada");
}

function restablecerTema() {
  db.tema = { ...TEMA_POR_DEFECTO };
  db.modo = "claro";
  guardarDatos();
  cargarColoresEnFormulario();
  aplicarTema();
  toast("Colores restablecidos");
}

function cambiarModo(oscuro) {
  db.modo = oscuro ? "oscuro" : "claro";
  guardarDatos();
  aplicarTema();
}

function exportarBackup() {
  $("areaBackup").value = JSON.stringify(db);
  $("areaBackup").select();
  toast("Backup generado. Copiá el texto del cuadro.");
}

async function importarBackup() {
  const texto = $("areaBackup").value.trim();
  if (!texto) {
    toast("Pegá primero el contenido del backup", "error");
    $("areaBackup").focus();
    return;
  }
  if (!(await confirmar("Esto reemplaza todos los datos actuales. ¿Continuar?"))) return;
  try {
    db = normalizarDb(JSON.parse(texto));
    guardarDatos();
    cargarAjustes();
    render();
    toast("Backup importado");
  } catch (e) {
    toast("El texto no es un backup válido", "error");
  }
}

async function borrarTodo() {
  if (!(await confirmar("Se borrarán todos los clientes, turnos, servicios y colores. ¿Seguro?"))) return;
  db = datosIniciales();
  guardarDatos();
  cargarAjustes();
  resetFormularioServicio();
  render();
  toast("Datos borrados");
}

// ============================================================
//  7. CALENDARIO
// ============================================================

// Alinea el mes del calendario con la fecha seleccionada
function sincronizarMes() {
  const f = $("filtroFecha").value || hoyISO();
  const [anio, mes] = f.split("-").map(Number);
  mesVisto = { anio, mes: mes - 1 };
}

function moverMes(delta) {
  const d = new Date(mesVisto.anio, mesVisto.mes + delta, 1);
  mesVisto = { anio: d.getFullYear(), mes: d.getMonth() };
  renderCalendario();
}

function renderCalendario() {
  if (!mesVisto) sincronizarMes();
  const { anio, mes } = mesVisto;

  $("calTitulo").textContent =
    new Date(anio, mes, 1).toLocaleDateString("es-AR", { month: "long", year: "numeric" });

  const conteo = {};
  db.turnos.forEach(t => { conteo[t.fecha] = (conteo[t.fecha] || 0) + 1; });

  const seleccionado = $("filtroFecha").value;
  const hoy = hoyISO();
  const offset = (new Date(anio, mes, 1).getDay() + 6) % 7; // la semana empieza en lunes
  const celdas = Math.ceil((offset + new Date(anio, mes + 1, 0).getDate()) / 7) * 7;

  let html = "";
  for (let i = 0; i < celdas; i++) {
    const d = new Date(anio, mes, i - offset + 1);
    const fecha = fechaISO(d);
    const n = conteo[fecha] || 0;
    const clases = ["dia"];
    if (d.getMonth() !== mes) clases.push("otro");
    if (fecha === hoy) clases.push("hoy");
    if (fecha === seleccionado) clases.push("sel");
    const etiqueta = `${d.getDate()}: ${n} turno${n === 1 ? "" : "s"}`;
    html += `
      <button class="${clases.join(" ")}" data-fecha="${fecha}" aria-label="${etiqueta}"
              aria-pressed="${fecha === seleccionado}">
        <span>${d.getDate()}</span>${n ? `<i class="pts" aria-hidden="true">${n}</i>` : ""}
      </button>`;
  }
  $("calGrid").innerHTML = html;
}

// ============================================================
//  6b. COBROS (efectivo y transferencia)
// ============================================================
const ETIQUETAS_METODO = { efectivo: "Efectivo", transferencia: "Transferencia" };

function etiquetaMetodo(metodo) {
  return ETIQUETAS_METODO[metodo] || "Sin método";
}

// Suma los precios de los turnos hechos cobrados con un método dado
function sumaMetodo(turnos, metodo) {
  return turnos
    .filter(t => t.estado === "hecho" && t.metodoPago === metodo)
    .reduce((suma, t) => suma + buscarServicio(t.servicioId).precio, 0);
}

// Pregunta cómo se pagó. Devuelve "efectivo", "transferencia" o null si cancelan.
function elegirMetodo() {
  return new Promise(resolve => {
    const modal = $("modalPago");
    const opciones = [...modal.querySelectorAll("button[data-metodo]")];
    const cancelar = $("modalPagoCancelar");
    const enfocables = [...opciones, cancelar];
    const focoPrevio = document.activeElement;

    modal.hidden = false;

    const cerrar = valor => {
      modal.hidden = true;
      opciones.forEach(b => { b.onclick = null; });
      cancelar.onclick = null;
      modal.onclick = null;
      document.removeEventListener("keydown", teclaModal);
      teclaModal = null;
      if (focoPrevio && focoPrevio.focus) focoPrevio.focus();
      resolve(valor);
    };

    teclaModal = e => {
      if (e.key === "Escape") {
        e.preventDefault();
        cerrar(null);
      } else if (e.key === "Tab") {
        e.preventDefault();
        const i = enfocables.indexOf(document.activeElement);
        const siguiente = e.shiftKey
          ? enfocables[i <= 0 ? enfocables.length - 1 : i - 1]
          : enfocables[(i + 1) % enfocables.length];
        siguiente.focus();
      }
    };

    document.addEventListener("keydown", teclaModal);
    opciones.forEach(b => { b.onclick = () => cerrar(b.dataset.metodo); });
    cancelar.onclick = () => cerrar(null);
    modal.onclick = e => { if (e.target === modal) cerrar(null); };
    opciones[0].focus();
  });
}

// Marcar como hecho pregunta primero el método de pago
async function marcarHecho(id) {
  const metodo = await elegirMetodo();
  if (!metodo) return;
  cambiarEstado(id, "hecho", metodo);
  toast(`Cobro registrado en ${etiquetaMetodo(metodo).toLowerCase()}`);
}

// ============================================================
//  8. RECORDATORIOS
// ============================================================
function fechaManana() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return fechaISO(d);
}

function renderRecordatorios() {
  const contenedor = $("recordatorios");
  const lista = db.turnos
    .filter(t => t.fecha === fechaManana() && t.estado === "pendiente")
    .sort((a, b) => a.hora.localeCompare(b.hora));

  if (!lista.length) {
    contenedor.innerHTML = vacio("No hay turnos para mañana", "Cuando agendes un turno para mañana, aparecerá acá.");
    return;
  }

  contenedor.innerHTML = lista.map((t, i) => {
    const cli = buscarCliente(t.clienteId);
    const ser = buscarServicio(t.servicioId);
    const msg = armarMensaje(cli, ser, t.hora);
    const ok = !!t.confirmado;

    return `
      <div class="card" style="--i:${i}">
        <div class="fila-card">
          <div>
            <div class="hora">${escapar(t.hora)} — ${escapar(cli.nombre)}</div>
            <small>${escapar(ser.nombre)}</small>
          </div>
          <span class="chip ${ok ? "ok" : ""}">${ok ? "Confirmado" : "Sin confirmar"}</span>
        </div>
        <div class="acciones">
          ${cli.tel ? `<a class="btn wa" target="_blank" rel="noopener" href="${linkWhatsApp(cli.tel, msg)}">Enviar recordatorio</a>` : ""}
          <button class="btn sec" data-accion-conf="${t.id}" type="button">${ok ? "Desmarcar" : "Marcar confirmado"}</button>
        </div>
      </div>`;
  }).join("");
}

// ============================================================
//  9. REPORTES
// ============================================================
function rangoPeriodo(periodo) {
  const hoy = new Date();
  let desde;
  let hasta;

  if (periodo === "semana") {
    const dow = (hoy.getDay() + 6) % 7; // lunes = 0
    desde = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - dow);
    hasta = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate() + 6);
  } else if (periodo === "mes") {
    desde = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    hasta = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0);
  } else {
    desde = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
    hasta = new Date(hoy.getFullYear(), hoy.getMonth(), 0);
  }
  return { desde: fechaISO(desde), hasta: fechaISO(hasta) };
}

function metricasRango({ desde, hasta }) {
  const turnos = db.turnos.filter(t => t.fecha >= desde && t.fecha <= hasta);
  const hechos = turnos.filter(t => t.estado === "hecho");
  const noVinieron = turnos.filter(t => t.estado === "no vino").length;

  const ingresosPorDia = {};
  const cortesPorServicio = {};
  let ingresos = 0;

  hechos.forEach(t => {
    const precio = buscarServicio(t.servicioId).precio;
    ingresos += precio;
    ingresosPorDia[t.fecha] = (ingresosPorDia[t.fecha] || 0) + precio;
    cortesPorServicio[t.servicioId] = (cortesPorServicio[t.servicioId] || 0) + 1;
  });

  const top = Object.entries(cortesPorServicio)
    .map(([id, cantidad]) => ({ nombre: buscarServicio(Number(id)).nombre, cantidad }))
    .sort((a, b) => b.cantidad - a.cantidad)
    .slice(0, 3);

  const cobrosPorMetodo = {
    efectivo: { total: 0, cantidad: 0 },
    transferencia: { total: 0, cantidad: 0 },
  };
  hechos.forEach(t => {
    if (!cobrosPorMetodo[t.metodoPago]) return;
    cobrosPorMetodo[t.metodoPago].total += buscarServicio(t.servicioId).precio;
    cobrosPorMetodo[t.metodoPago].cantidad += 1;
  });

  return {
    ingresos,
    cobrosPorMetodo,
    cortes: hechos.length,
    noVinieron,
    ticket: hechos.length ? Math.round(ingresos / hechos.length) : 0,
    ingresosPorDia,
    top,
  };
}

function renderReportes() {
  const rango = rangoPeriodo(periodoReporte);
  const m = metricasRango(rango);

  let chipComparacion = "";
  if (periodoReporte === "mes") {
    const anterior = metricasRango(rangoPeriodo("mesAnterior")).ingresos;
    if (anterior > 0) {
      const variacion = Math.round(((m.ingresos - anterior) / anterior) * 100);
      chipComparacion = `<span class="chip ${variacion >= 0 ? "sube" : "baja"}">${variacion >= 0 ? "+" : ""}${variacion}% vs mes anterior</span>`;
    }
  }

  const dias = [];
  const fin = parsearISO(rango.hasta);
  for (let d = parsearISO(rango.desde); d <= fin; d.setDate(d.getDate() + 1)) {
    dias.push(fechaISO(d));
  }
  const maximo = Math.max(1, ...Object.values(m.ingresosPorDia));
  const barras = dias.map(f => {
    const valor = m.ingresosPorDia[f] || 0;
    const alto = Math.round((valor / maximo) * 100);
    return `<div class="barra" title="${f}: ${pesos(valor)}"><i style="height:${alto}%"></i></div>`;
  }).join("");

  const topHtml = m.top.length
    ? m.top.map(s => `<div class="fila-top"><span>${escapar(s.nombre)}</span><strong>${s.cantidad} corte(s)</strong></div>`).join("")
    : vacio("Sin cortes hechos", "Los cortes marcados como hechos en este período aparecen acá.");

  $("reporteContenido").innerHTML = `
    <div class="kpis">
      <div class="kpi"><small>Ingresos</small><strong>${pesos(m.ingresos)}</strong>${chipComparacion}</div>
      <div class="kpi"><small>Cortes hechos</small><strong>${m.cortes}</strong></div>
      <div class="kpi"><small>Ticket promedio</small><strong>${pesos(m.ticket)}</strong></div>
      <div class="kpi"><small>No vinieron</small><strong>${m.noVinieron}</strong></div>
    </div>
    <div class="form" style="margin-top:16px">
      <h2 class="subtitulo">Ingresos por día</h2>
      <div class="barras" role="img" aria-label="Ingresos por día en el período">${barras}</div>
      <div class="ejes"><span>${rango.desde}</span><span>${rango.hasta}</span></div>
    </div>
    <div class="form">
      <h2 class="subtitulo">Cobros por método</h2>
      <div class="cobro-fila">
        <div class="izq">
          <img src="assets/efectivo.png" alt="" aria-hidden="true">
          <div><span>Efectivo</span><small>${m.cobrosPorMetodo.efectivo.cantidad} cobro(s)</small></div>
        </div>
        <strong>${pesos(m.cobrosPorMetodo.efectivo.total)}</strong>
      </div>
      <div class="cobro-fila">
        <div class="izq">
          <img src="assets/transferencia.png" alt="" aria-hidden="true">
          <div><span>Transferencia</span><small>${m.cobrosPorMetodo.transferencia.cantidad} cobro(s)</small></div>
        </div>
        <strong>${pesos(m.cobrosPorMetodo.transferencia.total)}</strong>
      </div>
    </div>
    <div class="form">
      <h2 class="subtitulo">Servicios más pedidos</h2>
      ${topHtml}
    </div>`;
}

// ============================================================
//  10. RENDER
// ============================================================
function renderSelects() {
  $("selCliente").innerHTML = db.clientes.length
    ? db.clientes.map(c => `<option value="${escapar(c.id)}">${escapar(c.nombre)}</option>`).join("")
    : `<option value="">Sin clientes</option>`;

  $("selServicio").innerHTML = db.servicios.length
    ? db.servicios.map(s =>
        `<option value="${escapar(s.id)}">${escapar(s.nombre)} (${pesos(s.precio)})</option>`).join("")
    : `<option value="">Sin servicios</option>`;
}

function renderAgenda() {
  const dia = $("filtroFecha").value;
  const contenedor = $("listaTurnos");

  const turnosDia = db.turnos
    .filter(t => t.fecha === dia)
    .sort((a, b) => a.hora.localeCompare(b.hora));

  const hechos = turnosDia.filter(t => t.estado === "hecho");
  const ingresos = hechos.reduce((suma, t) => suma + buscarServicio(t.servicioId).precio, 0);
  const pendientes = turnosDia.filter(t => t.estado === "pendiente").length;

  $("resumenDia").innerHTML = `
    Turnos: <strong>${turnosDia.length}</strong> · Pendientes: <strong>${pendientes}</strong><br>
    Ingresos del día: <strong>${pesos(ingresos)}</strong><br>
    Efectivo: <strong>${pesos(sumaMetodo(turnosDia, "efectivo"))}</strong> ·
    Transferencia: <strong>${pesos(sumaMetodo(turnosDia, "transferencia"))}</strong>`;

  if (!turnosDia.length) {
    contenedor.innerHTML = vacio("No hay turnos para este día", "Tocá Nuevo para agendar el primero.");
    return;
  }

  contenedor.innerHTML = turnosDia.map((t, i) => {
    const cli = buscarCliente(t.clienteId);
    const ser = buscarServicio(t.servicioId);
    const msg = armarMensaje(cli, ser, t.hora);

    return `
      <div class="card turno estado-${escapar(t.estado)}" style="--i:${i}">
        <div class="hora">${escapar(t.hora)} — ${escapar(cli.nombre)}</div>
        <small>${escapar(ser.nombre)} · ${pesos(ser.precio)} · ${escapar(t.estado)}${t.estado === "hecho" ? ` · ${etiquetaMetodo(t.metodoPago)}` : ""}</small>
        <div class="acciones">
          ${t.estado === "pendiente" ? `
            <button class="btn" data-accion="hecho" data-id="${t.id}" type="button">Marcar hecho</button>
            <button class="btn sec" data-accion="no-vino" data-id="${t.id}" type="button">No vino</button>` : ""}
          ${cli.tel ? `<a class="btn wa" target="_blank" rel="noopener" href="${linkWhatsApp(cli.tel, msg)}">WhatsApp</a>` : ""}
          <button class="btn peligro" data-accion="borrar" data-id="${t.id}" type="button">Borrar</button>
        </div>
      </div>`;
  }).join("");
}

function renderClientes() {
  const contenedor = $("listaClientes");

  if (!db.clientes.length) {
    contenedor.innerHTML = vacio("Todavía no hay clientes", "Agregá tu primera clienta o cliente desde el formulario de arriba.");
    return;
  }

  const termino = $("buscarCliente").value.trim().toLowerCase();
  const coincidencias = db.clientes.filter(c =>
    c.nombre.toLowerCase().includes(termino) || String(c.tel).includes(termino));

  if (!coincidencias.length) {
    contenedor.innerHTML = vacio("No hay clientes que coincidan", "Probá con otro nombre o teléfono.");
    return;
  }

  const hoy = hoyISO();
  contenedor.innerHTML = coincidencias.map((c, i) => {
    const visitas = db.turnos.filter(t => t.clienteId === c.id && t.estado === "hecho").length;
    const proximo = db.turnos
      .filter(t => t.clienteId === c.id && t.estado === "pendiente" && t.fecha >= hoy)
      .sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora))[0];
    const etiquetaProximo = proximo
      ? `Próximo turno: ${escapar(proximo.fecha)} ${escapar(proximo.hora)}`
      : "Sin turnos próximos";

    return `
      <div class="card" style="--i:${i}">
        <div class="fila-card">
          <div class="cliente-info">
            <span class="avatar-iniciales" aria-hidden="true">${escapar(iniciales(c.nombre))}</span>
          <div>
            <strong>${escapar(c.nombre)}</strong>
            <small>${escapar(c.tel)} · ${visitas} visita(s)</small>
            <small>${etiquetaProximo}</small>
          </div>
          </div>
          <button class="btn chico peligro" data-accion-cliente="borrar" data-id="${c.id}" type="button">Borrar</button>
        </div>
      </div>`;
  }).join("");
}

function renderServicios() {
  const contenedor = $("listaServicios");

  if (!db.servicios.length) {
    contenedor.innerHTML = vacio("No hay servicios cargados", "Cargá los servicios con su precio y duración.");
    return;
  }

  contenedor.innerHTML = db.servicios.map((s, i) => `
    <div class="card" style="--i:${i}">
      <div class="fila-card">
        <div>
          <strong>${escapar(s.nombre)}</strong>
          <small>${pesos(s.precio)} · ${escapar(s.duracion)} min</small>
        </div>
        <div class="acciones">
          <button class="btn chico sec" data-accion-servicio="editar" data-id="${s.id}" type="button">Editar</button>
          <button class="btn chico peligro" data-accion-servicio="borrar" data-id="${s.id}" type="button">Borrar</button>
        </div>
      </div>
    </div>`).join("");
}

function render() {
  renderPanelAvisos();
  renderSelects();
  renderCalendario();
  renderRecordatorios();
  renderAgenda();
  renderClientes();
  renderServicios();
  renderReportes();
}

// Estado de carga: placeholders animados mientras se arma la pantalla
function mostrarEsqueleto() {
  const bloque = `<div class="skeleton" aria-hidden="true"></div>`;
  ["listaTurnos", "recordatorios", "listaClientes", "listaServicios"].forEach(id => {
    $(id).innerHTML = bloque.repeat(3);
    $(id).setAttribute("aria-busy", "true");
  });
}

// ============================================================
//  11. NAVEGACIÓN
// ============================================================
function activarTab(nombre) {
  document.querySelectorAll(".tab").forEach(b => {
    const activo = b.dataset.tab === nombre;
    b.classList.toggle("activo", activo);
    if (activo) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
  document.querySelectorAll(".vista").forEach(v =>
    v.classList.toggle("activa", v.id === nombre));
  window.scrollTo({ top: 0, behavior: "smooth" });
  render();
}

// ============================================================
//  12. EVENTOS
// ============================================================
function iniciarEventos() {
  // Navegación: clic y flechas izquierda/derecha
  const tabs = [...document.querySelectorAll(".tab")];
  tabs.forEach((btn, i) => {
    btn.addEventListener("click", () => activarTab(btn.dataset.tab));
    btn.addEventListener("keydown", e => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      const paso = e.key === "ArrowRight" ? 1 : -1;
      const siguiente = tabs[(i + paso + tabs.length) % tabs.length];
      siguiente.focus();
      activarTab(siguiente.dataset.tab);
    });
  });

  // Agenda
  $("filtroFecha").addEventListener("change", () => {
    sincronizarMes();
    render();
  });

  $("calPrev").addEventListener("click", () => moverMes(-1));
  $("calNext").addEventListener("click", () => moverMes(1));
  $("calHoy").addEventListener("click", () => {
    $("filtroFecha").value = hoyISO();
    sincronizarMes();
    render();
  });
  $("calGrid").addEventListener("click", e => {
    const celda = e.target.closest("button[data-fecha]");
    if (!celda) return;
    $("filtroFecha").value = celda.dataset.fecha;
    sincronizarMes();
    render();
  });

  $("listaTurnos").addEventListener("click", e => {
    const btn = e.target.closest("button[data-accion]");
    if (!btn) return;
    const id = Number(btn.dataset.id);
    if (btn.dataset.accion === "hecho") marcarHecho(id);
    if (btn.dataset.accion === "no-vino") cambiarEstado(id, "no vino");
    if (btn.dataset.accion === "borrar") borrarTurno(id);
  });

  $("recordatorios").addEventListener("click", e => {
    const btn = e.target.closest("button[data-accion-conf]");
    if (btn) alternarConfirmado(Number(btn.dataset.accionConf));
  });

  // Nuevo turno
  $("formTurno").addEventListener("submit", async e => {
    e.preventDefault();
    const datos = validarFormTurno();
    if (!datos) return;

    if (hayConflicto(datos.fecha, datos.hora) &&
        !(await confirmar("Ya hay un turno pendiente a esa hora. ¿Guardar igual?"))) {
      return;
    }

    db.turnos.push({ id: nuevoId(), ...datos, estado: "pendiente" });
    guardarDatos();
    $("filtroFecha").value = datos.fecha;
    sincronizarMes();
    e.target.reset();
    $("fecha").value = datos.fecha;
    toast("Turno guardado");
    activarTab("agenda");
  });

  // Clientes
  $("formCliente").addEventListener("submit", e => {
    e.preventDefault();
    const datos = validarFormCliente();
    if (!datos) return;
    db.clientes.push({ id: nuevoId(), ...datos });
    guardarDatos();
    e.target.reset();
    limpiarErroresForm(e.target);
    toast("Cliente agregado");
    render();
  });

  $("buscarCliente").addEventListener("input", renderClientes);

  $("listaClientes").addEventListener("click", e => {
    const btn = e.target.closest("button[data-accion-cliente]");
    if (btn) borrarCliente(Number(btn.dataset.id));
  });

  // Servicios
  $("formServicio").addEventListener("submit", e => {
    e.preventDefault();
    const datos = validarFormServicio();
    if (datos) guardarServicio(datos);
  });

  $("cancelarServicio").addEventListener("click", resetFormularioServicio);

  $("listaServicios").addEventListener("click", e => {
    const btn = e.target.closest("button[data-accion-servicio]");
    if (!btn) return;
    const id = Number(btn.dataset.id);
    if (btn.dataset.accionServicio === "editar") cargarServicioEnFormulario(id);
    if (btn.dataset.accionServicio === "borrar") borrarServicio(id);
  });

  // Reportes
  $("segPeriodo").addEventListener("click", e => {
    const btn = e.target.closest("button[data-periodo]");
    if (!btn) return;
    periodoReporte = btn.dataset.periodo;
    document.querySelectorAll(".seg").forEach(b => {
      const activo = b === btn;
      b.classList.toggle("activo", activo);
      b.setAttribute("aria-pressed", String(activo));
    });
    renderReportes();
  });

  // Ajustes: datos del negocio
  $("formNegocio").addEventListener("submit", e => {
    e.preventDefault();
    const datos = validarFormNegocio();
    if (datos) guardarAjustes(datos);
  });
  $("probarTono").addEventListener("click", () => reproducirTono($("negocioTono").value));

  // Ajustes: apariencia
  $("modoOscuro").addEventListener("change", e => cambiarModo(e.target.checked));

  const colorPrimario = $("colorPrimario");
  const colorFondo = $("colorFondo");
  [colorPrimario, colorFondo].forEach(input =>
    input.addEventListener("input", () =>
      aplicarTemaPrevia(colorPrimario.value, colorFondo.value)));

  $("formTema").addEventListener("submit", e => {
    e.preventDefault();
    guardarApariencia(colorPrimario.value, colorFondo.value);
  });

  document.querySelectorAll(".preset").forEach(btn =>
    btn.addEventListener("click", () => {
      colorPrimario.value = btn.dataset.primario;
      colorFondo.value = btn.dataset.fondo;
      aplicarTemaPrevia(btn.dataset.primario, btn.dataset.fondo);
    }));

  $("btnRestablecerTema").addEventListener("click", restablecerTema);

  // Ajustes: backup y reinicio
  $("btnExportar").addEventListener("click", exportarBackup);
  $("btnImportar").addEventListener("click", importarBackup);
  $("btnBorrarTodo").addEventListener("click", borrarTodo);
}

// ============================================================
//  12b. INSTALAR Y COMPARTIR
// ============================================================
let eventoInstalar = null;
const esIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
const yaInstalada = () =>
  window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

// Aviso en la pantalla de inicio: se muestra si la app no está instalada
// y el usuario no lo cerró antes.
const CLAVE_BANNER_CERRADO = "turnosBannerCerrado";

function iniciarInstalacion() {
  if (yaInstalada()) return;

  const banner = $("bannerInstalar");
  let cerrado = false;
  try {
    cerrado = localStorage.getItem(CLAVE_BANNER_CERRADO) === "1";
  } catch (e) {}

  // iPhone: no hay botón de instalación, así que el aviso explica los pasos
  if (esIOS) {
    $("bannerTexto").textContent = "Tocá Compartir en Safari y elegí Agregar a pantalla de inicio.";
    if (!cerrado) banner.hidden = false;
  }

  // Android / Chrome: el navegador avisa cuando la app se puede instalar
  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault();
    eventoInstalar = e;
    $("bannerInstalarBtn").hidden = false;
    if (!cerrado) banner.hidden = false;
  });

  window.addEventListener("appinstalled", () => {
    eventoInstalar = null;
    banner.hidden = true;
    toast("App instalada. Ya la tenés en la pantalla de inicio");
  });

  $("bannerInstalarBtn").addEventListener("click", async () => {
    if (!eventoInstalar) return;
    eventoInstalar.prompt();
    await eventoInstalar.userChoice;
    eventoInstalar = null;
    banner.hidden = true;
  });

  $("bannerCerrar").addEventListener("click", () => {
    banner.hidden = true;
    try {
      localStorage.setItem(CLAVE_BANNER_CERRADO, "1");
    } catch (e) {}
  });
}

iniciarInstalacion();

// ============================================================
//  12c. AVISOS DE TURNOS
// ============================================================
// Nota: los avisos llegan mientras la app está abierta o en segundo plano
// en el celu. Para avisos con la app cerrada hace falta un servidor (push).
const CLAVE_AVISADOS = "turnosAvisados";
const MINUTOS_AVISO = 30;

function turnosProximos() {
  const ahora = new Date();
  return db.turnos
    .filter(t => t.estado === "pendiente")
    .map(t => ({ ...t, inicio: new Date(`${t.fecha}T${t.hora}`) }))
    .filter(t => t.inicio >= ahora)
    .sort((a, b) => a.inicio - b.inicio);
}

function renderPanelAvisos() {
  const proximos = turnosProximos();
  const en24h = proximos.filter(t => t.inicio - new Date() <= 24 * 3600 * 1000).length;

  const badge = $("badgeAvisos");
  badge.textContent = en24h;
  badge.hidden = en24h === 0;
  $("btnAvisos").setAttribute("aria-label", `Próximos turnos: ${en24h} en las próximas 24 horas`);

  $("listaAvisos").innerHTML = proximos.length
    ? proximos.slice(0, 6).map((t, i) => {
        const cli = buscarCliente(t.clienteId);
        const ser = buscarServicio(t.servicioId);
        return `
          <div class="card aviso-turno" style="--i:${i}">
            <div class="hora">${escapar(t.fecha.split("-").reverse().join("/"))} · ${escapar(t.hora)}</div>
            <small>${escapar(cli.nombre)} · ${escapar(ser.nombre)}</small>
          </div>`;
      }).join("")
    : vacio("No hay turnos próximos", "Acá verás los próximos turnos pendientes.");

  const estado = $("estadoPermiso");
  const btn = $("btnPermiso");
  if (!("Notification" in window)) {
    btn.hidden = true;
    estado.textContent = "Este navegador no permite avisos.";
  } else if (Notification.permission === "granted") {
    btn.hidden = true;
    estado.textContent = `Avisos activados: te avisamos ${MINUTOS_AVISO} minutos antes de cada turno.`;
  } else if (Notification.permission === "denied") {
    btn.hidden = true;
    estado.textContent = "Los avisos están bloqueados. Podés habilitarlos desde la configuración del navegador.";
  } else {
    btn.hidden = false;
    estado.textContent = "Activá los avisos para que te avisemos antes de cada turno.";
  }
}

// Tonos disponibles: los archivos están en assets/ y se eligen en Ajustes
const TONOS = [
  { id: "tono-1", nombre: "Tono 1", archivo: "assets/tono-1.mp3" },
  { id: "tono-2", nombre: "Tono 2", archivo: "assets/tono-2.mp3" },
  { id: "tono-3", nombre: "Tono 3", archivo: "assets/tono-3.mp3" },
];

let audioTono = null;

function reproducirTono(id) {
  const tono = TONOS.find(t => t.id === id) || TONOS[0];
  try {
    if (!audioTono || audioTono.src.indexOf(tono.archivo) === -1) {
      audioTono = new Audio(tono.archivo);
    }
    audioTono.currentTime = 0;
    audioTono.play().catch(() => {});
  } catch (e) {}
}

// Usa el service worker cuando está disponible (funciona en Android); si no, la API directa
async function mostrarAviso(titulo, opciones) {
  reproducirTono(db.negocio.tono);
  try {
    const reg = await navigator.serviceWorker.ready;
    return reg.showNotification(titulo, opciones);
  } catch (e) {
    return new Notification(titulo, opciones);
  }
}

function revisarAvisos() {
  if (!licenciaOk) return;
  if (!("Notification" in window) || Notification.permission !== "granted") return;

  let avisados = [];
  try {
    avisados = JSON.parse(localStorage.getItem(CLAVE_AVISADOS) || "[]");
  } catch (e) {}

  const ahora = new Date();
  turnosProximos().forEach(t => {
    const minutos = Math.round((t.inicio - ahora) / 60000);
    const clave = `${t.id}-${t.fecha}-${t.hora}`;
    if (minutos > MINUTOS_AVISO || avisados.includes(clave)) return;

    const cli = buscarCliente(t.clienteId);
    const ser = buscarServicio(t.servicioId);
    mostrarAviso(`Turno en ${minutos} min`, {
      body: `${t.hora} · ${cli.nombre} · ${ser.nombre}`,
      icon: "assets/icon-192.png",
      tag: clave,
    });
    avisados.push(clave);
  });

  try {
    localStorage.setItem(CLAVE_AVISADOS, JSON.stringify(avisados.slice(-200)));
  } catch (e) {}
}

async function pedirPermiso() {
  if (!("Notification" in window)) return;
  const respuesta = await Notification.requestPermission();
  renderPanelAvisos();
  if (respuesta === "granted") {
    toast("Avisos activados");
    revisarAvisos();
  } else {
    toast("No se activaron los avisos", "error");
  }
}

function iniciarAvisos() {
  $("btnAvisos").addEventListener("click", () => {
    const panel = $("panelAvisos");
    const abrir = panel.hidden;
    panel.hidden = !abrir;
    $("btnAvisos").setAttribute("aria-expanded", String(abrir));
    if (abrir) renderPanelAvisos();
  });
  $("btnPermiso").addEventListener("click", pedirPermiso);

  renderPanelAvisos();
  revisarAvisos();
  setInterval(() => {
    revisarAvisos();
    renderPanelAvisos();
  }, 60000);
}

// ============================================================
//  13. INICIO
// ============================================================
// ============================================================
//  12d. BIENVENIDA (solo primer uso)
// ============================================================
const CLAVE_BIENVENIDA = "turnosBienvenidaVista";
let pasoBienvenida = 1;
const TOTAL_PASOS = 3;

function necesitaBienvenida() {
  let vista = false;
  try { vista = localStorage.getItem(CLAVE_BIENVENIDA) === "si"; } catch (e) {}
  return !vista && db.clientes.length === 0 && db.turnos.length === 0 && db.negocio.nombre === "Mi Peluquería";
}

function irPasoBienvenida(n) {
  pasoBienvenida = n;
  document.querySelectorAll(".bpaso").forEach(s => s.classList.toggle("activo", Number(s.dataset.paso) === n));
  document.querySelectorAll(".punto").forEach((p, i) => p.classList.toggle("activo", i < n));
  $("bSiguiente").textContent = n === TOTAL_PASOS ? "Empezar" : "Siguiente";
  $("bOmitir").hidden = n === TOTAL_PASOS;
  const campo = document.querySelector(`.bpaso[data-paso="${n}"] input`);
  if (campo) setTimeout(() => campo.focus(), 250);
}

function cerrarBienvenida(guardar) {
  if (guardar) {
    const nombre = $("bNombre").value.trim();
    if (nombre) db.negocio.nombre = nombre;
    guardarApariencia($("bColor").value, db.tema.fondo);
    guardarDatos();
    cargarAjustes();
    toast("¡Listo! Tu negocio está configurado");
  }
  try { localStorage.setItem(CLAVE_BIENVENIDA, "si"); } catch (e) {}
  $("bienvenida").hidden = true;
}

function iniciarBienvenida() {
  $("bienvenida").hidden = false;
  irPasoBienvenida(1);
  $("bSiguiente").addEventListener("click", () => {
    if (pasoBienvenida < TOTAL_PASOS) irPasoBienvenida(pasoBienvenida + 1);
    else cerrarBienvenida(true);
  });
  $("bOmitir").addEventListener("click", () => cerrarBienvenida(false));
  $("bienvenida").addEventListener("keydown", e => {
    if (e.key === "Escape") cerrarBienvenida(false);
    if (e.key === "Enter" && e.target.tagName === "INPUT" && pasoBienvenida < TOTAL_PASOS) {
      e.preventDefault();
      irPasoBienvenida(pasoBienvenida + 1);
    }
  });
}

// ============================================================
//  12e. LICENCIA (código mensual)
// ============================================================
// Clave pública del generador (generar_codigo.py). La privada no va en este proyecto.
const CLAVE_PUBLICA_B64 = "BJ2hYDjZT1Efh+Bk3cUzEL1yHRQysSp/8RtDZefcFINTVSA4BBvjA+v/Kd5O7U/lSLWBZQWTzK4LcRzaPELy388=";
const CLAVE_LICENCIA = "turnosLicencia";
let licenciaOk = false;
let licenciaExp = null;

// Días corridos entre hoy y el vencimiento (0 = vence hoy)
function diasRestantes() {
  if (!licenciaExp) return null;
  const ms = parsearISO(licenciaExp) - parsearISO(hoyISO());
  return Math.round(ms / 86400000);
}

function renderAcceso() {
  const dias = diasRestantes();
  if (dias === null) return;
  const fin = licenciaExp.split("-").reverse().join("/");
  const texto = $("textoAcceso");
  const barra = $("barraAcceso");
  if (dias < 0) {
    texto.textContent = `Venció el ${fin}.`;
    barra.style.width = "0%";
  } else {
    texto.textContent = dias === 0
      ? `Tu acceso vence hoy (${fin}).`
      : `Te quedan ${dias} ${dias === 1 ? "día" : "días"} de acceso (vence el ${fin}).`;
    barra.style.width = `${Math.min(100, Math.round((dias / 31) * 100))}%`;
  }
  barra.className = dias <= 5 ? "alerta" : "";
}

// Avisa al abrir la app si el acceso está por vencer
function avisarVencimiento() {
  const dias = diasRestantes();
  if (dias !== null && dias >= 0 && dias <= 5) {
    toast(dias === 0 ? "Tu acceso vence hoy" : `Tu acceso vence en ${dias} ${dias === 1 ? "día" : "días"}`, "error");
  }
}

function bytesDeBase64(texto) {
  const s = texto.replace(/-/g, "+").replace(/_/g, "/");
  const relleno = s.length % 4 ? "=".repeat(4 - (s.length % 4)) : "";
  return Uint8Array.from(atob(s + relleno), c => c.charCodeAt(0));
}

// Devuelve { exp, id } si el código es auténtico, o null si no lo es
async function verificarCodigo(codigo) {
  try {
    // Se quitan todos los espacios y saltos de línea, así se puede pegar tal cual viene
    const [cuerpo, firma] = codigo.replace(/\s+/g, "").split(".");
    if (!cuerpo || !firma) return null;
    const datos = bytesDeBase64(cuerpo);
    const clave = await crypto.subtle.importKey(
      "raw", bytesDeBase64(CLAVE_PUBLICA_B64),
      { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    const valido = await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" }, clave, bytesDeBase64(firma), datos);
    if (!valido) return null;
    const info = JSON.parse(new TextDecoder().decode(datos));
    return info && info.exp ? info : null;
  } catch (e) {
    return null;
  }
}

// --- Cuentas (Supabase) ---
const SUPABASE_URL = "https://xackqpjwglobjkyjtmwg.supabase.co";
const SUPABASE_CLAVE_PUBLICA = "sb_publishable_1bImNTS0sdVGsU3bPMLOMg_ThpZh1pf";
const CLAVE_VENCE_CACHE = "turnosVenceCache";
let supa = null;

function iniciarSupabase() {
  // Si la librería no cargó (sin internet), la app sigue con el código de acceso
  if (window.supabase && !supa) {
    supa = window.supabase.createClient(SUPABASE_URL, SUPABASE_CLAVE_PUBLICA);
  }
}

// Devuelve { vence } si hay una cuenta con sesión, o null
async function revisarCuenta() {
  if (!supa) return null;
  try {
    const { data } = await supa.auth.getSession();
    if (!data.session) return null;
    const uid = data.session.user.id;
    const { data: fila, error } = await supa.from("peluquerias")
      .select("vence").eq("id", uid).maybeSingle();
    if (error) throw error;
    if (!fila) return { sinPeluqueria: true };
    localStorage.setItem(CLAVE_VENCE_CACHE, JSON.stringify({ uid, vence: fila.vence }));
    return { vence: fila.vence };
  } catch (e) {
    // Sin conexión: se usa la última fecha confirmada
    try {
      const cache = JSON.parse(localStorage.getItem(CLAVE_VENCE_CACHE) || "null");
      if (cache) return { vence: cache.vence };
    } catch (err) {}
    return null;
  }
}

async function revisarLicencia() {
  iniciarSupabase();
  const cuenta = await revisarCuenta();
  let info = null;
  let sinPeluqueria = false;

  if (cuenta && cuenta.sinPeluqueria) {
    sinPeluqueria = true;
  } else if (cuenta) {
    info = { exp: cuenta.vence };
  } else {
    const guardado = localStorage.getItem(CLAVE_LICENCIA) || "";
    info = guardado ? await verificarCodigo(guardado) : null;
  }

  licenciaOk = !!info && info.exp >= hoyISO();
  licenciaExp = info ? info.exp : null;
  renderAcceso();
  $("licencia").hidden = licenciaOk;
  if (!licenciaOk) {
    $("licenciaMensaje").textContent = sinPeluqueria
      ? "Tu cuenta todavía no tiene una peluquería asociada. Contactá para activarla."
      : info
        ? "Tu cuota venció. Contactá para renovar el acceso."
        : "Cargá tu código de acceso para usar la app.";
  }
  return licenciaOk;
}

function iniciarLogin() {
  $("formLogin").addEventListener("submit", async e => {
    e.preventDefault();
    const email = $("loginEmail").value.trim();
    const password = $("loginPassword").value;
    const error = $("loginError");
    iniciarSupabase();
    if (!supa) {
      error.textContent = "Necesitás conexión a internet para iniciar sesión.";
      return;
    }
    const { error: fallo } = await supa.auth.signInWithPassword({ email, password });
    if (fallo) {
      error.textContent = "Email o contraseña incorrectos.";
      return;
    }
    location.reload();
  });
}

function iniciarLicencia() {
  $("formLicencia").addEventListener("submit", async e => {
    e.preventDefault();
    const codigo = $("codigoLicencia").value.replace(/\s+/g, "");
    const error = $("licenciaError");
    const info = await verificarCodigo(codigo);
    if (!info) {
      error.textContent = "El código no es válido. Revisalo y volvé a intentar.";
      return;
    }
    if (info.exp < hoyISO()) {
      error.textContent = `Ese código venció el ${info.exp.split("-").reverse().join("/")}.`;
      return;
    }
    localStorage.setItem(CLAVE_LICENCIA, codigo);
    location.reload();
  });
}

async function iniciar() {
  cargarDatos();
  iniciarLicencia();
  if (!(await revisarLicencia())) return;
  $("filtroFecha").value = hoyISO();
  $("fecha").min = hoyISO();
  $("fecha").value = hoyISO();
  $("saludo").textContent = saludoSegunHora();
  cargarAjustes();
  renderAcceso();
  avisarVencimiento();
  iniciarEventos();
  iniciarAvisos();

  // Muestra placeholders un instante mientras se arma la pantalla
  mostrarEsqueleto();
  setTimeout(() => {
    document.querySelectorAll("[aria-busy]").forEach(el => el.removeAttribute("aria-busy"));
    render();
    if (necesitaBienvenida()) iniciarBienvenida();
  }, 450);
}

iniciar();
