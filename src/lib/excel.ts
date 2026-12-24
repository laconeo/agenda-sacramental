import * as XLSX from 'xlsx';
import type { AgeGroup, Gender, Hymn, Member, Priesthood, Topic } from '../types.ts';
import { createId } from './dates.ts';

export function normalizePhone(raw: string, defaultCountryCode = '+54'): string {
  let cleaned = raw.replace(/[^\d+]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('00')) {
    cleaned = '+' + cleaned.slice(2);
  }
  if (!cleaned.startsWith('+')) {
    cleaned = cleaned.replace(/^0+/, '');
    const ccDigits = defaultCountryCode.replace(/\D/g, '');
    if (ccDigits && cleaned.startsWith(ccDigits) && cleaned.length >= ccDigits.length + 8) {
      cleaned = '+' + cleaned;
    } else {
      cleaned = `${defaultCountryCode}${cleaned}`;
    }
  }
  return cleaned;
}

function normalizeKey(key: string): string {
  return key
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function getValue(row: Record<string, unknown>, candidates: string[]): string {
  const entries = Object.entries(row);
  for (const cand of candidates) {
    const found = entries.find(([k]) => normalizeKey(k).includes(cand));
    if (found && found[1] !== undefined && found[1] !== null) {
      const val = String(found[1]).trim();
      if (val) return val;
    }
  }
  return '';
}

function readSheetRows(file: File): Promise<Record<string, unknown>[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheet = workbook.SheetNames[0];
        if (!firstSheet) {
          reject(new Error('El archivo no contiene hojas de datos.'));
          return;
        }
        const sheet = workbook.Sheets[firstSheet];
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
          defval: '',
        });
        resolve(rows);
      } catch {
        reject(new Error('No se pudo leer el archivo Excel/CSV. Verifique el formato.'));
      }
    };
    reader.onerror = () => reject(new Error('No se pudo abrir el archivo.'));
    reader.readAsArrayBuffer(file);
  });
}

function parseGender(val: string): Gender {
  const v = normalizeKey(val);
  if (v.startsWith('f') || v.includes('mujer') || v.includes('hermana')) return 'F';
  return 'M';
}

function parseAgeGroup(val: string): AgeGroup {
  const num = Number(val.trim());
  if (val.trim() !== '' && !Number.isNaN(num)) {
    if (num < 12) return 'Niño';
    if (num < 18) return 'Joven';
    return 'Adulto';
  }
  const v = normalizeKey(val);
  if (v.includes('joven') || v.includes('teen') || v.includes('jj')) return 'Joven';
  if (v.includes('nino') || v.includes('primaria')) return 'Niño';
  return 'Adulto';
}

function parsePriesthood(val: string): Priesthood {
  const v = normalizeKey(val);
  if (v.includes('diacono')) return 'Diácono';
  if (v.includes('maestro')) return 'Maestro';
  if (v.includes('presbitero')) return 'Presbítero';
  if (v.includes('sumo')) return 'Sumo Sacerdote';
  if (v.includes('elder')) return 'Élder';
  return 'Ninguno';
}

export async function parseMembersExcel(file: File): Promise<Member[]> {
  const rows = await readSheetRows(file);
  const parsed: Member[] = [];
  for (const row of rows) {
    const name = getValue(row, ['nombre', 'miembro', 'name', 'completo']);
    if (!name) continue;
    const phone = normalizePhone(
      getValue(row, ['telefono', 'celular', 'whatsapp', 'tel', 'phone', 'movil'])
    );
    const genderRaw = getValue(row, ['genero', 'sexo', 'tratamiento', 'gender']);
    const calling = getValue(row, ['llamamiento', 'cargo', 'calling', 'rol']) || 'Miembro';
    const ageRaw = getValue(row, ['edad', 'grupo', 'etapa', 'age']);
    const priesthoodRaw = getValue(row, ['sacerdocio', 'oficio', 'priesthood']);
    const emailRaw = getValue(row, ['correo', 'email', 'mail']);
    const birthRaw = getValue(row, ['fechadenacimiento', 'nacimiento', 'birth']);
    const notesParts = [
      getValue(row, ['nota', 'observacion', 'notes']),
      emailRaw ? `Correo: ${emailRaw}` : '',
      birthRaw ? `Nac.: ${birthRaw}` : '',
    ].filter(Boolean);
    const notes = notesParts.join(' · ');

    parsed.push({
      id: createId('m'),
      name,
      phone,
      gender: parseGender(genderRaw),
      calling,
      ageGroup: parseAgeGroup(ageRaw),
      priesthood: parsePriesthood(priesthoodRaw),
      active: true,
      notes: notes || undefined,
    });
  }
  return parsed;
}

