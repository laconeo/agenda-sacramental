import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  MessageCircle,
  Bell,
  Copy,
  Check,
  ArrowUp,
  ArrowDown,
  Users,
  BookOpen,
  Music,
  ChevronRight,
  Trash,
  Printer,
} from 'lucide-react';
import type {
  BranchBusinessItem,
  BranchSettings,
  Hymn,
  MeetingType,
  Member,
  SacramentAgenda,
  SpeakerAssignment,
  SpeakerStatus,
  Topic,
} from '../types.ts';
import {
  MEETING_TYPE_LABELS,
  SPEAKER_STATUS_LABELS,
} from '../types.ts';
import {
  createId,
  formatMonthYear,
  formatSundayLong,
  formatSundayShort,
} from '../lib/dates.ts';
import {
  generateFullAgendaSummary,
  generatePrayerMessage,
  generateRoleReminderMessage,
  generateSpeakerInviteMessage,
  generateSpeakerReminderMessage,
} from '../lib/whatsapp.ts';
import { SearchableSelect } from './SearchableSelect.tsx';
import { PrintablePulpitAgenda } from './PrintablePulpitAgenda.tsx';

const CHAPEL_IMAGE_URL = '/src/assets/images/chapel_sunlit_interior_1798058840766.jpg';

interface AgendaViewProps {
  agendas: SacramentAgenda[];
  selectedAgendaId: string;
  onSelectAgenda: (id: string) => void;
  onUpdateAgenda: (agenda: SacramentAgenda) => void;
  onDeleteAgenda: (id: string) => void;
  onNewAgenda: () => void;
  onOpenSacrament: () => void;
  onOpenBusiness: () => void;
  onOpenWhatsApp: (payload: {
    title: string;
    recipientName: string;
    phone: string;
    message: string;
  }) => void;
  members: Member[];
  onUpdateMembers?: (members: Member[]) => void;
  hymns: Hymn[];
  topics: Topic[];
  business: BranchBusinessItem[];
  settings: BranchSettings;
}

const SPEAKER_STATUS_STYLES: Record<SpeakerStatus, string> = {
  pendiente: 'text-[#5C6670]',
  confirmado: 'text-[#006184]',
  cumplio: 'text-[#1F6E51]',
  faltazo: 'text-[#9B3A3A]',
  reprogramado: 'text-[#8E6E30]',
};

