import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Modal, Alert,
  Animated, Dimensions, ActivityIndicator, Pressable, ImageBackground, Image
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '../services/LocalStorage';
import { useFocusEffect } from '@react-navigation/native';
import { useGlobalContext } from '../context/GlobalContext';
import { normalizePhone } from '../utils/phoneUtils';
import { notificationService } from '../services/notificationService';
import { computeCuitCheckDigit } from '../utils/cuitValidator';

const { width } = Dimensions.get('window');

const carouselAds = [
  { id: '1', title: 'Hazte Premium', desc: 'Accedé a solicitudes de pago, QR de cobro y más por USD 5/mes.', icon: 'star', color: '#fbbf24', duration: 4000 },
  { id: '2', title: 'Sumá Puntos', desc: 'Ganá puntos cada vez que enviás o recibís un pago. Canjealos por descuentos.', icon: 'gift', color: '#a7f3d0', duration: 4500 },
  { id: '3', title: 'Beneficio Tutor', desc: 'Como representante tenés control sobre las cuentas de tus hijos.', icon: 'shield-checkmark', color: '#fca5a5', duration: 3500 },
  { id: '4', title: 'Cinemark 2x1', desc: '2x1 en entradas todos los miércoles.', icon: 'film-outline', color: '#60a5fa', duration: 3000 },
];

const secondaryAds = [
  { id: 's1', title: 'Coto: 20% Dto.' },
  { id: 's2', title: 'Shell: $500 Off' },
  { id: 's3', title: 'Farmacity: 2x1' },
  { id: 's4', title: 'Burger King: Miércoles' },
];

const gamesAds = [
  { id: 'g1', title: 'Roblox: Robux Extra' },
  { id: 'g2', title: 'Minecraft: Minecoins' },
  { id: 'g3', title: 'Fortnite: V-Bucks' },
  { id: 'g4', title: 'Free Fire: Diamantes' },
];

const educationAds = [
  { id: 'e1', title: 'Aprende Inglés', desc: 'Duolingo con descuento.', icon: 'language', color: '#10b981', duration: 4000 },
  { id: 'e2', title: 'Matemáticas', desc: 'Mejora tus notas.', icon: 'calculator', color: '#f59e0b', duration: 4500 },
  { id: 'e3', title: 'Programación', desc: 'Crea tus juegos con Scratch.', icon: 'code-slash', color: '#3b82f6', duration: 3500 },
  { id: 'e4', title: 'Lectura Rápida', desc: 'Comprende mejor y más rápido.', icon: 'book', color: '#8b5cf6', duration: 3000 },
];

const calculateAge = (dateString) => {
  if (!dateString) return null;
  const parts = dateString.split('/');
  if (parts.length !== 3) return null;
  const dob = new Date(parts[2], parts[1] - 1, parts[0]);
  if (isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
  return age;
};

function AdCarousel({ data = carouselAds }) {
  const [focusIndex, setFocusIndex] = useState(0);
  const [showLeftArrow, setShowLeftArrow] = useState(false);
  const [showRightArrow, setShowRightArrow] = useState(true);
  const scrollRef = useRef(null);
  const direction = useRef(1);
  const isInteracting = useRef(false);
  const interactionTimeout = useRef(null);
  const GAP = 8;
  const CAROUSEL_W = Math.floor(width * 0.88);
  const ITEM_WIDTH = Math.floor((CAROUSEL_W - GAP) / 2);
  const SNAP_INTERVAL = ITEM_WIDTH + GAP;
  const maxScrollIndex = Math.max(0, data.length - 2);

  useEffect(() => {
    if (isInteracting.current || data.length === 0) return;
    const currentAd = data[focusIndex];
    if (!currentAd) return;
    const timeout = setTimeout(() => {
      let next = focusIndex + direction.current;
      let dir = direction.current;
      if (next >= data.length) { next = data.length - 2; dir = -1; }
      else if (next < 0) { next = 1; dir = 1; }
      direction.current = dir;
      setFocusIndex(next);
      scrollRef.current?.scrollTo({ x: Math.min(next, maxScrollIndex) * SNAP_INTERVAL, animated: true });
    }, currentAd.duration || 4000);
    return () => clearTimeout(timeout);
  }, [focusIndex, data]);

  const handleScroll = (e) => {
    const x = e.nativeEvent.contentOffset.x;
    setShowLeftArrow(x > 10);
    setShowRightArrow(x + e.nativeEvent.layoutMeasurement.width < e.nativeEvent.contentSize.width - 10);
    if (isInteracting.current) {
      clearTimeout(interactionTimeout.current);
      interactionTimeout.current = setTimeout(() => {
        isInteracting.current = false;
        const newIdx = Math.round(x / SNAP_INTERVAL);
        direction.current = 1;
        setFocusIndex(newIdx);
      }, 400);
    }
  };

  return (
    <View style={{ width: CAROUSEL_W, alignSelf: 'center' }}>
      <View style={{ borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#cbd5e1', paddingVertical: 10, width: CAROUSEL_W }}>
        <ScrollView
          ref={scrollRef} horizontal showsHorizontalScrollIndicator={false}
          snapToInterval={SNAP_INTERVAL} snapToAlignment="start" decelerationRate="fast"
          onScroll={handleScroll}
          onScrollBeginDrag={() => { isInteracting.current = true; clearTimeout(interactionTimeout.current); }}
          scrollEventThrottle={16}
        >
          {data.map((ad, idx) => (
            <TouchableOpacity key={ad.id} style={[styles.adBanner, { width: ITEM_WIDTH, marginRight: idx === data.length - 1 ? 0 : GAP }]}>
              <View style={[styles.adImageBg, { backgroundColor: '#1e293b', borderRadius: 8 }]}>
                <View style={styles.adOverlay}>
                  <Ionicons name={ad.icon} size={40} color={ad.color} style={{ position: 'absolute', right: 5, top: 10, opacity: 0.9 }} />
                  <View style={styles.adContent}>
                    <Text style={[styles.adTitle, { fontSize: 15 }]} numberOfLines={2}>{ad.title}</Text>
                    <Text style={[styles.adDesc, { fontSize: 11, lineHeight: 14 }]} numberOfLines={3}>{ad.desc}</Text>
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 10, gap: 8 }}>
        {data.map((_, idx) => (
          <TouchableOpacity
            key={idx}
            onPress={() => {
              isInteracting.current = true;
              clearTimeout(interactionTimeout.current);
              setFocusIndex(idx);
              direction.current = 1;
              scrollRef.current?.scrollTo({ x: Math.min(idx, maxScrollIndex) * SNAP_INTERVAL, animated: true });
              setTimeout(() => { isInteracting.current = false; }, 800);
            }}
            style={{ width: focusIndex === idx ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: focusIndex === idx ? '#3b82f6' : '#cbd5e1' }}
          />
        ))}
      </View>
    </View>
  );
}

function SecondaryCarousel({ data = secondaryAds }) {
  const currentIndex = useRef(0);
  const scrollAnim = useRef(new Animated.Value(0)).current;
  const BANNER_W = Math.floor(width * 0.88);
  const ITEM_W = BANNER_W + 10;

  useEffect(() => {
    let isActive = true;
    const interval = setInterval(() => {
      if (!isActive) return;
      const next = (currentIndex.current + 1) % data.length;
      currentIndex.current = next;
      Animated.timing(scrollAnim, { toValue: -(next * ITEM_W), duration: 1200, useNativeDriver: true }).start();
    }, 5500);
    return () => { isActive = false; clearInterval(interval); };
  }, [data]);

  return (
    <View style={{ width: '100%', overflow: 'hidden' }}>
      <Animated.View style={{ flexDirection: 'row', width: data.length * ITEM_W, transform: [{ translateX: scrollAnim }] }}>
        {data.map((ad, idx) => (
          <TouchableOpacity key={ad.id} activeOpacity={0.8} style={[styles.secondaryAd, { width: BANNER_W, marginRight: idx === data.length - 1 ? 0 : 10 }]}>
            <View style={[styles.secondaryAdImg, { backgroundColor: '#334155', borderRadius: 8, justifyContent: 'center', paddingHorizontal: 10 }]}>
              <Text style={styles.secondaryAdTitle}>{ad.title}</Text>
            </View>
          </TouchableOpacity>
        ))}
      </Animated.View>
    </View>
  );
}

function SweepingArc() {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = () => {
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration: 1500, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]).start(result => { if (result.finished) loop(); });
    };
    loop();
  }, [anim]);

  const scale = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.5],
  });

  const opacity = anim.interpolate({
    inputRange: [0, 0.3, 1],
    outputRange: [0.5, 0.25, 0],
  });

  return (
    <View style={{ width: 60, height: 60, position: 'absolute', zIndex: 10 }} pointerEvents="none">
      <Animated.View style={{
        position: 'absolute', left: -6, top: -6,
        width: 72, height: 72, borderRadius: 36,
        borderWidth: 2.5, borderColor: '#064e3b',
        transform: [{ scale }], opacity,
      }} />
      <Animated.View style={{
        position: 'absolute', left: -3, top: -3,
        width: 66, height: 66, borderRadius: 33,
        borderWidth: 2, borderColor: '#065f46',
        transform: [{ scale }], opacity,
      }} />
    </View>
  );
}

