// Vista de Respaldo: exportar e importar datos (ganancias,
// mantenimientos y configuracion) en un archivo JSON.
import {
    leerGanancias, guardarGanancias, leerMantenimientos,
    guardarMantenimientos, leerCargasGasolina, guardarCargasGasolina,
    leerConfiguracionCruda, guardarConfiguracion
} from '../storage.js';
import { calcularDia } from '../calculos.js';

// respaldo.js — Exportar / importar los registros del Tablero de Ganancias.
//
// Qué hace, en simple:
// 1) "Exportar mis datos" descarga un archivo .json con todos los registros
//    guardados en localStorage bajo la clave 'ganancias'.
// 2) "Importar datos" lee un archivo .json de esos y lo MEZCLA con lo que
//    ya hay: una fecha que ya existe se reemplaza con la del archivo y una
//    fecha nueva se agrega. Nada se borra sin avisar: antes de aplicar,
//    pide confirmación con el conteo exacto.
// 3) Si el archivo no es válido, avisa y no toca ningún registro.
//
// No cambia ningún cálculo del Tablero: al importar, los totales de cada
// día se vuelven a calcular desde los datos base, igual que en saveData().

var CAMPOS_BASE = [
    'ingresoFijo', 'uber', 'didi', 'rappi', 'indriver', 'dostavista',
    'borzo', 'propinas',
    'horas', 'minutos', 'kmInicial', 'kmFinal',
    'gastosGasolina', 'gastosMantenimiento', 'gastosOtros'
];

// Fecha de hoy en hora local (no UTC), para el nombre del archivo.
function fechaLocalHoy() {
    var ahora = new Date();
    var mes = String(ahora.getMonth() + 1).padStart(2, '0');
    var dia = String(ahora.getDate()).padStart(2, '0');
    return ahora.getFullYear() + '-' + mes + '-' + dia;
}

function esFechaValida(texto) {
    if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
    var fecha = new Date(texto + 'T00:00:00');
    if (isNaN(fecha.getTime())) return false;
    // JS ajusta fechas imposibles (2026-02-31 pasa a marzo):
    // comparar que el dia, mes y año coincidan con el texto.
    var partes = texto.split('-');
    return fecha.getFullYear() === Number(partes[0])
        && fecha.getMonth() + 1 === Number(partes[1])
        && fecha.getDate() === Number(partes[2]);
}

// Revisa un registro del archivo y lo deja completo, recalculando
// distancia, tiempo, ingresos, gastos y ganancia desde los datos base.
// Devuelve null si el registro no es válido.
function normalizarRegistro(registro) {
    if (!registro || typeof registro !== 'object' || !esFechaValida(registro.date)) {
        return null;
    }
    var datos = { date: registro.date };
    for (var i = 0; i < CAMPOS_BASE.length; i++) {
        var campo = CAMPOS_BASE[i];
        var valor = registro[campo];
        if (valor === undefined || valor === null) valor = 0;
        if (typeof valor !== 'number' || !isFinite(valor) || valor < 0) return null;
        datos[campo] = valor;
    }
    if (datos.minutos < 0 || datos.minutos > 59) return null;
    if (datos.kmFinal < datos.kmInicial) return null;

    Object.assign(datos, calcularDia(datos));
    return datos;
}

// Valida el contenido completo del archivo. Si algo falla, devuelve
// { error: '...' } y no se aplica nada.
function validarArchivo(contenido) {
    var datos;
    try {
        datos = JSON.parse(contenido);
    } catch (e) {
        return { error: 'El archivo no es un JSON válido.' };
    }
    // Formato nuevo: { registros: [...], mantenimientos: [...] }.
    // Formato anterior: solo la lista de registros.
    var mantenimientos = [];
    var cargasGasolina = [];
    var configuracion = null;
    if (datos && !Array.isArray(datos) && Array.isArray(datos.registros)) {
        mantenimientos = Array.isArray(datos.mantenimientos) ? datos.mantenimientos : [];
        // Respaldos anteriores a v22 no traen cargas: quedan vacias.
        cargasGasolina = Array.isArray(datos.cargasGasolina) ? datos.cargasGasolina : [];
        configuracion = datos.configuracion || null;
        datos = datos.registros;
    }
    if (!Array.isArray(datos)) {
        return { error: 'El archivo no contiene una lista de registros.' };
    }
    var registros = [];
    var fechasVistas = {};
    for (var i = 0; i < datos.length; i++) {
        var registro = normalizarRegistro(datos[i]);
        if (!registro) {
            return { error: 'El registro número ' + (i + 1) + ' del archivo no es válido. No se importó nada.' };
        }
        if (fechasVistas[registro.date]) {
            return { error: 'El archivo trae la fecha ' + registro.date + ' repetida. No se importó nada.' };
        }
        fechasVistas[registro.date] = true;
        registros.push(registro);
    }
    // Mantenimientos: se normalizan para que la marca (v22) y los
    // textos siempre existan como texto, vengan de donde vengan.
    var mantNormalizados = [];
    for (var j = 0; j < mantenimientos.length; j++) {
        var m = normalizarMantenimiento(mantenimientos[j]);
        if (!m) {
            return { error: 'El mantenimiento número ' + (j + 1) + ' del archivo no es válido. No se importó nada.' };
        }
        mantNormalizados.push(m);
    }
    var cargasNormalizadas = [];
    for (var k = 0; k < cargasGasolina.length; k++) {
        var c = normalizarCarga(cargasGasolina[k]);
        if (!c) {
            return { error: 'La carga de gasolina número ' + (k + 1) + ' del archivo no es válida. No se importó nada.' };
        }
        cargasNormalizadas.push(c);
    }
    return {
        registros: registros,
        mantenimientos: mantNormalizados,
        cargasGasolina: cargasNormalizadas,
        configuracion: configuracion
    };
}

