import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

let SERVER_BASE = null;

const getServerIP = () => {
  if (SERVER_BASE) return SERVER_BASE;
  try {
    const hostUri = Constants.expoConfig?.hostUri || Constants.manifest?.hostUri;
    if (hostUri) {
      const ip = hostUri.split(':')[0];
      SERVER_BASE = `http://${ip}:3456`;
      return SERVER_BASE;
    }
  } catch (_) {}
  return null;
};

const serverFetch = async (url, options) => {
  try {
    const res = await fetch(url, { ...options, signal: AbortSignal.timeout(500) });
    if (!res.ok) return null;
    return res.json();
  } catch (_) {
    return null;
  }
};

export const getItem = async (key) => {
  const base = getServerIP();
  if (base) {
    const data = await serverFetch(`${base}/api/data?key=${encodeURIComponent(key)}`);
    if (data && data.value) return data.value;
  }
  return AsyncStorage.getItem(key);
};

export const setItem = async (key, value) => {
  const base = getServerIP();
  if (base) {
    const ok = await serverFetch(`${base}/api/data`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, value }),
    });
    if (ok) return;
  }
  return AsyncStorage.setItem(key, value);
};

export const removeItem = async (key) => {
  const base = getServerIP();
  if (base) {
    const ok = await serverFetch(`${base}/api/data?key=${encodeURIComponent(key)}`, { method: 'DELETE' });
    if (ok) return;
  }
  return AsyncStorage.removeItem(key);
};

export const clear = async () => {
  return AsyncStorage.clear();
};

export default { getItem, setItem, removeItem, clear };
