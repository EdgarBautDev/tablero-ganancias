// Formulas puras de la app: mismas cuentas en Inicio, Resumen Mensual
// y al importar respaldos. Sin acceso a pantalla ni a localStorage.

export function calcularDia(datos) {
    const distanciaKm = datos.kmFinal - datos.kmInicial;
    const tiempoHoras = datos.horas + (datos.minutos / 60);
    const ingresosTotales = datos.ingresoFijo + datos.uber + datos.didi +
        (datos.rappi || 0) + datos.propinas;
    const gastosDia = datos.gastosGasolina + datos.gastosOtros;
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
