import * as vscode from 'vscode';
import * as cp from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

export interface VetoStatus {
  active: boolean;
  since?: string;
  source?: string;
  detail?: string;
  note?: string;
}

export interface ProyectoActividad {
  en_curso: number;
  activas: number;
}

export interface TableroData {
  proyecto: string;
  proyectos: string[];
  proyectos_actividad?: Record<string, ProyectoActividad>;
  en_marcha: number;
  coste_dia_usd: number;
  tope_dia_usd: number;
  veto: VetoStatus;
  cols: any;
  inbox_total: number;
  implantacion_texto?: string;
  timestamp: string;
  tu_ok?: number;
  tareas?: any[];
}

export class TableroBridge {
  private scriptPath: string;
  private vetoPath: string;
  private estadoJsonPath: string;

  constructor(customScript?: string) {
    const cfg = vscode.workspace.getConfiguration('factoria');
    const home = cfg.get<string>('factoryHome', '') || process.env.FACTORY_HOME || vscode.workspace.workspaceFolders?.[0]?.uri.fsPath || process.cwd();
    this.scriptPath = customScript || cfg.get<string>('script', '') || path.join(home, 'nucleo', 'tablero.py');
    this.vetoPath = cfg.get<string>('vetoPath', '') || process.env.FACTORY_VETO_PATH || path.join(home, '.factory-state', 'veto.json');
    this.estadoJsonPath = path.join(home, 'docs', 'estado.json');
  }

  public getVeto(): VetoStatus {
    try {
      if (fs.existsSync(this.vetoPath)) {
        const raw = fs.readFileSync(this.vetoPath, 'utf8');
        return JSON.parse(raw);
      }
    } catch {
      // Fallback si no se puede leer
    }
    return { active: false };
  }

  public getEstadoJson(): Record<string, any> {
    try {
      if (fs.existsSync(this.estadoJsonPath)) {
        const raw = fs.readFileSync(this.estadoJsonPath, 'utf8');
        return JSON.parse(raw);
      }
    } catch {
      // Fallback
    }
    return {};
  }

  private proyectosReserva(): { proyectos: string[]; aviso?: string } {
    const fichas: string[] = [];
    const appRoot = vscode.workspace.getConfiguration('factoria').get<string>('appRoot', '') || process.env.FACTORY_APP_ROOT || path.dirname(path.dirname(this.scriptPath));
    try {
      for (const ent of fs.readdirSync(appRoot, { withFileTypes: true })) {
        if (ent.isDirectory()) {
          fichas.push(path.join(appRoot, ent.name, '.factory', 'proyecto.json'));
        }
      }
    } catch {
      // Without access to appRoot: continue with the repository's own card
    }
    fichas.push(path.join(path.dirname(path.dirname(this.scriptPath)), '.factory', 'proyecto.json'));

    const slugs = new Set<string>();
    for (const ficha of fichas) {
      try {
        const slug = JSON.parse(fs.readFileSync(ficha, 'utf8')).slug;
        if (typeof slug === 'string' && slug && slug !== 'global') {
          slugs.add(slug);
        }
      } catch {
        // Ficha ausente o ilegible: se ignora
      }
    }
    if (slugs.size === 0) {
      return {
        proyectos: ['global'],
        aviso: 'No se pudo obtener la lista de proyectos (tablero.py falló y no hay fichas legibles)',
      };
    }
    return { proyectos: ['global', ...Array.from(slugs).sort()] };
  }

