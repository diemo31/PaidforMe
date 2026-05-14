import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView,
  Modal, Alert, ActivityIndicator, KeyboardAvoidingView, Platform, FlatList
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useGlobalContext } from '../context/GlobalContext';
import { COUNTRIES } from '../utils/countries';
import { normalizePhone } from '../utils/phoneUtils';

export default function ChangePhoneScreen({ route, navigation }) {
  const { userProfile, usersDb, updateProfile, addSystemNotification } = useGlobalContext();

  const [step, setStep] = useState(1);
  const [selectedCountry, setSelectedCountry] = useState(COUNTRIES.find(c => c.code === 'AR'));
  const [newPhone, setNewPhone] = useState('');
  const [showCountryModal, setShowCountryModal] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const [codeRequested, setCodeRequested] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [timer, setTimer] = useState(0);
  const [countryList, setCountryList] = useState(COUNTRIES);

  useEffect(() => {
    if (countrySearch.trim()) {
      const lower = countrySearch.toLowerCase();
      setCountryList(COUNTRIES.filter(c => c.name.toLowerCase().includes(lower) || c.callingCode.includes(lower)));
    } else {
      setCountryList(COUNTRIES);
    }
  }, [countrySearch]);

  useEffect(() => {
    let interval;
    if (timer > 0) {
      interval = setInterval(() => setTimer(prev => prev - 1), 1000);
    }
    return () => clearInterval(interval);
  }, [timer]);

  const getFullNumber = () => `+${selectedCountry.callingCode}${newPhone.replace(/\D/g, '')}`;

  const isPhoneRegistered = (phone) => {
    const norm = normalizePhone(phone);
    return Object.keys(usersDb).some(k => normalizePhone(k) === norm);
  };

  const handleSendCode = () => {
    if (!newPhone || newPhone.replace(/\D/g, '').length < 6) {
      Alert.alert('Error', 'Ingresa un número de teléfono válido.');
      return;
    }
    const fullNumber = getFullNumber();
    const myNorm = normalizePhone(userProfile?.phoneNumber);
    const newNorm = normalizePhone(fullNumber);
    if (myNorm === newNorm) {
      Alert.alert('Error', 'El nuevo número es igual al actual.');
      return;
    }
    if (isPhoneRegistered(fullNumber)) {
      Alert.alert('Número en uso', 'Este número ya está registrado por otro usuario.');
      return;
    }
    setCodeRequested(true);
    setTimer(120);
    setOtpCode('');
    Alert.alert('Simulación SMS', 'Has recibido un SMS.\nTu código es: 1234');
  };

  const handleOtpChange = (text) => {
    setOtpCode(text);
    if (text.length === 4) {
      if (text === '1234') {
        setIsVerifying(false);
        setIsConfirmed(true);
        setTimer(0);
      } else {
        Alert.alert('Código incorrecto', 'El código ingresado no es válido.');
      }
    }
  };

  const handleConfirm = async () => {
    if (!isConfirmed) return;
    const fullNumber = getFullNumber();
    try {
      const updatedDb = { ...usersDb };
      const myNorm = normalizePhone(userProfile.phoneNumber);
      const myKey = Object.keys(updatedDb).find(k => normalizePhone(k) === myNorm) || userProfile.phoneNumber;
      const existingRecord = updatedDb[myKey];

      delete updatedDb[myKey];
      const newKey = fullNumber;
      updatedDb[newKey] = { ...existingRecord, phoneNumber: fullNumber };

      await AsyncStorage.setItem('@users_db', JSON.stringify(updatedDb));
      await updateProfile({ ...updatedDb[newKey] });

      await addSystemNotification(fullNumber, 'Número Actualizado', 'Tu número de teléfono ha sido cambiado exitosamente.');
      await addSystemNotification(
        userProfile.phoneNumber,
        'Cambio de Número',
        `Tu cuenta fue migrada al número ${fullNumber}. Este número ya no está activo.`
      );

      Alert.alert('¡Listo!', 'Tu número de teléfono ha sido actualizado.', [
        { text: 'OK', onPress: () => navigation.goBack() }
      ]);
    } catch (e) {
      Alert.alert('Error', 'No se pudo actualizar el número.');
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => { if (route.params?.fromDrawer) { navigation.navigate('Dashboard', { openDrawer: true }); } else { navigation.goBack(); } }} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color="#1e3a8a" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Cambiar mi Número</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
          <View style={styles.stepsIndicator}>
            <View style={[styles.stepDot, step >= 1 && styles.stepDotActive]}>
              <Text style={[styles.stepDotText, step >= 1 && styles.stepDotTextActive]}>1</Text>
            </View>
            <View style={[styles.stepLine, step >= 2 && styles.stepLineActive]} />
            <View style={[styles.stepDot, step >= 2 && styles.stepDotActive]}>
              <Text style={[styles.stepDotText, step >= 2 && styles.stepDotTextActive]}>2</Text>
            </View>
          </View>

          {step === 1 && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Nuevo Número</Text>
              <Text style={styles.cardHint}>Selecciona el país y el nuevo número de teléfono.</Text>

              <View style={styles.phoneRow}>
                <TouchableOpacity style={styles.countryPicker} onPress={() => setShowCountryModal(true)}>
                  <Text style={{ fontSize: 18 }}>{selectedCountry.flag}</Text>
                  <Text style={styles.countryCode}>+{selectedCountry.callingCode}</Text>
                  <Ionicons name="chevron-down" size={16} color="#64748b" />
                </TouchableOpacity>
                <View style={styles.phoneInputWrap}>
                  <TextInput
                    style={styles.phoneInput}
                    placeholder="Ej. 1144445555"
                    keyboardType="phone-pad"
                    value={newPhone}
                    onChangeText={text => setNewPhone(text.replace(/[^0-9]/g, ''))}
                  />
                </View>
              </View>

              <TouchableOpacity
                style={[styles.sendCodeBtn, (!newPhone || newPhone.replace(/\D/g, '').length < 6 || codeRequested) && styles.btnDisabled]}
                onPress={handleSendCode}
                disabled={!newPhone || newPhone.replace(/\D/g, '').length < 6 || codeRequested}
              >
                {codeRequested ? (
                  <Text style={styles.sendCodeText}>
                    {timer > 0 ? `Reenviar en ${Math.floor(timer / 60)}:${timer % 60 < 10 ? '0' : ''}${timer % 60}` : 'Reenviar código'}
                  </Text>
                ) : (
                  <Text style={styles.sendCodeText}>Enviar SMS de verificación</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          {step === 2 && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Verificar Código</Text>
              <Text style={styles.cardHint}>
                Ingresa el código de 4 dígitos enviado a {getFullNumber()}
              </Text>

              <View style={styles.otpContainer}>
                <TextInput
                  style={styles.otpInput}
                  placeholder="1234"
                  keyboardType="number-pad"
                  maxLength={4}
                  value={otpCode}
                  onChangeText={handleOtpChange}
                  editable={!isConfirmed}
                />
                {isConfirmed && (
                  <View style={styles.verifiedBadge}>
                    <Ionicons name="checkmark-circle" size={24} color="#10b981" />
                    <Text style={styles.verifiedText}>Verificado</Text>
                  </View>
                )}
              </View>

              <TouchableOpacity
                style={[styles.sendCodeBtn, !isConfirmed && styles.btnDisabled]}
                onPress={handleConfirm}
                disabled={!isConfirmed}
              >
                {isConfirmed ? (
                  <Text style={styles.sendCodeText}>Confirmar cambio</Text>
                ) : (
                  <Text style={styles.sendCodeText}>Esperando código...</Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>

        <Modal visible={showCountryModal} transparent animationType="slide">
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Seleccionar País</Text>
                <TouchableOpacity onPress={() => { setShowCountryModal(false); setCountrySearch(''); }}>
                  <Ionicons name="close" size={28} color="#64748b" />
                </TouchableOpacity>
              </View>
              <TextInput
                style={styles.searchInput}
                placeholder="Buscar país..."
                value={countrySearch}
                onChangeText={setCountrySearch}
              />
              <FlatList
                data={countryList}
                keyExtractor={item => item.code}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.countryItem}
                    onPress={() => {
                      setSelectedCountry(item);
                      setShowCountryModal(false);
                      setCountrySearch('');
                    }}
                  >
                    <Text style={{ fontSize: 22, marginRight: 12 }}>{item.flag}</Text>
                    <Text style={styles.countryName}>{item.name}</Text>
                    <Text style={styles.countryCodeList}>+{item.callingCode}</Text>
                  </TouchableOpacity>
                )}
                style={{ maxHeight: 400 }}
              />
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 15, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#e2e8f0', backgroundColor: 'white' },
  backBtn: { padding: 5 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#1e293b' },
  scrollContent: { padding: 20, paddingBottom: 40 },
  stepsIndicator: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  stepDot: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#e2e8f0', alignItems: 'center', justifyContent: 'center' },
  stepDotActive: { backgroundColor: '#1e3a8a' },
  stepDotText: { color: '#94a3b8', fontWeight: 'bold', fontSize: 14 },
  stepDotTextActive: { color: 'white' },
  stepLine: { width: 60, height: 3, backgroundColor: '#e2e8f0', marginHorizontal: 8 },
  stepLineActive: { backgroundColor: '#1e3a8a' },
  card: { backgroundColor: 'white', borderRadius: 20, padding: 20, elevation: 2 },
  cardTitle: { fontSize: 18, fontWeight: '700', color: '#1e293b', marginBottom: 4 },
  cardHint: { fontSize: 13, color: '#64748b', marginBottom: 16 },
  phoneRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  countryPicker: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f1f5f9', paddingHorizontal: 12, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', gap: 6 },
  countryCode: { fontSize: 14, fontWeight: '600', color: '#1e293b' },
  phoneInputWrap: { flex: 1, backgroundColor: '#f1f5f9', borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  phoneInput: { padding: 12, fontSize: 16 },
  sendCodeBtn: { backgroundColor: '#1e3a8a', paddingVertical: 14, borderRadius: 12, alignItems: 'center', marginTop: 8 },
  btnDisabled: { backgroundColor: '#94a3b8' },
  sendCodeText: { color: 'white', fontWeight: 'bold', fontSize: 15 },
  otpContainer: { alignItems: 'center', marginVertical: 16 },
  otpInput: { backgroundColor: '#f1f5f9', borderRadius: 12, padding: 14, fontSize: 28, letterSpacing: 12, textAlign: 'center', width: 180, borderWidth: 1, borderColor: '#e2e8f0' },
  verifiedBadge: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  verifiedText: { color: '#10b981', fontWeight: 'bold', marginLeft: 6, fontSize: 15 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: 'white', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '80%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#1e293b' },
  searchInput: { backgroundColor: '#f1f5f9', borderRadius: 10, padding: 12, fontSize: 15, marginBottom: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  countryItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  countryName: { flex: 1, fontSize: 15, color: '#1e293b', fontWeight: '500' },
  countryCodeList: { fontSize: 14, color: '#64748b' },
});
