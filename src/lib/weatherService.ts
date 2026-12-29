// Weather & Climate Service with GPS Geolocation & 7-Day Forecast Caching
// Uses browser GPS and Open-Meteo Free API (no key required, global high resolution)

export interface DailyForecastItem {
  date: string;
  dayName: string;
  maxTemp: number;
  minTemp: number;
  precipitationSum: number;
  rainProb: number;
  windSpeed: number;
  humidity?: number;
  weatherCode: number;
  conditionLabel: string;
  conditionKey: 'sunny' | 'partly_cloudy' | 'rainy' | 'cold_wave' | 'heat_wave' | 'windy';
  farmAdvice: string;
}

export interface HourlyForecastItem {
  timeLabel: string;
  hour: number;
  tempC: number;
  humidity: number;
  windSpeed: number;
  rainChance: number;
  isRaining: boolean;
  weatherCode: number;
  conditionLabel: string;
  conditionIcon: string;
  pressureStatus: string;
  pressureLevel: 'normal' | 'heat' | 'cold' | 'wind' | 'rain';
  alertNote?: string;
}

export interface WeatherData {
  latitude: number;
  longitude: number;
  locationName: string;
  fetchedAt: number; // ms timestamp
  current: {
    temp: number;
    apparentTemp: number;
    humidity: number;
    windSpeed: number;
    precipitation: number;
    isRaining: boolean;
    weatherCode: number;
    conditionLabel: string;
    conditionKey: 'sunny' | 'partly_cloudy' | 'rainy' | 'cold_wave' | 'heat_wave' | 'windy';
  };
  hourly: HourlyForecastItem[];
  daily: DailyForecastItem[];
}

const STORAGE_KEY = 'poultry_farm_gps_weather_v2';
export const CACHE_VALIDITY_DAYS = 7;
const CACHE_VALIDITY_MS = CACHE_VALIDITY_DAYS * 24 * 60 * 60 * 1000;

export const DEFAULT_CITIES: Array<{ name: string; lat: number; lon: number }> = [
  { name: 'بغداد (العاصمة)', lat: 33.3152, lon: 44.3661 },
  { name: 'أربيل', lat: 36.1901, lon: 43.9930 },
  { name: 'السليمانية', lat: 35.5558, lon: 45.4351 },
  { name: 'دهوك', lat: 36.8679, lon: 42.9984 },
  { name: 'نينوى / الموصل', lat: 36.3400, lon: 43.1300 },
  { name: 'كركوك', lat: 35.4681, lon: 44.3922 },
  { name: 'صلاح الدين / تكريت', lat: 34.6057, lon: 43.6786 },
  { name: 'الأنبار / الرمادي', lat: 33.4244, lon: 43.3000 },
  { name: 'ديالى / بعقوبة', lat: 33.7483, lon: 44.6467 },
  { name: 'بابل / الحلة', lat: 32.4637, lon: 44.4306 },
  { name: 'كربلاء المقدسة', lat: 32.6160, lon: 44.0249 },
  { name: 'النجف الأشرف', lat: 32.0000, lon: 44.3300 },
  { name: 'واسط / الكوت', lat: 32.5126, lon: 45.8184 },
  { name: 'القادسية / الديوانية', lat: 31.9929, lon: 44.9250 },
  { name: 'ميسان / العمارة', lat: 31.8360, lon: 47.1450 },
  { name: 'ذي قار / الناصرية', lat: 31.0580, lon: 46.2573 },
  { name: 'المثنى / السماوة', lat: 31.3167, lon: 45.2833 },
  { name: 'البصرة', lat: 30.5081, lon: 47.7835 },
];

/**
 * Get weather code translation and condition
 */
