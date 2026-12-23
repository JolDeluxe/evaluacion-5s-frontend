import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { formatPeriodLabel } from '@/features/resultados/utils/resultados-format';
import { getResultadoHeatmapStyle } from '@/features/resultados/utils/resultado-colors';
import { mapAreasConPosicion } from '@/features/resultados/utils/posicion-areas';
import { formatPercentTrunc } from '@/utils/format';
import { cn } from '@/utils/cn';
import { obtenerEstadoVisualAuditoria } from '@/features/auditorias/shared/utils/estados-auditoria';

import { EstadoBadge } from '@/features/auditorias/shared/components/estado-badge';

const esTextoSistemaOculto = (texto) => {
  if (!texto) return false;
  const upper = String(texto).toUpperCase();
  return (
    upper.includes('HISTORICO') ||
    upper.includes('HISTÓRICO') ||
    upper.includes('POWER BI') ||
    upper.includes('TALLY')
  );
};

const obtenerTextoAuditor = (auditorEjecutor) => {
  if (!auditorEjecutor) return null;
  const etiqueta = auditorEjecutor.etiqueta?.trim();
  if (etiqueta && !esTextoSistemaOculto(etiqueta)) {
    return { texto: etiqueta, esDestacado: true };
  }
  const nombre = auditorEjecutor.nombre?.trim();
  if (!nombre || esTextoSistemaOculto(nombre)) return null;
  return { texto: nombre, esDestacado: false };
};

function PeriodoCell({ periodo }) {
  const tienePorcentaje = periodo.porcentaje !== null && periodo.porcentaje !== undefined && periodo.porcentaje !== '';

  if (tienePorcentaje) {
    const estado = obtenerEstadoVisualAuditoria(periodo);
    const esTarde = estado === 'REALIZADA_TARDE';
    const auditorInfo = obtenerTextoAuditor(periodo.auditorEjecutor);

    return (
      <td className="px-5 py-3.5 text-center">
        <div className="flex flex-col items-center">
          <div className="inline-flex items-center gap-1.5 justify-center">
            <span className="text-slate-800 font-bold">
              {formatPercentTrunc(periodo.porcentaje)}
            </span>
            {esTarde && (
              <EstadoBadge estado="REALIZADA_TARDE" className="text-[10px] px-2 py-0" />
            )}
          </div>
          {auditorInfo && (
            <span
              className={cn(
                'mt-0.5 block text-[10px] font-medium truncate max-w-[140px]',
                auditorInfo.esDestacado ? 'text-amber-700/80' : 'text-slate-400',
              )}
              title={auditorInfo.texto}
            >
              {auditorInfo.texto}
            </span>
          )}
        </div>
      </td>
    );
  }

  return (
    <td className="px-5 py-3.5 text-center">
      <EstadoBadge estado={periodo} />
    </td>
  );
}

function ResultadoFinalCell({ value }) {
  const hasValue = value !== null && value !== undefined && value !== '';

  if (hasValue) {
    const style = getResultadoHeatmapStyle(value);
    return (
      <td className="px-5 py-3.5 text-center transition-colors" style={style}>
        <span className="text-sm font-black">{formatPercentTrunc(value)}</span>
      </td>
    );
  }

  return (
    <td className="px-5 py-3.5 text-center text-slate-400 font-semibold">
      —
    </td>
  );
}

