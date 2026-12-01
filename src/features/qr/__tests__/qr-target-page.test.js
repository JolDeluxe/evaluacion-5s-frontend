import { describe, expect, it } from 'bun:test';
import { ROLES } from '@/config/navigation-config';
import {
  buildLoginRedirectState,
  canAccessMisAuditorias,
  getAuthorizedFallbackRoute,
  resolveQrTargetFlow,
  unwrapQrResolution,
} from '../utils/qr-target-flow';

const AREA_OMEGA = {
  id: 3,
  nombre: 'OFICINA DE LOGISTICA - VIGILANCIA OMEGA - RECEPCION OMEGA',
  tipo: 'OPERATIVA',
  activo: true,
  codigoVerificacion: 'O1IIILGPP3',
};

const AUDITOR_RAUL = {
  id: 15,
  nombre: 'RAÚL HERNÁNDEZ',
  nombreUsuario: 'raul.hernandez',
  rol: ROLES.AUDITOR,
};

const VISUALIZADOR_USER = {
  id: 40,
  nombre: 'USUARIO VISUALIZADOR',
  nombreUsuario: 'viz.user',
  rol: ROLES.VISUALIZADOR,
};

describe('QrTargetPage - Flujo UX de acceso mediante QR (/q/:codigo)', () => {
  it('1. Una asignación: redirige directamente a /auditorias/:id/realizar', () => {
    const backendResponse = {
      datos: {
        disponible: true,
        area: AREA_OMEGA,
        asignacionesDisponibles: [
          {
            id: 232,
            objetivoAuditoriaId: 510,
            anio: 2026,
            mes: 11,
            periodo: 2,
            venceEn: '2026-11-30T23:59:59.999Z',
          },
        ],
      },
    };

    const payload = unwrapQrResolution(backendResponse);
    expect(payload.disponible).toBe(true);

    const flow = resolveQrTargetFlow({
      codigoParam: 'O1IIILGPP3',
      authStatus: 'authenticated',
      user: AUDITOR_RAUL,
      isAuthenticated: true,
      resolution: payload,
      error: null,
    });

    expect(flow.view).toBe('redirect_audit');
    expect(flow.redirectTo).toBe('/auditorias/232/realizar');
    expect(flow.area.id).toBe(3);
  });

  it('2. Varias asignaciones: muestra selector de auditorías disponibles', () => {
    const backendResponse = {
      datos: {
        disponible: true,
        area: AREA_OMEGA,
        asignacionesDisponibles: [
          { id: 231, anio: 2026, mes: 11, periodo: 1, venceEn: '2026-11-15T23:59:59.999Z' },
          { id: 232, anio: 2026, mes: 11, periodo: 2, venceEn: '2026-11-30T23:59:59.999Z' },
        ],
      },
    };

    const flow = resolveQrTargetFlow({
      codigoParam: 'O1IIILGPP3',
      authStatus: 'authenticated',
      user: AUDITOR_RAUL,
      isAuthenticated: true,
      resolution: backendResponse,
      error: null,
    });

    expect(flow.view).toBe('multiple_assignments');
    expect(flow.asignaciones).toHaveLength(2);
    expect(flow.fallbackRoute).toBe('/mis-auditorias');
  });

  it('3. Cero asignaciones: redirige a /mis-auditorias con aviso informativo', () => {
    const backendResponse = {
      datos: {
        disponible: true,
        area: AREA_OMEGA,
        asignacionesDisponibles: [],
      },
    };

    const flow = resolveQrTargetFlow({
      codigoParam: 'O1IIILGPP3',
      authStatus: 'authenticated',
      user: AUDITOR_RAUL,
      isAuthenticated: true,
      resolution: backendResponse,
      error: null,
    });

    expect(flow.view).toBe('redirect_fallback');
    expect(flow.redirectTo).toBe('/mis-auditorias');
    expect(flow.notice).toContain('No tienes auditorías pendientes en esta área');
  });

  it('4. Periodo completado o área sin disponibilidad: redirige a /mis-auditorias con aviso informativo', () => {
    const backendCompleted = {
      datos: {
        disponible: false,
        motivo: 'El área no tiene auditorías disponibles para el periodo actual.',
        area: AREA_OMEGA,
        asignacionesDisponibles: [],
      },
    };

    const flow = resolveQrTargetFlow({
      codigoParam: 'O1IIILGPP3',
      authStatus: 'authenticated',
      user: AUDITOR_RAUL,
      isAuthenticated: true,
      resolution: backendCompleted,
      error: null,
    });

    expect(flow.view).toBe('redirect_fallback');
    expect(flow.redirectTo).toBe('/mis-auditorias');
    expect(flow.notice).toContain('Esta área no tiene auditorías pendientes en este periodo');
  });

  it('5. VISUALIZADOR sin acceso a Mis Auditorías: redirige a su página principal autorizada (/inicio)', () => {
    expect(canAccessMisAuditorias(VISUALIZADOR_USER)).toBe(false);
    expect(getAuthorizedFallbackRoute(VISUALIZADOR_USER)).toBe('/inicio');

    const flowNoAssign = resolveQrTargetFlow({
      codigoParam: 'O1IIILGPP3',
      authStatus: 'authenticated',
      user: VISUALIZADOR_USER,
      isAuthenticated: true,
      resolution: { datos: { disponible: true, area: AREA_OMEGA, asignacionesDisponibles: [] } },
      error: null,
    });

    expect(flowNoAssign.view).toBe('redirect_fallback');
    expect(flowNoAssign.redirectTo).toBe('/inicio');
    expect(flowNoAssign.redirectTo).not.toBe('/mis-auditorias');

    const flowCompleted = resolveQrTargetFlow({
      codigoParam: 'O1IIILGPP3',
      authStatus: 'authenticated',
      user: VISUALIZADOR_USER,
      isAuthenticated: true,
      resolution: { datos: { disponible: false, area: AREA_OMEGA, asignacionesDisponibles: [] } },
      error: null,
    });

    expect(flowCompleted.view).toBe('redirect_fallback');
    expect(flowCompleted.redirectTo).toBe('/inicio');
  });

  it('6. Sin sesión: muestra pantalla con botón de login, preserva ruta y no activa invitado público', () => {
    const flow = resolveQrTargetFlow({
      codigoParam: 'O1IIILGPP3',
      authStatus: 'noAuth',
      user: null,
      isAuthenticated: false,
      resolution: { datos: { disponible: true, area: AREA_OMEGA, asignacionesDisponibles: [] } },
      error: null,
    });

    expect(flow.view).toBe('login_required');
    expect(flow.area.nombre).toBe(AREA_OMEGA.nombre);

    const loginState = buildLoginRedirectState({ pathname: '/q/O1IIILGPP3', search: '', hash: '' });
    expect(loginState).toEqual({
      from: { pathname: '/q/O1IIILGPP3', search: '', hash: '' },
    });
  });

  it('7. Sesión en carga: permanece en loading y no redirige prematuramente', () => {
    const flow = resolveQrTargetFlow({
      codigoParam: 'O1IIILGPP3',
      authStatus: 'loading',
      user: null,
      isAuthenticated: false,
      resolution: { datos: { disponible: true, area: AREA_OMEGA, asignacionesDisponibles: [] } },
      error: null,
    });

    expect(flow.view).toBe('loading');
  });

  it('8. QR inválido (404): muestra mensaje claro de código inválido sin redirigir a Mis Auditorías', () => {
    const err404 = { status: 404, message: 'Código de área no válido' };

    const flowAuth = resolveQrTargetFlow({
      codigoParam: 'NO-EXISTE',
      authStatus: 'authenticated',
      user: AUDITOR_RAUL,
      isAuthenticated: true,
      resolution: null,
      error: err404,
    });

    expect(flowAuth.view).toBe('error');
    expect(flowAuth.errorKind).toBe('not_found');
    expect(flowAuth.error).toBe('Código de área no válido');
    expect(flowAuth.fallbackRoute).toBe('/mis-auditorias');
    expect(flowAuth.canGoMisAuditorias).toBe(true);
  });

  it('9. Error de red o 5xx: muestra error recuperable, sin falsa redirección', () => {
    const networkErr = { isNetworkError: true, status: 0, message: 'Failed to fetch' };
    const flowNet = resolveQrTargetFlow({
      codigoParam: 'O1IIILGPP3',
      authStatus: 'authenticated',
      user: AUDITOR_RAUL,
      isAuthenticated: true,
      resolution: null,
      error: networkErr,
    });

    expect(flowNet.view).toBe('error');
    expect(flowNet.errorKind).toBe('recoverable');
    expect(flowNet.error).toContain('No hay conexión');
    expect(flowNet.fallbackRoute).toBe('/mis-auditorias');

    const serverErr = { status: 503, message: 'Servicio no disponible' };
    const flow5xx = resolveQrTargetFlow({
      codigoParam: 'O1IIILGPP3',
      authStatus: 'authenticated',
      user: VISUALIZADOR_USER,
      isAuthenticated: true,
      resolution: null,
      error: serverErr,
    });

    expect(flow5xx.view).toBe('error');
    expect(flow5xx.errorKind).toBe('recoverable');
    expect(flow5xx.fallbackRoute).toBe('/inicio');
    expect(flow5xx.canGoMisAuditorias).toBe(false);
  });

  it('10. Recuperación después del login: regresa a /q/:codigo y continúa resolución', () => {
    const loginState = buildLoginRedirectState({ pathname: '/q/O1IIILGPP3', search: '', hash: '' });
    const targetAfterLogin = `${loginState.from.pathname}${loginState.from.search}${loginState.from.hash}`;
    expect(targetAfterLogin).toBe('/q/O1IIILGPP3');

    const flowAfterLogin = resolveQrTargetFlow({
      codigoParam: 'O1IIILGPP3',
      authStatus: 'authenticated',
      user: AUDITOR_RAUL,
      isAuthenticated: true,
      resolution: {
        datos: {
          disponible: true,
          area: AREA_OMEGA,
          asignacionesDisponibles: [{ id: 232, anio: 2026, mes: 11, periodo: 2 }],
        },
      },
      error: null,
    });

    expect(flowAfterLogin.view).toBe('redirect_audit');
    expect(flowAfterLogin.redirectTo).toBe('/auditorias/232/realizar');
  });

  it('11. El escaneo inicial no evita el segundo escaneo de VerificacionQrModal', () => {
    const flow = resolveQrTargetFlow({
      codigoParam: 'O1IIILGPP3',
      authStatus: 'authenticated',
      user: AUDITOR_RAUL,
      isAuthenticated: true,
      resolution: {
        datos: {
          disponible: true,
          area: AREA_OMEGA,
          asignacionesDisponibles: [{ id: 232, anio: 2026, mes: 11, periodo: 2 }],
        },
      },
      error: null,
    });

    // La URL destino no incluye ni pre-autoriza codigoVerificacion ni bypass de VerificacionQrModal
    expect(flow.redirectTo).toBe('/auditorias/232/realizar');
    expect(flow.redirectTo).not.toContain('codigoVerificacion');
    expect(flow.redirectTo).not.toContain('O1IIILGPP3');
  });

  it('12. No se puede acceder a auditorías ajenas (backend filtra asignaciones por auditorId)', () => {
    const otroAuditor = {
      id: 99,
      nombre: 'OTRO AUDITOR',
      nombreUsuario: 'otro.auditor',
      rol: ROLES.AUDITOR,
    };

    const flow = resolveQrTargetFlow({
      codigoParam: 'O1IIILGPP3',
      authStatus: 'authenticated',
      user: otroAuditor,
      isAuthenticated: true,
      resolution: {
        datos: {
          disponible: true,
          area: AREA_OMEGA,
          asignacionesDisponibles: [],
        },
      },
      error: null,
    });

    expect(flow.view).toBe('redirect_fallback');
    expect(flow.redirectTo).toBe('/mis-auditorias');
    expect(flow.asignaciones).toHaveLength(0);
  });
});
