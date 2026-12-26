import * as vscode from 'vscode';
import { FactoriaPanelProvider } from './panelProvider';
import { NeuralGraphProvider } from './neuralGraphProvider';
import { registrarInterruptor } from './interruptor';

let provider: FactoriaPanelProvider | undefined;
let neuralProvider: NeuralGraphProvider | undefined;

export function activate(context: vscode.ExtensionContext) {
  provider = new FactoriaPanelProvider(context.extensionUri);
  neuralProvider = new NeuralGraphProvider(context.extensionUri);

  context.subscriptions.push(neuralProvider);
  registrarInterruptor(context);

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      FactoriaPanelProvider.viewType,
      provider,
      {
        webviewOptions: {
          retainContextWhenHidden: true,
        },
      }
    )
  );

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      'factoria.neuralGraph',
      neuralProvider,
      {
        webviewOptions: {
          retainContextWhenHidden: true,
        },
      }
    )
  );

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      'factoria.neuralGraphPrimary',
      neuralProvider,
      {
        webviewOptions: {
          retainContextWhenHidden: true,
        },
      }
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('factoria.abrir', () => {
      vscode.commands.executeCommand('factoria.panel.focus');
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('factoria.recargar', () => {
      if (provider) {
        provider.updateWebview();
        vscode.window.showInformationMessage('Factoría LyAi: Estado recargado.');
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('factoria.neuralGraph.recargar', async () => {
      if (neuralProvider) {
        await neuralProvider.recargar();
        vscode.window.showInformationMessage('Factoría LyAi: Neural Graph recargado.');
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('factoria.siguiente', async () => {
      vscode.window.showInformationMessage('Factoría LyAi: Procesando siguiente tarea...');
      if (provider) {
        await provider.updateWebview();
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('factoria.diagramaLive', () => {
      const url = vscode.workspace.getConfiguration('factoria').get<string>('panelUrl', 'http://127.0.0.1:18610');
      vscode.env.openExternal(vscode.Uri.parse(url));
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('factoria.exportarDossier', async () => {
      const taskId = await vscode.window.showInputBox({
        prompt: 'Introduce el ID de la tarea para generar su dossier Runbook',
        placeHolder: 'ej. t-canvas-3d-layouts',
      });
      if (taskId) {
        vscode.commands.executeCommand('factoria.panel.focus');
        vscode.window.showInformationMessage(`Factoría: Generando dossier técnico para ${taskId}...`);
      }
    })
  );
}

export function deactivate() {
  if (provider) {
    provider.dispose();
  }
  if (neuralProvider) {
    neuralProvider.dispose();
  }
}
