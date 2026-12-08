import { fetchJson, roundNum } from '../utils.mjs';

const WMO_CODES = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Depositing rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  71: 'Slight snowfall',
  73: 'Moderate snowfall',
  75: 'Heavy snowfall',
  80: 'Slight rain showers',
  81: 'Moderate rain showers',
  82: 'Violent rain showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with slight hail',
  99: 'Thunderstorm with heavy hail',
};

export async function handleWeatherForecast(params) {
  const location = String(params.location || params.city || '').trim();
  const windowHours = Math.min(Math.max(Number(params.window_hours || 24), 1), 168);

  if (!location) {
    return {
      statusCode: 400,
      body: { error: { code: 'MISSING_LOCATION', message: 'A city or place name is required.' } },
    };
  }

  try {
    const geo = await fetchJson(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(location)}&count=1&language=en&format=json`,
      { timeoutMs: 6000 }
    );
    const place = geo?.results?.[0];
    if (!place) {
      return {
        statusCode: 404,
        body: { error: { code: 'LOCATION_NOT_FOUND', message: `Location "${location}" not found.` } },
      };
    }

    const forecastDays = Math.min(7, Math.max(1, Math.ceil(windowHours / 24) + 1));
    const wx = await fetchJson(
      `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&hourly=temperature_2m,precipitation_probability,weather_code,wind_speed_10m&forecast_days=${forecastDays}&timezone=UTC`,
      { timeoutMs: 6000 }
    );

    const temps = (wx?.hourly?.temperature_2m || []).slice(0, windowHours);
    const precips = (wx?.hourly?.precipitation_probability || []).slice(0, windowHours);
    const codes = (wx?.hourly?.weather_code || []).slice(0, windowHours);
    const winds = (wx?.hourly?.wind_speed_10m || []).slice(0, windowHours);

    if (temps.length === 0) {
      throw new Error('Empty forecast series from Open-Meteo');
    }

    const tempMaxC = roundNum(Math.max(...temps), 2);
    const tempMinC = roundNum(Math.min(...temps), 2);
    const peakPrecip = precips.length ? Math.max(...precips) : 0;
    const maxWindKmh = winds.length ? roundNum(Math.max(...winds), 2) : null;

    // Pick most severe / representative weather code in the window
    const dominantCode = codes.length ? Math.max(...codes) : 0;
    const condition = WMO_CODES[dominantCode] || `Weather code ${dominantCode}`;

    const resolvedName = [place.name, place.admin1, place.country].filter(Boolean).join(', ');
    return {
      statusCode: 200,
      body: {
        location: resolvedName,
        when: `Next ${windowHours} hours (UTC)`,
        temp_max_c: tempMaxC,
        temp_min_c: tempMinC,
        precipitation_probability_pct: peakPrecip,
        wind_max_kmh: maxWindKmh,
        condition,
        latitude: place.latitude,
        longitude: place.longitude,
        source: 'open-meteo',
        as_of: new Date().toISOString(),
      },
    };
  } catch (err) {
    return {
      statusCode: 502,
      body: { error: { code: 'WEATHER_UPSTREAM_ERROR', message: err.message } },
    };
  }
}
