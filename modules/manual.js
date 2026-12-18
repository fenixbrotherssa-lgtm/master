// ==========================================
// ARCHIVO: manual.js — Pantalla del Manual de usuario (2026-12-17, v2.5.0; idiomas v2.5.3)
// ==========================================
// El contenido vive en manual_contenido.js (lo comparte el curso de capacitación).
// Búsqueda sin tildes, índice por grupos, capturas reales (assets/manual/*.jpg), glosario e impresión.
// Idiomas: i18n/manual_<cod>.json ({texto en español: traducción}), generado desde i18n_fuente/manual/.
// El manual sigue el idioma del sistema (Idioma.actual y el evento mh:idioma) y se puede elegir otro solo
// para el manual (selector "Idioma del manual"); la impresión sale en el idioma que se está viendo.

const contenido = require('./manual_contenido');
// En la edición en la nube (existe window.SaaS) se usa el mismo manual con sus diferencias
const ED = (typeof window !== 'undefined' && window.SaaS && contenido.edicionSaaS) ? contenido.edicionSaaS() : contenido;
const { MODULOS_MANUAL, GRUPOS_MANUAL, GLOSARIO_MANUAL } = ED;

const IDIOMAS_MANUAL = [
    { cod: 'es', nombre: 'Español' }, { cod: 'en', nombre: 'English' }, { cod: 'fr', nombre: 'Français' },
    { cod: 'pt', nombre: 'Português' }, { cod: 'zh', nombre: '中文' }
];
const ABOUT_ES = '<b>MasterHotel (SystemCore Hotel)</b> es el sistema de gestión hotelera de <b>CasRodsoft Development</b> para el Ecuador: recepción, reservas, caja, restaurante, inventario con costos reales, facturación electrónica SRI, cuentas por cobrar, indicadores, contabilidad y app móvil, para una o varias sedes. Este manual explica cada pantalla tal como la ves. Usa el buscador para encontrar un tema (por ejemplo <b>abono</b>, <b>factura</b> o <b>no-show</b>) y el botón <b>Abrir pantalla</b> para ir directo al módulo.';
const NOTA_LEGAL = 'El sistema de facturación electrónica (XML del SRI) y los documentos legales siguen en español; este manual se muestra en el idioma elegido.';

const _dics = {};
function leerDic(cod) {
    if (cod === 'es') return {};
    if (_dics[cod]) return _dics[cod];
    let d = {};
    try {
        const fs = require('fs'), path = require('path');
        const ruta = path.join(__dirname, '..', 'i18n', 'manual_' + cod + '.json');
        if (fs.existsSync(ruta)) d = JSON.parse(fs.readFileSync(ruta, 'utf8').replace(/^﻿/, ''));
    } catch (e) { /* sin fs: móvil */ }
    if (!Object.keys(d).length) {
        try { const x = new XMLHttpRequest(); x.open('GET', './i18n/manual_' + cod + '.json', false); x.send(null); if (x.responseText) d = JSON.parse(x.responseText); } catch (e) { /* sin diccionario */ }
    }
    return (_dics[cod] = d);
}

let idioma = 'es';        // idioma en el que se muestra el manual
let elegidoAMano = false; // true si se cambió con el selector del manual (deja de seguir al sistema)
const idiomaSistema = () => { try { const c = window.Idioma && window.Idioma.actual; return IDIOMAS_MANUAL.some(i => i.cod === c) ? c : 'es'; } catch (e) { return 'es'; } };
const T = s => (s && idioma !== 'es' && leerDic(idioma)[s]) || s;

const ic = name => '<i class="fas fa-' + name + '"></i>';
const sinTildes = s => String(s || '').replace(/<[^>]+>/g, ' ').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const porId = id => MODULOS_MANUAL.find(m => m.id === id);

function textoModulo(m) {
    const p = [m.title, m.purpose, m.note, m.ruta];
    (m.steps || []).forEach(s => p.push(s));
    (m.actions || []).forEach(a => p.push(a.label, a.desc));
    (m.sections || []).forEach(s => p.push(s.t, s.d));
    (m.warnings || []).forEach(w => p.push(w));
    // se busca en el idioma que se ve y también en español
    return sinTildes(p.map(T).join(' ') + (idioma !== 'es' ? ' ' + p.join(' ') : ''));
}

