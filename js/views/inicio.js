// Vista de Inicio: formulario diario, resumenes, grafica e historial.
import {
    leerGanancias, guardarGanancias, leerMantenimientos,
    leerCargasGasolina, kmActual, planDatos
} from '../storage.js';
import {
    calcularDia, totalMantenimientoMes, totalGasolinaMes
} from '../calculos.js';


// Fecha en hora local con formato YYYY-MM-DD (nunca UTC: de noche
// toISOString() puede marcar el dia siguiente en Mexico).
function fechaLocal(fecha) {
    return fecha.getFullYear() + '-' + String(fecha.getMonth() + 1).padStart(2, '0') + '-' + String(fecha.getDate()).padStart(2, '0');
}


const today = fechaLocal(new Date());
const fechaEncabezado = document.getElementById('fechaHoy');
if (fechaEncabezado) {
    const texto = new Date().toLocaleDateString('es-MX',
        { weekday: 'long', day: 'numeric', month: 'long' });
    fechaEncabezado.textContent = 'Hoy, ' + texto;
}
document.getElementById('date').value = today;

document.getElementById('date').addEventListener('change', () => {
    // Aviso de proximo servicio en Inicio: solo cuando faltan 300 km o
// menos (o ya vencio), segun el odometro mas reciente registrado.
const UMBRAL_AVISO_KM = 300;
function escaparTexto(texto) {
    return String(texto).replace(/[&<>"']/g, c =>
        ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function renderAvisoServicio() {
    const contenedor = document.getElementById('avisoServicio');
    if (!contenedor) return;
    const km = kmActual();
    const avisos = [];
    if (km > 0) {
        // Solo el registro mas reciente de cada tipo manda.
        const porTipo = {};
        leerMantenimientos().slice()
            .sort((a, b) => (a.fecha < b.fecha ? 1 : -1))
            .forEach(m => { if (!porTipo[m.tipo]) porTipo[m.tipo] = m; });
        Object.values(porTipo).forEach(m => {
            if (m.proximoKm > 0) {
                const faltan = (m.km + m.proximoKm) - km;
                if (faltan <= UMBRAL_AVISO_KM) {
                    avisos.push({ tipo: m.tipo, faltan });
                }
            }
        });
    }
    contenedor.innerHTML = avisos.map(a =>
        '<div class="card aviso-servicio' + (a.faltan <= 0 ? ' aviso-vencido' : '') + '">' +
        (a.faltan <= 0
            ? 'Toca servicio de <strong>' + escaparTexto(a.tipo) + '</strong>: venció por ' +
              Math.abs(a.faltan).toLocaleString('es-MX') + ' km.'
            : 'Próximo servicio de <strong>' + escaparTexto(a.tipo) + '</strong> en ' +
              a.faltan.toLocaleString('es-MX') + ' km.') +
        '</div>').join('');
}
window.renderAvisoServicio = renderAvisoServicio;

loadDayData();
    updateMensualSummary();
});

function loadDayData() {
    const form = document.getElementById('incomeForm');
    const selectedDate = form.date.value;
    if (!selectedDate) return;

    const registros = leerGanancias();
    const registro = registros.find(r => r.date === selectedDate);

    if (registro) {
        updateForm(registro);
        updateSummary(registro);
    } else {
        updateForm({
            ingresoFijo: 0,
            uber: 0,
            didi: 0,
            rappi: 0,
            indriver: 0,
            dostavista: 0,
            borzo: 0,
            propinas: 0,
            horas: 0,
            minutos: 0,
            kmInicial: 0,
            kmFinal: 0,
            gastosOtros: 0
        });
        updateSummary({
            gananciaNeta: 0, ingresosTotales: 0, gastosDia: 0,
            distanciaKm: 0, tiempoHoras: 0, gananciaPorHora: '-', gananciaPorKm: '-'
        });
    }
}

function saveData() {
    const form = document.getElementById('incomeForm');
    const date = form.date.value;

    if (!date) {
        alert('Debes seleccionar una fecha.');
        return;
    }

    const horas = parseInt(form.horas.value) || 0;
    const minutos = parseInt(form.minutos.value) || 0;
    const kmInicial = parseFloat(form.kmInicial.value) || 0;
    const kmFinal = parseFloat(form.kmFinal.value) || 0;

    const camposNumericos = [form.ingresoFijo, form.uber, form.didi, form.rappi,
        form.indriver, form.dostavista, form.borzo, form.propinas,
        form.horas, form.minutos, form.kmInicial, form.kmFinal,
        form.gastosOtros];
    if (camposNumericos.some(campo => (parseFloat(campo.value) || 0) < 0)) {
        alert('Ningun campo puede ser negativo.');
        return;
    }

    if (minutos < 0 || minutos > 59) {
        alert('Los minutos deben estar entre 0 y 59.');
        return;
    }

    if (kmFinal < kmInicial) {
        alert('El Km Final no puede ser menor que el Km Inicial.');
        return;
    }

    // La gasolina diaria de registros anteriores a v22 se conserva al
    // re-guardar ese dia: sigue contando en su mes y no se pierde.
    const previo = leerGanancias().find(r => r.date === date);
    const data = {
        date: date,
        ingresoFijo: parseFloat(form.ingresoFijo.value) || 0,
        uber: parseFloat(form.uber.value) || 0,
        didi: parseFloat(form.didi.value) || 0,
        rappi: parseFloat(form.rappi.value) || 0,
        indriver: parseFloat(form.indriver.value) || 0,
        dostavista: parseFloat(form.dostavista.value) || 0,
        borzo: parseFloat(form.borzo.value) || 0,
        propinas: parseFloat(form.propinas.value) || 0,
        horas: horas,
        minutos: minutos,
        kmInicial: kmInicial,
        kmFinal: kmFinal,
        gastosGasolina: (previo && previo.gastosGasolina) || 0,
        gastosOtros: parseFloat(form.gastosOtros.value) || 0
    };

    const registroCompleto = { ...data, ...calcularDia(data) };

    let registros = leerGanancias();
    const index = registros.findIndex(r => r.date === date);
    if (index !== -1) {
        registros[index] = registroCompleto;
    } else {
        registros.push(registroCompleto);
    }
    guardarGanancias(registros);

    updateSummary(registroCompleto);
    loadHistory();
    updateMensualSummary();
    renderGraficaBarras();
    renderAvisoServicio();
}


function loadHistory() {
    const registros = leerGanancias();
    const historialList = document.getElementById('historial');
    historialList.innerHTML = '';

    if (registros.length === 0) {
        historialList.innerHTML = '<div class="empty-state">No hay registros en el historial.</div>';
        return;
    }

    registros.sort((a, b) => b.date.localeCompare(a.date)).forEach(registro => {
        const item = document.createElement('div');
        item.className = 'card historial-card';
        const gpHoraStr = typeof registro.gananciaPorHora === 'number' ? registro.gananciaPorHora.toFixed(2) : registro.gananciaPorHora;
        const gpKmStr = typeof registro.gananciaPorKm === 'number' ? registro.gananciaPorKm.toFixed(2) : registro.gananciaPorKm;
        const isPositive = registro.gananciaNeta >= 0;
        const netaClass = isPositive ? 'text-positive' : 'text-negative';

        const [year, month, day] = registro.date.split('-');
        const fechaFormateada = `${day}/${month}/${year}`;

        item.innerHTML = `
            <div class="historial-header">
                <div class="historial-date-info">
                    <span class="historial-date">${fechaFormateada}</span>
                    <span class="historial-sub">${registro.distanciaKm.toFixed(1)} km &bull; ${registro.tiempoHoras.toFixed(1)} hrs</span>
                </div>
                <div class="historial-neta ${netaClass}">
                    $${registro.gananciaNeta.toFixed(2)}
                </div>
            </div>
            <div class="historial-metrics">
                <div class="metric-pill"><span>Ingresos:</span> $${registro.ingresosTotales.toFixed(2)}</div>
                <div class="metric-pill"><span>Gastos:</span> $${registro.gastosDia.toFixed(2)}</div>
                <div class="metric-pill"><span>$/Hora:</span> ${typeof registro.gananciaPorHora === 'number' ? '$' + gpHoraStr : gpHoraStr}</div>
                <div class="metric-pill"><span>$/Km:</span> ${typeof registro.gananciaPorKm === 'number' ? '$' + gpKmStr : gpKmStr}</div>
            </div>
        `;
        historialList.appendChild(item);
    });
}

function clearData() {
    const form = document.getElementById('incomeForm');
    const selectedDate = form.date.value;

    if (selectedDate) {
        if (!confirm('¿Borrar el registro del ' + selectedDate + '? Esta accion no se puede deshacer.')) {
            return;
        }
        let registros = leerGanancias();
        registros = registros.filter(r => r.date !== selectedDate);
        guardarGanancias(registros);
    }

    form.reset();
    if (selectedDate) {
        form.date.value = selectedDate;
    }

    updateForm({
        ingresoFijo: 0,
        uber: 0,
        didi: 0,
        rappi: 0,
        indriver: 0,
        dostavista: 0,
        borzo: 0,
        propinas: 0,
        horas: 0,
        minutos: 0,
        kmInicial: 0,
        kmFinal: 0,
        gastosOtros: 0
    });

    updateSummary({
            gananciaNeta: 0, ingresosTotales: 0, gastosDia: 0,
            distanciaKm: 0, tiempoHoras: 0, gananciaPorHora: '-', gananciaPorKm: '-'
        });
    loadHistory();
    updateMensualSummary();
    renderGraficaBarras();
    renderAvisoServicio();
}

function updateForm(data) {
    const form = document.getElementById('incomeForm');
    // Los ceros se muestran vacios para teclear sin borrar (placeholder 0).
    data = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v === 0 ? '' : v]));
    form.ingresoFijo.value = data.ingresoFijo;
    form.uber.value = data.uber;
    form.didi.value = data.didi;
    form.rappi.value = data.rappi;
    form.indriver.value = data.indriver || '';
    form.dostavista.value = data.dostavista || '';
    form.borzo.value = data.borzo || '';
    form.propinas.value = data.propinas;
    form.horas.value = data.horas;
    form.minutos.value = data.minutos;
    form.kmInicial.value = data.kmInicial;
    form.kmFinal.value = data.kmFinal;
    form.gastosOtros.value = data.gastosOtros;
}

