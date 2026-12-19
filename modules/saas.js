// ============================================================================
//  saas.js — piezas propias de la versión SaaS en el cliente (window.SaaS)
//   - Sesión del hotel: código, nombre, módulos contratados, licencia, carpeta de archivos
//   - urlArchivo(): URL de un archivo del hotel (/uploads/<clave del hotel>/...)
//   - Aviso de licencia por vencer / en gracia (banner en la barra superior)
//   - Pantalla de licencia vencida (el admin paga sin entrar al sistema)
//   - Versión mínima de la app (bloquea si el servidor ya no es compatible)
//   - Panel de soporte CasRodsoft: Ctrl + Alt + S
// ============================================================================
(function () {
    const SaaS = {
        // ── Sesión del hotel ────────────────────────────────────────────────
        hotel() {
            try { return JSON.parse(localStorage.getItem('hotel')) || null; } catch (_) { return null; }
        },
        guardarHotel(h) {
            if (h) localStorage.setItem('hotel', JSON.stringify(h));
        },
        modulo(nombre) {
            const h = this.hotel();
            return !!(h && h.modulos && h.modulos[nombre]);
        },
        servidor() {
            const api = (window.AppConfig && window.AppConfig.apiUrl) || 'http://localhost:4000/api';
            return api.replace(/\/api\/?$/, '');
        },

        // Acepta 'vouchers/x.jpg', '/uploads/vouchers/x.jpg', 'uploads/...' o una URL completa
        urlArchivo(ruta) {
            if (!ruta) return '';
            const r = String(ruta);
            if (/^(https?:|data:|blob:)/i.test(r)) return r;
            const h = this.hotel();
            const rel = r.replace(/\\/g, '/').replace(/^\/?uploads\//i, '').replace(/^\/+/, '');
            if (!h || !h.archivos) return `${this.servidor()}/uploads/${rel}`;
            return `${this.servidor()}${h.archivos}/${rel}`;
        },

        // ── Aviso de licencia (banner) ──────────────────────────────────────
        async revisarLicencia() {
            const api = require('./api');
            try {
                const { data } = await api.get('/licencia/estado');
                this._pintarBanner(data);
                return data;
            } catch (_) { return null; }
        },

        _pintarBanner(d) {
            const viejo = document.getElementById('saas-banner-licencia');
            if (viejo) viejo.remove();
            if (!d || !d.avisar) return;
            const vencida = d.vencida;
            const texto = vencida
                ? `⛔ La licencia venció. El sistema se bloqueará en ${d.diasGraciaRestantes} día(s) si no se renueva.`
                : `⏰ La licencia de MasterHotel vence ${d.dias <= 0 ? 'hoy' : `en ${d.dias} día(s)`}.`;
            const b = document.createElement('div');
            b.id = 'saas-banner-licencia';
            b.style.cssText = `position:fixed;top:0;left:50%;transform:translateX(-50%);z-index:9999;
                background:${vencida ? '#c0392b' : '#e67e22'};color:#fff;padding:8px 18px;border-radius:0 0 12px 12px;
                font-weight:800;font-size:.8rem;display:flex;gap:14px;align-items:center;box-shadow:0 6px 18px rgba(0,0,0,.2)`;
            b.innerHTML = `<span>${texto}</span>` + (d.esAdmin
                ? `<button style="background:#fff;color:#2c3e50;border:none;border-radius:8px;padding:5px 12px;font-weight:900;cursor:pointer">RENOVAR</button>`
                : `<span style="opacity:.85">Avise al administrador del hotel.</span>`) +
                `<span title="Ocultar" style="cursor:pointer;opacity:.8">✕</span>`;
            const btn = b.querySelector('button');
            if (btn) btn.onclick = () => App.renderView('licencia', 'viewport');
            b.lastElementChild.onclick = () => b.remove();
            document.body.appendChild(b);
        },

        // ── Licencia vencida al iniciar sesión ──────────────────────────────
        // El admin recibe un token que SOLO sirve para /api/licencia: se usa para pagar.
        mostrarPantallaPago(tokenPago, info) {
            sessionStorage.setItem('tokenPago', tokenPago);
            sessionStorage.setItem('pagoInfo', JSON.stringify(info || {}));
            const root = document.getElementById('app-root');
            const fs = require('fs');
            const path = require('path');
            root.innerHTML = `<div style="height:100vh;overflow:auto;background:#e0e0e4;padding:30px">
                <div style="max-width:1000px;margin:0 auto">
                    <!-- El regreso es la flecha dorada estándar de licencia.html (aquí vuelve al ingreso) -->
                    <div id="viewport-pago"></div>
                </div></div>`;
            document.getElementById('viewport-pago').innerHTML = fs.readFileSync(path.join(__dirname, '../views/licencia.html'), 'utf8');
            delete require.cache[require.resolve('./licencia')];
            const mod = require('./licencia');
            window.LicenciaModule = mod;
            mod.init({ tokenPago, info });
        },

        salirPantallaPago() {
            sessionStorage.removeItem('tokenPago');
            sessionStorage.removeItem('pagoInfo');
            App.renderView('login', 'app-root');
        },

        // ── Versión de la app ───────────────────────────────────────────────
        versionApp() {
            try { return require('../package.json').version; } catch (_) { return '0.0.0'; }
        },
        _comparar(a, b) {
            const pa = String(a).split('.').map(n => parseInt(n) || 0), pb = String(b).split('.').map(n => parseInt(n) || 0);
            for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
                const d = (pa[i] || 0) - (pb[i] || 0);
                if (d) return d > 0 ? 1 : -1;
            }
            return 0;
        },
        async revisarVersion() {
            try {
                const axios = window.axios || require('axios');
                const { data } = await axios.get(`${this.servidor()}/api/public/version`, { timeout: 8000 });
                const e = data.escritorio || {};
                const actual = this.versionApp();
                const esMac = process.platform === 'darwin';
                const url = esMac ? (process.arch === 'arm64' ? e.url_mac_arm : e.url_mac_intel) : e.url_windows;
                if (e.minima && this._comparar(actual, e.minima) < 0) {
                    await Swal.fire({
                        icon: 'warning', title: 'Actualización obligatoria',
                        html: `Esta versión de MasterHotel (${actual}) ya no es compatible con el servidor.<br>` +
                              `Instale la versión <b>${e.actual}</b> para continuar.` +
                              (esMac ? '' : '<br><small>En Windows la actualización se descarga sola; si no, use el botón.</small>'),
                        confirmButtonText: 'DESCARGAR', allowOutsideClick: false, allowEscapeKey: false
                    });
                    if (url) require('electron').shell.openExternal(url);
                    return false;
                }
                if (esMac && e.actual && this._comparar(actual, e.actual) < 0 && url) {
                    // En Mac no hay instalación silenciosa (requiere app firmada por Apple): aviso
                    Swal.fire({
                        toast: true, position: 'bottom-end', icon: 'info', timer: 12000, showConfirmButton: true,
                        title: `Nueva versión ${e.actual} disponible`, confirmButtonText: 'Descargar'
                    }).then(r => { if (r.isConfirmed) require('electron').shell.openExternal(url); });
                }
            } catch (_) { /* sin red: no bloquea */ }
            return true;
        },

        // ── Panel de soporte (Ctrl + Alt + S) ───────────────────────────────
        abrirSoporte() {
            const fs = require('fs');
            const path = require('path');
            const root = document.getElementById('app-root');
            root.innerHTML = fs.readFileSync(path.join(__dirname, '../views/soporte.html'), 'utf8');
            delete require.cache[require.resolve('./soporte')];
            const mod = require('./soporte');
            window.SoporteModule = mod;
            mod.init();
        }
    };

    document.addEventListener('keydown', (e) => {
        if (e.ctrlKey && e.altKey && (e.key === 's' || e.key === 'S')) {
            e.preventDefault();
            SaaS.abrirSoporte();
        }
    });

    window.SaaS = SaaS;
    if (typeof module !== 'undefined') module.exports = SaaS;
})();
