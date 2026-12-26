// Renderizado HTML de tarjetas del tablero
// Módulo independiente de procesos externos y entorno de editor

import { escaparHtml, formatearCoste, formatearTiempo, type ChipInfo } from './modelo';

export function renderizarTarjeta(tarea: any): string {
  if (!tarea) return '';

  const id = tarea.id || tarea.fp || '';
  const metaId = id ? (id.startsWith('t-') ? id : id.slice(0, 8)) : '';
  const titulo = tarea.titulo || tarea.t || tarea.descripcion || 'Tarea';
  const runId = tarea.run || '';
  const esEjecucion = Boolean(runId || tarea.coste !== undefined || (tarea.chips && tarea.chips.length > 0));

  // Tarjeta sin ejecución: solo título e ID, sin chips ni coste inventados
  if (!esEjecucion) {
    return `
      <div class="task-card" onclick="abrirFicha('${escaparHtml(id)}', '')" title="Click para ver ficha">
        <div class="task-title">${escaparHtml(titulo)}</div>
        <div class="task-meta">
          <span class="task-meta-id mono">${escaparHtml(metaId)}</span>
          <span>${escaparHtml(tarea.origen || tarea.proyecto || '')}</span>
        </div>
      </div>
    `.trim();
  }

  // Tarjeta con ejecución: título, ID, fila de chips por vuelta, coste acumulado y tiempo
  const costeStr = formatearCoste(tarea.coste);
  const tiempoSeg = tarea.tiempo || (tarea.ahora && tarea.t0 ? tarea.ahora - tarea.t0 : (tarea.ahora?.seg || 0));
  const tiempoStr = formatearTiempo(tiempoSeg);

  let chipsHtml = '';
  if (Array.isArray(tarea.chips) && tarea.chips.length > 0) {
    chipsHtml = '<div class="task-chips-row">';
    for (const c of tarea.chips) {
      if (typeof c === 'object' && c.texto) {
        // Objeto ChipInfo
        const estadoClass = c.estado === 'aprobado' ? 'chip-ok' : (c.estado === 'rechazado' ? 'chip-ko' : (c.estado === 'interrumpida' ? 'chip-run' : 'chip-wait'));
        chipsHtml += `<span class="chip ${estadoClass}" style="color:${escaparHtml(c.color || '')}">${escaparHtml(c.texto)}</span>`;
      } else if (Array.isArray(c) && c.length >= 2) {
        // Par [rol, estado] de tablero.py
        const rol = c[0];
        const est = String(c[1]).toLowerCase();
        let cls = 'chip-wait';
        let label = rol;
        if (['ok', 'aprobado'].includes(est)) cls = 'chip-ok';
        else if (['ko', 'rechazado'].includes(est)) cls = 'chip-ko';
        else if (['run', 'interrumpida'].includes(est)) cls = 'chip-run';
        chipsHtml += `<span class="chip ${cls}">${escaparHtml(label)}</span>`;
      }
    }
    chipsHtml += '</div>';
  }

  let footerHtml = '';
  if (costeStr || tiempoStr) {
    footerHtml = `
      <div class="task-footer">
        <span class="task-cost mono">${escaparHtml(costeStr)}</span>
        <span class="task-time mono">${escaparHtml(tiempoStr)}</span>
      </div>
    `;
  }

  const enCursoClass = tarea.en_curso ? ' executing' : '';

  return `
    <div class="task-card${enCursoClass}" onclick="abrirFicha('${escaparHtml(id)}', '${escaparHtml(runId)}')" title="Click para abrir ficha técnica">
      <div class="task-title">${escaparHtml(titulo)}</div>
      <div class="task-meta">
        <span class="task-meta-id mono">${escaparHtml(metaId)}</span>
        <span>${escaparHtml(tarea.etapa || tarea.proyecto || '')}</span>
      </div>
      ${chipsHtml}
      ${footerHtml}
    </div>
  `.trim();
}
