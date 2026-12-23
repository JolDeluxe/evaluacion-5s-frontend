import { useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router';

import { useAuth } from '@/features/auth/hooks/use-auth';
import { useIsDesktop } from '@/hooks/useMediaQuery';
import { useResultadosGeneral } from '@/features/resultados/hooks/use-resultados-general';
import { useListadoResultadosAreas } from '@/features/resultados/hooks/use-listado-resultados-areas';
import { ResultadosDesktop } from '@/features/resultados/views/resultados-desktop';
import { ResultadosMobile } from '@/features/resultados/views/resultados-mobile';
import { ResultadosHeader } from '@/features/resultados/components/shared/resultados-header';
import { ResultadosError, ResultadosLoading } from '@/features/resultados/components/shared/resultados-states';
import { getDefaultMonthKey, normalizeMonthKey } from '@/features/resultados/utils/resultados-format';
import { notify } from '@/components/notification/adaptive-notify';
import { resultadosApi } from '@/features/resultados/api/resultados-api';
import { canViewRestrictedResultSections } from '@/features/resultados/utils/resultados-permissions';

export function ResultadosPage() {
  const { user } = useAuth();
  const isDesktop = useIsDesktop();
  const location = useLocation();
  const navigate = useNavigate();
  const { anio, mes: mesRuta } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  const canViewGeneral = true;
  const canViewDetails = canViewRestrictedResultSections(user?.rol);
  const activeView = location.pathname.includes('/resultados/general') ? 'general' : 'areas';
  const isYearlyAreasMode = activeView === 'areas' && !canViewDetails;
  const fallbackMonth = getDefaultMonthKey();
  const anioActual = new Date().getFullYear();

  const tipo = searchParams.get('tipo') || 'mes';
  const mes = normalizeMonthKey(searchParams.get('mes'), fallbackMonth);
  const anioQuery = searchParams.get('anio');
  const parsedAnioAreas = parseInt(anioQuery || String(anioActual), 10);
  const anioAreas = Number.isInteger(parsedAnioAreas) && parsedAnioAreas >= 2020 && parsedAnioAreas <= 2100
    ? parsedAnioAreas
    : anioActual;
  const trimestreQuery = searchParams.get('trimestre');
  const semestreQuery = searchParams.get('semestre');

  useEffect(() => {
    if (anio && mesRuta) {
      const legacyMonth = `${anio}-${String(mesRuta).padStart(2, '0')}`;
      navigate(`/resultados/general?mes=${normalizeMonthKey(legacyMonth)}`, { replace: true });
      return;
    }

    if (isYearlyAreasMode) {
      if (searchParams.get('anio') !== String(anioAreas) || searchParams.get('mes')) {
        setSearchParams({ anio: String(anioAreas) }, { replace: true });
      }
      return;
    }

    if (searchParams.get('mes') !== mes) {
      const next = new URLSearchParams(searchParams);
      next.set('mes', mes);
      setSearchParams(next, { replace: true });
    }
  }, [anio, anioAreas, isYearlyAreasMode, mes, mesRuta, navigate, searchParams, setSearchParams]);

  const shouldLoadGeneral = activeView === 'general';
  const shouldLoadAreas = activeView !== 'general';
  const generalState = useResultadosGeneral({
    tipo,
    mes,
    anio: anioQuery,
    trimestre: trimestreQuery,
    semestre: semestreQuery,
    enabled: shouldLoadGeneral,
  });
  const areasState = useListadoResultadosAreas({
    mes: isYearlyAreasMode ? undefined : mes,
    anio: isYearlyAreasMode ? anioAreas : undefined,
    enabled: shouldLoadAreas,
  });
  const state = activeView === 'general' ? generalState : areasState;

  const View = useMemo(() => (isDesktop ? ResultadosDesktop : ResultadosMobile), [isDesktop]);

  const handleMonthChange = (nextMonth) => {
    const next = normalizeMonthKey(nextMonth, mes);
    setSearchParams({ mes: next });
  };

  const handleAnioAreasChange = (nextAnio) => {
    setSearchParams({ anio: String(nextAnio) });
  };

  const handleRangoChange = (newParams) => {
    const params = new URLSearchParams();
    Object.entries(newParams).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        params.set(k, String(v));
      }
    });
    setSearchParams(params);
  };

  return (
    <section className="space-y-5 pt-4 sm:pt-0">
      <ResultadosHeader
        mes={mes}
        onMesChange={handleMonthChange}
        activeView={activeView}
        canViewGeneral={canViewGeneral}
        isYearlyAreasMode={isYearlyAreasMode}
        anioAreas={anioAreas}
        onAnioAreasChange={handleAnioAreasChange}
        rangoParams={{ tipo, mes, anio: anioQuery, trimestre: trimestreQuery, semestre: semestreQuery }}
        onRangoChange={handleRangoChange}
        searchParamsStr={searchParams.toString()}
        data={state.data}
      />

      {state.loading ? (
        <ResultadosLoading />
      ) : state.error ? (
        <ResultadosError message={state.error} />
      ) : (
        <View vista={activeView} data={state.data} mes={mes} canViewDetails={canViewDetails} />
      )}
    </section>
  );
}
