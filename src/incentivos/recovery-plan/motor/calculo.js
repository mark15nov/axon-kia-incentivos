// ============================================================
//  RECOVERY PLAN · Motor de reglas
//  Pago por VIN = Provisión × máx(% aplicado − VM pagado / Provisión, 0)
//  si cumple boleto de entrada, modelo que paga y MS/ranking.
//  Todo monto es rastreable al VIN; lo no cubierto queda "por revisar".
// ============================================================

import { llave } from '../../margen-variable/motor/layouts.js'
import { normalizarParametros } from './parametros.js'

export const ESTATUS = Object.freeze({ PAGA: 'PAGA', CERO: 'CERO', POR_REVISAR: 'POR_REVISAR' })
export const CLASE = Object.freeze({ RETAIL: 'RETAIL', FLEET: 'FLEET', DEMO: 'DEMO' })
const EPS = 1e-9
const MIN_PAGO = 0.01
const ORDEN_FAMILIAS = ['K3', 'K4', 'SONET', 'SELTOS', 'EV6']
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

const pct = (x, d = 1) => (x === null || x === undefined ? 's/d' : `${(x * 100).toFixed(d)}%`)
const suma = (xs, f = (x) => x) => xs.reduce((a, x) => a + f(x), 0)
const round6 = (x) => Math.round(x * 1e6) / 1e6
const ge = (x, min) => x !== null && x >= min - EPS
/** K3 SD / K3 HB → K3; K4 SD / K4 HB → K4. */
export const familia = (modelo) => String(modelo ?? '').replace(/\s+(SD|HB)$/, '')
const periodoDe = (f) => (f ? `${f.anio}${String(f.mes).padStart(2, '0')}` : null)

function incidencia(tipo, severidad, titulo, detalle, ejemplos = []) {
  return { tipo, severidad, titulo, detalle, n: ejemplos.length, ejemplos: ejemplos.slice(0, 8) }
}

/** MS y ranking: LY_MS_RANKING del layout; si falta, Urban Science. Reporta diferencias entre ambos. */
function fuenteMs(tablas, urban, incidencias) {
  const layout = new Map(tablas.ms.map(m => [llave(m.dealer), m]))
  const us = new Map((urban ?? []).map(m => [llave(m.dealer), m]))
  if (layout.size && us.size) {
    const dif = [...layout].filter(([k, m]) => us.has(k) && (Math.abs(us.get(k).ms - m.ms) > 1e-9 || us.get(k).rank !== m.rank)).map(([, m]) => m.dealer)
    if (dif.length) incidencias.push(incidencia('ms_diferente', 'aviso', 'MS / ranking distinto entre layout y Urban Science', `${dif.length} dealer(s); se usa LY_MS_RANKING del layout.`, dif))
  }
  return (k) => layout.get(k) ?? us.get(k) ?? null
}

function metricasDealer(ctx, k, nombre) {
  const { p, meses, ventasPorDealer, mouPor, wsPor, mosPor, msDe, catalogo } = ctx
  const ventas = (ventasPorDealer.get(k) ?? []).filter(v => p.modelosVolumen.includes(v.modelo))
  const ventasTotal = ventas.length
  const ventasRetail = ventas.filter(v => v.usoMayus === p.usoRetail).length
  const mou = mouPor.get(k) ?? { total: 0, retail: 0 }
  const ws = meses.map(m => wsPor.get(`${k}|${m}`)).filter(Boolean)
  const wsUnidades = suma(ws, w => w.unidades)
  const wsObjetivo = suma(ws, w => w.objetivo)
  const mosMeses = meses.map(m => mosPor.get(`${k}|${m}`) ?? null)
  const mosValidos = mosMeses.filter(x => x !== null)
  const wsQ = wsObjetivo > 0 ? wsUnidades / wsObjetivo : 0
  const mosQ = mosValidos.length ? suma(mosValidos) / mosValidos.length : null
  const volQ = mou.total > 0 ? ventasTotal / mou.total : 0
  const retailQ = mou.retail > 0 ? ventasRetail / mou.retail : 0
  const ms = msDe(k)
  const boleto = ge(wsQ, p.wsQMin) || ge(mosQ, p.mosQMin)
  const exigeMs = ge(wsQ, p.wsQMin) && volQ < p.volMin - EPS
  const condMsRank = exigeMs ? (ms?.ms !== null && ms?.ms !== undefined && ms.ms > p.msMin + EPS && p.ranksOk.includes(ms.rank)) : true
  const pctBase = ge(volQ, p.volAlto) && ge(retailQ, p.retailAlto) ? p.pctAlto : ge(volQ, p.volMin) ? p.pctBase : 0
  const cat = catalogo.get(k)
  return {
    dealer: cat?.dealer ?? nombre, razonSocial: cat?.razonSocial ?? '', dsm: cat?.dsm ?? '', enCatalogo: Boolean(cat),
    mouTotal: mou.total, mouRetail: mou.retail, ventasTotal, ventasRetail, wsUnidades, wsObjetivo, mosMeses,
    ms: ms?.ms ?? null, rank: ms?.rank ?? null, wsQ, mosQ, volQ, retailQ, boleto, exigeMs, condMsRank, pctBase,
    mesesWs: ws.length, mesesMos: mosValidos.length
  }
}

