import * as vscode from 'vscode';
import * as http from 'http';
import { URL } from 'url';

export function manejadorProxy(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  panelUrl: string
): void {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain' });
    res.end('Method Not Allowed');
    return;
  }

  let destinoUrl: URL;
  try {
    destinoUrl = new URL(req.url || '/', panelUrl);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    res.end('Bad Request');
    return;
  }

  const hostHeader = `${destinoUrl.hostname}:${destinoUrl.port || (destinoUrl.protocol === 'https:' ? 443 : 80)}`;
  const cabeceras: http.OutgoingHttpHeaders = {
    ...req.headers,
    host: hostHeader,
  };

  const opcionesEnvio: http.RequestOptions = {
    hostname: destinoUrl.hostname,
    port: destinoUrl.port || (destinoUrl.protocol === 'https:' ? 443 : 80),
    path: destinoUrl.pathname + destinoUrl.search,
    method: req.method,
    headers: cabeceras,
  };

  const reqDestino = http.request(opcionesEnvio, (resDestino) => {
    res.writeHead(resDestino.statusCode || 502, resDestino.headers);
    resDestino.pipe(res, { end: true });
  });

  reqDestino.on('error', () => {
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'text/plain' });
      res.end('Bad Gateway');
    }
  });

  req.pipe(reqDestino, { end: true });
}

export class NeuralGraphProvider implements vscode.WebviewViewProvider, vscode.Disposable {
  public static readonly viewTypeSecondary = 'factoria.neuralGraph';
  public static readonly viewTypePrimary = 'factoria.neuralGraphPrimary';

  private servidor?: http.Server;
  private puertoProxy: number = 0;
  private vistas: Set<vscode.WebviewView> = new Set();

  constructor(private readonly extensionUri: vscode.Uri) {
    this.iniciarProxy().catch((err) => {
      console.error('Error al iniciar proxy de Neural Graph:', err);
    });
  }

  public getPanelUrl(): string {
    const config = vscode.workspace.getConfiguration('factoria');
    return config.get<string>('panelUrl', 'http://127.0.0.1:18610');
  }

  public iniciarProxy(): Promise<number> {
    if (this.puertoProxy > 0 && this.servidor) {
      return Promise.resolve(this.puertoProxy);
    }
    return new Promise<number>((resolver, rechazar) => {
      this.servidor = http.createServer((req, res) => {
        manejadorProxy(req, res, this.getPanelUrl());
      });

      this.servidor.on('error', (err) => {
        rechazar(err);
      });

      this.servidor.listen(0, '127.0.0.1', () => {
        const addr = this.servidor?.address();
        if (typeof addr === 'object' && addr) {
          this.puertoProxy = addr.port;
          resolver(this.puertoProxy);
        } else {
          rechazar(new Error('No se pudo resolver el puerto efímero'));
        }
      });
    });
  }

  public async resolveWebviewView(
    webviewView: vscode.WebviewView,
    _contexto: vscode.WebviewViewResolveContext,
    _cancelacion: vscode.CancellationToken
  ): Promise<void> {
    this.vistas.add(webviewView);

    webviewView.onDidDispose(() => {
      this.vistas.delete(webviewView);
    });

    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [this.extensionUri],
    };

    webviewView.webview.onDidReceiveMessage(async (mensaje) => {
      if (mensaje && mensaje.comando === 'reintentar') {
        await this.recargar();
      }
    });

    await this.actualizarVista(webviewView);
  }

  public async recargar(): Promise<void> {
    const tareas = Array.from(this.vistas).map((v) => this.actualizarVista(v));
    await Promise.all(tareas);
  }

  public async comprobarPanel(): Promise<boolean> {
    const urlString = this.getPanelUrl();
    return new Promise<boolean>((resolver) => {
      try {
        const u = new URL(urlString);
        const req = http.request(
          {
            hostname: u.hostname,
            port: u.port || (u.protocol === 'https:' ? 443 : 80),
            path: u.pathname || '/',
            method: 'HEAD',
            timeout: 2000,
          },
          (res) => {
            resolver(Boolean(res.statusCode && res.statusCode < 500));
          }
        );
        req.on('timeout', () => {
          req.destroy();
          resolver(false);
        });
        req.on('error', () => {
          resolver(false);
        });
        req.end();
      } catch {
        resolver(false);
      }
    });
  }

  private async actualizarVista(view: vscode.WebviewView): Promise<void> {
    const disponible = await this.comprobarPanel();
    if (!disponible) {
      view.webview.html = this.getHtmlNoDisponible();
      return;
    }

    try {
      const puerto = await this.iniciarProxy();
      const localUri = vscode.Uri.parse(`http://127.0.0.1:${puerto}/`);
      const externalUri = await vscode.env.asExternalUri(localUri);
      view.webview.html = this.getHtmlIframe(externalUri);
    } catch {
      view.webview.html = this.getHtmlNoDisponible();
    }
  }

  private getHtmlNoDisponible(): string {
    return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body {
      font-family: var(--vscode-font-family, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif);
      color: var(--vscode-foreground, #cccccc);
      background-color: var(--vscode-editor-background, #1e1e1e);
      padding: 24px 16px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 200px;
      box-sizing: border-box;
      text-align: center;
    }
    .aviso {
      font-size: 13px;
      line-height: 1.4;
      margin-bottom: 16px;
      color: var(--vscode-descriptionForeground, #999999);
    }
    button {
      background-color: var(--vscode-button-background, #0e639c);
      color: var(--vscode-button-foreground, #ffffff);
      border: none;
      padding: 6px 14px;
      font-size: 12px;
      cursor: pointer;
      border-radius: 2px;
    }
    button:hover {
      background-color: var(--vscode-button-hoverBackground, #1177bb);
    }
  </style>
</head>
<body>
  <div class="aviso">Panel de la Factoría no disponible</div>
  <button id="btnReintentar">Reintentar</button>
  <script>
    const vscode = acquireVsCodeApi();
    document.getElementById('btnReintentar').addEventListener('click', () => {
      vscode.postMessage({ comando: 'reintentar' });
    });
  </script>
</body>
</html>`;
  }

  private getHtmlIframe(externalUri: vscode.Uri): string {
    const urlSegura = externalUri.toString(true);
    return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
      background-color: var(--vscode-editor-background, #1e1e1e);
    }
    iframe {
      width: 100%;
      height: 100%;
      border: none;
      display: block;
    }
  </style>
</head>
<body>
  <iframe src="${urlSegura}" title="Factoría LyAi · Planta 3D" allow="clipboard-read; clipboard-write; fullscreen"></iframe>
</body>
</html>`;
  }

  public dispose(): void {
    if (this.servidor) {
      this.servidor.close();
      this.servidor = undefined;
      this.puertoProxy = 0;
    }
    this.vistas.clear();
  }
}
