import { useMemo, useState } from 'react'
import { Card, SectionTitle, Pill } from '../../margen-variable/ui/base.jsx'
import { Buscador, usePaginacion, Paginador } from '../../margen-variable/ui/componentes.jsx'
import { pesos2, entero, pct } from '../../margen-variable/ui/formato.js'
import { ESTATUS, CLASE } from '../motor/calculo.js'

const ESTATUS_UI = {
  [ESTATUS.PAGA]: ['green', 'Paga'],
  [ESTATUS.CERO]: ['gray', 'Sin pago'],
  [ESTATUS.POR_REVISAR]: ['red', 'Por revisar']
}
const CLASE_UI = { [CLASE.RETAIL]: 'Retail', [CLASE.FLEET]: 'Flotas', [CLASE.DEMO]: 'Auto Demo' }
const TODOS = ''

function Selector({ label, valor, onChange, opciones }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-kia-gray">{label}</span>
      <select value={valor} onChange={e => onChange(e.target.value)}
        className="rounded border border-kia-line bg-white px-2.5 py-1.5 text-sm outline-none focus:border-kia-black focus:ring-2 focus:ring-kia-black/10">
        <option value={TODOS}>Todos</option>
        {opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  )
}

/** Opciones de un filtro calculadas con los demás filtros aplicados (filtros en cascada). */
const opcionesDe = (vins, campo, etiqueta = (x) => x) =>
  [...new Set(vins.map(v => v[campo]).filter(x => x !== null && x !== undefined && x !== ''))].sort().map(x => [String(x), etiqueta(x)])