function evaluarVin(prov, ctx) {
  const { p, ventaPorVin, vmPorVin, modeloDe, dealerDe, curtailment } = ctx
  const venta = ventaPorVin.get(prov.vin)
  const base = { vin: prov.vin, periodo: prov.periodo, provision: prov.monto, enCurtailment: curtailment.has(prov.vin) }
  if (!venta) return { ...base, estatus: ESTATUS.POR_REVISAR, pago: 0, motivo: 'VIN con provisión sin venta en el archivo de ventas' }
  const modelo = modeloDe.get(venta.lsc.toUpperCase()) ?? null
  const d = dealerDe(venta.dealer)
  const vm = vmPorVin.get(prov.vin)
  const mes = venta.fechaRetail?.mes ?? null
  const comun = {
    ...base, mes, periodoVenta: periodoDe(venta.fechaRetail), modelo, familia: modelo ? familia(modelo) : '', uso: venta.usoTexto,
    dealer: d.dealer, razonSocial: d.razonSocial, vmPagado: vm ?? null, metricas: d
  }
  if (!modelo) return { ...comun, estatus: ESTATUS.POR_REVISAR, pago: 0, motivo: `LSC "${venta.lsc}" sin MODELO_CLAVE en CAT_MODELOS` }
  if (vm === undefined) return { ...comun, estatus: ESTATUS.POR_REVISAR, pago: 0, motivo: 'VIN sin renglón en LY_VM_PAGADO_VIN' }
  if (!(prov.monto > 0)) return { ...comun, estatus: ESTATUS.POR_REVISAR, pago: 0, motivo: 'Provisión en 0 o negativa' }

  const clase = venta.usoMayus.includes(p.textoFlota) ? CLASE.FLEET : venta.usoMayus.includes(p.textoDemo) ? CLASE.DEMO : CLASE.RETAIL
  const conTope = p.modelosConTope.includes(modelo) || clase !== CLASE.RETAIL
  const pctAplicado = conTope ? Math.min(d.pctBase, p.pctTope) : d.pctBase
  const pctYaPagado = vm / prov.monto
  const modeloPaga = p.modelosQuePagan.includes(modelo)
  const dif = round6(pctAplicado - pctYaPagado)
  const cumple = d.boleto && modeloPaga && d.condMsRank
  const pago = cumple ? prov.monto * Math.max(dif, 0) : 0

  let motivo
  if (!d.boleto) motivo = `No cumple boleto de entrada: WS Q ${pct(d.wsQ)} < ${pct(p.wsQMin, 0)} y MOS Q ${d.mosQ === null ? 's/d' : d.mosQ.toFixed(2)} < ${p.mosQMin.toFixed(1)}`
  else if (!modeloPaga) motivo = `${modelo} no paga en este ciclo`
  else if (!d.condMsRank) motivo = `No cumple MS / ranking: MS ${pct(d.ms)} (debe ser > ${pct(p.msMin, 0)}) y ranking ${d.rank ?? 's/d'} (debe ser ${p.ranksOk.join(' o ')})`
  else if (d.pctBase === 0) motivo = `Volumen total ${pct(d.volQ)} < ${pct(p.volMin, 0)}: porcentaje 0`
  else if (dif <= 0) motivo = `VM ya pagó ${pct(pctYaPagado, 0)} ≥ ${pct(pctAplicado, 0)} aplicado: sin diferencia (nunca negativo)`
  else {
    const tope = conTope && d.pctBase > p.pctTope ? ` (tope ${p.modelosConTope.includes(modelo) ? modelo : clase === CLASE.FLEET ? 'Flotas' : 'Auto Demo'})` : ''
    motivo = `${pct(pctAplicado, 0)}${tope} − ${pct(pctYaPagado, 0)} ya pagado por VM = ${pct(dif, 0)} de la provisión`
  }
  return {
    ...comun, clase, conTope, pctBase: d.pctBase, pctAplicado, pctYaPagado, modeloPaga, dif, pago,
    estatus: pago >= MIN_PAGO ? ESTATUS.PAGA : ESTATUS.CERO, motivo
  }
}

