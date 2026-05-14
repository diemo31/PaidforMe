import React, { createContext, useState, useEffect, useContext, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logger } from '../utils/logger';
import { useGlobalContext } from './GlobalContext';

const MyAccountsContext = createContext();

export function MyAccountsProvider({ children }) {
  const { userProfile } = useGlobalContext();
  const phone = userProfile?.phoneNumber || '';
  const storageKey = `@my_accounts_${phone.replace(/[^0-9]/g, '').slice(-10)}`;

  const [accounts, setAccounts] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!phone) {
      setAccounts([]);
      setLoaded(true);
      return;
    }
    const load = async () => {
      try {
        const stored = await AsyncStorage.getItem(storageKey);
        if (stored) setAccounts(JSON.parse(stored));
      } catch (e) {
        logger.error('MyAccountsContext', 'Error loading', e);
      } finally {
        setLoaded(true);
      }
    };
    load();
  }, [storageKey, phone]);

  const persist = useCallback(async (list) => {
    if (!phone) return;
    try {
      await AsyncStorage.setItem(storageKey, JSON.stringify(list));
    } catch (e) {
      logger.error('MyAccountsContext', 'Error saving', e);
    }
  }, [storageKey, phone]);

  const addAccount = useCallback(async (entry) => {
    const newEntry = {
      ...entry,
      id: Date.now().toString() + Math.random().toString(36).substr(2, 6),
      createdAt: new Date().toLocaleString(),
    };
    const updated = [...accounts, newEntry];
    setAccounts(updated);
    await persist(updated);
    return newEntry;
  }, [accounts, persist]);

  const updateAccount = useCallback(async (id, fields) => {
    const updated = accounts.map(a => a.id === id ? { ...a, ...fields } : a);
    setAccounts(updated);
    await persist(updated);
  }, [accounts, persist]);

  const removeAccount = useCallback(async (id) => {
    const updated = accounts.filter(a => a.id !== id);
    setAccounts(updated);
    await persist(updated);
  }, [accounts, persist]);

  const getAccount = useCallback((id) => {
    return accounts.find(a => a.id === id) || null;
  }, [accounts]);

  return (
    <MyAccountsContext.Provider value={{
      accounts, loaded,
      addAccount, updateAccount, removeAccount, getAccount,
    }}>
      {children}
    </MyAccountsContext.Provider>
  );
}

export function useMyAccounts() {
  const ctx = useContext(MyAccountsContext);
  if (!ctx) throw new Error('useMyAccounts debe usarse dentro de MyAccountsProvider');
  return ctx;
}
