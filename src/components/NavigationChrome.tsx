import React from 'react';
import {
  Building2,
  ClipboardList,
  FileBarChart2,
  LogOut,
  Moon,
  Plus,
  Radio,
  Sun,
} from 'lucide-react';

export type ActiveTab = 'incidentes' | 'sectores' | 'equipos' | 'reportes';

interface NavigationChromeProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenRegister: () => void;
  darkMode: boolean;
  onToggleTheme: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: { id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'incidentes', label: 'Incidentes', icon: ClipboardList },
  { id: 'sectores', label: 'Sectores', icon: Building2 },
  { id: 'equipos', label: 'Equipos', icon: Radio },
  { id: 'reportes', label: 'Reportes', icon: FileBarChart2 },
];

export const TopHeader: React.FC<NavigationChromeProps> = ({
  activeTab,
  onSelectTab,
  onOpenRegister,
  darkMode,
  onToggleTheme,
  onSignOut,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 no-print">
      {/* Desktop 3-Zone Top Bar Contract */}
      <div className="hidden md:flex max-w-7xl mx-auto px-6 h-16 items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onSelectTab('incidentes')}
          className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          Centro Cívico
        </button>

        <nav className="flex items-center gap-6" aria-label="Navegación principal">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  isActive
                    ? 'border-rose-600 text-slate-900 dark:text-white font-semibold'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onOpenRegister}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar Alarma</span>
          </button>
        </div>
      </div>

      {/* Mobile Compact App Bar (56px) */}
      <div className="flex md:hidden px-4 h-14 items-center justify-between gap-4">
        <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white truncate">
          Centro Cívico
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Cambiar tema"
          >
            {darkMode ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Cerrar sesión"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </div>
    </header>
  );
};

interface BottomNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenRegister: () => void;
}

export const MobileBottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  onOpenRegister,
}) => {
  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center px-1 no-print"
      aria-label="Navegación portátil"
    >
      {NAV_ITEMS.slice(0, 2).map((item) => {
        const Icon = item.icon;
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectTab(item.id)}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium whitespace-nowrap ${
              active ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Icon className="w-5 h-5" />
            <span>{item.label}</span>
          </button>
        );
      })}

      <div className="flex items-center justify-center">
        <button
          type="button"
          onClick={onOpenRegister}
          className="min-h-[48px] min-w-[48px] px-3 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white flex items-center justify-center transition-transform shadow-sm"
          aria-label="Registrar Alarma"
        >
          <Plus className="w-6 h-6" />
        </button>
      </div>

      {NAV_ITEMS.slice(2).map((item) => {
        const Icon = item.icon;
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectTab(item.id)}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium whitespace-nowrap ${
              active ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Icon className="w-5 h-5" />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
