// ================================================
// FICHA-PAGINA1.JS — Página 1 de la ficha individual
// Identidad del jugador, descripción, competencias
// ofensivas/defensivas, personalidad, aspectos
// individuales y campo con la posición.
//
// Los indicadores ✔ / cuadro de color son de estado
// (no una media numérica como en la página 2): los fija
// el técnico a mano, por eso no usan las bandas de color
// configurables (state.scoreBands) — esas solo aplican a
// medias numéricas.
// ================================================

import { safeText, fmtDec, fmtNota } from './utils.js';
import { fitFichaToFrame, menuColorForzado } from './ficha-detalle.js';

const STATUS_HEX = { green: '#22c55e', yellow: '#eab308', red: '#ef4444' };

// Header propio de la página 1 (clases p1-header-*, ver css/ficha1.css).
// Antes usaba buildFichaHeader (compartido con la página 2) — se separó
// para poder escalar sus tamaños ×0.6528 sin tocar la ficha 2.
function buildP1Header(logoPath, pageLabel) {
  return `
    <header class="p1-header">
      <img src="${logoPath}" alt="" class="p1-header-crest" />
      <span class="p1-header-title">INFORME INDIVIDUAL DEL JUGADOR</span>
      ${pageLabel ? `<span class="p1-header-page">${safeText(pageLabel)}</span>` : ''}
    </header>
  `;
}

// Símbolos por banda ('check'|'dash'|'x'|'box'), los pone renderFichaPagina1 desde data.simbolos
// (Configuración → Colores de las medias). Sin dato → cuadro de color como siempre.
let SIMBOLOS = null;
function statusMarkup(status) {
  if (status === true) return '<span class="p1-check">✔</span>';
  const key = status === false ? 'red' : status;
  if (key === 'green' || key === 'yellow' || key === 'red') {
    const sim = SIMBOLOS?.[key] || 'box';
    const hex = STATUS_HEX[key];
    const svg = {
      check: `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M7 34 L23 51 L58 12" fill="none" stroke="${hex}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
      dash:  `<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="4" y="25" width="56" height="15" rx="2" fill="${hex}"/></svg>`,
      x:     `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M9 9 L55 55 M55 9 L9 55" fill="none" stroke="${hex}" stroke-width="5" stroke-linecap="round"/></svg>`,
    }[sim];
    if (svg) return `<span class="p1-sym">${svg}</span>`;
    return `<span class="p1-status-box" style="background:${hex}"></span>`;
  }
  return '<span class="p1-status-box p1-status-none"></span>'; // sin dato
}

function barColorHex(color) {
  return color ? STATUS_HEX[color] : '#ffffff'; // blanco si no hay dato (filas Perfil 1/2/3)
}

// Círculo central: en blanco cuando no hay dato de bloque (antes gris).
function circleColorHex(color) {
  return color ? STATUS_HEX[color] : '#ffffff';
}

// ── CÍRCULO MINI (mismo concepto que la página 2, más pequeño) ──

function polar(cx, cy, r, deg) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

const P1_POS_ANGLES = { tl: [270, 360], tr: [0, 90], br: [90, 180], bl: [180, 270] };
const P1_BLOCK_TITLES = { mental: 'MENTAL', tecnico: 'TÉCNICO', tactico: 'TÁCTICO', condicional: 'CONDICIONAL' };
const P1_DEFAULT_ORDER = { tl: 'mental', tr: 'tecnico', bl: 'condicional', br: 'tactico' };

