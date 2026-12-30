// Formulas puras de la app: mismas cuentas en Inicio, Resumen Mensual
// y al importar respaldos. Sin acceso a pantalla ni a localStorage.

export function calcularDia(datos) {
    const distanciaKm = datos.kmFinal - datos.kmInicial;
    const tiempoHoras = datos.horas + (datos.minutos / 60);
    const ingresosTotales = datos.ingresoFijo + datos.uber + datos.didi +
        (datos.rappi || 0) + (datos.indriver || 0) +
        (datos.dostavista || 0) + (datos.borzo || 0) + datos.propinas;
    // gastosGasolina es el campo diario anterior a v22: solo lo traen
    // registros historicos y sigue contando en su dia. Las cargas nuevas
    // se restan una vez en el resumen mensual (totalGasolinaMes).
    const gastosDia = (datos.gastosGasolina || 0) + datos.gastosOtros;
    const gananciaNeta = ingresosTotales - gastosDia;
    return {
        distanciaKm,
        tiempoHoras,
        ingresosTotales,
        gastosDia,
        gananciaNeta,
        gananciaPorHora: tiempoHoras === 0 ? '-' : gananciaNeta / tiempoHoras,
        gananciaPorKm: distanciaKm === 0 ? '-' : gananciaNeta / distanciaKm
    };
}

export function totalMantenimientoMes(mantenimientos, anio, mes) {
    return mantenimientos
        .filter(m => {
            const d = new Date(m.fecha + 'T00:00:00');
            return d.getFullYear() === anio && d.getMonth() === mes;
        })
        .reduce((acc, m) => acc + (Number(m.costo) || 0), 0);
}

export function diasEntre(fechaA, fechaB) {
    return Math.round(
        (new Date(fechaB + 'T12:00:00') - new Date(fechaA + 'T12:00:00')) / 86400000);
}

// Total de cargas de gasolina de un mes (gasto mensual, como el
// mantenimiento: no se reparte por dia).
export function totalGasolinaMes(cargas, anio, mes) {
    return cargas
        .filter(c => {
            const d = new Date(c.fecha + 'T00:00:00');
            return d.getFullYear() === anio && d.getMonth() === mes;
        })
        .reduce((acc, c) => acc + (Number(c.costo) || 0), 0);
}

// Rendimiento entre cargas con tanque lleno: los litros consumidos en
// un tramo son los de las cargas posteriores al primer tanque lleno,
// incluida la carga que vuelve a llenarlo. Devuelve el ultimo tramo y
// el promedio de todos los tramos medibles.
export function rendimientoGasolina(cargas) {
    const ordenadas = cargas.slice().sort((a, b) =>
        a.odometro - b.odometro || (a.fecha < b.fecha ? -1 : 1));
    const tramos = [];
    let inicio = null;
    let litros = 0;
    let costo = 0;
    for (const carga of ordenadas) {
        if (inicio === null) {
            if (carga.tanqueLleno) { inicio = carga; litros = 0; costo = 0; }
            continue;
        }
        litros += Number(carga.litros) || 0;
        costo += Number(carga.costo) || 0;
        if (carga.tanqueLleno) {
            const km = carga.odometro - inicio.odometro;
            if (km > 0 && litros > 0) {
                tramos.push({
                    km, litros, costo,
                    kmPorLitro: km / litros,
                    costoPorKm: costo / km
                });
            }
            inicio = carga; litros = 0; costo = 0;
        }
    }
    if (!tramos.length) return { ultimo: null, promedio: null, tramos: 0 };
    const kmTotal = tramos.reduce((a, t) => a + t.km, 0);
    const litrosTotal = tramos.reduce((a, t) => a + t.litros, 0);
    const costoTotal = tramos.reduce((a, t) => a + t.costo, 0);
    return {
        ultimo: tramos[tramos.length - 1],
        promedio: {
            km: kmTotal, litros: litrosTotal, costo: costoTotal,
            kmPorLitro: kmTotal / litrosTotal,
            costoPorKm: costoTotal / kmTotal
        },
        tramos: tramos.length
    };
}