/**
 * @param {{ tablas: object, ventas: object[], urban?: object[] }} datos
 * @param {{ parametros?: object }} [opciones]
 */
export function calcularRecovery(datos, opciones = {}) {
  const { tablas } = datos
  const p = normalizarParametros({ ...tablas.parametrosHoja, ...opciones.parametros })
  const incidencias = []
  const meses = [...new Set(tablas.provision.map(x => x.periodo).filter(Boolean))].sort()
  if (!meses.length) throw new Error('La provisión no trae PERIODO: no se puede determinar el trimestre.')
  const anio = Number(meses[0].slice(0, 4))
  const mesesNum = meses.map(m => Number(m.slice(4)))

  const modeloDe = new Map(tablas.modelos.map(m => [m.lsc, m.modelo]))
  const ventas = datos.ventas.map(v => ({ ...v, modelo: modeloDe.get(v.lsc.toUpperCase()) ?? null, usoMayus: v.usoTexto.toUpperCase() }))
  const enQ = ventas.filter(v => v.fechaRetail && meses.includes(periodoDe(v.fechaRetail)))
  const sinModelo = [...new Set(ventas.filter(v => !v.modelo).map(v => v.lsc))]
  if (sinModelo.length) incidencias.push(incidencia('lsc_sin_modelo', 'error', 'Descripción LSC sin clave de modelo', `${sinModelo.length} descripciones no están en CAT_MODELOS; esas ventas no cuentan para volumen.`, sinModelo))
  if (enQ.length < ventas.length) incidencias.push(incidencia('venta_fuera_q', 'aviso', 'Ventas fuera del trimestre', `${ventas.length - enQ.length} ventas con Retail Date fuera de ${meses.join(', ')}; no cuentan para volumen.`))

  const ventasPorDealer = new Map()
  for (const v of enQ) ventasPorDealer.set(llave(v.dealer), [...(ventasPorDealer.get(llave(v.dealer)) ?? []), v])
  const mouPor = new Map()
  for (const m of tablas.mou) {
    if (m.anio !== anio || !mesesNum.includes(m.mes) || !p.modelosVolumen.includes(m.modelo)) continue
    const k = llave(m.dealer)
    const a = mouPor.get(k) ?? { total: 0, retail: 0 }
    mouPor.set(k, { total: a.total + m.unidades, retail: a.retail + (llave(m.categoria) === 'retail' ? m.unidades : 0) })
  }
  const wsPor = new Map(tablas.ws.map(w => [`${llave(w.dealer)}|${w.periodo}`, w]))
  const mosPor = new Map(tablas.mos.filter(m => m.mos !== null).map(m => [`${llave(m.dealer)}|${m.periodo}`, m.mos]))
  const catalogo = new Map(tablas.dealers.map(d => [llave(d.dealer), d]))
  const msDe = fuenteMs(tablas, datos.urban, incidencias)
  const ctxD = { p, meses, ventasPorDealer, mouPor, wsPor, mosPor, msDe, catalogo }

  const cache = new Map()
  const dealerDe = (nombre) => {
    const k = llave(nombre)
    if (!cache.has(k)) cache.set(k, metricasDealer(ctxD, k, nombre))
    return cache.get(k)
  }
  const universo = new Set([...catalogo.keys(), ...ventasPorDealer.keys()])
  for (const k of universo) dealerDe(catalogo.get(k)?.dealer ?? ventasPorDealer.get(k)[0].dealer)

  const ventaPorVin = new Map(ventas.map(v => [v.vin, v]))
  const vmPorVin = new Map(tablas.vm.filter(v => v.monto !== null).map(v => [v.vin, v.monto]))
  const curtailment = new Set(tablas.curtailment.map(c => c.vin))
  const ctxV = { p, ventaPorVin, vmPorVin, modeloDe, dealerDe, curtailment }
  const vins = tablas.provision.map(x => evaluarVin(x, ctxV))

  registrarIncidencias({ vins, tablas, ventas: enQ, dealers: [...cache.values()], incidencias })
  const dealers = [...cache.values()].map(d => {
    const xs = vins.filter(v => v.dealer === d.dealer)
    const pagoQ = suma(xs, v => v.pago)
    let resultado = 'Paga'
    if (pagoQ < MIN_PAGO) {
      resultado = !d.boleto ? 'No paga: no cumple boleto de entrada (WS Q y MOS Q)'
        : !d.condMsRank ? 'No paga: no cumple MS / ranking'
          : d.pctBase === 0 ? 'No paga: volumen total < 100 %'
            : xs.length === 0 ? 'Sin VIN con provisión' : 'No paga: modelos que no pagan o VM ya cubrió el %'
    }
    return { ...d, vinsProvision: xs.length, pagoQ, vinsConPago: xs.filter(v => v.pago >= MIN_PAGO).length, ventasSinProvision: 0, resultado }
  }).sort((a, b) => a.dealer.localeCompare(b.dealer))
  const conProv = new Set(tablas.provision.map(x => x.vin))
  for (const d of dealers) d.ventasSinProvision = (ventasPorDealer.get(llave(d.dealer)) ?? []).filter(v => !conProv.has(v.vin)).length

  return { trimestre: { anio, meses }, parametros: p, dealers, vins, resumen: resumir(vins, dealers, p), incidencias }
}

