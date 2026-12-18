const api = require('./api');
const AnticiposReserva = require('./anticiposReserva');   // anticipo de reserva = dinero en caja (2.2.0)
const { marcarBuscando } = require('./uiLoading');
const pt  = require('./printTicket');
const Recibos = require('./recibos');
require('./cxc');   // window.CxC: pasar el saldo del folio a cuentas por cobrar (2.5.0)   // recibos de pago, estado de cuenta, estado de habitaciones, movimiento diario (2.5.0)

const RecepcionModule = {
    habitacionesCache: [],
    habSeleccionada: null,
    cajaId: null,
    acompanantesActuales: [],

    // VARIABLES PARA EL POS (TIENDA)
    productosPOS: [],
    carritoPOS: [],

    // VARIABLE PARA EL ESTADO DE CUENTA
    folioActual: null,

    // Minibar (consumo cargado al folio)
    minibarCarrito: [],
    minibarDotacion: [],
    minibarVerTodo: false,

    // ====== RESERVAS ======
    reservasCache: [],
    filtroReservaActivo: 'hoy',

    async init() {
        console.log("🚀 Modulo Recepción: Rack Inteligente, POS, Reservas & Check-Out...");
        this.renderSedeSelector();
        await this.verificarCaja();
        await this.cargarRack();
        await this.cargarProductosPOS();
        this.setupEventListeners();
        this.setupSocket();
        window.RecepcionModule = this;

        // Recordatorio periódico de habitaciones vencidas (cada 10 min mientras se usa Recepción)
        if (window._recepcionVencidasTimer) clearInterval(window._recepcionVencidasTimer);
        window._recepcionVencidasTimer = setInterval(() => this.recordarVencidas(), 10 * 60 * 1000);
    },

    setupSocket() {
        if (!window.socket) return;
        window.socket.on('habitacion:cambio', () => {
            this.cargarRack();
        });
        window.socket.on('producto:stock', () => {
            this.cargarProductosPOS();
        });
    },

    switchTab(tab) {
        const secciones = { rack: 'section-rack', reservas: 'section-reservas', pos: 'section-pos' };
        const botones   = { rack: 'tab-rack',     reservas: 'tab-reservas',     pos: 'tab-pos' };

        Object.keys(secciones).forEach(k => {
            const sec = document.getElementById(secciones[k]);
            const btn = document.getElementById(botones[k]);
            if (sec) sec.classList.toggle('hidden', k !== tab);
            if (btn) btn.classList.toggle('active', k === tab);
        });

        if (tab === 'rack') this.cargarRack();
        else if (tab === 'pos') this.cargarProductosPOS();
        else if (tab === 'reservas') this.cargarReservas();
    },

    renderSedeSelector() { App.renderSedeSelector('sedeSelectorRecepcion', () => {
        this.cargarRack();
        this.cargarProductosPOS();
        this.cargarReservas();
    }); },

    async verificarCaja() {
        try {
            const user = JSON.parse(localStorage.getItem('user'));
            const sedeId = localStorage.getItem('currentSedeId') || user.SedeID;
            const res = await api.get(`/caja/estado/${user.UsuarioID}/${sedeId}`);
            this.cajaId = res.data.abierta ? res.data.caja.CajaID : null;
        } catch (err) {
            console.error("Error verificando caja:", err);
            this.cajaId = null; // Seguro: sin caja si el servidor falla
        }
    },

    // ==========================================
    // LÓGICA DEL RACK (CON ALERTA DE VENCIMIENTO)
    // ==========================================
    async cargarRack() {
        try {
            const sedeId = localStorage.getItem('currentSedeId') || JSON.parse(localStorage.getItem('user')).SedeID;
            const res = await api.get(`/recepcion/rack/${sedeId}`);
            this.habitacionesCache = res.data;
            this.renderRack();
            this.calcularEstadisticas();
        } catch (err) { window.Toast.fire({ icon: 'error', title: 'Error cargando Rack' }); }
    },

    renderRack() {
        const viewport = document.getElementById('rack-viewport');
        if (!viewport) return;

        const pisos = [...new Set(this.habitacionesCache.map(h => h.Piso))].sort((a,b) => a-b);
        const ahora = new Date();
        // Dormitorios (2.3.0): el servidor manda una fila por cama ocupada (para que los cargos a la habitación elijan
        // la cuenta correcta); aquí se dibuja UNA tarjeta por habitación con sus camas.
        const unidades = this.unidadesRack();
        const vencida = (f) => {
            if (!f) return false;
            const s = new Date(String(f).replace('T', ' ').replace('Z', ''));
            return !isNaN(s) && s < ahora;
        };

        viewport.innerHTML = pisos.map(piso => `
            <div class="piso-header"><i class="fas fa-layer-group"></i> Planta ${piso}</div>
            <div class="grid-habitaciones">
                ${unidades.filter(h => h.Piso === piso).map(h => {
                    if (h.EsDormitorio) return this.tarjetaDormitorio(h, vencida);
                    let statusClass = h.Estado.toLowerCase();
                    let infoHuesped = '';
                    let timer = '';

                    if (h.Estado === 'OCUPADA') {
                        infoHuesped = `<div class="huesped-name"><i class="fas fa-user"></i> ${h.Huesped}</div>`;

                        const fechaLimpia = h.FechaSalidaProgramada ? h.FechaSalidaProgramada.replace('T', ' ').replace('Z', '') : '';
                        const salida = new Date(fechaLimpia);
                        const estaVencida = salida < ahora;

                        if (estaVencida) {
                            statusClass = 'ocupada vencida';
                            timer = `<div class="timer-badge" style="background:var(--hotel-danger); animation: pulse 1.5s infinite;"><i class="fas fa-exclamation-triangle"></i> ¡VENCIDO!</div>`;
                        } else {
                            timer = `<div class="timer-badge"><i class="far fa-clock"></i> ${h.FechaSalidaFmt || '--:--'}</div>`;
                        }
                    }

                    return `
                        <div class="room-card-rack ${statusClass}" onclick="RecepcionModule.gestionarHabitacion(${h.HabitacionID})">
                            ${timer}
                            <div class="room-type">${h.Categoria}</div>
                            <div class="room-number">${h.NroHabitacion}</div>
                            <div style="font-size:0.6rem; font-weight:900; opacity:0.6;">${h.Estado}</div>
                            ${infoHuesped}
                        </div>
                    `;
                }).join('')}
            </div>
        `).join('');
    },

    // Una entrada por habitación (los dormitorios llegan con una fila por cama ocupada)
    unidadesRack() {
        const vistos = new Set();
        return this.habitacionesCache.filter(h => {
            if (!h.EsDormitorio) return true;
            if (vistos.has(h.HabitacionID)) return false;
            vistos.add(h.HabitacionID);
            return true;
        });
    },

    tarjetaDormitorio(h, vencida) {
        const camas = h.Camas || [];
        const ocupadas = camas.filter(c => c.Estado === 'OCUPADA').length;
        const libres = camas.filter(c => c.Estado === 'DISPONIBLE').length;
        const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        const color = { DISPONIBLE: '#27ae60', OCUPADA: '#c0392b', LIMPIEZA: '#3498db', MANTENIMIENTO: '#b7950b' };
        const mant = h.Estado === 'MANTENIMIENTO';
        const algunaVencida = camas.some(c => c.Estado === 'OCUPADA' && vencida(c.FechaSalidaProgramada));
        const cuadros = camas.map(c => {
            const venc = c.Estado === 'OCUPADA' && vencida(c.FechaSalidaProgramada);
            const tt = c.Estado === 'OCUPADA' ? `${c.Huesped || ''} · sale ${c.FechaSalidaFmt || ''}${venc ? ' · VENCIDO' : ''}`
                     : `${c.Estado}${c.Descripcion ? ' · ' + c.Descripcion : ''} · $${Number(c.PrecioDia || 0).toFixed(2)}/noche`;
            return `<div class="cama-rack ${venc ? 'vencida' : ''}" title="${esc(tt)}"
                         style="background:${mant ? '#cbd5e0' : (color[c.Estado] || '#a0aec0')}"
                         onclick="event.stopPropagation(); RecepcionModule.gestionarCama(${h.HabitacionID}, ${c.CamaID})">
                        <div class="cama-cod">${esc(c.Codigo)}</div>
                        <div class="cama-hues">${c.Estado === 'OCUPADA' ? esc((c.Huesped || '').split(' ')[0]) : (c.Estado === 'LIMPIEZA' ? 'limpiar' : (c.Estado === 'DISPONIBLE' ? 'libre' : 'mant.'))}</div>
                    </div>`;
        }).join('');
        const estado = mant ? 'mantenimiento' : (ocupadas ? 'ocupada' : (h.Estado || '').toLowerCase());
        return `
            <div class="room-card-rack dormitorio ${estado} ${algunaVencida ? 'vencida' : ''}" onclick="RecepcionModule.gestionarHabitacion(${h.HabitacionID})">
                <div class="timer-badge" style="background:#6b46c1;"><i class="fas fa-bed"></i> ${ocupadas}/${camas.length}</div>
                <div class="room-type">${esc(h.Categoria)} · por cama</div>
                <div class="room-number">${esc(h.NroHabitacionBase || h.NroHabitacion)}</div>
                <div style="font-size:0.6rem; font-weight:900; opacity:0.6;">${mant ? 'MANTENIMIENTO' : `${libres} CAMA(S) LIBRE(S)`}</div>
                <div class="camas-rack">${cuadros || '<div style="font-size:.65rem;color:#c05621;font-weight:800;">Sin camas: créelas en Habitaciones</div>'}</div>
            </div>`;
    },

    // Clic en una cama de un dormitorio (2.3.0)
    async gestionarCama(habitacionId, camaId) {
        const filas = this.habitacionesCache.filter(h => h.HabitacionID === habitacionId);
        const base = filas[0];
        if (!base) return;
        const c = (base.Camas || []).find(x => x.CamaID === camaId);
        if (!c) return;
        const etiqueta = `${base.NroHabitacionBase || base.NroHabitacion} · Cama ${c.Codigo}`;
        if (base.Estado === 'MANTENIMIENTO')
            return Swal.fire({ icon: 'info', title: 'HABITACIÓN EN MANTENIMIENTO', html: `La habitación <b>${base.NroHabitacionBase}</b> está en mantenimiento.`, background: 'var(--hotel-bg)' });
        if (c.Estado === 'OCUPADA') {
            const fila = filas.find(f => f.CamaID === camaId);
            if (!fila) return this.cargarRack();
            this.habSeleccionada = fila;
            return this.abrirFolioCheckout(fila);
        }
        if (c.Estado === 'DISPONIBLE') {
            const hab = { ...base, Estado: 'DISPONIBLE', CamaID: c.CamaID, CamaCodigo: c.Codigo, NroHabitacion: etiqueta,
                          PrecioDia: Number(c.PrecioDia || base.PrecioDia || 0), PrecioPeriodo: Number(c.PrecioPeriodo || base.PrecioPeriodo || 0),
                          RecepcionID: null, Huesped: null };
            this.habSeleccionada = hab;
            return this.validarRiesgoSobreventa(hab);
        }
        if (c.Estado === 'LIMPIEZA') {
            const puede = !window.Permisos || window.Permisos.puede('habitaciones', 2);
            const r = await Swal.fire({
                icon: 'info', title: `CAMA ${c.Codigo} EN LIMPIEZA`,
                html: `Habitación <b>${base.NroHabitacionBase}</b>. ${puede ? '¿Ya está lista para el siguiente huésped?' : 'Housekeeping debe marcarla lista.'}`,
                showCancelButton: puede, confirmButtonText: puede ? 'MARCAR LISTA (DISPONIBLE)' : 'ENTENDIDO', cancelButtonText: 'CANCELAR',
                confirmButtonColor: 'var(--hotel-blue)', background: 'var(--hotel-bg)'
            });
            if (r.isConfirmed && puede) {
                try {
                    await api.post(`/habitaciones/camas/${c.CamaID}/estado`, { Estado: 'DISPONIBLE' });
                    window.Toast.fire({ icon: 'success', title: `Cama ${c.Codigo} disponible` });
                    this.cargarRack();
                } catch (e) { Swal.fire({ icon: 'error', title: 'ERROR', text: e.response?.data?.error || 'No se pudo cambiar el estado' }); }
            }
            return;
        }
        Swal.fire({ icon: 'info', title: `CAMA ${c.Codigo} EN MANTENIMIENTO`, text: 'Cámbiela desde el módulo de Habitaciones.', background: 'var(--hotel-bg)' });
    },

    calcularEstadisticas() {
        // Por habitación (un dormitorio cuenta una vez: ocupado si tiene al menos una cama ocupada)
        const unidades = this.unidadesRack();
        const total = unidades.length;
        const ocupadas = unidades.filter(h => h.Estado === 'OCUPADA').length;
        const pct = total > 0 ? Math.round((ocupadas / total) * 100) : 0;
        document.getElementById('pct-ocupacion').textContent = `${pct}%`;
        setTimeout(() => this.recordarVencidas(), 1000);
    },

    // Recuerda por voz al recepcionista las habitaciones vencidas (salida ya pasada
    // y aún OCUPADAS) para que revise y procese el check-out. Con anti-repetición.
    recordarVencidas() {
        if (!window.Alertas) return;
        // Solo mientras Recepción está en pantalla (evita que el intervalo huérfano siga sonando)
        if (!document.getElementById('rack-viewport')) return;
        const ahora = new Date();
        const vencidas = (this.habitacionesCache || []).filter(h => {
            if (h.Estado !== 'OCUPADA' || !h.FechaSalidaProgramada) return false;
            const s = new Date(String(h.FechaSalidaProgramada).replace('T', ' ').replace('Z', ''));
            return !isNaN(s) && s < ahora;
        }).map(h => h.NroHabitacion);

        if (vencidas.length === 0) { this._avisoVencidasKey = ''; return; }

        const key = vencidas.slice().sort().join(',');
        const ahoraMs = Date.now();
        // No repetir el mismo aviso salvo que pasen 15 min o cambie el conjunto
        if (key === this._avisoVencidasKey && (ahoraMs - (this._avisoVencidasTs || 0)) < 15 * 60 * 1000) return;
        this._avisoVencidasKey = key;
        this._avisoVencidasTs = ahoraMs;

        const plural = vencidas.length > 1;
        const lista = vencidas.length <= 4 ? vencidas.join(', ') : vencidas.slice(0, 4).join(', ') + ' y más';
        window.Alertas.notificar('alerta',
            `Recepción: ${vencidas.length} habitación${plural ? 'es' : ''} vencida${plural ? 's' : ''}: ${lista}. ` +
            `Por favor revise y procese el check-out.`);
    },

    gestionarHabitacion(id) {
        const hab = this.habitacionesCache.find(h => h.HabitacionID === id);
        if (hab && hab.EsDormitorio) {
            // Dormitorio: se trabaja cama por cama (los cuadros de la tarjeta)
            if (hab.Estado === 'MANTENIMIENTO') return this.gestionarCama(id, ((hab.Camas || [])[0] || {}).CamaID);
            if (!(hab.Camas || []).length) return Swal.fire({ icon: 'info', title: 'DORMITORIO SIN CAMAS',
                html: `La habitación <b>${hab.NroHabitacionBase}</b> se vende por cama, pero todavía no tiene camas. Créelas en <b>Habitaciones</b>.`, background: 'var(--hotel-bg)' });
            return window.Toast.fire({ icon: 'info', title: 'Toque una cama: verde = libre, roja = ocupada, azul = limpieza' });
        }
        this.habSeleccionada = hab;

        if (hab.Estado === 'DISPONIBLE') {
            // 🛡️ INTERCEPCIÓN INTELIGENTE: Validamos antes de dejarlo vender el cuarto
            this.validarRiesgoSobreventa(hab);
        } else if (hab.Estado === 'OCUPADA') {
            this.abrirFolioCheckout(hab);
        } else if (hab.Estado === 'LIMPIEZA') {
            // Igual que MANTENIMIENTO: no se puede asignar hasta cambiar el estado en Habitaciones
            Swal.fire({
                icon: 'info',
                title: 'HABITACIÓN EN LIMPIEZA',
                html: `La habitación <b>${hab.NroHabitacion}</b> está en LIMPIEZA.<br><br>Cámbiela a <b>DISPONIBLE</b> desde el módulo de <b>Habitaciones</b> antes de asignarla a un huésped.`,
                confirmButtonText: 'ENTENDIDO',
                confirmButtonColor: 'var(--hotel-blue)',
                background: 'var(--hotel-bg)'
            });
        }
    },

    async validarRiesgoSobreventa(hab) {
        // 1. Refrescamos silenciosamente las reservas para tener el dato exacto de este segundo
        await this.cargarReservas();

        // 2. ¿Cuántos cuartos físicos quedan libres de esta categoría exacta?
        const libres = hab.CamaID
            ? this.unidadesRack().filter(h => h.EsDormitorio && h.Categoria === hab.Categoria && h.Estado !== 'MANTENIMIENTO')
                .reduce((n, h) => n + (h.Camas || []).filter(c => c.Estado === 'DISPONIBLE' || c.Estado === 'LIMPIEZA').length, 0)
            : this.habitacionesCache.filter(h =>
                (h.Estado === 'DISPONIBLE' || h.Estado === 'LIMPIEZA') &&
                h.Categoria === hab.Categoria
            ).length;

        // 3. ¿Cuántas reservas tenemos programadas para llegar HOY de esta categoría?
        const hoyStr = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
        const reservasPendientes = this.reservasCache.filter(r =>
            (r.Estado === 'PENDIENTE' || r.Estado === 'CONFIRMADA') &&
            (r.FechaLlegada || '').slice(0, 10) === hoyStr &&
            r.TipoNombre === hab.Categoria
        ).length;

        // 4. LA REGLA DE ORO: Si hay reservas y los cuartos libres no alcanzan para cubrirlas
        if (reservasPendientes > 0 && libres <= reservasPendientes) {
            Swal.fire({
                icon: 'warning',
                title: '¡ALERTA DE SOBREVENTA!',
                html: `<div style="text-align:left; font-size:0.95rem; color:#2c3e50;">
                        Solo te queda <b>${libres}</b> ${hab.CamaID ? 'cama' : 'habitación'} tipo <b>${hab.Categoria}</b> y tienes <b>${reservasPendientes}</b> reserva(s) para hoy.<br><br>
                        Si le das este cuarto a un cliente de la calle, el cliente de la reserva se quedará sin habitación cuando llegue.<br><br>
                        <b>¿QUÉ DEBES HACER?</b><br>
                        Ve a la pestaña de Reservas y llama al cliente para confirmar. Si no viene, <b>cancela la reserva o márcala como "NO VINO"</b> para que el sistema libere este cuarto.
                       </div>`,
                showCancelButton: true,
                confirmButtonText: '<i class="fas fa-calendar-check"></i> IR A RESERVAS',
                cancelButtonText: 'FORZAR INGRESO (Riesgo propio)',
                confirmButtonColor: 'var(--hotel-blue)',
                cancelButtonColor: '#95a5a6',
                background: 'var(--hotel-bg)'
            }).then((result) => {
                if (result.isConfirmed) {
                    // Lo mandamos de un plumazo a la pestaña de Reservas para que llame al cliente
                    this.switchTab('reservas');
                } else if (result.dismiss === Swal.DismissReason.cancel) {
                    // Por si el administrador quiere forzar la venta asumiendo el riesgo
                    this.abrirCheckIn(hab);
                }
            });
        } else {
            // Si hay cuartos de sobra (ej. 3 libres y 1 sola reserva), abre normal y sin molestar
            this.abrirCheckIn(hab);
        }
    },

    // ==========================================
    // 🚗 CARGAR ESPACIOS DE PARQUEO LIBRES
    // ==========================================
    async cargarEspaciosParqueoLibres() {
        try {
            const sedeId = localStorage.getItem('currentSedeId') || JSON.parse(localStorage.getItem('user')).SedeID;
            const res = await api.get(`/parqueadero/espacios/${sedeId}`);

            // Solo nos interesan los que están libres
            const libres = res.data.filter(e => e.Estado === 'LIBRE');

            const selectParqueo = document.getElementById('in-espacio-parqueo');
            if (selectParqueo) {
                selectParqueo.innerHTML = '<option value="">-- NO ASIGNAR (O SIN VEHÍCULO) --</option>' +
                    libres.map(e => `<option value="${e.EspacioID}">🚗 ESPACIO: ${e.CodigoEspacio} (${e.Zona || 'PRINCIPAL'})</option>`).join('');
            }
        } catch (error) {
            console.warn("No se pudo cargar el parqueadero", error);
        }
    },

    // ==========================================
    // CHECK-IN LÓGICA
    // ==========================================
    // Consentimiento para promociones (Fase 6). Se recuerda lo que ya tenía la ficha: marcar envía
    // "acepta"; desmarcar solo envía "no acepta" si antes había aceptado; sin tocar no se registra nada.
    cargarConsentimiento(c) {
        this._consentPrevio = { wa: c ? c.AceptaWhatsApp : null, correo: c ? c.AceptaCorreo : null };
        const wa = document.getElementById('in-acepta-wa'), co = document.getElementById('in-acepta-correo');
        if (wa) wa.checked = this._consentPrevio.wa === true;
        if (co) co.checked = this._consentPrevio.correo === true;
    },

    consentimientoForm() {
        const prev = this._consentPrevio || {};
        const valor = (id, antes) => {
            const el = document.getElementById(id);
            if (!el) return undefined;
            if (el.checked) return true;
            return antes === true ? false : undefined;
        };
        const out = {};
        const wa = valor('in-acepta-wa', prev.wa), co = valor('in-acepta-correo', prev.correo);
        if (wa !== undefined) out.AceptaWhatsApp = wa;
        if (co !== undefined) out.AceptaCorreo = co;
        return out;
    },

    abrirCheckIn(hab) {
        const modal = document.getElementById('modalCheckIn');
        const form = document.getElementById('formCheckIn');
        form.reset();
        this.cargarConsentimiento(null);

        this.acompanantesActuales = [];
        this.renderAcompanantes();

        document.getElementById('modalCheckInTitulo').textContent = `CHECK-IN: HABITACIÓN ${hab.NroHabitacion}`;
        document.getElementById('in-habitacionId').value = hab.HabitacionID;
        // Dormitorio (2.3.0): en una cama compartida no se vende por momento
        const selTipo = document.getElementById('in-tipoAlquiler');
        if (selTipo) {
            const optMom = [...selTipo.options].find(o => o.value === 'Momento');
            if (optMom) { optMom.hidden = !!hab.CamaID; optMom.disabled = !!hab.CamaID; }
            if (hab.CamaID && selTipo.value === 'Momento') selTipo.value = 'Dia';
        }

        // Tarifa del día (Fase 5): se carga aparte y recalcula al llegar
        this.tarifaHab = null;
        this.tarifaReserva = null;
        this.cargarTarifaHab(hab.HabitacionID);

        // Desayuno del tipo (2.4.0) y validación del WhatsApp (cualquier país)
        this.desayunoTipo = null;
        this.desayunoPersonasTocado = false;
        this.renderDesayunoCheckIn();
        this.cargarDesayunoHab(hab.HabitacionID);
        if (window.TelefonoWA) {
            TelefonoWA.vincular(document.getElementById('in-telefono'), document.getElementById('in-procedencia'), document.getElementById('ui-tel-wa'));
            TelefonoWA.refrescar(document.getElementById('ui-tel-wa'));
        }

        // Por defecto un check-in NO viene de reserva. Si llega de una, se setea después.
        const inResv = document.getElementById('in-reservaId');
        if (inResv) inResv.value = '';

        const inDescuento = document.getElementById('in-descuento');
        if(inDescuento) inDescuento.value = 0;

        const inMigracion = document.getElementById('in-es-migracion');
        if(inMigracion) {
            inMigracion.checked = false;
            this.toggleMigracion();
        }

        document.getElementById('lbl-edad').textContent = 'EDAD: --';
        this.gestionarCamposVoucher();
        this.recalcularPrecios();
        this.cargarEspaciosParqueoLibres(); // 🚗 SE CARGAN LOS PARQUEADEROS AL ABRIR

        modal.classList.remove('hidden');
    },

    async cargarTarifaHab(habitacionId) {
        try {
            const res = await api.get(`/tarifas/habitacion/${habitacionId}?dias=90`);
            if (this.habSeleccionada && this.habSeleccionada.HabitacionID == habitacionId) {
                this.tarifaHab = res.data;
                this.recalcularPrecios();
            }
        } catch (e) { console.warn('Tarifa del día no disponible, se usa el precio de la ficha', e); }
    },

    // ===== Desayuno (2.4.0) =====
    async cargarDesayunoHab(habitacionId) {
        try {
            const res = await api.get(`/desayunos/habitacion/${habitacionId}`);
            if (this.habSeleccionada && this.habSeleccionada.HabitacionID == habitacionId) {
                this.desayunoTipo = res.data && res.data.habilitado ? res.data : null;
                const chk = document.getElementById('in-desayuno-tomar');
                if (chk) chk.checked = !!(this.desayunoTipo && this.desayunoTipo.Modo === 'INCLUIDO');
                this.renderDesayunoCheckIn();
            }
        } catch (e) { this.desayunoTipo = null; this.renderDesayunoCheckIn(); }
    },

    renderDesayunoCheckIn(tocado) {
        const box = document.getElementById('box-desayuno-checkin');
        if (!box) return;
        if (tocado) this.desayunoPersonasTocado = true;
        const t = this.desayunoTipo;
        const tipoAlq = (document.getElementById('in-tipoAlquiler') || {}).value;
        const esMig = document.getElementById('in-es-migracion') && document.getElementById('in-es-migracion').checked;
        if (!t || !t.Modo || t.Modo === 'NINGUNO' || tipoAlq === 'Momento' || esMig) { box.style.display = 'none'; return; }
        box.style.display = 'block';
        const hues = (parseInt(document.getElementById('in-adultos').value) || 1) + (parseInt(document.getElementById('in-ninos').value) || 0);
        const chk = document.getElementById('in-desayuno-tomar');
        const inP = document.getElementById('in-desayuno-personas');
        const tope = t.Modo === 'INCLUIDO' ? Math.min(hues, t.Personas || hues) : hues;
        if (!this.desayunoPersonasTocado || !(parseInt(inP.value) >= 1)) inP.value = tope;
        inP.max = tope;
        const lbl = document.getElementById('lbl-desayuno-checkin');
        const nota = document.getElementById('ui-desayuno-nota');
        const prod = t.Producto ? ` · ${t.Producto}` : '';
        if (t.Modo === 'INCLUIDO') {
            lbl.textContent = `☕ DESAYUNO INCLUIDO EN LA TARIFA${t.Personas ? ` (hasta ${t.Personas} persona${t.Personas > 1 ? 's' : ''})` : ''}`;
            nota.textContent = chk.checked ? `Sin costo adicional${prod}` : 'El huésped no tomará el desayuno incluido';
        } else {
            const p = Number(t.Precio || 0);
            lbl.textContent = `☕ AGREGAR DESAYUNO ($${p.toFixed(2)} por persona y día)`;
            const n = parseInt(inP.value) || 0;
            nota.textContent = chk.checked ? `Se carga al folio cada mañana que se sirve: ${n} × $${p.toFixed(2)} = $${(n * p).toFixed(2)} por día${prod}` : '';
        }
        document.getElementById('box-desayuno-personas').style.display = chk.checked ? 'flex' : 'none';
    },

    pedidoDesayuno() {
        const box = document.getElementById('box-desayuno-checkin');
        if (!box || box.style.display === 'none' || !this.desayunoTipo) return null;
        return { tomar: document.getElementById('in-desayuno-tomar').checked,
                 personas: parseInt(document.getElementById('in-desayuno-personas').value) || null };
    },

    toggleMigracion() {
        const inMigracion = document.getElementById('in-es-migracion');
        const boxFecha = document.getElementById('box-fecha-migracion');
        const seccionPago = document.getElementById('seccion-pago-checkin');

        if (inMigracion.checked) {
            seccionPago.style.display = 'none';
            boxFecha.style.display = 'block';
            document.getElementById('in-montoAbono').value = 0;
        } else {
            seccionPago.style.display = 'block';
            boxFecha.style.display = 'none';
            this.recalcularPrecios();
        }
    },

    recalcularPrecios() {
        if (!this.habSeleccionada) return;
        const tipo = document.getElementById('in-tipoAlquiler').value;
        const tiempo = parseInt(document.getElementById('in-tiempo').value) || 1;
        const descuento = parseFloat(document.getElementById('in-descuento').value) || 0;

        const esMigracion = document.getElementById('in-es-migracion').checked;
        const fechaInput = document.getElementById('in-fecha-ingreso-migracion').value;

        let baseDate = (esMigracion && fechaInput) ? new Date(fechaInput + 'T12:00:00') : new Date();

        const lblTiempo = document.getElementById('lbl-tiempo-dinamico');
        const boxRango = document.getElementById('box-rango-fechas');

        let precioUnitario = 0;
        let txtSalida = "";

        if (tipo === 'Momento') {
            precioUnitario = this.habSeleccionada.PrecioMomento;
            lblTiempo.textContent = "CANTIDAD (MOMENTOS)";
            const horasBase = this.habSeleccionada.HorasMomento || 3;
            baseDate.setHours(baseDate.getHours() + (tiempo * horasBase));
            txtSalida = `${baseDate.toLocaleDateString()} a las ${baseDate.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}`;
        }
        else if (tipo === 'Dia') {
            precioUnitario = this.habSeleccionada.PrecioDia;
            lblTiempo.textContent = "CANTIDAD (DÍAS)";
            const horaSalida = '12:00';

            // LÓGICA DE DÍAS CORREGIDA
            // Si la hora actual es antes de las 8 AM (< 8), restamos 1 día al cálculo para que salga hoy (si tiempo es 1).
            const diasASumar = baseDate.getHours() < 8 ? (tiempo - 1) : tiempo;
            baseDate.setDate(baseDate.getDate() + diasASumar);

            txtSalida = `${baseDate.toLocaleDateString()} a las ${horaSalida}`;
        }
        else if (tipo === 'Periodo') {
            precioUnitario = this.habSeleccionada.PrecioPeriodo;
            lblTiempo.textContent = "CANTIDAD (MES/QUINCENA)";
            const horaSalida = '12:00';
            baseDate.setDate(baseDate.getDate() + (tiempo * 30));
            txtSalida = `${baseDate.toLocaleDateString()} a las ${horaSalida}`;
        }

        // Tarifa del día (Fase 5): cada noche con el ajuste aprobado de su tipo.
        // El servidor recalcula la misma lista y guarda la diferencia como descuento.
        let subtotal = precioUnitario * tiempo;
        let nota = '';
        const th = this.tarifaHab;
        if (!esMigracion && th && th.HabitacionID == this.habSeleccionada.HabitacionID &&
            (tipo === 'Dia' || (tipo === 'Momento' && th.aplicaMomento))) {
            const pad = n => String(n).padStart(2, '0');
            const clave = x => `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
            const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
            const d = new Date();
            if (d.getHours() < 8) d.setDate(d.getDate() - 1);   // madrugada = noche anterior
            let ajustadas = 0;
            if (tipo === 'Dia') {
                subtotal = 0;
                for (let i = 0; i < tiempo; i++) {
                    const pct = th.ajustes[clave(d)] || 0;
                    if (pct) ajustadas++;
                    subtotal += r2(precioUnitario * (1 + pct / 100));
                    d.setDate(d.getDate() + 1);
                }
            } else {
                const pct = th.ajustes[clave(d)] || 0;
                if (pct) ajustadas = 1;
                subtotal = r2(precioUnitario * (1 + pct / 100)) * tiempo;
            }
            subtotal = r2(subtotal);
            if (ajustadas) nota = `Tarifa del día: ${ajustadas} ${tipo === 'Dia' ? 'noche(s)' : 'momento'} con ajuste · precio base $${(precioUnitario * tiempo).toFixed(2)}`;
        }
        const tr = this.tarifaReserva;
        if (!esMigracion && tr && tipo === 'Dia' && tiempo === tr.noches && tr.total > 0) {
            subtotal = tr.total;
            nota = `Tarifa garantizada de la reserva ${tr.codigo || ''}`;
        }
        const uiNota = document.getElementById('ui-tarifa-nota');
        if (uiNota) uiNota.textContent = nota;

        let totalFinal = Math.max(0, subtotal - descuento);
        document.getElementById('ui-total-hospedaje').textContent = `$${totalFinal.toFixed(2)}`;
        // Anticipo de la reserva (2.2.0): ya está en caja y el folio lo cuenta como pagado → se cobra solo el resto.
        const ant = (!esMigracion && tr && tr.anticipo > 0) ? tr.anticipo : 0;
        document.getElementById('in-montoAbono').value = Math.max(0, totalFinal - ant).toFixed(2);
        const uiAnt = document.getElementById('ui-anticipo-reserva');
        if (uiAnt) {
            let html = '';
            if (ant > 0) html += `<div>Anticipo de la reserva ya en caja: <b>-$${ant.toFixed(2)}</b> · por cobrar ahora: <b>$${Math.max(0, totalFinal - ant).toFixed(2)}</b></div>`;
            if (!esMigracion && tr && tr.anotadoSinCaja > 0) html += `<div style="color:#fbd38d">⚠ La reserva tenía $${tr.anotadoSinCaja.toFixed(2)} anotado SIN registro en caja. Si el huésped ya lo pagó, cóbrelo aquí con su comprobante.</div>`;
            uiAnt.innerHTML = html;
            uiAnt.style.display = html ? 'block' : 'none';
        }

        if(boxRango) {
            boxRango.innerHTML = `<i class="fas fa-sign-out-alt"></i> Salida Estimada: <strong>${txtSalida}</strong>`;
        }
        this.renderDesayunoCheckIn();
    },

    calcularEdad() {
        const fechaNac = document.getElementById('in-nacimiento').value;
        const labelEdad = document.getElementById('lbl-edad');
        if (!fechaNac) return labelEdad.textContent = 'EDAD: --';

        const hoy = new Date();
        const cumpleanos = new Date(fechaNac);
        let edad = hoy.getFullYear() - cumpleanos.getFullYear();
        const m = hoy.getMonth() - cumpleanos.getMonth();
        if (m < 0 || (m === 0 && hoy.getDate() < cumpleanos.getDate())) edad--;

        labelEdad.textContent = `EDAD: ${edad} AÑOS`;
        labelEdad.style.color = edad < 18 ? 'var(--hotel-danger)' : 'var(--hotel-success)';
    },

    async buscarCliente() {
        const inputDoc = document.getElementById('in-documento');
        const doc = inputDoc.value;
        if (!doc) return;
        marcarBuscando(inputDoc, true);
        try {
            const res = await api.get(`/recepcion/cliente/${doc}`);

            if (res.data.success) {
                const c = res.data.cliente;

                // Llenamos los inputs con los datos recuperados (BD Local o Padrón CSV)
                document.getElementById('in-nombre').value = c.NombreFull || '';
                document.getElementById('in-telefono').value = c.Telefono || '';
                document.getElementById('in-procedencia').value = c.Procedencia || '';
                document.getElementById('in-correo').value = c.Correo || '';
                this.cargarConsentimiento(c);
                if (window.TelefonoWA) TelefonoWA.refrescar(document.getElementById('ui-tel-wa'));

                if (c.FechaNacimiento) {
                    document.getElementById('in-nacimiento').value = c.FechaNacimiento.split('T')[0];
                    this.calcularEdad();
                } else {
                    document.getElementById('in-nacimiento').value = '';
                    document.getElementById('lbl-edad').textContent = 'EDAD: --';
                }

                // Validamos el origen de los datos para darle feedback visual al usuario
                if (res.data.source === 'padron') {
                    window.Toast.fire({ icon: 'success', title: 'DATOS OBTENIDOS DEL SRI', text: 'Se auto-rellenaron datos del Padrón Nacional.' });
                } else {
                    window.Toast.fire({ icon: 'success', title: 'Cliente encontrado en Base Local' });

                    // 🔥 ALERTA DE MOROSIDAD
                    if (res.data.deudaPendiente) {
                        Swal.fire({
                            icon: 'warning',
                            title: '¡ALERTA: CLIENTE MOROSO!',
                            html: `Este cliente tiene un saldo pendiente de <b style="color:var(--hotel-danger); font-size:1.2rem;">$${res.data.montoDeuda.toFixed(2)}</b> en estadías anteriores.<br><br>Consulte el módulo de reportes para gestionar el cobro.`,
                            confirmButtonText: 'ENTENDIDO',
                            confirmButtonColor: 'var(--hotel-danger)',
                            background: 'var(--hotel-bg)'
                        });
                    }
                }
            } else {
                // Si la BD y el CSV dan negativo, es totalmente nuevo
                document.getElementById('in-nombre').value = '';
                document.getElementById('in-telefono').value = '';
                document.getElementById('in-procedencia').value = '';
                document.getElementById('in-correo').value = '';
                document.getElementById('in-nacimiento').value = '';
                document.getElementById('lbl-edad').textContent = 'EDAD: --';
                this.cargarConsentimiento(null);

                window.Toast.fire({ icon: 'info', title: 'NUEVO CLIENTE', text: 'No existe en registros. Por favor, complete los datos manualmente.' });
            }
        } catch (e) {
            console.error("Error buscando cliente:", e);
            window.Toast.fire({ icon: 'error', title: 'Error en conexión de búsqueda' });
        } finally {
            marcarBuscando(inputDoc, false);
        }
    },

    agregarAcompanante() {
        const doc = document.getElementById('in-acomp-doc').value.trim();
        const nom = document.getElementById('in-acomp-nom').value.trim();
        if (!nom) return window.Toast.fire({ icon: 'warning', title: 'El nombre es obligatorio' });
        this.acompanantesActuales.push({ documento: doc, nombre: nom });
        document.getElementById('in-acomp-doc').value = '';
        document.getElementById('in-acomp-nom').value = '';
        this.renderAcompanantes();
    },

    eliminarAcompanante(index) {
        this.acompanantesActuales.splice(index, 1);
        this.renderAcompanantes();
    },

    renderAcompanantes() {
        const list = document.getElementById('lista-acompanantes');
        if (!list) return;
        list.innerHTML = this.acompanantesActuales.map((a, i) => `
            <div style="display:flex; justify-content:space-between; align-items:center; background:#f1f3f5; padding:5px 10px; border-radius:8px; margin-bottom:5px;">
                <div style="font-size:0.75rem;"><strong>${a.nombre}</strong> <small>(${a.documento || 'Sin Doc'})</small></div>
                <button type="button" onclick="RecepcionModule.eliminarAcompanante(${i})" style="color:var(--hotel-danger); background:none; border:none; cursor:pointer;"><i class="fas fa-times"></i></button>
            </div>
        `).join('');
        document.getElementById('in-adultos').value = 1 + this.acompanantesActuales.length;
        this.renderDesayunoCheckIn();
    },

    gestionarCamposVoucher() {
        const metodoSelect = document.getElementById('in-metodoPago');
        const fileContainer = document.getElementById('container-voucher-rec');
        if(!metodoSelect || !fileContainer) return;
        if((window.MetodosPago ? MetodosPago.esNoEfectivo(metodoSelect.value) : (metodoSelect.value == '2' || metodoSelect.value == '3'))) {
            fileContainer.style.display = 'block';
        } else {
            fileContainer.style.display = 'none';
            document.getElementById('voucherFileRec').value = '';
        }
    },

    // ==========================================
    // LÓGICA DEL POS (TIENDA Y CARRITO)
    // ==========================================
    async cargarProductosPOS() {
        try {
            const sedeId = localStorage.getItem('currentSedeId') || JSON.parse(localStorage.getItem('user')).SedeID;
            const res = await api.get(`/inventario/sede/${sedeId}`);
            this.productosPOS = res.data;
            this.renderProductosPOS();
        } catch (e) { console.error("Error cargando POS", e); }
    },

    renderProductosPOS(filtro = '') {
        const grid = document.getElementById('grid-productos-pos');
        if(!grid) return;

        const filtrados = this.productosPOS.filter(p =>
            p.Nombre.toLowerCase().includes(filtro.toLowerCase()) ||
            (p.CodigoBarras && p.CodigoBarras.includes(filtro))
        );

        grid.innerHTML = filtrados.map(p => `
            <div class="room-card-rack" style="padding: 15px; text-align: center; border-left: none;" onclick="RecepcionModule.agregarAlCarrito(${p.ProductoID})">
                <div style="font-size:2rem; color:var(--hotel-gold); margin-bottom:10px;"><i class="fas fa-box-open"></i></div>
                <div style="font-weight:900; color:var(--hotel-blue); font-size:0.85rem; height:35px; overflow:hidden;">${p.Nombre}</div>
                <div style="color:var(--hotel-success); font-weight:900; font-size:1.2rem; margin:10px 0;">$${parseFloat(p.PrecioVenta).toFixed(2)}</div>
                <div style="font-size:0.65rem; color:#718096; font-weight:bold;">STOCK: ${p.StockActual}</div>
            </div>
        `).join('');
    },

    buscarProductoPOS() {
        const query = document.getElementById('in-buscador-pos').value;
        this.renderProductosPOS(query);
    },

    procesarCodigoBarras(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            const codigo = document.getElementById('in-buscador-pos').value.trim();
            if (!codigo) return;

            const prod = this.productosPOS.find(p => p.CodigoBarras === codigo);
            if (prod) {
                this.agregarAlCarrito(prod.ProductoID);
                document.getElementById('in-buscador-pos').value = '';
                this.renderProductosPOS();
            } else {
                window.Toast.fire({ icon: 'error', title: 'Producto no encontrado' });
            }
        }
    },

    agregarAlCarrito(productoId) {
        const prod = this.productosPOS.find(p => p.ProductoID === productoId);
        if (!prod) return;

        if (prod.StockActual < 1) {
            return window.Toast.fire({ icon: 'warning', title: 'Producto Agotado' });
        }

        const existente = this.carritoPOS.find(item => item.ProductoID === productoId);

        if (existente) {
            if (existente.Cantidad + 1 > prod.StockActual) {
                return window.Toast.fire({ icon: 'warning', title: 'Stock Insuficiente' });
            }
            existente.Cantidad++;
        } else {
            this.carritoPOS.push({
                ProductoID: prod.ProductoID,
                Nombre: prod.Nombre,
                PrecioVenta: prod.PrecioVenta,
                Cantidad: 1,
                EsCortesia: false
            });
        }

        window.Toast.fire({ icon: 'success', title: 'Agregado al carrito' });
        this.renderCarrito();
    },

    modificarCantidadCarrito(index, delta) {
        const item = this.carritoPOS[index];
        const prodDB = this.productosPOS.find(p => p.ProductoID === item.ProductoID);

        const nuevaCant = item.Cantidad + delta;

        if (nuevaCant <= 0) {
            this.eliminarDelCarrito(index);
            return;
        }

        if (nuevaCant > prodDB.StockActual) {
            return window.Toast.fire({ icon: 'warning', title: 'Límite de stock alcanzado' });
        }

        item.Cantidad = nuevaCant;
        this.renderCarrito();
    },

    eliminarDelCarrito(index) {
        this.carritoPOS.splice(index, 1);
        this.renderCarrito();
    },

    renderCarrito() {
        const list = document.getElementById('pos-carrito-lista');
        const lblTotal = document.getElementById('pos-total-carrito');
        if(!list || !lblTotal) return;

        let total = 0;

        list.innerHTML = this.carritoPOS.map((item, index) => {
            const subtotal = item.EsCortesia ? 0 : (item.PrecioVenta * item.Cantidad);
            total += subtotal;

            return `
                <div style="background:var(--hotel-bg); padding:10px 15px; border-radius:15px; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center; box-shadow:inset 2px 2px 5px var(--hotel-shadow-dark);">
                    <div style="flex:2;">
                        <div style="font-weight:800; color:var(--hotel-blue); font-size:0.8rem;">${item.Nombre}</div>
                        <div style="color:var(--hotel-success); font-weight:900;">$${parseFloat(item.PrecioVenta).toFixed(2)} c/u</div>
                    </div>

                    <div style="display:flex; align-items:center; gap:10px;">
                        <button type="button" class="btn-neo" style="padding:5px 10px;" onclick="RecepcionModule.modificarCantidadCarrito(${index}, -1)"><i class="fas fa-minus"></i></button>
                        <strong style="font-size:1.1rem; color:var(--hotel-blue);">${item.Cantidad}</strong>
                        <button type="button" class="btn-neo" style="padding:5px 10px;" onclick="RecepcionModule.modificarCantidadCarrito(${index}, 1)"><i class="fas fa-plus"></i></button>
                    </div>

                    <div style="flex:1; text-align:right; font-weight:900; font-size:1.1rem; color:var(--hotel-blue);">
                        $${subtotal.toFixed(2)}
                    </div>

                    <button type="button" class="btn-neo" style="padding:8px 12px; margin-left:10px; color:var(--hotel-danger);" onclick="RecepcionModule.eliminarDelCarrito(${index})"><i class="fas fa-trash"></i></button>
                </div>
            `;
        }).join('');

        lblTotal.textContent = `$${total.toFixed(2)}`;
    },

    abrirModalCobroPOS() {
        if (this.carritoPOS.length === 0) return window.Toast.fire({ icon: 'warning', title: 'Carrito Vacío' });

        const habsOcupadas = this.habitacionesCache.filter(h => h.Estado === 'OCUPADA');
        const selectHab = document.getElementById('pos-habitacion-select');

        if (selectHab) {
            selectHab.innerHTML = '<option value="">-- VENTA EXTERNA (LOBBY) --</option>' +
                habsOcupadas.map(h => `<option value="${h.RecepcionID}">HAB. ${h.NroHabitacion} - ${h.Huesped}</option>`).join('');
        }

        const total = this.carritoPOS.reduce((acc, item) => acc + (item.EsCortesia ? 0 : item.PrecioVenta * item.Cantidad), 0);
        document.getElementById('pos-monto-cobrar').textContent = `$${total.toFixed(2)}`;
        document.getElementById('pos-monto-recibido').value = total.toFixed(2);

        this.gestionarTipoVentaPOS();
        document.getElementById('modalPagoPOS').classList.remove('hidden');
    },

    gestionarTipoVentaPOS() {
        const recepcionId = document.getElementById('pos-habitacion-select').value;
        const panelPago = document.getElementById('pos-panel-pago-inmediato');

        if (recepcionId) {
            panelPago.style.display = 'none';
        } else {
            panelPago.style.display = 'block';
        }
    },

    cerrarModalCobroPOS() {
        document.getElementById('modalPagoPOS').classList.add('hidden');
    },

    async procesarVentaPOS(e) {
        e.preventDefault();
        if (this.carritoPOS.length === 0) return;

        const recepcionId = document.getElementById('pos-habitacion-select').value;
        const metodoPago = document.getElementById('pos-metodo-pago').value;
        const monto = parseFloat(document.getElementById('pos-monto-recibido').value) || 0;

        const user = JSON.parse(localStorage.getItem('user'));
        const sedeId = localStorage.getItem('currentSedeId') || user.SedeID;

        let pagoInmediato = null;

        if (!recepcionId) {
            if (!this.cajaId) return Swal.fire({ icon: 'error', title: 'CAJA CERRADA', text: 'Debe aperturar caja para ventas directas al público.' });
            const totalPOS = this.carritoPOS.reduce((acc, item) => acc + (item.EsCortesia ? 0 : item.PrecioVenta * item.Cantidad), 0);
            if (monto < totalPOS - 0.005) return Swal.fire({ icon: 'warning', title: 'PAGO INCOMPLETO', text: `Recibido $${monto.toFixed(2)} de $${totalPOS.toFixed(2)}. Para dejarlo a cuenta, cárguelo a una habitación.` });
            const refPOS = document.getElementById('pos-referencia') ? document.getElementById('pos-referencia').value : '';
            pagoInmediato = { Monto: monto, MetodoID: metodoPago, Referencia: refPOS };
        }

        // ¿Voucher cargado? (solo aplica a venta externa con transferencia/tarjeta)
        const voucherInput = document.getElementById('pos-voucher');
        const voucherFile = (voucherInput && voucherInput.files) ? voucherInput.files[0] : null;

        try {
            let res;
            if (voucherFile && pagoInmediato) {
                // Multipart: reutiliza el mismo multer de recepción en /inventario/venta
                const fd = new FormData();
                fd.append('SedeID', sedeId);
                fd.append('UsuarioID', user.UsuarioID);
                fd.append('CajaID', this.cajaId);
                fd.append('RecepcionID', recepcionId || '');
                fd.append('carrito', JSON.stringify(this.carritoPOS));
                fd.append('pagoInmediato', JSON.stringify(pagoInmediato));
                fd.append('voucher', voucherFile);
                res = await api.post('/inventario/venta', fd);
            } else {
                const payload = {
                    SedeID: sedeId,
                    UsuarioID: user.UsuarioID,
                    CajaID: this.cajaId,
                    RecepcionID: recepcionId || null,
                    carrito: this.carritoPOS,
                    pagoInmediato: pagoInmediato
                };
                res = await api.post('/inventario/venta', payload);
            }

            if (res.data.success) {
                await Recibos.ofrecer(res.data.movimientoId, { icon: 'success', title: 'VENTA PROCESADA', text: 'Stock y saldos actualizados correctamente.' });
                this.carritoPOS = [];
                this.renderCarrito();
                if (voucherInput) voucherInput.value = '';
                const boxV = document.getElementById('pos-box-voucher');
                if (boxV) boxV.style.display = 'none';
                this.cerrarModalCobroPOS();
                this.cargarProductosPOS();
            }
        } catch (err) {
            const msg = err.response?.data?.error || "Error al procesar la venta";
            Swal.fire({ icon: 'error', title: 'FALLO EN VENTA', text: msg });
        }
    },

    // ==========================================
    // LÓGICA DE FOLIO, CHECK-OUT Y ABONOS
    // ==========================================
    async abrirFolioCheckout(hab) {
        try {
            const res = await api.get(`/recepcion/folio/${hab.RecepcionID}`);
            this.folioActual = res.data;
            this.renderFolio(hab);

            this.gestionarCamposVoucherOut();

            const checkFactura = document.getElementById('out-generar-factura');
            if (checkFactura) checkFactura.checked = false;
            this.toggleOpcionesFactura();

            document.getElementById('modalCheckout').classList.remove('hidden');

            this.cargarCodigoAccesoEnCheckout(hab.HabitacionID, hab.CamaID ? hab.RecepcionID : null);
        } catch (err) {
            console.error(err);
            window.Toast.fire({ icon: 'error', title: 'Error obteniendo el Folio de la habitación' });
        }
    },

    // Cerradura inteligente — consulta y muestra el código de acceso vigente
    // de una habitación. No falla el flujo si no hay cerradura instalada aún.
    async consultarCodigoAcceso(habitacionId, recepcionId = null) {
        try {
            // Dormitorio (2.3.0): con el folio de una cama, el servidor devuelve el código de ESE huésped
            const res = await api.get(`/cerraduras/habitacion/${habitacionId}/codigo${recepcionId ? `?recepcionId=${recepcionId}` : ''}`);
            return res.data;
        } catch (_) {
            return { success: false, tieneCerradura: false, codigo: null };
        }
    },

    // Tras el check-in: la asignación del código es fire-and-forget en el backend,
    // así que reintentamos un par de veces antes de mostrarlo (o desistir en silencio
    // si la habitación no tiene cerradura vinculada).
    async mostrarCodigoAcceso(habitacionId, recepcionId = null) {
        // Por radio (Z-Wave) buscar slot libre + cargar el código puede tardar
        // varios segundos: ~30 s de espera con aviso visible.
        let avisado = false, data = {};
        for (let intento = 0; intento < 15; intento++) {
            data = await this.consultarCodigoAcceso(habitacionId, recepcionId);
            if (!data.tieneCerradura) return; // sin cerradura instalada, no hay nada que mostrar
            // Stick desconectado: el código quedó en cola, no tiene sentido esperar
            if (data.codigo && data.pendiente && data.controladorEnLinea === false) break;
            if ((!data.codigo || data.pendiente) && !avisado) {
                avisado = true;
                Swal.fire({ title: 'Generando código de acceso...', text: 'Enviando el código a la cerradura',
                    allowOutsideClick: false, showConfirmButton: false, didOpen: () => Swal.showLoading() });
            }
            if (data.codigo && !data.pendiente) {
                await Swal.fire({
                    title: 'CÓDIGO DE ACCESO GENERADO',
                    html: `<div style="font-size:2.2rem; font-weight:900; letter-spacing:6px; color:var(--hotel-blue);">${data.codigo}</div>
                           ${this._botonesCodigoHTML(habitacionId, recepcionId)}`,
                    icon: 'success',
                    confirmButtonText: 'Entendido'
                });
                return;
            }
            await new Promise(r => setTimeout(r, 2000));
        }
        if (data.codigo && data.pendiente) {
            // En cola: el backend lo envía solo en cuanto vuelva el stick / la señal
            const motivo = data.controladorEnLinea === false
                ? 'El controlador de cerraduras (stick USB) está desconectado.'
                : 'La cerradura no respondió.';
            Swal.fire({ icon: 'warning', title: 'Código pendiente de cargar',
                html: `<div style="font-size:2.2rem; font-weight:900; letter-spacing:6px; color:var(--hotel-blue);">${data.codigo}</div>
                       <p style="margin-top:12px;">${motivo} El código quedó en cola y se cargará automáticamente
                       al restablecerse la conexión. <b>Hasta entonces no abre la puerta.</b></p>
                       ${this._botonesCodigoHTML(habitacionId, recepcionId)}`,
                confirmButtonText: 'Entendido' });
        } else if (avisado) Swal.fire({ icon: 'warning', title: 'La cerradura no respondió',
            text: 'El código no se pudo cargar todavía. Revisa la cerradura en el módulo Cerraduras.',
            confirmButtonText: 'Entendido' });
    },

    // En el modal de checkout: muestra el código vigente por si hay que repetírselo
    // al huésped durante la estadía (sin bloquear ni reintentar, solo informativo).
    async cargarCodigoAccesoEnCheckout(habitacionId, recepcionId = null) {
        const wrap = document.getElementById('out-codigo-acceso-wrap');
        if (!wrap) return;
        wrap.style.display = 'none';
        const data = await this.consultarCodigoAcceso(habitacionId, recepcionId);
        if (data.tieneCerradura && data.codigo) {
            document.getElementById('out-codigo-acceso').textContent = data.codigo;
            const acc = document.getElementById('out-codigo-acciones');
            if (acc) acc.innerHTML = `
                <button type="button" title="Imprimir código" onclick="RecepcionModule.imprimirCodigo(${habitacionId}, ${recepcionId || 'null'})"
                    style="border:none; background:#1a365d; color:#fff; border-radius:8px; padding:3px 8px; cursor:pointer; margin-left:8px;">
                    <i class="fas fa-print"></i></button>
                <button type="button" title="Enviar por WhatsApp" onclick="RecepcionModule.enviarCodigoWhatsApp(${habitacionId}, ${recepcionId || 'null'})"
                    style="border:none; background:#25d366; color:#fff; border-radius:8px; padding:3px 8px; cursor:pointer; margin-left:4px;">
                    <i class="fab fa-whatsapp"></i></button>`;
            wrap.style.display = '';
        }
    },

    // ===== CÓDIGO DE ACCESO: imprimir ticket / enviar por WhatsApp =====
    _botonesCodigoHTML(habitacionId, recepcionId = null) {
        const b = 'border:none; color:#fff; padding:8px 14px; border-radius:10px; cursor:pointer; font-weight:800; font-size:.78rem; margin:4px;';
        return `<div style="margin-top:14px;">
            <button type="button" style="${b} background:#1a365d;" onclick="RecepcionModule.imprimirCodigo(${habitacionId}, ${recepcionId || 'null'})">
                <i class="fas fa-print"></i> IMPRIMIR</button>
            <button type="button" style="${b} background:#25d366;" onclick="RecepcionModule.enviarCodigoWhatsApp(${habitacionId}, ${recepcionId || 'null'})">
                <i class="fab fa-whatsapp"></i> ENVIAR POR WHATSAPP</button>
        </div>`;
    },

    async imprimirCodigo(habitacionId, recepcionId = null) {
        const d = await this.consultarCodigoAcceso(habitacionId, recepcionId);
        if (!d.codigo) return window.Toast.fire({ icon: 'warning', title: 'La habitación no tiene código vigente' });
        const esc = t => String(t || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
        pt.imprimir(`
            <div class="t-center">
                <div class="t-title">${esc(d.hotel || 'HOTEL')}</div>
                <div class="t-sm">CÓDIGO DE ACCESO</div>
                <hr class="t-hr">
                <div class="t-sm">HABITACIÓN</div>
                <div style="font-size:2em; font-weight:bold;">${esc(d.nroHabitacion)}</div>
                ${d.huesped ? `<div class="t-sm">${esc(d.huesped)}</div>` : ''}
                <hr class="t-hr">
                <div class="t-sm">Su código es</div>
                <div style="font-size:2.6em; font-weight:bold; letter-spacing:6px; margin:4px 0;">${esc(d.codigo)}</div>
                <hr class="t-hr">
                <div class="t-sm">Digite el código en el teclado de la cerradura para abrir.</div>
                ${d.salidaFmt ? `<div class="t-sm">Válido hasta su salida: <b>${esc(d.salidaFmt)}</b></div>` : ''}
                ${d.pendiente ? `<div class="t-sm t-b">* Código en proceso de activación</div>` : ''}
                <div class="t-sm" style="margin-top:6px;">Por su seguridad, no comparta este código.</div>
            </div>`, { titulo: `Código hab. ${d.nroHabitacion}` });
    },

    async enviarCodigoWhatsApp(habitacionId, recepcionId = null) {
        const d = await this.consultarCodigoAcceso(habitacionId, recepcionId);
        if (!d.codigo) return window.Toast.fire({ icon: 'warning', title: 'La habitación no tiene código vigente' });
        const { value: telefono } = await Swal.fire({
            title: 'Enviar código por WhatsApp',
            html: `Habitación <b>${d.nroHabitacion}</b>${d.huesped ? ` — ${d.huesped}` : ''}`,
            input: 'tel',
            inputValue: d.telefono || '',
            inputPlaceholder: 'Número de WhatsApp del huésped (ej. 0991234567)',
            showCancelButton: true,
            confirmButtonText: '<i class="fab fa-whatsapp"></i> Enviar',
            cancelButtonText: 'Cancelar',
            confirmButtonColor: '#25d366',
            showLoaderOnConfirm: true,
            inputValidator: v => (String(v || '').replace(/\D/g, '').length < 9) ? 'Escribe un número válido' : undefined,
            preConfirm: async tel => {
                try {
                    const r = await api.post(`/cerraduras/habitacion/${habitacionId}/codigo/whatsapp`, { telefono: tel, recepcionId: recepcionId || undefined });
                    return r.data.telefono || tel;
                } catch (e) {
                    Swal.showValidationMessage(e.response?.data?.error || 'No se pudo enviar el mensaje');
                    return false;
                }
            },
            allowOutsideClick: () => !Swal.isLoading()
        });
        if (telefono) window.Toast.fire({ icon: 'success', title: `Código enviado por WhatsApp a ${telefono}` });
    },

    renderFolio(hab) {
        document.getElementById('modalCheckoutTitulo').textContent = `ESTADO DE CUENTA: HABITACIÓN ${hab.NroHabitacion}`;
        document.getElementById('out-huesped').textContent = this.folioActual.recepcion.NombreFull;

        // Fechas ya formateadas por el servidor (misma convención que el resto del sistema)
        const elIng = document.getElementById('out-fecha-ingreso');
        const elSal = document.getElementById('out-fecha-salida');
        if (elIng) elIng.textContent = this.folioActual.recepcion.FechaEntradaFmt || '--';
        if (elSal) elSal.textContent = this.folioActual.recepcion.FechaSalidaProgramadaFmt || '--';

        const btnMb = document.getElementById('btn-minibar');
        if (btnMb) btnMb.style.display = this.folioActual.recepcion.TieneMinibar ? 'inline-block' : 'none';

        // Extender estadía (2.3.1): por día o periodo, con permiso de editar en Recepción
        const btnExt = document.getElementById('btn-extender-estadia');
        const tipoAlq = this.folioActual.recepcion.TipoAlquiler;
        const puedeExt = !window.Permisos || window.Permisos.puede('recepcion', 2);
        if (btnExt) btnExt.style.display = (tipoAlq === 'Dia' || tipoAlq === 'Periodo') && puedeExt ? 'flex' : 'none';
        this.cargarExtensiones();
        this.cargarDesayunosFolio();

        let totalCargos = parseFloat(this.folioActual.recepcion.TotalHospedaje);
        let totalAbonos = 0;

        let htmlConsumos = `<tr><td>Alojamiento (${this.folioActual.recepcion.TipoAlquiler})</td><td class="text-right">$${totalCargos.toFixed(2)}</td></tr>`;

        // Origen del cargo (VentasDetalle.Origen, mig 12) — filas viejas vienen sin origen
        const ORIGEN = { RECEPCION: '🛎️ Recepción', MINIBAR: '🍷 Minibar', RESTAURANTE: '🍽️ Restaurante',
                         PARQUEADERO: '🚗 Parqueadero', POS: '🛒 POS' };
        this.folioActual.consumos.forEach(c => {
            const meta = [c.FechaRegistroFmt && `📅 ${c.FechaRegistroFmt}`, ORIGEN[c.Origen], c.CargadoPor]
                .filter(Boolean).join(' · ');
            htmlConsumos += `<tr><td>${c.Cantidad}x ${c.Producto}${c.EsCortesia ? ' <small>(cortesía)</small>' : ''}${c.PagadoEnCaja ? ' <small>(pagado en caja)</small>' : ''}
                ${meta ? `<div style="font-size:.72rem; color:#718096; margin-top:2px;">${meta}</div>` : ''}</td>
                <td class="text-right">$${c.Subtotal.toFixed(2)}</td></tr>`;
            if (!c.PagadoEnCaja) totalCargos += parseFloat(c.Subtotal);
        });

        let htmlAbonos = '';
        this.folioActual.abonos.forEach(a => {
            const m = parseFloat(a.Monto) || 0;   // las devoluciones al huésped llegan en negativo
            const btnRec = a.MovimientoID ? ` <button type="button" title="Imprimir recibo N° ${a.MovimientoID}" onclick="window.Recibos.recibo(${a.MovimientoID})" style="border:none;background:none;cursor:pointer;color:#1a365d;padding:0 4px;"><i class="fas fa-receipt"></i></button>` : '';
            htmlAbonos += `<tr><td>${a.Observacion}${btnRec}</td><td class="text-right ${m < 0 ? 'text-danger' : 'text-success'}">${m < 0 ? '−' : '+'}$${Math.abs(m).toFixed(2)}</td></tr>`;
            totalAbonos += m;
        });

        // Estadía cobrada antes del sistema (check-in de migración): el servidor la guarda en PagadoFuera.
        // 2.5.0: dentro de PagadoFuera también está lo pasado a cuentas por cobrar (empresa o huésped)
        const pagadoFuera = parseFloat(this.folioActual.pagadoFuera) || 0;
        const cxcFolio = this.folioActual.cxc || [];
        const enCxc = cxcFolio.reduce((t, x) => t + (Number(x.Monto) || 0), 0);
        const migracion = Math.max(pagadoFuera - enCxc, 0);
        if (migracion > 0.005) {
            htmlAbonos = `<tr><td><i class="fas fa-history"></i> Pagado antes del sistema (migración)</td><td class="text-right text-success">+$${migracion.toFixed(2)}</td></tr>` + htmlAbonos;
        }
        cxcFolio.forEach(x => {
            htmlAbonos += `<tr><td><i class="fas fa-file-invoice-dollar" style="color:#805ad5;"></i> Pasado a cuentas por cobrar N° ${x.CxcID}${x.Empresa ? ' — ' + x.Empresa : ' — huésped'} (${x.Emision})</td><td class="text-right" style="color:#805ad5;">+$${Number(x.Monto).toFixed(2)}</td></tr>`;
        });
        if (pagadoFuera > 0) totalAbonos += pagadoFuera;

        if (!this.folioActual.abonos.length && pagadoFuera === 0) {
            htmlAbonos = `<tr><td colspan="2" class="text-center" style="opacity:0.5;">No hay pagos registrados</td></tr>`;
        }

        const tbCargos = document.getElementById('tb-folio-cargos');
        const tbAbonos = document.getElementById('tb-folio-abonos');
        if (tbCargos) tbCargos.innerHTML = htmlConsumos;
        if (tbAbonos) tbAbonos.innerHTML = htmlAbonos;

        document.getElementById('out-total-cargos').textContent = `$${totalCargos.toFixed(2)}`;
        document.getElementById('out-total-abonos').textContent = `$${totalAbonos.toFixed(2)}`;

        const uiSaldo = document.getElementById('out-saldo-pendiente');
        const inMonto = document.getElementById('out-montoAbono');
        const sectionPago = document.getElementById('section-pago-checkout');
        const btnAbonar = document.getElementById('btn-abonar-cuenta');

        // El saldo lo calcula el servidor (misma fórmula en caja, deudores y reportes); si no viene, se calcula aquí.
        const saldoPendiente = this.folioActual.saldo != null ? parseFloat(this.folioActual.saldo) : totalCargos - totalAbonos;

        if (saldoPendiente > 0) {
            uiSaldo.textContent = `$${saldoPendiente.toFixed(2)}`;
            uiSaldo.style.color = 'var(--hotel-danger)';
            inMonto.value = saldoPendiente.toFixed(2);
            sectionPago.style.display = 'block';
            if(btnAbonar) btnAbonar.style.display = 'flex';
        } else {
            uiSaldo.textContent = "$0.00";
            uiSaldo.style.color = 'var(--hotel-success)';
            inMonto.value = "0.00";
            sectionPago.style.display = 'none';
            if(btnAbonar) btnAbonar.style.display = 'none';
        }
    },

    // ===== MINIBAR — consumo cargado al folio (reusa /inventario/venta con RecepcionID) =====
    async abrirMinibar() {
        if (!this.folioActual) return;
        this.minibarCarrito = [];
        this.minibarVerTodo = false;
        this.minibarDotacion = [];
        document.getElementById('minibar-hab').textContent = this.folioActual.recepcion.NroHabitacion;
        document.getElementById('minibar-huesped').textContent = this.folioActual.recepcion.NombreFull;
        const b = document.getElementById('minibar-buscar'); if (b) b.value = '';

        // Dotación (planograma) efectiva de esta habitación — solo referencia, no cambia stock
        try {
            const r = await api.get(`/minibar/dotacion/habitacion/${this.folioActual.recepcion.HabitacionID}`);
            this.minibarDotacion = (r.data && r.data.items) ? r.data.items : [];
        } catch (e) { this.minibarDotacion = []; }
        this.minibarVerTodo = (this.minibarDotacion.length === 0);

        this.renderMinibarProductos('');
        this.renderMinibarCarrito();
        document.getElementById('modalMinibar').classList.remove('hidden');
    },
    cerrarMinibar() { document.getElementById('modalMinibar').classList.add('hidden'); },

    minibarVerTodoToggle() {
        this.minibarVerTodo = !this.minibarVerTodo;
        this.renderMinibarProductos((document.getElementById('minibar-buscar') || {}).value || '');
    },

    // cuántas unidades de un producto ya están cargadas en este folio (visibilidad, no candado)
    _minibarYaCargado(productoId) {
        const consumos = (this.folioActual && this.folioActual.consumos) || [];
        return consumos.filter(c => c.ProductoID === productoId).reduce((s, c) => s + (c.Cantidad || 0), 0);
    },

    renderMinibarProductos(filtro = '') {
        const cont = document.getElementById('minibar-lista');
        if (!cont) return;
        const f = (filtro || '').toLowerCase();

        const usarDotacion = !this.minibarVerTodo && this.minibarDotacion.length > 0;
        let fuente;
        if (usarDotacion) {
            fuente = this.minibarDotacion.map(d => {
                const inv = (this.productosPOS || []).find(p => p.ProductoID === d.ProductoID) || {};
                return {
                    ProductoID: d.ProductoID,
                    Nombre: d.Nombre,
                    PrecioVenta: (inv.PrecioVenta != null ? inv.PrecioVenta : d.PrecioVenta),
                    StockActual: (inv.StockActual != null ? inv.StockActual : '?'),
                    Par: d.Cantidad
                };
            });
        } else {
            fuente = (this.productosPOS || []).map(p => ({ ProductoID: p.ProductoID, Nombre: p.Nombre, PrecioVenta: p.PrecioVenta, StockActual: p.StockActual, Par: null }));
        }
        fuente = fuente.filter(p => !f || (p.Nombre || '').toLowerCase().includes(f));

        const cabecera = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                <small style="font-weight:800; color:${usarDotacion ? '#8e44ad' : '#718096'};">
                    ${usarDotacion ? 'DOTACIÓN DE ESTA HABITACIÓN' : 'INVENTARIO GENERAL'}
                </small>
                ${this.minibarDotacion.length > 0
                    ? `<button type="button" class="btn-neo" style="padding:4px 10px; font-size:0.68rem;" onclick="RecepcionModule.minibarVerTodoToggle()">
                         ${usarDotacion ? '＋ Ver todo el inventario' : '↩ Volver a la dotación'}
                       </button>`
                    : ''}
            </div>`;

        if (fuente.length === 0) { cont.innerHTML = cabecera + '<p style="text-align:center; color:#999; padding:15px;">Sin productos.</p>'; return; }

        cont.innerHTML = cabecera + fuente.map(p => {
            const enCarrito = this.minibarCarrito.find(c => c.ProductoID === p.ProductoID);
            const q = enCarrito ? enCarrito.Cantidad : 0;
            const yaCargado = this._minibarYaCargado(p.ProductoID);
            return `
            <div style="display:flex; align-items:center; justify-content:space-between; padding:8px 6px; border-bottom:1px solid #eee;">
                <div style="flex:1;">
                    <div style="font-weight:800; color:var(--hotel-blue); font-size:0.85rem;">${p.Nombre}</div>
                    <div style="font-size:0.68rem; color:#718096;">
                        $${parseFloat(p.PrecioVenta).toFixed(2)} · stock ${p.StockActual}
                        ${p.Par != null ? ` · <span style="color:#8e44ad; font-weight:700;">estándar: ${p.Par}</span>` : ''}
                        ${yaCargado > 0 ? ` · <span style="color:#e67e22; font-weight:700;">ya cargado: ${yaCargado}</span>` : ''}
                    </div>
                </div>
                <div style="display:flex; align-items:center; gap:10px;">
                    <button type="button" class="btn-neo" style="padding:4px 10px;" onclick="RecepcionModule.minibarAdd(${p.ProductoID}, -1)">−</button>
                    <span style="min-width:22px; text-align:center; font-weight:900;">${q}</span>
                    <button type="button" class="btn-neo" style="padding:4px 10px;" onclick="RecepcionModule.minibarAdd(${p.ProductoID}, 1)">+</button>
                </div>
            </div>`;
        }).join('');
    },

    minibarAdd(productoId, delta) {
        const prod = (this.productosPOS || []).find(p => p.ProductoID === productoId);
        if (!prod) { window.Toast.fire({ icon: 'warning', title: 'Producto no disponible en el inventario' }); return; }
        const item = this.minibarCarrito.find(c => c.ProductoID === productoId);
        let nueva = (item ? item.Cantidad : 0) + delta;
        if (nueva < 0) nueva = 0;
        if (nueva > prod.StockActual) {
            window.Toast.fire({ icon: 'warning', title: `Solo hay ${prod.StockActual} en stock` });
            nueva = prod.StockActual;
        }
        if (nueva === 0) {
            this.minibarCarrito = this.minibarCarrito.filter(c => c.ProductoID !== productoId);
        } else if (item) {
            item.Cantidad = nueva;
        } else {
            this.minibarCarrito.push({ ProductoID: productoId, Nombre: prod.Nombre, PrecioVenta: parseFloat(prod.PrecioVenta), Cantidad: nueva });
        }
        this.renderMinibarProductos((document.getElementById('minibar-buscar') || {}).value || '');
        this.renderMinibarCarrito();
    },

    renderMinibarCarrito() {
        const cont = document.getElementById('minibar-carrito');
        const totEl = document.getElementById('minibar-total');
        if (!cont) return;
        if (this.minibarCarrito.length === 0) {
            cont.innerHTML = 'Sin productos seleccionados.';
            if (totEl) totEl.textContent = '$0.00';
            return;
        }
        let total = 0;
        cont.innerHTML = this.minibarCarrito.map(c => {
            const sub = c.PrecioVenta * c.Cantidad; total += sub;
            return `${c.Cantidad}× ${c.Nombre} — $${sub.toFixed(2)}`;
        }).join('<br>');
        if (totEl) totEl.textContent = `$${total.toFixed(2)}`;
    },

    async cargarMinibar() {
        if (!this.folioActual || this.minibarCarrito.length === 0) {
            return window.Toast.fire({ icon: 'warning', title: 'Elige al menos un producto' });
        }
        const user = JSON.parse(localStorage.getItem('user'));
        const sedeId = localStorage.getItem('currentSedeId') || user.SedeID;
        try {
            const res = await api.post('/inventario/venta', {
                SedeID: sedeId,
                UsuarioID: user.UsuarioID,
                CajaID: this.cajaId,
                RecepcionID: this.folioActual.recepcion.RecepcionID,
                carrito: this.minibarCarrito.map(c => ({ ProductoID: c.ProductoID, Cantidad: c.Cantidad, PrecioVenta: c.PrecioVenta, EsCortesia: false })),
                pagoInmediato: null,
                Origen: 'MINIBAR'
            });
            if (res.data.success) {
                this.minibarCarrito = [];
                this.cerrarMinibar();
                window.Toast.fire({ icon: 'success', title: 'Consumo de minibar cargado al folio' });
                await this.cargarProductosPOS();
                await this.abrirFolioCheckout(this.habSeleccionada);
            }
        } catch (err) {
            window.Toast.fire({ icon: 'error', title: (err.response && err.response.data && err.response.data.error) || 'Error al cargar el consumo' });
        }
    },

    // ── NUEVA FUNCIÓN PARA ABONOS / PAGOS PARCIALES ──
    // ── Extender estadía (2.3.1) ─────────────────────────────────────────────
    // El mismo folio sigue abierto con salida posterior y el hospedaje de las noches nuevas (tarifa del sistema).
    // No cobra nada: el saldo sube y se cobra con el abono o al salir. La cerradura no cambia (el código vive hasta la salida).
    // Desayuno del folio (2.4.0): lo pactado, lo servido (y anulado) y el cambio con motivo
    async cargarDesayunosFolio() {
        const box = document.getElementById('out-desayunos');
        if (!box || !this.folioActual) return;
        box.style.display = 'none'; box.innerHTML = '';
        try {
            const { data } = await api.get(`/desayunos/folio/${this.folioActual.recepcion.RecepcionID}`);
            if (!data || !data.habilitado) return;
            const f = data.folio, t = data.tipo || {};
            const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
            const tipoDisp = t.Modo && t.Modo !== 'NINGUNO';
            if (!f.Modo && !tipoDisp && !(data.servidos || []).length) return;
            const abierto = !f.FechaSalidaReal && f.TipoAlquiler !== 'Momento';
            const puede = !window.Permisos || window.Permisos.puede('recepcion', 2);
            const pactado = !f.Modo ? 'Sin desayuno' : f.Modo === 'INCLUIDO'
                ? `Incluido x${f.Personas}` : `Opcional x${f.Personas} a $${Number(f.Precio || 0).toFixed(2)} c/u (se carga al servirlo)`;
            const btn = abierto && puede && tipoDisp ? ` <a href="#" onclick="RecepcionModule.cambiarDesayunoFolio();return false;">cambiar</a>` : '';
            const lista = (data.servidos || []).map(d => `<div style="margin-top:3px;${d.Estado === 'ANULADO' ? 'opacity:.6;text-decoration:line-through;' : ''}">` +
                `${esc(d.FechaFmt)} · x${d.Personas}${Number(d.Cargo) > 0 ? ` · $${Number(d.Cargo).toFixed(2)}` : ''} · ${esc(d.NombreUsuario || '')} ${esc(d.RegistroFmt)}` +
                `${d.Estado === 'ANULADO' ? ` · ANULADO (${esc(d.AnuladoPor)}: ${esc(d.MotivoAnulacion)})` : ''}</div>`).join('');
            box.innerHTML = `<b style="color:#975a16">☕ DESAYUNO</b> · ${pactado}${btn}${lista}`;
            box.style.display = 'block';
        } catch (_) { /* sin migración 28 o sin permiso: no se muestra */ }
    },

    async cambiarDesayunoFolio() {
        const r = this.folioActual && this.folioActual.recepcion;
        if (!r) return;
        let data;
        try { data = (await api.get(`/desayunos/folio/${r.RecepcionID}`)).data; } catch (e) { return; }
        const t = data.tipo || {}, f = data.folio;
        const hues = (f.NroAdultos || 1) + (f.NroNinos || 0);
        const tope = t.Modo === 'INCLUIDO' ? Math.min(hues, t.Personas || hues) : hues;
        const txtTipo = t.Modo === 'INCLUIDO' ? `incluido en la tarifa (hasta ${tope})` : `opcional a $${Number(t.Precio || 0).toFixed(2)} por persona y día`;
        const { value, isConfirmed } = await Swal.fire({
            title: 'DESAYUNO DEL FOLIO',
            html: `<div style="font-size:.8rem;color:#4a5568;margin-bottom:8px;">Tipo de habitación: desayuno ${txtTipo}. Lo ya servido no cambia.</div>` +
                `<label style="display:flex;gap:8px;align-items:center;justify-content:center;font-weight:800;"><input type="checkbox" id="sw-des-tomar" ${f.Modo ? 'checked' : ''}> Con desayuno</label>` +
                `<input id="sw-des-personas" type="number" min="1" max="${tope}" class="swal2-input" placeholder="Personas" value="${f.Personas || tope}">` +
                `<input id="sw-des-motivo" class="swal2-input" placeholder="Motivo del cambio (obligatorio)">`,
            showCancelButton: true, confirmButtonText: 'GUARDAR', cancelButtonText: 'CANCELAR',
            preConfirm: async () => {
                const motivo = document.getElementById('sw-des-motivo').value.trim();
                if (motivo.length < 5) { Swal.showValidationMessage('Escriba el motivo (mínimo 5 caracteres)'); return false; }
                try {
                    return (await api.put(`/desayunos/folio/${r.RecepcionID}`, { tomar: document.getElementById('sw-des-tomar').checked,
                        personas: parseInt(document.getElementById('sw-des-personas').value) || null, motivo })).data;
                } catch (e) { Swal.showValidationMessage(e.response?.data?.error || 'No se pudo guardar'); return false; }
            }
        });
        if (isConfirmed && value) { window.Toast.fire({ icon: 'success', title: value.sinCambios ? 'Sin cambios' : 'Desayuno actualizado' }); this.cargarDesayunosFolio(); }
    },

    async cargarExtensiones() {
        const box = document.getElementById('out-extensiones');
        if (!box || !this.folioActual) return;
        box.style.display = 'none'; box.innerHTML = '';
        try {
            const { data } = await api.get(`/recepcion/extension/${this.folioActual.recepcion.RecepcionID}`);
            const lista = (data.extensiones || []);
            if (!lista.length) return;
            const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
            const vigentes = lista.filter(x => !x.Anulada);
            const ultima = vigentes.length ? vigentes[vigentes.length - 1] : null;
            const puedeAnular = !window.Permisos || window.Permisos.puede('recepcion', 3);
            box.innerHTML = '<b style="color:var(--hotel-blue)"><i class="fas fa-calendar-plus"></i> EXTENSIONES</b>' + lista.map(x => {
                const u = x.TipoAlquiler === 'Periodo' ? 'mes(es)' : 'noche(s)';
                const anul = x.Anulada ? ` <span style="color:#c0392b">· ANULADA (${esc(x.AnuladaPor)}: ${esc(x.MotivoAnulacion)})</span>` : '';
                const btn = ultima && x.ExtensionID === ultima.ExtensionID && !x.CierreMaestroID && puedeAnular
                    ? ` <a href="#" style="color:#c0392b" onclick="RecepcionModule.anularExtension(${x.ExtensionID});return false;">anular</a>` : '';
                return `<div style="margin-top:4px;${x.Anulada ? 'opacity:.6;text-decoration:line-through;' : ''}">+${x.Unidades} ${u} · $${Number(x.Monto).toFixed(2)}` +
                       ` · hasta ${esc(x.SalidaNuevaFmt)} · ${esc(x.NombreUsuario)} ${esc(x.FechaFmt)}` +
                       (x.Motivo ? ` · <i>${esc(x.Motivo)}</i>` : '') + `</div>${anul}${btn}`;
            }).join('');
            box.style.display = 'block';
        } catch (_) { /* sin migración 27 o sin permiso: no se muestra */ }
    },

    async extenderEstadia() {
        if (!this.folioActual) return;
        const rec = this.folioActual.recepcion;
        const id = rec.RecepcionID;
        const esPeriodo = rec.TipoAlquiler === 'Periodo';
        const unidadTxt = esPeriodo ? 'meses' : 'noches';
        let cot = null, timer = null;
        const pedir = async () => {
            const n = parseInt(document.getElementById('ext-n').value, 10);
            const info = document.getElementById('ext-info');
            const btn = Swal.getConfirmButton();
            if (!(n >= 1)) { info.innerHTML = ''; btn.disabled = true; return; }
            info.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Calculando...';
            try {
                const { data } = await api.get(`/recepcion/extension/${id}/cotizar?unidades=${n}`);
                cot = data;
                const m = document.getElementById('ext-monto');
                if (!m.dataset.tocado) m.value = Number(data.lista).toFixed(2);
                info.innerHTML = `<div style="text-align:left;line-height:1.6">Salida actual: <b>${data.salidaAnteriorFmt}</b><br>` +
                    `Nueva salida: <b style="color:var(--hotel-blue)">${data.salidaNuevaFmt}</b><br>` +
                    `Tarifa del sistema por ${n} ${unidadTxt}: <b>$${Number(data.lista).toFixed(2)}</b>` +
                    (data.puede ? '' : `<div style="margin-top:8px;color:#c0392b;font-weight:700"><i class="fas fa-ban"></i> ${data.conflicto}</div>`) + '</div>';
                btn.disabled = !data.puede;
                revisarMonto();
            } catch (e) {
                cot = null; btn.disabled = true;
                info.innerHTML = `<span style="color:#c0392b;font-weight:700">${(e.response && e.response.data && e.response.data.error) || 'No se pudo calcular.'}</span>`;
            }
        };
        const revisarMonto = () => {
            const m = parseFloat(document.getElementById('ext-monto').value);
            const wrap = document.getElementById('ext-motivo-wrap');
            wrap.style.display = cot && m < Number(cot.lista) - 0.009 ? 'block' : 'none';
        };
        const r = await Swal.fire({
            title: 'EXTENDER ESTADÍA',
            html: `<div style="font-size:.85rem;color:#4a5568;margin-bottom:10px">Folio #${id} · ${rec.NombreFull || ''}</div>
                <label style="font-size:0.8rem;font-weight:bold;color:var(--hotel-blue);display:block;text-align:left;margin-bottom:5px;">${esPeriodo ? 'Meses (30 días) a agregar' : 'Noches a agregar'}</label>
                <input id="ext-n" type="number" min="1" max="${esPeriodo ? 12 : 60}" value="1" class="swal2-input" style="margin:0 0 12px 0;width:100%">
                <div id="ext-info" style="font-size:.85rem;margin-bottom:12px"></div>
                <label style="font-size:0.8rem;font-weight:bold;color:var(--hotel-blue);display:block;text-align:left;margin-bottom:5px;">Monto a sumar al hospedaje</label>
                <input id="ext-monto" type="number" step="0.01" min="0" class="swal2-input" style="margin:0 0 12px 0;width:100%">
                <div id="ext-motivo-wrap" style="display:none;text-align:left">
                    <label style="font-size:0.8rem;font-weight:bold;color:#c0392b;display:block;margin-bottom:5px;">Motivo (cobra menos que la tarifa del sistema)</label>
                    <input id="ext-motivo" type="text" maxlength="300" class="swal2-input" style="margin:0;width:100%" placeholder="Ej.: tarifa de cliente frecuente">
                </div>
                <div style="font-size:.72rem;color:#718096;margin-top:12px;text-align:left"><i class="fas fa-info-circle"></i> No se cobra ahora: el saldo del folio sube y se cobra con un abono o al salir. El código de la cerradura sigue igual.</div>`,
            showCancelButton: true, confirmButtonText: '<i class="fas fa-calendar-plus"></i> EXTENDER', cancelButtonText: 'CANCELAR',
            background: 'var(--hotel-bg)', focusConfirm: false,
            didOpen: () => {
                Swal.getConfirmButton().disabled = true;
                document.getElementById('ext-n').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(pedir, 350); });
                const m = document.getElementById('ext-monto');
                m.addEventListener('input', () => { m.dataset.tocado = '1'; revisarMonto(); });
                pedir();
            },
            preConfirm: async () => {
                if (!cot || !cot.puede) return false;
                const monto = parseFloat(document.getElementById('ext-monto').value);
                const motivo = document.getElementById('ext-motivo').value.trim();
                if (!(monto >= 0)) { Swal.showValidationMessage('Monto inválido'); return false; }
                if (monto < Number(cot.lista) - 0.009 && motivo.length < 5) { Swal.showValidationMessage('Indique el motivo del descuento (mínimo 5 caracteres)'); return false; }
                try {
                    const { data } = await api.post('/recepcion/extension', { recepcionId: id, unidades: cot.unidades, monto, motivo });
                    return data;
                } catch (e) {
                    Swal.showValidationMessage((e.response && e.response.data && e.response.data.error) || 'No se pudo extender');
                    return false;
                }
            }
        });
        if (!r.isConfirmed || !r.value) return;
        const d = r.value;
        await this.abrirFolioCheckout(this.habSeleccionada);
        this.cargarRack();
        const cobrar = await Swal.fire({
            icon: 'success', title: 'ESTADÍA EXTENDIDA',
            html: `Nueva salida: <b>${d.salidaNuevaFmt}</b><br>Hospedaje: $${Number(d.totalAntes).toFixed(2)} → <b>$${Number(d.totalDespues).toFixed(2)}</b>` +
                  (d.saldo > 0.009 ? `<br>Saldo del folio: <b style="color:#c0392b">$${Number(d.saldo).toFixed(2)}</b>` : ''),
            showCancelButton: d.saldo > 0.009, confirmButtonText: d.saldo > 0.009 ? '<i class="fas fa-hand-holding-usd"></i> COBRAR AHORA' : 'Entendido',
            cancelButtonText: 'COBRAR AL SALIR'
        });
        if (cobrar.isConfirmed && d.saldo > 0.009) this.registrarAbonoParcial();
    },

    async anularExtension(extensionId) {
        const r = await Swal.fire({
            icon: 'warning', title: 'ANULAR EXTENSIÓN', input: 'text', inputPlaceholder: 'Motivo (mínimo 10 caracteres)',
            text: 'La salida y el hospedaje vuelven a como estaban antes de esa extensión. Si el huésped ya la pagó, el folio quedará a favor.',
            showCancelButton: true, confirmButtonText: 'ANULAR', cancelButtonText: 'CANCELAR', confirmButtonColor: '#c0392b',
            preConfirm: async (motivo) => {
                if (String(motivo || '').trim().length < 10) { Swal.showValidationMessage('Indique el motivo (mínimo 10 caracteres)'); return false; }
                try { return (await api.post(`/recepcion/extension/${extensionId}/anular`, { motivo })).data; }
                catch (e) { Swal.showValidationMessage((e.response && e.response.data && e.response.data.error) || 'No se pudo anular'); return false; }
            }
        });
        if (!r.isConfirmed || !r.value) return;
        window.Toast.fire({ icon: 'success', title: `Extensión anulada · salida ${r.value.salidaFmt}` });
        await this.abrirFolioCheckout(this.habSeleccionada);
        this.cargarRack();
        if (r.value.saldo < -0.009) Swal.fire({ icon: 'info', title: 'FOLIO A FAVOR', text: `El huésped tiene $${Math.abs(r.value.saldo).toFixed(2)} a favor: devuélvalo desde Caja.` });
    },

    async registrarAbonoParcial() {
        if (!this.folioActual) return;
        if (!this.cajaId) return Swal.fire({icon: 'error', title: 'CAJA CERRADA', text: 'Debe aperturar caja para recibir abonos parciales.'});

        const saldoPendiente = parseFloat(document.getElementById('out-saldo-pendiente').textContent.replace('$', ''));
        if (saldoPendiente <= 0) return window.Toast.fire({icon: 'info', title: 'La cuenta no tiene saldo pendiente'});

        const { value: formValues } = await Swal.fire({
            title: 'REGISTRAR ABONO',
            html: `
                <label style="font-size:0.8rem; font-weight:bold; color:var(--hotel-blue); display:block; text-align:left; margin-bottom:5px;">Monto a Abonar (Máx $${saldoPendiente.toFixed(2)})</label>
                <input id="swal-monto" type="number" step="0.01" class="swal2-input" value="${saldoPendiente.toFixed(2)}" style="margin-bottom:15px; color:var(--hotel-success); font-weight:bold;">

                <label style="font-size:0.8rem; font-weight:bold; color:var(--hotel-blue); display:block; text-align:left; margin-bottom:5px;">Método de Pago</label>
                <select id="swal-metodo" class="swal2-input" style="margin-bottom:15px;" onchange="document.getElementById('box-voucher-abono').style.display = ((window.MetodosPago ? MetodosPago.esNoEfectivo(this.value) : (this.value == '2' || this.value == '3'))) ? 'block' : 'none'" data-metodos-pago>
                    <option value="1">EFECTIVO</option>
                    <option value="2">TRANSFERENCIA</option>
                    <option value="3">TARJETA</option>
                </select>

                <label style="font-size:0.8rem; font-weight:bold; color:var(--hotel-blue); display:block; text-align:left; margin-bottom:5px;">Referencia (Opcional)</label>
                <input id="swal-ref" type="text" class="swal2-input" placeholder="Lote / Nro. Comprobante" style="margin-bottom:15px;">

                <div id="box-voucher-abono" style="display:none; text-align:left;">
                    <label style="font-size:0.8rem; font-weight:bold; color:var(--hotel-blue); display:block; margin-bottom:5px;">Foto del Comprobante</label>
                    <input id="swal-voucher" type="file" class="swal2-file" accept="image/*,application/pdf">
                </div>
            `,
            didOpen: () => {
                // Al abrir la alerta, dispara el onchange para asegurar que se muestre/oculte bien
                document.getElementById('swal-metodo').dispatchEvent(new Event('change'));
            },
            focusConfirm: false,
            showCancelButton: true,
            confirmButtonText: '<i class="fas fa-hand-holding-usd"></i> PROCESAR ABONO',
            cancelButtonText: 'CANCELAR',
            confirmButtonColor: 'var(--hotel-success)',
            background: 'var(--hotel-bg)',
            preConfirm: () => {
                const monto = parseFloat(document.getElementById('swal-monto').value);
                const metodo = document.getElementById('swal-metodo').value;
                const ref = document.getElementById('swal-ref').value;
                const voucherFile = document.getElementById('swal-voucher').files[0];

                if (!monto || monto <= 0) { Swal.showValidationMessage('Ingrese un monto válido'); return false; }
                if (monto > saldoPendiente) { Swal.showValidationMessage('El abono no puede superar la deuda'); return false; }

                return { monto, metodoId: metodo, referencia: ref, voucherFile };
            }
        });

        if (formValues) {
            try {
                // USAR FORMDATA PARA ENVIAR EL ARCHIVO AL BACKEND
                const formData = new FormData();
                formData.append('recepcionId', this.folioActual.recepcion.RecepcionID);
                formData.append('cajaId', this.cajaId);
                formData.append('monto', formValues.monto);
                formData.append('metodoId', formValues.metodoId);
                formData.append('referencia', formValues.referencia);

                // Si subió archivo, lo adjuntamos
                if (formValues.voucherFile) {
                    formData.append('voucher', formValues.voucherFile);
                }

                // Enviamos usando multipart/form-data
                const res = await api.post('/recepcion/abono', formData, { headers: { 'Content-Type': 'multipart/form-data' } });

                if (res.data.success) {
                    await Recibos.ofrecer(res.data.movimientoId, { icon: 'success', title: 'ABONO REGISTRADO',
                        text: res.data.saldo != null ? `Saldo pendiente: $${Math.max(Number(res.data.saldo) || 0, 0).toFixed(2)}` : '' });
                    // Recargar el estado de cuenta y mantener la ventana abierta
                    await this.abrirFolioCheckout(this.habSeleccionada);
                }
            } catch (err) {
                Swal.fire({icon: 'error', title: 'ERROR', text: err.response?.data?.error || 'Fallo al procesar abono'});
            }
        }
    },

    gestionarCamposVoucherOut() {
        const metodoSelect = document.getElementById('out-metodoPago');
        const fileContainer = document.getElementById('container-voucher-out');
        if(!metodoSelect || !fileContainer) return;

        if((window.MetodosPago ? MetodosPago.esNoEfectivo(metodoSelect.value) : (metodoSelect.value == '2' || metodoSelect.value == '3'))) {
            fileContainer.style.display = 'block';
        } else {
            fileContainer.style.display = 'none';
            document.getElementById('voucherFileOut').value = '';
        }
    },

    cerrarModalCheckout() {
        document.getElementById('modalCheckout').classList.add('hidden');
        this.folioActual = null;
    },

    toggleOpcionesFactura() {
        const checkbox = document.getElementById('out-generar-factura');
        const panel = document.getElementById('panel-opciones-factura');
        if (checkbox && panel) {
            panel.style.display = checkbox.checked ? 'block' : 'none';
        }
    },

    // ==========================================
    // ====== LÓGICA DE RESERVAS (NUEVO) ======
    // ==========================================
    async cargarReservas() {
        try {
            const sedeId = localStorage.getItem('currentSedeId') || JSON.parse(localStorage.getItem('user')).SedeID;
            const res = await api.get(`/reservas/lista/${sedeId}`);
            this.reservasCache = (res.data && res.data.reservas) ? res.data.reservas : [];
            this.renderReservas();
        } catch (err) {
            console.error("Error cargando reservas", err);
            window.Toast.fire({ icon: 'error', title: 'Error cargando reservas' });
        }
    },

    filtrarReservas(filtro) {
        this.filtroReservaActivo = filtro;
        ['hoy', 'proximas', 'atrasadas', 'todas'].forEach(k => {
            const b = document.getElementById('rfiltro-' + k);
            if (b) b.classList.toggle('active', k === filtro);
        });
        this.renderReservas();
    },

    renderReservas() {
        const cont = document.getElementById('reservas-lista');
        if (!cont) return;

        const hoyStr = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
        const activos = this.reservasCache.filter(r => r.Estado === 'PENDIENTE' || r.Estado === 'CONFIRMADA');
        let lista;

        if (this.filtroReservaActivo === 'hoy') {
            lista = activos.filter(r => (r.FechaLlegada || '').slice(0, 10) === hoyStr);
        } else if (this.filtroReservaActivo === 'proximas') {
            lista = activos.filter(r => (r.FechaLlegada || '').slice(0, 10) >= hoyStr);
        } else if (this.filtroReservaActivo === 'atrasadas') {
            lista = activos.filter(r => r.EsAtrasada === 1);
        } else {
            lista = this.reservasCache.slice(); // todas
        }

        if (lista.length === 0) {
            cont.innerHTML = `
                <div class="reservas-empty">
                    <i class="fas fa-calendar-times"></i>
                    No hay reservas en esta vista.
                </div>`;
            return;
        }

        cont.innerHTML = lista.map(r => this.renderReservaCard(r)).join('');
    },

    renderReservaCard(r) {
        const atrasada = (r.EsAtrasada === 1) ? 'atrasada' : '';
        const tel = r.Telefono || '';
        const contacto = [tel ? `<i class="fas fa-phone"></i> ${tel}` : '', r.Correo ? `<i class="fas fa-envelope"></i> ${r.Correo}` : '']
            .filter(Boolean).join(' &nbsp;·&nbsp; ');

        const meta = `📅 ${r.LlegadaFmt || ''} → ${r.SalidaFmt || ''} &nbsp;·&nbsp; 🛏️ ${r.TipoNombre || 'Tipo'} &nbsp;·&nbsp; 👤 ${r.NroAdultos || 1} ad. ${r.NroNinos ? '+' + r.NroNinos + ' niños' : ''}`;

        let acciones = '';
        if (r.Estado === 'PENDIENTE' || r.Estado === 'CONFIRMADA') {
            if (r.Estado === 'PENDIENTE') {
                acciones += `<button class="btn-mini green" onclick="RecepcionModule.confirmarReserva(${r.ReservaID})"><i class="fas fa-check"></i> CONFIRMAR</button>`;
            }
            if (tel) {
                acciones += `<button class="btn-mini gold" onclick="RecepcionModule.llamarReserva('${tel}', '${(r.NombreReserva || '').replace(/'/g, '')}')"><i class="fas fa-phone"></i> LLAMAR</button>`;
            }
            acciones += `<button class="btn-mini solid-blue" onclick="RecepcionModule.checkInDesdeReserva(${r.ReservaID})"><i class="fas fa-door-open"></i> CHECK-IN</button>`;
            acciones += `<button class="btn-mini green" onclick="RecepcionModule.anticipoReserva(${r.ReservaID})"><i class="fas fa-hand-holding-usd"></i> ANTICIPO</button>`;
        } else if ((Number(r.AnticipoCaja) || 0) > 0.009 || (Number(r.AnticipoPagado) || 0) > 0.009) {
            acciones += `<button class="btn-mini" onclick="RecepcionModule.anticipoReserva(${r.ReservaID})"><i class="fas fa-hand-holding-usd"></i> ANTICIPO</button>`;
            acciones += `<button class="btn-mini red" onclick="RecepcionModule.marcarNoShow(${r.ReservaID})"><i class="fas fa-user-slash"></i> NO VINO</button>`;
            acciones += `<button class="btn-mini red" onclick="RecepcionModule.cancelarReserva(${r.ReservaID})"><i class="fas fa-times"></i> CANCELAR</button>`;
        }

        return `
            <div class="reserva-card estado-${r.Estado} ${atrasada}">
                <div class="reserva-cod"><i class="fas fa-hashtag"></i> ${r.CodigoReserva || '--'}</div>
                <div>
                    <div class="reserva-nombre">${r.NombreReserva || 'Sin nombre'}</div>
                    <div class="reserva-meta">${meta}</div>
                    ${contacto ? `<div class="reserva-contacto">${contacto}</div>` : ''}
                    ${r.Notas ? `<div class="reserva-contacto"><i class="fas fa-sticky-note"></i> ${r.Notas}</div>` : ''}
                    ${AnticiposReserva.etiqueta(r) ? `<div class="reserva-contacto"><i class="fas fa-hand-holding-usd"></i> ${AnticiposReserva.etiqueta(r)}</div>` : ''}
                </div>
                <div class="reserva-badge badge-${r.Estado}">${r.Estado}</div>
                ${acciones ? `<div class="reserva-acciones">${acciones}</div>` : ''}
            </div>
        `;
    },

    anticipoReserva(reservaId) {
        return AnticiposReserva.abrir(reservaId, { alCambiar: () => this.cargarReservas() });
    },

    llamarReserva(tel, nombre) {
        Swal.fire({
            title: `LLAMAR A ${nombre || 'CLIENTE'}`,
            html: `<div style="font-size:2rem; font-weight:900; color:var(--hotel-blue); letter-spacing:2px;"><i class="fas fa-phone"></i> ${tel}</div>
                   <p style="margin-top:15px; color:#718096; font-size:0.85rem;">Llama para confirmar si vendrá. Si no contesta o no viene, usa <b>"NO VINO"</b> para liberar el cupo.</p>`,
            confirmButtonText: 'ENTENDIDO',
            confirmButtonColor: 'var(--hotel-blue)',
            background: 'var(--hotel-bg)'
        });
    },

    async confirmarReserva(reservaId) {
        const user = JSON.parse(localStorage.getItem('user'));
        try {
            const res = await api.post('/reservas/confirmar', { reservaId, usuarioId: user.UsuarioID });
            if (res.data.success) {
                window.Toast.fire({ icon: 'success', title: 'Reserva confirmada' });
                this.cargarReservas();
            }
        } catch (err) {
            Swal.fire({ icon: 'error', title: 'ERROR', text: err.response?.data?.error || 'No se pudo confirmar' });
        }
    },

    async cancelarReserva(reservaId) {
        const user = JSON.parse(localStorage.getItem('user'));
        const { value: motivo, isConfirmed } = await Swal.fire({
            title: '¿CANCELAR RESERVA?',
            input: 'text',
            inputLabel: 'Motivo (opcional)',
            inputPlaceholder: 'Ej: el cliente desistió',
            showCancelButton: true,
            confirmButtonText: 'SÍ, CANCELAR',
            cancelButtonText: 'NO',
            confirmButtonColor: 'var(--hotel-danger)',
            background: 'var(--hotel-bg)'
        });
        if (!isConfirmed) return;
        try {
            const res = await api.post('/reservas/cancelar', { reservaId, usuarioId: user.UsuarioID, motivo: motivo || '' });
            if (res.data.success) {
                window.Toast.fire({ icon: 'success', title: 'Reserva cancelada' });
                this.cargarReservas();
            }
        } catch (err) {
            Swal.fire({ icon: 'error', title: 'ERROR', text: err.response?.data?.error || 'No se pudo cancelar' });
        }
    },

    async marcarNoShow(reservaId) {
        const user = JSON.parse(localStorage.getItem('user'));
        const confirm = await Swal.fire({
            title: '¿EL CLIENTE NO VINO?',
            html: 'La reserva se marcará como <b>NO-SHOW</b> y el cupo quedará libre para alquilar a otra persona.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'SÍ, NO VINO',
            cancelButtonText: 'ESPERAR',
            confirmButtonColor: 'var(--hotel-warning)',
            background: 'var(--hotel-bg)'
        });
        if (!confirm.isConfirmed) return;
        try {
            const res = await api.post('/reservas/noshow', { reservaId, usuarioId: user.UsuarioID });
            if (res.data.success) {
                window.Toast.fire({ icon: 'success', title: 'Marcada como No-Show' });
                this.cargarReservas();
            }
        } catch (err) {
            Swal.fire({ icon: 'error', title: 'ERROR', text: err.response?.data?.error || 'No se pudo procesar' });
        }
    },

    // Convierte una reserva en check-in real: asigna un cuarto libre del tipo y precarga el modal
    async checkInDesdeReserva(reservaId) {
        try {
            const res = await api.get(`/reservas/detalle/${reservaId}`);
            const rv = res.data.reserva;
            if (!rv) return window.Toast.fire({ icon: 'error', title: 'Reserva no encontrada' });

            // Aseguramos rack fresco para ver cuartos libres del tipo reservado
            await this.cargarRack();
            // Dormitorio (2.3.0): se ofrecen las camas libres de los dormitorios de ese tipo
            const libres = [];
            for (const h of this.unidadesRack()) {
                if (h.Categoria !== rv.TipoNombre) continue;
                if (h.EsDormitorio) {
                    if (h.Estado === 'MANTENIMIENTO') continue;
                    for (const c of (h.Camas || []).filter(c => c.Estado === 'DISPONIBLE'))
                        libres.push({ ...h, Estado: 'DISPONIBLE', CamaID: c.CamaID, CamaCodigo: c.Codigo,
                                      NroHabitacion: `${h.NroHabitacionBase} · Cama ${c.Codigo}`,
                                      PrecioDia: Number(c.PrecioDia || h.PrecioDia || 0), PrecioPeriodo: Number(c.PrecioPeriodo || h.PrecioPeriodo || 0),
                                      RecepcionID: null, Huesped: null, _clave: `${h.HabitacionID}|${c.CamaID}` });
                } else if (h.Estado === 'DISPONIBLE') libres.push({ ...h, _clave: String(h.HabitacionID) });
            }

            if (libres.length === 0) {
                return Swal.fire({
                    icon: 'warning',
                    title: 'SIN CUARTOS LIBRES',
                    html: `No hay habitaciones <b>${rv.TipoNombre || ''}</b> disponibles en este momento.<br>Revisa el rack o asigna otra cuando se libere una.`,
                    background: 'var(--hotel-bg)'
                });
            }

            // El receptionista elige cuál cuarto físico asignar
            const opciones = {};
            libres.forEach(h => { opciones[h._clave] = `Hab. ${h.NroHabitacion} (Piso ${h.Piso})`; });

            const { value: habId, isConfirmed } = await Swal.fire({
                title: 'ASIGNAR HABITACIÓN',
                html: `<p style="color:#718096; font-size:0.85rem; margin-bottom:10px;">Reserva de <b>${rv.NombreReserva}</b> · ${rv.TipoNombre || ''}</p>`,
                input: 'select',
                inputOptions: opciones,
                inputPlaceholder: 'Elige una habitación',
                showCancelButton: true,
                confirmButtonText: 'CONTINUAR AL CHECK-IN',
                cancelButtonText: 'CANCELAR',
                confirmButtonColor: 'var(--hotel-blue)',
                background: 'var(--hotel-bg)',
                inputValidator: (v) => !v ? 'Selecciona una habitación' : undefined
            });

            if (!isConfirmed || !habId) return;

            const hab = libres.find(h => h._clave === String(habId));
            if (!hab) return;
            this.habSeleccionada = hab;

            // Abrimos el modal de check-in de siempre (resetea el form)
            this.abrirCheckIn(hab);

            // Marcamos que este check-in nace de una reserva
            const inResv = document.getElementById('in-reservaId');
            if (inResv) inResv.value = reservaId;

            // Precargamos datos del huésped que ya tenía la reserva
            document.getElementById('in-documento').value = rv.Documento || '';
            document.getElementById('in-nombre').value = rv.NombreReserva || '';
            document.getElementById('in-telefono').value = rv.Telefono || '';
            document.getElementById('in-correo').value = rv.Correo || '';

            // Si tenía documento, intentamos enriquecer desde la base/padrón
            if (rv.Documento) { try { await this.buscarCliente(); } catch (e) {} }

            // Las reservas son por día: fijamos tipo "Dia" y la cantidad de noches
            const inTipoAlq = document.getElementById('in-tipoAlquiler');
            if (inTipoAlq) inTipoAlq.value = 'Dia';

            const noches = this.calcularNochesEntre(rv.FechaLlegada, rv.FechaSalida);
            const inTiempo = document.getElementById('in-tiempo');
            if (inTiempo) inTiempo.value = noches;

            const inAdultos = document.getElementById('in-adultos');
            const inNinos = document.getElementById('in-ninos');
            if (inAdultos) inAdultos.value = rv.NroAdultos || 1;
            if (inNinos) inNinos.value = rv.NroNinos || 0;

            // Lo que se le cotizó al huésped al reservar se respeta (tarifa garantizada)
            const anticipoCaja = Math.round((parseFloat(rv.AnticipoCaja) || 0) * 100) / 100;
            this.tarifaReserva = { total: parseFloat(rv.TotalEstimado) || 0, noches, codigo: rv.CodigoReserva,
                                   anticipo: anticipoCaja,
                                   anotadoSinCaja: Math.max(0, Math.round(((parseFloat(rv.AnticipoPagado) || 0) - anticipoCaja) * 100) / 100) };

            this.recalcularPrecios();

            document.getElementById('modalCheckInTitulo').textContent =
                `CHECK-IN RESERVA ${rv.CodigoReserva || ''} · HAB. ${hab.NroHabitacion}`;

            window.Toast.fire({ icon: 'info', title: 'Datos de la reserva precargados. Revisa y confirma el ingreso.' });
        } catch (err) {
            console.error(err);
            Swal.fire({ icon: 'error', title: 'ERROR', text: err.response?.data?.error || 'No se pudo iniciar el check-in' });
        }
    },

    calcularNochesEntre(llegada, salida) {
        try {
            const a = new Date((llegada || '').slice(0, 10));
            const b = new Date((salida || '').slice(0, 10));
            const n = Math.round((b - a) / 86400000);
            return Math.max(1, n);
        } catch (e) { return 1; }
    },

    // ----- Modal de Nueva Reserva (manual / teléfono) -----
    abrirModalNuevaReserva() {
        const form = document.getElementById('formNuevaReserva');
        if (form) form.reset();

        const hoy = new Date();
        const manana = new Date(); manana.setDate(manana.getDate() + 1);
        const fmt = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

        const inLleg = document.getElementById('nr-llegada');
        const inSal = document.getElementById('nr-salida');
        if (inLleg) inLleg.value = fmt(hoy);
        if (inSal) inSal.value = fmt(manana);

        const sel = document.getElementById('nr-tipo');
        if (sel) sel.innerHTML = '<option value="">-- Cargando disponibilidad... --</option>';

        document.getElementById('modalNuevaReserva').classList.remove('hidden');
        this.consultarDispReserva();
    },

    cerrarModalNuevaReserva() {
        document.getElementById('modalNuevaReserva').classList.add('hidden');
    },

    async consultarDispReserva() {
        const sedeId = localStorage.getItem('currentSedeId') || JSON.parse(localStorage.getItem('user')).SedeID;
        const desde = document.getElementById('nr-llegada').value;
        const hasta = document.getElementById('nr-salida').value;
        const sel = document.getElementById('nr-tipo');
        if (!desde || !hasta) return;

        if (hasta <= desde) {
            sel.innerHTML = '<option value="">La salida debe ser posterior a la llegada</option>';
            return;
        }

        sel.innerHTML = '<option value="">-- Consultando... --</option>';
        try {
            const res = await api.get(`/reservas/disponibilidad/${sedeId}?desde=${desde}&hasta=${hasta}`);
            const tipos = (res.data && res.data.tipos) ? res.data.tipos : [];
            const conCupo = tipos.filter(t => t.Disponibles > 0);

            if (conCupo.length === 0) {
                sel.innerHTML = '<option value="">Sin disponibilidad para esas fechas</option>';
                return;
            }

            sel.innerHTML = '<option value="">-- Elige un tipo --</option>' + conCupo.map(t =>
                `<option value="${t.TipoID}" data-total="${t.TotalEstimado}">
                    ${t.Descripcion} · $${parseFloat(t.PrecioNoche ?? t.PrecioBase).toFixed(2)}/noche · ${t.Disponibles} ${t.UnidadVenta === 'CAMA' ? 'cama(s) libre(s), precio por cama' : 'libre(s)'} · Total $${parseFloat(t.TotalEstimado).toFixed(2)}
                </option>`
            ).join('');
        } catch (err) {
            sel.innerHTML = '<option value="">Error consultando disponibilidad</option>';
            console.error(err);
        }
    },

    async guardarReservaInterna() {
        const user = JSON.parse(localStorage.getItem('user'));
        const sedeId = localStorage.getItem('currentSedeId') || user.SedeID;

        const payload = {
            sedeId: sedeId,
            usuarioId: user.UsuarioID,
            tipoId: document.getElementById('nr-tipo').value,
            nombre: document.getElementById('nr-nombre').value,
            documento: document.getElementById('nr-documento').value,
            telefono: document.getElementById('nr-telefono').value,
            correo: document.getElementById('nr-correo').value,
            fechaLlegada: document.getElementById('nr-llegada').value,
            fechaSalida: document.getElementById('nr-salida').value,
            nroAdultos: document.getElementById('nr-adultos').value,
            nroNinos: document.getElementById('nr-ninos').value,
            origen: document.getElementById('nr-origen').value,
            anticipoPagado: 0,   // el anticipo se registra en caja aparte (diálogo con método y comprobante)
            notas: document.getElementById('nr-notas').value
        };

        if (!payload.tipoId) return window.Toast.fire({ icon: 'warning', title: 'Elige un tipo de habitación disponible' });
        if (!payload.nombre || payload.nombre.trim().length < 3) return window.Toast.fire({ icon: 'warning', title: 'Ingresa el nombre de quien reserva' });

        try {
            const anticipo = parseFloat(document.getElementById('nr-anticipo').value) || 0;
            const res = await api.post('/reservas/interna', payload);
            if (res.data.success) {
                await Swal.fire({
                    icon: 'success',
                    title: 'RESERVA CREADA',
                    html: `Código: <b style="color:var(--hotel-gold); font-size:1.3rem;">${res.data.codigoReserva}</b>` +
                          (anticipo > 0 ? '<br><small>Ahora registre el anticipo en caja (método y comprobante).</small>' : ''),
                    background: 'var(--hotel-bg)'
                });
                this.cerrarModalNuevaReserva();
                this.cargarReservas();
                if (anticipo > 0 && res.data.reservaId)
                    await AnticiposReserva.abrir(res.data.reservaId, { montoSugerido: anticipo, alCambiar: () => this.cargarReservas() });
            }
        } catch (err) {
            Swal.fire({ icon: 'error', title: 'NO SE PUDO GUARDAR', text: err.response?.data?.message || err.response?.data?.error || 'Error al crear la reserva' });
        }
    },

    // ==========================================
    // LISTENERS GENERALES
    // ==========================================
    setupEventListeners() {
        const formCheckin = document.getElementById('formCheckIn');
        if (formCheckin) {
            const inNac = document.getElementById('in-nacimiento');
            if(inNac) inNac.addEventListener('change', () => this.calcularEdad());

            const inDoc = document.getElementById('in-documento');
            if(inDoc) inDoc.onkeypress = (e) => { if (e.key === 'Enter') { e.preventDefault(); this.buscarCliente(); } };

            const inMetodo = document.getElementById('in-metodoPago');
            if(inMetodo) inMetodo.addEventListener('change', () => this.gestionarCamposVoucher());

            formCheckin.onsubmit = async (e) => {
                e.preventDefault();

                const esMigracion = document.getElementById('in-es-migracion') ? document.getElementById('in-es-migracion').checked : false;
                const abono = parseFloat(document.getElementById('in-montoAbono').value) || 0;

                if (!esMigracion && abono > 0 && !this.cajaId) {
                    return Swal.fire({ icon: 'error', title: 'CAJA CERRADA', text: 'Debe aperturar su turno de caja para recibir pagos.' });
                }

                const total = parseFloat(document.getElementById('ui-total-hospedaje').textContent.replace('$',''));
                const user = JSON.parse(localStorage.getItem('user'));
                const sedeId = localStorage.getItem('currentSedeId') || user.SedeID;

                const formData = new FormData();
                formData.append('sedeId', sedeId);
                formData.append('usuarioId', user.UsuarioID);
                formData.append('cajaId', this.cajaId);
                formData.append('habitacionId', document.getElementById('in-habitacionId').value);
                formData.append('esMigracion', esMigracion);

                // 🔧 FIX MIGRACIÓN: enviar la fecha histórica al backend (antes nunca se enviaba)
                if (esMigracion) {
                    const fechaMig = document.getElementById('in-fecha-ingreso-migracion').value;
                    if (!fechaMig) {
                        return Swal.fire({ icon: 'error', title: 'FALTA LA FECHA', text: 'Seleccione la fecha de ingreso real del huésped migrado.' });
                    }
                    // Mediodía local: evita el corrimiento de día por zona horaria (UTC-5)
                    formData.append('fechaIngreso', fechaMig + 'T12:00:00');
                }

                const tipoAlquiler = document.getElementById('in-tipoAlquiler').value;
                const tiempoInput = parseInt(document.getElementById('in-tiempo').value) || 1;

                let tiempoEnvioBackend = tiempoInput;
                if (tipoAlquiler === 'Momento') {
                    const horasBase = this.habSeleccionada.HorasMomento || 3;
                    tiempoEnvioBackend = tiempoInput * horasBase;
                }

                formData.append('tipoAlquiler', tipoAlquiler);
                formData.append('tiempoAsignado', tiempoEnvioBackend);

                formData.append('totalHospedaje', total);

                // 🚗 AUTO-LINK: Vehículo y Parqueadero
                formData.append('placaVehiculo', document.getElementById('in-placa').value);
                formData.append('espacioParqueoId', document.getElementById('in-espacio-parqueo') ? document.getElementById('in-espacio-parqueo').value : '');

                formData.append('nroAdultos', document.getElementById('in-adultos').value);
                formData.append('nroNinos', document.getElementById('in-ninos').value);
                formData.append('acompanantes', JSON.stringify(this.acompanantesActuales));
                const pedDes = this.pedidoDesayuno();
                if (pedDes) formData.append('desayuno', JSON.stringify(pedDes));

                const clienteObj = {
                    Documento: document.getElementById('in-documento').value,
                    NombreFull: document.getElementById('in-nombre').value,
                    Telefono: document.getElementById('in-telefono').value,
                    Procedencia: document.getElementById('in-procedencia').value,
                    Correo: document.getElementById('in-correo').value,
                    FechaNacimiento: document.getElementById('in-nacimiento').value || null,
                    ...this.consentimientoForm()
                };
                formData.append('cliente', JSON.stringify(clienteObj));

                const pagoObj = {
                    Monto: abono,
                    MetodoID: document.getElementById('in-metodoPago').value,
                    Referencia: document.getElementById('in-referencia').value
                };
                formData.append('pago', JSON.stringify(pagoObj));

                // ====== NUEVO: si el check-in viene de una reserva, lo enviamos ======
                const reservaIdVal = document.getElementById('in-reservaId') ? document.getElementById('in-reservaId').value : '';
                if (reservaIdVal) formData.append('reservaId', reservaIdVal);
                // Dormitorio (2.3.0): la cama elegida
                if (this.habSeleccionada && this.habSeleccionada.CamaID) formData.append('camaId', this.habSeleccionada.CamaID);

                const fileInput = document.getElementById('voucherFileRec');
                if (fileInput && fileInput.files[0]) formData.append('voucher', fileInput.files[0]);

                try {
                    const res = await api.post('/recepcion/checkin', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
                    if (res.data.success) {
                        if (window.Alertas) {
                            const nomHuesped = (document.getElementById('in-nombre').value || '').trim().split(/\s+/)[0] || '';
                            const hotel = (window.App && App.sedeNombre && App.sedeNombre()) || 'nuestro hotel';
                            window.Alertas.notificar('exito',
                                `Bienvenido${nomHuesped ? ' ' + nomHuesped : ''} a ${hotel}. Le deseamos una feliz estadía. ` +
                                `Le pedimos hacer buen uso de la habitación para ayudarnos a mantener un mejor servicio. ` +
                                `Al terminar su estadía le enviaremos una breve encuesta; su opinión es muy importante para nosotros.`);
                        }
                        const txtIngreso = res.data.fechaEntradaFmt
                            ? `Ingreso registrado: ${res.data.fechaEntradaFmt}`
                            : 'La habitación ha sido ocupada.';
                        const txtAnt = res.data.anticipoAplicado > 0 ? ` · Anticipo de la reserva aplicado: $${Number(res.data.anticipoAplicado).toFixed(2)}` : '';
                        await Recibos.ofrecer(res.data.movimientoId, { title: 'INGRESO EXITOSO', text: txtIngreso + txtAnt, icon: 'success' });

                        // Cerradura inteligente: el código se genera fire-and-forget en el
                        // check-in, así que reintentamos un par de veces antes de mostrarlo.
                        this.mostrarCodigoAcceso(this.habSeleccionada.HabitacionID, res.data.camaId ? res.data.recepcionId : null);

                        this.cerrarModal();
                        await this.cargarRack();
                        // Si venía de reserva, refrescamos la agenda para que salga como CHECKIN
                        if (reservaIdVal) this.cargarReservas();
                    }
                } catch (err) {
                    const msg = err.response?.data?.error || "Error en Check-In";
                    Swal.fire({ icon: 'error', title: 'FALLO OPERATIVO', text: msg });
                }
            };
        }

        const formPOS = document.getElementById('formPagoPOS');
        if(formPOS) {
            formPOS.onsubmit = (e) => this.procesarVentaPOS(e);
        }

        const inBarra = document.getElementById('in-buscador-pos');
        if(inBarra) {
            inBarra.addEventListener('keypress', (e) => this.procesarCodigoBarras(e));
            inBarra.addEventListener('input', () => this.buscarProductoPOS());
        }

        // ====== NUEVO: listener del formulario de Nueva Reserva ======
        const formNuevaReserva = document.getElementById('formNuevaReserva');
        if (formNuevaReserva) {
            formNuevaReserva.onsubmit = (e) => { e.preventDefault(); this.guardarReservaInterna(); };
        }

        const formCheckout = document.getElementById('formCheckout');
        if(formCheckout) {
            const outMetodo = document.getElementById('out-metodoPago');
            if(outMetodo) outMetodo.addEventListener('change', () => this.gestionarCamposVoucherOut());

            const checkFactura = document.getElementById('out-generar-factura');
            if (checkFactura) {
                checkFactura.addEventListener('change', () => this.toggleOpcionesFactura());
            }

            formCheckout.onsubmit = async (e) => {
                e.preventDefault();

                const saldoPendiente = parseFloat(document.getElementById('out-saldo-pendiente').textContent.replace('$','')) || 0;

                // Monto realmente cobrado en la salida (puede ser parcial o cero)
                let cobrado = parseFloat(document.getElementById('out-montoAbono').value) || 0;
                if (cobrado < 0) cobrado = 0;
                if (cobrado > saldoPendiente) cobrado = saldoPendiente;
                const deudaRestante = +(saldoPendiente - cobrado).toFixed(2);

                if (cobrado > 0 && !this.cajaId) {
                    return Swal.fire({ icon: 'error', title: 'CAJA CERRADA', text: 'Debe aperturar caja para registrar el cobro del saldo.' });
                }

                const requiereFactura = document.getElementById('out-generar-factura') && document.getElementById('out-generar-factura').checked;

                const metodoID = document.getElementById('out-metodoPago') ? document.getElementById('out-metodoPago').value : '1';
                let formaPagoSRI = '01';
                if ((window.MetodosPago ? MetodosPago.esNoEfectivo(metodoID) : (metodoID == '2' || metodoID == '3'))) {
                    formaPagoSRI = '20';
                }

                let textoConfirmacion = requiereFactura
                    ? "La habitación pasará a estado de Limpieza, se cerrará la cuenta y se <b>EMITIRÁ FACTURA ELECTRÓNICA SRI</b>."
                    : "La habitación pasará a estado de Limpieza y se cerrará la cuenta con <b>recibo interno</b>.";

                if (deudaRestante > 0) {
                    textoConfirmacion += `<br><br><div style="background:#fff3f3; border:1px solid var(--hotel-danger); border-radius:10px; padding:10px; color:var(--hotel-danger); font-weight:bold; font-size:0.85rem;">
                        ⚠️ El cliente se va debiendo <b>$${deudaRestante.toFixed(2)}</b>.<br>
                        Se registrará como DEUDA a su nombre (saldrá en el reporte de deudores y se avisará la próxima vez que se hospede).</div>`;
                }

                const confirm = await Swal.fire({
                    title: deudaRestante > 0 ? '¿Liberar con DEUDA pendiente?' : '¿Confirmar Salida?',
                    html: textoConfirmacion,
                    icon: 'warning',
                    showCancelButton: true,
                    confirmButtonColor: deudaRestante > 0 ? '#e74c3c' : '#1a365d',
                    cancelButtonColor: '#95a5a6',
                    confirmButtonText: deudaRestante > 0 ? 'Sí, liberar y dejar deuda' : 'Sí, procesar Check-Out',
                    background: 'var(--hotel-bg)'
                });

                if (!confirm.isConfirmed) return;

                const user = JSON.parse(localStorage.getItem('user'));
                const sedeId = localStorage.getItem('currentSedeId') || user.SedeID;

                const formData = new FormData();
                formData.append('recepcionId', this.folioActual.recepcion.RecepcionID);
                formData.append('habitacionId', this.habSeleccionada.HabitacionID);
                formData.append('cajaId', this.cajaId);

                if (cobrado > 0) {
                    const pagoFinal = {
                        Monto: cobrado,
                        MetodoID: document.getElementById('out-metodoPago').value,
                        Referencia: document.getElementById('out-referencia').value
                    };
                    formData.append('pagoFinal', JSON.stringify(pagoFinal));

                    const fileInput = document.getElementById('voucherFileOut');
                    if (fileInput && fileInput.files[0]) formData.append('voucher', fileInput.files[0]);
                }

                try {
                    const res = await api.post('/recepcion/checkout', formData, { headers: { 'Content-Type': 'multipart/form-data' } });

                    if (res.data.success) {
                        if (window.Alertas) {
                            const hotel = (window.App && App.sedeNombre && App.sedeNombre()) || 'nuestro hotel';
                            window.Alertas.notificar('exito',
                                `Gracias por su visita a ${hotel}. Esperamos que su estadía haya sido excelente. ` +
                                `En breve recibirá una encuesta; sus comentarios nos ayudan a mejorar. ¡Vuelva pronto!`);
                        }
                        if (requiereFactura) {
                            Swal.fire({ title: 'Firmando Factura...', text: 'Conectando con el motor SRI...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
                            try {
                                const resFac = await api.post('/facturacion/documento/emitir-hospedaje', {
                                    RecepcionID: this.folioActual.recepcion.RecepcionID,
                                    UsuarioID: user.UsuarioID,
                                    SedeID: sedeId,
                                    FormaPago: formaPagoSRI
                                });

                                if (resFac.data.success) {
                                    await Swal.fire({ title: 'SALIDA Y FACTURACIÓN EXITOSA', text: 'El huésped se ha retirado y la factura fue firmada.', icon: 'success' });
                                }
                            } catch (errFac) {
                                const msgF = errFac.response?.data?.error || "Error al emitir factura SRI";
                                await Swal.fire({ icon: 'warning', title: 'CHECK-OUT LISTO, PERO FALLÓ FACTURA', text: msgF });
                            }
                        } else {
                            await Swal.fire({ title: res.data.conDeuda ? 'SALIDA CON DEUDA REGISTRADA' : 'SALIDA EXITOSA', text: res.data.message || 'El huésped se ha retirado. Habitación en Limpieza y Parqueadero liberado.', icon: res.data.conDeuda ? 'warning' : 'success', background: 'var(--hotel-bg)' });
                        }

                        this.cerrarModalCheckout();
                        await this.cargarRack();
                        if (res.data.movimientoId) await Recibos.ofrecer(res.data.movimientoId, { icon: 'info', title: 'RECIBO DEL PAGO FINAL',
                            text: '¿Desea imprimir el recibo del pago de salida?', confirmButtonText: 'NO, GRACIAS' });
                    }
                } catch (err) {
                    const msg = err.response?.data?.error || "Error al procesar Check-Out";
                    Swal.fire({ icon: 'error', title: 'FALLO OPERATIVO', text: msg });
                }
            };
        }
    },

    cerrarModal() { document.getElementById('modalCheckIn').classList.add('hidden'); },

    // 2.5.0: estado de cuenta del folio abierto en pantalla, estado de habitaciones y movimiento diario
    imprimirEstadoCuenta() {
        const id = this.folioActual && this.folioActual.recepcion && this.folioActual.recepcion.RecepcionID;
        if (id) Recibos.estadoCuenta(id);
    },
    imprimirHabitaciones() { Recibos.habitaciones(); },
    async pasarACuentasPorCobrar() {
        const id = this.folioActual && this.folioActual.recepcion && this.folioActual.recepcion.RecepcionID;
        if (!id || !window.CxC) return;
        const r = await window.CxC.pasarDesdeFolio(id);
        if (r) { await this.abrirFolioCheckout(this.habSeleccionada); this.cargarRack(); }
    },
    imprimirDiario() { Recibos.diario(); }
};

module.exports = RecepcionModule;