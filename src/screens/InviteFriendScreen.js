import React, { useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  Animated, Share, Dimensions, Linking, Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useGlobalContext } from '../context/GlobalContext';

const { width } = Dimensions.get('window');

export default function InviteFriendScreen({ route, navigation }) {
  const { userProfile } = useGlobalContext();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(40)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 600, useNativeDriver: true }),
    ]).start();
  }, [fadeAnim, slideAnim]);

  const phone = (userProfile?.phoneNumber || '').replace(/\D/g, '');
  const deepLink = `https://paidforme.app/join?ref=${phone}`;

  const isMinor = userProfile?.membershipType === 'minor';

  const handleShare = async () => {
    try {
      await Share.share({
        message: `¡Unite a Paid for Me y empezá a disfrutar de pagos simples y seguros! Usá mi link de invitación: ${deepLink}`,
        url: deepLink,
      });
    } catch (e) {
    }
  };

  const rewardRows = [
    { label: 'Tus recompensas', minor: '50 Puntos', adult: '5 Comisiones gratis' },
    { label: 'Recompensa de tu amigo', minor: '25 Puntos', adult: '2 Comisiones gratis' },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => { if (route.params?.fromDrawer) { navigation.navigate('Dashboard', { openDrawer: true }); } else { navigation.goBack(); } }} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#1e3a8a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Invitar Amigos</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Animated.View style={[styles.heroCard, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
          <View style={styles.heroIconWrap}>
            <Ionicons name="gift" size={44} color="white" />
          </View>
          <Text style={styles.heroTitle}>¡Invita y Gana!</Text>
          <Text style={styles.heroDesc}>Cada amigo que se une con tu link te suma beneficios. ¡Sin límite de invitaciones!</Text>
        </Animated.View>

        <Animated.View style={[styles.rewardsCard, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
          <Text style={styles.rewardsTitle}>Recompensas</Text>
          <View style={styles.rewardsTable}>
            <View style={styles.rewardsRow}>
              <Text style={styles.rewardsLabel}></Text>
              <Text style={styles.rewardsColHeader}>Menor (10-12)</Text>
              <Text style={styles.rewardsColHeader}>Adulto (13+)</Text>
            </View>
            {rewardRows.map((row, idx) => (
              <View key={idx} style={[styles.rewardsRow, idx % 2 === 1 && styles.rewardsRowAlt]}>
                <Text style={styles.rewardsLabel}>{row.label}</Text>
                <Text style={styles.rewardsValue}>{row.minor}</Text>
                <Text style={styles.rewardsValue}>{row.adult}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.rewardsFooter}>Las recompensas se acreditan automáticamente al registrarse.</Text>
        </Animated.View>

        <Animated.View style={[styles.linkCard, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
          <Text style={styles.linkLabel}>Tu link de invitación</Text>
          <View style={styles.linkBox}>
            <Text style={styles.linkText} numberOfLines={1}>{deepLink}</Text>
            <TouchableOpacity onPress={() => {
              try { Linking.openURL(deepLink); } catch (e) {}
            }} style={styles.linkOpenBtn}>
              <Ionicons name="open-outline" size={18} color="#1e3a8a" />
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={styles.shareBtn} onPress={handleShare}>
            <Ionicons name="share-outline" size={22} color="white" style={{ marginRight: 8 }} />
            <Text style={styles.shareBtnText}>Compartir Invitación</Text>
          </TouchableOpacity>
        </Animated.View>

        <Animated.View style={[styles.infoCard, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
          <View style={styles.infoIconWrap}>
            <Ionicons name="information-circle-outline" size={24} color="#1e3a8a" />
          </View>
          <View style={styles.infoContent}>
            <Text style={styles.infoTitle}>Detección automática</Text>
            <Text style={styles.infoText}>Cuando tu amigo se registre, el sistema detectará automáticamente que vino por tu referencia y acreditará las recompensas correspondientes. No necesitas hacer nada más.</Text>
          </View>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#1e3a8a' },
  scrollContent: { padding: 20, paddingBottom: 40 },
  heroCard: { backgroundColor: '#1e3a8a', borderRadius: 20, padding: 28, alignItems: 'center', marginBottom: 16, elevation: 4, shadowColor: '#1e3a8a', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8 },
  heroIconWrap: { width: 72, height: 72, borderRadius: 36, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  heroTitle: { fontSize: 26, fontWeight: '900', color: 'white', marginBottom: 8, letterSpacing: -0.5 },
  heroDesc: { fontSize: 14, color: 'rgba(255,255,255,0.8)', textAlign: 'center', lineHeight: 20 },
  rewardsCard: { backgroundColor: 'white', borderRadius: 16, padding: 20, marginBottom: 16, borderWidth: 1, borderColor: '#e2e8f0' },
  rewardsTitle: { fontSize: 18, fontWeight: '800', color: '#1e293b', marginBottom: 14 },
  rewardsTable: { borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: '#e2e8f0' },
  rewardsRow: { flexDirection: 'row', paddingVertical: 12, paddingHorizontal: 12 },
  rewardsRowAlt: { backgroundColor: '#f8fafc' },
  rewardsLabel: { flex: 1.4, fontSize: 13, fontWeight: '600', color: '#475569' },
  rewardsColHeader: { flex: 1, fontSize: 12, fontWeight: '700', color: '#1e3a8a', textAlign: 'center' },
  rewardsValue: { flex: 1, fontSize: 13, fontWeight: '700', color: '#10b981', textAlign: 'center' },
  rewardsFooter: { fontSize: 11, color: '#94a3b8', marginTop: 10, textAlign: 'center', fontStyle: 'italic' },
  linkCard: { backgroundColor: 'white', borderRadius: 16, padding: 20, marginBottom: 16, borderWidth: 1, borderColor: '#e2e8f0' },
  linkLabel: { fontSize: 15, fontWeight: '700', color: '#1e293b', marginBottom: 10 },
  linkBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f1f5f9', borderRadius: 12, paddingLeft: 14, paddingRight: 4, paddingVertical: 4, marginBottom: 16, borderWidth: 1, borderColor: '#e2e8f0' },
  linkText: { flex: 1, fontSize: 13, color: '#334155', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  linkOpenBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#e0f2fe', justifyContent: 'center', alignItems: 'center' },
  shareBtn: { backgroundColor: '#1e3a8a', paddingVertical: 16, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', elevation: 3, shadowColor: '#1e3a8a', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.2, shadowRadius: 6 },
  shareBtnText: { color: 'white', fontSize: 16, fontWeight: '700' },
  infoCard: { backgroundColor: '#e0f2fe', borderRadius: 14, padding: 16, flexDirection: 'row', borderLeftWidth: 4, borderLeftColor: '#1e3a8a' },
  infoIconWrap: { marginRight: 12, marginTop: 2 },
  infoContent: { flex: 1 },
  infoTitle: { fontSize: 14, fontWeight: '700', color: '#1e3a8a', marginBottom: 4 },
  infoText: { fontSize: 12, color: '#334155', lineHeight: 18 },
  backBtn: { padding: 4 },
});
