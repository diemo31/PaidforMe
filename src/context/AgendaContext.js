import React, { createContext, useState, useEffect, useContext, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logger } from '../utils/logger';

const AgendaContext = createContext();
const AGENDA_KEY = '@recipients_agenda';

export function AgendaProvider({ children }) {
  const [recipients, setRecipients] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const stored = await AsyncStorage.getItem(AGENDA_KEY);
        if (stored) setRecipients(JSON.parse(stored));
      } catch (e) {
        logger.error('AgendaContext', 'Error loading agenda', e);
      } finally {
        setLoaded(true);
      }
    };
    load();
  }, []);

  const persist = useCallback(async (list) => {
    try {
      await AsyncStorage.setItem(AGENDA_KEY, JSON.stringify(list));
    } catch (e) {
      logger.error('AgendaContext', 'Error saving agenda', e);
    }
  }, []);

  const addRecipient = useCallback(async (entry) => {
    const newEntry = {
      ...entry,
      id: Date.now().toString() + Math.random().toString(36).substr(2, 6),
      createdAt: new Date().toLocaleString(),
    };
    const updated = [...recipients, newEntry];
    setRecipients(updated);
    await persist(updated);
    return newEntry;
  }, [recipients, persist]);

  const updateRecipient = useCallback(async (id, updatedFields) => {
    const updated = recipients.map(r => r.id === id ? { ...r, ...updatedFields } : r);
    setRecipients(updated);
    await persist(updated);
  }, [recipients, persist]);

  const removeRecipient = useCallback(async (id) => {
    const updated = recipients.filter(r => r.id !== id);
    setRecipients(updated);
    await persist(updated);
  }, [recipients, persist]);

  const getRecipient = useCallback((id) => {
    return recipients.find(r => r.id === id) || null;
  }, [recipients]);

  return (
    <AgendaContext.Provider value={{
      recipients,
      loaded,
      addRecipient,
      updateRecipient,
      removeRecipient,
      getRecipient,
    }}>
      {children}
    </AgendaContext.Provider>
  );
}

export function useAgenda() {
  const ctx = useContext(AgendaContext);
  if (!ctx) throw new Error('useAgenda debe usarse dentro de AgendaProvider');
  return ctx;
}
