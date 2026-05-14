import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, BackHandler, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Camera } from 'expo-camera';
import * as Contacts from 'expo-contacts';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';

const PERMISSIONS_CONFIG = [
  { key: 'camera', label: 'Cámara', icon: 'camera-outline' },
  { key: 'contacts', label: 'Contactos', icon: 'people-outline' },
  { key: 'notifications', label: 'Notificaciones', icon: 'notifications-outline' },
];

export default function PermissionsGatekeeperScreen({ navigation }) {
  const [permissions, setPermissions] = useState({ camera: false, contacts: false, notifications: false });
  const [checking, setChecking] = useState(true);
  const [requesting, setRequesting] = useState(false);

  useEffect(() => {
    checkPermissions();
  }, []);

  const checkPermissions = async () => {
    setChecking(true);
    try {
      const alreadyDone = await AsyncStorage.getItem('@permissions_granted');
      if (alreadyDone === 'true') {
        navigation.replace('Welcome');
        return;
      }
      const cam = await Camera.getCameraPermissionsAsync();
      const con = await Contacts.getPermissionsAsync();
      const not = await Notifications.getPermissionsAsync();
      setPermissions({
        camera: cam.status === 'granted' || cam.granted,
        contacts: con.status === 'granted' || con.granted,
        notifications: not.status === 'granted' || not.granted,
      });
    } catch (e) {
      console.error('Error checking permissions:', e);
    } finally {
      setChecking(false);
    }
  };

  const requestAll = async () => {
    setRequesting(true);
    try {
      const { status: camStatus } = await Camera.requestCameraPermissionsAsync();
      const { status: conStatus } = await Contacts.requestPermissionsAsync();
      const { status: notStatus } = await Notifications.requestPermissionsAsync();
      setPermissions({
        camera: camStatus === 'granted',
        contacts: conStatus === 'granted',
        notifications: notStatus === 'granted',
      });
    } catch (e) {
      console.error('Error requesting permissions:', e);
    } finally {
      setRequesting(false);
    }
  };

  const handleEnter = async () => {
    await AsyncStorage.setItem('@permissions_granted', 'true');
    navigation.replace('Welcome');
  };

  const allGranted = permissions.camera && permissions.contacts && permissions.notifications;

  if (checking) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#1e3a8a" />
        <Text style={styles.loadingText}>Verificando accesos...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.iconBox}>
          <Ionicons name="shield-checkmark" size={60} color="#1e3a8a" />
        </View>
        <Text style={styles.title}>Permisos Necesarios</Text>
        <Text style={styles.description}>
          Para usar Paid for me es necesario conceder estos accesos. Sin ellos la aplicación no puede funcionar.
        </Text>

        <View style={styles.list}>
          {PERMISSIONS_CONFIG.map(p => (
            <View key={p.key} style={styles.item}>
              <Ionicons name={p.icon} size={22} color="#1e3a8a" style={{ marginRight: 14 }} />
              <Text style={styles.itemText}>{p.label}</Text>
            </View>
          ))}
        </View>

        {!allGranted ? (
          <View style={styles.actions}>
            <TouchableOpacity style={styles.btnPrimary} onPress={requestAll} disabled={requesting}>
              {requesting ? (
                <ActivityIndicator size="small" color="white" />
              ) : (
                <Text style={styles.btnText}>Habilitar Accesos</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity style={styles.btnSkip} onPress={() => Alert.alert(
              'Permisos Necesarios',
              'Sin estos accesos la aplicación no puede funcionar. Si omitís ahora, la app se cerrará. Podés volver a abrirla y conceder los permisos cuando quieras.',
              [
                { text: 'Conceder permisos', onPress: () => requestAll() },
                { text: 'Salir', style: 'destructive', onPress: () => BackHandler.exitApp() },
              ]
            )}>
              <Text style={styles.btnSkipText}>Omitir</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={styles.btnSuccess} onPress={handleEnter}>
            <Text style={styles.btnText}>Ingresar a la App</Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8fafc' },
  loadingText: { marginTop: 12, fontSize: 15, color: '#64748b' },
  content: { flex: 1, padding: 30, justifyContent: 'center', alignItems: 'center' },
  iconBox: { marginBottom: 30, backgroundColor: '#eff6ff', padding: 25, borderRadius: 100 },
  title: { fontSize: 24, fontWeight: '900', color: '#1e3a8a', marginBottom: 15 },
  description: { fontSize: 16, color: '#64748b', textAlign: 'center', lineHeight: 24, marginBottom: 40 },
  list: { width: '100%', marginBottom: 40 },
  item: { flexDirection: 'row', alignItems: 'center', marginBottom: 15, backgroundColor: 'white', padding: 16, borderRadius: 12, elevation: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4 },
  itemText: { fontSize: 15, color: '#334155', marginLeft: 14, flex: 1 },
  btnPrimary: { backgroundColor: '#1e3a8a', paddingVertical: 16, paddingHorizontal: 40, borderRadius: 14, width: '100%', alignItems: 'center' },
  btnSkip: { paddingVertical: 14, alignItems: 'center' },
  btnSkipText: { color: '#64748b', fontSize: 15, fontWeight: '600' },
  btnSuccess: { backgroundColor: '#10b981', paddingVertical: 16, paddingHorizontal: 40, borderRadius: 14, width: '100%', alignItems: 'center' },
  btnText: { color: 'white', fontSize: 16, fontWeight: '700' },
  actions: { width: '100%' },
});
