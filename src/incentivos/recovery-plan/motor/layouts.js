// ============================================================
//  RECOVERY PLAN · Lectura de archivos del trimestre
//  Libros ya leídos { [hoja]: { headers, rows } } → tablas tipadas
// ============================================================

import { texto, numero, buscarHoja, llave, periodo, normalizarVentas } from '../../margen-variable/motor/layouts.js'
import { parametrosDeHoja } from './parametros.js'

export const ARCHIVOS_RECOVERY = Object.freeze({
  layout: { titulo: 'Layout Carga Recovery', desc: 'Provisión y VM pagado por VIN, MOS, WS, MS/ranking, MOU, curtailment, catálogos y PARAMETROS', obligatorio: true },
  ventas: { titulo: 'Ventas del trimestre', desc: 'Layout de ventas (18 columnas) con los 3 meses, todos los modelos y usos', obligatorio: true },
  urban: { titulo: 'Urban Science Rank', desc: 'Opcional · MS y ranking; se cruza contra LY_MS_RANKING', obligatorio: false },
  esperado: { titulo: 'Resultado esperado', desc: 'Opcional · clave para la prueba de aceptación', obligatorio: false }
})

const norm = (s) => llave(s).replace(/\s+/g, '')
const vacia = (r) => !r || r.every(v => v === null || v === undefined || texto(v) === '')
const vin = (v) => texto(v).toUpperCase().replace(/\s+/g, '')

const HOJAS = {
  provision: { clave: 'LY_PROVISION_VIN', columnas: ['PERIODO', 'VIN', 'MONTO_PROVISION'] },
  vm: { clave: 'LY_VM_PAGADO_VIN', columnas: ['PERIODO', 'VIN', 'MONTO_VM_PAGADO'] },
  mos: { clave: 'LY_MOS_DEALER', columnas: ['PERIODO', 'DEALER', 'MOS'] },
  ws: { clave: 'LY_WS_DEALER', columnas: ['PERIODO', 'DEALER', 'WHS_RETAIL', 'WHS_FLEET', 'UNITS_CREDIT_TP', 'OBJETIVO_WS'] },
  ms: { clave: 'LY_MS_RANKING', columnas: ['PERIODO', 'DEALER', 'MS_COMPRADORES_COMPETITIVO', 'RANK_TOTAL'], opcional: true },
  mou: { clave: 'LY_MOU', columnas: ['ANIO', 'MES', 'DEALER', 'CATEGORIA', 'MODELO', 'MOU_UNIDADES'] },
  curtailment: { clave: 'LY_CURTAILMENT', columnas: ['VIN', 'MODELO', 'TIPO'], opcional: true },
  dealers: { clave: 'CAT_DEALERS', columnas: ['COD_DEALER', 'DEALER', 'RAZON_SOCIAL', 'GRUPO', 'DSM', 'ESTATUS'] },
  modelos: { clave: 'CAT_MODELOS', columnas: ['LSC_DESCRIPTION', 'MODELO_CLAVE'] },
  parametros: { clave: 'PARAMETROS', columnas: ['PARAMETRO', 'VALOR'], opcional: true }
}

const LECTORES = {
  provision: (g) => ({ periodo: periodo(g('PERIODO')), vin: vin(g('VIN')), monto: numero(g('MONTO_PROVISION')) }),
  vm: (g) => ({ periodo: periodo(g('PERIODO')), vin: vin(g('VIN')), monto: numero(g('MONTO_VM_PAGADO')) }),
  mos: (g) => ({ periodo: periodo(g('PERIODO')), dealer: texto(g('DEALER')), mos: numero(g('MOS')) }),
  ws: (g) => ({
    periodo: periodo(g('PERIODO')), dealer: texto(g('DEALER')),
    unidades: (numero(g('WHS_RETAIL')) ?? 0) + (numero(g('WHS_FLEET')) ?? 0) + (numero(g('UNITS_CREDIT_TP')) ?? 0),
    objetivo: numero(g('OBJETIVO_WS')) ?? 0
  }),
  ms: (g) => ({ periodo: periodo(g('PERIODO')), dealer: texto(g('DEALER')), ms: numero(g('MS_COMPRADORES_COMPETITIVO')), rank: numero(g('RANK_TOTAL')) }),
  mou: (g) => ({ anio: numero(g('ANIO')), mes: numero(g('MES')), dealer: texto(g('DEALER')), categoria: texto(g('CATEGORIA')), modelo: texto(g('MODELO')).toUpperCase(), unidades: numero(g('MOU_UNIDADES')) ?? 0 }),
  curtailment: (g) => ({ vin: vin(g('VIN')), modelo: texto(g('MODELO')).toUpperCase(), tipo: texto(g('TIPO')) }),
  dealers: (g) => ({ codigo: texto(g('COD_DEALER')), dealer: texto(g('DEALER')), razonSocial: texto(g('RAZON_SOCIAL')), grupo: texto(g('GRUPO')), dsm: texto(g('DSM')), estatus: texto(g('ESTATUS')) }),
  modelos: (g) => ({ lsc: texto(g('LSC_DESCRIPTION')).toUpperCase(), modelo: texto(g('MODELO_CLAVE')).toUpperCase() }),
  parametros: (g) => [texto(g('PARAMETRO')), g('VALOR')]
}

