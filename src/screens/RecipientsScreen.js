import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, FlatList, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAgenda } from '../context/AgendaContext';

export default function RecipientsScreen({ navigation, route }) {
  const { recipients, removeRecipient } = useAgenda();
  const onSelect = route.params?.onSelect;

  const handleSelect = (item) => {
    if (onSelect) {
      navigation.navigate('Transfer', { selectedRecipient: item });
    }
  };

  const confirmDelete = (item) => {
    Alert.alert('Eliminar', `¿Eliminar a ${item.name} de tu agenda?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: () => removeRecipient(item.id) },
    ]);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#1e3a8a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Mis Destinatarios</Text>
        <TouchableOpacity onPress={() => navigation.navigate('AddRecipient')} style={styles.backBtn}>
          <Ionicons name="add-circle" size={26} color="#1e3a8a" />
        </TouchableOpacity>
      </View>
      {recipients.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="people-outline" size={48} color="#94a3b8" />
          <Text style={styles.emptyText}>No tenés destinatarios agendados</Text>
          <TouchableOpacity style={styles.emptyBtn} onPress={() => navigation.navigate('AddRecipient')}>
            <Text style={styles.emptyBtnText}>Agregar</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={recipients}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.card} onPress={() => handleSelect(item)} onLongPress={() => confirmDelete(item)}>
              <View style={styles.cardLeft}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{item.name.charAt(0).toUpperCase()}</Text>
                </View>
                <View style={styles.cardInfo}>
                  <Text style={styles.cardName}>{item.name}</Text>
                  <Text style={styles.cardDetail}>{item.bank}</Text>
                  <Text style={styles.cardCbu}>{item.identifier}</Text>
                  <View style={styles.badgeRow}>
                    {item.verified && <View style={styles.verifiedBadge}><Text style={styles.verifiedText}>Verificado</Text></View>}
                    <View style={item.source === 'auto' ? styles.autoBadge : styles.manualBadge}>
                      <Text style={styles.sourceText}>{item.source === 'auto' ? 'Auto' : 'Manual'}</Text>
                    </View>
                  </View>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
            </TouchableOpacity>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 15, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#e2e8f0', backgroundColor: 'white' },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#1e3a8a' },
  list: { padding: 16, paddingBottom: 40 },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  emptyText: { fontSize: 15, color: '#94a3b8', marginTop: 12, textAlign: 'center' },
  emptyBtn: { backgroundColor: '#1e3a8a', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10, marginTop: 20 },
  emptyBtnText: { color: 'white', fontWeight: '700' },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#e2e8f0' },
  cardLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#1e3a8a', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  avatarText: { color: 'white', fontSize: 18, fontWeight: '800' },
  cardInfo: { flex: 1 },
  cardName: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  cardDetail: { fontSize: 12, color: '#475569', marginTop: 1 },
  cardCbu: { fontSize: 11, color: '#94a3b8', marginTop: 2, fontFamily: 'monospace' },
  badgeRow: { flexDirection: 'row', gap: 6, marginTop: 4 },
  verifiedBadge: { backgroundColor: '#f0fdf4', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  verifiedText: { fontSize: 10, fontWeight: '700', color: '#16a34a' },
  autoBadge: { backgroundColor: '#eff6ff', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  manualBadge: { backgroundColor: '#fef3c7', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  sourceText: { fontSize: 10, fontWeight: '700', color: '#1e40af' },
});
