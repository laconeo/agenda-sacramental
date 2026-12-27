import React from 'react';
import type {
  BranchBusinessItem,
  BranchSettings,
  Hymn,
  SacramentAgenda,
} from '../types.ts';
import { MEETING_TYPE_LABELS } from '../types.ts';
import { formatSundayLong } from '../lib/dates.ts';

interface PrintablePulpitAgendaProps {
  agenda: SacramentAgenda;
  hymns: Hymn[];
  business: BranchBusinessItem[];
  settings: BranchSettings;
}

export function PrintablePulpitAgenda({
  agenda,
  hymns,
  business,
  settings,
}: PrintablePulpitAgendaProps) {
  const findHymn = (id?: string) => {
    if (!id) return null;
    const h = hymns.find((item) => item.id === id);
    return h ? `#${h.number} – ${h.title}` : null;
  };

  const openingHymn = findHymn(agenda.openingHymnId);
  const sacramentHymn = findHymn(agenda.sacramentHymnId);
  const intermediateHymn = findHymn(agenda.intermediateHymnId);
  const closingHymn = findHymn(agenda.closingHymnId);

  const sortedSpeakers = [...agenda.speakers].sort((a, b) => a.order - b.order);

  const relevantBusiness = business.filter(
    (b) =>
      b.agendaId === agenda.id ||
      (b.status === 'pendiente' && !b.agendaId)
  );

  return (
    <div className="hidden print:block bg-white text-[#111827] font-sans text-[13pt] leading-relaxed p-0 m-0">
      {/* Encabezado oficial */}
      <header className="border-b-2 border-[#1B2126] pb-3 mb-5">
        <div className="flex items-baseline justify-between gap-4">
          <p className="text-[10pt] font-semibold uppercase tracking-[0.14em] text-[#4B5563] m-0">
            {settings.unitName} · {settings.stakeName}
          </p>
          <p className="text-[10pt] font-medium text-[#4B5563] m-0 tabular-nums">
            {agenda.startTime} hs
          </p>
        </div>
        <h1 className="font-serif text-[20pt] font-bold text-[#111827] mt-1 mb-0.5 leading-tight">
          Agenda de Reunión Sacramental
        </h1>
        <p className="text-[12pt] font-medium text-[#1F2937] m-0">
          {formatSundayLong(agenda.date)} · {MEETING_TYPE_LABELS[agenda.meetingType]}
          {agenda.customTitle ? ` — ${agenda.customTitle}` : ''}
        </p>
        {agenda.theme && (
          <p className="text-[11pt] italic text-[#374151] mt-1 mb-0">
            Tema: {agenda.theme}
          </p>
        )}
      </header>

      {/* Autoridades y Música */}
      <section className="grid grid-cols-2 gap-x-6 gap-y-2 bg-[#F9FAFB] border border-[#D1D5DB] rounded-lg px-4 py-3 mb-5 break-inside-avoid">
        <div>
          <span className="text-[9.5pt] font-semibold uppercase tracking-wider text-[#6B7280] block">
            Preside
          </span>
          <span className="text-[12pt] font-semibold text-[#111827]">
            {agenda.roles.presidingName || '—'}
          </span>
        </div>
        <div>
          <span className="text-[9.5pt] font-semibold uppercase tracking-wider text-[#6B7280] block">
            Dirige
          </span>
          <span className="text-[12pt] font-semibold text-[#111827]">
            {agenda.roles.conductingName || '—'}
          </span>
        </div>
        <div>
          <span className="text-[9.5pt] font-semibold uppercase tracking-wider text-[#6B7280] block">
            Dirección de música
          </span>
          <span className="text-[11.5pt] text-[#1F2937]">
            {agenda.roles.choristerName || '—'}
          </span>
        </div>
        <div>
          <span className="text-[9.5pt] font-semibold uppercase tracking-wider text-[#6B7280] block">
            Organista / Pianista
          </span>
          <span className="text-[11.5pt] text-[#1F2937]">
            {agenda.roles.organistName || '—'}
          </span>
        </div>
      </section>

      {/* Apertura */}
      <section className="mb-5 break-inside-avoid">
        <h2 className="font-serif text-[13pt] font-bold uppercase tracking-wider text-[#004A66] border-b border-[#E5E7EB] pb-1 mb-2.5">
          1. Apertura
        </h2>
        <div className="space-y-2">
          <div className="flex justify-between gap-4">
            <span className="font-semibold text-[#374151]">Bienvenida y reconocimientos</span>
            <span className="text-[#4B5563] text-[11pt]">Quien dirige</span>
          </div>
          {agenda.announcements && (
            <div className="bg-[#F9FAFB] border-l-4 border-[#006184] pl-3 py-1.5 my-2">
              <span className="text-[10pt] font-semibold uppercase tracking-wider text-[#004A66] block mb-0.5">
                Anuncios
              </span>
              <p className="text-[11.5pt] text-[#1F2937] whitespace-pre-line m-0">
                {agenda.announcements}
              </p>
            </div>
          )}
          <div className="flex justify-between gap-4">
            <span className="font-semibold text-[#374151]">Primer himno</span>
            <span className="font-medium text-[#111827] text-right">
              {openingHymn || 'Por definir'}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="font-semibold text-[#374151]">Primera oración</span>
            <span className="font-medium text-[#111827] text-right">
              {agenda.openingPrayerName || 'Por definir'}
            </span>
          </div>
        </div>
      </section>

      {/* Asuntos de la Rama */}
      {relevantBusiness.length > 0 && (
        <section className="mb-5 break-inside-avoid">
          <h2 className="font-serif text-[13pt] font-bold uppercase tracking-wider text-[#004A66] border-b border-[#E5E7EB] pb-1 mb-2.5">
            2. Asuntos de la Rama
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 m-0">
            {relevantBusiness.map((item) => (
              <li key={item.id} className="text-[11.5pt] text-[#1F2937]">
                <span className="font-semibold capitalize">{item.type}: </span>
                <span className="font-semibold">{item.memberName}</span>
                {item.position || item.organization
                  ? ` — ${[item.position, item.organization].filter(Boolean).join(' · ')}`
                  : ''}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Santa Cena */}
      <section className="mb-5 break-inside-avoid">
        <h2 className="font-serif text-[13pt] font-bold uppercase tracking-wider text-[#004A66] border-b border-[#E5E7EB] pb-1 mb-2.5">
          {relevantBusiness.length > 0 ? '3. Santa Cena' : '2. Santa Cena'}
        </h2>
        <div className="space-y-1.5">
          <div className="flex justify-between gap-4">
            <span className="font-semibold text-[#374151]">Himno sacramental</span>
            <span className="font-medium text-[#111827] text-right">
              {sacramentHymn || 'Por definir'}
            </span>
          </div>
          {(agenda.sacrament.blessBreadName || agenda.sacrament.blessWaterName) && (
            <p className="text-[10.5pt] text-[#4B5563] m-0">
              Bendición: {agenda.sacrament.blessBreadName || '—'} (pan) ·{' '}
              {agenda.sacrament.blessWaterName || '—'} (agua)
            </p>
          )}
        </div>
      </section>

      {/* Programa / Discursantes o Testimonios */}
      <section className="mb-5 break-inside-avoid">
        <h2 className="font-serif text-[13pt] font-bold uppercase tracking-wider text-[#004A66] border-b border-[#E5E7EB] pb-1 mb-2.5">
          {relevantBusiness.length > 0 ? '4. ' : '3. '}
          {agenda.meetingType === 'ayuno' ? 'Testimonios' : 'Mensajes del Evangelio'}
        </h2>

        {agenda.meetingType === 'ayuno' ? (
          <p className="text-[11.5pt] text-[#374151] italic m-0">
            Reunión de ayuno y testimonios. Invitar a la congregación a compartir breves testimonios del Salvador.
          </p>
        ) : sortedSpeakers.length === 0 ? (
          <p className="text-[11.5pt] text-[#6B7280] italic m-0">
            No hay discursantes asignados.
          </p>
        ) : (
          <div className="space-y-3">
            {sortedSpeakers.map((sp, idx) => (
              <React.Fragment key={sp.id}>
                <div className="flex items-baseline justify-between gap-4 border-b border-dashed border-[#E5E7EB] pb-2 last:border-b-0 last:pb-0">
                  <div>
                    <p className="text-[12.5pt] font-bold text-[#111827] m-0">
                      {idx + 1}. {sp.speakerName || 'Por definir'}
                      {sp.isStakeVisitor && sp.stakeRole ? (
                        <span className="font-normal text-[10.5pt] text-[#4B5563]">
                          {' '}
                          ({sp.stakeRole})
                        </span>
                      ) : null}
                    </p>
                    {(sp.customTopic || sp.scriptureRef) && (
                      <p className="text-[11pt] text-[#374151] m-0 mt-0.5">
                        {sp.customTopic}
                        {sp.customTopic && sp.scriptureRef ? ' · ' : ''}
                        {sp.scriptureRef ? (
                          <span className="italic">{sp.scriptureRef}</span>
                        ) : null}
                      </p>
                    )}
                  </div>
                  <span className="text-[11pt] font-semibold text-[#374151] shrink-0 tabular-nums">
                    {sp.minutes} min
                  </span>
                </div>

                {/* Mostrar himno intermedio o número musical después del 1er discursante si existe */}
                {idx === 0 && (intermediateHymn || agenda.specialMusicalNumber) && (
                  <div className="bg-[#F9FAFB] rounded px-3 py-1.5 text-[11pt] text-[#1F2937] flex justify-between gap-4">
                    <span className="font-semibold">
                      {agenda.specialMusicalNumber ? 'Número musical especial' : 'Himno intermedio'}
                    </span>
                    <span className="font-medium text-right">
                      {agenda.specialMusicalNumber || intermediateHymn}
                    </span>
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>
        )}
      </section>

      {/* Cierre */}
      <section className="mb-4 break-inside-avoid">
        <h2 className="font-serif text-[13pt] font-bold uppercase tracking-wider text-[#004A66] border-b border-[#E5E7EB] pb-1 mb-2.5">
          {relevantBusiness.length > 0 ? '5. Cierre' : '4. Cierre'}
        </h2>
        <div className="space-y-2">
          <div className="flex justify-between gap-4">
            <span className="font-semibold text-[#374151]">Último himno</span>
            <span className="font-medium text-[#111827] text-right">
              {closingHymn || 'Por definir'}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="font-semibold text-[#374151]">Última oración</span>
            <span className="font-medium text-[#111827] text-right">
              {agenda.closingPrayerName || 'Por definir'}
            </span>
          </div>
        </div>
      </section>

      {/* Notas para el púlpito */}
      {agenda.notes && (
        <footer className="mt-4 pt-3 border-t border-[#D1D5DB] break-inside-avoid">
          <p className="text-[9.5pt] font-semibold uppercase tracking-wider text-[#6B7280] m-0 mb-1">
            Notas para el púlpito
          </p>
          <p className="text-[11pt] text-[#374151] whitespace-pre-line m-0">
            {agenda.notes}
          </p>
        </footer>
      )}
    </div>
  );
}
