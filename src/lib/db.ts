import { supabase } from './supabase.ts';
import type {
  BranchBusinessItem,
  Hymn,
  Member,
  SacramentAgenda,
  Topic,
  Unit,
  UserAccount,
  UserRole,
  UserStatus,
} from '../types.ts';

// ---------- Row Mappers ----------
/* eslint-disable @typescript-eslint/no-explicit-any */
function mapUnit(r: any): Unit {
  return {
    id: r.id,
    name: r.name,
    unitCode: r.unit_code,
    unitType: r.unit_type,
    stakeName: r.stake_name || '',
    city: r.city || undefined,
    meetingTime: r.meeting_time || '10:00',
    meetingLocation: r.meeting_location || '',
    senderName: r.sender_name || 'Presidencia de Rama',
    defaultCountryCode: r.default_country_code || '+54',
    createdAt: r.created_at,
  };
}

function toUnitRow(u: Unit) {
  return {
    id: u.id,
    name: u.name,
    unit_code: u.unitCode,
    unit_type: u.unitType,
    stake_name: u.stakeName,
    city: u.city || null,
    meeting_time: u.meetingTime,
    meeting_location: u.meetingLocation,
    sender_name: u.senderName,
    default_country_code: u.defaultCountryCode,
  };
}

function mapProfile(r: any): UserAccount {
  return {
    id: r.id,
    fullName: r.full_name,
    email: r.email,
    password: '',
    calling: r.calling || undefined,
    unitId: r.unit_id,
    role: r.role as UserRole,
    status: r.status as UserStatus,
    createdAt: r.created_at,
  };
}

function mapMember(r: any): Member {
  return {
    id: r.id,
    name: r.name,
    phone: r.phone || '',
    gender: r.gender,
    calling: r.calling || '',
    ageGroup: r.age_group,
    priesthood: r.priesthood,
    active: r.active,
    notes: r.notes || undefined,
  };
}

function toMemberRow(unitId: string, m: Member) {
  return {
    id: m.id,
    unit_id: unitId,
    name: m.name,
    phone: m.phone || '',
    gender: m.gender,
    calling: m.calling || '',
    age_group: m.ageGroup,
    priesthood: m.priesthood,
    active: m.active,
    notes: m.notes || null,
  };
}

function mapHymn(r: any): Hymn {
  return {
    id: r.id,
    number: r.number,
    title: r.title,
    category: r.category || 'General',
  };
}

function toHymnRow(unitId: string, h: Hymn) {
  return {
    id: h.id,
    unit_id: unitId,
    number: h.number,
    title: h.title,
    category: h.category || 'General',
  };
}

function mapTopic(r: any): Topic {
  return {
    id: r.id,
    title: r.title,
    scripture: r.scripture || '',
    category: r.category || 'Doctrina',
    suggestedMinutes: r.suggested_minutes ?? 12,
  };
}

function toTopicRow(unitId: string, t: Topic) {
  return {
    id: t.id,
    unit_id: unitId,
    title: t.title,
    scripture: t.scripture || '',
    category: t.category || 'Doctrina',
    suggested_minutes: t.suggestedMinutes ?? 12,
  };
}

function mapAgenda(r: any): SacramentAgenda {
  return {
    id: r.id,
    date: r.date,
    meetingType: r.meeting_type,
    customTitle: r.custom_title || undefined,
    theme: r.theme || undefined,
    startTime: r.start_time || '10:00',
    roles: r.roles || {
      presidingName: '',
      conductingName: '',
      counterName: '',
      choristerName: '',
      organistName: '',
    },
    openingPrayerId: r.opening_prayer_id || undefined,
    openingPrayerName: r.opening_prayer_name || '',
    closingPrayerId: r.closing_prayer_id || undefined,
    closingPrayerName: r.closing_prayer_name || '',
    openingHymnId: r.opening_hymn_id || undefined,
    sacramentHymnId: r.sacrament_hymn_id || undefined,
    intermediateHymnId: r.intermediate_hymn_id || undefined,
    closingHymnId: r.closing_hymn_id || undefined,
    specialMusicalNumber: r.special_musical_number || undefined,
    speakers: Array.isArray(r.speakers) ? r.speakers : [],
    sacrament: r.sacrament || {
      breadProviderName: '',
      prepMemberIds: [],
      blessBreadName: '',
      blessWaterName: '',
      passMemberIds: [],
      confirmed: false,
    },
    announcements: r.announcements || undefined,
    notes: r.notes || undefined,
  };
}

function toAgendaRow(unitId: string, a: SacramentAgenda) {
  return {
    id: a.id,
    unit_id: unitId,
    date: a.date,
    meeting_type: a.meetingType,
    custom_title: a.customTitle || null,
    theme: a.theme || null,
    start_time: a.startTime,
    roles: a.roles,
    opening_prayer_id: a.openingPrayerId || null,
    opening_prayer_name: a.openingPrayerName || '',
    closing_prayer_id: a.closingPrayerId || null,
    closing_prayer_name: a.closingPrayerName || '',
    opening_hymn_id: a.openingHymnId || null,
    sacrament_hymn_id: a.sacramentHymnId || null,
    intermediate_hymn_id: a.intermediateHymnId || null,
    closing_hymn_id: a.closingHymnId || null,
    special_musical_number: a.specialMusicalNumber || null,
    speakers: a.speakers,
    sacrament: a.sacrament,
    announcements: a.announcements || null,
    notes: a.notes || null,
    updated_at: new Date().toISOString(),
  };
}

