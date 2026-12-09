// ============================================================
//  RECOVERY PLAN · Parámetros
//  Incentivo trimestral por VIN: con el desempeño del dealer en el
//  trimestre se define qué % de la provisión le toca (100 % o 150 %)
//  y se paga sólo la diferencia contra lo que el VM mensual ya pagó.
//
//  Los valores por default son los de la hoja PARAMETROS del layout;
//  si el layout trae la hoja, sus valores mandan, y el usuario los
//  puede cambiar en la plataforma sin tocar código.
// ============================================================

/** @typedef {{
 *   wsQMin: number, mosQMin: number, volMin: number, volAlto: number, retailAlto: number,
 *   pctBase: number, pctAlto: number, pctTope: number, msMin: number, ranksOk: number[],
 *   textoFlota: string, textoDemo: string, usoRetail: string, modelosConTope: string[],
 *   modelosQuePagan: string[], modelosVolumen: string[], iva: number, tipoCambio: number
 * }} ParametrosRecovery */

/** @type {Readonly<ParametrosRecovery>} */
export const PARAMETROS_DEFAULT = Object.freeze({
  wsQMin: 0.9,          // Boleto: WS Q >= 90 %
  mosQMin: 2,           // Boleto alterno: MOS Q >= 2.0
  volMin: 1,            // % volumen total >= 100 % → PCT_BASE
  volAlto: 1.1,         // % volumen total >= 110 % y retail >= RETAIL_ALTO → PCT_ALTO
  retailAlto: 1,
  pctBase: 1,
  pctAlto: 1.5,
  pctTope: 1,           // tope para SONET y usos Flotas / Auto Demo
  msMin: 0.12,          // MS > 12 % (estrictamente mayor)
  ranksOk: Object.freeze([1, 2]),
  textoFlota: 'FLOT',
  textoDemo: 'DEMO',
  usoRetail: 'INVENTARIO NUEVO',
  modelosConTope: Object.freeze(['SONET']),
  modelosQuePagan: Object.freeze(['SELTOS', 'SONET', 'EV6']),
  // Modelos que cuentan para el volumen del dealer (política vigente; puede cambiar).
  modelosVolumen: Object.freeze(['K3 HB', 'K3 SD', 'K4 SD', 'SONET', 'SELTOS', 'EV6']),
  iva: 0.16,
  tipoCambio: 19.8
})

// Llave de la hoja PARAMETROS → parámetro.
export const CLAVES_HOJA = Object.freeze({
  WS_Q_MIN: 'wsQMin', MOS_Q_MIN: 'mosQMin', VOL_MIN: 'volMin', VOL_ALTO: 'volAlto', RETAIL_ALTO: 'retailAlto',
  PCT_BASE: 'pctBase', PCT_ALTO: 'pctAlto', PCT_TOPE: 'pctTope', MS_MIN: 'msMin',
  TEXTO_USO_FLOTA: 'textoFlota', TEXTO_USO_DEMO: 'textoDemo', USO_RETAIL: 'usoRetail',
  MODELO_CON_TOPE: 'modelosConTope', MODELOS_QUE_PAGAN: 'modelosQuePagan', MODELOS_VOLUMEN: 'modelosVolumen',
  IVA: 'iva', TIPO_CAMBIO_USD: 'tipoCambio'
})

const LISTAS = ['modelosConTope', 'modelosQuePagan', 'modelosVolumen']
const TEXTOS = ['textoFlota', 'textoDemo', 'usoRetail']
const NUMEROS = ['wsQMin', 'mosQMin', 'volMin', 'volAlto', 'retailAlto', 'pctBase', 'pctAlto', 'pctTope', 'msMin', 'iva', 'tipoCambio']

const lista = (v) => (Array.isArray(v) ? v : String(v ?? '').split(/[;,]/)).map(x => String(x).trim().toUpperCase()).filter(Boolean)

/**
 * Convierte la hoja PARAMETROS (filas [PARAMETRO, VALOR]) en parámetros parciales.
 * @returns {{ parametros: Partial<ParametrosRecovery>, desconocidos: string[] }}
 */
export function parametrosDeHoja(filas) {
  const out = {}
  const desconocidos = []
  const ranks = []
  for (const [clave, valor] of filas) {
    const k = String(clave ?? '').trim().toUpperCase()
    if (!k || k === 'PARAMETRO') continue
    if (/^RANK_OK_\d+$/.test(k)) { ranks.push(Number(valor)); continue }
    const p = CLAVES_HOJA[k]
    if (!p) { desconocidos.push(k); continue }
    out[p] = valor
  }
  if (ranks.length) out.ranksOk = ranks
  return { parametros: out, desconocidos }
}

/** Valida y completa parámetros. */
export function normalizarParametros(entrada = {}) {
  const p = { ...PARAMETROS_DEFAULT, ...entrada }
  for (const k of NUMEROS) {
    const v = Number(p[k])
    if (!Number.isFinite(v) || v < 0) throw new Error(`Parámetro inválido: ${k} debe ser un número ≥ 0`)
    p[k] = v
  }
  if (p.tipoCambio === 0) throw new Error('Parámetro inválido: el tipo de cambio no puede ser 0')
  for (const k of LISTAS) p[k] = lista(p[k])
  for (const k of TEXTOS) p[k] = String(p[k] ?? '').trim().toUpperCase()
  p.ranksOk = (Array.isArray(p.ranksOk) ? p.ranksOk : lista(p.ranksOk)).map(Number).filter(Number.isFinite)
  return p
}