export function interpretWeatherCode(code: number): {
  label: string;
  condition: 'sunny' | 'partly_cloudy' | 'rainy' | 'cold_wave' | 'heat_wave' | 'windy';
} {
  // WMO Weather interpretation codes (WW)
  if (code === 0) return { label: 'صحو ومشمس', condition: 'sunny' };
  if (code === 1) return { label: 'صافٍ غالباً', condition: 'sunny' };
  if (code === 2) return { label: 'غائم جزئياً', condition: 'partly_cloudy' };
  if (code === 3) return { label: 'غائم كلياً', condition: 'partly_cloudy' };
  if (code >= 45 && code <= 48) return { label: 'ضباب ورطوبة عالية', condition: 'cold_wave' };
  if (code >= 51 && code <= 55) return { label: 'رذاذ خفيف', condition: 'rainy' };
  if (code >= 61 && code <= 65) return { label: 'أمطار متفرقة', condition: 'rainy' };
  if (code >= 66 && code <= 67) return { label: 'أمطار باردة متجمدة', condition: 'rainy' };
  if (code >= 71 && code <= 77) return { label: 'ثلوج / صقيع', condition: 'cold_wave' };
  if (code >= 80 && code <= 82) return { label: 'زخات مطر قوية', condition: 'rainy' };
  if (code >= 85 && code <= 86) return { label: 'زخات ثلجية', condition: 'cold_wave' };
  if (code >= 95 && code <= 99) return { label: 'عواصف رعدية وأمطار', condition: 'rainy' };
  return { label: 'متقلب', condition: 'partly_cloudy' };
}

/**
 * Generate farm specific advice for daily forecast
 */
function generateFarmAdvice(minTemp: number, maxTemp: number, rainProb: number, code: number): string {
  if (rainProb >= 50 || (code >= 51 && code <= 67) || (code >= 80 && code <= 99)) {
    return '🌧️ أمطار متوقعة: افحص عزل السقف ومزاريب التصريف لمنع بلل الفرشة وارتفاع غاز الأمونيا.';
  }
  if (minTemp <= 10) {
    return '❄️ صقيع وبرد ليلي قارس: شغل التدفئة المسبقة وأغلق فتحات الستائر الجانبية لمنع الرشح والتهاب القصبات.';
  }
  if (minTemp <= 16) {
    return '⚠️ ليلة باردة: اضبط مؤقت التهوية الدنيا (Minimum Vent) لمنع هبوط تيارات الهواء البارد مباشرة على الطيور.';
  }
  if (maxTemp >= 36) {
    return '🔥 موجة حر شديدة: شغل خلايا التبريد والمراوح النفقية وأضف فيتامين C وأملاح كهارل في ماء الشرب ظهراً.';
  }
  if (maxTemp >= 32) {
    return '☀️ حرارة مرتفعة: ارفع سرعة الهواء في العنبر وتأكد من برودة ماء الشرب لتقليل الإجهاد الحراري.';
  }
  return '🌤️ طقس معتدل ومناسب: فرصة جيدة لتوسيع فتحات التهوية وتجديد هواء القاعة مع المحافظة على ثبات الحرارة.';
}

const ARABIC_DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

/**
 * Retrieve saved weather from localStorage
 */
export function getSavedWeatherData(): WeatherData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: WeatherData = JSON.parse(raw);
    if (!parsed || !parsed.current || !Array.isArray(parsed.daily)) return null;
    return parsed;
  } catch (err) {
    console.error('Error loading saved weather data:', err);
    return null;
  }
}

/**
 * Save weather data to localStorage
 */
export function saveWeatherData(data: WeatherData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    console.error('Error saving weather data:', err);
  }
}

/**
 * Reverse geocode latitude and longitude to a human-friendly Arabic location name
 */
