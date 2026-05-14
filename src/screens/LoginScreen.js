import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useGlobalContext } from '../context/GlobalContext';

export default function LoginScreen({ navigation }) {
  const { usersDb, updateProfile } = useGlobalContext();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    const cleanPhone = phone.replace(/[^0-9]/g, '');
    if (cleanPhone.length < 6) {
      Alert.alert('Error', 'Ingresá un teléfono válido.');
      return;
    }
    if (!password) {
      Alert.alert('Error', 'Ingresá tu contraseña.');
      return;
    }
    setLoading(true);
    try {
      const userEntry = Object.values(usersDb).find(
        u => u.phoneNumber.replace(/[^0-9]/g, '').slice(-10) === cleanPhone.slice(-10)
      );
      if (!userEntry || userEntry.password !== password) {
        Alert.alert('Error', 'Teléfono o contraseña incorrectos.');
        setLoading(false);
        return;
      }
      await updateProfile(userEntry);
      navigation.reset({ index: 0, routes: [{ name: 'Dashboard' }] });
    } catch (e) {
      Alert.alert('Error', 'No se pudo verificar la identidad.');
    }
    setLoading(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.lockIcon}>
          <Ionicons name="lock-closed" size={36} color="#1e3a8a" />
        </View>
        <Text style={styles.title}>Reingresá a tu cuenta</Text>
        <Text style={styles.subtitle}>
          Por seguridad, después de un tiempo de inactividad necesitamos verificarte de nuevo.
        </Text>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Teléfono</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            placeholder="Ej: 1122334455"
            placeholderTextColor="#94a3b8"
            maxLength={15}
            autoFocus
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Contraseña</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="Tu contraseña"
            placeholderTextColor="#94a3b8"
          />
        </View>

        <TouchableOpacity
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleLogin}
          disabled={loading}
        >
          <Ionicons name="log-in" size={20} color="white" />
          <Text style={styles.buttonText}>{loading ? 'Verificando...' : 'Reingresar'}</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 },
  lockIcon: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: '#e0e7ff',
    justifyContent: 'center', alignItems: 'center', marginBottom: 16,
  },
  title: { fontSize: 22, fontWeight: '800', color: '#0f172a', textAlign: 'center' },
  subtitle: { fontSize: 14, color: '#64748b', textAlign: 'center', marginTop: 8, lineHeight: 20, marginBottom: 32 },
  inputGroup: { width: '100%', marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '700', color: '#334155', marginBottom: 6 },
  input: {
    backgroundColor: 'white', borderRadius: 12, padding: 14, fontSize: 16,
    borderWidth: 1, borderColor: '#e2e8f0', color: '#0f172a',
  },
  button: {
    flexDirection: 'row', backgroundColor: '#1e3a8a', paddingVertical: 14,
    borderRadius: 12, width: '100%', justifyContent: 'center', alignItems: 'center',
    gap: 8, marginTop: 8,
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: 'white', fontSize: 16, fontWeight: '700' },
});
