import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAgenda } from '../context/AgendaContext';
import { resolveAliasOrCbu } from '../services/recipientResolver';
import { validateCBU } from '../utils/cbuValidator';

export default function AddRecipientScreen({ navigation }) {
  const { addRecipient } = useAgenda();
  const [mode, setMode] = useState(null);
  const [input, setInput] = useState('');
  const [resolving, setResolving] = useState(false);
  const [result, setResult] = useState(null);

  const [manualCbu, setManualCbu] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualCuit, setManualCuit] = useState('');
  const [manualValidation, setManualValidation] = useState(null);
  const handleCbuChange = (text) => {
    setManualCbu(text);
    if (text.length === 22 && /^\d{22}$/.test(text)) {
      setManualValidation(validateCBU(text));
    } else {
      setManualValidation(null);
    }
  };

  const handleAutoResolve = async () => {
    if (!input.trim()) return;
    setResolving(true);
    const res = await resolveAliasOrCbu(input.trim());
    setResolving(false);
    if (res.success) {
      setResult(res.data);
    } else {
      Alert.alert('Error', res.error);
    }
  };

  const handleSaveAuto = async () => {
    if (!result) return;
    await addRecipient({
      identifier: result.identifier,
      type: result.type,
      alias: result.alias || '',
      name: result.name,
      cuit: result.cuit,
      bank: result.bank,
      entityName: result.entityName || result.bank,
      verified: result.source === 'auto',
      source: 'auto',
    });
    Alert.alert('Guardado', 'Destinatario agregado a tu agenda.', [{ text: 'OK', onPress: () => navigation.goBack() }]);
  };

  const handleSaveManual = async () => {
    const cleanCbu = manualCbu.trim();
    if (!cleanCbu || !manualName.trim()) {
      Alert.alert('Error', 'Completá CBU/CVU y nombre del titular.');
      return;
    }
    const validation = validateCBU(cleanCbu);
    if (!validation.valid) {
      Alert.alert('Error', validation.reason);
      return;
    }
    await addRecipient({
      identifier: cleanCbu,
      type: validation.type,
      alias: '',
      name: manualName.trim(),
      cuit: manualCuit.trim() || '',
      bank: validation.entityName,
      entityName: validation.entityName,
      verified: false,
      source: 'manual',
    });
    Alert.alert('Guardado', 'Destinatario agregado a tu agenda.', [{ text: 'OK', onPress: () => navigation.goBack() }]);
  };

  if (!mode) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color="#1e3a8a" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Agregar Destinatario</Text>
          <View style={styles.backBtn} />
        </View>
        <View style={styles.content}>
          <TouchableOpacity style={styles.modeCard} onPress={() => setMode('auto')}>
            <Ionicons name="search-outline" size={32} color="#1e3a8a" />
            <Text style={styles.modeTitle}>Automática (recomendada)</Text>
            <Text style={styles.modeDesc}>Buscá por CBU/CVU o alias. Datos verificados al instante.</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.modeCard} onPress={() => setMode('manual')}>
            <Ionicons name="create-outline" size={32} color="#0f766e" />
            <Text style={styles.modeTitle}>Manual (gratis)</Text>
            <Text style={styles.modeDesc}>Cargá vos los datos. La app valida estructura y dígitos.</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (mode === 'auto') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => { setMode(null); setResult(null); setInput(''); }} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color="#1e3a8a" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Búsqueda Automática</Text>
          <View style={styles.backBtn} />
        </View>
        <View style={styles.content}>
          {!result ? (
            <>
              <Text style={styles.label}>CBU, CVU o Alias</Text>
              <TextInput style={styles.input} value={input} onChangeText={setInput} placeholder="Ej: CBU, CVU o alias" autoCapitalize="none" />
              <Text style={styles.hint}>La consulta tiene un costo de $1,000. Se paga una vez por destinatario.</Text>
              <TouchableOpacity style={[styles.btn, resolving && styles.btnDisabled]} onPress={handleAutoResolve} disabled={resolving}>
                {resolving ? <ActivityIndicator color="white" /> : <Text style={styles.btnText}>Buscar</Text>}
              </TouchableOpacity>
            </>
          ) : (
            <>
              <View style={styles.resultCard}>
                <Text style={styles.resultLabel}>Titular</Text>
                <Text style={styles.resultValue}>{result.name}</Text>
                <Text style={styles.resultLabel}>CUIT</Text>
                <Text style={styles.resultValue}>{result.cuit}</Text>
                <Text style={styles.resultLabel}>Banco</Text>
                <Text style={styles.resultValue}>{result.bank}</Text>
                <Text style={styles.resultLabel}>Tipo</Text>
                <Text style={styles.resultValue}>{result.type.toUpperCase()}</Text>
              </View>
              <View style={styles.row}>
                <TouchableOpacity style={[styles.btn, styles.btnOutline]} onPress={() => { setResult(null); setInput(''); }}>
                  <Text style={styles.btnOutlineText}>Volver</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.btn} onPress={handleSaveAuto}>
                  <Text style={styles.btnText}>Agendar</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => setMode(null)} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#1e3a8a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Carga Manual</Text>
        <View style={styles.backBtn} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.label}>CBU / CVU (22 dígitos)</Text>
        <TextInput style={styles.input} value={manualCbu} onChangeText={handleCbuChange} keyboardType="number-pad" maxLength={22} placeholder="Ej: 0720230088000033961354" />
        {manualValidation && !manualValidation.valid && (
          <Text style={styles.errorText}>{manualValidation.reason}</Text>
        )}
        <Text style={styles.label}>Banco</Text>
        <View style={[styles.input, styles.bankField]}>
          <Text style={[styles.bankFieldText, !manualValidation?.valid && styles.bankFieldPlaceholder]}>
            {manualValidation?.valid ? `${manualValidation.entityName} (${manualValidation.type})` : 'Completá el CBU para identificar el banco'}
          </Text>
          {manualValidation?.valid && <Ionicons name="checkmark-circle" size={18} color="#16a34a" />}
        </View>
        <Text style={styles.label}>Nombre del Titular</Text>
        <TextInput style={styles.input} value={manualName} onChangeText={setManualName} placeholder="Nombre completo" />
        <Text style={styles.label}>CUIT / CUIL (opcional)</Text>
        <TextInput style={styles.input} value={manualCuit} onChangeText={setManualCuit} placeholder="XX-XXXXXXXX-X" />
        <Text style={styles.disclaimer}>Verificá el primer pago en tu billetera antes de confirmar.</Text>
        <TouchableOpacity style={[styles.btn, !manualCbu.trim() || !manualName.trim() ? styles.btnDisabled : {}]} onPress={handleSaveManual} disabled={!manualCbu.trim() || !manualName.trim()}>
          <Text style={styles.btnText}>Guardar</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 15, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#e2e8f0', backgroundColor: 'white' },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#1e3a8a' },
  content: { padding: 20, paddingBottom: 40 },
  modeCard: { backgroundColor: 'white', borderRadius: 16, padding: 20, marginBottom: 16, borderWidth: 1, borderColor: '#e2e8f0', alignItems: 'center' },
  modeTitle: { fontSize: 16, fontWeight: '800', color: '#1e293b', marginTop: 10, marginBottom: 6 },
  modeDesc: { fontSize: 13, color: '#64748b', textAlign: 'center', lineHeight: 18 },
  label: { fontSize: 13, fontWeight: '700', color: '#334155', marginBottom: 6, marginTop: 14 },
  input: { backgroundColor: '#f1f5f9', borderRadius: 12, padding: 14, fontSize: 15, borderWidth: 1, borderColor: '#e2e8f0' },
  hint: { fontSize: 11, color: '#94a3b8', marginTop: 8, lineHeight: 16 },
  btn: { backgroundColor: '#1e3a8a', paddingVertical: 16, borderRadius: 12, alignItems: 'center', marginTop: 20, flex: 1 },
  btnDisabled: { backgroundColor: '#94a3b8' },
  btnText: { color: 'white', fontWeight: '700', fontSize: 16 },
  btnOutline: { backgroundColor: 'white', borderWidth: 1, borderColor: '#1e3a8a', marginRight: 8 },
  btnOutlineText: { color: '#1e3a8a', fontWeight: '700', fontSize: 16 },
  row: { flexDirection: 'row', gap: 10, marginTop: 10 },
  resultCard: { backgroundColor: 'white', borderRadius: 16, padding: 20, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 16 },
  resultLabel: { fontSize: 12, fontWeight: '700', color: '#94a3b8', marginTop: 10, textTransform: 'uppercase', letterSpacing: 0.5 },
  resultValue: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginTop: 2 },
  bankField: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#f8fafc' },
  bankFieldText: { fontSize: 14, fontWeight: '600', color: '#0f172a' },
  bankFieldPlaceholder: { color: '#94a3b8', fontWeight: '400' },
  errorText: { fontSize: 12, color: '#ef4444', marginTop: 6, fontWeight: '600' },
  disclaimer: { fontSize: 12, color: '#94a3b8', textAlign: 'center', marginTop: 16, lineHeight: 18, fontStyle: 'italic' },
});