// Mismo círculo que la Ficha 2: colocación de bloques según la matriz (Configuración → Matriz)
// y color de cada cuarto = banda de la media de ese bloque (circleColors, hex), blanco sin dato.
let _miniUid = 0;
// colsAuto / colsM (opcionales): color por la media de la encuesta y por la media de las notas M; con ellos
// cada cuarto lleva data-auto/data-m para poder cambiar entre los dos (aplicarCirculoM, ficha-detalle.js).
function buildMiniCircle(photoUrl, blockRp, circleColors, order, colsAuto = null, colsM = null, circId = '', colsF = null) {
  const _u = ++_miniUid; // ids únicos por ficha (varias fichas en la misma página)
  const size = 880;
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = 424;
  const rInner = 236;
  const midR = (rOuter + rInner) / 2;
  const ord = order || P1_DEFAULT_ORDER;

  const colorFor = key => circleColors?.[key] || circleColorHex(blockRp?.[key]);

  const seg = (a, b, color, key) => {
    const p1 = polar(cx, cy, rOuter, a);
    const p2 = polar(cx, cy, rOuter, b);
    const p3 = polar(cx, cy, rInner, b);
    const p4 = polar(cx, cy, rInner, a);
    const large = b - a > 180 ? 1 : 0;
    const datos = colsAuto ? ` data-seg="${key}" data-auto="${colsAuto[key] || '#ffffff'}" data-m="${colsM?.[key] || ''}" data-forzado="${colsF?.[key] || ''}"` : '';
    return `<path${datos} d="M ${p1.x} ${p1.y} A ${rOuter} ${rOuter} 0 ${large} 1 ${p2.x} ${p2.y} L ${p3.x} ${p3.y} A ${rInner} ${rInner} 0 ${large} 0 ${p4.x} ${p4.y} Z" fill="${color}" stroke="#94a3b8" stroke-width="1.5" />`;
  };
  const arcPath = (id, a, b) => {
    const p1 = polar(cx, cy, midR, a);
    const p2 = polar(cx, cy, midR, b);
    const large = Math.abs(b - a) > 180 ? 1 : 0;
    const sweep = b > a ? 1 : 0;
    return `<path id="${id}" d="M ${p1.x} ${p1.y} A ${midR} ${midR} 0 ${large} ${sweep} ${p2.x} ${p2.y}" fill="none" />`;
  };
  const label = (id, text, color, key) => {
    const fill = color === '#ffffff' ? '#334155' : '#0f1117';
    return `<text${colsAuto ? ` data-seg-lbl="${key}"` : ''} font-size="43" font-weight="700" fill="${fill}"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${text}</textPath></text>`;
  };
  const photo = photoUrl
    ? `<clipPath id="p1-photo-clip${_u}"><circle cx="${cx}" cy="${cy}" r="${rInner - 4}" /></clipPath>
       <image href="${photoUrl}" x="${cx - rInner}" y="${cy - rInner}" width="${rInner * 2}" height="${rInner * 2}" clip-path="url(#p1-photo-clip${_u})" preserveAspectRatio="xMidYMid slice" />`
    : `<text x="${cx}" y="${cy}" font-size="46" fill="#9ca3af" text-anchor="middle" dominant-baseline="middle">SIN FOTO</text>`;

  const POSITIONS = ['tl', 'tr', 'br', 'bl'];
  const arcs = POSITIONS.map(pos => {
    const [a, b] = P1_POS_ANGLES[pos];
    // mitad inferior (br/bl): arco al revés para que el texto no salga boca abajo
    const [aa, bb] = (pos === 'br' || pos === 'bl') ? [b, a] : [a, b];
    return arcPath(`p1-arc${_u}-${pos}`, aa, bb);
  }).join('');
  const segs = POSITIONS.map(pos => seg(...P1_POS_ANGLES[pos], colorFor(ord[pos]), ord[pos])).join('');
  const labels = POSITIONS.map(pos => label(`p1-arc${_u}-${pos}`, P1_BLOCK_TITLES[ord[pos]], colorFor(ord[pos]), ord[pos])).join('');

  return `
    <svg viewBox="0 0 ${size} ${size}" class="p1-central-svg" ${circId ? `data-circ="${circId}"` : ''} xmlns="http://www.w3.org/2000/svg">
      <defs>${arcs}</defs>
      ${segs}
      <circle cx="${cx}" cy="${cy}" r="${rInner + 4}" fill="#ffffff" stroke="#94a3b8" stroke-width="1.5" />
      ${photo}
      ${labels}
    </svg>
  `;
}

// ── BLOQUES ───────────────────────────────────────

function buildFacts(player) {
  const rows = [
    player.birthDate || '-',
    `E.Madurativa: ${player.maturationalAge ?? '-'}`,
    player.position || '-',
    `${player.height != null ? player.height + ' m' : '-'} ${player.heightOk === null ? '' : statusMarkup(player.heightOk)}`,
    `${player.weight != null ? player.weight + ' kg' : '-'}`,
    player.foot || '-',
  ];
  return `<ul class="p1-facts">${rows.map(r => `<li>${r}</li>`).join('')}</ul>`;
}

