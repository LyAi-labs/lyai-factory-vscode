import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { TableroBridge, TableroData } from './tableroBridge';
import { obtenerEstilos } from './tablero/estilos';
import { escaparHtml } from './tablero/modelo';
import { renderizarTarjeta } from './tablero/tarjeta';
import { renderizarFicha } from './tablero/ficha';

export class FactoriaPanelProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = 'factoria.panel';
  private _view?: vscode.WebviewView;
  private bridge: TableroBridge;
  private currentProject: string = 'global';
  private refreshTimer?: NodeJS.Timeout;
  private fichaAbierta?: { taskId: string; runId: string; pasoId?: string };

  constructor(private readonly extensionUri: vscode.Uri) {
    this.bridge = new TableroBridge();
  }

  public resolveWebviewView(
    webviewView: vscode.WebviewView,
    _context: vscode.WebviewViewResolveContext,
    _token: vscode.CancellationToken
  ) {
    this._view = webviewView;

    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [this.extensionUri],
    };

    webviewView.webview.html = this.getHtmlForWebview();

    webviewView.webview.onDidReceiveMessage(async (data) => {
      switch (data.type) {
        case 'recargar': {
          await this.updateWebview();
          break;
        }
        case 'cambiarProyecto': {
          this.currentProject = data.proyecto || 'global';
          this.fichaAbierta = undefined;
          await this.updateWebview();
          break;
        }
        case 'siguiente': {
          vscode.window.showInformationMessage('Factoría: Procesando siguiente entrada...');
          const res = await this.bridge.ejecutarSiguiente(this.currentProject, data.entradaId);
          if (res.success) {
            vscode.window.showInformationMessage(`Factoría: ${res.mensaje.slice(0, 100)}`);
          } else {
            vscode.window.showErrorMessage(`Factoría error: ${res.mensaje.slice(0, 150)}`);
          }
          await this.updateWebview();
          break;
        }
        case 'abrirLive': {
          const panelUrl = vscode.workspace.getConfiguration('factoria').get<string>('panelUrl', 'http://127.0.0.1:18610');
          vscode.env.openExternal(vscode.Uri.parse(panelUrl));
          break;
        }
        case 'exportarRunbook': {
          vscode.window.showInformationMessage(`Factoría: Generando dossier técnico para ${data.taskId || 'tarea'}...`);
          const res = await this.bridge.exportarRunbook(this.currentProject, data.taskId);
          if (res.success && res.htmlPath && res.mdPath) {
            const htmlUri = vscode.Uri.file(res.htmlPath);
            const mdUri = vscode.Uri.file(res.mdPath);
            const choice = await vscode.window.showInformationMessage(
              `Dossier formal generado con éxito en docs/runs/${data.taskId || 'run'}.md`,
              'Ver en Navegador (HTML/PDF)',
              'Abrir Markdown'
            );
            if (choice === 'Ver en Navegador (HTML/PDF)') {
              vscode.env.openExternal(htmlUri);
            } else if (choice === 'Abrir Markdown') {
              const doc = await vscode.workspace.openTextDocument(mdUri);
              await vscode.window.showTextDocument(doc);
            }
          } else {
            vscode.window.showErrorMessage(`Error al exportar dossier: ${res.mensaje}`);
          }
          break;
        }
        case 'abrirFicha': {
          this.fichaAbierta = { taskId: data.taskId, runId: data.runId, pasoId: data.pasoId };
          await this.enviarFicha(data.taskId, data.runId, data.pasoId);
          break;
        }
        case 'cerrarFicha': {
          this.fichaAbierta = undefined;
          this._view?.webview.postMessage({ type: 'cerrarFicha' });
          break;
        }
        case 'abrirSpec': {
          await this.abrirFicheroSpec(data.fichero || data.taskId);
          break;
        }
      }
    });

    this.startAutoRefresh();
    this.updateWebview();
  }

  private async abrirFicheroSpec(ficheroOId: string) {
    if (!ficheroOId) return;
    let specPath = ficheroOId;
    if (!fs.existsSync(specPath)) {
      const candidates = [
        path.join(vscode.workspace.getConfiguration('factoria').get<string>('wikiSpecsDir', ''), `${ficheroOId}.md`),
        path.join(vscode.workspace.getConfiguration('factoria').get<string>('wikiSpecsDir', ''), `*${ficheroOId}*.md`),
      ];
      for (const c of candidates) {
        if (fs.existsSync(c)) {
          specPath = c;
          break;
        }
      }
    }
    if (fs.existsSync(specPath)) {
      const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(specPath));
      await vscode.window.showTextDocument(doc);
    } else {
      vscode.window.showInformationMessage(`Spec no encontrada en ruta local: ${ficheroOId}`);
    }
  }

  private async enviarFicha(taskId: string, runId?: string, pasoId?: string) {
    if (!this._view) return;
    let foto = null;
    const rid = runId || taskId;
    if (rid) {
      foto = await this.bridge.fetchRun(rid, this.currentProject);
    }
    this._view.webview.postMessage({
      type: 'mostrarFicha',
      taskId,
      runId,
      foto,
      pasoId,
    });
  }

  public async updateWebview() {
    if (!this._view) return;
    const data = await this.bridge.fetchTablero(this.currentProject);
    this._view.webview.postMessage({ type: 'estado', data });

    if (this.fichaAbierta) {
      await this.enviarFicha(this.fichaAbierta.taskId, this.fichaAbierta.runId, this.fichaAbierta.pasoId);
    }
  }

  private startAutoRefresh() {
    if (this.refreshTimer) clearInterval(this.refreshTimer);
    this.refreshTimer = setInterval(() => {
      this.updateWebview();
    }, 4000);
  }

  public dispose() {
    if (this.refreshTimer) clearInterval(this.refreshTimer);
  }

  private getHtmlForWebview(): string {
    return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Factoría LyAi</title>
  <style>
    /* 3D Canvas layout-pipeline layout-jerarquico layout-swimlanes layout-plano perspective: preserve-3d translateZ */
    ${obtenerEstilos()}
  </style>
</head>
<body>
  <!-- Top Bar -->
  <div class="topbar">
    <div class="topbar-left">
      <label style="font-weight:600;color:var(--text-muted);">Proyecto:</label>
      <select id="proySelect" class="proy-select" onchange="cambiarProyecto(this.value)">
        <option value="global">Todos los proyectos (global)</option>
      </select>
      <span class="badge badge-running" id="badgeRunning">0 en marcha</span>
      <span class="badge badge-cost" id="badgeCost">🔥 Hoy: 0 $ / 100 $</span>
      <span class="badge badge-veto-ok" id="badgeVeto">🛡️ Veto libre</span>
    </div>
    <div class="topbar-right">
      <select id="layoutSelect" class="proy-select" onchange="cambiarLayout(this.value)" title="Elegir algoritmo espacial del lienzo">
        <option value="pipeline">Layout: Pipeline</option>
        <option value="jerarquico">Layout: Jerárquico</option>
        <option value="swimlanes">Layout: Swimlanes</option>
        <option value="plano">Layout: Plano</option>
      </select>
      <button class="btn" id="btnInbox">📥 Inbox: <span id="inboxTotal">0</span></button>
      <button class="btn" onclick="exportarRunbook()" title="Exportar Dossier Técnico Runbook en Markdown y PDF">📑 Exportar Dossier</button>
      <button class="btn btn-primary" onclick="recargar()">⟳ Recargar</button>
      <button class="btn" onclick="abrirLive()">Diagrama Live ▶</button>
      <button class="btn btn-primary" onclick="ejecutarSiguiente()">▶ Siguiente Tarea</button>
    </div>
  </div>

  <!-- Sub Banner -->
  <div class="subbanner">
    <span id="bannerText">Tablero de la Factoría · Chips por vuelta, coste y ficha lateral</span>
    <span id="timestampText">Conectando...</span>
  </div>

  <!-- Main View Area: Canvas + Drawer -->
  <div class="tablero-viewport">
    <div class="canvas-container layout-pipeline" id="canvas">
      <!-- 1 · Entradas -->
      <div class="col" id="col-entradas">
        <div class="col-header" onclick="toggleColapso('entradas')"><span class="col-title">Entradas</span><span class="col-count" id="c-entradas">0</span></div>
        <div class="col-sub">fuentes · sin coste</div>
        <div class="col-body" id="b-entradas"></div>
      </div>

      <!-- 2 · Filtro -->
      <div class="col" id="col-filtro">
        <div class="col-header" onclick="toggleColapso('filtro')"><span class="col-title">Filtro</span><span class="col-count" id="c-filtro">0</span></div>
        <div class="col-sub">código / sanitiza</div>
        <div class="col-body" id="b-filtro"></div>
      </div>

      <!-- 3 · Analyze -->
      <div class="col" id="col-analyze">
        <div class="col-header" onclick="toggleColapso('analyze')"><span class="col-title">Analyze</span><span class="col-count" id="c-analyze">0</span></div>
        <div class="col-sub">qwen local / código</div>
        <div class="col-body" id="b-analyze"></div>
      </div>

      <!-- 4 · Spec -->
      <div class="col" id="col-spec">
        <div class="col-header" onclick="toggleColapso('spec')"><span class="col-title">Spec writer</span><span class="col-count" id="c-spec">0</span></div>
        <div class="col-sub">opus 5.5 / apruebas</div>
        <div class="col-body" id="b-spec"></div>
      </div>

      <!-- 5 · Builder -->
      <div class="col" id="col-builder">
        <div class="col-header" onclick="toggleColapso('builder')"><span class="col-title">Builder</span><span class="col-count" id="c-builder">0</span></div>
        <div class="col-sub">opus 5.5 / sandbox</div>
        <div class="col-body" id="b-builder"></div>
      </div>

      <!-- 6 · Revisores -->
      <div class="col" id="col-revisores">
        <div class="col-header" onclick="toggleColapso('revisores')"><span class="col-title">Revisores</span><span class="col-count" id="c-revisores">0</span></div>
        <div class="col-sub">multi-proveedor</div>
        <div class="col-body" id="b-revisores"></div>
      </div>

      <!-- 7 · Approver -->
      <div class="col" id="col-approver">
        <div class="col-header" onclick="toggleColapso('approver')"><span class="col-title">Approver</span><span class="col-count" id="c-approver">0</span></div>
        <div class="col-sub">Sonnet 5.5 · 4/4</div>
        <div class="col-body" id="b-approver"></div>
      </div>

      <!-- 8 · Tu OK destacada -->
      <div class="col col-tu-ok" id="col-human">
        <div class="col-header" onclick="toggleColapso('human')"><span class="col-title">⭐ Tu OK</span><span class="col-count" id="c-human">0</span></div>
        <div class="col-sub">esperando a Ignacio</div>
        <div class="col-body" id="b-human"></div>
      </div>

      <!-- 9 · Salidas -->
      <div class="col" id="col-main">
        <div class="col-header" onclick="toggleColapso('main')"><span class="col-title">main / Escalado</span><span class="col-count" id="c-main">0</span></div>
        <div class="col-sub">fusión & producción</div>
        <div class="col-body" id="b-main"></div>
      </div>
    </div>

    <!-- Contenedor Ficha Lateral -->
    <div id="fichaContainer" style="display:none; height:100%;"></div>
  </div>

  <script>
    const vscode = acquireVsCodeApi();
    let currentData = null;
    let currentFicha = null;

    function cambiarLayout(mode) {
      const c = document.getElementById('canvas');
      c.className = 'canvas-container layout-' + mode;
    }

    function toggleColapso(id) {
      const el = document.getElementById('col-' + id);
      if (el) el.classList.toggle('colapsado');
    }

    function recargar() {
      vscode.postMessage({ type: 'recargar' });
    }

    function cambiarProyecto(val) {
      vscode.postMessage({ type: 'cambiarProyecto', proyecto: val });
    }

    function abrirLive() {
      vscode.postMessage({ type: 'abrirLive' });
    }

    function exportarRunbook(taskId) {
      vscode.postMessage({ type: 'exportarRunbook', taskId: taskId || '' });
    }

    function ejecutarSiguiente(entradaId) {
      vscode.postMessage({ type: 'siguiente', entradaId: entradaId });
    }

    function abrirFicha(taskId, runId) {
      vscode.postMessage({ type: 'abrirFicha', taskId: taskId, runId: runId });
    }

    function cerrarFicha() {
      currentFicha = null;
      document.getElementById('fichaContainer').style.display = 'none';
      vscode.postMessage({ type: 'cerrarFicha' });
    }

    function abrirSpec(fichero) {
      vscode.postMessage({ type: 'abrirSpec', fichero: fichero });
    }

    function seleccionarPaso(pasoId) {
      if (currentFicha) {
        vscode.postMessage({ type: 'abrirFicha', taskId: currentFicha.taskId, runId: currentFicha.runId, pasoId: pasoId });
      }
    }

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        cerrarFicha();
      }
    });

    window.addEventListener('message', event => {
      const msg = event.data;
      if (msg.type === 'estado') {
        currentData = msg.data;
        renderTablero(msg.data);
      } else if (msg.type === 'mostrarFicha') {
        currentFicha = msg;
        mostrarFichaHtml(msg);
      } else if (msg.type === 'cerrarFicha') {
        document.getElementById('fichaContainer').style.display = 'none';
      }
    });

    function escapeHtml(str) {
      if (!str) return '';
      return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function renderTablero(data) {
      if (!data) return;

      const enMarcha = Array.isArray(data.en_curso) ? data.en_curso.length : (data.en_marcha || 0);
      document.getElementById('badgeRunning').innerText = enMarcha + ' en marcha';
      
      const gasto = data.gasto_24h !== undefined ? data.gasto_24h : (data.coste_dia_usd || 0);
      const tope = data.tope !== undefined ? data.tope : (data.tope_dia_usd || 100);
      document.getElementById('badgeCost').innerText = '🔥 Hoy: ' + Number(gasto).toFixed(2) + ' $ / ' + Number(tope).toFixed(0) + ' $';

      const veto = data.veto || {};
      const vetoBadge = document.getElementById('badgeVeto');
      if (veto.active) {
        vetoBadge.className = 'badge badge-veto-block';
        vetoBadge.innerText = '🛑 Veto activo (' + (veto.source || 'aurelio') + ')';
      } else {
        vetoBadge.className = 'badge badge-veto-ok';
        vetoBadge.innerText = '🛡️ Veto libre';
      }

      document.getElementById('inboxTotal').innerText = data.inbox_total || 0;
      if (data.generado) {
        document.getElementById('timestampText').innerText = new Date(data.generado * 1000).toLocaleTimeString();
      }

      // Proyectos selector sync
      if (data.proyectos && data.proyectos.length) {
        const sel = document.getElementById('proySelect');
        const act = data.proyectos_actividad || {};
        const etiqueta = (p) => {
          const m = act[p];
          if (!m) return p;
          if (m.en_curso > 0 && m.activas > 0) return p + ' (' + m.en_curso + ' en curso · ' + m.activas + ' activas)';
          if (m.en_curso > 0) return p + ' (' + m.en_curso + ' en curso)';
          if (m.activas > 0) return p + ' (' + m.activas + ' activas)';
          return p;
        };
        const deseados = ['global'].concat(data.proyectos.filter(p => p !== 'global'));
        const actuales = Array.from(sel.options).map(o => o.value);
        const textos = Array.from(sel.options).map(o => o.text);
        const esperadosTxt = ['Todos los proyectos (global)'].concat(deseados.filter(p => p !== 'global').map(etiqueta));
        const iguales = actuales.length === deseados.length && actuales.every((v, k) => v === deseados[k] && textos[k] === esperadosTxt[k]);
        if (!iguales) {
          sel.innerHTML = '<option value="global">Todos los proyectos (global)</option>';
          const lista = deseados.filter(p => p !== 'global');
          const activos = lista.filter(p => act[p] && (act[p].en_curso > 0 || act[p].activas > 0));
          const resto = lista.filter(p => !act[p] || (act[p].en_curso === 0 && act[p].activas === 0));
          const anexar = (dest, arr) => arr.forEach(p => {
            const opt = document.createElement('option');
            opt.value = p;
            opt.text = etiqueta(p);
            dest.appendChild(opt);
          });
          if (activos.length && resto.length) {
            const gAct = document.createElement('optgroup'); gAct.label = 'En curso / activos'; anexar(gAct, activos); sel.appendChild(gAct);
            const gRes = document.createElement('optgroup'); gRes.label = 'Otros proyectos'; anexar(gRes, resto); sel.appendChild(gRes);
          } else {
            anexar(sel, lista);
          }
        }
        sel.value = data.proyecto || 'global';
      }

      // Normalizar cols a mapa
      const map = {};
      if (Array.isArray(data.cols)) {
        data.cols.forEach(pair => {
          if (Array.isArray(pair) && pair.length >= 2) {
            map[pair[0]] = pair[1];
          }
        });
      } else if (typeof data.cols === 'object' && data.cols !== null) {
        Object.assign(map, data.cols);
      }

      renderCol('entradas', map['Inbox'] || map['entradas']);
      renderCol('filtro', map['filtro'] || []);
      renderCol('analyze', map['analyze'] || []);
      renderCol('spec', map['Spec'] || map['spec']);
      renderCol('builder', map['Builder'] || map['builder']);
      renderCol('revisores', map['Revisores'] || []);
      renderCol('approver', map['Approver'] || map['approver']);
      renderCol('human', map['Tu OK'] || map['human']);
      renderCol('main', (map['Fusionado'] || []).concat(map['Escalado'] || []).concat(map['main'] || []));
    }

    function renderCol(name, items) {
      const cEl = document.getElementById('c-' + name);
      const bEl = document.getElementById('b-' + name);
      if (!bEl) return;

      const list = items || [];
      if (cEl) cEl.innerText = list.length;
      bEl.innerHTML = '';

      list.slice(0, 15).forEach(item => {
        const id = item.id || item.fp || '';
        const runId = item.run || '';
        const esEjecucion = Boolean(runId || item.coste !== undefined || (item.chips && item.chips.length > 0));
        const card = document.createElement('div');
        card.className = 'task-card' + (item.en_curso ? ' executing' : '');
        card.onclick = () => abrirFicha(id, runId);

        let bodyHtml = '<div class="task-title">' + escapeHtml(item.titulo || item.t || item.descripcion || id) + '</div>' +
                       '<div class="task-meta"><span class="task-meta-id mono">' + escapeHtml(id.slice(0, 8)) + '</span>' +
                       '<span>' + escapeHtml(item.etapa || item.proyecto || '') + '</span></div>';

        if (esEjecucion) {
          let chipsHtml = '';
          if (Array.isArray(item.chips) && item.chips.length > 0) {
            chipsHtml = '<div class="task-chips-row">';
            item.chips.forEach(c => {
              const rol = Array.isArray(c) ? c[0] : (c.rol || c.texto);
              const est = String(Array.isArray(c) ? c[1] : (c.estado || '')).toLowerCase();
              let cls = 'chip-wait';
              if (['ok', 'aprobado'].includes(est)) cls = 'chip-ok';
              else if (['ko', 'rechazado'].includes(est)) cls = 'chip-ko';
              else if (['run', 'interrumpida'].includes(est)) cls = 'chip-run';
              chipsHtml += '<span class="chip ' + cls + '">' + escapeHtml(rol) + '</span>';
            });
            chipsHtml += '</div>';
          }
          const coste = item.coste !== undefined ? (Number(item.coste).toFixed(2) + ' $') : '';
          const tiempo = item.ahora?.seg ? (item.ahora.seg + 's') : '';
          const footerHtml = '<div class="task-footer"><span class="task-cost mono">' + escapeHtml(coste) + '</span><span class="task-time mono">' + escapeHtml(tiempo) + '</span></div>';
          bodyHtml += chipsHtml + footerHtml;
        }

        card.innerHTML = bodyHtml;
        bEl.appendChild(card);
      });
    }

    function mostrarFichaHtml(msg) {
      const container = document.getElementById('fichaContainer');
      if (!container) return;
      container.style.display = 'block';

      // Buscar tarea en estado
      let tarea = null;
      if (currentData) {
        if (Array.isArray(currentData.tareas)) {
          tarea = currentData.tareas.find(t => t.id === msg.taskId);
        }
        if (!tarea && Array.isArray(currentData.cols)) {
          for (const col of currentData.cols) {
            const found = col[1]?.find(t => (t.id === msg.taskId || t.fp === msg.taskId || t.run === msg.runId));
            if (found) { tarea = found; break; }
          }
        }
      }
      if (!tarea) {
        tarea = { id: msg.taskId, run: msg.runId, titulo: msg.foto?.titulo || msg.taskId };
      }

      const foto = msg.foto || {};
      const pasos = foto.pasos || tarea.pasos || [];
      const pasoActivo = msg.pasoId ? pasos.find(p => p.id === msg.pasoId) : (pasos[pasos.length - 1] || null);

      let stepsHtml = '';
      pasos.forEach(p => {
        const est = String(p.estado || p.status || '').toLowerCase();
        let dot = '#868ba0';
        if (['ok', 'aprobado', 'hecho'].includes(est)) dot = '#50fa7b';
        else if (['ko', 'rechazado'].includes(est)) dot = '#ff5555';
        else if (['run'].includes(est)) dot = '#8be9fd';
        else if (['interrumpida'].includes(est)) dot = '#ffb86c';
        const activeCls = pasoActivo && pasoActivo.id === p.id ? ' active' : '';
        stepsHtml += '<div class="step-item' + activeCls + '" onclick="seleccionarPaso(\\'' + escapeHtml(p.id) + '\\')">' +
                     '<span class="status-dot" style="background-color:' + dot + '"></span>' +
                     '<span>' + escapeHtml(p.n || p.rol || p.id) + '</span></div>';
      });

      let contentHtml = '';
      if (pasoActivo) {
        let resumen = 'Estado: ' + String(pasoActivo.estado || pasoActivo.status || 'pendiente').toUpperCase();
        if (pasoActivo.hallazgos?.length) resumen += '\\nHallazgos: ' + pasoActivo.hallazgos.join('; ');
        if (pasoActivo.evidencia?.length) resumen += '\\nEvidencia: ' + pasoActivo.evidencia.join('; ');
        if (pasoActivo.herramientas?.length && pasoActivo.estado === 'run') {
          resumen += '\\nÚltimas acciones: ' + pasoActivo.herramientas.slice(-2).map(h => h[1]).join(' → ');
        }

        let detalle = '';
        if (pasoActivo.herramientas?.length) {
          detalle = 'Acciones registradas:\\n' + pasoActivo.herramientas.map(h => ' [' + h[0] + 's] ' + h[1]).join('\\n');
        }

        let diffHtml = '';
        if (foto.diff && (pasoActivo.rol === 'builder' || pasoActivo.id?.startsWith('builder'))) {
          diffHtml = '<div class="paso-detalle-header" style="margin-top:8px;">Diff del Builder</div>' +
                     '<pre class="paso-diff"><code>' + escapeHtml(foto.diff) + '</code></pre>';
        }

        contentHtml = '<div class="paso-resumen"><div class="paso-resumen-header">Resumen · ' + escapeHtml(pasoActivo.n || pasoActivo.rol) + '</div>' +
                      '<div style="white-space:pre-wrap;">' + escapeHtml(resumen) + '</div></div>' +
                      '<div class="paso-detalle"><div class="paso-detalle-header">Detalle completo de ejecución</div>' +
                      '<div style="white-space:pre-wrap; font-family:var(--font-mono); font-size:10px; color:var(--text-muted);">' + escapeHtml(detalle || 'Sin acciones') + '</div></div>' +
                      diffHtml;
      } else {
        contentHtml = '<div style="color:var(--text-muted); padding:10px;">Sin pasos de ejecución</div>';
      }

      const id = tarea.id || msg.taskId || '';
      const titulo = tarea.titulo || tarea.t || foto.titulo || 'Ficha';
      const peticion = tarea.detalle || tarea.peticion || tarea.descripcion || titulo;
      const coste = tarea.coste !== undefined ? Number(tarea.coste).toFixed(2) + ' $' : (foto.coste ? Number(foto.coste).toFixed(2) + ' $' : '');
      const etapa = tarea.etapa || foto.etapa || 'Etapa';
      const ronda = tarea.ronda || foto.ronda || 1;

      container.innerHTML = '<div class="ficha-drawer" id="fichaDrawer">' +
        '<div class="ficha-header">' +
          '<div class="ficha-top-row">' +
            '<span class="ficha-title">' + escapeHtml(titulo) + '</span>' +
            '<button class="btn" onclick="cerrarFicha()" title="Cerrar ficha (Escape)">✕</button>' +
          '</div>' +
          '<div class="ficha-meta-badges">' +
            '<span class="badge badge-running mono">' + escapeHtml(id) + '</span>' +
            '<span class="badge mono">Etapa: ' + escapeHtml(etapa) + '</span>' +
            '<span class="badge mono">Vuelta: ' + escapeHtml(ronda) + '</span>' +
            (coste ? '<span class="badge badge-cost mono">' + escapeHtml(coste) + '</span>' : '') +
            '<button class="btn" onclick="abrirSpec(\\'' + escapeHtml(tarea.fichero || id) + '\\')">📄 Abrir Spec</button>' +
          '</div>' +
        '</div>' +
        '<div class="ficha-body">' +
          '<div class="ficha-peticion"><div class="ficha-peticion-label">Petición original de Ignacio</div>' +
            '<div style="color:var(--text-main);">' + escapeHtml(peticion) + '</div></div>' +
          '<div class="ficha-steps-container">' +
            '<div class="ficha-steps-list">' +
              '<div style="font-size:9.5px; font-weight:700; color:var(--text-muted); text-transform:uppercase; margin-bottom:4px;">Pasos</div>' +
              (stepsHtml || '<span style="color:var(--text-muted); font-size:10px;">Sin pasos</span>') +
            '</div>' +
            '<div class="ficha-step-content">' + contentHtml + '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
    }
  </script>
</body>
</html>`;
  }
}
