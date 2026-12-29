const AREAS_CONFIG = [
  { nombre: "FRACCIONAMIENTO / HIDRÓGENO", corto: "Fracc. / Hidrógeno", color: "#1d4ed8" },
  { nombre: "COKER / ALQUILACIÓN", corto: "Coker / Alquilación", color: "#0284c7" },
  { nombre: "CRACKING", corto: "Cracking", color: "#15803d" },
  { nombre: "SUMINISTROS", corto: "Suministros", color: "#d97706" },
  { nombre: "ZONA INTERMEDIA", corto: "Zona Intermedia", color: "#6d28d9" },
  { nombre: "OLEODUCTO - ACUEDUCTO", corto: "Oleo. / Acueducto", color: "#0d9488" }
];

const SEGUNDOS_ROTACION = 20;
const DIAS_RETENCION_TV = 90;
let areaIndex = 0, segundos = SEGUNDOS_ROTACION, enPausa = false, baseDatos = [];
let fechaSeleccionadaISO = "";
let huellaDatosAnterior = "";

function formatoISO(f) {
  return f.getFullYear() + '-' + String(f.getMonth() + 1).padStart(2, '0') + '-' + String(f.getDate()).padStart(2, '0');
}

function parsearISOLocal(isoStr) {
  const p = isoStr.split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2]);
}

function normalizarFecha(str) {
  if (!str) return "";
  const limpio = str.trim();
  const m = limpio.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  if (m) return m[3] + '-' + m[2] + '-' + m[1];
  return limpio;
}

