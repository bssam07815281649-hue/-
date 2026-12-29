import React, { useState, useEffect } from 'react';
import {
  Thermometer,
  Wind,
  Droplets,
  AlertTriangle,
  CloudRain,
  Sun,
  Cloud,
  CloudSnow,
  Sliders,
  MapPin,
  Calendar,
  Clock,
  ChevronDown,
  Navigation,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  Info
} from 'lucide-react';
import { Batch } from '../types/poultry';
import { getStandardForAge } from '../lib/standards';
import {
  WeatherData,
  getSavedWeatherData,
  fetchWeatherByGPS,
  fetchWeatherFromAPI,
  DEFAULT_CITIES,
  CACHE_VALIDITY_DAYS
} from '../lib/weatherService';

interface WeatherAlertsCardProps {
  batch?: Batch | null;
  currentAge?: number;
  currentIndoorTemp?: number;
  currentIndoorHumidity?: number;
  compact?: boolean;
}

export const WeatherAlertsCard: React.FC<WeatherAlertsCardProps> = ({
  batch,
  currentAge = 1,
  currentIndoorTemp = 24,
  currentIndoorHumidity = 60,
}) => {
  const standard = getStandardForAge(currentAge);
  const targetTempMin = standard?.targetTempMinC || 22;
  const targetTempMax = standard?.targetTempMaxC || 24;
  const targetTempMid = (targetTempMin + targetTempMax) / 2;

  // Weather data state from GPS / API
  const [weatherData, setWeatherData] = useState<WeatherData | null>(() => getSavedWeatherData());
  const [loadingGps, setLoadingGps] = useState<boolean>(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [showCityPicker, setShowCityPicker] = useState<boolean>(false);
  const [showSimControls, setShowSimControls] = useState<boolean>(false);
  const [showPermissionHelpModal, setShowPermissionHelpModal] = useState<boolean>(false);

  // View state for 7-day slides vs compact table
  const [activeSlideIndex, setActiveSlideIndex] = useState<number>(0);
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(0);

  // Manual simulator override state (optional testing)
  const [manualOverride, setManualOverride] = useState<boolean>(false);
  const [simTemp, setSimTemp] = useState<number>(15);
  const [simHumidity, setSimHumidity] = useState<number>(85);
  const [simRaining, setSimRaining] = useState<boolean>(true);
  const [simWind, setSimWind] = useState<number>(25);

  // Initial load: if no cached data, fetch default (Baghdad or trigger)
  useEffect(() => {
    if (!weatherData) {
      fetchWeatherFromAPI(33.3152, 44.3661, 'العراق (بغداد - مبدئي لحين تحديد GPS)')
        .then((data) => setWeatherData(data))
        .catch((err) => console.error('Initial weather fetch error:', err));
    }
  }, []);

  // Handler: Fetch real GPS
  const handleRefreshGPS = async () => {
    setLoadingGps(true);
    setGpsError(null);
    try {
      const data = await fetchWeatherByGPS();
      setWeatherData(data);
      setManualOverride(false);
      setShowPermissionHelpModal(false);
    } catch (err: any) {
      setGpsError(err.message || 'تعذر جلب موقع GPS');
      if (err.code === 1 || err.message?.includes('إذن') || err.message?.includes('الهاتف')) {
        setShowPermissionHelpModal(true);
      }
    } finally {
      setLoadingGps(false);
    }
  };

  // Handler: Select City fallback
  const handleSelectCity = async (city: { name: string; lat: number; lon: number }) => {
    setLoadingGps(true);
    setGpsError(null);
    try {
      const data = await fetchWeatherFromAPI(city.lat, city.lon, city.name);
      setWeatherData(data);
      setManualOverride(false);
      setShowCityPicker(false);
    } catch (err: any) {
      setGpsError(err.message || 'تعذر جلب طقس المدينة');
    } finally {
      setLoadingGps(false);
    }
  };

  // Determine current effective outdoor values
  const outdoorTemp = manualOverride ? simTemp : weatherData?.current.temp ?? 18;
  const outdoorHumidity = manualOverride ? simHumidity : weatherData?.current.humidity ?? 65;
  const isRaining = manualOverride ? simRaining : weatherData?.current.isRaining ?? false;
  const windSpeed = manualOverride ? simWind : weatherData?.current.windSpeed ?? 18;

  // Temperature Difference
  const tempDifference = outdoorTemp - currentIndoorTemp;
  const isOutdoorHotterBy5 = tempDifference >= 5;
  const isOutdoorColderBy5 = tempDifference <= -5;

  // Upcoming cold wave
  const nextHoursTemps = weatherData?.hourly.slice(0, 6).map((h) => h.tempC) || [];
  const minUpcomingHours = nextHoursTemps.length > 0 ? Math.min(...nextHoursTemps) : outdoorTemp;
  const willGetColdSoon =
    manualOverride
      ? outdoorTemp <= 16 || outdoorTemp < currentIndoorTemp - 3
      : minUpcomingHours < outdoorTemp - 2 || minUpcomingHours <= 16;

  // Upcoming rain
  const upcomingRainChance =
    weatherData?.hourly.slice(0, 6).reduce((max, h) => Math.max(max, h.rainChance), 0) || (isRaining ? 85 : 15);
  const willRainSoon = isRaining || upcomingRainChance >= 40;

  // Formatting date of last fetch
  const getUpdateStatusText = () => {
    if (!weatherData) return 'جاري جلب بيانات الطقس...';
    const elapsedMinutes = Math.floor((Date.now() - weatherData.fetchedAt) / 60000);
    const elapsedDays = Math.floor(elapsedMinutes / (60 * 24));
    if (elapsedMinutes < 2) return 'تم التحديث الآن بالـ GPS';
    if (elapsedMinutes < 60) return `آخر تحديث: منذ ${elapsedMinutes} دقيقة`;
    if (elapsedDays === 0) return `آخر تحديث: اليوم (${Math.floor(elapsedMinutes / 60)} س)`;
    return `محفوظ بالـ GPS (${elapsedDays} يوم، متبقي ${Math.max(0, CACHE_VALIDITY_DAYS - elapsedDays)} أيام)`;
  };

  // 12-hour / 24-hour hourly list for the horizontal strip
  const hourlyList = weatherData?.hourly || [];
  const dailyList = weatherData?.daily || [];

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-6 shadow-2xl space-y-4 text-right relative overflow-hidden" dir="rtl">
      {/* Top Header: Location, GPS Refresh, Compact Action Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-3.5">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-1.5">
              <span>🌤️ محطة طقس الحظيرة وتوقعات الـ 7 أيام عبر GPS</span>
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1 font-mono">
              <Navigation className="w-2.5 h-2.5" />
              <span>GPS 7-Days</span>
            </span>
          </div>

          <div className="flex items-center gap-2 mt-1 text-xs text-slate-300 flex-wrap">
            <span className="flex items-center gap-1 text-emerald-300 font-bold">
              <MapPin className="w-3.5 h-3.5 text-emerald-400" />
              <span>{weatherData?.locationName || 'موقع الحقل'}</span>
            </span>
            <span className="text-slate-600">•</span>
            <span className="flex items-center gap-1 text-slate-400 text-[11px]">
              <Clock className="w-3 h-3" />
              <span>{getUpdateStatusText()}</span>
            </span>
          </div>
        </div>

        {/* Action Buttons: GPS Refresh & Change City */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRefreshGPS}
            disabled={loadingGps}
            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs flex items-center gap-1.5 shadow-md transition active:scale-95 disabled:opacity-50"
            title="تحديث طقس 7 أيام لموقعك الحالي بالـ GPS"
          >
            <Navigation className={`w-3.5 h-3.5 ${loadingGps ? 'animate-spin' : ''}`} />
            <span>{loadingGps ? 'جاري التحديد...' : 'تحديث GPS'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCityPicker(!showCityPicker)}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-bold text-xs flex items-center gap-1 transition"
            title="اختر محافظتك أو منطقتك يدوياً"
          >
            <MapPin className="w-3.5 h-3.5 text-sky-400" />
            <span>المدينة</span>
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={() => setShowSimControls(!showSimControls)}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 transition"
            title="تجربة سيناريو مناخي"
          >
            <Sliders className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* GPS Permission Error / Guidance Modal */}
      {gpsError && (
        <div className="p-3 rounded-2xl bg-red-950/60 border border-red-500/40 text-white text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <span className="text-sm">⚠️</span>
            <div>
              <p className="font-bold text-red-200">إذن الموقع (GPS) مغلق في الهاتف</p>
              <p className="text-slate-300 text-[11px]">{gpsError}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRefreshGPS}
              className="px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 font-black text-xs hover:bg-emerald-400"
            >
              طلب الإذن
            </button>
            <button
              type="button"
              onClick={() => setShowPermissionHelpModal(true)}
              className="px-3 py-1 rounded-lg bg-slate-800 text-amber-300 font-bold text-xs hover:bg-slate-700"
            >
              كيف أفتحه؟
            </button>
            <button
              type="button"
              onClick={() => setShowCityPicker(true)}
              className="px-3 py-1 rounded-lg bg-slate-800 text-sky-300 font-bold text-xs hover:bg-slate-700"
            >
              اختيار مدينة
            </button>
          </div>
        </div>
      )}

      {/* City Picker Box */}
      {showCityPicker && (
        <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-300">
            <span>اختر المحافظة للحصول على توقعات 7 أيام فورية:</span>
            <button onClick={() => setShowCityPicker(false)} className="text-slate-400 hover:text-white">✕</button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-1.5">
            {DEFAULT_CITIES.map((c, i) => (
              <button
                key={i}
                type="button"
                onClick={() => handleSelectCity(c)}
                className="p-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-200 transition text-center truncate"
              >
                {c.name.split(' ')[0]}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Permission Instructions Modal */}
      {showPermissionHelpModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border-2 border-emerald-500/50 rounded-3xl p-5 max-w-md w-full space-y-3.5 shadow-2xl text-right">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h4 className="font-black text-sm text-white flex items-center gap-2">
                <span>📱 تفعيل إذن الـ GPS في الهاتف</span>
              </h4>
              <button onClick={() => setShowPermissionHelpModal(false)} className="text-slate-400 hover:text-white text-base">✕</button>
            </div>
            <div className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
              <div className="p-2.5 rounded-xl bg-slate-800/90 border border-slate-700 space-y-1">
                <span className="font-black text-emerald-400 block">🤖 أندرويد (Chrome / سامسونج):</span>
                <p>1. اضغط على علامة <strong>القفل 🔒</strong> بجانب رابط الموقع بالأعلى.</p>
                <p>2. اختر <strong>أذونات الموقع (Permissions)</strong> ثم اختر <strong>سماح (Allow)</strong>.</p>
                <p>3. تأكد من تفعيل زر الـ <strong>GPS</strong> من لوحة إشعارات الهاتف.</p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-800/90 border border-slate-700 space-y-1">
                <span className="font-black text-sky-400 block">🍎 آيفون (Safari):</span>
                <p>1. اضغط على زر <strong>aA</strong> في شريط الرابط.</p>
                <p>2. اختر <strong>إعدادات الموقع (Website Settings)</strong> ثم الموقع: <strong>سماح</strong>.</p>
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => { setShowPermissionHelpModal(false); handleRefreshGPS(); }}
                className="flex-1 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition"
              >
                ✅ إعادة طلب الإذن
              </button>
              <button
                type="button"
                onClick={() => { setShowPermissionHelpModal(false); setShowCityPicker(true); }}
                className="py-2 px-3 rounded-xl bg-slate-800 text-slate-300 font-bold text-xs"
              >
                اختيار مدينة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Simulator Controls */}
      {showSimControls && (
        <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-amber-300">محاكاة سيناريو الطقس يدوياً:</span>
            <label className="flex items-center gap-1.5 cursor-pointer text-slate-300 font-bold">
              <input
                type="checkbox"
                checked={manualOverride}
                onChange={(e) => setManualOverride(e.target.checked)}
                className="rounded bg-slate-800 text-amber-500 focus:ring-0"
              />
              <span>تفعيل القيم اليدوية</span>
            </label>
          </div>
          {manualOverride && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-900">
              <div>
                <span className="text-slate-400 block">الحرارة: {simTemp}°م</span>
                <input
                  type="range"
                  min="4"
                  max="45"
                  value={simTemp}
                  onChange={(e) => setSimTemp(parseInt(e.target.value))}
                  className="w-full accent-amber-500"
                />
              </div>
              <div>
                <span className="text-slate-400 block">الرطوبة: {simHumidity}%</span>
                <input
                  type="range"
                  min="20"
                  max="98"
                  value={simHumidity}
                  onChange={(e) => setSimHumidity(parseInt(e.target.value))}
                  className="w-full accent-cyan-500"
                />
              </div>
              <div className="flex items-center gap-2 pt-3">
                <input
                  type="checkbox"
                  checked={simRaining}
                  onChange={(e) => setSimRaining(e.target.checked)}
                  id="sim-rain"
                  className="rounded text-sky-500"
                />
                <label htmlFor="sim-rain" className="cursor-pointer font-bold text-slate-300">مطر</label>
              </div>
              <div className="pt-2 text-left">
                <button
                  type="button"
                  onClick={() => setManualOverride(false)}
                  className="text-xs text-amber-400 underline"
                >
                  العودة للـ GPS
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* COMPACT SECTION 1: Current Snapshot (Outdoor vs Indoor vs Delta-T) */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {/* Box 1: Outside Climate via GPS */}
        <div className="p-3 rounded-2xl bg-slate-950/90 border border-slate-800 text-center sm:text-right space-y-1">
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-bold">
            <span className="flex items-center gap-1">
              {isRaining ? <CloudRain className="w-3.5 h-3.5 text-sky-400" /> : <Sun className="w-3.5 h-3.5 text-amber-400" />}
              <span>خارج الحظيرة</span>
            </span>
            <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-800 text-emerald-400 font-mono font-bold hidden sm:inline">
              GPS
            </span>
          </div>
          <div className="flex items-baseline justify-center sm:justify-start gap-1.5">
            <span className="text-xl sm:text-2xl font-black text-white font-mono">{outdoorTemp}°م</span>
            <span className="text-[10px] text-slate-400 font-medium">
              {isRaining ? '🌧️' : outdoorTemp < 15 ? '❄️' : outdoorTemp > 32 ? '🔥' : '🌤️'}
            </span>
          </div>
          <div className="flex justify-between text-[10px] text-slate-400 font-mono pt-1 border-t border-slate-900/80">
            <span>رطوبة: <strong className="text-cyan-400">{outdoorHumidity}%</strong></span>
            <span>رياح: <strong className="text-slate-300">{windSpeed} ك/س</strong></span>
          </div>
        </div>

        {/* Box 2: Indoor Hall Climate */}
        <div className="p-3 rounded-2xl bg-slate-950/90 border border-slate-800 text-center sm:text-right space-y-1">
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-bold">
            <span className="flex items-center gap-1">
              <Thermometer className="w-3.5 h-3.5 text-emerald-400" />
              <span>داخل القاعة</span>
            </span>
            <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-300 font-mono hidden sm:inline">
              عمر {currentAge}ي
            </span>
          </div>
          <div className="flex items-baseline justify-center sm:justify-start gap-1.5">
            <span className="text-xl sm:text-2xl font-black text-emerald-400 font-mono">{currentIndoorTemp}°م</span>
            <span className="text-[10px] text-slate-400 hidden sm:inline font-mono">
              (الهدف: {targetTempMin}-{targetTempMax}°)
            </span>
          </div>
          <div className="flex justify-between text-[10px] text-slate-400 font-mono pt-1 border-t border-slate-900/80">
            <span>رطوبة: <strong className="text-cyan-400">{currentIndoorHumidity}%</strong></span>
            <span>المثالي: <strong className="text-emerald-400">{standard?.targetHumidityPercent || 60}%</strong></span>
          </div>
        </div>

        {/* Box 3: Delta-T (Difference) */}
        <div
          className={`p-3 rounded-2xl border text-center sm:text-right space-y-1 ${
            Math.abs(tempDifference) >= 5
              ? 'bg-amber-950/30 border-amber-500/50'
              : 'bg-slate-950/90 border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="text-slate-300">الفارق الحراري (ΔT)</span>
            <span
              className={`text-[9px] px-1.5 py-0.2 rounded font-bold font-mono ${
                Math.abs(tempDifference) >= 5 ? 'bg-red-500/20 text-red-300' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {Math.abs(tempDifference) >= 5 ? '⚠️ فارق > 5°' : 'طبيعي'}
            </span>
          </div>
          <div className="flex items-baseline justify-center sm:justify-start gap-1">
            <span
              className={`text-xl sm:text-2xl font-black font-mono ${
                tempDifference > 0 ? 'text-amber-400' : 'text-sky-400'
              }`}
            >
              {tempDifference > 0 ? `+${tempDifference}` : tempDifference}°م
            </span>
          </div>
          <p className="text-[10px] text-slate-400 truncate pt-1 border-t border-slate-900/80">
            {tempDifference > 0 ? 'الخارج أحر من القاعة' : 'الخارج أبرد من القاعة'}
          </p>
        </div>
      </div>

      {/* SECTION 2: CONCISE HOURLY FORECAST (ساعة بساعة بالتوقيت ومؤشر ضغط الطقس) */}
      <div className="bg-slate-950/90 border border-slate-800/90 rounded-2xl p-3.5 space-y-3">
        {/* Current Live Weather Strip */}
        <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span className="font-black text-white">الطقس الميداني الآن:</span>
            <span className="text-amber-400 font-bold font-mono">
              {outdoorTemp}°م
            </span>
            <span className="text-slate-400 font-mono">({isRaining ? '🌧️ ماطر' : outdoorTemp > 32 ? '🔥 حار' : '🌤️ معتدل'})</span>
          </div>
          <div className="flex items-center gap-3 text-slate-300 font-mono text-[11px]">
            <span>💧 رطوبة: <strong className="text-cyan-400">{outdoorHumidity}%</strong></span>
            <span>💨 رياح: <strong className="text-slate-200">{windSpeed} ك/س</strong></span>
            <span className="px-2 py-0.5 rounded-md bg-emerald-950 text-emerald-400 font-bold border border-emerald-800/50">
              {outdoorTemp >= 33 ? '🔥 ضغط حراري' : outdoorTemp <= 18 ? '❄️ ضغط برودة' : '✅ ضغط مستقر'}
            </span>
          </div>
        </div>

        {/* Section Header */}
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 font-black text-white">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span>توقعات الساعات المقبلة (ساعة بساعة - من الساعة القادمة مع مؤشر ضغط الطقس):</span>
          </div>
          <span className="text-[10px] text-slate-400 hidden sm:inline">
            اسحب أفقياً لمعاينة باقي الساعات ↔
          </span>
        </div>

        {/* Horizontal Scrollable Hourly Slider */}
        <div className="flex gap-2.5 overflow-x-auto pb-2 pt-1 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent">
          {hourlyList.slice(0, 20).map((item, idx) => {
            const isNight = item.hour >= 20 || item.hour <= 5;
            const isCurrent = idx === 0;

            const badgeBg =
              item.pressureLevel === 'heat'
                ? 'bg-red-950/90 text-red-300 border-red-800/70'
                : item.pressureLevel === 'cold'
                ? 'bg-blue-950/90 text-blue-300 border-blue-800/70'
                : item.pressureLevel === 'wind'
                ? 'bg-amber-950/90 text-amber-300 border-amber-800/70'
                : item.pressureLevel === 'rain'
                ? 'bg-sky-950/90 text-sky-300 border-sky-800/70'
                : 'bg-emerald-950/70 text-emerald-300 border-emerald-800/50';

            return (
              <div
                key={idx}
                className={`flex-none w-28 sm:w-32 p-2.5 rounded-2xl border text-center space-y-1.5 transition shadow-sm ${
                  isCurrent
                    ? 'bg-slate-900 border-amber-500/80 shadow-md ring-1 ring-amber-500/30'
                    : isNight
                    ? 'bg-slate-900/70 border-slate-800/90'
                    : 'bg-slate-900/50 border-slate-800/70'
                }`}
              >
                {/* Time Label (الساعة 3:00 م، الساعة 4:00 م...) */}
                <div className={`text-[11px] font-black truncate ${isCurrent ? 'text-amber-400' : 'text-slate-200'}`}>
                  {item.timeLabel}
                </div>

                {/* Weather Condition Icon & Label */}
                <div className="text-[11px] text-slate-300 font-bold truncate">
                  {item.conditionIcon || (item.isRaining ? '🌧️ ماطر' : isNight ? '🌙 صافٍ' : '☀️ مشمس')}
                </div>

                {/* Temperature */}
                <div className="text-lg font-black text-white font-mono flex items-center justify-center gap-0.5">
                  <span>{item.tempC}°</span>
                  <span className="text-[11px] text-slate-400">م</span>
                </div>

                {/* Humidity & Wind Speed */}
                <div className="text-[10px] text-slate-400 flex justify-between px-0.5 font-mono">
                  <span className="text-cyan-400">💧 {item.humidity}%</span>
                  <span>💨 {item.windSpeed || windSpeed} ك/س</span>
                </div>

                {/* Pressure / Stress Status Badge (مؤشر ضغط الطقس) */}
                <div className={`text-[9px] px-1.5 py-0.5 rounded-lg border font-bold truncate ${badgeBg}`}>
                  {item.pressureStatus || '✅ ضغط مستقر'}
                </div>

                {/* Alert Note if temperature drops or rains */}
                {item.alertNote && (
                  <div className="text-[9px] px-1 py-0.5 rounded bg-slate-950 text-slate-300 border border-slate-800 truncate font-mono">
                    {item.alertNote}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 3: CONCISE ACTIONABLE ALERTS (مختصرة جداً دون إطالة) */}
      {(willGetColdSoon || willRainSoon || Math.abs(tempDifference) >= 5) && (
        <div className="space-y-2">
          {willGetColdSoon && (
            <div className="p-3 rounded-2xl bg-gradient-to-r from-blue-950/80 to-slate-950 border border-blue-500/60 flex items-start gap-2.5 text-xs">
              <span className="text-base shrink-0">❄️</span>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-black text-blue-300">انخفاض حرارة قادم ليلاً:</span>
                  <span className="text-[10px] text-white font-mono bg-blue-900/80 px-2 py-0.2 rounded-full">
                    يصل لـ {minUpcomingHours}°م
                  </span>
                </div>
                <p className="text-slate-300 text-[11px] leading-relaxed">
                  <strong>خطة الإجراء:</strong> شغّل الدفايات مسبقاً قبل الفجر، أحكم غلق الستائر لمنع لطمات الهواء المباشرة، وشغّل التهوية الدنيا بالتايمر لتفادي الاختناق دون تبريد العنبر.
                </p>
              </div>
            </div>
          )}

          {willRainSoon && (
            <div className="p-3 rounded-2xl bg-gradient-to-r from-sky-950/80 to-slate-950 border border-sky-500/60 flex items-start gap-2.5 text-xs">
              <span className="text-base shrink-0">🌧️</span>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-black text-sky-300">تنبيه أمطار ورطوبة خارجية عالية:</span>
                  <span className="text-[10px] text-white font-mono bg-sky-900/80 px-2 py-0.2 rounded-full">
                    فرصة {upcomingRainChance}%
                  </span>
                </div>
                <p className="text-slate-300 text-[11px] leading-relaxed">
                  <strong>خطة الإجراء:</strong> افحص مزاريب السقف والشبابيك لمنع تسرب الماء، رش طبقة تبن/نشارة جافة فوق أي رطوبة لحماية أرجل الطيور من تقرحات الأمونيا، واضبط ضغط النبل.
                </p>
              </div>
            </div>
          )}

          {isOutdoorColderBy5 && (
            <div className="p-3 rounded-2xl bg-slate-950 border border-cyan-500/50 flex items-start gap-2.5 text-xs">
              <span className="text-base shrink-0">⚠️</span>
              <div className="space-y-0.5">
                <span className="font-black text-cyan-300">الخارج أبرد من داخل القاعة بـ {Math.abs(tempDifference)}°م:</span>
                <p className="text-slate-300 text-[11px] leading-relaxed">
                  الهواء الخارجي ثقيل وسيسقط مباشرة على ظهور الطيور؛ وجّه فتحات الـ Inlets للأعلى نحو سقف الحظيرة واضبط سرعة الهواء لتفادي صدمة البرد والخنفرة.
                </p>
              </div>
            </div>
          )}

          {isOutdoorHotterBy5 && (
            <div className="p-3 rounded-2xl bg-slate-950 border border-red-500/50 flex items-start gap-2.5 text-xs">
              <span className="text-base shrink-0">🔥</span>
              <div className="space-y-0.5">
                <span className="font-black text-red-300">الخارج أحر من القاعة بـ {tempDifference}°م:</span>
                <p className="text-slate-300 text-[11px] leading-relaxed">
                  خطر إجهاد حراري؛ فعّل خلايا التبريد والمراوح، واحرص على توفير فيتامين C وأملاح بالماء لتقليل الإجهاد.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SECTION 4: 7-DAY FORECAST TABLE / SLIDES (جدول الأيام القادمة - مختصر جداً بدون سكرول طويل) */}
      <div className="space-y-3 pt-2 border-t border-slate-800">
        <div className="flex items-center justify-between text-xs">
          <span className="font-black text-white flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-emerald-400" />
            <span>جدول الأيام القادمة (GPS محفوظ لـ 7 أيام):</span>
          </span>
          <span className="text-[10px] text-emerald-400 font-bold font-mono">
            7 Days Forecast
          </span>
        </div>

        {/* Compact 7-Day Grid / Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {dailyList.length > 0 ? (
            dailyList.map((day, idx) => {
              const isSelected = selectedDayIdx === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedDayIdx(idx)}
                  className={`p-2.5 rounded-2xl border text-right transition flex flex-col justify-between text-xs space-y-1.5 cursor-pointer ${
                    isSelected
                      ? 'bg-slate-800/90 border-emerald-500 shadow-md ring-1 ring-emerald-500/40'
                      : idx === 0
                      ? 'bg-slate-950/90 border-slate-700/80 hover:border-slate-600'
                      : 'bg-slate-950/70 border-slate-800/70 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between w-full border-b border-slate-900 pb-1">
                    <span className="font-black text-emerald-300 text-xs">{day.dayName}</span>
                    <span className="text-[10px] text-slate-400 font-mono">{day.date.slice(5)}</span>
                  </div>

                  <div className="py-0.5 space-y-0.5">
                    <div className="flex items-baseline justify-between font-mono">
                      <span className="text-base font-black text-white">{day.maxTemp}°م</span>
                      <span className="text-[10px] text-slate-400">/ {day.minTemp}°</span>
                    </div>

                    <div className="text-[10px] text-slate-300 flex items-center justify-between">
                      <span className="truncate">{day.conditionLabel}</span>
                    </div>
                  </div>

                  <div className="w-full text-[10px] text-slate-400 pt-1 border-t border-slate-900 space-y-0.5 font-mono">
                    <div className="flex justify-between">
                      <span>الرطوبة:</span>
                      <span className="text-cyan-400 font-bold">{day.humidity || 55}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span>سرعة الهواء:</span>
                      <span className="text-slate-300">{day.windSpeed} ك/س</span>
                    </div>
                    <div className="flex justify-between">
                      <span>نسبة المطر:</span>
                      <span className="text-sky-300 font-bold">{day.rainProb}%</span>
                    </div>
                  </div>
                </button>
              );
            })
          ) : (
            <div className="col-span-full p-4 rounded-xl bg-slate-950 text-center text-slate-400 text-xs">
              اضغط على زر "تحديث GPS" لتحميل بيانات الطقس وتوقعات الأيام القادمة.
            </div>
          )}
        </div>

        {/* Selected Day Farm Advice Pill (Ultra-concise highlight) */}
        {dailyList[selectedDayIdx] && (
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800/80 text-xs text-slate-300 flex items-start gap-2">
            <Info className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-white ml-1">
                توجيه حقل الدواجن ليوم ({dailyList[selectedDayIdx].dayName} - {dailyList[selectedDayIdx].date}):
              </span>
              <span className="text-slate-300 text-[11px] leading-relaxed">
                {dailyList[selectedDayIdx].farmAdvice}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
