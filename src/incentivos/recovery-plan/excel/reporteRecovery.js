// ============================================================
//  RECOVERY PLAN · Excel de resultado (formato del "Resultado
//  esperado"): RESUMEN · RAZON_SOCIAL · PAGO_DEALER · TABLA_BC ·
//  DEALER_Q · DETALLE_VIN · PARAMETROS · REGLAS.
//  Todo formulado sobre PARAMETROS (celdas con nombre): cambiar un
//  umbral, los modelos que pagan, el IVA o el tipo de cambio recalcula
//  el libro sin tocar código.
// ============================================================

import { cargarExcelJS } from '../../margen-variable/excel/leerLibro.js'
import { COLOR, FMT, tabla, rango, col, f, titulo, etiqueta } from '../../margen-variable/excel/estilos.js'
import { ESTATUS } from '../motor/calculo.js'

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
const trimestreTxt = (t) => `Q${Math.ceil(Number(t.meses[0].slice(4)) / 3)} ${t.anio}`
export const nombreArchivoRecovery = (r) => `Recovery Plan ${trimestreTxt(r.trimestre)} - Resultado.xlsx`

const PARAMS = [
  ['WS_Q_MIN', 'wsQMin', 'Boleto de entrada: WS Q >= valor', FMT.pct],
  ['MOS_Q_MIN', 'mosQMin', 'Boleto de entrada: MOS Q >= valor (alternativo a WS)', FMT.decimal],
  ['VOL_MIN', 'volMin', '% volumen total del dealer >= valor para pagar PCT_BASE', FMT.pct],
  ['VOL_ALTO', 'volAlto', '% volumen total del dealer >= valor para pagar PCT_ALTO (requiere RETAIL_ALTO)', FMT.pct],
  ['RETAIL_ALTO', 'retailAlto', '% retail del dealer >= valor para pagar PCT_ALTO', FMT.pct],
  ['PCT_BASE', 'pctBase', 'Porcentaje de pago con volumen >= VOL_MIN', FMT.pct],
  ['PCT_ALTO', 'pctAlto', 'Porcentaje de pago con VOL_ALTO y RETAIL_ALTO', FMT.pct],
  ['PCT_TOPE', 'pctTope', 'Tope de porcentaje para MODELOS_CON_TOPE y usos Flotas / Auto Demo', FMT.pct],
  ['MS_MIN', 'msMin', 'MS compradores competitivo > valor (estrictamente mayor)', FMT.pct],
  ['TEXTO_USO_FLOTA', 'textoFlota', 'Si el V.USG Text contiene este texto, el uso es Flota (tope)'],
  ['TEXTO_USO_DEMO', 'textoDemo', 'Si el V.USG Text contiene este texto, el uso es Demo (tope)'],
  ['IVA', 'iva', 'Tasa de IVA', FMT.pct],
  ['TIPO_CAMBIO_USD', 'tipoCambio', 'MXN por USD (tabla de BC)', FMT.decimal]
]
const LISTAS = [
  ['MODELOS_QUE_PAGAN', 'modelosQuePagan', 'Modelos que pagan'],
  ['MODELOS_CON_TOPE', 'modelosConTope', 'Modelos con tope'],
  ['RANKS_OK', 'ranksOk', 'Rankings válidos'],
  ['MODELOS_VOLUMEN', 'modelosVolumen', 'Modelos que cuentan para volumen']
]