function obtenerFechaCorteISO() {
  const limite = new Date();
  limite.setDate(limite.getDate() - DIAS_RETENCION_TV);
  return formatoISO(limite);
}
function extraerOT(notas, descripcion) {
  const texto = (notas || '') + ' ' + (descripcion || '');
  const mNotas = texto.match(/\bO\.?\s*T\.?\s*[:#-]?\s*(\d{6,8})\b/i);
  if (mNotas && mNotas[1]) return mNotas[1];
  const mDesc = (descripcion || '').match(/:\s*(\d{7,8})\b/);
  if (mDesc && mDesc[1]) return mDesc[1];
  const mParen = (descripcion || '').match(/\(\s*(\d{7,8})\s*\)/);
  return (mParen && mParen[1]) ? mParen[1] : "";
}

function obtenerEspecialidad(esp, descripcion) {
  if (esp && esp.trim() !== '') return esp.trim();
  const d = (descripcion || '').toUpperCase();
  const encontradas = [];
  if (/\bCIVIL(ES)?\b/.test(d)) encontradas.push('CIVIL');
  if (/\bMEC[AÁ]NIC[OA]S?\b/.test(d)) encontradas.push('MECÁNICA');
  if (/\bSOLDADURA|SOLDADOR(ES)?\b/.test(d)) encontradas.push('SOLDADURA');
  if (/\bAISLACI[OÓ]N\b/.test(d)) encontradas.push('AISLACIÓN');
  if (/\bANDAMIOS?\b/.test(d)) encontradas.push('ANDAMIOS');
  if (/\bMAQUINARIA\b/.test(d)) encontradas.push('MAQUINARIA');
  return encontradas.join(' - ');
}
}

function obtenerInfoSemanaOperativa(fechaRef) {
  const f = new Date(fechaRef.getFullYear(), fechaRef.getMonth(), fechaRef.getDate());
  const diasDesdeMartes = (f.getDay() - 2 + 7) % 7;
  const inicioMartes = new Date(f); inicioMartes.setDate(f.getDate() - diasDesdeMartes);
  const finLunes = new Date(inicioMartes); finLunes.setDate(inicioMartes.getDate() + 6);
  const primerEnero = new Date(inicioMartes.getFullYear(), 0, 1);
  const martesSemana1 = new Date(primerEnero); martesSemana1.setDate(primerEnero.getDate() - ((primerEnero.getDay() - 2 + 7) % 7));
  const numSemana = Math.round((inicioMartes - martesSemana1) / 604800000) + 1;
  const fmt = d => String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
  return {
    codigo: 'PSMC ' + numSemana,
    inicioISO: formatoISO(inicioMartes),
    finISO: formatoISO(finLunes),
    rangoTexto: '(Mar ' + fmt(inicioMartes) + ' - Lun ' + fmt(finLunes) + ')'
  };
}

function abrirCalendario() {
  const input = document.getElementById('selectorFecha');
  if (input && typeof input.showPicker === 'function') {
    input.showPicker();
  } else if (input) {
    input.focus();
    input.click();
  }
}

function cambiarFechaFiltro(nuevaFechaISO) {
  if (!nuevaFechaISO) return;
  const hoyISO = formatoISO(new Date());
  fechaSeleccionadaISO = (nuevaFechaISO === hoyISO) ? "" : nuevaFechaISO;
  renderizar();
}

function volverAHoy() {
  fechaSeleccionadaISO = "";
  const input = document.getElementById('selectorFecha');
  if (input) input.value = formatoISO(new Date());
  renderizar();
}

function actualizarEncabezadoTiempo(fechaRef, esHistorico) {
  const infoSem = obtenerInfoSemanaOperativa(fechaRef);
  document.getElementById('codigoSemana').textContent = infoSem.codigo;
  document.getElementById('subRangoSemana').textContent = infoSem.rangoTexto;
  document.getElementById('fechaActualTexto').textContent = fechaRef.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  document.getElementById('mesActualLabel').textContent = fechaRef.toLocaleDateString('es-CL', { month: 'long', year: 'numeric' });
  document.getElementById('tituloKpiDia').textContent = esHistorico ? 'Permisos de la fecha' : 'Permisos recibidos hoy';
  document.getElementById('btnVolverHoy').style.display = esHistorico ? 'inline-block' : 'none';
}
function recargarScriptDatos() {
  const old = document.getElementById('scriptDatosVivo');
  if (old) old.remove();
  const s = document.createElement('script');
  s.id = 'scriptDatosVivo';
  s.src = 'datos.js?t=' + Date.now();
  s.onload = () => {
    const a = new Date();
    document.getElementById('horaActualizacion').textContent = String(a.getHours()).padStart(2, '0') + ':' + String(a.getMinutes()).padStart(2, '0') + ' hrs.';
    if (Array.isArray(window.DATOS_PERMISOS)) {
      const corteISO = obtenerFechaCorteISO();
      const filtrados = window.DATOS_PERMISOS.filter(r => normalizarFecha(r.Fecha) >= corteISO);
      const nuevaHuella = JSON.stringify(filtrados);
      if (nuevaHuella !== huellaDatosAnterior) {
        baseDatos = filtrados;
        huellaDatosAnterior = nuevaHuella;
        renderizar();
      }
      window.DATOS_PERMISOS = null;
    }
  };
  s.onerror = () => {};
  document.body.appendChild(s);
}

function renderizar() {
  const hoyRealISO = formatoISO(new Date());
  const objetivoISO = fechaSeleccionadaISO || hoyRealISO;
  const esHistorico = objetivoISO !== hoyRealISO;
  const fechaRef = parsearISOLocal(objetivoISO);

  const input = document.getElementById('selectorFecha');
  if (input && input.value !== objetivoISO) input.value = objetivoISO;

  actualizarEncabezadoTiempo(fechaRef, esHistorico);

  const infoSem = obtenerInfoSemanaOperativa(fechaRef);
  const inicioMesISO = fechaRef.getFullYear() + '-' + String(fechaRef.getMonth() + 1).padStart(2, '0') + '-01';
  const finMesISO = fechaRef.getFullYear() + '-' + String(fechaRef.getMonth() + 1).padStart(2, '0') + '-31';

  const delDia = baseDatos.filter(r => normalizarFecha(r.Fecha) === objetivoISO);
  const deLaSemana = baseDatos.filter(r => { const f = normalizarFecha(r.Fecha); return f >= infoSem.inicioISO && f <= infoSem.finISO; });
  const delMes = baseDatos.filter(r => { const f = normalizarFecha(r.Fecha); return f >= inicioMesISO && f <= finMesISO; });

  document.getElementById('kpiHoy').textContent = delDia.length;
  document.getElementById('subFechaHoy').textContent = 'Fecha: ' + objetivoISO.split('-').reverse().join('-');
  document.getElementById('kpiSemana').textContent = deLaSemana.length;

  const conteos = AREAS_CONFIG.map(a => ({ ...a, total: delMes.filter(r => (r.Area || '').toUpperCase() === a.nombre).length }));
  const maxVal = Math.max(...conteos.map(c => c.total), 1);
  document.getElementById('graficoMensual').innerHTML = conteos.map(c =>
    '<div class="bar-col">' +
      '<div class="bar-val">' + c.total + '</div>' +
      '<div class="bar-fill" style="height:' + Math.max(Math.round((c.total / maxVal) * 100), 6) + '%;background:' + c.color + '"></div>' +
      '<div class="bar-label">' + c.corto + '</div>' +
    '</div>'
  ).join('');

  const areaObj = AREAS_CONFIG[areaIndex];
  document.getElementById('tituloAreaTabla').textContent = 'Permisos de Trabajo – ' + areaObj.nombre;
  document.getElementById('contadorArea').textContent = 'Área ' + (areaIndex + 1) + ' de ' + AREAS_CONFIG.length;
  document.getElementById('pillsNavegacion').innerHTML = AREAS_CONFIG.map((a, i) =>
    '<span class="pill-item ' + (i === areaIndex ? 'active' : '') + '" onclick="seleccionarArea(' + i + ')">' + a.corto + '</span>'
  ).join('');

  const filas = delDia.filter(r => (r.Area || '').toUpperCase() === areaObj.nombre);
  const tbody = document.getElementById('cuerpoTabla');
  if (filas.length === 0) {
    const textoFechaMsg = esHistorico ? 'el <strong>' + objetivoISO.split('-').reverse().join('-') + '</strong>' : 'hoy';
    tbody.innerHTML = '<tr><td colspan="10" class="empty-msg">No se registran permisos recibidos ' + textoFechaMsg + ' para <strong>' + areaObj.nombre + '</strong></td></tr>';
    return;
  }
   tbody.innerHTML = filas.map((r, idx) => {
    const otLimpia = extraerOT(r.Notas, r.Descripcion);
    const espFinal = obtenerEspecialidad(r.Especialidad, r.Descripcion);
    return '<tr>' +
      '<td class="num-col">' + (idx + 1) + '</td>' +
      '<td>' + (r.Horallegada ? '<span class="hora-tag">' + r.Horallegada + '</span>' : '-') + '</td>' +
      '<td>' + (r.Horatermino ? '<span class="hora-tag">' + r.Horatermino + '</span>' : '-') + '</td>' +
      '<td>' + (r.Division || '-') + '</td>' +
      '<td>' + (r.Planta || '-') + '</td>' +
      '<td>' + (r.TAG || '-') + '</td>' +
      '<td>' + (espFinal ? '<span class="esp-tag">' + espFinal + '</span>' : '') + '</td>' +
      '<td>' + (r.Descripcion || '-') + '</td>' +
      '<td>' + (otLimpia ? '<span class="ot-num">' + otLimpia + '</span>' : '') + '</td>' +
      '<td><span class="permiso-num">' + (r.NumeroPermiso || '-') + '</span></td>' +
    '</tr>';
  }).join('');

}

setInterval(() => {
  if (!enPausa) {
    segundos--;
    if (segundos <= 0) { areaIndex = (areaIndex + 1) % AREAS_CONFIG.length; segundos = SEGUNDOS_ROTACION; renderizar(); }
    document.getElementById('timerSegundos').textContent = '00:' + String(segundos).padStart(2, '0') + ' s';
  }
}, 1000);

setInterval(() => {
  const ahora = new Date();
  if (ahora.getMinutes() === 0 && ahora.getHours() % 6 === 0) {
    window.location.reload();
  }
}, 60000);

function moverArea(d) { areaIndex = (areaIndex + d + AREAS_CONFIG.length) % AREAS_CONFIG.length; segundos = SEGUNDOS_ROTACION; renderizar(); }
function seleccionarArea(i) { areaIndex = i; segundos = SEGUNDOS_ROTACION; renderizar(); }
function alternarPausa() { enPausa = !enPausa; document.getElementById('btnPausa').textContent = enPausa ? '▶' : '⏸'; }

const hoyInicial = formatoISO(new Date());
actualizarEncabezadoTiempo(parsearISOLocal(hoyInicial), false);
renderizar();
recargarScriptDatos();
setInterval(recargarScriptDatos, 60000);
