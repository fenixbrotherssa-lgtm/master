/* ============================================================================
 *  cxc.js — Cuentas por cobrar y empresas con convenio (2.5.0). Mismo archivo en
 *  on-premise y SaaS. Pantalla views/cxc.html (window.CxcModule) y el diálogo
 *  compartido window.CxC.pasarDesdeFolio(recepcionId) que usan Recepción (folio)
 *  y Reportes (deudores): pasa el saldo del folio a una empresa o al huésped.
 * ========================================================================== */
const api = require('./api');
const Recibos = require('./recibos');
const PT = require('./printTicket');

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const din = n => `$${(Number(n) || 0).toFixed(2)}`;
const toast = (icon, title) => (window.Toast ? window.Toast.fire({ icon, title }) : Swal.fire({ icon, title, timer: 1800, showConfirmButton: false }));
const errMsg = (e, d) => (e && e.response && e.response.data && e.response.data.error) || (e && e.message) || d;

function usuario() { try { return JSON.parse(localStorage.getItem('user')) || {}; } catch (e) { return {}; } }
function sedeActual() { const u = usuario(); return localStorage.getItem('currentSedeId') || u.SedeID || ''; }
function esAdmin() { return parseInt(usuario().RolID, 10) === 1; }
function hoyTxt() { const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; }
function mesTxt(delta) {
    const n = new Date(); const d = new Date(n.getFullYear(), n.getMonth() + (delta || 0), 1);
    const ult = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    const f = x => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    return { desde: f(d), hasta: f(ult) };
}
async function cajaAbierta() {
    try {
        const u = usuario();
        const { data } = await api.get(`/caja/estado/${u.UsuarioID}/${sedeActual()}`);
        return data.abierta ? data.caja.CajaID : null;
    } catch (_) { return null; }
}
const COLOR = { PENDIENTE: '#d69e2e', VENCIDA: '#e53e3e', PAGADA: '#38a169', ANULADA: '#a0aec0' };
const badge = e => `<span style="background:${COLOR[e] || '#718096'};color:#fff;border-radius:8px;padding:2px 8px;font-size:.68rem;font-weight:800;">${e}</span>`;

// ---------------------------------------------------------------------------- diálogo compartido
async function pasarDesdeFolio(recepcionId) {
    let info, empresas;
    try {
        info = (await api.get(`/cxc/folio/${recepcionId}`)).data;
        empresas = (await api.get(`/cxc/empresas/${info.folio.SedeID}`)).data;
    } catch (e) { Swal.fire({ icon: 'error', title: 'CUENTAS POR COBRAR', text: errMsg(e, 'No se pudo cargar el folio.') }); return null; }
    const f = info.folio;
    const saldo = Math.max(Number(f.Saldo) || 0, 0);
    const ops = empresas.map(e => `<option value="${e.EmpresaID}" ${String(e.EmpresaID) === String(f.EmpresaID) ? 'selected' : ''}>${esc(e.RazonSocial)}${e.RUC ? ' - ' + esc(e.RUC) : ''}</option>`).join('');
    const previas = info.cuentas.length ? `<div style="text-align:left;font-size:.75rem;color:#4a5568;margin-top:8px;"><b>Ya pasado a cuentas por cobrar:</b><br>${
        info.cuentas.map(c => `N° ${c.CxcID} · ${c.Emision} · ${esc(c.Empresa || 'huésped')} · ${din(c.Monto)}${c.Estado === 'ANULADA' ? ' (anulada)' : ` · saldo ${din(c.Saldo)}`}`).join('<br>')}</div>` : '';
    const r = await Swal.fire({
        title: 'CUENTA POR COBRAR',
        width: 560,
        html: `<div style="text-align:left;font-size:.85rem;">
                 <div><b>Folio #${f.RecepcionID}</b> · Hab. ${esc(f.NroHabitacion)} · ${esc(f.Cliente || '')}</div>
                 <div style="margin:4px 0 10px;">Saldo pendiente del folio: <b style="color:#e53e3e;">${din(saldo)}</b></div>
                 <label style="font-weight:700;font-size:.78rem;">¿A quién se le cobra?</label>
                 <select id="cxc-quien" class="swal2-input" style="margin:4px 0 10px;width:100%;">
                    <option value="">El huésped (${esc(f.Cliente || '')})</option>${ops}
                 </select>
                 ${empresas.length ? '' : '<div style="font-size:.72rem;color:#718096;margin:-6px 0 10px;">No hay empresas registradas: créelas en Cuentas por cobrar → Empresas.</div>'}
                 <label style="font-weight:700;font-size:.78rem;">Monto que pasa a cuentas por cobrar</label>
                 <input id="cxc-monto" type="number" step="0.01" min="0" max="${saldo.toFixed(2)}" class="swal2-input" style="margin:4px 0 10px;width:100%;" value="${saldo.toFixed(2)}" ${saldo > 0 ? '' : 'disabled'}>
                 <label style="font-weight:700;font-size:.78rem;">Vence (opcional; por defecto, los días de crédito de la empresa)</label>
                 <input id="cxc-vence" type="date" class="swal2-input" style="margin:4px 0 10px;width:100%;">
                 <label style="font-weight:700;font-size:.78rem;">Nota (opcional)</label>
                 <input id="cxc-nota" type="text" maxlength="300" class="swal2-input" style="margin:4px 0 0;width:100%;" placeholder="Orden de compra, autorizado por...">
                 ${previas}
               </div>`,
        showCancelButton: true, cancelButtonText: 'Cancelar',
        confirmButtonText: saldo > 0 ? '<i class="fas fa-file-invoice-dollar"></i> PASAR A CUENTAS POR COBRAR' : 'SOLO ASOCIAR LA EMPRESA',
        showDenyButton: saldo > 0, denyButtonText: 'Solo asociar la empresa', denyButtonColor: '#718096',
        preConfirm: () => {
            const monto = parseFloat(document.getElementById('cxc-monto').value);
            const out = { empresaId: document.getElementById('cxc-quien').value || null, monto,
                          fechaVencimiento: document.getElementById('cxc-vence').value || null, nota: document.getElementById('cxc-nota').value };
            if (saldo > 0) {
                if (!(monto > 0)) { Swal.showValidationMessage('Escriba un monto mayor que cero.'); return false; }
                if (monto > saldo + 0.001) { Swal.showValidationMessage(`El monto no puede superar el saldo (${din(saldo)}).`); return false; }
            }
            return out;
        },
        preDeny: () => ({ empresaId: document.getElementById('cxc-quien').value || null })
    });
    try {
        if (r.isDenied || (r.isConfirmed && !(saldo > 0))) {
            const empresaId = r.value.empresaId;
            await api.post('/cxc/folio/empresa', { recepcionId: f.RecepcionID, empresaId });
            toast('success', empresaId ? 'Estadía asociada a la empresa' : 'Estadía sin empresa');
            return { asociada: true };
        }
        if (!r.isConfirmed) return null;
        const { data } = await api.post('/cxc/transferir', { recepcionId: f.RecepcionID, ...r.value });
        await Swal.fire({ icon: 'success', title: 'PASADO A CUENTAS POR COBRAR',
            text: `Cuenta N° ${data.cxcId}. El folio queda con saldo ${din(Math.max(data.saldoFolio || 0, 0))} y sale de deudores.` });
        return data;
    } catch (e) { Swal.fire({ icon: 'error', title: 'CUENTAS POR COBRAR', text: errMsg(e, 'No se pudo completar.') }); return null; }
}

