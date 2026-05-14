import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, Modal,
  Dimensions, Image, Linking, Alert, Platform
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useGlobalContext } from '../context/GlobalContext';

const { width } = Dimensions.get('window');
const COL = 4;
const GALLERY_COL = 3;
const ITEM_SIZE = Math.floor((width - 60) / COL);
const GALLERY_ITEM_SIZE = Math.floor((width - 80) / GALLERY_COL);

const SYSTEM_APPS = [
  { id: 'mercadopago', name: 'Mercado Pago', scheme: 'mercadopago://', icon: 'https://logo.clearbit.com/mercadopago.com.ar', color: '#00BFFF', isCrypto: false },
  { id: 'modo', name: 'MODO', scheme: 'modo://', icon: 'https://logo.clearbit.com/modopago.com', color: '#6C28D9', isCrypto: false },
  { id: 'uala', name: 'Ualá', scheme: 'uala://', icon: 'https://logo.clearbit.com/uala.com.ar', color: '#22C55E', isCrypto: false },
  { id: 'lemon', name: 'Lemon', scheme: 'lemoncash://', icon: 'https://logo.clearbit.com/lemoncash.com.ar', color: '#FBBF24', isCrypto: true },
  { id: 'brubank', name: 'Brubank', scheme: 'brubank://', icon: 'https://logo.clearbit.com/brubank.com', color: '#3B82F6', isCrypto: false },
  { id: 'santander', name: 'Santander', scheme: 'santanderrio://', icon: 'https://logo.clearbit.com/santander.com.ar', color: '#EC4899', isCrypto: false },
  { id: 'galicia', name: 'Galicia', scheme: 'galicia://', icon: 'https://logo.clearbit.com/bancogalicia.com.ar', color: '#EF4444', isCrypto: false },
  { id: 'bbva', name: 'BBVA', scheme: 'bbvacontigo://', icon: 'https://logo.clearbit.com/bbva.com.ar', color: '#1D4ED8', isCrypto: false },
];