async function reverseGeocode(lat: number, lon: number): Promise<string> {
  try {
    // Attempt reverse geocoding via Open-Meteo or BigDataCloud (free client-side API)
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=ar`
    );
    if (res.ok) {
      const data = await res.json();
      const city = data.city || data.locality || data.principalSubdivision;
      const country = data.countryName;
      if (city && country) {
        return `${city} (${country})`;
      }
      if (city) return city;
    }
  } catch (e) {
    // Ignore and fallback
  }

  // Fallback: match nearest default city
  let nearestCity = 'موقعك عبر GPS';
  let minDistance = Infinity;
  for (const c of DEFAULT_CITIES) {
    const dist = Math.hypot(c.lat - lat, c.lon - lon);
    if (dist < minDistance) {
      minDistance = dist;
      nearestCity = c.name;
    }
  }

  if (minDistance < 0.6) {
    return `منطقة ${nearestCity} (GPS دقيق)`;
  }

  return `الموقع الميداني GPS (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)`;
}

/**
 * Fetch 7-day weather from Open-Meteo API for given lat/lon
 */
export async function fetchWeatherFromAPI(
  lat: number,
  lon: number,
  customLocationName?: string
): Promise<WeatherData> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,weather_code,wind_speed_10m&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,rain,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max&timezone=auto&forecast_days=7`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`تعذر جلب بيانات الطقس من خادم الأرصاد: كود ${response.status}`);
  }

  const json = await response.json();
  const locationName = customLocationName || (await reverseGeocode(lat, lon));

  // Process Current
  const currentTemp = Math.round(json.current.temperature_2m);
  const currentHumidity = Math.round(json.current.relative_humidity_2m);
  const currentWind = Math.round(json.current.wind_speed_10m);
  const currentRain = (json.current.precipitation || 0) > 0.1 || (json.current.rain || 0) > 0.1;
  const currentCode = json.current.weather_code || 0;
  const currentInterpretation = interpretWeatherCode(currentCode);

  let conditionKey = currentInterpretation.condition;
  if (currentRain) conditionKey = 'rainy';
  else if (currentTemp <= 15) conditionKey = 'cold_wave';
  else if (currentTemp >= 35) conditionKey = 'heat_wave';

  // Process Hourly Forecast (ساعة بساعة بالتوقيت الدقيق ومؤشر ضغط الطقس)
  const hourlyItems: HourlyForecastItem[] = [];
  const now = new Date();
  const currentHourIndex = now.getHours();
  const currentMinute = now.getMinutes();
  const minuteFormatted = currentMinute < 10 ? `0${currentMinute}` : `${currentMinute}`;
  const h12Now = currentHourIndex % 12 === 0 ? 12 : currentHourIndex % 12;
  const currentPeriod = currentHourIndex < 12 ? 'ص' : 'م';
  const nowTimeStr = `${h12Now}:${minuteFormatted} ${currentPeriod}`;

  const hourlyTemps = json.hourly.temperature_2m || [];
  const hourlyHumids = json.hourly.relative_humidity_2m || [];
  const hourlyWinds = json.hourly.wind_speed_10m || [];
  const hourlyRainProb = json.hourly.precipitation_probability || [];
  const hourlyCodes = json.hourly.weather_code || [];

  const formatArabicHourClock = (targetHour: number): string => {
    const h12 = targetHour % 12 === 0 ? 12 : targetHour % 12;
    if (targetHour === 0) return 'الساعة 12:00 ليلاً';
    if (targetHour === 12) return 'الساعة 12:00 ظهراً';
    if (targetHour < 12) return `الساعة ${h12}:00 ص`;
    return `الساعة ${h12}:00 م`;
  };

  const getConditionEmoji = (condition: string, hour: number, isRaining: boolean): string => {
    if (isRaining) return '🌧️';
    const isNight = hour >= 20 || hour <= 5;
    if (condition === 'sunny') return isNight ? '🌙' : '☀️';
    if (condition === 'partly_cloudy') return isNight ? '☁️' : '⛅';
    if (condition === 'rainy') return '🌧️';
    if (condition === 'cold_wave') return '❄️';
    if (condition === 'heat_wave') return '🔥';
    if (condition === 'windy') return '💨';
    return isNight ? '🌙' : '🌤️';
  };

  for (let i = 0; i < 24; i++) {
    const idx = currentHourIndex + i;
    if (idx < hourlyTemps.length) {
      const hTemp = Math.round(hourlyTemps[idx]);
      const hHumid = Math.round(hourlyHumids[idx] || 60);
      const hWind = Math.round(hourlyWinds[idx] || 10);
      const hRain = Math.round(hourlyRainProb[idx] || 0);
      const hCode = hourlyCodes[idx] || 0;
      const hInterp = interpretWeatherCode(hCode);
      const targetHour = (currentHourIndex + i) % 24;
      const isRaining = hRain >= 50 || hInterp.condition === 'rainy';

      let timeLabel = '';
      if (i === 0) {
        timeLabel = `الآن (${nowTimeStr})`;
      } else {
        timeLabel = formatArabicHourClock(targetHour);
      }

      // مؤشر ضغط الطقس والإجهاد المناخي
      let pressureLevel: 'normal' | 'heat' | 'cold' | 'wind' | 'rain' = 'normal';
      let pressureStatus = 'ضغط مستقر معتدل ✅';

      if (hTemp >= 34) {
        pressureLevel = 'heat';
        pressureStatus = '🔥 ضغط حراري شديد';
      } else if (hTemp >= 29) {
        pressureLevel = 'heat';
        pressureStatus = '⚠️ ضغط حراري متوسط';
      } else if (hTemp <= 16) {
        pressureLevel = 'cold';
        pressureStatus = '❄️ ضغط برودة (شغّل تدفئة)';
      } else if (hTemp <= 20) {
        pressureLevel = 'cold';
        pressureStatus = '❄️ هبوط برودة ليلي';
      } else if (hWind >= 26) {
        pressureLevel = 'wind';
        pressureStatus = '💨 رياح شديدة';
      } else if (hRain >= 45) {
        pressureLevel = 'rain';
        pressureStatus = '🌧️ أمطار ورطوبة';
      } else {
        pressureLevel = 'normal';
        pressureStatus = '✅ ضغط مستقر';
      }

      let alertNote = '';
      if (hTemp < currentTemp - 3) alertNote = `هبوط ${currentTemp - hTemp}°م عن الآن`;
      else if (hTemp > currentTemp + 3) alertNote = `ارتفاع +${hTemp - currentTemp}°م عن الآن`;
      else if (hRain >= 40) alertNote = `احتمال مطر ${hRain}%`;
      else if (hWind >= 25) alertNote = `رياح ${hWind} ك/س`;

      hourlyItems.push({
        timeLabel,
        hour: targetHour,
        tempC: hTemp,
        humidity: hHumid,
        windSpeed: hWind,
        rainChance: hRain,
        isRaining,
        weatherCode: hCode,
        conditionLabel: hInterp.label,
        conditionIcon: getConditionEmoji(hInterp.condition, targetHour, isRaining),
        pressureStatus,
        pressureLevel,
        alertNote,
      });
    }
  }

  // Process 7 Days Daily Forecast
  const dailyItems: DailyForecastItem[] = [];
  const dailyDates = json.daily.time || [];
  const dailyMax = json.daily.temperature_2m_max || [];
  const dailyMin = json.daily.temperature_2m_min || [];
  const dailyRainSum = json.daily.precipitation_sum || [];
  const dailyRainProb = json.daily.precipitation_probability_max || [];
  const dailyWindMax = json.daily.wind_speed_10m_max || [];
  const dailyCodes = json.daily.weather_code || [];

  for (let d = 0; d < Math.min(7, dailyDates.length); d++) {
    const dateStr = dailyDates[d];
    const dateObj = new Date(dateStr);
    const dayOfWeek = ARABIC_DAYS[dateObj.getDay()];
    const dayLabel = d === 0 ? 'اليوم' : d === 1 ? 'غداً' : dayOfWeek;

    const maxT = Math.round(dailyMax[d] ?? currentTemp);
    const minT = Math.round(dailyMin[d] ?? currentTemp - 6);
    const rainSum = parseFloat((dailyRainSum[d] || 0).toFixed(1));
    const rainProb = Math.round(dailyRainProb[d] || 0);
    const windSpeedMax = Math.round(dailyWindMax[d] || 15);
    const code = dailyCodes[d] || 0;
    const interp = interpretWeatherCode(code);

    // Approximate average day humidity from hourly if available
    let avgHumid = Math.round(currentHumidity);
    const dayStartIdx = d * 24;
    if (hourlyHumids.length >= dayStartIdx + 24) {
      const slice = hourlyHumids.slice(dayStartIdx, dayStartIdx + 24);
      avgHumid = Math.round(slice.reduce((acc: number, val: number) => acc + val, 0) / slice.length);
    }

    let dayCond = interp.condition;
    if (rainProb >= 45 || rainSum >= 1.0) dayCond = 'rainy';
    else if (minT <= 14) dayCond = 'cold_wave';
    else if (maxT >= 35) dayCond = 'heat_wave';

    const farmAdvice = generateFarmAdvice(minT, maxT, rainProb, code);

    dailyItems.push({
      date: dateStr,
      dayName: dayLabel,
      maxTemp: maxT,
      minTemp: minT,
      precipitationSum: rainSum,
      rainProb,
      windSpeed: windSpeedMax,
      humidity: avgHumid,
      weatherCode: code,
      conditionLabel: interp.label,
      conditionKey: dayCond,
      farmAdvice,
    });
  }

  const result: WeatherData = {
    latitude: lat,
    longitude: lon,
    locationName,
    fetchedAt: Date.now(),
    current: {
      temp: currentTemp,
      apparentTemp: Math.round(json.current.apparent_temperature || currentTemp),
      humidity: currentHumidity,
      windSpeed: currentWind,
      precipitation: json.current.precipitation || 0,
      isRaining: currentRain,
      weatherCode: currentCode,
      conditionLabel: currentInterpretation.label,
      conditionKey,
    },
    hourly: hourlyItems,
    daily: dailyItems,
  };

  saveWeatherData(result);
  return result;
}

