import { useRef, useState } from 'react';
import {
  Calculator,
  Check,
  Cloud,
  Download,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  RefreshCw,
  Share,
  Smartphone,
  Sun,
  Target,
  Upload,
  User,
} from 'lucide-react';
import type {
  CloudUser,
  Meal,
  SyncState,
  ThemeMode,
  UserSettings,
} from '../types/nutrition';
import {
  calculateMacroGoalsFromCalories,
  calculateRecommendedCalories,
  formatKcal,
  type BmrInput,
} from '../utils/nutrition';

interface SettingsViewProps {
  settings: UserSettings;
  meals: Meal[];
  cloudUser: CloudUser | null;
  syncState: SyncState;
  syncError: string | null;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onForceSync: () => void;
  onImportMeals: (meals: Meal[]) => Promise<void>;
  onShowToast: (msg: string) => void;
}

export function SettingsView({
  settings,
  meals,
  cloudUser,
  syncState,
  syncError,
  onUpdateSettings,
  onOpenAuth,
  onSignOut,
  onForceSync,
  onImportMeals,
  onShowToast,
}: SettingsViewProps) {
  const [showCalculator, setShowCalculator] = useState(false);
  const [bmr, setBmr] = useState<BmrInput>({
    gender: 'male',
    age: 28,
    heightCm: 178,
    weightKg: 78,
    activity: 'moderate',
    goal: 'maintain',
  });

  const importInputRef = useRef<HTMLInputElement>(null);

  const recommendedKcal = calculateRecommendedCalories(bmr);

  const handleCalorieChange = (newCalories: number) => {
    const safe = Math.max(1000, Math.min(6000, Math.round(newCalories)));
    const macros = calculateMacroGoalsFromCalories(safe, 'balanced');
    onUpdateSettings({
      dailyCalorieGoal: safe,
      ...macros,
    });
  };

  const applyMacroPreset = (preset: 'balanced' | 'high-protein' | 'low-carb') => {
    const macros = calculateMacroGoalsFromCalories(settings.dailyCalorieGoal, preset);
    onUpdateSettings(macros);
    onShowToast('Ciele makronutrientov boli prepočítané');
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'Kalorik',
      meals,
      goals: {
        dailyCalorieGoal: settings.dailyCalorieGoal,
        proteinGoalG: settings.proteinGoalG,
        carbsGoalG: settings.carbsGoalG,
        fatGoalG: settings.fatGoalG,
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kalorik-zaloha-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast('Záloha stiahnutá');
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const imported: Meal[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed.meals)
          ? parsed.meals
          : [];
      if (imported.length === 0) {
        onShowToast('Súbor neobsahuje žiadne jedlá');
        return;
      }
      await onImportMeals(imported);
    } catch {
      onShowToast('Neplatný súbor zálohy');
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. User Account Card */}
      <section className="bg-white dark:bg-[#171A21] rounded-3xl p-4 shadow-xs border border-slate-200/70 dark:border-slate-800/80 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              {cloudUser ? <Cloud className="w-5 h-5" /> : <User className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-base text-slate-900 dark:text-white leading-tight truncate">
                {cloudUser
                  ? [cloudUser.firstName, cloudUser.lastName].filter(Boolean).join(' ') ||
                    cloudUser.email
                  : 'Tvoj účet'}
              </h2>
              <p className="text-xs text-slate-500 truncate">
                {cloudUser
                  ? cloudUser.firstName || cloudUser.lastName
                    ? cloudUser.email
                    : syncState === 'synced'
                      ? 'Jedálniček je zosynchronizovaný'
                      : syncState === 'syncing'
                        ? 'Synchronizujem dáta…'
                        : 'Prihlásený účet'
                  : 'Prihlás sa pre zálohu a synchronizáciu dát'}
              </p>
            </div>
          </div>

          {cloudUser && (
            <button
              type="button"
              onClick={onForceSync}
              aria-label="Synchronizovať teraz"
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 active:scale-95 transition shrink-0"
            >
              <RefreshCw
                className={`w-4 h-4 ${syncState === 'syncing' ? 'animate-spin' : ''}`}
              />
            </button>
          )}
        </div>

        {syncError && (
          <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-xs text-rose-600 dark:text-rose-300">
            {syncError}
          </div>
        )}

        {cloudUser ? (
          <button
            type="button"
            onClick={onSignOut}
            className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-center gap-1.5 active:scale-95 transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            Odhlásiť sa
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm shadow-emerald-600/20 active:scale-[0.98] transition"
          >
            <LogIn className="w-4 h-4" />
            Prihlásiť sa / Vytvoriť účet
          </button>
        )}
      </section>

      {/* 2. Daily Calorie & Macro Goal */}
      <section className="bg-white dark:bg-[#171A21] rounded-3xl p-4 shadow-xs border border-slate-200/70 dark:border-slate-800/80 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base text-slate-900 dark:text-white">
                Denný cieľ kalórií
              </h2>
              <p className="text-xs text-slate-500">
                Nastav si svoj požadovaný denný príjem
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowCalculator((s) => !s)}
            className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 active:scale-95 transition"
          >
            <Calculator className="w-3.5 h-3.5" />
            Kalkulačka
          </button>
        </div>

        {/* Calorie Slider + Exact Input */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Cieľ na deň</span>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                inputMode="numeric"
                step={50}
                min={1000}
                max={6000}
                value={settings.dailyCalorieGoal}
                onChange={(e) => {
                  const v = parseInt(e.target.value, 10);
                  if (!Number.isNaN(v)) onUpdateSettings({ dailyCalorieGoal: v });
                }}
                onBlur={() => handleCalorieChange(settings.dailyCalorieGoal)}
                className="w-24 text-right px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-bold text-base tabular-nums text-slate-900 dark:text-white"
              />
              <span className="text-xs font-semibold text-slate-400">kcal</span>
            </div>
          </div>

          <input
            type="range"
            min={1200}
            max={4000}
            step={50}
            value={Math.min(4000, Math.max(1200, settings.dailyCalorieGoal))}
            onChange={(e) => handleCalorieChange(Number(e.target.value))}
            className="w-full accent-emerald-600 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-slate-400 tabular-nums">
            <span>1 200 kcal</span>
            <span>2 500 kcal</span>
            <span>4 000 kcal</span>
          </div>
        </div>

        {/* Optional BMR/TDEE Calculator */}
        {showCalculator && (
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-3.5 space-y-3 border border-slate-200/70 dark:border-slate-700/70">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
              Výpočet odporúčaného príjmu (Mifflin-St Jeor)
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setBmr({ ...bmr, gender: 'male' })}
                className={`py-2 rounded-xl text-xs font-semibold border ${
                  bmr.gender === 'male'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                }`}
              >
                Muž
              </button>
              <button
                type="button"
                onClick={() => setBmr({ ...bmr, gender: 'female' })}
                className={`py-2 rounded-xl text-xs font-semibold border ${
                  bmr.gender === 'female'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                }`}
              >
                Žena
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <label className="block">
                <span className="text-[10px] text-slate-400 block mb-1">Vek</span>
                <input
                  type="number"
                  value={bmr.age}
                  onChange={(e) => setBmr({ ...bmr, age: Number(e.target.value) || 25 })}
                  className="w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-[10px] text-slate-400 block mb-1">Výška (cm)</span>
                <input
                  type="number"
                  value={bmr.heightCm}
                  onChange={(e) =>
                    setBmr({ ...bmr, heightCm: Number(e.target.value) || 175 })
                  }
                  className="w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-[10px] text-slate-400 block mb-1">Váha (kg)</span>
                <input
                  type="number"
                  value={bmr.weightKg}
                  onChange={(e) =>
                    setBmr({ ...bmr, weightKg: Number(e.target.value) || 75 })
                  }
                  className="w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm tabular-nums"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[10px] text-slate-400 block mb-1">Aktivita</span>
                <select
                  value={bmr.activity}
                  onChange={(e) =>
                    setBmr({ ...bmr, activity: e.target.value as BmrInput['activity'] })
                  }
                  className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium"
                >
                  <option value="sedentary">Sedavé zamestnanie</option>
                  <option value="light">Ľahký pohyb (1-3×/týž.)</option>
                  <option value="moderate">Stredná aktivita (3-5×)</option>
                  <option value="active">Vysoká aktivita (6-7×)</option>
                </select>
              </label>
              <label className="block">
                <span className="text-[10px] text-slate-400 block mb-1">Cieľ</span>
                <select
                  value={bmr.goal}
                  onChange={(e) =>
                    setBmr({ ...bmr, goal: e.target.value as BmrInput['goal'] })
                  }
                  className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium"
                >
                  <option value="lose">Chudnutie (-400 kcal)</option>
                  <option value="maintain">Udržiavanie váhy</option>
                  <option value="gain">Naberanie (+300 kcal)</option>
                </select>
              </label>
            </div>

            <button
              type="button"
              onClick={() => {
                handleCalorieChange(recommendedKcal);
                setShowCalculator(false);
                onShowToast(`Denný cieľ nastavený na ${formatKcal(recommendedKcal)} kcal`);
              }}
              className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition"
            >
              <Check className="w-4 h-4" />
              Použiť odporúčaných {formatKcal(recommendedKcal)} kcal / deň
            </button>
          </div>
        )}

        {/* Macro Goals */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500">
              Ciele makronutrientov
            </span>
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'balanced', label: 'Vyvážený' },
                  { id: 'high-protein', label: 'Bielkoviny+' },
                  { id: 'low-carb', label: 'Low-carb' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyMacroPreset(p.id)}
                  className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 active:scale-95 transition"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="block">
              <span className="text-[11px] font-medium text-blue-500 block mb-1">
                Bielkoviny (g)
              </span>
              <input
                type="number"
                inputMode="numeric"
                value={settings.proteinGoalG}
                onChange={(e) =>
                  onUpdateSettings({ proteinGoalG: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-semibold tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-medium text-amber-500 block mb-1">
                Sacharidy (g)
              </span>
              <input
                type="number"
                inputMode="numeric"
                value={settings.carbsGoalG}
                onChange={(e) =>
                  onUpdateSettings({ carbsGoalG: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-semibold tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-medium text-rose-500 block mb-1">
                Tuky (g)
              </span>
              <input
                type="number"
                inputMode="numeric"
                value={settings.fatGoalG}
                onChange={(e) =>
                  onUpdateSettings({ fatGoalG: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-semibold tabular-nums"
              />
            </label>
          </div>
        </div>
      </section>

      {/* 3. Appearance & Backup */}
      <section className="bg-white dark:bg-[#171A21] rounded-3xl p-4 shadow-xs border border-slate-200/70 dark:border-slate-800/80 space-y-4">
        <div>
          <span className="text-xs font-semibold text-slate-500 block mb-2">
            Vzhľad aplikácie
          </span>
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
            {(
              [
                { id: 'system', label: 'Systém', icon: Monitor },
                { id: 'light', label: 'Svetlý', icon: Sun },
                { id: 'dark', label: 'Tmavý', icon: Moon },
              ] as { id: ThemeMode; label: string; icon: typeof Sun }[]
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onUpdateSettings({ theme: id })}
                className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                  settings.theme === id
                    ? 'bg-white dark:bg-[#171A21] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
          <span className="text-xs font-semibold text-slate-500 block mb-2">
            Záloha dát ({meals.length} uložených jedál)
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 active:scale-95 transition"
            >
              <Download className="w-3.5 h-3.5" />
              Exportovať JSON
            </button>
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 active:scale-95 transition"
            >
              <Upload className="w-3.5 h-3.5" />
              Importovať JSON
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                handleImportFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </div>
        </div>
      </section>

      {/* 4. iPhone PWA Install Guide */}
      <section className="bg-white dark:bg-[#171A21] rounded-3xl p-4 shadow-xs border border-slate-200/70 dark:border-slate-800/80 space-y-2.5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-bold text-sm text-slate-900 dark:text-white">
              Inštalácia na iPhone (PWA)
            </h2>
            <p className="text-xs text-slate-500">
              Funguje ako natívna aplikácia na celej obrazovke
            </p>
          </div>
        </div>
        <ol className="text-xs text-slate-600 dark:text-slate-300 space-y-1.5 list-decimal list-inside leading-relaxed pt-1">
          <li>Otvor túto adresu v prehliadači <strong>Safari</strong> na iPhone.</li>
          <li>
            Ťukni na spodnú ikonu{' '}
            <Share className="inline w-3.5 h-3.5 mx-0.5 text-emerald-600" />{' '}
            <strong>Zdieľať</strong>.
          </li>
          <li>
            Vyber <strong>Pridať na plochu (Add to Home Screen)</strong> a potvrď <strong>Pridať</strong>.
          </li>
        </ol>
      </section>
    </div>
  );
}
