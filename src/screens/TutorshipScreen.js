import React, { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { useGlobalContext } from '../context/GlobalContext';
import { normalizePhone } from '../utils/phoneUtils';

export default function TutorshipScreen({ route, navigation }) {
  const { userProfile, usersDb, approveTutorRequest, updateProfile } = useGlobalContext();
  const [associatedMinors, setAssociatedMinors] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadTutorshipData = useCallback(async () => {
    setLoading(true);
    try {
      const storedDb = await AsyncStorage.getItem('@users_db');
      const db = storedDb ? JSON.parse(storedDb) : {};
      const myNorm = normalizePhone(userProfile?.phoneNumber);

      const minors = [];
      const associated = userProfile?.associatedMinors || [];
      associated.forEach(minorNorm => {
        const key = Object.keys(db).find(k => normalizePhone(k) === normalizePhone(minorNorm));
        if (key && db[key]) {
          minors.push({ phone: key, ...db[key] });
        }
      });
      setAssociatedMinors(minors);

      const pending = [];
      Object.keys(db).forEach(key => {
        const u = db[key];
        if (u.pendingTutor && !u.parentPhone) {
          const targetNorm = normalizePhone(u.pendingTutor.phone);
          if (targetNorm === myNorm && normalizePhone(key) !== myNorm) {
            pending.push({ phone: key, ...u });
          }
        }
      });
      setPendingRequests(pending);
    } catch (e) {
      console.error('Error loading tutorship data:', e);
    } finally {
      setLoading(false);
    }
  }, [userProfile]);

  useFocusEffect(useCallback(() => { loadTutorshipData(); }, [loadTutorshipData]));

  const handleAccept = async (minorPhone) => {
    await approveTutorRequest(minorPhone);
    Alert.alert('Tutoría aceptada', 'Ahora sos el tutor de este menor.');
    loadTutorshipData();
  };

  const handleReject = async (minorPhone) => {
    try {
      const storedDb = await AsyncStorage.getItem('@users_db');
      const db = storedDb ? JSON.parse(storedDb) : {};
      const minorNorm = normalizePhone(minorPhone);
      const key = Object.keys(db).find(k => normalizePhone(k) === minorNorm);
      if (key && db[key]) {
        delete db[key].pendingTutor;
        await AsyncStorage.setItem('@users_db', JSON.stringify(db));
        Alert.alert('Solicitud rechazada', 'La solicitud de tutoría fue rechazada.');
        loadTutorshipData();
      }
    } catch (e) {
      console.error('Error rejecting tutor request:', e);
    }
  };

  const handleUnlink = (minorPhone) => {
    const minorNorm = normalizePhone(minorPhone);
    const minor = associatedMinors.find(m => normalizePhone(m.phone) === minorNorm);
    const alias = minor?.alias || minor?.name || 'Usuario';

    Alert.alert(
      'Desvincular menor',
      `¿Estás seguro de que querés desvincular a ${alias}?\n\nEsta acción no se puede deshacer. Para restablecer la tutoría, ${alias} deberá generar una nueva solicitud desde su cuenta.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Desvincular', style: 'destructive',
          onPress: async () => {
            try {
              const storedDb = await AsyncStorage.getItem('@users_db');
              const db = storedDb ? JSON.parse(storedDb) : {};
              const key = Object.keys(db).find(k => normalizePhone(k) === minorNorm);
              if (key && db[key]) {
                delete db[key].parentPhone;
              }
              const updatedMinors = (userProfile?.associatedMinors || []).filter(
                m => normalizePhone(m) !== minorNorm
              );
              const updatedProfile = { ...userProfile, associatedMinors: updatedMinors };
              const myKey = Object.keys(db).find(k => normalizePhone(k) === normalizePhone(userProfile?.phoneNumber));
              if (myKey) db[myKey] = updatedProfile;
              await AsyncStorage.setItem('@users_db', JSON.stringify(db));
              await updateProfile(updatedProfile);
              Alert.alert('Desvinculado', `${alias}, ha sido desvinculado/a con éxito.`);
              loadTutorshipData();
            } catch (e) {
              console.error('Error unlinking minor:', e);
            }
          }
        }
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1e3a8a" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => { if (route.params?.fromDrawer) { navigation.navigate('Dashboard', { openDrawer: true }); } else { navigation.goBack(); } }} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#1e3a8a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Mis Tutorías</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Menores a mi cargo</Text>
          {associatedMinors.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="people-outline" size={40} color="#cbd5e1" />
              <Text style={styles.emptyText}>No tenés menores a cargo</Text>
            </View>
          ) : (
            associatedMinors.map((minor, idx) => (
              <View key={idx} style={styles.minorCard}>
                <View style={styles.minorInfo}>
                  <Ionicons name="person-circle-outline" size={36} color="#1e3a8a" />
                  <View style={styles.minorTextContainer}>
                    <Text style={styles.minorName}>{minor.name || minor.alias || 'Sin nombre'}</Text>
                    <Text style={styles.minorPhone}>{minor.phoneNumber || minor.phone}</Text>
                  </View>
                </View>
                <TouchableOpacity style={styles.unlinkBtn} onPress={() => handleUnlink(minor.phone)}>
                  <Text style={styles.unlinkBtnText}>Desvincular</Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Tutorías pendientes</Text>
          {pendingRequests.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="mail-outline" size={40} color="#cbd5e1" />
              <Text style={styles.emptyText}>No hay solicitudes pendientes</Text>
            </View>
          ) : (
            pendingRequests.map((req, idx) => (
              <View key={idx} style={styles.requestCard}>
                <View style={styles.requestInfo}>
                  <Ionicons name="person-circle-outline" size={36} color="#f59e0b" />
                  <View style={styles.requestTextContainer}>
                    <Text style={styles.requestName}>{req.name || req.alias || 'Sin nombre'}</Text>
                    <Text style={styles.requestPhone}>{req.phoneNumber || req.phone}</Text>
                  </View>
                </View>
                <View style={styles.requestActions}>
                  <TouchableOpacity style={styles.acceptBtn} onPress={() => handleAccept(req.phone)}>
                    <Ionicons name="checkmark" size={18} color="white" />
                    <Text style={styles.actionBtnText}>Aceptar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.rejectBtn} onPress={() => handleReject(req.phone)}>
                    <Ionicons name="close" size={18} color="white" />
                    <Text style={styles.actionBtnText}>Rechazar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#f1f5f9', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#1e3a8a' },
  scrollContent: { padding: 24, paddingTop: 8, paddingBottom: 40 },
  section: { marginBottom: 28 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#334155', marginBottom: 12 },
  emptyState: { alignItems: 'center', paddingVertical: 32, backgroundColor: 'white', borderRadius: 12, elevation: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4 },
  emptyText: { fontSize: 14, color: '#94a3b8', marginTop: 8 },
  minorCard: { backgroundColor: 'white', borderRadius: 12, padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, elevation: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4 },
  minorInfo: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  minorTextContainer: { marginLeft: 12 },
  minorName: { fontSize: 15, fontWeight: '600', color: '#1e293b' },
  minorPhone: { fontSize: 12, color: '#64748b', marginTop: 2 },
  unlinkBtn: { backgroundColor: '#fef2f2', paddingVertical: 8, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, borderColor: '#fecaca' },
  unlinkBtnText: { color: '#ef4444', fontSize: 13, fontWeight: '600' },
  requestCard: { backgroundColor: 'white', borderRadius: 12, padding: 16, marginBottom: 10, elevation: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4 },
  requestInfo: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  requestTextContainer: { marginLeft: 12 },
  requestName: { fontSize: 15, fontWeight: '600', color: '#1e293b' },
  requestPhone: { fontSize: 12, color: '#64748b', marginTop: 2 },
  requestActions: { flexDirection: 'row', gap: 10 },
  acceptBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#10b981', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 8, gap: 6 },
  rejectBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#ef4444', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 8, gap: 6 },
  actionBtnText: { color: 'white', fontSize: 13, fontWeight: '600' },
});
