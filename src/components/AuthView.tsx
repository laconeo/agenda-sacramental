import React, { useState } from 'react';
import { LogIn, UserPlus, Clock, AlertCircle, CheckCircle2, Building2 } from 'lucide-react';
import type { Unit, UserAccount, UserStatus } from '../types.ts';
import { createId } from '../lib/dates.ts';
import { isSupabaseConfigured } from '../lib/supabase.ts';
import { registerDb, sendPasswordResetDb, signInDb, updatePasswordDb } from '../lib/db.ts';

interface AuthViewProps {
  units: Unit[];
  users: UserAccount[];
  schemaError?: string;
  recoveryMode?: boolean;
  onRecoveryComplete?: () => void;
  onLoginSuccess: (user: UserAccount) => void;
  onRegisterUser: (user: UserAccount) => void;
}

type AuthMode = 'login' | 'register' | 'forgot' | 'update-password';

export function AuthView({
  units,
  users,
  schemaError,
  recoveryMode,
  onRecoveryComplete,
  onLoginSuccess,
  onRegisterUser,
}: AuthViewProps) {
  const [mode, setMode] = useState<AuthMode>(recoveryMode ? 'update-password' : 'login');
  const [busy, setBusy] = useState(false);

  // Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Register state
  const [fullName, setFullName] = useState('');
  const [calling, setCalling] = useState('');
  const [unitId, setUnitId] = useState<string>(units[0]?.id || '');

  const [feedback, setFeedback] = useState<{
    kind: 'error' | 'pending' | 'success';
    text: string;
  } | null>(null);

  const unitById = Object.fromEntries(units.map((u) => [u.id, u]));
  const selectedUnitId = unitId || units[0]?.id || '';

  React.useEffect(() => {
    if (recoveryMode) {
      setMode('update-password');
      setFeedback(null);
    }
  }, [recoveryMode]);

  async function handleForgotPassword(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    const res = await sendPasswordResetDb(email);
    setBusy(false);
    if (res.error) {
      setFeedback({ kind: 'error', text: res.error });
      return;
    }
    setFeedback({
      kind: 'success',
      text: 'Te enviamos un correo con el enlace para restablecer tu contraseña. Revisa tu bandeja de entrada o spam.',
    });
  }

  async function handleUpdatePassword(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (newPassword.length < 6) {
      setFeedback({ kind: 'error', text: 'La contraseña debe tener al menos 6 caracteres.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ kind: 'error', text: 'Las contraseñas no coinciden.' });
      return;
    }
    setBusy(true);
    const res = await updatePasswordDb(newPassword);
    setBusy(false);
    if (res.error) {
      setFeedback({ kind: 'error', text: res.error });
      return;
    }
    setNewPassword('');
    setConfirmPassword('');
    onRecoveryComplete?.();
    setMode('login');
    setFeedback({
      kind: 'success',
      text: 'Contraseña actualizada correctamente. Ya puedes iniciar sesión.',
    });
  }

  function switchMode(next: AuthMode) {
    setMode(next);
    setFeedback(null);
  }

  function showStatusMessage(status: UserStatus, uId: string) {
    const unitName = unitById[uId]?.name || 'tu unidad';
    if (status === 'pendiente') {
      setFeedback({
        kind: 'pending',
        text: `Tu registro para ${unitName} está pendiente de aprobación por el administrador.`,
      });
    } else if (status === 'rechazado') {
      setFeedback({
        kind: 'error',
        text: 'Tu solicitud de acceso fue rechazada por el administrador de la unidad.',
      });
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (isSupabaseConfigured) {
      setBusy(true);
      try {
        const res = await signInDb(email, password);
        if (res.error) {
          setFeedback({ kind: 'error', text: res.error });
          return;
        }
        if (res.status && res.status !== 'aprobado') {
          showStatusMessage(res.status, res.unitId || '');
          return;
        }
        if (res.user) {
          await onLoginSuccess(res.user);
        }
      } catch (err) {
        setFeedback({
          kind: 'error',
          text: err instanceof Error ? err.message : 'No se pudo iniciar sesión. Intenta nuevamente.',
        });
      } finally {
        setBusy(false);
      }
      return;
    }

    // Modo local JSON
    const normEmail = email.trim().toLowerCase();
    const found = users.find(
      (u) => u.email.trim().toLowerCase() === normEmail && u.password === password
    );

    if (!found) {
      setFeedback({ kind: 'error', text: 'Correo o contraseña incorrectos.' });
      return;
    }

    if (found.status !== 'aprobado') {
      showStatusMessage(found.status, found.unitId);
      return;
    }

    onLoginSuccess(found);
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    const normEmail = email.trim().toLowerCase();
    if (!fullName.trim()) {
      setFeedback({ kind: 'error', text: 'Ingresa tu nombre completo.' });
      return;
    }
    if (!normEmail) {
      setFeedback({ kind: 'error', text: 'Ingresa un correo electrónico válido.' });
      return;
    }
    if (password.length < 6) {
      setFeedback({ kind: 'error', text: 'La contraseña debe tener al menos 6 caracteres.' });
      return;
    }
    if (!selectedUnitId || !unitById[selectedUnitId]) {
      setFeedback({ kind: 'error', text: 'Selecciona la unidad a la que perteneces.' });
      return;
    }

    if (isSupabaseConfigured) {
      setBusy(true);
      const res = await registerDb({
        fullName,
        email: normEmail,
        password,
        calling,
        unitId: selectedUnitId,
      });
      setBusy(false);

      if (res.error) {
        setFeedback({ kind: 'error', text: res.error });
        return;
      }

      if (res.user?.status === 'aprobado') {
        onLoginSuccess(res.user);
        return;
      }

      setFeedback({
        kind: 'success',
        text: `Solicitud enviada para ${unitById[selectedUnitId].name}. Un administrador debe aprobar tu cuenta antes de que puedas ingresar.`,
      });
      setFullName('');
      setCalling('');
      setPassword('');
      return;
    }

    // Modo local JSON
    if (users.some((u) => u.email.trim().toLowerCase() === normEmail)) {
      setFeedback({
        kind: 'error',
        text: 'Ya existe una cuenta registrada con ese correo electrónico.',
      });
      return;
    }

    const newUser: UserAccount = {
      id: createId('usr'),
      fullName: fullName.trim(),
      email: normEmail,
      password,
      calling: calling.trim() || undefined,
      unitId: selectedUnitId,
      role: 'member',
      status: 'pendiente',
      createdAt: new Date().toISOString(),
    };

    onRegisterUser(newUser);
    setFeedback({
      kind: 'success',
      text: `Solicitud enviada para ${unitById[selectedUnitId].name}. Un administrador debe aprobar tu cuenta antes de que puedas ingresar.`,
    });
    setFullName('');
    setCalling('');
    setPassword('');
  }

  function fillDemoAdmin() {
    setMode('login');
    setEmail('admin@agenda.local');
    setPassword('admin123');
    setFeedback(null);
  }

  return (
    <div className="min-h-[100dvh] flex flex-col justify-center items-center px-4 py-8 bg-gradient-to-b from-[#006184] via-[#006184] to-[#F5F6F7] bg-[length:100%_220px] bg-no-repeat bg-[#F5F6F7]">
      <div className="w-full max-w-md bg-white border border-[#E2E5E9] border-t-4 border-t-[#8E6E30] rounded-2xl shadow-lg p-6">
        <div className="text-center mb-5">
          <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#8E6E30]">
            Gestión de Reuniones
          </div>
          <h1 className="font-serif text-2xl font-semibold text-[#004A66] mt-1">
            Agenda Sacramental
          </h1>
        </div>

        {schemaError && (
          <div className="mb-4 p-3 rounded-xl text-xs bg-amber-50 text-amber-900 border border-amber-200 leading-relaxed">
            <strong>Configuración de Supabase pendiente:</strong> {schemaError}. Ejecuta{' '}
            <code>supabase/schema.sql</code> en el SQL Editor y expón el esquema{' '}
            <code>agenda_sacramental</code> en <em>Project Settings &gt; API &gt; Exposed schemas</em>.
          </div>
        )}

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 bg-[#F0F2F5] p-1 rounded-xl mb-5">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`min-h-[40px] rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              mode === 'login'
                ? 'bg-white text-[#004A66] shadow-sm'
                : 'text-[#5C6670]'
            }`}
          >
            <LogIn className="w-4 h-4" />
            Ingresar
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`min-h-[40px] rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              mode === 'register'
                ? 'bg-white text-[#004A66] shadow-sm'
                : 'text-[#5C6670]'
            }`}
          >
            <UserPlus className="w-4 h-4" />
            Registrarse
          </button>
        </div>

        {feedback && (
          <div
            className={`mb-4 p-3 rounded-xl text-sm flex items-start gap-2.5 ${
              feedback.kind === 'error'
                ? 'bg-[#9B3A3A]/10 text-[#9B3A3A]'
                : feedback.kind === 'pending'
                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                : 'bg-[#1F6E51]/10 text-[#1F6E51]'
            }`}
          >
            {feedback.kind === 'error' && <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />}
            {feedback.kind === 'pending' && <Clock className="w-4 h-4 shrink-0 mt-0.5" />}
            {feedback.kind === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />}
            <span>{feedback.text}</span>
          </div>
        )}

        {mode === 'login' ? (
          <form onSubmit={handleLogin} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-[#5C6670] mb-1">
                Correo electrónico
              </label>
              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@correo.com"
                className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg focus:outline-2 focus:outline-[#006184]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C6670] mb-1">
                Contraseña
              </label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••"
                className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg focus:outline-2 focus:outline-[#006184]"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[46px] mt-1 bg-[#006184] hover:bg-[#004A66] active:bg-[#004A66] disabled:opacity-60 text-white font-semibold rounded-xl transition-colors cursor-pointer"
            >
              {busy ? 'Ingresando…' : 'Ingresar'}
            </button>

            {isSupabaseConfigured && (
              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                  className="text-xs font-medium text-[#006184] hover:underline cursor-pointer"
                >
                  ¿Olvidaste tu contraseña?
                </button>
              </div>
            )}

            {!isSupabaseConfigured && (
              <div className="pt-3 border-t border-[#ECEFF2] text-center">
                <p className="text-xs text-[#5C6670]">
                  Acceso de prueba (Administrador):
                </p>
                <button
                  type="button"
                  onClick={fillDemoAdmin}
                  className="mt-1 text-xs font-semibold text-[#006184] hover:underline cursor-pointer"
                >
                  Usar admin@agenda.local / admin123
                </button>
              </div>
            )}
          </form>
        ) : mode === 'forgot' ? (
          <form onSubmit={handleForgotPassword} className="space-y-3.5">
            <p className="text-xs text-[#5C6670]">
              Ingresa tu correo electrónico y te enviaremos un enlace para restablecer tu contraseña.
            </p>
            <div>
              <label className="block text-xs font-medium text-[#5C6670] mb-1">
                Correo electrónico
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@correo.com"
                className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg focus:outline-2 focus:outline-[#006184]"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[46px] mt-1 bg-[#006184] hover:bg-[#004A66] active:bg-[#004A66] disabled:opacity-60 text-white font-semibold rounded-xl transition-colors cursor-pointer"
            >
              {busy ? 'Enviando enlace…' : 'Enviar enlace de recuperación'}
            </button>
            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="text-xs font-medium text-[#006184] hover:underline cursor-pointer"
              >
                Volver a iniciar sesión
              </button>
            </div>
          </form>
        ) : mode === 'update-password' ? (
          <form onSubmit={handleUpdatePassword} className="space-y-3.5">
            <p className="text-xs text-[#5C6670]">
              Ingresa tu nueva contraseña para completar la recuperación de tu cuenta.
            </p>
            <div>
              <label className="block text-xs font-medium text-[#5C6670] mb-1">
                Nueva contraseña
              </label>
              <input
                type="password"
                required
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg focus:outline-2 focus:outline-[#006184]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C6670] mb-1">
                Confirmar nueva contraseña
              </label>
              <input
                type="password"
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repite tu contraseña"
                className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg focus:outline-2 focus:outline-[#006184]"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[46px] mt-1 bg-[#006184] hover:bg-[#004A66] active:bg-[#004A66] disabled:opacity-60 text-white font-semibold rounded-xl transition-colors cursor-pointer"
            >
              {busy ? 'Actualizando…' : 'Guardar nueva contraseña'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-[#5C6670] mb-1">
                Nombre completo *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ej: Juan Pablo Gómez"
                className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg focus:outline-2 focus:outline-[#006184]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C6670] mb-1">
                Unidad (Rama o Barrio) *
              </label>
              <select
                required
                value={selectedUnitId}
                onChange={(e) => setUnitId(e.target.value)}
                className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg focus:outline-2 focus:outline-[#006184]"
              >
                <option value="">— Selecciona tu unidad —</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} · {u.stakeName} (Cód. {u.unitCode})
                  </option>
                ))}
              </select>
              {selectedUnitId && unitById[selectedUnitId] && (
                <p className="mt-1 text-[11px] text-[#5C6670] flex items-center gap-1">
                  <Building2 className="w-3 h-3 text-[#006184]" />
                  {unitById[selectedUnitId].unitType} · {unitById[selectedUnitId].meetingLocation} ({unitById[selectedUnitId].meetingTime} hs)
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C6670] mb-1">
                Llamamiento / Cargo (opcional)
              </label>
              <input
                type="text"
                value={calling}
                onChange={(e) => setCalling(e.target.value)}
                placeholder="Ej: Primer Consejero, Secretario"
                className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg focus:outline-2 focus:outline-[#006184]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C6670] mb-1">
                Correo electrónico *
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@correo.com"
                className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg focus:outline-2 focus:outline-[#006184]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C6670] mb-1">
                Contraseña *
              </label>
              <input
                type="password"
                required
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg focus:outline-2 focus:outline-[#006184]"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[46px] mt-1 bg-[#006184] hover:bg-[#004A66] active:bg-[#004A66] disabled:opacity-60 text-white font-semibold rounded-xl transition-colors cursor-pointer"
            >
              {busy ? 'Enviando solicitud…' : 'Solicitar acceso'}
            </button>
            {isSupabaseConfigured && (
              <p className="text-[11px] text-center text-[#5C6670]">
                El primer usuario que se registre quedará como Administrador de forma automática.
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
