// ============================================================================
//  Panel de SOPORTE CasRodsoft (Ctrl + Alt + S) — administración del SaaS
//  Hoteles-cliente (alta, plan, módulos, licencia, estado, entrar como), pagos de
//  licencia por revisar, configuración de cobros, reporte, auditoría y versiones.
//  Usa su propio token (sessionStorage 'soporteToken'), distinto del de los hoteles.
// ============================================================================
const axiosBase = window.axios || require('axios');

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fecha = f => f ? new Date(f).toLocaleDateString('es-EC', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const fechaHora = f => f ? new Date(f).toLocaleString('es-EC', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
const dinero = n => `$${Number(n || 0).toFixed(2)}`;

const COLOR_LIC = { activo: '#16a34a', gracia: '#d97706', vencido: '#dc2626', suspendido: '#dc2626', moroso: '#dc2626', cancelado: '#64748b', provisionando: '#2563eb' };
const COLOR_SOL = { pendiente: '#d97706', esperando_pago: '#2563eb', aprobada: '#16a34a', rechazada: '#dc2626', vencida: '#64748b' };

const SoporteModule = {
    _tab: 'hoteles',
    _tenants: [],

    api() {
        const base = (window.SaaS ? SaaS.servidor() : 'http://localhost:4000') + '/api/soporte';
        const token = sessionStorage.getItem('soporteToken');
        const inst = axiosBase.create({ baseURL: base, timeout: 120000, headers: token ? { Authorization: `Bearer ${token}` } : {} });
        inst.interceptors.response.use(r => r, e => {
            if (e.response?.status === 401 && token) { sessionStorage.removeItem('soporteToken'); this.init(); }
            return Promise.reject(e);
        });
        return inst;
    },

    error(e, titulo = 'Error') {
        Swal.fire(titulo, e.response?.data?.message || e.message, 'error');
    },

    init() {
        document.getElementById('sp-btn-login').onclick = () => this.login();
        document.getElementById('sp-clave').onkeypress = (e) => { if (e.key === 'Enter') this.login(); };
        document.querySelectorAll('.sp-tabs button').forEach(b => b.onclick = () => this.cambiarTab(b.dataset.tab));
        if (sessionStorage.getItem('soporteToken')) this.mostrarPanel();
        else {
            document.getElementById('sp-login').style.display = '';
            document.getElementById('sp-panel').style.display = 'none';
            setTimeout(() => document.getElementById('sp-usuario').focus(), 50);
        }
    },

    async login() {
        try {
            const { data } = await this.api().post('/login', {
                usuario: document.getElementById('sp-usuario').value.trim(),
                password: document.getElementById('sp-clave').value
            });
            sessionStorage.setItem('soporteToken', data.token);
            sessionStorage.setItem('soporteNombre', data.nombre);
            this.mostrarPanel();
        } catch (e) { this.error(e, 'Acceso denegado'); }
    },

    salir() {
        sessionStorage.removeItem('soporteToken');
        App.init();
    },

    mostrarPanel() {
        document.getElementById('sp-login').style.display = 'none';
        document.getElementById('sp-panel').style.display = '';
        document.getElementById('sp-nombre').textContent = sessionStorage.getItem('soporteNombre') || '';
        this.cambiarTab(this._tab);
    },

    cambiarTab(tab) {
        this._tab = tab;
        document.querySelectorAll('.sp-tabs button').forEach(b => b.classList.toggle('activo', b.dataset.tab === tab));
        const c = document.getElementById('sp-contenido');
        c.innerHTML = '<p class="sp-muted"><i class="fas fa-circle-notch fa-spin"></i> Cargando...</p>';
        ({ hoteles: () => this.hoteles(), pagos: () => this.pagos(), cobros: () => this.cobros(),
           reporte: () => this.reporte(), auditoria: () => this.auditoria(), versiones: () => this.versiones() })[tab]();
    },

    // ═══════════════════════════ HOTELES ═══════════════════════════
    async hoteles() {
        try {
            const { data } = await this.api().get('/tenants');
            this._tenants = data.tenants;
            const pend = data.tenants.reduce((a, t) => a + (t.Pagos_Pendientes || 0), 0);
            document.getElementById('sp-badge-pagos').textContent = pend || '';
            const c = document.getElementById('sp-contenido');
            c.innerHTML = `
                <div class="sp-barra">
                    <input id="sp-buscar" class="sp-campo" style="max-width:320px;margin:0" placeholder="Buscar hotel, código o RUC...">
                    <button class="sp-btn-chico" style="background:#2563eb" onclick="SoporteModule.nuevoHotel()"><i class="fas fa-plus"></i> NUEVO HOTEL</button>
                </div>
                <div style="overflow:auto"><table class="sp-tabla"><thead><tr>
                    <th>Hotel</th><th>Código</th><th>Plan</th><th>Límites</th><th>Módulos</th><th>Licencia</th><th>Vence</th><th>Precio</th><th>Acciones</th>
                </tr></thead><tbody id="sp-tbody-hoteles"></tbody></table></div>`;
            document.getElementById('sp-buscar').oninput = (e) => this._pintarHoteles(e.target.value);
            this._pintarHoteles('');
        } catch (e) { this.error(e); }
    },

    _pintarHoteles(filtro) {
        const f = filtro.trim().toLowerCase();
        const lista = this._tenants.filter(t => !f || [t.Nombre_Empresa, t.Codigo, t.RUC, t.Contacto_Nombre].some(x => String(x || '').toLowerCase().includes(f)));
        document.getElementById('sp-tbody-hoteles').innerHTML = lista.map(t => {
            const lic = t.Licencia;
            const dias = t.Dias_Restantes;
            return `<tr>
                <td><b>${esc(t.Nombre_Empresa)}</b><br><span class="sp-muted">${esc(t.RUC || '')} · ${esc(t.Contacto_Nombre || '')}<br>${esc(t.Correo_Contacto || '')} ${esc(t.Telefono_Contacto || '')}</span></td>
                <td><code style="letter-spacing:1px">${esc(t.Codigo)}</code><br><span class="sp-muted">${esc(t.Nombre_BD)}</span></td>
                <td>${esc(t.Plan_Nombre)}</td>
                <td>${t.Sedes_Permitidas} sede(s)<br><span class="sp-muted">${t.Habitaciones_Permitidas ? t.Habitaciones_Permitidas + ' hab.' : 'hab. sin límite'}</span></td>
                <td>${t.Modulo_Cerraduras ? '🔐 ' : ''}${t.Modulo_WhatsApp ? '💬' : ''}${!t.Modulo_Cerraduras && !t.Modulo_WhatsApp ? '—' : ''}</td>
                <td><span class="sp-pill" style="background:${COLOR_LIC[lic] || '#64748b'}">${esc(lic.toUpperCase())}</span>
                    ${t.Pagos_Pendientes ? `<br><span class="sp-pill" style="background:#d97706;margin-top:4px;display:inline-block">${t.Pagos_Pendientes} pago(s) por revisar</span>` : ''}</td>
                <td>${fecha(t.Fecha_Vencimiento)}<br><span class="sp-muted">${dias == null ? '' : (dias < 0 ? `hace ${-dias} día(s)` : `en ${dias} día(s)`)}</span></td>
                <td>${t.Precio_Mensual != null ? dinero(t.Precio_Mensual) : '<span class="sp-muted">general</span>'}</td>
                <td><div class="sp-acciones">
                    <button class="sp-btn-chico" style="background:#16a34a" title="Entrar al sistema del hotel como soporte" onclick="SoporteModule.entrar(${t.ID_Tenant})"><i class="fas fa-sign-in-alt"></i></button>
                    <button class="sp-btn-chico" title="Detalle y usuarios" onclick="SoporteModule.detalle(${t.ID_Tenant})"><i class="fas fa-info-circle"></i></button>
                    <button class="sp-btn-chico" title="Editar plan, límites, módulos, precio" onclick="SoporteModule.editar(${t.ID_Tenant})"><i class="fas fa-pen"></i></button>
                    <button class="sp-btn-chico" title="Registrar pago / extender licencia" onclick="SoporteModule.licencia(${t.ID_Tenant})"><i class="fas fa-calendar-plus"></i></button>
                    <button class="sp-btn-chico" title="Suspender / reactivar / cancelar" onclick="SoporteModule.estado(${t.ID_Tenant})"><i class="fas fa-power-off"></i></button>
                </div></td></tr>`;
        }).join('') || '<tr><td colspan="9" class="sp-muted">No hay hoteles.</td></tr>';
    },

    _t(id) { return this._tenants.find(t => t.ID_Tenant === id); },

    async nuevoHotel() {
        const { value: v } = await Swal.fire({
            title: 'Nuevo hotel-cliente', width: 720, confirmButtonText: 'Crear hotel', showCancelButton: true,
            html: `<div class="sp-form">
                <div class="ancho"><label>Nombre comercial *</label><input id="nh-nombre"></div>
                <div><label>RUC</label><input id="nh-ruc" maxlength="13"></div>
                <div><label>Ciudad</label><input id="nh-ciudad"></div>
                <div class="ancho"><label>Dirección</label><input id="nh-dir"></div>
                <div><label>Contacto</label><input id="nh-contacto"></div>
                <div><label>Teléfono</label><input id="nh-tel"></div>
                <div class="ancho"><label>Correo (avisos de licencia)</label><input id="nh-correo" type="email"></div>
                <div><label>Usuario administrador *</label><input id="nh-usuario" value="admin"></div>
                <div><label>Nombre del administrador *</label><input id="nh-admin"></div>
                <div><label>Plan</label><select id="nh-plan"><option value="basico">Básico</option><option value="profesional">Profesional</option><option value="cadena">Cadena</option></select></div>
                <div><label>Sedes permitidas</label><input id="nh-sedes" type="number" min="1" value="1"></div>
                <div><label>Habitaciones máx. (vacío = sin límite)</label><input id="nh-habs" type="number" min="1"></div>
                <div><label>Precio mensual (vacío = general)</label><input id="nh-precio" type="number" step="0.01" min="0"></div>
                <div><label>Días de prueba</label><input id="nh-trial" type="number" min="1" value="15"></div>
                <div><label><input type="checkbox" id="nh-cerr" style="width:auto"> Módulo cerraduras</label><label><input type="checkbox" id="nh-wa" style="width:auto"> Módulo WhatsApp</label></div>
            </div>`,
            preConfirm: () => {
                const g = id => document.getElementById(id).value.trim();
                if (!g('nh-nombre') || !g('nh-usuario') || !g('nh-admin')) { Swal.showValidationMessage('Complete los campos con *'); return false; }
                return {
                    nombreEmpresa: g('nh-nombre'), ruc: g('nh-ruc'), ciudad: g('nh-ciudad'), direccion: g('nh-dir'),
                    contactoNombre: g('nh-contacto'), telefono: g('nh-tel'), correo: g('nh-correo'),
                    adminUsuario: g('nh-usuario'), adminNombre: g('nh-admin'), plan: g('nh-plan'),
                    sedesPermitidas: g('nh-sedes'), habitacionesPermitidas: g('nh-habs') || null, precioMensual: g('nh-precio'),
                    diasTrial: g('nh-trial'), moduloCerraduras: document.getElementById('nh-cerr').checked,
                    moduloWhatsApp: document.getElementById('nh-wa').checked
                };
            }
        });
        if (!v) return;
        Swal.fire({ title: 'Creando el hotel...', text: 'Base de datos propia, sede, administrador. Puede tardar un minuto.', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
        try {
            const { data } = await this.api().post('/tenants', v);
            await Swal.fire({
                icon: 'success', title: 'Hotel creado', width: 560,
                html: `<div style="text-align:left;font-size:.9rem;line-height:1.7">
                    Entregue estos datos al hotel (la clave se muestra <b>una sola vez</b>):<br><br>
                    Código del hotel: <b style="font-size:1.1rem;letter-spacing:2px">${esc(data.codigo)}</b><br>
                    Usuario: <b>${esc(data.adminUsuario)}</b><br>
                    Clave temporal: <b>${esc(data.adminClave)}</b><br>
                    <span style="color:#64748b">Base de datos: ${esc(data.nombreBD)}</span></div>`,
                confirmButtonText: 'Copiar y cerrar'
            });
            navigator.clipboard.writeText(`MasterHotel\nCódigo del hotel: ${data.codigo}\nUsuario: ${data.adminUsuario}\nClave: ${data.adminClave}`).catch(() => {});
            this.hoteles();
        } catch (e) { this.error(e, 'No se pudo crear'); }
    },

    async entrar(id) {
        const t = this._t(id);
        const r = await Swal.fire({ icon: 'question', title: `¿Entrar a "${t.Nombre_Empresa}"?`,
            text: 'Entrará como "Soporte CasRodsoft". El acceso queda registrado en la auditoría del hotel y de soporte.',
            showCancelButton: true, confirmButtonText: 'Entrar' });
        if (!r.isConfirmed) return;
        try {
            const { data } = await this.api().post(`/tenants/${id}/entrar`);
            ['currentSedeId'].forEach(k => localStorage.removeItem(k));
            localStorage.setItem('token', data.token);
            localStorage.setItem('refreshToken', data.refreshToken);
            localStorage.setItem('user', JSON.stringify(data.user));
            localStorage.setItem('hotel', JSON.stringify(data.hotel));
            if (window.socket) { window.socket.close(); window.socket = null; }
            App.user = data.user;
            if (App.isSuperAdmin()) await App.fetchSedes();
            App.renderShell();
        } catch (e) { this.error(e, 'No se pudo entrar'); }
    },

    async detalle(id) {
        const t = this._t(id);
        try {
            const [{ data: r }, { data: p }] = await Promise.all([this.api().get(`/tenants/${id}/resumen`), this.api().get(`/tenants/${id}/pagos`)]);
            const usuarios = r.listaUsuarios.map(u => `<tr><td>${esc(u.Usuario)}</td><td>${esc(u.NombreFull)}</td><td>${u.RolID}</td>
                <td><button class="swal2-styled" style="padding:3px 8px;font-size:.7rem;margin:0" onclick="SoporteModule.resetClave(${id}, ${u.UsuarioID}, '${esc(u.Usuario)}')">Resetear clave</button></td></tr>`).join('');
            const pagos = p.pagos.map(x => `<tr><td>${fecha(x.Fecha_Registro)}</td><td>${dinero(x.Monto)}</td><td>${x.Periodo_Dias} d</td><td>${esc(x.Metodo_Pago || '')}</td><td>${esc(x.Referencia || '')}</td><td>${fecha(x.Fecha_Vencimiento_Nueva)}</td></tr>`).join('');
            Swal.fire({
                title: esc(t.Nombre_Empresa), width: 820,
                html: `<div style="text-align:left;font-size:.82rem">
                    <p><b>${r.sedes}</b> sede(s) · <b>${r.habitaciones}</b> habitaciones · <b>${r.usuarios}</b> usuarios · <b>${r.estadias}</b> estadías · <b>${r.cerraduras}</b> cerraduras<br>
                    Último ingreso: ${fechaHora(r.ultimoLogin)} · Notas: ${esc(t.Notas || '—')}</p>
                    <h4 style="margin:10px 0 4px">Usuarios</h4>
                    <table style="width:100%;font-size:.78rem"><tr><th align=left>Usuario</th><th align=left>Nombre</th><th align=left>Rol</th><th></th></tr>${usuarios}</table>
                    <h4 style="margin:14px 0 4px">Pagos de licencia</h4>
                    <table style="width:100%;font-size:.78rem"><tr><th align=left>Fecha</th><th align=left>Monto</th><th align=left>Período</th><th align=left>Método</th><th align=left>Ref.</th><th align=left>Nuevo venc.</th></tr>${pagos || '<tr><td colspan=6>Sin pagos</td></tr>'}</table></div>`
            });
        } catch (e) { this.error(e); }
    },

    async resetClave(id, usuarioId, usuario) {
        const r = await Swal.fire({ icon: 'warning', title: `¿Resetear la clave de "${usuario}"?`, showCancelButton: true, confirmButtonText: 'Resetear' });
        if (!r.isConfirmed) return;
        try {
            const { data } = await this.api().post(`/tenants/${id}/usuarios/${usuarioId}/reset-clave`);
            Swal.fire({ icon: 'success', title: 'Clave temporal', html: `Usuario <b>${esc(data.usuario)}</b><br>Clave: <b style="font-size:1.1rem">${esc(data.claveTemporal)}</b>` });
        } catch (e) { this.error(e); }
    },

    async editar(id) {
        const t = this._t(id);
        const { value: v } = await Swal.fire({
            title: `Editar ${esc(t.Nombre_Empresa)}`, width: 700, showCancelButton: true, confirmButtonText: 'Guardar',
            html: `<div class="sp-form">
                <div class="ancho"><label>Nombre</label><input id="ed-nombre" value="${esc(t.Nombre_Empresa)}"></div>
                <div><label>RUC</label><input id="ed-ruc" value="${esc(t.RUC || '')}"></div>
                <div><label>Plan</label><input id="ed-plan" value="${esc(t.Plan_Nombre)}"></div>
                <div><label>Sedes permitidas</label><input id="ed-sedes" type="number" min="1" value="${t.Sedes_Permitidas}"></div>
                <div><label>Habitaciones máx. (vacío = sin límite)</label><input id="ed-habs" type="number" value="${t.Habitaciones_Permitidas || ''}"></div>
                <div><label>Precio mensual (vacío = general)</label><input id="ed-precio" type="number" step="0.01" value="${t.Precio_Mensual ?? ''}"></div>
                <div><label><input type="checkbox" id="ed-cerr" style="width:auto" ${t.Modulo_Cerraduras ? 'checked' : ''}> Módulo cerraduras</label>
                     <label><input type="checkbox" id="ed-wa" style="width:auto" ${t.Modulo_WhatsApp ? 'checked' : ''}> Módulo WhatsApp</label></div>
                <div><label>Contacto</label><input id="ed-cn" value="${esc(t.Contacto_Nombre || '')}"></div>
                <div><label>Teléfono</label><input id="ed-ct" value="${esc(t.Telefono_Contacto || '')}"></div>
                <div class="ancho"><label>Correo (avisos de licencia)</label><input id="ed-cc" value="${esc(t.Correo_Contacto || '')}"></div>
                <div class="ancho"><label>Notas internas</label><textarea id="ed-notas" rows="2">${esc(t.Notas || '')}</textarea></div>
            </div>`,
            preConfirm: () => {
                const g = x => document.getElementById(x).value.trim();
                return {
                    nombreEmpresa: g('ed-nombre'), ruc: g('ed-ruc'), plan: g('ed-plan'), sedesPermitidas: g('ed-sedes'),
                    habitacionesPermitidas: g('ed-habs') || null, precioMensual: g('ed-precio'),
                    moduloCerraduras: document.getElementById('ed-cerr').checked, moduloWhatsApp: document.getElementById('ed-wa').checked,
                    contactoNombre: g('ed-cn'), telefonoContacto: g('ed-ct'), correoContacto: g('ed-cc'), notas: g('ed-notas')
                };
            }
        });
        if (!v) return;
        try { await this.api().patch(`/tenants/${id}`, v); this.hoteles(); }
        catch (e) { this.error(e); }
    },

    async licencia(id) {
        const t = this._t(id);
        const { value: v } = await Swal.fire({
            title: `Licencia — ${esc(t.Nombre_Empresa)}`, width: 620, showCancelButton: true, confirmButtonText: 'Aplicar',
            html: `<div class="sp-form">
                <div class="ancho" style="font-size:.85rem">Vence: <b>${fecha(t.Fecha_Vencimiento)}</b> (${esc(t.Licencia)})</div>
                <div class="ancho"><label>Tipo</label><select id="li-tipo">
                    <option value="pago">Registrar pago (extiende y reactiva)</option>
                    <option value="dias">Cortesía: sumar días desde hoy (sin cobro)</option>
                    <option value="hasta">Cortesía: fijar fecha exacta (sin cobro)</option></select></div>
                <div><label>Meses (pago)</label><select id="li-meses"><option>1</option><option>3</option><option>6</option><option>12</option></select></div>
                <div><label>Monto pagado</label><input id="li-monto" type="number" step="0.01" min="0"></div>
                <div><label>Método</label><select id="li-metodo"><option>Transferencia</option><option>Depósito</option><option>PayPhone</option><option>Efectivo</option></select></div>
                <div><label>Referencia</label><input id="li-ref"></div>
                <div><label>Días (cortesía)</label><input id="li-dias" type="number" min="1" value="7"></div>
                <div><label>Hasta (cortesía)</label><input id="li-hasta" type="date"></div>
                <div class="ancho"><label>Notas</label><input id="li-notas"></div>
            </div>`,
            preConfirm: () => {
                const g = x => document.getElementById(x).value.trim();
                const tipo = g('li-tipo');
                if (tipo === 'pago' && g('li-monto') === '') { Swal.showValidationMessage('Ingrese el monto'); return false; }
                if (tipo === 'hasta' && !g('li-hasta')) { Swal.showValidationMessage('Elija la fecha'); return false; }
                return { tipo, meses: g('li-meses'), monto: g('li-monto'), metodoPago: g('li-metodo'), referencia: g('li-ref'), dias: g('li-dias'), hasta: g('li-hasta'), notas: g('li-notas') };
            }
        });
        if (!v) return;
        try {
            if (v.tipo === 'pago') await this.api().post(`/tenants/${id}/pagos`, v);
            else await this.api().patch(`/tenants/${id}/licencia`, v.tipo === 'dias' ? { dias: v.dias } : { hasta: `${v.hasta}T23:59:59` });
            Swal.fire({ icon: 'success', title: 'Licencia actualizada', timer: 1500, showConfirmButton: false });
            this.hoteles();
        } catch (e) { this.error(e); }
    },

    async estado(id) {
        const t = this._t(id);
        const { value: v } = await Swal.fire({
            title: `Estado — ${esc(t.Nombre_Empresa)}`, input: 'select', inputValue: t.Estado,
            inputOptions: { activo: 'Activo (operando)', suspendido: 'Suspendido (bloqueado; puede pagar)', moroso: 'Moroso (bloqueado; puede pagar)', cancelado: 'Cancelado (baja definitiva)' },
            showCancelButton: true, confirmButtonText: 'Cambiar'
        });
        if (!v || v === t.Estado) return;
        try { await this.api().patch(`/tenants/${id}/estado`, { estado: v }); this.hoteles(); }
        catch (e) { this.error(e); }
    },

    // ═══════════════════════════ PAGOS POR REVISAR ═══════════════════════════
    async pagos() {
        try {
            const { data } = await this.api().get('/cobros/solicitudes');
            const c = document.getElementById('sp-contenido');
            c.innerHTML = `<div style="overflow:auto"><table class="sp-tabla"><thead><tr>
                <th>Fecha</th><th>Hotel</th><th>Meses</th><th>Monto</th><th>Método</th><th>Referencia</th><th>Reportó</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>
                ${data.solicitudes.map(s => `<tr>
                    <td>${fechaHora(s.Fecha_Solicitud)}</td><td><b>${esc(s.Nombre_Empresa)}</b><br><span class="sp-muted">${esc(s.Codigo)}</span></td>
                    <td>${s.Meses}</td><td>${dinero(s.Monto)}</td><td>${esc(s.Metodo)}</td><td>${esc(s.Referencia || '—')}</td>
                    <td>${esc(s.Reportado_Por || '')}${s.Notas ? `<br><span class="sp-muted">${esc(s.Notas)}</span>` : ''}</td>
                    <td><span class="sp-pill" style="background:${COLOR_SOL[s.Estado] || '#64748b'}">${esc(s.Estado.replace('_', ' ').toUpperCase())}</span>
                        ${s.Motivo_Rechazo ? `<br><span class="sp-muted">${esc(s.Motivo_Rechazo)}</span>` : ''}</td>
                    <td><div class="sp-acciones">
                        ${s.Tiene_Comprobante ? `<button class="sp-btn-chico" title="Ver comprobante" onclick="SoporteModule.verComprobante(${s.ID_Solicitud})"><i class="fas fa-image"></i></button>` : ''}
                        ${s.Estado === 'pendiente' ? `
                            <button class="sp-btn-chico" style="background:#16a34a" title="Aprobar y renovar" onclick="SoporteModule.aprobar(${s.ID_Solicitud}, ${s.Monto})"><i class="fas fa-check"></i></button>
                            <button class="sp-btn-chico" style="background:#dc2626" title="Rechazar" onclick="SoporteModule.rechazar(${s.ID_Solicitud})"><i class="fas fa-times"></i></button>` : ''}
                        ${s.Estado === 'esperando_pago' ? `<button class="sp-btn-chico" title="Verificar en PayPhone" onclick="SoporteModule.verificar(${s.ID_Solicitud})"><i class="fas fa-sync"></i></button>` : ''}
                    </div></td></tr>`).join('') || '<tr><td colspan="9" class="sp-muted">Sin pagos reportados.</td></tr>'}
                </tbody></table></div>`;
        } catch (e) { this.error(e); }
    },

    async verComprobante(id) {
        try {
            const r = await this.api().get(`/cobros/solicitudes/${id}/comprobante`, { responseType: 'arraybuffer' });
            const tipo = r.headers['content-type'] || 'application/octet-stream';
            const url = URL.createObjectURL(new Blob([r.data], { type: tipo }));
            if (tipo.includes('pdf')) window.open(url, '_blank');
            else Swal.fire({ imageUrl: url, width: 760, title: 'Comprobante' });
        } catch (e) { this.error(e); }
    },

    async aprobar(id, monto) {
        const { value: m } = await Swal.fire({ title: 'Aprobar pago', input: 'number', inputValue: monto, inputLabel: 'Monto recibido (puede ajustarlo)',
            showCancelButton: true, confirmButtonText: 'Aprobar y renovar' });
        if (m === undefined || m === null) return;
        try {
            const { data } = await this.api().post(`/cobros/solicitudes/${id}/aprobar`, { monto: m });
            Swal.fire({ icon: 'success', title: 'Pago aprobado', text: `Nueva fecha de vencimiento: ${fecha(data.fechaVencimiento)}` });
            this.pagos();
        } catch (e) { this.error(e); }
    },

    async rechazar(id) {
        const { value: motivo } = await Swal.fire({ title: 'Rechazar pago', input: 'text', inputLabel: 'Motivo (el hotel lo verá)', showCancelButton: true,
            inputValidator: v => !v && 'Escriba el motivo' });
        if (!motivo) return;
        try { await this.api().post(`/cobros/solicitudes/${id}/rechazar`, { motivo }); this.pagos(); }
        catch (e) { this.error(e); }
    },

    async verificar(id) {
        try { const { data } = await this.api().post(`/cobros/solicitudes/${id}/verificar`); Swal.fire('PayPhone', `Estado: ${data.estado}`, 'info'); this.pagos(); }
        catch (e) { this.error(e); }
    },

    // ═══════════════════════════ COBROS ═══════════════════════════
    async cobros() {
        try {
            const { data } = await this.api().get('/cobros/config');
            const k = data.config;
            const cuentas = (k.cuentas.length ? k.cuentas : [{}]).concat([{}]);
            const c = document.getElementById('sp-contenido');
            c.innerHTML = `
                <div style="max-width:900px">
                <label><input type="checkbox" id="co-activo" ${k.activo ? 'checked' : ''}> Cobros en línea activos (los hoteles ven las opciones de pago)</label>
                <div class="sp-grid" style="margin-top:14px">
                    <div><label class="sp-muted">Precio mensual general</label><input id="co-precio" class="sp-campo" type="number" step="0.01" value="${k.precio_mensual}"></div>
                    <div><label class="sp-muted">Descuento 3 meses (%)</label><input id="co-d3" class="sp-campo" type="number" value="${k.descuentos[3]}"></div>
                    <div><label class="sp-muted">Descuento 6 meses (%)</label><input id="co-d6" class="sp-campo" type="number" value="${k.descuentos[6]}"></div>
                    <div><label class="sp-muted">Descuento 12 meses (%)</label><input id="co-d12" class="sp-campo" type="number" value="${k.descuentos[12]}"></div>
                </div>
                <h4>Cuentas bancarias (el hotel elige a cuál transferir)</h4>
                <div id="co-cuentas">${cuentas.map((x, i) => `
                    <div class="sp-grid co-cuenta" style="grid-template-columns:repeat(5,1fr);margin-bottom:6px">
                        <input class="sp-campo" data-k="banco" placeholder="Banco" value="${esc(x.banco || '')}">
                        <input class="sp-campo" data-k="tipo" placeholder="Ahorros / Corriente" value="${esc(x.tipo || '')}">
                        <input class="sp-campo" data-k="numero" placeholder="N.º de cuenta" value="${esc(x.numero || '')}">
                        <input class="sp-campo" data-k="titular" placeholder="Titular" value="${esc(x.titular || '')}">
                        <input class="sp-campo" data-k="identificacion" placeholder="RUC / CI" value="${esc(x.identificacion || '')}">
                    </div>`).join('')}</div>
                <h4>PayPhone</h4>
                <div class="sp-grid">
                    <div><label class="sp-muted">Modo</label><select id="co-ppmodo" class="sp-campo">
                        <option value="link" ${k.payphone_modo === 'link' ? 'selected' : ''}>Link fijo (el hotel reporta el pago)</option>
                        <option value="api" ${k.payphone_modo === 'api' ? 'selected' : ''}>API: monto exacto + confirmación automática</option></select></div>
                    <div><label class="sp-muted">Link fijo</label><input id="co-pplink" class="sp-campo" value="${esc(k.payphone_link)}"></div>
                    <div><label class="sp-muted">Token API</label><input id="co-pptoken" class="sp-campo" value="${esc(k.payphone_token)}"></div>
                    <div><label class="sp-muted">Store ID</label><input id="co-ppstore" class="sp-campo" value="${esc(k.payphone_store_id)}"></div>
                </div>
                <h4>Contacto e instrucciones</h4>
                <div class="sp-grid">
                    <div><label class="sp-muted">WhatsApp de soporte</label><input id="co-wa" class="sp-campo" value="${esc(k.whatsapp)}"></div>
                    <div><label class="sp-muted">Correo de soporte</label><input id="co-correo" class="sp-campo" value="${esc(k.correo)}"></div>
                </div>
                <textarea id="co-instr" class="sp-campo" rows="3" placeholder="Instrucciones para el hotel (aparecen junto a las cuentas)">${esc(k.instrucciones)}</textarea>
                <button class="sp-btn sp-azul" style="max-width:300px" onclick="SoporteModule.guardarCobros()">GUARDAR COBROS</button>
                </div>`;
        } catch (e) { this.error(e); }
    },

    async guardarCobros() {
        const g = x => document.getElementById(x).value.trim();
        const cuentas = [...document.querySelectorAll('.co-cuenta')].map(f => Object.fromEntries([...f.querySelectorAll('[data-k]')].map(i => [i.dataset.k, i.value.trim()])));
        try {
            await this.api().put('/cobros/config', {
                activo: document.getElementById('co-activo').checked, precio_mensual: g('co-precio'),
                descuentos: { 3: g('co-d3'), 6: g('co-d6'), 12: g('co-d12') }, cuentas,
                payphone_modo: g('co-ppmodo'), payphone_link: g('co-pplink'), payphone_token: g('co-pptoken'), payphone_store_id: g('co-ppstore'),
                whatsapp: g('co-wa'), correo: g('co-correo'), instrucciones: g('co-instr')
            });
            Swal.fire({ icon: 'success', title: 'Cobros guardados', timer: 1500, showConfirmButton: false });
            this.cobros();
        } catch (e) { this.error(e); }
    },

    // ═══════════════════════════ REPORTE / AUDITORÍA / VERSIONES ═══════════════════════════
    async reporte() {
        try {
            const { data } = await this.api().get('/reporte');
            const r = data.resumen;
            document.getElementById('sp-contenido').innerHTML = `
                <div class="sp-grid">
                    <div class="sp-kpi"><span class="sp-muted">Hoteles activos</span><b>${r.activos}</b></div>
                    <div class="sp-kpi"><span class="sp-muted">Por vencer (7 días)</span><b style="color:#fbbf24">${r.porVencer7d}</b></div>
                    <div class="sp-kpi"><span class="sp-muted">Vencidos</span><b style="color:#f87171">${r.vencidos}</b></div>
                    <div class="sp-kpi"><span class="sp-muted">Suspendidos</span><b style="color:#f87171">${r.suspendidos}</b></div>
                    <div class="sp-kpi"><span class="sp-muted">Ingresos del mes</span><b style="color:#4ade80">${dinero(r.ingresosMes)}</b></div>
                    <div class="sp-kpi"><span class="sp-muted">Pagos por revisar</span><b>${r.pagosPendientes}</b></div>
                </div>
                <h4>Ingresos por mes</h4>
                <table class="sp-tabla" style="max-width:500px"><tr><th>Mes</th><th>Pagos</th><th>Total</th></tr>
                ${data.ingresosPorMes.map(m => `<tr><td>${m.mes}</td><td>${m.pagos}</td><td>${dinero(m.total)}</td></tr>`).join('') || '<tr><td colspan=3 class="sp-muted">Sin pagos</td></tr>'}</table>`;
        } catch (e) { this.error(e); }
    },

    async auditoria() {
        try {
            const { data } = await this.api().get('/auditoria');
            document.getElementById('sp-contenido').innerHTML = `<table class="sp-tabla"><tr><th>Fecha</th><th>Soporte</th><th>Acción</th><th>Hotel</th><th>Detalle</th><th>IP</th></tr>
                ${data.registros.map(a => `<tr><td>${fechaHora(a.Fecha)}</td><td>${esc(a.Soporte)}</td><td><b>${esc(a.Accion)}</b></td>
                <td>${esc(a.Nombre_Empresa || '—')}</td><td>${esc(a.Detalle || '')}</td><td class="sp-muted">${esc(a.IP || '')}</td></tr>`).join('')}</table>`;
        } catch (e) { this.error(e); }
    },

    async versiones() {
        try {
            const { data } = await this.api().get('/versiones');
            const v = data.versiones;
            const campo = (id, lbl, val) => `<div><label class="sp-muted">${lbl}</label><input id="${id}" class="sp-campo" value="${esc(val || '')}"></div>`;
            document.getElementById('sp-contenido').innerHTML = `<div style="max-width:900px">
                <p class="sp-muted">Al subir una versión nueva a casrodsoft.com/downloads/masterhotel-saas/, Windows se actualiza sola.
                   Suba "mínima" solo cuando el servidor deje de ser compatible con versiones viejas (las bloquea).</p>
                <h4>Escritorio (Windows / Mac)</h4><div class="sp-grid">
                    ${campo('ve-min', 'Versión mínima', v.escritorio.minima)}${campo('ve-act', 'Última versión', v.escritorio.actual)}</div>
                <div class="sp-grid">${campo('ve-win', 'Descarga Windows', v.escritorio.url_windows)}${campo('ve-arm', 'Descarga Mac Apple (arm64)', v.escritorio.url_mac_arm)}${campo('ve-intel', 'Descarga Mac Intel', v.escritorio.url_mac_intel)}</div>
                <h4>Android</h4><div class="sp-grid">${campo('va-min', 'Versión mínima', v.android.minima)}${campo('va-act', 'Última versión', v.android.actual)}${campo('va-url', 'Descarga APK', v.android.url)}</div>
                <h4>Agente de cerraduras</h4><div class="sp-grid">${campo('vg-act', 'Última versión', v.agente.actual)}${campo('vg-url', 'Descarga del instalador', v.agente.url)}</div>
                <textarea id="ve-notas" class="sp-campo" rows="2" placeholder="Notas de la versión">${esc(v.notas)}</textarea>
                <button class="sp-btn sp-azul" style="max-width:300px" onclick="SoporteModule.guardarVersiones()">GUARDAR VERSIONES</button></div>`;
        } catch (e) { this.error(e); }
    },

    async guardarVersiones() {
        const g = x => document.getElementById(x).value.trim();
        try {
            await this.api().put('/versiones', {
                escritorio: { minima: g('ve-min'), actual: g('ve-act'), url_windows: g('ve-win'), url_mac_arm: g('ve-arm'), url_mac_intel: g('ve-intel') },
                android: { minima: g('va-min'), actual: g('va-act'), url: g('va-url') },
                agente: { actual: g('vg-act'), url: g('vg-url') }, notas: g('ve-notas')
            });
            Swal.fire({ icon: 'success', title: 'Versiones guardadas', timer: 1500, showConfirmButton: false });
        } catch (e) { this.error(e); }
    },

    async cambiarMiClave() {
        const { value: v } = await Swal.fire({
            title: 'Cambiar mi clave de soporte', showCancelButton: true,
            html: '<input id="mc-a" type="password" class="swal2-input" placeholder="Clave actual"><input id="mc-n" type="password" class="swal2-input" placeholder="Clave nueva (mín. 10)">',
            preConfirm: () => ({ actual: document.getElementById('mc-a').value, nueva: document.getElementById('mc-n').value })
        });
        if (!v) return;
        try { await this.api().post('/mi-clave', v); Swal.fire({ icon: 'success', title: 'Clave cambiada', timer: 1500, showConfirmButton: false }); }
        catch (e) { this.error(e); }
    }
};

module.exports = SoporteModule;
