import { useCallback, useEffect, useState } from 'react';
import { resultadosApi } from '@/features/resultados/api/resultados-api';

export function useListadoResultadosAreas({ mes, anio, enabled = true }) {
  const [state, setState] = useState({
    loading: true,
    error: null,
    data: null,
  });

  const fetchData = useCallback(async () => {
    if (!enabled) return;
    setState((current) => ({ ...current, loading: true, error: null }));
    try {
      const params = anio ? { anio } : { mes };
      const data = await resultadosApi.obtenerAreas(params);
      setState({ loading: false, error: null, data });
    } catch (error) {
      setState({
        loading: false,
        error: error?.message || 'No se pudieron cargar las áreas.',
        data: null,
      });
    }
  }, [enabled, mes, anio]);

  useEffect(() => {
    if (enabled) fetchData();
  }, [enabled, fetchData]);

  return { ...state, refetch: fetchData };
}
