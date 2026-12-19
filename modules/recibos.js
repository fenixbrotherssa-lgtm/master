/* ============================================================================
 *  recibos.js — recibos de pago, estado de cuenta, estado de habitaciones y
 *  movimiento diario (2.5.0). window.Recibos. Mismo archivo en on-premise y SaaS.
 *
 *  Los datos salen de /api/impresiones/* (solo lectura) y se imprimen con
 *  printTicket.js: térmica 80/58 mm o A4, y directo a la impresora del equipo
 *  si está configurada (Impresoras). El recibo NO es comprobante tributario.
 *
 *    Recibos.recibo(movimientoId)          recibo de un cobro de caja (o comprobante de egreso)
 *    Recibos.estadoCuenta(recepcionId)     cargos, pagos y saldo del huésped
 *    Recibos.habitaciones(sedeId)          estado de las habitaciones ahora
 *    Recibos.diario(sedeId)                pide fecha y formato e imprime el movimiento diario
 *    Recibos.ofrecer(movimientoId, swal)   Swal de éxito con el botón "IMPRIMIR RECIBO"
 * ========================================================================== */
const api = require('./api');
const PT = require('./printTicket');

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const din = (n, sim) => `${sim || '$'}${(Number(n) || 0).toFixed(2)}`;
const row = (a, b, cls) => `<div class="t-row${cls ? ' ' + cls : ''}"><span>${a}</span><span>${b}</span></div>`;
const hr = '<hr class="t-hr">';

function sedeActual() {
    try {
        const u = JSON.parse(localStorage.getItem('user') || '{}');
        return parseInt(localStorage.getItem('currentSedeId') || u.SedeID, 10) || u.SedeID;
    } catch (_) { return null; }
}

function encabezado(s, titulo, sub) {
    s = s || {};
    return `<div class="t-center">
        <div class="t-title">${esc(s.NombreComercial || 'HOTEL')}</div>
        ${s.RazonSocial && s.RazonSocial !== s.NombreComercial ? `<div class="t-sm">${esc(s.RazonSocial)}</div>` : ''}
        ${s.RUC_NIT ? `<div class="t-sm">RUC: ${esc(s.RUC_NIT)}</div>` : ''}
        ${s.Direccion ? `<div class="t-sm">${esc(s.Direccion)}${s.Ciudad ? ' - ' + esc(s.Ciudad) : ''}</div>` : ''}
        ${s.Telefono ? `<div class="t-sm">Tel: ${esc(s.Telefono)}</div>` : ''}
    </div>${hr}
    <div class="t-center t-b">${esc(titulo)}</div>${sub ? `<div class="t-center t-sm">${sub}</div>` : ''}${hr}`;
}

function error(err, def) {
    const msg = (err && err.response && err.response.data && err.response.data.error) || (err && err.message) || def;
    if (window.Swal) Swal.fire({ icon: 'error', title: 'IMPRESIÓN', text: msg });
}

/** Elige el formato (se recuerda por tipo de documento en este equipo). */
async function elegirFormato(clave, porDefecto, extraHtml) {
    const k = 'mh_formato_' + clave;
    let cur = porDefecto;
    try { cur = localStorage.getItem(k) || porDefecto; } catch (_) {}
    const ops = Object.keys(PT.FORMATOS).map(f => `<option value="${f}" ${f === cur ? 'selected' : ''}>${PT.FORMATOS[f].label}</option>`).join('');
    const r = await Swal.fire({
        title: 'IMPRIMIR', confirmButtonText: 'IMPRIMIR', showCancelButton: true, cancelButtonText: 'Cancelar',
        html: `${extraHtml || ''}<label style="display:block;text-align:left;font-weight:700;font-size:.8rem;margin:10px 0 4px;">Formato</label>
               <select id="rc-formato" class="swal2-input" style="margin:0;width:100%;">${ops}</select>`,
        preConfirm: () => {
            const f = document.getElementById('rc-formato').value;
            const fe = document.getElementById('rc-fecha');
            return { formato: f, fecha: fe ? fe.value : null };
        }
    });
    if (!r.isConfirmed) return null;
    try { localStorage.setItem(k, r.value.formato); } catch (_) {}
    return r.value;
}