export default function PaymentMethodsScreen({ route, navigation }) {
  const { userProfile } = useGlobalContext();
  const [installedIds, setInstalledIds] = useState([]);
  const [associatedIds, setAssociatedIds] = useState([]);
  const [showGallery, setShowGallery] = useState(false);
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [permStep, setPermStep] = useState(1);
  const [installChecked, setInstallChecked] = useState(false);

  const isAdult = userProfile?.membershipType !== 'minor';

  const checkInstallations = useCallback(async () => {
    const results = [];
    for (const app of SYSTEM_APPS) {
      try {
        const supported = await Linking.canOpenURL(app.scheme);
        if (supported) results.push(app.id);
      } catch (e) {
      }
    }
    setInstalledIds(results);
    setInstallChecked(true);
  }, []);

  const loadAssociated = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem('@associated_apps');
      if (stored) setAssociatedIds(JSON.parse(stored));
    } catch (e) {
    }
  }, []);

  useEffect(() => {
    checkInstallations();
    loadAssociated();
  }, [checkInstallations, loadAssociated]);

  useEffect(() => {
    if (!installChecked || !isAdult) return;
    const checkPermission = async () => {
      try {
        const stored = await AsyncStorage.getItem('@device_payment_permission');
        if (!stored) {
          setShowPermissionModal(true);
          setPermStep(1);
        }
      } catch (e) {
      }
    };
    checkPermission();
  }, [installChecked, isAdult]);

  const toggleAssociation = async (appId) => {
    let updated;
    if (associatedIds.includes(appId)) {
      updated = associatedIds.filter(id => id !== appId);
    } else {
      updated = [...associatedIds, appId];
    }
    setAssociatedIds(updated);
    try {
      await AsyncStorage.setItem('@associated_apps', JSON.stringify(updated));
    } catch (e) {
    }
  };

  const openApp = async (scheme) => {
    try {
      const supported = await Linking.canOpenURL(scheme);
      if (supported) {
        await Linking.openURL(scheme);
      } else {
        Alert.alert('App no encontrada', 'La aplicación no está instalada en este dispositivo.');
      }
    } catch (e) {
      Alert.alert('Error', 'No se pudo abrir la aplicación.');
    }
  };

  const completePermissionStep1 = () => {
    setPermStep(2);
  };

  const completePermissionFlow = async () => {
    try {
      await AsyncStorage.setItem('@device_payment_permission', 'granted');
    } catch (e) {
    }
    setShowPermissionModal(false);
  };

  const skipPermission = async () => {
    try {
      await AsyncStorage.setItem('@device_payment_permission', 'skipped');
    } catch (e) {
    }
    setShowPermissionModal(false);
  };

  const detectedApps = SYSTEM_APPS.filter(a => installedIds.includes(a.id));
  const undetectedApps = SYSTEM_APPS.filter(a => !installedIds.includes(a.id));

  const renderAppItem = (app, size, cols, showCheck) => {
    const isInstalled = installedIds.includes(app.id);
    const isAssociated = associatedIds.includes(app.id);
    return (
      <TouchableOpacity
        key={app.id}
        style={[styles.appItem, { width: size, height: size + 20 }]}
        onPress={() => {
          if (isInstalled) openApp(app.scheme);
        }}
        onLongPress={() => {
          if (isInstalled) toggleAssociation(app.id);
        }}
        activeOpacity={0.7}
      >
        <View style={[styles.appIconWrap, { backgroundColor: app.color + '20', borderColor: isAssociated ? app.color : 'transparent', borderWidth: isAssociated ? 2 : 0 }]}>
          <Image source={{ uri: app.icon }} style={styles.appIcon} resizeMode="contain" />
          {isInstalled && showCheck && (
            <View style={styles.checkBadge}>
              <Text style={styles.checkBadgeText}>✓</Text>
            </View>
          )}
          {isAssociated && (
            <View style={[styles.assocBadge, { backgroundColor: app.color }]}>
              <Text style={styles.assocBadgeText}>★</Text>
            </View>
          )}
        </View>
        <Text style={styles.appName} numberOfLines={1}>{app.name}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => { if (route.params?.fromDrawer) { navigation.navigate('Dashboard', { openDrawer: true }); } else { navigation.goBack(); } }} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#1e3a8a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Medios de Pago</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {detectedApps.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Apps Detectadas</Text>
            <Text style={styles.sectionHint}>Mantén presionado para asociar</Text>
            <View style={[styles.grid, { gap: 8 }]}>
              {detectedApps.map(app => renderAppItem(app, ITEM_SIZE, COL, false))}
            </View>
          </View>
        )}

        {detectedApps.length === 0 && installChecked && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>📱</Text>
            <Text style={styles.emptyTitle}>Sin apps detectadas</Text>
            <Text style={styles.emptyDesc}>No encontramos apps financieras instaladas. Puedes seleccionarlas manualmente.</Text>
          </View>
        )}

        {associatedIds.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Apps Asociadas ({associatedIds.length})</Text>
            <View style={styles.assocList}>
              {associatedIds.map(id => {
                const app = SYSTEM_APPS.find(a => a.id === id);
                if (!app) return null;
                return (
                  <View key={app.id} style={[styles.assocChip, { borderColor: app.color }]}>
                    <Image source={{ uri: app.icon }} style={styles.chipIcon} resizeMode="contain" />
                    <Text style={styles.chipText}>{app.name}</Text>
                    <TouchableOpacity onPress={() => toggleAssociation(app.id)}>
                      <Text style={styles.chipRemove}>✕</Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        <TouchableOpacity style={styles.galleryBtn} onPress={() => setShowGallery(true)}>
          <Text style={styles.galleryBtnText}>Gestionar aplicaciones financieras</Text>
        </TouchableOpacity>

        {!installChecked && (
          <View style={styles.loadingState}>
            <Text style={styles.loadingText}>Detectando apps instaladas...</Text>
          </View>
        )}

        {isAdult && (
          <View style={styles.infoBox}>
            <Text style={styles.infoTitle}>¿Por qué asociar apps?</Text>
            <Text style={styles.infoText}>Al asociar tus apps de pago, podrás abrirlas directamente desde Paid for Me y agilizar tus pagos. Tus datos nunca se comparten sin tu permiso.</Text>
          </View>
        )}
      </ScrollView>

      <Modal visible={showGallery} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Todas las apps</Text>
              <TouchableOpacity onPress={() => setShowGallery(false)}>
                <Text style={styles.modalClose}>Cerrar</Text>
              </TouchableOpacity>
            </View>
            <ScrollView>
              <View style={[styles.galleryGrid, { gap: 10 }]}>
                {SYSTEM_APPS.map(app => {
                  const isInstalled = installedIds.includes(app.id);
                  const isAssociated = associatedIds.includes(app.id);
                  return (
                    <TouchableOpacity
                      key={app.id}
                      style={[styles.galleryItem, { width: GALLERY_ITEM_SIZE, opacity: isInstalled ? 1 : 0.6 }]}
                      onPress={() => {
                        if (isInstalled) toggleAssociation(app.id);
                      }}
                      onLongPress={() => {
                        if (isInstalled) openApp(app.scheme);
                      }}
                      activeOpacity={0.7}
                    >
                      <View style={[styles.galleryIconWrap, { backgroundColor: app.color + '20', borderColor: isAssociated ? app.color : 'transparent', borderWidth: isAssociated ? 2 : 0 }]}>
                        <Image source={{ uri: app.icon }} style={styles.galleryIcon} resizeMode="contain" />
                        {isInstalled && (
                          <View style={[styles.galleryCheck, { backgroundColor: app.color }]}>
                            <Text style={styles.galleryCheckText}>✓</Text>
                          </View>
                        )}
                        {isAssociated && (
                          <View style={styles.assocOverlay}>
                            <Text style={styles.assocOverlayText}>★</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.galleryAppName} numberOfLines={1}>{app.name}</Text>
                      {isInstalled && <Text style={styles.galleryInstalledLabel}>Instalada</Text>}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={showPermissionModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.permModal}>
            {permStep === 1 ? (
              <>
                <View style={styles.permIconWrap}>
                  <Text style={styles.permIcon}>🔗</Text>
                </View>
                <Text style={styles.permTitle}>Sincronización de Apps</Text>
                <Text style={styles.permDesc}>Paid for Me puede detectar apps financieras instaladas en tu dispositivo para asociarlas como medios de pago. Esto te permitirá acceder a ellas rápidamente al solicitar o pagar.</Text>
                <View style={styles.permBullets}>
                  <Text style={styles.permBullet}>• Detectamos apps como Mercado Pago, MODO, Ualá y más</Text>
                  <Text style={styles.permBullet}>• Solo ves las apps que tienes instaladas</Text>
                  <Text style={styles.permBullet}>• Puedes elegir cuáles asociar a tu perfil</Text>
                </View>
                <TouchableOpacity style={styles.permBtn} onPress={completePermissionStep1}>
                  <Text style={styles.permBtnText}>Continuar</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <View style={styles.permIconWrap}>
                  <Text style={styles.permIcon}>⚙️</Text>
                </View>
                <Text style={styles.permTitle}>Acción Requerida</Text>
                <Text style={styles.permDesc}>Para finalizar, necesitamos tu autorización. Al aceptar, permitirás que la aplicación verifique qué apps de pago tienes instaladas y las asocie a tu cuenta.</Text>
                <Text style={styles.permNote}>Puedes cambiar esta configuración en cualquier momento desde el menú de ajustes.</Text>
                <View style={styles.permActions}>
                  <TouchableOpacity style={styles.permSkipBtn} onPress={skipPermission}>
                    <Text style={styles.permSkipText}>Omitir</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.permBtn} onPress={completePermissionFlow}>
                    <Text style={styles.permBtnText}>Aceptar</Text>
                  </TouchableOpacity>
                </View>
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
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#1e3a8a' },
  scrollContent: { padding: 20, paddingBottom: 40 },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1e293b', marginBottom: 4 },
  sectionHint: { fontSize: 12, color: '#94a3b8', marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start' },
  appItem: { alignItems: 'center', justifyContent: 'flex-start', marginBottom: 12 },
  appIconWrap: { width: ITEM_SIZE - 16, height: ITEM_SIZE - 16, borderRadius: 16, justifyContent: 'center', alignItems: 'center', position: 'relative' },
  appIcon: { width: (ITEM_SIZE - 16) * 0.55, height: (ITEM_SIZE - 16) * 0.55 },
  appName: { fontSize: 10, fontWeight: '600', color: '#475569', marginTop: 4, textAlign: 'center', maxWidth: ITEM_SIZE - 8 },
  checkBadge: { position: 'absolute', top: 4, right: 4, backgroundColor: '#10b981', width: 18, height: 18, borderRadius: 9, justifyContent: 'center', alignItems: 'center' },
  checkBadgeText: { color: 'white', fontSize: 10, fontWeight: 'bold' },
  assocBadge: { position: 'absolute', bottom: 4, right: 4, width: 18, height: 18, borderRadius: 9, justifyContent: 'center', alignItems: 'center' },
  assocBadgeText: { color: 'white', fontSize: 10 },
  emptyState: { alignItems: 'center', paddingVertical: 40, backgroundColor: 'white', borderRadius: 16, marginBottom: 24, borderWidth: 1, borderColor: '#e2e8f0' },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#1e293b', marginBottom: 8 },
  emptyDesc: { fontSize: 13, color: '#64748b', textAlign: 'center', paddingHorizontal: 20, lineHeight: 18 },
  assocList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  assocChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', borderRadius: 20, paddingVertical: 6, paddingHorizontal: 12, borderWidth: 1.5, gap: 6 },
  chipIcon: { width: 18, height: 18 },
  chipText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  chipRemove: { fontSize: 14, color: '#94a3b8', marginLeft: 2 },
  galleryBtn: { backgroundColor: '#1e3a8a', paddingVertical: 16, borderRadius: 14, alignItems: 'center', marginTop: 8 },
  galleryBtnText: { color: 'white', fontSize: 15, fontWeight: '700' },
  loadingState: { alignItems: 'center', paddingVertical: 20 },
  loadingText: { fontSize: 14, color: '#94a3b8' },
  infoBox: { backgroundColor: '#e0f2fe', borderRadius: 12, padding: 16, marginTop: 16, borderLeftWidth: 4, borderLeftColor: '#1e3a8a' },
  infoTitle: { fontSize: 14, fontWeight: '700', color: '#1e3a8a', marginBottom: 6 },
  infoText: { fontSize: 12, color: '#334155', lineHeight: 18 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: 'white', borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '80%', padding: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: '#1e293b' },
  modalClose: { fontSize: 15, fontWeight: '600', color: '#1e3a8a' },
  galleryGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start' },
  galleryItem: { alignItems: 'center', marginBottom: 16 },
  galleryIconWrap: { width: GALLERY_ITEM_SIZE - 12, height: GALLERY_ITEM_SIZE - 12, borderRadius: 18, justifyContent: 'center', alignItems: 'center', position: 'relative' },
  galleryIcon: { width: (GALLERY_ITEM_SIZE - 12) * 0.5, height: (GALLERY_ITEM_SIZE - 12) * 0.5 },
  galleryCheck: { position: 'absolute', top: 4, right: 4, width: 20, height: 20, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  galleryCheckText: { color: 'white', fontSize: 11, fontWeight: 'bold' },
  assocOverlay: { position: 'absolute', bottom: 4, right: 4, backgroundColor: '#1e3a8a', width: 20, height: 20, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  assocOverlayText: { color: 'white', fontSize: 11 },
  galleryAppName: { fontSize: 11, fontWeight: '600', color: '#475569', marginTop: 6, textAlign: 'center' },
  galleryInstalledLabel: { fontSize: 9, color: '#10b981', fontWeight: '700', marginTop: 2 },
  permModal: { backgroundColor: 'white', marginHorizontal: 24, borderRadius: 24, padding: 28, alignItems: 'center' },
  permIconWrap: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#e0f2fe', justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  permIcon: { fontSize: 36 },
  permTitle: { fontSize: 22, fontWeight: '800', color: '#1e293b', textAlign: 'center', marginBottom: 12 },
  permDesc: { fontSize: 14, color: '#475569', textAlign: 'center', lineHeight: 20, marginBottom: 16 },
  permBullets: { alignSelf: 'stretch', marginBottom: 20 },
  permBullet: { fontSize: 13, color: '#64748b', marginBottom: 8, lineHeight: 18 },
  permNote: { fontSize: 12, color: '#94a3b8', textAlign: 'center', marginBottom: 20, fontStyle: 'italic' },
  permActions: { flexDirection: 'row', gap: 12 },
  permBtn: { backgroundColor: '#1e3a8a', paddingVertical: 14, paddingHorizontal: 32, borderRadius: 14, flex: 1, alignItems: 'center' },
  permBtnText: { color: 'white', fontSize: 16, fontWeight: '700' },
  permSkipBtn: { paddingVertical: 14, paddingHorizontal: 24, borderRadius: 14, borderWidth: 1.5, borderColor: '#cbd5e1', flex: 1, alignItems: 'center' },
  permSkipText: { color: '#64748b', fontSize: 16, fontWeight: '600' },
});
