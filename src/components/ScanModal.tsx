import { useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  Image as ImageIcon,
  Keyboard,
  Loader2,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import type { FoodItem, Meal, MealCategory } from '../types/nutrition';
import { MEAL_CATEGORIES } from '../types/nutrition';
import { getCurrentTimeHHMM, getDefaultCategoryByTime } from '../utils/date';
import { processFoodImage, type ProcessedImage } from '../utils/image';
import { calculateItemsTotals, formatKcal, generateId } from '../utils/nutrition';
import { analyzeFoodPhoto, analyzeFoodText } from '../services/gemini';
import { FoodItemsEditor } from './FoodItemsEditor';

interface ScanModalProps {
  isOpen: boolean;
  defaultDate: string;
  defaultCategory?: MealCategory;
  getAccessToken: () => Promise<string | null>;
  onClose: () => void;
  onSaveMeal: (meal: Meal) => void;
}

type Step = 'capture' | 'analyzing' | 'review';
type CaptureMode = 'photo' | 'text';

export function ScanModal({
  isOpen,
  defaultDate,
  defaultCategory,
  getAccessToken,
  onClose,
  onSaveMeal,
}: ScanModalProps) {
  const [step, setStep] = useState<Step>('capture');
  const [mode, setMode] = useState<CaptureMode>('photo');
  const [processedImage, setProcessedImage] = useState<ProcessedImage | null>(null);
  const [userHint, setUserHint] = useState('');
  const [textDescription, setTextDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Review state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MealCategory>(
    defaultCategory || getDefaultCategoryByTime()
  );
  const [customLabel, setCustomLabel] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState(getCurrentTimeHHMM());
  const [items, setItems] = useState<FoodItem[]>([]);
  const [aiNote, setAiNote] = useState<string | undefined>(undefined);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const totals = calculateItemsTotals(items);

  const resetAll = () => {
    setStep('capture');
    setProcessedImage(null);
    setUserHint('');
    setTextDescription('');
    setError(null);
    setTitle('');
    setCustomLabel('');
    setItems([]);
    setAiNote(undefined);
    setDate(defaultDate);
    setTime(getCurrentTimeHHMM());
    setCategory(defaultCategory || getDefaultCategoryByTime());
  };

  const handleClose = () => {
    resetAll();
    onClose();
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const processed = await processFoodImage(file);
      setProcessedImage(processed);
      await runPhotoAnalysis(processed);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Nepodarilo sa načítať vybranú fotografiu.'
      );
    }
  };

  const runPhotoAnalysis = async (imgToAnalyze?: ProcessedImage) => {
    const targetImg = imgToAnalyze || processedImage;
    if (!targetImg) {
      setError('Najprv odfoť alebo vyber fotografiu jedla.');
      return;
    }
    setError(null);
    setStep('analyzing');

    try {
      const accessToken = await getAccessToken();
      const result = await analyzeFoodPhoto({
        imageBase64: targetImg.aiBase64,
        mimeType: targetImg.mimeType,
        userHint,
        accessToken,
      });

      setTitle(result.title);
      setItems(result.items);
      setAiNote(result.aiNote);
      setDate(defaultDate);
      setTime(getCurrentTimeHHMM());
      setCategory(defaultCategory || getDefaultCategoryByTime());
      setStep('review');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analýza zlyhala.');
      setStep('capture');
    }
  };

  const runTextAnalysis = async () => {
    if (!textDescription.trim()) {
      setError('Napíš krátky popis jedla, napr. "2 vajcia, rožok a maslo".');
      return;
    }
    setError(null);
    setStep('analyzing');

    try {
      const accessToken = await getAccessToken();
      const result = await analyzeFoodText({
        description: textDescription,
        accessToken,
      });

      setTitle(result.title);
      setItems(result.items);
      setAiNote(result.aiNote);
      setDate(defaultDate);
      setTime(getCurrentTimeHHMM());
      setCategory(defaultCategory || getDefaultCategoryByTime());
      setStep('review');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analýza popisu zlyhala.');
      setStep('capture');
    }
  };

  const startManualEntry = () => {
    setError(null);
    setTitle('');
    setItems([
      {
        id: generateId('food'),
        name: '',
        weightG: 150,
        calories: 200,
        proteinG: 12,
        carbsG: 20,
        fatG: 8,
      },
    ]);
    setAiNote(undefined);
    setDate(defaultDate);
    setTime(getCurrentTimeHHMM());
    setCategory(defaultCategory || getDefaultCategoryByTime());
    setStep('review');
  };

  const handleSave = () => {
    const validItems = items.filter((it) => it.name.trim().length > 0);
    if (validItems.length === 0) {
      setError('Pridaj aspoň jeden produkt s názvom.');
      return;
    }

    const finalTotals = calculateItemsTotals(validItems);
    const nowIso = new Date().toISOString();
    const meal: Meal = {
      id: generateId('meal'),
      date,
      time,
      category,
      customLabel: customLabel.trim() || undefined,
      title: title.trim() || validItems[0].name,
      items: validItems,
      totalCalories: finalTotals.totalCalories,
      totalProteinG: finalTotals.totalProteinG,
      totalCarbsG: finalTotals.totalCarbsG,
      totalFatG: finalTotals.totalFatG,
      totalWeightG: finalTotals.totalWeightG,
      photoThumb: processedImage?.thumbnailUrl,
      aiNote,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    onSaveMeal(meal);
    resetAll();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end sm:justify-center sm:items-center bg-black/55 backdrop-blur-xs">
      <div className="w-full sm:max-w-lg max-h-[94dvh] flex flex-col bg-[#F5F6F8] dark:bg-[#11141B] rounded-t-[28px] sm:rounded-[28px] overflow-hidden shadow-2xl animate-sheet-up">
        {/* Top Sheet Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-white dark:bg-[#171A21] border-b border-slate-200/70 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-base text-slate-900 dark:text-white leading-tight">
                {step === 'capture'
                  ? 'Pridať jedlo'
                  : step === 'analyzing'
                    ? 'AI analyzuje jedlo…'
                    : 'Kontrola a uloženie'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                AI rozpoznávanie jedla, váhy a kalórií
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Zavrieť"
            className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300 flex items-center justify-center active:scale-95 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {error && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="flex-1">{error}</div>
            </div>
          )}

          {/* STEP 1: CAPTURE */}
          {step === 'capture' && (
            <>
              {/* Mode Switcher */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-200/70 dark:bg-slate-800/80">
                <button
                  type="button"
                  onClick={() => {
                    setMode('photo');
                    setError(null);
                  }}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                    mode === 'photo'
                      ? 'bg-white dark:bg-[#171A21] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" />
                  Odfotiť jedlo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('text');
                    setError(null);
                  }}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                    mode === 'text'
                      ? 'bg-white dark:bg-[#171A21] text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Keyboard className="w-3.5 h-3.5" />
                  Popísať / Ručne
                </button>
              </div>

              {mode === 'photo' ? (
                <div className="space-y-4">
                  {/* Hidden file inputs optimized for iPhone camera & gallery */}
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => {
                      handleFileSelected(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                  <input
                    ref={galleryInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      handleFileSelected(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />

                  {processedImage ? (
                    <div className="relative rounded-3xl overflow-hidden bg-slate-900 aspect-[4/3] shadow-sm">
                      <img
                        src={processedImage.previewUrl}
                        alt="Náhľad jedla"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setProcessedImage(null)}
                        className="absolute top-3 right-3 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-md text-white text-xs font-semibold flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Zmeniť fotku
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-3xl bg-white dark:bg-[#171A21] border-2 border-dashed border-emerald-500/35 p-6 text-center space-y-4">
                      <div className="w-16 h-16 mx-auto rounded-3xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                        <Camera className="w-8 h-8" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-base text-slate-900 dark:text-white">
                          Nasnímaj tanier alebo jedlo
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs mx-auto">
                          AI rozpozná všetky produkty na tanieri, odhadne ich približnú hmotnosť v gramoch a vypočíta kalórie.
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() => cameraInputRef.current?.click()}
                          className="py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm shadow-emerald-600/25 active:scale-[0.98] transition"
                        >
                          <Camera className="w-4 h-4" />
                          Fotoaparát
                        </button>
                        <button
                          type="button"
                          onClick={() => galleryInputRef.current?.click()}
                          className="py-3.5 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition"
                        >
                          <ImageIcon className="w-4 h-4" />
                          Z galérie
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Optional user hint for better accuracy */}
                  <div className="bg-white dark:bg-[#171A21] rounded-2xl p-3.5 border border-slate-200/70 dark:border-slate-800">
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                      Voliteľné upresnenie pre AI (zvyšuje presnosť)
                    </label>
                    <input
                      type="text"
                      value={userHint}
                      onChange={(e) => setUserHint(e.target.value)}
                      placeholder="napr. vyprážané na masle, bez majonézy, proteínový chlieb…"
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                    />
                  </div>

                  {processedImage && (
                    <button
                      type="button"
                      onClick={() => runPhotoAnalysis()}
                      className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-emerald-600/25 active:scale-[0.98] transition"
                    >
                      <Sparkles className="w-4 h-4" />
                      Analyzovať jedlo pomocou AI
                    </button>
                  )}
                </div>
              ) : (
                /* Text & Manual Mode */
                <div className="space-y-3.5">
                  <div className="bg-white dark:bg-[#171A21] rounded-3xl p-4 border border-slate-200/70 dark:border-slate-800 space-y-3">
                    <label className="block text-sm font-semibold text-slate-900 dark:text-white">
                      Popíš, čo si jedol/a
                    </label>
                    <textarea
                      rows={3}
                      value={textDescription}
                      onChange={(e) => setTextDescription(e.target.value)}
                      placeholder="napr. 3 miešané vajíčka na troche masla, 2 celozrnné rožky, pol avokáda a káva s mliekom"
                      className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 resize-none"
                    />
                    <button
                      type="button"
                      onClick={runTextAnalysis}
                      className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm shadow-emerald-600/25 active:scale-[0.98] transition"
                    >
                      <Sparkles className="w-4 h-4" />
                      Vypočítať kalórie cez AI
                    </button>
                  </div>

                  <div className="text-center">
                    <button
                      type="button"
                      onClick={startManualEntry}
                      className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 py-2 px-4"
                    >
                      Alebo zadať produkty a kalórie úplne ručne →
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* STEP 2: ANALYZING */}
          {step === 'analyzing' && (
            <div className="py-6 flex flex-col items-center text-center space-y-5">
              <div className="relative w-60 h-48 rounded-3xl overflow-hidden bg-slate-900 shadow-lg border border-emerald-500/30">
                {processedImage ? (
                  <img
                    src={processedImage.previewUrl}
                    alt="Skenujem jedlo"
                    className="w-full h-full object-cover opacity-85"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-emerald-900 to-slate-900">
                    <Sparkles className="w-12 h-12 text-emerald-400 animate-pulse" />
                  </div>
                )}
                {/* Animated Laser Scan Beam */}
                <div className="absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-emerald-400/50 via-emerald-400/15 to-transparent border-t-2 border-emerald-400 animate-scan-beam" />
              </div>

              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-semibold text-sm">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Rozpoznávam potraviny a odhadujem gramáž…
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
                  Počítam kalórie, bielkoviny, sacharidy a tuky pre každú zložku jedla.
                </p>
              </div>
            </div>
          )}

          {/* STEP 3: REVIEW & EDIT */}
          {step === 'review' && (
            <div className="space-y-4">
              {/* Photo + Title + Totals Summary */}
              <div className="bg-white dark:bg-[#171A21] rounded-3xl p-4 border border-slate-200/70 dark:border-slate-800 space-y-3">
                <div className="flex items-center gap-3">
                  {processedImage && (
                    <img
                      src={processedImage.thumbnailUrl}
                      alt="Jedlo"
                      className="w-16 h-16 rounded-2xl object-cover shrink-0"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <label className="text-[11px] font-medium text-slate-400 block">
                      Názov jedla
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Názov jedla…"
                      className="w-full font-bold text-base text-slate-900 dark:text-white bg-transparent focus:outline-none border-b border-transparent focus:border-emerald-500 pb-0.5"
                    />
                  </div>
                </div>

                {/* Live Total Strip */}
                <div className="grid grid-cols-4 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-center tabular-nums">
                  <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 py-2 px-1">
                    <div className="text-base font-bold text-emerald-700 dark:text-emerald-400">
                      {formatKcal(totals.totalCalories)}
                    </div>
                    <div className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 font-medium">
                      kcal
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 py-2 px-1">
                    <div className="text-sm font-bold text-blue-600 dark:text-blue-400">
                      {totals.totalProteinG}g
                    </div>
                    <div className="text-[10px] text-slate-500">Bielkoviny</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 py-2 px-1">
                    <div className="text-sm font-bold text-amber-600 dark:text-amber-400">
                      {totals.totalCarbsG}g
                    </div>
                    <div className="text-[10px] text-slate-500">Sacharidy</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 py-2 px-1">
                    <div className="text-sm font-bold text-rose-600 dark:text-rose-400">
                      {totals.totalFatG}g
                    </div>
                    <div className="text-[10px] text-slate-500">Tuky</div>
                  </div>
                </div>

                {aiNote && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 rounded-xl p-2.5 leading-relaxed">
                    💡 {aiNote}
                  </p>
                )}
              </div>

              {/* Category + Date/Time */}
              <div className="bg-white dark:bg-[#171A21] rounded-3xl p-4 border border-slate-200/70 dark:border-slate-800 space-y-3">
                <div>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block mb-2">
                    Kategória jedla
                  </span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {MEAL_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategory(cat.id)}
                        className={`py-2 px-1.5 rounded-xl text-xs font-semibold flex flex-col items-center gap-0.5 transition border ${
                          category === cat.id
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                            : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200/70 dark:border-slate-700'
                        }`}
                      >
                        <span className="text-sm">{cat.emoji}</span>
                        <span>{cat.shortLabel}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {category === 'snack' && (
                  <input
                    type="text"
                    value={customLabel}
                    onChange={(e) => setCustomLabel(e.target.value)}
                    placeholder="Vlastný štítok (napr. Desiata, Olovrant, Po tréningu…)"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block">
                    <span className="text-[11px] font-medium text-slate-400 block mb-1">
                      Dátum v kalendári
                    </span>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-medium tabular-nums"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-medium text-slate-400 block mb-1">
                      Čas
                    </span>
                    <input
                      type="time"
                      value={time}
                      onChange={(e) => setTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-medium tabular-nums"
                    />
                  </label>
                </div>
              </div>

              {/* Editable Food Items */}
              <div className="bg-white dark:bg-[#171A21] rounded-3xl p-4 border border-slate-200/70 dark:border-slate-800">
                <FoodItemsEditor items={items} onChange={setItems} />
              </div>
            </div>
          )}
        </div>

        {/* Sticky Bottom Save Footer during Review */}
        {step === 'review' && (
          <div className="px-5 py-3.5 bg-white dark:bg-[#171A21] border-t border-slate-200/70 dark:border-slate-800 flex items-center gap-2.5 safe-bottom shrink-0">
            <button
              type="button"
              onClick={() => setStep('capture')}
              className="py-3.5 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-sm font-semibold active:scale-95 transition"
            >
              Späť
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="flex-1 py-3.5 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-emerald-600/25 active:scale-[0.98] transition"
            >
              <Check className="w-4 h-4" strokeWidth={2.6} />
              Uložiť ({formatKcal(totals.totalCalories)} kcal · {totals.totalWeightG} g)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