// ---------------------------------------------------------------------------- recibo de caja
function htmlRecibo(d) {
    const sim = d.sede && d.sede.MonedaSimbolo;
    const egreso = d.tipo === 'Egreso';
    let h = encabezado(d.sede, egreso ? 'COMPROBANTE DE EGRESO' : 'RECIBO DE PAGO', `N° ${String(d.numero).padStart(6, '0')}`);
    h += row('Fecha:', esc(d.fecha));
    if (d.cliente && d.cliente.nombre) {
        h += `<div><span class="t-b">${egreso ? 'Beneficiario' : 'Recibimos de'}:</span> ${esc(d.cliente.nombre)}</div>`;
        if (d.cliente.documento) h += row('C.I./RUC:', esc(d.cliente.documento));
    }
    if (d.folio) {
        h += row('Habitación:', esc(d.folio.habitacion));
        h += row('Folio:', '#' + d.folio.id);
        h += row('Entrada:', esc(d.folio.entrada));
        h += row(d.folio.cerrado ? 'Salida:' : 'Salida prevista:', esc(d.folio.salida));
    }
    if (d.reserva) {
        h += row('Reserva:', esc(d.reserva.codigo));
        h += row('Llegada / salida:', `${esc(d.reserva.llegada)} - ${esc(d.reserva.salida)}`);
    }
    h += hr + `<div><span class="t-b">Concepto:</span> ${esc(d.concepto)}</div>`;
    if (d.cxc) h += row('Cuenta por cobrar:', 'N° ' + d.cxc.id) + `<div class="t-sm">${esc(d.cxc.concepto)}</div>`;
    if (d.rubro) h += row('Rubro:', esc(d.rubro));
    if (d.items && d.items.length) {
        h += `<table>${d.items.map(i => `<tr><td>${i.cantidad} x ${esc(i.producto)}${i.cortesia ? ' (cortesía)' : ''}</td><td class="t-right">${din(i.subtotal, sim)}</td></tr>`).join('')}</table>`;
    }
    h += hr + `<table><tr class="t-tot"><td>${egreso ? 'VALOR ENTREGADO' : 'VALOR RECIBIDO'}</td><td class="t-right">${din(d.monto, sim)}</td></tr></table>`;
    h += row('Forma de pago:', esc(d.metodo || '-'));
    if (d.referencia) h += row('Referencia:', esc(d.referencia));
    if (d.folio && d.folio.saldo != null) {
        h += hr + row('Total de la cuenta:', din(d.folio.cargos, sim)) + row('Total pagado:', din(d.folio.pagado, sim));
        h += row('<span class="t-b">SALDO PENDIENTE:</span>', `<span class="t-b">${din(Math.max(d.folio.saldo, 0), sim)}</span>`);
    }
    if (d.cxc) {
        h += hr + row('Valor de la cuenta:', din(d.cxc.monto, sim)) + row('Total abonado:', din(d.cxc.cobrado, sim));
        h += row('<span class="t-b">SALDO PENDIENTE:</span>', `<span class="t-b">${din(Math.max(d.cxc.saldo, 0), sim)}</span>`);
    }
    if (d.reserva) h += hr + row('Total de la reserva:', din(d.reserva.total, sim)) + row('Anticipo acumulado:', din(d.reserva.anticipo, sim));
    h += hr + (d.cajero ? row('Atendido por:', esc(d.cajero)) : '');
    h += `<br><br><div class="t-center">______________________</div><div class="t-center t-sm">${egreso ? 'Recibí conforme' : 'Firma'}</div>`;
    h += `<div class="t-center t-sm" style="margin-top:6px;">Documento sin valor tributario.${egreso ? '' : ' Gracias por su preferencia.'}</div>`;
    h += `<div class="t-center t-sm">Impreso: ${esc(d.impreso)}</div>`;
    return h;
}

