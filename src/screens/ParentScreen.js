import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, FlatList, Modal,
  Dimensions, ActivityIndicator, Alert, ScrollView, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import * as Linking from 'expo-linking';
import { useGlobalContext } from '../context/GlobalContext';
import { getInstalledWallets } from '../utils/walletDetector';
import { exchangeRateService } from '../services/exchangeRateService';
import { normalizePhone } from '../utils/phoneUtils';


const { width } = Dimensions.get('window');
const FEE_RATE = 0.05;
const PREMIUM_DISCOUNT = 0.5;
const POINTS_COST = 100;
const SYMBOLIC_FEE = 0.01;
export default function ParentScreen({ route }) {
  const navigation = useNavigation();
  const {
    userProfile, globalRequests, updateRequestStatus,
    processLoyaltyPoints, deductPoints, usersDb,
  } = useGlobalContext();
  const [filteredRequests, setFilteredRequests] = useState([]);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [detailModal, setDetailModal] = useState(false);
  const [walletModal, setWalletModal] = useState(false);
  const [premiumModal, setPremiumModal] = useState(false);
  const [pointsModal, setPointsModal] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [installedWallets, setInstalledWallets] = useState([]);
  const [exchangeRates, setExchangeRates] = useState(null);
  const [isTxPremium, setIsTxPremium] = useState(false);
  const [isRedeemed, setIsRedeemed] = useState(false);
  const isPremium = userProfile?.membershipType === 'premium';
  const baseAmt = selectedRequest?.amount || 0;
  const isPremiumQR = selectedRequest?.premiumQR === true;
  const isTransferReq = selectedRequest?.type === 'transfer_request';
  const fee5 = baseAmt * FEE_RATE;
  const discount25 = fee5 * PREMIUM_DISCOUNT;
  const baseFee = isPremium || isTxPremium ? fee5 - discount25 : fee5;
  const calculatedFee = isPremiumQR ? 0 : (isRedeemed ? SYMBOLIC_FEE : baseFee);
  const finalTotal = isPremiumQR ? baseAmt : (isTransferReq ? baseAmt : baseAmt + calculatedFee);

  useEffect(() => {
    const handleDeepLink = async ({ url }) => {
      if (!url) return;
      const parsed = Linking.parse(url);
      if (parsed.path === 'externalPayment' && parsed.queryParams) {
        const { requestId, result } = parsed.queryParams;
        if (result === 'success' && requestId) {
          await updateRequestStatus(requestId, 'paid');
          await processLoyaltyPoints(userProfile?.phoneNumber, null);
          Alert.alert('Pago externo', 'El pago fue procesado correctamente.');
        }
      }
    };
    const sub = Linking.addEventListener('url', handleDeepLink);
    Linking.getInitialURL().then((url) => {
      if (url) handleDeepLink({ url });
    });
    return () => sub.remove();
  }, []);

  useFocusEffect(useCallback(() => {
    const myClean = normalizePhone(userProfile.phoneNumber);
    const reqs = (globalRequests || []).filter(r => {
      const targets = [r.targetPhone, r.payerPhone, r.toPhone].map(p => normalizePhone(p));
      return targets.includes(myClean) && (r.status === 'pending' || r.status === 'pendiente');
    });
    setFilteredRequests(reqs);
  }, [userProfile, globalRequests]));

  const openDetail = (req) => {
    setSelectedRequest(req);
    setIsTxPremium(false);
    setIsRedeemed(false);
    setDetailModal(true);
  };

  const handleReject = () => {
    if (!selectedRequest) return;
    Alert.alert(
      'Rechazar solicitud',
      '¿Estás seguro de rechazar esta solicitud de pago?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Rechazar', style: 'destructive',
          onPress: async () => {
            setProcessing(true);
            await updateRequestStatus(selectedRequest.id, 'rejected');
            setDetailModal(false);
            setSelectedRequest(null);
            setProcessing(false);
          },
        },
      ]
    );
  };

  const openWallets = async () => {
    const wallets = await getInstalledWallets();
    setInstalledWallets(wallets);
    setWalletModal(true);
  };

  const handlePremiumOffer = () => {
    exchangeRateService.getDolarBlue().then(rates => {
      setExchangeRates(rates);
      setPremiumModal(true);
    });
  };

  const openPointsRedeem = () => {
    setPointsModal(true);
  };

  const handleRedeemPoints = async () => {
    if (!selectedRequest || !userProfile) return;
    setProcessing(true);
    const success = await deductPoints(userProfile.phoneNumber, POINTS_COST, 'Canje comisión gratis');
    if (success) {
      setIsRedeemed(true);
      Alert.alert('Canje exitoso', 'La comisión de esta transacción será bonificada (cargo simbólico de $0.01).');
      setPointsModal(false);
    } else {
      Alert.alert('Error', `No tienes suficientes puntos. Necesitas ${POINTS_COST}.`);
    }
    setProcessing(false);
  };

  const handleSubscribePremium = async () => {
    setIsTxPremium(true);
    setPremiumModal(false);
    Alert.alert('¡Premium activado!', 'El descuento del 50% en comisiones aplica desde esta transacción.');
  };

  const processPayment = async () => {
    if (!selectedRequest) return;
    setProcessing(true);
    setWalletModal(false);
    await updateRequestStatus(selectedRequest.id, 'paid');
    await processLoyaltyPoints(userProfile?.phoneNumber, selectedRequest.toPhone || selectedRequest.targetPhone);
    setDetailModal(false);
    setSelectedRequest(null);
    setProcessing(false);
    Alert.alert('Pago completado', 'La transacción se realizó con éxito.');
  };

  const handleWalletSelect = (wallet) => {
    setWalletModal(false);
    const walletName = wallet?.name || 'tu billetera';
    Alert.alert(
      'Confirmar pago',
      `Se abrirá ${walletName} para realizar el pago.\n\n` +
      `• Total a pagar: $${finalTotal.toFixed(2)}\n\n` +
      `Confirmá el pago en ${walletName} y volvé a la app para finalizar.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Ir a pagar', onPress: processPayment },
      ]
    );
  };

  const renderRequest = ({ item }) => {
    const dbEntry = Object.values(usersDb).find(u => normalizePhone(u.phoneNumber) === normalizePhone(item.toPhone || item.targetPhone));
    const requesterName = dbEntry?.alias || dbEntry?.name || item.from || item.commerceName || 'Usuario';
    const itemTotal = item.type === 'transfer_request' ? (item.amount || 0) : (item.amount || 0) + (item.amount || 0) * FEE_RATE;
    return (
      <TouchableOpacity style={styles.requestCard} onPress={() => openDetail(item)} activeOpacity={0.7}>
        <View style={styles.requestHeader}>
          <View style={styles.requesterAvatar}>
            <Text style={styles.avatarText}>{(requesterName || '?').charAt(0).toUpperCase()}</Text>
          </View>
          <View style={styles.requestInfo}>
            <Text style={styles.requestCommerce}>{item.commerceName || 'Comercio'}</Text>
            <Text style={styles.requestFrom}>de {requesterName}</Text>
            <Text style={styles.requestDate}>{item.scannedAt || item.date || ''}</Text>
          </View>
          <View style={styles.requestAmounts}>
            <Text style={styles.requestAmount}>${(item.amount || 0).toFixed(2)}</Text>
            <Text style={styles.requestTotal}>${itemTotal.toFixed(2)}</Text>
          </View>
        </View>
        <View style={styles.requestBadgeRow}>
          <View style={styles.pendingBadge}>
            <Text style={styles.pendingBadgeText}>Pendiente</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#1e3a8a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Solicitudes de Pago</Text>
        <View style={styles.backBtn} />
      </View>

      {filteredRequests.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="receipt-outline" size={64} color="#cbd5e1" />
          <Text style={styles.emptyTitle}>Sin solicitudes</Text>
          <Text style={styles.emptyText}>No tienes solicitudes de pago pendientes.</Text>
        </View>
      ) : (
        <FlatList
          data={filteredRequests}
          keyExtractor={(item) => item.id}
          renderItem={renderRequest}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      {processing && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#1e3a8a" />
          <Text style={styles.loadingText}>Procesando...</Text>
        </View>
      )}

      {/* Detail Modal */}
      <Modal visible={detailModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Detalle de Solicitud</Text>
              <TouchableOpacity onPress={() => setDetailModal(false)}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>

            {selectedRequest && (
              <>
                <Text style={styles.detailCommerce}>{selectedRequest.commerceName || 'Comercio'}</Text>
                {selectedRequest.cbuCvu ? (
                  <Text style={styles.detailLabel}>Destino: {selectedRequest.cbuCvu}</Text>
                ) : (
                  <Text style={[styles.detailLabel, { color: '#94a3b8' }]}>Destino: Sin datos de pago</Text>
                )}

                <View style={styles.breakdownCard}>
                  {isTransferReq ? (
                    <>
                      <View style={styles.breakdownRow}>
                        <Text style={styles.breakdownLabel}>Monto solicitado</Text>
                        <Text style={styles.breakdownValue}>${baseAmt.toFixed(2)}</Text>
                      </View>
                      <View style={styles.breakdownDivider} />
                      <View style={styles.breakdownRow}>
                        <Text style={styles.breakdownTotalLabel}>Total a pagar</Text>
                        <Text style={styles.breakdownTotalValue}>${baseAmt.toFixed(2)}</Text>
                      </View>
                    </>
                  ) : (
                    <>
                      <View style={styles.breakdownRow}>
                        <Text style={styles.breakdownLabel}>Monto base</Text>
                        <Text style={styles.breakdownValue}>${baseAmt.toFixed(2)}</Text>
                      </View>

                      <View style={styles.breakdownRow}>
                        <Text style={styles.breakdownLabel}>Comisión ({FEE_RATE * 100}%)</Text>
                        <Text style={styles.breakdownValue}>${fee5.toFixed(2)}</Text>
                      </View>

                      <View style={styles.breakdownRow}>
                        <Text style={[
                          styles.breakdownLabel,
                          { color: isPremium || isTxPremium ? '#10b981' : '#94a3b8' },
                        ]}>
                          50% descuento Premium
                        </Text>
                        <Text style={[
                          styles.breakdownValue,
                          { color: isPremium || isTxPremium ? '#10b981' : '#94a3b8' },
                        ]}>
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
                    </>
                  )}
                </View>

                {!isTransferReq && !isPremium && !isTxPremium && (
                  <TouchableOpacity style={styles.premiumTeaser} onPress={handlePremiumOffer}>
                    <View style={styles.premiumTeaserContent}>
                      <Ionicons name="star" size={18} color="#f59e0b" />
                      <View style={styles.premiumTeaserText}>
                        <Text style={styles.premiumTeaserTitle}>Ahorrá 50% en comisiones</Text>
                        <Text style={styles.premiumTeaserSub}>Hacete Premium desde $6 USD/mes</Text>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color="#f59e0b" />
                    </View>
                  </TouchableOpacity>
                )}

                {!isTransferReq && (isPremium || isTxPremium) && (
                  <View style={styles.premiumActiveBanner}>
                    <Ionicons name="star" size={16} color="#fff" />
                    <Text style={styles.premiumActiveText}>Descuento Premium activo</Text>
                  </View>
                )}

                <TouchableOpacity style={styles.payButton} onPress={openWallets}>
                  <Ionicons name="wallet-outline" size={20} color="white" />
                  <Text style={styles.payButtonText}>Pagar con Billetera</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.rejectButton} onPress={handleReject}>
                  <Ionicons name="close-circle-outline" size={20} color="#ef4444" />
                  <Text style={styles.rejectText}>Rechazar</Text>
                </TouchableOpacity>

                {!isTransferReq && (
                  <View style={styles.extraActions}>
                    {!isPremium && !isTxPremium && (
                      <TouchableOpacity style={styles.extraButton} onPress={handlePremiumOffer}>
                        <Ionicons name="star-outline" size={18} color="#f59e0b" />
                        <Text style={styles.extraButtonText}>Premium</Text>
                      </TouchableOpacity>
                    )}
                    {!isRedeemed && (
                      <TouchableOpacity style={styles.extraButton} onPress={openPointsRedeem}>
                        <Ionicons name="gift-outline" size={18} color="#f59e0b" />
                        <Text style={styles.extraButtonText}>Canjear Puntos</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </>
            )}
          </ScrollView>
        </View>
      </Modal>

      {/* Wallet Modal */}
      <Modal visible={walletModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.walletModalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Seleccionar Billetera</Text>
              <TouchableOpacity onPress={() => setWalletModal(false)}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>
            <Text style={styles.walletPayText}>
              Pagar ${finalTotal.toFixed(2)}
            </Text>
            <View style={styles.walletGrid}>
              {installedWallets.length === 0 ? (
                <View style={styles.noWallets}>
                  <Ionicons name="wallet-outline" size={48} color="#cbd5e1" />
                  <Text style={styles.noWalletsText}>No se detectaron billeteras instaladas.</Text>
                  <TouchableOpacity style={styles.payButton} onPress={() => handleWalletSelect(null)}>
                    <Text style={styles.payButtonText}>Continuar sin billetera</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                installedWallets.map((wallet, idx) => (
                  <TouchableOpacity
                    key={wallet.package || idx}
                    style={styles.walletItem}
                    onPress={() => handleWalletSelect(wallet)}
                  >
                    <View style={[styles.walletIconContainer, wallet.realIcon && { backgroundColor: 'transparent' }]}>
                      {wallet.realIcon ? (
                        <Image source={{ uri: wallet.realIcon }} style={styles.realAppIcon} resizeMode="cover" />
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

      {/* Premium Modal */}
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
                <Text style={styles.premiumDesc}>
                  Contratando Premium pagás solo 2.5% de comisión en todas tus transacciones en lugar del 5% estándar.
                </Text>
                <View style={styles.premiumPriceCard}>
                  <Text style={styles.premiumPriceLabel}>Contrato por 6 meses</Text>
                  <Text style={styles.premiumPrice}>$6 USD/mes</Text>
                  <Text style={styles.premiumPriceSub}>Fijo en ARS al tipo de cambio blue</Text>
                  {exchangeRates && (
                    <Text style={styles.premiumPriceArs}>
                      ≈ ${(6 * exchangeRates.venta).toFixed(2)} ARS/mes
                    </Text>
                  )}
                </View>
                <View style={styles.premiumBenefitsList}>
                  <View style={styles.premiumBenefitRow}>
                    <Ionicons name="checkmark-circle" size={20} color="#10b981" />
                    <Text style={styles.premiumBenefitText}>Comisión reducida al 2.5%</Text>
                  </View>
                  <View style={styles.premiumBenefitRow}>
                    <Ionicons name="checkmark-circle" size={20} color="#10b981" />
                    <Text style={styles.premiumBenefitText}>Sin cargo de inscripción</Text>
                  </View>
                  <View style={styles.premiumBenefitRow}>
                    <Ionicons name="checkmark-circle" size={20} color="#10b981" />
                    <Text style={styles.premiumBenefitText}>Descuento aplica desde esta transacción</Text>
                  </View>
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

      {/* Points Modal */}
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
              <View style={styles.pointsIconCircle}>
                <Ionicons name="gift" size={40} color="#f59e0b" />
              </View>
              <Text style={styles.pointsTitle}>{POINTS_COST} puntos = Comisión bonificada</Text>
              <Text style={styles.pointsDesc}>
                Canjeá {POINTS_COST} puntos para bonificar la comisión.
                Se aplicará un cargo simbólico de ${SYMBOLIC_FEE.toFixed(2)} para registrar la transacción.
              </Text>
              <Text style={styles.pointsBalance}>
                Tu saldo: {userProfile?.points || 0} pts
                {(userProfile?.points || 0) < POINTS_COST &&
                  ` (faltan ${POINTS_COST - (userProfile?.points || 0)})`}
              </Text>
              <View style={styles.pointsProgressBg}>
                <View style={[
                  styles.pointsProgressFill,
                  { width: `${Math.min(100, ((userProfile?.points || 0) / POINTS_COST) * 100)}%` },
                ]} />
              </View>
              <View style={styles.pointsActions}>
                <TouchableOpacity
                  style={[
                    styles.pointsRedeemButton,
                    (userProfile?.points || 0) < POINTS_COST && styles.pointsButtonDisabled,
                  ]}
                  onPress={handleRedeemPoints}
                  disabled={(userProfile?.points || 0) < POINTS_COST}
                >
                  <Ionicons name="gift" size={18} color="white" />
                  <Text style={styles.pointsRedeemText}>Canjear {POINTS_COST} pts</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.pointsCancel} onPress={() => setPointsModal(false)}>
                  <Text style={styles.pointsCancelText}>Cancelar</Text>
                </TouchableOpacity>
              </View>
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
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#e2e8f0',
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#1e3a8a' },
  listContent: { padding: 16, paddingBottom: 40 },
  requestCard: {
    backgroundColor: 'white', borderRadius: 16, padding: 16, marginBottom: 12,
    elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 4,
    borderWidth: 1, borderColor: '#e2e8f0',
  },
  requestHeader: { flexDirection: 'row', alignItems: 'center' },
  requesterAvatar: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: '#1e3a8a',
    justifyContent: 'center', alignItems: 'center', marginRight: 12,
  },
  avatarText: { color: 'white', fontSize: 18, fontWeight: '800' },
  requestInfo: { flex: 1 },
  requestCommerce: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  requestFrom: { fontSize: 13, color: '#64748b', marginTop: 1 },
  requestDate: { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  requestAmounts: { alignItems: 'flex-end' },
  requestAmount: { fontSize: 18, fontWeight: '800', color: '#1e3a8a' },
  requestTotal: { fontSize: 12, color: '#64748b', marginTop: 1 },
  requestBadgeRow: { flexDirection: 'row', marginTop: 10 },
  pendingBadge: { backgroundColor: '#fef3c7', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  pendingBadgeText: { fontSize: 11, fontWeight: '700', color: '#92400e' },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: '#334155', marginTop: 16 },
  emptyText: { fontSize: 14, color: '#94a3b8', textAlign: 'center', marginTop: 8 },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(255,255,255,0.8)',
    justifyContent: 'center', alignItems: 'center', zIndex: 999,
  },
  loadingText: { marginTop: 12, fontSize: 16, color: '#1e3a8a', fontWeight: '600' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalContent: {
    backgroundColor: 'white', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16,
  },
  modalTitle: { fontSize: 20, fontWeight: '800', color: '#0f172a' },
  detailCommerce: { fontSize: 18, fontWeight: '700', color: '#1e3a8a', marginBottom: 4 },
  detailLabel: { fontSize: 13, color: '#64748b', marginBottom: 16 },
  breakdownCard: {
    backgroundColor: '#f8fafc', borderRadius: 12, padding: 16, marginBottom: 4,
    borderWidth: 1, borderColor: '#e2e8f0',
  },
  breakdownRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  breakdownLabel: { fontSize: 14, color: '#64748b' },
  breakdownValue: { fontSize: 14, fontWeight: '700', color: '#334155' },
  breakdownDivider: { height: 1, backgroundColor: '#e2e8f0', marginVertical: 4 },
  breakdownTotalLabel: { fontSize: 16, fontWeight: '800', color: '#0f172a' },
  breakdownTotalValue: { fontSize: 16, fontWeight: '800', color: '#10b981' },
  premiumTeaser: {
    backgroundColor: '#fffbeb', borderRadius: 12, padding: 12, marginTop: 8, marginBottom: 8,
    borderWidth: 1, borderColor: '#fde68a',
  },
  premiumTeaserContent: { flexDirection: 'row', alignItems: 'center' },
  premiumTeaserText: { flex: 1, marginLeft: 10 },
  premiumTeaserTitle: { fontSize: 14, fontWeight: '700', color: '#92400e' },
  premiumTeaserSub: { fontSize: 12, color: '#a16207', marginTop: 1 },
  premiumActiveBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#10b981', borderRadius: 8, paddingVertical: 8, marginTop: 8, marginBottom: 8, gap: 6,
  },
  premiumActiveText: { color: 'white', fontSize: 13, fontWeight: '700' },
  paymentSummary: {
    backgroundColor: 'white', borderRadius: 12, padding: 16, marginTop: 8, marginBottom: 8,
    borderWidth: 1, borderColor: '#e2e8f0',
  },
  paymentSummaryTitle: { fontSize: 12, fontWeight: '700', color: '#94a3b8', textTransform: 'uppercase', textAlign: 'center', marginBottom: 12, letterSpacing: 1 },
  paymentSummaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  paymentSummaryRecipient: { alignItems: 'center' },
  paymentSummaryLabel: { fontSize: 10, color: '#94a3b8', fontWeight: '600', marginBottom: 2 },
  paymentSummaryAmount: { fontSize: 14, fontWeight: '800', color: '#0f172a' },
  payButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#1e3a8a', paddingVertical: 14, borderRadius: 12, gap: 8, marginTop: 4,
  },
  payButtonText: { color: 'white', fontSize: 16, fontWeight: '700' },
  rejectButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 12, borderRadius: 12, borderWidth: 1.5, borderColor: '#ef4444', gap: 6, marginTop: 4,
  },
  rejectText: { color: '#ef4444', fontSize: 15, fontWeight: '700' },
  extraActions: { flexDirection: 'row', gap: 12, marginTop: 12, marginBottom: 12 },
  extraButton: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    paddingVertical: 10, borderRadius: 10, backgroundColor: '#fffbeb', gap: 6,
    borderWidth: 1, borderColor: '#fde68a',
  },
  extraButtonText: { fontSize: 12, fontWeight: '700', color: '#92400e' },
  walletModalContent: {
    backgroundColor: 'white', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, maxHeight: '80%',
  },
  walletPayText: {
    fontSize: 14, color: '#1e3a8a', textAlign: 'center', marginBottom: 12,
    fontWeight: '700',
  },
  walletGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center', paddingVertical: 8 },
  walletItem: {
    width: (width - 72) / 3, alignItems: 'center', paddingVertical: 8,
  },
  walletIconContainer: {
    width: 48, height: 48, borderRadius: 8,
    justifyContent: 'center', alignItems: 'center', marginBottom: 6, overflow: 'hidden',
  },
  realAppIcon: {
    width: 48, height: 48, borderRadius: 8,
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
  premiumPrice: { fontSize: 28, fontWeight: '900', color: '#92400e', marginTop: 4 },
  premiumPriceSub: { fontSize: 11, color: '#a16207', marginTop: 2 },
  premiumPriceArs: { fontSize: 14, fontWeight: '700', color: '#92400e', marginTop: 4 },
  premiumBenefitsList: { width: '100%', marginTop: 16, gap: 8, paddingHorizontal: 8 },
  premiumBenefitRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  premiumBenefitText: { fontSize: 14, color: '#334155', fontWeight: '500' },
  premiumSubscribeButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#f59e0b', paddingVertical: 14, borderRadius: 12, marginTop: 20,
    width: '100%', gap: 8,
  },
  premiumSubscribeText: { color: 'white', fontSize: 16, fontWeight: '700' },
  premiumCancelButton: { paddingVertical: 12, marginTop: 4 },
  premiumCancelText: { fontSize: 14, color: '#64748b', fontWeight: '600' },
  pointsModalContent: {
    backgroundColor: 'white', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24,
  },
  pointsBody: { alignItems: 'center', paddingVertical: 8 },
  pointsIconCircle: {
    width: 80, height: 80, borderRadius: 40, backgroundColor: '#fffbeb',
    justifyContent: 'center', alignItems: 'center', marginBottom: 16,
  },
  pointsTitle: { fontSize: 18, fontWeight: '800', color: '#0f172a', textAlign: 'center' },
  pointsDesc: { fontSize: 14, color: '#64748b', textAlign: 'center', marginTop: 8, lineHeight: 20, paddingHorizontal: 16 },
  pointsBalance: { fontSize: 16, fontWeight: '700', color: '#1e3a8a', marginTop: 16 },
  pointsProgressBg: {
    width: '100%', height: 8, backgroundColor: '#e2e8f0', borderRadius: 4, marginTop: 8,
    overflow: 'hidden',
  },
  pointsProgressFill: { height: 8, backgroundColor: '#f59e0b', borderRadius: 4 },
  pointsActions: { width: '100%', gap: 8, marginTop: 20 },
  pointsRedeemButton: {
    flexDirection: 'row', backgroundColor: '#f59e0b', paddingVertical: 14, borderRadius: 12,
    justifyContent: 'center', alignItems: 'center', gap: 8,
  },
  pointsButtonDisabled: { backgroundColor: '#cbd5e1' },
  pointsRedeemText: { color: 'white', fontSize: 16, fontWeight: '700' },
  pointsCancel: { alignItems: 'center', paddingVertical: 10 },
  pointsCancelText: { fontSize: 14, color: '#64748b', fontWeight: '600' },
});
