import React, { useState, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, TextInput,
  Alert, Dimensions, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import { useMyAccounts } from '../context/MyAccountsContext';
import { useGlobalContext } from '../context/GlobalContext';
import { generateQRData } from '../utils/qrParser';

const { width } = Dimensions.get('window');

const CONCEPTOS = [
  'Alquileres', 'Aporte de Capital', 'Bienes Reg. Habit.', 'Bienes Reg. no Hab.',
  'Cuota', 'Expensas', 'Factura', 'Haberes', 'Honorarios',
  'Inmob. Habitualista', 'Inmobiliarias', 'Préstamo',
  'Reintegro de O.S. y Prep.', 'Seguro', 'Siniestros de Seguros',
  'Suscrip. Oblig. Neg.', 'Varios',
];

const MONTHLY_USD = 1;
const PLAN_MONTHS = 6;
const TOTAL_USD = MONTHLY_USD * PLAN_MONTHS;
const SYSTEM_PHONE = '+549999999999';

export default function GenerateQRScreen({ route, navigation }) {
  const { accounts, loaded } = useMyAccounts();
  const { userProfile, addRequest } = useGlobalContext();

  const [step, setStep] = useState('account');
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [amountStr, setAmountStr] = useState('0');
  const [selectedConcept, setSelectedConcept] = useState('');
  const [showConceptPicker, setShowConceptPicker] = useState(false);
  const [qrData, setQrData] = useState(null);

  const amount = useMemo(() => {
    const cleaned = amountStr.replace(/[^0-9.,]/g, '').replace(',', '.');
    const parsed = parseFloat(cleaned);
    return isNaN(parsed) || parsed < 0 ? 0 : Math.round(parsed * 100) / 100;
  }, [amountStr]);

  const isPremium = userProfile?.membershipType === 'premium';
  const canGoNext = amount > 0;

  const [subscribing, setSubscribing] = useState(false);

  const formatAmount = (val) => {
    return '$ ' + val.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const handleSubscribe = async () => {
    if (userProfile?.membershipType === 'minor') {
      Alert.alert('No disponible para menores', 'El plan Premium solo está disponible para mayores de 13 años.');
      return;
    }
    setSubscribing(true);
    try {
      const request = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 6),
        type: 'premium_subscription',
        amount: TOTAL_USD,
        concept: 'Suscripción Premium Paid for Me',
        status: 'pending',
        from: userProfile.alias || userProfile.name || userProfile.phoneNumber,
        fromPhone: userProfile.phoneNumber,
        toPhone: SYSTEM_PHONE,
        toName: 'Paid for Me',
        targetPhone: SYSTEM_PHONE,
        payerPhone: userProfile.phoneNumber,
        date: new Date().toLocaleString(),
        premiumQR: false,
      };
      await addRequest(request);
      Alert.alert(
        'Solicitud creada',
        `Se generó una solicitud de pago por USD ${TOTAL_USD} (${PLAN_MONTHS} cuotas de USD ${MONTHLY_USD}) para activar Premium.\n\nPagala desde "Pagar Solicitudes" y al completarse se habilitará el módulo.`,
        [
          { text: 'Ir a pagar', onPress: () => navigation.navigate('Parent') },
          { text: 'Después', style: 'cancel' },
        ]
      );
    } catch (e) {
      Alert.alert('Error', 'No se pudo crear la solicitud.');
    } finally {
      setSubscribing(false);
    }
  };

  const handleGenerateQR = () => {
    if (!userProfile?.cuit) {
      Alert.alert(
        'Completá tu CUIT primero',
        'Para generar QR de cobro necesitás tener el CUIT cargado.\n\nPodés completarlo desde tu Perfil.',
        [{ text: 'Entendido' }]
      );
      return;
    }
    if (!selectedAccount || !selectedConcept || amount <= 0) {
      Alert.alert('Completá los datos', 'Seleccioná una cuenta, ingresá un monto y elegí un concepto.');
      return;
    }
    const data = generateQRData({
      cbu: selectedAccount.cbu,
      name: userProfile.alias || userProfile.name || 'Usuario',
      amount,
      concept: selectedConcept,
    });
    setQrData(data);
    setStep('qr');
  };

  if (!loaded) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}><Text style={{ color: '#94a3b8' }}>Cargando...</Text></View>
      </SafeAreaView>
    );
  }

  if (!isPremium) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => { if (route.params?.fromDrawer) { navigation.navigate('Dashboard', { openDrawer: true }); } else { navigation.goBack(); } }} style={styles.headerBtn}>
            <Ionicons name="arrow-back" size={24} color="#1e3a8a" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Generar QR</Text>
          <View style={styles.headerBtn} />
        </View>
        <View style={styles.premiumLocked}>
          <View style={styles.lockCircle}>
            <Ionicons name="lock-closed" size={36} color="#1e3a8a" />
          </View>
          <Text style={styles.premiumLockedTitle}>Exclusivo Premium</Text>
          <Text style={styles.premiumLockedDesc}>
            Generar QR de cobro es un beneficio exclusivo para usuarios Premium.{'\n\n'}
            Con Premium también obtenés 50% de descuento en comisiones de transferencias.
          </Text>
          <TouchableOpacity
            style={styles.premiumSubscribeBtn}
            onPress={handleSubscribe}
            disabled={subscribing}
          >
            <Ionicons name="star" size={20} color="white" />
            <Text style={styles.premiumSubscribeBtnText}>
              {subscribing ? 'Procesando...' : 'Suscribirme ahora'}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => {
          if (qrData) { setQrData(null); setStep('confirm'); return; }
          if (route.params?.fromDrawer) { navigation.navigate('Dashboard', { openDrawer: true }); } else { navigation.goBack(); }
        }} style={styles.headerBtn}>
          <Ionicons name="arrow-back" size={24} color="#1e3a8a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Generar QR</Text>
        <View style={styles.headerBtn} />
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {step !== 'qr' && (
          <View style={styles.stepper}>
            {['account', 'amount', 'concept', 'confirm'].map((s, i) => (
              <React.Fragment key={s}>
                <View style={[styles.stepDot, step === s && styles.stepActive]}>
                  <Ionicons
                    name={step === s
                      ? (s === 'account' ? 'wallet' : s === 'amount' ? 'cash' : s === 'concept' ? 'document-text' : 'checkmark-circle')
                      : 'checkmark'}
                    size={16} color="white"
                  />
                </View>
                {i < 3 && <View style={styles.stepLine} />}
              </React.Fragment>
            ))}
          </View>
        )}

        {step === 'account' && (
          <View>
            <Text style={styles.sectionTitle}>¿A qué cuenta querés recibir?</Text>
            <Text style={styles.sectionDesc}>Seleccioná la cuenta donde llegará el pago.</Text>
            {accounts.length === 0 ? (
              <View style={styles.emptyAccounts}>
                <Ionicons name="wallet-outline" size={48} color="#cbd5e1" />
                <Text style={styles.emptyText}>No tenés cuentas registradas</Text>
                <TouchableOpacity style={[styles.primaryBtn, { alignSelf: 'stretch' }]} onPress={() => navigation.navigate('MyAccounts')}>
                  <Text style={styles.primaryBtnText}>Ir a Mis Cuentas</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                {accounts.map(acc => (
                  <TouchableOpacity
                    key={acc.id}
                    style={[styles.accountCard, selectedAccount?.id === acc.id && styles.accountCardSelected]}
                    onPress={() => { setSelectedAccount(acc); setStep('amount'); }}
                  >
                    <View style={styles.radioOuter}>
                      {selectedAccount?.id === acc.id ? <View style={styles.radioInner} /> : null}
                    </View>
                    <View style={styles.accountInfo}>
                      <Text style={styles.accountBank}>{acc.bankName}</Text>
                      <Text style={styles.accountCbu}>{acc.cbu}</Text>
                      {acc.alias ? <Text style={styles.accountAlias}>@{acc.alias}</Text> : null}
                    </View>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity style={styles.linkBtn} onPress={() => navigation.navigate('MyAccounts')}>
                  <Ionicons name="add-circle-outline" size={18} color="#1e3a8a" />
                  <Text style={styles.linkBtnText}>Agregar otra cuenta</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        )}

        {step === 'amount' && selectedAccount && (
          <View>
            <Text style={styles.sectionTitle}>¿Cuánto querés cobrar?</Text>
            <Text style={styles.sectionDesc}>
              Vas a recibir en <Text style={{ fontWeight: '800' }}>{selectedAccount.bankName}</Text>
            </Text>
            <View style={styles.amountInputContainer}>
              <Text style={styles.currencySymbol}>$</Text>
              <TextInput
                style={styles.amountInput}
                value={amountStr}
                onChangeText={setAmountStr}
                keyboardType="decimal-pad"
                placeholder="0,00"
                placeholderTextColor="#cbd5e1"
                autoFocus
              />
            </View>
            {amount > 0 && (
              <View style={styles.infoBox}>
                <Ionicons name="information-circle" size={18} color="#1e3a8a" />
                <Text style={styles.infoBoxText}>
                  El QR mostrará el monto total. La persona que lo escanee pagará exactamente {formatAmount(amount)}. Sin descuentos ni cargos extra.
                </Text>
              </View>
            )}
            <TouchableOpacity
              style={[styles.primaryBtn, amount <= 0 && styles.primaryBtnDisabled]}
              disabled={amount <= 0}
              onPress={() => setStep('concept')}
            >
              <Text style={styles.primaryBtnText}>Continuar</Text>
            </TouchableOpacity>
          </View>
        )}

        {step === 'concept' && (
          <View>
            <Text style={styles.sectionTitle}>Seleccioná un concepto</Text>
            <Text style={styles.sectionDesc}>Elegí el motivo del cobro.</Text>
            <TouchableOpacity style={styles.dropdown} onPress={() => setShowConceptPicker(true)}>
              <Text style={[styles.dropdownText, !selectedConcept && styles.dropdownPlaceholder]}>
                {selectedConcept || 'Tocá para elegir un concepto'}
              </Text>
              <Ionicons name="chevron-down" size={20} color="#64748b" />
            </TouchableOpacity>

            <Modal visible={showConceptPicker} transparent animationType="fade">
              <TouchableOpacity style={styles.modalOverlay2} activeOpacity={1} onPress={() => setShowConceptPicker(false)}>
                <View style={styles.pickerModal}>
                  <View style={styles.pickerHeader}>
                    <Text style={styles.pickerTitle}>Concepto</Text>
                    <TouchableOpacity onPress={() => setShowConceptPicker(false)}>
                      <Ionicons name="close" size={24} color="#64748b" />
                    </TouchableOpacity>
                  </View>
                  <ScrollView style={styles.pickerList}>
                    {CONCEPTOS.map(c => (
                      <TouchableOpacity
                        key={c}
                        style={[styles.pickerItem, selectedConcept === c && styles.pickerItemSelected]}
                        onPress={() => { setSelectedConcept(c); setShowConceptPicker(false); setStep('confirm'); }}
                      >
                        <Text style={[styles.pickerItemText, selectedConcept === c && styles.pickerItemTextSelected]}>
                          {c}
                        </Text>
                        {selectedConcept === c && <Ionicons name="checkmark" size={20} color="#1e3a8a" />}
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              </TouchableOpacity>
            </Modal>
          </View>
        )}

        {step === 'confirm' && selectedAccount && selectedConcept && amount > 0 && (
          <View>
            <Text style={styles.sectionTitle}>Confirmar QR</Text>
            <Text style={styles.sectionDesc}>Revisá los datos antes de generar el código.</Text>
            <View style={styles.confirmCard}>
              <View style={styles.confirmRow}>
                <Text style={styles.confirmLabel}>Cuenta destino</Text>
                <View style={styles.confirmValueBlock}>
                  <Text style={styles.confirmValueBold}>{selectedAccount.bankName}</Text>
                  <Text style={styles.confirmValueSmall}>{selectedAccount.cbu}</Text>
                </View>
              </View>
              <View style={styles.divider} />
              <View style={styles.confirmRow}>
                <Text style={styles.confirmLabel}>Concepto</Text>
                <Text style={styles.confirmValue}>{selectedConcept}</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.confirmRow}>
                <Text style={styles.confirmLabel}>Monto a cobrar</Text>
                <Text style={styles.confirmValueTotal}>{formatAmount(amount)}</Text>
              </View>
            </View>
            <View style={styles.infoBox}>
              <Ionicons name="shield-checkmark" size={18} color="#059669" />
              <Text style={styles.infoBoxText}>
                Beneficio Premium — Sin comisiones. La persona que escanee pagará el monto exacto.
              </Text>
            </View>
            <TouchableOpacity style={styles.primaryBtn} onPress={handleGenerateQR}>
              <Ionicons name="qr-code-outline" size={20} color="white" style={{ marginRight: 8 }} />
              <Text style={styles.primaryBtnText}>Generar QR</Text>
            </TouchableOpacity>
          </View>
        )}

        {step === 'qr' && selectedAccount && qrData && (
          <View style={styles.qrContainer}>
            <Text style={styles.sectionTitle}>Código QR generado</Text>
            <Text style={styles.sectionDesc}>
              Mostrá este código para que te escaneen y paguen.
            </Text>
            <View style={styles.qrCard}>
              <QRCode
                value={qrData}
                size={Math.min(width * 0.65, 280)}
                backgroundColor="white"
                color="#0f172a"
              />
            </View>
            <View style={styles.qrInfo}>
              <View style={styles.qrInfoRow}>
                <Text style={styles.qrInfoLabel}>Monto</Text>
                <Text style={styles.qrInfoValue}>{formatAmount(amount)}</Text>
              </View>
              <View style={styles.qrInfoRow}>
                <Text style={styles.qrInfoLabel}>Cuenta</Text>
                <Text style={styles.qrInfoValue}>{selectedAccount.bankName}</Text>
              </View>
              <View style={styles.qrInfoRow}>
                <Text style={styles.qrInfoLabel}>Concepto</Text>
                <Text style={styles.qrInfoValue}>{selectedConcept}</Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() => { setQrData(null); setStep('account'); setSelectedAccount(null); setAmountStr('0'); setSelectedConcept(''); }}
            >
              <Ionicons name="refresh-outline" size={20} color="#1e3a8a" />
              <Text style={styles.secondaryBtnText}>Generar otro QR</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>


    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: 'white',
    borderBottomWidth: 1, borderBottomColor: '#e2e8f0',
  },
  headerBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#1e3a8a' },
  premiumBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#92400e', paddingVertical: 10, gap: 8,
  },
  premiumBannerText: { color: 'white', fontSize: 12, fontWeight: '700' },
  content: { padding: 20, paddingBottom: 60 },
  stepper: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    marginBottom: 28, gap: 4,
  },
  stepDot: {
    width: 30, height: 30, borderRadius: 15, backgroundColor: '#cbd5e1',
    justifyContent: 'center', alignItems: 'center',
  },
  stepActive: { backgroundColor: '#1e3a8a' },
  stepLine: { width: 28, height: 2, backgroundColor: '#e2e8f0' },
  sectionTitle: { fontSize: 20, fontWeight: '800', color: '#0f172a', marginBottom: 6 },
  sectionDesc: { fontSize: 13, color: '#64748b', marginBottom: 20 },
  emptyAccounts: { alignItems: 'center', paddingVertical: 40, gap: 12 },
  emptyText: { fontSize: 14, color: '#94a3b8' },
  accountCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: 'white',
    borderRadius: 12, padding: 14, marginBottom: 10,
    borderWidth: 1.5, borderColor: '#e2e8f0',
  },
  accountCardSelected: { borderColor: '#1e3a8a', backgroundColor: '#f0f4ff' },
  radioOuter: {
    width: 20, height: 20, borderRadius: 10, borderWidth: 2,
    borderColor: '#94a3b8', justifyContent: 'center', alignItems: 'center', marginRight: 12,
  },
  radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#1e3a8a' },
  accountInfo: { flex: 1 },
  accountBank: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  accountCbu: { fontSize: 11, color: '#94a3b8', fontFamily: 'monospace', marginTop: 2 },
  accountAlias: { fontSize: 12, color: '#64748b', marginTop: 1 },
  linkBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12 },
  linkBtnText: { fontSize: 14, fontWeight: '600', color: '#1e3a8a' },
  amountInputContainer: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: 'white',
    borderRadius: 12, paddingHorizontal: 16, paddingVertical: 8,
    borderWidth: 1.5, borderColor: '#1e3a8a', marginBottom: 16,
  },
  currencySymbol: { fontSize: 28, fontWeight: '800', color: '#1e3a8a', marginRight: 8 },
  amountInput: { flex: 1, fontSize: 32, fontWeight: '900', color: '#0f172a', paddingVertical: 4 },
  infoBox: {
    flexDirection: 'row', alignItems: 'flex-start', backgroundColor: '#eff6ff',
    borderRadius: 10, padding: 12, marginBottom: 20, gap: 10,
  },
  infoBoxText: { fontSize: 12, color: '#1e40af', flex: 1, lineHeight: 16 },
  primaryBtn: {
    flexDirection: 'row', backgroundColor: '#1e3a8a', paddingVertical: 14,
    borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginTop: 10,
  },
  primaryBtnDisabled: { opacity: 0.5 },
  primaryBtnText: { color: 'white', fontSize: 16, fontWeight: '700' },
  secondaryBtn: {
    flexDirection: 'row', paddingVertical: 16, borderRadius: 12,
    justifyContent: 'center', alignItems: 'center', marginTop: 10, gap: 8,
    borderWidth: 1.5, borderColor: '#1e3a8a',
  },
  secondaryBtnText: { color: '#1e3a8a', fontSize: 16, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  conceptChip: {
    backgroundColor: 'white', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10,
    borderWidth: 1, borderColor: '#e2e8f0',
  },
  conceptChipSelected: { backgroundColor: '#1e3a8a', borderColor: '#1e3a8a' },
  conceptChipText: { fontSize: 13, fontWeight: '600', color: '#334155' },
  conceptChipTextSelected: { color: 'white' },
  confirmCard: {
    backgroundColor: 'white', borderRadius: 12, padding: 16, marginBottom: 16,
    borderWidth: 1, borderColor: '#e2e8f0',
  },
  confirmRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 8,
  },
  confirmLabel: { fontSize: 13, color: '#64748b', flex: 0.45 },
  confirmValue: { fontSize: 14, fontWeight: '700', color: '#0f172a', flex: 0.55, textAlign: 'right' },
  confirmValueBlock: { flex: 0.55, alignItems: 'flex-end' },
  confirmValueBold: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  confirmValueSmall: { fontSize: 10, color: '#94a3b8', fontFamily: 'monospace', marginTop: 1 },
  confirmValueTotal: { fontSize: 18, fontWeight: '900', color: '#059669' },
  divider: { height: 1, backgroundColor: '#f1f5f9' },
  qrContainer: { alignItems: 'center' },
  qrCard: {
    backgroundColor: 'white', borderRadius: 20, padding: 24, marginBottom: 20,
    borderWidth: 2, borderColor: '#1e3a8a', elevation: 8, shadowColor: '#1e3a8a',
    shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 12,
  },
  qrInfo: {
    backgroundColor: 'white', borderRadius: 12, padding: 16, width: '100%', marginBottom: 20,
    borderWidth: 1, borderColor: '#e2e8f0',
  },
  qrInfoRow: {
    flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6,
  },
  qrInfoLabel: { fontSize: 13, color: '#64748b' },
  qrInfoValue: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  modalContent: {
    backgroundColor: 'white', borderRadius: 20, padding: 24, width: '100%',
    maxHeight: '90%',
  },
  modalIcon: { alignItems: 'center', marginBottom: 12 },
  modalTitle: { fontSize: 22, fontWeight: '800', color: '#0f172a', textAlign: 'center', marginBottom: 8 },
  modalDesc: { fontSize: 13, color: '#64748b', textAlign: 'center', lineHeight: 18, marginBottom: 16 },
  modalBenefits: { gap: 10, marginBottom: 16 },
  modalBenefitRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  modalBenefitText: { fontSize: 14, color: '#334155' },
  modalPrice: { fontSize: 15, fontWeight: '800', color: '#1e3a8a', textAlign: 'center', marginBottom: 16 },
  subscribeBtn: {
    flexDirection: 'row', backgroundColor: '#1e3a8a', paddingVertical: 14,
    borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginBottom: 10,
  },
  subscribeBtnText: { color: 'white', fontSize: 16, fontWeight: '700' },
  modalCloseBtn: { paddingVertical: 10, alignItems: 'center' },
  modalCloseBtnText: { fontSize: 14, color: '#94a3b8', fontWeight: '600' },
  dropdown: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'white', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#e2e8f0' },
  dropdownText: { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  dropdownPlaceholder: { color: '#94a3b8', fontWeight: '400' },
  modalOverlay2: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 24 },
  pickerModal: { backgroundColor: 'white', borderRadius: 16, maxHeight: '70%', overflow: 'hidden' },
  pickerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  pickerTitle: { fontSize: 17, fontWeight: '800', color: '#0f172a' },
  pickerList: { paddingVertical: 4 },
  pickerItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  pickerItemSelected: { backgroundColor: '#eff6ff' },
  pickerItemText: { fontSize: 15, fontWeight: '600', color: '#334155' },
  pickerItemTextSelected: { color: '#1e3a8a', fontWeight: '800' },
  premiumLocked: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 },
  lockCircle: {
    width: 80, height: 80, borderRadius: 40, backgroundColor: '#e0e7ff',
    justifyContent: 'center', alignItems: 'center', marginBottom: 20,
  },
  premiumLockedTitle: { fontSize: 22, fontWeight: '800', color: '#0f172a', textAlign: 'center' },
  premiumLockedDesc: { fontSize: 14, color: '#64748b', textAlign: 'center', lineHeight: 20, marginTop: 10, marginBottom: 28 },
  premiumSubscribeBtn: {
    flexDirection: 'row', backgroundColor: '#1e3a8a', paddingVertical: 14,
    borderRadius: 12, width: '100%', justifyContent: 'center', alignItems: 'center', gap: 8,
  },
  premiumSubscribeBtnText: { color: 'white', fontSize: 16, fontWeight: '700' },
});
