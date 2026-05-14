import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, TextInput, ScrollView,
  Modal, Dimensions, ActivityIndicator, Alert, FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useGlobalContext } from '../context/GlobalContext';
import { getInstalledWallets } from '../utils/walletDetector';
import { exchangeRateService } from '../services/exchangeRateService';
import { useAgenda } from '../context/AgendaContext';

const { width } = Dimensions.get('window');
const FEE_RATE = 0.05;
const PREMIUM_DISCOUNT = 0.5;
const POINTS_COST = 100;
const SYMBOLIC_FEE = 0.01;

export default function TransferScreen({ navigation }) {
  const { userProfile, deductPoints, addRequest } = useGlobalContext();
  const { recipients } = useAgenda();
  const [step, setStep] = useState('select');
  const [selectedRecipient, setSelectedRecipient] = useState(null);
  const [amount, setAmount] = useState('');
  const [processing, setProcessing] = useState(false);
  const [walletModal, setWalletModal] = useState(false);
  const [premiumModal, setPremiumModal] = useState(false);
  const [pointsModal, setPointsModal] = useState(false);
  const [installedWallets, setInstalledWallets] = useState([]);
  const [exchangeRates, setExchangeRates] = useState(null);
  const [isTxPremium, setIsTxPremium] = useState(false);
  const [isRedeemed, setIsRedeemed] = useState(false);

  const isPremium = userProfile?.membershipType === 'premium';
  const baseAmt = parseFloat(amount) || 0;
  const fee5 = baseAmt * FEE_RATE;
  const discount25 = fee5 * PREMIUM_DISCOUNT;
  const baseFee = isPremium || isTxPremium ? fee5 - discount25 : fee5;
  const calculatedFee = isRedeemed ? SYMBOLIC_FEE : baseFee;
  const finalTotal = baseAmt + calculatedFee;

  const openWallets = async () => {
    const wallets = await getInstalledWallets();
    setInstalledWallets(wallets);
    setWalletModal(true);
  };

  const handlePremiumOffer = () => {
    if (userProfile?.membershipType === 'minor') {
      Alert.alert('No disponible para menores', 'El plan Premium solo está disponible para mayores de 13 años.');
      return;
    }
    exchangeRateService.getDolarBlue().then(rates => {
      setExchangeRates(rates);
      setPremiumModal(true);
    });
  };

  const handleSubscribePremium = async () => {
    setIsTxPremium(true);
    setPremiumModal(false);
    Alert.alert('¡Premium activado!', 'El descuento del 50% en comisiones aplica desde esta transacción.');
  };

  const openPointsRedeem = () => {
    setPointsModal(true);
  };

  const handleRedeemPoints = async () => {
    setProcessing(true);
    const success = await deductPoints(userProfile.phoneNumber, POINTS_COST, 'Canje comisión TC');
    if (success) {
      setIsRedeemed(true);
      Alert.alert('Canje exitoso', 'La comisión será bonificada (cargo simbólico de $0.01).');
      setPointsModal(false);
    } else {
      Alert.alert('Error', `No tenés suficientes puntos. Necesitás ${POINTS_COST}.`);
    }
    setProcessing(false);
  };

  const handleWalletSelect = async (wallet) => {
    setWalletModal(false);
    setProcessing(true);
    try {
      const recipientName = selectedRecipient?.name || '';
      const request = {
        id: Date.now().toString() + Math.random().toString(36).substr(2, 6),
        commerceName: recipientName,
        recipientCbu: selectedRecipient?.identifier || '',
        recipientBank: selectedRecipient?.bank || '',
        amount: baseAmt,
        fee: calculatedFee,
        total: finalTotal,
        split: {
          destinatario: { cbu: selectedRecipient?.identifier, amount: baseAmt },
          comision: { cbu: 'DOSANTANDER', amount: calculatedFee },
        },
        from: userProfile.alias || userProfile.name || userProfile.phoneNumber,
        fromPhone: userProfile.phoneNumber,
        toPhone: userProfile.phoneNumber,
        targetPhone: userProfile.phoneNumber,
        payerPhone: userProfile.phoneNumber,
        status: 'paid',
        date: new Date().toLocaleString(),
        paymentDate: new Date().toLocaleString(),
        paymentMethod: 'tc',
        pointsRedeemed: isRedeemed,
        isTxPremium: isTxPremium || isPremium,
      };
      await addRequest(request);
      Alert.alert(
        'Transferencia enviada',
        `Se transfirieron $${baseAmt.toFixed(2)} a ${recipientName}.\n\nAbriste ${wallet?.name || 'tu billetera'} para pagar la comisión de $${calculatedFee.toFixed(2)}.\n\nSplit: $${baseAmt.toFixed(2)} → ${recipientName}\n$${calculatedFee.toFixed(2)} → DOSANTANDER (comisión)`,
        [{ text: 'OK', onPress: () => navigation.navigate('Dashboard') }]
      );
    } catch (e) {
      Alert.alert('Error', 'No se pudo completar la transferencia.');
    } finally {
      setProcessing(false);
    }
  };

  const handleContinueToAmount = () => {
    if (!selectedRecipient) {
      Alert.alert('Error', 'Seleccioná un destinatario.');
      return;
    }
    setStep('amount');
  };

  const handlePay = () => {
    if (!userProfile?.cuit) {
      Alert.alert(
        'Completá tu CUIT primero',
        'Para transferir con TC necesitás tener el CUIT cargado.\n\nPodés completarlo desde tu Perfil.',
        [{ text: 'Entendido' }]
      );
      return;
    }
    if (!amount || isNaN(parseFloat(amount)) || parseFloat(amount) <= 0) {
      Alert.alert('Error', 'Ingresá un monto válido.');
      return;
    }
    openWallets();
  };

  // Step 1: Seleccionar destinatario de la agenda
  if (step === 'select') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color="#1e3a8a" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Destinatario</Text>
          <View style={styles.backBtn} />
        </View>
        {recipients.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="people-outline" size={48} color="#94a3b8" />
            <Text style={styles.emptyTitle}>No tenés destinatarios</Text>
            <Text style={styles.emptyDesc}>Agregá un destinatario para transferir.</Text>
            <TouchableOpacity style={styles.addBtn} onPress={() => navigation.navigate('AddRecipient')}>
              <Ionicons name="add-circle-outline" size={20} color="white" />
              <Text style={styles.addBtnText}>Agregar destinatario</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <FlatList
              data={recipients}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.list}
              renderItem={({ item }) => {
                const isSelected = selectedRecipient?.id === item.id;
                return (
                  <TouchableOpacity
                    style={[styles.card, isSelected && styles.cardSelected]}
                    onPress={() => setSelectedRecipient(item)}
                  >
                    <View style={styles.cardLeft}>
                      <View style={[styles.avatar, isSelected && styles.avatarSelected]}>
                        <Text style={styles.avatarText}>{item.name.charAt(0).toUpperCase()}</Text>
                      </View>
                      <View style={styles.cardInfo}>
                        <Text style={styles.cardName}>{item.name}</Text>
                        <Text style={styles.cardDetail}>{item.bank}</Text>
                        <Text style={styles.cardCbu}>{item.identifier}</Text>
                      </View>
                    </View>
                    {isSelected && <Ionicons name="checkmark-circle" size={24} color="#16a34a" />}
                  </TouchableOpacity>
                );
              }}
            />
            <View style={styles.footer}>
              <TouchableOpacity style={styles.addBtnOutline} onPress={() => navigation.navigate('AddRecipient')}>
                <Ionicons name="add" size={20} color="#1e3a8a" />
                <Text style={styles.addBtnOutlineText}>Agregar otro</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.continueBtn, !selectedRecipient && styles.btnDisabled]}
                onPress={handleContinueToAmount}
                disabled={!selectedRecipient}
              >
                <Text style={styles.continueBtnText}>Continuar</Text>
              </TouchableOpacity>
            </View>
          </>
        )}
        {processing && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color="#1e3a8a" />
          </View>
        )}
      </SafeAreaView>
    );
  }

  // Step 2: Ingresar monto
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => setStep('select')} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#1e3a8a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Transferir con TC</Text>
        <View style={styles.backBtn} />
      </View>
      <ScrollView contentContainerStyle={styles.reviewContent} showsVerticalScrollIndicator={false}>
        <View style={styles.recipientCard}>
          <View style={styles.recipientAvatar}>
            <Text style={styles.recipientAvatarText}>{selectedRecipient?.name.charAt(0).toUpperCase() || '?'}</Text>
          </View>
          <Text style={styles.recipientName}>{selectedRecipient?.name}</Text>
          <Text style={styles.recipientDetail}>{selectedRecipient?.bank} • {selectedRecipient?.identifier}</Text>
          <TouchableOpacity style={styles.changeBtn} onPress={() => setStep('select')}>
            <Text style={styles.changeBtnText}>Cambiar</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.formCard}>
          <Text style={styles.formLabel}>Monto a transferir</Text>
          <View style={styles.amountRow}>
            <Text style={styles.currencySign}>$</Text>
            <TextInput
              style={styles.amountInput}
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor="#94a3b8"
              autoFocus
            />
          </View>
        </View>

        <View style={styles.breakdownCard}>
          <View style={styles.breakdownRow}>
            <Text style={styles.breakdownLabel}>Monto</Text>
            <Text style={styles.breakdownValue}>${baseAmt.toFixed(2)}</Text>
          </View>
          <View style={styles.breakdownRow}>
            <Text style={styles.breakdownLabel}>Comisión ({FEE_RATE * 100}%)</Text>
            <Text style={styles.breakdownValue}>${fee5.toFixed(2)}</Text>
          </View>
          <View style={styles.breakdownRow}>
            <Text style={[styles.breakdownLabel, { color: isPremium || isTxPremium ? '#10b981' : '#94a3b8' }]}>
              50% descuento Premium
            </Text>
            <Text style={[styles.breakdownValue, { color: isPremium || isTxPremium ? '#10b981' : '#94a3b8' }]}>
              {isPremium || isTxPremium ? `-$${discount25.toFixed(2)}` : '—'}
            </Text>
          </View>
          {isRedeemed && (
            <View style={styles.breakdownRow}>
              <Text style={[styles.breakdownLabel, { color: '#f59e0b' }]}>Puntos canjeados</Text>
              <Text style={[styles.breakdownValue, { color: '#f59e0b' }]}>$0.01</Text>
            </View>
          )}
          <View style={styles.breakdownDivider} />
          <View style={styles.breakdownRow}>
            <Text style={styles.breakdownTotalLabel}>Total a pagar</Text>
            <Text style={styles.breakdownTotalValue}>${finalTotal.toFixed(2)}</Text>
          </View>
        </View>

        <View style={styles.splitCard}>
          <Text style={styles.splitTitle}>Split de pago</Text>
          <View style={styles.splitRow}>
            <Text style={styles.splitLabel}>Destinatario</Text>
            <Text style={styles.splitValue}>${baseAmt.toFixed(2)}</Text>
          </View>
          <View style={styles.splitRow}>
            <Text style={styles.splitLabel}>DOSANTANDER (comisión)</Text>
            <Text style={styles.splitValue}>${calculatedFee.toFixed(2)}</Text>
          </View>
        </View>

        {!isPremium && !isTxPremium && (
          <TouchableOpacity style={styles.premiumTeaser} onPress={handlePremiumOffer}>
            <Ionicons name="star" size={18} color="#f59e0b" />
            <Text style={styles.premiumTeaserText}>Ahorrá 50% en comisiones — Hacete Premium</Text>
            <Ionicons name="chevron-forward" size={18} color="#f59e0b" />
          </TouchableOpacity>
        )}
        {(isPremium || isTxPremium) && (
          <View style={styles.premiumBanner}>
            <Ionicons name="star" size={16} color="#fff" />
            <Text style={styles.premiumBannerText}>Descuento Premium activo</Text>
          </View>
        )}

        <TouchableOpacity style={styles.payButton} onPress={handlePay}>
          <Ionicons name="wallet-outline" size={20} color="white" />
          <Text style={styles.payButtonText}>Pagar con Billetera</Text>
        </TouchableOpacity>

        <View style={styles.extraRow}>
          {!isPremium && !isTxPremium && (
            <TouchableOpacity style={styles.extraBtn} onPress={handlePremiumOffer}>
              <Ionicons name="star-outline" size={18} color="#f59e0b" />
              <Text style={styles.extraBtnText}>Premium</Text>
            </TouchableOpacity>
          )}
          {!isRedeemed && (
            <TouchableOpacity style={styles.extraBtn} onPress={openPointsRedeem}>
              <Ionicons name="gift-outline" size={18} color="#f59e0b" />
              <Text style={styles.extraBtnText}>Puntos</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {processing && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#1e3a8a" />
          <Text style={styles.loadingText}>Procesando...</Text>
        </View>
      )}

      <Modal visible={walletModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.walletModalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Seleccionar Billetera</Text>
              <TouchableOpacity onPress={() => setWalletModal(false)}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>
            <Text style={styles.walletPayText}>Pagar ${finalTotal.toFixed(2)}</Text>
            <Text style={styles.splitSummaryText}>
              ${baseAmt.toFixed(2)} → {selectedRecipient?.name} | ${calculatedFee.toFixed(2)} → DOSANTANDER
            </Text>
            <View style={styles.walletGrid}>
              {installedWallets.length === 0 ? (
                <View style={styles.noWallets}>
                  <Ionicons name="wallet-outline" size={48} color="#cbd5e1" />
                  <Text style={styles.noWalletsText}>No se detectaron billeteras.</Text>
                  <TouchableOpacity style={styles.payButton} onPress={() => handleWalletSelect(null)}>
                    <Text style={styles.payButtonText}>Continuar sin billetera</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                installedWallets.map((w, i) => (
                  <TouchableOpacity key={w.package || i} style={styles.walletItem} onPress={() => handleWalletSelect(w)}>
                    <View style={styles.walletIcon}>
                      <Ionicons name="phone-portrait-outline" size={24} color="#1e3a8a" />
                    </View>
                    <Text style={styles.walletName}>{w.name}</Text>
                  </TouchableOpacity>
                ))
              )}
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={premiumModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.premiumModalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Hacete Premium</Text>
              <TouchableOpacity onPress={() => setPremiumModal(false)}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.premiumBody}>
                <View style={styles.premiumIconCircle}>
                  <Ionicons name="star" size={40} color="#f59e0b" />
                </View>
                <Text style={styles.premiumTitle}>50% de DESCUENTO en comisiones</Text>
                <Text style={styles.premiumDesc}>Contratando Premium pagás solo 2.5% de comisión.</Text>
                <View style={styles.premiumPriceCard}>
                  <Text style={styles.premiumPriceLabel}>Contrato por 6 meses</Text>
                  <Text style={styles.premiumPrice}>$6 USD/mes</Text>
                  {exchangeRates && (
                    <Text style={styles.premiumPriceArs}>≈ ${(6 * exchangeRates.venta).toFixed(2)} ARS/mes</Text>
                  )}
                </View>
                <TouchableOpacity style={styles.premiumSubscribeButton} onPress={handleSubscribePremium}>
                  <Ionicons name="star" size={20} color="white" />
                  <Text style={styles.premiumSubscribeText}>Suscribirme ahora</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.premiumCancelButton} onPress={() => setPremiumModal(false)}>
                  <Text style={styles.premiumCancelText}>Cancelar</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={pointsModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.pointsModalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Canjear Puntos</Text>
              <TouchableOpacity onPress={() => setPointsModal(false)}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>
            <View style={styles.pointsBody}>
              <Ionicons name="gift" size={40} color="#f59e0b" />
              <Text style={styles.pointsTitle}>{POINTS_COST} puntos = Comisión bonificada</Text>
              <Text style={styles.pointsDesc}>Canjeá {POINTS_COST} puntos. Cargo simbólico de ${SYMBOLIC_FEE.toFixed(2)}.</Text>
              <Text style={styles.pointsBalance}>Tu saldo: {userProfile?.points || 0} pts</Text>
              <TouchableOpacity
                style={[styles.pointsRedeemButton, (userProfile?.points || 0) < POINTS_COST && styles.pointsButtonDisabled]}
                onPress={handleRedeemPoints}
                disabled={(userProfile?.points || 0) < POINTS_COST}
              >
                <Text style={styles.pointsRedeemText}>Canjear {POINTS_COST} pts</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.pointsCancelButton} onPress={() => setPointsModal(false)}>
                <Text style={styles.pointsCancelText}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: 'white',
    borderBottomWidth: 1, borderBottomColor: '#e2e8f0',
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#1e3a8a' },
  list: { padding: 16, paddingBottom: 120 },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: '#334155', marginTop: 12 },
  emptyDesc: { fontSize: 14, color: '#94a3b8', textAlign: 'center', marginTop: 6, lineHeight: 20 },
  addBtn: { flexDirection: 'row', backgroundColor: '#1e3a8a', paddingVertical: 14, paddingHorizontal: 24, borderRadius: 12, alignItems: 'center', gap: 8, marginTop: 20 },
  addBtnText: { color: 'white', fontSize: 16, fontWeight: '700' },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1.5, borderColor: '#e2e8f0' },
  cardSelected: { borderColor: '#16a34a', backgroundColor: '#f0fdf4' },
  cardLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#1e3a8a', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  avatarSelected: { backgroundColor: '#16a34a' },
  avatarText: { color: 'white', fontSize: 18, fontWeight: '800' },
  cardInfo: { flex: 1 },
  cardName: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  cardDetail: { fontSize: 12, color: '#475569', marginTop: 1 },
  cardCbu: { fontSize: 11, color: '#94a3b8', marginTop: 2, fontFamily: 'monospace' },
  footer: { flexDirection: 'row', padding: 16, borderTopWidth: 1, borderTopColor: '#e2e8f0', backgroundColor: 'white', gap: 10 },
  addBtnOutline: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 12, borderWidth: 1.5, borderColor: '#1e3a8a', gap: 6 },
  addBtnOutlineText: { fontSize: 15, fontWeight: '700', color: '#1e3a8a' },
  continueBtn: { flex: 1, backgroundColor: '#1e3a8a', paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  btnDisabled: { backgroundColor: '#94a3b8' },
  continueBtnText: { color: 'white', fontSize: 16, fontWeight: '700' },
  reviewContent: { padding: 20, paddingBottom: 40 },
  recipientCard: { alignItems: 'center', backgroundColor: 'white', borderRadius: 16, padding: 20, marginBottom: 16, borderWidth: 1, borderColor: '#e2e8f0' },
  recipientAvatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#1e3a8a', justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  recipientAvatarText: { color: 'white', fontSize: 22, fontWeight: '800' },
  recipientName: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  recipientDetail: { fontSize: 12, color: '#64748b', marginTop: 2 },
  changeBtn: { marginTop: 8, paddingVertical: 4, paddingHorizontal: 12 },
  changeBtnText: { fontSize: 13, fontWeight: '700', color: '#1e3a8a' },
  formCard: { backgroundColor: 'white', borderRadius: 12, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  formLabel: { fontSize: 14, fontWeight: '700', color: '#334155', marginBottom: 8 },
  amountRow: { flexDirection: 'row', alignItems: 'center' },
  currencySign: { fontSize: 28, fontWeight: '800', color: '#1e3a8a', marginRight: 8 },
  amountInput: { flex: 1, fontSize: 28, fontWeight: '800', color: '#0f172a', borderBottomWidth: 2, borderBottomColor: '#1e3a8a', paddingVertical: 4 },
  breakdownCard: {
    backgroundColor: '#f8fafc', borderRadius: 12, padding: 16, marginBottom: 8,
    borderWidth: 1, borderColor: '#e2e8f0',
  },
  breakdownRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  breakdownLabel: { fontSize: 14, color: '#64748b' },
  breakdownValue: { fontSize: 14, fontWeight: '700', color: '#334155' },
  breakdownDivider: { height: 1, backgroundColor: '#e2e8f0', marginVertical: 4 },
  breakdownTotalLabel: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  breakdownTotalValue: { fontSize: 16, fontWeight: '800', color: '#10b981' },
  splitCard: { backgroundColor: '#f0fdf4', borderRadius: 12, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: '#bbf7d0' },
  splitTitle: { fontSize: 13, fontWeight: '800', color: '#166534', marginBottom: 8 },
  splitRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  splitLabel: { fontSize: 13, color: '#166534' },
  splitValue: { fontSize: 13, fontWeight: '700', color: '#166534', fontFamily: 'monospace' },
  premiumTeaser: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#fffbeb',
    borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#fde68a', gap: 8,
  },
  premiumTeaserText: { flex: 1, fontSize: 13, fontWeight: '700', color: '#92400e' },
  premiumBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#10b981', borderRadius: 8, paddingVertical: 8, marginBottom: 8, gap: 6,
  },
  premiumBannerText: { color: 'white', fontSize: 13, fontWeight: '700' },
  payButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#1e3a8a', paddingVertical: 14, borderRadius: 12, gap: 8, marginTop: 4,
  },
  payButtonText: { color: 'white', fontSize: 16, fontWeight: '700' },
  extraRow: { flexDirection: 'row', gap: 12, marginTop: 12 },
  extraBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 10, borderRadius: 10, backgroundColor: '#fffbeb', gap: 6,
    borderWidth: 1, borderColor: '#fde68a',
  },
  extraBtnText: { fontSize: 12, fontWeight: '700', color: '#92400e' },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(255,255,255,0.8)',
    justifyContent: 'center', alignItems: 'center', zIndex: 999,
  },
  loadingText: { marginTop: 12, fontSize: 16, color: '#1e3a8a', fontWeight: '600' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: '#0f172a' },
  walletModalContent: {
    backgroundColor: 'white', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '80%',
  },
  walletPayText: { fontSize: 14, color: '#1e3a8a', textAlign: 'center', marginBottom: 4, fontWeight: '700' },
  splitSummaryText: { fontSize: 11, color: '#64748b', textAlign: 'center', marginBottom: 12 },
  walletGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center', paddingVertical: 8 },
  walletItem: {
    width: (width - 72) / 3, alignItems: 'center', paddingVertical: 16,
    backgroundColor: '#f8fafc', borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0',
  },
  walletIcon: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: '#e0e7ff',
    justifyContent: 'center', alignItems: 'center', marginBottom: 8,
  },
  walletName: { fontSize: 11, fontWeight: '700', color: '#334155', textAlign: 'center' },
  noWallets: { width: '100%', alignItems: 'center', paddingVertical: 40 },
  noWalletsText: { fontSize: 14, color: '#94a3b8', marginTop: 12, marginBottom: 16 },
  premiumModalContent: {
    backgroundColor: 'white', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '90%',
  },
  premiumBody: { alignItems: 'center', paddingVertical: 8 },
  premiumIconCircle: {
    width: 80, height: 80, borderRadius: 40, backgroundColor: '#fffbeb',
    justifyContent: 'center', alignItems: 'center', marginBottom: 16,
  },
  premiumTitle: { fontSize: 22, fontWeight: '800', color: '#0f172a', textAlign: 'center' },
  premiumDesc: { fontSize: 14, color: '#64748b', textAlign: 'center', marginTop: 8, lineHeight: 20, paddingHorizontal: 16 },
  premiumPriceCard: {
    width: '100%', backgroundColor: '#fffbeb', borderRadius: 12, padding: 16, marginTop: 16,
    borderWidth: 1, borderColor: '#fde68a', alignItems: 'center',
  },
  premiumPriceLabel: { fontSize: 12, color: '#a16207', fontWeight: '600' },
  premiumPriceArs: { fontSize: 14, fontWeight: '700', color: '#92400e', marginTop: 4 },
  premiumSubscribeButton: {
    flexDirection: 'row', backgroundColor: '#f59e0b', paddingVertical: 14, borderRadius: 12,
    marginTop: 20, width: '100%', justifyContent: 'center', alignItems: 'center', gap: 8,
  },
  premiumSubscribeText: { color: 'white', fontSize: 16, fontWeight: '700' },
  premiumCancelButton: { paddingVertical: 12, marginTop: 4 },
  premiumCancelText: { fontSize: 14, color: '#64748b', fontWeight: '600' },
  pointsModalContent: {
    backgroundColor: 'white', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24,
  },
  pointsBody: { alignItems: 'center', paddingVertical: 16, gap: 12 },
  pointsTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a', textAlign: 'center' },
  pointsDesc: { fontSize: 14, color: '#64748b', textAlign: 'center', lineHeight: 20, paddingHorizontal: 16 },
  pointsBalance: { fontSize: 16, fontWeight: '700', color: '#1e3a8a' },
  pointsRedeemButton: { backgroundColor: '#f59e0b', paddingVertical: 14, borderRadius: 12, width: '100%' },
  pointsButtonDisabled: { backgroundColor: '#cbd5e1' },
  pointsRedeemText: { color: 'white', fontSize: 16, fontWeight: '700', textAlign: 'center' },
  pointsCancelButton: { paddingVertical: 10 },
  pointsCancelText: { fontSize: 14, color: '#64748b', fontWeight: '600' },
});