function AnimatedFab({ onPress }) {
  const animValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let isActive = true;
    const cycle = () => {
      if (!isActive) return;
      Animated.sequence([
        Animated.delay(6000),
        Animated.timing(animValue, { toValue: 1, duration: 1000, useNativeDriver: true }),
        Animated.delay(2000),
        Animated.timing(animValue, { toValue: 0, duration: 1000, useNativeDriver: true })
      ]).start(result => { if (result.finished) cycle(); });
    };
    cycle();
    return () => { isActive = false; animValue.stopAnimation(); };
  }, [animValue]);

  const translateY = animValue.interpolate({ inputRange: [0, 1], outputRange: [0, -60] });

  return (
    <TouchableOpacity style={styles.scanFabWrapper} activeOpacity={0.8} onPress={onPress}>
      <View style={styles.scanFabInner}>
        <SweepingArc />
        <Animated.View style={{ alignItems: 'center', transform: [{ translateY }] }}>
          <View style={{ height: 60, justifyContent: 'center', alignItems: 'center' }}>
            <Ionicons name="qr-code" size={34} color="white" style={{ marginTop: -6 }} />
          </View>
          <View style={{ height: 60, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 2 }}>
            <Text style={{ color: 'white', fontWeight: '900', fontSize: 10, textAlign: 'center', lineHeight: 11 }}>Solicitar{'\n'}Pago</Text>
          </View>
        </Animated.View>
      </View>
    </TouchableOpacity>
  );
}

