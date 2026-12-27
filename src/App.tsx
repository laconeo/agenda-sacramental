import React, { useState, useEffect } from 'react';
import type {
  AppData,
  BranchBusinessItem,
  BranchSettings,
  Hymn,
  Member,
  NavTab,
  SacramentAgenda,
  Topic,
  Unit,
  UserAccount,
} from './types.ts';
import { SEED_DATA } from './data/seedData.ts';
import { loadAppData, saveAppData } from './lib/storage.ts';
import {
  createId,
  getFollowingSundayISO,
  getNextSundayISO,
  isFirstSunday,
} from './lib/dates.ts';
import { Layout } from './components/Layout.tsx';
import { AgendaView } from './components/AgendaView.tsx';
import { SacramentView } from './components/SacramentView.tsx';
import { BusinessView } from './components/BusinessView.tsx';
import { MessagesView } from './components/MessagesView.tsx';
import { DatabaseView } from './components/DatabaseView.tsx';
import { ReportView } from './components/ReportView.tsx';
import { WhatsAppModal } from './components/WhatsAppModal.tsx';
import { AuthView } from './components/AuthView.tsx';
import { AdminView } from './components/AdminView.tsx';
import { isSupabaseConfigured, supabase } from './lib/supabase.ts';
import {
  deleteAgendaDb,
  deleteBusinessDb,
  deleteProfileDb,
  fetchProfilesDb,
  fetchUnitDataDb,
  fetchUnits,
  getActiveSessionUser,
  signOutDb,
  syncTableCollectionDb,
  updateProfileDb,
  upsertAgendaDb,
  upsertBusinessDb,
  upsertUnitDb,
} from './lib/db.ts';

const SESSION_KEY = 'agenda_sacramental_session_v1';