export class GeolocationPermissionError extends Error {
  code: number;
  constructor(message: string, code: number = 1) {
    super(message);
    this.name = 'GeolocationPermissionError';
    this.code = code;
  }
}

/**
 * Check geolocation permission status if supported
 */
export async function checkGeolocationPermission(): Promise<PermissionState | 'unsupported'> {
  if (navigator.permissions && navigator.permissions.query) {
    try {
      const result = await navigator.permissions.query({ name: 'geolocation' as PermissionName });
      return result.state;
    } catch {
      return 'unsupported';
    }
  }
  return 'unsupported';
}

/**
 * Fetch weather using device's real GPS Geolocation
 */
export async function fetchWeatherByGPS(): Promise<WeatherData> {
  if (!navigator.geolocation) {
    throw new GeolocationPermissionError('خاصية تحديد الموقع الجغرافي (GPS) غير مدعومة في هذا المتصفح', -1);
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const lat = position.coords.latitude;
          const lon = position.coords.longitude;
          const data = await fetchWeatherFromAPI(lat, lon);
          resolve(data);
        } catch (err: any) {
          reject(err);
        }
      },
      (geoError) => {
        let msg = 'تعذر الحصول على إحداثيات GPS من الجهاز';
        if (geoError.code === geoError.PERMISSION_DENIED) {
          msg = 'الهاتف أو المتصفح لم يمنح الإذن للوصول إلى الـ GPS. اضغط على "فتح إعدادات الإذن" لتفعيله فوراً، أو اختر مدينتك.';
        } else if (geoError.code === geoError.POSITION_UNAVAILABLE) {
          msg = 'إشارة الموقع غير متوفرة حالياً، يُرجى تفعيل الـ GPS / الموقع في الهاتف.';
        } else if (geoError.code === geoError.TIMEOUT) {
          msg = 'انتهت مهلة استجابة الـ GPS، يُرجى المحاولة ثانية.';
        }
        reject(new GeolocationPermissionError(msg, geoError.code));
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0, // Force fresh location reading
      }
    );
  });
}
