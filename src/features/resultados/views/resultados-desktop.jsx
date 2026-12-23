import { ResultadoAreaRow } from '@/features/resultados/components/area/resultado-area-row';
import { EstadoMesCard } from '@/features/resultados/components/general/estado-mes-card';
import { GanadoresMes } from '@/features/resultados/components/general/ganadores-mes';
import { PeoresDelMes } from '@/features/resultados/components/general/peores-del-mes';
import { TablaResultadosAreas } from '@/features/resultados/components/general/tabla-resultados-areas';
import { TopIncidencias } from '@/features/resultados/components/general/top-incidencias';
import { ResultadosEmpty } from '@/features/resultados/components/shared/resultados-states';
import { Card } from '@/components/ui/card';

export function ResultadosDesktop({ vista, data, mes, canViewDetails = true }) {
  if (vista === 'areas' && Array.isArray(data?.meses)) {
    if (data.meses.length === 0) {
      return <ResultadosEmpty />;
    }

    return (
      <div className="space-y-8">
        {data.meses.map((grupo) => (
          <div key={grupo.mes.clave} className="space-y-3">
            <div className="space-y-0.5 px-1">
              <h2 className="text-lg sm:text-xl font-black uppercase text-slate-900">
                {grupo.mes.etiqueta}
              </h2>
              <p className="text-xs sm:text-sm font-semibold text-slate-500">
                {grupo.areas.length} {grupo.areas.length === 1 ? 'área' : 'áreas'}
              </p>
            </div>
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] table-fixed text-left text-sm">
                  <thead className="border-b border-app-border bg-app-surface-muted/70 text-[10px] font-black uppercase tracking-[0.14em] text-slate-500">
                    <tr>
                      <th className="w-[34%] px-5 py-3">Área</th>
                      <th className="w-[19%] px-4 py-3 text-center">Periodo 1</th>
                      <th className="w-[19%] px-4 py-3 text-center">Periodo 2</th>
                      <th className="w-[16%] px-4 py-3 text-center">Resultado mensual</th>
                      <th className="w-[12%] px-5 py-3 text-right">Detalle</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-app-border">
                    {grupo.areas.map((item) => (
                      <ResultadoAreaRow key={`${grupo.mes.clave}-${item.area.id}`} item={item} mes={grupo.mes.clave} />
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        ))}
      </div>
    );
  }

  if (!data?.areas?.length) {
    return <ResultadosEmpty />;
  }

  if (vista === 'general') {
    const estadoGeneral = data?.estadoRango ?? data?.estadoMes;
    const tipoRango = data?.rango?.tipo || 'mes';
    const titulosMap = {
      mes: { ganadores: 'Ganadores del mes', peores: 'Más bajos del mes' },
      trimestre: { ganadores: 'Ganadores del trimestre', peores: 'Más bajos del trimestre' },
      semestre: { ganadores: 'Ganadores del semestre', peores: 'Más bajos del semestre' },
      anio: { ganadores: 'Ganadores del año', peores: 'Más bajos del año' },
    };
    const titulos = titulosMap[tipoRango] || titulosMap.mes;

    return (
      <div className="space-y-4">
        {/* 1. RESULTADO GENERAL */}
        <EstadoMesCard data={data} />

        {/* 2. GANADORES */}
        <GanadoresMes
          ganadoresPorTipo={data.ganadoresPorTipo}
          mostrarResultado={estadoGeneral?.mostrarResultado}
          mensaje={data.mensajeGanadores}
          titulo={titulos.ganadores}
        />

        {/* 3. PEORES (Solo administradores) */}
        {canViewDetails && (
          <PeoresDelMes
            peoresPorTipo={data.peoresPorTipo}
            mostrarResultado={estadoGeneral?.mostrarResultado}
            mensaje={data.mensajePeores}
            titulo={titulos.peores}
          />
        )}

        {/* 4. TABLA DE ÁREAS */}
        <TablaResultadosAreas areas={data.areas} rango={data.rango} mes={mes} estadoMes={data.estadoMes} />

        {/* 5. PREGUNTAS CON MAYOR INCIDENCIA (Solo administradores) */}
        {canViewDetails && (
          <TopIncidencias incidenciasPorTipo={data.incidenciasPorTipo} rango={data.rango} />
        )}
      </div>
    );
  }

  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] table-fixed text-left text-sm">
          <thead className="border-b border-app-border bg-app-surface-muted/70 text-[10px] font-black uppercase tracking-[0.14em] text-slate-500">
            <tr>
              <th className="w-[34%] px-5 py-3">Área</th>
              <th className="w-[19%] px-4 py-3 text-center">Periodo 1</th>
              <th className="w-[19%] px-4 py-3 text-center">Periodo 2</th>
              <th className="w-[16%] px-4 py-3 text-center">Resultado mensual</th>
              <th className="w-[12%] px-5 py-3 text-right">Detalle</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-app-border">
            {data.areas.map((item) => (
              <ResultadoAreaRow key={item.area.id} item={item} mes={mes} />
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
