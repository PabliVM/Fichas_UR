// ================================================
// FICHA-DETALLE.JS — Página 2 de la ficha individual
// 4 bloques: MENTAL, TÉCNICO, CONDICIONAL, TÁCTICO
// + círculo central + Plan de acción.
//
// Colores de media: usan state.scoreBands (Configuración) —
// número de bandas y color de cada una, configurable.
// El círculo central usa el MISMO color que la media del
// bloque — en blanco cuando aún no hay dato.
// ================================================

import { safeText, fmtDec, fmtNota } from './utils.js';

// Color de la banda (Configuración → Rango de colores). Propio de este módulo para no depender de la versión de utils.js desplegada.
const BANDAS_DEF = [{ color: '#22c55e', min: 4 }, { color: '#eab308', min: 3 }, { color: '#ef4444', min: 0 }];
function scoreColor(value, bands) {
  const v = typeof value === 'string' ? parseFloat(value.replace(',', '.')) : value;
  if (v == null || Number.isNaN(v)) return null;
  const lista = (Array.isArray(bands) && bands.length ? bands : BANDAS_DEF)
    .map(b => ({ color: b.color, min: Number(b.min) })).filter(b => !Number.isNaN(b.min))
    .sort((a, b) => b.min - a.min);
  const banda = lista.find(b => v >= b.min);
  return banda ? banda.color : null;
}
import { buildRadarSVG } from './radar-chart.js';

/** Color del cuarto del círculo para un bloque: el de su banda, o blanco si no hay dato. */
/**
 * Nota del bloque CONDICIONAL a partir de los ✔ / – / ✘ de la columna 2 (valor máximo vs referencia 3, misma
 * regla y tolerancia que los iconos): manda lo que más haya (más ✔ verde · empate amarillo · más ✘ rojo), ver notaDeSimbolos.
 * Sin ningún icono → null (sin color).
 */
// Notas de 1 a 5 (Índice lesional, Perfil físico, Edad madurativa): 5 = ✔ · 3-4 = ▬ · 1-2 = ✘.
const simboloEscala5 = v => (v == null || Number.isNaN(v)) ? null : v >= 5 ? 'ok' : v >= 3 ? 'dash' : 'fail';

export function condicionalScore(items, tolerance) {
  const tol = Number.isFinite(Number(tolerance)) && Number(tolerance) >= 0 ? Number(tolerance) : _gpsTolerance;
  let ok = 0, dash = 0, fail = 0;
  (items || []).forEach(it => {
    const v = it.valueB == null || it.valueB === '' ? null : Number(String(it.valueB).replace(',', '.'));
    if (it.escala5) { const st = simboloEscala5(v); if (st === 'ok') ok++; else if (st === 'fail') fail++; else if (st === 'dash') dash++; return; }
    const r = it.refA == null || it.refA === '' ? null : Number(String(it.refA).replace(',', '.'));
    if (v == null || r == null || Number.isNaN(v) || Number.isNaN(r)) return;
    const diff = Math.round((v - r) * 100) / 100;
    if (diff > tol) ok++; else if (diff < -tol) fail++; else dash++;
  });
  return notaDeSimbolos(ok, dash, fail);
}

// Manda lo que más haya: más ✔ que ✘ → verde (5) · empate → amarillo/naranja (3,5) · más ✘ que ✔ → rojo (1). Los ▬ no cuentan.
function notaDeSimbolos(ok, dash, fail) {
  if (!(ok + dash + fail)) return null;
  return ok > fail ? 5 : ok === fail ? 3.5 : 1;
}

/** Nota del bloque CONDICIONAL de alevines/infantiles: símbolos puestos a mano ('ok' | 'dash' | 'fail'). */
export function condicionalBaseScore(items) {
  const c = st => (items || []).filter(i => i.simbolo === st).length;
  return notaDeSimbolos(c('ok'), c('dash'), c('fail'));
}

function blockAvg(block) {
  if (block?.rp && block.rp[0] != null) return block.rp[0];
  if ((block?.items || []).some(i => 'refA' in i)) return condicionalScore(block.items);
  if (block?.base) return condicionalBaseScore(block.items);
  const vals = (block?.items || []).map(i => i.value).filter(v => typeof v === 'number' && !Number.isNaN(v));
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
}
function blockCircleColor(block, bands) {
  const avg = blockAvg(block);
  return avg != null ? (scoreColor(avg, bands) || '#ffffff') : '#ffffff';
}

// ── CÍRCULO CENTRAL ──────────────────────────────

function polar(cx, cy, r, deg) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

// Ángulo (en pantalla) de cada posición de la matriz — fijo, no depende
// de qué bloque haya ahí: tl=270-360°, tr=0-90°, br=90-180°, bl=180-270°.
const POS_ANGLES = { tl: [270, 360], tr: [0, 90], br: [90, 180], bl: [180, 270] };
const BLOCK_TITLES = { mental: 'MENTAL', tecnico: 'TÉCNICO', tactico: 'TÁCTICO', condicional: 'CONDICIONAL' };

