import { AUDIT_VIEW_ROLES, getHomeForRole } from '@/config/navigation-config';

export function unwrapQrResolution(response) {
  return response?.datos ?? response ?? {};
}

export function canAccessMisAuditorias(user) {
  return Boolean(user?.rol && AUDIT_VIEW_ROLES.includes(user.rol));
}

export function getAuthorizedFallbackRoute(user) {
  return canAccessMisAuditorias(user) ? '/mis-auditorias' : getHomeForRole(user?.rol);
}

export function classifyQrError(error) {
  if (!error) return null;

  const status = Number(error?.status ?? error?.statusCode ?? 0);
  const isNetwork = Boolean(error?.isNetworkError);

  if (status === 404) {
    return {
      errorKind: 'not_found',
      message: typeof error === 'string'
        ? error
        : error?.message || 'El código QR no es válido o no corresponde a un área registrada.',
    };
  }

  if (isNetwork || status >= 500 || status === 0) {
    return {
      errorKind: 'recoverable',
      message: isNetwork
        ? 'No hay conexión con el servidor. Revisa tu red e inténtalo de nuevo.'
        : (typeof error === 'string' ? error : error?.message || 'Ocurrió un problema temporal al verificar el QR. Intenta nuevamente.'),
    };
  }

  return {
    errorKind: 'recoverable',
    message: typeof error === 'string' ? error : error?.message || 'No se pudo verificar el código QR.',
  };
}

export function resolveQrTargetFlow({
  codigoParam,
  authStatus,
  user,
  isAuthenticated,
  resolution,
  error,
}) {
  if (!codigoParam) {
    return { view: 'manual_input' };
  }

  if (authStatus === 'loading' || (!resolution && !error)) {
    return { view: 'loading' };
  }

  const autenticado = Boolean(isAuthenticated ?? (authStatus === 'authenticated' && user));
  const payload = unwrapQrResolution(resolution);
  const area = payload?.area ?? null;
  const asignaciones = Array.isArray(payload?.asignacionesDisponibles)
    ? payload.asignacionesDisponibles
    : [];

  if (error) {
    const classified = classifyQrError(error);
    return {
      view: 'error',
      errorKind: classified.errorKind,
      error: classified.message,
      area,
      fallbackRoute: autenticado && user ? getAuthorizedFallbackRoute(user) : null,
      canGoMisAuditorias: autenticado && user ? canAccessMisAuditorias(user) : false,
    };
  }

  // Usuario sin sesión: nunca activar invitado público ni redirigir sin contexto.
  if (!autenticado || !user) {
    return {
      view: 'login_required',
      area,
      disponible: Boolean(payload?.disponible),
      motivo: payload?.motivo ?? null,
    };
  }

  const fallbackRoute = getAuthorizedFallbackRoute(user);
  const esAuditor = canAccessMisAuditorias(user);

  // Periodo completado o área sin disponibilidad para el usuario autenticado
  if (!payload?.disponible || !area) {
    return {
      view: 'redirect_fallback',
      redirectTo: fallbackRoute,
      notice: esAuditor
        ? 'Esta área no tiene auditorías pendientes en este periodo. Aquí puedes consultar tus auditorías.'
        : 'Esta área no tiene auditorías pendientes en este periodo.',
      area,
      asignaciones: [],
    };
  }

  if (asignaciones.length === 1) {
    return {
      view: 'redirect_audit',
      redirectTo: `/auditorias/${asignaciones[0].id}/realizar`,
      area,
      asignaciones,
    };
  }

  if (asignaciones.length > 1) {
    return {
      view: 'multiple_assignments',
      area,
      asignaciones,
      fallbackRoute,
    };
  }

  // Cero asignaciones para el usuario autenticado
  return {
    view: 'redirect_fallback',
    redirectTo: fallbackRoute,
    notice: esAuditor
      ? 'No tienes auditorías pendientes en esta área. Aquí puedes consultar tus auditorías.'
      : 'No tienes auditorías asignadas en esta área.',
    area,
    asignaciones: [],
  };
}

export function buildLoginRedirectState(location) {
  if (!location?.pathname) return undefined;
  return {
    from: {
      pathname: location.pathname,
      search: location.search || '',
      hash: location.hash || '',
    },
  };
}
