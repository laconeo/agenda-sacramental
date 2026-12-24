import React, { useState } from 'react';
import { Plus, Trash2, Check, FileText, Copy } from 'lucide-react';
import type {
  BranchBusinessItem,
  BusinessStatus,
  BusinessType,
  Member,
  SacramentAgenda,
} from '../types.ts';
import {
  BUSINESS_STATUS_LABELS,
  BUSINESS_TYPE_LABELS,
  ORGANIZATIONS,
} from '../types.ts';
import { createId, formatSundayShort } from '../lib/dates.ts';
import { SearchableSelect } from './SearchableSelect.tsx';

interface BusinessViewProps {
  business: BranchBusinessItem[];
  agendas: SacramentAgenda[];
  members: Member[];
  selectedAgendaId: string;
  onAddBusiness: (item: BranchBusinessItem) => void;
  onUpdateBusiness: (item: BranchBusinessItem) => void;
  onDeleteBusiness: (id: string) => void;
}

const STATUS_TEXT_COLOR: Record<BusinessStatus, string> = {
  pendiente: 'text-[#8E6E30]',
  presentado: 'text-[#1F6E51]',
  pospuesto: 'text-[#9B3A3A]',
};

function generatePulpitScript(item: BranchBusinessItem): string {
  const member = item.memberName || '[Nombre]';
  const pos = item.position || '[Llamamiento]';
  const org = item.organization ? ` de ${item.organization}` : '';

  if (item.type === 'relevo') {
    return `Se ha relevado a ${member} como ${pos}${org}. Quienes deseen expresarle agradecimiento por su servicio pueden manifestarlo levantando la mano.`;
  }
  if (item.type === 'sostenimiento') {
    return `Se ha llamado a ${member} para servir como ${pos}${org}, y proponemos que se le sostenga. Los que estén a favor, sírvanse manifestarlo levantando la mano. Los que se opongan, si los hubiere, también pueden manifestarlo.`;
  }
  if (item.type === 'ordenacion') {
    return `Proponemos que ${member} sea ordenado al ${pos} en el Sacerdocio. Quienes estén a favor, sírvanse manifestarlo levantando la mano.`;
  }
  if (item.type === 'reconocimiento') {
    return `Damos una afectuosa bienvenida a ${member}${org ? ` (${item.organization})` : ''}. Quienes deseen darle la bienvenida, sírvanse manifestarlo levantando la mano.`;
  }
  return `${item.memberName ? `${item.memberName} — ` : ''}${item.position}${item.notes ? `. ${item.notes}` : ''}`;
}