let _circleUid = 0;
// blockColorsM: color por la media de las notas M (metodología) del bloque, o null. Si hay, manda sobre la media
// (data-m); con las M ocultas en la presentación (.pl-sin-m) se vuelve al de la media (data-auto). Ver aplicarCirculoM.
// blockColorsF: color forzado a mano (data-forzado): manda sobre todo.
function buildCentralCircle(photoUrl, blockColors, rpTexts, order, blockColorsM = {}, blockColorsF = {}) {
  const _u = ++_circleUid; // ids únicos por ficha (varias fichas en la misma página)
  const size = 1420;
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = 683;
  const rInner = 378;
  const midR = (rOuter + rInner) / 2;
  const rpR  = midR + (rOuter - midR) * 0.6; // un poco más hacia fuera que el nombre, pegado a él

  const seg = (startDeg, endDeg, color, key) => {
    const p1 = polar(cx, cy, rOuter, startDeg);
    const p2 = polar(cx, cy, rOuter, endDeg);
    const p3 = polar(cx, cy, rInner, endDeg);
    const p4 = polar(cx, cy, rInner, startDeg);
    const large = endDeg - startDeg > 180 ? 1 : 0;
    const colM = blockColorsM?.[key] || '', colF = blockColorsF?.[key] || '';
    return `<path data-seg="${key}" data-auto="${color}" data-m="${colM}" data-forzado="${colF}" style="cursor:pointer;" d="M ${p1.x} ${p1.y} A ${rOuter} ${rOuter} 0 ${large} 1 ${p2.x} ${p2.y} L ${p3.x} ${p3.y} A ${rInner} ${rInner} 0 ${large} 0 ${p4.x} ${p4.y} Z" fill="${colF || colM || color}" stroke="#94a3b8" stroke-width="1.5" />`;
  };

  // Arco invisible por cuadrante (radio medio) para que el texto lo siga.
  // En la mitad inferior (TÁCTICO/CONDICIONAL) se dibuja al revés,
  // si no el texto saldría boca abajo.
  const arcPath = (id, aDeg, bDeg, radius) => {
    const p1 = polar(cx, cy, radius, aDeg);
    const p2 = polar(cx, cy, radius, bDeg);
    const large = Math.abs(bDeg - aDeg) > 180 ? 1 : 0;
    const sweep = bDeg > aDeg ? 1 : 0;
    return `<path id="${id}" d="M ${p1.x} ${p1.y} A ${radius} ${radius} 0 ${large} ${sweep} ${p2.x} ${p2.y}" fill="none" />`;
  };

  const curvedLabel = (id, text, color, key) => {
    const fill = (blockColorsF?.[key] || blockColorsM?.[key] || color) === '#ffffff' ? '#334155' : '#0f1117';
    return `<text data-seg-lbl="${key}" font-size="79" font-weight="700" fill="${fill}"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${text}</textPath></text>`;
  };

  // El R/P del bloque, pegado justo al lado del nombre (MENTAL/TÉCNICO/...).
  const rpLabel = (id, text) => text
    ? `<text font-size="42" font-weight="700" fill="#0f1117"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${text}</textPath></text>`
    : '';

  const photo = photoUrl
    ? `<clipPath id="ficha-photo-clip${_u}"><circle cx="${cx}" cy="${cy}" r="${rInner - 4}" /></clipPath>
       <image href="${photoUrl}" x="${cx - rInner}" y="${cy - rInner}" width="${rInner * 2}" height="${rInner * 2}" clip-path="url(#ficha-photo-clip${_u})" preserveAspectRatio="xMidYMid slice" />`
    : `<text x="${cx}" y="${cy}" font-size="78" fill="#9ca3af" text-anchor="middle" dominant-baseline="middle">SIN FOTO</text>`;

  // Cada posición (tl/tr/br/bl) toma el color/nombre/R-P del bloque que
  // Configuración → Matriz haya puesto ahí (order[pos]) — el ángulo de
  // pantalla de cada posición es fijo, el contenido no.
  const POSITIONS = ['tl', 'tr', 'br', 'bl'];
  const segs = POSITIONS.map(pos => {
    const key = order[pos];
    const [a, b] = POS_ANGLES[pos];
    return seg(a, b, blockColors[key], key);
  }).join('');
  const arcs = POSITIONS.map(pos => {
    const [a, b] = POS_ANGLES[pos];
    // mitad inferior (br/bl): arco al revés para que el texto no salga boca abajo.
    const [aa, bb] = (pos === 'br' || pos === 'bl') ? [b, a] : [a, b];
    return arcPath(`arc${_u}-${pos}`, aa, bb, midR) + arcPath(`rp${_u}-${pos}`, aa, bb, rpR);
  }).join('');
  const labels = POSITIONS.map(pos => {
    const key = order[pos];
    return curvedLabel(`arc${_u}-${pos}`, BLOCK_TITLES[key], blockColors[key], key);
  }).join('');
  const rpLabels = POSITIONS.map(pos => rpLabel(`rp${_u}-${pos}`, rpTexts?.[order[pos]])).join('');

  return `
    <svg viewBox="0 0 ${size} ${size}" class="ficha-central-svg" xmlns="http://www.w3.org/2000/svg">
      <defs>${arcs}</defs>
      ${segs}
      <circle cx="${cx}" cy="${cy}" r="${rInner + 4}" fill="#ffffff" stroke="#94a3b8" stroke-width="1.5" />
      ${photo}
      ${labels}
      ${rpLabels}
    </svg>
  `;
}

/**
 * Coloca el círculo central exactamente en el cruce de los 4
 * cuadrantes, midiendo el DOM real (fiable pase lo que pase con
 * las alturas de MENTAL/TÉCNICO/CONDICIONAL/TÁCTICO).
 */
function centerFichaCircle(root) {
  const grid     = root.querySelector('.ficha-grid');
  const topLeft  = root.querySelector('.pos-tl');
  const botLeftHeader = root.querySelector('.pos-bl .ficha-q-header');
  const circle   = root.querySelector('.ficha-central');
  if (!grid || !topLeft || !botLeftHeader || !circle) return;

  root.style.transform = 'none'; // medir en tamaño real, no en el ya escalado

  const gridRect   = grid.getBoundingClientRect();
  const topLeftRect = topLeft.getBoundingClientRect();

  const crossX = topLeftRect.right - gridRect.left; // borde derecho del cuadrante arriba-izq = línea vertical
  // línea horizontal: no el borde superior de la barra de abajo,
  // sino la mitad de su cabecera — ahí cae el ecuador del círculo.
  const crossY = (topLeftRect.bottom - gridRect.top) + botLeftHeader.offsetHeight / 2;
  const half = circle.offsetWidth / 2;

  circle.style.left = `${crossX - half}px`;
  circle.style.top  = `${crossY - half}px`;
}

