import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Location from 'expo-location';

import { fetchWeather, reverseGeocode, searchCities } from './src/api';
import { describe, themeFor } from './src/weatherCodes';
import { clock, dayLabel, hourLabel, round } from './src/format';
import { loadState, saveState } from './src/storage';

const CURRENT_ID = 'current';

export default function App() {
  const [ready, setReady] = useState(false);
  const [units, setUnits] = useState('metric');
  const [cities, setCities] = useState([]); // saved (searched) cities
  const [here, setHere] = useState(null); // device location city
  const [selectedId, setSelectedId] = useState(CURRENT_ID);
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const reqId = useRef(0);

  // ---- boot: load saved state + locate device ----
  useEffect(() => {
    (async () => {
      const saved = await loadState();
      if (saved) {
        setUnits(saved.units || 'metric');
        setCities(saved.cities || []);
        if (saved.selectedId) setSelectedId(saved.selectedId);
      }
      await locate(!saved);
      setReady(true);
    })();
  }, []);

  useEffect(() => {
    if (ready) saveState({ units, cities, selectedId });
  }, [ready, units, cities, selectedId]);

  const locate = async (selectIt) => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') throw new Error('denied');
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const { latitude, longitude } = pos.coords;
      const place = await reverseGeocode(latitude, longitude);
      setHere({ id: CURRENT_ID, ...place, latitude, longitude });
      if (selectIt) setSelectedId(CURRENT_ID);
    } catch {
      setHere(null);
      // No location: fall back to first saved city or open search.
      setSelectedId((id) => (id === CURRENT_ID ? null : id));
    }
  };

  const selected =
    selectedId === CURRENT_ID ? here : cities.find((c) => c.id === selectedId) || null;

  // ---- load weather whenever the selected city or units change ----
  const load = useCallback(
    async (isRefresh = false) => {
      if (!selected) return;
      const my = ++reqId.current;
      isRefresh ? setRefreshing(true) : setLoading(true);
      setError(null);
      try {
        const w = await fetchWeather(selected.latitude, selected.longitude, units);
        if (my === reqId.current) setWeather(w);
      } catch (e) {
        if (my === reqId.current)
          setError('Could not load weather. Check your connection and try again.');
      } finally {
        if (my === reqId.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [selected?.latitude, selected?.longitude, units]
  );

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  // If nothing is selectable after boot, guide the user to search.
  useEffect(() => {
    if (ready && !selected) {
      if (cities.length) setSelectedId(cities[0].id);
      else setSearchOpen(true);
    }
  }, [ready, selected, cities]);

  const addCity = (city) => {
    setCities((prev) => (prev.some((c) => c.id === city.id) ? prev : [...prev, city]));
    setSelectedId(city.id);
    setSearchOpen(false);
  };

  const removeCity = (city) => {
    Alert.alert('Remove city', `Remove ${city.name} from your list?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          setCities((prev) => prev.filter((c) => c.id !== city.id));
          if (selectedId === city.id) setSelectedId(here ? CURRENT_ID : null);
        },
      },
    ]);
  };

  const info = weather ? describe(weather.current.code, weather.current.isDay) : null;
  const [top, bottom] = weather
    ? themeFor(weather.current.code, weather.current.isDay)
    : ['#2F80ED', '#56CCF2'];
  const tabs = [...(here ? [here] : []), ...cities];

  return (
    <View style={[styles.root, { backgroundColor: top }]}>
      <StatusBar style="light" />
      <SafeAreaView style={styles.safe}>
        {/* City tabs + units */}
        <View style={styles.topBar}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabs}
          >
            {tabs.map((c) => (
              <Pressable
                key={c.id}
                onPress={() => setSelectedId(c.id)}
                onLongPress={c.id === CURRENT_ID ? undefined : () => removeCity(c)}
                style={[styles.tab, selectedId === c.id && styles.tabActive]}
              >
                <Text style={styles.tabText}>
                  {c.id === CURRENT_ID ? '📍 ' : ''}
                  {c.name}
                </Text>
              </Pressable>
            ))}
            <Pressable style={[styles.tab, styles.addTab]} onPress={() => setSearchOpen(true)}>
              <Text style={styles.tabText}>＋ Add</Text>
            </Pressable>
          </ScrollView>
          <Pressable
            style={styles.unitBtn}
            onPress={() => setUnits((u) => (u === 'metric' ? 'imperial' : 'metric'))}
          >
            <Text style={styles.unitText}>{units === 'metric' ? '°C' : '°F'}</Text>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                if (selectedId === CURRENT_ID) locate(false);
                load(true);
              }}
              tintColor="#fff"
            />
          }
        >
          {loading && !weather && <ActivityIndicator size="large" color="#fff" style={{ marginTop: 80 }} />}

          {error && (
            <View style={styles.card}>
              <Text style={styles.errorText}>{error}</Text>
              <Pressable style={styles.retry} onPress={() => load()}>
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            </View>
          )}

          {weather && selected && (
            <>
              {/* Hero */}
              <View style={styles.hero}>
                <Text style={styles.city}>{selected.name}</Text>
                <Text style={styles.region}>
                  {[selected.region, selected.country].filter(Boolean).join(', ')}
                </Text>
                <Text style={styles.icon}>{info.icon}</Text>
                <Text style={styles.temp}>
                  {round(weather.current.temp)}
                  <Text style={styles.deg}>{weather.units.temp}</Text>
                </Text>
                <Text style={styles.cond}>{info.label}</Text>
                <Text style={styles.hiLo}>
                  H: {round(weather.daily[0].max)}°  L: {round(weather.daily[0].min)}°
                </Text>
              </View>

              {/* Hourly */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>HOURLY FORECAST</Text>
                <FlatList
                  data={weather.hourly}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyExtractor={(h) => h.time}
                  renderItem={({ item, index }) => (
                    <View style={styles.hour}>
                      <Text style={styles.hourText}>{hourLabel(item.time, index)}</Text>
                      <Text style={styles.hourIcon}>{describe(item.code, item.isDay).icon}</Text>
                      <Text style={styles.hourPop}>
                        {item.pop > 0 ? `💧${item.pop}%` : ' '}
                      </Text>
                      <Text style={styles.hourTemp}>{round(item.temp)}°</Text>
                    </View>
                  )}
                />
              </View>

              {/* 7-day */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>7-DAY FORECAST</Text>
                {weather.daily.map((d, i) => {
                  const min = Math.min(...weather.daily.map((x) => x.min));
                  const max = Math.max(...weather.daily.map((x) => x.max));
                  const span = max - min || 1;
                  const left = ((d.min - min) / span) * 100;
                  const width = ((d.max - d.min) / span) * 100;
                  return (
                    <View key={d.date} style={styles.dayRow}>
                      <Text style={styles.dayName}>{dayLabel(d.date, i)}</Text>
                      <Text style={styles.dayIcon}>{describe(d.code).icon}</Text>
                      <Text style={styles.dayPop}>{d.pop > 0 ? `${d.pop}%` : ''}</Text>
                      <Text style={styles.dayMin}>{round(d.min)}°</Text>
                      <View style={styles.bar}>
                        <View
                          style={[styles.barFill, { left: `${left}%`, width: `${Math.max(width, 6)}%` }]}
                        />
                      </View>
                      <Text style={styles.dayMax}>{round(d.max)}°</Text>
                    </View>
                  );
                })}
              </View>

              {/* Details grid */}
              <View style={styles.grid}>
                <Detail label="FEELS LIKE" value={`${round(weather.current.feelsLike)}°`} />
                <Detail label="HUMIDITY" value={`${weather.current.humidity}%`} />
                <Detail label="WIND" value={`${round(weather.current.wind)} ${weather.units.wind}`} />
                <Detail label="PRESSURE" value={`${round(weather.current.pressure)} hPa`} />
                <Detail label="UV INDEX" value={round(weather.today.uv)} />
                <Detail label="PRECIPITATION" value={`${weather.current.precipitation} mm`} />
                <Detail label="SUNRISE" value={clock(weather.today.sunrise)} />
                <Detail label="SUNSET" value={clock(weather.today.sunset)} />
              </View>

              <Text style={styles.footer}>
                Weather data by Open-Meteo.com · Long-press a city tab to remove it
              </Text>
            </>
          )}
        </ScrollView>
      </SafeAreaView>

      <SearchModal visible={searchOpen} onClose={() => setSearchOpen(false)} onPick={addCity} />
    </View>
  );
}

function Detail({ label, value }) {
  return (
    <View style={[styles.card, styles.detail]}>
      <Text style={styles.cardTitle}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

function SearchModal({ visible, onClose, onPick }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  // Debounced search
  useEffect(() => {
    if (!visible) return;
    if (q.trim().length < 2) {
      setResults([]);
      setErr(null);
      return;
    }
    setBusy(true);
    const t = setTimeout(async () => {
      try {
        setResults(await searchCities(q));
        setErr(null);
      } catch {
        setErr('Search failed. Check your connection.');
      } finally {
        setBusy(false);
      }
    }, 350);
    return () => clearTimeout(t);
  }, [q, visible]);

  useEffect(() => {
    if (!visible) {
      setQ('');
      setResults([]);
    }
  }, [visible]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.modal}>
        <View style={styles.searchRow}>
          <TextInput
            style={styles.input}
            placeholder="Search city…"
            placeholderTextColor="#8A94A6"
            value={q}
            onChangeText={setQ}
            autoFocus
            autoCorrect={false}
            returnKeyType="search"
          />
          <Pressable
            onPress={() => {
              Keyboard.dismiss();
              onClose();
            }}
          >
            <Text style={styles.cancel}>Cancel</Text>
          </Pressable>
        </View>
        {busy && <ActivityIndicator style={{ marginTop: 16 }} />}
        {err && <Text style={styles.searchMsg}>{err}</Text>}
        {!busy && !err && q.trim().length >= 2 && results.length === 0 && (
          <Text style={styles.searchMsg}>No cities found.</Text>
        )}
        <FlatList
          data={results}
          keyExtractor={(c) => c.id}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <Pressable style={styles.result} onPress={() => onPick(item)}>
              <Text style={styles.resultName}>{item.name}</Text>
              <Text style={styles.resultSub}>
                {[item.region, item.country].filter(Boolean).join(', ')}
              </Text>
            </Pressable>
          )}
        />
      </SafeAreaView>
    </Modal>
  );
}

const glass = 'rgba(255,255,255,0.18)';
const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1, paddingTop: Platform.OS === 'android' ? 36 : 0 },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingRight: 12, paddingTop: 8 },
  tabs: { paddingHorizontal: 12, gap: 8, alignItems: 'center' },
  tab: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.12)' },
  tabActive: { backgroundColor: 'rgba(255,255,255,0.35)' },
  addTab: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.5)', backgroundColor: 'transparent' },
  tabText: { color: '#fff', fontWeight: '600' },
  unitBtn: { backgroundColor: glass, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8 },
  unitText: { color: '#fff', fontWeight: '700' },
  scroll: { padding: 16, paddingBottom: 40 },
  hero: { alignItems: 'center', paddingVertical: 24 },
  city: { color: '#fff', fontSize: 32, fontWeight: '700' },
  region: { color: 'rgba(255,255,255,0.8)', fontSize: 15, marginTop: 2 },
  icon: { fontSize: 72, marginTop: 12 },
  temp: { color: '#fff', fontSize: 88, fontWeight: '200', lineHeight: 96 },
  deg: { fontSize: 36, fontWeight: '300' },
  cond: { color: '#fff', fontSize: 22, fontWeight: '500' },
  hiLo: { color: 'rgba(255,255,255,0.85)', fontSize: 17, marginTop: 6 },
  card: { backgroundColor: glass, borderRadius: 20, padding: 16, marginBottom: 12 },
  cardTitle: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '700', letterSpacing: 0.8, marginBottom: 10 },
  hour: { alignItems: 'center', width: 62 },
  hourText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  hourIcon: { fontSize: 26, marginVertical: 6 },
  hourPop: { color: '#BDE3FF', fontSize: 11, height: 14 },
  hourTemp: { color: '#fff', fontSize: 17, fontWeight: '600', marginTop: 2 },
  dayRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  dayName: { color: '#fff', width: 56, fontSize: 16, fontWeight: '600' },
  dayIcon: { width: 34, fontSize: 22 },
  dayPop: { color: '#BDE3FF', width: 38, fontSize: 12 },
  dayMin: { color: 'rgba(255,255,255,0.7)', width: 34, textAlign: 'right', fontSize: 16 },
  bar: { flex: 1, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.2)', marginHorizontal: 8 },
  barFill: { position: 'absolute', top: 0, bottom: 0, borderRadius: 3, backgroundColor: '#FFD66B' },
  dayMax: { color: '#fff', width: 34, fontSize: 16, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  detail: { width: '48.5%', marginBottom: 12 },
  detailValue: { color: '#fff', fontSize: 24, fontWeight: '600' },
  footer: { color: 'rgba(255,255,255,0.6)', textAlign: 'center', fontSize: 12, marginTop: 8 },
  errorText: { color: '#fff', fontSize: 15, marginBottom: 12 },
  retry: { alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.3)', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 8 },
  retryText: { color: '#fff', fontWeight: '700' },
  modal: { flex: 1, backgroundColor: '#fff', paddingTop: Platform.OS === 'android' ? 36 : 0 },
  searchRow: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12 },
  input: { flex: 1, backgroundColor: '#F0F2F5', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: '#111' },
  cancel: { color: '#2F80ED', fontSize: 16, fontWeight: '600' },
  searchMsg: { textAlign: 'center', color: '#6B7280', marginTop: 24 },
  result: { paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E5E7EB' },
  resultName: { fontSize: 17, fontWeight: '600', color: '#111' },
  resultSub: { fontSize: 14, color: '#6B7280', marginTop: 2 },
});
