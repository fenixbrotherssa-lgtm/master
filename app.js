const fs = require('fs');
const path = require('path');
const api = require('./modules/api');
require('./modules/telefonoWA');  // validación en vivo del WhatsApp del huésped (cualquier país, 2.4.0)
require('./modules/metodosPago'); // llena los <select data-metodos-pago> con los métodos de la sede
const Permisos = require('./modules/permisos'); // permisos por módulo del usuario (roles)
const AvisoPersonal = require('./modules/avisoPersonal'); // aviso del administrador al personal (= on-premise 2.4.1)
const { io } = require('socket.io-client');
// SaaS: sesión del hotel, archivos por hotel, licencia, versión, panel de soporte (window.SaaS)
require('./modules/saas');

const App = {
    user: JSON.parse(localStorage.getItem('user')) || null,
    sedes: [],
    _sedeNombre: '',

    // Nombre comercial de la sede activa (para mensajes de voz de recepción, etc.)
    sedeNombre() { return this._sedeNombre || ''; },
    async cargarSedeNombre() {
        try {
            const sid = localStorage.getItem('currentSedeId') || (this.user ? this.user.SedeID : null);
            if (!sid) return;
            if (!this.sedes || !this.sedes.length) {
                const res = await api.get('/admin/sedes');
                this.sedes = (res && res.data) ? res.data : [];
            }
            const s = this.sedes.find(x => String(x.SedeID) === String(sid));
            if (s && s.NombreComercial) this._sedeNombre = s.NombreComercial;
        } catch (e) { /* silencioso */ }
    },

    async init() {
        console.log("SystemCore: Iniciando...");
        // Versión mínima exigida por el servidor (bloquea si ya no es compatible)
        if (window.SaaS && !(await SaaS.revisarVersion())) return;
        // Sesión de una versión anterior sin datos del hotel: volver a iniciar sesión
        if (this.user && window.SaaS && !SaaS.hotel()) { this.clearSession(); return; }
        if (!this.user) {
            this.renderView('login', 'app-root');
        } else {
            if (this.isSuperAdmin()) {
                await this.fetchSedes();
            }
            this.conectarSocket();
            this.renderShell();
        }
    },

    conectarSocket() {
        const baseUrl = (window.AppConfig && window.AppConfig.apiUrl)
            ? window.AppConfig.apiUrl.replace('/api', '')
            : 'http://localhost:4000';
        const sedeId = localStorage.getItem('currentSedeId') || (this.user ? this.user.SedeID : '');

        // SaaS: el servidor solo acepta sockets autenticados y decide la sala (t<hotel>:sede_<id>).
        // auth como función: cada reconexión usa el token vigente (se renueva cada hora).
        window.socket = io(baseUrl, {
            auth: (cb) => cb({ token: localStorage.getItem('token'), sedeId }),
            transports: ['websocket'],
            reconnectionDelay: 3000,
            reconnectionAttempts: Infinity
        });

        window.socket.on('connect', () => {
            console.log('🔌 Socket conectado al servidor');
            const ind = document.getElementById('socket-status-indicator');
            if (ind) { ind.style.background = '#27ae60'; ind.title = 'Conectado'; }
        });

        window.socket.on('disconnect', (reason) => {
            console.warn('🔌 Socket desconectado:', reason);
            if (window.Alertas) Alertas.beep('error');
            const ind = document.getElementById('socket-status-indicator');
            if (ind) { ind.style.background = '#e74c3c'; ind.title = 'Sin conexión con servidor'; }
            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    title: 'Sin conexión con el servidor',
                    text: 'Reconectando automáticamente...',
                    icon: 'warning', timer: 4000, timerProgressBar: true,
                    position: 'top-end', toast: true, showConfirmButton: false
                });
            }
        });

        window.socket.on('reconnect', (attempt) => {
            console.log(`🔌 Socket reconectado (intento ${attempt})`);
            if (window.Alertas) Alertas.beep('exito');
            const ind = document.getElementById('socket-status-indicator');
            if (ind) { ind.style.background = '#27ae60'; ind.title = 'Conectado'; }
            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    title: 'Conexión restaurada',
                    icon: 'success', timer: 3000, timerProgressBar: true,
                    position: 'top-end', toast: true, showConfirmButton: false
                });
            }
            // Refrescar datos del módulo activo para recuperar cambios perdidos
            if (window.RestauranteModule && typeof window.RestauranteModule.cargarMesas === 'function') {
                window.RestauranteModule.cargarMesas();
                window.RestauranteModule.actualizarBadgeCocina();
            }
            if (window.HabitacionesModule && typeof window.HabitacionesModule.cargarHabitaciones === 'function') {
                window.HabitacionesModule.cargarHabitaciones();
            }
        });

        // Buffer global persistente para pedidos Room Service (POS ALIMENTO).
        // Se registra aquí para no perderse eventos al cambiar de módulo.
        if (!window._pedidosPosDesktop) window._pedidosPosDesktop = [];
        if (!window._pedidosPosDesktopEntregados) window._pedidosPosDesktopEntregados = [];

        window.socket.on('nueva_reserva', (data) => {
            const origenLabels = { WEB:'🌐 Web', TELEFONO:'📞 Teléfono', WHATSAPP:'💬 WhatsApp',
                BOOKING:'🏨 Booking', EXPEDIA:'✈️ Expedia', AIRBNB:'🏠 Airbnb', DIRECTO:'🚶 Directo' };
            const origenLabel = origenLabels[data.origen] || data.origen || '📋';
            const esPendiente = data.estado === 'PENDIENTE';

            if (window.Alertas) {
                if (esPendiente) {
                    Alertas.notificar('alerta', `Reserva pendiente de confirmar. ${data.nombre || ''}`);
                } else {
                    Alertas.notificar('reserva', `Nueva reserva${data.nombre ? ' de ' + data.nombre : ''}${data.llegada ? ', llegada ' + data.llegada : ''}`);
                }
            }

            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    title: esPendiente ? '📅 Reserva pendiente de confirmar' : `📅 Nueva reserva recibida`,
                    html: `<b>${data.nombre}</b><br><span style="font-size:.85rem;color:#718096">${origenLabel} · ${data.tipo || ''}<br>Llegada: ${data.llegada || ''}</span>`,
                    icon: esPendiente ? 'warning' : 'info',
                    timer: 8000, timerProgressBar: true,
                    position: 'top-end', toast: true, showConfirmButton: false
                });
            }

            if (window.ReservasModule && typeof window.ReservasModule.cargarReservas === 'function') {
                window.ReservasModule.cargarReservas();
            }

            const alertsList = document.getElementById('dash-alerts-list');
            if (alertsList) {
                const spinner = alertsList.querySelector('.fa-spin');
                if (spinner) spinner.closest('div').remove();
                const item = document.createElement('div');
                item.className = `alert-item ${esPendiente ? 'warning' : 'info'}`;
                item.style.cursor = 'pointer';
                item.onclick = () => App.renderView('reservas', 'viewport');
                item.innerHTML = `<i class="fas fa-calendar-check" style="color:${esPendiente ? '#f39c12' : '#3498db'};font-size:1.2rem"></i>
                    <div><strong>${data.nombre}</strong>
                    <div style="font-size:.7rem;color:#718096">${origenLabel} · ${data.tipo || ''} · Llegada ${data.llegada || ''} · <code>${data.codigo}</code></div></div>`;
                alertsList.prepend(item);
            }
        });

        window.socket.on('comprobante_reserva_recibido', (data) => {
            if (window.Alertas) Alertas.notificar('whatsapp', 'Comprobante de pago recibido por WhatsApp');
            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    title: '🧾 Comprobante de pago recibido por WhatsApp',
                    icon: 'info',
                    timer: 8000, timerProgressBar: true,
                    position: 'top-end', toast: true, showConfirmButton: false
                });
            }
            if (window.ReservasModule && typeof window.ReservasModule.cargarReservas === 'function') {
                window.ReservasModule.cargarReservas();
            }
        });

        window.socket.on('whatsapp_atencion_solicitada', (data) => {
            if (window.Alertas) Alertas.notificar('whatsapp', 'Un huésped pide hablar con recepción');
            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    title: '💬 Huésped pide hablar con recepción',
                    html: `<b>${data.nombre || data.telefono}</b><br><span style="font-size:.85rem;color:#718096">${data.mensaje ? `"${data.mensaje}"` : 'Responde directamente en el WhatsApp del hotel.'}</span>`,
                    icon: 'warning',
                    timer: 12000, timerProgressBar: true,
                    position: 'top-end', toast: true, showConfirmButton: false
                });
            }

            const alertsList = document.getElementById('dash-alerts-list');
            if (alertsList) {
                const spinner = alertsList.querySelector('.fa-spin');
                if (spinner) spinner.closest('div').remove();
                const item = document.createElement('div');
                item.className = 'alert-item warning';
                item.innerHTML = `<i class="fab fa-whatsapp" style="color:#25D366;font-size:1.2rem"></i>
                    <div><strong>${data.nombre || data.telefono}</strong>
                    <div style="font-size:.7rem;color:#718096">Pidió hablar con un recepcionista · ${data.telefono || ''}</div></div>`;
                alertsList.prepend(item);
            }
        });

        window.socket.on('cocina:pedido_pos', (data) => {
            window._pedidosPosDesktop.push(data);
            if (window.Alertas) Alertas.notificar('cocina', `Nuevo pedido de room service${data.nombreProducto ? ': ' + data.nombreProducto : ''}`);
            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    title: `🔔 ${data.origen} — ROOM SERVICE`,
                    html: `<b>${data.nombreProducto}</b> &nbsp;x${data.cantidad}`,
                    icon: 'info', timer: 6000, timerProgressBar: true,
                    position: 'top-end', toast: true, showConfirmButton: false
                });
            }
            if (window.RestauranteModule && typeof window.RestauranteModule.renderPosDesktop === 'function') {
                window.RestauranteModule._pedidosPos = window._pedidosPosDesktop;
                window.RestauranteModule._pedidosPosEntregados = window._pedidosPosDesktopEntregados;
                const panel = document.getElementById('panel-cocina-desktop');
                if (panel && !panel.classList.contains('hidden')) {
                    window.RestauranteModule.renderPosDesktop();
                }
            }
        });
    },

    isSuperAdmin() {
        return this.user && parseInt(this.user.RolID) === 1;
    },

    async fetchSedes() {
        try {
            const res = await api.get('/admin/sedes');
            this.sedes = res.data;
        } catch (err) {
            console.error("Error cargando sedes para selector:", err);
        }
    },

    renderSedeSelector(containerId, callback) {
        const container = document.getElementById(containerId);
        
        // Si el contenedor no existe aún, reintentar en 50ms (Soluciona el lag del DOM)
        if (!container) {
            setTimeout(() => this.renderSedeSelector(containerId, callback), 50);
            return;
        }

        if (!this.isSuperAdmin() || this.sedes.length === 0) return;

        const currentSede = localStorage.getItem('currentSedeId') || (this.user ? this.user.SedeID : null);

        container.innerHTML = `
            <div style="display:flex; flex-direction:column; min-width:200px;">
                <label style="font-size: 0.6rem; font-weight: 900; color: #718096; margin-left: 10px; margin-bottom: 5px; text-transform: uppercase;">Sede Operativa (Admin)</label>
                <select id="globalSedeSelector" class="input-neo" style="margin-bottom:0; height:45px; font-size:0.8rem;">
                    ${this.sedes.map(s => `
                        <option value="${s.SedeID}" ${s.SedeID == currentSede ? 'selected' : ''}>
                            ${s.NombreComercial.toUpperCase()}
                        </option>
                    `).join('')}
                </select>
            </div>
        `;

        const selector = document.getElementById('globalSedeSelector');
        selector.onchange = (e) => {
            const newSedeId = e.target.value;
            localStorage.setItem('currentSedeId', newSedeId);
            this.cargarSedeNombre();
            AvisoPersonal.mostrar();
            if (callback) callback(newSedeId);
        };
    },

    renderShell() {
        // ACTUALIZAR ESTADO DEL USUARIO DESDE STORAGE
        this.user = JSON.parse(localStorage.getItem('user'));

        // Solo crear socket si no existe — Socket.io maneja la reconexión internamente
        if (!window.socket) {
            this.conectarSocket();
        }

        // Una sola cabecera: la barra del sistema (con su versión) reemplaza la franja del login
        const cabeceraLogin = document.getElementById('main-header');
        if (cabeceraLogin) cabeceraLogin.remove();

        document.getElementById('app-root').innerHTML = `
            <div class="app-wrapper" style="display:flex; height:100vh; background:#e0e0e4; font-family: 'Segoe UI', sans-serif; overflow:hidden;">
                <main style="flex:1; display:flex; flex-direction:column; overflow:hidden;">
                    <header class="topbar" style="height:75px; background:#e0e0e4; border-bottom:1px solid rgba(0,0,0,0.05); display:flex; align-items:center; justify-content:space-between; padding:0 35px; box-shadow: 0 4px 15px rgba(0,0,0,0.02); z-index:10;">
                        <div style="display:flex; align-items:center; gap:15px;">
                            <h2 style="color:#2c3e50; letter-spacing:3px; font-size:1.2rem; margin:0; font-weight:900;">
                                MASTERHOTEL <span style="color:#007bff; font-weight:300;">| CORE</span>
                                <small id="mh-version-top" class="notranslate" style="color:#718096; font-size:0.65rem; font-weight:700; letter-spacing:1px; margin-left:6px;">${window.AppConfig && AppConfig.version ? 'v' + AppConfig.version : ''}</small>
                            </h2>
                        </div>
                        <div style="display:flex; align-items:center; gap:25px;">
                            <div style="text-align:right;">
                                <p style="color:#2c3e50; font-size:0.9rem; margin:0; font-weight:800; letter-spacing:1px;">
                                    ${this.user && this.user.NombreFull ? this.user.NombreFull.toUpperCase() : 'USUARIO'}
                                </p>
                                <small style="color:#27ae60; font-size:0.7rem; font-weight:bold; text-transform:uppercase;">
                                    ${this.user && this.user.Soporte ? '<span style="color:#c0392b">SOPORTE CASRODSOFT</span>' : (this.isSuperAdmin() ? 'ADMINISTRADOR GENERAL' : 'COLABORADOR')}${window.SaaS && SaaS.hotel() ? ' · ' + SaaS.hotel().nombre : ''}
                                </small>
                            </div>
                            <div style="display:flex; align-items:center; gap:6px;" title="Estado de conexión con el servidor">
                                <span id="socket-status-indicator" style="width:10px; height:10px; border-radius:50%; background:#27ae60; display:inline-block; box-shadow:0 0 6px rgba(39,174,96,0.6); transition:background 0.3s;"></span>
                                <span style="font-size:0.65rem; color:#718096; font-weight:700;">SERVIDOR</span>
                            </div>
                            ${this.isSuperAdmin() ? `<button type="button" onclick="window.AvisoPersonal && AvisoPersonal.editar()" title="Aviso al personal (cuadro de diálogo al entrar)"
                                style="background:#e0e0e4; color:#c5a059; border:none; padding:10px 14px; border-radius:15px; cursor:pointer; font-size:1rem; box-shadow: 4px 4px 8px #bebebe, -4px -4px 8px #ffffff;">
                                <i class="fas fa-bullhorn"></i>
                            </button>` : ''}
                            ${window.Idioma ? Idioma.botonHTML('background:#e0e0e4; color:#007bff; border:none; padding:10px 14px; border-radius:15px; cursor:pointer; font-size:.8rem; font-weight:800; box-shadow: 4px 4px 8px #bebebe, -4px -4px 8px #ffffff;') : ''}
                            <button id="btn-alertas-toggle" type="button" onclick="window.Alertas && Alertas.toggle()" title="Alertas sonoras / voz"
                                style="background:#e0e0e4; color:#27ae60; border:none; padding:10px 14px; border-radius:15px; cursor:pointer; font-size:1rem; box-shadow: 4px 4px 8px #bebebe, -4px -4px 8px #ffffff;">
                                <i class="fas fa-volume-high"></i>
                            </button>
                            <button onclick="App.logout()"
                                style="background:#e0e0e4; color:#e74c3c; border:none; padding:10px 20px; border-radius:15px; cursor:pointer; font-size:0.75rem; font-weight:900; box-shadow: 4px 4px 8px #bebebe, -4px -4px 8px #ffffff;">
                                <i class="fas fa-power-off"></i> SALIR
                            </button>
                        </div>
                    </header>
                    <div id="viewport" style="flex:1; overflow-y:auto; background:#e0e0e4; position:relative;"></div>
                </main>
            </div>
        `;
        if (window.Alertas) Alertas.refrescarBoton();
        this.cargarSedeNombre();
        this.renderView('dashboard', 'viewport');
        // Aviso del administrador: al entrar y en vivo si lo cambian
        AvisoPersonal.escuchar();
        setTimeout(() => AvisoPersonal.mostrar(), 1200);
        if (window.SaaS) {
            SaaS.revisarLicencia();
            clearInterval(this._timerLicencia);
            this._timerLicencia = setInterval(() => SaaS.revisarLicencia(), 6 * 60 * 60 * 1000);
        }
    },

    renderView(viewName, targetId) {
        // Permisos por módulo: una pantalla sin permiso no se abre (el servidor también la niega)
        if (targetId === 'viewport' && (window.Permisos || Permisos).vistaBloqueada(viewName)) {
            if (window.Swal) Swal.fire('Sin permiso', 'Tu usuario no tiene acceso a esta sección. Pídeselo al administrador.', 'info');
            return;
        }
        try {
            const viewPath = path.join(__dirname, 'views', `${viewName}.html`);
            if (!fs.existsSync(viewPath)) throw new Error(`HTML no encontrado: ${viewPath}`);

            const html = fs.readFileSync(viewPath, 'utf8').replace(/^\uFEFF/, '');
            const target = document.getElementById(targetId);
            
            if (target) {
                target.innerHTML = html;
                // SaaS: elementos de módulos que el hotel no contrató (data-modulo="cerraduras")
                if (window.SaaS) target.querySelectorAll('[data-modulo]').forEach(el => { if (!SaaS.modulo(el.dataset.modulo)) el.remove(); });
                // Delay para procesamiento del DOM
                setTimeout(() => this.loadModuleLogic(viewName), 10);
            }
        } catch (err) {
            console.error("Error en Navegación:", err.message);
        }
    },

    loadModuleLogic(name) {
        const modulePath = path.join(__dirname, 'modules', `${name}.js`);

        // Limpiar listeners del módulo anterior para evitar acumulación
        if (window.socket) {
            window.socket.off('habitacion:cambio');
            window.socket.off('mesa:cambio');
            window.socket.off('parqueadero:cambio');
            window.socket.off('producto:stock');
            window.socket.off('cocina:item_listo');
            window.socket.off('cocina:pedido_nuevo');
            window.socket.off('cocina:estado_cambio');
            window.socket.off('cerradura:evento');
            window.socket.off('cerradura:controlador');
            window.socket.off('cerradura:agente');
        }

        try {
            if (!fs.existsSync(modulePath)) return;

            // Limpia TODO el caché de modules/ (no solo el de la vista actual) — muchos
            // módulos de vista (facturacion.js, etc.) hacen require() de sub-módulos
            // propios (notascredito.js, retenciones.js, ...) que si no, quedan atascados
            // con código viejo aunque se renavegue a la vista contenedora.
            const modulesDir = path.join(__dirname, 'modules') + path.sep;
            Object.keys(require.cache).forEach(cachedPath => {
                if (cachedPath.startsWith(modulesDir)) delete require.cache[cachedPath];
            });

            const Module = require(modulePath);

            if (name === 'usuarios' || name === 'admin') {
                window.UsuariosModule = Module;
            } else {
                const globalName = name.charAt(0).toUpperCase() + name.slice(1) + 'Module';
                window[globalName] = Module;
            }

            if (Module && Module.init) {
                Module.init();
            }
        } catch (e) {
            console.error(`❌ CRÍTICO en módulo [${name}]:`, e);
        }
    },

    logout() {
        if(typeof Swal !== 'undefined') {
            Swal.fire({
                title: '¿SALIR DEL SISTEMA?',
                icon: 'warning',
                showCancelButton: true,
                confirmButtonText: 'SÍ, SALIR',
                cancelButtonText: 'CANCELAR',
                background: '#e0e0e4',
                color: '#2c3e50'
            }).then((result) => { if (result.isConfirmed) this.clearSession(); });
        } else {
            if(confirm("¿Cerrar sesión?")) this.clearSession();
        }
    },

    clearSession() {
        // Se conserva solo el código del hotel (para no tener que escribirlo cada vez)
        const codigo = localStorage.getItem('codigoHotel');
        localStorage.clear();
        if (codigo) localStorage.setItem('codigoHotel', codigo);
        window.location.reload();
    }
};

App.init();
window.App = App;