// ── BLOQUE CON RADAR (mental / técnico / táctico) ──

function buildRatedBlock({ title, rp, items, side, bands, blockKey, pos, ref, manualVals, circId }) {
  const avg = blockAvg({ rp, items });
  const avgColor = avg != null ? (scoreColor(avg, bands) || '#ffffff') : null;
  const avgHTML = avg != null ? `<span class="ficha-q-media" style="color:${avgColor};font-weight:800;">${formatNota(avg)}</span>` : '';
  const refHTML = (ref != null && !Number.isNaN(ref)) ? ` <span class="ficha-q-sep">/</span><span class="ficha-q-media ficha-q-ref" style="color:${scoreColor(ref, bands) || '#ffffff'};">${formatNota(ref)}*</span>` : '';
  // Celda de la media de las notas manuales (se rellena sola al escribir en las celdas "M"; ver wireNotasManuales).
  // Recuadro con la M dentro: media de las notas manuales (se rellena sola al escribir en las celdas "M") y, si hay, la comparativa.
  const manualAvgHTML = '<span class="ficha-q-manual" title="Media de las notas manuales (M). Clic: rellena los huecos M vacíos con la media de cada ítem (no toca las que pusiste a mano). Doble clic: borra las M del bloque" style="cursor:pointer;"><span class="ficha-q-manual-m">M</span><span class="ficha-q-manual-v"></span><span class="ficha-q-manual-ref"></span></span>';
  // Con muchas items (ej. Táctico portero, 24) la lista lateral no cabe
  // en la altura fija de la ficha si mantiene el tamaño pensado para ~12.
  // A partir de 18 items se reduce letra/gap solo de esta lista, para no
  // desbordar el alto fijo (7200x5014, nunca cambia).
  const many = items.length > 18;
  const listFontSize = many ? 38 : 55;
  const listGap      = many ? 3  : 6;

  const listHTML = items.map(item => {
    const color = scoreColor(item.value, bands); // hex de la banda, o null si no hay dato
    const valueText = item.value == null ? '-' : formatNota(item.value);
    // Clic en la nota: ponerla a mano o volver a la media (menú de app.js, data-rp-edit="item"). A mano: subrayada.
    const ed = circId ? ` data-rp-edit="item" data-rp-item="${safeText(item.label)}" data-rp-ref="${safeText(circId)}" data-rp-auto="${item.auto != null ? formatNota(item.auto) : ''}" title="${item.mano ? 'Puesta a mano · clic para cambiarla' : 'Clic para ponerla a mano'}"` : '';
    const style = `${ed} style="color:${color || 'rgba(255,255,255,0.5)'};${circId ? 'cursor:pointer;' : ''}${item.mano ? 'text-decoration:underline;text-decoration-style:dotted;' : ''}"`;
    // Celda junto a la nota automática, para anotar a mano durante la revisión. Se guarda por jugador y evaluación (ver wireNotasManuales) y sale en el PDF.
    const mkey = `${blockKey}|${item.label}`;
    const mv = manualVals?.[mkey];
    const manual = `<input class="gps-input ficha-manual" type="text" inputmode="decimal" data-mk="${safeText(mkey)}" data-auto="${item.value != null ? item.value : ''}" value="${mv != null ? formatNota(mv) : ''}" aria-label="Nota manual" />`;
    // Orden visual en las dos listas: [celda manual] [nota automática] [nombre del ítem].
    return side === 'left'
      ? `<li>${manual}<span class="ficha-score" ${style}>${valueText}</span><span class="ficha-item-label">${safeText(item.label)}</span></li>`
      : `<li><span class="ficha-item-label">${safeText(item.label)}</span><span class="ficha-score" ${style}>${valueText}</span>${manual}</li>`;
  }).join('');
  // Cabecera "M" sobre la columna de celdas manuales.
  const cabeceraManual = '<li class="ficha-manual-head"><span class="ficha-manual-h" title="Clic: rellena los huecos M vacíos con la media de cada ítem (no toca las que pusiste a mano). Doble clic: borra las M del bloque" style="cursor:pointer;"></span></li>';

  const radarSVG = buildRadarSVG(
    items.map(i => ({ label: i.label, value: i.value })),
    { ladoLista: side }, // las etiquetas de ese lado no pueden pisar la lista de aspectos
  );

  const listBlock  = `<ul class="ficha-item-list ${side === 'left' ? 'align-left' : 'align-right'}" style="font-size:${listFontSize}px;gap:${listGap}px;">${cabeceraManual}${listHTML}</ul>`;
  const radarBlock = `<div class="ficha-radar">${radarSVG}</div>`;

  return `
    <section class="ficha-quadrant q-${blockKey} pos-${pos} ${side === 'left' ? 'q-left' : 'q-right'}" data-ref="${ref != null && !Number.isNaN(ref) ? ref : ''}">
      <header class="ficha-q-header">
        <span class="ficha-q-title ficha-q-title-2l"><span class="ficha-q-nombre">${safeText(title)}</span><span class="ficha-q-notas">${avgHTML}${refHTML}${avgHTML ? '<span class="ficha-q-guion">—</span>' : ''}${manualAvgHTML}</span></span>
      </header>
      <div class="ficha-q-body">
        ${side === 'left' ? listBlock + radarBlock : radarBlock + listBlock}
      </div>
    </section>
  `;
}