function updateSummary(data) {
    const resumenDiarioList = document.getElementById('resumenDiario');
    const gpHoraStr = typeof data.gananciaPorHora === 'number' ? data.gananciaPorHora.toFixed(2) : data.gananciaPorHora;
    const gpKmStr = typeof data.gananciaPorKm === 'number' ? data.gananciaPorKm.toFixed(2) : data.gananciaPorKm;

    const isPositive = data.gananciaNeta >= 0;
    const netaClass = isPositive ? 'text-positive' : 'text-negative';

    const horas = Math.floor(data.tiempoHoras);
    const minutos = Math.round((data.tiempoHoras - horas) * 60);
    resumenDiarioList.innerHTML = `
        <div class="hero-card-content">
            <span class="hero-label">Ganancia neta del día</span>
            <span class="hero-number ${netaClass}">$${data.gananciaNeta.toFixed(2)}</span>
            <span class="hero-sub">Ingresos $${data.ingresosTotales.toFixed(2)} · Gastos $${data.gastosDia.toFixed(2)}</span>
            <div class="hero-metrics">
                <div><span class="hm-val">${horas} h ${String(minutos).padStart(2, '0')} min</span><span class="hm-label">Tiempo</span></div>
                <div><span class="hm-val">${typeof data.gananciaPorHora === 'number' ? '$' + gpHoraStr : gpHoraStr}</span><span class="hm-label">Por hora</span></div>
                <div><span class="hm-val">${data.distanciaKm.toFixed(0)} km</span><span class="hm-label">Distancia</span></div>
                <div><span class="hm-val">${typeof data.gananciaPorKm === 'number' ? '$' + gpKmStr : gpKmStr}</span><span class="hm-label">Por km</span></div>
            </div>
        </div>
    `;
}

