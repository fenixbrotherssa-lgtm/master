// api.js - Cliente de Red Local | MasterHotel SystemCore
// Priorizamos el objeto global axios (cargado localmente en index.html)
const axiosInstance = window.axios || require('axios');

/**
 * FUENTE �NICA DE VERDAD PARA EL ENDPOINT
 * -----------------------------------------------------------------------------
 * NO volvemos a hacer require('../config'). Al empaquetar (electron-packager),
 * ese config.js queda CONGELADO dentro del paquete y nunca refleja los cambios
 * que el cliente hace en el config.js EXTERNO de la carpeta /resources.
 *
 * main.js ya lee el config.js externo (resources/config.js), resuelve la URL
 * y la inyecta v�a --api-url. index.html la expone en window.AppConfig.apiUrl.
 * Por eso aqu� leemos SIEMPRE esa URL ya resuelta: as� editar la IP/dominio en
 * resources/config.js y reiniciar la app S� cambia a d�nde se conecta, tanto
 * con el t�nel arriba como ca�do (modo local).
 */
function resolverBaseURL() {
    if (window.AppConfig && window.AppConfig.apiUrl) {
        return window.AppConfig.apiUrl;
    }
    // Respaldos por si api.js se cargara fuera del flujo normal de arranque
    if (window.axios && window.axios.defaults && window.axios.defaults.baseURL) {
        return window.axios.defaults.baseURL;
    }
    return 'http://localhost:4000/api';
}

/**
 * Configuraci�n de instancia Axios para el entorno local de Ecuador.
 * Se elimina la dependencia de CDNs externas para garantizar funcionamiento Offline.
 */
const api = axiosInstance.create({
    baseURL: resolverBaseURL(),
    timeout: 10000,
    headers: {
        'Content-Type': 'application/json'
    }
});

/**
 * INTERCEPTOR DE PETICIONES
 * - Reafirma el baseURL en CADA petici�n tom�ndolo de window.AppConfig, por si
 *   la configuraci�n resolvi� tarde o cambi� en tiempo de ejecuci�n.
 * - Inyecta el JWT almacenado en el localStorage del cliente Electron.
 */
api.interceptors.request.use(config => {
    config.baseURL = resolverBaseURL();

    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
}, error => {
    return Promise.reject(error);
});

/**
 * INTERCEPTOR DE RESPUESTAS
 * En 401: intenta renovar el access token con el refresh token antes de hacer logout.
 * Solo cierra sesión si el refresh también está expirado o no existe.
 */
// Al vencer la sesion se borra SOLO la sesion (antes localStorage.clear() tambien borraba la IP del
// servidor de la app movil, el formato de impresion y otras preferencias del equipo).
const CLAVES_SESION = ['token', 'refreshToken', 'user', 'permisos', 'currentSedeId', 'hotel'];
function cerrarSesionLocal() {
    CLAVES_SESION.forEach(k => { try { localStorage.removeItem(k); } catch (e) { /* nada */ } });
}

let _refreshing = false;
let _refreshQueue = [];

function procesarColaRefresh(nuevoToken, error) {
    _refreshQueue.forEach(cb => cb(nuevoToken, error));
    _refreshQueue = [];
}

api.interceptors.response.use(
    response => response,
    async error => {
        const config = error.config;
        const isLoginRequest   = config?.url?.includes('/auth/login');
        const isRefreshRequest = config?.url?.includes('/auth/refresh');

        if (error.response?.status === 401 && !isLoginRequest && !isRefreshRequest) {
            const refreshToken = localStorage.getItem('refreshToken');

            if (!refreshToken) {
                cerrarSesionLocal();
                window.location.reload();
                return Promise.reject(error);
            }

            // Si ya hay un refresh en curso, encolar esta petición para reintentarla después
            if (_refreshing) {
                return new Promise((resolve, reject) => {
                    _refreshQueue.push((nuevoToken, err) => {
                        if (err) return reject(err);
                        config.headers.Authorization = `Bearer ${nuevoToken}`;
                        resolve(api.request(config));
                    });
                });
            }

            _refreshing = true;
            try {
                const res = await axiosInstance.post(
                    resolverBaseURL().replace('/api', '') + '/api/auth/refresh',
                    { refreshToken }
                );
                const nuevoToken = res.data.token;
                localStorage.setItem('token', nuevoToken);
                if (res.data.hotel && window.SaaS) window.SaaS.guardarHotel(res.data.hotel);
                config.headers.Authorization = `Bearer ${nuevoToken}`;
                procesarColaRefresh(nuevoToken, null);
                return api.request(config);
            } catch (refreshErr) {
                procesarColaRefresh(null, refreshErr);
                cerrarSesionLocal();
                window.location.reload();
                return Promise.reject(refreshErr);
            } finally {
                _refreshing = false;
            }
        }

        // SaaS: licencia vencida/suspendida durante la sesión → se cierra la sesión una vez
        // y el login explica qué pasó (el administrador puede renovar desde ahí).
        const esLicencia = config?.url?.includes('/licencia');
        if (error.response?.status === 402 && error.response.data?.codigo === 'licencia_vencida' && !isLoginRequest && !esLicencia) {
            if (!window.__avisoLicencia) {
                window.__avisoLicencia = true;
                const msg = error.response.data.message || 'La licencia del hotel no está vigente.';
                const salir = () => {
                    ['token', 'refreshToken', 'user', 'hotel', 'currentSedeId'].forEach(k => localStorage.removeItem(k));
                    window.location.reload();
                };
                if (typeof Swal !== 'undefined') {
                    Swal.fire({ icon: 'warning', title: 'Licencia no vigente', text: msg, allowOutsideClick: false, confirmButtonText: 'ENTENDIDO' }).then(salir);
                } else salir();
            }
            return Promise.reject(error);
        }

        if (!error.response) {
            console.error("Fallo de red: El servidor no responde.");
        }

        return Promise.reject(error);
    }
);

module.exports = api;