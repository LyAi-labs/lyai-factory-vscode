import * as vscode from 'vscode';
import { execFile } from 'child_process';

/** Interruptor general de la Factoría (Ignacio 2026-11-29): mismo mando que la terminal (`factoria`).
 *  Apagada = existe $FACTORY_STATE_DIR/STOP ⇒ todo proyecto y agente trabaja en modo tradicional. */
interface Estado { encendida: boolean; desde?: string | null; motivo?: string | null }

const BIN = '/home/lyai/.local/bin/factoria';

function run(args: string[]): Promise<string> {
  return new Promise((resolve, reject) =>
    execFile(BIN, args, { timeout: 30000 }, (err, out) => (err ? reject(err) : resolve(String(out).trim()))));
}

async function leer(): Promise<Estado | null> {
  try { return JSON.parse(await run(['estado', '--json'])); } catch { return null; }
}

export function registrarInterruptor(context: vscode.ExtensionContext) {
  const item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
  item.command = 'factoria.interruptor';
  context.subscriptions.push(item);

  const pintar = async () => {
    const e = await leer();
    if (!e) { item.text = '$(question) Factoría: ?'; item.tooltip = 'No pude leer el interruptor'; item.backgroundColor = undefined; item.color = undefined; }
    else if (e.encendida) { item.text = '$(circle-filled) Factoría: ON'; item.tooltip = 'Factoría encendida · clic para apagarla en todos los proyectos'; item.backgroundColor = undefined; item.color = new vscode.ThemeColor('charts.green'); }
    else {
      item.text = '$(debug-disconnect) Factoría: OFF';
      item.tooltip = `Apagada desde ${e.desde ?? '?'} (${e.motivo ?? 'sin motivo'}) · modo tradicional · clic para encender`;
      item.backgroundColor = new vscode.ThemeColor('statusBarItem.errorBackground');
      item.color = undefined;
    }
    vscode.commands.executeCommand('setContext', 'factoria.apagada', e ? !e.encendida : false);
    item.show();
  };

  context.subscriptions.push(vscode.commands.registerCommand('factoria.interruptor', async () => {
    const e = await leer();
    if (!e) { vscode.window.showErrorMessage('Factoría: no pude leer el interruptor.'); return; }
    try {
      if (e.encendida) {
        const motivo = await vscode.window.showInputBox({
          title: '¿Apagar la Factoría en TODOS los proyectos y agentes?',
          prompt: 'Pasarán a modo tradicional. Motivo (Esc para cancelar):',
        });
        if (motivo === undefined) return;
        vscode.window.showInformationMessage(await run(['off', motivo || 'apagada desde VS Code']));
      } else {
        const ok = await vscode.window.showWarningMessage('¿Encender la Factoría? Cada proyecto vuelve a su modo.', { modal: true }, 'Encender');
        if (ok !== 'Encender') return;
        vscode.window.showInformationMessage(await run(['on']));
      }
    } catch (err) {
      vscode.window.showErrorMessage(`Factoría: el interruptor falló (${err})`);
    }
    await pintar();
  }));

  pintar();
  const t = setInterval(pintar, 30000);
  context.subscriptions.push({ dispose: () => clearInterval(t) });
}
