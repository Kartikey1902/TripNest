export interface WeatherDay {
  date: string;
  code: number;
  tempMax: number;
  tempMin: number;
  precipProb: number;
}

export interface WeatherForecast {
  currentTemp: number;
  humidity: number;
  windKmh: number;
  currentCode: number;
  days: WeatherDay[];
}

export interface WeatherMeta {
  label: string;
  emoji: string;
  tip: string;
}

export function getOpenMeteoUrl(latitude: number, longitude: number): string {
  const params = new URLSearchParams({
    latitude: latitude.toFixed(4),
    longitude: longitude.toFixed(4),
    current: 'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    timezone: 'Asia/Kolkata',
    forecast_days: '5',
  });
  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
}

export function decodeWmoWeather(code: number): WeatherMeta {
  if (code === 0) {
    return { label: 'Clear Sky', emoji: '☀️', tip: 'Great visibility for sunrises, viewpoints, and outdoor walks.' };
  }
  if (code === 1 || code === 2) {
    return { label: 'Partly Cloudy', emoji: '⛅', tip: 'Comfortable sightseeing weather — carry light sun protection.' };
  }
  if (code === 3) {
    return { label: 'Overcast', emoji: '☁️', tip: 'Soft diffused light for heritage spots and city exploration.' };
  }
  if (code === 45 || code === 48) {
    return { label: 'Misty / Foggy', emoji: '🌫️', tip: 'Check morning highway or train schedules before early departures.' };
  }
  if (code >= 51 && code <= 57) {
    return { label: 'Light Drizzle', emoji: '🌦️', tip: 'Pack a compact umbrella or light rain jacket.' };
  }
  if (code >= 61 && code <= 67) {
    return { label: 'Rain', emoji: '🌧️', tip: 'Keep waterproof bags handy and buffer extra transit time.' };
  }
  if (code >= 71 && code <= 77) {
    return { label: 'Snowfall', emoji: '❄️', tip: 'Bundle up with thermal layers and confirm road status.' };
  }
  if (code >= 80 && code <= 82) {
    return { label: 'Rain Showers', emoji: '🌦️', tip: 'Short bursts of rain possible — favour covered stops midday.' };
  }
  if (code >= 95) {
    return { label: 'Thunderstorm', emoji: '⛈️', tip: 'Avoid exposed ridges, boats, or treks during active lightning.' };
  }
  return { label: 'Pleasant', emoji: '🌤️', tip: 'Good day to explore at a comfortable pace.' };
}

export function parseOpenMeteoResponse(raw: unknown): WeatherForecast | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as {
    current?: {
      temperature_2m?: number;
      relative_humidity_2m?: number;
      wind_speed_10m?: number;
      weather_code?: number;
    };
    daily?: {
      time?: string[];
      weather_code?: number[];
      temperature_2m_max?: number[];
      temperature_2m_min?: number[];
      precipitation_probability_max?: number[];
    };
  };

  if (!obj.current || !obj.daily?.time?.length) return null;

  const days: WeatherDay[] = obj.daily.time.slice(0, 5).map((date, i) => ({
    date,
    code: Number(obj.daily?.weather_code?.[i] ?? 0),
    tempMax: Math.round(Number(obj.daily?.temperature_2m_max?.[i] ?? 0)),
    tempMin: Math.round(Number(obj.daily?.temperature_2m_min?.[i] ?? 0)),
    precipProb: Math.round(Number(obj.daily?.precipitation_probability_max?.[i] ?? 0)),
  }));

  return {
    currentTemp: Math.round(Number(obj.current.temperature_2m ?? 0)),
    humidity: Math.round(Number(obj.current.relative_humidity_2m ?? 0)),
    windKmh: Math.round(Number(obj.current.wind_speed_10m ?? 0)),
    currentCode: Number(obj.current.weather_code ?? 0),
    days,
  };
}

export function formatShortWeekday(isoDate: string, index: number): string {
  if (index === 0) return 'Today';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-IN', { weekday: 'short' });
}
