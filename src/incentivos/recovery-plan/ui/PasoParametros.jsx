import { Card, SectionTitle, Pill, Button } from '../../margen-variable/ui/base.jsx'
import { Icon } from '../../../components/icons.jsx'
import { PARAMETROS_DEFAULT } from '../motor/parametros.js'

const MODELOS_DEFAULT = ['SELTOS', 'SONET', 'EV6', 'K3 SD', 'K3 HB', 'K4 SD', 'K4 HB']

function Campo({ label, ayuda, valor, onChange, sufijo, escala = 1, paso = 1, ajustado, texto }) {
  return (
    <label className="flex items-center justify-between gap-4 py-2.5 border-b border-dashed border-kia-line last:border-b-0">
      <span>
        <span className="text-sm text-kia-black/85 flex items-center gap-2">{label}{ajustado && <Pill tone="amber">Ajustado</Pill>}</span>
        {ayuda && <span className="block text-xs text-kia-gray mt-0.5">{ayuda}</span>}
      </span>
      <span className="flex items-center rounded border border-kia-line bg-slate-50 focus-within:border-kia-black/40 focus-within:bg-white shrink-0">
        {texto ? (
          <input value={valor} onChange={e => onChange(e.target.value.toUpperCase())} className="w-44 bg-transparent py-1 px-2 text-sm font-semibold outline-none" />
        ) : (
          <input type="number" min="0" step={paso} value={Math.round(valor * escala * 10000) / 10000}
            onChange={e => { const n = Number(e.target.value); if (Number.isFinite(n) && n >= 0) onChange(n / escala) }}
            className="sin-spinner w-20 bg-transparent py-1 pl-2 text-right text-sm font-semibold tabular outline-none" />
        )}
        {sufijo && <span className="pr-2 pl-1 text-xs text-kia-gray">{sufijo}</span>}
      </span>
    </label>
  )
}

function Bloque({ titulo, letra, tono, sub, children }) {
  return (
    <Card className="overflow-hidden">
      <div className="px-5 pt-4 pb-3 bg-slate-50/70 border-b border-kia-line">
        <div className="flex items-center gap-2.5">
          <span className={`h-6 w-6 rounded-[5px] grid place-items-center text-white text-xs font-bold ${tono}`}>{letra}</span>
          <h3 className="font-semibold text-[15px]">{titulo}</h3>
        </div>
        {sub && <p className="text-xs text-kia-gray mt-1.5 leading-relaxed">{sub}</p>}
      </div>
      <div className="px-5 py-1.5">{children}</div>
    </Card>
  )
}

function Interruptor({ on, onClick, etiqueta }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={etiqueta} onClick={onClick}
      className={`relative h-[18px] w-8 rounded-full transition-colors ${on ? 'bg-emerald-600' : 'bg-slate-300'}`}>
      <span className={`absolute top-[2px] left-[2px] h-[14px] w-[14px] rounded-full bg-white shadow-sm transition-transform ${on ? 'translate-x-[14px]' : ''}`} />
    </button>
  )
}