// Clic en el recuadro R / P → cambiar la nota (lo gestiona app.js con data-rp-edit).
const rpEdit = (pl, k) => pl.rpRef ? ` data-rp-edit="${k}" data-rp-ref="${safeText(pl.rpRef)}" data-rp-auto="${safeText(String(pl[k === 'r' ? 'rValueAuto' : 'pValueAuto'] ?? ''))}" title="Clic para cambiar la nota" style="cursor:pointer;"` : '';

function buildRpBadges(player) {
  return `
    <div class="p1-rp-group">
      <div class="p1-rp-row">
        <div class="p1-rp-badge p1-rp-badge-r">R</div>
        <div class="p1-rp-badge p1-rp-badge-p">P</div>
      </div>
      <div class="p1-rp-row">
        <div class="p1-rp-box p1-rp-box-r"${rpEdit(player, 'r')}>${player.rValue ?? '-'}</div>
        <div class="p1-rp-box p1-rp-box-p"${rpEdit(player, 'p')}>${player.pValue ?? '-'}</div>
      </div>
    </div>
  `;
}

function buildStatusBars(bars) {
  return `
    <div class="p1-status-bars">
      ${bars.map(b => {
        const nota = typeof b.value === 'number' ? fmtNota(b.value) : '';
        const ed = b.ref ? ` data-rp-edit="perfil" data-rp-perfil="${safeText(b.label)}" data-rp-ref="${safeText(b.ref)}" data-rp-auto="${b.auto != null ? fmtNota(b.auto) : ''}" title="Clic para cambiar la nota del perfil"` : '';
        return `<div class="p1-status-bar"${ed} style="background:${b.hex || barColorHex(b.color)};${b.ref ? 'cursor:pointer;' : ''}"><span class="p1-sb-label">${safeText(b.label)}</span><span class="p1-sb-nota">${nota}</span></div>`;
      }).join('')}
    </div>
  `;
}

function buildPersonalidad(personalidad) {
  // La 2ª columna empieza en la fila 2 (el círculo central tapa su primera fila); la 1ª empieza arriba,
  // así las dos terminan a la misma altura y no se pisa el borde inferior de la sección.
  const col = (items, libre = false) => (libre ? '<li class="p1-spacer" aria-hidden="true">&nbsp;</li>' : '') + items.map(it =>
    `<li><span class="p1-item-label">${safeText(it.label)}</span>${statusMarkup(it.status)}</li>`
  ).join('');
  return `
    <section class="p1-section">
      <header class="p1-subheader">PERSONALIDAD</header>
      <div class="p1-personalidad-grid">
        <ul class="p1-plain-list">${col(personalidad.col1)}</ul>
        <ul class="p1-plain-list">${col(personalidad.col2, true)}</ul>
      </div>
    </section>
  `;
}

// ── DESCRIPCIÓN + FRASES MODELO ──────────────────
// Banco de frases (Configuración → Ayuda → Frases modelo). El técnico
// marca las que aplican y "Unir" las junta en el texto editable — no hay
// IA ni cálculo automático, solo concatenar texto tal cual.
function buildDescripcionSection(description, frasesModelo) {
  const hasFrases = (frasesModelo || []).length > 0;
  return `
    <section class="p1-section">
      <div class="p1-desc-wrap">
        <header class="p1-desc-header">
          <span>DESCRIPCIÓN DEL JUGADOR</span>
          ${hasFrases ? '<button type="button" class="p1-frases-btn" title="Unir frases modelo en el texto">+ Frases</button>' : ''}
        </header>
        ${hasFrases ? buildFrasesPicker(frasesModelo) : ''}
      </div>
      <div class="p1-desc-text" contenteditable="true">${safeText(description)}</div>
    </section>
  `;
}

function buildFrasesPicker(frasesModelo) {
  const items = frasesModelo.map((f, i) => `
    <label class="p1-frase-item">
      <input type="checkbox" data-frase-idx="${i}" />
      <span>${safeText(f)}</span>
    </label>
  `).join('');
  return `
    <div class="p1-frases-picker hidden">
      <div class="p1-frases-list">${items}</div>
      <button type="button" class="p1-frases-join-btn">Unir en Descripción</button>
    </div>
  `;
}