// ── BLOQUE CONDICIONAL (valores GPS, editable, sin radar) ──

function buildCondicionalBlock({ title, rp, items, pos }) {
  const header = `
    <div class="gps-row gps-col-headers gps-header-row">
      <span class="gps-val-cell gps-cell-a">1</span>
      <span class="gps-val-cell">2</span>
      <span class="gps-label"></span>
      <span class="gps-ref-cell gps-cell-a">3</span>
      <span class="gps-ref-cell">4</span>
    </div>
  `;

  const legend = `
    <p class="gps-legend">
      1- media del jugador<br>
      2- máxima del jugador<br>
      3- media por posición en fútbol profesional<br>
      4- máxima por posición en fútbol profesional<br>
      • La media (1) y la máxima (2) del jugador se comparan con la media del fútbol profesional (3)<br>
      • Color del círculo (Condicional): según cuantos ✔ ▬ ✘ de la comparativa de la columna 2 con la 3
    </p>
  `;

  const rows = items.map((item, i) => `
    <div class="gps-row" data-row="${i}" data-ref-a="${item.refA ?? ''}"${item.escala5 ? ' data-escala5="1"' : ''}>
      <span class="gps-val-cell gps-cell-a">
        <input class="gps-input" type="text" data-row="${i}" data-field="valueA" value="${item.valueA ?? ''}" />
        <span class="gps-icon"></span>
      </span>
      <span class="gps-val-cell">
        <input class="gps-input" type="text" data-row="${i}" data-field="valueB" value="${item.valueB ?? ''}" />
        <span class="gps-icon"></span>
      </span>
      <span class="gps-label">• ${safeText(item.label)}</span>
      <span class="gps-ref-cell gps-cell-a">
        <span class="gps-ref-value">${formatNum(item.refA)}</span>
      </span>
      <span class="gps-ref-cell">
        <span class="gps-ref-value">${formatNum(item.refB)}</span>
      </span>
    </div>
  `).join('');

  return `
    <section class="ficha-quadrant q-condicional pos-${pos} q-left ficha-condicional">
      <header class="ficha-q-header">
        <span class="ficha-q-title">${safeText(title)}</span>
      </header>
      <div class="ficha-condicional-body">
        <div class="gps-grid">${header}${rows}${legend}</div>
      </div>
    </section>
  `;
}

// ── BLOQUE CONDICIONAL de alevines/infantiles: lista de capacidades con un símbolo
// puesto a mano (clic: vacío → ✔ → ▬ → ✘ → vacío). Sin valores GPS ni referencias.
const SIMBOLOS_BASE = ['', 'ok', 'dash', 'fail'];
const simboloBaseHTML = st => st === 'ok' ? '✔' : st === 'fail' ? '✘' : st === 'dash' ? '<span class="cb-box"></span>' : '';

function buildCondicionalBaseBlock({ title, items, pos }) {
  const rows = items.map(item => `
    <li class="cb-row">
      <span class="cb-label">• ${safeText(item.label)}</span>
      <span class="cb-sim gps-${item.simbolo || 'none'}" data-cb="${safeText(item.key)}" data-st="${item.simbolo || ''}" role="button" title="Clic: ✔ / ▬ / ✘ / vacío">${simboloBaseHTML(item.simbolo)}</span>
    </li>`).join('');
  return `
    <section class="ficha-quadrant q-condicional pos-${pos} q-left ficha-condicional">
      <header class="ficha-q-header">
        <span class="ficha-q-title">${safeText(title)}</span>
      </header>
      <div class="ficha-condicional-body">
        <ul class="cb-list">${rows}</ul>
      </div>
    </section>
  `;
}

/** Clic en un símbolo: pasa al siguiente y llama a onBase({ clave: 'ok'|'dash'|'fail' }) con todos los puestos. */
function wireCondicionalBase(container, onBase) {
  container.querySelectorAll('.cb-sim').forEach(el => el.addEventListener('click', () => {
    const st = SIMBOLOS_BASE[(SIMBOLOS_BASE.indexOf(el.dataset.st || '') + 1) % SIMBOLOS_BASE.length];
    el.dataset.st = st;
    el.className = `cb-sim gps-${st || 'none'}`;
    el.innerHTML = simboloBaseHTML(st);
    if (typeof onBase !== 'function') return;
    const mapa = {};
    container.querySelectorAll('.cb-sim').forEach(x => { if (x.dataset.st) mapa[x.dataset.cb] = x.dataset.st; });
    onBase(mapa);
  }));
}

// ── PLAN DE ACCIÓN ────────────────────────────────

const PLAN_COLUMNS = [
  { key: 'tecnico',     label: 'TÉCNICO',     icon: './balon.png'   },
  { key: 'tactico',     label: 'TÁCTICO',     icon: './pizarra.jpg' },
  { key: 'condicional', label: 'CONDICIONAL', icon: './cohete.png'  },
  { key: 'mental',      label: 'MENTAL',      icon: './cerebro.png' },
];

function buildPlanAccion(plan) {
  const cols = PLAN_COLUMNS.map(col => {
    const items = (plan?.[col.key] ?? ['', '', '', '', '', '', '']);
    const lis = items.map(txt =>
      `<li contenteditable="true" data-plan="${col.key}">${safeText(txt)}</li>`
    ).join('');
    return `
      <div class="plan-col">
        <div class="plan-col-header">
          <span>${col.label}</span><img class="plan-col-icon plan-col-icon-${col.key}" src="${col.icon}" alt="" />
        </div>
        <ul class="plan-col-list">${lis}</ul>
      </div>
    `;
  }).join('');

  return `
    <section class="ficha-plan">
      <header class="ficha-plan-title">PLAN DE ACCIÓN</header>
      <div class="ficha-plan-subheader">ASPECTOS DEL JUGADOR</div>
      <div class="ficha-plan-grid">
        ${cols}
      </div>
    </section>
  `;
}

