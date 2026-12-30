// Unica fuente para leer y escribir los datos de la app en localStorage.
// Si un dato esta corrupto, se devuelve el valor vacio en vez de tronar.
const CLAVES = {
    ganancias: 'ganancias',
    mantenimientos: 'mantenimientos',
    cargasGasolina: 'cargasGasolina',
    configuracion: 'configuracion'
};

function leer(clave, vacio) {
    try {
        const datos = JSON.parse(localStorage.getItem(clave));
        return datos === null || datos === undefined ? vacio : datos;
    } catch (e) {
        return vacio;
    }
}

function escribir(clave, datos) {
    localStorage.setItem(clave, JSON.stringify(datos));
}

export function leerGanancias() {
    const datos = leer(CLAVES.ganancias, []);
    return Array.isArray(datos) ? datos : [];
}
export function guardarGanancias(registros) {
    escribir(CLAVES.ganancias, registros);
}

export function leerMantenimientos() {
    const datos = leer(CLAVES.mantenimientos, []);
    return Array.isArray(datos) ? datos : [];
}
export function guardarMantenimientos(lista) {
    escribir(CLAVES.mantenimientos, lista);
}

export function leerCargasGasolina() {
    const datos = leer(CLAVES.cargasGasolina, []);
    return Array.isArray(datos) ? datos : [];
}
export function guardarCargasGasolina(lista) {
    escribir(CLAVES.cargasGasolina, lista);
}

export function leerConfiguracionCruda() {
    return leer(CLAVES.configuracion, null);
}
export function guardarConfiguracion(cfg) {
    escribir(CLAVES.configuracion, cfg);
}

const CONFIG_DEFECTO = {
    apps: { uber: true, didi: true, rappi: false, indriver: false, dostavista: false, borzo: false },
    ingresoFijo: true,
    propinas: true,
    planDatos: 369
};

export function leerConfiguracion() {
    const cfg = leerConfiguracionCruda() || {};
    return {
        apps: Object.assign({}, CONFIG_DEFECTO.apps, cfg.apps || {}),
        ingresoFijo: cfg.ingresoFijo !== false,
        propinas: cfg.propinas !== false,
        planDatos: typeof cfg.planDatos === 'number' ? cfg.planDatos : CONFIG_DEFECTO.planDatos
    };
}

export function planDatos() {
    return leerConfiguracion().planDatos;
}

// Odometro mas reciente de los registros diarios, si existe.
export function kmActual() {
    const dias = leerGanancias().slice()
        .sort((a, b) => (a.date < b.date ? 1 : -1));
    for (const dia of dias) {
        if (dia.kmFinal > 0) return dia.kmFinal;
    }
    return 0;
}
