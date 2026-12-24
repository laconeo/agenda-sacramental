import React, { useState } from 'react';
import {
  ShieldCheck,
  UserCheck,
  UserX,
  Building2,
  Plus,
  Trash2,
  Check,
  Clock,
  Shield,
} from 'lucide-react';
import type { Unit, UnitType, UserAccount, UserStatus } from '../types.ts';
import { createId } from '../lib/dates.ts';

interface AdminViewProps {
  currentUser: UserAccount;
  units: Unit[];
  users: UserAccount[];
  onUpdateUsers: (users: UserAccount[]) => void;
  onUpdateUnits: (units: Unit[], syncedUnit?: Unit) => void;
}

type AdminSubTab = 'users' | 'unit';
type StatusFilter = 'pendiente' | 'aprobado' | 'rechazado' | 'todos';

const STATUS_BADGE: Record<UserStatus, { label: string; cls: string }> = {
  pendiente: { label: 'Pendiente', cls: 'bg-amber-50 text-amber-800 border border-amber-200' },
  aprobado: { label: 'Aprobado', cls: 'bg-[#1F6E51]/10 text-[#1F6E51]' },
  rechazado: { label: 'Rechazado', cls: 'bg-[#9B3A3A]/10 text-[#9B3A3A]' },
};

export function AdminView({
  currentUser,
  units,
  users,
  onUpdateUsers,
  onUpdateUnits,
}: AdminViewProps) {
  const [subTab, setSubTab] = useState<AdminSubTab>('users');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('pendiente');
  const [selectedUnitId, setSelectedUnitId] = useState<string>(
    currentUser.unitId || units[0]?.id || ''
  );
  const [creatingUnit, setCreatingUnit] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  // Form state for creating a new unit
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newType, setNewType] = useState<UnitType>('Rama');
  const [newStake, setNewStake] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newTime, setNewTime] = useState('10:00');
  const [newLocation, setNewLocation] = useState('');
  const [newSender, setNewSender] = useState('Presidencia de Rama');
  const [newCountryCode, setNewCountryCode] = useState('+54');

  const unitById = Object.fromEntries(units.map((u) => [u.id, u]));
  const activeUnit = unitById[selectedUnitId] || units[0];

  const pendingCount = users.filter((u) => u.status === 'pendiente').length;

  const filteredUsers = users
    .filter((u) => (statusFilter === 'todos' ? true : u.status === statusFilter))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  function flash(msg: string) {
    setSavedMsg(msg);
    setTimeout(() => setSavedMsg(''), 2500);
  }

  function setUserStatus(userId: string, status: UserStatus) {
    onUpdateUsers(users.map((u) => (u.id === userId ? { ...u, status } : u)));
    flash(status === 'aprobado' ? 'Usuario aprobado.' : 'Solicitud rechazada.');
  }

  function toggleUserRole(userId: string) {
    onUpdateUsers(
      users.map((u) =>
        u.id === userId ? { ...u, role: u.role === 'admin' ? 'member' : 'admin' } : u
      )
    );
    flash('Rol actualizado.');
  }

  function deleteUser(userId: string) {
    onUpdateUsers(users.filter((u) => u.id !== userId));
    flash('Usuario eliminado.');
  }

  function patchActiveUnit(patch: Partial<Unit>) {
    if (!activeUnit) return;
    const updatedUnit: Unit = { ...activeUnit, ...patch };
    const nextUnits = units.map((u) => (u.id === activeUnit.id ? updatedUnit : u));
    onUpdateUnits(
      nextUnits,
      activeUnit.id === currentUser.unitId ? updatedUnit : undefined
    );
  }

  function handleCreateUnit(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim() || !newCode.trim()) return;
    const unit: Unit = {
      id: createId('u'),
      name: newName.trim(),
      unitCode: newCode.trim(),
      unitType: newType,
      stakeName: newStake.trim() || 'Estaca',
      city: newCity.trim() || undefined,
      meetingTime: newTime || '10:00',
      meetingLocation: newLocation.trim() || 'Capilla',
      senderName: newSender.trim() || `Presidencia ${newName.trim()}`,
      defaultCountryCode: newCountryCode.trim() || '+54',
      createdAt: new Date().toISOString(),
    };
    onUpdateUnits([...units, unit]);
    setSelectedUnitId(unit.id);
    setCreatingUnit(false);
    setNewName('');
    setNewCode('');
    setNewStake('');
    setNewCity('');
    setNewLocation('');
    flash(`Unidad "${unit.name}" creada.`);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-[#1B2126] flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-[#006184]" />
            Administración
          </h1>
          <p className="text-sm text-[#5C6670] mt-0.5">
            Aprueba o rechaza usuarios y configura las variables que identifican tu unidad.
          </p>
        </div>

        {savedMsg && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1F6E51]/10 text-[#1F6E51] text-xs font-semibold">
            <Check className="w-3.5 h-3.5" />
            {savedMsg}
          </div>
        )}
      </div>

      {/* Sub-navigation */}
      <div className="grid grid-cols-2 sm:inline-grid bg-[#E9ECEF] p-1 rounded-xl gap-1">
        <button
          type="button"
          onClick={() => setSubTab('users')}
          className={`min-h-[40px] px-4 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
            subTab === 'users'
              ? 'bg-white text-[#004A66] shadow-sm'
              : 'text-[#5C6670]'
          }`}
        >
          <UserCheck className="w-4 h-4" />
          Usuarios
          {pendingCount > 0 && (
            <span className="px-1.5 py-0.5 text-[11px] leading-none font-bold rounded-full bg-[#9B3A3A] text-white tabular-nums">
              {pendingCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('unit')}
          className={`min-h-[40px] px-4 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
            subTab === 'unit'
              ? 'bg-white text-[#004A66] shadow-sm'
              : 'text-[#5C6670]'
          }`}
        >
          <Building2 className="w-4 h-4" />
          Variables de unidad
        </button>
      </div>

      {/* USERS & APPROVALS TAB */}
      {subTab === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['pendiente', `Pendientes (${pendingCount})`],
                ['aprobado', 'Aprobados'],
                ['rechazado', 'Rechazados'],
                ['todos', 'Todos'],
              ] as [StatusFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`min-h-[36px] px-3.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  statusFilter === key
                    ? 'bg-[#006184] text-white'
                    : 'bg-white border border-[#E2E5E9] text-[#5C6670] hover:text-[#1B2126]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {filteredUsers.length === 0 ? (
            <div className="bg-white border border-[#E2E5E9] rounded-2xl p-8 text-center text-sm text-[#5C6670]">
              <Clock className="w-6 h-6 mx-auto mb-2 text-[#A9B3BE]" />
              No hay usuarios en esta categoría.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredUsers.map((u) => {
                const badge = STATUS_BADGE[u.status];
                const uUnit = unitById[u.unitId];
                const isSelf = u.id === currentUser.id;
                return (
                  <div
                    key={u.id}
                    className="bg-white border border-[#E2E5E9] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#1B2126]">{u.fullName}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${badge.cls}`}>
                          {badge.label}
                        </span>
                        {u.role === 'admin' && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#EDF5F8] text-[#006184] inline-flex items-center gap-1">
                            <Shield className="w-3 h-3" />
                            Admin
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#5C6670] break-all">
                        {u.email}
                        {u.calling ? ` · ${u.calling}` : ''}
                      </div>
                      <div className="text-xs text-[#006184] font-medium">
                        Unidad: {uUnit ? `${uUnit.name} (Cód. ${uUnit.unitCode})` : 'Sin unidad'}
                      </div>
                    </div>

                    {!isSelf && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {u.status !== 'aprobado' && (
                          <button
                            type="button"
                            onClick={() => setUserStatus(u.id, 'aprobado')}
                            className="min-h-[38px] px-3 text-xs font-semibold text-white bg-[#1F6E51] hover:bg-[#185740] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            Aceptar
                          </button>
                        )}
                        {u.status !== 'rechazado' && (
                          <button
                            type="button"
                            onClick={() => setUserStatus(u.id, 'rechazado')}
                            className="min-h-[38px] px-3 text-xs font-semibold text-[#9B3A3A] bg-[#9B3A3A]/10 hover:bg-[#9B3A3A]/18 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <UserX className="w-3.5 h-3.5" />
                            Rechazar
                          </button>
                        )}
                        {u.status === 'aprobado' && (
                          <button
                            type="button"
                            onClick={() => toggleUserRole(u.id)}
                            className="min-h-[38px] px-3 text-xs font-semibold text-[#006184] bg-[#EDF5F8] hover:bg-[#DCECF2] rounded-lg cursor-pointer"
                          >
                            {u.role === 'admin' ? 'Quitar admin' : 'Hacer admin'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteUser(u.id)}
                          aria-label={`Eliminar a ${u.fullName}`}
                          className="min-w-[38px] min-h-[38px] flex items-center justify-center text-[#5C6670] hover:text-[#9B3A3A] hover:bg-[#9B3A3A]/8 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* UNIT VARIABLES TAB */}
      {subTab === 'unit' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E2E5E9] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex-1 min-w-0">
              <label className="block text-xs font-medium text-[#5C6670] mb-1">
                Unidad seleccionada para administrar
              </label>
              <select
                value={activeUnit?.id || ''}
                onChange={(e) => setSelectedUnitId(e.target.value)}
                className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg"
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} · Cód. {u.unitCode} ({u.stakeName})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => setCreatingUnit((v) => !v)}
              className="min-h-[44px] px-4 text-sm font-semibold text-[#006184] bg-[#EDF5F8] hover:bg-[#DCECF2] rounded-xl inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Nueva unidad
            </button>
          </div>

          {creatingUnit && (
            <form
              onSubmit={handleCreateUnit}
              className="bg-white border border-[#006184]/30 rounded-2xl p-5 space-y-4"
            >
              <h2 className="font-serif text-lg font-semibold text-[#004A66]">
                Crear nueva unidad
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">
                    Nombre de la unidad *
                  </label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Ej: Rama Cañuelas"
                    className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">
                    Código / N.º de unidad *
                  </label>
                  <input
                    type="text"
                    required
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    placeholder="Ej: 104504"
                    className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">Tipo</label>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as UnitType)}
                    className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg"
                  >
                    <option value="Rama">Rama</option>
                    <option value="Barrio">Barrio</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">
                    Estaca / Distrito
                  </label>
                  <input
                    type="text"
                    value={newStake}
                    onChange={(e) => setNewStake(e.target.value)}
                    placeholder="Ej: Estaca Valle Central"
                    className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">Ciudad / Zona</label>
                  <input
                    type="text"
                    value={newCity}
                    onChange={(e) => setNewCity(e.target.value)}
                    className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">Hora habitual</label>
                  <input
                    type="time"
                    value={newTime}
                    onChange={(e) => setNewTime(e.target.value)}
                    className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">Lugar / Capilla</label>
                  <input
                    type="text"
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value)}
                    className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreatingUnit(false)}
                  className="min-h-[40px] px-4 text-sm font-medium text-[#5C6670] bg-[#F2F4F6] rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-4 text-sm font-semibold text-white bg-[#006184] hover:bg-[#004A66] rounded-lg cursor-pointer"
                >
                  Guardar unidad
                </button>
              </div>
            </form>
          )}

          {activeUnit && (
            <section className="bg-white border border-[#E2E5E9] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif text-lg font-semibold text-[#1B2126]">
                  Variables identificadoras de la unidad
                </h2>
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#EDF5F8] text-[#006184] tabular-nums">
                  ID: {activeUnit.unitCode}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">
                    Código / N.º de unidad
                  </label>
                  <input
                    type="text"
                    value={activeUnit.unitCode}
                    onChange={(e) => patchActiveUnit({ unitCode: e.target.value })}
                    className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">
                    Tipo de unidad
                  </label>
                  <select
                    value={activeUnit.unitType}
                    onChange={(e) => patchActiveUnit({ unitType: e.target.value as UnitType })}
                    className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg"
                  >
                    <option value="Rama">Rama</option>
                    <option value="Barrio">Barrio</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">
                    Nombre de la unidad
                  </label>
                  <input
                    type="text"
                    value={activeUnit.name}
                    onChange={(e) => patchActiveUnit({ name: e.target.value })}
                    className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">
                    Estaca / Distrito
                  </label>
                  <input
                    type="text"
                    value={activeUnit.stakeName}
                    onChange={(e) => patchActiveUnit({ stakeName: e.target.value })}
                    className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">
                    Ciudad / Zona
                  </label>
                  <input
                    type="text"
                    value={activeUnit.city || ''}
                    onChange={(e) => patchActiveUnit({ city: e.target.value })}
                    placeholder="Ej: Cañuelas, Buenos Aires"
                    className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#5C6670] mb-1">
                      Hora habitual
                    </label>
                    <input
                      type="time"
                      value={activeUnit.meetingTime}
                      onChange={(e) => patchActiveUnit({ meetingTime: e.target.value })}
                      className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5C6670] mb-1">
                      Código país WA
                    </label>
                    <input
                      type="text"
                      value={activeUnit.defaultCountryCode}
                      onChange={(e) => patchActiveUnit({ defaultCountryCode: e.target.value })}
                      className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg tabular-nums"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">
                    Lugar / Capilla
                  </label>
                  <input
                    type="text"
                    value={activeUnit.meetingLocation}
                    onChange={(e) => patchActiveUnit({ meetingLocation: e.target.value })}
                    className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">
                    Firma en mensajes
                  </label>
                  <input
                    type="text"
                    value={activeUnit.senderName}
                    onChange={(e) => patchActiveUnit({ senderName: e.target.value })}
                    className="w-full min-h-[44px] px-3 bg-white border border-[#D4D9DF] rounded-lg"
                  />
                </div>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