function numeroValido(valor) {
    return typeof valor === 'number' && isFinite(valor) && valor >= 0;
}

function normalizarMantenimiento(m) {
    if (!m || typeof m !== 'object' || !esFechaValida(m.fecha)) return null;
    var numericos = ['km', 'costo', 'proximoKm', 'proximoMeses'];
    for (var i = 0; i < numericos.length; i++) {
        var valor = m[numericos[i]];
        if (valor === undefined || valor === null) valor = 0;
        if (!numeroValido(valor)) return null;
        m[numericos[i]] = valor;
    }
    ['tipo', 'taller', 'marca', 'notas'].forEach(function (campo) {
        m[campo] = typeof m[campo] === 'string' ? m[campo] : '';
    });
    if (typeof m.id !== 'number' || !isFinite(m.id)) return null;
    return m;
}

function normalizarCarga(c) {
    if (!c || typeof c !== 'object' || !esFechaValida(c.fecha)) return null;
    if (typeof c.id !== 'number' || !isFinite(c.id)) return null;
    if (!numeroValido(c.odometro) || !numeroValido(c.costo)) return null;
    if (!numeroValido(c.litros) || c.litros <= 0) return null;
    return {
        id: c.id,
        fecha: c.fecha,
        odometro: c.odometro,
        litros: c.litros,
        costo: c.costo,
        tanqueLleno: c.tanqueLleno === true
    };
}

// Mezcla los registros importados con los actuales, por fecha.
function mezclarRegistros(actuales, importados) {
    var porFecha = {};
    actuales.forEach(function (r) { porFecha[r.date] = r; });
    var nuevos = 0;
    var reemplazados = 0;
    importados.forEach(function (r) {
        if (porFecha[r.date]) reemplazados++;
        else nuevos++;
        porFecha[r.date] = r;
    });
    var resultado = Object.keys(porFecha).map(function (fecha) { return porFecha[fecha]; });
    resultado.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    return { registros: resultado, nuevos: nuevos, reemplazados: reemplazados };
}


function exportarDatos() {
    var registros = leerGanancias();
    var mantenimientos = leerMantenimientos();
    var cargasGasolina = leerCargasGasolina();
    if (registros.length === 0 && mantenimientos.length === 0 &&
        cargasGasolina.length === 0) {
        alert('Todavía no hay registros guardados para exportar.');
        return;
    }
    var configuracion = leerConfiguracionCruda();
    var contenido = JSON.stringify(
        {
            registros: registros,
            mantenimientos: mantenimientos,
            cargasGasolina: cargasGasolina,
            configuracion: configuracion
        }, null, 2);
    var archivo = new Blob([contenido], { type: 'application/json' });
    var enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(archivo);
    enlace.download = 'tablero-ganancias-respaldo-' + fechaLocalHoy() + '.json';
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(function () { URL.revokeObjectURL(enlace.href); }, 1000);
}

function refrescarPantalla() {
    // Estas funciones ya existen en script.js; se llaman solo si están.
    if (typeof loadDayData === 'function') loadDayData();
    if (typeof loadHistory === 'function') loadHistory();
    if (typeof updateMensualSummary === 'function') updateMensualSummary();
    if (typeof renderGraficaBarras === 'function') renderGraficaBarras();
    if (typeof window !== 'undefined' &&
        typeof window.renderAvisoServicio === 'function') {
        window.renderAvisoServicio();
    }
    if (typeof window !== 'undefined' &&
        typeof window.renderGasolina === 'function') {
        window.renderGasolina();
    }
}

