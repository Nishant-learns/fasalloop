import { BIHAR_DISTRICTS } from './crops.js';

const WEATHER_CACHE_KEY = 'fasalloop_weather_cache_v2';

export function evaluateWeatherWindows(current, daily) {
  const wind = current?.wind_speed_10m ?? 0;
  const humidity = current?.relative_humidity_2m ?? 60;
  const rainNext48h = (daily?.precipitation_sum?.[0] || 0) + (daily?.precipitation_sum?.[1] || 0);
  const maxRainProb = Math.max(
    daily?.precipitation_probability_max?.[0] || 0,
    daily?.precipitation_probability_max?.[1] || 0
  );

  const spraySafe = rainNext48h < 2 && maxRainProb < 45 && wind < 15;
  const drySafe = rainNext48h < 1 && humidity < 78;

  return {
    rainNext48h: Math.round(rainNext48h * 10) / 10,
    maxRainProb48h: maxRainProb,
    sprayWindow: spraySafe
      ? {
          status: 'GOOD',
          label: 'Calm Window for Field Operations',
          detail: `Wind ${wind} km/h, 48h rain chance ≤${maxRainProb}%.`,
        }
      : {
          status: 'CAUTION',
          label: 'Wait — Rain or Wind Risk',
          detail: `Rain probability up to ${maxRainProb}% (${rainNext48h.toFixed(1)} mm) / wind ${wind} km/h.`,
        },
    dryingWindow: drySafe
      ? {
          status: 'GOOD',
          label: 'Favorable Sun-Drying Conditions',
          detail: `Humidity ${humidity}%, low 48h rain forecast.`,
        }
      : {
          status: 'CAUTION',
          label: 'High Humidity / Rain Risk for Drying',
          detail: `Humidity ${humidity}% and ${rainNext48h.toFixed(1)} mm rain forecast — keep covers ready.`,
        },
  };
}

export async function fetchDistrictWeather({ districtName = 'Katihar', customCoords = null }) {
  const coords = customCoords || BIHAR_DISTRICTS[districtName] || BIHAR_DISTRICTS.Katihar;
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}` +
    `&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max` +
    `&forecast_days=7&timezone=Asia%2FKolkata`;

  const resp = await fetch(url);
  if (!resp.ok) throw new Error('Weather service unavailable');
  const data = await resp.json();

  const payload = {
    source: 'Open-Meteo Forecast API',
    locationLabel: customCoords ? `Live GPS (${coords.lat.toFixed(2)}, ${coords.lon.toFixed(2)})` : coords.name,
    coords,
    fetchedAt: new Date().toISOString(),
    current: data.current,
    daily: data.daily,
    windows: evaluateWeatherWindows(data.current, data.daily),
  };

  try {
    localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }

  return payload;
}

export function loadCachedWeather() {
  try {
    const raw = localStorage.getItem(WEATHER_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