function hojaParametros(wb, ws, p) {
  ;['PARAMETRO', 'VALOR', 'DESCRIPCION'].forEach((t, i) => etiqueta(ws.getCell(1, i + 1), t))
  PARAMS.forEach(([nombre, k, desc, fmt], i) => {
    const r = i + 2
    ws.getCell(r, 1).value = nombre
    const c = ws.getCell(r, 2)
    c.value = p[k]
    if (fmt) c.numFmt = fmt
    c.font = { color: { argb: 'FF1D4ED8' }, bold: true }
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLOR.ayuda } }
    ws.getCell(r, 3).value = desc
    wb.definedNames.add(`PARAMETROS!$B$${r}`, nombre)
  })
  LISTAS.forEach(([nombre, k, t], j) => {
    const c = 5 + j
    etiqueta(ws.getCell(1, c), t)
    const valores = p[k].length ? p[k] : ['']
    valores.forEach((v, i) => {
      const celda = ws.getCell(2 + i, c)
      celda.value = v
      celda.font = { color: { argb: 'FF1D4ED8' }, bold: true }
    })
    // Rango amplio para poder agregar valores sin tocar fórmulas.
    wb.definedNames.add(`PARAMETROS!$${col(c)}$2:$${col(c)}$21`, nombre)
  })
  ws.getCell(PARAMS.length + 4, 1).value = 'Azul = parámetro editable. Las demás hojas leen estos valores. MODELOS_VOLUMEN es informativo: las bases de DEALER_Q ya vienen contadas con esa lista.'
  ws.getColumn(1).width = 20
  ws.getColumn(2).width = 12
  ws.getColumn(3).width = 64
  ;[5, 6, 7, 8].forEach(c => { ws.getColumn(c).width = 22 })
}

function hojaDealerQ(ws, r, nDet) {
  const D = (c) => rango('DETALLE_VIN', c, nDet)
  const filas = r.dealers.map((d, i) => {
    const k = i + 2
    return [d.dealer, d.razonSocial, d.mouTotal, d.mouRetail, d.ventasTotal, d.ventasRetail, d.wsUnidades, d.wsObjetivo,
      d.mosMeses[0] ?? null, d.mosMeses[1] ?? null, d.mosMeses[2] ?? null, d.ms, d.rank,
      f(`IFERROR(G${k}/H${k},0)`, d.wsQ), f(`IFERROR(AVERAGE(I${k}:K${k}),0)`, d.mosQ ?? 0),
      f(`IFERROR(E${k}/C${k},0)`, d.volQ), f(`IFERROR(F${k}/D${k},0)`, d.retailQ),
      f(`OR(N${k}>=WS_Q_MIN,O${k}>=MOS_Q_MIN)`, d.boleto),
      f(`IF(AND(N${k}>=WS_Q_MIN,P${k}<VOL_MIN),AND(L${k}>MS_MIN,ISNUMBER(MATCH(M${k},RANKS_OK,0))),TRUE())`, d.condMsRank),
      f(`IF(AND(P${k}>=VOL_ALTO,Q${k}>=RETAIL_ALTO),PCT_ALTO,IF(P${k}>=VOL_MIN,PCT_BASE,0))`, d.pctBase),
      f(`SUMIFS(${D('Y')},${D('F')},A${k})`, d.pagoQ),
      f(`COUNTIFS(${D('F')},A${k},${D('Y')},">=0.01")`, d.vinsConPago),
      d.resultado, d.ventasSinProvision]
  })
  tabla(ws, [
    { titulo: 'DEALER', ancho: 22 }, { titulo: 'RAZON_SOCIAL', ancho: 30 }, { titulo: 'MOU_TOTAL_Q', fmt: FMT.entero }, { titulo: 'MOU_RETAIL_Q', fmt: FMT.entero },
    { titulo: 'VENTAS_TOTAL_Q', fmt: FMT.entero }, { titulo: 'VENTAS_RETAIL_Q', fmt: FMT.entero }, { titulo: 'WS_UNIDADES_Q', fmt: FMT.entero }, { titulo: 'WS_OBJETIVO_Q', fmt: FMT.entero },
    { titulo: 'MOS_M1', fmt: FMT.decimal }, { titulo: 'MOS_M2', fmt: FMT.decimal }, { titulo: 'MOS_M3', fmt: FMT.decimal }, { titulo: 'MS_COMP', fmt: FMT.pct }, { titulo: 'RANK_TOTAL', fmt: FMT.entero },
    { titulo: 'WS_Q', fmt: FMT.pct }, { titulo: 'MOS_Q', fmt: FMT.decimal }, { titulo: 'VOL_TOTAL_Q', fmt: FMT.pct }, { titulo: 'RETAIL_Q', fmt: FMT.pct },
    { titulo: 'BOLETO_ENTRADA' }, { titulo: 'COND_MS_RANK' }, { titulo: 'PCT_BASE', fmt: FMT.pct }, { titulo: 'PAGO_Q_SIN_IVA', fmt: FMT.dinero, ancho: 16 },
    { titulo: 'VINS_CON_PAGO', fmt: FMT.entero }, { titulo: 'RESULTADO', ancho: 46 }, { titulo: 'VENTAS_SIN_PROVISION', fmt: FMT.entero, ayuda: true }
  ], filas)
  return filas.length
}

