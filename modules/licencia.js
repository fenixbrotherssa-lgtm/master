// Licencia del hotel (SaaS): días restantes y renovación — PayPhone (confirmación
// automática) o transferencia con comprobante (la aprueba soporte de CasRodsoft).
// Funciona dentro del sistema (token normal) y también ANTES de entrar, con el token
// de pago que recibe un administrador cuyo hotel venció (SaaS.mostrarPantallaPago).
const api = require('./api');

const fmtFecha = f => f ? new Date(f).toLocaleDateString('es-EC', { day: '2-digit', month: 'long', year: 'numeric' }) : '—';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const LicenciaModule = {
    _tokenPago: null,
    _meses: 1,
    _poll: null,

    _cfg() {
        return this._tokenPago ? { headers: { Authorization: `Bearer ${this._tokenPago}` } } : {};
    },

    async init(opts = {}) {
        this._tokenPago = opts.tokenPago || sessionStorage.getItem('tokenPago') || null;
        clearInterval(this._poll);
        document.getElementById('lic-btn-payphone').onclick = () => this.pagarPayphone();
        document.getElementById('lic-btn-reportar').onclick = () => this.reportar();
        await this.cargar();
    },

    async cargar() {
        try {
            const [est, op] = await Promise.all([
                api.get('/licencia/estado', this._cfg()),
                api.get('/licencia/opciones', this._cfg())
            ]);
            this._pintarEstado(est.data);
            this._pintarOpciones(op.data);
        } catch (e) {
            Swal.fire('Error', e.response?.data?.message || 'No se pudo cargar la licencia.', 'error');
        }
    },

    _pintarEstado(d) {
        const el = document.getElementById('lic-estado');
        if (!d || !d.fechaVencimiento) { el.textContent = 'Sin información'; return; }
        let color = '#27ae60', txt = `Vigente hasta el ${fmtFecha(d.fechaVencimiento)} (${d.dias} día(s))`;
        if (d.vencida) { color = '#c0392b'; txt = `VENCIDA el ${fmtFecha(d.fechaVencimiento)}` + (d.diasGraciaRestantes ? ` — ${d.diasGraciaRestantes} día(s) de gracia` : ''); }
        else if (d.dias <= 7) { color = '#e67e22'; }
        if (d.estado && d.estado !== 'activo') { color = '#c0392b'; txt = `Cuenta ${d.estado.toUpperCase()}`; }
        el.style.color = color;
        el.textContent = txt;
    },

    _pintarOpciones(d) {
        document.getElementById('lic-hotel').textContent = d.hotel || (window.SaaS && SaaS.hotel()?.nombre) || '';
        if (!d.activo) {
            document.getElementById('lic-inactivo').style.display = '';
            document.getElementById('lic-contacto').innerHTML = [d.whatsapp && `WhatsApp: ${esc(d.whatsapp)}`, d.correo && `Correo: ${esc(d.correo)}`].filter(Boolean).join('<br>') || 'soporte de CasRodsoft';
            return;
        }
        document.getElementById('lic-activo').style.display = '';
        const cont = document.getElementById('lic-opciones');
        cont.innerHTML = d.opciones.map(o => `
            <div class="lic-op ${o.meses === this._meses ? 'sel' : ''}" data-meses="${o.meses}">
                <small>${o.meses} ${o.meses === 1 ? 'MES' : 'MESES'}</small>
                <b>$${o.total.toFixed(2)}</b>
                ${o.descuento_pct ? `<span class="lic-desc">-${o.descuento_pct}% (antes $${o.subtotal.toFixed(2)})</span>` : '<span class="lic-desc">&nbsp;</span>'}
            </div>`).join('');
        cont.querySelectorAll('.lic-op').forEach(x => x.onclick = () => {
            this._meses = parseInt(x.dataset.meses);
            cont.querySelectorAll('.lic-op').forEach(y => y.classList.toggle('sel', y === x));
        });

        const btnPP = document.getElementById('lic-btn-payphone');
        if (d.payphoneApi) {
            btnPP.style.display = '';
        } else if (d.payphoneLink) {
            btnPP.innerHTML = '<i class="fas fa-credit-card"></i> ABRIR LINK DE PAGO PAYPHONE';
            btnPP.onclick = () => require('electron').shell.openExternal(d.payphoneLink);
            document.getElementById('lic-payphone-estado').textContent = 'Después de pagar, reporte el pago con el número de autorización (columna derecha, método PayPhone).';
            this._payphoneLink = true;
        } else {
            btnPP.closest('.lic-card').style.display = 'none';
        }

        document.getElementById('lic-cuentas').innerHTML = (d.cuentas || []).map(c => `
            <div class="lic-cuenta"><b>${esc(c.banco)}</b> — ${esc(c.tipo)}<br>N.º ${esc(c.numero)}<br>
            ${esc(c.titular)}${c.identificacion ? ` · ${esc(c.identificacion)}` : ''}</div>`).join('') || '<p class="lic-ayuda">Sin cuentas configuradas.</p>';
        document.getElementById('lic-instrucciones').textContent = d.instrucciones || '';

        const COLORES = { pendiente: '#e67e22', esperando_pago: '#3498db', aprobada: '#27ae60', rechazada: '#c0392b', vencida: '#7f8c8d' };
        document.getElementById('lic-solicitudes').innerHTML = (d.solicitudes || []).length
            ? `<table class="lic-tabla"><tr><th>Fecha</th><th>Meses</th><th>Monto</th><th>Método</th><th>Referencia</th><th>Estado</th></tr>
               ${d.solicitudes.map(s => `<tr><td>${esc(s.Fecha)}</td><td>${s.Meses}</td><td>$${Number(s.Monto).toFixed(2)}</td>
               <td>${esc(s.Metodo)}</td><td>${esc(s.Referencia || '—')}</td>
               <td><span class="lic-badge" style="background:${COLORES[s.Estado] || '#7f8c8d'}">${esc(s.Estado.replace('_', ' ').toUpperCase())}</span>
               ${s.Motivo_Rechazo ? `<br><small>${esc(s.Motivo_Rechazo)}</small>` : ''}</td></tr>`).join('')}</table>`
            : '<p class="lic-ayuda">Todavía no hay pagos reportados.</p>';
    },

    async pagarPayphone() {
        const btn = document.getElementById('lic-btn-payphone');
        const est = document.getElementById('lic-payphone-estado');
        btn.disabled = true;
        try {
            const { data } = await api.post('/licencia/payphone/iniciar', { meses: this._meses }, this._cfg());
            require('electron').shell.openExternal(data.payUrl);
            est.innerHTML = `<i class="fas fa-circle-notch fa-spin"></i> Esperando la confirmación de PayPhone ($${data.monto.toFixed(2)})...`;
            let vueltas = 0;
            clearInterval(this._poll);
            this._poll = setInterval(async () => {
                if (++vueltas > 160) { clearInterval(this._poll); btn.disabled = false; est.textContent = 'No recibimos la confirmación. Si pagó, soporte lo verificará.'; return; }
                try {
                    const r = await api.get(`/licencia/payphone/estado/${data.idSolicitud}`, this._cfg());
                    if (r.data.estado === 'aprobada') {
                        clearInterval(this._poll);
                        await Swal.fire({ icon: 'success', title: '¡Pago recibido!', text: `Licencia renovada hasta el ${fmtFecha(r.data.fechaVencimiento)}.` });
                        this._despuesDePagar();
                    } else if (['rechazada', 'vencida'].includes(r.data.estado)) {
                        clearInterval(this._poll);
                        btn.disabled = false;
                        est.textContent = r.data.estado === 'rechazada' ? 'PayPhone no aprobó el pago. Puede intentarlo de nuevo.' : 'El link de pago venció.';
                    }
                } catch (_) { /* reintenta */ }
            }, 6000);
        } catch (e) {
            btn.disabled = false;
            Swal.fire('PayPhone', e.response?.data?.message || 'No se pudo iniciar el pago.', 'error');
        }
    },

    async reportar() {
        const ref = document.getElementById('lic-referencia').value.trim();
        const archivo = document.getElementById('lic-comprobante').files[0];
        if (!ref && !archivo) return Swal.fire('Falta el comprobante', 'Ingrese el número de comprobante o adjunte la imagen del pago.', 'warning');
        const fd = new FormData();
        fd.append('meses', this._meses);
        fd.append('metodo', this._payphoneLink ? 'PayPhone' : 'Transferencia');
        fd.append('referencia', ref);
        fd.append('notas', document.getElementById('lic-notas').value.trim());
        if (archivo) fd.append('comprobante', archivo);
        const btn = document.getElementById('lic-btn-reportar');
        btn.disabled = true;
        try {
            const cfg = this._cfg();
            cfg.headers = { ...(cfg.headers || {}), 'Content-Type': 'multipart/form-data' };
            const { data } = await api.post('/licencia/reportar-pago', fd, cfg);
            await Swal.fire({ icon: 'success', title: 'Pago reportado', text: `Total $${data.monto.toFixed(2)}. Soporte lo revisará y la licencia se renovará al aprobarlo.` });
            document.getElementById('lic-referencia').value = '';
            document.getElementById('lic-comprobante').value = '';
            this.cargar();
        } catch (e) {
            Swal.fire('Error', e.response?.data?.message || 'No se pudo reportar el pago.', 'error');
        } finally {
            btn.disabled = false;
        }
    },

    _despuesDePagar() {
        if (this._tokenPago && window.SaaS) {
            Swal.fire({ icon: 'info', title: 'Ya puede ingresar', text: 'Vuelva a iniciar sesión con su usuario y clave.' })
                .then(() => SaaS.salirPantallaPago());
        } else {
            this.cargar();
            if (window.SaaS) SaaS.revisarLicencia();
        }
    }
};

module.exports = LicenciaModule;
