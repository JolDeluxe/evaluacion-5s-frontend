import { useEffect, useState, useMemo } from 'react';
import { useSearchParams } from 'react-router';

import { Card, CardBody } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Spinner } from '@/components/ui/spinner';
import { SectionTabs } from '@/components/ui/section-tabs';
import { CumplimientoChip } from '@/features/cumplimientos/components/cumplimiento-chip';
import { apiClient } from '@/lib/api/api-client';
import { useIsDesktop } from '@/hooks/useMediaQuery';
import { useAuth } from '@/features/auth/hooks/use-auth';

const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const construirCorteInfo = (asig) => {
  if (!asig) return null;

  const envio = asig.objetivoAuditoria?.envioResultado;
  const realizada = asig.realizada === true || Boolean(envio && !envio.invalidadoEn);
  const chip =
    asig.estadoChip ||
    (realizada
      ? asig.realizadaATiempo
        ? 'A_TIEMPO'
        : 'TARDE'
      : asig.infoPeriodo?.status === 'CERRADA' || asig.infoPeriodo?.status === 'NO_REALIZADA'
        ? 'NO_REALIZADA'
        : 'PENDIENTE');

  return {
    chip,
    estadoChip: chip,
    calificacion: asig.porcentaje ?? (realizada ? envio?.porcentaje : null),
    realizadaATiempo: asig.realizadaATiempo,
    fechaRealizacion: asig.fechaRealizacion ?? (realizada ? (envio?.verificadoEn ?? envio?.finalizadoEn ?? asig.completadoEn) : null),
    esApoyo: asig.ejecutadoPorApoyo === true,
    ejecutorReal: asig.ejecutadoPorApoyo && asig.nombreEjecutor
      ? { nombre: asig.nombreEjecutor, esApoyo: true }
      : null,
  };
};

function CeldaPeriodoHistorial({ asig, currentUserId, align = 'center' }) {
  if (!asig) {
    return <span className="text-xs font-bold text-slate-300">—</span>;
  }

  const corteInfo = construirCorteInfo(asig);
  const esOtroAuditor = asig.auditorId && currentUserId && asig.auditorId !== currentUserId;
  const nombreAuditor = asig.auditor?.nombre;
  const ejecutadoPorApoyo = asig.ejecutadoPorApoyo === true;
  const nombreEjecutor = asig.nombreEjecutor;
  const esInvitado = asig.esInvitado === true;

  const alignClass = align === 'start' ? 'items-start text-left' : 'items-center text-center';

  return (
    <div className={`flex flex-col gap-0.5 ${alignClass}`}>
      <CumplimientoChip corteInfo={corteInfo} />
      {ejecutadoPorApoyo && nombreEjecutor && (
        <span className="text-[10px] font-semibold text-amber-700/80">
          Apoyo: {nombreEjecutor}
        </span>
      )}
      {esInvitado && (
        <span className="text-[10px] font-semibold text-slate-500">
          Enlace invitado
        </span>
      )}
      {esOtroAuditor && nombreAuditor && (
        <span className="text-[10px] font-semibold text-slate-400">
          ({nombreAuditor})
        </span>
      )}
    </div>
  );
}

function SelectorAnio({ anio, onChange }) {
  const anioActual = new Date().getFullYear();

  return (
    <div className="inline-flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-2 py-1.5 shadow-sm w-full sm:w-auto">
      <button
        type="button"
        onClick={() => onChange(anio - 1)}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
        aria-label="Año anterior"
      >
        <Icon name="chevron_left" size="sm" />
      </button>
      <span className="min-w-[80px] text-center text-sm font-black tracking-wide text-slate-900">
        {anio}
      </span>
      <button
        type="button"
        disabled={anio >= anioActual}
        onClick={() => onChange(anio + 1)}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-35"
        aria-label="Año siguiente"
      >
        <Icon name="chevron_right" size="sm" />
      </button>
    </div>
  );
}

