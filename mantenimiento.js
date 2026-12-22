// Pestaña de Mantenimiento: registro detallado con km y tiempo para
// medir cuanto rinden los repuestos. Datos en localStorage 'mantenimientos'.
(function () {
    'use strict';
    var CLAVE = 'mantenimientos';
    var TIPOS = ['Aceite y filtro', 'Llantas', 'Frenos', 'Cadena y sprockets',
        'Bujía', 'Filtro de aire', 'Batería', 'Suspensión', 'Clutch',
        'Servicio general', 'Otro'];

    function leer() {
        try {
            var datos = JSON.parse(localStorage.getItem(CLAVE) || '[]');
            return Array.isArray(datos) ? datos : [];
        } catch (e) { return []; }
    }
    function guardar(lista) { localStorage.setItem(CLAVE, JSON.stringify(lista)); }
    function dinero(n) { return '$' + Number(n || 0).toFixed(2); }
    function fechaHoy() {
        var h = new Date();
        return h.getFullYear() + '-' + String(h.getMonth() + 1).padStart(2, '0') +
            '-' + String(h.getDate()).padStart(2, '0');
    }
    function diasEntre(a, b) {
        return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);
    }
    // Odometro mas reciente de los registros diarios, si existe.
    function kmActual() {
        try {
            var dias = JSON.parse(localStorage.getItem('ganancias') || '[]');
            if (!Array.isArray(dias)) return 0;
            dias = dias.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
            for (var i = 0; i < dias.length; i++) {
                if (dias[i].kmFinal > 0) return dias[i].kmFinal;
            }
        } catch (e) { /* sin datos */ }
        return 0;
    }

    function campo(id, etiqueta, tipo, extra) {
        return '<div class="input-field"><label for="' + id + '">' + etiqueta +
            '</label><input id="' + id + '" type="' + tipo + '" ' + (extra || '') + '></div>';
    }

    function crearVista() {
        var contenedor = document.querySelector('.app-container');
        var vista = document.createElement('div');
        vista.id = 'vistaMantenimiento';
        vista.style.display = 'none';
        vista.innerHTML =
            '<section class="section"><h2>Mantenimiento</h2>' +
            '<div id="mantResumen" class="card"></div></section>' +
            '<form id="mantForm" class="card form-card">' +
            '<div class="form-row single-col"><div class="input-field">' +
            '<label for="mantTipo">Tipo de mantenimiento</label>' +
            '<select id="mantTipo">' + TIPOS.map(function (t) {
                return '<option>' + t + '</option>';
            }).join('') + '</select></div></div>' +
            '<div class="form-row">' +
            campo('mantFecha', 'Fecha', 'date') +
            campo('mantKm', 'Km del odómetro', 'number', 'placeholder="0" inputmode="numeric" min="0"') +
            '</div><div class="form-row">' +
            campo('mantCosto', 'Costo ($)', 'number', 'placeholder="0" inputmode="decimal" min="0" step="0.01"') +
            campo('mantProximoKm', 'Próximo en (km)', 'number', 'placeholder="Ej. 3000" inputmode="numeric" min="0"') +
            '</div><div class="form-row">' +
            campo('mantProximoMeses', 'O próximo en (meses)', 'number', 'placeholder="Ej. 3" inputmode="numeric" min="0"') +
            campo('mantTaller', 'Taller / quién lo hizo', 'text', 'placeholder="Opcional"') +
            '</div><div class="form-row single-col">' +
            campo('mantNotas', 'Notas (marca, repuesto, detalle)', 'text', 'placeholder="Opcional"') +
            '</div>' +
            '<button type="submit" class="btn-primary">Guardar mantenimiento</button>' +
            '</form>' +
            '<section class="section"><h2>Historial de mantenimientos</h2>' +
            '<div id="mantHistorial"></div></section>';
        contenedor.appendChild(vista);
        document.getElementById('mantFecha').value = fechaHoy();
        var km = kmActual();
        if (km > 0) document.getElementById('mantKm').value = km;
        document.getElementById('mantForm').addEventListener('submit', guardarRegistro);
        pintar();
    }

    function guardarRegistro(evento) {
        evento.preventDefault();
        var valor = function (id) { return document.getElementById(id).value.trim(); };
        var registro = {
            id: Date.now(),
            tipo: valor('mantTipo'),
            fecha: valor('mantFecha') || fechaHoy(),
            km: Number(valor('mantKm')) || 0,
            costo: Number(valor('mantCosto')) || 0,
            proximoKm: Number(valor('mantProximoKm')) || 0,
            proximoMeses: Number(valor('mantProximoMeses')) || 0,
            taller: valor('mantTaller'),
            notas: valor('mantNotas')
        };
        if (registro.km < 0 || registro.costo < 0) {
            alert('Los valores no pueden ser negativos.');
            return;
        }
        var lista = leer();
        lista.push(registro);
        guardar(lista);
        evento.target.reset();
        document.getElementById('mantFecha').value = fechaHoy();
        pintar();
        alert('Mantenimiento guardado.');
    }

    function borrar(id) {
        if (!confirm('¿Borrar este mantenimiento?')) return;
        guardar(leer().filter(function (r) { return r.id !== id; }));
        pintar();
    }

    function pintar() {
        var lista = leer().slice().sort(function (a, b) {
            return a.fecha < b.fecha ? 1 : -1;
        });
        var total = lista.reduce(function (s, r) { return s + r.costo; }, 0);
        var km = kmActual();
        document.getElementById('mantResumen').innerHTML =
            '<div class="metrics-grid">' +
            '<div class="metric-item"><span class="m-label">Mantenimientos registrados</span>' +
            '<span class="m-val">' + lista.length + '</span></div>' +
            '<div class="metric-item"><span class="m-label">Gasto total</span>' +
            '<span class="m-val">' + dinero(total) + '</span></div></div>';

        if (!lista.length) {
            document.getElementById('mantHistorial').innerHTML =
                '<div class="card empty-state">Aún no registras mantenimientos. ' +
                'Al registrar el siguiente del mismo tipo verás cuántos km y días rindió el repuesto anterior.</div>';
            return;
        }

        document.getElementById('mantHistorial').innerHTML = lista.map(function (r) {
            // Rendimiento: contra el anterior del mismo tipo.
            var anteriores = lista.filter(function (o) {
                return o.tipo === r.tipo && o.fecha < r.fecha;
            });
            var rendimiento = '';
            if (anteriores.length) {
                var prev = anteriores[0];
                var kmRindio = r.km - prev.km;
                var dias = diasEntre(prev.fecha, r.fecha);
                rendimiento = '<span class="metric-pill">El anterior rindió: <span>' +
                    (kmRindio > 0 ? kmRindio.toLocaleString('es-MX') + ' km · ' : '') +
                    dias + ' días</span></span>';
            }
            // Aviso de proximo servicio segun odometro actual.
            var aviso = '';
            if (r.proximoKm > 0 && km > 0) {
                var faltan = (r.km + r.proximoKm) - km;
                aviso = faltan <= 0
                    ? '<span class="metric-pill text-negative">Toca de nuevo: venció por ' +
                      Math.abs(faltan).toLocaleString('es-MX') + ' km</span>'
                    : '<span class="metric-pill">Próximo en: <span>' +
                      faltan.toLocaleString('es-MX') + ' km</span></span>';
            } else if (r.proximoMeses > 0) {
                var vence = new Date(r.fecha + 'T12:00:00');
                vence.setMonth(vence.getMonth() + r.proximoMeses);
                var diasFaltan = Math.round((vence - new Date()) / 86400000);
                aviso = diasFaltan <= 0
                    ? '<span class="metric-pill text-negative">Toca de nuevo: venció hace ' +
                      Math.abs(diasFaltan) + ' días</span>'
                    : '<span class="metric-pill">Próximo en: <span>' + diasFaltan + ' días</span></span>';
            }
            return '<div class="card historial-card">' +
                '<div class="historial-header"><div>' +
                '<span class="historial-date">' + r.tipo + '</span>' +
                '<span class="historial-sub">' + r.fecha.split('-').reverse().join('/') +
                ' · ' + r.km.toLocaleString('es-MX') + ' km' +
                (r.taller ? ' · ' + r.taller : '') + '</span></div>' +
                '<span class="historial-neta">' + dinero(r.costo) + '</span></div>' +
                (r.notas ? '<p class="respaldo-nota">' + r.notas + '</p>' : '') +
                '<div class="historial-metrics">' + rendimiento + aviso +
                '<button type="button" class="btn-borrar-mant" data-id="' + r.id +
                '">Borrar</button></div></div>';
        }).join('');

        document.querySelectorAll('.btn-borrar-mant').forEach(function (b) {
            b.addEventListener('click', function () { borrar(Number(b.dataset.id)); });
        });
    }

    function mostrar(mantenimiento) {
        var contenedor = document.querySelector('.app-container');
        Array.prototype.forEach.call(contenedor.children, function (hijo) {
            if (hijo.id === 'vistaMantenimiento') {
                hijo.style.display = mantenimiento ? '' : 'none';
            } else if (hijo.tagName !== 'HEADER') {
                hijo.style.display = mantenimiento ? 'none' : '';
            }
        });
        document.getElementById('navInicio').classList.toggle('nav-activa', !mantenimiento);
        document.getElementById('navMantenimiento').classList.toggle('nav-activa', mantenimiento);
        if (mantenimiento) pintar();
        window.scrollTo(0, 0);
    }

    document.addEventListener('DOMContentLoaded', function () {
        crearVista();
        document.getElementById('navInicio').addEventListener('click', function () { mostrar(false); });
        document.getElementById('navMantenimiento').addEventListener('click', function () { mostrar(true); });
    });
})();
