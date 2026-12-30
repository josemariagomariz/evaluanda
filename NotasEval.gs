/**
 * Nota de evaluación (la que va a Séneca en cada sesión: 1.ª, 2.ª y Ordinaria).
 *
 * El Resumen propone la nota FINAL redondeada; el profe la ajusta alumno a
 * alumno o la fija entera. Aquí solo se guarda lo que el profe pone (la
 * propuesta se calcula al vuelo en el cliente) y qué unidades cuentan en cada
 * evaluación. Pestaña _notasEval, una fila por clase (como _informes):
 *     [evalId, datos]  con  datos = { '1'|'2'|'O': { u: [unidadId]|null, n: { alumnoId: nota }, c?: { alumnoId: comentario } } }
 * `c`: comentario de la celda de cada alumno/a (como los de la rejilla), CIFRADO: es dato personal.
 * Notas enteras de 1 a 10 (Séneca no admite 0 ni decimales en la evaluación).
 */

/**
 * Guarda cambios en una evaluación de una clase (con bloqueo).
 * `cambios` = { n: { alumnoId: nota|null } (null = vuelve a la propuesta), u: [unidadId]|null (opcional),
 *   c: { alumnoId: comentario|'' } (opcional; '' lo borra) }.
 * Devuelve el bloque de esa evaluación tal como queda.
 */
function guardarNotasEval(evalId, periodo, cambios) {
  var ss = abrirCuaderno_();
  return conLockUsuario_(function () { return NotasEval.guardar_(ss, evalId, periodo, cambios || {}); }, 'La nota de evaluación');
}

var NotasEval = (function () {

  var PERIODOS = ['1', '2', 'O'];

  function hoja_(ss) { return ss.getSheetByName(HOJAS.NOTAS_EVAL); }

  /** Nota válida para Séneca (entero 1-10) o null. */
  function nota_(v) {
    if (v == null || v === '') return null;
    var n = Math.round(Number(String(v).replace(',', '.')));
    return isFinite(n) && n >= 1 && n <= 10 ? n : null;
  }

  /** Normaliza el bloque leído: solo periodos conocidos, notas válidas y listas de ids. */
  function normalizar_(d) {
    var out = {};
    PERIODOS.forEach(function (p) {
      var x = (d || {})[p];
      if (!x || typeof x !== 'object') return;
      var n = {};
      Object.keys(x.n || {}).forEach(function (al) { var v = nota_(x.n[al]); if (v != null) n[al] = v; });
      out[p] = { u: Array.isArray(x.u) && x.u.length ? x.u.map(String) : null, n: n };
      var c = {};
      Object.keys(x.c || {}).forEach(function (al) { if (typeof x.c[al] === 'string' && x.c[al]) c[al] = x.c[al]; });
      if (Object.keys(c).length) out[p].c = c;
    });
    return out;
  }

  function parse_(json) {
    if (!json) return {};
    try { return normalizar_(JSON.parse(json)); } catch (e) { return {}; }
  }

  /** { '1'|'2'|'O': { u, n, c? } } de una clase, con los comentarios EN CLARO ({} si no hay nada
   *  guardado). `sinComentarios`: solo notas y unidades (no descifra lo que no se va a usar). */
  function leer_(ss, evalId, sinComentarios) {
    var sh = hoja_(ss), d = sh && evalId ? parse_(Datos.leerBloque_(sh, evalId).json) : {};
    Object.keys(d).forEach(function (p) {
      if (sinComentarios) { delete d[p].c; return; }
      var c = d[p].c;
      if (c) Object.keys(c).forEach(function (al) { c[al] = Cripto.descifrar(c[al]); });
    });
    return d;
  }

  function guardar_(ss, evalId, periodo, cambios) {
    if (!evalId || PERIODOS.indexOf(periodo) < 0) throw new Error('Falta la clase o la evaluación.');
    var sh = hoja_(ss), b = Datos.leerBloque_(sh, evalId), datos = parse_(b.json);
    var p = datos[periodo] || (datos[periodo] = { u: null, n: {} });
    Object.keys(cambios.n || {}).forEach(function (al) {
      var v = nota_(cambios.n[al]);
      if (v == null) delete p.n[al]; else p.n[al] = v;
    });
    if (cambios.u !== undefined) p.u = Array.isArray(cambios.u) && cambios.u.length ? cambios.u.map(String) : null;
    // Comentarios: se trabaja con los textos cifrados; solo se re-cifra el que cambia.
    Object.keys(cambios.c || {}).forEach(function (al) {
      var t = String(cambios.c[al] == null ? '' : cambios.c[al]).trim().slice(0, 500), c = p.c || (p.c = {});
      if (t) c[al] = Cripto.cifrarSobre(t, c[al]); else delete c[al];
      if (!Object.keys(c).length) delete p.c;
    });
    Datos.escribirBloque_(sh, b, evalId, JSON.stringify(datos));
    return { u: p.u, n: p.n };
  }

  return { leer_: leer_, guardar_: guardar_ };
})();