function hojaDetalle(ws, r, nDealers) {
  const DQ = (c) => rango('DEALER_Q', c, nDealers)
  const filas = r.vins.map((v, i) => {
    const k = i + 2
    const revisar = v.estatus === ESTATUS.POR_REVISAR
    const m = v.metricas
    return [v.mes, v.periodo, v.vin, v.modelo ?? '', v.uso ?? '', v.dealer ?? '', v.razonSocial ?? '', v.provision, v.vmPagado ?? 0,
      revisar ? `POR REVISAR: ${v.motivo}` : v.motivo,
      f(`IFERROR(MATCH(F${k},${DQ('A')},0),"")`, null),
      f(`IFERROR(INDEX(${DQ('N')},K${k}),0)`, m?.wsQ ?? 0), f(`IFERROR(INDEX(${DQ('O')},K${k}),0)`, m?.mosQ ?? 0),
      f(`IFERROR(INDEX(${DQ('P')},K${k}),0)`, m?.volQ ?? 0), f(`IFERROR(INDEX(${DQ('Q')},K${k}),0)`, m?.retailQ ?? 0),
      f(`IFERROR(INDEX(${DQ('L')},K${k}),0)`, m?.ms ?? 0), f(`IFERROR(INDEX(${DQ('M')},K${k}),0)`, m?.rank ?? 0),
      f(`OR(L${k}>=WS_Q_MIN,M${k}>=MOS_Q_MIN)`, m?.boleto ?? false),
      f(`ISNUMBER(MATCH(D${k},MODELOS_QUE_PAGAN,0))`, v.modeloPaga ?? false),
      f(`IF(AND(L${k}>=WS_Q_MIN,N${k}<VOL_MIN),AND(P${k}>MS_MIN,ISNUMBER(MATCH(Q${k},RANKS_OK,0))),TRUE())`, m?.condMsRank ?? false),
      f(`IF(ISNUMBER(SEARCH(TEXTO_USO_FLOTA,E${k})),"FLEET",IF(ISNUMBER(SEARCH(TEXTO_USO_DEMO,E${k})),"DEMO","RETAIL"))`, v.clase ?? ''),
      f(`IF(AND(N${k}>=VOL_ALTO,O${k}>=RETAIL_ALTO),PCT_ALTO,IF(N${k}>=VOL_MIN,PCT_BASE,0))`, v.pctBase ?? 0),
      f(`IF(OR(ISNUMBER(MATCH(D${k},MODELOS_CON_TOPE,0)),U${k}<>"RETAIL"),MIN(V${k},PCT_TOPE),V${k})`, v.pctAplicado ?? 0),
      f(`IF(H${k}>0,I${k}/H${k},0)`, v.pctYaPagado ?? 0),
      // Un VIN "por revisar" no se paga con fórmula: no se inventa criterio.
      revisar ? 0 : f(`IF(AND(R${k},S${k},T${k}),H${k}*MAX(ROUND(W${k}-X${k},6),0),0)`, v.pago),
      v.pago,
      f(`ROUND(Y${k}-Z${k},2)`, 0),
      v.enCurtailment ? 'Sí' : ''
    ]
  })
  tabla(ws, [
    { titulo: 'MES', ancho: 6 }, { titulo: 'PERIODO', ancho: 9 }, { titulo: 'VIN', ancho: 21 }, { titulo: 'MODELO', ancho: 9 }, { titulo: 'USO', ancho: 20 },
    { titulo: 'DEALER', ancho: 20 }, { titulo: 'RAZON_SOCIAL', ancho: 28 }, { titulo: 'PROVISION', fmt: FMT.dinero }, { titulo: 'VM_PAGADO', fmt: FMT.dinero },
    { titulo: 'NOTA (condición / motivo)', ancho: 58 }, { titulo: 'FILA_DEALER', ancho: 8 }, { titulo: 'WS_Q', fmt: FMT.pct }, { titulo: 'MOS_Q', fmt: FMT.decimal },
    { titulo: 'VOL_TOTAL_Q', fmt: FMT.pct }, { titulo: 'RETAIL_Q', fmt: FMT.pct }, { titulo: 'MS_COMP', fmt: FMT.pct }, { titulo: 'RANK_TOTAL', fmt: FMT.entero },
    { titulo: 'BOLETO_ENTRADA' }, { titulo: 'MODELO_PAGA' }, { titulo: 'COND_MS_RANK' }, { titulo: 'CLASE_USO' }, { titulo: 'PCT_BASE', fmt: FMT.pct },
    { titulo: 'PCT_APLICADO', fmt: FMT.pct }, { titulo: 'PCT_YA_PAGADO', fmt: FMT.pct }, { titulo: 'PAGO_RECOVERY_SIN_IVA', fmt: FMT.dinero, ancho: 16 },
    { titulo: 'PAGO_PLATAFORMA', fmt: FMT.dinero, ayuda: true }, { titulo: 'DIFERENCIA', fmt: FMT.dinero, ayuda: true }, { titulo: 'EN_CURTAILMENT', ayuda: true }
  ], filas)
  return filas.length
}