function initFrasesPicker(container) {
  const btn = container.querySelector('.p1-frases-btn');
  const panel = container.querySelector('.p1-frases-picker');
  if (!btn || !panel) return;
  btn.addEventListener('click', () => panel.classList.toggle('hidden'));
  const joinBtn = panel.querySelector('.p1-frases-join-btn');
  joinBtn.addEventListener('click', () => {
    const checked = [...panel.querySelectorAll('input[data-frase-idx]:checked')]
      .map(cb => cb.nextElementSibling.textContent.trim());
    if (!checked.length) return;
    const descEl = container.querySelector('.p1-desc-text');
    const current = descEl.textContent.trim();
    const joined = checked.join(' ');
    descEl.textContent = current ? `${current} ${joined}` : joined;
    descEl.dispatchEvent(new Event('input', { bubbles: true }));
    panel.classList.add('hidden');
    panel.querySelectorAll('input[type="checkbox"]').forEach(cb => { cb.checked = false; });
  });
}

function buildCompetencias(title, items) {
  const cells = items.map(it => `
    <div class="p1-comp-cell">
      <div class="p1-comp-label">${safeText(it.label)}</div>
      <div class="p1-comp-status">${statusMarkup(it.status)}</div>
    </div>
  `).join('');
  return `
    <section class="p1-section">
      <header class="p1-subheader">${safeText(title)}</header>
      <div class="p1-comp-grid" style="grid-template-columns: repeat(${items.length}, 1fr);">${cells}</div>
    </section>
  `;
}

// Potenciar / Mejorar: todo en minúsculas salvo la primera letra y la que va tras . ! ? (aunque venga en MAYÚSCULAS).
function aOracion(txt) {
  return String(txt ?? '').toLocaleLowerCase('es').replace(/(^\s*[¿¡]?|[.!?]\s+[¿¡]?)(\p{L})/gu, (m, a, l) => a + l.toLocaleUpperCase('es'));
}

function buildAspectos(title, data) {
  const col = (arr, key) => arr.map(txt =>
    `<li contenteditable="true" data-aspecto="${key}">${safeText(aOracion(txt))}</li>`
  ).join('');
  return `
    <section class="p1-section">
      <header class="p1-subheader">${safeText(title)}</header>
      <div class="p1-aspectos-grid">
        <div class="p1-aspectos-col">
          <div class="p1-aspectos-col-header">POTENCIAR</div>
          <ul class="p1-editable-list">${col(data.potenciar, 'potenciar')}</ul>
        </div>
        <div class="p1-aspectos-col">
          <div class="p1-aspectos-col-header">MEJORAR</div>
          <ul class="p1-editable-list">${col(data.mejorar, 'mejorar')}</ul>
        </div>
      </div>
    </section>
  `;
}

// Campo + leyenda — antes ocupaban una fila a todo el ancho debajo de
// aspectos; ahora van apilados en la columna izquierda (p1-lower-left),
// alineados bajo Personalidad (ver renderFichaPagina1 → .p1-lower).
// Sin escudo (quitado a petición) — logoPath ya no se usa aquí.
// La(s) camiseta(s) salen ya puestas en el campo (nada que arrastrar desde
// fuera): portero → portería izquierda; jugador → centro del campo, y el
// botón "+" deja poner más (máx. 3, solo para jugador de campo).
function buildPitchAndLegend(isGoalkeeper) {
  return `
    <div class="p1-pitch">
      ${isGoalkeeper ? '' : '<button type="button" class="p1-jersey-add" title="Añadir otra camiseta">+</button>'}
    </div>
    <div class="p1-legend">
      <div class="p1-legend-item"><span class="p1-legend-dot" style="background:${STATUS_HEX.green}"></span>POTENCIAR</div>
      <div class="p1-legend-item"><span class="p1-legend-dot" style="background:${STATUS_HEX.yellow}"></span>DESARROLLAR</div>
      <div class="p1-legend-item"><span class="p1-legend-dot" style="background:${STATUS_HEX.red}"></span>MEJORAR</div>
    </div>
  `;
}