// ── HEADER DE LA FICHA (azul corporativo, arriba del todo) ──

export function buildFichaHeader(logoPath, pageLabel, refLabel) {
  return `
    <header class="ficha-header">
      <img src="${logoPath}" alt="" class="ficha-header-crest" />
      <span class="ficha-header-title">INFORME INDIVIDUAL DEL JUGADOR</span>
      ${refLabel ? `<span class="ficha-header-ref">* ${safeText(refLabel.replace(/^Comparado con:\s*/, 'Comparado con: '))}</span>` : ''}
      ${pageLabel ? `<span class="ficha-header-page">${safeText(pageLabel)}</span>` : ''}
    </header>
  `;
}

// ── FORMATEO ──────────────────────────────────────

function formatNota(n) { // valoraciones: 1 decimal
  if (n == null) return '-';
  return fmtNota(n) ?? '-';
}
function formatNum(n) {
  if (n == null) return '-';
  return fmtDec(n) ?? '-'; // 2 decimales como mucho (2,67 · 2,5 · 3)
}

function parseEsNumber(str) {
  if (str == null) return null;
  let s = String(str).trim();
  if (s === '') return null;
  if (s.includes(',') && s.includes('.')) {
    // formato español completo (miles.decimal): "1.234,56" → quitar puntos, coma a punto
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (s.includes(',')) {
    // solo coma → es el decimal: "1,8" → "1.8"
    s = s.replace(',', '.');
  }
  // solo punto (o ninguno) → se deja tal cual, es decimal: "1.8" NO son 18
  const n = parseFloat(s);
  return Number.isNaN(n) ? null : n;
}

/**
 * Recalcula el icono de una fila GPS comparando valueA/valueB (columnas 1/2,
 * manuales) contra refA — la columna 3, fija por posición desde Configuración
 * → Datos condicionales (guardada en data-ref-a, NO es un input editable).
 * La columna 4 (refB) es solo informativa, nunca participa en la comparación.
 * diferencia = valor - refA:
 *   > +0.2  → ✔ verde
 *   < -0.2  → ✘ roja
 *   resto (incl. límites) → guion amarillo
 * Si falta valor o falta refA: sin icono (no se interpreta vacío como 0).
 */
let _gpsTolerance = 0.2;
/** Fija la tolerancia (±) para el guion amarillo — viene de Configuración → Datos condicionales. */
export function setGpsTolerance(value) {
  const n = Number(value);
  _gpsTolerance = (Number.isFinite(n) && n >= 0) ? n : 0.2;
}

function recalcGpsRow(rowEl) {
  const refARaw = rowEl.dataset.refA;
  const refA = (refARaw === '' || refARaw == null || Number.isNaN(Number(refARaw))) ? null : Number(refARaw);

  ['valueA', 'valueB'].forEach(field => {
    const input = rowEl.querySelector(`[data-field="${field}"]`);
    const iconSlot = input.parentElement.querySelector('.gps-icon');
    const val = parseEsNumber(input.value);
    let st = null; // null | 'ok' | 'fail' | 'dash'
    if (rowEl.dataset.escala5) st = simboloEscala5(val);
    else if (val != null && refA != null) {
      // redondeo a 2 decimales: 7.2 - 7.0 da 0.20000000000000018 en JS (float),
      // y un valor justo en el límite (±tolerancia, que es inclusive) se colaría en verde/rojo.
      const diff = Math.round((val - refA) * 100) / 100;
      st = diff > _gpsTolerance ? 'ok' : diff < -_gpsTolerance ? 'fail' : 'dash';
    }
    iconSlot.className = 'gps-icon' + (st ? ` gps-${st}` : '');
    iconSlot.textContent = st === 'ok' ? '✔' : st === 'fail' ? '✘' : st === 'dash' ? '━' : '';
  });
}

/**
 * El bloque CONDICIONAL ya no usa CSS Grid (display:contents rompía el
 * PDF, ver ficha.css) — con flexbox cada fila mide su ancho por
 * separado, y como la etiqueta ("• V.MAX.", "• Edad Madurativa."...)
 * no mide igual en cada fila, las cajitas quedaban descuadradas
 * (cada fila se centraba con un ancho total distinto). Se iguala
 * aquí, en JS, el ancho de TODAS las etiquetas al de la más larga
 * — así todas las filas miden lo mismo y las columnas quedan rectas.
 */
/**
 * Alinea la leyenda (1-/2-/3-/4-) a la izquierda, a la misma altura horizontal
 * donde empiezan las filas de datos (columna 1), en vez de centrada.
 * Se mide en JS porque las filas están centradas dentro de .gps-grid y su
 * ancho depende del contenido (ver equalizeGpsLabelWidth).
 */
function alignGpsLegend(container) {
  const legend = container.querySelector('.gps-legend');
  const grid = container.querySelector('.gps-grid');
  const firstRow = container.querySelector('.gps-row:not(.gps-header-row)');
  if (!legend || !grid || !firstRow) return;
  const offset = firstRow.getBoundingClientRect().left - grid.getBoundingClientRect().left;
  legend.style.marginLeft = Math.max(offset, 0) + 'px';
}

function equalizeGpsLabelWidth(container) {
  const labels = container.querySelectorAll('.gps-label');
  if (!labels.length) return;
  labels.forEach(l => { l.style.width = ''; }); // reset antes de medir el ancho natural
  let max = 0;
  labels.forEach(l => { max = Math.max(max, l.scrollWidth); });
  max += 12; // margen de seguridad — con white-space:nowrap (ficha.css) nunca debería hacer falta, es cinturón y tirantes
  labels.forEach(l => { l.style.width = max + 'px'; });
}

/**
 * Conecta los inputs del bloque CONDICIONAL para que el ✔/✘
 * se recalcule solo al escribir. Llamar tras insertar el HTML
 * en el DOM (no persiste en Firestore todavía).
 */
export function wireCondicionalInputs(container) {
  equalizeGpsLabelWidth(container);
  alignGpsLegend(container);
  container.querySelectorAll('.gps-row:not(.gps-header-row)').forEach(rowEl => {
    recalcGpsRow(rowEl);
    rowEl.querySelectorAll('.gps-input').forEach(input => {
      input.addEventListener('input', () => recalcGpsRow(rowEl));
    });
  });
}

/**
 * Notas manuales (celdas "M"): cada nota se colorea con la misma banda que las automáticas; la celda ámbar de la
 * cabecera muestra su media y, a su lado, la misma referencia (*) con la que se compara la nota automática.
 * Al salir de la celda se normaliza el valor y se llama a onManual({ 'bloque|ítem': número }) para guardarlo.
 */
const NOMBRE_BLOQUE = { mental: 'Mental', tecnico: 'Técnico', tactico: 'Táctico', condicional: 'Condicional' };
export function menuColorForzado(x, y, key, bands, actual, elegir) {
  document.querySelectorAll('.rm-menu-color').forEach(m => m.remove());
  const m = document.createElement('div');
  m.className = 'rm-menu-color';
  m.style.cssText = `position:fixed;z-index:2000;left:${Math.min(x, window.innerWidth - 230)}px;top:${Math.min(y, window.innerHeight - 170)}px;background:#fff;color:#111;border:1px solid #cbd5e1;border-radius:10px;padding:10px;box-shadow:0 8px 24px rgba(15,23,42,.25);font:13px system-ui,sans-serif;width:210px;`;
  const colores = [...new Set((bands || []).map(b => b.color))];
  m.innerHTML = `<div style="font-weight:800;margin-bottom:8px;">Color de ${NOMBRE_BLOQUE[key] || key}</div>
    <div style="display:flex;gap:8px;margin-bottom:8px;">${colores.map(c => `<button type="button" data-c="${c}" title="Forzar este color" style="width:34px;height:34px;border-radius:50%;cursor:pointer;background:${c};border:${c === actual ? '3px solid #111' : '2px solid #fff'};box-shadow:0 0 0 1px #cbd5e1;"></button>`).join('')}
      <button type="button" data-c="#ffffff" title="Blanco (sin color)" style="width:34px;height:34px;border-radius:50%;cursor:pointer;background:#fff;border:${actual === '#ffffff' ? '3px solid #111' : '2px solid #cbd5e1'};"></button></div>
    <button type="button" data-c="" style="width:100%;padding:5px;border-radius:8px;border:1px solid #cbd5e1;background:#f8fafc;cursor:pointer;${actual ? '' : 'font-weight:800;'}">Automático (según las notas)</button>`;
  const cerrar = () => { m.remove(); document.removeEventListener('mousedown', fuera, true); };
  const fuera = ev => { if (!m.contains(ev.target)) cerrar(); };
  m.querySelectorAll('[data-c]').forEach(b => b.addEventListener('click', () => { cerrar(); elegir(b.dataset.c || null); }));
  document.body.appendChild(m);
  setTimeout(() => document.addEventListener('mousedown', fuera, true), 0);
}

/** Pinta los cuartos del círculo: con notas M → su color (data-m); si no, o si las M están ocultas (.pl-sin-m), el de la media. */
export function aplicarCirculoM(root) {
  root.querySelectorAll('[data-seg]').forEach(path => {
    const usarM = !path.closest('.pl-sin-m') && path.dataset.m;
    const col = path.dataset.forzado || (usarM ? path.dataset.m : path.dataset.auto); // forzado a mano > notas M > media
    path.setAttribute('fill', col);
    const lbl = path.closest('svg')?.querySelector(`[data-seg-lbl="${path.dataset.seg}"]`);
    if (lbl) lbl.setAttribute('fill', col === '#ffffff' ? '#334155' : '#0f1117');
  });
}

export function wireNotasManuales(container, bands, onManual) {
  const pintar = inp => {
    const v = parseEsNumber(inp.value);
    inp.style.color = v != null ? (scoreColor(v, bands) || '') : '';
  };
  // El cuarto del círculo de ese bloque sigue a la media de sus M al momento.
  const segM = (quad, color) => {
    const key = quad.querySelector('.ficha-manual')?.dataset.mk?.split('|')[0];
    const path = key && container.querySelector(`[data-seg="${key}"]`);
    if (!path) return;
    path.dataset.m = color;
    aplicarCirculoM(path.closest('svg').parentElement);
  };
  const recalcular = quad => {
    const vals = [...quad.querySelectorAll('.ficha-manual')].map(i => parseEsNumber(i.value)).filter(v => v != null);
    const celda = quad.querySelector('.ficha-q-manual-v');
    const refEl = quad.querySelector('.ficha-q-manual-ref');
    if (!celda) return;
    if (!vals.length) { segM(quad, ''); celda.textContent = ''; celda.style.color = ''; if (refEl) refEl.innerHTML = ''; return; }
    const media = vals.reduce((a, b) => a + b, 0) / vals.length;
    segM(quad, scoreColor(media, bands) || '');
    celda.textContent = formatNota(media);
    celda.style.color = scoreColor(media, bands) || '#ffffff';
    const ref = parseFloat(quad.dataset.ref);
    if (refEl) refEl.innerHTML = Number.isNaN(ref) ? '' : ` <span class="ficha-q-sep">/</span><span class="ficha-q-media ficha-q-ref" style="color:${scoreColor(ref, bands) || '#ffffff'};">${formatNota(ref)}*</span>`;
  };
  container.querySelectorAll('.ficha-manual').forEach(pintar);
  container.querySelectorAll('.ficha-quadrant').forEach(recalcular);
  container.addEventListener('input', e => {
    const inp = e.target.closest?.('.ficha-manual');
    if (!inp) return;
    pintar(inp);
    const quad = inp.closest('.ficha-quadrant');
    if (quad) recalcular(quad);
  });
  // Clic en la "M" (recuadro del título o cabecera de la columna): los huecos M vacíos del bloque se rellenan
  // con la nota automática (media) de su ítem; las notas puestas a mano no se tocan. Luego se guarda.
  // Un clic: rellenar huecos con la media. Doble clic: borrar todas las M del bloque.
  let tClick = null;
  container.addEventListener('dblclick', e => {
    const m = e.target.closest?.('.ficha-q-manual, .ficha-manual-h');
    const quad = m?.closest('.ficha-quadrant');
    if (!quad) return;
    clearTimeout(tClick); tClick = null;
    let n = 0;
    quad.querySelectorAll('.ficha-manual').forEach(i => { if (!i.disabled && i.value.trim()) { i.value = ''; pintar(i); n++; } });
    recalcular(quad);
    const primero = quad.querySelector('.ficha-manual');
    if (n && primero) primero.dispatchEvent(new Event('change', { bubbles: true })); // guarda
  });
  container.addEventListener('click', e => {
    const m = e.target.closest?.('.ficha-q-manual, .ficha-manual-h');
    const quad = m?.closest('.ficha-quadrant');
    if (!quad) return;
    if (e.detail > 1) return; // parte de un doble clic
    clearTimeout(tClick);
    tClick = setTimeout(() => { tClick = null; rellenarM(quad); }, 260);
  });
  const rellenarM = quad => {
    let n = 0;
    quad.querySelectorAll('.ficha-manual').forEach(i => {
      if (i.disabled || i.value.trim() || i.dataset.auto === '') return;
      const v = Number(i.dataset.auto);
      if (Number.isNaN(v)) return;
      i.value = formatNota(v); pintar(i); n++;
    });
    recalcular(quad);
    const primero = quad.querySelector('.ficha-manual');
    if (n && primero) primero.dispatchEvent(new Event('change', { bubbles: true })); // guarda todas
  };
  container.addEventListener('change', e => {
    const inp = e.target.closest?.('.ficha-manual');
    if (!inp) return;
    const v = parseEsNumber(inp.value);
    inp.value = v != null ? formatNota(v) : '';
    pintar(inp);
    const quad = inp.closest('.ficha-quadrant');
    if (quad) recalcular(quad);
    if (typeof onManual !== 'function') return;
    const mapa = {};
    container.querySelectorAll('.ficha-manual').forEach(i => {
      const n = parseEsNumber(i.value);
      if (n != null && i.dataset.mk) mapa[i.dataset.mk] = n;
    });
    onManual(mapa);
  });
}

// ── RENDER PRINCIPAL ──────────────────────────────

/**
 * Renderiza la página de detalle (4 cuadrantes) dentro de `container`.
 * @param {HTMLElement} container
 * @param {Object} data — { player, blocks: {mental, tecnico, tactico, condicional}, plan }
 * @param {string} logoPath — ruta del escudo (LOGO_PATH de constants.js)
 * @param {Array} bands — state.scoreBands: [{ color, min }, ...]
 * @param {string} [pageLabel] — indicador de página, ej. '2/2'. Vacío/omitido = no se muestra.
 */
const DEFAULT_GRID_ORDER = { tl: 'mental', tr: 'tecnico', bl: 'condicional', br: 'tactico' };

export function renderFichaDetalle(container, data, logoPath, bands, pageLabel = '2/2', colors, gridOrder) {
  const { player, blocks, plan } = data;
  const order = gridOrder || DEFAULT_GRID_ORDER;

  const blockColors = {
    mental:      blockCircleColor(blocks.mental,      bands),
    tecnico:     blockCircleColor(blocks.tecnico,      bands),
    tactico:     blockCircleColor(blocks.tactico,      bands),
    condicional: blockCircleColor(blocks.condicional,  bands),
  };

  // Notas M (metodología) ya puestas: la media de las M del bloque pinta su cuarto del círculo.
  const blockColorsM = {};
  Object.keys(blockColors).forEach(k => {
    const v = Object.entries(data.manual || {}).filter(([mk]) => mk.startsWith(`${k}|`)).map(([, n]) => Number(n)).filter(n => !Number.isNaN(n));
    blockColorsM[k] = v.length ? (scoreColor(v.reduce((a, b) => a + b, 0) / v.length, bands) || null) : null;
  });

  const uno = v => String(Math.round((Number(v) + Number.EPSILON) * 10) / 10).replace('.', ','); // en el círculo, 1 decimal
  const rpText = rp => (rp && rp[0] != null && rp[1] != null) ? `${uno(rp[0])}/${uno(rp[1])}` : null;
  const rpTexts = {
    mental:      rpText(blocks.mental.rp),
    tecnico:     rpText(blocks.tecnico.rp),
    tactico:     rpText(blocks.tactico.rp),
    condicional: rpText(blocks.condicional.rp),
  };

  const colorStyle = colors ? ` style="--slate:${colors.slate}; --wine:${colors.wine}; --text-general:${colors.textGeneral}; --text-header:${colors.textHeader}; --text-aspectos:${colors.textAspectos}; --text-subheader-white:${colors.textSubheaderWhite};"` : '';

  // Cada bloque de contenido se puede colocar en cualquiera de las 4
  // posiciones (order.tl/tr/bl/br) — Configuración → Matriz. El "side"
  // (a qué lado va la lista respecto al radar) sigue la COLUMNA de la
  // posición, no el bloque: izquierda en tl/bl, derecha en tr/br.
  const sideForPos = pos => (pos === 'tl' || pos === 'bl') ? 'left' : 'right';
  const buildBlockAt = pos => {
    const key = order[pos];
    if (key === 'condicional' && blocks.condicional.base) {
      return buildCondicionalBaseBlock({ title: BLOCK_TITLES.condicional, items: blocks.condicional.items, pos });
    }
    if (key === 'condicional') {
      return buildCondicionalBlock({ title: BLOCK_TITLES.condicional, rp: blocks.condicional.rp, items: blocks.condicional.items, pos });
    }
    return buildRatedBlock({ title: BLOCK_TITLES[key], rp: blocks[key].rp, items: blocks[key].items, side: sideForPos(pos), bands, blockKey: key, pos, ref: data.ref?.[key], manualVals: data.manual, circId: data.circId });
  };

  container.innerHTML = `
    <div class="ficha-a4-frame">
      <div class="ficha-detalle"${colorStyle}>
        ${buildFichaHeader(logoPath, pageLabel, data.ref?.label)}
        <div class="ficha-grid">
          ${buildBlockAt('tl')}
          ${buildBlockAt('tr')}
          ${buildBlockAt('bl')}
          ${buildBlockAt('br')}
          <div class="ficha-central">${buildCentralCircle(player?.photoUrl, blockColors, rpTexts, order, blockColorsM, data.colorForzado || {})}</div>
        </div>
        ${buildPlanAccion(plan)}
      </div>
    </div>
  `;

  // Leyenda de la M en el primer cuadrante (arriba a la izquierda), sea cual sea su bloque.
  container.querySelector('.ficha-quadrant.pos-tl')?.insertAdjacentHTML('beforeend',
    '<p class="ficha-m-legend"><b>M</b>- valoración propuesta en la reunión de seguimiento de perfiles junto al Departamento de Metodología</p>');

  wireCondicionalInputs(container);
  wireCondicionalBase(container, data.onBase);
  wireNotasManuales(container, bands, data.onManual);
  // Clic en un cuarto del círculo: forzar su color (aunque la media diga otro) o volver al automático.
  if (data.circId) container.querySelector('.ficha-central-svg')?.setAttribute('data-circ', data.circId);
  if (typeof data.onColorForzado === 'function') {
    container.querySelector('.ficha-central-svg')?.addEventListener('click', e => {
      const el = e.target.closest?.('[data-seg],[data-seg-lbl]');
      const key = el?.dataset.seg || el?.dataset.segLbl;
      if (!key) return;
      menuColorForzado(e.clientX, e.clientY, key, bands, data.colorForzado?.[key] || '', hex => data.onColorForzado(key, hex));
    });
  }

  const fichaRoot = container.querySelector('.ficha-detalle');
  centerFichaCircle(fichaRoot);
  fitFichaToFrame(container);

  window.addEventListener('resize', () => {
    centerFichaCircle(fichaRoot);
    fitFichaToFrame(container);
  });
  window.addEventListener('beforeprint', () => {
    // Al imprimir NO reescalamos por JS (los tiempos del navegador
    // en beforeprint son poco fiables) — se deja la ficha a tamaño
    // natural y es la opción "Ajustar al área de impresión" del
    // propio diálogo de impresión la que la encoge a una página.
    const ficha = container.querySelector('.ficha-detalle');
    if (ficha) ficha.style.transform = 'none';
  });
  window.addEventListener('afterprint', () => fitFichaToFrame(container));
}

/**
 * Escala la ficha (tamaño de diseño fijo) para que ocupe el ancho
 * disponible en pantalla — SOLO por ancho, sin límite de alto, para
 * que la ficha 1 y la ficha 2 midan siempre el mismo ancho entre sí
 * (antes, la que tenía más contenido —más alta— se paraba antes por
 * el límite de alto y quedaba más estrecha). El marco se ajusta
 * exacto al resultado. Se recalcula solo, no hay que tocar nada a mano.
 */
export function fitFichaToFrame(container) {
  const frame = container.querySelector('.ficha-a4-frame');
  const ficha = container.querySelector('.ficha-detalle');
  if (!frame || !ficha) return;

  frame.style.width  = '';
  frame.style.height = '';
  ficha.style.transform = 'none'; // medir tamaño real, sin escalar todavía

  const maxW = Math.min(frame.parentElement?.clientWidth || 1700, 1700);

  const fichaRect = ficha.getBoundingClientRect();
  if (!fichaRect.width || !fichaRect.height) return;

  const scale = maxW / fichaRect.width; // solo ancho, sin tope de alto
  ficha.style.transform = `scale(${scale})`;

  frame.style.width  = `${fichaRect.width * scale}px`;
  frame.style.height = `${fichaRect.height * scale}px`;

  // Navegadores sin overflow:clip (Safari antiguo): si al escribir se desplaza el marco o la ficha, se devuelve a su sitio.
  if (!frame.dataset.sinScroll) {
    frame.dataset.sinScroll = '1';
    frame.addEventListener('scroll', e => {
      const t = e.target;
      if ((t === frame || t.classList?.contains('ficha-detalle')) && (t.scrollLeft || t.scrollTop)) { t.scrollLeft = 0; t.scrollTop = 0; }
    }, true);
  }
  frame.scrollLeft = 0; frame.scrollTop = 0; ficha.scrollLeft = 0; ficha.scrollTop = 0;
}
