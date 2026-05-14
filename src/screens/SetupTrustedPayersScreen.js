import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView,
  Alert, ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useGlobalContext } from '../context/GlobalContext';
import { normalizePhone } from '../utils/phoneUtils';

export default function SetupTrustedPayersScreen({ route, navigation }) {
  const { userProfile, usersDb } = useGlobalContext();
  const age = route?.params?.age || userProfile?.age || 0;
  const phoneNumber = route?.params?.phoneNumber || userProfile?.phoneNumber || '';

  const [trustedPayers, setTrustedPayers] = useState([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(true);

  const storageKey = `@trusted_payers_${normalizePhone(phoneNumber)}`;

  const loadPayers = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(storageKey);
      if (stored) {
        setTrustedPayers(JSON.parse(stored));
      }
    } catch (e) {
      console.warn('Error loading trusted payers', e);
    } finally {
      setLoading(false);
    }
  }, [storageKey]);

  useEffect(() => {
    loadPayers();
  }, [loadPayers]);

  const savePayers = async (payers) => {
    setTrustedPayers(payers);
    await AsyncStorage.setItem(storageKey, JSON.stringify(payers));
  };

  const handleRemovePayer = (index) => {
    const updated = trustedPayers.filter((_, i) => i !== index);
    savePayers(updated);
  };

  const handleAddManual = async () => {
    if (!newName.trim()) {
      Alert.alert('Error', 'Ingresa un nombre');
      return;
    }
    if (!newPhone.trim() || newPhone.replace(/\D/g, '').length < 6) {
      Alert.alert('Error', 'Ingresa un teléfono válido');
      return;
    }
    if (trustedPayers.length >= 2) {
      Alert.alert('Límite alcanzado', 'Máximo 2 pagadores de confianza');
      return;
    }

    setAdding(true);
    const payer = {
      name: newName.trim(),
      phone: newPhone.replace(/\D/g, ''),
      status: 'pending',
      addedAt: new Date().toISOString(),
    };

    const updated = [...trustedPayers, payer];
    await savePayers(updated);
    setNewName('');
    setNewPhone('');
    setShowAddForm(false);

    setTimeout(async () => {
      const accepted = updated.map(p =>
        p.phone === payer.phone ? { ...p, status: 'accepted' } : p
      );
      await savePayers(accepted);
      Alert.alert('Invitación aceptada', `${payer.name} ha aceptado la invitación.`);
      setAdding(false);
    }, 3000);
  };

  const handleAddFromContacts = () => {
    navigation.navigate('ContactPicker', {
      onSelect: (contact) => {
        if (trustedPayers.length >= 2) {
          Alert.alert('Límite alcanzado', 'Máximo 2 pagadores de confianza');
          return;
        }
        const exists = trustedPayers.some(
          p => normalizePhone(p.phone) === normalizePhone(contact.phone)
        );
        if (exists) {
          Alert.alert('Ya existe', 'Este contacto ya está en tu lista.');
          return;
        }
        const payer = {
          name: contact.name,
          phone: contact.phone,
          status: 'pending',
          addedAt: new Date().toISOString(),
        };
        const updated = [...trustedPayers, payer];
        savePayers(updated);

        setTimeout(async () => {
          const accepted = updated.map(p =>
            p.phone === payer.phone ? { ...p, status: 'accepted' } : p
          );
          await savePayers(accepted);
          Alert.alert('Invitación aceptada', `${payer.name} ha aceptado la invitación.`);
        }, 3000);
      }
    });
  };

  const handleContinue = () => {
    navigation.replace('Dashboard', { age, phoneNumber });
  };

  const tutorName = userProfile?.parentPhone
    ? Object.values(usersDb).find(
        u => normalizePhone(u.phoneNumber) === normalizePhone(userProfile.parentPhone)
      )?.name || 'Tutor'
    : '';

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#1e3a8a" />
        </View>
      </SafeAreaView>
    );
  }

  if (userProfile?.membershipType === 'minor' || age < 13) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.headerCard}>
            <Ionicons name="shield-checkmark" size={48} color="#1e3a8a" />
            <Text style={styles.title}>Tu Tutor</Text>
            <Text style={styles.subtitle}>
              Eres menor de 13 años. Tu cuenta está vinculada a un adulto responsable.
            </Text>
          </View>
          <View style={styles.tutorCard}>
            <View style={styles.tutorAvatar}>
              <Text style={styles.tutorAvatarText}>
                {(tutorName || userProfile?.parentPhone || 'T')[0]}
              </Text>
            </View>
            <View style={styles.tutorInfo}>
              <Text style={styles.tutorLabel}>Adulto Responsable</Text>
              <Text style={styles.tutorName}>{tutorName || 'Vinculado'}</Text>
              <Text style={styles.tutorPhone}>{userProfile?.parentPhone || ''}</Text>
            </View>
            <Ionicons name="checkmark-circle" size={24} color="#10b981" />
          </View>
          <TouchableOpacity style={styles.continueButton} onPress={handleContinue}>
            <Text style={styles.continueButtonText}>Continuar al Dashboard</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.headerCard}>
          <Ionicons name="people-outline" size={48} color="#1e3a8a" />
          <Text style={styles.title}>Pagadores de Confianza</Text>
          <Text style={styles.subtitle}>
            Agrega hasta 2 personas de confianza que puedan pagar tus solicitudes.
          </Text>
        </View>

        {trustedPayers.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="person-add-outline" size={64} color="#cbd5e1" />
            <Text style={styles.emptyText}>No tienes pagadores agregados</Text>
            <Text style={styles.emptyHint}>
              Agrega familiares o amigos de confianza
            </Text>
          </View>
        ) : (
          trustedPayers.map((payer, index) => (
            <View key={index} style={styles.payerCard}>
              <View style={styles.payerAvatar}>
                <Text style={styles.payerAvatarText}>{payer.name[0]}</Text>
              </View>
              <View style={styles.payerInfo}>
                <Text style={styles.payerName}>{payer.name}</Text>
                <Text style={styles.payerPhone}>{payer.phone}</Text>
              </View>
              <View style={styles.payerStatus}>
                <View style={[
                  styles.statusBadge,
                  payer.status === 'accepted' ? styles.statusAccepted : styles.statusPending
                ]}>
                  <Text style={[
                    styles.statusText,
                    payer.status === 'accepted' ? styles.statusTextAccepted : styles.statusTextPending
                  ]}>
                    {payer.status === 'accepted' ? 'Aceptado' : 'Pendiente'}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.removeButton}
                onPress={() => handleRemovePayer(index)}
              >
                <Ionicons name="close-circle" size={24} color="#ef4444" />
              </TouchableOpacity>
            </View>
          ))
        )}

        {trustedPayers.length < 2 && !showAddForm && (
          <View style={styles.addButtonsRow}>
            <TouchableOpacity
              style={styles.addButton}
              onPress={handleAddFromContacts}
            >
              <Ionicons name="contacts-outline" size={20} color="white" />
              <Text style={styles.addButtonText}>Desde Contactos</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.addButton, styles.addButtonSecondary]}
              onPress={() => setShowAddForm(true)}
            >
              <Ionicons name="create-outline" size={20} color="white" />
              <Text style={styles.addButtonText}>Manual</Text>
            </TouchableOpacity>
          </View>
        )}

        {showAddForm && (
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>Agregar Pagador Manualmente</Text>
            <TextInput
              style={styles.input}
              placeholder="Nombre completo"
              value={newName}
              onChangeText={setNewName}
            />
            <TextInput
              style={styles.input}
              placeholder="Teléfono"
              keyboardType="phone-pad"
              value={newPhone}
              onChangeText={setNewPhone}
            />
            <View style={styles.formButtons}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => {
                  setShowAddForm(false);
                  setNewName('');
                  setNewPhone('');
                }}
              >
                <Text style={styles.cancelButtonText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.addButton, { flex: 1 }]}
                onPress={handleAddManual}
                disabled={adding}
              >
                {adding ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <Text style={styles.addButtonText}>Agregar y Enviar Invitación</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}

        <TouchableOpacity style={styles.continueButton} onPress={handleContinue}>
          <Text style={styles.continueButtonText}>Continuar al Dashboard</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  container: { padding: 20, paddingBottom: 40 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  headerCard: { alignItems: 'center', marginBottom: 24, marginTop: 10 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#1e3a8a', marginTop: 10 },
  subtitle: { fontSize: 14, color: '#64748b', textAlign: 'center', marginTop: 6, lineHeight: 20 },
  tutorCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: 'white',
    borderRadius: 16, padding: 16, marginBottom: 24, elevation: 2,
    borderWidth: 1, borderColor: '#e2e8f0',
  },
  tutorAvatar: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: '#1e3a8a',
    justifyContent: 'center', alignItems: 'center', marginRight: 12,
  },
  tutorAvatarText: { color: 'white', fontSize: 20, fontWeight: 'bold' },
  tutorInfo: { flex: 1 },
  tutorLabel: { fontSize: 12, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 1 },
  tutorName: { fontSize: 16, fontWeight: 'bold', color: '#1e293b', marginTop: 2 },
  tutorPhone: { fontSize: 13, color: '#64748b', marginTop: 2 },
  emptyState: { alignItems: 'center', paddingVertical: 40 },
  emptyText: { fontSize: 16, color: '#64748b', marginTop: 12, fontWeight: '600' },
  emptyHint: { fontSize: 13, color: '#94a3b8', marginTop: 4 },
  payerCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: 'white',
    borderRadius: 16, padding: 14, marginBottom: 10, elevation: 2,
    borderWidth: 1, borderColor: '#e2e8f0',
  },
  payerAvatar: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: '#1e3a8a',
    justifyContent: 'center', alignItems: 'center', marginRight: 12,
  },
  payerAvatarText: { color: 'white', fontSize: 18, fontWeight: 'bold' },
  payerInfo: { flex: 1 },
  payerName: { fontSize: 15, fontWeight: 'bold', color: '#1e293b' },
  payerPhone: { fontSize: 13, color: '#64748b', marginTop: 2 },
  payerStatus: { marginRight: 8 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusAccepted: { backgroundColor: '#d1fae5' },
  statusPending: { backgroundColor: '#fef3c7' },
  statusText: { fontSize: 12, fontWeight: 'bold' },
  statusTextAccepted: { color: '#065f46' },
  statusTextPending: { color: '#92400e' },
  removeButton: { padding: 4 },
  addButtonsRow: { flexDirection: 'row', gap: 12, marginTop: 8 },
  addButton: {
    flex: 1, flexDirection: 'row', backgroundColor: '#1e3a8a',
    paddingVertical: 14, borderRadius: 12, justifyContent: 'center',
    alignItems: 'center', gap: 8,
  },
  addButtonSecondary: { backgroundColor: '#f59e0b' },
  addButtonText: { color: 'white', fontWeight: 'bold', fontSize: 14 },
  formCard: {
    backgroundColor: 'white', borderRadius: 16, padding: 16, marginTop: 12,
    elevation: 2, borderWidth: 1, borderColor: '#e2e8f0',
  },
  formTitle: { fontSize: 16, fontWeight: 'bold', color: '#1e293b', marginBottom: 12 },
  input: {
    backgroundColor: '#f1f5f9', borderRadius: 12, padding: 14, fontSize: 15,
    borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 10,
  },
  formButtons: { flexDirection: 'row', gap: 12, marginTop: 4 },
  cancelButton: {
    paddingVertical: 14, paddingHorizontal: 20, borderRadius: 12,
    borderWidth: 1, borderColor: '#e2e8f0', justifyContent: 'center',
  },
  cancelButtonText: { color: '#64748b', fontWeight: 'bold', fontSize: 14 },
  continueButton: {
    backgroundColor: '#10b981', paddingVertical: 16, borderRadius: 12,
    alignItems: 'center', marginTop: 24, elevation: 2,
  },
  continueButtonText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
});