function registrarIncidencias({ vins, tablas, ventas, dealers, incidencias }) {
  const revisar = vins.filter(v => v.estatus === ESTATUS.POR_REVISAR)
  if (revisar.length) incidencias.push(incidencia('por_revisar', 'error', 'VIN por revisar', `${revisar.length} VIN no se pudieron evaluar con las reglas (ver motivo por VIN).`, revisar.map(v => v.vin)))
  const desfase = vins.filter(v => v.periodoVenta && v.periodo && v.periodoVenta !== v.periodo)
  if (desfase.length) incidencias.push(incidencia('periodo_distinto', 'aviso', 'PERIODO de provisión ≠ mes de Retail Date', `${desfase.length} VIN; se usa el mes de la Retail Date.`, desfase.map(v => v.vin)))
  const conProv = new Set(tablas.provision.map(x => x.vin))
  const sinProv = ventas.filter(v => !conProv.has(v.vin))
  if (sinProv.length) incidencias.push(incidencia('venta_sin_provision', 'info', 'Ventas sin provisión', `${sinProv.length} VIN vendidos sin renglón de provisión: cuentan para volumen, no generan pago.`, sinProv.map(v => v.vin)))
  const sinCat = dealers.filter(d => !d.enCatalogo).map(d => d.dealer)
  if (sinCat.length) incidencias.push(incidencia('dealer_sin_catalogo', 'error', 'Dealer sin catálogo', `${sinCat.length} dealer(s) con ventas no están en CAT_DEALERS.`, sinCat))
  const incompletos = dealers.filter(d => d.vinsProvision !== 0 && (d.mesesWs < 3 || d.mesesMos < 3)).map(d => d.dealer)
  if (incompletos.length) incidencias.push(incidencia('meses_incompletos', 'aviso', 'WS o MOS sin los 3 meses', `${incompletos.length} dealer(s); WS Q suma los meses disponibles y MOS Q promedia los disponibles.`, incompletos))
  const sinMs = dealers.filter(d => d.exigeMs && d.ms === null).map(d => d.dealer)
  if (sinMs.length) incidencias.push(incidencia('sin_ms', 'aviso', 'Dealer sin MS / ranking', `${sinMs.length} dealer(s) requieren MS / ranking y no lo traen.`, sinMs))
  const curt = vins.filter(v => v.enCurtailment).length
  if (curt) incidencias.push(incidencia('curtailment', 'info', 'VIN en lista de Curtailment', `${curt} VIN están en LY_CURTAILMENT; la lista no interviene en el cálculo.`))
}

