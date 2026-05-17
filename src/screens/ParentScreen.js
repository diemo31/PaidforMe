import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, FlatList, Modal,
  Dimensions, ActivityIndicator, Alert, ScrollView, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useGlobalContext } from '../context/GlobalContext';
import { getInstalledWallets } from '../utils/walletDetector';
import { normalizePhone } from '../utils/phoneUtils';


const { width } = Dimensions.get('window');
export default function ParentScreen({ route }) {
  const navigation = useNavigation();
  const {
    userProfile, globalRequests, updateRequestStatus,
    addPayerPoints, usersDb,
  } = useGlobalContext();
  const [filteredRequests, setFilteredRequests] = useState([]);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [detailModal, setDetailModal] = useState(false);
  const [walletModal, setWalletModal] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [installedWallets, setInstalledWallets] = useState([]);
  const isPremium = userProfile?.membershipType === 'premium';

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
    if (!isPremium) {
      Alert.alert(
        'Exclusivo Premium',
        'Pagar solicitudes está disponible solo para usuarios Premium.',
        [
          { text: 'Ahora no', style: 'cancel' },
          { text: 'Ver Planes', onPress: () => navigation.navigate('PremiumInfo') },
        ]
      );
      return;
    }
    const wallets = await getInstalledWallets();
    setInstalledWallets(wallets);
    setWalletModal(true);
  };

  const markAndRedirect = async (wallet) => {
    if (!selectedRequest) return;
    setProcessing(true);
    setWalletModal(false);
    // Marcar como pagado inmediatamente (no reutilizable)
    await updateRequestStatus(selectedRequest.id, 'paid');
    // +3 puntos al pagador
    await addPayerPoints(userProfile?.phoneNumber);
    setDetailModal(false);
    setSelectedRequest(null);
    setProcessing(false);
    Alert.alert('Pago en proceso', 'La solicitud fue marcada como pagada. Serás redirigido a tu billetera para completar el pago.');
  };

  const handleWalletSelect = (wallet) => {
    setWalletModal(false);
    Alert.alert(
      'Confirmar pago',
      'Estás abandonando PaidforMe para pagar esta solicitud.\n\nUna vez confirmado, la solicitud se marcará como pagada y no podrá reutilizarse.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Ir a pagar', onPress: () => markAndRedirect(wallet) },
      ]
    );
  };

  const renderRequest = ({ item }) => {
    const dbEntry = Object.values(usersDb).find(u => normalizePhone(u.phoneNumber) === normalizePhone(item.toPhone || item.targetPhone));
    const requesterName = dbEntry?.alias || dbEntry?.name || item.from || item.commerceName || 'Usuario';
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
                  <View style={styles.breakdownRow}>
                    <Text style={styles.breakdownLabel}>Monto a pagar</Text>
                    <Text style={styles.breakdownValue}>${(selectedRequest?.amount || 0).toFixed(2)}</Text>
                  </View>
                </View>

                <TouchableOpacity style={styles.payButton} onPress={openWallets}>
                  <Ionicons name="wallet-outline" size={20} color="white" />
                  <Text style={styles.payButtonText}>Pagar con Billetera</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.rejectButton} onPress={handleReject}>
                  <Ionicons name="close-circle-outline" size={20} color="#ef4444" />
                  <Text style={styles.rejectText}>Rechazar</Text>
                </TouchableOpacity>

                </>
              )}
            </ScrollView>
          </View>
        </Modal>

        {/* Wallet Modal */}
        <Modal visible={walletModal} transparent animationType="slide">
          <View style={styles.walletModalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Seleccionar Billetera</Text>
              <TouchableOpacity onPress={() => setWalletModal(false)}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>
            <Text style={styles.walletPayText}>
              Pagar ${(selectedRequest?.amount || 0).toFixed(2)}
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

});
