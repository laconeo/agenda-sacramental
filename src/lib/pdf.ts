import { jsPDF } from 'jspdf';
import type {
  BranchBusinessItem,
  BranchSettings,
  Hymn,
  SacramentAgenda,
} from '../types.ts';
import { MEETING_TYPE_LABELS } from '../types.ts';
import { formatSundayLong } from './dates.ts';

export function downloadPulpitAgendaPdf(
  agenda: SacramentAgenda,
  hymns: Hymn[],
  business: BranchBusinessItem[],
  settings: BranchSettings
) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 20;
  const contentWidth = pageWidth - marginX * 2;
  let y = 20;

  const checkPageBreak = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - 18) {
      doc.addPage();
      y = 20;
    }
  };

  const findHymn = (id?: string) => {
    if (!id) return 'Por definir';
    const h = hymns.find((item) => item.id === id);
    return h ? `#${h.number} – ${h.title}` : 'Por definir';
  };

  const drawSectionTitle = (title: string) => {
    checkPageBreak(14);
    y += 4;
    doc.setFont('times', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(0, 74, 102); // #004A66
    doc.text(title.toUpperCase(), marginX, y);
    y += 2;
    doc.setDrawColor(200, 208, 216);
    doc.setLineWidth(0.4);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 6;
    doc.setTextColor(25, 30, 35);
  };

  const drawRow = (label: string, value: string, boldValue = true) => {
    checkPageBreak(8);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(65, 75, 85);
    doc.text(label, marginX, y);

    doc.setFont('helvetica', boldValue ? 'bold' : 'normal');
    doc.setTextColor(17, 24, 39);
    const maxValWidth = contentWidth * 0.62;
    const lines = doc.splitTextToSize(value, maxValWidth);
    doc.text(lines, pageWidth - marginX, y, { align: 'right' });
    y += Math.max(6.5, lines.length * 5.2);
  };

  // --- ENCABEZADO OFICIAL ---
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(90, 100, 110);
  doc.text(
    `${settings.unitName.toUpperCase()}  ·  ${settings.stakeName.toUpperCase()}`,
    pageWidth / 2,
    y,
    { align: 'center' }
  );
  y += 7;

  doc.setFont('times', 'bold');
  doc.setFontSize(19);
  doc.setTextColor(17, 24, 39);
  doc.text('AGENDA DE REUNIÓN SACRAMENTAL', pageWidth / 2, y, { align: 'center' });
  y += 7;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(40, 50, 60);
  const subtitle = `${formatSundayLong(agenda.date)}  ·  ${
    MEETING_TYPE_LABELS[agenda.meetingType]
  }  ·  ${agenda.startTime} hs${agenda.customTitle ? ` — ${agenda.customTitle}` : ''}`;
  const subtitleLines = doc.splitTextToSize(subtitle, contentWidth);
  doc.text(subtitleLines, pageWidth / 2, y, { align: 'center' });
  y += subtitleLines.length * 5.5;

  if (agenda.theme) {
    doc.setFont('times', 'italic');
    doc.setFontSize(11);
    doc.setTextColor(70, 80, 90);
    doc.text(`Tema: "${agenda.theme}"`, pageWidth / 2, y, { align: 'center' });
    y += 5.5;
  }

  // Línea doble de encabezado
  y += 1;
  doc.setDrawColor(27, 33, 38);
  doc.setLineWidth(0.8);
  doc.line(marginX, y, pageWidth - marginX, y);
  doc.setLineWidth(0.25);
  doc.line(marginX, y + 1.2, pageWidth - marginX, y + 1.2);
  y += 7;

  // --- RECUADRO DE AUTORIDADES Y MÚSICA ---
  const boxTop = y;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(210, 216, 222);
  doc.setLineWidth(0.3);
  doc.roundedRect(marginX, boxTop, contentWidth, 24, 2, 2, 'FD');

  const col1X = marginX + 5;
  const col2X = marginX + contentWidth / 2 + 4;

  // Fila 1
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 110, 120);
  doc.text('PRESIDE', col1X, boxTop + 5.5);
  doc.text('DIRIGE', col2X, boxTop + 5.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(17, 24, 39);
  doc.text(agenda.roles.presidingName || '—', col1X, boxTop + 10.5);
  doc.text(agenda.roles.conductingName || '—', col2X, boxTop + 10.5);

  // Fila 2
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 110, 120);
  doc.text('DIRECCIÓN DE MÚSICA', col1X, boxTop + 16.5);
  doc.text('ORGANISTA / PIANISTA', col2X, boxTop + 16.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(17, 24, 39);
  doc.text(agenda.roles.choristerName || '—', col1X, boxTop + 21.5);
  doc.text(agenda.roles.organistName || '—', col2X, boxTop + 21.5);

  y = boxTop + 29;

  // --- 1. APERTURA ---
  let sectionNum = 1;
  drawSectionTitle(`${sectionNum++}. Apertura`);
  drawRow('Bienvenida y reconocimientos', 'Quien dirige', false);

  if (agenda.announcements && agenda.announcements.trim()) {
    const annLines = doc.splitTextToSize(agenda.announcements.trim(), contentWidth - 8);
    const annHeight = annLines.length * 4.8 + 8;
    checkPageBreak(annHeight + 4);
    doc.setFillColor(245, 248, 250);
    doc.setDrawColor(0, 97, 132);
    doc.setLineWidth(1);
    doc.rect(marginX, y - 1, contentWidth, annHeight, 'F');
    doc.line(marginX, y - 1, marginX, y - 1 + annHeight);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(0, 74, 102);
    doc.text('ANUNCIOS', marginX + 4, y + 3.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(31, 41, 55);
    doc.text(annLines, marginX + 4, y + 8.5);
    y += annHeight + 4;
  }

  drawRow('Primer himno', findHymn(agenda.openingHymnId));
  drawRow('Primera oración', agenda.openingPrayerName || 'Por definir');

  // --- 2. ASUNTOS DE LA RAMA (si aplica) ---
  const relevantBusiness = business.filter(
    (b) => b.agendaId === agenda.id || (b.status === 'pendiente' && !b.agendaId)
  );
  if (relevantBusiness.length > 0) {
    drawSectionTitle(`${sectionNum++}. Asuntos de la Rama`);
    for (const item of relevantBusiness) {
      const detail = [item.position, item.organization].filter(Boolean).join(' · ');
      const text = `• ${item.type.toUpperCase()}: ${item.memberName}${detail ? ` — ${detail}` : ''}`;
      const lines = doc.splitTextToSize(text, contentWidth);
      checkPageBreak(lines.length * 5.2 + 2);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10.5);
      doc.setTextColor(17, 24, 39);
      doc.text(lines, marginX + 2, y);
      y += lines.length * 5.2 + 1.5;
    }
  }

  // --- SANTA CENA ---
  drawSectionTitle(`${sectionNum++}. Santa Cena`);
  drawRow('Himno sacramental', findHymn(agenda.sacramentHymnId));
  if (agenda.sacrament.blessBreadName || agenda.sacrament.blessWaterName) {
    checkPageBreak(7);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    doc.setTextColor(90, 100, 110);
    doc.text(
      `Bendición: ${agenda.sacrament.blessBreadName || '—'} (pan)  ·  ${
        agenda.sacrament.blessWaterName || '—'
      } (agua)`,
      marginX,
      y
    );
    y += 6;
  }

  // --- MENSAJES DEL EVANGELIO / TESTIMONIOS ---
  drawSectionTitle(
    `${sectionNum++}. ${
      agenda.meetingType === 'ayuno' ? 'Testimonios' : 'Mensajes del Evangelio'
    }`
  );

  const sortedSpeakers = [...agenda.speakers].sort((a, b) => a.order - b.order);

  if (agenda.meetingType === 'ayuno') {
    checkPageBreak(10);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(10.5);
    doc.setTextColor(55, 65, 81);
    const fastLines = doc.splitTextToSize(
      'Reunión de ayuno y testimonios. Invitar a la congregación a compartir breves testimonios del Salvador.',
      contentWidth
    );
    doc.text(fastLines, marginX, y);
    y += fastLines.length * 5.2 + 2;
  } else if (sortedSpeakers.length === 0) {
    checkPageBreak(8);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(10.5);
    doc.setTextColor(107, 114, 128);
    doc.text('No hay discursantes asignados.', marginX, y);
    y += 7;
  } else {
    sortedSpeakers.forEach((sp, idx) => {
      checkPageBreak(14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(17, 24, 39);
      const visitorTag =
        sp.isStakeVisitor && sp.stakeRole ? ` (${sp.stakeRole})` : '';
      doc.text(
        `${idx + 1}. ${sp.speakerName || 'Por definir'}${visitorTag}`,
        marginX,
        y
      );

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(55, 65, 81);
      doc.text(`${sp.minutes} min`, pageWidth - marginX, y, { align: 'right' });
      y += 5;

      if (sp.customTopic || sp.scriptureRef) {
        const topicText = [sp.customTopic, sp.scriptureRef].filter(Boolean).join(' · ');
        const topicLines = doc.splitTextToSize(topicText, contentWidth - 10);
        checkPageBreak(topicLines.length * 4.8);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.8);
        doc.setTextColor(75, 85, 99);
        doc.text(topicLines, marginX + 5, y);
        y += topicLines.length * 4.8 + 2;
      } else {
        y += 2;
      }

      if (idx === 0 && (agenda.intermediateHymnId || agenda.specialMusicalNumber)) {
        checkPageBreak(9);
        doc.setFillColor(248, 250, 252);
        doc.rect(marginX, y - 3.5, contentWidth, 7.5, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.8);
        doc.setTextColor(31, 41, 55);
        doc.text(
          agenda.specialMusicalNumber ? 'Número musical especial' : 'Himno intermedio',
          marginX + 3,
          y + 1.5
        );
        doc.setFont('helvetica', 'normal');
        doc.text(
          agenda.specialMusicalNumber || findHymn(agenda.intermediateHymnId),
          pageWidth - marginX - 3,
          y + 1.5,
          { align: 'right' }
        );
        y += 8.5;
      }
    });
  }

  // --- CIERRE ---
  drawSectionTitle(`${sectionNum++}. Cierre`);
  drawRow('Último himno', findHymn(agenda.closingHymnId));
  drawRow('Última oración', agenda.closingPrayerName || 'Por definir');

  // --- NOTAS PARA EL PÚLPITO ---
  if (agenda.notes && agenda.notes.trim()) {
    const noteLines = doc.splitTextToSize(agenda.notes.trim(), contentWidth);
    checkPageBreak(noteLines.length * 5 + 12);
    y += 4;
    doc.setDrawColor(210, 216, 222);
    doc.setLineWidth(0.3);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 110, 120);
    doc.text('NOTAS PARA EL PÚLPITO', marginX, y);
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.8);
    doc.setTextColor(55, 65, 81);
    doc.text(noteLines, marginX, y);
  }

  doc.save(`Agenda-Sacramental-${agenda.date}.pdf`);
}
