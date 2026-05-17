import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Modal, TextInput, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { useGlobalContext } from '../context/GlobalContext';
import { normalizePhone } from '../utils/phoneUtils';



export default function PointsWalletScreen({ route, navigation }) {
  const { userProfile, usersDb, transferPoints, redeemMonthlyDiscount } = useGlobalContext();
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showRedeemModal, setShowRedeemModal] = useState(false);
  const [transferAmount, setTransferAmount] = useState('');
  const [transferPhone, setTransferPhone] = useState('');
  const [history, setHistory] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const isMinor = userProfile?.membershipType === 'minor';
  const points = userProfile?.points || 0;
  const hasDiscount = userProfile?.pendingDiscount === true;

  useEffect(() => {
    const h = userProfile?.pointsHistory || [];
    setHistory([...h].sort((a, b) => {
      const dateA = new Date(a.date);
      const dateB = new Date(b.date);
      return dateB - dateA || b.id.localeCompare(a.id);
    }));
  }, [userProfile?.pointsHistory]);

  useEffect(() => {
    if (isMinor && userProfile?.parentPhone) {
      setTransferPhone(userProfile.parentPhone);
    }
  }, [isMinor, userProfile?.parentPhone]);

  const handleTransfer = async () => {
    if (!transferAmount || !transferPhone) {
      Alert.alert('Completá los campos', 'Ingresá un monto y un teléfono destino.');
      return;
    }
    setSubmitting(true);
    const result = await transferPoints(transferPhone, transferAmount);
    setSubmitting(false);
    if (result.success) {
      Alert.alert('Transferencia exitosa', result.msg);
      setShowTransferModal(false);
      setTransferAmount('');
      if (!isMinor) setTransferPhone('');
    } else {
      Alert.alert('Error', result.msg);
    }
  };

  const handleRedeem = async () => {
    setSubmitting(true);
    const result = await redeemMonthlyDiscount();
    setSubmitting(false);
    if (result.success) {
      Alert.alert('Canje exitoso', '¡15% de descuento en tu próxima mensualidad!');
      setShowRedeemModal(false);
    } else {
      Alert.alert('Error', result.msg || 'No se pudo completar el canje.');
    }
  };

  const getTypeIcon = (type) => {
    switch (type) {
      case 'earn': return 'arrow-down-circle';
      case 'redeem': return 'gift';
      case 'transfer': return 'swap-horizontal';
      default: return 'ellipse';
    }
  };

  const getTypeColor = (type) => {
    switch (type) {
      case 'earn': return '#10b981';
      case 'redeem': return '#f59e0b';
      case 'transfer': return '#3b82f6';
      default: return '#94a3b8';
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => { if (route.params?.fromDrawer) { navigation.navigate('Dashboard', { openDrawer: true }); } else { navigation.goBack(); } }} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#1e3a8a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Billetera de Puntos</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {hasDiscount && (
          <View style={styles.benefitBanner}>
            <Ionicons name="checkmark-circle" size={20} color="white" />
            <Text style={styles.benefitBannerText}>Tenés un 15% de descuento en tu próxima mensualidad</Text>
          </View>
        )}

        <View style={styles.scoreCard}>
          <Text style={styles.scoreLabel}>Mis Puntos</Text>
          <Text style={styles.scoreValue}>{points}</Text>
          <Text style={styles.scoreInfo}>100 puntos = 15% descuento en tu próxima mensualidad</Text>
        </View>

        <View style={styles.actionsRow}>
          {isMinor ? (
            <TouchableOpacity style={styles.actionBtn} onPress={() => setShowTransferModal(true)}>
              <Ionicons name="send" size={22} color="white" />
              <Text style={styles.actionBtnText}>Transferir a Tutor</Text>
            </TouchableOpacity>
          ) : (
            <>
              <TouchableOpacity style={[styles.actionBtn, styles.transferBtn]} onPress={() => setShowTransferModal(true)}>
                <Ionicons name="send" size={22} color="white" />
                <Text style={styles.actionBtnText}>Transferir</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBtn, styles.redeemBtn]} onPress={() => setShowRedeemModal(true)}>
                <Ionicons name="pricetag" size={22} color="white" />
                <Text style={styles.actionBtnText}>Canjear</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        <View style={styles.historySection}>
          <Text style={styles.historyTitle}>Historial de Puntos</Text>
          {history.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="time-outline" size={40} color="#cbd5e1" />
              <Text style={styles.emptyText}>No hay movimientos todavía</Text>
            </View>
          ) : (
            history.map((item) => (
              <View key={item.id} style={styles.historyItem}>
                <View style={[styles.typeIcon, { backgroundColor: getTypeColor(item.type) + '20' }]}>
                  <Ionicons name={getTypeIcon(item.type)} size={20} color={getTypeColor(item.type)} />
                </View>
                <View style={styles.historyInfo}>
                  <Text style={styles.historyDetail}>{item.detail}</Text>
                  <Text style={styles.historyDate}>{item.date}</Text>
                </View>
                <Text style={[styles.historyAmount, { color: item.sign === '+' ? '#10b981' : '#ef4444' }]}>
                  {item.sign}{item.amount}
                </Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <Modal visible={showTransferModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Transferir Puntos</Text>
            <TextInput
              style={styles.input}
              placeholder="Monto en puntos"
              placeholderTextColor="#94a3b8"
              keyboardType="numeric"
              value={transferAmount}
              onChangeText={setTransferAmount}
            />
            <TextInput
              style={styles.input}
              placeholder="Teléfono destino"
              placeholderTextColor="#94a3b8"
              keyboardType="phone-pad"
              value={transferPhone}
              onChangeText={setTransferPhone}
              editable={!isMinor}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowTransferModal(false)}>
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmBtn} onPress={handleTransfer} disabled={submitting}>
                {submitting ? (
                  <ActivityIndicator size="small" color="white" />
                ) : (
                  <Text style={styles.confirmBtnText}>Confirmar</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={showRedeemModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Canjear 100 Puntos</Text>
            <Text style={styles.redeemInfo}>
              Canjeá 100 puntos para obtener un 15% de descuento en tu próxima mensualidad.
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowRedeemModal(false)}>
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmBtn} onPress={handleRedeem} disabled={submitting}>
                {submitting ? (
                  <ActivityIndicator size="small" color="white" />
                ) : (
                  <Text style={styles.confirmBtnText}>Canjear</Text>
                )}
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
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#1e3a8a' },
  scrollContent: { padding: 24, paddingTop: 8, paddingBottom: 40 },
  benefitBanner: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#10b981', padding: 14, borderRadius: 12, marginBottom: 16, gap: 10 },
  benefitBannerText: { color: 'white', fontSize: 14, fontWeight: '600', flex: 1 },
  scoreCard: { backgroundColor: 'white', borderRadius: 20, padding: 32, alignItems: 'center', elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 8, marginBottom: 20 },
  scoreLabel: { fontSize: 14, color: '#64748b', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 1 },
  scoreValue: { fontSize: 64, fontWeight: '900', color: '#1e3a8a', marginVertical: 8 },
  scoreInfo: { fontSize: 12, color: '#94a3b8', textAlign: 'center' },
  actionsRow: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 12, gap: 8 },
  transferBtn: { backgroundColor: '#1e3a8a' },
  redeemBtn: { backgroundColor: '#f59e0b' },
  actionBtnText: { color: 'white', fontSize: 15, fontWeight: '700' },
  historySection: { flex: 1 },
  historyTitle: { fontSize: 18, fontWeight: '700', color: '#334155', marginBottom: 12 },
  emptyState: { alignItems: 'center', paddingVertical: 32, backgroundColor: 'white', borderRadius: 12, elevation: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4 },
  emptyText: { fontSize: 14, color: '#94a3b8', marginTop: 8 },
  historyItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', padding: 14, borderRadius: 12, marginBottom: 8, elevation: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4 },
  typeIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  historyInfo: { flex: 1, marginLeft: 12 },
  historyDetail: { fontSize: 14, fontWeight: '500', color: '#1e293b' },
  historyDate: { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  historyAmount: { fontSize: 16, fontWeight: '800' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: 'white', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#1e293b', marginBottom: 16, textAlign: 'center' },
  input: { borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 12, padding: 14, fontSize: 16, color: '#1e293b', marginBottom: 12, backgroundColor: '#f8fafc' },
  redeemInfo: { fontSize: 14, color: '#64748b', textAlign: 'center', marginBottom: 20, lineHeight: 20 },
  modalActions: { flexDirection: 'row', gap: 12, marginTop: 8 },
  cancelBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', alignItems: 'center' },
  cancelBtnText: { color: '#64748b', fontSize: 15, fontWeight: '600' },
  confirmBtn: { flex: 1, backgroundColor: '#1e3a8a', paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  confirmBtnText: { color: 'white', fontSize: 15, fontWeight: '700' },
});