export default function PasoVins({ resultado, irA }) {
  const [filtros, setFiltros] = useState({ estatus: TODOS, dealer: TODOS, familia: TODOS, clase: TODOS, mes: TODOS })
  const [q, setQ] = useState('')
  const [abierto, setAbierto] = useState(null)
  const vins = resultado?.vins ?? []

  const aplica = (v, omitir) => Object.entries(filtros).every(([k, val]) => k === omitir || val === TODOS || String(v[k]) === val)
  const filas = useMemo(() => {
    const t = q.trim().toUpperCase()
    return vins.filter(v => aplica(v)).filter(v => !t || v.vin.includes(t) || (v.modelo ?? '').includes(t) || (v.dealer ?? "").toUpperCase().includes(t))
      .sort((a, b) => b.pago - a.pago || a.vin.localeCompare(b.vin))
  }, [vins, filtros, q]) // eslint-disable-line react-hooks/exhaustive-deps
  const pag = usePaginacion(filas, 40)
  const total = filas.reduce((s, v) => s + v.pago, 0)

  if (!resultado) return <Card className="p-10 text-center text-sm text-kia-gray">Carga los archivos del trimestre para ver el detalle por VIN. <button onClick={() => irA(2)} className="font-semibold text-kia-red">Ir a carga</button></Card>

  const set = (k) => (val) => { setFiltros(f => ({ ...f, [k]: val })); pag.setPagina(0) }
  const conteo = (e) => vins.filter(v => aplica(v, 'estatus') && v.estatus === e).length

  return (
    <div className="space-y-6">
      <SectionTitle kicker="Etapa 2 · Paso 2" title="Detalle por VIN"
        desc="Cada VIN con provisión: métricas de su dealer, porcentaje base, tope, lo que ya pagó Margen Variable y la diferencia. Si no paga, dice qué condición falla." />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3" role="tablist" aria-label="Filtrar por estatus">
        {Object.entries(ESTATUS_UI).map(([e, [tono, label]]) => {
          const activo = filtros.estatus === e
          return (
            <button key={e} role="tab" aria-selected={activo} onClick={() => set('estatus')(activo ? TODOS : e)}
              className={`text-left rounded-md border px-4 py-3 transition-colors ${activo ? 'border-kia-black bg-white shadow-sm' : 'border-kia-line bg-white/60 hover:bg-white'}`}>
              <div className="flex items-center justify-between"><span className="text-xs font-semibold text-kia-gray">{label}</span><Pill tone={tono}>{entero(conteo(e))} VIN</Pill></div>
            </button>
          )
        })}
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-end gap-3 px-4 py-3 border-b border-kia-line bg-slate-50/70">
          <Selector label="Dealer" valor={filtros.dealer} onChange={set('dealer')} opciones={opcionesDe(vins.filter(v => aplica(v, 'dealer')), 'dealer')} />
          <Selector label="Modelo" valor={filtros.familia} onChange={set('familia')} opciones={opcionesDe(vins.filter(v => aplica(v, 'familia')), 'familia')} />
          <Selector label="Uso" valor={filtros.clase} onChange={set('clase')} opciones={opcionesDe(vins.filter(v => aplica(v, 'clase')), 'clase', c => CLASE_UI[c] ?? c)} />
          <Selector label="Mes" valor={filtros.mes} onChange={set('mes')} opciones={opcionesDe(vins.filter(v => aplica(v, 'mes')), 'mes', m => resultado.resumen.porMes.find(x => x.clave === m)?.nombre ?? m)} />
          <div className="ml-auto"><Buscador valor={q} onChange={(t) => { setQ(t); pag.setPagina(0) }} placeholder="VIN, modelo o dealer" /></div>
        </div>
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-kia-line text-xs text-kia-gray">
          <span>{entero(filas.length)} VIN · {entero(filas.filter(v => v.estatus === ESTATUS.PAGA).length)} con pago</span>
          <span>Total filtrado <b className="text-kia-black tabular">{pesos2(total)}</b></span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-[11px] uppercase tracking-wider text-kia-gray border-b border-kia-line">
              <th className="py-2.5 pl-4 pr-2 font-semibold">VIN</th>
              <th className="py-2.5 px-2 font-semibold">Dealer</th>
              <th className="py-2.5 px-2 font-semibold text-right">Provisión</th>
              <th className="py-2.5 px-2 font-semibold text-right">VM pagado</th>
              <th className="py-2.5 px-2 font-semibold text-right">% base</th>
              <th className="py-2.5 px-2 font-semibold text-right">% aplicado</th>
              <th className="py-2.5 px-2 font-semibold text-right">% ya pagado</th>
              <th className="py-2.5 px-2 font-semibold text-right">Pago</th>
              <th className="py-2.5 pl-2 pr-4 font-semibold">Estatus</th>
            </tr></thead>
            <tbody>
              {pag.visibles.map(v => {
                const [tono, label] = ESTATUS_UI[v.estatus]
                const ver = abierto === v.vin
                return [
                  <tr key={v.vin} onClick={() => setAbierto(ver ? null : v.vin)} className={`border-b border-kia-line/60 cursor-pointer align-top transition-colors ${ver ? 'bg-slate-50' : 'hover:bg-slate-50/60'}`}>
                    <td className="py-2 pl-4 pr-2"><div className="font-mono text-xs">{v.vin}</div><div className="text-[11px] text-kia-gray">{v.modelo ?? '—'} · {CLASE_UI[v.clase] ?? v.uso ?? '—'}{v.enCurtailment && ' · curtailment'}</div></td>
                    <td className="py-2 px-2 text-xs">{v.dealer ?? "—"}</td>
                    <td className="py-2 px-2 text-right tabular text-xs">{pesos2(v.provision)}</td>
                    <td className="py-2 px-2 text-right tabular text-xs">{v.vmPagado === undefined || v.vmPagado === null ? '—' : pesos2(v.vmPagado)}</td>
                    <td className="py-2 px-2 text-right tabular text-xs">{v.pctBase === undefined ? '—' : pct(v.pctBase, 0)}</td>
                    <td className="py-2 px-2 text-right tabular text-xs">{v.pctAplicado === undefined ? '—' : pct(v.pctAplicado, 0)}{v.conTope && v.pctBase > v.pctAplicado && <div className="text-[10px] text-amber-700">con tope</div>}</td>
                    <td className="py-2 px-2 text-right tabular text-xs">{v.pctYaPagado === undefined ? '—' : pct(v.pctYaPagado, 1)}</td>
                    <td className="py-2 px-2 text-right tabular font-semibold">{pesos2(v.pago)}</td>
                    <td className="py-2 pl-2 pr-4"><Pill tone={tono}>{label}</Pill></td>
                  </tr>,
                  ver && (
                    <tr key={`${v.vin}-det`} className="border-b border-kia-line/60 bg-slate-50">
                      <td colSpan={9} className="px-4 pb-3 pt-1">
                        <div className="rounded-md border border-kia-line bg-white px-4 py-3 text-xs space-y-1.5">
                          <div><span className="text-kia-gray">Por qué:</span> <b>{v.motivo}</b></div>
                          {v.metricas && (
                            <div className="flex flex-wrap gap-x-5 gap-y-1 text-kia-gray">
                              <span>WS Q <b className="text-kia-black">{pct(v.metricas.wsQ)}</b></span>
                              <span>MOS Q <b className="text-kia-black">{v.metricas.mosQ === null ? '—' : v.metricas.mosQ.toFixed(2)}</b></span>
                              <span>Boleto <b className="text-kia-black">{v.metricas.boleto ? 'Sí' : 'No'}</b></span>
                              <span>Volumen <b className="text-kia-black">{pct(v.metricas.volQ)}</b></span>
                              <span>Retail <b className="text-kia-black">{pct(v.metricas.retailQ)}</b></span>
                              <span>MS <b className="text-kia-black">{pct(v.metricas.ms)}</b> · rank <b className="text-kia-black">{v.metricas.rank ?? '—'}</b></span>
                              <span>Modelo paga <b className="text-kia-black">{v.modeloPaga === undefined ? '—' : v.modeloPaga ? 'Sí' : 'No'}</b></span>
                            </div>
                          )}
                          <div className="text-kia-gray">Venta {v.periodo ?? '—'} · uso {v.uso ?? '—'} · {v.razonSocial ?? "sin dealer"}</div>
                        </div>
                      </td>
                    </tr>
                  )
                ]
              })}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-3 border-t border-kia-line"><Paginador p={pag} n={filas.length} /></div>
      </Card>
    </div>
  )
}
