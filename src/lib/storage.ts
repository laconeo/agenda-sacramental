import type { AppData } from '../types.ts';
import { SEED_DATA } from '../data/seedData.ts';

const STORAGE_KEY = 'agenda_sacramental_sud_v1';

export function loadAppData(): AppData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return SEED_DATA;
    }
    const parsed = JSON.parse(raw) as Partial<AppData>;
    return {
      settings: { ...SEED_DATA.settings, ...(parsed.settings ?? {}) },
      units: Array.isArray(parsed.units) && parsed.units.length ? parsed.units : SEED_DATA.units,
      users: Array.isArray(parsed.users) && parsed.users.length ? parsed.users : SEED_DATA.users,
      members: Array.isArray(parsed.members) ? parsed.members : SEED_DATA.members,
      hymns: Array.isArray(parsed.hymns) ? parsed.hymns : SEED_DATA.hymns,
      topics: Array.isArray(parsed.topics) ? parsed.topics : SEED_DATA.topics,
      agendas: Array.isArray(parsed.agendas) ? parsed.agendas : SEED_DATA.agendas,
      business: Array.isArray(parsed.business) ? parsed.business : SEED_DATA.business,
    };
  } catch {
    return SEED_DATA;
  }
}

export function saveAppData(data: AppData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    console.error('Error al guardar datos localmente', err);
  }
}

export function exportBackupJson(data: AppData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `respaldo-agenda-sacramental-${dateStr}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseBackupJson(file: File): Promise<AppData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<AppData>;
        if (!Array.isArray(parsed.agendas) || !Array.isArray(parsed.members)) {
          reject(new Error('El archivo no tiene el formato de respaldo esperado.'));
          return;
        }
        resolve({
          settings: { ...SEED_DATA.settings, ...(parsed.settings ?? {}) },
          units: Array.isArray(parsed.units) && parsed.units.length ? parsed.units : SEED_DATA.units,
          users: Array.isArray(parsed.users) && parsed.users.length ? parsed.users : SEED_DATA.users,
          members: parsed.members,
          hymns: Array.isArray(parsed.hymns) ? parsed.hymns : [],
          topics: Array.isArray(parsed.topics) ? parsed.topics : [],
          agendas: parsed.agendas,
          business: Array.isArray(parsed.business) ? parsed.business : [],
        });
      } catch {
        reject(new Error('No se pudo leer el archivo JSON.'));
      }
    };
    reader.onerror = () => reject(new Error('Error al abrir el archivo.'));
    reader.readAsText(file, 'utf-8');
  });
}