function agrupar(xs, clave) {
  const m = new Map()
  for (const v of xs) {
    const k = clave(v)
    const a = m.get(k) ?? { clave: k, vins: 0, provision: 0, vm: 0, vinsPago: 0, pago: 0 }
    m.set(k, { ...a, vins: a.vins + 1, provision: a.provision + v.provision, vm: a.vm + (v.vmPagado ?? 0), vinsPago: a.vinsPago + (v.pago >= MIN_PAGO ? 1 : 0), pago: a.pago + v.pago })
  }
  return [...m.values()]
}

const ordenFamilia = (a, b) => {
  const ia = ORDEN_FAMILIAS.indexOf(a.clave)
  const ib = ORDEN_FAMILIAS.indexOf(b.clave)
  return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.clave.localeCompare(b.clave)
}

function resumir(vins, dealers, p) {
  const monto = suma(vins, v => v.pago)
  const pagados = vins.filter(v => v.pago >= MIN_PAGO)
  const familias = [...new Set(vins.map(v => v.familia).filter(Boolean))].sort((a, b) => ordenFamilia({ clave: a }, { clave: b }))
  const porDealer = dealers.filter(d => d.vinsProvision > 0).map(d => ({
    dealer: d.dealer, razonSocial: d.razonSocial,
    porFamilia: Object.fromEntries(familias.map(f => [f, suma(vins.filter(v => v.dealer === d.dealer && v.familia === f), v => v.pago)])),
    total: d.pagoQ, vinsConPago: d.vinsConPago
  })).sort((a, b) => a.razonSocial.localeCompare(b.razonSocial) || a.dealer.localeCompare(b.dealer))
  const porRazonSocial = [...new Set(porDealer.map(d => d.razonSocial))].sort().map(rs => {
    const xs = porDealer.filter(d => d.razonSocial === rs)
    return {
      razonSocial: rs, porFamilia: Object.fromEntries(familias.map(f => [f, suma(xs, d => d.porFamilia[f])])),
      total: suma(xs, d => d.total), vinsConPago: suma(xs, d => d.vinsConPago)
    }
  })
  return {
    vinsProvision: vins.length,
    vinsPago: pagados.length,
    vinsPorRevisar: vins.filter(v => v.estatus === ESTATUS.POR_REVISAR).length,
    dealersPago: dealers.filter(d => d.pagoQ >= MIN_PAGO).length,
    monto, iva: monto * p.iva, montoConIva: monto * (1 + p.iva), montoUsd: monto / p.tipoCambio,
    provision: suma(vins, v => v.provision), vm: suma(vins, v => v.vmPagado ?? 0),
    familias,
    porFamilia: agrupar(vins.filter(v => v.familia), v => v.familia).sort(ordenFamilia),
    porMes: agrupar(vins, v => v.mes ?? 0).sort((a, b) => a.clave - b.clave).map(x => ({ ...x, nombre: x.clave ? MESES[x.clave - 1] : 'Sin mes' })),
    porClase: agrupar(pagados, v => v.clase),
    porDealer,
    porRazonSocial,
    controles: {
      razonSocial: suma(porRazonSocial, x => x.total) - monto,
      dealer: suma(porDealer, x => x.total) - monto
    }
  }
}