export function BusinessView({
  business,
  agendas,
  members,
  selectedAgendaId,
  onAddBusiness,
  onUpdateBusiness,
  onDeleteBusiness,
}: BusinessViewProps) {
  const [filterType, setFilterType] = useState<'all' | BusinessType>('all');
  const [filterAgenda, setFilterAgenda] = useState<'all' | string>('all');
  const [showScript, setShowScript] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // New form state
  const [agendaId, setAgendaId] = useState(selectedAgendaId || agendas[0]?.id || '');
  const [type, setType] = useState<BusinessType>('sostenimiento');
  const [memberId, setMemberId] = useState('');
  const [memberName, setMemberName] = useState('');
  const [organization, setOrganization] = useState(ORGANIZATIONS[0]);
  const [position, setPosition] = useState('');
  const [notes, setNotes] = useState('');
  const [showForm, setShowForm] = useState(false);

  const sortedAgendas = [...agendas].sort((a, b) => a.date.localeCompare(b.date));
  const memberOptions = members
    .filter((m) => m.active)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((m) => ({ value: m.id, label: m.name, sublabel: m.calling }));

  const filtered = business
    .filter((item) => {
      if (filterType !== 'all' && item.type !== filterType) return false;
      if (filterAgenda !== 'all' && item.agendaId !== filterAgenda) return false;
      return true;
    })
    .sort((a, b) => {
      const da = agendas.find((x) => x.id === a.agendaId)?.date || '';
      const db = agendas.find((x) => x.id === b.agendaId)?.date || '';
      return da.localeCompare(db);
    });

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!position.trim() && !memberName.trim()) return;
    onAddBusiness({
      id: createId('bus'),
      agendaId: agendaId || sortedAgendas[0]?.id || '',
      type,
      memberId: memberId || undefined,
      memberName: memberName.trim(),
      organization,
      position: position.trim(),
      status: 'pendiente',
      notes: notes.trim() || undefined,
      createdAt: new Date().toISOString(),
    });
    setMemberId('');
    setMemberName('');
    setPosition('');
    setNotes('');
    setShowForm(false);
  }

  async function handleCopyScript(item: BranchBusinessItem) {
    const text = generatePulpitScript(item);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl md:text-3xl font-semibold text-[#1B2126]">
            Asuntos de la rama
          </h1>
          <p className="text-sm text-[#5C6670] mt-1">
            Registro de sostenimientos, relevos, ordenaciones y anuncios para presentar en la reunión.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowScript((v) => !v)}
            className={`min-h-[42px] px-3.5 text-xs font-medium rounded-lg border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              showScript
                ? 'bg-[#EDF5F8] border-[#006184] text-[#004A66]'
                : 'bg-white border-[#D4D9DF] text-[#1B2126] hover:bg-[#F9FAFB]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            {showScript ? 'Ocultar lectura' : 'Modo lectura'}
          </button>
          <button
            type="button"
            onClick={() => {
              if (!agendaId) setAgendaId(selectedAgendaId || sortedAgendas[0]?.id || '');
              setShowForm((v) => !v);
            }}
            className="min-h-[42px] px-4 text-sm font-medium text-white bg-[#006184] hover:bg-[#004A66] rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            Nuevo asunto
          </button>
        </div>
      </div>

      {/* Add Form */}
      {showForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-[#E2E5E9] rounded-2xl p-5 space-y-4"
        >
          <h2 className="font-serif text-lg font-semibold text-[#1B2126]">
            Registrar asunto de la rama
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label htmlFor="bus-type" className="block text-xs font-medium text-[#5C6670] mb-1.5">
                Tipo de asunto
              </label>
              <select
                id="bus-type"
                value={type}
                onChange={(e) => setType(e.target.value as BusinessType)}
                className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
              >
                {(Object.keys(BUSINESS_TYPE_LABELS) as BusinessType[]).map((k) => (
                  <option key={k} value={k}>
                    {BUSINESS_TYPE_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="bus-agenda" className="block text-xs font-medium text-[#5C6670] mb-1.5">
                Domingo en que se presenta
              </label>
              <select
                id="bus-agenda"
                value={agendaId}
                onChange={(e) => setAgendaId(e.target.value)}
                className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
              >
                {sortedAgendas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {formatSundayShort(a.date)} · {a.date}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="bus-org" className="block text-xs font-medium text-[#5C6670] mb-1.5">
                Organización
              </label>
              <select
                id="bus-org"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
              >
                {ORGANIZATIONS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <SearchableSelect
              label="Miembro"
              value={memberId}
              options={memberOptions}
              placeholder={memberName || 'Seleccionar miembro...'}
              onChange={(val, opt) => {
                setMemberId(val);
                setMemberName(opt?.label || '');
              }}
            />
            <div>
              <label htmlFor="bus-pos" className="block text-xs font-medium text-[#5C6670] mb-1.5">
                Llamamiento / oficio / detalle
              </label>
              <input
                id="bus-pos"
                type="text"
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                placeholder="Ej. Maestro de Escuela Dominical"
                className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="bus-notes" className="block text-xs font-medium text-[#5C6670] mb-1.5">
              Notas internas (opcional)
            </label>
            <input
              id="bus-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Solicitar voto de agradecimiento, entrevista realizada..."
              className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-[42px] px-4 text-sm font-medium text-[#5C6670] hover:bg-[#F2F4F6] rounded-lg cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[42px] px-5 text-sm font-medium text-white bg-[#006184] hover:bg-[#004A66] rounded-lg cursor-pointer"
            >
              Guardar asunto
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-white border border-[#E2E5E9] rounded-xl overflow-x-auto max-w-full">
          {[
            { id: 'all', label: 'Todos' },
            { id: 'sostenimiento', label: 'Sostenimientos' },
            { id: 'relevo', label: 'Relevos' },
            { id: 'ordenacion', label: 'Ordenaciones' },
            { id: 'anuncio', label: 'Anuncios' },
          ].map((tab) => {
            const active = filterType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterType(tab.id as 'all' | BusinessType)}
                className={`min-h-[36px] px-3 text-xs font-medium rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#006184] text-white'
                    : 'text-[#5C6670] hover:text-[#1B2126]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <select
          aria-label="Filtrar por domingo"
          value={filterAgenda}
          onChange={(e) => setFilterAgenda(e.target.value)}
          className="min-h-[42px] px-3 text-xs font-medium bg-white border border-[#D4D9DF] rounded-lg text-[#1B2126] focus-visible:outline-2 focus-visible:outline-[#006184]"
        >
          <option value="all">Todos los domingos</option>
          {sortedAgendas.map((a) => (
            <option key={a.id} value={a.id}>
              {formatSundayShort(a.date)} · {a.date}
            </option>
          ))}
        </select>
      </div>

      {/* Business List */}
      <div className="bg-white border border-[#E2E5E9] rounded-2xl divide-y divide-[#ECEFF2]">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#5C6670]">
            No hay asuntos registrados con estos filtros.
          </div>
        ) : (
          filtered.map((item) => {
            const ag = agendas.find((a) => a.id === item.agendaId);
            return (
              <div key={item.id} className="p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className="font-semibold text-[#006184]">
                        {BUSINESS_TYPE_LABELS[item.type]}
                      </span>
                      <span className="text-[#A0A8B0]">·</span>
                      <span className="text-[#5C6670]">{item.organization}</span>
                      {ag && (
                        <>
                          <span className="text-[#A0A8B0]">·</span>
                          <span className="text-[#5C6670] tabular-nums">
                            {formatSundayShort(ag.date)}
                          </span>
                        </>
                      )}
                      <span className="text-[#A0A8B0]">·</span>
                      <span className={`font-semibold ${STATUS_TEXT_COLOR[item.status]}`}>
                        {BUSINESS_STATUS_LABELS[item.status]}
                      </span>
                    </div>

                    <h3 className="font-serif text-lg font-semibold text-[#1B2126]">
                      {item.memberName ? `${item.memberName} — ` : ''}
                      {item.position || 'Sin detalle'}
                    </h3>
                    {item.notes && (
                      <p className="text-xs text-[#5C6670]">{item.notes}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      aria-label="Estado del asunto"
                      value={item.status}
                      onChange={(e) =>
                        onUpdateBusiness({
                          ...item,
                          status: e.target.value as BusinessStatus,
                        })
                      }
                      className="min-h-[38px] px-2.5 text-xs bg-[#F9FAFB] border border-[#D4D9DF] rounded-lg"
                    >
                      {(Object.keys(BUSINESS_STATUS_LABELS) as BusinessStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {BUSINESS_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => onDeleteBusiness(item.id)}
                      aria-label="Eliminar asunto"
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center text-[#9B3A3A] hover:bg-[#9B3A3A]/8 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {showScript && (
                  <div className="rounded-xl bg-[#F7F9FA] border border-[#E2E5E9] p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <p className="font-serif text-sm leading-relaxed text-[#1B2126]">
                      “{generatePulpitScript(item)}”
                    </p>
                    <button
                      type="button"
                      onClick={() => handleCopyScript(item)}
                      className="min-h-[34px] px-3 text-xs font-medium text-[#006184] bg-white border border-[#D4D9DF] rounded-lg inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      {copiedId === item.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#1F6E51]" />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copiar lectura
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
