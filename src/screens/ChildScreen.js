import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, Modal, Alert,
  Dimensions, ActivityIndicator, TextInput, FlatList
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../services/LocalStorage';
import { useGlobalContext } from '../context/GlobalContext';
import { parseQRCode } from '../utils/qrParser';
const { width } = Dimensions.get('window');

export default function ChildScreen({ navigation }) {
  const { userProfile } = useGlobalContext();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [scannedData, setScannedData] = useState(null);
  const [amountStr, setAmountStr] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [showPayerModal, setShowPayerModal] = useState(false);
  const [trustedPayers, setTrustedPayers] = useState([]);

  const loadInitialData = async () => {
    try {
      const payersStored = await AsyncStorage.getItem('@trusted_payers');
      if (payersStored) setTrustedPayers(JSON.parse(payersStored));
    } catch (e) {
      console.log("Error inicial ChildScreen", e);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  const amountResolved = scannedData?.amount > 0;

  const getBaseAmount = () => {
    if (amountResolved) return scannedData.amount;
    return parseFloat(amountStr) || 0;
  };

  const sendToTrustedPayer = (payer) => {
    const baseAmt = getBaseAmount();
    if (baseAmt <= 0) {
      Alert.alert('Error', amountResolved ? 'El monto del QR no es válido.' : 'Por favor ingresa un monto válido.');
      return;
    }
    const isPremiumQR = scannedData?.premiumQR === true;
    const fee = isPremiumQR ? 0 : Math.round(baseAmt * FEE_RATE * 100) / 100;
    const total = isPremiumQR ? baseAmt : baseAmt + fee;
    navigation.navigate('SelectPayer', {
      phoneNumber: userProfile.phoneNumber,
      paymentData: {
        commerceName: scannedData?.commerceName || 'Comercio',
        amount: baseAmt, fee, total,
        cbuCvu: scannedData?.cbuCvu,
        terminalId: scannedData?.terminalId,
        externalId: scannedData?.externalId,
        trustedPayerId: payer.id,
        premiumQR: isPremiumQR,
      }
    });
  };

  const handleBarCodeScanned = ({ data }) => {
    if (scanned || isProcessing) return;
    setScanned(true);
    const parsed = parseQRCode(data);
    setScannedData(parsed);
    if (parsed.amount > 0) {
      setAmountStr(parsed.amount.toString());
    }
    console.log("[QR] parsed:", parsed.commerceName, "dest:", parsed.cbuCvu, "amount:", parsed.amount, "network:", parsed.network);
  };

  const FEE_RATE = 0.05;

  const requestPayment = async () => {
    const baseAmt = getBaseAmount();
    if (baseAmt <= 0) {
      Alert.alert('Error', amountResolved ? 'El monto del QR no es válido.' : 'Por favor ingresa un monto válido.');
      return;
    }
    const isPremiumQR = scannedData?.premiumQR === true;
    const fee = isPremiumQR ? 0 : Math.round(baseAmt * FEE_RATE * 100) / 100;
    const total = isPremiumQR ? baseAmt : baseAmt + fee;

    navigation.navigate('SelectPayer', {
      phoneNumber: userProfile.phoneNumber,
      paymentData: {
        commerceName: scannedData?.commerceName || 'Comercio',
        amount: baseAmt,
        fee,
        total,
        cbuCvu: scannedData?.cbuCvu,
        terminalId: scannedData?.terminalId,
        externalId: scannedData?.externalId,
        premiumQR: isPremiumQR,
      }
    });
  };

  if (!permission) {
    return (
      <View style={styles.centered}>
        <Text>Solicitando permiso de cámara...</Text>
        <TouchableOpacity onPress={requestPermission} style={styles.btn}>
          <Text style={styles.btnText}>Dar Permiso</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: '#f8fafc', justifyContent: 'center' }]}>
        <View style={[styles.header, { position: 'absolute', top: 40, left: 0, width: '100%', backgroundColor: 'transparent', borderBottomWidth: 0 }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={[styles.backBtn, { backgroundColor: 'rgba(30, 58, 138, 0.1)' }]}>
            <Ionicons name="chevron-back" size={24} color="#1e3a8a" />
          </TouchableOpacity>
        </View>
        <View style={styles.centered}>
          <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: '#eff6ff', justifyContent: 'center', alignItems: 'center', marginBottom: 20 }}>
            <Ionicons name="camera" size={40} color="#3b82f6" />
          </View>
          <Text style={{ fontSize: 22, fontWeight: '900', color: '#1e3a8a', textAlign: 'center', marginBottom: 10 }}>
            Permiso de Cámara
          </Text>
          <Text style={{ textAlign: 'center', color: '#64748b', paddingHorizontal: 40, marginBottom: 30, fontSize: 15, lineHeight: 22 }}>
            Para poder escanear el código QR del comercio o ticket, necesitamos acceso a la cámara de tu dispositivo.
          </Text>
          <TouchableOpacity
            style={{ backgroundColor: '#1e3a8a', paddingHorizontal: 30, paddingVertical: 15, borderRadius: 25, shadowColor: '#1e3a8a', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 5, elevation: 5 }}
            onPress={requestPermission}
          >
            <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 16 }}>Otorgar Permiso</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: scannedData ? '#f8fafc' : 'black' }]}>
      {!scannedData ? (
        <>
          <View style={[styles.header, { borderBottomWidth: 0 }]}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
              <Ionicons name="chevron-back" size={24} color="white" />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: 'white' }]}>Escanear QR</Text>
          </View>
          <CameraView
            style={styles.camera}
            onBarcodeScanned={handleBarCodeScanned}
            barcodeScannerSettings={{ barcodeTypes: ['qr', 'pdf417'] }}
          >
            <View style={styles.overlay}>
              <View style={styles.scanFrame} />
              <Text style={styles.overlayText}>Apunta al QR del comercio o ticket</Text>
            </View>
          </CameraView>
        </>
      ) : (
        <ScrollView style={styles.formContainer} showsVerticalScrollIndicator={false}>
          <View style={styles.form}>
            <View style={styles.fieldGroup}>
              <Text style={styles.groupLabel}>DATOS DE LA SOLICITUD</Text>
              <View style={styles.infoField}>
                <Ionicons name="business-outline" size={20} color="#1e3a8a" />
                <View style={styles.fieldTexts}>
                  <Text style={styles.fieldLabel}>Comercio</Text>
                  <Text style={styles.fieldValue}>{scannedData.commerceName || 'No detectado'}</Text>
                </View>
              </View>
              <View style={styles.infoField}>
                <Ionicons name="card-outline" size={20} color="#1e3a8a" />
                <View style={styles.fieldTexts}>
                  <Text style={styles.fieldLabel}>Destino</Text>
                  <Text style={styles.fieldValue} selectable>{scannedData.cbuCvu || 'Sin datos de pago'}</Text>
                </View>
              </View>
              <View style={styles.infoField}>
                <Ionicons name="desktop-outline" size={20} color="#64748b" />
                <View style={styles.fieldTexts}>
                  <Text style={styles.fieldLabel}>ID Terminal / Caja</Text>
                  <Text style={styles.fieldValue}>{scannedData.terminalId || 'sin registro'}</Text>
                </View>
              </View>
              <View style={styles.infoField}>
                <Ionicons name="receipt-outline" size={20} color="#64748b" />
                <View style={styles.fieldTexts}>
                  <Text style={styles.fieldLabel}>ID Transacción / Ticket</Text>
                  <Text style={styles.fieldValue}>{scannedData.externalId || 'sin registro'}</Text>
                </View>
              </View>
            </View>

            <View style={[styles.feeBreakdown, { paddingBottom: 15 }]}>
              <View style={[styles.breakdownRow, { alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#cbd5e1', paddingBottom: 5, marginBottom: 10 }]}>
                <Text style={[styles.breakdownLabel, { fontWeight: 'bold', color: '#1e293b', fontSize: 14 }]}>Monto total de la compra:</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={{ fontSize: 18, fontWeight: '900', color: scannedData.amount > 0 ? '#1e3a8a' : '#94a3b8' }}>$</Text>
                  {scannedData.amount > 0 ? (
                    <Text style={{ fontSize: 18, fontWeight: '900', color: '#1e3a8a', marginLeft: 4 }}>
                      {scannedData.amount.toFixed(2)}
                    </Text>
                  ) : (
                    <TextInput
                      style={{ fontSize: 18, fontWeight: '900', color: '#1e3a8a', textAlign: 'right', minWidth: 80, marginLeft: 2 }}
                      value={amountStr}
                      placeholder="0.00"
                      keyboardType="decimal-pad"
                      onChangeText={setAmountStr}
                    />
                  )}
                </View>
              </View>
              {scannedData.amount <= 0 && (
                <View style={{ backgroundColor: '#fef3c7', padding: 10, borderRadius: 8, marginBottom: 8 }}>
                  <Text style={{ fontSize: 12, color: '#92400e', textAlign: 'center' }}>
                    El monto no se pudo detectar automáticamente. Ingresalo manualmente.
                  </Text>
                </View>
              )}
              {parseFloat(amountStr) > 0 && (
                <>
                  <View style={[styles.breakdownRow, { justifyContent: 'space-between' }]}>
                    <Text style={styles.breakdownLabel}>
                      Costo del Servicio (5%):
                    </Text>
                    <Text style={styles.breakdownVal}>
                      ${(parseFloat(amountStr) * FEE_RATE).toFixed(2)}
                    </Text>
                  </View>
                  <View style={[styles.breakdownRow, styles.totalRow, { justifyContent: 'space-between' }]}>
                    <Text style={styles.totalLabel}>TOTAL A SOLICITAR:</Text>
                    <Text style={styles.totalVal}>
                      ${(parseFloat(amountStr) * (1 + FEE_RATE)).toFixed(2)}
                    </Text>
                  </View>
                </>
              )}
            </View>

            <TouchableOpacity style={styles.requestBtn} onPress={requestPayment} disabled={isProcessing}>
              {isProcessing ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text style={styles.requestBtnText}>
                  {userProfile?.membershipType === 'minor' ? 'Enviar a mi tutor' : 'Enviar Solicitud'}
                </Text>
              )}
            </TouchableOpacity>

            <View style={styles.actionGrid}>
              <TouchableOpacity
                style={[styles.actionGridBtn, styles.retryBtnOutline]}
                onPress={() => { setScannedData(null); setScanned(false); }}
              >
                <Ionicons name="refresh-outline" size={18} color="white" />
                <Text style={styles.retryBtnText}>Reintentar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionGridBtn, styles.cancelBtnOutline]}
                onPress={() => navigation.goBack()}
              >
                <Ionicons name="close-outline" size={18} color="white" />
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      )}

      <Modal visible={showPayerModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>¿A quién le solicitas el pago?</Text>
            <FlatList
              data={trustedPayers}
              keyExtractor={item => item.id}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.payerItem} onPress={() => sendToTrustedPayer(item)}>
                  <View style={styles.payerIcon}>
                    <Ionicons name="person-outline" size={24} color="#1e3a8a" />
                  </View>
                  <View>
                    <Text style={styles.payerName}>{item.name}</Text>
                    <Text style={styles.payerPhone}>{item.phone}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color="#cbd5e1" style={{ marginLeft: 'auto' }} />
                </TouchableOpacity>
              )}
            />
            <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setShowPayerModal(false)}>
              <Text style={styles.modalCloseBtnText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: 'white' },
  header: {
    flexDirection: 'row', alignItems: 'center', padding: 20,
    borderBottomWidth: 1, borderBottomColor: '#f1f5f9',
  },
  backBtn: { padding: 5 },
  headerTitle: { fontSize: 18, fontWeight: 'bold', marginLeft: 15, color: '#1e293b' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  camera: { flex: 1 },
  overlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center', alignItems: 'center',
  },
  scanFrame: { width: 250, height: 250, borderWidth: 2, borderColor: 'white', borderRadius: 20 },
  overlayText: { color: 'white', marginTop: 20, fontWeight: 'bold' },
  formContainer: { flex: 1, backgroundColor: '#f8fafc' },
  form: { paddingHorizontal: 20, paddingTop: 5, paddingBottom: 20 },
  fieldGroup: {
    backgroundColor: 'white', borderRadius: 24, padding: 15, marginBottom: 15,
    elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05, shadowRadius: 10,
  },
  groupLabel: {
    fontSize: 10, fontWeight: '900', color: '#94a3b8', marginBottom: 10,
    letterSpacing: 1.5, textAlign: 'center',
  },
  infoField: {
    flexDirection: 'row', alignItems: 'center', marginBottom: 10,
    borderBottomWidth: 1, borderBottomColor: '#f1f5f9', paddingBottom: 8,
  },
  fieldTexts: { marginLeft: 15, flex: 1 },
  fieldLabel: { fontSize: 10, color: '#94a3b8', textTransform: 'uppercase', fontWeight: 'bold' },
  fieldValue: { fontSize: 16, fontWeight: 'bold', color: '#1e293b', marginTop: 2 },
  feeBreakdown: {
    backgroundColor: '#f1f5f9', padding: 15, borderRadius: 16, marginBottom: 25,
  },
  breakdownRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  breakdownLabel: { fontSize: 12, color: '#64748b' },
  breakdownVal: { fontSize: 12, fontWeight: 'bold', color: '#1e293b' },
  totalRow: { borderTopWidth: 1, borderTopColor: '#cbd5e1', paddingTop: 10, marginTop: 5 },
  totalLabel: { fontSize: 16, fontWeight: '900', color: '#1e3a8a' },
  totalVal: { fontSize: 20, fontWeight: '900', color: '#1e3a8a' },
  requestBtn: {
    backgroundColor: '#1e3a8a', paddingVertical: 15, borderRadius: 16,
    alignItems: 'center', elevation: 4,
  },
  requestBtnText: { color: 'white', fontSize: 18, fontWeight: 'bold' },
  actionGrid: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  actionGridBtn: {
    flex: 0.48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 10, borderRadius: 12,
  },
  retryBtnOutline: { backgroundColor: '#0f766e' },
  cancelBtnOutline: { backgroundColor: '#ef4444' },
  retryBtnText: { color: 'white', fontSize: 14, fontWeight: 'bold', marginLeft: 8 },
  cancelBtnText: { color: 'white', fontSize: 14, fontWeight: 'bold', marginLeft: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  modalContent: {
    backgroundColor: 'white', borderTopLeftRadius: 30, borderTopRightRadius: 30,
    padding: 30, maxHeight: '80%',
  },
  modalTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 20, textAlign: 'center' },
  payerItem: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8fafc',
    padding: 15, borderRadius: 16, marginBottom: 12,
  },
  payerIcon: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: '#f1f5f9',
    justifyContent: 'center', alignItems: 'center', marginRight: 15,
  },
  payerName: { fontSize: 16, fontWeight: 'bold', color: '#1e293b' },
  payerPhone: { fontSize: 13, color: '#64748b' },
  modalCloseBtn: { marginTop: 10, paddingVertical: 15, alignItems: 'center' },
  modalCloseBtnText: { color: '#ef4444', fontWeight: 'bold' },
  btn: { backgroundColor: '#1e3a8a', padding: 15, borderRadius: 10, marginTop: 15 },
  btnText: { color: 'white', fontWeight: 'bold' },
});
