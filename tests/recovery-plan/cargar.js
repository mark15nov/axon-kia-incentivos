// Carga los archivos SIMULADO de Recovery Plan desde una carpeta (Node).
import fs from 'node:fs'
import path from 'node:path'
import ExcelJS from 'exceljs'
import { leerLibro } from '../../src/incentivos/margen-variable/excel/leerLibro.js'
import { normalizarLayoutRecovery, normalizarVentas, normalizarUrban, normalizarEsperado } from '../../src/incentivos/recovery-plan/motor/layouts.js'

export const ARCHIVOS_SIMULADO = Object.freeze({
  layout: 'SIMULADO Layout Carga Recovery Q1 2026.xlsx',
  ventas: 'SIMULADO Ventas Q1 2026.xlsx',
  urban: 'SIMULADO Urban Science Rank Q1 2026.xlsx',
  esperado: 'SIMULADO Resultado esperado Recovery Q1 2026.xlsx'
})

export async function cargarDatosRecovery(carpeta, archivos = ARCHIVOS_SIMULADO) {
  const libro = async (k) => leerLibro(fs.readFileSync(path.join(carpeta, archivos[k])), { ExcelJS })
  const l = normalizarLayoutRecovery(await libro('layout'))
  const v = normalizarVentas(await libro('ventas'))
  const u = normalizarUrban(await libro('urban'))
  const e = normalizarEsperado(await libro('esperado'))
  const errores = [l, v, u, e].flatMap(x => x.errores)
  if (errores.length) throw new Error(errores.join(' | '))
  return { datos: { tablas: l.tablas, ventas: v.registros, urban: u.ranking }, esperado: e.esperado, avisos: [...l.avisos, ...v.avisos] }
}
