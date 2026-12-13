// WMO weather interpretation codes -> label, emoji, and background gradient colors.
const MAP = {
  0: ['Clear sky', '☀️', '🌙'],
  1: ['Mainly clear', '🌤️', '🌙'],
  2: ['Partly cloudy', '⛅', '☁️'],
  3: ['Overcast', '☁️', '☁️'],
  45: ['Fog', '🌫️', '🌫️'],
  48: ['Rime fog', '🌫️', '🌫️'],
  51: ['Light drizzle', '🌦️', '🌧️'],
  53: ['Drizzle', '🌦️', '🌧️'],
  55: ['Heavy drizzle', '🌧️', '🌧️'],
  56: ['Freezing drizzle', '🌧️', '🌧️'],
  57: ['Freezing drizzle', '🌧️', '🌧️'],
  61: ['Light rain', '🌦️', '🌧️'],
  63: ['Rain', '🌧️', '🌧️'],
  65: ['Heavy rain', '🌧️', '🌧️'],
  66: ['Freezing rain', '🌧️', '🌧️'],
  67: ['Freezing rain', '🌧️', '🌧️'],
  71: ['Light snow', '🌨️', '🌨️'],
  73: ['Snow', '❄️', '❄️'],
  75: ['Heavy snow', '❄️', '❄️'],
  77: ['Snow grains', '❄️', '❄️'],
  80: ['Rain showers', '🌦️', '🌧️'],
  81: ['Rain showers', '🌧️', '🌧️'],
  82: ['Violent showers', '⛈️', '⛈️'],
  85: ['Snow showers', '🌨️', '🌨️'],
  86: ['Heavy snow showers', '🌨️', '🌨️'],
  95: ['Thunderstorm', '⛈️', '⛈️'],
  96: ['Thunderstorm, hail', '⛈️', '⛈️'],
  99: ['Thunderstorm, heavy hail', '⛈️', '⛈️'],
};

export function describe(code, isDay = true) {
  const e = MAP[code] || ['Unknown', '❓', '❓'];
  return { label: e[0], icon: isDay ? e[1] : e[2] };
}

// Returns [top, bottom] gradient-ish colors (we use a two-layer View, no extra deps).
export function themeFor(code, isDay = true) {
  if (!isDay) return ['#0B1026', '#1E2A52'];
  if (code === 0 || code === 1) return ['#2F80ED', '#56CCF2'];
  if (code === 2 || code === 3) return ['#5B7C99', '#9DB4C8'];
  if (code === 45 || code === 48) return ['#7A8791', '#B0BAC1'];
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return ['#6C8EAD', '#C7DBEA'];
  if (code >= 95) return ['#2B3245', '#515B78'];
  return ['#3E5C76', '#748CAB']; // rain
}
