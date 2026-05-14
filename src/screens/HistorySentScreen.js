import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, FlatList, Modal,
  Dimensions, Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useGlobalContext } from '../context/GlobalContext';
import { normalizePhone } from '../utils/phoneUtils';

const { width } = Dimensions.get('window');

export default function HistorySentScreen({ route, navigation }) {
  const { userProfile, globalRequests, saveRequests, usersDb } = useGlobalContext();
  const [data, setData] = useState([]);
  const [selectedModal, setSelectedModal] = useState(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [showTrashMenu, setShowTrashMenu] = useState(false);

  const mode = route?.params?.mode || 'all';

  const getTargetName = (phone) => {
    if (!phone) return 'Desconocido';
    const norm = normalizePhone(phone);
    const key = Object.keys(usersDb).find(k => normalizePhone(k) === norm);
    return key && usersDb[key] ? (usersDb[key].name || usersDb[key].alias || phone) : phone;
  };

  const loadData = useCallback(async () => {
    if (!userProfile) return;
    const myNorm = normalizePhone(userProfile.phoneNumber);
    const twoMonthsAgo = new Date();
    twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);

    let filtered = (globalRequests || []).filter(r => {
      const requesterNorm = normalizePhone(r.requesterPhone || r.fromPhone);
      const isMine = requesterNorm === myNorm;
      if (!isMine) return false;
      if (mode === 'pending') {
        return r.status === 'pending' || r.status === 'pendiente';
      }
      return true;
    });

    const toPurge = filtered.filter(r => {
      const reqDate = new Date(r.date);
      return reqDate < twoMonthsAgo;
    });

    if (toPurge.length > 0) {
      const purgedIds = new Set(toPurge.map(r => r.id));
      const remaining = (globalRequests || []).filter(r => !purgedIds.has(r.id));
      await saveRequests(remaining);
      filtered = filtered.filter(r => !purgedIds.has(r.id));
    }

    filtered.sort((a, b) => new Date(b.date) - new Date(a.date));
    setData(filtered);
  }, [userProfile, globalRequests, saveRequests, mode]);

  useFocusEffect(useCallback(() => { loadData(); setSelectionMode(false); setSelectedIds(new Set()); setShowTrashMenu(false); setSelectedModal(null); }, [loadData]));

  const toggleSelection = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const deleteSelected = async () => {
    if (selectedIds.size === 0) return;
    Alert.alert('Eliminar seleccionados', `¿Eliminar ${selectedIds.size} registro(s)?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: async () => {
        const remaining = (globalRequests || []).filter(r => !selectedIds.has(r.id));
        await saveRequests(remaining);
        setData(prev => prev.filter(r => !selectedIds.has(r.id)));
        setSelectedIds(new Set());
        setSelectionMode(false);
      }}
    ]);
  };

  const deleteAllVisible = () => {
    if (data.length === 0) return;
    Alert.alert('Eliminar todo', `¿Eliminar los ${data.length} registro(s) visibles?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar todo', style: 'destructive', onPress: async () => {
        const visibleIds = new Set(data.map(r => r.id));
        const remaining = (globalRequests || []).filter(r => !visibleIds.has(r.id));
        await saveRequests(remaining);
        setData([]);
      }}
    ]);
  };

  const formatAmount = (amount) => {
    const num = parseFloat(amount);
    if (isNaN(num)) return '$0.00';
    return '$' + num.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  };

  const getStatusInfo = (status) => {
    const s = (status || '').toLowerCase();
    if (s === 'paid' || s === 'pagado') return { label: 'PAGADA', color: '#10b981', bg: '#d1fae5' };
    if (s === 'pending' || s === 'pendiente') return { label: 'PENDIENTE', color: '#f59e0b', bg: '#fef3c7' };
    if (s === 'rejected' || s === 'rechazado') return { label: 'RECHAZADA', color: '#ef4444', bg: '#fee2e2' };
    return { label: status || 'DESCONOCIDO', color: '#64748b', bg: '#f1f5f9' };
  };

  const subtotal = selectedModal ? parseFloat(selectedModal.amount) || 0 : 0;
  const serviceFee = subtotal * 0.05;
  const total = subtotal + serviceFee;

  const renderCard = ({ item }) => {
    const statusInfo = getStatusInfo(item.status);
    const isSelected = selectedIds.has(item.id);

    return (
      <TouchableOpacity
        style={[styles.card, isSelected && styles.cardSelected]}
        onPress={() => selectionMode ? toggleSelection(item.id) : setSelectedModal(item)}
        onLongPress={() => { if (!selectionMode) { setSelectionMode(true); setSelectedIds(new Set([item.id])); } }}
        activeOpacity={0.7}
      >
        <View style={styles.cardRow}>
          {selectionMode && (
            <TouchableOpacity onPress={() => toggleSelection(item.id)} style={styles.checkbox}>
              <Ionicons name={isSelected ? 'checkbox' : 'square-outline'} size={22} color={isSelected ? '#1e3a8a' : '#94a3b8'} />
            </TouchableOpacity>
          )}
          <View style={styles.cardContent}>
            <Text style={styles.commerceName} numberOfLines={1}>{item.commerceName || 'Comercio'}</Text>
            <Text style={styles.cardSubtext}>Para: {getTargetName(item.targetPhone || item.toPhone)}</Text>
            <Text style={styles.cardAmount}>{formatAmount(item.amount)}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: statusInfo.bg }]}>
            <Text style={[styles.statusText, { color: statusInfo.color }]}>{statusInfo.label}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => { if (route.params?.fromDrawer) { navigation.navigate('Dashboard', { openDrawer: true }); } else { navigation.goBack(); } }} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#1e3a8a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {mode === 'pending' ? 'Pedidos Pendientes' : 'Mis Pedidos'}
        </Text>
        <TouchableOpacity onPress={() => setShowTrashMenu(!showTrashMenu)} style={styles.trashBtn}>
          <Ionicons name="trash-outline" size={22} color="#ef4444" />
        </TouchableOpacity>
      </View>

      {showTrashMenu && (
        <View style={styles.trashMenu}>
          <TouchableOpacity style={styles.trashOption} onPress={() => { deleteAllVisible(); setShowTrashMenu(false); }}>
            <Ionicons name="trash" size={18} color="#ef4444" />
            <Text style={styles.trashOptionText}>Eliminar todo visible</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.trashOption} onPress={() => { setSelectionMode(true); setShowTrashMenu(false); }}>
            <Ionicons name="checkmark-circle-outline" size={18} color="#1e3a8a" />
            <Text style={styles.trashOptionText}>Seleccionar para eliminar</Text>
          </TouchableOpacity>
        </View>
      )}

      {selectionMode && (
        <View style={styles.selectionBar}>
          <Text style={styles.selectionCount}>{selectedIds.size} seleccionado(s)</Text>
          <View style={styles.selectionActions}>
            <TouchableOpacity style={styles.selectionBtn} onPress={deleteSelected}>
              <Ionicons name="trash-outline" size={18} color="white" />
              <Text style={styles.selectionBtnText}>Eliminar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.selectionBtn, styles.cancelBtn]} onPress={() => { setSelectionMode(false); setSelectedIds(new Set()); }}>
              <Text style={styles.selectionBtnText}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {data.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="send-outline" size={60} color="#cbd5e1" />
          <Text style={styles.emptyText}>
            {mode === 'pending' ? 'No hay pedidos pendientes' : 'No hay pedidos enviados'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={data}
          keyExtractor={(item) => item.id}
          renderItem={renderCard}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      <Modal visible={!!selectedModal} transparent animationType="slide" onRequestClose={() => setSelectedModal(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Detalle del Pedido</Text>
              <TouchableOpacity onPress={() => setSelectedModal(null)}>
                <Ionicons name="close-circle" size={28} color="#64748b" />
              </TouchableOpacity>
            </View>

            {selectedModal && (
              <>
                <View style={styles.detailSection}>
                  <Text style={styles.detailLabel}>Comercio</Text>
                  <Text style={styles.detailValue}>{selectedModal.commerceName || 'N/A'}</Text>
                </View>
                <View style={styles.detailSection}>
                  <Text style={styles.detailLabel}>Para</Text>
                  <Text style={styles.detailValue}>{getTargetName(selectedModal.targetPhone || selectedModal.toPhone)}</Text>
                </View>
                <View style={styles.detailDivider} />
                <View style={styles.detailSection}>
                  <Text style={styles.detailLabel}>Subtotal</Text>
                  <Text style={styles.detailValue}>{formatAmount(selectedModal.amount)}</Text>
                </View>
                <View style={styles.detailSection}>
                  <Text style={styles.detailLabel}>Comisión (5%)</Text>
                  <Text style={styles.detailValue}>{formatAmount(serviceFee)}</Text>
                </View>
                <View style={styles.detailSection}>
                  <Text style={[styles.detailLabel, { fontWeight: '800' }]}>Total</Text>
                  <Text style={[styles.detailValue, { fontWeight: '800', color: '#1e3a8a' }]}>{formatAmount(total)}</Text>
                </View>
                <View style={styles.detailDivider} />
                <View style={styles.detailSection}>
                  <Text style={styles.detailLabel}>Estado</Text>
                  <View style={[styles.statusBadge, { backgroundColor: getStatusInfo(selectedModal.status).bg, alignSelf: 'flex-start' }]}>
                    <Text style={[styles.statusText, { color: getStatusInfo(selectedModal.status).color }]}>{getStatusInfo(selectedModal.status).label}</Text>
                  </View>
                </View>
                <View style={styles.detailSection}>
                  <Text style={styles.detailLabel}>Fecha solicitud</Text>
                  <Text style={styles.detailValue}>{selectedModal.date || 'N/A'}</Text>
                </View>
                {selectedModal.paymentDate && (
                  <View style={styles.detailSection}>
                    <Text style={styles.detailLabel}>Fecha pago</Text>
                    <Text style={styles.detailValue}>{selectedModal.paymentDate}</Text>
                  </View>
                )}
                {selectedModal.paymentMethod && (
                  <View style={styles.detailSection}>
                    <Text style={styles.detailLabel}>Método de pago</Text>
                    <Text style={styles.detailValue}>{selectedModal.paymentMethod}</Text>
                  </View>
                )}
                {selectedModal.cbu && (
                  <View style={styles.detailSection}>
                    <Text style={styles.detailLabel}>CBU</Text>
                    <Text style={styles.detailValue} selectable>{selectedModal.cbu}</Text>
                  </View>
                )}
                {selectedModal.terminal && (
                  <View style={styles.detailSection}>
                    <Text style={styles.detailLabel}>Terminal</Text>
                    <Text style={styles.detailValue}>{selectedModal.terminal}</Text>
                  </View>
                )}
                {selectedModal.ticket && (
                  <View style={styles.detailSection}>
                    <Text style={styles.detailLabel}>Ticket</Text>
                    <Text style={styles.detailValue}>{selectedModal.ticket}</Text>
                  </View>
                )}
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#1e3a8a' },
  trashBtn: { padding: 4 },
  trashMenu: { backgroundColor: 'white', paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#e2e8f0', flexDirection: 'row', gap: 20 },
  trashOption: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  trashOptionText: { fontSize: 13, fontWeight: '600', color: '#334155' },
  selectionBar: { backgroundColor: '#1e3a8a', paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectionCount: { color: 'white', fontSize: 14, fontWeight: '600' },
  selectionActions: { flexDirection: 'row', gap: 10 },
  selectionBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, gap: 4 },
  cancelBtn: { backgroundColor: 'rgba(255,255,255,0.15)' },
  selectionBtnText: { color: 'white', fontSize: 13, fontWeight: '600' },
  listContent: { padding: 16, paddingBottom: 40 },
  card: { backgroundColor: 'white', borderRadius: 12, padding: 14, marginBottom: 10, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.08, shadowRadius: 4, borderWidth: 1, borderColor: '#f1f5f9' },
  cardSelected: { borderColor: '#1e3a8a', borderWidth: 2 },
  cardRow: { flexDirection: 'row', alignItems: 'center' },
  checkbox: { marginRight: 10 },
  cardContent: { flex: 1 },
  commerceName: { fontSize: 16, fontWeight: '700', color: '#1e293b', marginBottom: 2 },
  cardSubtext: { fontSize: 12, color: '#64748b', marginBottom: 4 },
  cardAmount: { fontSize: 18, fontWeight: '800', color: '#1e3a8a' },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { fontSize: 15, color: '#94a3b8', marginTop: 12 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: 'white', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: '#1e293b' },
  detailSection: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
  detailLabel: { fontSize: 14, color: '#64748b', flex: 1 },
  detailValue: { fontSize: 14, fontWeight: '600', color: '#1e293b', flex: 1, textAlign: 'right' },
  detailDivider: { height: 1, backgroundColor: '#f1f5f9', marginVertical: 8 },
});