// ── CAMISETA(S) EN EL CAMPO (posición del/de los jugador(es)) ──
// No persiste aquí — emite 'p1:pitch-markers-changed' con el array de
// camisetas para que el código que guarda cada ficha de jugador (aún no
// existe) lo enganche a Firestore. Si `data.pitchMarkers` viene informado,
// se pinta tal cual (para cuando sí se cargue guardada) y no se aplica la
// posición por defecto.
let nextMarkerId = 1;
const MAX_CAMISETAS = 3; // camisetas de jugador de campo en el campograma de la Ficha 1

// Posición por defecto en el campo según la posición del jugador (clave de
// PROFILES en constants.js). El TIPO de camiseta (imagen) sigue siendo
// binario: solo hay 2 imágenes (portero / resto).
const POSITION_DEFAULT_XY = {
  portero:     { x: 8,  y: 50 }, // portería izquierda
  central:     { x: 18, y: 50 }, // centro línea del área propia
  lateral:     { x: 25, y: 74 }, // lateral derecho
  mediocentro: { x: 50, y: 50 }, // centro del campo
  interior:    { x: 58, y: 66 }, // derecha del centro del campo, abajo
  extremo:     { x: 85, y: 74 }, // como lateral, en el otro área (más a la derecha)
  delantero:   { x: 92, y: 50 }, // como portero, en el otro área
};

function defaultMarkers(positionKey) {
  const isGoalkeeper = positionKey === 'portero';
  const xy = POSITION_DEFAULT_XY[positionKey] || POSITION_DEFAULT_XY.mediocentro;
  return isGoalkeeper
    ? [{ id: nextMarkerId++, type: 'portero', xPct: xy.x, yPct: xy.y }]
    : [{ id: nextMarkerId++, type: 'jugador', xPct: xy.x, yPct: xy.y }];
}

function renderMarkers(pitchEl, markers, onRemove) {
  pitchEl.querySelectorAll('.p1-jersey-marker').forEach(el => {
    if (!markers.some(m => String(m.id) === el.dataset.markerId)) el.remove();
  });
  const jugadorCount = markers.filter(m => m.type === 'jugador').length;
  markers.forEach(m => {
    let wrap = pitchEl.querySelector(`.p1-jersey-marker[data-marker-id="${m.id}"]`);
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'p1-jersey-marker';
      wrap.dataset.markerId = String(m.id);
      wrap.innerHTML = `
        <img class="p1-jersey-img" alt="Posición del jugador" />
      `;
      pitchEl.appendChild(wrap);
      // Doble clic sobre la camiseta extra la quita (ya no hay botón ×).
      wrap.addEventListener('dblclick', e => {
        e.stopPropagation();
        if (wrap.dataset.removable === '1') onRemove(m.id);
      });
    }
    wrap.querySelector('.p1-jersey-img').src = m.type === 'portero' ? '../camisetaportero.png' : '../camiseta.png';
    wrap.style.left = `${m.xPct}%`;
    wrap.style.top = `${m.yPct}%`;
    // Solo se puede quitar una camiseta de jugador cuando hay más de una puesta.
    const quitable = m.type === 'jugador' && jugadorCount > 1;
    wrap.dataset.removable = quitable ? '1' : '0';
    wrap.title = quitable ? 'Doble clic para quitar la camiseta' : '';
  });
}

