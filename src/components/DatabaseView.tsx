import React, { useState, useRef } from 'react';
import {
  Plus,
  Upload,
  Download,
  Trash2,
  Search,
  Edit3,
  Check,
  X,
  RotateCcw,
} from 'lucide-react';
import type {
  AgeGroup,
  AppData,
  BranchSettings,
  Gender,
  Hymn,
  Member,
  Priesthood,
  SacramentAgenda,
  Topic,
} from '../types.ts';
import { createId } from '../lib/dates.ts';
import {
  downloadTemplate,
  normalizePhone,
  parseHymnsExcel,
  parseMembersExcel,
  parseTopicsExcel,
} from '../lib/excel.ts';
import { exportBackupJson, parseBackupJson } from '../lib/storage.ts';

type SubTab = 'members' | 'priesthood' | 'hymns' | 'topics' | 'settings';

interface DatabaseViewProps {
  data: AppData;
  agendas: SacramentAgenda[];
  onUpdateMembers: (members: Member[]) => void;
  onUpdateHymns: (hymns: Hymn[]) => void;
  onUpdateTopics: (topics: Topic[]) => void;
  onUpdateSettings: (settings: BranchSettings) => void;
  onRestoreBackup: (data: AppData) => void;
  onResetSeed: () => void;
}

const PRIESTHOOD_OPTIONS: Priesthood[] = [
  'Ninguno',
  'Diácono',
  'Maestro',
  'Presbítero',
  'Élder',
  'Sumo Sacerdote',
];

