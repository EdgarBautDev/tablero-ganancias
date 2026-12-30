// Vista de Ajustes: apps en las que reparte el usuario, gasto fijo
// mensual y visibilidad de campos. Controla la barra inferior.
import { leerConfiguracion, guardarConfiguracion } from '../storage.js';

// Ajustes: apps en las que reparte el usuario, gasto fijo mensual y
// visibilidad de campos. Configuracion en localStorage 'configuracion'.

function aplicar(cfg) {
    var visibilidad = {
        uber: cfg.apps.uber, didi: cfg.apps.didi, rappi: cfg.apps.rappi,
        indriver: cfg.apps.indriver, dostavista: cfg.apps.dostavista,
        borzo: cfg.apps.borzo,
        ingresoFijo: cfg.ingresoFijo, propinas: cfg.propinas
    };
    Object.keys(visibilidad).forEach(function (id) {
        var input = document.getElementById(id);
        if (input && input.closest('.input-field')) {
            input.closest('.input-field').style.display = visibilidad[id] ? '' : 'none';
        }
    });
    var filaRappi = document.getElementById('filaRappi');
    if (filaRappi) filaRappi.style.display =
        (cfg.apps.rappi || cfg.apps.indriver) ? '' : 'none';
    var filaAppsExtra = document.getElementById('filaAppsExtra');
    if (filaAppsExtra) filaAppsExtra.style.display =
        (cfg.apps.dostavista || cfg.apps.borzo) ? '' : 'none';
    if (typeof updateMensualSummary === 'function') updateMensualSummary();
}

function interruptor(id, etiqueta, activo) {
    return '<label class="ajuste-fila"><span>' + etiqueta + '</span>' +
        '<input type="checkbox" id="' + id + '"' + (activo ? ' checked' : '') +
        ' class="ajuste-switch"></label>';
}

function crearVista() {
    var cfg = leerConfiguracion();
    var vista = document.createElement('div');
    vista.id = 'vistaAjustes';
    vista.style.display = 'none';
    vista.innerHTML =
        '<section class="section"><h2>Ajustes</h2>' +
        '<div class="card"><h3>Apps en las que repartes</h3>' +
        interruptor('cfgUber', 'Uber', cfg.apps.uber) +
        interruptor('cfgDidi', 'Didi', cfg.apps.didi) +
        interruptor('cfgRappi', 'Rappi', cfg.apps.rappi) +
        interruptor('cfgIndriver', 'Indriver', cfg.apps.indriver) +
        interruptor('cfgDostavista', 'Dostavista', cfg.apps.dostavista) +
        interruptor('cfgBorzo', 'Borzo', cfg.apps.borzo) +
        '<h3>Otros ingresos</h3>' +
        interruptor('cfgIngresoFijo', 'Otro ingreso', cfg.ingresoFijo) +
        interruptor('cfgPropinas', 'Propinas', cfg.propinas) +
        '</div></section>' +
        '<section class="section"><h2>Gastos fijos</h2>' +
        '<div class="card"><div class="form-row single-col">' +
        '<div class="input-field"><label for="cfgPlanDatos">' +
        'Plan de datos mensual ($)</label>' +
        '<input id="cfgPlanDatos" type="number" inputmode="decimal" min="0" step="0.01" value="' +
        cfg.planDatos + '"></div></div>' +
        '<p class="respaldo-nota">Se descuenta una sola vez al mes en el Resumen Mensual.</p>' +
        '</div></section>';
    document.querySelector('.app-container').appendChild(vista);

    vista.addEventListener('change', function () {
        var nueva = {
            apps: {
                uber: document.getElementById('cfgUber').checked,
                didi: document.getElementById('cfgDidi').checked,
                rappi: document.getElementById('cfgRappi').checked,
                indriver: document.getElementById('cfgIndriver').checked,
                dostavista: document.getElementById('cfgDostavista').checked,
                borzo: document.getElementById('cfgBorzo').checked
            },
            ingresoFijo: document.getElementById('cfgIngresoFijo').checked,
            propinas: document.getElementById('cfgPropinas').checked,
            planDatos: Number(document.getElementById('cfgPlanDatos').value) || 0
        };
        guardarConfiguracion(nueva);
        aplicar(nueva);
    });
    aplicar(cfg);
}

function mostrar(destino) {
    var contenedor = document.querySelector('.app-container');
    Array.prototype.forEach.call(contenedor.children, function (hijo) {
        if (hijo.tagName === 'HEADER') return;
        if (hijo.id === 'vistaMantenimiento') {
            hijo.style.display = destino === 'mantenimiento' ? '' : 'none';
        } else if (hijo.id === 'vistaAjustes') {
            hijo.style.display = destino === 'ajustes' ? '' : 'none';
        } else {
            hijo.style.display = destino === 'inicio' ? '' : 'none';
        }
    });
    document.getElementById('navInicio').classList.toggle('nav-activa', destino === 'inicio');
    document.getElementById('navMantenimiento').classList.toggle('nav-activa', destino === 'mantenimiento');
    document.getElementById('navAjustes').classList.toggle('nav-activa', destino === 'ajustes');
    window.scrollTo(0, 0);
}

// Tras importar un respaldo, refresca interruptores y visibilidad.
window.aplicarConfiguracionImportada = function () {
    var cfg = leerConfiguracion();
    var poner = function (id, valor) {
        var el = document.getElementById(id);
        if (el) el.checked = valor;
    };
    poner('cfgUber', cfg.apps.uber);
    poner('cfgDidi', cfg.apps.didi);
    poner('cfgRappi', cfg.apps.rappi);
    poner('cfgIndriver', cfg.apps.indriver);
    poner('cfgDostavista', cfg.apps.dostavista);
    poner('cfgBorzo', cfg.apps.borzo);
    poner('cfgIngresoFijo', cfg.ingresoFijo);
    poner('cfgPropinas', cfg.propinas);
    var plan = document.getElementById('cfgPlanDatos');
    if (plan) plan.value = cfg.planDatos;
    aplicar(cfg);
};

document.addEventListener('DOMContentLoaded', function () {
    crearVista();
    document.getElementById('navInicio').addEventListener('click', function () { mostrar('inicio'); });
    document.getElementById('navMantenimiento').addEventListener('click', function () { mostrar('mantenimiento'); });
    document.getElementById('navAjustes').addEventListener('click', function () { mostrar('ajustes'); });
});

