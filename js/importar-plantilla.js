// ================================================
// IMPORTAR-PLANTILLA.JS — Plantilla POR DEFECTO de las encuestas (Google Forms); todo editable en Configuración → Columnas encuesta.
// Funciones puras (sin Firebase ni DOM).
//
// Columnas (1-based):
//  1 fecha · 2 evaluador · 3 jugador · 4-6 perfiles (Ficha 1)
//  7-18  12 competencias tácticas (Ficha 2)    → schema.tactico[0..11]
//  19-22 textos Ficha 1 (ofensivos/defensivos potenciar/mejorar) → no se importan
//  23-31 9 competencias mentales (Ficha 2)     → aspectosComunes.mental[0..8]
//  32    "Perfil técnico" → se guarda aparte (registro.extras.ptec), sin tocar medias ni fichas
//  33-44 12 competencias técnicas (Ficha 2)    → schema.tecnico[0..11]
//  45-49 Inteligencia táctica, Talento, Perfil físico, Perfil condicional, Maduración → registro.extras (gris en la tabla; no cuentan)
//  50-51 R / P individual (Ficha 1) → sin destino definido, se ignoran
// ================================================

const RE_FECHA = /^\s*\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|^\s*\d{4}-\d{2}-\d{2}/;

/** Quita las filas previas a la primera con fecha en la columna 1 (números, ficha/aspecto, preguntas). */
export function quitarCabeceras(rows, colFecha = 'Columna 1') {
  const idx = rows.findIndex(r => RE_FECHA.test(r[colFecha] || ''));
  if (idx <= 0) return { rows, omitidas: 0 };
  return { rows: rows.slice(idx), omitidas: idx };
}

/** "9/23/2026 13:35:29" (m/d) o "23/09/2026 …" (d/m) → "2026-09-23T13:35:29". Orden decidido por todo el archivo. */
export function normalizarFechas(rows, colFecha = 'Columna 1') {
  const parse = s => {
    const m = String(s || '').trim().match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    return m ? { a: +m[1], b: +m[2], y: +m[3], h: +(m[4] || 0), mi: +(m[5] || 0), s: +(m[6] || 0) } : null;
  };
  const ps = rows.map(r => parse(r[colFecha])).filter(Boolean);
  const dmy = ps.some(p => p.a > 12) ? true : ps.some(p => p.b > 12) ? false : false; // ambiguo → m/d (como el export de tus encuestas)
  const p2 = n => String(n).padStart(2, '0');
  return rows.map(r => {
    const p = parse(r[colFecha]);
    if (!p) return r;
    const y = p.y < 100 ? 2000 + p.y : p.y;
    const [d, mo] = dmy ? [p.a, p.b] : [p.b, p.a];
    return { ...r, [colFecha]: `${y}-${p2(mo)}-${p2(d)}T${p2(p.h)}:${p2(p.mi)}:${p2(p.s)}` };
  });
}

/** Tipo y valores por defecto de cada columna 1..51 (ver cabecera del archivo). */
export const TOTAL_COLUMNAS = 51;
export function tipoColumna(n) {
  if (n === 1) return 'Fecha';
  if (n === 2) return 'Evaluador';
  if (n === 3) return 'Jugador';
  if (n <= 6) return 'Perfil (Ficha 1)';
  if (n <= 18) return 'Táctico (Ficha 2)';
  if (n <= 22) return 'Texto (Ficha 1)';
  if (n <= 31) return 'Mental (Ficha 2)';
  if (n === 32) return 'Perfil técnico';
  if (n <= 44) return 'Técnico (Ficha 2)';
  if (n <= 49) return 'Extra (se guarda, no cuenta)';
  return n === 50 ? 'R (Ficha 1)' : 'P (Ficha 1)';
}
const TEXTOS = { 19: 'Ofensivos a potenciar', 20: 'Ofensivos a mejorar', 21: 'Defensivos a potenciar', 22: 'Defensivos a mejorar' };
/** Destinos de TEXTO (respuestas abiertas) → recuadros de la Ficha 1. El registro los guarda en `textos`. */
export const TEXTOS_DESTINOS = {
  '@txt_of_pot': 'Texto: ofensivos a potenciar', '@txt_of_mej': 'Texto: ofensivos a mejorar',
  '@txt_def_pot': 'Texto: defensivos a potenciar', '@txt_def_mej': 'Texto: defensivos a mejorar',
};
/** Destinos R / P de la Ficha 1 (valoración del rendimiento actual / proyección). El registro los guarda en `rp`. */
export const RP_DESTINOS = { '@r': 'Ficha 1: R (rendimiento)', '@p': 'Ficha 1: P (proyección)' };
/** Notas que se guardan aparte (registro.extras): se ven y editan en la tabla, no cuentan en medias ni fichas. */
export const EXTRAS_DESTINOS = { '@x_ptec': 'Extra: Perfil técnico', '@x_intel': 'Extra: Inteligencia táctica', '@x_talento': 'Extra: Talento', '@x_pfis': 'Extra: Perfil físico', '@x_pcond': 'Extra: Perfil condicional', '@x_madur': 'Extra: Maduración biológica' };
const TEXTO_POR_COL = { 19: '@txt_of_pot', 20: '@txt_of_mej', 21: '@txt_def_pot', 22: '@txt_def_mej' };

