import { useState } from 'react';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { formatPercentTrunc } from '@/utils/format';

function IncidenciaItem({ item, index }) {
  const [expandida, setExpandida] = useState(false);
  const preguntaTexto = String(item.pregunta || '').replace(/^se evalúa:\s*/i, '');
  const areasDetalle = Array.isArray(item.areasDetalle) ? item.areasDetalle : [];
  const totalOcurrencias = Number(item.ocurrencias ?? 0);
  const tieneDetalle = areasDetalle.length > 0;

  return (
    <div className="py-3.5 first:pt-0 last:pb-0 space-y-2">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[10px] font-black text-slate-600">
          {index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-black uppercase tracking-[0.14em] text-amber-600">
              {item.seccion}
            </span>
            {totalOcurrencias > 0 && (
              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-black text-amber-800 whitespace-nowrap">
                {totalOcurrencias} {totalOcurrencias === 1 ? 'incidencia' : 'incidencias'}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs font-bold leading-5 text-slate-800">
            {preguntaTexto}
          </p>
        </div>
      </div>

      <div className="pl-7 space-y-2">
        <div className="flex items-center justify-between gap-3 text-xs">
          <span className="font-semibold text-slate-500">
            Afectó a <strong className="text-slate-700">{item.areasAfectadas}</strong> de {item.areasEvaluadas} áreas
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-amber-500/80"
                style={{ width: `${Math.min(Number(item.porcentajeAreas ?? 0), 100)}%` }}
              />
            </div>
            <span className="font-black text-slate-900 min-w-[44px] text-right">
              {formatPercentTrunc(item.porcentajeAreas)}
            </span>
          </div>
        </div>

        {tieneDetalle && (
          <div>
            <button
              type="button"
              onClick={() => setExpandida((prev) => !prev)}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-slate-900 transition-colors"
            >
              <Icon name={expandida ? 'expand_less' : 'expand_more'} size="14px" />
              {expandida ? 'Ocultar áreas' : `Ver ${areasDetalle.length} ${areasDetalle.length === 1 ? 'área afectada' : 'áreas afectadas'}`}
            </button>

            {expandida && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {areasDetalle.map((area) => (
                  <span
                    key={`${item.preguntaId}-${area.areaId}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-bold text-slate-700"
                  >
                    <span className="uppercase leading-tight">{area.nombre}</span>
                    {area.ocurrencias > 1 && (
                      <span className="rounded bg-amber-100 px-1 py-0.2 text-[9px] font-black text-amber-800">
                        {area.ocurrencias}x
                      </span>
                    )}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function IncidenciasList({ title, items = [] }) {
  return (
    <div className="flex-1 rounded-lg border border-app-border bg-white p-4">
      <h4 className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-400 mb-3">
        {title}
      </h4>

      {items.length === 0 ? (
        <p className="py-6 text-center text-xs font-semibold text-slate-400">
          No hay incidencias registradas en esta categoría.
        </p>
      ) : (
        <div className="divide-y divide-app-border">
          {items.map((item, idx) => (
            <IncidenciaItem key={item.preguntaId} item={item} index={idx} />
          ))}
        </div>
      )}
    </div>
  );
}

export function TopIncidencias({ incidenciasPorTipo = {}, rango }) {
  const adminItems = incidenciasPorTipo?.administrativo ?? [];
  const operItems = incidenciasPorTipo?.operativo ?? [];
  const etiquetaRango = rango?.etiqueta;
  const esMensual = !rango?.tipo || rango.tipo === 'mes';

  const descripcionAlcance = etiquetaRango
    ? esMensual
      ? `Top 5 preguntas con más incumplimientos acumulados en ${etiquetaRango} (Periodo 1 y Periodo 2).`
      : `Top 5 preguntas con más incumplimientos acumulados en ${etiquetaRango}.`
    : 'Top 5 preguntas con más incumplimientos en el rango seleccionado.';

  return (
    <Card className="border-app-border bg-white shadow-sm">
      <CardHeader className="py-3 border-b border-app-border">
        <div className="space-y-0.5">
          <CardTitle className="text-xs font-black uppercase tracking-[0.14em] text-slate-500">
            Preguntas con mayor incidencia
          </CardTitle>
          <p className="text-[11px] font-medium text-slate-400">
            {descripcionAlcance}
          </p>
        </div>
      </CardHeader>
      <CardBody className="p-4 md:p-5">
        <div className="grid gap-4 md:grid-cols-2">
          <IncidenciasList title="ADMINISTRATIVO" items={adminItems} />
          <IncidenciasList title="OPERATIVO" items={operItems} />
        </div>
      </CardBody>
    </Card>
  );
}
