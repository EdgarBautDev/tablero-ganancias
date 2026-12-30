// Vista de Gasolina: registro de cargas en Inicio. Reemplaza el gasto
// diario de gasolina (v22): cada carga suma como gasto en el resumen
// mensual y entre cargas con tanque lleno se calcula el rendimiento.
import {
    leerCargasGasolina, guardarCargasGasolina, kmActual
} from '../storage.js';
import { rendimientoGasolina } from '../calculos.js';

function dinero(n) { return '$' + Number(n || 0).toFixed(2); }
function fechaHoy() {
    var h = new Date();
    return h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0') +
        '-' + String(h.getDate()).padStart(2, '0');
}
function campo(id, etiqueta, tipo, extra) {
    return '<div class="input-field"><label for="' + id + '">' + etiqueta +
        '</label><input id="' + id + '" type="' + tipo + '" ' + (extra || '') + '></div>';
}

function crearVista() {
    var formulario = document.getElementById('incomeForm');
    if (!formulario || document.getElementById('vistaGasolina')) return;
    var vista = document.createElement('div');
    vista.id = 'vistaGasolina';
    vista.innerHTML =
        '<section class="section"><h2>Gasolina</h2>' +
        '<div id="gasResumen" class="card"></div></section>' +
        '<form id="gasForm" class="card form-card">' +
        '<div class="form-row">' +
        campo('gasFecha', 'Fecha', 'date') +
        campo('gasOdometro', 'Odómetro (km)', 'number', 'placeholder="0" inputmode="numeric" min="0"') +
        '</div><div class="form-row">' +
        campo('gasLitros', 'Litros', 'number', 'placeholder="0" inputmode="decimal" min="0" step="0.01"') +
        campo('gasCosto', 'Costo ($)', 'number', 'placeholder="0" inputmode="decimal" min="0" step="0.01"') +
        '</div>' +
        '<label class="ajuste-fila"><span>Tanque lleno</span>' +
        '<input type="checkbox" id="gasTanqueLleno" class="ajuste-switch"></label>' +
        '<p class="respaldo-nota">Marca tanque lleno cuando llenes hasta arriba: ' +
        'con dos cargas así se calcula tu rendimiento en km por litro. ' +
        'El costo de cada carga se resta en el resumen mensual.</p>' +
        '<button type="submit" class="btn-primary">Guardar carga</button>' +
        '</form>' +
        '<section class="section"><h2>Historial de cargas</h2>' +
        '<div id="gasHistorial"></div></section>';
    formulario.insertAdjacentElement('afterend', vista);
    document.getElementById('gasFecha').value = fechaHoy();
    var km = kmActual();
    if (km > 0) document.getElementById('gasOdometro').value = km;
    document.getElementById('gasForm').addEventListener('submit', guardarCarga);
    pintar();
}

function guardarCarga(evento) {
    evento.preventDefault();
    var valor = function (id) { return document.getElementById(id).value.trim(); };
    var carga = {
        id: Date.now(),
        fecha: valor('gasFecha') || fechaHoy(),
        odometro: Number(valor('gasOdometro')) || 0,
        litros: Number(valor('gasLitros')) || 0,
        costo: Number(valor('gasCosto')) || 0,
        tanqueLleno: document.getElementById('gasTanqueLleno').checked
    };
    if (carga.odometro < 0 || carga.costo < 0) {
        alert('Los valores no pueden ser negativos.');
        return;
    }
    if (carga.litros <= 0) {
        alert('Escribe cuántos litros cargaste.');
        return;
    }
    var lista = leerCargasGasolina();
    lista.push(carga);
    guardarCargasGasolina(lista);
    evento.target.reset();
    document.getElementById('gasFecha').value = fechaHoy();
    pintar();
    if (typeof updateMensualSummary === 'function') updateMensualSummary();
    alert('Carga guardada.');
}

function borrar(id) {
    if (!confirm('¿Borrar esta carga de gasolina?')) return;
    guardarCargasGasolina(leerCargasGasolina().filter(function (c) { return c.id !== id; }));
    pintar();
    if (typeof updateMensualSummary === 'function') updateMensualSummary();
}

function pintar() {
    var resumen = document.getElementById('gasResumen');
    var historial = document.getElementById('gasHistorial');
    if (!resumen || !historial) return;
    var lista = leerCargasGasolina().slice().sort(function (a, b) {
        return b.odometro - a.odometro || (a.fecha < b.fecha ? 1 : -1);
    });
    var rendimiento = rendimientoGasolina(lista);
    var textoRendimiento = rendimiento.ultimo
        ? rendimiento.ultimo.kmPorLitro.toFixed(1) + ' km/L'
        : '—';
    var textoCostoKm = rendimiento.ultimo
        ? dinero(rendimiento.ultimo.costoPorKm) + '/km'
        : '—';
    var textoPromedio = rendimiento.promedio
        ? '<div class="metric-item"><span class="m-label">Promedio (' +
          rendimiento.tramos + ' tramo' + (rendimiento.tramos === 1 ? '' : 's') +
          ')</span><span class="m-val">' +
          rendimiento.promedio.kmPorLitro.toFixed(1) + ' km/L · ' +
          dinero(rendimiento.promedio.costoPorKm) + '/km</span></div>'
        : '';
    resumen.innerHTML =
        '<div class="metrics-grid">' +
        '<div class="metric-item"><span class="m-label">Rendimiento (último tramo)</span>' +
        '<span class="m-val">' + textoRendimiento + '</span></div>' +
        '<div class="metric-item"><span class="m-label">Costo por km (último tramo)</span>' +
        '<span class="m-val">' + textoCostoKm + '</span></div>' +
        textoPromedio +
        '<div class="metric-item"><span class="m-label">Cargas registradas</span>' +
        '<span class="m-val">' + lista.length + '</span></div></div>' +
        (rendimiento.ultimo ? '' :
            '<p class="respaldo-nota">El rendimiento aparece cuando tengas dos ' +
            'cargas marcadas como tanque lleno.</p>');

    if (!lista.length) {
        historial.innerHTML =
            '<div class="card empty-state">Aún no registras cargas de gasolina.</div>';
        return;
    }
    historial.innerHTML = lista.map(function (c) {
        return '<div class="card historial-card">' +
            '<div class="historial-header"><div>' +
            '<span class="historial-date">' +
            c.fecha.split('-').reverse().join('/') + '</span>' +
            '<span class="historial-sub">' +
            c.odometro.toLocaleString('es-MX') + ' km · ' +
            Number(c.litros).toFixed(2) + ' L' +
            (c.tanqueLleno ? ' · Tanque lleno' : '') + '</span></div>' +
            '<span class="historial-neta">' + dinero(c.costo) + '</span></div>' +
            '<div class="historial-metrics">' +
            '<button type="button" class="btn-borrar-mant" data-id="' + c.id +
            '">Borrar</button></div></div>';
    }).join('');
    historial.querySelectorAll('.btn-borrar-mant').forEach(function (b) {
        b.addEventListener('click', function () { borrar(Number(b.dataset.id)); });
    });
}

window.renderGasolina = pintar;

if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', crearVista);
    } else {
        crearVista();
    }
}