function leerHoja(libro, spec, lector) {
  const nombre = buscarHoja(libro, spec.clave)
  if (!nombre) return spec.opcional ? { filas: [], falta: true } : { error: `No se encontró la hoja ${spec.clave}.` }
  const { headers, rows } = libro[nombre]
  const idx = Object.fromEntries(spec.columnas.map(c => [c, headers.findIndex(h => norm(h) === norm(c))]))
  const faltan = spec.columnas.filter(c => idx[c] === -1)
  if (faltan.length) return { error: `Hoja ${nombre}: faltan columnas ${faltan.join(', ')}` }
  return { filas: rows.filter(r => !vacia(r)).map(r => lector(c => r[idx[c]])) }
}

export function normalizarLayoutRecovery(libro) {
  const errores = []
  const avisos = []
  const tablas = {}
  for (const [id, spec] of Object.entries(HOJAS)) {
    const x = leerHoja(libro, spec, LECTORES[id])
    if (x.error) errores.push(x.error)
    tablas[id] = x.filas ?? []
    if (x.falta && id === 'ms') avisos.push('El layout no trae LY_MS_RANKING: se usará el archivo Urban Science.')
  }
  const malos = tablas.provision.filter(p => !p.vin || p.monto === null)
  if (malos.length) avisos.push(`${malos.length} renglones de provisión sin VIN o sin monto (se ignoran).`)
  tablas.provision = tablas.provision.filter(p => p.vin && p.monto !== null)
  const { parametros, desconocidos } = parametrosDeHoja(tablas.parametros)
  if (desconocidos.length) avisos.push(`PARAMETROS: claves no reconocidas (se ignoran): ${desconocidos.join(', ')}`)
  return { tablas: { ...tablas, parametrosHoja: parametros }, errores, avisos }
}

export { normalizarVentas }

/** Urban Science: nombre de PMA, RANK TOTAL y MS COMPRADORES COMPETITIVO. */
export function normalizarUrban(libro) {
  const nombre = buscarHoja(libro, 'MS-RKN') ?? buscarHoja(libro, null)
  const { headers, rows } = libro[nombre]
  const todas = [headers, ...rows]
  const iEnc = todas.findIndex(r => r.some(v => norm(v) === norm('RANK TOTAL')))
  if (iEnc === -1) return { ranking: [], errores: ['Urban Science: no se encontró el encabezado RANK TOTAL.'], avisos: [] }
  const enc = todas[iEnc]
  const iRank = enc.findIndex(v => norm(v) === norm('RANK TOTAL'))
  const iMs = enc.findIndex(v => norm(v) === norm('MS COMPRADORES COMPETITIVO'))
  if (iMs === -1) return { ranking: [], errores: ['Urban Science: falta la columna MS COMPRADORES COMPETITIVO.'], avisos: [] }
  const ranking = todas.slice(iEnc + 1).filter(r => !vacia(r) && texto(r[0]))
    .map(r => ({ dealer: texto(r[0]), ms: numero(r[iMs]), rank: numero(r[iRank]) }))
    .filter(x => llave(x.dealer) !== 'nacional')
  return { ranking, errores: [], avisos: [] }
}

/** Resultado esperado (clave de aceptación): pago por VIN, totales de RESUMEN y casos plantados. */
export function normalizarEsperado(libro) {
  const errores = []
  const det = libro[buscarHoja(libro, 'DETALLE_VIN')]
  const res = libro[buscarHoja(libro, 'RESUMEN')]
  const cas = libro[buscarHoja(libro, 'CASOS_PLANTADOS')]
  if (!det || !res || !cas) return { esperado: null, errores: ['El resultado esperado debe traer DETALLE_VIN, RESUMEN y CASOS_PLANTADOS.'], avisos: [] }
  const col = (h, c) => h.findIndex(x => norm(x) === norm(c))
  const iV = col(det.headers, 'VIN')
  const iP = col(det.headers, 'PAGO_RECOVERY_SIN_IVA')
  if (iV === -1 || iP === -1) errores.push('DETALLE_VIN: faltan columnas VIN o PAGO_RECOVERY_SIN_IVA.')
  const pagos = new Map(det.rows.filter(r => !vacia(r)).map(r => [vin(r[iV]), numero(r[iP]) ?? 0]))
  const valor = (etq) => numero([res.headers, ...res.rows].find(r => llave(r[0]).startsWith(llave(etq)))?.[1])
  const resumen = {
    vinsProvision: valor('VIN con provisión'), vinsPago: valor('VIN con pago'), dealersPago: valor('Dealers con pago'), monto: valor('Pago Recovery sin IVA')
  }
  const h = cas.headers
  const casos = cas.rows.filter(r => !vacia(r) && /^[A-Z]\d+$/.test(texto(r[col(h, 'ID')]))).map(r => ({
    id: texto(r[col(h, 'ID')]), nivel: texto(r[col(h, 'NIVEL')]), dealer: texto(r[col(h, 'DEALER')]), vin: vin(r[col(h, 'VIN')]),
    caso: texto(r[col(h, 'CASO')]), esperado: texto(r[col(h, 'QUE DEBE HACER EL SISTEMA')]), pago: numero(r[col(h, 'PAGO ESPERADO SIN IVA (MXN)')]) ?? 0
  }))
  return { esperado: { pagos, resumen, casos }, errores, avisos: [] }
}
