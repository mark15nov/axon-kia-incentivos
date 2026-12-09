import { useState } from 'react'
import { Card, SectionTitle, Pill, Button } from '../../margen-variable/ui/base.jsx'
import { Indicador, descargar } from '../../margen-variable/ui/componentes.jsx'
import { pesos2, entero, pct } from '../../margen-variable/ui/formato.js'
import { Icon } from '../../../components/icons.jsx'
import { generarExcelRecovery, nombreArchivoRecovery } from '../excel/reporteRecovery.js'

const CLASE_UI = { RETAIL: 'Retail', FLEET: 'Flotas', DEMO: 'Auto Demo' }
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 })

function Agrupado({ titulo, filas, etiqueta, total }) {
  return (
    <Card className="overflow-hidden">
      <div className="px-4 py-3 border-b border-kia-line bg-slate-50/70"><h3 className="font-semibold text-sm">{titulo}</h3></div>
      <table className="w-full text-sm">
        <thead><tr className="text-left text-[11px] uppercase tracking-wider text-kia-gray border-b border-kia-line">
          <th className="py-2 pl-4 pr-2 font-semibold" /><th className="py-2 px-2 font-semibold text-right">VIN</th><th className="py-2 px-2 font-semibold text-right">Con pago</th><th className="py-2 pl-2 pr-4 font-semibold text-right">Pago</th>
        </tr></thead>
        <tbody>
          {filas.map(f => (
            <tr key={f.clave} className="border-b border-kia-line/60 last:border-0">
              <td className="py-2 pl-4 pr-2 font-medium">{etiqueta(f)}</td>
              <td className="py-2 px-2 text-right tabular text-xs">{entero(f.vins)}</td>
              <td className="py-2 px-2 text-right tabular text-xs">{entero(f.vinsPago)}</td>
              <td className="py-2 pl-2 pr-4 text-right tabular font-semibold">{pesos2(f.pago)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr className="border-t border-kia-line bg-slate-50/70">
          <td className="py-2 pl-4 pr-2 text-xs font-semibold">Total</td><td /><td className="py-2 px-2 text-right tabular text-xs font-semibold">{entero(filas.reduce((s, f) => s + f.vinsPago, 0))}</td>
          <td className="py-2 pl-2 pr-4 text-right tabular font-bold">{pesos2(total)}</td>
        </tr></tfoot>
      </table>
    </Card>
  )
}

export default function PasoResumen({ resultado, parametros: p, trimestre, irA }) {
  const [generando, setGenerando] = useState(false)
  const [error, setError] = useState(null)
  if (!resultado) return <Card className="p-10 text-center text-sm text-kia-gray">Carga los archivos del trimestre para ver el resumen. <button onClick={() => irA(2)} className="font-semibold text-kia-red">Ir a carga</button></Card>
  const r = resultado.resumen
  const fams = r.familias

  const bajar = async () => {
    setGenerando(true)
    setError(null)
    try {
      descargar(await generarExcelRecovery({ resultado }), nombreArchivoRecovery(resultado))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo generar el Excel')
    } finally {
      setGenerando(false)
    }
  }
  const controlOk = (x) => Math.abs(x) < 0.005

  return (
    <div className="space-y-6">
      <SectionTitle kicker="Etapa 3" title={`Resumen y pago · ${trimestre}`}
        desc={`Monto a pagar por razón social sin y con IVA (${pct(p.iva, 0)}), por modelo, por mes y tabla BC en MXN y USD (tipo de cambio ${p.tipoCambio}).`}
        right={<Button variant="danger" onClick={bajar} disabled={generando}><Icon.Excel width={15} height={15} /> {generando ? 'Generando…' : 'Descargar Excel formulado'}</Button>} />
      {error && <Card className="p-4 border-l-4 border-l-kia-red text-sm"><b>No se pudo generar el Excel:</b> {error}</Card>}

      <Card className="p-6">
        <div className="grid grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr] gap-6 items-end">
          <Indicador grande label="A pagar sin IVA" valor={pesos2(r.monto)} sub={`${entero(r.vinsPago)} VIN · ${r.dealersPago} dealers`} />
          <Indicador label={`IVA ${pct(p.iva, 0)}`} valor={pesos2(r.iva)} />
          <Indicador label="Con IVA" valor={pesos2(r.montoConIva)} />
          <Indicador label="USD" valor={usd.format(r.montoUsd)} sub={`TC ${p.tipoCambio}`} />
        </div>
        <div className="mt-5 pt-4 border-t border-kia-line flex flex-wrap gap-x-6 gap-y-2 text-xs text-kia-gray">
          <span>Provisión del trimestre <b className="text-kia-black tabular">{pesos2(r.provision)}</b></span>
          <span>VM ya pagado <b className="text-kia-black tabular">{pesos2(r.vm)}</b></span>
          <span>Recovery / provisión <b className="text-kia-black tabular">{pct(r.provision ? r.monto / r.provision : 0)}</b></span>
          {r.vinsPorRevisar > 0 && <span className="text-kia-red font-semibold">{r.vinsPorRevisar} VIN por revisar (no suman)</span>}
        </div>
      </Card>

      <Card className="p-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <span className="text-xs font-semibold uppercase tracking-wider text-kia-gray">Controles</span>
        {[['Σ razón social − total', r.controles.razonSocial], ['Σ dealers − total', r.controles.dealer]].map(([l, x]) => (
          <span key={l} className="flex items-center gap-1.5">{controlOk(x) ? <Icon.Check width={15} height={15} className="text-emerald-600" /> : <Icon.Alert width={15} height={15} className="text-kia-red" />}{l} = <b className="tabular">{pesos2(controlOk(x) ? 0 : x)}</b></span>
        ))}
      </Card>

      <Card className="overflow-hidden">
        <div className="px-4 py-3 border-b border-kia-line bg-slate-50/70 flex items-center justify-between">
          <h3 className="font-semibold text-sm">Pago por razón social</h3><Pill tone="gray">{r.porRazonSocial.length} razones sociales</Pill>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-[11px] uppercase tracking-wider text-kia-gray border-b border-kia-line">
              <th className="py-2 pl-4 pr-2 font-semibold">Razón social</th>
              {fams.map(f => <th key={f} className="py-2 px-2 font-semibold text-right whitespace-nowrap">{f}</th>)}
              <th className="py-2 px-2 font-semibold text-right">Sin IVA</th><th className="py-2 px-2 font-semibold text-right">IVA</th><th className="py-2 pl-2 pr-4 font-semibold text-right">Con IVA</th>
            </tr></thead>
            <tbody>
              {r.porRazonSocial.map(x => (
                <tr key={x.razonSocial} className={`border-b border-kia-line/60 last:border-0 ${x.total < 0.01 ? 'text-kia-gray' : ''}`}>
                  <td className="py-2 pl-4 pr-2 font-medium">{x.razonSocial}<div className="text-[11px] text-kia-gray font-normal">{x.vinsConPago} VIN con pago</div></td>
                  {fams.map(f => <td key={f} className="py-2 px-2 text-right tabular text-xs">{x.porFamilia[f] ? pesos2(x.porFamilia[f]) : '—'}</td>)}
                  <td className="py-2 px-2 text-right tabular font-semibold">{pesos2(x.total)}</td>
                  <td className="py-2 px-2 text-right tabular text-xs">{pesos2(x.total * p.iva)}</td>
                  <td className="py-2 pl-2 pr-4 text-right tabular font-semibold">{pesos2(x.total * (1 + p.iva))}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr className="border-t border-kia-line bg-slate-50/70 font-semibold">
              <td className="py-2 pl-4 pr-2 text-xs">Total</td>
              {fams.map(f => <td key={f} className="py-2 px-2 text-right tabular text-xs">{pesos2(r.porFamilia.find(x => x.clave === f)?.pago)}</td>)}
              <td className="py-2 px-2 text-right tabular">{pesos2(r.monto)}</td><td className="py-2 px-2 text-right tabular text-xs">{pesos2(r.iva)}</td><td className="py-2 pl-2 pr-4 text-right tabular">{pesos2(r.montoConIva)}</td>
            </tr></tfoot>
          </table>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Agrupado titulo="Por modelo" filas={r.porFamilia} etiqueta={f => f.clave} total={r.monto} />
        <Agrupado titulo="Por mes de venta" filas={r.porMes} etiqueta={f => f.nombre} total={r.monto} />
        <Agrupado titulo="Por uso (VIN con pago)" filas={r.porClase} etiqueta={f => CLASE_UI[f.clave] ?? f.clave} total={r.monto} />
      </div>

      <Card className="overflow-hidden">
        <div className="px-4 py-3 border-b border-kia-line bg-slate-50/70"><h3 className="font-semibold text-sm">Tabla BC · MXN y USD</h3></div>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-[11px] uppercase tracking-wider text-kia-gray border-b border-kia-line">
            <th className="py-2 pl-4 pr-2 font-semibold">Modelo</th><th className="py-2 px-2 font-semibold text-right">Unidades</th><th className="py-2 px-2 font-semibold text-right">MXN</th><th className="py-2 px-2 font-semibold text-right">USD</th><th className="py-2 pl-2 pr-4 font-semibold text-right">Promedio por unidad (MXN)</th>
          </tr></thead>
          <tbody>
            {r.porFamilia.map(f => (
              <tr key={f.clave} className="border-b border-kia-line/60 last:border-0">
                <td className="py-2 pl-4 pr-2 font-medium">{f.clave}</td>
                <td className="py-2 px-2 text-right tabular text-xs">{entero(f.vinsPago)}</td>
                <td className="py-2 px-2 text-right tabular">{pesos2(f.pago)}</td>
                <td className="py-2 px-2 text-right tabular">{usd.format(f.pago / p.tipoCambio)}</td>
                <td className="py-2 pl-2 pr-4 text-right tabular text-xs">{f.vinsPago ? pesos2(f.pago / f.vinsPago) : '—'}</td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr className="border-t border-kia-line bg-slate-50/70 font-semibold">
            <td className="py-2 pl-4 pr-2 text-xs">Total</td><td className="py-2 px-2 text-right tabular text-xs">{entero(r.vinsPago)}</td>
            <td className="py-2 px-2 text-right tabular">{pesos2(r.monto)}</td><td className="py-2 px-2 text-right tabular">{usd.format(r.montoUsd)}</td>
            <td className="py-2 pl-2 pr-4 text-right tabular text-xs">{r.vinsPago ? pesos2(r.monto / r.vinsPago) : '—'}</td>
          </tr></tfoot>
        </table>
      </Card>
    </div>
  )
}