/** SUMIFS de una familia (K3 = K3 SD + K3 HB) con un criterio extra. */
const sumaFamilia = (modelos, nDet, colCrit, celdaCrit, colSuma = 'Y') => modelos.map(m =>
  `SUMIFS(${rango('DETALLE_VIN', colSuma, nDet)},${rango('DETALLE_VIN', colCrit, nDet)},${celdaCrit},${rango('DETALLE_VIN', 'D', nDet)},"${m}")`).join('+')

function filaTotal(ws, fila, desde, hasta, nFilas, etiquetaCol = 1) {
  const row = ws.getRow(fila)
  row.getCell(etiquetaCol).value = 'TOTAL'
  for (let c = desde; c <= hasta; c += 1) {
    row.getCell(c).value = f(`SUM(${col(c)}2:${col(c)}${Math.max(2, nFilas + 1)})`)
    row.getCell(c).numFmt = FMT.dinero
  }
  row.font = { bold: true }
}

function hojaPagoDealer(ws, r, nDet, modelosPorFamilia) {
  const fams = r.resumen.familias
  const nf = fams.length
  const filas = r.resumen.porDealer.map((d, i) => {
    const k = i + 2
    return [d.razonSocial, d.dealer, ...fams.map(fm => f(sumaFamilia(modelosPorFamilia[fm], nDet, 'F', `$B${k}`), d.porFamilia[fm])),
      f(`SUM(C${k}:${col(2 + nf)}${k})`, d.total), f(`${col(3 + nf)}${k}*IVA`), f(`${col(3 + nf)}${k}+${col(4 + nf)}${k}`),
      f(`COUNTIFS(${rango('DETALLE_VIN', 'F', nDet)},B${k},${rango('DETALLE_VIN', 'Y', nDet)},">=0.01")`, d.vinsConPago)]
  })
  tabla(ws, [{ titulo: 'RAZON_SOCIAL', ancho: 30 }, { titulo: 'DEALER', ancho: 22 }, ...fams.map(t => ({ titulo: t, fmt: FMT.dinero, ancho: 14 })),
    { titulo: 'MONTO_TOTAL_SIN_IVA', fmt: FMT.dinero, ancho: 17 }, { titulo: 'IVA', fmt: FMT.dinero, ancho: 14 }, { titulo: 'MONTO_TOTAL_CON_IVA', fmt: FMT.dinero, ancho: 17 }, { titulo: 'VINS_CON_PAGO', fmt: FMT.entero }], filas)
  filaTotal(ws, filas.length + 2, 3, 5 + nf, filas.length, 2)
  return filas.length
}

