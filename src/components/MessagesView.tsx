import React, { useState, useEffect, useMemo } from 'react';
import { MessageCircle, Copy, Check, ExternalLink } from 'lucide-react';
import type { BranchSettings, Hymn, Member, SacramentAgenda } from '../types.ts';
import { formatSundayShort } from '../lib/dates.ts';
import {
  buildWhatsAppUrl,
  generateFullAgendaSummary,
  generatePrayerMessage,
  generateRoleReminderMessage,
  generateSacramentGroupSummary,
  generateSacramentRoleMessage,
  generateSpeakerInviteMessage,
  generateSpeakerReminderMessage,
} from '../lib/whatsapp.ts';

type TemplateKey =
  | 'speaker_invite'
  | 'speaker_reminder'
  | 'prayer_invite'
  | 'prayer_reminder'
  | 'sacrament_individual'
  | 'sacrament_group'
  | 'role_reminder'
  | 'full_agenda';

interface MessagesViewProps {
  agendas: SacramentAgenda[];
  selectedAgendaId: string;
  onSelectAgenda: (id: string) => void;
  members: Member[];
  hymns: Hymn[];
  settings: BranchSettings;
}

const TEMPLATES: { key: TemplateKey; label: string; group: string }[] = [
  { key: 'speaker_invite', label: 'Invitación formal a discursante', group: 'Discursos' },
  { key: 'speaker_reminder', label: 'Recordatorio a discursante', group: 'Discursos' },
  { key: 'prayer_invite', label: 'Invitación para oración', group: 'Oraciones' },
  { key: 'prayer_reminder', label: 'Recordatorio de oración', group: 'Oraciones' },
  { key: 'sacrament_individual', label: 'Recordatorio individual Santa Cena', group: 'Santa Cena' },
  { key: 'sacrament_group', label: 'Resumen grupal Santa Cena', group: 'Santa Cena' },
  { key: 'role_reminder', label: 'Recordatorio de rol (dirigir / contar)', group: 'Roles' },
  { key: 'full_agenda', label: 'Resumen completo de la agenda', group: 'General' },
];

