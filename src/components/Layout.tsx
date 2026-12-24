import React from 'react';
import {
  CalendarDays,
  HandHeart,
  ClipboardList,
  MessageCircle,
  Database,
  BarChart3,
  ShieldCheck,
  Plus,
  LogOut,
} from 'lucide-react';
import type { NavTab, UserAccount } from '../types.ts';

interface LayoutProps {
  activeTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
  onNewAgenda: () => void;
  currentUser: UserAccount;
  unitName?: string;
  pendingUsersCount?: number;
  onLogout: () => void;
  children: React.ReactNode;
}

const BASE_NAV_ITEMS: { id: NavTab; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'agenda', label: 'Agenda', shortLabel: 'Agenda', icon: CalendarDays },
  { id: 'sacrament', label: 'Santa Cena', shortLabel: 'Santa Cena', icon: HandHeart },
  { id: 'business', label: 'Asuntos', shortLabel: 'Asuntos', icon: ClipboardList },
  { id: 'messages', label: 'Mensajes', shortLabel: 'Mensajes', icon: MessageCircle },
  { id: 'reports', label: 'Informe', shortLabel: 'Informe', icon: BarChart3 },
  { id: 'database', label: 'Datos', shortLabel: 'Datos', icon: Database },
];

export function Layout({
  activeTab,
  onChangeTab,
  onNewAgenda,
  currentUser,
  unitName,
  pendingUsersCount = 0,
  onLogout,
  children,
}: LayoutProps) {
  const isAdmin = currentUser.role === 'admin';
  const navItems = isAdmin
    ? [
        ...BASE_NAV_ITEMS,
        { id: 'admin' as NavTab, label: 'Admin', shortLabel: 'Admin', icon: ShieldCheck },
      ]
    : BASE_NAV_ITEMS;

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F6F7] text-[#1B2126]">
      {/* Desktop Top Bar */}
      <header className="hidden md:block sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E2E5E9]">
        <div className="max-w-7xl mx-auto h-16 px-6 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => onChangeTab('agenda')}
            className="text-left shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#006184] rounded"
          >
            <div className="font-serif text-xl font-semibold tracking-tight text-[#006184] whitespace-nowrap leading-tight">
              Agenda Sacramental
            </div>
            {unitName && (
              <div className="text-[11px] font-medium text-[#5C6670] leading-none mt-0.5">
                {unitName}
              </div>
            )}
          </button>

          <nav className="flex items-center gap-6" aria-label="Navegación principal">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeTab(item.id)}
                  className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center gap-1.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#006184] ${
                    active
                      ? 'text-[#006184]'
                      : 'text-[#5C6670] hover:text-[#1B2126]'
                  }`}
                >
                  {item.label}
                  {item.id === 'admin' && pendingUsersCount > 0 && (
                    <span className="px-1.5 py-0.5 text-[10px] leading-none font-bold rounded-full bg-[#9B3A3A] text-white tabular-nums">
                      {pendingUsersCount}
                    </span>
                  )}
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-[17px] h-[2px] bg-[#006184]" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onNewAgenda}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#006184] hover:bg-[#004A66] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#006184]"
            >
              <Plus className="w-4 h-4" />
              Nueva agenda
            </button>
            <button
              type="button"
              onClick={onLogout}
              title={`Cerrar sesión (${currentUser.fullName})`}
              aria-label="Cerrar sesión"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[#5C6670] hover:text-[#9B3A3A] hover:bg-[#F2F4F6] rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden lg:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Compact Top App Bar (54px) */}
      <header className="md:hidden sticky top-0 z-30 min-h-[54px] bg-white/95 backdrop-blur-md border-b border-[#E2E5E9] px-3.5 py-1.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onChangeTab('agenda')}
          className="text-left min-w-0"
        >
          <div className="font-serif text-[17px] font-semibold tracking-tight text-[#006184] whitespace-nowrap truncate leading-tight">
            Agenda Sacramental
          </div>
          {unitName && (
            <div className="text-[11px] font-medium text-[#5C6670] truncate leading-tight">
              {unitName}
            </div>
          )}
        </button>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onNewAgenda}
            className="inline-flex items-center gap-1 min-h-[38px] px-3 text-xs font-semibold text-white bg-[#006184] active:bg-[#004A66] rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Nueva
          </button>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Cerrar sesión"
            title="Salir"
            className="min-w-[38px] min-h-[38px] flex items-center justify-center text-[#5C6670] active:text-[#9B3A3A] bg-[#F2F4F6] rounded-lg shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-6 pt-4 md:pt-7 pb-[84px] md:pb-12">
        {children}
      </main>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        aria-label="Navegación móvil"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2E5E9] pb-safe"
      >
        <div className={`grid ${isAdmin ? 'grid-cols-6' : 'grid-cols-5'} h-[60px] items-center`}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                className={`relative flex flex-col items-center justify-center min-h-[48px] gap-1 transition-colors ${
                  active ? 'text-[#006184]' : 'text-[#5C6670]'
                }`}
              >
                <span className="relative">
                  <Icon className="w-[20px] h-[20px]" />
                  {item.id === 'admin' && pendingUsersCount > 0 && (
                    <span className="absolute -top-1 -right-2 min-w-[15px] h-[15px] px-1 text-[9px] leading-[15px] font-bold rounded-full bg-[#9B3A3A] text-white text-center tabular-nums">
                      {pendingUsersCount}
                    </span>
                  )}
                </span>
                <span className={`text-[10px] leading-none tracking-tight whitespace-nowrap ${active ? 'font-semibold' : 'font-medium'}`}>
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