// ---------------------------------------------------------------------------- impresión
function htmlCuenta(d, cobros, sede) {
    const c = d;
    let h = `<div class="t-center"><div class="t-title">${esc(sede.NombreComercial || 'HOTEL')}</div>${sede.RUC_NIT ? `<div class="t-sm">RUC: ${esc(sede.RUC_NIT)}</div>` : ''}</div><hr class="t-hr">
        <div class="t-center t-b">ESTADO DE CUENTA POR COBRAR</div><div class="t-center t-sm">N° ${c.CxcID}</div><hr class="t-hr">`;
    h += c.Empresa ? `<div><b>Empresa:</b> ${esc(c.Empresa)}</div>${c.RUC ? `<div class="t-row"><span>RUC:</span><span>${esc(c.RUC)}</span></div>` : ''}<div class="t-row"><span>Huésped:</span><span>${esc(c.Cliente || '')}</span></div>`
        : `<div><b>Cliente:</b> ${esc(c.Cliente || '')}</div>${c.Documento ? `<div class="t-row"><span>C.I.:</span><span>${esc(c.Documento)}</span></div>` : ''}`;
    if (c.NroHabitacion) h += `<div class="t-row"><span>Habitación:</span><span>${esc(c.NroHabitacion)} (${esc(c.Entrada || '')} - ${esc(c.Salida || '')})</span></div>`;
    h += `<div class="t-row"><span>Emitida:</span><span>${esc(c.Emision)}</span></div>${c.Vence ? `<div class="t-row"><span>Vence:</span><span>${esc(c.Vence)}</span></div>` : ''}`;
    h += `<hr class="t-hr"><div>${esc(c.Concepto)}</div><table><tr class="t-tot"><td>VALOR</td><td class="t-right">${din(c.Monto)}</td></tr></table>`;
    h += '<hr class="t-hr"><div class="t-b">ABONOS</div><table>' + (cobros.length ? cobros.map(m => `<tr><td>${esc(m.Fecha)} ${esc(m.Metodo || '')} (N° ${m.MovimientoID})</td><td class="t-right">${m.TipoMovimiento === 'Egreso' ? '-' : ''}${din(m.Monto)}</td></tr>`).join('') : '<tr><td class="t-sm">Sin abonos</td><td></td></tr>') + '</table>';
    h += `<hr class="t-hr"><table><tr class="t-tot"><td>SALDO</td><td class="t-right">${din(Math.max(c.Saldo, 0))}</td></tr></table>`;
    h += '<br><br><div class="t-center">______________________</div><div class="t-center t-sm">Recibí conforme</div><div class="t-center t-sm">Documento sin valor tributario.</div>';
    return h;
}