function mapBusiness(r: any): BranchBusinessItem {
  return {
    id: r.id,
    agendaId: r.agenda_id,
    type: r.type,
    memberId: r.member_id || undefined,
    memberName: r.member_name || '',
    organization: r.organization || '',
    position: r.position || '',
    status: r.status,
    notes: r.notes || undefined,
    createdAt: r.created_at,
  };
}

function toBusinessRow(unitId: string, b: BranchBusinessItem) {
  return {
    id: b.id,
    unit_id: unitId,
    agenda_id: b.agendaId,
    type: b.type,
    member_id: b.memberId || null,
    member_name: b.memberName || '',
    organization: b.organization || '',
    position: b.position || '',
    status: b.status,
    notes: b.notes || null,
    created_at: b.createdAt,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// ---------- Units ----------
export async function fetchUnits(): Promise<{ units: Unit[]; error?: string }> {
  if (!supabase) return { units: [] };
  const { data, error } = await supabase.from('units').select('*').order('name');
  if (error) return { units: [], error: error.message };
  return { units: (data || []).map(mapUnit) };
}

export async function upsertUnitDb(unit: Unit): Promise<{ error?: string }> {
  if (!supabase) return {};
  const { error } = await supabase.from('units').upsert(toUnitRow(unit), { onConflict: 'id' });
  return error ? { error: error.message } : {};
}

// ---------- Auth & Profiles ----------
export async function getActiveSessionUser(): Promise<UserAccount | null> {
  if (!supabase) return null;
  const { data: sessionData } = await supabase.auth.getSession();
  const uid = sessionData.session?.user?.id;
  if (!uid) return null;
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', uid)
    .single();
  if (error || !profile) return null;
  const mapped = mapProfile(profile);
  if (mapped.status !== 'aprobado') {
    await supabase.auth.signOut();
    return null;
  }
  return mapped;
}

export async function signInDb(
  email: string,
  password: string
): Promise<{ user?: UserAccount; error?: string; status?: UserStatus; unitId?: string }> {
  if (!supabase) return { error: 'Supabase no configurado.' };
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error || !data.user) {
      const msg = error?.message?.toLowerCase() || '';
      if (msg.includes('email not confirmed')) {
        return {
          error:
            'Tu correo electrónico aún no ha sido confirmado. Revisa tu bandeja de entrada (o spam) y haz clic en el enlace de confirmación.',
        };
      }
      if (msg.includes('invalid login credentials')) {
        return { error: 'Correo o contraseña incorrectos.' };
      }
      return { error: error?.message || 'Correo o contraseña incorrectos.' };
    }

    const profilePromise = supabase
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .single();

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Tiempo de espera agotado al cargar tu perfil.')), 10000)
    );

    const { data: profile, error: pErr } = await Promise.race([profilePromise, timeoutPromise]);

    if (pErr || !profile) {
      await supabase.auth.signOut();
      return {
        error: 'Tu cuenta aún no tiene perfil en Agenda Sacramental. Regístrate primero eligiendo tu unidad.',
      };
    }

    const mapped = mapProfile(profile);
    if (mapped.status !== 'aprobado') {
      await supabase.auth.signOut();
      return { status: mapped.status, unitId: mapped.unitId };
    }

    return { user: mapped };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : 'Error inesperado al iniciar sesión.',
    };
  }
}

function getAuthRedirectUrl(): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.startsWith('/') ? base : `/${base}`;
  return `${window.location.origin}${normalizedBase}`;
}

