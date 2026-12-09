import { useMemo, useState } from 'react'
import { Card, SectionTitle, Pill } from '../../margen-variable/ui/base.jsx'
import { Indicador, Buscador, Cumple } from '../../margen-variable/ui/componentes.jsx'
import { pesos2, entero, pct } from '../../margen-variable/ui/formato.js'

const FILTROS = [['todos', 'Todos'], ['paga', 'Pagan'], ['boleto', 'Sin boleto'], ['volumen', 'Volumen < base'], ['ms', 'No cumple MS']]

export default function PasoDealers({ resultado, parametros: p, irA }) {
  const [filtro, setFiltro] = useState('todos')
  const [q, setQ] = useState('')
  const filas = useMemo(() => {
    if (!resultado) return []
    const t = q.trim().toLowerCase()
    const pasa = {
      todos: () => true, paga: (d) => d.pagoQ >= 0.01, boleto: (d) => !d.boleto,
      volumen: (d) => d.boleto && d.pctBase === 0, ms: (d) => !d.condMsRank
    }[filtro]
    return resultado.dealers.filter(d => d.vinsProvision > 0 || d.ventasTotal > 0).filter(pasa)
      .filter(d => !t || d.dealer.toLowerCase().includes(t) || d.razonSocial.toLowerCase().includes(t))
      .sort((a, b) => b.pagoQ - a.pagoQ || a.dealer.localeCompare(b.dealer))
  }, [resultado, filtro, q])
  if (!resultado) return <Card className="p-10 text-center text-sm text-kia-gray">Carga los archivos del trimestre para ver el desempeño por dealer. <button onClick={() => irA(2)} className="font-semibold text-kia-red">Ir a carga</button></Card>
  const ds = resultado.dealers
  const alto = ds.filter(d => d.pctBase >= p.pctAlto).length

  return (
    <div className="space-y-6">
      <SectionTitle kicker="Etapa 2 · Paso 1" title="Desempeño por dealer en el trimestre"
        desc={`Volumen y retail con ${p.modelosVolumen.join(', ')} (cualquier uso, por Sold Dealer, tengan o no provisión) contra el MOU del trimestre. WS Q = suma de unidades ÷ suma de objetivos; MOS Q = promedio de los 3 meses.`} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4"><Indicador label="Dealers con pago" valor={`${resultado.resumen.dealersPago} / ${ds.length}`} tono="green" /></Card>
        <Card className="p-4"><Indicador label={`Califican a ${pct(p.pctAlto, 0)}`} valor={alto} /></Card>
        <Card className="p-4"><Indicador label="Sin boleto de entrada" valor={ds.filter(d => !d.boleto).length} tono="red" /></Card>
        <Card className="p-4"><Indicador label="Volumen < base" valor={ds.filter(d => d.boleto && d.pctBase === 0).length} sub="porcentaje 0" /></Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-kia-line">
          <div className="flex gap-1" role="tablist" aria-label="Filtrar dealers">
            {FILTROS.map(([id, label]) => (
              <button key={id} role="tab" aria-selected={filtro === id} onClick={() => setFiltro(id)}
                className={`rounded px-3 py-1.5 text-xs font-semibold transition-colors ${filtro === id ? 'bg-kia-black text-white' : 'text-kia-gray hover:bg-slate-100'}`}>{label}</button>
            ))}
          </div>
          <Buscador valor={q} onChange={setQ} placeholder="Dealer o razón social" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-[11px] uppercase tracking-wider text-kia-gray bg-slate-50 border-b border-kia-line">
              <th className="py-2.5 pl-4 pr-2 font-semibold">Dealer</th>
              <th className="py-2.5 px-2 font-semibold text-right whitespace-nowrap">Ventas / MOU</th>
              <th className="py-2.5 px-2 font-semibold text-right">Volumen</th>
              <th className="py-2.5 px-2 font-semibold text-right">Retail</th>
              <th className="py-2.5 px-2 font-semibold text-right">WS Q</th>
              <th className="py-2.5 px-2 font-semibold text-right">MOS Q</th>
              <th className="py-2.5 px-2 font-semibold text-center">Boleto</th>
              <th className="py-2.5 px-2 font-semibold text-right whitespace-nowrap">MS · rank</th>
              <th className="py-2.5 px-2 font-semibold text-right">%</th>
              <th className="py-2.5 px-2 font-semibold text-right">Pago Q</th>
              <th className="py-2.5 pl-2 pr-4 font-semibold">Resultado</th>
            </tr></thead>
            <tbody>
              {filas.map(d => (
                <tr key={d.dealer} className="border-b border-kia-line/60 last:border-0 align-top">
                  <td className="py-2.5 pl-4 pr-2"><div className="font-semibold">{d.dealer}</div><div className="text-[11px] text-kia-gray">{d.razonSocial} · {d.dsm}</div></td>
                  <td className="py-2.5 px-2 text-right tabular text-xs">{entero(d.ventasTotal)} / {entero(d.mouTotal)}<div className="text-[11px] text-kia-gray">retail {entero(d.ventasRetail)} / {entero(d.mouRetail)}</div></td>
                  <td className="py-2.5 px-2 text-right"><Cumple ok={d.volQ >= p.volMin - 1e-9}>{pct(d.volQ)}</Cumple></td>
                  <td className="py-2.5 px-2 text-right"><Cumple ok={d.retailQ >= p.retailAlto - 1e-9}>{pct(d.retailQ)}</Cumple></td>
                  <td className="py-2.5 px-2 text-right"><Cumple ok={d.wsQ >= p.wsQMin - 1e-9}>{pct(d.wsQ)}</Cumple></td>
                  <td className="py-2.5 px-2 text-right"><Cumple ok={d.mosQ !== null && d.mosQ >= p.mosQMin - 1e-9}>{d.mosQ === null ? '—' : d.mosQ.toFixed(2)}</Cumple></td>
                  <td className="py-2.5 px-2 text-center"><Pill tone={d.boleto ? 'green' : 'red'}>{d.boleto ? 'Sí' : 'No'}</Pill></td>
                  <td className="py-2.5 px-2 text-right tabular text-xs">{d.ms === null ? '—' : pct(d.ms)} · {d.rank ?? '—'}{d.exigeMs && <div><Pill tone={d.condMsRank ? 'green' : 'red'}>{d.condMsRank ? 'Cumple MS' : 'No cumple MS'}</Pill></div>}</td>
                  <td className="py-2.5 px-2 text-right tabular font-semibold">{pct(d.pctBase, 0)}</td>
                  <td className="py-2.5 px-2 text-right tabular font-semibold">{pesos2(d.pagoQ)}<div className="text-[11px] text-kia-gray font-normal">{d.vinsConPago} VIN</div></td>
                  <td className="py-2.5 pl-2 pr-4 text-xs text-kia-gray max-w-[260px]">{d.resultado}{d.ventasSinProvision > 0 && <div className="text-[11px]">{d.ventasSinProvision} ventas sin provisión</div>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
