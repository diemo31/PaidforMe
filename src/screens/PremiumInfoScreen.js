import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator, Alert, Modal, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useGlobalContext } from '../context/GlobalContext';
import { exchangeRateService } from '../services/exchangeRateService';
import { getInstalledWallets, openWalletWithQR } from '../utils/walletDetector';
import { buildEMVCoQR } from '../utils/emvcoQR';

const PFM_CBU = '0720555288000035815840';
const PFM_NAME = 'Paid for Me';

const MONTHLY_USD = 5;
const PLAN_MONTHS = 3;
const TOTAL_USD = MONTHLY_USD * PLAN_MONTHS;

export default function PremiumInfoScreen({ route, navigation }) {
  const { userProfile, updateProfile, addRequest } = useGlobalContext();
  const [exchangeRate, setExchangeRate] = useState(null);
  const [loadingRate, setLoadingRate] = useState(true);
  const [confirmModal, setConfirmModal] = useState(false);
  const [walletModal, setWalletModal] = useState(false);
  const [paymentModal, setPaymentModal] = useState(false);
  const [installedWallets, setInstalledWallets] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const fetchRate = async () => {
      setLoadingRate(true);
      const rate = await exchangeRateService.getDolarBlue();
      setExchangeRate(rate);
      setLoadingRate(false);
    };
    fetchRate();
  }, []);

  const isPremium = userProfile?.membershipType === 'premium';

  const handleSubscribe = () => {
    if (userProfile?.membershipType === 'minor') {
      Alert.alert('No disponible para menores', 'La suscripción Premium solo está disponible para mayores de 13 años.');
      return;
    }
    if (isPremium) {
      Alert.alert('Ya eres Premium', 'Ya disfrutas de los beneficios Premium.');
      return;
    }
    setConfirmModal(true);
  };

  const openWallets = async () => {
    setConfirmModal(false);
    const wallets = await getInstalledWallets();
    setInstalledWallets(wallets);
    setWalletModal(true);
  };

  const handleWalletSelect = async (wallet) => {
    setWalletModal(false);

    const amountARS = exchangeRate ? Math.round(TOTAL_USD * exchangeRate.venta) : Math.round(TOTAL_USD * 1200);
    const emvcoString = buildEMVCoQR({
      cvu: PFM_CBU,
      merchantName: PFM_NAME,
      amount: amountARS,
      reference: `PREMIUM_${userProfile?.phoneNumber || ''}`,
    });

    await openWalletWithQR(wallet, emvcoString);
    setPaymentModal(true);
  };

  const confirmarPago = async () => {
    setSubmitting(true);
    try {
      await addRequest({
        id: Date.now().toString() + Math.random().toString(36).substr(2, 6),
        type: 'premium_subscription',
        amount: TOTAL_USD,
        concept: 'Suscripción Premium',
        status: 'paid',
        from: userProfile.alias || userProfile.name || userProfile.phoneNumber,
        fromPhone: userProfile.phoneNumber,
        toPhone: '+549999999999',
        toName: 'Paid for Me',
        targetPhone: '+549999999999',
        payerPhone: userProfile.phoneNumber,
        date: new Date().toLocaleString(),
      });
      await updateProfile({ membershipType: 'premium' });
      setPaymentModal(false);
    } catch (e) {
      Alert.alert('Error', 'No se pudo procesar el pago.');
    }
    setSubmitting(false);
  };

  const monthlyArs = exchangeRate ? Math.round(MONTHLY_USD * exchangeRate.venta) : null;
  const totalArs = exchangeRate ? Math.round(TOTAL_USD * exchangeRate.venta) : null;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#1e3a8a" />
        </TouchableOpacity>

        <View style={styles.header}>
          <Ionicons name="star" size={48} color="#f59e0b" />
          <Text style={styles.title}>Premium</Text>
          <Text style={styles.subtitle}>Beneficios exclusivos para vos</Text>
        </View>

        <View style={styles.benefitCard}>
          <View style={styles.benefitRow}>
            <Ionicons name="send-outline" size={28} color="#10b981" />
            <View style={styles.benefitTextContainer}>
              <Text style={styles.benefitTitle}>Todo lo que podés hacer</Text>
              <Text style={styles.benefitDesc}>
                Pagá solicitudes, transferí con TC, generá QR de cobro y pedí transferencias.
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.pricingCard}>
          <Text style={styles.pricingTitle}>Plan Premium</Text>
          <View style={styles.priceRow}>
            <Text style={styles.priceCurrency}>USD</Text>
            <Text style={styles.priceAmount}>{MONTHLY_USD}</Text>
            <Text style={styles.pricePeriod}>/mes</Text>
          </View>
          <Text style={styles.priceMin}>Mínimo {PLAN_MONTHS} meses (USD {TOTAL_USD})</Text>
          {loadingRate ? (
            <ActivityIndicator size="small" color="#1e3a8a" style={{ marginVertical: 8 }} />
          ) : exchangeRate ? (
            <Text style={styles.priceArs}>
              ≈ ${monthlyArs} ARS/mes · Total: ${totalArs} ARS
            </Text>
          ) : (
            <Text style={styles.priceArs}>Cotización no disponible</Text>
          )}
          <TouchableOpacity
            style={[styles.subscribeBtn, isPremium && styles.subscribedBtn]}
            onPress={handleSubscribe}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="white" />
            ) : (
              <Text style={styles.subscribeBtnText}>
                {isPremium ? 'Ya sos Premium' : 'Suscribirme ahora'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.featuresList}>
          <View style={styles.featureItem}>
            <Ionicons name="checkmark-circle" size={22} color="#10b981" />
            <Text style={styles.featureText}>Pagar solicitudes</Text>
          </View>
          <View style={styles.featureItem}>
            <Ionicons name="checkmark-circle" size={22} color="#10b981" />
            <Text style={styles.featureText}>Transferir con tarjeta de crédito</Text>
          </View>
          <View style={styles.featureItem}>
            <Ionicons name="checkmark-circle" size={22} color="#10b981" />
            <Text style={styles.featureText}>Generar QR de cobro</Text>
          </View>
          <View style={styles.featureItem}>
            <Ionicons name="checkmark-circle" size={22} color="#10b981" />
            <Text style={styles.featureText}>Pedir transferencia</Text>
          </View>
        </View>
      </ScrollView>

      {/* Confirm Modal */}
      <Modal visible={confirmModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Confirmar suscripción</Text>
              <TouchableOpacity onPress={() => setConfirmModal(false)}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>
            <View style={styles.chargesList}>
              <View style={styles.chargeRow}>
                <Text style={styles.chargeLabel}>Cargos de suscripción</Text>
              </View>
              <View style={styles.chargeRow}>
                <Text style={styles.chargeConcept}>Premium · {PLAN_MONTHS} meses (USD {MONTHLY_USD}/mes)</Text>
                <Text style={styles.chargeAmount}>USD {TOTAL_USD}</Text>
              </View>
              {exchangeRate && (
                <View style={styles.chargeRow}>
                  <Text style={styles.chargeConcept}>Tipo de cambio</Text>
                  <Text style={styles.chargeAmount}>$ {exchangeRate.venta} ARS/USD</Text>
                </View>
              )}
            </View>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total a pagar</Text>
              <Text style={styles.totalAmount}>
                {exchangeRate ? `$ ${totalArs} ARS` : `USD ${TOTAL_USD}`}
              </Text>
            </View>
            <TouchableOpacity style={styles.subscribeBtn} onPress={openWallets} disabled={submitting}>
              <Text style={styles.subscribeBtnText}>Pagar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setConfirmModal(false)}>
              <Text style={styles.modalCancelText}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Wallet Modal */}
      <Modal visible={walletModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.walletModalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Seleccionar billetera</Text>
              <TouchableOpacity onPress={() => setWalletModal(false)}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>
            <View style={styles.walletGrid}>
              {installedWallets.length === 0 ? (
                <View style={styles.noWallets}>
                  <Ionicons name="wallet-outline" size={48} color="#cbd5e1" />
                  <Text style={styles.noWalletsText}>No se detectaron billeteras instaladas.</Text>
                  <TouchableOpacity style={styles.subscribeBtn} onPress={() => handleWalletSelect(null)}>
                    <Text style={styles.subscribeBtnText}>Continuar</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                installedWallets.map((wallet, idx) => (
                  <TouchableOpacity
                    key={wallet.package || idx}
                    style={styles.walletItem}
                    onPress={() => handleWalletSelect(wallet)}
                  >
                    <View style={styles.walletIconContainer}>
                      {wallet.realIcon ? (
                        <Image source={{ uri: wallet.realIcon }} style={{ width: 48, height: 48, borderRadius: 8 }} />
                      ) : (
                        <Ionicons name="phone-portrait-outline" size={24} color="#1e3a8a" />
                      )}
                    </View>
                    <Text style={styles.walletName}>{wallet.name}</Text>
                  </TouchableOpacity>
                ))
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* Payment Confirmation Modal */}
      <Modal visible={paymentModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Confirmar pago</Text>
              <TouchableOpacity onPress={() => setPaymentModal(false)}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>
            <Text style={styles.paymentHint}>
              Confirmá el pago en tu billetera con tu huella o token y volvé a la app.
            </Text>
            <TouchableOpacity
              style={[styles.paidBtn, submitting && styles.disabledBtn]}
              onPress={confirmarPago}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="white" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle-outline" size={22} color="white" />
                  <Text style={styles.paidBtnText}>Ya transferí</Text>
                </>
              )}
            </TouchableOpacity>
            <TouchableOpacity style={styles.modalCancelBtn} onPress={() => setPaymentModal(false)}>
              <Text style={styles.modalCancelText}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  scrollContent: { padding: 24, paddingBottom: 40 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'white', alignItems: 'center', justifyContent: 'center', elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 3, marginBottom: 16 },
  header: { alignItems: 'center', marginBottom: 24 },
  title: { fontSize: 32, fontWeight: '800', color: '#1e3a8a', marginTop: 8 },
  subtitle: { fontSize: 14, color: '#64748b', marginTop: 4 },
  benefitCard: { backgroundColor: 'white', borderRadius: 16, padding: 20, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, marginBottom: 20 },
  benefitRow: { flexDirection: 'row', alignItems: 'center' },
  benefitTextContainer: { flex: 1, marginLeft: 16 },
  benefitTitle: { fontSize: 16, fontWeight: '700', color: '#1e293b' },
  benefitDesc: { fontSize: 13, color: '#64748b', marginTop: 4, lineHeight: 18 },
  pricingCard: { backgroundColor: 'white', borderRadius: 16, padding: 24, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, marginBottom: 20, alignItems: 'center' },
  pricingTitle: { fontSize: 18, fontWeight: '700', color: '#1e293b', marginBottom: 12 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline' },
  priceCurrency: { fontSize: 16, fontWeight: '600', color: '#64748b', marginRight: 4 },
  priceAmount: { fontSize: 48, fontWeight: '900', color: '#1e3a8a' },
  pricePeriod: { fontSize: 16, fontWeight: '600', color: '#64748b', marginLeft: 4 },
  priceMin: { fontSize: 12, color: '#94a3b8', marginTop: 2 },
  priceArs: { fontSize: 13, color: '#64748b', marginTop: 8, marginBottom: 16, textAlign: 'center' },
  subscribeBtn: { backgroundColor: '#1e3a8a', paddingVertical: 16, paddingHorizontal: 40, borderRadius: 12, width: '100%', alignItems: 'center' },
  subscribedBtn: { backgroundColor: '#10b981' },
  subscribeBtnText: { color: 'white', fontSize: 16, fontWeight: '700' },
  featuresList: { gap: 12 },
  featureItem: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  featureText: { fontSize: 15, color: '#334155' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: 'white', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a' },
  chargesList: { gap: 4, marginBottom: 16 },
  chargeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
  chargeLabel: { fontSize: 14, fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5 },
  chargeConcept: { fontSize: 14, color: '#334155', flex: 1 },
  chargeAmount: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#e2e8f0', marginBottom: 16 },
  totalLabel: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  totalAmount: { fontSize: 18, fontWeight: '900', color: '#059669' },
  modalCancelBtn: { paddingVertical: 12, alignItems: 'center' },
  modalCancelText: { fontSize: 14, color: '#64748b', fontWeight: '600' },
  walletModalContent: { backgroundColor: 'white', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '80%' },
  walletGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center', paddingVertical: 8 },
  walletItem: { width: (290 - 48) / 3, alignItems: 'center', paddingVertical: 8 },
  walletIconContainer: { width: 48, height: 48, borderRadius: 8, backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center', marginBottom: 6 },
  walletName: { fontSize: 11, fontWeight: '700', color: '#334155', textAlign: 'center' },
  noWallets: { width: '100%', alignItems: 'center', paddingVertical: 40 },
  noWalletsText: { fontSize: 14, color: '#94a3b8', marginTop: 12, marginBottom: 16 },
  paymentHint: { fontSize: 14, color: '#64748b', lineHeight: 20, marginBottom: 20, textAlign: 'center', paddingHorizontal: 8 },
  paidBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#10b981', paddingVertical: 16, borderRadius: 12, gap: 8, marginBottom: 8 },
  paidBtnText: { color: 'white', fontSize: 16, fontWeight: '700' },
  disabledBtn: { opacity: 0.6 },
});