async function recibo(movimientoId, opts) {
    opts = opts || {};
    try {
        const { data } = await api.get(`/impresiones/recibo/${movimientoId}`);
        PT.imprimir(htmlRecibo(data), { titulo: `Recibo ${data.numero}`, formato: opts.formato, uso: 'RECIBO' });
    } catch (err) { error(err, 'No se pudo cargar el recibo.'); }
}

/** Swal de éxito con un botón para imprimir el recibo (si hubo cobro). */
async function ofrecer(movimientoId, swalOpts) {
    swalOpts = swalOpts || {};
    if (!movimientoId) return Swal.fire(swalOpts);
    const r = await Swal.fire(Object.assign({}, swalOpts, {
        showDenyButton: true, denyButtonText: '🧾 IMPRIMIR RECIBO', denyButtonColor: '#1a365d',
        confirmButtonText: swalOpts.confirmButtonText || 'ACEPTAR'
    }));
    if (r.isDenied) await recibo(movimientoId);
    return r;
}

// ---------------------------------------------------------------------------- estado de cuenta
function htmlEstadoCuenta(d) {
    const sim = d.sede && d.sede.MonedaSimbolo;
    const f = d.folio;
    let h = encabezado(d.sede, 'ESTADO DE CUENTA', `Folio #${f.id}`);
    h += `<div><span class="t-b">Huésped:</span> ${esc(f.cliente)}</div>`;
    if (f.documento) h += row('C.I./Pasaporte:', esc(f.documento));
    h += row('Habitación:', `${esc(f.habitacion)}${f.tipoHabitacion ? ' - ' + esc(f.tipoHabitacion) : ''}`);
    h += row('Modalidad:', esc(f.modalidad || ''));
    h += row('Entrada:', esc(f.entrada));
    h += row(f.salidaReal ? 'Salida:' : 'Salida prevista:', esc(f.salidaReal || f.salidaProgramada));
    h += hr + '<div class="t-b">CARGOS</div><table>';
    h += `<tr><td>Hospedaje</td><td class="t-right">${din(d.hospedaje, sim)}</td></tr>`;
    for (const c of d.consumos) {
        const nota = c.cortesia ? ' (cortesía)' : (c.pagadoAparte ? ' (pagado aparte)' : '');
        const val = c.cortesia || c.pagadoAparte ? din(0, sim) : din(c.subtotal, sim);
        h += `<tr><td>${esc(c.fecha)} ${c.cantidad} x ${esc(c.producto)}${nota}</td><td class="t-right">${val}</td></tr>`;
    }
    h += `<tr class="t-tot"><td>TOTAL CARGOS</td><td class="t-right">${din(d.cargos, sim)}</td></tr></table>`;
    h += hr + '<div class="t-b">PAGOS</div><table>';
    if (!d.pagos.length && !(d.pagadoFuera > 0) && !(d.cxc || []).length) h += '<tr><td class="t-sm">Sin pagos registrados</td><td></td></tr>';
    for (const p of d.pagos) h += `<tr><td>${esc(p.fecha)} ${esc(p.concepto)}${p.metodo ? ' - ' + esc(p.metodo) : ''} (N° ${p.numero})</td><td class="t-right">${din(p.monto, sim)}</td></tr>`;
    if (d.pagadoFuera > 0) h += `<tr><td>Pagado fuera del sistema</td><td class="t-right">${din(d.pagadoFuera, sim)}</td></tr>`;
    for (const x of (d.cxc || [])) h += `<tr><td>${esc(x.fecha)} Pasado a cuentas por cobrar${x.empresa ? ' - ' + esc(x.empresa) : ' (huésped)'} (N° ${x.numero})</td><td class="t-right">${din(x.monto, sim)}</td></tr>`;
    h += `<tr class="t-tot"><td>TOTAL PAGADO</td><td class="t-right">${din(d.pagado, sim)}</td></tr></table>`;
    h += hr + `<table><tr class="t-tot"><td>SALDO PENDIENTE</td><td class="t-right">${din(Math.max(d.saldo || 0, 0), sim)}</td></tr></table>`;
    h += `<br><br><div class="t-center">______________________</div><div class="t-center t-sm">Firma del huésped</div>`;
    h += `<div class="t-center t-sm" style="margin-top:6px;">Documento sin valor tributario.</div><div class="t-center t-sm">Impreso: ${esc(d.impreso)}</div>`;
    return h;
}

