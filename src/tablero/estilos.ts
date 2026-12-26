// Paleta y estilos inspirados en el tablero de zazencodes para Factoría LyAi
// Colores:
// Fondo: #14151b | Panel: #1a1c24 | Tarjeta: #20222c | Líneas: #2b2e3b
// Texto: #e4e5ea | Texto secundario: #868ba0
// Activo: #8be9fd | Aprobado: #50fa7b | Cambios pedidos: #ffb86c | Espera humana: #ff5555 | Fusionado: #bd93f9

export const PALETA = {
  fondo: '#14151b',
  panel: '#1a1c24',
  tarjeta: '#20222c',
  lineas: '#2b2e3b',
  texto: '#e4e5ea',
  textoSecundario: '#868ba0',
  activo: '#8be9fd',
  aprobado: '#50fa7b',
  cambiosPedidos: '#ffb86c',
  esperaHumana: '#ff5555',
  fusionado: '#bd93f9',
};

export function obtenerEstilos(): string {
  return `
    :root {
      --bg-main: ${PALETA.fondo};
      --bg-panel: ${PALETA.panel};
      --bg-card: ${PALETA.tarjeta};
      --border-color: ${PALETA.lineas};
      --text-main: ${PALETA.texto};
      --text-muted: ${PALETA.textoSecundario};
      --accent-active: ${PALETA.activo};
      --accent-approved: ${PALETA.aprobado};
      --accent-changes: ${PALETA.cambiosPedidos};
      --accent-human: ${PALETA.esperaHumana};
      --accent-merged: ${PALETA.fusionado};
      --font-mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background-color: var(--bg-main);
      color: var(--text-main);
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      font-size: 12px;
      overflow: hidden;
      height: 100vh;
      display: flex;
      flex-direction: column;
    }

    .mono {
      font-family: var(--font-mono);
    }

    /* Top Bar */
    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 6px 12px;
      background: var(--bg-panel);
      border-bottom: 1px solid var(--border-color);
      gap: 12px;
      flex-shrink: 0;
    }
    .topbar-left { display: flex; align-items: center; gap: 10px; }
    .topbar-right { display: flex; align-items: center; gap: 8px; }

    select.proy-select {
      background: var(--bg-main);
      color: var(--text-main);
      border: 1px solid var(--border-color);
      border-radius: 6px;
      padding: 3px 8px;
      font-size: 11px;
      font-weight: 600;
      outline: none;
      cursor: pointer;
    }
    select.proy-select:focus {
      border-color: var(--accent-active);
    }

    .badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 7px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 600;
      font-family: var(--font-mono);
    }
    .badge-running { background: rgba(139, 233, 253, 0.15); color: var(--accent-active); border: 1px solid var(--accent-active); }
    .badge-cost { background: rgba(255, 184, 108, 0.15); color: var(--accent-changes); border: 1px solid var(--accent-changes); }
    .badge-veto-ok { background: rgba(80, 250, 123, 0.15); color: var(--accent-approved); border: 1px solid var(--accent-approved); }
    .badge-veto-block { background: rgba(255, 85, 85, 0.15); color: var(--accent-human); border: 1px solid var(--accent-human); }

    .btn {
      background: var(--bg-card);
      border: 1px solid var(--border-color);
      color: var(--text-main);
      padding: 3px 9px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      transition: all 0.15s ease;
    }
    .btn:hover { background: var(--border-color); color: #fff; border-color: var(--accent-active); }
    .btn-primary { background: var(--border-color); color: #fff; border-color: var(--accent-active); }
    .btn-primary:hover { background: var(--accent-active); color: var(--bg-main); }

    /* Sub Banner */
    .subbanner {
      padding: 4px 12px;
      background: rgba(26, 28, 36, 0.8);
      border-bottom: 1px solid var(--border-color);
      font-size: 10px;
      color: var(--text-muted);
      display: flex;
      justify-content: space-between;
      flex-shrink: 0;
    }
    .subbanner b { color: var(--accent-active); }

    /* Main View Area with Flex for Board and Drawer */
    .tablero-viewport {
      display: flex;
      flex: 1;
      overflow: hidden;
      position: relative;
    }

    /* Canvas / Columns */
    .canvas-container,
    .canvas-container.layout-pipeline {
      display: flex;
      flex: 1;
      overflow-x: auto;
      overflow-y: hidden;
      padding: 10px;
      gap: 12px;
      perspective: 1200px;
      transform-style: preserve-3d;
      transition: all 0.3s ease;
    }

    .col {
      width: 185px;
      min-width: 185px;
      max-width: 185px;
      background: var(--bg-panel);
      border: 1px solid var(--border-color);
      border-radius: 10px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      transform-style: preserve-3d;
      transition: transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.3s ease, width 0.2s ease;
    }

    .col.active-stage {
      transform: translateZ(20px);
      box-shadow: 0 15px 30px -5px rgba(20, 21, 27, 0.8), 0 0 20px rgba(139, 233, 253, 0.25);
    }

    /* Columna Tu OK destacada */
    .col.col-tu-ok {
      border: 1px solid var(--accent-human);
      box-shadow: 0 0 12px rgba(255, 85, 85, 0.2);
    }
    .col.col-tu-ok .col-header {
      background: rgba(255, 85, 85, 0.15);
      border-bottom-color: var(--accent-human);
    }
    .col.col-tu-ok .col-title {
      color: var(--accent-human);
    }

    .col-header {
      padding: 7px 9px;
      background: var(--bg-panel);
      border-bottom: 1px solid var(--border-color);
      display: flex;
      align-items: center;
      justify-content: space-between;
      user-select: none;
      cursor: pointer;
    }
    .col-title { font-weight: 700; font-size: 11px; color: var(--text-main); }
    .col-count { font-size: 10px; padding: 1px 6px; border-radius: 10px; background: rgba(255,255,255,0.08); font-family: var(--font-mono); }
    .col-sub { font-size: 9px; color: var(--text-muted); padding: 3px 9px; border-bottom: 1px solid rgba(43, 46, 59, 0.6); }

    .col-body {
      flex: 1;
      padding: 6px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    /* Task Card */
    .task-card {
      background: var(--bg-card);
      border: 1px solid var(--border-color);
      border-radius: 10px;
      padding: 8px 10px;
      cursor: pointer;
      transform-style: preserve-3d;
      transition: transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.2s ease, border-color 0.15s;
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .task-card:hover {
      transform: translateZ(25px) scale(1.02);
      border-color: var(--accent-active);
      box-shadow: 0 12px 24px -6px rgba(0, 0, 0, 0.8), 0 0 14px rgba(139, 233, 253, 0.3);
    }
    .task-card.executing {
      transform: translateZ(35px) scale(1.02);
      border-color: var(--accent-active);
      box-shadow: 0 16px 28px -6px rgba(0, 0, 0, 0.9), 0 0 20px rgba(139, 233, 253, 0.5);
    }

    .task-title {
      font-size: 11px;
      font-weight: 600;
      color: var(--text-main);
      line-height: 1.3;
    }
    .task-meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 9.5px;
      color: var(--text-muted);
      font-family: var(--font-mono);
    }
    .task-meta-id {
      color: var(--accent-active);
    }

    /* Chips Row */
    .task-chips-row {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      margin-top: 2px;
    }
    .chip {
      font-size: 9px;
      font-weight: 600;
      padding: 1px 5px;
      border-radius: 4px;
      font-family: var(--font-mono);
      display: inline-flex;
      align-items: center;
      gap: 3px;
    }
    .chip-ok { background: rgba(80, 250, 123, 0.15); color: var(--accent-approved); border: 1px solid rgba(80, 250, 123, 0.3); }
    .chip-ko { background: rgba(255, 85, 85, 0.15); color: var(--accent-human); border: 1px solid rgba(255, 85, 85, 0.3); }
    .chip-wait { background: rgba(134, 139, 160, 0.15); color: var(--text-muted); border: 1px solid rgba(134, 139, 160, 0.3); }
    .chip-run { background: rgba(255, 184, 108, 0.15); color: var(--accent-changes); border: 1px solid rgba(255, 184, 108, 0.3); }

    .task-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 9px;
      color: var(--text-muted);
      font-family: var(--font-mono);
      margin-top: 2px;
      border-top: 1px solid rgba(43, 46, 59, 0.4);
      padding-top: 3px;
    }
    .task-cost { color: var(--accent-changes); }
    .task-time { color: var(--text-muted); }

    /* Ficha Lateral (Drawer) */
    .ficha-drawer {
      width: 480px;
      min-width: 380px;
      max-width: 550px;
      background: var(--bg-panel);
      border-left: 1px solid var(--border-color);
      display: flex;
      flex-direction: column;
      height: 100%;
      overflow: hidden;
      flex-shrink: 0;
      box-shadow: -10px 0 25px rgba(0, 0, 0, 0.6);
      animation: slideIn 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    }
    @keyframes slideIn {
      from { transform: translateX(100%); }
      to { transform: translateX(0); }
    }

    .ficha-header {
      padding: 10px 14px;
      background: var(--bg-card);
      border-bottom: 1px solid var(--border-color);
      display: flex;
      flex-direction: column;
      gap: 6px;
      flex-shrink: 0;
    }
    .ficha-top-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .ficha-title {
      font-size: 13px;
      font-weight: 700;
      color: var(--text-main);
    }
    .ficha-meta-badges {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 10px;
      font-family: var(--font-mono);
    }

    .ficha-body {
      flex: 1;
      overflow-y: auto;
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .ficha-peticion {
      background: rgba(20, 21, 27, 0.7);
      border: 1px solid var(--border-color);
      border-radius: 8px;
      padding: 9px 11px;
      font-size: 11px;
      line-height: 1.4;
    }
    .ficha-peticion-label {
      font-weight: 700;
      font-size: 9.5px;
      color: var(--accent-active);
      text-transform: uppercase;
      margin-bottom: 4px;
    }

    /* Steps Layout */
    .ficha-steps-container {
      display: flex;
      gap: 10px;
      flex: 1;
      min-height: 250px;
    }
    .ficha-steps-list {
      width: 140px;
      min-width: 140px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .step-item {
      display: flex;
      align-items: center;
      gap: 7px;
      padding: 5px 8px;
      background: var(--bg-card);
      border: 1px solid var(--border-color);
      border-radius: 6px;
      cursor: pointer;
      font-size: 10.5px;
      transition: all 0.15s ease;
    }
    .step-item:hover {
      border-color: var(--accent-active);
    }
    .step-item.active {
      border-color: var(--accent-active);
      background: rgba(139, 233, 253, 0.12);
      font-weight: 600;
    }
    .status-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    .ficha-step-content {
      flex: 1;
      background: rgba(20, 21, 27, 0.7);
      border: 1px solid var(--border-color);
      border-radius: 8px;
      padding: 10px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .paso-resumen {
      background: var(--bg-card);
      border: 1px solid var(--border-color);
      border-radius: 6px;
      padding: 8px;
      font-size: 10.5px;
    }
    .paso-resumen-header {
      font-weight: 700;
      color: var(--accent-active);
      margin-bottom: 4px;
      font-size: 10px;
      text-transform: uppercase;
    }

    .paso-detalle {
      font-size: 10.5px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .paso-detalle-header {
      font-weight: 700;
      color: var(--text-muted);
      font-size: 10px;
      text-transform: uppercase;
    }

    .paso-diff {
      background: #0d0e12;
      border: 1px solid var(--border-color);
      border-radius: 6px;
      padding: 8px;
      font-family: var(--font-mono);
      font-size: 9.5px;
      overflow-x: auto;
      max-height: 220px;
      color: #f8f8f2;
      white-space: pre-wrap;
    }

    /* 3D Layouts Classes */
    .canvas-container.layout-jerarquico {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      overflow-y: auto;
      gap: 12px;
    }
    .canvas-container.layout-jerarquico .col {
      width: 100%;
      min-width: 0;
      max-width: none;
      height: 220px;
    }

    .canvas-container.layout-swimlanes {
      display: flex;
      flex-direction: column;
      overflow-y: auto;
      gap: 10px;
    }
    .canvas-container.layout-swimlanes .col {
      width: 100%;
      max-width: none;
      flex-direction: row;
      min-height: 75px;
      max-height: 90px;
    }
    .canvas-container.layout-swimlanes .col-header {
      width: 140px;
      min-width: 140px;
      border-bottom: none;
      border-right: 1px solid var(--border-color);
      height: 100%;
    }
    .canvas-container.layout-swimlanes .col-sub { display: none; }
    .canvas-container.layout-swimlanes .col-body {
      flex-direction: row;
      align-items: center;
      overflow-x: auto;
      overflow-y: hidden;
    }
    .canvas-container.layout-swimlanes .task-card {
      min-width: 150px;
      max-width: 180px;
    }

    .canvas-container.layout-plano {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      overflow-y: auto;
      gap: 10px;
    }
    .canvas-container.layout-plano .col {
      width: 100%;
      max-width: none;
      height: 200px;
    }

    .col.colapsado {
      width: 44px !important;
      min-width: 44px !important;
      max-width: 44px !important;
    }
    .col.colapsado .col-sub,
    .col.colapsado .col-body {
      display: none !important;
    }
    .col.colapsado .col-header {
      writing-mode: vertical-rl;
      text-orientation: mixed;
      height: 100%;
      justify-content: flex-start;
      gap: 8px;
    }
  `;
}
