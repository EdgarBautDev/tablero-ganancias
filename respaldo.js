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

(function () {
    'use strict';

    var CLAVE = 'ganancias';
    var CAMPOS_BASE = [
        'ingresoFijo', 'uber', 'didi', 'rappi', 'propinas',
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

        datos.distanciaKm = datos.kmFinal - datos.kmInicial;
        datos.tiempoHoras = datos.horas + (datos.minutos / 60);
        datos.ingresosTotales = datos.ingresoFijo + datos.uber + datos.didi + datos.rappi + datos.propinas;
        datos.gastosDia = datos.gastosGasolina + datos.gastosOtros;
        datos.gananciaNeta = datos.ingresosTotales - datos.gastosDia;
        datos.gananciaPorHora = datos.tiempoHoras === 0 ? '-' : datos.gananciaNeta / datos.tiempoHoras;
        datos.gananciaPorKm = datos.distanciaKm === 0 ? '-' : datos.gananciaNeta / datos.distanciaKm;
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
        var configuracion = null;
        if (datos && !Array.isArray(datos) && Array.isArray(datos.registros)) {
            mantenimientos = Array.isArray(datos.mantenimientos) ? datos.mantenimientos : [];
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
        return {
            registros: registros,
            mantenimientos: mantenimientos,
            configuracion: configuracion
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

    function leerRegistros() {
        try {
            var registros = JSON.parse(localStorage.getItem(CLAVE));
            return Array.isArray(registros) ? registros : [];
        } catch (e) {
            return [];
        }
    }

    function exportarDatos() {
        var registros = leerRegistros();
        var mantenimientos = [];
        try {
            mantenimientos = JSON.parse(localStorage.getItem('mantenimientos') || '[]');
            if (!Array.isArray(mantenimientos)) mantenimientos = [];
        } catch (e) { mantenimientos = []; }
        if (registros.length === 0 && mantenimientos.length === 0) {
            alert('Todavía no hay registros guardados para exportar.');
            return;
        }
        var configuracion = null;
        try {
            configuracion = JSON.parse(localStorage.getItem('configuracion') || 'null');
        } catch (e) { configuracion = null; }
        var contenido = JSON.stringify(
            {
                registros: registros,
                mantenimientos: mantenimientos,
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
                (!resultado.mantenimientos || resultado.mantenimientos.length === 0)) {
                alert('El archivo no trae ningún registro.');
                return;
            }
            var mezcla = mezclarRegistros(leerRegistros(), resultado.registros);
            var mantImportados = resultado.mantenimientos || [];
            var aviso = 'Se van a importar ' + resultado.registros.length + ' registro(s): ' +
                mezcla.nuevos + ' nuevo(s) y ' + mezcla.reemplazados +
                ' que reemplaza(n) una fecha que ya existe' +
                (mantImportados.length
                    ? ', y ' + mantImportados.length + ' mantenimiento(s)' : '') +
                '. ¿Seguimos?';
            if (!confirm(aviso)) return;
            localStorage.setItem(CLAVE, JSON.stringify(mezcla.registros));
            if (mantImportados.length) {
                var actuales = [];
                try {
                    actuales = JSON.parse(localStorage.getItem('mantenimientos') || '[]');
                    if (!Array.isArray(actuales)) actuales = [];
                } catch (e) { actuales = []; }
                var porId = {};
                actuales.forEach(function (m) { porId[m.id] = m; });
                mantImportados.forEach(function (m) { porId[m.id] = m; });
                localStorage.setItem('mantenimientos',
                    JSON.stringify(Object.keys(porId).map(function (k) { return porId[k]; })));
            }
            if (resultado.configuracion) {
                localStorage.setItem('configuracion', JSON.stringify(resultado.configuracion));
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

    // Para poder probarlo fuera del navegador (y para que lo revises).
    var api = {
        validarArchivo: validarArchivo,
        mezclarRegistros: mezclarRegistros,
        normalizarRegistro: normalizarRegistro
    };
    if (typeof window !== 'undefined') window.TableroRespaldo = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', crearBotones);
        } else {
            crearBotones();
        }
    }
})();