function calculateMensualData() {
    const registros = leerGanancias();
    const formDate = document.getElementById('date').value;
    const refDate = formDate ? new Date(formDate + 'T00:00:00') : new Date();
    const targetYear = refDate.getFullYear();
    const targetMonth = refDate.getMonth();

    const mesRegistros = registros.filter(registro => {
        const d = new Date(registro.date + 'T00:00:00');
        return d.getFullYear() === targetYear && d.getMonth() === targetMonth;
    });

    const totalIngresos = mesRegistros.reduce((acc, r) => acc + r.ingresosTotales, 0);
    const totalGastos = mesRegistros.reduce((acc, r) => acc + r.gastosDia, 0);
    const totalDistancia = mesRegistros.reduce((acc, r) => acc + r.distanciaKm, 0);
    const totalTiempo = mesRegistros.reduce((acc, r) => acc + r.tiempoHoras, 0);
    const gananciaMes = mesRegistros.reduce((acc, r) => acc + r.gananciaNeta, 0);
    const totalMantenimiento = totalMantenimientoMes(
        leerMantenimientos(), targetYear, targetMonth);
    const totalGasolina = totalGasolinaMes(
        leerCargasGasolina(), targetYear, targetMonth);
    const gananciaNetaMes = gananciaMes - planDatos() -
        totalMantenimiento - totalGasolina;
    const gananciaPorHoraMes = totalTiempo === 0 ? '-' : (gananciaNetaMes / totalTiempo);
    const gananciaPorKmMes = totalDistancia === 0 ? '-' : (gananciaNetaMes / totalDistancia);

    const nombreMes = refDate.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
    return {
        nombreMes,
        totalIngresos,
        totalGastos: totalGastos + totalGasolina,
        totalGasolina,
        totalDistancia,
        totalTiempo,
        gananciaMes,
        totalMantenimiento,
        gananciaNetaMes,
        gananciaPorHoraMes,
        gananciaPorKmMes,
        diasRegistrados: mesRegistros.length,
        hasRegistros: mesRegistros.length > 0
    };
}

