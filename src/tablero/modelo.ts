// Funciones puras para el tablero y la ficha lateral de la Factoría
// Módulo independiente de procesos externos y entorno de editor

export interface ChipInfo {
  rol: string;
  estado: string;
  color: string;
  texto: string;
}

export function escaparHtml(str: any): string {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatearCoste(coste?: number): string {
  if (coste === undefined || coste === null || isNaN(coste)) return '';
  const num = Number(coste);
  if (num < 0.0001 && num > 0) return '<0.0001 $';
  return num.toFixed(4).replace(/\.?0+$/, '') + ' $';
}

export function formatearTiempo(segundos?: number): string {
  if (segundos === undefined || segundos === null || isNaN(segundos)) return '';
  const s = Math.round(Number(segundos));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const remS = s % 60;
  if (m < 60) return `${m}m ${remS}s`;
  const h = Math.floor(m / 60);
  const remM = m % 60;
  return `${h}h ${remM}m`;
}

// Roles esperados para chips: verificador y revisores (seguridad, ux, ui, codigo, approver)
const NOMBRES_ROLES: Record<string, string> = {
  verificador: 'Verificador',
  seguridad: 'Seguridad',
  ux: 'UX',
  ui: 'UI',
  codigo: 'Código',
  approver: 'Approver',
  builder: 'Builder',
  inicio: 'Inicio',
};

export function obtenerChipsVuelta(pasos: any[], ronda?: number): ChipInfo[] {
  if (!Array.isArray(pasos) || pasos.length === 0) return [];
  const targetRonda = ronda || 1;
  const filtrados = pasos.filter((p) => (p.ronda || 1) === targetRonda);
  
  // Orden deseado de chips
  const ordenRoles = ['verificador', 'seguridad', 'ux', 'ui', 'codigo', 'approver'];
  const chips: ChipInfo[] = [];

  for (const rol of ordenRoles) {
    const paso = filtrados.find((p) => p.rol === rol || (p.id && p.id.startsWith(rol)));
    if (!paso) continue;

    const est = String(paso.estado || paso.status || '').toLowerCase();
    let color = '#868ba0'; // gris pendiente por defecto
    let estadoLabel = 'pendiente';

    if (['ok', 'aprobado', 'hecho'].includes(est)) {
      color = '#50fa7b'; // verde aprobado
      estadoLabel = 'aprobado';
    } else if (['ko', 'rechazado', 'fallo', 'error'].includes(est)) {
      color = '#ff5555'; // rojo rechazado
      estadoLabel = 'rechazado';
    } else if (['run', 'ejecutando', 'en_curso'].includes(est)) {
      color = '#8be9fd'; // activo
      estadoLabel = 'en curso';
    } else if (['interrumpida', 'cambios', 'cambios pedidos'].includes(est)) {
      color = '#ffb86c'; // ámbar interrumpida
      estadoLabel = 'interrumpida';
    }

    chips.push({
      rol,
      estado: estadoLabel,
      color,
      texto: NOMBRES_ROLES[rol] || rol,
    });
  }

  return chips;
}

export function obtenerResumenPaso(paso: any): { resumen: string; detalle: string; diff?: string } {
  if (!paso) {
    return { resumen: 'Sin información del paso', detalle: '' };
  }

  const est = paso.estado || paso.status || 'pendiente';
  const rol = paso.rol || paso.id || 'Paso';
  const nombreRol = NOMBRES_ROLES[rol] || rol;

  // Resumen corto: estado, hallazgos y evidencia del veredicto, o ultimas acciones si sigue en marcha
  const lineasResumen: string[] = [];
  lineasResumen.push(`Estado: ${est.toUpperCase()}`);

  if (paso.hallazgos && Array.isArray(paso.hallazgos) && paso.hallazgos.length > 0) {
    lineasResumen.push('Hallazgos: ' + paso.hallazgos.map((h: any) => (typeof h === 'string' ? h : h.detalle || JSON.stringify(h))).join('; '));
  }

  if (paso.evidencia && Array.isArray(paso.evidencia) && paso.evidencia.length > 0) {
    lineasResumen.push('Evidencia: ' + paso.evidencia.map((e: any) => (typeof e === 'string' ? e : e.resultado || JSON.stringify(e))).join('; '));
  }

  if (est === 'run' && paso.herramientas && Array.isArray(paso.herramientas) && paso.herramientas.length > 0) {
    const ultimas = paso.herramientas.slice(-3).map((h: any) => (Array.isArray(h) ? h[1] : h.txt || JSON.stringify(h)));
    lineasResumen.push('Últimas acciones: ' + ultimas.join(' → '));
  }

  const resumen = lineasResumen.join('\n');

  // Detalle completo: acciones registradas en herramientas y veredicto entero
  const lineasDetalle: string[] = [];

  if (paso.incidencias && Array.isArray(paso.incidencias) && paso.incidencias.length > 0) {
    lineasDetalle.push('Incidencias: ' + paso.incidencias.join('; '));
  }

  if (paso.herramientas && Array.isArray(paso.herramientas) && paso.herramientas.length > 0) {
    lineasDetalle.push('Acciones registradas:');
    for (const h of paso.herramientas) {
      if (Array.isArray(h)) {
        lineasDetalle.push(` [${h[0]}s] ${h[1]}`);
      } else {
        lineasDetalle.push(` ${h.txt || JSON.stringify(h)}`);
      }
    }
  }

  if (paso.datos) {
    lineasDetalle.push('Datos: ' + JSON.stringify(paso.datos, null, 2));
  }

  const detalle = lineasDetalle.join('\n');
  const diff = (rol === 'builder' || paso.diff) ? paso.diff : undefined;

  return { resumen, detalle, diff };
}