function initPitchDragDrop(container, data, positionKey) {
  const pitchEl = container.querySelector('.p1-pitch');
  if (!pitchEl) return;
  const addBtn = container.querySelector('.p1-jersey-add');
  let markers = data.pitchMarkers?.length ? data.pitchMarkers.map(m => ({ ...m })) : defaultMarkers(positionKey);
  nextMarkerId = Math.max(nextMarkerId, ...markers.map(m => Number(m.id) + 1 || 0)); // las guardadas no chocan con las nuevas

  const emitChange = () => {
    container.dispatchEvent(new CustomEvent('p1:pitch-markers-changed', {
      detail: { markers: markers.map(m => ({ ...m })) },
      bubbles: true,
    }));
  };

  const syncAddBtn = () => {
    if (!addBtn) return;
    const count = markers.filter(m => m.type === 'jugador').length;
    addBtn.style.display = count >= MAX_CAMISETAS ? 'none' : '';
  };

  const removeMarker = id => {
    markers = markers.filter(m => m.id !== id);
    renderMarkers(pitchEl, markers, removeMarker);
    syncAddBtn();
    emitChange();
  };

  renderMarkers(pitchEl, markers, removeMarker);
  syncAddBtn();

  if (addBtn) {
    addBtn.addEventListener('click', () => {
      const n = markers.filter(m => m.type === 'jugador').length;
      if (n >= MAX_CAMISETAS) return;
      const xy = n === 1 ? { xPct: 60, yPct: 65 } : { xPct: 40, yPct: 35 }; // 2ª y 3ª en sitios distintos (luego se arrastran)
      markers.push({ id: nextMarkerId++, type: 'jugador', ...xy });
      renderMarkers(pitchEl, markers, removeMarker);
      syncAddBtn();
      emitChange();
    });
  }

  // Arrastrar una camiseta ya puesta para reposicionarla (eventos de puntero:
  // la camiseta sigue al cursor a su tamaño real, sin la "imagen fantasma" grande
  // del drag nativo; funciona también con el dedo).
  let drag = null;
  pitchEl.addEventListener('pointerdown', e => {
    const wrap = e.target?.closest?.('.p1-jersey-marker');
    if (!wrap || e.button > 0) return;
    const m = markers.find(mk => String(mk.id) === wrap.dataset.markerId);
    if (!m) return;
    const r = wrap.getBoundingClientRect();
    drag = { m, wrap, dx: e.clientX - (r.left + r.width / 2), dy: e.clientY - (r.top + r.height / 2), moved: false };
    wrap.setPointerCapture?.(e.pointerId);
    wrap.classList.add('p1-dragging');
    e.preventDefault();
  });
  pitchEl.addEventListener('pointermove', e => {
    if (!drag) return;
    const rect = pitchEl.getBoundingClientRect();
    drag.m.xPct = Math.min(100, Math.max(0, ((e.clientX - drag.dx - rect.left) / rect.width) * 100));
    drag.m.yPct = Math.min(100, Math.max(0, ((e.clientY - drag.dy - rect.top) / rect.height) * 100));
    drag.moved = true;
    drag.wrap.style.left = `${drag.m.xPct}%`;
    drag.wrap.style.top = `${drag.m.yPct}%`;
  });
  const endDrag = () => {
    if (!drag) return;
    drag.wrap.classList.remove('p1-dragging');
    const huboMovimiento = drag.moved;
    drag = null;
    if (huboMovimiento) emitChange();
  };
  pitchEl.addEventListener('pointerup', endDrag);
  pitchEl.addEventListener('pointercancel', endDrag);
}

// La descripción no se mete debajo del círculo central: el texto termina por encima de donde empieza el círculo.
function apartarDescDelCirculo(container) {
  const ficha = container.querySelector('.p1-detalle'), desc = container.querySelector('.p1-desc-text'), circ = container.querySelector('.p1-central');
  if (!ficha || !desc || !circ) return;
  const fr = ficha.getBoundingClientRect();
  if (!fr.width || !ficha.offsetWidth) return; // oculta: se hará al verse (resize)
  const k = fr.width / ficha.offsetWidth; // escala de la ficha en pantalla
  desc.style.maxHeight = ''; desc.style.fontSize = '';
  // Huecos flotantes (no editables): el texto baja por la derecha del círculo sin taparse.
  let hA = desc.querySelector(':scope > .p1-desc-hueco-a'), hB = desc.querySelector(':scope > .p1-desc-hueco-b');
  if (!hA || !hB) {
    hA?.remove(); hB?.remove();
    hA = document.createElement('span'); hA.className = 'p1-desc-hueco-a'; hA.contentEditable = 'false';
    hB = document.createElement('span'); hB.className = 'p1-desc-hueco-b'; hB.contentEditable = 'false';
    desc.prepend(hA, hB);
  }
  const cs = getComputedStyle(desc), pt = parseFloat(cs.paddingTop) || 0, pl = parseFloat(cs.paddingLeft) || 0;
  const d = desc.getBoundingClientRect(), c = circ.getBoundingClientRect();
  const r = c.width / 2 / k, cx = (c.left + c.width / 2 - d.left) / k - pl, cy = (c.top + c.height / 2 - d.top) / k - pt;
  const top = Math.max(0, cy - r), alto = desc.clientHeight - pt * 2 - top, ancho = cx + r + 16;
  const solapa = c.right > d.left && c.top < d.bottom && alto > 0 && ancho > 0;
  hA.style.cssText = `float:left;width:0;height:${solapa ? top : 0}px`;
  hB.style.cssText = solapa
    ? `float:left;clear:left;width:${ancho}px;height:${alto}px;shape-outside:circle(${r + 16}px at ${cx}px ${cy - top}px)`
    : 'display:none';
  // Si el texto no cabe, se reduce la letra hasta que quepa entero (nunca se corta).
  let fs = parseFloat(cs.fontSize) || 43;
  while (desc.scrollHeight > desc.clientHeight + 1 && fs > 20) { fs -= 1; desc.style.fontSize = `${fs}px`; }
}

