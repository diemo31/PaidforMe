import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, TextInput, FlatList,
  Dimensions, ActivityIndicator, Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../services/LocalStorage';
import { parsePhoneNumber, isValidPhoneNumber } from 'libphonenumber-js';
import { useGlobalContext } from '../context/GlobalContext';
import { normalizePhone } from '../utils/phoneUtils';

const { width } = Dimensions.get('window');

export default function SelectPayerScreen({ route, navigation }) {
  const { userProfile, usersDb, addRequest, addRequesterPoints } = useGlobalContext();
  const { paymentData } = route.params || {};
  const [recentPayers, setRecentPayers] = useState([]);
  const [manualPhone, setManualPhone] = useState('');
  const [manualName, setManualName] = useState('');
  const [loading, setLoading] = useState(false);
  const [showManualForm, setShowManualForm] = useState(false);
  const [errors, setErrors] = useState({});

  const isMinor = userProfile?.membershipType === 'minor';
  const tutorPhone = userProfile?.parentPhone || '';

  useEffect(() => {
    if (!isMinor && userProfile?.phoneNumber) {
      loadRecentPayers();
    }
  }, [userProfile]);

  const loadRecentPayers = async () => {
    try {
      const key = `@recent_payers_${normalizePhone(userProfile.phoneNumber)}`;
      const stored = await AsyncStorage.getItem(key);
      if (stored) {
        setRecentPayers(JSON.parse(stored));
      }
    } catch (e) {
      // ignore
    }
  };

  const saveRecentPayer = async (phone, name) => {
    try {
      const key = `@recent_payers_${normalizePhone(userProfile.phoneNumber)}`;
      const payers = [{ phone, name, lastUsed: new Date().toISOString() }, ...recentPayers.filter(p => normalizePhone(p.phone) !== normalizePhone(phone))];
      const trimmed = payers.slice(0, 10);
      setRecentPayers(trimmed);
      await AsyncStorage.setItem(key, JSON.stringify(trimmed));
    } catch (e) {
      // ignore
    }
  };

  const validateForm = () => {
    const newErrors = {};
    if (!manualPhone.trim()) {
      newErrors.phone = 'El teléfono es obligatorio.';
    } else {
      try {
        const parsed = parsePhoneNumber(manualPhone.trim(), 'AR');
        if (!parsed || !parsed.isValid()) {
          newErrors.phone = 'Número de teléfono inválido.';
        }
      } catch (e) {
        newErrors.phone = 'Formato de teléfono inválido.';
      }
    }
    if (!manualName.trim()) {
      newErrors.name = 'El nombre es obligatorio.';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSendRequest = async (targetPhone, targetName) => {
    if (!paymentData || !userProfile) return;
    setLoading(true);
    try {
      let phoneToUse = targetPhone;
      try {
        const parsed = parsePhoneNumber(targetPhone, 'AR');
        if (parsed && parsed.isValid()) {
          phoneToUse = parsed.format('E.164');
        }
      } catch (e) {
        // use as-is
      }

      const request = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 6),
        ...paymentData,
        from: userProfile.alias || userProfile.name || userProfile.phoneNumber,
        fromPhone: userProfile.phoneNumber,
        toPhone: phoneToUse,
        toName: targetName,
        targetPhone: phoneToUse,
        payerPhone: phoneToUse,
        status: 'pending',
        date: new Date().toLocaleString(),
        pointsRedeemed: paymentData.pointsRedeemed || false,
      };

      await addRequest(request);
      await addRequesterPoints(userProfile.phoneNumber);
      await saveRecentPayer(phoneToUse, targetName);

      Alert.alert(
        'Solicitud enviada',
        `Se envió la solicitud de pago a ${targetName || phoneToUse}.`,
        [{ text: 'OK', onPress: () => navigation.navigate('Dashboard') }]
      );
    } catch (e) {
      Alert.alert('Error', 'No se pudo enviar la solicitud. Intente de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  const handleManualSubmit = () => {
    if (!validateForm()) return;
    handleSendRequest(manualPhone.trim(), manualName.trim());
  };

  const handleContactPicker = () => {
    navigation.navigate('ContactPicker', {
      onSelect: ({ phone, name }) => {
        setManualPhone(phone || '');
        setManualName(name || '');
        setShowManualForm(true);
      }
    });
  };

  const handleSelectRecent = (payer) => {
    handleSendRequest(payer.phone, payer.name);
  };

  const handleSelectTutor = () => {
    if (!tutorPhone) {
      Alert.alert('Sin tutor', 'No tienes un tutor asignado.');
      return;
    }
    const tutorEntry = Object.values(usersDb).find(u => normalizePhone(u.phoneNumber) === normalizePhone(tutorPhone));
    const tutorName = tutorEntry?.alias || tutorEntry?.name || 'Tutor';
    handleSendRequest(tutorPhone, tutorName);
  };

  if (!paymentData) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.emptyContainer}>
          <Ionicons name="alert-circle-outline" size={48} color="#ef4444" />
          <Text style={styles.emptyTitle}>Sin datos de pago</Text>
          <Text style={styles.emptyText}>No se recibieron datos del escaneo.</Text>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <Text style={styles.backButtonText}>Volver</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn}>
          <Ionicons name="arrow-back" size={24} color="#1e3a8a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Seleccionar Pagador</Text>
        <View style={styles.headerBtn} />
      </View>

      <View style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>{paymentData.commerceName || 'Comercio'}</Text>

        {paymentData.type === 'transfer_request' ? (
          <>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Monto solicitado</Text>
              <Text style={styles.summaryValue}>${(paymentData.amount || 0).toFixed(2)}</Text>
            </View>
            {paymentData.fee ? (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Comisión</Text>
                <Text style={styles.summaryFee}>${paymentData.fee.toFixed(2)}</Text>
              </View>
            ) : null}
            <View style={styles.summaryDivider} />
            <View style={styles.summaryRow}>
              <Text style={styles.summaryTotalLabel}>Total a recibir</Text>
              <Text style={styles.summaryTotalValue}>${((paymentData.amount || 0) - (paymentData.fee || 0)).toFixed(2)}</Text>
            </View>
          </>
        ) : (
          <>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Monto base</Text>
              <Text style={styles.summaryValue}>${(paymentData.amount || 0).toFixed(2)}</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryRow}>
              <Text style={styles.summaryTotalLabel}>Total a solicitar</Text>
              <Text style={styles.summaryTotalValue}>${((paymentData.amount || 0) + (paymentData.fee || 0)).toFixed(2)}</Text>
            </View>
          </>
        )}
      </View>

      {isMinor ? (
        <View style={styles.tutorSection}>
          <Text style={styles.sectionLabel}>Tu tutor asignado</Text>
          <TouchableOpacity style={styles.tutorCard} onPress={handleSelectTutor}>
            <View style={styles.tutorAvatar}>
              <Ionicons name="person" size={24} color="white" />
            </View>
            <View style={styles.tutorInfo}>
              <Text style={styles.tutorName}>Tutor</Text>
              <Text style={styles.tutorPhone}>{tutorPhone || 'No asignado'}</Text>
            </View>
            <Ionicons name="send" size={20} color="#1e3a8a" />
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.payersSection}>
          <Text style={styles.sectionLabel}>Pagadores recientes</Text>
          {recentPayers.length === 0 ? (
            <Text style={styles.noPayersText}>Sin pagadores recientes.</Text>
          ) : (
            <FlatList
              data={recentPayers}
              keyExtractor={(item, idx) => normalizePhone(item.phone) + idx}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.payerItem} onPress={() => handleSelectRecent(item)}>
                  <View style={styles.payerAvatar}>
                    <Text style={styles.payerAvatarText}>{(item.name || '?').charAt(0).toUpperCase()}</Text>
                  </View>
                  <View style={styles.payerInfo}>
                    <Text style={styles.payerName}>{item.name}</Text>
                    <Text style={styles.payerPhone}>{item.phone}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
                </TouchableOpacity>
              )}
              style={styles.payersList}
              showsVerticalScrollIndicator={false}
            />
          )}
        </View>
      )}

      {!isMinor && (
        <View style={styles.actionsSection}>
          <TouchableOpacity style={styles.contactButton} onPress={handleContactPicker}>
            <Ionicons name="people-outline" size={20} color="#1e3a8a" />
            <Text style={styles.contactButtonText}>Elegir de contactos</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.manualToggle} onPress={() => setShowManualForm(!showManualForm)}>
            <Ionicons name={showManualForm ? 'chevron-up' : 'create-outline'} size={20} color="#64748b" />
            <Text style={styles.manualToggleText}>
              {showManualForm ? 'Ocultar formulario' : 'Ingresar manualmente'}
            </Text>
          </TouchableOpacity>

          {showManualForm && (
            <View style={styles.manualForm}>
              <Text style={styles.inputLabel}>Nombre</Text>
              <TextInput
                style={[styles.input, errors.name ? styles.inputError : null]}
                value={manualName}
                onChangeText={(t) => { setManualName(t); setErrors(e => ({ ...e, name: null })); }}
                placeholder="Nombre completo"
                placeholderTextColor="#94a3b8"
              />
              {errors.name ? <Text style={styles.errorText}>{errors.name}</Text> : null}

              <Text style={styles.inputLabel}>Teléfono</Text>
              <TextInput
                style={[styles.input, errors.phone ? styles.inputError : null]}
                value={manualPhone}
                onChangeText={(t) => { setManualPhone(t); setErrors(e => ({ ...e, phone: null })); }}
                placeholder="+54 11 1234-5678"
                placeholderTextColor="#94a3b8"
                keyboardType="phone-pad"
              />
              {errors.phone ? <Text style={styles.errorText}>{errors.phone}</Text> : null}

              <TouchableOpacity style={styles.sendButton} onPress={handleManualSubmit}>
                <Text style={styles.sendButtonText}>Enviar Solicitud</Text>
                <Ionicons name="send" size={18} color="white" />
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#1e3a8a" />
          <Text style={styles.loadingText}>Enviando solicitud...</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#e2e8f0',
  },
  headerBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#1e3a8a' },
  summaryCard: {
    backgroundColor: 'white', borderRadius: 16, padding: 20, margin: 16, marginBottom: 8,
    elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 4,
    borderWidth: 1, borderColor: '#e2e8f0',
  },
  summaryTitle: { fontSize: 20, fontWeight: '800', color: '#1e3a8a', marginBottom: 12 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  summaryLabel: { fontSize: 14, color: '#64748b' },
  summaryValue: { fontSize: 14, fontWeight: '700', color: '#334155' },
  summaryFee: { fontSize: 14, fontWeight: '700', color: '#64748b' },
  summaryDivider: { height: 1, backgroundColor: '#e2e8f0', marginVertical: 8 },
  summaryTotalLabel: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  summaryTotalValue: { fontSize: 16, fontWeight: '800', color: '#10b981' },
  tutorSection: { paddingHorizontal: 16, marginBottom: 16 },
  sectionLabel: { fontSize: 14, fontWeight: '700', color: '#334155', marginBottom: 8 },
  tutorCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: 'white',
    borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#e2e8f0',
  },
  tutorAvatar: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: '#1e3a8a',
    justifyContent: 'center', alignItems: 'center', marginRight: 12,
  },
  tutorInfo: { flex: 1 },
  tutorName: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  tutorPhone: { fontSize: 13, color: '#64748b', marginTop: 2 },
  payersSection: { flex: 1, paddingHorizontal: 16, marginBottom: 16 },
  payersList: { flex: 1 },
  noPayersText: { fontSize: 14, color: '#94a3b8', textAlign: 'center', marginTop: 20 },
  payerItem: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: 'white',
    borderRadius: 12, padding: 14, marginBottom: 8,
    borderWidth: 1, borderColor: '#e2e8f0',
  },
  payerAvatar: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: '#e0e7ff',
    justifyContent: 'center', alignItems: 'center', marginRight: 12,
  },
  payerAvatarText: { fontSize: 16, fontWeight: '800', color: '#1e3a8a' },
  payerInfo: { flex: 1 },
  payerName: { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  payerPhone: { fontSize: 12, color: '#94a3b8', marginTop: 2 },
  actionsSection: { paddingHorizontal: 16, paddingBottom: 24, gap: 8 },
  contactButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'white', paddingVertical: 14, borderRadius: 12,
    borderWidth: 1.5, borderColor: '#1e3a8a', gap: 8,
  },
  contactButtonText: { fontSize: 15, fontWeight: '700', color: '#1e3a8a' },
  manualToggle: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 10, gap: 6,
  },
  manualToggleText: { fontSize: 13, color: '#64748b', fontWeight: '600' },
  manualForm: { marginTop: 8, gap: 8 },
  inputLabel: { fontSize: 13, fontWeight: '700', color: '#334155' },
  input: {
    backgroundColor: 'white', borderWidth: 1, borderColor: '#e2e8f0',
    borderRadius: 10, padding: 14, fontSize: 15, color: '#0f172a',
  },
  inputError: { borderColor: '#ef4444', borderWidth: 1.5 },
  errorText: { fontSize: 12, color: '#ef4444', fontWeight: '500' },
  sendButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#1e3a8a', paddingVertical: 14, borderRadius: 12,
    marginTop: 8, gap: 8,
  },
  sendButtonText: { color: 'white', fontSize: 16, fontWeight: '700' },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(255,255,255,0.8)',
    justifyContent: 'center', alignItems: 'center', zIndex: 999,
  },
  loadingText: { marginTop: 12, fontSize: 16, color: '#1e3a8a', fontWeight: '600' },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: '#334155', marginTop: 12 },
  emptyText: { fontSize: 14, color: '#94a3b8', textAlign: 'center', marginTop: 4 },
  backButton: { backgroundColor: '#1e3a8a', paddingVertical: 12, paddingHorizontal: 24, borderRadius: 10, marginTop: 20 },
  backButtonText: { color: 'white', fontWeight: '700', fontSize: 15 },
});
