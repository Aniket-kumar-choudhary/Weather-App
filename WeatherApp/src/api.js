const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const GEOCODE_URL = 'https://geocoding-api.open-meteo.com/v1/search';
const REVERSE_URL = 'https://nominatim.openstreetmap.org/reverse';

async function getJson(url, options) {
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
}

export async function searchCities(query) {
  const q = query.trim();
  if (q.length < 2) return [];
  const data = await getJson(
    `${GEOCODE_URL}?name=${encodeURIComponent(q)}&count=8&language=en&format=json`
  );
  return (data.results || []).map((r) => ({
    id: String(r.id),
    name: r.name,
    region: r.admin1 || '',
    country: r.country || '',
    latitude: r.latitude,
    longitude: r.longitude,
  }));
}

export async function reverseGeocode(latitude, longitude) {
  try {
    const data = await getJson(
      `${REVERSE_URL}?format=jsonv2&zoom=10&lat=${latitude}&lon=${longitude}`,
      { headers: { Accept: 'application/json' } }
    );
    const a = data.address || {};
    return {
      name: a.city || a.town || a.village || a.suburb || a.county || 'Current location',
      region: a.state || '',
      country: a.country || '',
    };
  } catch {
    return { name: 'Current location', region: '', country: '' };
  }
}

export async function fetchWeather(latitude, longitude, units) {
  const temp = units === 'imperial' ? 'fahrenheit' : 'celsius';
  const wind = units === 'imperial' ? 'mph' : 'kmh';
  const params = [
    `latitude=${latitude}`,
    `longitude=${longitude}`,
    'current=temperature_2m,apparent_temperature,relative_humidity_2m,is_day,weather_code,wind_speed_10m,pressure_msl,precipitation',
    'hourly=temperature_2m,weather_code,precipitation_probability,is_day',
    'daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max',
    `temperature_unit=${temp}`,
    `wind_speed_unit=${wind}`,
    'timezone=auto',
    'forecast_days=7',
  ].join('&');
  const d = await getJson(`${FORECAST_URL}?${params}`);

  // Hourly: next 24 hours starting from the current hour (in the location's timezone).
  const nowKey = d.current.time.slice(0, 13); // "YYYY-MM-DDTHH"
  let start = d.hourly.time.findIndex((t) => t.slice(0, 13) === nowKey);
  if (start < 0) start = 0;
  const hourly = d.hourly.time.slice(start, start + 24).map((time, i) => ({
    time,
    temp: d.hourly.temperature_2m[start + i],
    code: d.hourly.weather_code[start + i],
    pop: d.hourly.precipitation_probability[start + i],
    isDay: d.hourly.is_day[start + i] === 1,
  }));

  const daily = d.daily.time.map((date, i) => ({
    date,
    code: d.daily.weather_code[i],
    max: d.daily.temperature_2m_max[i],
    min: d.daily.temperature_2m_min[i],
    pop: d.daily.precipitation_probability_max[i],
  }));

  return {
    current: {
      temp: d.current.temperature_2m,
      feelsLike: d.current.apparent_temperature,
      humidity: d.current.relative_humidity_2m,
      wind: d.current.wind_speed_10m,
      pressure: d.current.pressure_msl,
      precipitation: d.current.precipitation,
      code: d.current.weather_code,
      isDay: d.current.is_day === 1,
      time: d.current.time,
    },
    today: {
      sunrise: d.daily.sunrise[0],
      sunset: d.daily.sunset[0],
      uv: d.daily.uv_index_max[0],
    },
    hourly,
    daily,
    units: {
      temp: units === 'imperial' ? '°F' : '°C',
      wind: units === 'imperial' ? 'mph' : 'km/h',
    },
  };
}
