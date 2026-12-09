// Corre el motor de Recovery Plan sobre una carpeta con los archivos SIMULADO.
// Uso: node scripts/correr-recovery.mjs [carpeta] [--excel=salida.xlsx]
import fs from 'node:fs'
import path from 'node:path'
import ExcelJS from 'exceljs'
import { cargarDatosRecovery } from '../tests/recovery-plan/cargar.js'
import { calcularRecovery } from '../src/incentivos/recovery-plan/motor/calculo.js'
import { evaluarAceptacion } from '../src/incentivos/recovery-plan/motor/aceptacion.js'

const args = process.argv.slice(2)
const carpeta = args.find(a => !a.startsWith('--')) ?? '.'
const { datos, esperado, avisos } = await cargarDatosRecovery(carpeta)
if (avisos.length) console.log('avisos:', avisos)
const r = calcularRecovery(datos)
const { porDealer, porRazonSocial, ...res } = r.resumen
console.log('trimestre', r.trimestre, res)
console.log('incidencias', r.incidencias.map(i => `${i.severidad} ${i.tipo}: ${i.detalle}`))
const a = evaluarAceptacion(r, esperado, new Set(datos.ventas.map(v => v.vin)))
console.log(`\nVIN: ${a.vins.coinciden}/${a.vins.total} coinciden · extra ${a.vins.extra.length}`)
a.vins.diferencias.slice(0, 10).forEach(d => console.log('  ✗', d))
a.totales.forEach(t => console.log(`${t.ok ? '✓' : '✗'} ${t.label}: esperado ${t.esperado} · plataforma ${t.plataforma}`))
console.log(`Casos: ${a.casosOk}/${a.casos.length}`)
a.casos.filter(c => !c.ok).forEach(c => console.log('  ✗', c.id, c.caso, 'esperado', c.pago, 'plataforma', c.plataforma))
const salida = args.find(x => x.startsWith('--excel='))?.slice(8)
if (salida) {
  const { generarExcelRecovery } = await import('../src/incentivos/recovery-plan/excel/reporteRecovery.js')
  fs.writeFileSync(path.resolve(salida), Buffer.from(await generarExcelRecovery({ resultado: r }, { ExcelJS })))
  console.log('Excel:', salida)
}