// ── RENDER PRINCIPAL ──────────────────────────────

/**
 * Renderiza la página 1 (identidad + descripción + competencias +
 * personalidad + aspectos individuales + campo) dentro de `container`.
 * @param {HTMLElement} container
 * @param {Object} data — ver ficha-pagina1-demo-data.js para la forma
 * @param {string} logoPath
 */
export function renderFichaPagina1(container, data, logoPath, colors) {
  SIMBOLOS = data.simbolos || null;
  const { player } = data;
  const isGoalkeeper = /porter[oa]/i.test(player.position || '');
  const positionKey = (player.position || '').toLowerCase().trim(); // coincide con las keys de PROFILES (constants.js)

  const colorStyle = colors ? ` style="--slate:${colors.slate}; --wine:${colors.wine}; --text-general:${colors.textGeneral}; --text-header:${colors.textHeader}; --text-aspectos:${colors.textAspectos}; --text-subheader-white:${colors.textSubheaderWhite};"` : '';

  container.innerHTML = `
    <div class="ficha-a4-frame">
      <div class="ficha-detalle p1-detalle"${colorStyle}>
        ${buildP1Header(logoPath, '1/2')}
        <div class="p1-top">
          <div class="p1-left">
            <header class="p1-name-header">${safeText(player.name) || '&nbsp;'}</header>
            <div class="p1-identity-row">
              ${buildFacts(player)}
              ${buildRpBadges(player)}
            </div>
            ${buildStatusBars(data.statusBars)}
            ${buildPersonalidad(data.personalidad)}
          </div>
          <div class="p1-right">
            ${buildDescripcionSection(data.description, data.frasesModelo)}
            ${buildCompetencias('COMPETENCIAS OFENSIVAS', data.competenciasOfensivas)}
            ${buildCompetencias('COMPETENCIAS DEFENSIVAS', data.competenciasDefensivas)}
          </div>
          <div class="p1-central">${buildMiniCircle(player.photoUrl, data.blockRp, data.circleColors, data.gridOrder, data.circleColorsAuto, data.circleColorsM, data.circId, data.circleColorsF)}</div>
        </div>
        <div class="p1-lower">
          <div class="p1-lower-left">
            ${buildPitchAndLegend(isGoalkeeper)}
          </div>
          <div class="p1-lower-right">
            ${buildAspectos('ASPECTOS INDIVIDUALES OFENSIVOS', data.aspectosOfensivos)}
            ${buildAspectos('ASPECTOS INDIVIDUALES DEFENSIVOS', data.aspectosDefensivos)}
          </div>
        </div>
      </div>
    </div>
  `;

  fitFichaToFrame(container);
  // Clic en un cuarto del círculo: forzar su color (el mismo ajuste que en la Ficha 2; se ve en todas partes).
  if (typeof data.onColorForzado === 'function') {
    const svg = container.querySelector('.p1-central-svg');
    svg?.addEventListener('click', e => {
      const el = e.target.closest?.('[data-seg],[data-seg-lbl]');
      const key = el?.dataset.seg || el?.dataset.segLbl;
      if (!key) return;
      menuColorForzado(e.clientX, e.clientY, key, data.bands, data.circleColorsF?.[key] || '', hex => data.onColorForzado(key, hex));
    });
    svg?.querySelectorAll('[data-seg]').forEach(p => { p.style.cursor = 'pointer'; });
  }
  window.addEventListener('resize', () => { fitFichaToFrame(container); apartarDescDelCirculo(container); });
  requestAnimationFrame(() => apartarDescDelCirculo(container));
  container.querySelector('.p1-desc-text')?.addEventListener('input', () => apartarDescDelCirculo(container));
  initPitchDragDrop(container, data, positionKey);
  initFrasesPicker(container);
}
