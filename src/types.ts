export type Gender = 'M' | 'F';
export type AgeGroup = 'Adulto' | 'Joven' | 'Niño';
export type Priesthood =
  | 'Ninguno'
  | 'Diácono'
  | 'Maestro'
  | 'Presbítero'
  | 'Élder'
  | 'Sumo Sacerdote';

export interface Member {
  id: string;
  name: string;
  phone: string;
  gender: Gender;
  calling: string;
  ageGroup: AgeGroup;
  priesthood: Priesthood;
  active: boolean;
  notes?: string;
}

export interface Hymn {
  id: string;
  number: number;
  title: string;
  category: string;
}

export interface Topic {
  id: string;
  title: string;
  scripture: string;
  category: string;
  suggestedMinutes: number;
}

export type MeetingType =
  | 'regular_2'
  | 'regular_3'
  | 'ayuno'
  | 'visita_estaca'
  | 'conferencia'
  | 'especial';

export type SpeakerStatus =
  | 'pendiente'
  | 'confirmado'
  | 'cumplio'
  | 'faltazo'
  | 'reprogramado';

export interface SpeakerAssignment {
  id: string;
  memberId?: string;
  speakerName: string;
  phone?: string;
  gender?: Gender;
  isStakeVisitor: boolean;
  stakeRole?: string;
  topicId?: string;
  customTopic: string;
  scriptureRef?: string;
  minutes: number;
  order: number;
  status: SpeakerStatus;
  absenceReason?: string;
  notes?: string;
}

export interface SacramentAssignment {
  breadProviderId?: string;
  breadProviderName: string;
  prepMemberIds: string[];
  blessBreadMemberId?: string;
  blessBreadName: string;
  blessWaterMemberId?: string;
  blessWaterName: string;
  passMemberIds: string[];
  extraPassNames?: string;
  confirmed: boolean;
  notes?: string;
}

export interface MeetingRoles {
  presidingId?: string;
  presidingName: string;
  conductingId?: string;
  conductingName: string;
  counterId?: string;
  counterName: string;
  choristerId?: string;
  choristerName: string;
  organistId?: string;
  organistName: string;
  greeterName?: string;
  attendanceCount?: number;
}

export interface SacramentAgenda {
  id: string;
  date: string; // YYYY-MM-DD
  meetingType: MeetingType;
  customTitle?: string;
  theme?: string;
  startTime: string;
  roles: MeetingRoles;
  openingPrayerId?: string;
  openingPrayerName: string;
  closingPrayerId?: string;
  closingPrayerName: string;
  openingHymnId?: string;
  sacramentHymnId?: string;
  intermediateHymnId?: string;
  closingHymnId?: string;
  specialMusicalNumber?: string;
  speakers: SpeakerAssignment[];
  sacrament: SacramentAssignment;
  announcements?: string;
  notes?: string;
}

export type BusinessType =
  | 'sostenimiento'
  | 'relevo'
  | 'llamamiento'
  | 'ordenacion'
  | 'reconocimiento'
  | 'anuncio';

export type BusinessStatus = 'pendiente' | 'presentado' | 'pospuesto';

export interface BranchBusinessItem {
  id: string;
  agendaId: string;
  type: BusinessType;
  memberId?: string;
  memberName: string;
  organization: string;
  position: string;
  status: BusinessStatus;
  notes?: string;
  createdAt: string;
}

export interface BranchSettings {
  unitName: string;
  stakeName: string;
  meetingTime: string;
  meetingLocation: string;
  senderName: string;
  defaultCountryCode: string;
}

export type UnitType = 'Rama' | 'Barrio';

export interface Unit {
  id: string;
  name: string;
  unitCode: string;
  unitType: UnitType;
  stakeName: string;
  city?: string;
  meetingTime: string;
  meetingLocation: string;
  senderName: string;
  defaultCountryCode: string;
  createdAt: string;
}

export type UserRole = 'admin' | 'member';
export type UserStatus = 'pendiente' | 'aprobado' | 'rechazado';

export interface UserAccount {
  id: string;
  fullName: string;
  email: string;
  password: string;
  calling?: string;
  unitId: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
}

export interface AppData {
  settings: BranchSettings;
  units: Unit[];
  users: UserAccount[];
  members: Member[];
  hymns: Hymn[];
  topics: Topic[];
  agendas: SacramentAgenda[];
  business: BranchBusinessItem[];
}

export type NavTab = 'agenda' | 'sacrament' | 'business' | 'messages' | 'reports' | 'database' | 'admin';

export const MEETING_TYPE_LABELS: Record<MeetingType, string> = {
  regular_2: 'Regular · 2 discursos',
  regular_3: 'Regular · 3 discursos',
  ayuno: 'Ayuno y testimonios',
  visita_estaca: 'Visita de la estaca',
  conferencia: 'Conferencia',
  especial: 'Reunión especial',
};

export const SPEAKER_STATUS_LABELS: Record<SpeakerStatus, string> = {
  pendiente: 'Pendiente',
  confirmado: 'Confirmado',
  cumplio: 'Dio el discurso',
  faltazo: 'No lo dio / Faltazo',
  reprogramado: 'Reprogramado',
};

export const BUSINESS_TYPE_LABELS: Record<BusinessType, string> = {
  sostenimiento: 'Sostenimiento',
  relevo: 'Relevo',
  llamamiento: 'Llamamiento pendiente',
  ordenacion: 'Ordenación / Avance',
  reconocimiento: 'Bienvenida / Reconocimiento',
  anuncio: 'Anuncio de rama',
};

export const BUSINESS_STATUS_LABELS: Record<BusinessStatus, string> = {
  pendiente: 'Pendiente',
  presentado: 'Presentado',
  pospuesto: 'Pospuesto',
};

export const ORGANIZATIONS = [
  'Presidencia de Rama',
  'Quórum de Élderes',
  'Sociedad de Socorro',
  'Hombres Jóvenes',
  'Mujeres Jóvenes',
  'Primaria',
  'Escuela Dominical',
  'Música',
  'Secretaría',
  'Obra Misional',
  'Templo e Historia Familiar',
  'Autosuficiencia / Bienestar',
];
