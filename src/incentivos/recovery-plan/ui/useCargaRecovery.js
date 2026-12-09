// Estado de la carga trimestral del Recovery Plan (2 archivos + 2 opcionales).
import { useCallback, useMemo, useState } from 'react'
import { leerLibro } from '../../margen-variable/excel/leerLibro.js'
import { normalizarLayoutRecovery, normalizarVentas, normalizarUrban, normalizarEsperado } from '../motor/layouts.js'

const DEMO = Object.freeze({
  layout: 'SIMULADO Layout Carga Recovery Q1 2026.xlsx',
  ventas: 'SIMULADO Ventas Q1 2026.xlsx',
  urban: 'SIMULADO Urban Science Rank Q1 2026.xlsx',
  esperado: 'SIMULADO Resultado esperado Recovery Q1 2026.xlsx'
})
const MAX_BYTES = 40 * 1048576
const n = (x) => x.toLocaleString('es-MX')

const PROCESAR = {
  layout: (l) => { const x = normalizarLayoutRecovery(l); return { ...x, resumen: `${n(x.tablas.provision.length)} VIN con provisión · ${n(x.tablas.dealers.length)} dealers` } },
  ventas: (l) => { const x = normalizarVentas(l); return { ...x, resumen: `${n(x.registros.length)} ventas` } },
  urban: (l) => { const x = normalizarUrban(l); return { ...x, resumen: `${n(x.ranking.length)} PMA con MS y ranking` } },
  esperado: (l) => { const x = normalizarEsperado(l); return { ...x, resumen: x.esperado ? `${n(x.esperado.pagos.size)} VIN · ${n(x.esperado.casos.length)} casos plantados` : '' } }
}

export function useCargaRecovery() {
  const [archivos, setArchivos] = useState({})

  const cargar = useCallback(async (tipo, { nombre, tamano, obtenerBuffer }) => {
    setArchivos(a => ({ ...a, [tipo]: { nombre, tamano, estado: 'leyendo' } }))
    try {
      if (tamano > MAX_BYTES) throw new Error(`El archivo pesa más de ${MAX_BYTES / 1048576} MB.`)
      const datos = PROCESAR[tipo](await leerLibro(await obtenerBuffer()))
      setArchivos(a => ({ ...a, [tipo]: { nombre, tamano, estado: datos.errores.length ? 'error' : 'listo', ...datos } }))
    } catch (err) {
      setArchivos(a => ({ ...a, [tipo]: { nombre, tamano, estado: 'error', errores: [err instanceof Error ? err.message : 'No se pudo leer el archivo.'], avisos: [] } }))
    }
  }, [])

  const cargarArchivo = useCallback((tipo, file) => cargar(tipo, { nombre: file.name, tamano: file.size, obtenerBuffer: () => file.arrayBuffer() }), [cargar])
  const cargarDemo = useCallback(() => Promise.all(Object.entries(DEMO).map(([tipo, archivo]) => cargar(tipo, {
    nombre: archivo,
    tamano: 0,
    obtenerBuffer: async () => {
      const res = await fetch(`${import.meta.env.BASE_URL}demo/recovery/${encodeURIComponent(archivo)}`)
      if (!res.ok) throw new Error(`No se encontró el archivo demo ${archivo}`)
      return res.arrayBuffer()
    }
  }))), [cargar])
  const quitar = useCallback((tipo) => setArchivos(({ [tipo]: _, ...resto }) => resto), [])

  const listos = archivos.layout?.estado === 'listo' && archivos.ventas?.estado === 'listo'
  const datos = useMemo(() => (listos ? {
    tablas: archivos.layout.tablas, ventas: archivos.ventas.registros, urban: archivos.urban?.estado === 'listo' ? archivos.urban.ranking : []
  } : null), [listos, archivos])
  const esperado = archivos.esperado?.estado === 'listo' ? archivos.esperado.esperado : null
  const parametrosHoja = archivos.layout?.estado === 'listo' ? archivos.layout.tablas.parametrosHoja : null
  const modelosCatalogo = archivos.layout?.estado === 'listo' ? [...new Set(archivos.layout.tablas.modelos.map(m => m.modelo))] : null
  const leyendo = Object.values(archivos).some(a => a.estado === 'leyendo')

  return { archivos, cargarArchivo, cargarDemo, quitar, datos, esperado, parametrosHoja, modelosCatalogo, leyendo }
}