  public async fetchTablero(proyecto?: string): Promise<TableroData> {
    return new Promise((resolve) => {
      const args = [this.scriptPath];
      if (proyecto && proyecto !== 'global') {
        args.push('--proyecto', proyecto);
      }

      const proc = cp.spawn('python3', args, {
        cwd: path.dirname(path.dirname(this.scriptPath)),
        timeout: 12000,
      });

      let stdout = '';
      let stderr = '';

      proc.stdout.on('data', (d) => { stdout += d.toString(); });
      proc.stderr.on('data', (d) => { stderr += d.toString(); });

      proc.on('close', (code) => {
        const veto = this.getVeto();
        const now = new Date().toISOString();

        if (code === 0 && stdout.trim()) {
          try {
            const parsed = JSON.parse(stdout);
            parsed.veto = veto;
            parsed.timestamp = now;
            if (!parsed.proyectos) {
              parsed.proyectos = this.proyectosReserva().proyectos;
            }
            resolve(parsed);
            return;
          } catch {
            // Error de parseo JSON
          }
        }

        // Estructura segura por defecto ante errores
        const reserva = this.proyectosReserva();
        resolve({
          proyecto: proyecto || 'global',
          proyectos: reserva.proyectos,
          en_marcha: 0,
          coste_dia_usd: 0,
          tope_dia_usd: 100,
          veto,
          cols: [],
          inbox_total: 0,
          implantacion_texto: reserva.aviso,
          timestamp: now,
        });
      });

      proc.on('error', () => {
        const reserva = this.proyectosReserva();
        resolve({
          proyecto: proyecto || 'global',
          proyectos: reserva.proyectos,
          en_marcha: 0,
          coste_dia_usd: 0,
          tope_dia_usd: 100,
          veto: this.getVeto(),
          cols: [],
          inbox_total: 0,
          implantacion_texto: reserva.aviso,
          timestamp: new Date().toISOString(),
        });
      });
    });
  }

  public async fetchRun(runId: string, proyecto?: string): Promise<any> {
    return new Promise((resolve) => {
      const args = [this.scriptPath, '--run', runId];
      if (proyecto && proyecto !== 'global') {
        args.push('--proyecto', proyecto);
      }

      const proc = cp.spawn('python3', args, {
        cwd: path.dirname(path.dirname(this.scriptPath)),
        timeout: 12000,
      });

      let stdout = '';
      proc.stdout.on('data', (d) => { stdout += d.toString(); });

      proc.on('close', (code) => {
        if (code === 0 && stdout.trim()) {
          try {
            resolve(JSON.parse(stdout));
            return;
          } catch {
            // JSON parse error
          }
        }
        resolve(null);
      });

      proc.on('error', () => {
        resolve(null);
      });
    });
  }

  public async fetchFoto(runId: string, proyecto?: string): Promise<any> {
    return this.fetchRun(runId, proyecto);
  }

  public async ejecutarSiguiente(proyecto?: string, entradaId?: string): Promise<{ success: boolean; mensaje: string }> {
    return new Promise((resolve) => {
      const args = [path.join(path.dirname(this.scriptPath), 'siguiente.py')];
      if (proyecto && proyecto !== 'global') {
        args.push('--proyecto', proyecto);
      }
      if (entradaId) {
        args.push('--entrada', entradaId);
      }

      cp.execFile('python3', args, { cwd: path.dirname(path.dirname(this.scriptPath)), timeout: 300000 }, (error, stdout, stderr) => {
        // siguiente.py puede terminar con exit code 3 para estados informativos
        // (TOPE, NADA, SPEC_FALLIDA). Si stdout contiene JSON válido con uno de
        // esos estados, lo tratamos como éxito informativo, no como error.
        if (error) {
          let parsed: any = null;
          if (stdout) {
            try { parsed = JSON.parse(stdout); } catch { /* no es JSON */ }
          }
          if (parsed && typeof parsed.estado === 'string' &&
              ['TOPE', 'NADA', 'SPEC_FALLIDA'].includes(parsed.estado)) {
            resolve({ success: true, mensaje: parsed.mensaje || parsed.estado });
          } else {
            resolve({ success: false, mensaje: stderr || error.message });
          }
        } else {
          resolve({ success: true, mensaje: stdout || 'Ejecución completada' });
        }
      });
    });
  }

  public async exportarRunbook(proyecto?: string, taskId?: string): Promise<{ success: boolean; mdPath?: string; htmlPath?: string; mensaje: string }> {
    return new Promise((resolve) => {
      const targetId = taskId || 'ultimo';
      const args = [path.join(path.dirname(this.scriptPath), 'runbook.py'), targetId];
      if (proyecto && proyecto !== 'global') {
        args.push('--proyecto', proyecto);
      }

      cp.execFile('python3', args, { cwd: path.dirname(path.dirname(this.scriptPath)), timeout: 20000 }, (error, stdout, stderr) => {
        if (error) {
          resolve({ success: false, mensaje: stderr || error.message });
        } else {
          try {
            const data = JSON.parse(stdout);
            resolve({
              success: true,
              mdPath: data.md_path,
              htmlPath: data.html_path,
              mensaje: `Runbook generado: ${data.md_path}`,
            });
          } catch {
            resolve({ success: true, mensaje: stdout });
          }
        }
      });
    });
  }
}
