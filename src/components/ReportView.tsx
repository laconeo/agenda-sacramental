import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Users,
  CalendarDays,
  Award,
  AlertTriangle,
  Sparkles,
  HandHeart,
  TrendingUp,
} from 'lucide-react';
import type { AppData, Member, SacramentAgenda, SpeakerStatus } from '../types.ts';
import { formatSundayShort } from '../lib/dates.ts';

interface ReportViewProps {
  data: AppData;
}

type PeriodFilter = 'all' | '90d' | '180d';

const STATUS_META: Record<SpeakerStatus, { label: string; color: string; bg: string }> = {
  Dado: { label: 'Dados', color: '#1F6E51', bg: '#EDF5F1' },
  Confirmado: { label: 'Confirmados', color: '#006184', bg: '#EDF5F8' },
  Pendiente: { label: 'Pendientes', color: '#8E6E30', bg: '#FAF5EB' },
  'No vino': { label: 'No vino', color: '#9B3A3A', bg: '#FDF7F7' },
  Reemplazado: { label: 'Reemplazados', color: '#6B5B95', bg: '#F3F1F8' },
};

export function ReportView({ data }: ReportViewProps) {
  const [period, setPeriod] = useState<PeriodFilter>('all');

  const filteredAgendas = useMemo(() => {
    const sorted = [...data.agendas].sort((a, b) => a.date.localeCompare(b.date));
    if (period === 'all') return sorted;
    const days = period === '90d' ? 90 : 180;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    const cutoffIso = cutoff.toISOString().slice(0, 10);
    return sorted.filter((a) => a.date >= cutoffIso);
  }, [data.agendas, period]);

  const metrics = useMemo(() => {
    const activeMembers = data.members.filter((m) => m.active);
    const memberById = new Map<string, Member>(data.members.map((m) => [m.id, m]));

    let totalTalks = 0;
    const statusCounts: Record<SpeakerStatus, number> = {
      Dado: 0,
      Confirmado: 0,
      Pendiente: 0,
      'No vino': 0,
      Reemplazado: 0,
    };

    const talkParticipants = new Set<string>();
    const prayerParticipants = new Set<string>();
    const anyParticipants = new Set<string>();
    const participationCount = new Map<string, { talks: number; prayers: number; missed: number }>();

    const ensureMemberStat = (id: string) => {
      if (!participationCount.has(id)) {
        participationCount.set(id, { talks: 0, prayers: 0, missed: 0 });
      }
      return participationCount.get(id)!;
    };

    let sacramentConfirmed = 0;
    let totalPrayersAssigned = 0;

    const monthlyMap = new Map<
      string,
      { label: string; meetings: number; given: number; missed: number; pending: number }
    >();

    for (const ag of filteredAgendas) {
      if (ag.sacrament.confirmed) sacramentConfirmed += 1;
      if (ag.openingPrayerMemberId || ag.openingPrayerName) totalPrayersAssigned += 1;
      if (ag.closingPrayerMemberId || ag.closingPrayerName) totalPrayersAssigned += 1;

      if (ag.openingPrayerMemberId) {
        prayerParticipants.add(ag.openingPrayerMemberId);
        anyParticipants.add(ag.openingPrayerMemberId);
        ensureMemberStat(ag.openingPrayerMemberId).prayers += 1;
      }
      if (ag.closingPrayerMemberId) {
        prayerParticipants.add(ag.closingPrayerMemberId);
        anyParticipants.add(ag.closingPrayerMemberId);
        ensureMemberStat(ag.closingPrayerMemberId).prayers += 1;
      }

      const monthKey = ag.date.slice(0, 7); // YYYY-MM
      if (!monthlyMap.has(monthKey)) {
        const [y, m] = monthKey.split('-');
        const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
        const label = `${monthNames[Number(m) - 1] || m} ${y.slice(2)}`;
        monthlyMap.set(monthKey, { label, meetings: 0, given: 0, missed: 0, pending: 0 });
      }
      const mBucket = monthlyMap.get(monthKey)!;
      mBucket.meetings += 1;

      for (const sp of ag.speakers) {
        totalTalks += 1;
        statusCounts[sp.status] += 1;

        if (sp.status === 'Dado') mBucket.given += 1;
        else if (sp.status === 'No vino') mBucket.missed += 1;
        else mBucket.pending += 1;

        if (sp.memberId) {
          anyParticipants.add(sp.memberId);
          const st = ensureMemberStat(sp.memberId);
          if (sp.status === 'Dado') {
            talkParticipants.add(sp.memberId);
            st.talks += 1;
          } else if (sp.status === 'No vino') {
            st.missed += 1;
          }
        }
      }
    }

    const totalMeetings = filteredAgendas.length;
    const completedTalks = statusCounts.Dado;
    const complianceRate = totalTalks > 0 ? Math.round((completedTalks / totalTalks) * 100) : 0;
    const absenceRate = totalTalks > 0 ? Math.round((statusCounts['No vino'] / totalTalks) * 100) : 0;
    const sacramentRate = totalMeetings > 0 ? Math.round((sacramentConfirmed / totalMeetings) * 100) : 0;

    const activeParticipated = activeMembers.filter((m) => anyParticipants.has(m.id)).length;
    const memberParticipationRatio =
      activeMembers.length > 0 ? Math.round((activeParticipated / activeMembers.length) * 100) : 0;

    const maleActive = activeMembers.filter((m) => m.gender === 'M');
    const femaleActive = activeMembers.filter((m) => m.gender === 'F');
    const malePart = maleActive.filter((m) => anyParticipants.has(m.id)).length;
    const femalePart = femaleActive.filter((m) => anyParticipants.has(m.id)).length;

    const youthActive = activeMembers.filter((m) => m.ageGroup === 'Joven');
    const adultActive = activeMembers.filter((m) => m.ageGroup === 'Adulto');
    const youthPart = youthActive.filter((m) => anyParticipants.has(m.id)).length;
    const adultPart = adultActive.filter((m) => anyParticipants.has(m.id)).length;

    // Top participants
    const topParticipants = Array.from(participationCount.entries())
      .map(([id, st]) => ({
        member: memberById.get(id),
        total: st.talks + st.prayers,
        ...st,
      }))
      .filter((x) => x.member && x.total > 0)
      .sort((a, b) => b.total - a.total || b.talks - a.talks)
      .slice(0, 6);

    // Active members without participation yet
    const unparticipated = activeMembers.filter((m) => !anyParticipants.has(m.id)).slice(0, 8);

    // Priesthood distribution
    const priesthoodCounts = new Map<string, number>();
    for (const m of maleActive) {
      priesthoodCounts.set(m.priesthood, (priesthoodCounts.get(m.priesthood) || 0) + 1);
    }

    // Business resolved
    const resolvedBusiness = data.business.filter((b) => b.status === 'Realizado').length;

    const monthlySeries = Array.from(monthlyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, val]) => val)
      .slice(-6);

    return {
      totalMeetings,
      totalTalks,
      statusCounts,
      complianceRate,
      absenceRate,
      sacramentRate,
      sacramentConfirmed,
      totalPrayersAssigned,
      activeMembersCount: activeMembers.length,
      activeParticipated,
      memberParticipationRatio,
      maleRatio: maleActive.length > 0 ? Math.round((malePart / maleActive.length) * 100) : 0,
      femaleRatio: femaleActive.length > 0 ? Math.round((femalePart / femaleActive.length) * 100) : 0,
      youthRatio: youthActive.length > 0 ? Math.round((youthPart / youthActive.length) * 100) : 0,
      adultRatio: adultActive.length > 0 ? Math.round((adultPart / adultActive.length) * 100) : 0,
      topParticipants,
      unparticipated,
      priesthoodCounts,
      maleActiveCount: maleActive.length,
      resolvedBusiness,
      totalBusiness: data.business.length,
      monthlySeries,
    };
  }, [data, filteredAgendas]);

  // Donut chart segments
  const donutSegments = useMemo(() => {
    const total = metrics.totalTalks;
    if (total === 0) return [];
    const radius = 52;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;

    return (Object.keys(STATUS_META) as SpeakerStatus[])
      .map((status) => {
        const count = metrics.statusCounts[status];
        if (count === 0) return null;
        const pct = count / total;
        const dash = pct * circumference;
        const seg = {
          status,
          count,
          pct: Math.round(pct * 100),
          color: STATUS_META[status].color,
          dasharray: `${dash} ${circumference - dash}`,
          dashoffset: -offset,
        };
        offset += dash;
        return seg;
      })
      .filter(Boolean) as Array<{
      status: SpeakerStatus;
      count: number;
      pct: number;
      color: string;
      dasharray: string;
      dashoffset: number;
    }>;
  }, [metrics]);

  const maxMonthlyTalks = Math.max(
    1,
    ...metrics.monthlySeries.map((m) => m.given + m.missed + m.pending)
  );

  return (
    <div className="space-y-6 animate-[fadeIn_0.35s_ease-out]">
      {/* Header + Period Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-[#1B2126] flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-[#006184]" />
            Informe y KPIs
          </h1>
          <p className="text-sm text-[#5C6670] mt-0.5">
            Indicadores clave, evolución histórica y ratios de participación de la rama.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-white border border-[#E2E5E9] rounded-xl w-fit">
          {[
            { id: 'all', label: 'Todo el historial' },
            { id: '180d', label: '6 meses' },
            { id: '90d', label: '3 meses' },
          ].map((p) => {
            const active = period === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id as PeriodFilter)}
                className={`min-h-[34px] px-3 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                  active ? 'bg-[#006184] text-white' : 'text-[#5C6670] hover:text-[#1B2126]'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI Cards Grid (2 cols mobile, 4 cols desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <KpiCard
          icon={<CalendarDays className="w-4 h-4 text-[#006184]" />}
          label="Reuniones"
          value={String(metrics.totalMeetings)}
          sublabel={`${metrics.totalTalks} discursos totales`}
          accent="#006184"
        />
        <KpiCard
          icon={<CheckCircle2 className="w-4 h-4 text-[#1F6E51]" />}
          label="Cumplimiento"
          value={`${metrics.complianceRate}%`}
          sublabel={`${metrics.statusCounts.Dado} dados · ${metrics.absenceRate}% faltazo`}
          accent="#1F6E51"
        />
        <KpiCard
          icon={<Users className="w-4 h-4 text-[#6B5B95]" />}
          label="Participación"
          value={`${metrics.memberParticipationRatio}%`}
          sublabel={`${metrics.activeParticipated} de ${metrics.activeMembersCount} activos`}
          accent="#6B5B95"
        />
        <KpiCard
          icon={<HandHeart className="w-4 h-4 text-[#8E6E30]" />}
          label="Santa Cena"
          value={`${metrics.sacramentRate}%`}
          sublabel={`${metrics.sacramentConfirmed}/${metrics.totalMeetings} equipos confirmados`}
          accent="#8E6E30"
        />
      </div>

      {/* Charts Row: Historical Bar Chart + Donut Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Historical Monthly Evolution */}
        <section className="lg:col-span-7 bg-white border border-[#E2E5E9] rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-serif text-base sm:text-lg font-semibold text-[#1B2126] flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#006184]" />
                Evolución histórica de discursos
              </h2>
              <p className="text-xs text-[#5C6670]">Últimos meses registrados</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#5C6670]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#1F6E51]" /> Dados
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#006184]/40" /> Pend./Conf.
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#9B3A3A]" /> Faltazo
              </span>
            </div>
          </div>

          {metrics.monthlySeries.length === 0 ? (
            <p className="text-sm text-[#87929D] py-8 text-center">
              No hay agendas en este período.
            </p>
          ) : (
            <div className="pt-2">
              <div className="flex items-end justify-around gap-2 sm:gap-4 h-44 border-b border-[#ECEFF2] pb-2">
                {metrics.monthlySeries.map((m, idx) => {
                  const total = m.given + m.missed + m.pending;
                  const hGiven = Math.round((m.given / maxMonthlyTalks) * 100);
                  const hPend = Math.round((m.pending / maxMonthlyTalks) * 100);
                  const hMiss = Math.round((m.missed / maxMonthlyTalks) * 100);

                  return (
                    <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end max-w-[64px]">
                      <span className="text-[11px] font-semibold text-[#1B2126] tabular-nums">
                        {total}
                      </span>
                      <div className="w-full max-w-[34px] flex flex-col-reverse rounded-t-lg overflow-hidden bg-[#F2F4F6] h-[82%] justify-start">
                        {hGiven > 0 && (
                          <div
                            style={{ height: `${hGiven}%` }}
                            className="w-full bg-[#1F6E51] transition-all duration-700 ease-out"
                            title={`Dados: ${m.given}`}
                          />
                        )}
                        {hPend > 0 && (
                          <div
                            style={{ height: `${hPend}%` }}
                            className="w-full bg-[#006184]/45 transition-all duration-700 ease-out"
                            title={`Pendientes/Confirmados: ${m.pending}`}
                          />
                        )}
                        {hMiss > 0 && (
                          <div
                            style={{ height: `${hMiss}%` }}
                            className="w-full bg-[#9B3A3A] transition-all duration-700 ease-out"
                            title={`No vino: ${m.missed}`}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-around gap-2 sm:gap-4 pt-2">
                {metrics.monthlySeries.map((m, idx) => (
                  <div key={idx} className="flex-1 text-center max-w-[64px]">
                    <div className="text-[11px] font-medium text-[#5C6670] truncate">{m.label}</div>
                    <div className="text-[10px] text-[#87929D] tabular-nums">{m.meetings} dom.</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Donut Chart: Speaker Status Breakdown */}
        <section className="lg:col-span-5 bg-white border border-[#E2E5E9] rounded-2xl p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="font-serif text-base sm:text-lg font-semibold text-[#1B2126]">
              Estado de discursos
            </h2>
            <p className="text-xs text-[#5C6670]">Distribución sobre {metrics.totalTalks} asignaciones</p>
          </div>

          {metrics.totalTalks === 0 ? (
            <p className="text-sm text-[#87929D] py-8 text-center">Sin discursos registrados.</p>
          ) : (
            <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-5">
              <div className="relative w-36 h-36 shrink-0">
                <svg viewBox="0 0 130 130" className="w-full h-full -rotate-90">
                  <circle
                    cx="65"
                    cy="65"
                    r="52"
                    fill="none"
                    stroke="#ECEFF2"
                    strokeWidth="16"
                  />
                  {donutSegments.map((seg) => (
                    <circle
                      key={seg.status}
                      cx="65"
                      cy="65"
                      r="52"
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="16"
                      strokeDasharray={seg.dasharray}
                      strokeDashoffset={seg.dashoffset}
                      className="transition-all duration-700 ease-out"
                    />
                  ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-serif text-2xl font-bold text-[#1B2126] tabular-nums">
                    {metrics.complianceRate}%
                  </span>
                  <span className="text-[10px] text-[#5C6670] uppercase tracking-wider">Dados</span>
                </div>
              </div>

              <div className="w-full space-y-2">
                {(Object.keys(STATUS_META) as SpeakerStatus[]).map((st) => {
                  const count = metrics.statusCounts[st];
                  const pct = metrics.totalTalks > 0 ? Math.round((count / metrics.totalTalks) * 100) : 0;
                  return (
                    <div key={st} className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-2 text-[#1B2126]">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: STATUS_META[st].color }}
                        />
                        {STATUS_META[st].label}
                      </span>
                      <span className="font-semibold tabular-nums text-[#5C6670]">
                        {count} <span className="text-[#87929D] font-normal">({pct}%)</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Participation Ratios + Priesthood Coverage */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="bg-white border border-[#E2E5E9] rounded-2xl p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="font-serif text-base sm:text-lg font-semibold text-[#1B2126]">
              Ratios de participación
            </h2>
            <p className="text-xs text-[#5C6670]">
              Porcentaje de miembros activos que participaron en discursos u oraciones
            </p>
          </div>

          <div className="space-y-3.5">
            <ProgressBar label="Total miembros activos" value={metrics.memberParticipationRatio} color="#006184" />
            <ProgressBar label="Hombres" value={metrics.maleRatio} color="#1F6E51" />
            <ProgressBar label="Mujeres" value={metrics.femaleRatio} color="#6B5B95" />
            <ProgressBar label="Adultos" value={metrics.adultRatio} color="#4A7C59" />
            <ProgressBar label="Jóvenes" value={metrics.youthRatio} color="#C2883A" />
          </div>
        </section>

        <section className="bg-white border border-[#E2E5E9] rounded-2xl p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="font-serif text-base sm:text-lg font-semibold text-[#1B2126]">
              Sacerdocio y asuntos de rama
            </h2>
            <p className="text-xs text-[#5C6670]">
              Distribución de {metrics.maleActiveCount} varones activos
            </p>
          </div>

          <div className="space-y-2.5">
            {['Presbítero', 'Maestro', 'Diácono', 'Élder', 'Sumo Sacerdote', 'Ninguno'].map((p) => {
              const count = metrics.priesthoodCounts.get(p) || 0;
              const pct = metrics.maleActiveCount > 0 ? Math.round((count / metrics.maleActiveCount) * 100) : 0;
              return (
                <div key={p} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#1B2126] font-medium">{p}</span>
                    <span className="text-[#5C6670] tabular-nums">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 bg-[#ECEFF2] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#006184] rounded-full transition-all duration-700 ease-out"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-2 border-t border-[#ECEFF2] flex items-center justify-between text-xs">
            <span className="text-[#5C6670]">Asuntos de rama realizados</span>
            <span className="font-semibold text-[#1F6E51] tabular-nums">
              {metrics.resolvedBusiness} de {metrics.totalBusiness}
            </span>
          </div>
        </section>
      </div>

      {/* Top Participants + Pending Rotation */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="bg-white border border-[#E2E5E9] rounded-2xl p-4 sm:p-5 space-y-3">
          <h2 className="font-serif text-base sm:text-lg font-semibold text-[#1B2126] flex items-center gap-2">
            <Award className="w-4 h-4 text-[#8E6E30]" />
            Mayor participación
          </h2>
          {metrics.topParticipants.length === 0 ? (
            <p className="text-xs text-[#87929D]">Aún no hay participaciones registradas.</p>
          ) : (
            <div className="divide-y divide-[#ECEFF2]">
              {metrics.topParticipants.map((item, idx) => (
                <div key={item.member!.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-[#EDF5F8] text-[#006184] font-bold flex items-center justify-center shrink-0 tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="font-medium text-[#1B2126] truncate">{item.member!.name}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums text-[#5C6670]">
                    <span>{item.talks} disc.</span>
                    <span>·</span>
                    <span>{item.prayers} orac.</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white border border-[#E2E5E9] rounded-2xl p-4 sm:p-5 space-y-3">
          <h2 className="font-serif text-base sm:text-lg font-semibold text-[#1B2126] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#006184]" />
            Oportunidades por asignar
          </h2>
          <p className="text-xs text-[#5C6670]">
            Miembros activos sin participaciones en este período
          </p>
          {metrics.unparticipated.length === 0 ? (
            <p className="text-xs text-[#1F6E51] font-medium">
              ¡Excelente! Todos los miembros activos han participado.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {metrics.unparticipated.map((m) => (
                <span
                  key={m.id}
                  className="px-2.5 py-1 rounded-full text-xs bg-[#F4F6F8] text-[#1B2126] border border-[#E2E5E9]"
                >
                  {m.name}
                </span>
              ))}
            </div>
          )}
          {filteredAgendas.length > 0 && (
            <p className="text-[11px] text-[#87929D] pt-1">
              Última agenda: {formatSundayShort(filteredAgendas[filteredAgendas.length - 1].date)}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

function KpiCard({
  icon,
  label,
  value,
  sublabel,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sublabel: string;
  accent: string;
}) {
  return (
    <div className="bg-white border border-[#E2E5E9] rounded-2xl p-4 space-y-2 hover:shadow-sm transition-shadow">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-[#5C6670]">{label}</span>
        <span
          className="w-7 h-7 rounded-lg flex items-center justify-center"
          style={{ backgroundColor: `${accent}14` }}
        >
          {icon}
        </span>
      </div>
      <div className="font-serif text-2xl sm:text-3xl font-bold text-[#1B2126] tabular-nums">
        {value}
      </div>
      <p className="text-[11px] text-[#5C6670] truncate">{sublabel}</p>
    </div>
  );
}

function ProgressBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-[#1B2126]">{label}</span>
        <span className="font-semibold text-[#5C6670] tabular-nums">{value}%</span>
      </div>
      <div className="h-2.5 bg-[#ECEFF2] rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700 ease-out"
          style={{ width: `${value}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}