function updateMensualSummary() {
    const data = calculateMensualData();
    const resumenMensualList = document.getElementById('resumenMensual');

    if (!data.hasRegistros) {
        resumenMensualList.innerHTML = `<div class="empty-state">No hay registros para este mes. (Plan Datos: $${planDatos().toFixed(2)})</div>`;
        return;
    }

    const gpHoraStr = typeof data.gananciaPorHoraMes === 'number' ? data.gananciaPorHoraMes.toFixed(2) : data.gananciaPorHoraMes;
    const gpKmStr = typeof data.gananciaPorKmMes === 'number' ? data.gananciaPorKmMes.toFixed(2) : data.gananciaPorKmMes;

    const isPositive = data.gananciaNetaMes >= 0;
    const netaClass = isPositive ? 'text-positive' : 'text-negative';

    resumenMensualList.innerHTML = `
        <div class="hero-card-content">
            <span class="hero-label">Ganancia neta del mes · ${data.nombreMes}</span>
            <span class="hero-number ${netaClass}">$${data.gananciaNetaMes.toFixed(2)}</span>
        </div>
        <div class="metrics-grid">
            <div class="metric-item">
                <span class="m-label">Ingresos Totales</span>
                <span class="m-val">$${data.totalIngresos.toFixed(2)}</span>
            </div>
            <div class="metric-item">
                <span class="m-label">Gastos Totales</span>
                <span class="m-val">$${data.totalGastos.toFixed(2)}</span>
            </div>
            <div class="metric-item">
                <span class="m-label">Ganancia Bruta</span>
                <span class="m-val">$${data.gananciaMes.toFixed(2)}</span>
            </div>
            <div class="metric-item">
                <span class="m-label">Mantenimiento</span>
                <span class="m-val">-$${data.totalMantenimiento.toFixed(2)}</span>
            </div>
            <div class="metric-item">
                <span class="m-label">Gasolina (cargas)</span>
                <span class="m-val">-$${data.totalGasolina.toFixed(2)}</span>
            </div>
            <div class="metric-item">
                <span class="m-label">Plan de Datos</span>
                <span class="m-val">-$${planDatos().toFixed(2)}</span>
            </div>
            <div class="metric-item">
                <span class="m-label">Distancia Total</span>
                <span class="m-val">${data.totalDistancia.toFixed(2)} Km</span>
            </div>
            <div class="metric-item">
                <span class="m-label">Tiempo Total</span>
                <span class="m-val">${data.totalTiempo.toFixed(2)} Hrs</span>
            </div>
            <div class="metric-item">
                <span class="m-label">Ganancia Neta / Hora</span>
                <span class="m-val">${typeof data.gananciaPorHoraMes === 'number' ? '$' + gpHoraStr : gpHoraStr}</span>
            </div>
            <div class="metric-item">
                <span class="m-label">Días registrados</span>
                <span class="m-val">${data.diasRegistrados}</span>
            </div>
            <div class="metric-item">
                <span class="m-label">Ganancia Neta / Km</span>
                <span class="m-val">${typeof data.gananciaPorKmMes === 'number' ? '$' + gpKmStr : gpKmStr}</span>
            </div>
        </div>
    `;
}

