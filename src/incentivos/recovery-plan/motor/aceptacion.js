// Prueba de aceptación contra el "Resultado esperado": pago VIN por VIN
// (tolerancia $0.01), totales de la hoja RESUMEN y casos plantados.

const TOL = 0.01

/**
 * @param {object} resultado  salida de calcularRecovery
 * @param {{ pagos: Map<string, number>, resumen: object, casos: object[] }} esperado
 * @param {Set<string>} vinsVendidos  VIN del archivo de ventas (para casos "vendido sin provisión")
 */
export function evaluarAceptacion(resultado, esperado, vinsVendidos) {
  const porVin = new Map(resultado.vins.map(v => [v.vin, v]))
  const difVin = []
  for (const [vin, pago] of esperado.pagos) {
    const v = porVin.get(vin)
    if (!v) difVin.push({ vin, esperado: pago, plataforma: null })
    else if (Math.abs(v.pago - pago) > TOL) difVin.push({ vin, esperado: pago, plataforma: v.pago, motivo: v.motivo })
  }
  const extra = resultado.vins.filter(v => !esperado.pagos.has(v.vin)).map(v => v.vin)

  const r = resultado.resumen
  const e = esperado.resumen
  const totales = [
    { label: 'VIN con provisión', esperado: e.vinsProvision, plataforma: r.vinsProvision, ok: e.vinsProvision === r.vinsProvision },
    { label: 'VIN con pago', esperado: e.vinsPago, plataforma: r.vinsPago, ok: e.vinsPago === r.vinsPago },
    { label: 'Dealers con pago', esperado: e.dealersPago, plataforma: r.dealersPago, ok: e.dealersPago === r.dealersPago },
    { label: 'Pago sin IVA', esperado: e.monto, plataforma: r.monto, ok: Math.abs(e.monto - r.monto) <= TOL, dinero: true }
  ]

  const porDealer = new Map(resultado.dealers.map(d => [d.dealer, d]))
  const casos = esperado.casos.map(c => {
    if (c.nivel.toLowerCase() === 'dealer') {
      const d = porDealer.get(c.dealer)
      const pago = d?.pagoQ ?? null
      const tol = TOL * Math.max(1, d?.vinsProvision ?? 1)
      return { ...c, plataforma: pago, ok: pago !== null && Math.abs(pago - c.pago) <= tol }
    }
    const v = porVin.get(c.vin)
    if (!v) {
      // VIN vendido sin provisión: debe existir en ventas, contar para volumen y no pagar.
      const vendido = vinsVendidos?.has(c.vin) ?? false
      return { ...c, plataforma: 0, ok: vendido && c.pago === 0, detalle: vendido ? 'Vendido sin provisión: cuenta para volumen, sin pago' : 'VIN no encontrado' }
    }
    return { ...c, plataforma: v.pago, ok: Math.abs(v.pago - c.pago) <= TOL, detalle: v.motivo }
  })

  return {
    vins: { total: esperado.pagos.size, coinciden: esperado.pagos.size - difVin.length, diferencias: difVin, extra },
    totales,
    casos,
    casosOk: casos.filter(c => c.ok).length,
    ok: !difVin.length && !extra.length && totales.every(t => t.ok) && casos.every(c => c.ok)
  }
}
