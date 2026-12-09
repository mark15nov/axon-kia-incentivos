import { test, describe, before } from 'node:test'
import assert from 'node:assert/strict'
import ExcelJS from 'exceljs'
import { cargarDatosRecovery } from './cargar.js'
import { calcularRecovery, ESTATUS } from '../../src/incentivos/recovery-plan/motor/calculo.js'
import { evaluarAceptacion } from '../../src/incentivos/recovery-plan/motor/aceptacion.js'
import { parametrosDeHoja, normalizarParametros } from '../../src/incentivos/recovery-plan/motor/parametros.js'
import { generarExcelRecovery } from '../../src/incentivos/recovery-plan/excel/reporteRecovery.js'

const CARPETA = 'public/demo/recovery'
let datos
let esperado
let r
const vin = (id) => r.vins.find(v => v.vin === id)
const dealer = (n) => r.dealers.find(d => d.dealer === n)

before(async () => {
  ({ datos, esperado } = await cargarDatosRecovery(CARPETA))
  r = calcularRecovery(datos)
})

describe('prueba de aceptación (archivos SIMULADO)', () => {
  test('reproduce la hoja RESUMEN: 3,647 VIN, 510 con pago, 22 dealers, $2,429,794.81', () => {
    assert.equal(r.resumen.vinsProvision, 3647)
    assert.equal(r.resumen.vinsPago, 510)
    assert.equal(r.resumen.dealersPago, 22)
    assert.ok(Math.abs(r.resumen.monto - 2429794.81) <= 0.01)
  })

  test('coincide VIN por VIN con DETALLE_VIN (tolerancia $0.01) y los 49 casos plantados', () => {
    const a = evaluarAceptacion(r, esperado, new Set(datos.ventas.map(v => v.vin)))
    assert.deepEqual(a.vins.diferencias, [])
    assert.deepEqual(a.vins.extra, [])
    assert.deepEqual(a.casos.filter(c => !c.ok).map(c => c.id), [])
    assert.equal(a.casos.length, 49)
    assert.equal(a.ok, true)
  })

  test('controles: subtotales por dealer y razón social cuadran con el total por VIN', () => {
    assert.ok(Math.abs(r.resumen.controles.dealer) < 0.005)
    assert.ok(Math.abs(r.resumen.controles.razonSocial) < 0.005)
  })

  test('límites exactos y reglas puntuales', () => {
    assert.equal(dealer('Kia Altaria').pctBase, 1.5) // 110 % y 100 % exactos
    assert.equal(dealer('Kia Bonampak').boleto, true) // MOS Q = 2.00 exacto
    assert.equal(dealer('Kia Boca').boleto, false) // 89.67 % y MOS 1.90
    assert.equal(dealer('Kia Bernardez').condMsRank, false) // MS = 12 % exacto no es mayor
    assert.equal(dealer('Kia Corregidora').volQ, 0) // MOU 0 sin error
    assert.equal(vin('LJD3BA1D0TE682590').pctAplicado, 1) // tope Sonet
    assert.equal(vin('LJD5AA1D4T0003196').pctAplicado, 1.5) // Auto de Cortesía sin tope
    assert.equal(vin('LJD5AA191T0185832').pago, 0) // VM pagó 150 %: nunca negativo
    assert.match(vin('3KPFB4AA0T0493098').motivo, /no paga en este ciclo/)
  })

  test('la condición que falla queda en el motivo de cada VIN con pago $0', () => {
    const ceros = r.vins.filter(v => v.estatus === ESTATUS.CERO)
    assert.ok(ceros.every(v => v.motivo && !v.motivo.includes('ya pagado por VM = ')))
  })
})

