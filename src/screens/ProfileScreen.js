import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView,
  Modal, Alert, ActivityIndicator, Dimensions
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../services/LocalStorage';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useGlobalContext } from '../context/GlobalContext';
import { calculateAge } from '../utils/dateUtils';
import { normalizePhone } from '../utils/phoneUtils';
import { formatCuitInput, computeCuitCheckDigit } from '../utils/cuitValidator';

const { width } = Dimensions.get('window');

function InfoRow({ label, value, iconName }) {
  return (
    <View style={styles.infoRow}>
      <View style={styles.iconContainer}>
        <Ionicons name={iconName} size={32} color="#1e3a8a" />
      </View>
      <View style={styles.textContainer}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>{value}</Text>
      </View>
    </View>
  );
}

export default function ProfileScreen({ route, navigation }) {
  const { userProfile, usersDb, updateProfile, addSystemNotification } = useGlobalContext();
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();

  const [showCamera, setShowCamera] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [showAliasModal, setShowAliasModal] = useState(false);
  const [scannedData, setScannedData] = useState(null);
  const [newAlias, setNewAlias] = useState('');
  const [newAge, setNewAge] = useState(null);
  const [showMigrationModal, setShowMigrationModal] = useState(false);
  const [migrationType, setMigrationType] = useState(null);
  const [tutorPhone, setTutorPhone] = useState('');
  const [showCuitModal, setShowCuitModal] = useState(false);
  const [cuitPrefix, setCuitPrefix] = useState('');
  const [cuitCheckDigit, setCuitCheckDigit] = useState('');

  const parseDniBarcode = (data) => {
    if (!data) return null;
    const parts = data.split(/[|@]/);
    if (parts.length < 7) return null;
    return {
      tramite: parts[0]?.trim() || '',
      lastName: parts[1]?.trim() || '',
      firstName: parts[2]?.trim() || '',
      dni: parts[4]?.trim() || '',
      birthDate: parts[6]?.trim() || '',
    };
  };

  const handleBarcodeScanned = ({ type, data }) => {
    if (isScanning || !showCamera) return;
    if (type !== 'pdf417') return;
    setIsScanning(true);
    const result = parseDniBarcode(data);
    if (result && result.dni && result.birthDate) {
      setShowCamera(false);
      setIsScanning(false);
      const age = calculateAge(result.birthDate);
      setNewAge(age);
      setScannedData(result);
      setNewAlias(userProfile?.alias || '');
      setShowAliasModal(true);
    } else {
      setIsScanning(false);
    }
  };

  const handleConfirmScan = async () => {
    if (!scannedData) return;
    setShowAliasModal(false);
    setScannedData(null);
    setNewAlias('');

    const currentAge = userProfile?.age;
    if (currentAge === null || currentAge === undefined) return;

    if (newAge < 13 && currentAge >= 13) {
      setMigrationType('adultToMinor');
      setShowMigrationModal(true);
      return;
    }

    if (newAge >= 13 && currentAge < 13) {
      setMigrationType('minorToAdult');
      setShowMigrationModal(true);
      return;
    }

    await updateProfile({
      name: `${scannedData.lastName} ${scannedData.firstName}`.trim(),
      dni: scannedData.dni,
      birthDate: scannedData.birthDate,
      age: newAge,
      alias: newAlias.toLowerCase().trim(),
    });
    Alert.alert('Perfil Actualizado', 'Tus datos han sido re-validados correctamente.');
  };

  const handleMigrationConfirm = async () => {
    if (migrationType === 'adultToMinor') {
      if (!tutorPhone || tutorPhone.replace(/\D/g, '').length < 6) {
        Alert.alert('Error', 'Debes ingresar un teléfono de tutor válido.');
        return;
      }
      const updatedDb = { ...usersDb };
      const myNorm = normalizePhone(userProfile.phoneNumber);
      const myKey = Object.keys(updatedDb).find(k => normalizePhone(k) === myNorm) || userProfile.phoneNumber;
      updatedDb[myKey] = {
        ...updatedDb[myKey],
        parentPhone: tutorPhone,
        age: newAge,
        birthDate: scannedData.birthDate,
        name: `${scannedData.lastName} ${scannedData.firstName}`.trim(),
        dni: scannedData.dni,
        alias: newAlias.toLowerCase().trim(),
        membershipType: 'minor',
      };
      await AsyncStorage.setItem('@users_db', JSON.stringify(updatedDb));
      await updateProfile(updatedDb[myKey]);
      await addSystemNotification(userProfile.phoneNumber, 'Perfil Actualizado', 'Tu cuenta ha sido migrada a perfil de menor. Un adulto responsable debe validarte.');
      setShowMigrationModal(false);
      Alert.alert('Migración Completa', 'Tu cuenta ahora es de menor. Un tutor debe aceptar la vinculación.');
    } else if (migrationType === 'minorToAdult') {
      const updatedDb = { ...usersDb };
      const myNorm = normalizePhone(userProfile.phoneNumber);
      const myKey = Object.keys(updatedDb).find(k => normalizePhone(k) === myNorm) || userProfile.phoneNumber;
      const tutorNorm = userProfile.parentPhone ? normalizePhone(userProfile.parentPhone) : null;
      const tutorKey = tutorNorm ? Object.keys(updatedDb).find(k => normalizePhone(k) === tutorNorm) : null;

      delete updatedDb[myKey].parentPhone;
      if (tutorKey && updatedDb[tutorKey]) {
        if (updatedDb[tutorKey].associatedMinors) {
          updatedDb[tutorKey].associatedMinors = updatedDb[tutorKey].associatedMinors.filter(m => normalizePhone(m) !== myNorm);
        }
      }
      updatedDb[myKey] = {
        ...updatedDb[myKey],
        age: newAge,
        birthDate: scannedData.birthDate,
        name: `${scannedData.lastName} ${scannedData.firstName}`.trim(),
        dni: scannedData.dni,
        alias: newAlias.toLowerCase().trim(),
        membershipType: 'standard',
        migrationNoticePending: true,
      };
      await AsyncStorage.setItem('@users_db', JSON.stringify(updatedDb));
      await updateProfile(updatedDb[myKey]);
      setShowMigrationModal(false);
      Alert.alert('¡Felicidades!', 'Has cumplido 13 años y tu cuenta ha sido actualizada a perfil de adulto.', [
        { text: 'Completar CUIT/CUIL', onPress: () => { if (!userProfile?.cuit) { setCuitPrefix(''); setCuitCheckDigit(''); setShowCuitModal(true); } } }
      ]);
    }
  };

  const handleCancelScan = () => {
    setShowCamera(false);
    setScannedData(null);
    setNewAlias('');
    setShowAliasModal(false);
  };

  const handleStartScan = async () => {
    Alert.alert(
      '⚠️ Nueva Validación de Datos',
      'Estás a punto de escanear nuevamente tu DNI. El nuevo escaneo de DNI determinará el tipo de perfil disponible, por lo que tu actual perfil podría cambiar. ¿Deseas continuar?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Continuar',
          onPress: async () => {
            if (!cameraPermission?.granted) {
              const result = await requestCameraPermission();
              if (!result.granted) {
                Alert.alert('Permiso denegado', 'Es necesario el scanner para validar tu identidad.');
                return;
              }
            }
            setShowCamera(true);
          }
        }
      ]
    );
  };

  if (showCamera) {
    return (
      <View style={{ flex: 1, backgroundColor: 'black' }}>
        <CameraView
          style={{ flex: 1 }}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['pdf417'] }}
          onBarcodeScanned={handleBarcodeScanned}
        >
          <SafeAreaView style={styles.cameraOverlay}>
            <View style={styles.cameraHeader}>
              <Text style={styles.cameraTitle}>Escaneo de DNI (Barcode)</Text>
              <Text style={styles.cameraSubtitle}>Alinea el código de barras del DNI dentro del recuadro.</Text>
            </View>
            <View style={styles.scannerZone} />
            <TouchableOpacity style={styles.cancelScanBtn} onPress={() => setShowCamera(false)}>
              <Text style={styles.cancelScanText}>Cancelar Escaneo</Text>
            </TouchableOpacity>
          </SafeAreaView>
        </CameraView>

        <Modal visible={showAliasModal} animationType="fade" transparent>
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalEmoji}>🔍</Text>
              <Text style={styles.modalTitle}>Validación de Identidad</Text>
              <Text style={styles.modalStatus}>Confirma que la información sea correcta antes de guardarla.</Text>

              <View style={styles.summaryCard}>
                <Text style={styles.summaryHeader}>Nuevos Datos Validados:</Text>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Nombre:</Text>
                  <Text style={styles.summaryValue}>{scannedData?.lastName} {scannedData?.firstName}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>DNI:</Text>
                  <Text style={styles.summaryValue}>{scannedData?.dni}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Nacimiento:</Text>
                  <Text style={styles.summaryValue}>{scannedData?.birthDate}</Text>
                </View>
              </View>

              <View style={styles.aliasInputContainer}>
                <Text style={styles.inputLabel}>Tu nuevo Alias Único:</Text>
                <TextInput
                  style={styles.aliasInput}
                  placeholder="Ej: lucas10"
                  placeholderTextColor="#94a3b8"
                  value={newAlias}
                  onChangeText={setNewAlias}
                  maxLength={10}
                  autoCapitalize="none"
                />
                <Text style={styles.inputHint}>Máx 10 caracteres, sin espacios.</Text>
              </View>

              <Text style={styles.modalFootnote}>⚠️ Al confirmar, tu perfil se actualizará con estos datos y el nuevo alias sustituirá al anterior.</Text>

              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={handleCancelScan}>
                  <Text style={styles.cancelBtnText}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleConfirmScan}>
                  <Text style={styles.saveBtnText}>Confirmar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  const openCuitModal = () => {
    if (userProfile?.membershipType === 'minor') {
      Alert.alert('No disponible', 'El CUIT/CUIL solo se completa a partir de los 13 años.');
      return;
    }
    const existing = (userProfile?.cuit || '').replace(/[^0-9]/g, '');
    setCuitPrefix(existing.slice(0, 2));
    setCuitCheckDigit(existing.slice(-1));
    setShowCuitModal(true);
  };

  const handleSaveCuit = async () => {
    const dniClean = (userProfile?.dni || '').replace(/[^0-9]/g, '');
    const prefix = cuitPrefix.replace(/[^0-9]/g, '').slice(0, 2);
    const cd = cuitCheckDigit.replace(/[^0-9]/g, '').slice(0, 1);
    if (prefix.length < 2 || !cd) {
      Alert.alert('Error', 'Completá los primeros 2 dígitos y el último dígito del CUIT.');
      return;
    }
    if (dniClean.length < 8) {
      Alert.alert('Error', 'No se encontró un DNI válido en tu perfil.');
      return;
    }
    const fullCuit = `${prefix}-${dniClean.slice(0, 8)}-${cd}`;
    await updateProfile({ cuit: fullCuit });
    setShowCuitModal(false);
    setCuitPrefix('');
    setCuitCheckDigit('');
  };

  const membershipLabel = userProfile?.membershipType === 'minor' ? 'MENOR' : userProfile?.membershipType === 'premium' ? 'PREMIUM' : 'ESTÁNDAR';

  return (
    <SafeAreaView style={styles.safe}>
      <Modal visible={showCuitModal} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={{ alignItems: 'center', marginBottom: 10 }}>
              <Ionicons name="document-text-outline" size={40} color="#1e3a8a" />
            </View>
            <Text style={styles.modalTitle}>CUIT / CUIL</Text>
            <Text style={styles.modalStatus}>Completá los primeros 2 y el último dígito. El DNI se toma de tu perfil.</Text>
            <View style={styles.aliasInputContainer}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <TextInput
                  style={[styles.aliasInput, { width: 60, fontSize: 22, fontWeight: '900', textAlign: 'center' }]}
                  value={cuitPrefix}
                  onChangeText={setCuitPrefix}
                  keyboardType="number-pad"
                  maxLength={2}
                  placeholder="--"
                  placeholderTextColor="#94a3b8"
                />
                <Text style={{ fontSize: 22, fontWeight: '800', color: '#94a3b8' }}>-</Text>
                <Text style={{ fontSize: 20, fontWeight: '700', color: '#64748b', letterSpacing: 2 }}>
                  {(userProfile?.dni || '').replace(/[^0-9]/g, '').slice(0, 8) || '????????'}
                </Text>
                <Text style={{ fontSize: 22, fontWeight: '800', color: '#94a3b8' }}>-</Text>
                <TextInput
                  style={[styles.aliasInput, { width: 60, fontSize: 22, fontWeight: '900', textAlign: 'center' }]}
                  value={cuitCheckDigit}
                  onChangeText={(t) => setCuitCheckDigit(t.replace(/[^0-9]/g, '').slice(0, 1))}
                  onBlur={() => {
                    if (!cuitCheckDigit) {
                      const prefix = cuitPrefix.replace(/[^0-9]/g, '').slice(0, 2);
                      const dniClean = (userProfile?.dni || '').replace(/[^0-9]/g, '').slice(0, 8);
                      if (prefix.length === 2 && dniClean.length === 8) {
                        const cd = computeCuitCheckDigit(prefix + dniClean);
                        if (cd !== null) setCuitCheckDigit(String(cd));
                      }
                    }
                  }}
                  keyboardType="number-pad"
                  maxLength={1}
                  placeholder="-"
                  placeholderTextColor="#94a3b8"
                />
              </View>
            </View>
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => { setShowCuitModal(false); setCuitPrefix(''); setCuitCheckDigit(''); }}>
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSaveCuit}>
                <Text style={styles.saveBtnText}>Guardar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={showMigrationModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalEmoji}>🛡️</Text>
            <Text style={styles.modalTitle}>Perfil Dependiente</Text>
            <Text style={styles.modalStatus}>Tu nueva edad te define como Menor. Por seguridad, necesitas asignar a un tutor (Adulto) para continuar.</Text>

            <View style={styles.aliasInputContainer}>
              <Text style={styles.inputLabel}>Móvil del Tutor (Adulto)</Text>
              <TextInput
                style={styles.aliasInput}
                placeholder="Ej: 1122334455"
                placeholderTextColor="#94a3b8"
                keyboardType="phone-pad"
                value={tutorPhone}
                onChangeText={setTutorPhone}
                maxLength={15}
              />
              <Text style={styles.inputHint}>Ingresa el número de un usuario adulto registrado.</Text>
            </View>

            <View style={styles.modalWarningBox}>
              <Text style={styles.modalWarningText}>⚠️ Se enviará una solicitud de vinculación. Podrás volver a entrar a la app cuando el tutor la apruebe.</Text>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity style={[styles.cancelBtn, { backgroundColor: '#fee2e2' }]} onPress={() => { setShowMigrationModal(false); setTutorPhone(''); }}>
                <Text style={[styles.cancelBtnText, { color: '#dc2626' }]}>Cerrar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleMigrationConfirm}>
                <Text style={styles.saveBtnText}>Solicitar Tutor</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <View style={styles.header}>
        <TouchableOpacity onPress={() => { if (route.params?.fromDrawer) { navigation.navigate('Dashboard', { openDrawer: true }); } else { navigation.goBack(); } }} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color="#1e3a8a" />
        </TouchableOpacity>
        <Text style={styles.title}>Mi Perfil Validado</Text>
      </View>

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Datos validados</Text>
          <Text style={styles.sectionSubtitle}>Tus datos de usuario no pueden modificarse por seguridad.</Text>

          <InfoRow label="Nombre Completo" value={userProfile?.name || '—'} iconName="person-outline" />
          <InfoRow label="DNI" value={userProfile?.dni || '—'} iconName="id-card-outline" />
          <InfoRow label="Fecha de Nacimiento" value={userProfile?.birthDate || '—'} iconName="calendar-outline" />
          <InfoRow label="Usuario" value={userProfile?.alias || '—'} iconName="at-outline" />
          <TouchableOpacity onPress={openCuitModal}>
            <InfoRow label="CUIT/CUIL" value={userProfile?.cuit || '—'} iconName="receipt-outline" />
          </TouchableOpacity>
          <InfoRow label="Línea de Teléfono" value={userProfile?.phoneNumber || '—'} iconName="call-outline" />
        </View>

        <View style={[styles.card, { marginTop: 20, backgroundColor: userProfile?.membershipType === 'premium' ? '#0f172a' : 'white' }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
            <Text style={[styles.sectionTitle, userProfile?.membershipType === 'premium' && { color: '#facc15' }]}>Membresía</Text>
            {userProfile?.membershipType === 'premium' && (
              <View style={{ backgroundColor: 'rgba(250, 204, 21, 0.2)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 }}>
                <Text style={{ color: '#facc15', fontSize: 10, fontWeight: 'bold' }}>PREMIUM GLOBAL</Text>
              </View>
            )}
          </View>
          <Text style={[styles.sectionSubtitle, userProfile?.membershipType === 'premium' && { color: '#94a3b8' }]}>
            {userProfile?.membershipType === 'minor' ? 'Cuenta con supervisión de un adulto responsable. Sin acceso a funciones Premium.' : userProfile?.membershipType === 'premium' ? 'Disfrutás de todos los beneficios Premium: solicitudes de pago, QR de cobro, y más.' : 'Tu cuenta actual es gratuita. Actualizá a Premium para acceder a todas las funciones.'}
          </Text>
          {userProfile?.membershipType === 'premium' && userProfile?.membershipExpiry && (
            <View style={styles.premiumDataBox}>
              <View style={styles.premiumDataRow}>
                <Ionicons name="calendar-outline" size={16} color="#94a3b8" />
                <Text style={styles.premiumDataText}>Vencimiento Contrato: <Text style={{ color: 'white' }}>{new Date(userProfile.membershipExpiry).toLocaleDateString()}</Text></Text>
              </View>
              <View style={styles.premiumDataRow}>
                <Ionicons name="refresh-outline" size={16} color="#94a3b8" />
                <Text style={styles.premiumDataText}>Renovación: <Text style={{ color: 'white' }}>Automática Mensual</Text></Text>
              </View>
              <View style={styles.premiumDataRow}>
                <Ionicons name="card-outline" size={16} color="#94a3b8" />
                <Text style={styles.premiumDataText}>Estado: <Text style={{ color: '#10b981' }}>Activa y al día</Text></Text>
              </View>
            </View>
          )}
          {userProfile?.membershipType !== 'minor' && (
            <TouchableOpacity
              style={[styles.scanActionBtn, userProfile?.membershipType === 'premium' && { backgroundColor: 'white' }]}
              onPress={() => navigation.navigate('PremiumInfo')}
            >
              <Text style={[styles.scanActionBtnText, userProfile?.membershipType === 'premium' && { color: '#0f172a' }]}>
                {userProfile?.membershipType === 'premium' ? 'Gestionar suscripción' : 'Conocer beneficios Premium'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.scanBox}>
          <Text style={styles.scanTitle}>¿Detectas algún error en tus datos?</Text>
          <Text style={styles.scanDesc}>
            Para corregir tu información de identidad deberás realizar una nueva validación oficial. El nuevo escaneo de DNI determinará el tipo de perfil disponible, por lo que tu actual perfil podría cambiar. Podrás modificar tu alias en este paso.
          </Text>
          <TouchableOpacity style={styles.scanActionBtn} onPress={handleStartScan} activeOpacity={0.8}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name="camera-outline" size={20} color="white" style={{ marginRight: 10 }} />
              <Text style={styles.scanActionBtnText}>Escanear nuevamente mi DNI</Text>
            </View>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f8fafc' },
  header: { paddingHorizontal: 20, paddingVertical: 15, flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  backBtn: { paddingVertical: 5 },
  title: { fontSize: 18, fontWeight: '800', color: '#1e293b', marginLeft: 15 },
  container: { padding: 20 },
  card: { backgroundColor: 'white', borderRadius: 24, padding: 20, elevation: 4, shadowColor: '#1e293b', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 10 },
  sectionTitle: { fontSize: 17, fontWeight: '900', color: '#1e3a8a', marginBottom: 2 },
  sectionSubtitle: { fontSize: 11.2, color: '#64748b', marginBottom: 20, fontWeight: '400' },
  infoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 0, backgroundColor: '#fdfdfd', borderRadius: 16, padding: 4 },
  iconContainer: { width: 48, height: 48, backgroundColor: '#f1f5f9', borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 15 },
  textContainer: { flex: 1, justifyContent: 'center' },
  label: { fontSize: 13, color: '#1e293b', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 0.3 },
  value: { fontSize: 15, fontWeight: '400', color: '#64748b', marginTop: 1 },
  scanBox: { marginTop: 25, padding: 22, borderRadius: 24, backgroundColor: '#f1f5f9', alignItems: 'center' },
  scanTitle: { fontSize: 16, fontWeight: '800', color: '#1e293b', marginBottom: 8 },
  scanDesc: { fontSize: 11, color: '#475569', textAlign: 'justify', lineHeight: 15, marginBottom: 20 },
  scanActionBtn: { backgroundColor: '#1e3a8a', paddingVertical: 15, paddingHorizontal: 20, borderRadius: 16, width: '100%', alignItems: 'center', elevation: 2 },
  scanActionBtnText: { color: 'white', fontWeight: 'bold', fontSize: 15 },
  cameraOverlay: { flex: 1, justifyContent: 'space-between', alignItems: 'center', padding: 20 },
  cameraHeader: { width: '100%', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.7)', padding: 20, borderRadius: 20 },
  cameraTitle: { color: 'white', fontSize: 20, fontWeight: 'bold' },
  cameraSubtitle: { color: 'rgba(255,255,255,0.8)', textAlign: 'center', marginTop: 10 },
  scannerZone: { width: 300, height: 200, borderWidth: 4, borderColor: '#10b981', borderRadius: 20, backgroundColor: 'rgba(16, 185, 129, 0.1)' },
  cancelScanBtn: { backgroundColor: '#ef4444', paddingVertical: 15, paddingHorizontal: 40, borderRadius: 18, marginBottom: 40 },
  cancelScanText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { width: '90%', backgroundColor: 'white', borderRadius: 32, padding: 25, alignItems: 'center' },
  modalEmoji: { fontSize: 45, marginBottom: 10 },
  modalTitle: { fontSize: 20, fontWeight: '900', color: '#1e3a8a', marginBottom: 5 },
  modalStatus: { fontSize: 13, color: '#64748b', textAlign: 'center', marginBottom: 20 },
  summaryCard: { width: '100%', backgroundColor: '#f8fafc', borderRadius: 20, padding: 15, marginBottom: 20, borderWidth: 1, borderStyle: 'dashed', borderColor: '#cbd5e1' },
  summaryHeader: { fontSize: 12, fontWeight: 'bold', color: '#1e3a8a', marginBottom: 10, textTransform: 'uppercase' },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  summaryLabel: { fontSize: 13, color: '#64748b' },
  summaryValue: { fontSize: 13, fontWeight: '700', color: '#1e293b' },
  aliasInputContainer: { width: '100%', marginBottom: 20 },
  inputLabel: { fontSize: 12, fontWeight: 'bold', color: '#1e3a8a', marginBottom: 8, textTransform: 'uppercase' },
  aliasInput: { backgroundColor: '#f1f5f9', padding: 12, borderRadius: 16, fontSize: 16, color: '#1e293b', fontWeight: 'bold', textAlign: 'center' },
  inputHint: { fontSize: 11, color: '#94a3b8', marginTop: 6, textAlign: 'center' },
  modalWarningBox: { backgroundColor: '#fff7ed', padding: 15, borderRadius: 16, marginBottom: 25, borderWidth: 1, borderColor: '#ffedd5' },
  modalWarningText: { fontSize: 12, color: '#9a3412', textAlign: 'center', lineHeight: 18, fontWeight: '600' },
  modalFootnote: { fontSize: 11, color: '#94a3b8', textAlign: 'center', marginBottom: 25, lineHeight: 16 },
  modalActions: { flexDirection: 'row', width: '100%', justifyContent: 'space-between' },
  cancelBtn: { backgroundColor: '#f1f5f9', paddingVertical: 15, borderRadius: 18, width: '45%', alignItems: 'center' },
  cancelBtnText: { color: '#64748b', fontWeight: 'bold', fontSize: 15 },
  saveBtn: { backgroundColor: '#10b981', paddingVertical: 15, borderRadius: 18, width: '45%', alignItems: 'center', elevation: 2 },
  saveBtnText: { color: 'white', fontWeight: '900', fontSize: 15 },
  premiumDataBox: { marginVertical: 15, padding: 15, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 16 },
  premiumDataRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  premiumDataText: { marginLeft: 10, fontSize: 12, color: '#94a3b8' },
});