function hojaRazonSocial(ws, r, nDet, modelosPorFamilia) {
  const fams = r.resumen.familias
  const nf = fams.length
  const filas = r.resumen.porRazonSocial.map((x, i) => {
    const k = i + 2
    return [x.razonSocial, ...fams.map(fm => f(sumaFamilia(modelosPorFamilia[fm], nDet, 'G', `$A${k}`), x.porFamilia[fm])),
      f(`SUM(B${k}:${col(1 + nf)}${k})`, x.total), f(`${col(2 + nf)}${k}*IVA`), f(`${col(2 + nf)}${k}+${col(3 + nf)}${k}`),
      f(`COUNTIFS(${rango('DETALLE_VIN', 'G', nDet)},A${k},${rango('DETALLE_VIN', 'Y', nDet)},">=0.01")`, x.vinsConPago)]
  })
  tabla(ws, [{ titulo: 'RAZON_SOCIAL', ancho: 32 }, ...fams.map(t => ({ titulo: t, fmt: FMT.dinero, ancho: 14 })),
    { titulo: 'MONTO_TOTAL_SIN_IVA', fmt: FMT.dinero, ancho: 17 }, { titulo: 'IVA', fmt: FMT.dinero, ancho: 14 }, { titulo: 'MONTO_TOTAL_CON_IVA', fmt: FMT.dinero, ancho: 17 }, { titulo: 'VINS_CON_PAGO', fmt: FMT.entero }], filas)
  filaTotal(ws, filas.length + 2, 2, 4 + nf, filas.length)
  return { filas: filas.length, colTotal: col(2 + nf) }
}

function hojaBC(ws, r) {
  const fams = r.resumen.familias
  const nf = fams.length
  const filas = r.resumen.porDealer.map((_, i) => {
    const k = i + 2
    const mxn = fams.map((__, j) => f(`PAGO_DEALER!${col(3 + j)}${k}`))
    const usd = [...fams.map((__, j) => f(`${col(2 + j)}${k}/TIPO_CAMBIO_USD`)), f(`${col(2 + nf)}${k}/TIPO_CAMBIO_USD`)]
    return [f(`PAGO_DEALER!B${k}`), ...mxn, f(`SUM(B${k}:${col(1 + nf)}${k})`), ...usd]
  })
  tabla(ws, [{ titulo: 'DEALER', ancho: 22 }, ...fams.map(t => ({ titulo: `${t} (MXN)`, fmt: FMT.dinero, ancho: 14 })), { titulo: 'TOTAL (MXN)', fmt: FMT.dinero, ancho: 15 },
    ...fams.map(t => ({ titulo: `${t} (USD)`, fmt: FMT.dinero, ancho: 13 })), { titulo: 'TOTAL (USD)', fmt: FMT.dinero, ancho: 14 }], filas)
  filaTotal(ws, filas.length + 2, 2, 3 + 2 * nf, filas.length)
}