export default function PasoParametros({ parametros: p, ajustes, setAjustes, errorParametros, carga }) {
  const hoja = carga.parametrosHoja
  const set = (k) => (v) => setAjustes({ ...ajustes, [k]: v })
  const aj = (k) => k in ajustes
  const modelos = [...new Set([...(carga.modelosCatalogo ?? MODELOS_DEFAULT), ...p.modelosQuePagan, ...p.modelosVolumen])]
  const alternar = (k, m) => set(k)(p[k].includes(m) ? p[k].filter(x => x !== m) : [...p[k], m])
  const campo = (k, label, extra = {}) => <Campo label={label} valor={p[k]} onChange={set(k)} ajustado={aj(k)} {...extra} />

  return (
    <div className="space-y-6">
      <SectionTitle kicker="Etapa 1 · Paso 1" title="Reglas y parámetros del Recovery Plan"
        desc="Pago por VIN = Provisión × máx(% aplicado − VM pagado ÷ Provisión, 0). Nunca es negativo: si el VM ya pagó más, el VIN queda en $0. Todo lo de esta pantalla se puede cambiar sin tocar código."
        right={<Button variant="ghost" onClick={() => setAjustes({})} disabled={!Object.keys(ajustes).length}><Icon.Refresh width={15} height={15} /> Restablecer a la hoja PARAMETROS</Button>} />

      <Card className="p-4 flex items-start gap-3">
        <span className="h-8 w-8 shrink-0 rounded grid place-items-center bg-slate-100 text-kia-gray"><Icon.Database width={16} height={16} /></span>
        <p className="text-sm text-kia-gray leading-relaxed">
          {hoja ? <>Los valores vienen de la hoja <b className="text-kia-black">PARAMETROS</b> del layout cargado. Lo que cambies aquí se marca como <b className="text-kia-black">ajustado</b> y también se lleva al Excel de resultado.</>
            : <>Aún no se carga el layout: se muestran los valores por default de la política. Al cargarlo, se toman los de su hoja <b className="text-kia-black">PARAMETROS</b>.</>}
        </p>
      </Card>
      {errorParametros && <Card className="p-4 border-l-4 border-l-kia-red text-sm"><b>Parámetro inválido:</b> {errorParametros}</Card>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Bloque letra="1" tono="bg-kia-black" titulo="Boleto de entrada" sub="El dealer califica si cumple cualquiera de los dos, sin tolerancia.">
          {campo('wsQMin', 'WS Q mínimo (≥)', { sufijo: '%', escala: 100 })}
          {campo('mosQMin', 'MOS Q mínimo (≥)', { paso: 0.1 })}
        </Bloque>
        <Bloque letra="%" tono="bg-sky-700" titulo="Porcentaje de pago" sub="Con el % de volumen total y el % retail del dealer en el trimestre.">
          {campo('volMin', 'Volumen para pago base (≥)', { sufijo: '%', escala: 100 })}
          {campo('pctBase', 'Pago base', { sufijo: '%', escala: 100 })}
          {campo('volAlto', 'Volumen para pago alto (≥)', { sufijo: '%', escala: 100 })}
          {campo('retailAlto', 'Retail para pago alto (≥)', { sufijo: '%', escala: 100 })}
          {campo('pctAlto', 'Pago alto', { sufijo: '%', escala: 100 })}
          {campo('pctTope', 'Tope (modelos con tope, Flotas y Demo)', { sufijo: '%', escala: 100 })}
        </Bloque>
        <Bloque letra="MS" tono="bg-emerald-700" titulo="MS / ranking" sub="Sólo se exige con WS Q ≥ mínimo y volumen < base. Con volumen < base el % es 0, así que por sí sola no genera pago.">
          {campo('msMin', 'MS compradores competitivo (>)', { sufijo: '%', escala: 100, paso: 0.1 })}
          <div className="flex items-center justify-between gap-4 py-2.5">
            <span className="text-sm text-kia-black/85 flex items-center gap-2">Rankings válidos{aj('ranksOk') && <Pill tone="amber">Ajustado</Pill>}</span>
            <span className="flex gap-1">
              {[1, 2, 3, 4, 5].map(rk => (
                <button key={rk} onClick={() => set('ranksOk')(p.ranksOk.includes(rk) ? p.ranksOk.filter(x => x !== rk) : [...p.ranksOk, rk].sort())} aria-pressed={p.ranksOk.includes(rk)}
                  className={`h-7 w-7 rounded text-xs font-bold border transition-colors ${p.ranksOk.includes(rk) ? 'bg-kia-black text-white border-kia-black' : 'bg-white text-kia-gray border-kia-line hover:border-kia-black/30'}`}>{rk}</button>
              ))}
            </span>
          </div>
        </Bloque>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-4">
        <Card className="overflow-hidden">
          <div className="px-5 py-3.5 border-b border-kia-line flex items-center justify-between">
            <div>
              <h3 className="font-semibold text-[15px]">Modelos</h3>
              <p className="text-xs text-kia-gray mt-0.5">Qué modelos cuentan para el volumen del dealer, cuáles pagan en este ciclo y cuáles tienen tope.</p>
            </div>
            {(aj('modelosVolumen') || aj('modelosQuePagan') || aj('modelosConTope')) && <Pill tone="amber">Ajustado</Pill>}
          </div>
          <div className="grid grid-cols-[1fr_110px_90px_90px] px-5 py-2 bg-slate-50 border-b border-kia-line text-[11px] font-semibold uppercase tracking-wider text-kia-gray">
            <span>Modelo</span><span className="text-center">Cuenta volumen</span><span className="text-center">Paga</span><span className="text-center">Tope</span>
          </div>
          <ul className="divide-y divide-kia-line">
            {modelos.map(m => (
              <li key={m} className="grid grid-cols-[1fr_110px_90px_90px] items-center px-5 py-2">
                <span className="text-sm font-semibold">{m}</span>
                {[['modelosVolumen', 'Cuenta para volumen'], ['modelosQuePagan', 'Paga'], ['modelosConTope', 'Con tope']].map(([k, t]) => (
                  <span key={k} className="flex justify-center"><Interruptor on={p[k].includes(m)} onClick={() => alternar(k, m)} etiqueta={`${t} · ${m}`} /></span>
                ))}
              </li>
            ))}
          </ul>
        </Card>
        <div className="space-y-4">
          <Bloque letra="U" tono="bg-amber-600" titulo="Usos del vehículo" sub="Se compara contra el V.USG Text del archivo de ventas.">
            {campo('usoRetail', 'Uso que cuenta como retail', { texto: true })}
            {campo('textoFlota', 'Contiene (Flotas → tope)', { texto: true })}
            {campo('textoDemo', 'Contiene (Demo → tope)', { texto: true })}
          </Bloque>
          <Bloque letra="$" tono="bg-kia-red" titulo="Montos">
            {campo('iva', 'IVA', { sufijo: '%', escala: 100 })}
            {campo('tipoCambio', 'Tipo de cambio (MXN por USD)', { paso: 0.01 })}
          </Bloque>
        </div>
      </div>

      <Card className="p-4 flex items-start gap-3">
        <span className="h-8 w-8 shrink-0 rounded grid place-items-center bg-slate-100 text-kia-gray"><Icon.Shield width={16} height={16} /></span>
        <p className="text-xs text-kia-gray leading-relaxed">
          La lista de <b className="text-kia-black">Curtailment</b> se carga y se consulta por VIN, pero no interviene en el cálculo. El VM pagado por VIN viene del cálculo mensual de Margen Variable.
          Si un VIN no se puede evaluar con estas reglas (sin venta, sin VM pagado, sin clave de modelo), queda <b className="text-kia-black">por revisar</b> y no se paga.
          {!hoja && <> Valores por default: WS {PARAMETROS_DEFAULT.wsQMin * 100}% · MOS {PARAMETROS_DEFAULT.mosQMin} · pagan {PARAMETROS_DEFAULT.modelosQuePagan.join(', ')}.</>}
        </p>
      </Card>
    </div>
  )
}