export async function registerDb(input: {
  fullName: string;
  email: string;
  password: string;
  calling?: string;
  unitId: string;
}): Promise<{ user?: UserAccount; error?: string }> {
  if (!supabase) return { error: 'Supabase no configurado.' };
  const normEmail = input.email.trim().toLowerCase();

  const { data, error } = await supabase.auth.signUp({
    email: normEmail,
    password: input.password,
    options: {
      emailRedirectTo: getAuthRedirectUrl(),
      data: {
        full_name: input.fullName.trim(),
        unit_id: input.unitId,
      },
    },
  });

  if (error) {
    return { error: error.message };
  }
  if (!data.user) {
    return { error: 'No se pudo completar el registro.' };
  }
  if (data.user.identities && data.user.identities.length === 0) {
    return {
      error:
        'Este correo ya está registrado. Intenta iniciar sesión o revisa tu bandeja de entrada para confirmar tu cuenta.',
    };
  }

  const { error: pErr } = await supabase
    .from('profiles')
    .insert({
      id: data.user.id,
      full_name: input.fullName.trim(),
      email: normEmail,
      calling: input.calling?.trim() || null,
      unit_id: input.unitId,
    });

  if (pErr) {
    return { error: pErr.message };
  }

  let mapped: UserProfile;
  if (data.session) {
    const { data: profile, error: sErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .single();
    if (sErr || !profile) {
      return { error: sErr?.message || 'No se pudo cargar el perfil.' };
    }
    mapped = mapProfile(profile);
  } else {
    mapped = {
      id: data.user.id,
      fullName: input.fullName.trim(),
      email: normEmail,
      calling: input.calling?.trim() || undefined,
      unitId: input.unitId,
      role: 'member',
      status: 'pendiente',
      createdAt: new Date().toISOString(),
    };
  }
  // Si quedó pendiente, cerramos cualquier sesión temporal
  if (mapped.status !== 'aprobado') {
    await supabase.auth.signOut();
  }
  return { user: mapped };
}

export async function signOutDb(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function sendPasswordResetDb(email: string): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Supabase no configurado.' };
  const normEmail = email.trim().toLowerCase();
  if (!normEmail) return { error: 'Ingresa un correo electrónico válido.' };
  const { error } = await supabase.auth.resetPasswordForEmail(normEmail, {
    redirectTo: getAuthRedirectUrl(),
  });
  return error ? { error: error.message } : {};
}

export async function updatePasswordDb(newPassword: string): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Supabase no configurado.' };
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  return error ? { error: error.message } : {};
}

export async function fetchProfilesDb(): Promise<UserAccount[]> {
  if (!supabase) return [];
  const { data } = await supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false });
  return (data || []).map(mapProfile);
}

export async function updateProfileDb(
  id: string,
  patch: Partial<Pick<UserAccount, 'status' | 'role'>>
): Promise<{ error?: string }> {
  if (!supabase) return {};
  const { error } = await supabase.from('profiles').update(patch).eq('id', id);
  return error ? { error: error.message } : {};
}

export async function deleteProfileDb(id: string): Promise<{ error?: string }> {
  if (!supabase) return {};
  const { error } = await supabase.from('profiles').delete().eq('id', id);
  return error ? { error: error.message } : {};
}

// ---------- Unit Operational Data ----------
export async function fetchUnitDataDb(unitId: string): Promise<{
  members: Member[];
  hymns: Hymn[];
  topics: Topic[];
  agendas: SacramentAgenda[];
  business: BranchBusinessItem[];
}> {
  if (!supabase) {
    return { members: [], hymns: [], topics: [], agendas: [], business: [] };
  }
  const [mRes, hRes, tRes, aRes, bRes] = await Promise.all([
    supabase.from('members').select('*').eq('unit_id', unitId).order('name'),
    supabase.from('hymns').select('*').eq('unit_id', unitId).order('number'),
    supabase.from('topics').select('*').eq('unit_id', unitId).order('title'),
    supabase.from('agendas').select('*').eq('unit_id', unitId).order('date'),
    supabase.from('business').select('*').eq('unit_id', unitId).order('created_at'),
  ]);

  return {
    members: (mRes.data || []).map(mapMember),
    hymns: (hRes.data || []).map(mapHymn),
    topics: (tRes.data || []).map(mapTopic),
    agendas: (aRes.data || []).map(mapAgenda),
    business: (bRes.data || []).map(mapBusiness),
  };
}

export async function upsertAgendaDb(unitId: string, agenda: SacramentAgenda): Promise<void> {
  if (!supabase) return;
  await supabase.from('agendas').upsert(toAgendaRow(unitId, agenda), { onConflict: 'id' });
}

export async function deleteAgendaDb(id: string): Promise<void> {
  if (!supabase) return;
  await supabase.from('agendas').delete().eq('id', id);
}

export async function upsertBusinessDb(unitId: string, item: BranchBusinessItem): Promise<void> {
  if (!supabase) return;
  await supabase.from('business').upsert(toBusinessRow(unitId, item), { onConflict: 'id' });
}

export async function deleteBusinessDb(id: string): Promise<void> {
  if (!supabase) return;
  await supabase.from('business').delete().eq('id', id);
}

export async function syncTableCollectionDb<T extends { id: string }>(
  table: 'members' | 'hymns' | 'topics',
  unitId: string,
  prevList: T[],
  nextList: T[]
): Promise<void> {
  if (!supabase) return;
  const nextIds = new Set(nextList.map((x) => x.id));
  const removedIds = prevList.filter((x) => !nextIds.has(x.id)).map((x) => x.id);
  if (removedIds.length) {
    await supabase.from(table).delete().in('id', removedIds);
  }
  if (nextList.length) {
    if (table === 'members') {
      const rows = (nextList as unknown as Member[]).map((m) => toMemberRow(unitId, m));
      await supabase.from('members').upsert(rows, { onConflict: 'id' });
    } else if (table === 'hymns') {
      const rows = (nextList as unknown as Hymn[]).map((h) => toHymnRow(unitId, h));
      await supabase.from('hymns').upsert(rows, { onConflict: 'id' });
    } else {
      const rows = (nextList as unknown as Topic[]).map((t) => toTopicRow(unitId, t));
      await supabase.from('topics').upsert(rows, { onConflict: 'id' });
    }
  }
}