async function estadoCuenta(recepcionId) {
    try {
        const { data } = await api.get(`/impresiones/folio/${recepcionId}`);
        const op = await elegirFormato('estado_cuenta', PT.getFormato());
        if (!op) return;
        PT.imprimir(htmlEstadoCuenta(data), { titulo: `Estado de cuenta ${recepcionId}`, formato: op.formato, uso: op.formato === 'a4' ? 'DOCUMENTO' : 'RECIBO' });
    } catch (err) { error(err, 'No se pudo cargar el estado de cuenta.'); }
}

// ---------------------------------------------------------------------------- estado de habitaciones
const ESTADOS = ['DISPONIBLE', 'OCUPADA', 'LIMPIEZA', 'MANTENIMIENTO'];

function htmlHabitaciones(d, angosto) {
    const sim = d.sede && d.sede.MonedaSimbolo;
    let h = encabezado(d.sede, 'ESTADO DE HABITACIONES', esc(d.impreso));
    h += '<table>' + ESTADOS.concat(Object.keys(d.resumen).filter(e => !ESTADOS.includes(e)))
        .map(e => `<tr><td>${e}</td><td class="t-right">${d.resumen[e] || 0}</td></tr>`).join('') +
        `<tr class="t-tot"><td>TOTAL</td><td class="t-right">${d.total}</td></tr></table>`;
    const grupos = ESTADOS.concat(Object.keys(d.resumen).filter(e => !ESTADOS.includes(e)));
    for (const e of grupos) {
        const lista = d.habitaciones.filter(x => x.estado === e);
        if (!lista.length) continue;
        h += hr + `<div class="t-b">${e} (${lista.length})</div>`;
        if (e === 'OCUPADA') {
            h += '<table>' + lista.map(x => {
                const g = x.huesped;
                if (!g) return `<tr><td>Hab. ${esc(x.numero)}</td><td class="t-right t-sm">sin huésped registrado</td></tr>`;
                const marca = g.vencida ? ' VENCIDA' : (g.saleHoy ? ' SALE HOY' : '');
                return angosto
                    ? `<tr><td colspan="2"><span class="t-b">Hab. ${esc(x.numero)}</span> ${esc(g.nombre)}</td></tr>
                       <tr><td class="t-sm">Sale ${esc(g.salida)}${marca}</td><td class="t-right t-sm">${g.saldo > 0.01 ? 'Debe ' + din(g.saldo, sim) : ''}</td></tr>`
                    : `<tr><td style="width:12%"><span class="t-b">${esc(x.numero)}</span></td><td>${esc(g.nombre)}${g.folios > 1 ? ` (+${g.folios - 1})` : ''}</td>
                       <td>${esc(g.entrada)}</td><td>${esc(g.salida)}<span class="t-b">${marca}</span></td>
                       <td class="t-right">${g.saldo > 0.01 ? 'Debe ' + din(g.saldo, sim) : 'Al día'}</td></tr>`;
            }).join('') + '</table>';
        } else {
            h += angosto
                ? `<div>${lista.map(x => esc(x.numero)).join(', ')}</div>`
                : '<table>' + lista.map(x => `<tr><td style="width:12%"><span class="t-b">${esc(x.numero)}</span></td><td>${esc(x.tipo)}</td><td>Piso ${esc(x.piso)}</td>
                    <td class="t-sm">${e === 'MANTENIMIENTO' ? esc(x.observaciones) : ''}</td></tr>`).join('') + '</table>';
        }
    }
    return h;
}

