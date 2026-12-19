// Integraciones del hotel (SaaS): pasarela de pago propia, correo para huéspedes,
// datos del channel manager y del portal de reservas. Solo administrador.
const api = require('./api');

const IntegracionesModule = {
    async init() {
        document.getElementById('int-pasarela').onchange = () => this._mostrarCampos();
        document.getElementById('int-guardar').onclick = () => this.guardar();
        document.getElementById('int-wh-regenerar').onclick = () => this.regenerarWebhook();
        document.querySelectorAll('[data-copiar]').forEach(i => i.onclick = () => {
            navigator.clipboard.writeText(document.getElementById(i.dataset.copiar).textContent);
            Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Copiado', timer: 1500, showConfirmButton: false });
        });
        await this.cargar();
    },

    _mostrarCampos() {
        const p = document.getElementById('int-pasarela').value;
        document.getElementById('int-pasarela-campos').style.display = p ? '' : 'none';
        document.getElementById('int-store-box').style.display = p === 'payphone' ? '' : 'none';
    },

    async cargar() {
        try {
            const { data } = await api.get('/integraciones');
            const h = data.hotel;
            document.getElementById('int-hotel').textContent = h.nombre;
            const mods = [h.modulos.cerraduras && 'Cerraduras', h.modulos.whatsapp && 'WhatsApp'].filter(Boolean).join(', ') || 'ninguno';
            document.getElementById('int-datos').innerHTML =
                `Código del hotel: <b style="letter-spacing:2px">${h.codigo}</b> (lo usa su personal para iniciar sesión)<br>` +
                `Plan: <b>${h.plan}</b> · Sedes permitidas: <b>${h.sedesPermitidas}</b> · Módulos adicionales: <b>${mods}</b>`;
            document.getElementById('int-pasarela').value = data.pasarela.tipo || '';
            document.getElementById('int-key').value = data.pasarela.key || '';
            document.getElementById('int-store').value = data.pasarela.storeId || '';
            document.getElementById('int-mail-user').value = data.correo.user || '';
            document.getElementById('int-mail-pass').value = data.correo.pass || '';
            document.getElementById('int-mail-reply').value = data.correo.responderA || '';
            document.getElementById('int-wh-url').textContent = data.webhook.url;
            document.getElementById('int-wh-secret').textContent = data.webhook.secret || '(sin clave)';
            document.getElementById('int-portal-disp').textContent = data.portal.disponibilidad;
            document.getElementById('int-portal-res').textContent = data.portal.reservas;
            this._mostrarCampos();
        } catch (e) {
            Swal.fire('Integraciones', e.response?.data?.message || 'No se pudieron cargar.', 'error');
        }
    },

    async guardar() {
        try {
            await api.put('/integraciones', {
                pasarela: {
                    tipo: document.getElementById('int-pasarela').value,
                    key: document.getElementById('int-key').value,
                    storeId: document.getElementById('int-store').value
                },
                correo: {
                    user: document.getElementById('int-mail-user').value,
                    pass: document.getElementById('int-mail-pass').value,
                    responderA: document.getElementById('int-mail-reply').value
                }
            });
            Swal.fire({ icon: 'success', title: 'Integraciones guardadas', timer: 1800, showConfirmButton: false });
            this.cargar();
        } catch (e) {
            Swal.fire('Error', e.response?.data?.message || 'No se pudo guardar.', 'error');
        }
    },

    async regenerarWebhook() {
        const r = await Swal.fire({
            icon: 'warning', title: '¿Generar una clave nueva?',
            text: 'La clave anterior deja de funcionar de inmediato: tendrá que actualizarla en su channel manager.',
            showCancelButton: true, confirmButtonText: 'Sí, generar', cancelButtonText: 'Cancelar'
        });
        if (!r.isConfirmed) return;
        try {
            const { data } = await api.post('/integraciones/webhook/regenerar');
            await Swal.fire({
                icon: 'success', title: 'Clave nueva',
                html: `Cópiela ahora, no se volverá a mostrar completa:<br><br><code style="font-size:.9rem;word-break:break-all">${data.secret}</code>`
            });
            this.cargar();
        } catch (e) {
            Swal.fire('Error', e.response?.data?.message || 'No se pudo generar.', 'error');
        }
    }
};

module.exports = IntegracionesModule;