export function DatabaseView({
  data,
  agendas,
  onUpdateMembers,
  onUpdateHymns,
  onUpdateTopics,
  onUpdateSettings,
  onRestoreBackup,
  onResetSeed,
}: DatabaseViewProps) {
  const [subTab, setSubTab] = useState<SubTab>('members');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [priesthoodPaste, setPriesthoodPaste] = useState('');

  // Import preview state
  const [importPreview, setImportPreview] = useState<
    | { kind: 'members'; rows: Member[]; fileName: string }
    | { kind: 'hymns'; rows: Hymn[]; fileName: string }
    | { kind: 'topics'; rows: Topic[]; fileName: string }
    | null
  >(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  // Member form state
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [showMemberForm, setShowMemberForm] = useState(false);
  const [mName, setMName] = useState('');
  const [mPhone, setMPhone] = useState('');
  const [mGender, setMGender] = useState<Gender>('M');
  const [mCalling, setMCalling] = useState('');
  const [mAge, setMAge] = useState<AgeGroup>('Adulto');
  const [mPriesthood, setMPriesthood] = useState<Priesthood>('Ninguno');

  // Hymn form state
  const [editingHymnId, setEditingHymnId] = useState<string | null>(null);
  const [showHymnForm, setShowHymnForm] = useState(false);
  const [hNumber, setHNumber] = useState('');
  const [hTitle, setHTitle] = useState('');
  const [hCategory, setHCategory] = useState('General');

  // Topic form state
  const [editingTopicId, setEditingTopicId] = useState<string | null>(null);
  const [showTopicForm, setShowTopicForm] = useState(false);
  const [tTitle, setTTitle] = useState('');
  const [tScripture, setTScripture] = useState('');
  const [tCategory, setTCategory] = useState('Principios del Evangelio');
  const [tMinutes, setTMinutes] = useState('12');

  function notify(kind: 'ok' | 'err', text: string) {
    setFeedback({ kind, text });
    setTimeout(() => setFeedback(null), 3500);
  }

  function getMemberTalkStats(memberId: string) {
    let given = 0;
    let missed = 0;
    for (const ag of agendas) {
      for (const sp of ag.speakers) {
        if (sp.memberId === memberId) {
          if (sp.status === 'cumplio') given++;
          if (sp.status === 'faltazo') missed++;
        }
      }
    }
    return { given, missed };
  }

  async function handleExcelFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      if (subTab === 'members') {
        const rows = await parseMembersExcel(file);
        if (rows.length === 0) {
          notify('err', 'No se encontraron filas válidas. Revisa la columna "Nombre".');
          return;
        }
        setImportPreview({ kind: 'members', rows, fileName: file.name });
      } else if (subTab === 'hymns') {
        const rows = await parseHymnsExcel(file);
        if (rows.length === 0) {
          notify('err', 'No se encontraron himnos válidos. Revisa columnas "Numero" y "Titulo".');
          return;
        }
        setImportPreview({ kind: 'hymns', rows, fileName: file.name });
      } else if (subTab === 'topics') {
        const rows = await parseTopicsExcel(file);
        if (rows.length === 0) {
          notify('err', 'No se encontraron temas válidos. Revisa la columna "Tema".');
          return;
        }
        setImportPreview({ kind: 'topics', rows, fileName: file.name });
      }
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Error al procesar el archivo.');
    }
  }

  function applyImport(mode: 'append' | 'replace') {
    if (!importPreview) return;
    if (importPreview.kind === 'members') {
      const next = mode === 'replace' ? importPreview.rows : [...data.members, ...importPreview.rows];
      onUpdateMembers(next);
      notify('ok', `Se importaron ${importPreview.rows.length} miembros.`);
    } else if (importPreview.kind === 'hymns') {
      const next = (mode === 'replace' ? importPreview.rows : [...data.hymns, ...importPreview.rows]).sort(
        (a, b) => a.number - b.number
      );
      onUpdateHymns(next);
      notify('ok', `Se importaron ${importPreview.rows.length} himnos.`);
    } else {
      const next = mode === 'replace' ? importPreview.rows : [...data.topics, ...importPreview.rows];
      onUpdateTopics(next);
      notify('ok', `Se importaron ${importPreview.rows.length} temas.`);
    }
    setImportPreview(null);
  }

  // Member CRUD
  function openNewMember() {
    setEditingMemberId(null);
    setMName('');
    setMPhone('');
    setMGender('M');
    setMCalling('');
    setMAge('Adulto');
    setMPriesthood('Ninguno');
    setShowMemberForm(true);
  }

  function openEditMember(m: Member) {
    setEditingMemberId(m.id);
    setMName(m.name);
    setMPhone(m.phone);
    setMGender(m.gender);
    setMCalling(m.calling);
    setMAge(m.ageGroup);
    setMPriesthood(m.priesthood);
    setShowMemberForm(true);
  }

  function saveMember(e: React.FormEvent) {
    e.preventDefault();
    if (!mName.trim()) return;
    const payload: Member = {
      id: editingMemberId || createId('m'),
      name: mName.trim(),
      phone: normalizePhone(mPhone),
      gender: mGender,
      calling: mCalling.trim() || 'Miembro',
      ageGroup: mAge,
      priesthood: mPriesthood,
      active: true,
    };
    if (editingMemberId) {
      onUpdateMembers(data.members.map((x) => (x.id === editingMemberId ? payload : x)));
      notify('ok', 'Miembro actualizado.');
    } else {
      onUpdateMembers([...data.members, payload]);
      notify('ok', 'Miembro agregado.');
    }
    setShowMemberForm(false);
    setEditingMemberId(null);
  }

  // Hymn CRUD
  function openNewHymn() {
    setEditingHymnId(null);
    setHNumber('');
    setHTitle('');
    setHCategory('General');
    setShowHymnForm(true);
  }

  function openEditHymn(h: Hymn) {
    setEditingHymnId(h.id);
    setHNumber(String(h.number));
    setHTitle(h.title);
    setHCategory(h.category);
    setShowHymnForm(true);
  }

  function saveHymn(e: React.FormEvent) {
    e.preventDefault();
    const num = parseInt(hNumber, 10);
    if (!hTitle.trim() || Number.isNaN(num)) return;
    const payload: Hymn = {
      id: editingHymnId || createId('h'),
      number: num,
      title: hTitle.trim(),
      category: hCategory.trim() || 'General',
    };
    const next = editingHymnId
      ? data.hymns.map((x) => (x.id === editingHymnId ? payload : x))
      : [...data.hymns, payload];
    onUpdateHymns(next.sort((a, b) => a.number - b.number));
    setShowHymnForm(false);
    setEditingHymnId(null);
    notify('ok', editingHymnId ? 'Himno actualizado.' : 'Himno agregado.');
  }

  // Topic CRUD
  function openNewTopic() {
    setEditingTopicId(null);
    setTTitle('');
    setTScripture('');
    setTCategory('Principios del Evangelio');
    setTMinutes('12');
    setShowTopicForm(true);
  }

  function openEditTopic(t: Topic) {
    setEditingTopicId(t.id);
    setTTitle(t.title);
    setTScripture(t.scripture);
    setTCategory(t.category);
    setTMinutes(String(t.suggestedMinutes));
    setShowTopicForm(true);
  }

  function saveTopic(e: React.FormEvent) {
    e.preventDefault();
    if (!tTitle.trim()) return;
    const payload: Topic = {
      id: editingTopicId || createId('t'),
      title: tTitle.trim(),
      scripture: tScripture.trim(),
      category: tCategory.trim() || 'Evangelio',
      suggestedMinutes: parseInt(tMinutes, 10) || 12,
    };
    const next = editingTopicId
      ? data.topics.map((x) => (x.id === editingTopicId ? payload : x))
      : [...data.topics, payload];
    onUpdateTopics(next);
    setShowTopicForm(false);
    setEditingTopicId(null);
    notify('ok', editingTopicId ? 'Tema actualizado.' : 'Tema agregado.');
  }

  async function handleBackupRestore(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const restored = await parseBackupJson(file);
      onRestoreBackup(restored);
      notify('ok', 'Respaldo restaurado correctamente.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'No se pudo restaurar el respaldo.');
    }
  }

  const q = search.trim().toLowerCase();
  const filteredMembers = [...data.members]
    .sort((a, b) => a.name.localeCompare(b.name))
    .filter(
      (m) =>
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.calling.toLowerCase().includes(q) ||
        m.phone.includes(q)
    );
  const filteredHymns = [...data.hymns]
    .sort((a, b) => a.number - b.number)
    .filter(
      (h) =>
        !q ||
        h.title.toLowerCase().includes(q) ||
        String(h.number).includes(q) ||
        h.category.toLowerCase().includes(q)
    );
  const filteredTopics = data.topics.filter(
    (t) =>
      !q ||
      t.title.toLowerCase().includes(q) ||
      t.scripture.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q)
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-serif text-2xl md:text-3xl font-semibold text-[#1B2126]">
          Bases de datos
        </h1>
        <p className="text-sm text-[#5C6670] mt-1">
          Administra miembros, himnos y temas de discursos de forma manual o importando archivos Excel (.xlsx, .xls, .csv).
        </p>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-1 p-1 bg-white border border-[#E2E5E9] rounded-xl overflow-x-auto max-w-full w-fit">
        {[
          { id: 'members', label: `Miembros (${data.members.length})` },
          { id: 'priesthood', label: 'Sacerdocio' },
          { id: 'hymns', label: `Himnos (${data.hymns.length})` },
          { id: 'topics', label: `Temas (${data.topics.length})` },
          { id: 'settings', label: 'Rama y respaldo' },
        ].map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setSubTab(tab.id as SubTab);
                setSearch('');
              }}
              className={`min-h-[38px] px-3.5 text-xs font-medium rounded-lg whitespace-nowrap tabular-nums transition-colors cursor-pointer ${
                active
                  ? 'bg-[#006184] text-white'
                  : 'text-[#5C6670] hover:text-[#1B2126]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl text-sm border ${
            feedback.kind === 'ok'
              ? 'bg-[#EDF5F1] border-[#B6D7C8] text-[#1F6E51]'
              : 'bg-[#FDF7F7] border-[#DFB9B9] text-[#9B3A3A]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Hidden Excel File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={handleExcelFile}
        className="hidden"
      />

      {/* Import Preview Modal */}
      {importPreview && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#1B2126]/45 p-0 md:p-4"
          onClick={() => setImportPreview(null)}
        >
          <div
            className="animate-sheet w-full md:max-w-xl bg-white rounded-t-2xl md:rounded-2xl border border-[#E2E5E9] shadow-xl flex flex-col max-h-[85vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#ECEFF2] flex items-start justify-between gap-2">
              <div>
                <h3 className="font-serif text-lg font-semibold text-[#1B2126]">
                  Vista previa de importación
                </h3>
                <p className="text-xs text-[#5C6670] mt-0.5 tabular-nums">
                  {importPreview.fileName} · {importPreview.rows.length} registros listos
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="p-2 text-[#5C6670] hover:text-[#1B2126] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto divide-y divide-[#ECEFF2] text-sm">
              {importPreview.rows.slice(0, 12).map((row, idx) => (
                <div key={idx} className="py-2 flex items-center justify-between gap-3">
                  {importPreview.kind === 'members' && (
                    <>
                      <span className="font-medium text-[#1B2126] truncate">
                        {(row as Member).name}
                      </span>
                      <span className="text-xs text-[#5C6670] tabular-nums shrink-0">
                        {(row as Member).phone || (row as Member).calling}
                      </span>
                    </>
                  )}
                  {importPreview.kind === 'hymns' && (
                    <>
                      <span className="font-medium text-[#1B2126] truncate tabular-nums">
                        #{(row as Hymn).number} – {(row as Hymn).title}
                      </span>
                      <span className="text-xs text-[#5C6670] shrink-0">
                        {(row as Hymn).category}
                      </span>
                    </>
                  )}
                  {importPreview.kind === 'topics' && (
                    <>
                      <span className="font-medium text-[#1B2126] truncate">
                        {(row as Topic).title}
                      </span>
                      <span className="text-xs text-[#5C6670] tabular-nums shrink-0">
                        {(row as Topic).scripture || `${(row as Topic).suggestedMinutes} min`}
                      </span>
                    </>
                  )}
                </div>
              ))}
              {importPreview.rows.length > 12 && (
                <p className="pt-3 text-xs text-center text-[#5C6670]">
                  Y {importPreview.rows.length - 12} registros más...
                </p>
              )}
            </div>

            <div className="p-5 border-t border-[#ECEFF2] flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => applyImport('append')}
                className="flex-1 min-h-[44px] px-4 text-sm font-medium text-white bg-[#006184] hover:bg-[#004A66] rounded-lg cursor-pointer"
              >
                Agregar a la lista
              </button>
              <button
                type="button"
                onClick={() => applyImport('replace')}
                className="flex-1 min-h-[44px] px-4 text-sm font-medium text-[#1B2126] bg-[#F2F4F6] hover:bg-[#E7EBEF] rounded-lg cursor-pointer"
              >
                Reemplazar toda la lista
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toolbar for Members / Hymns / Topics */}
      {subTab !== 'settings' && (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#5C6670] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                subTab === 'members'
                  ? 'Buscar miembro, llamamiento o teléfono...'
                  : subTab === 'hymns'
                    ? 'Buscar por número, título o categoría...'
                    : 'Buscar tema, escritura o categoría...'
              }
              className="w-full min-h-[44px] pl-9 pr-3 text-sm bg-white border border-[#D4D9DF] rounded-lg focus-visible:outline-2 focus-visible:outline-[#006184]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadTemplate(subTab)}
              className="min-h-[42px] px-3 text-xs font-medium text-[#5C6670] bg-white border border-[#D4D9DF] hover:bg-[#F9FAFB] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Plantilla Excel
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[42px] px-3 text-xs font-medium text-[#006184] bg-[#EDF5F8] hover:bg-[#DDECF2] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Subir Excel
            </button>
            <button
              type="button"
              onClick={() => {
                if (subTab === 'members') openNewMember();
                else if (subTab === 'hymns') openNewHymn();
                else openNewTopic();
              }}
              className="min-h-[42px] px-3.5 text-xs font-medium text-white bg-[#006184] hover:bg-[#004A66] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Agregar
            </button>
          </div>
        </div>
      )}

      {/* MEMBERS TAB */}
      {subTab === 'members' && (
        <div className="space-y-4">
          {showMemberForm && (
            <form
              onSubmit={saveMember}
              className="bg-white border border-[#E2E5E9] rounded-2xl p-5 space-y-4"
            >
              <h3 className="font-serif text-lg font-semibold text-[#1B2126]">
                {editingMemberId ? 'Editar miembro' : 'Nuevo miembro'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">Nombre completo</label>
                  <input
                    required
                    type="text"
                    value={mName}
                    onChange={(e) => setMName(e.target.value)}
                    placeholder="Ej. Ana María López"
                    className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">WhatsApp / Teléfono</label>
                  <input
                    type="tel"
                    value={mPhone}
                    onChange={(e) => setMPhone(e.target.value)}
                    placeholder="5491155551234"
                    className="w-full min-h-[44px] px-3 text-sm tabular-nums bg-white border border-[#D4D9DF] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">Llamamiento</label>
                  <input
                    type="text"
                    value={mCalling}
                    onChange={(e) => setMCalling(e.target.value)}
                    placeholder="Ej. Maestra de Primaria"
                    className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">Tratamiento</label>
                  <select
                    value={mGender}
                    onChange={(e) => setMGender(e.target.value as Gender)}
                    className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg"
                  >
                    <option value="M">Hermano (M)</option>
                    <option value="F">Hermana (F)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">Grupo</label>
                  <select
                    value={mAge}
                    onChange={(e) => setMAge(e.target.value as AgeGroup)}
                    className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg"
                  >
                    <option value="Adulto">Adulto</option>
                    <option value="Joven">Joven</option>
                    <option value="Niño">Niño</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">Sacerdocio</label>
                  <select
                    value={mPriesthood}
                    onChange={(e) => setMPriesthood(e.target.value as Priesthood)}
                    className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg"
                  >
                    {PRIESTHOOD_OPTIONS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowMemberForm(false)}
                  className="min-h-[40px] px-4 text-sm text-[#5C6670] hover:bg-[#F2F4F6] rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-5 text-sm font-medium text-white bg-[#006184] hover:bg-[#004A66] rounded-lg cursor-pointer"
                >
                  Guardar
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-[#E2E5E9] rounded-2xl divide-y divide-[#ECEFF2]">
            {filteredMembers.length === 0 ? (
              <p className="p-8 text-center text-sm text-[#5C6670]">Sin miembros encontrados.</p>
            ) : (
              filteredMembers.map((m) => {
                const stats = getMemberTalkStats(m.id);
                return (
                  <div key={m.id} className="px-4 py-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#1B2126] truncate">
                        {m.name}
                      </div>
                      <div className="text-xs text-[#5C6670] mt-0.5 flex flex-wrap items-center gap-x-2">
                        <span>{m.calling}</span>
                        {m.priesthood !== 'Ninguno' && <span>· {m.priesthood}</span>}
                        {m.phone && <span className="tabular-nums">· {m.phone}</span>}
                        {(stats.given > 0 || stats.missed > 0) && (
                          <span className="tabular-nums">
                            ·{' '}
                            <span className="text-[#1F6E51]">{stats.given} dados</span>
                            {stats.missed > 0 && (
                              <span className="text-[#9B3A3A]"> / {stats.missed} faltazo</span>
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditMember(m)}
                        aria-label={`Editar ${m.name}`}
                        className="min-w-[38px] min-h-[38px] flex items-center justify-center text-[#5C6670] hover:text-[#006184] hover:bg-[#EDF5F8] rounded-lg cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateMembers(data.members.filter((x) => x.id !== m.id))
                        }
                        aria-label={`Eliminar ${m.name}`}
                        className="min-w-[38px] min-h-[38px] flex items-center justify-center text-[#9B3A3A] hover:bg-[#9B3A3A]/8 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* HYMNS TAB */}
      {subTab === 'hymns' && (
        <div className="space-y-4">
          {showHymnForm && (
            <form
              onSubmit={saveHymn}
              className="bg-white border border-[#E2E5E9] rounded-2xl p-5 space-y-4"
            >
              <h3 className="font-serif text-lg font-semibold text-[#1B2126]">
                {editingHymnId ? 'Editar himno' : 'Nuevo himno'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-[120px_1fr_200px] gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">Número</label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={hNumber}
                    onChange={(e) => setHNumber(e.target.value)}
                    placeholder="103"
                    className="w-full min-h-[44px] px-3 text-sm tabular-nums bg-white border border-[#D4D9DF] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">Título del himno</label>
                  <input
                    required
                    type="text"
                    value={hTitle}
                    onChange={(e) => setHTitle(e.target.value)}
                    placeholder="Ej. La Santa Cena"
                    className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">Categoría</label>
                  <input
                    type="text"
                    value={hCategory}
                    onChange={(e) => setHCategory(e.target.value)}
                    placeholder="Sacramental"
                    className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowHymnForm(false)}
                  className="min-h-[40px] px-4 text-sm text-[#5C6670] hover:bg-[#F2F4F6] rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-5 text-sm font-medium text-white bg-[#006184] hover:bg-[#004A66] rounded-lg cursor-pointer"
                >
                  Guardar
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-[#E2E5E9] rounded-2xl divide-y divide-[#ECEFF2]">
            {filteredHymns.length === 0 ? (
              <p className="p-8 text-center text-sm text-[#5C6670]">Sin himnos encontrados.</p>
            ) : (
              filteredHymns.map((h) => (
                <div key={h.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-baseline gap-3 min-w-0">
                    <span className="text-sm font-semibold text-[#006184] tabular-nums w-10 shrink-0">
                      #{h.number}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#1B2126] truncate">
                        {h.title}
                      </div>
                      <div className="text-xs text-[#5C6670]">{h.category}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditHymn(h)}
                      aria-label={`Editar himno ${h.number}`}
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center text-[#5C6670] hover:text-[#006184] hover:bg-[#EDF5F8] rounded-lg cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateHymns(data.hymns.filter((x) => x.id !== h.id))}
                      aria-label={`Eliminar himno ${h.number}`}
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center text-[#9B3A3A] hover:bg-[#9B3A3A]/8 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TOPICS TAB */}
      {subTab === 'topics' && (
        <div className="space-y-4">
          {showTopicForm && (
            <form
              onSubmit={saveTopic}
              className="bg-white border border-[#E2E5E9] rounded-2xl p-5 space-y-4"
            >
              <h3 className="font-serif text-lg font-semibold text-[#1B2126]">
                {editingTopicId ? 'Editar tema' : 'Nuevo tema de discurso'}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">Título del tema</label>
                  <input
                    required
                    type="text"
                    value={tTitle}
                    onChange={(e) => setTTitle(e.target.value)}
                    placeholder="Ej. La esperanza en Cristo"
                    className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">Escritura de referencia</label>
                  <input
                    type="text"
                    value={tScripture}
                    onChange={(e) => setTScripture(e.target.value)}
                    placeholder="Ej. Moroni 7:41"
                    className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">Categoría</label>
                  <input
                    type="text"
                    value={tCategory}
                    onChange={(e) => setTCategory(e.target.value)}
                    placeholder="Principios del Evangelio"
                    className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">Minutos sugeridos</label>
                  <input
                    type="number"
                    min={3}
                    max={45}
                    value={tMinutes}
                    onChange={(e) => setTMinutes(e.target.value)}
                    className="w-full min-h-[44px] px-3 text-sm tabular-nums bg-white border border-[#D4D9DF] rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowTopicForm(false)}
                  className="min-h-[40px] px-4 text-sm text-[#5C6670] hover:bg-[#F2F4F6] rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-5 text-sm font-medium text-white bg-[#006184] hover:bg-[#004A66] rounded-lg cursor-pointer"
                >
                  Guardar
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-[#E2E5E9] rounded-2xl divide-y divide-[#ECEFF2]">
            {filteredTopics.length === 0 ? (
              <p className="p-8 text-center text-sm text-[#5C6670]">Sin temas encontrados.</p>
            ) : (
              filteredTopics.map((t) => (
                <div key={t.id} className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#1B2126]">{t.title}</div>
                    <div className="text-xs text-[#5C6670] mt-0.5 tabular-nums">
                      {t.scripture ? `${t.scripture} · ` : ''}
                      {t.category} · {t.suggestedMinutes} min
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditTopic(t)}
                      aria-label={`Editar ${t.title}`}
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center text-[#5C6670] hover:text-[#006184] hover:bg-[#EDF5F8] rounded-lg cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateTopics(data.topics.filter((x) => x.id !== t.id))}
                      aria-label={`Eliminar ${t.title}`}
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center text-[#9B3A3A] hover:bg-[#9B3A3A]/8 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* SETTINGS & BACKUP TAB */}
      {subTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="bg-white border border-[#E2E5E9] rounded-2xl p-5 space-y-4">
            <h2 className="font-serif text-lg font-semibold text-[#1B2126]">
              Datos de la rama o barrio
            </h2>
            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#5C6670] mb-1">
                  Nombre de la rama / barrio
                </label>
                <input
                  type="text"
                  value={data.settings.unitName}
                  onChange={(e) =>
                    onUpdateSettings({ ...data.settings, unitName: e.target.value })
                  }
                  className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C6670] mb-1">Estaca / Distrito</label>
                <input
                  type="text"
                  value={data.settings.stakeName}
                  onChange={(e) =>
                    onUpdateSettings({ ...data.settings, stakeName: e.target.value })
                  }
                  className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">
                    Hora habitual
                  </label>
                  <input
                    type="time"
                    value={data.settings.meetingTime}
                    onChange={(e) =>
                      onUpdateSettings({ ...data.settings, meetingTime: e.target.value })
                    }
                    className="w-full min-h-[44px] px-3 text-sm tabular-nums bg-white border border-[#D4D9DF] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5C6670] mb-1">
                    Código país WhatsApp
                  </label>
                  <input
                    type="text"
                    value={data.settings.defaultCountryCode}
                    onChange={(e) =>
                      onUpdateSettings({ ...data.settings, defaultCountryCode: e.target.value })
                    }
                    placeholder="+54"
                    className="w-full min-h-[44px] px-3 text-sm tabular-nums bg-white border border-[#D4D9DF] rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C6670] mb-1">Lugar</label>
                <input
                  type="text"
                  value={data.settings.meetingLocation}
                  onChange={(e) =>
                    onUpdateSettings({ ...data.settings, meetingLocation: e.target.value })
                  }
                  className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5C6670] mb-1">
                  Firma en los mensajes formales
                </label>
                <input
                  type="text"
                  value={data.settings.senderName}
                  onChange={(e) =>
                    onUpdateSettings({ ...data.settings, senderName: e.target.value })
                  }
                  placeholder="Presidencia de Rama"
                  className="w-full min-h-[44px] px-3 text-sm bg-white border border-[#D4D9DF] rounded-lg"
                />
              </div>
            </div>
          </section>

          <section className="bg-white border border-[#E2E5E9] rounded-2xl p-5 space-y-4">
            <h2 className="font-serif text-lg font-semibold text-[#1B2126]">
              Copia de seguridad local
            </h2>
            <p className="text-sm text-[#5C6670] leading-relaxed">
              Tus datos se guardan automáticamente en este dispositivo. Exporta un archivo de respaldo JSON para trasladar toda tu información a otro teléfono o computadora.
            </p>

            <input
              ref={backupInputRef}
              type="file"
              accept=".json"
              onChange={handleBackupRestore}
              className="hidden"
            />

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  exportBackupJson(data);
                  notify('ok', 'Respaldo descargado.');
                }}
                className="w-full min-h-[44px] px-4 text-sm font-medium text-white bg-[#006184] hover:bg-[#004A66] rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Exportar respaldo completo (.json)
              </button>

              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="w-full min-h-[44px] px-4 text-sm font-medium text-[#1B2126] bg-[#F2F4F6] hover:bg-[#E7EBEF] rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                Restaurar desde respaldo (.json)
              </button>
            </div>

            <div className="pt-4 border-t border-[#ECEFF2]">
              {confirmReset ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[#9B3A3A] font-medium">
                    ¿Restablecer los datos de ejemplo?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onResetSeed();
                        setConfirmReset(false);
                        notify('ok', 'Datos de ejemplo restablecidos.');
                      }}
                      className="min-h-[36px] px-3 text-xs font-medium text-white bg-[#9B3A3A] rounded-lg inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Sí
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="min-h-[36px] px-3 text-xs font-medium text-[#5C6670] bg-[#F2F4F6] rounded-lg cursor-pointer"
                    >
                      No
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="text-xs font-medium text-[#5C6670] hover:text-[#9B3A3A] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restablecer datos de demostración
                </button>
              )}
            </div>
          </section>
        </div>
      )}

      {/* ==================== PRIESTHOOD BULK UPDATE TAB ==================== */}
      {subTab === 'priesthood' && (() => {
        const normalizeText = (s: string) =>
          s
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .replace(/\s+/g, ' ')
            .trim();

        const parsePriesthoodValue = (raw: string): Priesthood | null => {
          const n = normalizeText(raw);
          if (!n || n === '-' || n.includes('no ha sido ordenado') || n === 'ninguno' || n === 'sin ordenar') {
            return 'Ninguno';
          }
          if (n.includes('sumo sacerdote')) return 'Sumo Sacerdote';
          if (n.includes('presbitero')) return 'Presbítero';
          if (n.includes('maestro')) return 'Maestro';
          if (n.includes('diacono')) return 'Diácono';
          if (n.includes('elder')) return 'Élder';
          return null;
        };

        const findMemberByName = (rawName: string): Member | undefined => {
          const target = normalizeText(rawName);
          if (!target) return undefined;
          const exact = data.members.find((m) => normalizeText(m.name) === target);
          if (exact) return exact;

          // Try swapping "Apellido, Nombre" <-> "Nombre Apellido"
          if (target.includes(',')) {
            const [last, first] = target.split(',').map((p) => p.trim());
            const swapped = `${first} ${last}`.trim();
            return data.members.find((m) => normalizeText(m.name) === swapped);
          }
          return data.members.find((m) => {
            const mn = normalizeText(m.name);
            if (!mn.includes(',')) return false;
            const [last, first] = mn.split(',').map((p) => p.trim());
            return `${first} ${last}`.trim() === target;
          });
        };

        const parsedRows = priesthoodPaste
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line) => {
            const cols = line.includes('\t') ? line.split('\t') : line.split(';');
            const rawName = (cols[0] ?? '').trim();
            const rawPriesthood = (cols[1] ?? '').trim();
            const member = findMemberByName(rawName);
            const nextPriesthood = parsePriesthoodValue(rawPriesthood);
            const changed = Boolean(member && nextPriesthood && member.priesthood !== nextPriesthood);
            return {
              rawName,
              rawPriesthood,
              member,
              nextPriesthood,
              changed,
            };
          });

        const matchedCount = parsedRows.filter((r) => r.member).length;
        const changesCount = parsedRows.filter((r) => r.changed).length;
        const unmatchedCount = parsedRows.filter((r) => !r.member).length;

        const applyPriesthoodUpdate = () => {
          if (changesCount === 0) return;
          const updates = new Map<string, Priesthood>();
          for (const r of parsedRows) {
            if (r.member && r.nextPriesthood && r.changed) {
              updates.set(r.member.id, r.nextPriesthood);
            }
          }
          const nextMembers = data.members.map((m) =>
            updates.has(m.id) ? { ...m, priesthood: updates.get(m.id)! } : m
          );
          onUpdateMembers(nextMembers);
          notify('ok', `Se actualizó el sacerdocio de ${updates.size} miembro(s).`);
          setPriesthoodPaste('');
        };

        return (
          <div className="space-y-4">
            <section className="bg-white border border-[#E2E5E9] rounded-2xl p-5 space-y-4">
              <div>
                <h2 className="font-serif text-lg font-semibold text-[#1B2126]">
                  Actualizar sacerdocio desde Excel
                </h2>
                <p className="text-xs text-[#5C6670] mt-1">
                  Copia las filas desde tu planilla de Excel (Columna 1: Nombre, Columna 2: Sacerdocio) y pégalas aquí abajo.
                  Se reconocen valores como <em>Diácono</em>, <em>Maestro</em>, <em>Presbítero</em>, <em>Élder</em>, <em>Sumo Sacerdote</em> y <em>No ha sido ordenado</em>.
                </p>
              </div>

              <textarea
                value={priesthoodPaste}
                onChange={(e) => setPriesthoodPaste(e.target.value)}
                rows={7}
                placeholder={'Castagnola, Matias Ezequiel\tMaestro\t16\t...\nCorbalan, Thiago Baltazar\tNo ha sido ordenado\t18\t...\nGarcia Amado, Joaquin\tPresbítero\t16\t...'}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA] border border-[#D4D9DF] rounded-xl font-mono focus:outline-none focus:border-[#006184]"
              />

              {parsedRows.length > 0 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="px-2.5 py-1 rounded-full bg-[#EDF5F8] text-[#006184] font-medium tabular-nums">
                        {matchedCount} encontrados
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-[#EDF5F1] text-[#1F6E51] font-medium tabular-nums">
                        {changesCount} con cambios
                      </span>
                      {unmatchedCount > 0 && (
                        <span className="px-2.5 py-1 rounded-full bg-[#FDF7F7] text-[#9B3A3A] font-medium tabular-nums">
                          {unmatchedCount} no encontrados
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPriesthoodPaste('')}
                        className="min-h-[38px] px-3 text-xs font-medium text-[#5C6670] hover:text-[#1B2126] rounded-lg border border-[#D4D9DF] cursor-pointer"
                      >
                        Limpiar
                      </button>
                      <button
                        type="button"
                        disabled={changesCount === 0}
                        onClick={applyPriesthoodUpdate}
                        className="min-h-[38px] px-4 text-xs font-semibold text-white bg-[#006184] hover:bg-[#004D69] disabled:opacity-45 disabled:cursor-not-allowed rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                        Actualizar sacerdocio ({changesCount})
                      </button>
                    </div>
                  </div>

                  <div className="border border-[#E2E5E9] rounded-xl overflow-hidden max-h-72 overflow-y-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#F8F9FA] text-[#5C6670] border-b border-[#E2E5E9]">
                        <tr>
                          <th className="px-3 py-2 font-medium">Nombre pegado</th>
                          <th className="px-3 py-2 font-medium">Miembro</th>
                          <th className="px-3 py-2 font-medium">Sacerdocio</th>
                          <th className="px-3 py-2 font-medium">Estado</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ECEFF2]">
                        {parsedRows.map((r, idx) => (
                          <tr key={idx} className={!r.member ? 'bg-[#FDF7F7]/60' : ''}>
                            <td className="px-3 py-2 font-medium text-[#1B2126]">{r.rawName}</td>
                            <td className="px-3 py-2 text-[#5C6670]">
                              {r.member ? r.member.name : '—'}
                            </td>
                            <td className="px-3 py-2 tabular-nums">
                              {r.member && r.nextPriesthood ? (
                                r.changed ? (
                                  <span>
                                    <span className="text-[#87929D] line-through mr-1.5">{r.member.priesthood}</span>
                                    <span className="font-semibold text-[#1F6E51]">{r.nextPriesthood}</span>
                                  </span>
                                ) : (
                                  <span className="text-[#5C6670]">{r.nextPriesthood}</span>
                                )
                              ) : (
                                <span className="text-[#9B3A3A]">{r.rawPriesthood || 'Sin valor'}</span>
                              )}
                            </td>
                            <td className="px-3 py-2">
                              {!r.member ? (
                                <span className="text-[#9B3A3A] font-medium">No encontrado</span>
                              ) : !r.nextPriesthood ? (
                                <span className="text-[#9B3A3A] font-medium">Valor no reconocido</span>
                              ) : r.changed ? (
                                <span className="text-[#1F6E51] font-medium">Se actualizará</span>
                              ) : (
                                <span className="text-[#87929D]">Sin cambios</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>
          </div>
        );
      })()}
    </div>
  );
}