function htmlReporte(d, angosto) {
    const R = d.resumen, e = d.empresa, s = d.sede || {};
    const fmt = t => { const [y, m, dd] = t.split('-'); return `${dd}/${m}/${y}`; };
    let h = `<div class="t-center"><div class="t-title">${esc(s.NombreComercial || 'HOTEL')}</div>${s.RUC_NIT ? `<div class="t-sm">RUC: ${esc(s.RUC_NIT)}</div>` : ''}${s.Direccion ? `<div class="t-sm">${esc(s.Direccion)}</div>` : ''}</div><hr class="t-hr">
        <div class="t-center t-b">ESTADÍAS Y ESTADO DE CUENTA</div><div class="t-center t-sm">Del ${fmt(d.desde)} al ${fmt(d.hasta)}</div><hr class="t-hr">
        <div><b>Empresa:</b> ${esc(e.RazonSocial)}</div>${e.RUC ? `<div class="t-row"><span>RUC:</span><span>${esc(e.RUC)}</span></div>` : ''}${e.Contacto ? `<div class="t-row"><span>Contacto:</span><span>${esc(e.Contacto)}</span></div>` : ''}
        <hr class="t-hr"><table>
        <tr><td>Estadías</td><td class="t-right">${R.estadias}</td></tr><tr><td>Huéspedes distintos</td><td class="t-right">${R.huespedes}</td></tr>
        <tr><td>Noches</td><td class="t-right">${R.noches}</td></tr><tr><td>Consumido (hospedaje + consumos)</td><td class="t-right">${din(R.consumido)}</td></tr>
        <tr><td>Enviado a crédito en el período</td><td class="t-right">${din(R.facturadoCredito)}</td></tr><tr><td>Abonado</td><td class="t-right">${din(R.cobradoPeriodo)}</td></tr>
        <tr class="t-tot"><td>Saldo del período</td><td class="t-right">${din(R.saldoPeriodo)}</td></tr><tr class="t-tot"><td>SALDO TOTAL PENDIENTE</td><td class="t-right">${din(R.saldoTotal)}</td></tr></table>`;
    h += `<hr class="t-hr"><div class="t-b">HUÉSPEDES (${d.huespedes.length})</div><table>` + (d.huespedes.length ? d.huespedes.map(x => angosto
        ? `<tr><td>${esc(x.huesped)} (${x.estadias}x, ${x.noches} n.)</td><td class="t-right">${din(x.total)}</td></tr>`
        : `<tr><td>${esc(x.huesped)}</td><td>${esc(x.documento)}</td><td class="t-right">${x.estadias} estadía${x.estadias === 1 ? '' : 's'}</td><td class="t-right">${x.noches} noches</td><td class="t-right">${din(x.total)}</td></tr>`).join('') : '<tr><td class="t-sm">Sin estadías en el período</td></tr>') + '</table>';
    h += `<hr class="t-hr"><div class="t-b">ESTADÍAS (${d.estadias.length})</div><table>` + d.estadias.map(x => angosto
        ? `<tr><td>${esc(x.entrada)} Hab. ${esc(x.habitacion)} ${esc(x.huesped)}</td><td class="t-right">${din(x.hospedaje + x.consumos)}</td></tr>`
        : `<tr><td>${esc(x.entrada)} - ${esc(x.salida)}</td><td>Hab. ${esc(x.habitacion)}</td><td>${esc(x.huesped)}</td><td class="t-right">${x.noches} n.</td><td class="t-right">${din(x.hospedaje)}</td><td class="t-right">${din(x.consumos)}</td><td class="t-right">${din(x.aCredito)}</td></tr>`).join('') + '</table>';
    if (!angosto && d.estadias.length) h = h.replace(`<div class="t-b">ESTADÍAS (${d.estadias.length})</div><table>`, `<div class="t-b">ESTADÍAS (${d.estadias.length})</div><table><tr class="t-b"><td>Fechas</td><td>Hab.</td><td>Huésped</td><td class="t-right">Noches</td><td class="t-right">Hospedaje</td><td class="t-right">Consumos</td><td class="t-right">A crédito</td></tr>`);
    h += `<hr class="t-hr"><div class="t-b">CUENTAS POR COBRAR DEL PERÍODO (${d.cuentas.length})</div><table>` + (d.cuentas.length ? d.cuentas.map(x => angosto
        ? `<tr><td>N° ${x.cxcId} ${esc(x.emision)}</td><td class="t-right">${din(x.saldo)}</td></tr>`
        : `<tr><td>N° ${x.cxcId}</td><td>${esc(x.emision)}${x.vence ? ' · vence ' + esc(x.vence) : ''}</td><td>${esc(x.concepto)}</td><td class="t-right">${din(x.monto)}</td><td class="t-right">${din(x.cobrado)}</td><td class="t-right">${din(x.saldo)}</td></tr>`).join('') : '<tr><td class="t-sm">Sin cuentas en el período</td></tr>') + '</table>';
    h += `<br><div class="t-center t-sm">Impreso: ${esc(d.impreso)}</div><br><br><div class="t-row"><span>____________________</span><span>____________________</span></div><div class="t-row t-sm"><span>Hotel</span><span>Recibí conforme</span></div>`;
    return h;
}