function importarDatos(archivo) {
    var lector = new FileReader();
    lector.onload = function () {
        var resultado = validarArchivo(String(lector.result));
        if (resultado.error) {
            alert(resultado.error);
            return;
        }
        if (resultado.registros.length === 0 &&
            (!resultado.mantenimientos || resultado.mantenimientos.length === 0) &&
            (!resultado.cargasGasolina || resultado.cargasGasolina.length === 0)) {
            alert('El archivo no trae ningún registro.');
            return;
        }
        var mezcla = mezclarRegistros(leerGanancias(), resultado.registros);
        var mantImportados = resultado.mantenimientos || [];
        var cargasImportadas = resultado.cargasGasolina || [];
        var aviso = 'Se van a importar ' + resultado.registros.length + ' registro(s): ' +
            mezcla.nuevos + ' nuevo(s) y ' + mezcla.reemplazados +
            ' que reemplaza(n) una fecha que ya existe' +
            (mantImportados.length
                ? ', ' + mantImportados.length + ' mantenimiento(s)' : '') +
            (cargasImportadas.length
                ? ', ' + cargasImportadas.length + ' carga(s) de gasolina' : '') +
            '. ¿Seguimos?';
        if (!confirm(aviso)) return;
        guardarGanancias(mezcla.registros);
        if (mantImportados.length) {
            var actuales = leerMantenimientos();
            var porId = {};
            actuales.forEach(function (m) { porId[m.id] = m; });
            mantImportados.forEach(function (m) { porId[m.id] = m; });
            guardarMantenimientos(
                Object.keys(porId).map(function (k) { return porId[k]; }));
        }
        if (cargasImportadas.length) {
            var cargasActuales = leerCargasGasolina();
            var porIdCarga = {};
            cargasActuales.forEach(function (c) { porIdCarga[c.id] = c; });
            cargasImportadas.forEach(function (c) { porIdCarga[c.id] = c; });
            guardarCargasGasolina(
                Object.keys(porIdCarga).map(function (k) { return porIdCarga[k]; }));
        }
        if (resultado.configuracion) {
            guardarConfiguracion(resultado.configuracion);
            if (typeof window !== 'undefined' &&
                typeof window.aplicarConfiguracionImportada === 'function') {
                window.aplicarConfiguracionImportada();
            }
        }
        refrescarPantalla();
        alert('Listo: quedaron ' + mezcla.registros.length + ' registro(s) en total.');
    };
    lector.onerror = function () {
        alert('No se pudo leer el archivo. No se importó nada.');
    };
    lector.readAsText(archivo);
}

function crearBotones() {
    var historial = document.getElementById('historial');
    if (!historial || document.getElementById('respaldoDatos')) return;

    var seccion = document.createElement('div');
    seccion.id = 'respaldoDatos';
    seccion.className = 'respaldo-seccion';

    var titulo = document.createElement('h2');
    titulo.textContent = 'Respaldo de datos';
    seccion.appendChild(titulo);

    var fila = document.createElement('div');
    fila.className = 'respaldo-fila';

    var botonExportar = document.createElement('button');
    botonExportar.type = 'button';
    botonExportar.textContent = 'Exportar mis datos';
    botonExportar.className = 'btn-exportar';
    botonExportar.addEventListener('click', exportarDatos);

    var botonImportar = document.createElement('button');
    botonImportar.type = 'button';
    botonImportar.textContent = 'Importar datos';
    botonImportar.className = 'btn-importar';

    var selector = document.createElement('input');
    selector.type = 'file';
    selector.accept = '.json,application/json';
    selector.style.display = 'none';
    selector.addEventListener('change', function () {
        if (selector.files && selector.files[0]) importarDatos(selector.files[0]);
        selector.value = '';
    });
    botonImportar.addEventListener('click', function () { selector.click(); });

    fila.appendChild(botonExportar);
    fila.appendChild(botonImportar);
    seccion.appendChild(fila);
    seccion.appendChild(selector);

    var nota = document.createElement('p');
    nota.textContent = 'Exporta de vez en cuando y guarda el archivo: es tu respaldo si cambias de celular o se borran los datos del navegador.';
    nota.className = 'respaldo-nota';
    seccion.appendChild(nota);

    historial.insertAdjacentElement('afterend', seccion);
}


if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', crearBotones);
    } else {
        crearBotones();
    }
}

export { validarArchivo, mezclarRegistros, normalizarRegistro };
