import type {
  BranchSettings,
  Gender,
  Hymn,
  Member,
  SacramentAgenda,
  SpeakerAssignment,
} from '../types.ts';
import { formatSundayLong } from './dates.ts';

function salutation(name: string, gender?: Gender): string {
  const first = name.trim().split(/\s+/)[0] || name;
  if (gender === 'F') return `Estimada hermana ${first}`;
  return `Estimado hermano ${first}`;
}

export function cleanPhone(raw: string, defaultCountryCode = '+54'): string {
  if (!raw) return '';
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (raw.trim().startsWith('+')) return digits;
  if (digits.length >= 11) return digits;
  const cc = defaultCountryCode.replace(/[^\d]/g, '');
  return cc ? `${cc}${digits}` : digits;
}

export function buildWhatsAppUrl(
  phone: string,
  message: string,
  defaultCountryCode = '+54'
): string {
  const normalized = cleanPhone(phone, defaultCountryCode);
  const encoded = encodeURIComponent(message);
  if (normalized) {
    return `https://wa.me/${normalized}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

export function generateSpeakerInviteMessage(
  agenda: SacramentAgenda,
  speaker: SpeakerAssignment,
  settings: BranchSettings
): string {
  const dateText = formatSundayLong(agenda.date);
  const topicText = speaker.customTopic
    ? `"${speaker.customTopic}"${speaker.scriptureRef ? ` (${speaker.scriptureRef})` : ''}`
    : 'un tema centrado en Jesucristo';

  return [
    `${salutation(speaker.speakerName, speaker.gender)}, reciba un cordial saludo de parte de la ${settings.senderName} de ${settings.unitName}.`,
    '',
    `Nos gustaría extenderle una afectuosa invitación para compartir un mensaje del Evangelio en nuestra reunión sacramental del día *${dateText}* a las *${agenda.startTime} hs*.`,
    '',
    `• *Tema sugerido:* ${topicText}`,
    `• *Tiempo aproximado:* ${speaker.minutes} minutos`,
    `• *Lugar:* ${settings.meetingLocation}`,
    '',
    'Agradecemos que nos confirme por este medio si podrá aceptar esta asignación. Si surge algún inconveniente o necesita alguna orientación adicional, quedamos a su disposición.',
    '',
    `Con aprecio y gratitud,\n${settings.senderName}\n${settings.unitName}`,
  ].join('\n');
}

export function generateSpeakerReminderMessage(
  agenda: SacramentAgenda,
  speaker: SpeakerAssignment,
  settings: BranchSettings
): string {
  const dateText = formatSundayLong(agenda.date);
  const topicText = speaker.customTopic
    ? `"${speaker.customTopic}"${speaker.scriptureRef ? ` (${speaker.scriptureRef})` : ''}`
    : 'su mensaje asignado';

  return [
    `${salutation(speaker.speakerName, speaker.gender)}, ¡esperamos que se encuentre muy bien!`,
    '',
    `Le escribimos con mucho cariño para recordarle su participación como discursante en la reunión sacramental de *${settings.unitName}* este *${dateText}* a las *${agenda.startTime} hs*.`,
    '',
    `• *Tema:* ${topicText}`,
    `• *Duración aproximada:* ${speaker.minutes} minutos`,
    `• *Sugerencia:* Si es posible, le invitamos a llegar unos 10 minutos antes para sentarse en el estrado.`,
    '',
    'Gracias de corazón por su disposición y por fortalecer la fe de los hermanos. ¡Nos vemos el domingo!',
    '',
    `${settings.senderName}\n${settings.unitName}`,
  ].join('\n');
}

export function generatePrayerMessage(
  agenda: SacramentAgenda,
  kind: 'opening' | 'closing',
  personName: string,
  gender: Gender | undefined,
  settings: BranchSettings,
  isReminder = false
): string {
  const dateText = formatSundayLong(agenda.date);
  const label = kind === 'opening' ? 'la *primera oración (invocación)*' : 'la *última oración (bendición)*';

  if (isReminder) {
    return [
      `${salutation(personName, gender)}, un cordial saludo de ${settings.unitName}.`,
      '',
      `Le recordamos con aprecio que ha sido invitado/a a ofrecer ${label} en nuestra reunión sacramental de este *${dateText}* a las *${agenda.startTime} hs*.`,
      '',
      'Le agradecemos su disposición y el espíritu que aporta a nuestra reunión. ¡Que tenga una bendecida semana!',
      '',
      `${settings.senderName}`,
    ].join('\n');
  }

  return [
    `${salutation(personName, gender)}, reciba un afectuoso saludo de parte de la ${settings.senderName} de ${settings.unitName}.`,
    '',
    `Quisiéramos invitarle a ofrecer ${label} en la reunión sacramental del día *${dateText}* a las *${agenda.startTime} hs*.`,
    '',
    'Por favor, confírmenos por este medio si podrá acompañarnos. ¡Muchas gracias!',
    '',
    `${settings.senderName}\n${settings.unitName}`,
  ].join('\n');
}

export function generateSacramentRoleMessage(
  agenda: SacramentAgenda,
  roleLabel: string,
  personName: string,
  gender: Gender | undefined,
  settings: BranchSettings,
  extraNote?: string
): string {
  const dateText = formatSundayLong(agenda.date);
  const lines = [
    `${salutation(personName, gender)}, reciba un cordial saludo de ${settings.unitName}.`,
    '',
    `Le recordamos su asignación para la ordenanza de la *Santa Cena* este domingo *${dateText}* a las *${agenda.startTime} hs*:`,
    '',
    `• *Asignación:* ${roleLabel}`,
    `• *Lugar:* ${settings.meetingLocation}`,
  ];
  if (extraNote) {
    lines.push(`• *Indicación:* ${extraNote}`);
  }
  lines.push(
    '',
    'Le invitamos a asistir con anticipación (15 minutos antes) y con vestimenta apropiada para honrar esta sagrada ordenanza.',
    '',
    'Por favor, confírmenos de recibido o avísenos si necesita apoyo para cubrir su turno.',
    '',
    `Con gratitud,\n${settings.senderName}\n${settings.unitName}`
  );
  return lines.join('\n');
}

export function generateSacramentGroupSummary(
  agenda: SacramentAgenda,
  members: Member[],
  settings: BranchSettings
): string {
  const getNames = (ids: string[]) =>
    ids
      .map((id) => members.find((m) => m.id === id)?.name)
      .filter(Boolean)
      .join(', ') || 'Sin asignar';

  const dateText = formatSundayLong(agenda.date);
  const passList = [
    getNames(agenda.sacrament.passMemberIds),
    agenda.sacrament.extraPassNames?.trim(),
  ]
    .filter((x) => x && x !== 'Sin asignar')
    .join(', ');

  return [
    `*Asignaciones de la Santa Cena — ${settings.unitName}*`,
    `Domingo *${dateText}* · ${agenda.startTime} hs`,
    '',
    `• *Trae el pan:* ${agenda.sacrament.breadProviderName || 'Sin asignar'}`,
    `• *Preparan la mesa:* ${getNames(agenda.sacrament.prepMemberIds)}`,
    `• *Bendice el pan:* ${agenda.sacrament.blessBreadName || 'Sin asignar'}`,
    `• *Bendice el agua:* ${agenda.sacrament.blessWaterName || 'Sin asignar'}`,
    `• *Reparten:* ${passList || 'Sin asignar'}`,
    agenda.sacrament.notes ? `\nNota: ${agenda.sacrament.notes}` : '',
    '',
    'Por favor confirmen asistencia y recuerden llegar 15 minutos antes. ¡Muchas gracias por su servicio!',
  ]
    .filter((line) => line !== undefined)
    .join('\n');
}

export function generateRoleReminderMessage(
  agenda: SacramentAgenda,
  roleName: string,
  personName: string,
  gender: Gender | undefined,
  settings: BranchSettings
): string {
  const dateText = formatSundayLong(agenda.date);
  return [
    `${salutation(personName, gender)}, cordial saludo de la ${settings.senderName}.`,
    '',
    `Le recordamos su asignación de *${roleName}* en la reunión sacramental del domingo *${dateText}* a las *${agenda.startTime} hs* en ${settings.meetingLocation}.`,
    '',
    'Quedamos atentos a su confirmación. ¡Muchas gracias por su servicio!',
    '',
    `${settings.senderName}\n${settings.unitName}`,
  ].join('\n');
}

export function generateFullAgendaSummary(
  agenda: SacramentAgenda,
  hymns: Hymn[],
  members: Member[],
  settings: BranchSettings
): string {
  const findHymn = (id?: string) => {
    const h = hymns.find((x) => x.id === id);
    return h ? `#${h.number} – ${h.title}` : 'Por definir';
  };
  const dateText = formatSundayLong(agenda.date);
  const speakersText =
    agenda.meetingType === 'ayuno'
      ? '• Reunión de ayuno y testimonios'
      : agenda.speakers.length > 0
        ? agenda.speakers
            .sort((a, b) => a.order - b.order)
            .map(
              (s, i) =>
                `  ${i + 1}. ${s.speakerName}${s.isStakeVisitor ? ` (${s.stakeRole || 'Visita de estaca'})` : ''} — ${s.customTopic || 'Tema libre'} (${s.minutes} min)`
            )
            .join('\n')
        : '  • Sin discursantes asignados';

  const passNames = agenda.sacrament.passMemberIds
    .map((id) => members.find((m) => m.id === id)?.name)
    .filter(Boolean)
    .join(', ');

  return [
    `*Agenda Sacramental — ${settings.unitName}*`,
    `${dateText} · ${agenda.startTime} hs`,
    agenda.customTitle ? `*${agenda.customTitle}*` : '',
    '',
    `• *Preside:* ${agenda.roles.presidingName || '—'}`,
    `• *Dirige:* ${agenda.roles.conductingName || '—'}`,
    `• *Asistencia / Cuenta:* ${agenda.roles.counterName || '—'}`,
    `• *Música:* Dir. ${agenda.roles.choristerName || '—'} · Piano ${agenda.roles.organistName || '—'}`,
    '',
    `• *Himno apertura:* ${findHymn(agenda.openingHymnId)}`,
    `• *Primera oración:* ${agenda.openingPrayerName || '—'}`,
    `• *Himno sacramental:* ${findHymn(agenda.sacramentHymnId)}`,
    agenda.intermediateHymnId ? `• *Himno intermedio:* ${findHymn(agenda.intermediateHymnId)}` : '',
    '',
    '*Mensajes del Evangelio:*',
    speakersText,
    '',
    '*Santa Cena:*',
    `  Pan: ${agenda.sacrament.breadProviderName || '—'} | Bendición: ${agenda.sacrament.blessBreadName || '—'} / ${agenda.sacrament.blessWaterName || '—'}`,
    `  Reparten: ${passNames || '—'}`,
    '',
    `• *Himno final:* ${findHymn(agenda.closingHymnId)}`,
    `• *Última oración:* ${agenda.closingPrayerName || '—'}`,
  ]
    .filter((l) => l !== '')
    .join('\n');
}