async function habitaciones(sedeId) {
    sedeId = sedeId || sedeActual();
    try {
        const op = await elegirFormato('habitaciones', 'a4');
        if (!op) return;
        const { data } = await api.get(`/impresiones/habitaciones/${sedeId}`);
        PT.imprimir(htmlHabitaciones(data, op.formato !== 'a4'), { titulo: 'Estado de habitaciones', formato: op.formato, uso: op.formato === 'a4' ? 'DOCUMENTO' : 'RECIBO' });
    } catch (err) { error(err, 'No se pudo cargar el estado de habitaciones.'); }
}

// ---------------------------------------------------------------------------- movimiento diario
const ORIGEN = { RECEPCION: 'Recepción (tienda)', POS: 'Tienda / POS', MINIBAR: 'Minibar', RESTAURANTE: 'Restaurante', DESAYUNO: 'Desayunos' };
const pct = n => n == null ? '-' : `${Number(n).toFixed(1)}%`;

function htmlDiario(d, angosto) {
    const sim = d.sede && d.sede.MonedaSimbolo;
    const H = d.huespedes, D = d.dinero, I = d.indicadores;
    const [y, m, dd] = d.fecha.split('-');
    let h = encabezado(d.sede, 'MOVIMIENTO DIARIO', `${dd}/${m}/${y}${d.esHoy ? ' (hasta ahora)' : ''}`);

    // Resumen
    h += '<div class="t-b">RESUMEN</div><table>';
    h += `<tr><td>Entradas</td><td class="t-right">${H.entradas.length}</td></tr>`;
    h += `<tr><td>Salidas</td><td class="t-right">${H.salidas.length}</td></tr>`;
    h += `<tr><td>Huéspedes en casa${d.esHoy ? '' : ' al cierre'}</td><td class="t-right">${H.enCasa.length}</td></tr>`;
    h += `<tr><td>Reservas que llegan</td><td class="t-right">${H.reservas.length}</td></tr>`;
    if (I) {
        h += `<tr><td>Ocupación</td><td class="t-right">${pct(I.ocupacion)}</td></tr>`;
        h += `<tr><td>Habitaciones vendidas (noches)</td><td class="t-right">${Number(I.noches || 0).toFixed(I.noches % 1 ? 2 : 0)}${I.momentos ? ` + ${I.momentos} momentos` : ''}</td></tr>`;
        h += `<tr><td>Tarifa promedio (ADR)</td><td class="t-right">${I.adr == null ? '-' : din(I.adr, sim)}</td></tr>`;
        h += `<tr><td>RevPAR</td><td class="t-right">${I.revpar == null ? '-' : din(I.revpar, sim)}</td></tr>`;
    }
    h += `<tr class="t-tot"><td>Ingresos de caja</td><td class="t-right">${din(D.ingresos, sim)}</td></tr>`;
    h += `<tr><td>Egresos de caja</td><td class="t-right">${din(D.totalEgresos, sim)}</td></tr>`;
    h += `<tr class="t-tot"><td>NETO DEL DÍA</td><td class="t-right">${din(D.neto, sim)}</td></tr>`;
    h += `<tr><td>Por cobrar a huéspedes en casa (${D.porCobrar.folios})</td><td class="t-right">${din(D.porCobrar.saldo, sim)}</td></tr>`;
    if (D.cuentasPorCobrar && D.cuentasPorCobrar.cuentas) h += `<tr><td>Cuentas por cobrar pendientes (${D.cuentasPorCobrar.cuentas})</td><td class="t-right">${din(D.cuentasPorCobrar.saldo, sim)}</td></tr>`;
    h += '</table>';

    // Habitaciones ahora
    const est = d.estados || {};
    h += hr + '<div class="t-b">HABITACIONES (ahora)</div><table>' +
        Object.keys(est).sort().map(e => `<tr><td>${esc(e)}</td><td class="t-right">${est[e]}</td></tr>`).join('') + '</table>';

    // Dinero
    h += hr + '<div class="t-b">INGRESOS POR FORMA DE PAGO</div><table>';
    h += (D.porMetodo.length ? D.porMetodo.map(x => `<tr><td>${esc(x.metodo)} (${x.n})</td><td class="t-right">${din(x.total, sim)}</td></tr>`).join('') : '<tr><td class="t-sm">Sin ingresos</td><td></td></tr>') + '</table>';
    h += hr + '<div class="t-b">INGRESOS POR ÁREA</div><table>';
    h += (D.porArea.length ? D.porArea.map(x => `<tr><td>${esc(x.area)} (${x.n})</td><td class="t-right">${din(x.total, sim)}</td></tr>`).join('') : '<tr><td class="t-sm">Sin ingresos</td><td></td></tr>') + '</table>';
    if (I && I.ingresos) {
        const g = I.ingresos;
        h += hr + `<div class="t-b">PRODUCCIÓN POR ÁREA${I.sinIva ? ' (sin IVA)' : ''}</div><table>`;
        h += `<tr><td>Habitaciones</td><td class="t-right">${din(g.habitaciones, sim)}</td></tr>`;
        if (g.momentos) h += `<tr><td>Momentos</td><td class="t-right">${din(g.momentos, sim)}</td></tr>`;
        h += `<tr><td>Alimentos y bebidas</td><td class="t-right">${din(g.ayb, sim)}</td></tr>`;
        if (g.parqueadero) h += `<tr><td>Parqueadero</td><td class="t-right">${din(g.parqueadero, sim)}</td></tr>`;
        if (g.eventos) h += `<tr><td>Eventos</td><td class="t-right">${din(g.eventos, sim)}</td></tr>`;
        h += `<tr class="t-tot"><td>TOTAL</td><td class="t-right">${din(g.total, sim)}</td></tr></table>`;
    }
    if (d.consumos.length) {
        h += hr + '<div class="t-b">CONSUMOS VENDIDOS (incluye cargos a habitación)</div><table>' +
            d.consumos.map(x => `<tr><td>${esc(ORIGEN[x.origen] || x.origen)} (${x.cantidad} u.${x.cortesias ? `, ${x.cortesias} cortesías` : ''})</td><td class="t-right">${din(x.total, sim)}</td></tr>`).join('') + '</table>';
    }
    h += hr + `<div class="t-b">EGRESOS (${D.egresos.length})</div><table>`;
    h += (D.egresos.length ? D.egresos.map(x => `<tr><td>${esc(x.hora)} ${esc(x.rubro || x.detalle)}${x.rubro && x.detalle && !angosto ? ' - ' + esc(x.detalle) : ''}</td><td class="t-right">${din(x.monto, sim)}</td></tr>`).join('') : '<tr><td class="t-sm">Sin egresos</td><td></td></tr>') + '</table>';

    // Huéspedes
    const tabla = (titulo, lista, fila) => {
        let t = hr + `<div class="t-b">${titulo} (${lista.length})</div>`;
        if (!lista.length) return t + '<div class="t-sm">Ninguno</div>';
        return t + '<table>' + lista.map(fila).join('') + '</table>';
    };
    h += tabla('ENTRADAS', H.entradas, x => angosto
        ? `<tr><td>${esc(x.hora)} Hab. ${esc(x.habitacion)} ${esc(x.nombre)}</td><td class="t-right">${din(x.total, sim)}</td></tr>`
        : `<tr><td>${esc(x.hora)}</td><td>Hab. ${esc(x.habitacion)}</td><td>${esc(x.nombre)}</td><td>${esc(x.modalidad)}</td><td>Sale ${esc(x.salida)}</td><td class="t-right">${din(x.total, sim)}</td></tr>`);
    h += tabla('SALIDAS', H.salidas, x => angosto
        ? `<tr><td>${esc(x.hora)} Hab. ${esc(x.habitacion)} ${esc(x.nombre)}</td><td class="t-right">${x.saldo > 0.01 ? 'Debe ' + din(x.saldo, sim) : 'Pagado'}</td></tr>`
        : `<tr><td>${esc(x.hora)}</td><td>Hab. ${esc(x.habitacion)}</td><td>${esc(x.nombre)}</td><td>${esc(x.modalidad)}</td><td class="t-right">${x.saldo > 0.01 ? 'Debe ' + din(x.saldo, sim) : 'Pagado'}</td></tr>`);
    h += tabla(d.esHoy ? 'EN CASA' : 'EN CASA AL CIERRE', H.enCasa, x => angosto
        ? `<tr><td>Hab. ${esc(x.habitacion)} ${esc(x.nombre)}${x.vencida ? ' VENCIDA' : ''}</td><td class="t-right">${x.saldo > 0.01 ? din(x.saldo, sim) : ''}</td></tr>`
        : `<tr><td>Hab. ${esc(x.habitacion)}</td><td>${esc(x.nombre)}</td><td>${esc(x.modalidad)}</td><td>Sale ${esc(x.salida)}<span class="t-b">${x.vencida ? ' VENCIDA' : ''}</span></td><td class="t-right">${x.saldo > 0.01 ? 'Debe ' + din(x.saldo, sim) : 'Al día'}</td></tr>`);
    h += tabla('RESERVAS QUE LLEGAN', H.reservas, x => angosto
        ? `<tr><td>${esc(x.codigo)} ${esc(x.nombre)} (${esc(x.estado)})</td><td class="t-right">${din(x.total, sim)}</td></tr>`
        : `<tr><td>${esc(x.codigo)}</td><td>${esc(x.nombre)}</td><td>${esc(x.habitacion || x.tipo)}</td><td>${esc(x.estado)}</td><td>${esc(x.origen)}</td><td class="t-right">${din(x.total, sim)}${x.anticipo > 0 ? ` (anticipo ${din(x.anticipo, sim)})` : ''}</td></tr>`);

    h += `<br><div class="t-center t-sm">Impreso: ${esc(d.impreso)}</div>`;
    h += `<br><br><div class="t-row"><span>____________________</span><span>____________________</span></div><div class="t-row t-sm"><span>Elaborado por</span><span>Revisado por</span></div>`;
    return h;
}

async function diario(sedeId, fecha) {
    sedeId = sedeId || sedeActual();
    try {
        let hoy;
        try { const n = new Date(); hoy = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; } catch (_) { hoy = ''; }
        const op = await elegirFormato('diario', 'a4',
            `<label style="display:block;text-align:left;font-weight:700;font-size:.8rem;margin:4px 0;">Fecha</label>
             <input type="date" id="rc-fecha" class="swal2-input" style="margin:0;width:100%;" value="${fecha || hoy}" max="${hoy}">`);
        if (!op) return;
        const { data } = await api.get(`/impresiones/diario/${sedeId}`, { params: { fecha: op.fecha || hoy } });
        PT.imprimir(htmlDiario(data, op.formato !== 'a4'), { titulo: `Movimiento diario ${data.fecha}`, formato: op.formato, uso: op.formato === 'a4' ? 'DOCUMENTO' : 'RECIBO' });
    } catch (err) { error(err, 'No se pudo cargar el movimiento diario.'); }
}

const Recibos = { recibo, ofrecer, estadoCuenta, habitaciones, diario, htmlRecibo, htmlEstadoCuenta, htmlHabitaciones, htmlDiario };
module.exports = Recibos;
if (typeof window !== 'undefined') window.Recibos = Recibos;