function htmlModulo(m) {
    const rol = m.role === 'admin'
        ? `<span class="mn-chip admin">${ic('shield-alt')} ${T('De inicio solo administrador')}</span>`
        : `<span class="mn-chip all">${ic('users')} ${T('Según los permisos del rol')}</span>`;
    const abrir = m.vista && m.vista !== 'dashboard'
        ? `<button class="mn-abrir" onclick="App.renderView('${m.vista}','viewport')">${ic('external-link-alt')} ${T('Abrir pantalla')}</button>` : '';
    const pasos = (m.steps || []).length ? `<h4 class="mn-lbl">${T('Cómo se usa, paso a paso')}</h4><ol class="mn-steps">${m.steps.map(s => `<li>${T(s)}</li>`).join('')}</ol>` : '';
    const acciones = (m.actions || []).length ? `<h4 class="mn-lbl">${T('Botones de esta pantalla')}</h4><table class="mn-acc"><tbody>${m.actions.map(a =>
        `<tr><td class="i"><span>${ic(a.icon)}</span></td><td class="l">${T(a.label)}</td><td class="d">${T(a.desc)}</td></tr>`).join('')}</tbody></table>` : '';
    const secciones = (m.sections || []).length ? `<h4 class="mn-lbl">${T('Conviene saber')}</h4><div class="mn-secs">${m.sections.map(s =>
        `<div class="mn-sec"><div class="t">${T(s.t)}</div><div class="d">${T(s.d)}</div></div>`).join('')}</div>` : '';
    const avisos = (m.warnings || []).length ? `<div class="mn-warn"><div class="t">${ic('exclamation-triangle')} ${T('Cuidado / errores comunes')}</div><ul>${m.warnings.map(w =>
        `<li>${ic('exclamation-circle')}<span>${T(w)}</span></li>`).join('')}</ul></div>` : '';
    const nota = m.note ? `<div class="mn-note">${ic('info-circle')}<div>${T(m.note)}</div></div>` : '';
    // captura con la interfaz en el idioma elegido (assets/manual/<cod>/); si no existe, la de español
    const img = m.img ? (idioma === 'es'
        ? `<figure class="mn-shot"><img src="assets/manual/${m.img}" alt="${T(m.title)}" onerror="this.closest('figure').remove()"></figure>`
        : `<figure class="mn-shot"><img src="assets/manual/${idioma}/${m.img}" alt="${T(m.title)}" onerror="if(!this.dataset.es){this.dataset.es=1;this.src='assets/manual/${m.img}'}else{this.closest('figure').remove()}"></figure>`) : '';
    return `<section class="mn-mod" id="mn-${m.id}">
        <div class="mn-head">
            <div class="mn-icon" style="background:${m.color}1f;color:${m.color}">${ic(m.icon)}</div>
            <div class="mn-tw">
                <div class="mn-eye"><span class="mn-ruta">${T(m.ruta) || ''}</span>${rol}${abrir}</div>
                <h2>${T(m.title)}</h2>
                <p>${T(m.purpose)}</p>
            </div>
        </div>
        ${img}${nota}${pasos}${acciones}${secciones}${avisos}
    </section>`;
}

function htmlGlosario() {
    return `<section class="mn-mod" id="mn-glosario">
        <div class="mn-head"><div class="mn-icon" style="background:#c5a0591f;color:#c5a059">${ic('spell-check')}</div>
        <div class="mn-tw"><div class="mn-eye"><span class="mn-ruta">${T('Anexo')}</span></div><h2>${T('Glosario')}</h2><p>${T('Términos que aparecen en las pantallas y reportes.')}</p></div></div>
        <div class="mn-secs">${GLOSARIO_MANUAL.map(g => `<div class="mn-sec"><div class="t">${T(g.t)}</div><div class="d">${T(g.d)}</div></div>`).join('')}</div>
    </section>`;
}