// ---------------------------------------------------------------------------- pantalla
const CxcModule = {
    vista: 'cuentas', empresas: [], filtro: { estado: 'PENDIENTE', empresaId: '', buscar: '' }, reporte: null,

    async init() {
        window.CxcModule = this;
        if (window.App && App.renderSedeSelector && document.getElementById('sedeSelectorCxc')) App.renderSedeSelector('sedeSelectorCxc', () => this.tab(this.vista));
        await this.tab('cuentas');
    },

    async cargarEmpresas() {
        this.empresas = (await api.get(`/cxc/empresas/${sedeActual()}`, { params: { todas: 1 } })).data;
    },

    async tab(t) {
        this.vista = t;
        document.querySelectorAll('.cxc-tab').forEach(b => { b.style.color = b.dataset.tab === t ? '#1a365d' : '#718096'; b.style.fontWeight = b.dataset.tab === t ? '900' : '700'; });
        const root = document.getElementById('cxc-root');
        if (!root) return;
        try {
            await this.cargarEmpresas();
            if (t === 'cuentas') await this.renderCuentas();
            else if (t === 'empresas') this.renderEmpresas();
            else this.renderReporte();
        } catch (e) {
            const sinMig = e && e.response && e.response.data && e.response.data.sinMigracion;
            root.innerHTML = `<div class="neo-card" style="padding:30px;text-align:center;color:${sinMig ? '#b7791f' : '#e53e3e'};font-weight:700;">${esc(errMsg(e, 'No se pudo cargar.'))}</div>`;
        }
    },

    // ----- cuentas
    async renderCuentas() {
        const root = document.getElementById('cxc-root');
        const F = this.filtro;
        const { data } = await api.get(`/cxc/lista/${sedeActual()}`, { params: F });
        const R = data.resumen;
        const ops = `<option value="">Todas</option><option value="HUESPED" ${F.empresaId === 'HUESPED' ? 'selected' : ''}>Huéspedes (sin empresa)</option>` +
            this.empresas.map(e => `<option value="${e.EmpresaID}" ${String(F.empresaId) === String(e.EmpresaID) ? 'selected' : ''}>${esc(e.RazonSocial)}</option>`).join('');
        root.innerHTML = `
            <div style="display:flex; gap:10px; flex-wrap:wrap; margin-bottom:12px;">
                ${[['Cuentas', R.cuentas, '#1a365d'], ['Valor', din(R.monto), '#2b6cb0'], ['Saldo pendiente', din(R.saldo), '#d69e2e'], ['Vencido', din(R.vencido), '#e53e3e']]
                    .map(([t, v, c]) => `<div class="neo-card" style="flex:1;min-width:150px;padding:12px 16px;cursor:default;"><small style="color:#718096;font-weight:800;">${t}</small><div style="font-size:1.3rem;font-weight:900;color:${c};">${v}</div></div>`).join('')}
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:12px; align-items:center;">
                <select class="input-neo" style="width:auto;" onchange="CxcModule.filtro.estado=this.value; CxcModule.tab('cuentas')">
                    ${['PENDIENTE', 'PAGADA', 'ANULADA', 'TODAS'].map(x => `<option value="${x}" ${F.estado === x ? 'selected' : ''}>${x === 'PENDIENTE' ? 'Pendientes' : x === 'PAGADA' ? 'Pagadas' : x === 'ANULADA' ? 'Anuladas' : 'Todas'}</option>`).join('')}
                </select>
                <select class="input-neo" style="width:auto;" onchange="CxcModule.filtro.empresaId=this.value; CxcModule.tab('cuentas')">${ops}</select>
                <input class="input-neo" style="width:220px;" placeholder="Buscar empresa, huésped, cédula..." value="${esc(F.buscar)}"
                       onkeydown="if(event.key==='Enter'){CxcModule.filtro.buscar=this.value; CxcModule.tab('cuentas')}">
            </div>
            <div class="neo-card" style="padding:0; overflow:auto; cursor:default;">
              <table style="width:100%; border-collapse:collapse; font-size:.8rem;">
                <thead><tr style="background:#edf2f7; text-align:left;">
                    <th style="padding:8px;">N°</th><th>Emitida</th><th>Vence</th><th>A cargo de</th><th>Concepto</th>
                    <th style="text-align:right;">Valor</th><th style="text-align:right;">Abonado</th><th style="text-align:right;">Saldo</th><th>Estado</th><th></th></tr></thead>
                <tbody>${data.cuentas.length ? data.cuentas.map(c => `
                    <tr style="border-top:1px solid #e2e8f0;">
                        <td style="padding:8px; font-weight:800;">${c.CxcID}</td><td>${esc(c.Emision)}</td>
                        <td>${esc(c.Vence || '-')}${c.DiasVencida > 0 && c.EstadoCalc === 'VENCIDA' ? `<div style="color:#e53e3e;font-size:.68rem;font-weight:800;">${c.DiasVencida} días</div>` : ''}</td>
                        <td><b>${esc(c.Empresa || c.Cliente || '')}</b>${c.Empresa && c.Cliente ? `<div style="font-size:.7rem;color:#718096;">${esc(c.Cliente)}</div>` : ''}</td>
                        <td style="max-width:280px;">${esc(c.Concepto)}${c.MotivoAnulacion ? `<div style="font-size:.7rem;color:#e53e3e;">Anulada: ${esc(c.MotivoAnulacion)}</div>` : ''}</td>
                        <td style="text-align:right;">${din(c.Monto)}</td><td style="text-align:right;">${din(c.Cobrado)}</td>
                        <td style="text-align:right; font-weight:900;">${din(Math.max(c.Saldo, 0))}</td><td>${badge(c.EstadoCalc)}</td>
                        <td style="white-space:nowrap;">
                            ${c.EstadoCalc !== 'ANULADA' && c.Saldo > 0.009 ? `<button class="btn-neo" style="padding:5px 9px;color:#38a169;" title="Cobrar" onclick="CxcModule.cobrar(${c.CxcID})"><i class="fas fa-hand-holding-usd"></i></button>` : ''}
                            <button class="btn-neo" style="padding:5px 9px;color:#1a365d;" title="Ver e imprimir" onclick="CxcModule.ver(${c.CxcID})"><i class="fas fa-eye"></i></button>
                            ${c.EstadoCalc !== 'ANULADA' && !(c.Cobrado > 0.009) ? `<button class="btn-neo" style="padding:5px 9px;color:#e53e3e;" title="Anular (la deuda vuelve al folio)" onclick="CxcModule.anular(${c.CxcID})"><i class="fas fa-ban"></i></button>` : ''}
                        </td></tr>`).join('') : '<tr><td colspan="10" style="padding:24px;text-align:center;color:#718096;">No hay cuentas con este filtro. Se crean desde el folio del huésped (Recepción → cuenta → CUENTA POR COBRAR) o desde Reportes → Deudores.</td></tr>'}
                </tbody></table></div>`;
    },

    async cobrar(cxcId) {
        const cajaId = await cajaAbierta();
        if (!cajaId) return Swal.fire({ icon: 'error', title: 'CAJA CERRADA', text: 'Abra su turno de caja para registrar el cobro.' });
        let det;
        try { det = (await api.get(`/cxc/${cxcId}`)).data.cuenta; } catch (e) { return Swal.fire({ icon: 'error', title: 'COBRAR', text: errMsg(e, 'No se pudo cargar la cuenta.') }); }
        const saldo = Math.max(det.Saldo, 0);
        const r = await Swal.fire({
            title: `COBRAR CUENTA N° ${cxcId}`,
            html: `<div style="text-align:left;font-size:.85rem;margin-bottom:8px;"><b>${esc(det.Empresa || det.Cliente || '')}</b><br>${esc(det.Concepto)}<br>Saldo: <b style="color:#e53e3e;">${din(saldo)}</b></div>
                <label style="display:block;text-align:left;font-weight:700;font-size:.78rem;">Monto</label>
                <input id="cb-monto" type="number" step="0.01" class="swal2-input" style="margin:4px 0 10px;width:100%;" value="${saldo.toFixed(2)}">
                <label style="display:block;text-align:left;font-weight:700;font-size:.78rem;">Método de pago</label>
                <select id="cb-metodo" class="swal2-input" style="margin:4px 0 10px;width:100%;" data-metodos-pago
                    onchange="document.getElementById('cb-box-voucher').style.display = ((window.MetodosPago ? MetodosPago.esNoEfectivo(this.value) : (this.value == '2' || this.value == '3'))) ? 'block' : 'none'">
                    <option value="1">EFECTIVO</option><option value="2">TRANSFERENCIA</option><option value="3">TARJETA</option></select>
                <label style="display:block;text-align:left;font-weight:700;font-size:.78rem;">Referencia</label>
                <input id="cb-ref" type="text" class="swal2-input" style="margin:4px 0 10px;width:100%;" placeholder="N° de transferencia, lote...">
                <div id="cb-box-voucher" style="display:none;text-align:left;"><label style="font-weight:700;font-size:.78rem;">Foto del comprobante</label>
                <input id="cb-voucher" type="file" class="swal2-file" accept="image/*,application/pdf"></div>`,
            didOpen: () => setTimeout(() => document.getElementById('cb-metodo').dispatchEvent(new Event('change')), 50),
            showCancelButton: true, cancelButtonText: 'Cancelar', confirmButtonText: '<i class="fas fa-hand-holding-usd"></i> COBRAR', confirmButtonColor: '#38a169',
            preConfirm: () => {
                const monto = parseFloat(document.getElementById('cb-monto').value);
                const metodoId = document.getElementById('cb-metodo').value;
                const file = document.getElementById('cb-voucher').files[0];
                if (!(monto > 0)) { Swal.showValidationMessage('Escriba un monto válido.'); return false; }
                if (monto > saldo + 0.001) { Swal.showValidationMessage(`El cobro no puede superar el saldo (${din(saldo)}).`); return false; }
                const noEf = window.MetodosPago ? MetodosPago.esNoEfectivo(metodoId) : (metodoId == '2' || metodoId == '3');
                if (noEf && !file) { Swal.showValidationMessage('Adjunte la foto del comprobante.'); return false; }
                return { monto, metodoId, referencia: document.getElementById('cb-ref').value, file };
            }
        });
        if (!r.isConfirmed) return;
        try {
            const fd = new FormData();
            fd.append('cxcId', cxcId); fd.append('cajaId', cajaId); fd.append('monto', r.value.monto);
            fd.append('metodoId', r.value.metodoId); fd.append('referencia', r.value.referencia || '');
            if (r.value.file) fd.append('voucher', r.value.file);
            const { data } = await api.post('/cxc/cobrar', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
            await Recibos.ofrecer(data.movimientoId, { icon: 'success', title: 'COBRO REGISTRADO', text: `Saldo de la cuenta: ${din(Math.max(data.saldo, 0))}` });
            this.tab('cuentas');
        } catch (e) { Swal.fire({ icon: 'error', title: 'COBRAR', text: errMsg(e, 'No se pudo registrar el cobro.') }); }
    },

    async ver(cxcId) {
        try {
            const { data } = await api.get(`/cxc/${cxcId}`);
            const c = data.cuenta;
            const r = await Swal.fire({
                title: `CUENTA N° ${cxcId}`, width: 620,
                html: `<div style="text-align:left;font-size:.82rem;">
                    <div><b>${esc(c.Empresa || c.Cliente || '')}</b>${c.RUC ? ` · RUC ${esc(c.RUC)}` : ''}</div>
                    ${c.Empresa ? `<div>Huésped: ${esc(c.Cliente || '')}</div>` : ''}
                    <div>${esc(c.Concepto)}</div>
                    <div>Emitida ${esc(c.Emision)} por ${esc(c.NombreUsuario || '')}${c.Vence ? ` · vence ${esc(c.Vence)}` : ''}</div>
                    ${c.Nota ? `<div>Nota: ${esc(c.Nota)}</div>` : ''}
                    ${c.Estado === 'ANULADA' ? `<div style="color:#e53e3e;">Anulada el ${esc(c.Anulacion)} por ${esc(c.AnuladaPor || '')}: ${esc(c.MotivoAnulacion || '')}</div>` : ''}
                    <div style="margin:8px 0;">Valor <b>${din(c.Monto)}</b> · Abonado <b>${din(c.Cobrado)}</b> · Saldo <b style="color:#e53e3e;">${din(Math.max(c.Saldo, 0))}</b></div>
                    <table style="width:100%;font-size:.78rem;border-collapse:collapse;"><tr style="background:#edf2f7;"><th style="text-align:left;padding:4px;">Fecha</th><th style="text-align:left;">Método</th><th style="text-align:left;">Cajero</th><th style="text-align:right;">Monto</th><th></th></tr>
                    ${data.cobros.length ? data.cobros.map(m => `<tr style="border-top:1px solid #e2e8f0;"><td style="padding:4px;">${esc(m.Fecha)}</td><td>${esc(m.Metodo || '')}${m.ReferenciaVoucher ? ' · ' + esc(m.ReferenciaVoucher) : ''}</td><td>${esc(m.Cajero || '')}</td>
                        <td style="text-align:right;">${m.TipoMovimiento === 'Egreso' ? '-' : ''}${din(m.Monto)}</td>
                        <td><button type="button" title="Recibo" onclick="window.Recibos.recibo(${m.MovimientoID})" style="border:none;background:none;cursor:pointer;color:#1a365d;"><i class="fas fa-receipt"></i></button></td></tr>`).join('')
                        : '<tr><td colspan="5" style="padding:8px;color:#718096;">Sin abonos todavía.</td></tr>'}</table></div>`,
                showDenyButton: true, denyButtonText: '<i class="fas fa-print"></i> IMPRIMIR', denyButtonColor: '#1a365d', confirmButtonText: 'Cerrar'
            });
            if (r.isDenied) {
                const sede = (await api.get(`/impresiones/habitaciones/${c.SedeID}`)).data.sede || {};
                PT.imprimir(htmlCuenta(c, data.cobros, sede), { titulo: `Cuenta por cobrar ${cxcId}` });
            }
        } catch (e) { Swal.fire({ icon: 'error', title: 'CUENTA', text: errMsg(e, 'No se pudo cargar la cuenta.') }); }
    },

    async anular(cxcId) {
        const r = await Swal.fire({
            title: `ANULAR CUENTA N° ${cxcId}`, icon: 'warning',
            text: 'La deuda vuelve al folio del huésped (y a deudores si ya salió). Escriba el motivo.',
            input: 'text', inputPlaceholder: 'Motivo (mínimo 10 caracteres)', showCancelButton: true, cancelButtonText: 'Cancelar',
            confirmButtonText: 'ANULAR', confirmButtonColor: '#e53e3e',
            inputValidator: v => (!v || v.trim().length < 10) ? 'Escriba el motivo (mínimo 10 caracteres).' : undefined
        });
        if (!r.isConfirmed) return;
        try {
            await api.post(`/cxc/${cxcId}/anular`, { motivo: r.value });
            toast('success', 'Cuenta anulada');
            this.tab('cuentas');
        } catch (e) { Swal.fire({ icon: 'error', title: 'ANULAR', text: errMsg(e, 'No se pudo anular.') }); }
    },

    // ----- empresas
    renderEmpresas() {
        const root = document.getElementById('cxc-root');
        root.innerHTML = `
            <div style="margin-bottom:12px;"><button class="btn-neo btn-save" onclick="CxcModule.editarEmpresa()"><i class="fas fa-plus-circle"></i> NUEVA EMPRESA</button></div>
            <div class="neo-card" style="padding:0; overflow:auto; cursor:default;">
              <table style="width:100%; border-collapse:collapse; font-size:.8rem;">
                <thead><tr style="background:#edf2f7; text-align:left;"><th style="padding:8px;">Empresa</th><th>RUC</th><th>Contacto</th><th>Crédito</th><th>Convenio</th>
                    <th style="text-align:right;">Pendiente</th><th>Estado</th><th></th></tr></thead>
                <tbody>${this.empresas.length ? this.empresas.map(e => `
                    <tr style="border-top:1px solid #e2e8f0;${e.Activa ? '' : 'opacity:.55;'}">
                        <td style="padding:8px;font-weight:800;">${esc(e.RazonSocial)}</td><td>${esc(e.RUC || '')}</td>
                        <td>${esc(e.Contacto || '')}${e.Telefono ? `<div style="font-size:.7rem;color:#718096;">${esc(e.Telefono)}</div>` : ''}${e.Correo ? `<div style="font-size:.7rem;color:#718096;">${esc(e.Correo)}</div>` : ''}</td>
                        <td>${e.DiasCredito} días${e.CupoCredito != null ? `<div style="font-size:.7rem;color:#718096;">cupo ${din(e.CupoCredito)}</div>` : ''}</td>
                        <td style="max-width:220px;font-size:.75rem;">${esc(e.TarifaConvenio || '')}</td>
                        <td style="text-align:right;font-weight:900;">${din(e.SaldoPendiente)}${e.CuentasPendientes ? `<div style="font-size:.7rem;color:#718096;">${e.CuentasPendientes} cuenta(s)</div>` : ''}</td>
                        <td>${e.Activa ? badge('ACTIVA').replace('#718096', '#38a169') : badge('INACTIVA')}</td>
                        <td style="white-space:nowrap;"><button class="btn-neo" style="padding:5px 9px;" title="Editar" onclick="CxcModule.editarEmpresa(${e.EmpresaID})"><i class="fas fa-pen"></i></button>
                            <button class="btn-neo" style="padding:5px 9px;color:#1a365d;" title="Estadías y estado de cuenta" onclick="CxcModule.reporte={empresaId:${e.EmpresaID}}; CxcModule.tab('reporte')"><i class="fas fa-chart-bar"></i></button></td></tr>`).join('')
                    : '<tr><td colspan="8" style="padding:24px;text-align:center;color:#718096;">Aún no hay empresas. Registre las empresas con las que el hotel tiene convenio.</td></tr>'}
                </tbody></table></div>`;
    },

    async editarEmpresa(id) {
        const e = this.empresas.find(x => x.EmpresaID === id) || { DiasCredito: 30, Activa: true };
        const campo = (k, label, v, extra) => `<label style="display:block;text-align:left;font-weight:700;font-size:.75rem;margin-top:8px;">${label}</label>
            <input id="em-${k}" class="swal2-input" style="margin:3px 0 0;width:100%;" value="${esc(v == null ? '' : v)}" ${extra || ''}>`;
        const r = await Swal.fire({
            title: id ? 'EDITAR EMPRESA' : 'NUEVA EMPRESA', width: 600,
            html: campo('razon', 'Razón social / nombre *', e.RazonSocial, 'maxlength="200"') + campo('ruc', 'RUC', e.RUC, 'maxlength="20"') +
                  campo('contacto', 'Persona de contacto', e.Contacto) + campo('tel', 'Teléfono', e.Telefono) + campo('correo', 'Correo', e.Correo) +
                  campo('dir', 'Dirección', e.Direccion) + campo('dias', 'Días de crédito', e.DiasCredito, 'type="number" min="0" max="365"') +
                  campo('cupo', 'Cupo de crédito (vacío = sin tope)', e.CupoCredito, 'type="number" step="0.01" min="0"') +
                  campo('tarifa', 'Convenio / tarifa pactada', e.TarifaConvenio, 'maxlength="250" placeholder="Ej: 15% de descuento en habitación sencilla"') +
                  campo('notas', 'Notas', e.Notas, 'maxlength="500"') +
                  `<label style="display:flex;gap:8px;align-items:center;margin-top:10px;font-weight:700;font-size:.8rem;"><input type="checkbox" id="em-activa" ${e.Activa ? 'checked' : ''}> Activa</label>`,
            showCancelButton: true, cancelButtonText: 'Cancelar', confirmButtonText: 'GUARDAR',
            preConfirm: () => {
                const v = k => document.getElementById('em-' + k).value;
                if (v('razon').trim().length < 3) { Swal.showValidationMessage('Escriba la razón social.'); return false; }
                return { empresaId: id || null, sedeId: sedeActual(), razonSocial: v('razon'), ruc: v('ruc'), contacto: v('contacto'), telefono: v('tel'),
                         correo: v('correo'), direccion: v('dir'), diasCredito: v('dias') || 0, cupoCredito: v('cupo'), tarifaConvenio: v('tarifa'),
                         notas: v('notas'), activa: document.getElementById('em-activa').checked };
            }
        });
        if (!r.isConfirmed) return;
        try {
            await api.post('/cxc/empresas', r.value);
            toast('success', 'Empresa guardada');
            this.tab('empresas');
        } catch (err) { Swal.fire({ icon: 'error', title: 'EMPRESA', text: errMsg(err, 'No se pudo guardar.') }); }
    },

    // ----- estadías por empresa
    renderReporte() {
        const root = document.getElementById('cxc-root');
        const st = this.reporte || {};
        const m = mesTxt(0);
        const desde = st.desde || m.desde, hasta = st.hasta || (m.hasta > hoyTxt() ? hoyTxt() : m.hasta);
        root.innerHTML = `
            <div class="neo-card" style="padding:14px; cursor:default; margin-bottom:12px; display:flex; gap:10px; flex-wrap:wrap; align-items:flex-end;">
                <div><label class="label-hint">Empresa</label><select id="rp-emp" class="input-neo" style="min-width:240px;">
                    ${this.empresas.map(e => `<option value="${e.EmpresaID}" ${String(st.empresaId) === String(e.EmpresaID) ? 'selected' : ''}>${esc(e.RazonSocial)}</option>`).join('') || '<option value="">(sin empresas)</option>'}</select></div>
                <div><label class="label-hint">Desde</label><input id="rp-desde" type="date" class="input-neo" value="${desde}"></div>
                <div><label class="label-hint">Hasta</label><input id="rp-hasta" type="date" class="input-neo" value="${hasta}"></div>
                <button class="btn-neo" onclick="CxcModule.rango(0)">Este mes</button>
                <button class="btn-neo" onclick="CxcModule.rango(-1)">Mes anterior</button>
                <button class="btn-neo btn-save" onclick="CxcModule.consultar()"><i class="fas fa-search"></i> CONSULTAR</button>
            </div>
            <div id="rp-out"></div>`;
        if (st.empresaId && st.data) this.pintarReporte(st.data);
        else if (st.empresaId) this.consultar();
    },
    rango(delta) {
        const m = mesTxt(delta);
        document.getElementById('rp-desde').value = m.desde;
        document.getElementById('rp-hasta').value = m.hasta > hoyTxt() ? hoyTxt() : m.hasta;
        this.consultar();
    },
    async consultar() {
        const empresaId = document.getElementById('rp-emp').value;
        const desde = document.getElementById('rp-desde').value, hasta = document.getElementById('rp-hasta').value;
        if (!empresaId) return toast('info', 'Primero registre una empresa');
        try {
            const { data } = await api.get(`/cxc/reporte/empresa/${empresaId}`, { params: { desde, hasta } });
            this.reporte = { empresaId, desde, hasta, data };
            this.pintarReporte(data);
        } catch (e) { Swal.fire({ icon: 'error', title: 'REPORTE', text: errMsg(e, 'No se pudo consultar.') }); }
    },
    pintarReporte(d) {
        const out = document.getElementById('rp-out');
        if (!out) return;
        const R = d.resumen;
        out.innerHTML = `
            <div style="display:flex; gap:10px; flex-wrap:wrap; margin-bottom:12px;">
                ${[['Estadías', R.estadias], ['Huéspedes', R.huespedes], ['Noches', R.noches], ['Consumido', din(R.consumido)], ['A crédito (período)', din(R.facturadoCredito)], ['Saldo total pendiente', din(R.saldoTotal)]]
                    .map(([t, v]) => `<div class="neo-card" style="flex:1;min-width:130px;padding:10px 14px;cursor:default;"><small style="color:#718096;font-weight:800;">${t}</small><div style="font-size:1.15rem;font-weight:900;color:#1a365d;">${v}</div></div>`).join('')}
            </div>
            <div style="display:flex; gap:8px; margin-bottom:12px;">
                <button class="btn-neo" onclick="CxcModule.imprimirReporte()"><i class="fas fa-print"></i> IMPRIMIR</button>
                <button class="btn-neo" onclick="CxcModule.csvReporte()"><i class="fas fa-file-csv"></i> EXCEL (CSV)</button>
            </div>
            <div class="neo-card" style="padding:12px; cursor:default; margin-bottom:12px;"><b style="font-size:.8rem;color:#1a365d;">HUÉSPEDES · CUÁNTAS VECES SE HOSPEDÓ CADA UNO</b>
              <table style="width:100%;font-size:.78rem;border-collapse:collapse;margin-top:6px;"><tr style="background:#edf2f7;text-align:left;"><th style="padding:5px;">Huésped</th><th>Documento</th><th style="text-align:right;">Estadías</th><th style="text-align:right;">Noches</th><th style="text-align:right;">Total</th></tr>
              ${d.huespedes.map(h => `<tr style="border-top:1px solid #e2e8f0;"><td style="padding:5px;">${esc(h.huesped)}</td><td>${esc(h.documento)}</td><td style="text-align:right;font-weight:800;">${h.estadias}</td><td style="text-align:right;">${h.noches}</td><td style="text-align:right;">${din(h.total)}</td></tr>`).join('') || '<tr><td colspan="5" style="padding:8px;color:#718096;">Sin estadías en el período.</td></tr>'}</table></div>
            <div class="neo-card" style="padding:12px; cursor:default; margin-bottom:12px;"><b style="font-size:.8rem;color:#1a365d;">ESTADÍAS</b>
              <table style="width:100%;font-size:.78rem;border-collapse:collapse;margin-top:6px;"><tr style="background:#edf2f7;text-align:left;"><th style="padding:5px;">Entrada</th><th>Salida</th><th>Hab.</th><th>Huésped</th><th style="text-align:right;">Noches</th><th style="text-align:right;">Hospedaje</th><th style="text-align:right;">Consumos</th><th style="text-align:right;">A crédito</th></tr>
              ${d.estadias.map(s => `<tr style="border-top:1px solid #e2e8f0;"><td style="padding:5px;">${esc(s.entrada)}</td><td>${esc(s.salida)}</td><td>${esc(s.habitacion)}</td><td>${esc(s.huesped)}</td><td style="text-align:right;">${s.noches}</td><td style="text-align:right;">${din(s.hospedaje)}</td><td style="text-align:right;">${din(s.consumos)}</td><td style="text-align:right;">${din(s.aCredito)}</td></tr>`).join('') || '<tr><td colspan="8" style="padding:8px;color:#718096;">Sin estadías en el período. Una estadía cuenta para la empresa cuando su saldo pasa a cuentas por cobrar o se asocia la empresa desde el folio.</td></tr>'}</table></div>
            <div class="neo-card" style="padding:12px; cursor:default;"><b style="font-size:.8rem;color:#1a365d;">CUENTAS POR COBRAR DEL PERÍODO</b>
              <table style="width:100%;font-size:.78rem;border-collapse:collapse;margin-top:6px;"><tr style="background:#edf2f7;text-align:left;"><th style="padding:5px;">N°</th><th>Emitida</th><th>Vence</th><th>Concepto</th><th style="text-align:right;">Valor</th><th style="text-align:right;">Abonado</th><th style="text-align:right;">Saldo</th></tr>
              ${d.cuentas.map(c => `<tr style="border-top:1px solid #e2e8f0;"><td style="padding:5px;">${c.cxcId}</td><td>${esc(c.emision)}</td><td>${esc(c.vence || '')}</td><td>${esc(c.concepto)}</td><td style="text-align:right;">${din(c.monto)}</td><td style="text-align:right;">${din(c.cobrado)}</td><td style="text-align:right;font-weight:800;">${din(c.saldo)}</td></tr>`).join('') || '<tr><td colspan="7" style="padding:8px;color:#718096;">Sin cuentas en el período.</td></tr>'}</table></div>`;
    },
    async imprimirReporte() {
        const d = this.reporte && this.reporte.data;
        if (!d) return;
        const k = 'mh_formato_cxc_reporte';
        let cur = 'a4'; try { cur = localStorage.getItem(k) || 'a4'; } catch (_) {}
        const r = await Swal.fire({ title: 'IMPRIMIR', input: 'select', inputOptions: Object.fromEntries(Object.keys(PT.FORMATOS).map(f => [f, PT.FORMATOS[f].label])),
            inputValue: cur, showCancelButton: true, cancelButtonText: 'Cancelar', confirmButtonText: 'IMPRIMIR' });
        if (!r.isConfirmed) return;
        try { localStorage.setItem(k, r.value); } catch (_) {}
        PT.imprimir(htmlReporte(d, r.value !== 'a4'), { titulo: `Estadías ${d.empresa.RazonSocial}`, formato: r.value, uso: r.value === 'a4' ? 'DOCUMENTO' : 'RECIBO' });
    },
    csvReporte() {
        const d = this.reporte && this.reporte.data;
        if (!d) return;
        const q = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
        const filas = [['Empresa', d.empresa.RazonSocial], ['RUC', d.empresa.RUC || ''], ['Desde', d.desde], ['Hasta', d.hasta], [],
            ['Entrada', 'Salida', 'Habitación', 'Huésped', 'Documento', 'Noches', 'Hospedaje', 'Consumos', 'A crédito'],
            ...d.estadias.map(s => [s.entrada, s.salida, s.habitacion, s.huesped, s.documento, s.noches, s.hospedaje.toFixed(2), s.consumos.toFixed(2), s.aCredito.toFixed(2)]),
            [], ['Huésped', 'Documento', 'Estadías', 'Noches', 'Total'], ...d.huespedes.map(h => [h.huesped, h.documento, h.estadias, h.noches, h.total.toFixed(2)]),
            [], ['N°', 'Emitida', 'Vence', 'Concepto', 'Valor', 'Abonado', 'Saldo'], ...d.cuentas.map(c => [c.cxcId, c.emision, c.vence || '', c.concepto, c.monto.toFixed(2), c.cobrado.toFixed(2), c.saldo.toFixed(2)])];
        const blob = new Blob(['﻿' + filas.map(f => f.map(q).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `estadias_${d.empresa.RazonSocial.replace(/[^\w]+/g, '_')}_${d.desde}_${d.hasta}.csv`;
        document.body.appendChild(a); a.click(); a.remove();
    },
};

const CxC = { pasarDesdeFolio, htmlReporte, htmlCuenta };
if (typeof window !== 'undefined') { window.CxC = CxC; window.CxcModule = CxcModule; }
module.exports = CxcModule;
module.exports.CxC = CxC;