export default function DashboardScreen({ route, navigation }) {
  const { userProfile, updateProfile, usersDb, globalRequests, loading: globalLoading } = useGlobalContext();
  const [pendingCount, setPendingCount] = useState(0);
  const [pendingTutorCount, setPendingTutorCount] = useState(0);
  const [showNotificationModal, setShowNotificationModal] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [showCuitCompletion, setShowCuitCompletion] = useState(false);
  const [cuitPrefix, setCuitPrefix] = useState('');
  const [cuitCheckDigit, setCuitCheckDigit] = useState('');
  const drawerAnim = useRef(new Animated.Value(-width * 0.75)).current;

  const toggleDrawer = (open) => {
    setIsDrawerOpen(open);
    Animated.timing(drawerAnim, { toValue: open ? 0 : -width * 0.75, duration: 300, useNativeDriver: true }).start();
  };

  const handleLogout = async () => {
    try { await AsyncStorage.removeItem('@user_profile'); } catch (e) {}
    navigation.replace('Welcome');
  };

  const requirePremium = (navigateTo) => {
    if (userProfile?.membershipType === 'premium') {
      navigation.navigate(navigateTo);
    } else {
      Alert.alert(
        'Exclusivo Premium',
        'Esta función está disponible solo para usuarios Premium.',
        [
          { text: 'Ahora no', style: 'cancel' },
          { text: 'Ver Planes', onPress: () => navigation.navigate('PremiumInfo') },
        ]
      );
    }
  };

  const loadUserData = useCallback(async () => {
    try {
      let profile = userProfile;
      if (route?.params?.age) {
        profile = { age: route.params.age, birthDate: route.params.birthDate, phoneNumber: route.params.phoneNumber };
      }
      if (profile) {
        const storedUsers = await AsyncStorage.getItem('@users_db');
        const db = storedUsers ? JSON.parse(storedUsers) : {};
        const currentNorm = (profile.phoneNumber || "").replace(/\D/g, '').slice(-10);
        const dbKey = Object.keys(db).find(k => k.replace(/\D/g, '').slice(-10) === currentNorm);
        const fullProfile = dbKey ? db[dbKey] : null;
        if (fullProfile) profile = { ...profile, ...fullProfile };

        if (profile.birthDate) {
          const currentAge = calculateAge(profile.birthDate);
          if (currentAge !== null) profile.age = currentAge;
        }
        updateProfile(profile);

        if (profile.membershipType === 'minor' && profile.parentPhone) {
          const parentProfile = db[profile.parentPhone];
          if (!parentProfile || !parentProfile.associatedMinors?.includes(profile.phoneNumber)) {
            Alert.alert('Sesión Cerrada', 'Tu Tutor te ha desvinculado de su cuenta. Necesitas uno nuevo validado para usar la app.');
            await handleLogout();
            return;
          }
        }

        const pendingMinorsMap = new Map();
        const myCleanToken = (profile.phoneNumber || "").replace(/\D/g, '').slice(-10);
        Object.keys(db).forEach(key => {
          const u = db[key];
          const minorNorm = key.replace(/\D/g, '').slice(-10);
          if (u.pendingTutor && !u.parentPhone) {
            const targetNorm = (u.pendingTutor.phone || "").replace(/\D/g, '').slice(-10);
            if (targetNorm === myCleanToken && minorNorm !== myCleanToken) {
              const isAlreadyAssociated = (profile.associatedMinors || []).some(m => m.replace(/\D/g, '').slice(-10) === minorNorm);
              if (!isAlreadyAssociated) pendingMinorsMap.set(minorNorm, true);
            }
          }
        });
        setPendingTutorCount(pendingMinorsMap.size);

        if (fullProfile?.migrationNoticePending && fullProfile?.age >= 13) {
          if (!fullProfile.cuit) {
            Alert.alert('🎉 ¡Felicidades!', 'A partir de ahora eres usuario pleno, ya no requieres Tutor. Felicitaciones!\n\nCompletá tu CUIT/CUIL para acceder a todas las funciones.', [
              { text: 'Completar CUIT/CUIL', onPress: () => setShowCuitCompletion(true) }
            ]);
          } else {
            Alert.alert('🎉 ¡Felicidades!', 'A partir de ahora eres usuario pleno, ya no requieres Tutor. Felicitaciones!', [
              { text: 'Descubrir beneficios', onPress: () => updateProfile({ migrationNoticePending: false }) }
            ]);
          }
        }
      } else {
        navigation.replace('Register');
      }
    } catch (e) {
      navigation.replace('Register');
    }
  }, [route?.params]);

  useFocusEffect(useCallback(() => { loadUserData(); }, [loadUserData]));

  useEffect(() => {
    if (route.params?.openDrawer) {
      toggleDrawer(true);
      navigation.setParams({ openDrawer: undefined });
    }
  }, [route.params?.openDrawer]);

  useEffect(() => {
    if (!userProfile || userProfile.age === null || userProfile.age < 13) return;
    const myCleanToken = normalizePhone(userProfile.phoneNumber);
    const filtered = (globalRequests || []).filter(r => {
      const hasMatch = [r.targetPhone, r.payerPhone, r.toPhone].some(p => normalizePhone(p) === myCleanToken);
      const isPending = r.status === 'pending' || r.status === 'pendiente';
      return hasMatch && isPending;
    });
    setPendingCount(filtered.length);
    notificationService.setBadge(filtered.length);
  }, [userProfile?.age, userProfile?.phoneNumber, globalRequests]);

  if (!userProfile || userProfile.age === null) {
    return (
      <View style={[styles.container, { justifyContent: 'center' }]}>
        <ActivityIndicator size="large" color="#10b981" />
      </View>
    );
  }

  const canPay = userProfile.age >= 13 && userProfile.membershipType !== 'minor';

  return (
    <View style={{ flex: 1, backgroundColor: '#ffffff' }}>
      {isDrawerOpen && <Pressable style={styles.drawerOverlay} onPress={() => toggleDrawer(false)} />}

      <Animated.View style={[styles.drawer, { transform: [{ translateX: drawerAnim }] }]}>
        <SafeAreaView style={{ flex: 1 }}>
          <View style={styles.drawerHeader}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{userProfile.name?.charAt(0) || 'U'}</Text></View>
            <View>
              <Text style={styles.drawerUserName}>{userProfile.name || 'Usuario'}</Text>
              <Text style={styles.drawerUserAlias}>{userProfile.alias}</Text>
            </View>
          </View>
          <ScrollView style={styles.drawerMenu} showsVerticalScrollIndicator={false}>
            <TouchableOpacity style={styles.drawerItem} onPress={() => toggleDrawer(false)}>
              <Ionicons name="home-outline" size={22} color="#1e3a8a" style={styles.drawerItemIcon} />
              <Text style={styles.drawerItemText}>Inicio</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.drawerItem} onPress={() => { toggleDrawer(false); navigation.navigate('Profile', { fromDrawer: true }); }}>
              <Ionicons name="person-outline" size={22} color="#1e3a8a" style={styles.drawerItemIcon} />
              <Text style={styles.drawerItemText}>Mi Perfil Validado</Text>
            </TouchableOpacity>
            {canPay && (
              <>
                <TouchableOpacity style={styles.drawerItem} onPress={() => { toggleDrawer(false); navigation.navigate('HistoryReceived', { fromDrawer: true }); }}>
                  <Ionicons name="receipt-outline" size={22} color="#1e3a8a" style={styles.drawerItemIcon} />
                  <Text style={styles.drawerItemText}>Mis Pagos</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.drawerItem} onPress={() => { toggleDrawer(false); navigation.navigate('HistorySent', { mode: 'finalized', fromDrawer: true }); }}>
                  <Ionicons name="send-outline" size={22} color="#1e3a8a" style={styles.drawerItemIcon} />
                  <Text style={styles.drawerItemText}>Mis Pedidos</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.drawerItem} onPress={() => { toggleDrawer(false); navigation.navigate('Tutorship', { age: userProfile.age, phoneNumber: userProfile.phoneNumber, fromDrawer: true }); }}>
                  <Ionicons name="people-outline" size={22} color="#1e3a8a" style={styles.drawerItemIcon} />
                  <Text style={styles.drawerItemText}>Mis Tutorías</Text>
                  {pendingTutorCount > 0 && (
                    <View style={[styles.tutorBadge, { position: 'relative', left: 'auto', right: 'auto', top: 'auto', alignSelf: 'center', marginLeft: 10 }]}>
                      <Text style={styles.tutorBadgeText}>{pendingTutorCount}</Text>
                    </View>
                  )}
                </TouchableOpacity>
                <TouchableOpacity style={styles.drawerItem} onPress={() => { toggleDrawer(false); requirePremium('PaymentMethods'); }}>
                  <Ionicons name="card-outline" size={22} color="#1e3a8a" style={styles.drawerItemIcon} />
                  <Text style={styles.drawerItemText}>Mis Medios de Pago</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.drawerItem} onPress={() => { toggleDrawer(false); requirePremium('MyAccounts'); }}>
                  <Ionicons name="wallet-outline" size={22} color="#1e3a8a" style={styles.drawerItemIcon} />
                  <Text style={styles.drawerItemText}>Mis Cuentas</Text>
                </TouchableOpacity>
              </>
            )}
            <TouchableOpacity style={styles.drawerItem} onPress={() => { toggleDrawer(false); navigation.navigate('ChangePhone', { fromDrawer: true }); }}>
              <Ionicons name="call-outline" size={22} color="#1e3a8a" style={styles.drawerItemIcon} />
              <Text style={styles.drawerItemText}>Cambiar mi Número</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.drawerItem} onPress={() => { toggleDrawer(false); navigation.navigate('InviteFriend', { fromDrawer: true }); }}>
              <Ionicons name="gift-outline" size={22} color="#1e3a8a" style={styles.drawerItemIcon} />
              <Text style={styles.drawerItemText}>Invitar Amigos</Text>
            </TouchableOpacity>
            <View style={styles.drawerDivider} />
            <TouchableOpacity style={styles.drawerItem} onPress={() => { toggleDrawer(false); navigation.navigate('ChangePassword', { fromDrawer: true }); }}>
              <Ionicons name="lock-closed-outline" size={22} color="#1e3a8a" style={styles.drawerItemIcon} />
              <Text style={styles.drawerItemText}>Cambiar Contraseña</Text>
            </TouchableOpacity>
            <View style={styles.drawerDivider} />
            <TouchableOpacity style={styles.drawerItem} onPress={handleLogout}>
              <Ionicons name="log-out-outline" size={22} color="#ef4444" style={styles.drawerItemIcon} />
              <Text style={[styles.drawerItemText, { color: '#ef4444' }]}>Cerrar Sesión Segura</Text>
            </TouchableOpacity>
          </ScrollView>
          <View style={styles.drawerFooter}>
            <Text style={styles.versionText}>Versión 2.5.0-Security</Text>
          </View>
        </SafeAreaView>
      </Animated.View>

      <SafeAreaView style={styles.container}>
        <LinearGradient colors={['#4a6dad', '#1e3a8a']} style={styles.topHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TouchableOpacity onPress={() => toggleDrawer(true)} style={styles.menuBtn}>
              <Ionicons name="menu-outline" size={30} color="white" />
            </TouchableOpacity>
            <Text style={styles.headerGreeting}>Hola, {userProfile.name?.split(' ')[0] || userProfile.alias}</Text>
          </View>
          <TouchableOpacity style={styles.notificationBtn} onPress={() => setShowNotificationModal(true)}>
            <Ionicons name="notifications-outline" size={26} color="white" />
            {(userProfile?.notificationInbox?.filter(n => !n.read).length || 0) + pendingCount + pendingTutorCount > 0 && (
              <View style={styles.headerBadge}>
                <Text style={styles.headerBadgeText}>{(userProfile?.notificationInbox?.filter(n => !n.read).length || 0) + pendingCount + pendingTutorCount}</Text>
              </View>
            )}
          </TouchableOpacity>
    </LinearGradient>

        <ScrollView style={{ flex: 1, width: '100%', backgroundColor: 'transparent' }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
          <View style={{ position: 'relative' }}>
            <LinearGradient
              colors={['#f8fafc', '#cbd5e1', '#94a3b8']}
              locations={[0, 0.8, 1]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 200 }}
            />
            <View style={{ width: '88%', alignSelf: 'center', alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10, marginBottom: 16 }}>
              <Image source={require('../../assets/logo.png')} style={{ width: 40, height: 40, marginRight: 10 }} resizeMode="contain" />
              <Text style={[styles.title, { marginBottom: 0, marginTop: 0 }]}>Paid for Me</Text>
            </View>
            <Text style={[styles.subtitle, { marginBottom: 15 }]}>Sesión activa: {userProfile?.alias || userProfile?.phoneNumber}</Text>

            <View style={[styles.userBadgeMajor, userProfile.membershipType === 'premium' ? styles.premiumBg : styles.standardBg, { marginBottom: 10, marginTop: 2 }]}>
              <Ionicons name="person" size={12} color={userProfile.membershipType === 'premium' ? "#1e3a8a" : "white"} style={{ marginRight: 5 }} />
              <Text style={[styles.userBadgeTextMajor, { color: userProfile.membershipType === 'premium' ? '#1e3a8a' : 'white' }]}>
                {userProfile.membershipType === 'minor' ? 'MENOR' : userProfile.membershipType === 'premium' ? 'PREMIUM' : 'ESTÁNDAR'}
              </Text>
            </View>

            <View style={styles.buttonContainer}>
              <Text style={[styles.sectionTitle, { marginTop: 4, marginBottom: 10, textAlign: 'center' }]}>¿Qué deseas hacer hoy?</Text>

              <TouchableOpacity style={styles.pointsBar} onPress={() => navigation.navigate('PointsWallet')}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={styles.pointsLabel}>Mis puntos </Text>
                  <Text style={styles.pointsBranding}>Paid for Me</Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={styles.pointsScore}>{userProfile?.points || 0} pts </Text>
                  <Ionicons name="chevron-forward" size={16} color="white" style={{ opacity: 0.8 }} />
                </View>
              </TouchableOpacity>

              {!canPay ? (
                <>
                  <View style={{ marginTop: 15, marginBottom: 5, width: '100%' }}>
                    <Text style={[styles.sectionTitle, { textAlign: 'left', fontSize: 13, marginBottom: 6 }]}>Juegos Emocionantes</Text>
                    <View style={{ height: 1, backgroundColor: '#cbd5e1', marginBottom: 6, width: '100%' }} />
                    <SecondaryCarousel data={gamesAds} />
                    <View style={{ height: 1, backgroundColor: '#cbd5e1', marginTop: 6, width: '100%' }} />
                  </View>
                  <View style={[styles.row, { marginTop: 10 }]}>
                    <TouchableOpacity style={[styles.smallButton, styles.historyBtn, { flex: 0.31 }]} onPress={() => navigation.navigate('HistorySent', { mode: 'pending' })}>
                      <Ionicons name="time-outline" size={16} color="#1e293b" style={{ marginRight: 4 }} />
                      <Text style={styles.historyBtnText} numberOfLines={1}>Pendientes</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.smallButton, styles.historyBtn, { flex: 0.31 }]} onPress={() => navigation.navigate('HistorySent', { mode: 'all' })}>
                      <Ionicons name="send-outline" size={16} color="#1e293b" style={{ marginRight: 4 }} />
                      <Text style={styles.historyBtnText} numberOfLines={1}>Pedidos</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.smallButton, styles.historyBtn, { flex: 0.31, backgroundColor: '#f59e0b', borderColor: '#f59e0b' }]} onPress={() => navigation.navigate('SetupTrustedPayers', { age: userProfile.age, phoneNumber: userProfile.phoneNumber })}>
                      <Ionicons name="people-outline" size={16} color="white" style={{ marginRight: 4 }} />
                      <Text style={[styles.historyBtnText, { color: 'white' }]} numberOfLines={1}>Mi Tutor</Text>
                    </TouchableOpacity>
                  </View>
                </>
              ) : (
                <>
                  <View style={styles.actionGrid}>
                    <TouchableOpacity style={styles.actionGridItem} onPress={() => requirePremium('Parent')}>
                      <View style={styles.actionIconCircle}>
                        <LinearGradient colors={['#ffffff', '#f0f4ff']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.actionGloss} />
                        <Ionicons name="cash-outline" size={36} color="#1e3a8a" />
                        {pendingCount > 0 && (
                          <View style={styles.gridBadge}><Text style={styles.gridBadgeText}>{pendingCount}</Text></View>
                        )}
                      </View>
                      <Text style={styles.actionGridTitle}>Pagar{'\n'}Solicitudes</Text>
                      <Text style={styles.actionGridDesc}>Abonar tickets</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.actionGridItem} onPress={() => requirePremium('Transfer')}>
                      <View style={styles.actionIconCircle}>
                        <LinearGradient colors={['#ffffff', '#f0fdf4']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.actionGloss} />
                        <Ionicons name="card-outline" size={36} color="#0f766e" />
                      </View>
                      <Text style={styles.actionGridTitle}>Transferir{'\n'}con TC</Text>
                      <Text style={styles.actionGridDesc}>TC a CBU</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.actionGridItem} onPress={() => requirePremium('GenerateQR')}>
                      <View style={styles.actionIconCircle}>
                        <LinearGradient colors={['#ffffff', '#eff6ff']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.actionGloss} />
                        <Ionicons name="qr-code-outline" size={36} color="#1e40af" />
                      </View>
                      <Text style={styles.actionGridTitle}>Generar{'\n'}QR</Text>
                      <Text style={styles.actionGridDesc}>Cobro QR</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.actionGridItem} onPress={() => requirePremium('RequestTransfer')}>
                      <View style={styles.actionIconCircle}>
                        <LinearGradient colors={['#ffffff', '#fff7ed']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.actionGloss} />
                        <Ionicons name="arrow-back-outline" size={36} color="#92400e" style={{ transform: [{ rotate: '180deg' }] }} />
                      </View>
                      <Text style={styles.actionGridTitle}>Pedir{'\n'}Transferencia</Text>
                      <Text style={styles.actionGridDesc}>Solicitar dinero</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={{ marginTop: 15, width: '100%' }}>
                    <Text style={[styles.sectionTitle, { textAlign: 'left', fontSize: 13, marginBottom: 6 }]}>Beneficios Exclusivos</Text>
                    <View style={{ height: 1, backgroundColor: '#cbd5e1', marginBottom: 6, width: '100%' }} />
                    <SecondaryCarousel />
                    <View style={{ height: 1, backgroundColor: '#cbd5e1', marginTop: 6, width: '100%' }} />
                  </View>
                  <View style={styles.row}>
                    <TouchableOpacity style={[styles.smallButton, styles.historyBtn, { flex: 0.31 }]} onPress={() => navigation.navigate('HistoryReceived')}>
                      <Ionicons name="receipt-outline" size={16} color="#1e293b" style={{ marginRight: 4 }} />
                      <Text style={styles.historyBtnText} numberOfLines={1}>Pagos</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.smallButton, styles.historyBtn, { flex: 0.31 }]} onPress={() => navigation.navigate('HistorySent', { mode: 'all' })}>
                      <Ionicons name="send-outline" size={16} color="#1e293b" style={{ marginRight: 4 }} />
                      <Text style={styles.historyBtnText} numberOfLines={1}>Pedidos</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.smallButton, styles.historyBtn, { flex: 0.31, backgroundColor: '#f59e0b', borderColor: '#f59e0b' }]} onPress={() => navigation.navigate('Tutorship', { age: userProfile.age, phoneNumber: userProfile.phoneNumber })}>
                      <Ionicons name="people-outline" size={16} color="white" style={{ marginRight: 4 }} />
                      <Text style={[styles.historyBtnText, { color: 'white' }]} numberOfLines={1}>Tutorías</Text>
                      {pendingTutorCount > 0 && (
                        <View style={styles.tutorBadge}><Text style={styles.tutorBadgeText}>{pendingTutorCount}</Text></View>
                      )}
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>

            {canPay ? (
              <View style={{ marginTop: 15, width: '100%', paddingBottom: 60, alignItems: 'center' }}>
                <Text style={[styles.sectionTitle, { width: Math.floor(width * 0.88), textAlign: 'left', fontSize: 13, marginBottom: 6 }]}>Novedades y Promociones</Text>
                <AdCarousel data={carouselAds} />
              </View>
            ) : (
              <View style={{ marginTop: 15, width: '100%', paddingBottom: 60, alignItems: 'center' }}>
                <Text style={[styles.sectionTitle, { width: Math.floor(width * 0.88), textAlign: 'left', fontSize: 13, marginBottom: 6 }]}>Herramientas Educativas</Text>
                <AdCarousel data={educationAds} />
              </View>
            )}
          </View>
        </View>
        </ScrollView>

        {canPay && (
          <View style={styles.bottomNav}>
            <TouchableOpacity style={styles.navItem} onPress={() => navigation.navigate('Profile')}>
              <Ionicons name="person" size={24} color="#1e3a8a" />
              <Text style={styles.navText}>Cuenta</Text>
            </TouchableOpacity>
            {userProfile?.membershipType !== 'minor' && (
              <TouchableOpacity style={styles.navItem} onPress={() => navigation.navigate('PremiumInfo')}>
                <Ionicons name="pricetag-outline" size={24} color="#64748b" />
                <Text style={styles.navText}>Descuentos</Text>
              </TouchableOpacity>
            )}
            <View style={styles.scanPlaceholder}>
              <AnimatedFab onPress={() => navigation.navigate('Child')} />
            </View>
            <TouchableOpacity style={styles.navItem} onPress={() => navigation.navigate('PointsWallet')}>
              <Ionicons name="star-outline" size={24} color="#64748b" />
              <Text style={styles.navText}>Puntos</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.navItem} onPress={() => navigation.navigate('InviteFriend')}>
              <Ionicons name="gift-outline" size={24} color="#64748b" />
              <Text style={styles.navText}>Promos</Text>
            </TouchableOpacity>
          </View>
        )}

        {!canPay && userProfile?.age >= 10 && (
          <View style={styles.bottomNav}>
            <TouchableOpacity style={styles.navItem} onPress={() => navigation.navigate('Profile')}>
              <Ionicons name="person" size={24} color="#1e3a8a" />
              <Text style={styles.navText}>Cuenta</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.navItem} onPress={() => navigation.navigate('SetupTrustedPayers', { age: userProfile.age, phoneNumber: userProfile.phoneNumber })}>
              <Ionicons name="shield-checkmark-outline" size={24} color="#64748b" />
              <Text style={styles.navText}>Tutor</Text>
            </TouchableOpacity>
            <View style={styles.scanPlaceholder}>
              <AnimatedFab onPress={() => navigation.navigate('Child')} />
            </View>
            <TouchableOpacity style={styles.navItem} onPress={() => navigation.navigate('PointsWallet')}>
              <Ionicons name="star-outline" size={24} color="#64748b" />
              <Text style={styles.navText}>Puntos</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.navItem} onPress={() => navigation.navigate('InviteFriend')}>
              <Ionicons name="gift-outline" size={24} color="#64748b" />
              <Text style={styles.navText}>Promos</Text>
            </TouchableOpacity>
          </View>
        )}

        <Modal visible={showNotificationModal} transparent animationType="slide">
          <View style={styles.modalNotificationOverlay}>
            <View style={styles.notificationModalContent}>
              <View style={styles.notificationHeader}>
                <Text style={styles.notificationTitle}>Notificaciones</Text>
                <TouchableOpacity onPress={() => setShowNotificationModal(false)}>
                  <Ionicons name="close-circle" size={36} color="#64748b" />
                </TouchableOpacity>
              </View>
              <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
                {(userProfile?.notificationInbox || []).slice().reverse().map(item => (
                  <View key={item.id} style={[styles.notificationItem, !item.read && styles.notificationUnread]}>
                    <View style={styles.notificationIconCircle}>
                      <Ionicons name="information-circle-outline" size={24} color="#1e3a8a" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.notificationItemTitle}>{item.title}</Text>
                      <Text style={styles.notificationItemBody}>{item.body}</Text>
                      <Text style={styles.notificationItemDate}>{item.date}</Text>
                    </View>
                  </View>
                ))}
                {pendingTutorCount > 0 && (
                  <TouchableOpacity style={[styles.notificationItem, { backgroundColor: '#fef2f2' }]} onPress={() => { setShowNotificationModal(false); toggleDrawer(true); }}>
                    <View style={[styles.notificationIconCircle, { backgroundColor: '#fee2e2' }]}>
                      <Ionicons name="people-outline" size={24} color="#ef4444" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.notificationItemTitle, { color: '#b91c1c' }]}>Solicitud de Tutoría</Text>
                      <Text style={styles.notificationItemBody}>Tienes un menor esperando tu aprobación.</Text>
                    </View>
                  </TouchableOpacity>
                )}
                {pendingCount > 0 && (
                  <TouchableOpacity style={[styles.notificationItem, { backgroundColor: '#f0f9ff' }]} onPress={() => { setShowNotificationModal(false); navigation.navigate('HistorySent'); }}>
                    <View style={[styles.notificationIconCircle, { backgroundColor: '#e0f2fe' }]}>
                      <Ionicons name="card-outline" size={24} color="#0369a1" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.notificationItemTitle, { color: '#075985' }]}>
                        {canPay ? 'Solicitud de Pago' : 'Solicitudes Pendientes'}
                      </Text>
                      <Text style={styles.notificationItemBody}>
                        {canPay ? `Tienes ${pendingCount} pago(s) pendiente(s).` : `Tienes ${pendingCount} solicitud(es) pendiente(s).`}
                      </Text>
                    </View>
                  </TouchableOpacity>
                )}
                {!userProfile?.notificationInbox?.length && !pendingCount && !pendingTutorCount && (
                  <View style={{ alignItems: 'center', paddingVertical: 40 }}>
                    <Ionicons name="notifications-off-outline" size={60} color="#cbd5e1" />
                    <Text style={{ marginTop: 10, color: '#94a3b8' }}>No hay novedades</Text>
                  </View>
                )}
              </ScrollView>
              {userProfile?.notificationInbox?.some(n => !n.read) && (
                <TouchableOpacity style={styles.markReadBtn} onPress={() => {
                  const newInbox = (userProfile.notificationInbox || []).map(n => ({ ...n, read: true }));
                  updateProfile({ notificationInbox: newInbox });
                }}>
                  <Text style={styles.markReadBtnText}>Marcar todo como leído</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </Modal>

        <Modal visible={showCuitCompletion} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.cuitModalContent}>
              <Text style={styles.cuitModalTitle}>Completá tu CUIT/CUIL</Text>
              <Text style={styles.cuitModalSubtitle}>Completá los primeros 2 y el último dígito. El resto se completa con tu DNI.</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginVertical: 20 }}>
                <TextInput
                  style={styles.cuitInput}
                  value={cuitPrefix}
                  onChangeText={(t) => setCuitPrefix(t.replace(/[^0-9]/g, '').slice(0, 2))}
                  keyboardType="number-pad"
                  maxLength={2}
                  placeholder="XX"
                  placeholderTextColor="#94a3b8"
                />
                <Text style={styles.cuitSep}>-</Text>
                <Text style={styles.cuitDniBlock}>
                  {((userProfile?.dni || '') + '00000000').replace(/[^0-9]/g, '').slice(0, 8)}
                </Text>
                <Text style={styles.cuitSep}>-</Text>
                <TextInput
                  style={styles.cuitInput}
                  value={cuitCheckDigit}
                  onChangeText={(t) => {
                    const d = t.replace(/[^0-9]/g, '').slice(0, 1);
                    setCuitCheckDigit(d);
                  }}
                  onBlur={() => {
                    if (!cuitCheckDigit) {
                      const prefix = cuitPrefix.replace(/[^0-9]/g, '').slice(0, 2);
                      const dniClean = ((userProfile?.dni || '') + '00000000').replace(/[^0-9]/g, '').slice(0, 8);
                      if (prefix.length === 2 && dniClean.length === 8) {
                        const cd = computeCuitCheckDigit(prefix + dniClean);
                        if (cd !== null) setCuitCheckDigit(String(cd));
                      }
                    }
                  }}
                  keyboardType="number-pad"
                  maxLength={1}
                  placeholder="?"
                  placeholderTextColor="#94a3b8"
                />
              </View>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <TouchableOpacity style={styles.cuitSkipBtn} onPress={() => {
                  setShowCuitCompletion(false);
                  Alert.alert(
                    '¡Casi estamos! 🚀',
                    'Sabemos que tener el CUIT a mano no siempre es fácil. 😅 Sin ese dato no vas a poder:\n\n' +
                    '• Transferir con TC\n' +
                    '• Pedir transferencias\n' +
                    '• Generar QR de cobro\n\n' +
                    'Tranqui, cuando quieras lo completás desde tu Perfil. Mientras tanto, el resto de la app funciona al palo. 🙌',
                    [{ text: 'Entendido', style: 'default', onPress: () => { setCuitPrefix(''); setCuitCheckDigit(''); updateProfile({ migrationNoticePending: false }); } }]
                  );
                }}>
                  <Text style={styles.cuitSkipBtnText}>Omitir</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.cuitSaveBtn, { opacity: cuitPrefix.length === 2 && cuitCheckDigit.length === 1 ? 1 : 0.5 }]} onPress={async () => {
                  if (cuitPrefix.length !== 2 || cuitCheckDigit.length !== 1) return;
                  const dniClean = ((userProfile?.dni || '') + '00000000').replace(/[^0-9]/g, '').slice(0, 8);
                  const fullCuit = `${cuitPrefix}-${dniClean}-${cuitCheckDigit}`;
                  await updateProfile({ cuit: fullCuit, migrationNoticePending: false });
                  setShowCuitCompletion(false);
                  setCuitPrefix('');
                  setCuitCheckDigit('');
                }}>
                  <Text style={styles.cuitSaveBtnText}>Guardar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'transparent', alignItems: 'center' },
  topHeader: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 15, paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: 'rgba(30,58,138,0.15)', elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 3 },
  menuBtn: { padding: 5 },
  headerGreeting: { fontSize: 16, fontWeight: '700', color: 'white', marginLeft: 8 },
  notificationBtn: { padding: 5, position: 'relative' },
  headerBadge: { position: 'absolute', top: 2, right: 2, backgroundColor: '#1e3a8a', minWidth: 16, height: 16, borderRadius: 8, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 3 },
  headerBadgeText: { color: 'white', fontSize: 9, fontWeight: 'bold' },
  title: { fontSize: 32, fontWeight: '800', color: '#0f172a', marginBottom: 5, letterSpacing: -1, marginTop: 20 },
  subtitle: { fontSize: 13, color: '#64748b', marginBottom: 5, textTransform: 'uppercase', letterSpacing: 1 },
  sectionTitle: { fontSize: 16, color: '#334155', marginBottom: 12, textAlign: 'center', fontWeight: 'bold' },
  buttonContainer: { width: '100%', gap: 6 },
  button: { padding: 22, borderRadius: 12, elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 8 },
  btnContent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  payBtn: { backgroundColor: '#1e3a8a' },
  transferBtn: { backgroundColor: '#0f766e' },
  requestBtn: { backgroundColor: '#92400e' },
  qrGenBtn: { backgroundColor: '#1e40af' },
  buttonText: { color: 'white', fontSize: 20, fontWeight: 'bold' },
  subText: { color: 'rgba(255,255,255,0.7)', fontSize: 11, marginTop: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'stretch', marginTop: 5, height: 42 },
  smallButton: { flex: 0.48, height: '100%', paddingHorizontal: 15, borderRadius: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 4 },
  historyBtn: { backgroundColor: 'white', borderWidth: 1, borderColor: '#e2e8f0' },
  historyBtnText: { color: '#1e293b', fontWeight: '800', fontSize: 13 },
  actionGrid: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', marginBottom: 10 },
  actionGridItem: { alignItems: 'center', width: '23%' },
  actionIconCircle: { width: 58, height: 58, borderRadius: 18, justifyContent: 'center', alignItems: 'center', elevation: 6, shadowColor: '#1e3a8a', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.15, shadowRadius: 8, borderWidth: 1, borderColor: '#e2e8f0' },
  actionGloss: { ...StyleSheet.absoluteFillObject, borderRadius: 18 },
  actionGridTitle: { fontSize: 11, fontWeight: '700', color: '#1e293b', textAlign: 'center', marginTop: 7, lineHeight: 14, letterSpacing: 0.2 },
  actionGridDesc: { fontSize: 9, color: '#94a3b8', textAlign: 'center', marginTop: 2, letterSpacing: 0.3 },
  gridBadge: { position: 'absolute', top: -5, right: -5, backgroundColor: '#ef4444', borderRadius: 9, minWidth: 18, height: 18, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: 'white' },
  gridBadgeText: { color: 'white', fontSize: 9, fontWeight: '900' },
  pointsBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%', backgroundColor: '#7c2d12', paddingVertical: 8, paddingHorizontal: 15, borderRadius: 8, marginBottom: 5, elevation: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.5, shadowRadius: 8 },
  pointsLabel: { fontSize: 12, color: 'rgba(255,255,255,0.8)', fontWeight: '400' },
  pointsBranding: { fontSize: 12, color: 'white', fontWeight: '800' },
  pointsScore: { fontSize: 16, fontWeight: '900', color: 'white' },
  bottomNav: { position: 'absolute', bottom: 0, flexDirection: 'row', width: '100%', height: 75, backgroundColor: 'white', borderTopWidth: 1, borderTopColor: '#e2e8f0', justifyContent: 'space-around', alignItems: 'center', paddingBottom: 20, paddingHorizontal: 10 },
  navItem: { alignItems: 'center', width: 60 },
  navText: { fontSize: 10, color: '#64748b', marginTop: 4, fontWeight: '600' },
  scanPlaceholder: { width: 70, height: 70, marginTop: -10, alignItems: 'center', justifyContent: 'center' },
  scanFabWrapper: { width: 60, height: 60, borderRadius: 30, elevation: 8, shadowColor: '#0f766e', shadowOpacity: 0.4, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
  scanFabInner: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#0f766e', borderWidth: 2, borderColor: '#cbd5e1', overflow: 'hidden' },
  userBadgeMajor: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20, marginBottom: 25, borderWidth: 1.2 },
  standardBg: { backgroundColor: '#64748b' },
  premiumBg: { backgroundColor: '#f1f5f9', borderColor: '#94a3b8', borderWidth: 1.2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 3, elevation: 2 },
  userBadgeTextMajor: { fontSize: 10, fontWeight: '900', letterSpacing: 0.8, textTransform: 'uppercase' },
  secondaryAd: { height: 40, borderRadius: 8 },
  secondaryAdImg: { width: '100%', height: '100%' },
  secondaryAdTitle: { color: 'white', fontSize: 11, fontWeight: '900' },
  badge: { backgroundColor: '#3b82f6', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { color: 'white', fontSize: 12, fontWeight: 'bold' },
  adBanner: { height: 145, borderRadius: 8, elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 8 },
  adImageBg: { width: '100%', height: '100%', justifyContent: 'center' },
  adOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: 8, padding: 14, justifyContent: 'center' },
  adContent: { zIndex: 2, flex: 1, justifyContent: 'center', paddingRight: 0 },
  adTitle: { fontSize: 16, fontWeight: '900', color: 'white', marginBottom: 6, letterSpacing: -0.5, textShadowColor: 'rgba(0,0,0,0.5)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  adDesc: { fontSize: 13.5, color: 'rgba(255,255,255,0.9)', lineHeight: 18, fontWeight: '600', textShadowColor: 'rgba(0,0,0,0.3)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  modalNotificationOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  notificationModalContent: { backgroundColor: 'white', borderTopLeftRadius: 30, borderTopRightRadius: 30, height: 500, padding: 25 },
  notificationHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  notificationTitle: { fontSize: 22, fontWeight: '800', color: '#1e293b' },
  notificationItem: { flexDirection: 'row', padding: 15, borderRadius: 16, backgroundColor: '#f8fafc', marginBottom: 12, alignItems: 'center' },
  notificationUnread: { backgroundColor: '#e0f2fe', borderWidth: 1, borderColor: '#bae6fd' },
  notificationIconCircle: { width: 45, height: 45, borderRadius: 23, backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center', marginRight: 15 },
  notificationItemTitle: { fontSize: 16, fontWeight: '700', color: '#1e3a8a', marginBottom: 2 },
  notificationItemBody: { fontSize: 14, color: '#64748b', lineHeight: 18 },
  notificationItemDate: { fontSize: 12, color: '#94a3b8', marginTop: 5 },
  markReadBtn: { backgroundColor: '#1e3a8a', padding: 16, borderRadius: 16, alignItems: 'center', marginTop: 10 },
  markReadBtnText: { color: 'white', fontWeight: 'bold' },
  drawerOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 100 },
  drawer: { position: 'absolute', left: 0, top: 0, bottom: 0, width: width * 0.75, backgroundColor: 'white', zIndex: 101, elevation: 10, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 10 },
  drawerHeader: { padding: 25, backgroundColor: '#f8fafc', borderBottomWidth: 1, borderBottomColor: '#f1f5f9', flexDirection: 'row', alignItems: 'center', gap: 15 },
  avatar: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#1e3a8a', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: 'white', fontSize: 24, fontWeight: 'bold' },
  drawerUserName: { fontSize: 18, fontWeight: '800', color: '#1e293b' },
  drawerUserAlias: { fontSize: 13, color: '#64748b' },
  drawerMenu: { padding: 15, flex: 1 },
  drawerItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15, paddingHorizontal: 10, borderRadius: 12, marginBottom: 5 },
  drawerItemIcon: { fontSize: 20, marginRight: 15 },
  drawerItemText: { fontSize: 16, fontWeight: '600', color: '#334155' },
  drawerDivider: { height: 1, backgroundColor: '#f1f5f9', marginVertical: 10 },
  drawerFooter: { padding: 20, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  versionText: { fontSize: 12, color: '#94a3b8', textAlign: 'center' },
  tutorBadge: { position: 'absolute', top: -4, right: -2, backgroundColor: '#3b82f6', borderRadius: 10, minWidth: 18, height: 18, justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderColor: '#f8fafc', paddingHorizontal: 3 },
  tutorBadgeText: { color: 'white', fontSize: 9, fontWeight: '900' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 30 },
  cuitModalContent: { backgroundColor: 'white', borderRadius: 20, padding: 28, width: '100%', maxWidth: 360, alignItems: 'center' },
  cuitModalTitle: { fontSize: 20, fontWeight: '800', color: '#1e293b', textAlign: 'center' },
  cuitModalSubtitle: { fontSize: 13, color: '#64748b', textAlign: 'center', marginTop: 8, lineHeight: 18 },
  cuitInput: { fontSize: 20, fontWeight: '800', color: '#0f172a', width: 48, borderBottomWidth: 2.5, borderBottomColor: '#1e3a8a', textAlign: 'center', paddingVertical: 4 },
  cuitSep: { fontSize: 20, fontWeight: '800', color: '#94a3b8' },
  cuitDniBlock: { fontSize: 20, fontWeight: '700', color: '#64748b', letterSpacing: 2, fontFamily: 'monospace' },
  cuitSkipBtn: { flex: 1, backgroundColor: '#f1f5f9', paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  cuitSkipBtnText: { fontSize: 15, fontWeight: '700', color: '#64748b' },
  cuitSaveBtn: { flex: 1, backgroundColor: '#1e3a8a', paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  cuitSaveBtnText: { fontSize: 15, fontWeight: '700', color: 'white' },
});