export function AgendaView({
  agendas,
  selectedAgendaId,
  onSelectAgenda,
  onUpdateAgenda,
  onDeleteAgenda,
  onNewAgenda,
  onOpenSacrament,
  onOpenBusiness,
  onOpenWhatsApp,
  members,
  onUpdateMembers,
  hymns,
  topics,
  business,
  settings,
}: AgendaViewProps) {
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [showMissionaryModal, setShowMissionaryModal] = useState(false);
  const [missionaryName, setMissionaryName] = useState('');
  const [missionaryPhone, setMissionaryPhone] = useState('');

  const sortedAgendas = [...agendas].sort((a, b) => a.date.localeCompare(b.date));
  const agenda = sortedAgendas.find((a) => a.id === selectedAgendaId) ?? sortedAgendas[0];

  const memberOptions = members
    .filter((m) => m.active)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((m) => ({
      value: m.id,
      label: m.name,
      sublabel: m.calling + (m.phone ? ` · ${m.phone}` : ''),
    }));

  const hymnOptions = [...hymns]
    .sort((a, b) => a.number - b.number)
    .map((h) => ({
      value: h.id,
      label: `#${h.number} – ${h.title}`,
      sublabel: h.category,
    }));

  const topicOptions = topics.map((t) => ({
    value: t.id,
    label: t.title,
    sublabel: `${t.scripture ? `${t.scripture} · ` : ''}${t.suggestedMinutes} min · ${t.category}`,
  }));

  if (!agenda) {
    return (
      <div className="bg-white border border-[#E2E5E9] rounded-2xl p-8 md:p-12 text-center">
        <h2 className="font-serif text-2xl font-semibold text-[#1B2126]">
          Aún no hay agendas sacramentales
        </h2>
        <p className="text-sm text-[#5C6670] mt-2 max-w-md mx-auto">
          Crea el próximo domingo para asignar oraciones, himnos, discursantes, Santa Cena y asuntos de la rama.
        </p>
        <button
          type="button"
          onClick={onNewAgenda}
          className="mt-6 inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-medium text-white bg-[#006184] hover:bg-[#004A66] rounded-lg transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Crear primera agenda
        </button>
      </div>
    );
  }

  const agendaBusiness = business.filter((b) => b.agendaId === agenda.id);
  const completedTalks = agenda.speakers.filter((s) => s.status === 'cumplio').length;
  const absences = agenda.speakers.filter((s) => s.status === 'faltazo').length;

  function patch(partial: Partial<SacramentAgenda>) {
    onUpdateAgenda({ ...agenda, ...partial });
  }

  function patchRoles(partial: Partial<SacramentAgenda['roles']>) {
    onUpdateAgenda({ ...agenda, roles: { ...agenda.roles, ...partial } });
  }

  function addSpeaker(isStakeVisitor = false) {
    const nextOrder = agenda.speakers.length + 1;
    const newSpeaker: SpeakerAssignment = {
      id: createId('sp'),
      speakerName: '',
      isStakeVisitor,
      stakeRole: isStakeVisitor ? 'Miembro del Sumo Consejo' : undefined,
      customTopic: '',
      minutes: isStakeVisitor ? 20 : agenda.meetingType === 'regular_3' ? 10 : 12,
      order: nextOrder,
      status: 'pendiente',
    };
    patch({ speakers: [...agenda.speakers, newSpeaker] });
  }

  function updateSpeaker(id: string, changes: Partial<SpeakerAssignment>) {
    patch({
      speakers: agenda.speakers.map((s) => (s.id === id ? { ...s, ...changes } : s)),
    });
  }

  function removeSpeaker(id: string) {
    const next = agenda.speakers
      .filter((s) => s.id !== id)
      .map((s, idx) => ({ ...s, order: idx + 1 }));
    patch({ speakers: next });
  }

  function moveSpeaker(index: number, direction: -1 | 1) {
    const arr = [...agenda.speakers].sort((a, b) => a.order - b.order);
    const target = index + direction;
    if (target < 0 || target >= arr.length) return;
    [arr[index], arr[target]] = [arr[target], arr[index]];
    patch({ speakers: arr.map((s, idx) => ({ ...s, order: idx + 1 })) });
  }

  function ensureSpeakerCount(targetCount: number) {
    if (agenda.speakers.length >= targetCount) return;
    const added: SpeakerAssignment[] = [];
    for (let i = agenda.speakers.length; i < targetCount; i++) {
      added.push({
        id: createId('sp'),
        speakerName: '',
        isStakeVisitor: false,
        customTopic: '',
        minutes: targetCount === 3 ? (i === 0 ? 7 : 12) : 15,
        order: i + 1,
        status: 'pendiente',
      });
    }
    patch({ speakers: [...agenda.speakers, ...added] });
  }

  async function handleCopySummary() {
    const text = generateFullAgendaSummary(agenda, hymns, members, settings);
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
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  }

  function findMember(id?: string): Member | undefined {
    return id ? members.find((m) => m.id === id) : undefined;
  }

  const orderedSpeakers = [...agenda.speakers].sort((a, b) => a.order - b.order);

  return (
    <div className="space-y-5">
      {/* Mobile Horizontal Date Scroller */}
      <div className="lg:hidden -mx-4 px-4 overflow-x-auto pb-1">
        <div className="flex items-stretch gap-2 w-max">
          {sortedAgendas.map((item) => {
            const active = item.id === agenda.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectAgenda(item.id)}
                className={`min-h-[56px] px-3.5 py-2 rounded-xl text-left border transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#006184] border-[#006184] text-white'
                    : 'bg-white border-[#E2E5E9] text-[#1B2126]'
                }`}
              >
                <div className={`text-sm font-semibold tabular-nums ${active ? 'text-white' : 'text-[#1B2126]'}`}>
                  {formatSundayShort(item.date)}
                </div>
                <div className={`text-[11px] mt-0.5 ${active ? 'text-white/85' : 'text-[#5C6670]'}`}>
                  {item.meetingType === 'ayuno'
                    ? 'Ayuno'
                    : item.meetingType === 'visita_estaca'
                      ? 'Estaca'
                      : `${item.speakers.length} disc.`}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Desktop 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-6 items-start">
        {/* Left Sidebar: Sunday Agenda List (desktop) */}
        <aside className="hidden lg:block bg-white border border-[#E2E5E9] rounded-2xl overflow-hidden sticky top-[88px]">
          <div className="px-4 py-3.5 border-b border-[#ECEFF2] flex items-center justify-between">
            <div>
              <h2 className="font-serif text-base font-semibold text-[#1B2126]">
                Domingos
              </h2>
              <p className="text-xs text-[#5C6670]">{settings.unitName}</p>
            </div>
            <span className="text-xs font-medium text-[#5C6670] tabular-nums">
              {sortedAgendas.length}
            </span>
          </div>

          <div className="divide-y divide-[#ECEFF2] max-h-[calc(100vh-190px)] overflow-y-auto">
            {sortedAgendas.map((item) => {
              const active = item.id === agenda.id;
              const itemAbsences = item.speakers.filter((s) => s.status === 'faltazo').length;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectAgenda(item.id)}
                  className={`w-full px-4 py-3.5 text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                    active ? 'bg-[#EDF5F8]' : 'hover:bg-[#F9FAFB]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className={`text-sm font-semibold tabular-nums truncate ${active ? 'text-[#004A66]' : 'text-[#1B2126]'}`}>
                      {formatSundayShort(item.date)} · {formatMonthYear(item.date).split(' ')[1]}
                    </div>
                    <div className="text-xs text-[#5C6670] truncate mt-0.5">
                      {MEETING_TYPE_LABELS[item.meetingType]}
                    </div>
                    <div className="text-[11px] text-[#5C6670] mt-1 tabular-nums">
                      {item.meetingType === 'ayuno'
                        ? 'Testimonios libres'
                        : `${item.speakers.length} ${item.speakers.length === 1 ? 'discurso' : 'discursos'}`}
                      {itemAbsences > 0 && (
                        <span className="text-[#9B3A3A] font-medium"> · {itemAbsences} faltazo</span>
                      )}
                    </div>
                  </div>
                  <ChevronRight className={`w-4 h-4 shrink-0 ${active ? 'text-[#006184]' : 'text-[#A0A8B0]'}`} />
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Column: Active Agenda Document */}
        <div className="space-y-5 min-w-0">
          {/* Hero Banner with serene chapel image */}
          <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-[#004A66] to-[#1B313C] min-h-[168px] md:min-h-[196px] flex flex-col justify-end">
            {!heroImgFailed && (
              <img
                src={CHAPEL_IMAGE_URL}
                alt="Interior sereno de una capilla de La Iglesia de Jesucristo de los Santos de los Últimos Días"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="absolute inset-0 w-full h-full object-cover object-center"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#111D24]/88 via-[#111D24]/50 to-[#111D24]/18" />

            <div className="relative p-5 md:p-7 flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-white/85 tracking-wide">
                  {settings.unitName} · {settings.stakeName}
                </p>
                <h1 className="font-serif text-2xl md:text-3xl font-semibold text-white mt-1 leading-tight">
                  {formatSundayLong(agenda.date)}
                </h1>
                <p className="text-xs md:text-sm text-white/85 mt-1.5 tabular-nums">
                  {MEETING_TYPE_LABELS[agenda.meetingType]} · {agenda.startTime} hs
                  {agenda.customTitle ? ` · ${agenda.customTitle}` : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="min-h-[40px] px-3.5 py-2 text-xs font-medium text-[#1B2126] bg-white/95 hover:bg-white rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Imprimir / PDF
                </button>
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="min-h-[40px] px-3.5 py-2 text-xs font-medium text-[#1B2126] bg-white/95 hover:bg-white rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedSummary ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#1F6E51]" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copiar resumen
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onOpenWhatsApp({
                      title: 'Resumen completo de la agenda',
                      recipientName: 'Grupo / Presidencia',
                      phone: '',
                      message: generateFullAgendaSummary(agenda, hymns, members, settings),
                    })
                  }
                  className="min-h-[40px] px-3.5 py-2 text-xs font-medium text-white bg-[#1F6E51] hover:bg-[#17553E] rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Compartir
                </button>
              </div>
            </div>
          </div>

          {/* Quick Summary Strip (unboxed clean metrics) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white border border-[#E2E5E9] rounded-2xl p-4">
            <div>
              <div className="text-[11px] font-medium text-[#5C6670]">Discursos</div>
              <div className="text-lg font-semibold text-[#1B2126] tabular-nums mt-0.5">
                {agenda.meetingType === 'ayuno'
                  ? 'Testimonios'
                  : `${completedTalks}/${agenda.speakers.length} dados`}
              </div>
              {absences > 0 && (
                <div className="text-[11px] text-[#9B3A3A] mt-0.5 tabular-nums">
                  {absences} sin dar / faltazo
                </div>
              )}
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#5C6670]">Asistencia</div>
              <div className="text-lg font-semibold text-[#1B2126] tabular-nums mt-0.5">
                {agenda.roles.attendanceCount ? `${agenda.roles.attendanceCount} pers.` : 'Sin contar'}
              </div>
              <div className="text-[11px] text-[#5C6670] truncate mt-0.5">
                {agenda.roles.counterName || 'Asignar contador'}
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenSacrament}
              className="text-left group cursor-pointer"
            >
              <div className="text-[11px] font-medium text-[#5C6670] group-hover:text-[#006184]">
                Santa Cena
              </div>
              <div className="text-lg font-semibold text-[#1B2126] group-hover:text-[#006184] mt-0.5 truncate">
                {agenda.sacrament.confirmed ? 'Confirmada' : 'Por confirmar'}
              </div>
              <div className="text-[11px] text-[#006184] mt-0.5">
                Ver asignaciones →
              </div>
            </button>
            <button
              type="button"
              onClick={onOpenBusiness}
              className="text-left group cursor-pointer"
            >
              <div className="text-[11px] font-medium text-[#5C6670] group-hover:text-[#006184]">
                Asuntos de rama
              </div>
              <div className="text-lg font-semibold text-[#1B2126] group-hover:text-[#006184] tabular-nums mt-0.5">
                {agendaBusiness.length} {agendaBusiness.length === 1 ? 'asunto' : 'asuntos'}
              </div>
              <div className="text-[11px] text-[#006184] mt-0.5">
                Gestionar →
              </div>
            </button>
          </div>

          {/* Section 1: General Meeting Info */}
          <section className="bg-white border border-[#E2E5E9] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-serif text-lg font-semibold text-[#1B2126]">
                Configuración de la reunión
              </h2>
              {confirmDeleteId === agenda.id ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteAgenda(agenda.id);
                      setConfirmDeleteId(null);
                    }}
                    className="min-h-[34px] px-3 text-xs font-medium text-white bg-[#9B3A3A] rounded-lg cursor-pointer"
                  >
                    Confirmar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="min-h-[34px] px-3 text-xs font-medium text-[#5C6670] bg-[#F2F4F6] rounded-lg cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(agenda.id)}
                  className="inline-flex items-center gap-1 min-h-[36px] px-2.5 text-xs font-medium text-[#9B3A3A] hover:bg-[#9B3A3A]/8 rounded-lg cursor-pointer"
                >
                  <Trash className="w-3.5 h-3.5" />
                  Eliminar
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label htmlFor="ag-date" className="block text-xs font-medium text-[#5C6670] mb-1.5">
                  Fecha
                </label>
                <input
                  id="ag-date"
                  type="date"
                  value={agenda.date}
                  onChange={(e) => patch({ date: e.target.value })}
                  className="w-full min-h-[44px] px-3 text-sm tabular-nums bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
                />
              </div>

              <div>
                <label htmlFor="ag-time" className="block text-xs font-medium text-[#5C6670] mb-1.5">
                  Hora de inicio
                </label>
                <input
                  id="ag-time"
                  type="time"
                  value={agenda.startTime}
                  onChange={(e) => patch({ startTime: e.target.value })}
                  className="w-full min-h-[44px] px-3 text-sm tabular-nums bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
                />
              </div>

              <div>
                <label htmlFor="ag-type" className="block text-xs font-medium text-[#5C6670] mb-1.5">
                  Formato de reunión
                </label>
                <select
                  id="ag-type"
                  value={agenda.meetingType}
                  onChange={(e) => {
                    const mt = e.target.value as MeetingType;
                    patch({ meetingType: mt });
                  }}
                  className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
                >
                  {(Object.keys(MEETING_TYPE_LABELS) as MeetingType[]).map((key) => (
                    <option key={key} value={key}>
                      {MEETING_TYPE_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="ag-theme" className="block text-xs font-medium text-[#5C6670] mb-1.5">
                  Tema principal del domingo (opcional)
                </label>
                <input
                  id="ag-theme"
                  type="text"
                  value={agenda.theme || ''}
                  onChange={(e) => patch({ theme: e.target.value })}
                  placeholder="Ej. Seguir a Jesucristo con fe"
                  className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
                />
              </div>
              <div>
                <label htmlFor="ag-title" className="block text-xs font-medium text-[#5C6670] mb-1.5">
                  Título especial (opcional)
                </label>
                <input
                  id="ag-title"
                  type="text"
                  value={agenda.customTitle || ''}
                  onChange={(e) => patch({ customTitle: e.target.value })}
                  placeholder="Ej. Domingo de Pascua, Visita del Sumo Consejo"
                  className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
                />
              </div>
            </div>
          </section>

          {/* Section 2: Roles of the Meeting */}
          <section className="bg-white border border-[#E2E5E9] rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#006184]" />
              <h2 className="font-serif text-lg font-semibold text-[#1B2126]">
                Roles de la reunión
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Presiding */}
              <div className="space-y-1.5">
                <SearchableSelect
                  id="role-presiding"
                  label="Preside"
                  value={agenda.roles.presidingId || ''}
                  options={memberOptions}
                  placeholder={agenda.roles.presidingName || 'Seleccionar hermano...'}
                  onChange={(val, opt) =>
                    patchRoles({ presidingId: val || undefined, presidingName: opt?.label || '' })
                  }
                />
              </div>

              {/* Conducting */}
              <div className="flex items-end gap-2">
                <div className="flex-1 min-w-0">
                  <SearchableSelect
                    id="role-conducting"
                    label="Dirige la reunión"
                    value={agenda.roles.conductingId || ''}
                    options={memberOptions}
                    placeholder={agenda.roles.conductingName || 'Seleccionar hermano...'}
                    onChange={(val, opt) =>
                      patchRoles({ conductingId: val || undefined, conductingName: opt?.label || '' })
                    }
                  />
                </div>
                {agenda.roles.conductingName && (
                  <button
                    type="button"
                    title="Recordar por WhatsApp"
                    aria-label="Recordar por WhatsApp a quien dirige"
                    onClick={() => {
                      const m = findMember(agenda.roles.conductingId);
                      onOpenWhatsApp({
                        title: 'Recordatorio: Dirigir reunión',
                        recipientName: agenda.roles.conductingName,
                        phone: m?.phone || '',
                        message: generateRoleReminderMessage(
                          agenda,
                          'dirigir la reunión',
                          agenda.roles.conductingName,
                          m?.gender,
                          settings
                        ),
                      });
                    }}
                    className="min-w-[44px] min-h-[44px] rounded-lg border border-[#D4D9DF] hover:bg-[#EDF5F8] text-[#006184] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Counter + Attendance */}
              <div className="flex items-end gap-2">
                <div className="flex-1 min-w-0">
                  <SearchableSelect
                    id="role-counter"
                    label="Cuenta asistencia"
                    value={agenda.roles.counterId || ''}
                    options={memberOptions}
                    placeholder={agenda.roles.counterName || 'Asignar responsable...'}
                    onChange={(val, opt) =>
                      patchRoles({ counterId: val || undefined, counterName: opt?.label || '' })
                    }
                  />
                </div>
                {agenda.roles.counterName && (
                  <button
                    type="button"
                    title="Recordar por WhatsApp"
                    aria-label="Recordar por WhatsApp a quien cuenta asistencia"
                    onClick={() => {
                      const m = findMember(agenda.roles.counterId);
                      onOpenWhatsApp({
                        title: 'Recordatorio: Conteo de asistencia',
                        recipientName: agenda.roles.counterName,
                        phone: m?.phone || '',
                        message: generateRoleReminderMessage(
                          agenda,
                          'contar y registrar la asistencia',
                          agenda.roles.counterName,
                          m?.gender,
                          settings
                        ),
                      });
                    }}
                    className="min-w-[44px] min-h-[44px] rounded-lg border border-[#D4D9DF] hover:bg-[#EDF5F8] text-[#006184] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div>
                <label htmlFor="role-att-count" className="block text-xs font-medium text-[#5C6670] mb-1.5">
                  Asistencia registrada
                </label>
                <input
                  id="role-att-count"
                  type="number"
                  min={0}
                  value={agenda.roles.attendanceCount ?? ''}
                  onChange={(e) =>
                    patchRoles({
                      attendanceCount: e.target.value ? parseInt(e.target.value, 10) : undefined,
                    })
                  }
                  placeholder="Ej. 72"
                  className="w-full min-h-[44px] px-3 text-sm tabular-nums bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
                />
              </div>

              {/* Chorister */}
              <SearchableSelect
                id="role-chorister"
                label="Dirección de música"
                value={agenda.roles.choristerId || ''}
                options={memberOptions}
                placeholder={agenda.roles.choristerName || 'Seleccionar...'}
                onChange={(val, opt) =>
                  patchRoles({ choristerId: val || undefined, choristerName: opt?.label || '' })
                }
              />

              {/* Organist */}
              <SearchableSelect
                id="role-organist"
                label="Pianista / Organista"
                value={agenda.roles.organistId || ''}
                options={memberOptions}
                placeholder={agenda.roles.organistName || 'Seleccionar...'}
                onChange={(val, opt) =>
                  patchRoles({ organistId: val || undefined, organistName: opt?.label || '' })
                }
              />
            </div>
          </section>

          {/* Section 3: Hymns & Prayers */}
          <section className="bg-white border border-[#E2E5E9] rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Music className="w-4 h-4 text-[#006184]" />
              <h2 className="font-serif text-lg font-semibold text-[#1B2126]">
                Himnos y oraciones
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <SearchableSelect
                id="hymn-open"
                label="Himno de apertura"
                value={agenda.openingHymnId || ''}
                options={hymnOptions}
                placeholder="Buscar himno por número o título..."
                onChange={(val) => patch({ openingHymnId: val || undefined })}
              />

              <div className="flex items-end gap-2">
                <div className="flex-1 min-w-0">
                  <SearchableSelect
                    id="prayer-open"
                    label="Primera oración (invocación)"
                    value={agenda.openingPrayerId || ''}
                    options={memberOptions}
                    placeholder={agenda.openingPrayerName || 'Seleccionar miembro...'}
                    onChange={(val, opt) =>
                      patch({
                        openingPrayerId: val || undefined,
                        openingPrayerName: opt?.label || '',
                      })
                    }
                  />
                </div>
                {agenda.openingPrayerName && (
                  <button
                    type="button"
                    title="Invitar / recordar oración por WhatsApp"
                    aria-label="Enviar WhatsApp para primera oración"
                    onClick={() => {
                      const m = findMember(agenda.openingPrayerId);
                      onOpenWhatsApp({
                        title: 'Invitación: Primera oración',
                        recipientName: agenda.openingPrayerName,
                        phone: m?.phone || '',
                        message: generatePrayerMessage(
                          agenda,
                          'opening',
                          agenda.openingPrayerName,
                          m?.gender,
                          settings
                        ),
                      });
                    }}
                    className="min-w-[44px] min-h-[44px] rounded-lg border border-[#D4D9DF] hover:bg-[#EDF5F8] text-[#006184] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </button>
                )}
              </div>

              <SearchableSelect
                id="hymn-sac"
                label="Himno sacramental"
                value={agenda.sacramentHymnId || ''}
                options={hymnOptions}
                placeholder="Buscar himno sacramental..."
                onChange={(val) => patch({ sacramentHymnId: val || undefined })}
              />

              <SearchableSelect
                id="hymn-inter"
                label="Himno intermedio (opcional)"
                value={agenda.intermediateHymnId || ''}
                options={hymnOptions}
                placeholder="Sin himno intermedio"
                onChange={(val) => patch({ intermediateHymnId: val || undefined })}
              />

              <SearchableSelect
                id="hymn-close"
                label="Himno final"
                value={agenda.closingHymnId || ''}
                options={hymnOptions}
                placeholder="Buscar himno final..."
                onChange={(val) => patch({ closingHymnId: val || undefined })}
              />

              <div className="flex items-end gap-2">
                <div className="flex-1 min-w-0">
                  <SearchableSelect
                    id="prayer-close"
                    label="Última oración (bendición)"
                    value={agenda.closingPrayerId || ''}
                    options={memberOptions}
                    placeholder={agenda.closingPrayerName || 'Seleccionar miembro...'}
                    onChange={(val, opt) =>
                      patch({
                        closingPrayerId: val || undefined,
                        closingPrayerName: opt?.label || '',
                      })
                    }
                  />
                </div>
                {agenda.closingPrayerName && (
                  <button
                    type="button"
                    title="Invitar / recordar oración por WhatsApp"
                    aria-label="Enviar WhatsApp para última oración"
                    onClick={() => {
                      const m = findMember(agenda.closingPrayerId);
                      onOpenWhatsApp({
                        title: 'Invitación: Última oración',
                        recipientName: agenda.closingPrayerName,
                        phone: m?.phone || '',
                        message: generatePrayerMessage(
                          agenda,
                          'closing',
                          agenda.closingPrayerName,
                          m?.gender,
                          settings
                        ),
                      });
                    }}
                    className="min-w-[44px] min-h-[44px] rounded-lg border border-[#D4D9DF] hover:bg-[#EDF5F8] text-[#006184] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="special-music" className="block text-xs font-medium text-[#5C6670] mb-1.5">
                Número musical especial (opcional)
              </label>
              <input
                id="special-music"
                type="text"
                value={agenda.specialMusicalNumber || ''}
                onChange={(e) => patch({ specialMusicalNumber: e.target.value })}
                placeholder="Ej. Coro de la Primaria · 'Yo sé que vive mi Señor'"
                className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
              />
            </div>
          </section>

          {/* Section 4: Gospel Messages / Speakers */}
          <section className="bg-white border border-[#E2E5E9] rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#006184]" />
                <h2 className="font-serif text-lg font-semibold text-[#1B2126]">
                  Mensajes del Evangelio
                </h2>
              </div>

              {agenda.meetingType !== 'ayuno' && (
                <div className="flex flex-wrap items-center gap-2">
                  {agenda.meetingType === 'regular_2' && agenda.speakers.length < 2 && (
                    <button
                      type="button"
                      onClick={() => ensureSpeakerCount(2)}
                      className="min-h-[38px] px-3 text-xs font-medium text-[#006184] bg-[#EDF5F8] hover:bg-[#DDECF2] rounded-lg cursor-pointer"
                    >
                      Completar 2 espacios
                    </button>
                  )}
                  {agenda.meetingType === 'regular_3' && agenda.speakers.length < 3 && (
                    <button
                      type="button"
                      onClick={() => ensureSpeakerCount(3)}
                      className="min-h-[38px] px-3 text-xs font-medium text-[#006184] bg-[#EDF5F8] hover:bg-[#DDECF2] rounded-lg cursor-pointer"
                    >
                      Completar 3 espacios
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => addSpeaker(false)}
                    className="inline-flex items-center gap-1 min-h-[38px] px-3 text-xs font-medium text-white bg-[#006184] hover:bg-[#004A66] rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Discursante
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowMissionaryModal(true)}
                    className="inline-flex items-center gap-1 min-h-[38px] px-3 text-xs font-medium text-[#006184] bg-[#EDF5F8] hover:bg-[#DDECF2] rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Misionera
                  </button>
                  <button
                    type="button"
                    onClick={() => addSpeaker(true)}
                    className="inline-flex items-center gap-1 min-h-[38px] px-3 text-xs font-medium text-[#1B2126] bg-[#F2F4F6] hover:bg-[#E7EBEF] rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Visita de estaca
                  </button>
                </div>
              )}
            </div>

            {agenda.meetingType === 'ayuno' ? (
              <div className="rounded-xl bg-[#F7F9FA] border border-[#E2E5E9] p-5 text-center space-y-2">
                <p className="font-serif text-base font-medium text-[#1B2126]">
                  Domingo de ayuno y testimonios
                </p>
                <p className="text-sm text-[#5C6670] max-w-md mx-auto">
                  Después de la Santa Cena, la congregación participa compartiendo testimonios breves centrados en Jesucristo.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => addSpeaker(false)}
                    className="text-xs font-medium text-[#006184] hover:underline cursor-pointer"
                  >
                    + Agregar un testimonio inicial asignado (opcional)
                  </button>
                </div>
              </div>
            ) : null}

            {orderedSpeakers.length > 0 && (
              <div className="divide-y divide-[#ECEFF2]">
                {orderedSpeakers.map((sp, idx) => {
                  const member = findMember(sp.memberId);
                  return (
                    <div key={sp.id} className="py-5 first:pt-2 last:pb-1 space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-sm">
                          <span className="font-serif font-semibold text-[#1B2126] tabular-nums">
                            {idx + 1}. {sp.speakerName || 'Discursante sin asignar'}
                          </span>
                          {sp.isStakeVisitor && (
                            <span className="text-xs font-medium text-[#8E6E30]">
                              · Visita de estaca
                            </span>
                          )}
                          <span className={`text-xs font-semibold ${SPEAKER_STATUS_STYLES[sp.status]}`}>
                            · {SPEAKER_STATUS_LABELS[sp.status]}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveSpeaker(idx, -1)}
                            disabled={idx === 0}
                            aria-label="Subir"
                            className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#5C6670] hover:text-[#1B2126] disabled:opacity-30 rounded-lg cursor-pointer"
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveSpeaker(idx, 1)}
                            disabled={idx === orderedSpeakers.length - 1}
                            aria-label="Bajar"
                            className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#5C6670] hover:text-[#1B2126] disabled:opacity-30 rounded-lg cursor-pointer"
                          >
                            <ArrowDown className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeSpeaker(sp.id)}
                            aria-label="Quitar discursante"
                            className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#9B3A3A] hover:bg-[#9B3A3A]/8 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        {sp.isStakeVisitor ? (
                          <>
                            <div>
                              <label className="block text-xs font-medium text-[#5C6670] mb-1.5">
                                Nombre de la visita
                              </label>
                              <input
                                type="text"
                                value={sp.speakerName}
                                onChange={(e) => updateSpeaker(sp.id, { speakerName: e.target.value })}
                                placeholder="Ej. Hno. Fernando Aguilar"
                                className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-xs font-medium text-[#5C6670] mb-1.5">
                                  Llamamiento de estaca
                                </label>
                                <input
                                  type="text"
                                  value={sp.stakeRole || ''}
                                  onChange={(e) => updateSpeaker(sp.id, { stakeRole: e.target.value })}
                                  placeholder="Sumo Consejo"
                                  className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-medium text-[#5C6670] mb-1.5">
                                  Teléfono WhatsApp
                                </label>
                                <input
                                  type="tel"
                                  value={sp.phone || ''}
                                  onChange={(e) => updateSpeaker(sp.id, { phone: e.target.value })}
                                  placeholder="54911..."
                                  className="w-full min-h-[44px] px-3 text-sm tabular-nums bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
                                />
                              </div>
                            </div>
                          </>
                        ) : (
                          <SearchableSelect
                            label="Miembro"
                            value={sp.memberId || ''}
                            options={memberOptions}
                            placeholder={sp.speakerName || 'Elegir de la lista de miembros...'}
                            onChange={(val, opt) => {
                              const found = members.find((m) => m.id === val);
                              updateSpeaker(sp.id, {
                                memberId: val || undefined,
                                speakerName: opt?.label || '',
                                phone: found?.phone || '',
                                gender: found?.gender,
                              });
                            }}
                          />
                        )}

                        <SearchableSelect
                          label="Tema desde la base (opcional)"
                          value={sp.topicId || ''}
                          options={topicOptions}
                          placeholder="Seleccionar un tema..."
                          onChange={(val) => {
                            const t = topics.find((x) => x.id === val);
                            if (t) {
                              updateSpeaker(sp.id, {
                                topicId: val,
                                customTopic: t.title,
                                scriptureRef: t.scripture,
                                minutes: t.suggestedMinutes,
                              });
                            } else {
                              updateSpeaker(sp.id, { topicId: undefined });
                            }
                          }}
                        />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-[1fr_100px_190px] gap-3">
                        <div>
                          <label className="block text-xs font-medium text-[#5C6670] mb-1.5">
                            Título del tema / mensaje
                          </label>
                          <input
                            type="text"
                            value={sp.customTopic}
                            onChange={(e) => updateSpeaker(sp.id, { customTopic: e.target.value })}
                            placeholder="Escribe o ajusta el tema..."
                            className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#5C6670] mb-1.5">
                            Minutos
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={60}
                            value={sp.minutes}
                            onChange={(e) =>
                              updateSpeaker(sp.id, {
                                minutes: parseInt(e.target.value, 10) || 10,
                              })
                            }
                            className="w-full min-h-[44px] px-3 text-sm tabular-nums bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#5C6670] mb-1.5">
                            Registro / cumplimiento
                          </label>
                          <select
                            value={sp.status}
                            onChange={(e) =>
                              updateSpeaker(sp.id, { status: e.target.value as SpeakerStatus })
                            }
                            className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
                          >
                            {(Object.keys(SPEAKER_STATUS_LABELS) as SpeakerStatus[]).map((st) => (
                              <option key={st} value={st}>
                                {SPEAKER_STATUS_LABELS[st]}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {(sp.status === 'faltazo' || sp.status === 'reprogramado') && (
                        <div>
                          <label className="block text-xs font-medium text-[#9B3A3A] mb-1.5">
                            Motivo por el que no dio el discurso / faltazo
                          </label>
                          <input
                            type="text"
                            value={sp.absenceReason || ''}
                            onChange={(e) =>
                              updateSpeaker(sp.id, { absenceReason: e.target.value })
                            }
                            placeholder="Ej. Enfermedad, viaje laboral, no avisó..."
                            className="w-full min-h-[44px] px-3 text-sm bg-[#FDF7F7] border border-[#DFB9B9] rounded-lg focus-visible:outline-2 focus-visible:outline-[#9B3A3A]"
                          />
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            onOpenWhatsApp({
                              title: 'Invitación formal a discursar',
                              recipientName: sp.speakerName || 'Discursante',
                              phone: sp.phone || member?.phone || '',
                              message: generateSpeakerInviteMessage(
                                agenda,
                                { ...sp, gender: sp.gender || member?.gender },
                                settings
                              ),
                            })
                          }
                          className="min-h-[38px] px-3 text-xs font-medium text-[#1F6E51] bg-[#EDF5F1] hover:bg-[#DCEBE4] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          Invitar por WhatsApp
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onOpenWhatsApp({
                              title: 'Recordatorio de discurso',
                              recipientName: sp.speakerName || 'Discursante',
                              phone: sp.phone || member?.phone || '',
                              message: generateSpeakerReminderMessage(
                                agenda,
                                { ...sp, gender: sp.gender || member?.gender },
                                settings
                              ),
                            })
                          }
                          className="min-h-[38px] px-3 text-xs font-medium text-[#006184] bg-[#EDF5F8] hover:bg-[#DDECF2] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Bell className="w-3.5 h-3.5" />
                          Recordatorio
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Section 5: Announcements & Notes */}
          <section className="bg-white border border-[#E2E5E9] rounded-2xl p-5 space-y-3.5">
            <h2 className="font-serif text-lg font-semibold text-[#1B2126]">
              Anuncios y notas
            </h2>
            <textarea
              rows={3}
              value={agenda.announcements || ''}
              onChange={(e) => patch({ announcements: e.target.value })}
              placeholder="Anuncios de la rama, actividades próximas, horarios especiales..."
              className="w-full p-3 text-sm leading-relaxed bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
            />
          </section>
        </div>
      </div>

      {showMissionaryModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const trimmedName = missionaryName.trim();
              if (!trimmedName) return;
              const newMember: Member = {
                id: createId('m'),
                name: trimmedName,
                phone: missionaryPhone.trim(),
                gender: 'F',
                calling: 'Misionera de tiempo completo',
                ageGroup: 'Adulto',
                priesthood: 'Ninguno',
                active: true,
              };
              onUpdateMembers?.([...members, newMember]);
              const nextOrder = agenda.speakers.length + 1;
              const newSpeaker: SpeakerAssignment = {
                id: createId('sp'),
                memberId: newMember.id,
                speakerName: newMember.name,
                phone: newMember.phone || undefined,
                isStakeVisitor: false,
                customTopic: '',
                minutes: agenda.meetingType === 'regular_3' ? 10 : 12,
                order: nextOrder,
                status: 'pendiente',
              };
              patch({ speakers: [...agenda.speakers, newSpeaker] });
              setMissionaryName('');
              setMissionaryPhone('');
              setShowMissionaryModal(false);
            }}
            className="bg-white border border-[#E2E5E9] rounded-2xl w-full max-w-md p-5 space-y-4 shadow-xl"
          >
            <div>
              <h3 className="font-serif text-lg font-semibold text-[#1B2126]">
                Agregar misionera
              </h3>
              <p className="text-xs text-[#5C6670] mt-1">
                Se agregará al listado general para que también puedas asignarla al piano, dirección de la música u oraciones.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C6670] mb-1.5">
                Nombre de la misionera
              </label>
              <input
                type="text"
                required
                autoFocus
                value={missionaryName}
                onChange={(e) => setMissionaryName(e.target.value)}
                placeholder="Ej. Hna. Sofía López"
                className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5C6670] mb-1.5">
                Teléfono WhatsApp (opcional)
              </label>
              <input
                type="tel"
                value={missionaryPhone}
                onChange={(e) => setMissionaryPhone(e.target.value)}
                placeholder="54911..."
                className="w-full min-h-[44px] px-3 text-sm tabular-nums bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setMissionaryName('');
                  setMissionaryPhone('');
                  setShowMissionaryModal(false);
                }}
                className="min-h-[40px] px-4 text-xs font-medium text-[#5C6670] hover:bg-[#F2F4F6] rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="min-h-[40px] px-4 text-xs font-medium text-white bg-[#006184] hover:bg-[#004A66] rounded-lg cursor-pointer"
              >
                Guardar y asignar
              </button>
            </div>
          </form>
        </div>
      )}
      <PrintablePulpitAgenda
        agenda={agenda}
        hymns={hymns}
        business={business}
        settings={settings}
      />
    </div>
  );
}
