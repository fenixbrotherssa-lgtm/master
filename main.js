const { app, BrowserWindow, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

// ---------------------------------------------------------------------------------------------
// SERVIDOR ELEGIDO DESDE EL LOGIN (3.4.1, = on-premise 2.4.2). Por defecto la app va al servidor
// central (config.js); con el engranaje del login se puede apuntar UNA vez a otro (IP o dominio) y queda
// en la carpeta de datos del equipo (userData/servidor.json): no se pierde al actualizar.
// Orden: MH_SERVIDOR / MH_API_URL (desarrollo) > servidor.json > config.js.
// ---------------------------------------------------------------------------------------------
let API_CONFIG = 'http://localhost:4000/api';
let PUERTO_CONFIG = 4000;
let API_ACTUAL = API_CONFIG;
const archivoServidor = () => path.join(app.getPath('userData'), 'servidor.json');

function apiDesdeDireccion(direccion) {
    let d = String(direccion || '').trim().replace(/\s+/g, '');
    if (!d) throw new Error('Escriba la IP o el dominio del servidor.');
    if (d.length > 200) throw new Error('La dirección es demasiado larga.');
    let url;
    if (/^https?:\/\//i.test(d)) {
        try { url = new URL(d); } catch (_) { throw new Error('La dirección no es válida.'); }
    } else {
        const host = d.split('/')[0];
        const hostSinPuerto = host.replace(/:\d+$/, '');
        const tienePuerto = /:\d+$/.test(host);
        const esIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(hostSinPuerto);
        const esDominio = !esIp && hostSinPuerto.includes('.') && hostSinPuerto.toLowerCase() !== 'localhost';
        const base = esDominio && !tienePuerto ? `https://${host}` : `http://${tienePuerto ? host : host + ':' + PUERTO_CONFIG}`;
        try { url = new URL(base); } catch (_) { throw new Error('La dirección no es válida.'); }
    }
    if (!url.hostname || !/^[a-z0-9.\-\[\]:]+$/i.test(url.hostname)) throw new Error('La dirección no es válida.');
    const ruta = url.pathname.replace(/\/+$/, '').replace(/\/api$/i, '');
    return `${url.protocol}//${url.host}${ruta}/api`;
}

function leerServidorGuardado() {
    try {
        const j = JSON.parse(fs.readFileSync(archivoServidor(), 'utf8'));
        if (j && j.direccion) return { direccion: String(j.direccion), apiUrl: apiDesdeDireccion(j.direccion), fecha: j.fecha || null };
    } catch (_) { /* no existe o está dañado: se usa config.js */ }
    return null;
}

const enDesarrolloForzado = () => !!process.env.MH_SERVIDOR || (!app.isPackaged && !!process.env.MH_API_URL);
function resolverApi() {
    if (!app.isPackaged && process.env.MH_API_URL) return process.env.MH_API_URL;
    if (process.env.MH_SERVIDOR) return API_CONFIG;          // config.getApiUrl() ya lo aplicó
    const g = leerServidorGuardado();
    return g ? g.apiUrl : API_CONFIG;
}

{
    const { ipcMain } = require('electron');
    ipcMain.on('mh:api-url', (e) => { e.returnValue = API_ACTUAL; });
    ipcMain.handle('mh:servidor', () => {
        const g = leerServidorGuardado();
        return { guardado: g ? g.direccion : null, fecha: g ? g.fecha : null, apiUrl: API_ACTUAL, porDefecto: API_CONFIG,
                 desarrollo: enDesarrolloForzado() };
    });
    ipcMain.handle('mh:servidor-normalizar', (e, direccion) => apiDesdeDireccion(direccion));
    ipcMain.handle('mh:servidor-guardar', (e, direccion) => {
        if (direccion === null) {
            try { fs.unlinkSync(archivoServidor()); } catch (_) { /* ya no estaba */ }
        } else {
            const apiUrl = apiDesdeDireccion(direccion);
            fs.mkdirSync(path.dirname(archivoServidor()), { recursive: true });
            fs.writeFileSync(archivoServidor(), JSON.stringify({ direccion: String(direccion).trim(), apiUrl, fecha: new Date().toISOString() }, null, 2), 'utf8');
        }
        API_ACTUAL = resolverApi();
        return { apiUrl: API_ACTUAL };
    });
}

// ─── Actualizaciones automáticas (Windows) ─────────────────────────────────────
// electron-updater lee https://www.casrodsoft.com/downloads/masterhotel-saas/masterhotel-saas.yml,
// descarga la versión nueva en segundo plano y la instala al cerrar el programa (mismo
// esquema que AmetraOS SaaS). En Mac no hay instalación silenciosa (requiere app firmada
// por Apple): ahí avisa modules/saas.js (revisarVersion) con el enlace de descarga.
let autoUpdaterRef = null;
function configurarActualizaciones(win) {
    if (!app.isPackaged || process.platform !== 'win32') return;
    let autoUpdater;
    try { ({ autoUpdater } = require('electron-updater')); }
    catch (e) { console.warn('electron-updater no disponible:', e.message); return; }
    autoUpdaterRef = autoUpdater;
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.on('error', (err) => console.error('Actualizador:', err && err.message || err));
    autoUpdater.on('update-downloaded', async (info) => {
        const r = await dialog.showMessageBox(win, {
            type: 'info',
            title: 'Actualización lista',
            message: `Hay una nueva versión de MasterHotel (${info.version}) lista para instalar.`,
            detail: 'Se instalará automáticamente al cerrar el programa. ¿Desea reiniciar ahora?',
            buttons: ['Reiniciar ahora', 'Más tarde'],
            defaultId: 0,
            cancelId: 1
        });
        if (r.response === 0) instalarActualizacionAhora();
    });
    const buscar = () => autoUpdater.checkForUpdates().catch(() => {});
    setTimeout(buscar, 10000);
    setInterval(buscar, 4 * 60 * 60 * 1000);
}

function instalarActualizacionAhora() {
    if (!autoUpdaterRef) return;
    app.removeAllListeners('window-all-closed');
    BrowserWindow.getAllWindows().forEach(w => { try { w.removeAllListeners('close'); w.destroy(); } catch (_) {} });
    setImmediate(() => autoUpdaterRef.quitAndInstall());
}

function createWindow() {
    // 1. CARGA DINAMICA DE CONFIGURACION
    // SaaS: config.js va dentro del paquete; si existe uno en resources (soporte lo
    // puso a mano para un caso puntual), ese manda.
    const externo = app.isPackaged ? path.join(process.resourcesPath, 'config.js') : null;
    const configPath = externo && fs.existsSync(externo) ? externo : path.join(__dirname, 'config.js');

    try {
        if (fs.existsSync(configPath)) {
            delete require.cache[require.resolve(configPath)];
            const config = require(configPath);
            API_CONFIG = config.getApiUrl();
            if (config.PORT) PUERTO_CONFIG = Number(config.PORT) || 4000;
            console.log("Configuracion cargada con exito:", API_CONFIG);
        } else {
            console.warn("Archivo config no encontrado en: " + configPath);
        }
    } catch (err) {
        console.error("ERROR LEYENDO CONFIGURACION:", err.message);
    }
    // El servidor elegido en el login manda sobre config.js; las variables de desarrollo sobre ambos.
    const apiFinal = API_ACTUAL = resolverApi();

    // 2. CREACION DE LA VENTANA
    const win = new BrowserWindow({
        width: 1400,
        height: 900,
        title: "MasterHotel",
        backgroundColor: '#0a0a0b',
        icon: path.join(__dirname, 'assets/logo.png'),
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false,
            enableRemoteModule: true,
            devTools: !app.isPackaged,
            additionalArguments: [`--api-url=${apiFinal}`]
        }
    });

    win.loadFile('index.html');
    configurarActualizaciones(win);

    win.setMenu(null);

    if (!app.isPackaged) {
        win.webContents.openDevTools();
    } else {
        win.webContents.on('devtools-opened', () => {
            win.webContents.closeDevTools();
        });
    }

    win.webContents.on('before-input-event', (event, input) => {
        if (input.key === 'F11') {
            win.setFullScreen(!win.isFullScreen());
            return;
        }

        if (!app.isPackaged) {
            if (((input.control || input.meta) && input.key.toLowerCase() === 'r') || input.key === 'F5') {
                win.reload();
            }
            if ((input.control || input.meta) && input.shift && input.key.toLowerCase() === 'i') {
                win.webContents.toggleDevTools();
            }
        } else {
            if (
                (((input.control || input.meta) && input.key.toLowerCase() === 'r') || input.key === 'F5') ||
                (((input.control || input.meta) && input.shift && input.key.toLowerCase() === 'i') || input.key === 'F12')
            ) {
                event.preventDefault();
            }
        }
    });
}

