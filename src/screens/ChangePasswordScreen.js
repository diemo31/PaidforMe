import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useGlobalContext } from '../context/GlobalContext';

export default function ChangePasswordScreen({ route, navigation }) {
  const { changePassword } = useGlobalContext();
  const [current, setCurrent] = useState('');
  const [newPass, setNewPass] = useState('');
  const [repeatPass, setRepeatPass] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showRepeat, setShowRepeat] = useState(false);
  const [loading, setLoading] = useState(false);

  const hasUpper = /[A-Z]/.test(newPass);
  const hasNumber = /[0-9]/.test(newPass);
  const hasMinLength = newPass.length >= 6;
  const passwordsMatch = newPass === repeatPass && repeatPass.length > 0;
  const canSubmit = hasMinLength && hasUpper && hasNumber && passwordsMatch && current.length > 0;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setLoading(true);
    const result = await changePassword(current, newPass);
    setLoading(false);
    if (result.success) {
      Alert.alert('Contraseña Actualizada', 'Tu contraseña ha sido cambiada exitosamente.', [
        { text: 'OK', onPress: () => navigation.goBack() }
      ]);
    } else {
      Alert.alert('Error', result.msg);
    }
  };

  const RequirementRow = ({ ok, label }) => (
    <View style={styles.reqRow}>
      <Ionicons name={ok ? 'checkmark-circle' : 'ellipse-outline'} size={14} color={ok ? '#10b981' : '#94a3b8'} />
      <Text style={[styles.reqText, ok && styles.reqTextOk]}>{label}</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => { if (route.params?.fromDrawer) { navigation.navigate('Dashboard', { openDrawer: true }); } else { navigation.goBack(); } }} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#1e3a8a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Cambiar Contraseña</Text>
      </View>

      <View style={styles.form}>
        <Text style={styles.label}>Contraseña actual</Text>
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={current}
            onChangeText={setCurrent}
            secureTextEntry={!showCurrent}
            placeholder="Ingresa tu contraseña actual"
            placeholderTextColor="#94a3b8"
          />
          <TouchableOpacity onPress={() => setShowCurrent(!showCurrent)} style={styles.eyeBtn}>
            <Ionicons name={showCurrent ? 'eye-off-outline' : 'eye-outline'} size={22} color="#64748b" />
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>Nueva contraseña</Text>
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={newPass}
            onChangeText={setNewPass}
            secureTextEntry={!showNew}
            placeholder="Mín. 6 caracteres, 1 mayúscula, 1 número"
            placeholderTextColor="#94a3b8"
          />
          <TouchableOpacity onPress={() => setShowNew(!showNew)} style={styles.eyeBtn}>
            <Ionicons name={showNew ? 'eye-off-outline' : 'eye-outline'} size={22} color="#64748b" />
          </TouchableOpacity>
        </View>

        <View style={styles.requirements}>
          <RequirementRow ok={hasMinLength} label="Al menos 6 caracteres" />
          <RequirementRow ok={hasUpper} label="Al menos 1 mayúscula" />
          <RequirementRow ok={hasNumber} label="Al menos 1 número" />
        </View>

        <Text style={styles.label}>Repetir nueva contraseña</Text>
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={repeatPass}
            onChangeText={setRepeatPass}
            secureTextEntry={!showRepeat}
            placeholder="Repite la nueva contraseña"
            placeholderTextColor="#94a3b8"
          />
          <TouchableOpacity onPress={() => setShowRepeat(!showRepeat)} style={styles.eyeBtn}>
            <Ionicons name={showRepeat ? 'eye-off-outline' : 'eye-outline'} size={22} color="#64748b" />
          </TouchableOpacity>
        </View>
        {repeatPass.length > 0 && (
          <View style={styles.matchRow}>
            <Ionicons name={passwordsMatch ? 'checkmark-circle' : 'close-circle'} size={16} color={passwordsMatch ? '#10b981' : '#ef4444'} />
            <Text style={[styles.matchText, { color: passwordsMatch ? '#10b981' : '#ef4444' }]}>
              {passwordsMatch ? 'Coinciden' : 'No coinciden'}
            </Text>
          </View>
        )}

        <TouchableOpacity
          style={[styles.submitBtn, !canSubmit && styles.submitBtnDisabled]}
          onPress={handleSubmit}
          disabled={!canSubmit || loading}
        >
          {loading ? (
            <ActivityIndicator size="small" color="white" />
          ) : (
            <Text style={styles.submitBtnText}>Cambiar Contraseña</Text>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: 'white', borderBottomWidth: 1, borderBottomColor: '#e2e8f0' },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#1e3a8a', marginLeft: 12 },
  form: { padding: 20 },
  label: { fontSize: 14, fontWeight: '600', color: '#334155', marginBottom: 6, marginTop: 16 },
  inputRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  input: { flex: 1, padding: 14, fontSize: 15, color: '#1e293b' },
  eyeBtn: { padding: 12 },
  requirements: { marginTop: 8, gap: 4 },
  reqRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  reqText: { fontSize: 12, color: '#94a3b8' },
  reqTextOk: { color: '#10b981' },
  matchRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6, gap: 4 },
  matchText: { fontSize: 13, fontWeight: '600' },
  submitBtn: { backgroundColor: '#1e3a8a', paddingVertical: 16, borderRadius: 14, alignItems: 'center', marginTop: 24 },
  submitBtnDisabled: { opacity: 0.5 },
  submitBtnText: { color: 'white', fontSize: 16, fontWeight: '700' },
});
