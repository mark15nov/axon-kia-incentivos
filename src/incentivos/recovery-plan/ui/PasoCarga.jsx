import { Card, SectionTitle, Pill, Button } from '../../margen-variable/ui/base.jsx'
import { Icon } from '../../../components/icons.jsx'
import { ZonaArchivo } from '../../margen-variable/ui/PasoCarga.jsx'
import { Indicador } from '../../margen-variable/ui/componentes.jsx'
import { pesos2, entero } from '../../margen-variable/ui/formato.js'
import { ARCHIVOS_RECOVERY } from '../motor/layouts.js'

const SEV = { error: ['red', 'Error', 'bg-kia-red'], aviso: ['amber', 'Aviso', 'bg-amber-400'], info: ['gray', 'Info', 'bg-slate-400'] }

function Aceptacion({ a }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-kia-line">
        <div>
          <h3 className="font-semibold text-[15px]">Prueba de aceptación · resultado esperado</h3>
          <p className="text-xs text-kia-gray mt-0.5">VIN por VIN con tolerancia de $0.01, totales de la hoja RESUMEN y casos plantados.</p>
        </div>
        <Pill tone={a.ok ? 'green' : 'red'}>{a.ok ? 'Reproduce el resultado' : 'Con diferencias'}</Pill>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.6fr] lg:divide-x divide-kia-line">
        <div className="p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm">
            {a.vins.diferencias.length ? <Icon.Alert width={15} height={15} className="text-kia-red" /> : <Icon.Check width={15} height={15} className="text-emerald-600" />}
            <span><b>{entero(a.vins.coinciden)}</b> de {entero(a.vins.total)} VIN coinciden</span>
          </div>
          {a.totales.map(t => (
            <div key={t.label} className="flex items-center justify-between gap-3 text-sm">
              <span className="flex items-center gap-2">{t.ok ? <Icon.Check width={15} height={15} className="text-emerald-600" /> : <Icon.Alert width={15} height={15} className="text-kia-red" />}{t.label}</span>
              <span className="tabular text-xs text-kia-gray">{t.dinero ? pesos2(t.plataforma) : entero(t.plataforma)} <span className="text-kia-line">/</span> {t.dinero ? pesos2(t.esperado) : entero(t.esperado)}</span>
            </div>
          ))}
          <div className="flex items-center gap-2 text-sm pt-2 border-t border-kia-line">
            {a.casosOk === a.casos.length ? <Icon.Check width={15} height={15} className="text-emerald-600" /> : <Icon.Alert width={15} height={15} className="text-kia-red" />}
            <span><b>{a.casosOk}</b> de {a.casos.length} casos plantados</span>
          </div>
        </div>
        <div className="max-h-[360px] overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-slate-50"><tr className="text-left text-[11px] uppercase tracking-wider text-kia-gray border-b border-kia-line">
              <th className="py-2 pl-4 pr-2 w-6" /><th className="py-2 px-2 font-semibold">Caso</th><th className="py-2 px-2 font-semibold text-right">Esperado</th><th className="py-2 pl-2 pr-4 font-semibold text-right">Plataforma</th>
            </tr></thead>
            <tbody>
              {a.casos.map(c => (
                <tr key={c.id} className="border-b border-kia-line/60 last:border-0 align-top">
                  <td className="py-1.5 pl-4 pr-2">{c.ok ? <Icon.Check width={14} height={14} className="text-emerald-600" /> : <Icon.Alert width={14} height={14} className="text-kia-red" />}</td>
                  <td className="py-1.5 px-2"><div className="text-xs"><b>{c.id}</b> · {c.caso}</div><div className="text-[11px] text-kia-gray">{c.nivel === 'Dealer' ? c.dealer : c.vin}</div></td>
                  <td className="py-1.5 px-2 text-right tabular text-xs">{pesos2(c.pago)}</td>
                  <td className="py-1.5 pl-2 pr-4 text-right tabular text-xs font-semibold">{pesos2(c.plataforma ?? 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Card>
  )
}

export default function PasoCarga({ carga, resultado, errorCalculo, aceptacion, trimestre, irA }) {
  const { archivos, cargarArchivo, cargarDemo, quitar, leyendo } = carga
  return (
    <div className="space-y-6">
      <SectionTitle kicker="Etapa 1 · Paso 2" title="Carga del trimestre"
        desc="Layout del Recovery (provisión y VM pagado por VIN, MOS y WS por mes, MS/ranking, MOU, curtailment, catálogos y PARAMETROS) y el archivo de ventas de los 3 meses."
        right={<Button variant="ghost" onClick={cargarDemo} disabled={leyendo}><Icon.Database width={15} height={15} /> Cargar simulado · Q1 2026</Button>} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Object.entries(ARCHIVOS_RECOVERY).map(([tipo, meta]) => (
          <ZonaArchivo key={tipo} tipo={tipo} meta={meta} archivo={archivos[tipo]} onArchivo={cargarArchivo} onQuitar={quitar} />
        ))}
      </div>

      {errorCalculo && <Card className="p-4 border-l-4 border-l-kia-red text-sm"><b>No se pudo calcular:</b> {errorCalculo}</Card>}

      {resultado && (
        <>
          <Card className="p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-[15px]">Lectura del trimestre</h3>
              <Pill tone="green"><Icon.Check width={13} height={13} /> {trimestre}</Pill>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-5">
              <Indicador label="VIN con provisión" valor={entero(resultado.resumen.vinsProvision)} />
              <Indicador label="Ventas del Q" valor={entero(carga.datos.ventas.length)} />
              <Indicador label="Dealers" valor={entero(resultado.dealers.length)} />
              <Indicador label="Provisión" valor={pesos2(resultado.resumen.provision)} />
              <Indicador label="VM ya pagado" valor={pesos2(resultado.resumen.vm)} />
            </div>
          </Card>
          <Card className="p-5">
            <h3 className="font-semibold text-[15px] mb-3">Incidencias</h3>
            {resultado.incidencias.length === 0 ? <div className="text-sm text-emerald-600 flex items-center gap-2"><Icon.Check width={16} height={16} /> Sin incidencias.</div> : (
              <div className="space-y-2">
                {resultado.incidencias.map(i => (
                  <div key={i.tipo} className="flex items-start gap-3 rounded-md border border-kia-line px-3.5 py-2.5">
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${SEV[i.severidad][2]}`} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2"><span className="text-sm font-semibold">{i.titulo}</span><Pill tone={SEV[i.severidad][0]}>{SEV[i.severidad][1]}</Pill></div>
                      <div className="text-xs text-kia-gray mt-0.5">{i.detalle}</div>
                      {i.ejemplos.length > 0 && <div className="text-[11px] text-kia-gray/80 mt-1 font-mono truncate">{i.ejemplos.join(' · ')}{i.n > i.ejemplos.length ? ' …' : ''}</div>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
          {aceptacion && <Aceptacion a={aceptacion} />}
          <div className="flex justify-end"><Button variant="danger" onClick={() => irA(3)}>Ver desempeño por dealer <Icon.Arrow width={16} height={16} /></Button></div>
        </>
      )}
    </div>
  )
}