function hojaResumen(ws, r, nDet, nDealers, rs, modelosPorFamilia) {
  const D = (c) => rango('DETALLE_VIN', c, nDet)
  titulo(ws, `Recovery Plan ${trimestreTxt(r.trimestre)}`, 'Pago = Provisión × máx(% aplicado − VM pagado / Provisión, 0). Datos y fórmulas trazables al VIN en DETALLE_VIN.')
  const kpis = [
    ['VIN con provisión en el Q', f(`COUNTA(${D('C')})`, r.resumen.vinsProvision), FMT.entero],
    ['VIN con pago Recovery', f(`COUNTIF(${D('Y')},">=0.01")`, r.resumen.vinsPago), FMT.entero],
    ['Dealers con pago', f(`COUNTIF(${rango('DEALER_Q', 'U', nDealers)},">=0.01")`, r.resumen.dealersPago), FMT.entero],
    ['Pago Recovery sin IVA (MXN)', f(`SUM(${D('Y')})`, r.resumen.monto), FMT.dinero],
    ['IVA', f('C8*IVA', r.resumen.iva), FMT.dinero],
    ['Pago Recovery con IVA (MXN)', f('C8+C9', r.resumen.montoConIva), FMT.dinero],
    ['Pago Recovery sin IVA (USD)', f('C8/TIPO_CAMBIO_USD', r.resumen.montoUsd), FMT.dinero],
    ['Control: suma por razón social = total VIN', f(`ROUND(RAZON_SOCIAL!${rs.colTotal}${rs.filas + 2}-C8,2)`, 0), FMT.dinero],
    ['Control: suma por dealer = total VIN', f(`ROUND(SUM(${rango('DEALER_Q', 'U', nDealers)})-C8,2)`, 0), FMT.dinero],
    ['Control: diferencia Excel vs plataforma', f(`ROUND(SUM(${D('AA')}),2)`, 0), FMT.dinero]
  ]
  kpis.forEach(([k, v, fmt], i) => { ws.getCell(5 + i, 2).value = k; ws.getCell(5 + i, 3).value = v; ws.getCell(5 + i, 3).numFmt = fmt })
  ws.getCell('C8').font = { bold: true, color: { argb: COLOR.rojo }, size: 12 }

  const tablaRes = (fila, tituloTxt, filas) => {
    etiqueta(ws.getCell(fila, 2), tituloTxt)
    ;['VIN con provisión', 'Provisión total (MXN)', 'VM ya pagado (MXN)', 'VIN con pago', 'Pago sin IVA (MXN)'].forEach((t, i) => etiqueta(ws.getCell(fila + 1, 3 + i), t))
    filas.forEach(([nombre, crit], i) => {
      const k = fila + 2 + i
      ws.getCell(k, 2).value = nombre
      const fmls = [`COUNTIFS(${crit})`, `SUMIFS(${D('H')},${crit})`, `SUMIFS(${D('I')},${crit})`, `COUNTIFS(${crit},${D('Y')},">=0.01")`, `SUMIFS(${D('Y')},${crit})`]
      fmls.forEach((fx, j) => {
        const c = ws.getCell(k, 3 + j)
        c.value = f(fx)
        c.numFmt = j === 0 || j === 3 ? FMT.entero : FMT.dinero
      })
    })
    return fila + 3 + filas.length
  }
  // Por modelo: COUNTIFS/SUMIFS no aceptan OR, así que una familia (K3 = K3 SD + K3 HB) suma una fórmula por modelo.
  let fila = 17
  etiqueta(ws.getCell(fila, 2), 'Por modelo')
  ;['VIN con provisión', 'Provisión total (MXN)', 'VM ya pagado (MXN)', 'VIN con pago', 'Pago sin IVA (MXN)'].forEach((t, i) => etiqueta(ws.getCell(fila + 1, 3 + i), t))
  r.resumen.familias.forEach((fm, i) => {
    const k = fila + 2 + i
    ws.getCell(k, 2).value = fm
    const ms = modelosPorFamilia[fm]
    const fmls = [
      ms.map(m => `COUNTIFS(${D('D')},"${m}")`).join('+'),
      ms.map(m => `SUMIFS(${D('H')},${D('D')},"${m}")`).join('+'),
      ms.map(m => `SUMIFS(${D('I')},${D('D')},"${m}")`).join('+'),
      ms.map(m => `COUNTIFS(${D('D')},"${m}",${D('Y')},">=0.01")`).join('+'),
      ms.map(m => `SUMIFS(${D('Y')},${D('D')},"${m}")`).join('+')
    ]
    fmls.forEach((fx, j) => { const c = ws.getCell(k, 3 + j); c.value = f(fx); c.numFmt = j === 0 || j === 3 ? FMT.entero : FMT.dinero })
  })
  fila = fila + 3 + r.resumen.familias.length
  fila = tablaRes(fila, 'Por mes de Retail Date', r.resumen.porMes.map(m => [m.nombre, `${D('A')},${m.clave}`]))
  etiqueta(ws.getCell(fila, 2), 'Por clase de uso (solo VIN con pago)')
  ;['VIN con pago', 'Pago sin IVA (MXN)'].forEach((t, i) => etiqueta(ws.getCell(fila + 1, 3 + i), t))
  ;['RETAIL', 'FLEET', 'DEMO'].forEach((cl, i) => {
    const k = fila + 2 + i
    ws.getCell(k, 2).value = cl
    ws.getCell(k, 3).value = f(`COUNTIFS(${D('U')},"${cl}",${D('Y')},">=0.01")`)
    ws.getCell(k, 4).value = f(`SUMIFS(${D('Y')},${D('U')},"${cl}")`)
    ws.getCell(k, 4).numFmt = FMT.dinero
  })
  ws.getColumn(2).width = 42
  ;[3, 4, 5, 6, 7].forEach(c => { ws.getColumn(c).width = 18 })
}

