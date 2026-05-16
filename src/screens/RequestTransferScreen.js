import React, { useState, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, TextInput,
  Alert, Dimensions, Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useMyAccounts } from '../context/MyAccountsContext';
import { useGlobalContext } from '../context/GlobalContext';

const { width } = Dimensions.get('window');
const FEE_RATE = 0.05;
const PREMIUM_DISCOUNT = 0.5;

const CONCEPTOS = [
  'Alquileres', 'Aporte de Capital', 'Bienes Reg. Habit.', 'Bienes Reg. no Hab.',
  'Cuota', 'Expensas', 'Factura', 'Haberes', 'Honorarios',
  'Inmob. Habitualista', 'Inmobiliarias', 'Préstamo',
  'Reintegro de O.S. y Prep.', 'Seguro', 'Siniestros de Seguros',
  'Suscrip. Oblig. Neg.', 'Varios',
];

export default function RequestTransferScreen({ navigation }) {
  const { accounts, loaded } = useMyAccounts();
  const { userProfile } = useGlobalContext();

  const [step, setStep] = useState('account');
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [amountStr, setAmountStr] = useState('0');
  const [selectedConcept, setSelectedConcept] = useState('');
  const [showConceptPicker, setShowConceptPicker] = useState(false);

  const isPremium = userProfile?.membershipType === 'premium';

  const amount = useMemo(() => {
    const cleaned = amountStr.replace(/[^0-9.,]/g, '').replace(',', '.');
    const parsed = parseFloat(cleaned);
    return isNaN(parsed) || parsed < 0 ? 0 : Math.round(parsed * 100) / 100;
  }, [amountStr]);

  const fee5 = useMemo(() => Math.round(amount * FEE_RATE * 100) / 100, [amount]);
  const discount25 = useMemo(() => Math.round(fee5 * PREMIUM_DISCOUNT * 100) / 100, [fee5]);
  const fee = useMemo(() => isPremium ? Math.round((fee5 - discount25) * 100) / 100 : fee5, [amount, isPremium, fee5, discount25]);
  const netAmount = useMemo(() => Math.round((amount - fee) * 100) / 100, [amount, fee]);

  const canGoToContact = amount > 0 && selectedAccount && selectedConcept;

  const formatAmount = (val) => {
    return '$ ' + val.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const goToSelectPayer = () => {
    if (!userProfile?.cuit) {
      Alert.alert(
        'Completá tu CUIT primero',
        'Para pedir transferencias necesitás tener el CUIT cargado.\n\nPodés completarlo desde tu Perfil.',
        [{ text: 'Entendido' }]
      );
      return;
    }
    if (!canGoToContact) {
      Alert.alert('Completá los datos', 'Seleccioná una cuenta, ingresá un monto y elegí un concepto.');
      return;
    }
    navigation.navigate('SelectPayer', {
      paymentData: {
        amount,
        fee,
        netAmount,
        concept: selectedConcept,
        commerceName: `${userProfile.alias || userProfile.name} — Pedido de transferencia`,
        type: 'transfer_request',
        accountInfo: {
          cbu: selectedAccount.cbu,
          bankName: selectedAccount.bankName,
          alias: selectedAccount.alias,
          titular: selectedAccount.titular,
          type: selectedAccount.type,
        },
        commissionPaidByRequester: true,
      },
    });
  };

  if (!loaded) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}><Text style={{ color: '#94a3b8' }}>Cargando...</Text></View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn}>
          <Ionicons name="arrow-back" size={24} color="#1e3a8a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Pedir Transferencia</Text>
        <View style={styles.headerBtn} />
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.stepper}>
          <View style={[styles.stepDot, step === 'account' && styles.stepActive]}>
            <Ionicons name={step === 'account' ? 'wallet' : 'checkmark'} size={16} color="white" />
          </View>
          <View style={styles.stepLine} />
          <View style={[styles.stepDot, step === 'amount' && styles.stepActive]}>
            <Ionicons name={step === 'amount' ? 'cash' : 'checkmark'} size={16} color="white" />
          </View>
          <View style={styles.stepLine} />
          <View style={[styles.stepDot, step === 'concept' && styles.stepActive]}>
            <Ionicons name={step === 'concept' ? 'document-text' : 'checkmark'} size={16} color="white" />
          </View>
          <View style={styles.stepLine} />
          <View style={[styles.stepDot, step === 'confirm' && styles.stepActive]}>
            <Ionicons name={step === 'confirm' ? 'checkmark-circle' : 'ellipse-outline'} size={16} color="white" />
          </View>
        </View>

        {step === 'account' && (
          <View>
            <Text style={styles.sectionTitle}>¿A qué cuenta querés recibir?</Text>
            <Text style={styles.sectionDesc}>Elegí una cuenta bancaria o billetera donde recibir el dinero.</Text>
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
                      {selectedAccount?.id === acc.id ? (
                        <View style={styles.radioInner} />
                      ) : null}
                    </View>
                    <View style={styles.accountInfo}>
                      <Text style={styles.accountBank}>{acc.bankName}</Text>
                      <Text style={styles.accountCbu}>{acc.cbu}</Text>
                      {acc.alias ? <Text style={styles.accountAlias}>@{acc.alias}</Text> : null}
                    </View>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  style={styles.linkBtn}
                  onPress={() => navigation.navigate('MyAccounts')}
                >
                  <Ionicons name="add-circle-outline" size={18} color="#1e3a8a" />
                  <Text style={styles.linkBtnText}>Agregar otra cuenta</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        )}

        {step === 'amount' && selectedAccount && (
          <View>
            <Text style={styles.sectionTitle}>¿Cuánto querés pedir?</Text>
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
              <View style={styles.liveBreakdown}>
                <View style={styles.breakdownRow}>
                  <Text style={styles.breakdownLabel}>Monto solicitado</Text>
                  <Text style={styles.breakdownValue}>{formatAmount(amount)}</Text>
                </View>
                <View style={styles.breakdownRow}>
                  <Text style={styles.breakdownLabel}>Comisión ({(isPremium ? 2.5 : 5).toFixed(1)}%)</Text>
                  <Text style={[styles.breakdownValue, { color: '#ef4444' }]}>- {formatAmount(fee)}</Text>
                </View>
                {isPremium && (
                  <View style={styles.breakdownRow}>
                    <Text style={[styles.breakdownLabel, { color: '#10b981' }]}>50% descuento Premium</Text>
                    <Text style={[styles.breakdownValue, { color: '#10b981' }]}>- {formatAmount(discount25)}</Text>
                  </View>
                )}
                <View style={[styles.breakdownRow, styles.breakdownTotal]}>
                  <Text style={styles.breakdownLabelTotal}>Total a recibir</Text>
                  <Text style={styles.breakdownValueTotal}>{formatAmount(netAmount)}</Text>
                </View>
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
            <Text style={styles.sectionDesc}>Elegí el motivo de la transferencia.</Text>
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
            <Text style={styles.sectionTitle}>Confirmar pedido</Text>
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
                <Text style={styles.confirmLabel}>Monto solicitado</Text>
                <Text style={styles.confirmValue}>{formatAmount(amount)}</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.confirmRow}>
                <Text style={styles.confirmLabel}>Comisión ({(isPremium ? 2.5 : 5).toFixed(1)}%)</Text>
                <Text style={[styles.confirmValue, { color: '#ef4444' }]}>- {formatAmount(fee)}</Text>
              </View>
              {isPremium && (
                <>
                  <View style={styles.divider} />
                  <View style={styles.confirmRow}>
                    <Text style={[styles.confirmLabel, { color: '#10b981' }]}>50% descuento Premium</Text>
                    <Text style={[styles.confirmValue, { color: '#10b981' }]}>- {formatAmount(discount25)}</Text>
                  </View>
                </>
              )}
              <View style={styles.divider} />
              <View style={styles.confirmRow}>
                <Text style={styles.confirmLabelTotal}>Total a recibir</Text>
                <Text style={styles.confirmValueTotal}>{formatAmount(netAmount)}</Text>
              </View>
            </View>
            <TouchableOpacity style={styles.primaryBtn} onPress={goToSelectPayer}>
              <Ionicons name="send-outline" size={20} color="white" style={{ marginRight: 8 }} />
              <Text style={styles.primaryBtnText}>Elegir contacto para cobrar</Text>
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
  stepLine: { width: 32, height: 2, backgroundColor: '#e2e8f0' },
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
  liveBreakdown: {
    backgroundColor: 'white', borderRadius: 12, padding: 14, marginBottom: 20,
    borderWidth: 1, borderColor: '#e2e8f0',
  },
  breakdownRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 6,
  },
  breakdownLabel: { fontSize: 13, color: '#64748b' },
  breakdownValue: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  breakdownTotal: { borderTopWidth: 1, borderTopColor: '#e2e8f0', marginTop: 4, paddingTop: 8 },
  breakdownLabelTotal: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  breakdownValueTotal: { fontSize: 16, fontWeight: '900', color: '#059669' },
  primaryBtn: {
    flexDirection: 'row', backgroundColor: '#1e3a8a', paddingVertical: 14,
    borderRadius: 12, justifyContent: 'center', alignItems: 'center',
    marginTop: 10,
  },
  primaryBtnDisabled: { opacity: 0.5 },
  primaryBtnText: { color: 'white', fontSize: 16, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  conceptChip: {
    backgroundColor: 'white', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10,
    borderWidth: 1, borderColor: '#e2e8f0',
  },
  conceptChipSelected: { backgroundColor: '#1e3a8a', borderColor: '#1e3a8a' },
  conceptChipText: { fontSize: 13, fontWeight: '600', color: '#334155' },
  conceptChipTextSelected: { color: 'white' },
  confirmCard: {
    backgroundColor: 'white', borderRadius: 12, padding: 16, marginBottom: 20,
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
  confirmLabelTotal: { fontSize: 15, fontWeight: '800', color: '#0f172a', flex: 0.45 },
  confirmValueTotal: { fontSize: 18, fontWeight: '900', color: '#059669', flex: 0.55, textAlign: 'right' },
  divider: { height: 1, backgroundColor: '#f1f5f9' },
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
});