export function HistorialAuditoriasPage() {
  const isDesktop = useIsDesktop();
  const { user } = useAuth();
  const currentUserId = user?.id;
  const [searchParams, setSearchParams] = useSearchParams();

  const anioActual = new Date().getFullYear();
  const parsedAnio = parseInt(searchParams.get('anio') || String(anioActual), 10);
  const filtroAnio = Number.isInteger(parsedAnio) && parsedAnio >= 2020 && parsedAnio <= 2100
    ? parsedAnio
    : anioActual;

  const [historial, setHistorial] = useState([]);
  const [loading, setLoading] = useState(true);

  // Normalizar URL a ?anio=YYYY (sin forzar mes)
  useEffect(() => {
    const paramAnio = searchParams.get('anio');
    const paramMes = searchParams.get('mes');
    if (!paramAnio || paramMes) {
      const next = new URLSearchParams();
      next.set('anio', String(filtroAnio));
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cargar todo el historial del año seleccionado
  useEffect(() => {
    let active = true;

    async function fetchHistory() {
      setLoading(true);
      try {
        const queryParams = new URLSearchParams({
          tipoBandeja: 'HISTORIAL',
          anio: String(filtroAnio),
        });
        const res = await apiClient.get(`/asignaciones?${queryParams.toString()}`);

        if (active) {
          const list = Array.isArray(res?.datos) ? res.datos : Array.isArray(res) ? res : [];
          setHistorial(list);
        }
      } catch (err) {
        console.error('Error fetching history:', err);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchHistory();
    return () => {
      active = false;
    };
  }, [filtroAnio]);

  // Agrupar por mes (más reciente arriba) y dentro de cada mes por área
  const mesesAgrupados = useMemo(() => {
    const porMes = new Map();

    historial.forEach((item) => {
      const anio = item.objetivoAuditoria?.anio ?? filtroAnio;
      const mes = item.objetivoAuditoria?.mes;
      if (!mes) return;

      const mesKey = `${anio}-${String(mes).padStart(2, '0')}`;
      if (!porMes.has(mesKey)) {
        porMes.set(mesKey, {
          key: mesKey,
          anio,
          mes,
          titulo: `${MESES[mes - 1].toUpperCase()} ${anio}`,
          areasMap: new Map(),
          items: [],
        });
      }

      const grupo = porMes.get(mesKey);
      grupo.items.push(item);

      const nombre =
        item.objetivoAuditoria?.area?.nombre ??
        item.objetivoAuditoria?.nombreAreaSnapshot ??
        'SIN ÁREA';
      const corte = item.objetivoAuditoria?.periodo ?? 1;

      if (!grupo.areasMap.has(nombre)) {
        grupo.areasMap.set(nombre, {
          nombre,
          p1: null,
          p2: null,
          ultimaFechaMs: 0,
        });
      }

      const fila = grupo.areasMap.get(nombre);
      const fechaMs = item.fechaRealizacion ? new Date(item.fechaRealizacion).getTime() : 0;
      if (fechaMs > fila.ultimaFechaMs) {
        fila.ultimaFechaMs = fechaMs;
      }

      if (corte === 1) {
        if (!fila.p1 || item.realizada || item.estado === 'COMPLETADA') {
          fila.p1 = item;
        }
      } else if (corte === 2) {
        if (!fila.p2 || item.realizada || item.estado === 'COMPLETADA') {
          fila.p2 = item;
        }
      }
    });

    return [...porMes.values()]
      .sort((a, b) => (b.anio - a.anio) || (b.mes - a.mes))
      .map((grupo) => {
        const areas = [...grupo.areasMap.values()].sort((a, b) => {
          if (b.ultimaFechaMs !== a.ultimaFechaMs) return b.ultimaFechaMs - a.ultimaFechaMs;
          return a.nombre.localeCompare(b.nombre, 'es-MX', { sensitivity: 'base' });
        });

        let aTiempo = 0;
        let tarde = 0;
        let pendientes = 0;
        let noRealizadas = 0;

        for (const area of areas) {
          for (const slot of [area.p1, area.p2]) {
            if (!slot) continue;
            const info = construirCorteInfo(slot);
            if (info?.chip === 'A_TIEMPO') aTiempo += 1;
            else if (info?.chip === 'TARDE') tarde += 1;
            else if (info?.chip === 'NO_REALIZADA') noRealizadas += 1;
            else if (info?.chip === 'PENDIENTE') pendientes += 1;
          }
        }

        return {
          key: grupo.key,
          anio: grupo.anio,
          mes: grupo.mes,
          titulo: grupo.titulo,
          areas,
          resumen: {
            totalAreas: areas.length,
            aTiempo,
            tarde,
            pendientes,
            noRealizadas,
          },
        };
      });
  }, [historial, filtroAnio]);

  const resumenAnual = useMemo(() => {
    return mesesAgrupados.reduce(
      (acc, m) => ({
        meses: acc.meses + 1,
        aTiempo: acc.aTiempo + m.resumen.aTiempo,
        tarde: acc.tarde + m.resumen.tarde,
        pendientes: acc.pendientes + m.resumen.pendientes,
        noRealizadas: acc.noRealizadas + m.resumen.noRealizadas,
      }),
      { meses: 0, aTiempo: 0, tarde: 0, pendientes: 0, noRealizadas: 0 },
    );
  }, [mesesAgrupados]);

  return (
    <section className="space-y-6 pt-4 sm:pt-0">
      {/* Page header */}
      <div>
        <p className="text-xs font-black uppercase tracking-[0.25em] text-marca-acento">
          Auditorías
        </p>
        <h1 className="text-3xl font-black text-slate-950">
          Mis auditorías
        </h1>
      </div>

      {/* Tab navigation */}
      <SectionTabs
        tabs={[
          { label: 'Por realizar', to: '/mis-auditorias', end: true },
          { label: 'Historial', to: '/mis-auditorias/historial' },
        ]}
      />

      {/* Filtro por año */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4 w-full">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
            Filtrar por año
          </p>
          <p className="text-xs sm:text-sm font-black text-slate-900">
            Historial {filtroAnio}
            {!loading && mesesAgrupados.length > 0 && (
              <span className="ml-2 font-semibold text-slate-500">
                · {resumenAnual.aTiempo + resumenAnual.tarde} realizadas
                {resumenAnual.tarde > 0 ? ` (${resumenAnual.tarde} tarde)` : ''}
                {resumenAnual.pendientes > 0 ? ` · ${resumenAnual.pendientes} pendientes` : ''}
                {resumenAnual.noRealizadas > 0 ? ` · ${resumenAnual.noRealizadas} no realizadas` : ''}
              </span>
            )}
          </p>
        </div>

        <SelectorAnio
          anio={filtroAnio}
          onChange={(nuevoAnio) => {
            const next = new URLSearchParams();
            next.set('anio', String(nuevoAnio));
            setSearchParams(next);
          }}
        />
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      ) : mesesAgrupados.length === 0 ? (
        <Card className="border-dashed border-slate-300 bg-white/70">
          <CardBody className="py-14 text-center">
            <p className="font-semibold text-slate-500">
              Sin registros de auditorías para el año {filtroAnio}
            </p>
          </CardBody>
        </Card>
      ) : (
        <div className="space-y-8">
          {mesesAgrupados.map((grupo) => (
            <div key={grupo.key} className="space-y-3">
              {/* Month header */}
              <div className="space-y-0.5 px-1">
                <h2 className="text-lg sm:text-xl font-black text-slate-900">{grupo.titulo}</h2>
                <p className="text-xs sm:text-sm font-semibold text-slate-500">
                  {grupo.resumen.totalAreas} {grupo.resumen.totalAreas === 1 ? 'área' : 'áreas'}
                  {' · '}
                  {grupo.resumen.aTiempo} a tiempo
                  {grupo.resumen.tarde > 0 && ` · ${grupo.resumen.tarde} tarde`}
                  {grupo.resumen.pendientes > 0 && ` · ${grupo.resumen.pendientes} pendientes`}
                  {grupo.resumen.noRealizadas > 0 && ` · ${grupo.resumen.noRealizadas} no realizadas`}
                </p>
              </div>

              <Card className="overflow-hidden border-app-border bg-white shadow-sm">
                {/* DESKTOP HEADER */}
                {isDesktop && (
                  <div className="grid grid-cols-[40%_30%_30%] items-center border-b border-app-border bg-slate-50/70 py-3 text-[10px] font-black uppercase tracking-[0.14em] text-slate-500">
                    <div className="px-6">Área</div>
                    <div className="px-5 text-center">Primer periodo</div>
                    <div className="px-5 text-center">Segundo periodo</div>
                  </div>
                )}

                <div className="divide-y divide-app-border">
                  {grupo.areas.map(({ nombre, p1, p2 }) => (
                    <div key={`${grupo.key}-${nombre}`}>
                      {isDesktop ? (
                        <div className="grid grid-cols-[40%_30%_30%] items-center py-4 transition hover:bg-slate-50/70">
                          <div className="min-w-0 px-6">
                            <div className="text-sm font-black uppercase leading-5 text-slate-900">
                              {nombre}
                            </div>
                          </div>

                          <div className="flex min-w-0 justify-center px-5">
                            <CeldaPeriodoHistorial asig={p1} currentUserId={currentUserId} />
                          </div>

                          <div className="flex min-w-0 justify-center px-5">
                            <CeldaPeriodoHistorial asig={p2} currentUserId={currentUserId} />
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3 p-4">
                          <h3 className="text-sm font-black uppercase text-slate-900 leading-snug">{nombre}</h3>
                          <div className="grid grid-cols-2 gap-3">
                            <div className="min-w-0 space-y-1">
                              <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">1er Periodo</p>
                              <CeldaPeriodoHistorial asig={p1} currentUserId={currentUserId} align="start" />
                            </div>
                            <div className="min-w-0 space-y-1">
                              <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">2do Periodo</p>
                              <CeldaPeriodoHistorial asig={p2} currentUserId={currentUserId} align="start" />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
