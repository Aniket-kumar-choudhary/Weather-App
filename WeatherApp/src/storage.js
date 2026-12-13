import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'weather-app-state-v1';

export async function loadState() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return null;
}

export async function saveState(state) {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(state));
  } catch {}
}
