import React from 'react';
import { MessageCircle, Check, Users } from 'lucide-react';
import type { BranchSettings, Member, SacramentAgenda } from '../types.ts';
import { formatSundayLong, formatSundayShort } from '../lib/dates.ts';
import {
  generateSacramentGroupSummary,
  generateSacramentRoleMessage,
} from '../lib/whatsapp.ts';
import { SearchableSelect } from './SearchableSelect.tsx';

interface SacramentViewProps {
  agendas: SacramentAgenda[];
  selectedAgendaId: string;
  onSelectAgenda: (id: string) => void;
  onUpdateAgenda: (agenda: SacramentAgenda) => void;
  members: Member[];
  settings: BranchSettings;
  onOpenWhatsApp: (payload: {
    title: string;
    recipientName: string;
    phone: string;
    message: string;
  }) => void;
}

export function SacramentView({
  agendas,
  selectedAgendaId,
  onSelectAgenda,
  onUpdateAgenda,
  members,
  settings,
  onOpenWhatsApp,
}: SacramentViewProps) {
  const sortedAgendas = [...agendas].sort((a, b) => a.date.localeCompare(b.date));
  const agenda = sortedAgendas.find((a) => a.id === selectedAgendaId) ?? sortedAgendas[0];

  if (!agenda) {
    return (
      <div className="bg-white border border-[#E2E5E9] rounded-2xl p-8 text-center">
        <p className="text-sm text-[#5C6670]">
          Crea primero una agenda sacramental para organizar la Santa Cena.
        </p>
      </div>
    );
  }

  const activeMembers = members
    .filter((m) => m.active)
    .sort((a, b) => a.name.localeCompare(b.name));

  // Prioritize Aaronic/Melchizedek priesthood holders first for blessing/preparing/passing
  const priesthoodSorted = [...activeMembers].sort((a, b) => {
    const rank = (p: Member['priesthood']) => {
      if (p === 'Presbítero') return 0;
      if (p === 'Maestro') return 1;
      if (p === 'Diácono') return 2;
      if (p === 'Élder') return 3;
      if (p === 'Sumo Sacerdote') return 4;
      return 5;
    };
    return rank(a.priesthood) - rank(b.priesthood) || a.name.localeCompare(b.name);
  });

  const maleMemberOptions = activeMembers
    .filter((m) => m.gender === 'M')
    .map((m) => ({
      value: m.id,
      label: m.name,
      sublabel: m.calling ? `${m.calling} · ${m.ageGroup}` : m.ageGroup,
    }));

  const blessOptions = priesthoodSorted
    .filter((m) => m.gender === 'M')
    .map((m) => ({
      value: m.id,
      label: m.name,
      sublabel: m.priesthood !== 'Ninguno' ? `${m.priesthood} · ${m.ageGroup}` : m.ageGroup,
    }));

  const prepCandidates = priesthoodSorted.filter(
    (m) =>
      m.gender === 'M' &&
      (m.priesthood === 'Maestro' ||
        m.priesthood === 'Presbítero' ||
        m.priesthood === 'Élder' ||
        m.priesthood === 'Sumo Sacerdote')
  );

  const passCandidates = priesthoodSorted.filter(
    (m) =>
      m.gender === 'M' &&
      (m.priesthood === 'Diácono' ||
        m.priesthood === 'Maestro' ||
        m.priesthood === 'Presbítero' ||
        m.priesthood === 'Élder' ||
        m.priesthood === 'Sumo Sacerdote')
  );

  function patchSacrament(partial: Partial<SacramentAgenda['sacrament']>) {
    onUpdateAgenda({
      ...agenda,
      sacrament: { ...agenda.sacrament, ...partial },
    });
  }

  function toggleId(list: string[], id: string): string[] {
    return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  }

  function findMember(id?: string): Member | undefined {
    return id ? members.find((m) => m.id === id) : undefined;
  }

  function remindIndividual(roleLabel: string, memberId?: string, fallbackName?: string, note?: string) {
    const m = findMember(memberId);
    const name = m?.name || fallbackName || 'Hermano';
    onOpenWhatsApp({
      title: `Recordatorio: ${roleLabel}`,
      recipientName: name,
      phone: m?.phone || '',
      message: generateSacramentRoleMessage(agenda, roleLabel, name, m?.gender, settings, note),
    });
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#5C6670]">{settings.unitName}</p>
          <h1 className="font-serif text-2xl md:text-3xl font-semibold text-[#1B2126] mt-0.5">
            Santa Cena
          </h1>
          <p className="text-sm text-[#5C6670] mt-1">
            {formatSundayLong(agenda.date)} · {agenda.startTime} hs
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onOpenWhatsApp({
              title: 'Resumen grupal de Santa Cena',
              recipientName: 'Grupo de Santa Cena',
              phone: '',
              message: generateSacramentGroupSummary(agenda, members, settings),
            })
          }
          className="min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-[#1F6E51] hover:bg-[#17553E] rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
        >
          <MessageCircle className="w-4 h-4" />
          Enviar resumen grupal
        </button>
      </div>

      {/* Sunday Selector Strip */}
      <div className="-mx-4 px-4 md:mx-0 md:px-0 overflow-x-auto pb-1">
        <div className="flex items-center gap-2 w-max">
          {sortedAgendas.map((item) => {
            const active = item.id === agenda.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectAgenda(item.id)}
                className={`min-h-[44px] px-4 py-2 rounded-lg text-sm border transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                  active
                    ? 'bg-[#006184] border-[#006184] text-white font-medium'
                    : 'bg-white border-[#E2E5E9] text-[#1B2126] hover:bg-[#F9FAFB]'
                }`}
              >
                {formatSundayShort(item.date)}
                {item.sacrament.confirmed && (
                  <span className={active ? 'text-white/90' : 'text-[#1F6E51]'}> · Listo</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Card 1: Pan y Bendiciones */}
        <section className="bg-white border border-[#E2E5E9] rounded-2xl p-5 space-y-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#ECEFF2]">
            <h2 className="font-serif text-lg font-semibold text-[#1B2126]">
              Pan y oraciones sacramentales
            </h2>
            <button
              type="button"
              onClick={() => patchSacrament({ confirmed: !agenda.sacrament.confirmed })}
              className={`min-h-[36px] px-3 text-xs font-medium rounded-lg inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                agenda.sacrament.confirmed
                  ? 'bg-[#EDF5F1] border-[#B6D7C8] text-[#1F6E51]'
                  : 'bg-white border-[#D4D9DF] text-[#5C6670] hover:text-[#1B2126]'
              }`}
            >
              <Check className="w-3.5 h-3.5" />
              {agenda.sacrament.confirmed ? 'Equipo confirmado' : 'Marcar confirmado'}
            </button>
          </div>

          {/* Quien lleva el pan */}
          <div className="space-y-2">
            <div className="flex items-end gap-2">
              <div className="flex-1 min-w-0">
                <SearchableSelect
                  id="sac-bread"
                  label="Quién lleva el pan"
                  value={agenda.sacrament.breadProviderId || ''}
                  options={maleMemberOptions}
                  placeholder={agenda.sacrament.breadProviderName || 'Seleccionar miembro...'}
                  onChange={(val, opt) =>
                    patchSacrament({
                      breadProviderId: val || undefined,
                      breadProviderName: opt?.label || '',
                    })
                  }
                />
              </div>
              {agenda.sacrament.breadProviderName && (
                <button
                  type="button"
                  onClick={() =>
                    remindIndividual(
                      'Traer el pan para la Santa Cena',
                      agenda.sacrament.breadProviderId,
                      agenda.sacrament.breadProviderName,
                      'Recordar traer pan fresco (sin cortar o rebanado) 15 minutos antes de iniciar la reunión.'
                    )
                  }
                  title="Enviar recordatorio por WhatsApp"
                  aria-label="Recordar por WhatsApp traer el pan"
                  className="min-w-[44px] min-h-[44px] rounded-lg border border-[#D4D9DF] hover:bg-[#EDF5F1] text-[#1F6E51] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Quien bendice el pan */}
          <div className="flex items-end gap-2">
            <div className="flex-1 min-w-0">
              <SearchableSelect
                id="sac-bless-bread"
                label="Quién bendice el pan"
                value={agenda.sacrament.blessBreadMemberId || ''}
                options={blessOptions}
                placeholder={agenda.sacrament.blessBreadName || 'Seleccionar presbítero o élder...'}
                onChange={(val, opt) =>
                  patchSacrament({
                    blessBreadMemberId: val || undefined,
                    blessBreadName: opt?.label || '',
                  })
                }
              />
            </div>
            {agenda.sacrament.blessBreadName && (
              <button
                type="button"
                onClick={() =>
                  remindIndividual(
                    'Bendecir el pan de la Santa Cena',
                    agenda.sacrament.blessBreadMemberId,
                    agenda.sacrament.blessBreadName
                  )
                }
                title="Recordar por WhatsApp"
                aria-label="Recordar bendecir el pan"
                className="min-w-[44px] min-h-[44px] rounded-lg border border-[#D4D9DF] hover:bg-[#EDF5F1] text-[#1F6E51] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Quien bendice el agua */}
          <div className="flex items-end gap-2">
            <div className="flex-1 min-w-0">
              <SearchableSelect
                id="sac-bless-water"
                label="Quién bendice el agua"
                value={agenda.sacrament.blessWaterMemberId || ''}
                options={blessOptions}
                placeholder={agenda.sacrament.blessWaterName || 'Seleccionar presbítero o élder...'}
                onChange={(val, opt) =>
                  patchSacrament({
                    blessWaterMemberId: val || undefined,
                    blessWaterName: opt?.label || '',
                  })
                }
              />
            </div>
            {agenda.sacrament.blessWaterName && (
              <button
                type="button"
                onClick={() =>
                  remindIndividual(
                    'Bendecir el agua de la Santa Cena',
                    agenda.sacrament.blessWaterMemberId,
                    agenda.sacrament.blessWaterName
                  )
                }
                title="Recordar por WhatsApp"
                aria-label="Recordar bendecir el agua"
                className="min-w-[44px] min-h-[44px] rounded-lg border border-[#D4D9DF] hover:bg-[#EDF5F1] text-[#1F6E51] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
              </button>
            )}
          </div>

          <div>
            <label htmlFor="sac-notes" className="block text-xs font-medium text-[#5C6670] mb-1.5">
              Indicaciones y notas
            </label>
            <textarea
              id="sac-notes"
              rows={3}
              value={agenda.sacrament.notes || ''}
              onChange={(e) => patchSacrament({ notes: e.target.value })}
              placeholder="Ej. Manteles limpios listos, considerar pan sin gluten para familia invitada..."
              className="w-full p-3 text-sm bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
            />
          </div>
        </section>

        {/* Card 2: Preparación y Reparto */}
        <section className="bg-white border border-[#E2E5E9] rounded-2xl p-5 space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-[#ECEFF2]">
            <Users className="w-4 h-4 text-[#006184]" />
            <h2 className="font-serif text-lg font-semibold text-[#1B2126]">
              Preparación y reparto
            </h2>
          </div>

          {/* Quienes preparan la mesa */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#5C6670]">
                Quiénes preparan la mesa ({agenda.sacrament.prepMemberIds.length})
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {prepCandidates.map((m) => {
                const selected = agenda.sacrament.prepMemberIds.includes(m.id);
                return (
                  <div
                    key={`prep-${m.id}`}
                    className={`min-h-[44px] px-3 py-1.5 rounded-lg border flex items-center justify-between gap-2 transition-colors ${
                      selected
                        ? 'bg-[#EDF5F8] border-[#006184]/40'
                        : 'bg-white border-[#E2E5E9] hover:bg-[#F9FAFB]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        patchSacrament({
                          prepMemberIds: toggleId(agenda.sacrament.prepMemberIds, m.id),
                        })
                      }
                      className="flex-1 text-left min-w-0 cursor-pointer py-1"
                    >
                      <div className={`text-sm truncate ${selected ? 'font-semibold text-[#004A66]' : 'text-[#1B2126]'}`}>
                        {m.name}
                      </div>
                      <div className="text-[11px] text-[#5C6670] truncate">
                        {m.priesthood !== 'Ninguno' ? m.priesthood : m.calling} · {m.ageGroup}
                      </div>
                    </button>
                    {selected && (
                      <button
                        type="button"
                        onClick={() =>
                          remindIndividual('Preparar la mesa de la Santa Cena', m.id, m.name)
                        }
                        title="Recordar por WhatsApp"
                        aria-label={`Recordar por WhatsApp a ${m.name}`}
                        className="p-2 text-[#1F6E51] hover:bg-white rounded-md cursor-pointer shrink-0"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quienes reparten */}
          <div className="space-y-2.5 pt-2 border-t border-[#ECEFF2]">
            <span className="block text-xs font-medium text-[#5C6670]">
              Quiénes reparten la Santa Cena ({agenda.sacrament.passMemberIds.length})
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {passCandidates.map((m) => {
                const selected = agenda.sacrament.passMemberIds.includes(m.id);
                return (
                  <div
                    key={`pass-${m.id}`}
                    className={`min-h-[44px] px-3 py-1.5 rounded-lg border flex items-center justify-between gap-2 transition-colors ${
                      selected
                        ? 'bg-[#EDF5F8] border-[#006184]/40'
                        : 'bg-white border-[#E2E5E9] hover:bg-[#F9FAFB]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        patchSacrament({
                          passMemberIds: toggleId(agenda.sacrament.passMemberIds, m.id),
                        })
                      }
                      className="flex-1 text-left min-w-0 cursor-pointer py-1"
                    >
                      <div className={`text-sm truncate ${selected ? 'font-semibold text-[#004A66]' : 'text-[#1B2126]'}`}>
                        {m.name}
                      </div>
                      <div className="text-[11px] text-[#5C6670] truncate">
                        {m.priesthood !== 'Ninguno' ? m.priesthood : m.calling} · {m.ageGroup}
                      </div>
                    </button>
                    {selected && (
                      <button
                        type="button"
                        onClick={() =>
                          remindIndividual('Repartir la Santa Cena', m.id, m.name)
                        }
                        title="Recordar por WhatsApp"
                        aria-label={`Recordar por WhatsApp a ${m.name}`}
                        className="p-2 text-[#1F6E51] hover:bg-white rounded-md cursor-pointer shrink-0"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="pt-2">
              <label htmlFor="sac-extra" className="block text-xs font-medium text-[#5C6670] mb-1.5">
                Hermanos adicionales / visitantes que ayudan (opcional)
              </label>
              <input
                id="sac-extra"
                type="text"
                value={agenda.sacrament.extraPassNames || ''}
                onChange={(e) => patchSacrament({ extraPassNames: e.target.value })}
                placeholder="Ej. Misioneros de tiempo completo"
                className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
