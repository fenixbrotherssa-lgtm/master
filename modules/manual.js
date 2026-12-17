// ==========================================
// ARCHIVO: manual.js — Pantalla del Manual de usuario (2026-12-17, v2.5.0)
// ==========================================
// El contenido vive en manual_contenido.js (lo comparte el curso de capacitación).
// Búsqueda sin tildes, índice por grupos, capturas reales (assets/manual/*.jpg), glosario e impresión.

const contenido = require('./manual_contenido');
// En la edición en la nube (existe window.SaaS) se usa el mismo manual con sus diferencias
const ED = (typeof window !== 'undefined' && window.SaaS && contenido.edicionSaaS) ? contenido.edicionSaaS() : contenido;
const { MODULOS_MANUAL, GRUPOS_MANUAL, GLOSARIO_MANUAL } = ED;

const ic = name => '<i class="fas fa-' + name + '"></i>';
const sinTildes = s => String(s || '').replace(/<[^>]+>/g, ' ').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const porId = id => MODULOS_MANUAL.find(m => m.id === id);

function textoModulo(m) {
    const p = [m.title, m.purpose, m.note, m.ruta];
    (m.steps || []).forEach(s => p.push(s));
    (m.actions || []).forEach(a => p.push(a.label, a.desc));
    (m.sections || []).forEach(s => p.push(s.t, s.d));
    (m.warnings || []).forEach(w => p.push(w));
    return sinTildes(p.join(' '));
}

function htmlModulo(m) {
    const rol = m.role === 'admin'
        ? `<span class="mn-chip admin">${ic('shield-alt')} De inicio solo administrador</span>`
        : `<span class="mn-chip all">${ic('users')} Según los permisos del rol</span>`;
    const abrir = m.vista && m.vista !== 'dashboard'
        ? `<button class="mn-abrir" onclick="App.renderView('${m.vista}','viewport')">${ic('external-link-alt')} Abrir pantalla</button>` : '';
    const pasos = (m.steps || []).length ? `<h4 class="mn-lbl">Cómo se usa, paso a paso</h4><ol class="mn-steps">${m.steps.map(s => `<li>${s}</li>`).join('')}</ol>` : '';
    const acciones = (m.actions || []).length ? `<h4 class="mn-lbl">Botones de esta pantalla</h4><table class="mn-acc"><tbody>${m.actions.map(a =>
        `<tr><td class="i"><span>${ic(a.icon)}</span></td><td class="l">${a.label}</td><td class="d">${a.desc}</td></tr>`).join('')}</tbody></table>` : '';
    const secciones = (m.sections || []).length ? `<h4 class="mn-lbl">Conviene saber</h4><div class="mn-secs">${m.sections.map(s =>
        `<div class="mn-sec"><div class="t">${s.t}</div><div class="d">${s.d}</div></div>`).join('')}</div>` : '';
    const avisos = (m.warnings || []).length ? `<div class="mn-warn"><div class="t">${ic('exclamation-triangle')} Cuidado / errores comunes</div><ul>${m.warnings.map(w =>
        `<li>${ic('exclamation-circle')}<span>${w}</span></li>`).join('')}</ul></div>` : '';
    const nota = m.note ? `<div class="mn-note">${ic('info-circle')}<div>${m.note}</div></div>` : '';
    const img = m.img ? `<figure class="mn-shot"><img src="assets/manual/${m.img}" alt="${m.title}" onerror="this.closest('figure').remove()"></figure>` : '';
    return `<section class="mn-mod" id="mn-${m.id}">
        <div class="mn-head">
            <div class="mn-icon" style="background:${m.color}1f;color:${m.color}">${ic(m.icon)}</div>
            <div class="mn-tw">
                <div class="mn-eye"><span class="mn-ruta">${m.ruta || ''}</span>${rol}${abrir}</div>
                <h2>${m.title}</h2>
                <p>${m.purpose}</p>
            </div>
        </div>
        ${img}${nota}${pasos}${acciones}${secciones}${avisos}
    </section>`;
}

function htmlGlosario() {
    return `<section class="mn-mod" id="mn-glosario">
        <div class="mn-head"><div class="mn-icon" style="background:#c5a0591f;color:#c5a059">${ic('spell-check')}</div>
        <div class="mn-tw"><div class="mn-eye"><span class="mn-ruta">Anexo</span></div><h2>Glosario</h2><p>Términos que aparecen en las pantallas y reportes.</p></div></div>
        <div class="mn-secs">${GLOSARIO_MANUAL.map(g => `<div class="mn-sec"><div class="t">${g.t}</div><div class="d">${g.d}</div></div>`).join('')}</div>
    </section>`;
}

const ManualModule = {
    init() {
        const v = document.getElementById('mn-version');
        if (v) { try { v.textContent = 'v' + require('../package.json').version; } catch (_) {} }
        this.filtrar('');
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
            toc += `<div class="mn-tg"><div class="mn-tl">${g.label}</div>${aqui.map(m =>
                `<a onclick="ManualModule.ir('${m.id}')">${ic(m.icon)}<span>${m.title}</span>${m.role === 'admin' ? '<em>ADMIN</em>' : ''}</a>`).join('')}</div>`;
        });
        if (!q) toc += `<div class="mn-tg"><div class="mn-tl">Anexo</div><a onclick="ManualModule.ir('glosario')">${ic('spell-check')}<span>Glosario</span></a></div>`;
        document.getElementById('mn-toc').innerHTML = toc || '<div class="mn-vacio">Sin resultados para esa búsqueda.</div>';
        // contenido, en el orden del índice
        const orden = GRUPOS_MANUAL.flatMap(g => g.ids).filter(id => ids.has(id)).map(porId).filter(Boolean);
        document.getElementById('mn-main').innerHTML = orden.map(htmlModulo).join('') + (q ? '' : htmlGlosario());
    },

    ir(id) {
        const el = document.getElementById('mn-' + id);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },

    imprimir() {
        // Ventana aparte con todo el manual (sin índice ni filtros) → cuadro de impresión (PDF o papel)
        const css = (document.getElementById('mn-estilos') || {}).textContent || '';
        const base = 'file:///' + require('path').join(__dirname, '..').replace(/\\/g, '/') + '/';
        const orden = GRUPOS_MANUAL.flatMap(g => g.ids).map(porId).filter(Boolean);
        const w = window.open('', '_blank', 'width=1000,height=800');
        if (!w) return;
        w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><base href="${base}"><title>Manual de usuario MasterHotel</title>
            <link rel="stylesheet" href="assets/vendor/fontawesome/css/all.min.css"><style>${css} body{margin:0;background:#fff} .mn-abrir{display:none!important}</style></head>
            <body><div class="mn-wrap mn-print"><div class="mn-portada"><h1>Manual de usuario</h1><h2>MasterHotel · SystemCore Hotel</h2>
            <p>${document.getElementById('mn-version') ? document.getElementById('mn-version').textContent : ''} · CasRodsoft Development</p></div>
            <main class="mn-main">${orden.map(htmlModulo).join('')}${htmlGlosario()}</main></div></body></html>`);
        w.document.close();
        setTimeout(() => { w.focus(); w.print(); }, 900);
    }
};

if (typeof window !== 'undefined') window.ManualModule = ManualModule;
module.exports = ManualModule;
