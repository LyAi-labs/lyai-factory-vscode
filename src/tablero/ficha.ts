// Renderizado HTML de la Ficha Lateral (Drawer)
// Módulo independiente de procesos externos y entorno de editor

import { escaparHtml, formatearCoste, formatearTiempo, obtenerResumenPaso } from './modelo';

export function renderizarFicha(tarea: any, foto?: any, pasoSeleccionadoId?: string): string {
  if (!tarea) return '';

  const id = tarea.id || tarea.fp || '';
  const titulo = tarea.titulo || tarea.t || (foto && foto.titulo) || 'Ficha de Trabajo';
  const etapa = tarea.etapa || (foto && foto.etapa) || 'Entradas';
  const ronda = tarea.ronda || (foto && foto.ronda) || 1;
  const coste = tarea.coste !== undefined ? tarea.coste : (foto && foto.coste);
  const tiempoSeg = tarea.tiempo || (foto && foto.ahora && foto.t0 ? foto.ahora - foto.t0 : 0);
  const ficheroSpec = tarea.fichero || '';

  // Texto original de la petición de Ignacio
  const peticionOriginal = tarea.detalle || tarea.peticion || tarea.descripcion || tarea.titulo || tarea.t || 'Sin detalle de la petición';

  // Lista de pasos en orden (spec, builder, verificador, revisores, approver)
  const listaPasos = (foto && Array.isArray(foto.pasos) && foto.pasos.length > 0)
    ? foto.pasos
    : (tarea.pasos && Array.isArray(tarea.pasos) ? tarea.pasos : []);

  // Determinar paso activo
  let pasoActivo = null;
  if (listaPasos.length > 0) {
    if (pasoSeleccionadoId) {
      pasoActivo = listaPasos.find((p: any) => p.id === pasoSeleccionadoId);
    }
    if (!pasoActivo) {
      // Elegir el último que corrió o el primero
      pasoActivo = listaPasos[listaPasos.length - 1];
    }
  }

  // Renderizar pasos
  let stepsHtml = '';
  for (const p of listaPasos) {
    const est = String(p.estado || p.status || '').toLowerCase();
    let dotColor = '#868ba0'; // gris pendiente
    if (['ok', 'aprobado', 'hecho'].includes(est)) dotColor = '#50fa7b';
    else if (['ko', 'rechazado', 'fallo'].includes(est)) dotColor = '#ff5555';
    else if (['run', 'ejecutando'].includes(est)) dotColor = '#8be9fd';
    else if (['interrumpida', 'cambios'].includes(est)) dotColor = '#ffb86c';

    const isActive = pasoActivo && pasoActivo.id === p.id ? ' active' : '';
    const label = p.n || p.rol || p.id;

    stepsHtml += `
      <div class="step-item${isActive}" onclick="seleccionarPaso('${escaparHtml(p.id)}')">
        <span class="status-dot" style="background-color: ${dotColor}"></span>
        <span>${escaparHtml(label)}</span>
      </div>
    `;
  }

  // Contenido del paso elegido: primero resumen corto, debajo detalle completo, y diff si aplica
  let contentHtml = '';
  if (pasoActivo) {
    const { resumen, detalle, diff } = obtenerResumenPaso(pasoActivo);
    const diffFinal = diff || (foto && (pasoActivo.rol === 'builder' || pasoActivo.id?.startsWith('builder')) ? foto.diff : undefined);

    let diffBlock = '';
    if (diffFinal) {
      diffBlock = `
        <div class="paso-detalle-header" style="margin-top:8px;">Diff del Builder</div>
        <pre class="paso-diff"><code>${escaparHtml(diffFinal)}</code></pre>
      `;
    }

    contentHtml = `
      <div class="paso-resumen">
        <div class="paso-resumen-header">Resumen · ${escaparHtml(pasoActivo.n || pasoActivo.rol || pasoActivo.id)}</div>
        <div style="white-space: pre-wrap;">${escaparHtml(resumen)}</div>
      </div>
      <div class="paso-detalle">
        <div class="paso-detalle-header">Detalle completo de ejecución</div>
        <div style="white-space: pre-wrap; font-family: var(--font-mono); font-size: 10px; color: var(--text-muted);">${escaparHtml(detalle || 'Sin acciones registradas')}</div>
      </div>
      ${diffBlock}
    `;
  } else {
    contentHtml = '<div style="color:var(--text-muted); padding:10px;">No hay pasos de ejecución registrados para esta tarea.</div>';
  }

  // Enlace para abrir spec
  let specLinkHtml = '';
  if (ficheroSpec || id) {
    specLinkHtml = `<button class="btn" onclick="abrirSpec('${escaparHtml(ficheroSpec || id)}')">📄 Abrir Spec</button>`;
  }

  return `
    <div class="ficha-drawer" id="fichaDrawer">
      <div class="ficha-header">
        <div class="ficha-top-row">
          <span class="ficha-title">${escaparHtml(titulo)}</span>
          <button class="btn" onclick="cerrarFicha()" title="Cerrar ficha (Escape)">✕</button>
        </div>
        <div class="ficha-meta-badges">
          <span class="badge badge-running mono">${escaparHtml(id)}</span>
          <span class="badge mono">Etapa: ${escaparHtml(etapa)}</span>
          <span class="badge mono">Vuelta: ${escaparHtml(ronda)}</span>
          ${coste !== undefined ? `<span class="badge badge-cost mono">${escaparHtml(formatearCoste(coste))}</span>` : ''}
          ${tiempoSeg ? `<span class="badge mono">${escaparHtml(formatearTiempo(tiempoSeg))}</span>` : ''}
          ${specLinkHtml}
        </div>
      </div>

      <div class="ficha-body">
        <div class="ficha-peticion">
          <div class="ficha-peticion-label">Petición original de Ignacio</div>
          <div style="color:var(--text-main);">${escaparHtml(peticionOriginal)}</div>
        </div>

        <div class="ficha-steps-container">
          <div class="ficha-steps-list">
            <div style="font-size:9.5px; font-weight:700; color:var(--text-muted); text-transform:uppercase; margin-bottom:4px;">Pasos</div>
            ${stepsHtml || '<span style="color:var(--text-muted); font-size:10px;">Sin pasos</span>'}
          </div>

          <div class="ficha-step-content">
            ${contentHtml}
          </div>
        </div>
      </div>
    </div>
  `.trim();
}