function renderGraficaBarras() {
    const container = document.getElementById('graficaBarras');
    if (!container) return;
    const registros = leerGanancias();

    const formDate = document.getElementById('date').value;
    const baseDate = formDate ? new Date(formDate + 'T00:00:00') : new Date();

    let diasData = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date(baseDate);
        d.setDate(baseDate.getDate() - i);
        const dateStr = fechaLocal(d);
        
        const reg = registros.find(r => r.date === dateStr);
        const ganancia = reg ? reg.gananciaNeta : 0;

        const dayNum = d.getDate();
        const monthNum = d.getMonth() + 1;
        const dayName = d.toLocaleDateString('es-ES', { weekday: 'short' });
        const label = `${dayName} ${dayNum}/${monthNum}`;

        diasData.push({
            dateStr,
            label,
            ganancia,
            hasData: !!reg
        });
    }

    const maxVal = Math.max(...diasData.map(d => Math.abs(d.ganancia)), 1);

    let html = '<div class="chart-container">';
    diasData.forEach(item => {
        const heightPercent = item.hasData || item.ganancia !== 0 ? Math.min(Math.max((Math.abs(item.ganancia) / maxVal) * 100, 10), 100) : 4;
        const isPositive = item.ganancia >= 0;
        const barColorClass = !item.hasData && item.ganancia === 0 ? 'bar-empty' : (isPositive ? 'bar-positive' : 'bar-negative');
        const valText = item.hasData ? `$${item.ganancia.toFixed(0)}` : '-';

        html += `
            <div class="chart-column" title="${item.label}: $${item.ganancia.toFixed(2)}">
                <div class="chart-value">${valText}</div>
                <div class="chart-bar-wrapper">
                    <div class="chart-bar ${barColorClass}" style="height: ${heightPercent}%;"></div>
                </div>
                <div class="chart-label">${item.label}</div>
            </div>
        `;
    });
    html += '</div>';

    container.innerHTML = html;
}

loadDayData();
loadHistory();
updateMensualSummary();
renderGraficaBarras();
renderAvisoServicio();

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js')
            .then(registration => {
                console.log('ServiceWorker registrado con éxito:', registration.scope);
            })
            .catch(error => {
                console.log('Fallo al registrar el ServiceWorker:', error);
            });
    });
}


// Funciones que otras vistas necesitan (respaldo y mantenimiento).
window.saveData = saveData;
window.clearData = clearData;
window.loadDayData = loadDayData;
window.loadHistory = loadHistory;
window.updateMensualSummary = updateMensualSummary;
window.renderGraficaBarras = renderGraficaBarras;