export function MessagesView({
  agendas,
  selectedAgendaId,
  onSelectAgenda,
  members,
  hymns,
  settings,
}: MessagesViewProps) {
  const sortedAgendas = [...agendas].sort((a, b) => a.date.localeCompare(b.date));
  const agenda = sortedAgendas.find((a) => a.id === selectedAgendaId) ?? sortedAgendas[0];

  const [template, setTemplate] = useState<TemplateKey>('speaker_invite');
  const [recipientKey, setRecipientKey] = useState('');
  const [phone, setPhone] = useState('');
  const [messageText, setMessageText] = useState('');
  const [copied, setCopied] = useState(false);

  const recipients = useMemo(() => {
    if (!agenda) return [];
    const findM = (id?: string) => (id ? members.find((m) => m.id === id) : undefined);

    if (template === 'speaker_invite' || template === 'speaker_reminder') {
      return agenda.speakers.map((s) => {
        const m = findM(s.memberId);
        return {
          key: s.id,
          label: `${s.speakerName || 'Sin nombre'} (${s.minutes} min)`,
          phone: s.phone || m?.phone || '',
          speaker: s,
          member: m,
        };
      });
    }

    if (template === 'prayer_invite' || template === 'prayer_reminder') {
      const list: { key: string; label: string; phone: string; kind: 'opening' | 'closing'; name: string; gender?: 'M' | 'F' }[] = [];
      if (agenda.openingPrayerName) {
        const m = findM(agenda.openingPrayerId);
        list.push({
          key: 'opening',
          label: `${agenda.openingPrayerName} · Primera oración`,
          phone: m?.phone || '',
          kind: 'opening',
          name: agenda.openingPrayerName,
          gender: m?.gender,
        });
      }
      if (agenda.closingPrayerName) {
        const m = findM(agenda.closingPrayerId);
        list.push({
          key: 'closing',
          label: `${agenda.closingPrayerName} · Última oración`,
          phone: m?.phone || '',
          kind: 'closing',
          name: agenda.closingPrayerName,
          gender: m?.gender,
        });
      }
      return list;
    }

    if (template === 'sacrament_individual') {
      const list: { key: string; label: string; phone: string; name: string; role: string; gender?: 'M' | 'F' }[] = [];
      if (agenda.sacrament.breadProviderName) {
        const m = findM(agenda.sacrament.breadProviderId);
        list.push({
          key: 'bread',
          label: `${agenda.sacrament.breadProviderName} · Trae el pan`,
          phone: m?.phone || '',
          name: agenda.sacrament.breadProviderName,
          role: 'Traer el pan de la Santa Cena',
          gender: m?.gender,
        });
      }
      if (agenda.sacrament.blessBreadName) {
        const m = findM(agenda.sacrament.blessBreadMemberId);
        list.push({
          key: 'blessBread',
          label: `${agenda.sacrament.blessBreadName} · Bendice el pan`,
          phone: m?.phone || '',
          name: agenda.sacrament.blessBreadName,
          role: 'Bendecir el pan de la Santa Cena',
          gender: m?.gender,
        });
      }
      if (agenda.sacrament.blessWaterName) {
        const m = findM(agenda.sacrament.blessWaterMemberId);
        list.push({
          key: 'blessWater',
          label: `${agenda.sacrament.blessWaterName} · Bendice el agua`,
          phone: m?.phone || '',
          name: agenda.sacrament.blessWaterName,
          role: 'Bendecir el agua de la Santa Cena',
          gender: m?.gender,
        });
      }
      agenda.sacrament.prepMemberIds.forEach((id) => {
        const m = findM(id);
        if (m) {
          list.push({
            key: `prep_${id}`,
            label: `${m.name} · Prepara la mesa`,
            phone: m.phone || '',
            name: m.name,
            role: 'Preparar la mesa de la Santa Cena',
            gender: m.gender,
          });
        }
      });
      agenda.sacrament.passMemberIds.forEach((id) => {
        const m = findM(id);
        if (m) {
          list.push({
            key: `pass_${id}`,
            label: `${m.name} · Reparte`,
            phone: m.phone || '',
            name: m.name,
            role: 'Repartir la Santa Cena',
            gender: m.gender,
          });
        }
      });
      return list;
    }

    if (template === 'role_reminder') {
      const list: { key: string; label: string; phone: string; name: string; role: string; gender?: 'M' | 'F' }[] = [];
      if (agenda.roles.conductingName) {
        const m = findM(agenda.roles.conductingId);
        list.push({
          key: 'conducting',
          label: `${agenda.roles.conductingName} · Dirige`,
          phone: m?.phone || '',
          name: agenda.roles.conductingName,
          role: 'dirigir la reunión sacramental',
          gender: m?.gender,
        });
      }
      if (agenda.roles.counterName) {
        const m = findM(agenda.roles.counterId);
        list.push({
          key: 'counter',
          label: `${agenda.roles.counterName} · Cuenta asistencia`,
          phone: m?.phone || '',
          name: agenda.roles.counterName,
          role: 'contar y registrar la asistencia',
          gender: m?.gender,
        });
      }
      if (agenda.roles.choristerName) {
        const m = findM(agenda.roles.choristerId);
        list.push({
          key: 'chorister',
          label: `${agenda.roles.choristerName} · Dir. música`,
          phone: m?.phone || '',
          name: agenda.roles.choristerName,
          role: 'dirigir los himnos',
          gender: m?.gender,
        });
      }
      if (agenda.roles.organistName) {
        const m = findM(agenda.roles.organistId);
        list.push({
          key: 'organist',
          label: `${agenda.roles.organistName} · Pianista`,
          phone: m?.phone || '',
          name: agenda.roles.organistName,
          role: 'acompañar los himnos en el piano',
          gender: m?.gender,
        });
      }
      return list;
    }

    return [];
  }, [agenda, template, members]);

  useEffect(() => {
    if (recipients.length > 0 && !recipients.some((r) => r.key === recipientKey)) {
      setRecipientKey(recipients[0].key);
    } else if (recipients.length === 0) {
      setRecipientKey('');
    }
  }, [recipients, recipientKey]);

  useEffect(() => {
    if (!agenda) return;
    setCopied(false);

    if (template === 'sacrament_group') {
      setPhone('');
      setMessageText(generateSacramentGroupSummary(agenda, members, settings));
      return;
    }
    if (template === 'full_agenda') {
      setPhone('');
      setMessageText(generateFullAgendaSummary(agenda, hymns, members, settings));
      return;
    }

    const r = recipients.find((x) => x.key === recipientKey) ?? recipients[0];
    if (!r) {
      setPhone('');
      setMessageText('No hay personas asignadas en esta categoría para el domingo seleccionado.');
      return;
    }

    setPhone(r.phone);

    if (template === 'speaker_invite' && 'speaker' in r) {
      setMessageText(
        generateSpeakerInviteMessage(agenda, { ...r.speaker, gender: r.speaker.gender || r.member?.gender }, settings)
      );
    } else if (template === 'speaker_reminder' && 'speaker' in r) {
      setMessageText(
        generateSpeakerReminderMessage(agenda, { ...r.speaker, gender: r.speaker.gender || r.member?.gender }, settings)
      );
    } else if (template === 'prayer_invite' && 'kind' in r) {
      setMessageText(generatePrayerMessage(agenda, r.kind, r.name, r.gender, settings, false));
    } else if (template === 'prayer_reminder' && 'kind' in r) {
      setMessageText(generatePrayerMessage(agenda, r.kind, r.name, r.gender, settings, true));
    } else if (template === 'sacrament_individual' && 'role' in r) {
      setMessageText(generateSacramentRoleMessage(agenda, r.role, r.name, r.gender, settings));
    } else if (template === 'role_reminder' && 'role' in r) {
      setMessageText(generateRoleReminderMessage(agenda, r.role, r.name, r.gender, settings));
    }
  }, [agenda, template, recipientKey, recipients, members, hymns, settings]);

  if (!agenda) {
    return (
      <div className="bg-white border border-[#E2E5E9] rounded-2xl p-8 text-center text-sm text-[#5C6670]">
        Crea primero una agenda sacramental para generar mensajes formales.
      </div>
    );
  }

  const waUrl = buildWhatsAppUrl(phone, messageText, settings.defaultCountryCode);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(messageText);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = messageText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif text-2xl md:text-3xl font-semibold text-[#1B2126]">
          Mensajes y recordatorios
        </h1>
        <p className="text-sm text-[#5C6670] mt-1">
          Genera invitaciones formales y recordatorios reverentes listos para enviar por WhatsApp.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-5 items-start">
        {/* Left: Template Picker */}
        <aside className="bg-white border border-[#E2E5E9] rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-[#ECEFF2]">
            <label htmlFor="msg-sunday" className="block text-xs font-medium text-[#5C6670] mb-1.5">
              Domingo
            </label>
            <select
              id="msg-sunday"
              value={agenda.id}
              onChange={(e) => onSelectAgenda(e.target.value)}
              className="w-full min-h-[44px] px-3 text-sm tabular-nums bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
            >
              {sortedAgendas.map((a) => (
                <option key={a.id} value={a.id}>
                  {formatSundayShort(a.date)} · {a.date}
                </option>
              ))}
            </select>
          </div>

          <div className="divide-y divide-[#ECEFF2]">
            {TEMPLATES.map((t) => {
              const active = template === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTemplate(t.key)}
                  className={`w-full min-h-[48px] px-4 py-3 text-left transition-colors cursor-pointer ${
                    active ? 'bg-[#EDF5F8]' : 'hover:bg-[#F9FAFB]'
                  }`}
                >
                  <div className={`text-sm ${active ? 'font-semibold text-[#004A66]' : 'text-[#1B2126]'}`}>
                    {t.label}
                  </div>
                  <div className="text-[11px] text-[#5C6670] mt-0.5">{t.group}</div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right: Composer */}
        <section className="bg-white border border-[#E2E5E9] rounded-2xl p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {recipients.length > 0 && (
              <div>
                <label htmlFor="msg-recipient" className="block text-xs font-medium text-[#5C6670] mb-1.5">
                  Destinatario asignado
                </label>
                <select
                  id="msg-recipient"
                  value={recipientKey}
                  onChange={(e) => setRecipientKey(e.target.value)}
                  className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
                >
                  {recipients.map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor="msg-phone" className="block text-xs font-medium text-[#5C6670] mb-1.5">
                Teléfono de WhatsApp (opcional si es para grupo)
              </label>
              <input
                id="msg-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={`Ej. ${settings.defaultCountryCode.replace('+', '')}91155551234`}
                className="w-full min-h-[44px] px-3 text-sm tabular-nums bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="msg-body" className="block text-xs font-medium text-[#5C6670] mb-1.5">
              Vista previa del mensaje (editable)
            </label>
            <textarea
              id="msg-body"
              rows={12}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="w-full p-4 text-sm leading-relaxed bg-[#F9FAFB] border border-[#D4D9DF] rounded-xl focus-visible:outline-2 focus-visible:outline-[#006184]"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[46px] px-5 py-2.5 text-sm font-medium text-[#1B2126] bg-[#F2F4F6] hover:bg-[#E7EBEF] rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-[#1F6E51]" />
                  Mensaje copiado
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Copiar mensaje
                </>
              )}
            </button>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[46px] px-5 py-2.5 text-sm font-medium text-white bg-[#1F6E51] hover:bg-[#17553E] rounded-lg inline-flex items-center justify-center gap-2 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Abrir en WhatsApp
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