function hojaReglas(ws, r) {
  const p = r.parametros
  const t = (x) => `${(x * 100).toFixed(0)} %`
  const lineas = [
    ['RECOVERY PLAN · REGLAS DE CÁLCULO (motor de la plataforma)'],
    ['1. Universo', 'Cada renglón de LY_PROVISION_VIN es un VIN. Dealer = Sold Dealer Name(SSI) de ventas; modelo = CAT_MODELOS; uso = V.USG Text.'],
    ['2. Volumen', `Modelos que cuentan: ${p.modelosVolumen.join(', ')}. Ventas totales (cualquier uso) / MOU total (Retail+Demo+Fleet); retail = solo "${p.usoRetail}". MOU 0 → 0 %.`],
    ['3. WS / MOS', 'WS Q = suma de unidades (WHS retail + fleet + crédito TP) / suma de objetivos de los 3 meses. MOS Q = promedio simple.'],
    ['4. Boleto', `WS Q >= ${t(p.wsQMin)} o MOS Q >= ${p.mosQMin}. Sin tolerancia.`],
    ['5. Modelo', `Pagan: ${p.modelosQuePagan.join(', ')}. Los demás se evalúan con pago $0.`],
    ['6. MS / ranking', `Solo si WS Q >= ${t(p.wsQMin)} y volumen < ${t(p.volMin)}: MS > ${t(p.msMin)} y ranking ${p.ranksOk.join(' o ')}.`],
    ['7. Porcentaje', `${t(p.pctAlto)} si volumen >= ${t(p.volAlto)} y retail >= ${t(p.retailAlto)}; ${t(p.pctBase)} si volumen >= ${t(p.volMin)}; 0 % en otro caso.`],
    ['8. Tope', `Máximo ${t(p.pctTope)} para ${p.modelosConTope.join(', ')} y usos que contienen "${p.textoFlota}" o "${p.textoDemo}".`],
    ['9. Pago', 'Provisión × máx(% aplicado − VM pagado / Provisión, 0); la diferencia de % se redondea a 6 decimales. Nunca negativo.'],
    ['10. Curtailment', 'La lista se carga y se consulta por VIN, pero no interviene en el pago.'],
    ['11. Por revisar', 'VIN sin venta, sin VM pagado, sin clave de modelo o con provisión en 0: no se pagan y se marcan "POR REVISAR".']
  ]
  lineas.forEach((l, i) => { ws.getCell(i + 1, 1).value = l[0]; if (l[1]) ws.getCell(i + 1, 2).value = l[1] })
  ws.getCell('A1').font = { bold: true, size: 13 }
  ws.getColumn(1).width = 18
  ws.getColumn(2).width = 130
}

/** Excel formulado del Recovery Plan. */
export async function generarExcelRecovery({ resultado }, opciones = {}) {
  const ExcelJS = opciones.ExcelJS ?? await cargarExcelJS()
  const wb = new ExcelJS.Workbook()
  wb.creator = 'Axon · Centro de Incentivos KIA'
  wb.calcProperties.fullCalcOnLoad = true
  const nombres = ['RESUMEN', 'RAZON_SOCIAL', 'PAGO_DEALER', 'TABLA_BC', 'DEALER_Q', 'DETALLE_VIN', 'PARAMETROS', 'REGLAS']
  const hojas = Object.fromEntries(nombres.map((n, i) => [n, wb.addWorksheet(n, { properties: { tabColor: { argb: i < 4 ? COLOR.rojo : i < 6 ? COLOR.negro : COLOR.gris } } })]))
  const modelosPorFamilia = Object.fromEntries(resultado.resumen.familias.map(fm => [fm, [...new Set(resultado.vins.filter(v => v.familia === fm).map(v => v.modelo))].sort()]))
  hojaParametros(wb, hojas.PARAMETROS, resultado.parametros)
  const nDealers = resultado.dealers.length
  const nDet = hojaDetalle(hojas.DETALLE_VIN, resultado, nDealers)
  hojaDealerQ(hojas.DEALER_Q, resultado, nDet)
  hojaPagoDealer(hojas.PAGO_DEALER, resultado, nDet, modelosPorFamilia)
  const rs = hojaRazonSocial(hojas.RAZON_SOCIAL, resultado, nDet, modelosPorFamilia)
  hojaBC(hojas.TABLA_BC, resultado)
  hojaResumen(hojas.RESUMEN, resultado, nDet, nDealers, rs, modelosPorFamilia)
  hojaReglas(hojas.REGLAS, resultado)
  return wb.xlsx.writeBuffer()
}