const ManualModule = {
    init() {
        const v = document.getElementById('mn-version');
        if (v) { try { v.textContent = 'v' + require('../package.json').version; } catch (_) {} }
        elegidoAMano = false;
        const sel = document.getElementById('mn-idioma');
        if (sel) {
            sel.innerHTML = IDIOMAS_MANUAL.map(i => `<option value="${i.cod}">${i.nombre}</option>`).join('');
            sel.onchange = () => { elegidoAMano = true; this.cambiarIdioma(sel.value); };
        }
        // Si cambian el idioma del sistema con el manual abierto, el manual lo sigue (salvo que se eligiera otro aquí)
        if (!this._escuchando && typeof window !== 'undefined') {
            this._escuchando = true;
            window.addEventListener('mh:idioma', () => {
                if (!document.getElementById('mn-main') || elegidoAMano) return;
                this.cambiarIdioma(idiomaSistema());
            });
        }
        this.cambiarIdioma(idiomaSistema());
    },

    get idioma() { return idioma; },

    cambiarIdioma(cod) {
        idioma = IDIOMAS_MANUAL.some(i => i.cod === cod) ? cod : 'es';
        const sel = document.getElementById('mn-idioma'); if (sel) sel.value = idioma;
        const txt = (id, s) => { const el = document.getElementById(id); if (el) el.textContent = T(s); };
        txt('mn-titulo', 'Manual de usuario');
        txt('mn-imprimir-txt', 'IMPRIMIR / PDF');
        const lbl = document.getElementById('mn-idioma-lbl'); if (lbl) lbl.title = T('Idioma del manual');
        const back = document.getElementById('mn-back'); if (back) back.title = T('Regresar');
        const about = document.getElementById('mn-about');
        if (about) about.innerHTML = T(ABOUT_ES) + (idioma !== 'es' ? `<div class="mn-legal">${T(NOTA_LEGAL)}</div>` : '');
        const q = document.getElementById('mn-buscar');
        if (q) q.placeholder = T('Buscar en el manual...');
        this.filtrar(q ? q.value : '');
    },

    filtrar(q) {
        q = sinTildes(q).trim();
        const visibles = q ? MODULOS_MANUAL.filter(m => textoModulo(m).includes(q)) : MODULOS_MANUAL;
        const ids = new Set(visibles.map(m => m.id));
        // índice
        let toc = '';
        GRUPOS_MANUAL.forEach(g => {
            const aqui = g.ids.filter(id => ids.has(id)).map(porId).filter(Boolean);
            if (!aqui.length) return;
            toc += `<div class="mn-tg"><div class="mn-tl">${T(g.label)}</div>${aqui.map(m =>
                `<a onclick="ManualModule.ir('${m.id}')">${ic(m.icon)}<span>${T(m.title)}</span>${m.role === 'admin' ? '<em>ADMIN</em>' : ''}</a>`).join('')}</div>`;
        });
        if (!q) toc += `<div class="mn-tg"><div class="mn-tl">${T('Anexo')}</div><a onclick="ManualModule.ir('glosario')">${ic('spell-check')}<span>${T('Glosario')}</span></a></div>`;
        document.getElementById('mn-toc').innerHTML = toc || `<div class="mn-vacio">${T('Sin resultados para esa búsqueda.')}</div>`;
        // contenido, en el orden del índice
        const orden = GRUPOS_MANUAL.flatMap(g => g.ids).filter(id => ids.has(id)).map(porId).filter(Boolean);
        document.getElementById('mn-main').innerHTML = orden.map(htmlModulo).join('') + (q ? '' : htmlGlosario());
    },

    ir(id) {
        const el = document.getElementById('mn-' + id);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },

    // HTML completo de la impresión (en el idioma que se está viendo); separado para poder probarlo
    htmlImpresion() {
        const css = (document.getElementById('mn-estilos') || {}).textContent || '';
        const base = 'file:///' + require('path').join(__dirname, '..').replace(/\\/g, '/') + '/';
        const orden = GRUPOS_MANUAL.flatMap(g => g.ids).map(porId).filter(Boolean);
        const ver = document.getElementById('mn-version') ? document.getElementById('mn-version').textContent : '';
        const legal = idioma !== 'es' ? `<p class="mn-legal">${T(NOTA_LEGAL)}</p>` : '';
        return `<!DOCTYPE html><html lang="${idioma}"><head><meta charset="utf-8"><base href="${base}"><title>${T('Manual de usuario MasterHotel')}</title>
            <link rel="stylesheet" href="assets/vendor/fontawesome/css/all.min.css"><style>${css} body{margin:0;background:#fff} .mn-abrir{display:none!important}</style></head>
            <body data-no-traducir><div class="mn-wrap mn-print"><div class="mn-portada"><h1>${T('Manual de usuario')}</h1><h2>MasterHotel · SystemCore Hotel</h2>
            <p>${ver} · CasRodsoft Development</p>${legal}</div>
            <main class="mn-main">${orden.map(htmlModulo).join('')}${htmlGlosario()}</main></div></body></html>`;
    },

    imprimir() {
        // Ventana aparte con todo el manual (sin índice ni filtros) → cuadro de impresión (PDF o papel)
        const w = window.open('', '_blank', 'width=1000,height=800');
        if (!w) return;
        w.document.write(this.htmlImpresion());
        w.document.close();
        setTimeout(() => { w.focus(); w.print(); }, 900);
    }
};

if (typeof window !== 'undefined') window.ManualModule = ManualModule;
module.exports = ManualModule;
