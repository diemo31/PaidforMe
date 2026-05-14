import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useGlobalContext } from '../context/GlobalContext';
import { exchangeRateService } from '../services/exchangeRateService';

const MONTHLY_USD = 1;
const PLAN_MONTHS = 6;
const TOTAL_USD = MONTHLY_USD * PLAN_MONTHS;

export default function PremiumInfoScreen({ route, navigation }) {
  const { userProfile, updateProfile } = useGlobalContext();
  const [exchangeRate, setExchangeRate] = useState(null);
  const [loadingRate, setLoadingRate] = useState(true);
  const [subscribing, setSubscribing] = useState(false);

  useEffect(() => {
    const fetchRate = async () => {
      setLoadingRate(true);
      const rate = await exchangeRateService.getDolarBlue();
      setExchangeRate(rate);
      setLoadingRate(false);
    };
    fetchRate();
  }, []);

  const isPremium = userProfile?.membershipType === 'premium';

  const handleSubscribe = async () => {
    if (userProfile?.membershipType === 'minor') {
      Alert.alert('No disponible para menores', 'La suscripción Premium solo está disponible para mayores de 13 años.');
      return;
    }
    if (isPremium) {
      Alert.alert('Ya eres Premium', 'Ya disfrutas de los beneficios Premium.');
      return;
    }
    setSubscribing(true);
    await updateProfile({ membershipType: 'premium' });
    setSubscribing(false);
    Alert.alert('¡Bienvenido Premium!', 'Tu membresía ha sido activada. Ahora pagás 2.5% de comisión.');
  };

  const monthlyArs = exchangeRate ? Math.round(MONTHLY_USD * exchangeRate.venta) : null;
  const totalArs = exchangeRate ? Math.round(TOTAL_USD * exchangeRate.venta) : null;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#1e3a8a" />
        </TouchableOpacity>

        <View style={styles.header}>
          <Ionicons name="star" size={48} color="#f59e0b" />
          <Text style={styles.title}>Premium</Text>
          <Text style={styles.subtitle}>Beneficios exclusivos para vos</Text>
        </View>

        <View style={styles.benefitCard}>
          <View style={styles.benefitRow}>
            <Ionicons name="cash-outline" size={28} color="#10b981" />
            <View style={styles.benefitTextContainer}>
              <Text style={styles.benefitTitle}>50% de descuento en comisiones</Text>
              <Text style={styles.benefitDesc}>
                Pasás de pagar 5% a solo 2.5% por cada transacción.
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.pricingCard}>
          <Text style={styles.pricingTitle}>Plan Premium</Text>
          <View style={styles.priceRow}>
            <Text style={styles.priceCurrency}>USD</Text>
            <Text style={styles.priceAmount}>{MONTHLY_USD}</Text>
            <Text style={styles.pricePeriod}>/mes</Text>
          </View>
          {loadingRate ? (
            <ActivityIndicator size="small" color="#1e3a8a" style={{ marginVertical: 8 }} />
          ) : exchangeRate ? (
            <Text style={styles.priceArs}>
              ≈ ${monthlyArs} ARS/mes · Plan {PLAN_MONTHS} meses: ${totalArs} ARS
            </Text>
          ) : (
            <Text style={styles.priceArs}>Cotización no disponible</Text>
          )}
          <TouchableOpacity
            style={[styles.subscribeBtn, isPremium && styles.subscribedBtn]}
            onPress={handleSubscribe}
            disabled={subscribing}
          >
            {subscribing ? (
              <ActivityIndicator size="small" color="white" />
            ) : (
              <Text style={styles.subscribeBtnText}>
                {isPremium ? 'Ya sos Premium' : 'Suscribirme ahora'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.featuresList}>
          <View style={styles.featureItem}>
            <Ionicons name="checkmark-circle" size={22} color="#10b981" />
            <Text style={styles.featureText}>Comisión reducida al 2.5%</Text>
          </View>
          <View style={styles.featureItem}>
            <Ionicons name="checkmark-circle" size={22} color="#10b981" />
            <Text style={styles.featureText}>Sin límite de transacciones</Text>
          </View>
          <View style={styles.featureItem}>
            <Ionicons name="checkmark-circle" size={22} color="#10b981" />
            <Text style={styles.featureText}>Soporte prioritario</Text>
          </View>
          <View style={styles.featureItem}>
            <Ionicons name="checkmark-circle" size={22} color="#10b981" />
            <Text style={styles.featureText}>Acceso anticipado a promos</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  scrollContent: { padding: 24, paddingBottom: 40 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'white', alignItems: 'center', justifyContent: 'center', elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 3, marginBottom: 16 },
  header: { alignItems: 'center', marginBottom: 24 },
  title: { fontSize: 32, fontWeight: '800', color: '#1e3a8a', marginTop: 8 },
  subtitle: { fontSize: 14, color: '#64748b', marginTop: 4 },
  benefitCard: { backgroundColor: 'white', borderRadius: 16, padding: 20, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, marginBottom: 20 },
  benefitRow: { flexDirection: 'row', alignItems: 'center' },
  benefitTextContainer: { flex: 1, marginLeft: 16 },
  benefitTitle: { fontSize: 16, fontWeight: '700', color: '#1e293b' },
  benefitDesc: { fontSize: 13, color: '#64748b', marginTop: 4, lineHeight: 18 },
  pricingCard: { backgroundColor: 'white', borderRadius: 16, padding: 24, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, marginBottom: 20, alignItems: 'center' },
  pricingTitle: { fontSize: 18, fontWeight: '700', color: '#1e293b', marginBottom: 12 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline' },
  priceCurrency: { fontSize: 16, fontWeight: '600', color: '#64748b', marginRight: 4 },
  priceAmount: { fontSize: 48, fontWeight: '900', color: '#1e3a8a' },
  pricePeriod: { fontSize: 16, fontWeight: '600', color: '#64748b', marginLeft: 4 },
  priceArs: { fontSize: 13, color: '#64748b', marginTop: 8, marginBottom: 16, textAlign: 'center' },
  subscribeBtn: { backgroundColor: '#1e3a8a', paddingVertical: 16, paddingHorizontal: 40, borderRadius: 12, width: '100%', alignItems: 'center' },
  subscribedBtn: { backgroundColor: '#10b981' },
  subscribeBtnText: { color: 'white', fontSize: 16, fontWeight: '700' },
  featuresList: { gap: 12 },
  featureItem: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  featureText: { fontSize: 15, color: '#334155' },
});
