import { CalendarDays, Camera, Home, Settings } from 'lucide-react';

export type ActiveTab = 'today' | 'calendar' | 'settings';

interface BottomNavProps {
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  onOpenScanner: () => void;
}

export function BottomNav({
  activeTab,
  onChangeTab,
  onOpenScanner,
}: BottomNavProps) {
  return (
    <nav
      aria-label="Hlavná navigácia"
      className="fixed bottom-0 inset-x-0 z-30 bg-white/85 dark:bg-[#13161C]/88 backdrop-blur-xl border-t border-slate-200/80 dark:border-slate-800/80 safe-bottom"
    >
      <div className="max-w-lg mx-auto px-4 pt-2 pb-1 flex items-center justify-around">
        <button
          type="button"
          onClick={() => onChangeTab('today')}
          className={`flex flex-col items-center gap-1 py-1 px-4 rounded-2xl transition active:scale-95 ${
            activeTab === 'today'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-slate-400 dark:text-slate-500'
          }`}
        >
          <Home className="w-5 h-5" strokeWidth={activeTab === 'today' ? 2.4 : 1.9} />
          <span className="text-[11px] font-semibold">Dnes</span>
        </button>

        {/* Center primary AI Camera Scanner Button */}
        <button
          type="button"
          onClick={onOpenScanner}
          aria-label="Nasnímať jedlo"
          className="-mt-7 flex flex-col items-center group active:scale-95 transition"
        >
          <div className="w-15 h-15 rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-lg shadow-emerald-600/35 flex items-center justify-center ring-4 ring-[#F5F6F8] dark:ring-[#0D0F14] group-hover:from-emerald-400 group-hover:to-emerald-600 transition">
            <Camera className="w-7 h-7" strokeWidth={2.2} />
          </div>
          <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mt-1">
            Skenovať
          </span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('calendar')}
          className={`flex flex-col items-center gap-1 py-1 px-4 rounded-2xl transition active:scale-95 ${
            activeTab === 'calendar'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-slate-400 dark:text-slate-500'
          }`}
        >
          <CalendarDays
            className="w-5 h-5"
            strokeWidth={activeTab === 'calendar' ? 2.4 : 1.9}
          />
          <span className="text-[11px] font-semibold">Kalendár</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('settings')}
          className={`flex flex-col items-center gap-1 py-1 px-3 rounded-2xl transition active:scale-95 ${
            activeTab === 'settings'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-slate-400 dark:text-slate-500'
          }`}
        >
          <Settings
            className="w-5 h-5"
            strokeWidth={activeTab === 'settings' ? 2.4 : 1.9}
          />
          <span className="text-[11px] font-semibold">Nastavenia</span>
        </button>
      </div>
    </nav>
  );
}