export function TablaResultadosAreas({ areas = [], rango }) {
  const areasConPosicion = mapAreasConPosicion(areas);
  const tipoRango = rango?.tipo || 'mes';

  const renderHeaders = () => {
    if (tipoRango === 'trimestre') {
      const meses = rango?.meses || [];
      return (
        <>
          {meses.map((m) => (
            <th key={m.clave} className="px-5 py-3 text-center">{m.etiqueta.split(' ')[0]}</th>
          ))}
          <th className="px-5 py-3 text-center">Resultado</th>
        </>
      );
    }

    if (tipoRango === 'semestre') {
      const meses = rango?.meses || [];
      return (
        <>
          {meses.map((m) => (
            <th key={m.clave} className="px-4 py-3 text-center">{m.etiqueta.substring(0, 3)}</th>
          ))}
          <th className="px-5 py-3 text-center">Resultado</th>
        </>
      );
    }

    if (tipoRango === 'anio') {
      return (
        <>
          <th className="px-5 py-3 text-center">Trimestre 1</th>
          <th className="px-5 py-3 text-center">Trimestre 2</th>
          <th className="px-5 py-3 text-center">Trimestre 3</th>
          <th className="px-5 py-3 text-center">Trimestre 4</th>
          <th className="px-5 py-3 text-center">Resultado anual</th>
        </>
      );
    }

    // mes por defecto
    return (
      <>
        <th className="px-5 py-3 text-center">{formatPeriodLabel(1)}</th>
        <th className="px-5 py-3 text-center">{formatPeriodLabel(2)}</th>
        <th className="px-5 py-3 text-center">Resultado</th>
      </>
    );
  };

  const renderRowCells = (item) => {
    if (tipoRango === 'trimestre' || tipoRango === 'semestre') {
      const mesesDetalle = item.mesesDetalle || [];
      return (
        <>
          {mesesDetalle.map((m) => (
            <td key={m.clave} className="px-4 py-3.5 text-center text-slate-800 font-bold">
              {m.resultadoMensual !== null && m.resultadoMensual !== undefined
                ? formatPercentTrunc(m.resultadoMensual)
                : <span className="text-slate-400 font-semibold">—</span>}
            </td>
          ))}
          <ResultadoFinalCell value={item.resultadoRango ?? item.resultadoMensual} />
        </>
      );
    }

    if (tipoRango === 'anio') {
      const trimestresDetalle = item.trimestresDetalle || [];
      return (
        <>
          {trimestresDetalle.map((t) => (
            <td key={t.trimestre} className="px-5 py-3.5 text-center text-slate-800 font-bold">
              {t.resultado !== null && t.resultado !== undefined
                ? formatPercentTrunc(t.resultado)
                : <span className="text-slate-400 font-semibold">—</span>}
            </td>
          ))}
          <ResultadoFinalCell value={item.resultadoRango ?? item.resultadoMensual} />
        </>
      );
    }

    // mes por defecto
    return (
      <>
        {(item.periodos || []).map((periodo) => (
          <PeriodoCell key={periodo.periodo} periodo={periodo} />
        ))}
        <ResultadoFinalCell value={item.resultadoMensual} />
      </>
    );
  };

  return (
    <Card className="overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-left text-sm border-collapse">
          <thead className="border-b border-app-border bg-slate-100/95 text-[10px] font-black uppercase tracking-[0.14em] text-slate-500">
            <tr>
              <th className="w-12 px-4 py-3 text-center">#</th>
              <th className="px-5 py-3">Área</th>
              {renderHeaders()}
            </tr>
          </thead>
          <tbody className="divide-y divide-app-border bg-white">
            {areasConPosicion.map((item) => {
              const valorResultado = item.resultadoRango ?? item.resultadoMensual;
              const tieneResultado = valorResultado !== null && valorResultado !== undefined && valorResultado !== '';
              const todosNoRealizada = (item.periodos || []).length > 0 &&
                (item.periodos || []).every((p) => obtenerEstadoVisualAuditoria(p) === 'NO_REALIZADA');
              const estaInactiva = !tieneResultado || todosNoRealizada;

              return (
                <tr
                  key={item.area.id}
                  className={cn(
                    'transition hover:bg-slate-50/70',
                    estaInactiva && 'opacity-60 bg-slate-50/50 hover:bg-slate-100/50'
                  )}
                >
                  <td className="w-12 px-4 py-3.5 text-center text-xs font-semibold text-slate-400">
                    {item.posicion !== null ? item.posicion : ''}
                  </td>
                  <td className="px-5 py-3.5">
                    <p className={cn('font-black uppercase text-slate-900', estaInactiva && 'text-slate-600')}>{item.area.nombre}</p>
                    <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                      {item.area.tipo || 'DESCONOCIDO'}
                    </p>
                  </td>
                  {renderRowCells(item)}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
