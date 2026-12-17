import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CloudUser, Meal, SyncState, UserSettings } from '../types/nutrition';
import { getTodayKey } from '../utils/date';
import { computeDailyTotalsMap } from '../utils/nutrition';
import {
  getDefaultSettings,
  loadLocalMeals,
  loadLocalSettings,
  saveLocalMeals,
  saveLocalSettings,
} from '../services/storage';
import {
  deleteCloudMeal,
  fetchCloudMeals,
  fetchCloudProfile,
  getCloudAccessToken,
  getCloudSessionUser,
  getSupabaseClient,
  isSupabaseConfigured,
  resendConfirmationEmail,
  signInCloud,
  signOutCloud,
  signUpCloud,
  upsertCloudMeal,
  upsertCloudMealsBatch,
  upsertCloudProfile,
} from '../services/supabase';

export function useAppState() {
  const [meals, setMeals] = useState<Meal[]>(() => loadLocalMeals());
  const [settings, setSettings] = useState<UserSettings>(() => loadLocalSettings());
  const settingsRef = useRef<UserSettings>(settings);
  const profileSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingProfileSyncRef = useRef<boolean>(false);
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayKey());
  const [cloudUser, setCloudUser] = useState<CloudUser | null>(null);
  const [syncState, setSyncState] = useState<SyncState>('local');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Handle Supabase auth redirect hash (errors like otp_expired or successful confirmation)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.location.hash) return;
    const hash = window.location.hash.replace(/^#/, '');
    const params = new URLSearchParams(hash);
    const errorCode = params.get('error_code');
    const errorDesc = params.get('error_description');

    if (errorCode || params.get('error')) {
      if (errorCode === 'otp_expired') {
        showToast('Potvrdzovací odkaz vypršal alebo už bol použitý. Skús sa prihlásiť alebo poslať nový.');
      } else {
        showToast(errorDesc || 'Overovací odkaz je neplatný.');
      }
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, [showToast]);

  // Apply light/dark theme to <html>
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const shouldDark =
        settings.theme === 'dark' || (settings.theme === 'system' && media.matches);
      root.classList.toggle('dark', shouldDark);
    };

    applyTheme();
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [settings.theme]);

  // Persist local copies whenever meals or settings change
  useEffect(() => {
    saveLocalMeals(meals);
  }, [meals]);

  useEffect(() => {
    settingsRef.current = settings;
    saveLocalSettings(settings);
  }, [settings]);

  const supabaseClient = useMemo(
    () => getSupabaseClient(settings.supabaseUrl, settings.supabaseAnonKey),
    [settings.supabaseUrl, settings.supabaseAnonKey]
  );

  const isCloudReady = isSupabaseConfigured(settings.supabaseUrl, settings.supabaseAnonKey);

  // Sync helper: pull cloud data; optionally merge guest local meals created before sign-in
  const syncWithCloud = useCallback(
    async (
      user: CloudUser,
      currentLocalMeals: Meal[],
      currentSettings: UserSettings,
      mergeLocalGuestMeals = false
    ) => {
      if (!supabaseClient) return;
      if (!navigator.onLine) {
        setSyncState('offline');
        return;
      }

      setSyncState('syncing');
      setSyncError(null);
      try {
        const [cloudMeals, cloudProfile] = await Promise.all([
          fetchCloudMeals(supabaseClient, user.id),
          fetchCloudProfile(supabaseClient, user.id),
        ]);

        const mergedMap = new Map<string, Meal>();
        for (const m of cloudMeals) mergedMap.set(m.id, m);

        if (mergeLocalGuestMeals && currentLocalMeals.length > 0) {
          const toUpload: Meal[] = [];
          for (const localMeal of currentLocalMeals) {
            if (!mergedMap.has(localMeal.id)) {
              mergedMap.set(localMeal.id, localMeal);
              toUpload.push(localMeal);
            }
          }
          if (toUpload.length > 0) {
            await upsertCloudMealsBatch(supabaseClient, user.id, toUpload);
          }
        }

        const mergedList = Array.from(mergedMap.values()).sort((a, b) => {
          if (a.date !== b.date) return b.date.localeCompare(a.date);
          return a.time.localeCompare(b.time);
        });
        setMeals(mergedList);

        if (cloudProfile) {
          setSettings((prev) => ({
            ...prev,
            dailyCalorieGoal: cloudProfile.dailyCalorieGoal ?? prev.dailyCalorieGoal,
            proteinGoalG: cloudProfile.proteinGoalG ?? prev.proteinGoalG,
            carbsGoalG: cloudProfile.carbsGoalG ?? prev.carbsGoalG,
            fatGoalG: cloudProfile.fatGoalG ?? prev.fatGoalG,
            gender: cloudProfile.gender ?? prev.gender,
            age: cloudProfile.age ?? prev.age,
            heightCm: cloudProfile.heightCm ?? prev.heightCm,
            weightKg: cloudProfile.weightKg ?? prev.weightKg,
            targetWeightKg: cloudProfile.targetWeightKg ?? prev.targetWeightKg,
            activityLevel: cloudProfile.activityLevel ?? prev.activityLevel,
            theme: cloudProfile.theme ?? prev.theme,
          }));
        } else {
          await upsertCloudProfile(supabaseClient, user.id, currentSettings);
        }

        setSyncState('synced');
      } catch (err) {
        setSyncState('error');
        setSyncError(err instanceof Error ? err.message : 'Chyba synchronizácie.');
      }
    },
    [supabaseClient]
  );

  // Restore cloud session on startup or when Supabase credentials change
  useEffect(() => {
    if (!supabaseClient) {
      setCloudUser(null);
      setSyncState('local');
      return;
    }

    let cancelled = false;
    getCloudSessionUser(supabaseClient).then((user) => {
      if (cancelled) return;
      setCloudUser(user);
      if (user) {
        // Returning authenticated session: Supabase cloud is source of truth
        syncWithCloud(user, [], loadLocalSettings(), false);
      } else {
        setSyncState('local');
      }
    });

    const { data: listener } = supabaseClient.auth.onAuthStateChange((_event, session) => {
      if (cancelled) return;
      const meta = (session?.user?.user_metadata || {}) as Record<string, unknown>;
      const u = session?.user
        ? {
            id: session.user.id,
            email: session.user.email || '',
            firstName: typeof meta.first_name === 'string' ? meta.first_name : undefined,
            lastName: typeof meta.last_name === 'string' ? meta.last_name : undefined,
          }
        : null;
      setCloudUser(u);
      if (!u) setSyncState('local');
    });

    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, [supabaseClient, syncWithCloud]);

  // Meal CRUD operations (optimistic local update + cloud sync)
  const addMeal = useCallback(
    async (meal: Meal) => {
      setMeals((prev) => [meal, ...prev]);
      showToast(`Uložené: ${meal.title} (${meal.totalCalories} kcal)`);

      if (supabaseClient && cloudUser) {
        try {
          setSyncState('syncing');
          await upsertCloudMeal(supabaseClient, cloudUser.id, meal);
          setSyncState('synced');
        } catch (err) {
          setSyncState('error');
          const msg = err instanceof Error ? err.message : 'Chyba ukladania do cloudu';
          setSyncError(msg);
          showToast(`Chyba cloudu: ${msg}`);
        }
      }
    },
    [supabaseClient, cloudUser, showToast]
  );

  const updateMeal = useCallback(
    async (updated: Meal) => {
      const stamped: Meal = { ...updated, updatedAt: new Date().toISOString() };
      setMeals((prev) => prev.map((m) => (m.id === stamped.id ? stamped : m)));
      showToast('Jedlo bolo aktualizované');

      if (supabaseClient && cloudUser) {
        try {
          setSyncState('syncing');
          await upsertCloudMeal(supabaseClient, cloudUser.id, stamped);
          setSyncState('synced');
        } catch (err) {
          setSyncState('error');
          const msg = err instanceof Error ? err.message : 'Chyba aktualizácie v cloude';
          setSyncError(msg);
          showToast(`Chyba cloudu: ${msg}`);
        }
      }
    },
    [supabaseClient, cloudUser, showToast]
  );

  const deleteMeal = useCallback(
    async (mealId: string) => {
      setMeals((prev) => prev.filter((m) => m.id !== mealId));
      showToast('Jedlo bolo odstránené');

      if (supabaseClient && cloudUser) {
        try {
          setSyncState('syncing');
          await deleteCloudMeal(supabaseClient, cloudUser.id, mealId);
          setSyncState('synced');
        } catch (err) {
          setSyncState('error');
          const msg = err instanceof Error ? err.message : 'Chyba mazania v cloude';
          setSyncError(msg);
          showToast(`Chyba cloudu: ${msg}`);
        }
      }
    },
    [supabaseClient, cloudUser, showToast]
  );

  const flushPendingProfileSync = useCallback(async () => {
    if (profileSyncTimerRef.current) {
      clearTimeout(profileSyncTimerRef.current);
      profileSyncTimerRef.current = null;
    }
    if (!pendingProfileSyncRef.current || !supabaseClient || !cloudUser) return;
    pendingProfileSyncRef.current = false;
    try {
      setSyncState('syncing');
      await upsertCloudProfile(supabaseClient, cloudUser.id, settingsRef.current);
      setSyncState('synced');
      setSyncError(null);
    } catch (err) {
      setSyncState('error');
      setSyncError(err instanceof Error ? err.message : 'Chyba synchronizácie profilu');
    }
  }, [supabaseClient, cloudUser]);

  const updateSettings = useCallback(
    (patch: Partial<UserSettings>) => {
      const nextSettings: UserSettings = { ...settingsRef.current, ...patch };
      settingsRef.current = nextSettings;
      setSettings(nextSettings);

      if (supabaseClient && cloudUser) {
        const hasProfileChange =
          'dailyCalorieGoal' in patch ||
          'proteinGoalG' in patch ||
          'carbsGoalG' in patch ||
          'fatGoalG' in patch ||
          'gender' in patch ||
          'age' in patch ||
          'heightCm' in patch ||
          'weightKg' in patch ||
          'targetWeightKg' in patch ||
          'activityLevel' in patch ||
          'theme' in patch;

        if (hasProfileChange) {
          pendingProfileSyncRef.current = true;
          if (profileSyncTimerRef.current) {
            clearTimeout(profileSyncTimerRef.current);
          }
          profileSyncTimerRef.current = setTimeout(() => {
            void flushPendingProfileSync();
          }, 350);
        }
      }
    },
    [supabaseClient, cloudUser, flushPendingProfileSync]
  );

  const handleSignIn = useCallback(
    async (email: string, password: string) => {
      if (!supabaseClient) {
        throw new Error('Prihlásenie je momentálne nedostupné. Skús to prosím neskôr.');
      }
      const user = await signInCloud(supabaseClient, email, password);
      setCloudUser(user);
      await syncWithCloud(user, meals, settingsRef.current, true);
      showToast(
        user.firstName
          ? `Vitaj späť, ${user.firstName}!`
          : `Prihlásený ako ${user.email}`
      );
    },
    [supabaseClient, meals, syncWithCloud, showToast]
  );

  const handleSignUp = useCallback(
    async (params: {
      firstName: string;
      lastName: string;
      email: string;
      password: string;
    }) => {
      if (!supabaseClient) {
        throw new Error('Prihlásenie je momentálne nedostupné. Skús to prosím neskôr.');
      }
      const res = await signUpCloud(supabaseClient, params);
      if (res.user) {
        setCloudUser(res.user);
        await syncWithCloud(res.user, meals, settingsRef.current, true);
        showToast(
          res.user.firstName
            ? `Vitaj, ${res.user.firstName}! Účet bol vytvorený.`
            : 'Účet vytvorený a zosynchronizovaný!'
        );
      }
      return res;
    },
    [supabaseClient, meals, syncWithCloud, showToast]
  );

  const handleResendConfirmation = useCallback(
    async (email: string) => {
      if (!supabaseClient) {
        throw new Error('Prihlásenie je momentálne nedostupné. Skús to prosím neskôr.');
      }
      await resendConfirmationEmail(supabaseClient, email);
    },
    [supabaseClient]
  );

  const handleSignOut = useCallback(async () => {
    // Ensure any just-changed calorie/macro goal is saved to Supabase before signing out
    await flushPendingProfileSync();
    if (supabaseClient) {
      await signOutCloud(supabaseClient);
    }
    setCloudUser(null);
    setSyncState('local');
    setSyncError(null);
    // Clear previous account's cached data locally so another login starts clean
    setMeals([]);
    const defaults = getDefaultSettings();
    const resetSettings: UserSettings = {
      ...defaults,
      theme: settingsRef.current.theme,
      installPromptDismissed: settingsRef.current.installPromptDismissed,
    };
    settingsRef.current = resetSettings;
    setSettings(resetSettings);
    showToast('Bol si odhlásený');
  }, [supabaseClient, flushPendingProfileSync, showToast]);

  const forceSync = useCallback(async () => {
    if (!cloudUser) return;
    await flushPendingProfileSync();
    await syncWithCloud(cloudUser, [], settingsRef.current, false);
    showToast('Dáta zosynchronizované s cloudom');
  }, [cloudUser, flushPendingProfileSync, syncWithCloud, showToast]);

  const importBackupMeals = useCallback(
    async (importedMeals: Meal[]) => {
      const mergedMap = new Map<string, Meal>();
      for (const m of meals) mergedMap.set(m.id, m);
      for (const m of importedMeals) mergedMap.set(m.id, m);
      const next = Array.from(mergedMap.values());
      setMeals(next);

      if (supabaseClient && cloudUser) {
        await upsertCloudMealsBatch(supabaseClient, cloudUser.id, importedMeals);
      }
      showToast(`Importovaných ${importedMeals.length} jedál`);
    },
    [meals, supabaseClient, cloudUser, showToast]
  );

  const dailyTotalsMap = useMemo(() => computeDailyTotalsMap(meals), [meals]);

  const mealsForSelectedDate = useMemo(
    () =>
      meals
        .filter((m) => m.date === selectedDate)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [meals, selectedDate]
  );

  const todayTotals = useMemo(
    () =>
      dailyTotalsMap[selectedDate] || {
        date: selectedDate,
        calories: 0,
        proteinG: 0,
        carbsG: 0,
        fatG: 0,
        weightG: 0,
        mealCount: 0,
      },
    [dailyTotalsMap, selectedDate]
  );

  const getAccessToken = useCallback(
    () => getCloudAccessToken(supabaseClient),
    [supabaseClient]
  );

  return {
    meals,
    settings,
    selectedDate,
    setSelectedDate,
    dailyTotalsMap,
    mealsForSelectedDate,
    todayTotals,
    cloudUser,
    isCloudReady,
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
  };
}
