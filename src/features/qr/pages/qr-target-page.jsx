import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/form/input';
import { Label } from '@/components/form/label';
import { Spinner } from '@/components/ui/spinner';
import { Icon } from '@/components/ui/icon';
import { Card, CardBody } from '@/components/ui/card';
import { notify } from '@/components/notification/adaptive-notify';
import { qrApi } from '../api/qr-api';
import {
  buildLoginRedirectState,
  canAccessMisAuditorias,
  getAuthorizedFallbackRoute,
  resolveQrTargetFlow,
  unwrapQrResolution,
} from '../utils/qr-target-flow';

export function QrTargetPage() {
  const { codigo: codigoParam } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, status: authStatus, isAuthenticated } = useAuth();
  const usuario = isAuthenticated ? user : null;
  const loginState = buildLoginRedirectState(location);

  const [codigoInput, setCodigoInput] = useState(codigoParam ?? '');
  const [loading, setLoading] = useState(!!codigoParam);
  const [resolution, setResolution] = useState(null);
  const [error, setError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    setCodigoInput(codigoParam ?? '');
  }, [codigoParam]);

  useEffect(() => {
    if (!codigoParam) {
      setLoading(false);
      setResolution(null);
      setError(null);
      return;
    }

    // Esperar a que AuthProvider termine de comprobar la sesión antes de resolver el QR
    // para no interpretar prematuramente al usuario como no autenticado.
    if (authStatus === 'loading') {
      setLoading(true);
      return;
    }

    let active = true;
    setLoading(true);
    setResolution(null);
    setError(null);

    qrApi
      .resolverCodigo(codigoParam)
      .then((rawRes) => {
        if (!active) return;
        const payload = unwrapQrResolution(rawRes);
        setResolution(payload);

        const nextFlow = resolveQrTargetFlow({
          codigoParam,
          authStatus,
          user: usuario,
          isAuthenticated,
          resolution: payload,
          error: null,
        });

        if (nextFlow.view === 'redirect_audit') {
          navigate(nextFlow.redirectTo, { replace: true });
          return;
        }

        if (nextFlow.view === 'redirect_fallback') {
          if (nextFlow.notice) {
            notify.info(nextFlow.notice);
          }
          navigate(nextFlow.redirectTo, { replace: true });
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err || new Error('No se pudo verificar el código QR.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [codigoParam, authStatus, isAuthenticated, usuario, navigate, retryCount]);

  const flow = useMemo(() => {
    if (loading || authStatus === 'loading') {
      return { view: codigoParam ? 'loading' : 'manual_input' };
    }
    return resolveQrTargetFlow({
      codigoParam,
      authStatus,
      user: usuario,
      isAuthenticated,
      resolution,
      error,
    });
  }, [authStatus, codigoParam, error, isAuthenticated, loading, resolution, usuario]);

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const cleanCode = codigoInput.trim().toUpperCase();
    if (!cleanCode) return;
    navigate(`/q/${encodeURIComponent(cleanCode)}`);
  };

  const handleRetry = useCallback(() => {
    setRetryCount((count) => count + 1);
  }, []);

  // 1. Sin código en URL (Ingreso manual)
  if (flow.view === 'manual_input') {
    const fallbackRoute = usuario ? getAuthorizedFallbackRoute(usuario) : null;
    const esAuditor = usuario ? canAccessMisAuditorias(usuario) : false;

    return (
      <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-app-surface p-5">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(30,132,115,0.18),transparent_28%),radial-gradient(circle_at_85%_18%,rgba(244,158,72,0.16),transparent_24%),linear-gradient(135deg,#f8fafc,#eef4f1_45%,#fff7ed)]" />
        <Card className="relative z-10 w-full max-w-md border-white/70 bg-white/80 shadow-2xl shadow-slate-950/10 backdrop-blur-2xl rounded-3xl">
          <CardBody className="p-6 sm:p-8 space-y-5">
            <div className="text-center space-y-2">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-marca-primario/10 text-marca-primario">
                <Icon name="qr_code_scanner" size="24px" />
              </div>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-marca-acento">AUDITORÍA 5S</p>
              <h1 className="text-2xl font-black text-slate-950">Ingreso por código de área</h1>
              <p className="text-xs text-slate-500 font-semibold leading-relaxed">
                Ingresa el código alfanumérico impreso en la hoja del área para acceder a la auditoría.
              </p>
            </div>

            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div>
                <Label required>Código del área</Label>
                <Input
                  type="text"
                  placeholder="Ej. K7M4-Q9X2"
                  value={codigoInput}
                  onChange={(e) => setCodigoInput(e.target.value)}
                  className="font-mono uppercase text-center tracking-widest text-base font-bold h-11"
                  required
                  autoFocus
                />
              </div>

              <Button
                type="submit"
                variant="primario"
                className="w-full h-11 font-bold text-sm"
                icon="arrow_forward"
                disabled={!codigoInput.trim()}
              >
                Continuar
              </Button>
            </form>

            <div className="border-t border-slate-100 pt-4 text-center">
              {fallbackRoute ? (
                <Link to={fallbackRoute} className="text-xs font-bold text-slate-600 hover:text-slate-900 underline">
                  {esAuditor ? 'Ir a Mis Auditorías' : 'Ir al Inicio'}
                </Link>
              ) : (
                <Link to="/login" state={loginState} className="text-xs font-bold text-slate-500 hover:text-slate-800 underline">
                  ¿Tienes una cuenta? Inicia sesión aquí
                </Link>
              )}
            </div>
          </CardBody>
        </Card>
      </main>
    );
  }

  // 2. Estado cargando o transición automática
  if (flow.view === 'loading' || flow.view === 'redirect_audit' || flow.view === 'redirect_fallback') {
    return (
      <main className="relative flex min-h-dvh items-center justify-center bg-app-surface p-5">
        <div className="flex flex-col items-center gap-3 text-center">
          <Spinner size="lg" className="text-marca-primario" />
          <p className="text-sm font-bold text-slate-600 uppercase tracking-wide">
            {flow.view === 'redirect_audit'
              ? 'Abriendo auditoría...'
              : flow.view === 'redirect_fallback'
                ? 'Redirigiendo...'
                : 'Verificando código del área...'}
          </p>
        </div>
      </main>
    );
  }

  // 3. Error (404 código inválido vs error de red / 5xx recuperable)
  if (flow.view === 'error') {
    const isNotFound = flow.errorKind === 'not_found';

    return (
      <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-app-surface p-5">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(30,132,115,0.18),transparent_28%),radial-gradient(circle_at_85%_18%,rgba(244,158,72,0.16),transparent_24%),linear-gradient(135deg,#f8fafc,#eef4f1_45%,#fff7ed)]" />
        <Card className="relative z-10 w-full max-w-md border-white/70 bg-white/80 shadow-2xl shadow-slate-950/10 backdrop-blur-2xl rounded-3xl">
          <CardBody className="p-6 text-center space-y-4">
            <div className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl ${isNotFound ? 'bg-rose-100 text-rose-600' : 'bg-amber-100 text-amber-700'}`}>
              <Icon name={isNotFound ? 'qr_code_2' : 'cloud_off'} size="24px" />
            </div>
            <h1 className="text-xl font-black text-slate-950">
              {isNotFound ? 'Código QR no válido' : 'No se pudo verificar el área'}
            </h1>
            <p className={`text-sm font-bold p-3 rounded-2xl border ${isNotFound ? 'text-rose-700 bg-rose-50 border-rose-100' : 'text-amber-900 bg-amber-50 border-amber-200'}`}>
              {flow.error}
            </p>
            <div className="pt-2 space-y-2.5">
              {!isNotFound && (
                <Button
                  type="button"
                  variant="primario"
                  onClick={handleRetry}
                  className="w-full font-bold text-xs"
                  icon="refresh"
                >
                  Reintentar
                </Button>
              )}

              {flow.fallbackRoute && (
                <Button
                  as={Link}
                  to={flow.fallbackRoute}
                  variant={isNotFound ? 'primario' : 'outline'}
                  className="w-full font-bold text-xs"
                  icon={flow.canGoMisAuditorias ? 'fact_check' : 'home'}
                >
                  {flow.canGoMisAuditorias ? 'Ir a Mis Auditorías' : 'Ir al Inicio'}
                </Button>
              )}

              <Button
                variant="outline"
                onClick={() => navigate('/q')}
                className="w-full font-bold text-xs"
                icon="search"
              >
                Escribir otro código
              </Button>

              {!usuario && (
                <div className="border-t border-slate-100 pt-3">
                  <Link to="/login" state={loginState} className="text-xs font-bold text-slate-500 hover:text-slate-800 underline">
                    ¿Eres auditor registrado? Inicia sesión aquí
                  </Link>
                </div>
              )}
            </div>
          </CardBody>
        </Card>
      </main>
    );
  }

  // 4. Usuario Autenticado con múltiples asignaciones disponibles
  if (flow.view === 'multiple_assignments') {
    const { area, asignaciones, fallbackRoute } = flow;
    return (
      <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-app-surface p-5">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(30,132,115,0.18),transparent_28%),radial-gradient(circle_at_85%_18%,rgba(244,158,72,0.16),transparent_24%),linear-gradient(135deg,#f8fafc,#eef4f1_45%,#fff7ed)]" />
        <Card className="relative z-10 w-full max-w-md border-white/70 bg-white/80 shadow-2xl shadow-slate-950/10 backdrop-blur-2xl rounded-3xl">
          <CardBody className="p-6 space-y-4">
            <div className="text-center">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-marca-acento">ÁREA VERIFICADA</p>
              <h1 className="text-2xl font-black text-slate-950">{area.nombre}</h1>
              <p className="text-xs text-slate-500 font-semibold mt-1">
                Tienes más de una auditoría asignada para esta área. Selecciona cuál deseas realizar:
              </p>
            </div>

            <div className="space-y-2">
              {asignaciones.map((asig) => (
                <Button
                  key={asig.id}
                  variant="outline"
                  onClick={() => navigate(`/auditorias/${asig.id}/realizar`)}
                  className="w-full justify-between h-auto p-3.5 text-left border-slate-200 hover:border-marca-primario rounded-2xl"
                >
                  <div>
                    <span className="block text-xs font-black uppercase text-slate-900">
                      {asig.anio} · Mes {asig.mes} · Periodo {asig.periodo}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">
                      Vence: {asig.reabiertaHasta && new Date(asig.reabiertaHasta) > new Date() ? 'Hoy 23:59' : new Date(asig.venceEn).toLocaleDateString('es-MX')}
                    </span>
                  </div>
                  <Icon name="chevron_right" size="18px" className="text-slate-400" />
                </Button>
              ))}
            </div>

            {fallbackRoute && (
              <div className="border-t border-slate-100 pt-3 text-center">
                <Link to={fallbackRoute} className="text-xs font-bold text-slate-500 hover:text-slate-800 underline">
                  Ver todas mis auditorías
                </Link>
              </div>
            )}
          </CardBody>
        </Card>
      </main>
    );
  }

  // 5. Usuario sin sesión (explicar que debe iniciar sesión, preservando location en state.from)
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-app-surface p-5">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(30,132,115,0.18),transparent_28%),radial-gradient(circle_at_85%_18%,rgba(244,158,72,0.16),transparent_24%),linear-gradient(135deg,#f8fafc,#eef4f1_45%,#fff7ed)]" />
      <Card className="relative z-10 w-full max-w-md border-white/70 bg-white/80 shadow-2xl shadow-slate-950/10 backdrop-blur-2xl rounded-3xl">
        <CardBody className="p-6 sm:p-7 text-center space-y-5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-marca-primario/10 text-marca-primario">
            <Icon name="login" size="24px" />
          </div>

          <div className="space-y-1.5">
            {flow.area?.nombre && (
              <span className="inline-block bg-emerald-100 border border-emerald-200 text-emerald-800 text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                Área identificada
              </span>
            )}
            <h1 className="text-xl sm:text-2xl font-black text-slate-950 pt-1">
              {flow.area?.nombre || 'Auditorías 5S'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 font-semibold leading-relaxed">
              Inicia sesión con tu cuenta para consultar tus auditorías y acceder a la evaluación de esta área.
            </p>
          </div>

          <div className="space-y-2.5">
            <Button
              as={Link}
              to="/login"
              state={loginState}
              variant="primario"
              className="w-full h-11 font-bold text-sm"
              icon="login"
            >
              Iniciar sesión
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/q')}
              className="w-full font-bold text-xs"
              icon="search"
            >
              Ingresar otro código
            </Button>
          </div>
        </CardBody>
      </Card>
    </main>
  );
}
