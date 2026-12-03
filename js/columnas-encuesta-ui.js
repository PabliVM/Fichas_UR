// ================================================
// COLUMNAS-ENCUESTA-UI.JS — Configuración → Columnas encuesta.
// Las 51 columnas del archivo de la encuesta, por posición: nombre en la
// BBDD y competencia a la que va cada nota. Guarda solo los cambios sobre
// la plantilla en state.columnasEncuesta.
// ================================================

import { state, setState } from './state.js';
import { safeText } from './utils.js';
import { buildAspectoPorCompetencia } from './medias.js';
import { columnasEfectivas, TEXTOS_DESTINOS, RP_DESTINOS, EXTRAS_DESTINOS } from './importar-plantilla.js';

let cePos = null;

function guardar(pos, n, patch) {
  const todo = JSON.parse(JSON.stringify(state.columnasEncuesta || {}));
  todo[pos] = todo[pos] || {};
  todo[pos][n] = { ...(todo[pos][n] || {}), ...patch };
  setState({ columnasEncuesta: todo });
}

export function renderColumnasEncuesta(container) {
  if (!state.positions.length) { container.innerHTML = '<p class="text-xs text-muted">Define primero al menos una posición.</p>'; return; }
  if (!cePos || !state.positions.some(p => p.key === cePos)) cePos = state.positions[0].key;
  const cols = columnasEfectivas(state, cePos);
  const aspecto = buildAspectoPorCompetencia(state, cePos);
  const competencias = Object.keys(aspecto).filter(c => aspecto[c] !== 'condicional');
  const perfiles = (state.criteriaSchemas[cePos]?.perfiles || []).filter(Boolean);
  const ESPECIALES = { '@fecha': 'Fecha y hora', '@evaluador': 'Evaluador', '@jugador': 'Jugador', 'equipo': 'Equipo (opcional)', ...RP_DESTINOS, ...TEXTOS_DESTINOS, ...EXTRAS_DESTINOS };
  const usos = {};
  cols.forEach(c => { if (c.destino) usos[c.destino] = (usos[c.destino] || 0) + 1; });
  const hayCambios = Object.keys(state.columnasEncuesta?.[cePos] || {}).length > 0;
  const opt = (v, l, sel) => `<option value="${safeText(v)}" ${v === sel ? 'selected' : ''}>${safeText(l)}</option>`;

  const filas = cols.map(c => {
    const dup = c.destino && usos[c.destino] > 1;
    return `<tr>
      <td style="font-weight:700;white-space:nowrap;">${c.num}${c.num >= 4 ? ` <span style="display:inline-flex;gap:2px;margin-left:4px;">
        <button class="btn btn-sm btn-ghost" style="padding:0 5px;" data-ce-mover="${c.num}|-1" title="Subir (intercambia con la de arriba)" ${c.num === 4 ? 'disabled' : ''}>↑</button>
        <button class="btn btn-sm btn-ghost" style="padding:0 5px;" data-ce-mover="${c.num}|1" title="Bajar (intercambia con la de abajo)" ${c.num === cols.length ? 'disabled' : ''}>↓</button></span>` : ''}</td>
      <td class="text-muted">${safeText(c.tipo)}</td>
      <td><input class="input" type="text" style="min-width:260px;" data-ce-nombre="${c.num}" value="${safeText(c.nombre)}" /></td>
      <td><select class="select" data-ce-destino="${c.num}">
        <option value="">— No se importa —</option>
        ${Object.entries(ESPECIALES).map(([k, l]) => opt(k, l, c.destino)).join('')}
        ${perfiles.map(p => opt(p, `Perfil: ${p}`, c.destino)).join('')}
        ${competencias.map(k => opt(k, `${k} (${aspecto[k]})`, c.destino)).join('')}
      </select>${dup ? ' <span title="Dos columnas van al mismo destino: la última pisa a la primera" style="color:#ef4444;">⚠ repetida</span>' : ''}</td>
    </tr>`;
  }).join('');

  container.innerHTML = `
    <div class="flex gap-8 mb-16" style="flex-wrap:wrap;align-items:center;">
      ${state.positions.map(p => `<button class="btn ${p.key === cePos ? 'btn-primary' : 'btn-sm'}" data-ce-pos="${p.key}">${safeText(p.label)}</button>`).join('')}
      <span style="width:16px;"></span>
      <button class="btn btn-sm" id="ce-reset" ${hayCambios ? '' : 'disabled'}>Restaurar plantilla de esta posición</button>
      ${/porter/i.test(`${cePos} ${state.positions.find(p => p.key === cePos)?.label || ''}`) ? '<button class="btn btn-sm btn-primary" id="ce-porteros" title="36 columnas: 7 defensivas, 5 ofensivas, textos, 9 mentales, perfil técnico, inteligencia táctica, perfil físico, perfil condicional y maduración (sin preguntas técnicas)">🧤 Formato encuesta de porteros</button>' : ''}
    </div>
    <div style="overflow-x:auto;"><table class="table table-compact">
      <thead><tr><th>Nº</th><th>Plantilla</th><th>Nombre en la BBDD</th><th>Va a (competencia)</th></tr></thead>
      <tbody>${filas}</tbody>
    </table></div>`;

  const rerender = () => { const y = window.scrollY; renderColumnasEncuesta(container); requestAnimationFrame(() => window.scrollTo(0, y)); };
  container.querySelectorAll('[data-ce-pos]').forEach(b => b.addEventListener('click', () => { cePos = b.dataset.cePos; rerender(); }));
  container.querySelectorAll('[data-ce-nombre]').forEach(i => i.addEventListener('change', () => {
    guardar(cePos, Number(i.dataset.ceNombre), { nombre: i.value.trim() });
    rerender();
  }));
  container.querySelectorAll('[data-ce-destino]').forEach(sel => sel.addEventListener('change', () => {
    const n = Number(sel.dataset.ceDestino);
    const patch = { destino: sel.value };
    if (sel.value && !(state.columnasEncuesta?.[cePos]?.[n]?.nombre)) patch.nombre = ESPECIALES[sel.value] || sel.value; // el nombre sigue al destino si no lo has cambiado
    guardar(cePos, n, patch);
    rerender();
  }));
  // ↑↓: intercambia nombre y destino con la columna de al lado (cambia el orden de las preguntas).
  container.querySelectorAll('[data-ce-mover]').forEach(btn => btn.addEventListener('click', () => {
    const [n, dir] = btn.dataset.ceMover.split('|').map(Number);
    const a = cols.find(c => c.num === n), b = cols.find(c => c.num === n + dir);
    if (!a || !b || b.num < 4) return;
    guardar(cePos, a.num, { nombre: b.nombre, destino: b.destino });
    guardar(cePos, b.num, { nombre: a.nombre, destino: a.destino });
    rerender();
  }));
  // Encuesta de porteros (36 columnas, sin preguntas técnicas): 7-13 defensivas, 14-18 ofensivas, 19-22 textos,
  // 23-31 mentales, 32 perfil técnico, 33 inteligencia táctica, 34 perfil físico, 35 perfil condicional, 36 maduración.
  container.querySelector('#ce-porteros')?.addEventListener('click', () => {
    // Cada columna busca SU pregunta en el Táctico del portero por palabras clave (orden de la encuesta, no el de las casillas).
    const sch = state.criteriaSchemas[cePos] || {};
    const tact = sch.tactico || [];
    const nrm = x => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const PREG = [
      [7, 'Juego aéreo', /aere/], [8, 'Espalda / divididas', /espalda|dividid/], [9, 'Juego directo', /directo/],
      [10, 'Bajo palos', /bajo palos/], [12, 'Gestión línea defensiva', /gestion|equilibrio|organiza/], [11, 'Comunicación', /comunicaci|llegada/],
      [13, 'Balón parado', /balon parado|abp|interpretar/],
      [14, 'Circulación', /circulaci|continuidad/], [15, 'Pase largo', /pase largo/], [16, 'Juego interior', /interior/],
      [17, 'Bajo presión', /presion|asociativ/], [18, 'Lectura / iniciar ofensivas', /lectura|iniciar|timing/],
    ];
    const perf = sch.perfiles || [];
    const PERF = [[4, 'Dominador de área', /dominador|area/], [5, 'Juego con los pies', /pies/], [6, 'Acción bajo palos', /palos/]];
    const usados = new Set(), asign = {}, faltan = [];
    const usadosP = new Set();
    PERF.forEach(([n, et, re]) => { const c = perf.find(t => !usadosP.has(t) && re.test(nrm(t))); if (c) { usadosP.add(c); asign[n] = c; } else faltan.push(`${n} (${et})`); });
    PREG.forEach(([n, et, re]) => { const c = tact.find(t => !usados.has(t) && re.test(nrm(t))); if (c) { usados.add(c); asign[n] = c; } else faltan.push(`${n} (${et})`); });
    const resumen = Object.keys(asign).sort((x, y) => x - y).map(n => `${n} → ${asign[n]}`).join('\n');
    if (!confirm(`¿Poner las columnas de ${state.positions.find(p => p.key === cePos)?.label || cePos} con el formato de la encuesta de porteros?\n\n${resumen}${faltan.length ? `\n\n⚠ No encuentro en el Táctico: ${faltan.join(', ')} (elígelas a mano en la tabla).` : ''}\n\n33-36: inteligencia táctica, perfil físico, perfil condicional, maduración · sin preguntas técnicas.`)) return;
    const todo = JSON.parse(JSON.stringify(state.columnasEncuesta || {}));
    const o = {};
    o[1] = { nombre: 'Fecha y hora', destino: '@fecha' }; o[2] = { nombre: 'Evaluador', destino: '@evaluador' }; o[3] = { nombre: 'Jugador', destino: '@jugador' };
    for (let n = 4; n <= 18; n++) if (asign[n]) o[n] = { nombre: asign[n], destino: asign[n] }; // las que no encuentra se quedan como estaban
    o[32] = { nombre: 'Perfil técnico', destino: '@x_ptec' };
    o[33] = { nombre: 'Inteligencia táctica', destino: '@x_intel' };
    o[34] = { nombre: 'Perfil físico', destino: '@x_pfis' };
    o[35] = { nombre: 'Perfil condicional', destino: '@x_pcond' };
    o[36] = { nombre: 'Maduración biológica', destino: '@x_madur' };
    for (let n = 37; n <= 51; n++) o[n] = { nombre: '(no está en la encuesta de porteros)', destino: '' };
    todo[cePos] = { ...(todo[cePos] || {}), ...o };
    setState({ columnasEncuesta: todo });
    rerender();
  });
  container.querySelector('#ce-reset')?.addEventListener('click', () => {
    const todo = JSON.parse(JSON.stringify(state.columnasEncuesta || {}));
    delete todo[cePos];
    setState({ columnasEncuesta: todo });
    rerender();
  });
}