/**
 * Columnas efectivas de la posición: plantilla por defecto + cambios del usuario
 * (state.columnasEncuesta[pos][n] = { nombre?, destino? }). TODAS son editables.
 * destino: '' = no se importa · '@fecha' | '@evaluador' | '@jugador' | 'equipo' ·
 *          o el nombre de una competencia / perfil (la nota va ahí).
 * @returns {Array<{num,tipo,nombre,destino}>}
 */
export function columnasEfectivas(state, positionKey) {
  const schema = state.criteriaSchemas[positionKey] || {};
  const tact = schema.tactico || [];
  const mental = state.aspectosComunes.mental || [];
  const tec = schema.tecnico || state.aspectosComunes.tecnico || [];
  const perfiles = schema.perfiles || [];
  const over = state.columnasEncuesta?.[positionKey] || {};
  const out = [];
  for (let n = 1; n <= TOTAL_COLUMNAS; n++) {
    let nombre = '', destino = '';
    if (n === 1) { nombre = 'Fecha y hora'; destino = '@fecha'; }
    else if (n === 2) { nombre = 'Evaluador'; destino = '@evaluador'; }
    else if (n === 3) { nombre = 'Jugador'; destino = '@jugador'; }
    else if (n <= 6) nombre = destino = perfiles[n - 4] || '';
    else if (n <= 18) nombre = destino = tact[n - 7] || '';
    else if (n <= 22) { nombre = TEXTOS[n]; destino = TEXTO_POR_COL[n]; }
    else if (n <= 31) nombre = destino = mental[n - 23] || '';
    else if (n === 32) { nombre = 'Perfil técnico'; destino = '@x_ptec'; }
    else if (n <= 44) nombre = destino = tec[n - 33] || '';
    else if (n === 45) { nombre = 'Inteligencia táctica'; destino = '@x_intel'; }
    else if (n === 46) { nombre = 'Talento'; destino = '@x_talento'; }
    else if (n === 47) { nombre = 'Perfil físico'; destino = '@x_pfis'; }
    else if (n === 48) { nombre = 'Perfil condicional'; destino = '@x_pcond'; }
    else if (n === 49) { nombre = 'Maduración biológica'; destino = '@x_madur'; }
    else { nombre = n === 50 ? 'R' : 'P'; destino = n === 50 ? '@r' : '@p'; }
    const o = over[n];
    if (o) {
      if (o.nombre) nombre = o.nombre;
      if ('destino' in o) destino = o.destino || '';
    }
    out.push({ num: n, tipo: tipoColumna(n), nombre, destino });
  }
  return out;
}

/** Mapeo precargado { 'Columna N': destino } para el import. Solo las columnas que existan en el archivo (un recorte con menos columnas también vale). */
export function mapeoPorDefecto(state, positionKey, nCols) {
  const mapping = {};
  columnasEfectivas(state, positionKey).forEach(c => {
    if (!c.destino || c.num > nCols) return;
    mapping[`Columna ${c.num}`] = c.destino;
  });
  // Sin columna de fecha / evaluador / jugador: las 3 primeras (así vienen siempre las encuestas).
  [['@fecha', 1], ['@evaluador', 2], ['@jugador', 3]].forEach(([d, n]) => {
    if (n <= nCols && !Object.values(mapping).includes(d) && !mapping[`Columna ${n}`]) mapping[`Columna ${n}`] = d;
  });
  return mapping;
}
