import { useState } from 'react';
import { Cloud, LogIn, Sparkles } from 'lucide-react';
import { useAppState } from './hooks/useAppState';
import type { Meal, MealCategory } from './types/nutrition';
import { MEAL_CATEGORIES } from './types/nutrition';
import { formatSlovakDateHeading, getTodayKey } from './utils/date';
import { WeekStrip } from './components/WeekStrip';
import { CalorieRingCard } from './components/CalorieRingCard';
import { MealSection } from './components/MealSection';
import { BottomNav, type ActiveTab } from './components/BottomNav';
import { ScanModal } from './components/ScanModal';
import { MealDetailModal } from './components/MealDetailModal';
import { CalendarView } from './components/CalendarView';
import { SettingsView } from './components/SettingsView';
import { AuthModal } from './components/AuthModal';
import { InstallBanner, isRunningStandalone } from './components/InstallBanner';

export function App() {
  const {
    meals,
    settings,
    selectedDate,
    setSelectedDate,
    dailyTotalsMap,
    mealsForSelectedDate,
    todayTotals,
    cloudUser,
    syncState,
    syncError,
    toast,
    showToast,
    getAccessToken,
    addMeal,
    updateMeal,
    deleteMeal,
    updateSettings,
    handleSignIn,
    handleSignUp,
    handleResendConfirmation,
    handleSignOut,
    forceSync,
    importBackupMeals,
  } = useAppState();

  const [activeTab, setActiveTab] = useState<ActiveTab>('today');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerCategory, setScannerCategory] = useState<MealCategory | undefined>(
    undefined
  );
  const [selectedMeal, setSelectedMeal] = useState<Meal | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const heading = formatSlovakDateHeading(selectedDate);
  const isToday = selectedDate === getTodayKey();
  const showInstallBanner =
    !isRunningStandalone() && !settings.installPromptDismissed;

  const openScanner = (category?: MealCategory) => {
    setScannerCategory(category);
    setScannerOpen(true);
  };

  return (
    <div className="min-h-dvh bg-[#F5F6F8] dark:bg-[#0D0F14] text-slate-900 dark:text-slate-100">
      {/* Sticky iOS Translucent Top Header */}
      <header className="sticky top-0 z-20 bg-[#F5F6F8]/85 dark:bg-[#0D0F14]/85 backdrop-blur-xl border-b border-slate-200/50 dark:border-slate-800/60 safe-top">
        <div className="max-w-lg mx-auto px-4 pb-3 pt-1 flex items-center justify-between gap-3">
          <div className="min-w-0">
            {activeTab === 'today' ? (
              <>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
                    {heading.primary}
                  </h1>
                  {!isToday && (
                    <button
                      type="button"
                      onClick={() => setSelectedDate(getTodayKey())}
                      className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 active:scale-95 transition"
                    >
                      Späť na dnes
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {heading.secondary}
                </p>
              </>
            ) : activeTab === 'calendar' ? (
              <>
                <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
                  Kalendár stravy
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Prehľad kalórií a jedál podľa dní
                </p>
              </>
            ) : (
              <>
                <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
                  Nastavenia
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Denné ciele, účet a vzhľad aplikácie
                </p>
              </>
            )}
          </div>

          {/* Right Auth / Cloud Sync Button */}
          {cloudUser ? (
            <button
              type="button"
              onClick={() => forceSync()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-[#171A21] border border-slate-200/80 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-2xs active:scale-95 transition shrink-0"
            >
              <Cloud className="w-3.5 h-3.5 text-emerald-500" />
              <span>{syncState === 'syncing' ? 'Sync…' : 'Synchronizované'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-xs shadow-emerald-600/20 active:scale-95 transition shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Prihlásiť sa</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-lg mx-auto px-4 pt-3 pb-nav space-y-4">
        {activeTab === 'today' && (
          <>
            {showInstallBanner && (
              <InstallBanner
                onDismiss={() => updateSettings({ installPromptDismissed: true })}
              />
            )}

            <WeekStrip
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              dailyTotalsMap={dailyTotalsMap}
              dailyCalorieGoal={settings.dailyCalorieGoal}
            />

            <CalorieRingCard
              totals={todayTotals}
              settings={settings}
              onEditGoal={() => setActiveTab('settings')}
            />

            {/* Quick AI Scan CTA when day is empty */}
            {mealsForSelectedDate.length === 0 && (
              <button
                type="button"
                onClick={() => openScanner()}
                className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm shadow-emerald-600/25 active:scale-[0.99] transition"
              >
                <Sparkles className="w-4 h-4" />
                Odfotiť prvé jedlo dňa pomocou AI
              </button>
            )}

            {/* Primary Meal Categories (Raňajky, Obed, Večera, Desiata / Iné – unlimited meals each) */}
            <div className="space-y-3">
              {MEAL_CATEGORIES.map((cat) => (
                <MealSection
                  key={cat.id}
                  category={cat.id}
                  meals={mealsForSelectedDate.filter((m) => m.category === cat.id)}
                  onAddMeal={(c) => openScanner(c)}
                  onSelectMeal={(meal) => setSelectedMeal(meal)}
                />
              ))}
            </div>
          </>
        )}

        {activeTab === 'calendar' && (
          <CalendarView
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            onOpenDateInToday={(dateKey) => {
              setSelectedDate(dateKey);
              setActiveTab('today');
            }}
            onAddMealForDate={(dateKey) => {
              setSelectedDate(dateKey);
              openScanner();
            }}
            meals={meals}
            dailyTotalsMap={dailyTotalsMap}
            settings={settings}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            meals={meals}
            cloudUser={cloudUser}
            syncState={syncState}
            syncError={syncError}
            onUpdateSettings={updateSettings}
            onOpenAuth={() => setAuthModalOpen(true)}
            onSignOut={handleSignOut}
            onForceSync={forceSync}
            onImportMeals={importBackupMeals}
            onShowToast={showToast}
          />
        )}
      </main>

      {/* Bottom Tab Navigation with Center AI Scan Button */}
      <BottomNav
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        onOpenScanner={() => openScanner()}
      />

      {/* AI Food Scanner Modal */}
      <ScanModal
        isOpen={scannerOpen}
        defaultDate={selectedDate}
        defaultCategory={scannerCategory}
        getAccessToken={getAccessToken}
        onClose={() => setScannerOpen(false)}
        onSaveMeal={addMeal}
      />

      {/* Meal Detail & Edit Modal */}
      <MealDetailModal
        meal={selectedMeal}
        onClose={() => setSelectedMeal(null)}
        onUpdate={updateMeal}
        onDuplicate={addMeal}
        onDelete={deleteMeal}
      />

      {/* Supabase Cloud Auth Modal */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSignIn={handleSignIn}
        onSignUp={handleSignUp}
        onResendConfirmation={handleResendConfirmation}
      />

      {/* Floating iOS Toast */}
      {toast && (
        <div className="fixed top-20 inset-x-0 z-50 flex justify-center px-4 pointer-events-none">
          <div className="px-4 py-2.5 rounded-2xl bg-slate-900/92 dark:bg-white/95 text-white dark:text-slate-900 text-xs font-semibold shadow-lg backdrop-blur-md animate-sheet-up">
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