export default function App() {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    if (isSupabaseConfigured) return null;
    try {
      return window.localStorage.getItem(SESSION_KEY);
    } catch {
      return null;
    }
  });
  const [booting, setBooting] = useState<boolean>(isSupabaseConfigured);
  const [schemaError, setSchemaError] = useState<string>('');
  const [activeTab, setActiveTab] = useState<NavTab>('agenda');
  const [selectedAgendaId, setSelectedAgendaId] = useState<string>(() => {
    const initial = loadAppData();
    const sorted = [...initial.agendas].sort((a, b) => a.date.localeCompare(b.date));
    const todayIso = new Date().toISOString().slice(0, 10);
    const upcoming = sorted.find((a) => a.date >= todayIso);
    return upcoming?.id || sorted[0]?.id || '';
  });

  const [waModal, setWaModal] = useState<{
    open: boolean;
    title: string;
    recipientName: string;
    phone: string;
    message: string;
  }>({
    open: false,
    title: '',
    recipientName: '',
    phone: '',
    message: '',
  });

  useEffect(() => {
    if (!isSupabaseConfigured) {
      saveAppData(data);
    }
  }, [data]);

  async function hydrateFromSupabase(user: UserAccount, unitsList: Unit[]) {
    const [unitData, profiles] = await Promise.all([
      fetchUnitDataDb(user.unitId),
      user.role === 'admin' ? fetchProfilesDb() : Promise.resolve([user]),
    ]);
    const userUnit = unitsList.find((u) => u.id === user.unitId);
    const sorted = [...unitData.agendas].sort((a, b) => a.date.localeCompare(b.date));
    const todayIso = new Date().toISOString().slice(0, 10);
    const upcoming = sorted.find((a) => a.date >= todayIso);

    setData((prev) => ({
      ...prev,
      units: unitsList.length ? unitsList : prev.units,
      users: profiles,
      members: unitData.members,
      hymns: unitData.hymns,
      topics: unitData.topics,
      agendas: unitData.agendas,
      business: unitData.business,
      settings: userUnit
        ? {
            unitName: userUnit.name,
            stakeName: userUnit.stakeName,
            meetingTime: userUnit.meetingTime,
            meetingLocation: userUnit.meetingLocation,
            senderName: userUnit.senderName,
            defaultCountryCode: userUnit.defaultCountryCode,
          }
        : prev.settings,
    }));
    setSelectedAgendaId(upcoming?.id || sorted[0]?.id || '');
  }

  const [recoveryMode, setRecoveryMode] = useState(
    () => typeof window !== 'undefined' && window.location.hash.includes('type=recovery')
  );

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    const { data: authSub } = supabase
      ? supabase.auth.onAuthStateChange((event) => {
          if (event === 'PASSWORD_RECOVERY') {
            setRecoveryMode(true);
            setCurrentUserId(null);
          } else if (event === 'SIGNED_IN') {
            setTimeout(async () => {
              if (cancelled) return;
              const activeUser = await getActiveSessionUser();
              if (cancelled || !activeUser) return;
              setData((prev) => ({
                ...prev,
                users: prev.users.some((u) => u.id === activeUser.id)
                  ? prev.users.map((u) => (u.id === activeUser.id ? activeUser : u))
                  : [activeUser, ...prev.users],
              }));
              setCurrentUserId((prevId) => prevId || activeUser.id);
            }, 0);
          }
        })
      : { data: { subscription: { unsubscribe: () => {} } } };

    (async () => {
      const [{ units, error }, activeUser] = await Promise.all([
        fetchUnits(),
        recoveryMode ? Promise.resolve(null) : getActiveSessionUser(),
      ]);
      if (cancelled) return;
      if (error) {
        setSchemaError(error);
      }
      if (units.length) {
        setData((prev) => ({ ...prev, units }));
      }
      if (activeUser) {
        setData((prev) => ({
          ...prev,
          users: prev.users.some((u) => u.id === activeUser.id)
            ? prev.users.map((u) => (u.id === activeUser.id ? activeUser : u))
            : [activeUser, ...prev.users],
        }));
        setCurrentUserId(activeUser.id);
        await hydrateFromSupabase(activeUser, units);
      }
      if (!cancelled) setBooting(false);
    })();
    return () => {
      cancelled = true;
      authSub.subscription.unsubscribe();
    };
  }, []);

  function handleNewAgenda() {
    const sorted = [...data.agendas].sort((a, b) => a.date.localeCompare(b.date));
    const lastDate = sorted[sorted.length - 1]?.date;
    const nextDate = lastDate ? getFollowingSundayISO(lastDate) : getNextSundayISO();
    const fastSunday = isFirstSunday(nextDate);

    const newAgenda: SacramentAgenda = {
      id: createId('ag'),
      date: nextDate,
      meetingType: fastSunday ? 'ayuno' : 'regular_2',
      theme: fastSunday ? 'Domingo de ayuno y testimonios' : '',
      startTime: data.settings.meetingTime || '10:00',
      roles: {
        presidingName: '',
        conductingName: '',
        counterName: '',
        choristerName: '',
        organistName: '',
      },
      openingPrayerName: '',
      closingPrayerName: '',
      speakers: fastSunday
        ? []
        : [
            {
              id: createId('sp'),
              speakerName: '',
              isStakeVisitor: false,
              customTopic: '',
              minutes: 12,
              order: 1,
              status: 'pendiente',
            },
            {
              id: createId('sp'),
              speakerName: '',
              isStakeVisitor: false,
              customTopic: '',
              minutes: 15,
              order: 2,
              status: 'pendiente',
            },
          ],
      sacrament: {
        breadProviderName: '',
        prepMemberIds: [],
        blessBreadName: '',
        blessWaterName: '',
        passMemberIds: [],
        confirmed: false,
      },
    };

    setData((prev) => ({
      ...prev,
      agendas: [...prev.agendas, newAgenda],
    }));
    if (isSupabaseConfigured && currentUser) {
      void upsertAgendaDb(currentUser.unitId, newAgenda);
    }
    setSelectedAgendaId(newAgenda.id);
    setActiveTab('agenda');
  }

  function handleUpdateAgenda(updated: SacramentAgenda) {
    setData((prev) => ({
      ...prev,
      agendas: prev.agendas.map((a) => (a.id === updated.id ? updated : a)),
    }));
    if (isSupabaseConfigured && currentUser) {
      void upsertAgendaDb(currentUser.unitId, updated);
    }
  }

  function handleDeleteAgenda(id: string) {
    setData((prev) => {
      const remaining = prev.agendas.filter((a) => a.id !== id);
      if (selectedAgendaId === id) {
        const sorted = [...remaining].sort((a, b) => a.date.localeCompare(b.date));
        setSelectedAgendaId(sorted[0]?.id || '');
      }
      return {
        ...prev,
        agendas: remaining,
        business: prev.business.filter((b) => b.agendaId !== id),
      };
    });
    if (isSupabaseConfigured) {
      void deleteAgendaDb(id);
    }
  }

  function handleAddBusiness(item: BranchBusinessItem) {
    setData((prev) => ({ ...prev, business: [...prev.business, item] }));
    if (isSupabaseConfigured && currentUser) {
      void upsertBusinessDb(currentUser.unitId, item);
    }
  }

  function handleUpdateBusiness(item: BranchBusinessItem) {
    setData((prev) => ({
      ...prev,
      business: prev.business.map((b) => (b.id === item.id ? item : b)),
    }));
    if (isSupabaseConfigured && currentUser) {
      void upsertBusinessDb(currentUser.unitId, item);
    }
  }

  function handleDeleteBusiness(id: string) {
    setData((prev) => ({
      ...prev,
      business: prev.business.filter((b) => b.id !== id),
    }));
    if (isSupabaseConfigured) {
      void deleteBusinessDb(id);
    }
  }

  function handleUpdateMembers(members: Member[]) {
    const prevList = data.members;
    setData((prev) => ({ ...prev, members }));
    if (isSupabaseConfigured && currentUser) {
      void syncTableCollectionDb('members', currentUser.unitId, prevList, members);
    }
  }

  function handleUpdateHymns(hymns: Hymn[]) {
    const prevList = data.hymns;
    setData((prev) => ({ ...prev, hymns }));
    if (isSupabaseConfigured && currentUser) {
      void syncTableCollectionDb('hymns', currentUser.unitId, prevList, hymns);
    }
  }

  function handleUpdateTopics(topics: Topic[]) {
    const prevList = data.topics;
    setData((prev) => ({ ...prev, topics }));
    if (isSupabaseConfigured && currentUser) {
      void syncTableCollectionDb('topics', currentUser.unitId, prevList, topics);
    }
  }

  function handleUpdateSettings(settings: BranchSettings) {
    setData((prev) => ({ ...prev, settings }));
  }

  function handleUpdateUsers(users: UserAccount[]) {
    const prevUsers = data.users;
    setData((prev) => ({ ...prev, users }));
    if (isSupabaseConfigured) {
      const nextIds = new Set(users.map((u) => u.id));
      prevUsers.forEach((u) => {
        if (!nextIds.has(u.id)) {
          void deleteProfileDb(u.id);
        }
      });
      users.forEach((u) => {
        const old = prevUsers.find((p) => p.id === u.id);
        if (old && (old.status !== u.status || old.role !== u.role)) {
          void updateProfileDb(u.id, { status: u.status, role: u.role });
        }
      });
    }
  }

  function handleUpdateUnits(units: Unit[], syncedUnit?: Unit) {
    const prevUnits = data.units;
    setData((prev) => ({
      ...prev,
      units,
      settings: syncedUnit
        ? {
            unitName: syncedUnit.name,
            stakeName: syncedUnit.stakeName,
            meetingTime: syncedUnit.meetingTime,
            meetingLocation: syncedUnit.meetingLocation,
            senderName: syncedUnit.senderName,
            defaultCountryCode: syncedUnit.defaultCountryCode,
          }
        : prev.settings,
    }));
    if (isSupabaseConfigured) {
      units.forEach((u) => {
        const old = prevUnits.find((p) => p.id === u.id);
        if (!old || JSON.stringify(old) !== JSON.stringify(u)) {
          void upsertUnitDb(u);
        }
      });
    }
  }

  async function handleLoginSuccess(user: UserAccount) {
    setData((prev) => ({
      ...prev,
      users: prev.users.some((u) => u.id === user.id)
        ? prev.users.map((u) => (u.id === user.id ? user : u))
        : [user, ...prev.users],
    }));
    setCurrentUserId(user.id);
    if (isSupabaseConfigured) {
      await hydrateFromSupabase(user, data.units);
    } else {
      try {
        window.localStorage.setItem(SESSION_KEY, user.id);
      } catch {
        // ignore storage errors
      }
      const userUnit = data.units.find((u) => u.id === user.unitId);
      if (userUnit) {
        setData((prev) => ({
          ...prev,
          settings: {
            unitName: userUnit.name,
            stakeName: userUnit.stakeName,
            meetingTime: userUnit.meetingTime,
            meetingLocation: userUnit.meetingLocation,
            senderName: userUnit.senderName,
            defaultCountryCode: userUnit.defaultCountryCode,
          },
        }));
      }
    }
    setActiveTab('agenda');
  }

  function handleRegisterUser(newUser: UserAccount) {
    setData((prev) => ({
      ...prev,
      users: [...prev.users, newUser],
    }));
  }

  function handleLogout() {
    setCurrentUserId(null);
    if (isSupabaseConfigured) {
      void signOutDb();
    } else {
      try {
        window.localStorage.removeItem(SESSION_KEY);
      } catch {
        // ignore storage errors
      }
    }
  }

  function handleRestoreBackup(restored: AppData) {
    setData(restored);
    const sorted = [...restored.agendas].sort((a, b) => a.date.localeCompare(b.date));
    setSelectedAgendaId(sorted[0]?.id || '');
  }

  function handleResetSeed() {
    setData(SEED_DATA);
    setSelectedAgendaId(SEED_DATA.agendas[1]?.id || SEED_DATA.agendas[0]?.id || '');
  }

  function openWhatsAppModal(payload: {
    title: string;
    recipientName: string;
    phone: string;
    message: string;
  }) {
    setWaModal({ open: true, ...payload });
  }

  const currentUser = currentUserId
    ? data.users.find((u) => u.id === currentUserId && u.status === 'aprobado') || null
    : null;

  if (booting) {
    return (
      <div className="min-h-[100dvh] grid place-items-center bg-[#F5F6F7] text-[#5C6670]">
        <div className="flex flex-col items-center gap-3">
          <svg
            viewBox="0 0 80 120"
            className="w-16 h-24"
            aria-label="Cargando"
            role="img"
          >
            <defs>
              <clipPath id="moroni-clip">
                {/* Trompeta */}
                <path d="M44 20 L74 10 L75 15 L45 24 Z" />
                {/* Cabeza */}
                <circle cx="38" cy="21" r="6.5" />
                {/* Torso y túnica */}
                <path d="M32 28 C30 38, 28 56, 26 78 L50 78 C48 56, 46 38, 44 28 Z" />
                {/* Brazo sosteniendo trompeta */}
                <path d="M42 30 L52 22 L49 19 L39 27 Z" />
                {/* Esfera / punta del templo */}
                <circle cx="38" cy="85" r="7" />
                {/* Base de la aguja */}
                <path d="M30 93 L46 93 L50 112 L26 112 Z" />
              </clipPath>
            </defs>
            {/* Silueta base */}
            <rect
              x="0"
              y="0"
              width="80"
              height="120"
              fill="#D9DEE3"
              clipPath="url(#moroni-clip)"
            />
            {/* Relleno dorado animado */}
            <rect
              x="0"
              y="0"
              width="80"
              height="120"
              fill="#C89D3C"
              clipPath="url(#moroni-clip)"
              className="moroni-fill"
            />
          </svg>
        </div>
      </div>
    );
  }

  if (!currentUser || recoveryMode) {
    return (
      <AuthView
        units={data.units}
        users={data.users}
        schemaError={schemaError}
        recoveryMode={recoveryMode}
        onRecoveryComplete={() => {
          setRecoveryMode(false);
          if (typeof window !== 'undefined' && window.location.hash.includes('type=recovery')) {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
          }
        }}
        onLoginSuccess={handleLoginSuccess}
        onRegisterUser={handleRegisterUser}
      />
    );
  }

  const currentUnit = data.units.find((u) => u.id === currentUser.unitId);
  const pendingUsersCount =
    currentUser.role === 'admin'
      ? data.users.filter((u) => u.status === 'pendiente').length
      : 0;

  return (
    <Layout
      activeTab={activeTab}
      onChangeTab={setActiveTab}
      onNewAgenda={handleNewAgenda}
      currentUser={currentUser}
      unitName={currentUnit?.name || data.settings.unitName}
      pendingUsersCount={pendingUsersCount}
      onLogout={handleLogout}
    >
      {activeTab === 'agenda' && (
        <AgendaView
          agendas={data.agendas}
          selectedAgendaId={selectedAgendaId}
          onSelectAgenda={setSelectedAgendaId}
          onUpdateAgenda={handleUpdateAgenda}
          onDeleteAgenda={handleDeleteAgenda}
          onNewAgenda={handleNewAgenda}
          onOpenSacrament={() => setActiveTab('sacrament')}
          onOpenBusiness={() => setActiveTab('business')}
          onOpenWhatsApp={openWhatsAppModal}
          members={data.members}
          onUpdateMembers={handleUpdateMembers}
          hymns={data.hymns}
          topics={data.topics}
          business={data.business}
          settings={data.settings}
        />
      )}

      {activeTab === 'sacrament' && (
        <SacramentView
          agendas={data.agendas}
          selectedAgendaId={selectedAgendaId}
          onSelectAgenda={setSelectedAgendaId}
          onUpdateAgenda={handleUpdateAgenda}
          members={data.members}
          settings={data.settings}
          onOpenWhatsApp={openWhatsAppModal}
        />
      )}

      {activeTab === 'business' && (
        <BusinessView
          business={data.business}
          agendas={data.agendas}
          members={data.members}
          selectedAgendaId={selectedAgendaId}
          onAddBusiness={handleAddBusiness}
          onUpdateBusiness={handleUpdateBusiness}
          onDeleteBusiness={handleDeleteBusiness}
        />
      )}

      {activeTab === 'messages' && (
        <MessagesView
          agendas={data.agendas}
          selectedAgendaId={selectedAgendaId}
          onSelectAgenda={setSelectedAgendaId}
          members={data.members}
          hymns={data.hymns}
          settings={data.settings}
        />
      )}

      {activeTab === 'reports' && <ReportView data={data} />}

      {activeTab === 'database' && (
        <DatabaseView
          data={data}
          agendas={data.agendas}
          onUpdateMembers={handleUpdateMembers}
          onUpdateHymns={handleUpdateHymns}
          onUpdateTopics={handleUpdateTopics}
          onUpdateSettings={handleUpdateSettings}
          onRestoreBackup={handleRestoreBackup}
          onResetSeed={handleResetSeed}
        />
      )}

      {activeTab === 'admin' && currentUser.role === 'admin' && (
        <AdminView
          currentUser={currentUser}
          units={data.units}
          users={data.users}
          onUpdateUsers={handleUpdateUsers}
          onUpdateUnits={handleUpdateUnits}
        />
      )}

      <WhatsAppModal
        open={waModal.open}
        onClose={() => setWaModal((prev) => ({ ...prev, open: false }))}
        title={waModal.title}
        recipientName={waModal.recipientName}
        phone={waModal.phone}
        initialMessage={waModal.message}
        defaultCountryCode={data.settings.defaultCountryCode}
      />
    </Layout>
  );
}