describe('parámetros movibles (sin tocar código)', () => {
  test('se leen de la hoja PARAMETROS del layout', () => {
    const { parametros } = parametrosDeHoja([['MODELOS_QUE_PAGAN', 'SELTOS; SONET'], ['RANK_OK_1', 1], ['RANK_OK_2', 3], ['WS_Q_MIN', 0.85]])
    const p = normalizarParametros(parametros)
    assert.deepEqual(p.modelosQuePagan, ['SELTOS', 'SONET'])
    assert.deepEqual(p.ranksOk, [1, 3])
    assert.equal(p.wsQMin, 0.85)
  })

  test('agregar K3 SD a los modelos que pagan genera pago a K3 SD', () => {
    const r2 = calcularRecovery(datos, { parametros: { modelosQuePagan: ['SELTOS', 'SONET', 'EV6', 'K3 SD'] } })
    assert.ok(r2.resumen.porFamilia.find(x => x.clave === 'K3').pago > 0)
    assert.ok(r2.resumen.monto > r.resumen.monto)
  })

  test('bajar el umbral de WS deja pasar al dealer que no cumplía boleto por centésimas', () => {
    const r2 = calcularRecovery(datos, { parametros: { wsQMin: 0.89 } })
    assert.equal(r2.dealers.find(d => d.dealer === 'Kia Boca').boleto, true)
  })

  test('IVA y tipo de cambio afectan sólo los montos derivados', () => {
    const r2 = calcularRecovery(datos, { parametros: { iva: 0.08, tipoCambio: 20 } })
    assert.equal(r2.resumen.monto, r.resumen.monto)
    assert.ok(Math.abs(r2.resumen.montoConIva - r.resumen.monto * 1.08) < 1e-6)
    assert.ok(Math.abs(r2.resumen.montoUsd - r.resumen.monto / 20) < 1e-6)
  })

  test('rechaza parámetros inválidos', () => {
    assert.throws(() => normalizarParametros({ wsQMin: -1 }), /wsQMin/)
    assert.throws(() => normalizarParametros({ tipoCambio: 0 }), /tipo de cambio/)
  })
})

describe('casos no cubiertos quedan "por revisar"', () => {
  test('VIN sin VM pagado no se paga y se marca', () => {
    const tablas = { ...datos.tablas, vm: datos.tablas.vm.filter(v => v.vin !== 'LJD5AA192TE696804') }
    const r2 = calcularRecovery({ ...datos, tablas })
    const v = r2.vins.find(x => x.vin === 'LJD5AA192TE696804')
    assert.equal(v.estatus, ESTATUS.POR_REVISAR)
    assert.equal(v.pago, 0)
    assert.ok(r2.incidencias.some(i => i.tipo === 'por_revisar'))
  })
  test('VIN con provisión sin venta se marca', () => {
    const tablas = { ...datos.tablas, provision: [...datos.tablas.provision, { periodo: '202603', vin: 'XXXXXXXXXXXXXXXXX', monto: 1000 }] }
    const r2 = calcularRecovery({ ...datos, tablas })
    assert.equal(r2.vins.find(x => x.vin === 'XXXXXXXXXXXXXXXXX').estatus, ESTATUS.POR_REVISAR)
  })
})

describe('Excel de resultado', () => {
  test('mismas hojas que el resultado esperado, formulado sobre PARAMETROS', async () => {
    const buf = await generarExcelRecovery({ resultado: r }, { ExcelJS })
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.load(buf)
    assert.deepEqual(wb.worksheets.map(w => w.name), ['RESUMEN', 'RAZON_SOCIAL', 'PAGO_DEALER', 'TABLA_BC', 'DEALER_Q', 'DETALLE_VIN', 'PARAMETROS', 'REGLAS'])
    const nombres = new Set(wb.definedNames.model.map(n => n.name))
    for (const n of ['WS_Q_MIN', 'MOS_Q_MIN', 'MS_MIN', 'MODELOS_QUE_PAGAN', 'MODELOS_CON_TOPE', 'RANKS_OK', 'IVA', 'TIPO_CAMBIO_USD']) assert.ok(nombres.has(n), n)
    assert.match(wb.getWorksheet('DETALLE_VIN').getCell('Y2').value.formula, /MAX\(ROUND\(W2-X2,6\),0\)/)
    assert.equal(wb.getWorksheet('RESUMEN').getCell('C5').value.result, 3647)
  })
})