export async function parseHymnsExcel(file: File): Promise<Hymn[]> {
  const rows = await readSheetRows(file);
  const parsed: Hymn[] = [];
  for (const row of rows) {
    const numRaw = getValue(row, ['numero', 'num', 'nro', 'number', 'id']);
    const title = getValue(row, ['titulo', 'himno', 'nombre', 'title']);
    const category = getValue(row, ['categoria', 'seccion', 'tema', 'tipo', 'category']) || 'General';
    const number = parseInt(numRaw.replace(/[^\d]/g, ''), 10);
    if (!title || Number.isNaN(number)) continue;

    parsed.push({
      id: createId('h'),
      number,
      title,
      category,
    });
  }
  return parsed.sort((a, b) => a.number - b.number);
}

export async function parseTopicsExcel(file: File): Promise<Topic[]> {
  const rows = await readSheetRows(file);
  const parsed: Topic[] = [];
  for (const row of rows) {
    const title = getValue(row, ['tema', 'titulo', 'discurso', 'topic', 'title']);
    if (!title) continue;
    const scripture = getValue(row, ['escritura', 'cita', 'referencia', 'scripture', 'pasaje']);
    const category = getValue(row, ['categoria', 'principio', 'seccion', 'category']) || 'Evangelio';
    const minRaw = getValue(row, ['minuto', 'duracion', 'tiempo', 'minutes']);
    const suggestedMinutes = parseInt(minRaw.replace(/[^\d]/g, ''), 10) || 12;

    parsed.push({
      id: createId('t'),
      title,
      scripture,
      category,
      suggestedMinutes,
    });
  }
  return parsed;
}

export function downloadTemplate(kind: 'members' | 'hymns' | 'topics'): void {
  let rows: Record<string, string | number>[] = [];
  let filename = 'plantilla.xlsx';

  if (kind === 'members') {
    rows = [
      {
        Nombre: 'Juan Pérez',
        Sexo: 'M',
        Edad: 34,
        'Fecha de nacimiento': '1992-05-14',
        'Número de teléfono': '+5491155551234',
        'Correo electrónico': 'juan.perez@ejemplo.com',
      },
      {
        Nombre: 'María López',
        Sexo: 'F',
        Edad: 29,
        'Fecha de nacimiento': '1997-08-22',
        'Número de teléfono': '+5491155555678',
        'Correo electrónico': 'maria.lopez@ejemplo.com',
      },
    ];
    filename = 'plantilla-miembros.xlsx';
  } else if (kind === 'hymns') {
    rows = [
      { Numero: 1, Titulo: 'Ya rompe el alba', Categoria: 'Restauración' },
      { Numero: 103, Titulo: 'La Santa Cena', Categoria: 'Sacramental' },
      { Numero: 195, Titulo: 'Las familias pueden ser eternas', Categoria: 'Familia' },
    ];
    filename = 'plantilla-himnos.xlsx';
  } else {
    rows = [
      {
        Tema: 'La fe en Jesucristo',
        Escritura: 'Éter 12:6',
        Categoria: 'Principios del Evangelio',
        Minutos: 12,
      },
      {
        Tema: 'El servicio cristiano',
        Escritura: 'Mosíah 2:17',
        Categoria: 'Servicio',
        Minutos: 10,
      },
    ];
    filename = 'plantilla-temas.xlsx';
  }

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Datos');
  XLSX.writeFile(wb, filename);
}