const { ipcMain } = require('electron');

// ============================================================================
//  IMPRESIÓN DIRECTA (2.1.4) — térmicas / matriciales ESC/POS y etiquetadoras TSPL
//  El renderer arma los bytes (modules/impresion.js) y aquí se mandan TAL CUAL a la cola de Windows
//  (RAW: sin pasar por el driver). Así funciona igual con cualquier marca (Epson, 3nStar, Xprinter...)
//  y con la cola "Generic / Text Only". En Mac/Linux: `lp -o raw`.
// ============================================================================
const RAW_CS = `
using System; using System.IO; using System.Runtime.InteropServices;
public static class P {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] public class DI { public string n; public string o; public string t; }
  [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool OpenPrinter(string n, out IntPtr h, IntPtr d);
  [DllImport("winspool.drv", SetLastError = true)] static extern bool ClosePrinter(IntPtr h);
  [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool StartDocPrinter(IntPtr h, int l, [In] DI d);
  [DllImport("winspool.drv", SetLastError = true)] static extern bool EndDocPrinter(IntPtr h);
  [DllImport("winspool.drv", SetLastError = true)] static extern bool StartPagePrinter(IntPtr h);
  [DllImport("winspool.drv", SetLastError = true)] static extern bool EndPagePrinter(IntPtr h);
  [DllImport("winspool.drv", SetLastError = true)] static extern bool WritePrinter(IntPtr h, byte[] b, int c, out int w);
  public static int Main(string[] a) {
    if (a.Length < 2) { Console.Error.WriteLine("uso: rawprint <impresora> <archivo> [documento]"); return 2; }
    byte[] datos = File.ReadAllBytes(a[1]); IntPtr h;
    if (!OpenPrinter(a[0], out h, IntPtr.Zero)) { Console.Error.WriteLine("No se pudo abrir la impresora (error " + Marshal.GetLastWin32Error() + ")"); return 3; }
    try {
      if (!StartDocPrinter(h, 1, new DI { n = a.Length > 2 ? a[2] : "MasterHotel", t = "RAW" })) { Console.Error.WriteLine("StartDoc error " + Marshal.GetLastWin32Error()); return 4; }
      StartPagePrinter(h); int w; bool ok = WritePrinter(h, datos, datos.Length, out w); EndPagePrinter(h); EndDocPrinter(h);
      if (!ok) { Console.Error.WriteLine("WritePrinter error " + Marshal.GetLastWin32Error()); return 5; }
      Console.Write(w); return 0;
    } finally { ClosePrinter(h); }
  }
}`;
let _rawExe = null;
// El ayudante se compila UNA vez con el compilador C# que trae Windows (.NET Framework 4, presente en Windows 10/11)
// y queda en la carpeta de datos de la app: imprimir después tarda milisegundos, no segundos.
function ayudanteRaw() {
    if (_rawExe && fs.existsSync(_rawExe)) return _rawExe;
    const dir = app.getPath('userData');
    const exe = path.join(dir, 'mh_rawprint_v1.exe');
    if (fs.existsSync(exe)) return (_rawExe = exe);
    const win = process.env.SystemRoot || 'C:\\Windows';
    const csc = [path.join(win, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe'),
                 path.join(win, 'Microsoft.NET', 'Framework', 'v4.0.30319', 'csc.exe')].find(p => fs.existsSync(p));
    if (!csc) throw new Error('No se encontró el compilador de .NET de Windows para la impresión directa.');
    const fuente = path.join(dir, 'mh_rawprint_v1.cs');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(fuente, RAW_CS, 'utf8');
    require('child_process').execFileSync(csc, ['/nologo', '/target:exe', '/optimize', `/out:${exe}`, fuente], { windowsHide: true, timeout: 60000 });
    return (_rawExe = exe);
}

ipcMain.handle('mh:version', () => app.getVersion());
ipcMain.handle('mh:impresoras', async (e) => {
    const lista = await e.sender.getPrintersAsync();
    return lista.map(p => ({ nombre: p.name, descripcion: p.description || p.displayName || '', predeterminada: !!p.isDefault }));
});

ipcMain.handle('mh:imprimir-raw', async (e, impresora, base64, documento) => {
    if (!impresora || typeof impresora !== 'string') throw new Error('Falta la impresora.');
    const datos = Buffer.from(String(base64 || ''), 'base64');
    if (!datos.length) throw new Error('No hay nada que imprimir.');
    if (datos.length > 8 * 1024 * 1024) throw new Error('El trabajo de impresión es demasiado grande.');
    const tmp = path.join(require('os').tmpdir(), `mh_imp_${process.pid}_${Date.now()}.bin`);
    fs.writeFileSync(tmp, datos);
    try {
        const cp = require('child_process');
        if (process.platform === 'win32') {
            const exe = ayudanteRaw();
            await new Promise((resolve, reject) => cp.execFile(exe, [impresora, tmp, String(documento || 'MasterHotel').slice(0, 60)],
                { windowsHide: true, timeout: 30000 }, (err, stdout, stderr) =>
                    err ? reject(new Error((stderr || err.message).toString().trim())) : resolve(stdout)));
        } else {
            await new Promise((resolve, reject) => cp.execFile('lp', ['-d', impresora, '-o', 'raw', tmp], { timeout: 30000 },
                (err, stdout, stderr) => err ? reject(new Error((stderr || err.message).toString().trim())) : resolve(stdout)));
        }
        return { ok: true, bytes: datos.length };
    } finally {
        try { fs.unlinkSync(tmp); } catch (_) {}
    }
});

app.whenReady().then(() => {
    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});