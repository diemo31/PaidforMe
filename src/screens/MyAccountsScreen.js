import React, { useState, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, TextInput,
  Alert, Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useMyAccounts } from '../context/MyAccountsContext';
import { useGlobalContext } from '../context/GlobalContext';
import { validateCBU, detectType, identifyEntity } from '../utils/cbuValidator';
import { formatCuitInput, computeCuitCheckDigit } from '../utils/cuitValidator';

const { width } = Dimensions.get('window');

export default function MyAccountsScreen({ route, navigation }) {
  const { accounts, addAccount, updateAccount, removeAccount } = useMyAccounts();
  const { userProfile } = useGlobalContext();
  const [mode, setMode] = useState('list');
  const [editId, setEditId] = useState(null);
  const [cbu, setCbu] = useState('');
  const [alias, setAlias] = useState('');
  const [cuitPrefix, setCuitPrefix] = useState('');
  const [cuitCheckDigit, setCuitCheckDigit] = useState('');

  const computedCheckDigit = useMemo(() => {
    const dniClean = (userProfile?.dni || '').replace(/[^0-9]/g, '');
    const prefix = cuitPrefix.replace(/[^0-9]/g, '').slice(0, 2);
    if (prefix.length < 2 || dniClean.length < 8) return null;
    const digits10 = prefix + dniClean.slice(0, 8);
    if (digits10.length !== 10) return null;
    return computeCuitCheckDigit(digits10);
  }, [cuitPrefix, userProfile?.dni]);

  const fullCuit = useMemo(() => {
    const dniClean = (userProfile?.dni || '').replace(/[^0-9]/g, '');
    const prefix = cuitPrefix.replace(/[^0-9]/g, '').slice(0, 2);
    const cd = cuitCheckDigit.replace(/[^0-9]/g, '').slice(0, 1);
    if (prefix.length < 2 || dniClean.length < 8 || !cd) return '';
    const dniPart = dniClean.slice(0, 8);
    return `${prefix}-${dniPart}-${cd}`;
  }, [cuitPrefix, cuitCheckDigit, userProfile?.dni]);

  const resetForm = () => {
    setCbu(''); setAlias(''); setCuitPrefix(''); setCuitCheckDigit('');
    setEditId(null); setMode('list');
  };

  const handleSave = () => {
    if (!cbu.trim()) {
      Alert.alert('Error', 'El CBU/CVU es obligatorio.');
      return;
    }
    const clean = cbu.trim();
    const type = detectType(clean);
    if (type === 'unknown') {
      Alert.alert('Error', 'Formato inválido. Ingresá un CBU o CVU de 22 dígitos.');
      return;
    }
    const validation = validateCBU(clean);
    if (!validation.valid) {
      Alert.alert('Error', validation.reason);
      return;
    }
    const entry = {
      cbu: clean,
      type: validation.type,
      bankName: validation.entityName,
      alias: alias.trim() || '',
      titular: userProfile?.name || '',
      dni: userProfile?.dni || '',
      cuit: userProfile?.cuit || '',
    };
    if (editId) {
      updateAccount(editId, entry);
    } else {
      addAccount(entry);
    }
    resetForm();
  };

  const confirmDelete = (id, bankName) => {
    Alert.alert(
      'Eliminar cuenta',
      `¿Eliminar ${bankName}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Eliminar', style: 'destructive', onPress: () => removeAccount(id) },
      ]
    );
  };

  const startEdit = (acc) => {
    setEditId(acc.id);
    setCbu(acc.cbu);
    setAlias(acc.alias || '');
    const existingCuit = (acc.cuit || '').replace(/[^0-9]/g, '');
    setCuitPrefix(existingCuit.slice(0, 2));
    setCuitCheckDigit(existingCuit.slice(-1));
    setMode('form');
  };

  if (mode === 'form') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={resetForm} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color="#1e3a8a" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{editId ? 'Editar Cuenta' : 'Nueva Cuenta'}</Text>
          <View style={styles.backBtn} />
        </View>
        <ScrollView contentContainerStyle={styles.formContent} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.formLabel}>CBU / CVU (22 dígitos)</Text>
            <TextInput
              style={styles.input}
              value={cbu}
              onChangeText={(t) => {
                setCbu(t);
                if (t.trim().length === 22) {
                  const v = validateCBU(t.trim());
                  if (v.valid) {
                    setName(v.entityName);
                  }
                }
              }}
              keyboardType="number-pad"
              placeholder="Ej: 0720230088000033961354"
              placeholderTextColor="#94a3b8"
              maxLength={22}
            />
            {cbu.trim().length === 22 && (() => {
              const v = validateCBU(cbu.trim());
              if (v.valid) {
                return (
                  <View style={styles.validationBadge}>
                    <Ionicons name="checkmark-circle" size={14} color="#10b981" />
                    <Text style={styles.validationText}>{v.entityName} ({v.type})</Text>
                  </View>
                );
              }
              return (
                <View style={[styles.validationBadge, { backgroundColor: '#fef2f2' }]}>
                  <Ionicons name="alert-circle" size={14} color="#ef4444" />
                  <Text style={[styles.validationText, { color: '#dc2626' }]}>{v.reason}</Text>
                </View>
              );
            })()}
          </View>
          <View style={styles.card}>
            <Text style={styles.formLabel}>Alias de la cuenta (opcional)</Text>
            <TextInput
              style={styles.input}
              value={alias}
              onChangeText={setAlias}
              placeholder="Ej: perro.mesa.luna"
              placeholderTextColor="#94a3b8"
              autoCapitalize="none"
            />
          </View>
          <View style={styles.card}>
            <Text style={styles.formLabel}>Titular (de tu perfil)</Text>
            <Text style={styles.lockedValue}>{userProfile?.name || '—'}</Text>
          </View>
          <View style={styles.row}>
            <View style={[styles.card, { flex: 1, marginRight: 6 }]}>
              <Text style={styles.formLabel}>DNI (de tu perfil)</Text>
              <Text style={styles.lockedValue}>{userProfile?.dni || '—'}</Text>
            </View>
            <View style={[styles.card, { flex: 1, marginLeft: 6 }]}>
              <Text style={styles.formLabel}>CUIT/CUIL</Text>
              {userProfile?.cuit ? (
                <Text style={styles.lockedValue}>{userProfile.cuit}</Text>
              ) : (
                <Text style={styles.cuitMissing}>Dato faltante — Completá tu CUIT en el perfil</Text>
              )}
            </View>
          </View>
          <Text style={styles.disclaimer}>
            Al guardar esta cuenta, confirmás que los datos ingresados son correctos.
            Paid for Me no se responsabiliza por errores en la carga de datos bancarios.
          </Text>
          <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
            <Ionicons name="save-outline" size={20} color="white" />
            <Text style={styles.saveBtnText}>{editId ? 'Actualizar' : 'Guardar Cuenta'}</Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => { if (route.params?.fromDrawer) { navigation.navigate('Dashboard', { openDrawer: true }); } else { navigation.goBack(); } }} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#1e3a8a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Mis Cuentas</Text>
        <TouchableOpacity onPress={() => { resetForm(); setMode('form'); }} style={styles.backBtn}>
          <Ionicons name="add-circle" size={26} color="#1e3a8a" />
        </TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={styles.listContent}>
        {accounts.length === 0 && (
          <View style={styles.empty}>
            <Ionicons name="wallet-outline" size={60} color="#cbd5e1" />
            <Text style={styles.emptyText}>No tenés cuentas registradas</Text>
            <TouchableOpacity
              style={styles.emptyBtn}
              onPress={() => { resetForm(); setMode('form'); }}
            >
              <Text style={styles.emptyBtnText}>Agregar Cuenta</Text>
            </TouchableOpacity>
          </View>
        )}
        {accounts.map(acc => (
          <TouchableOpacity key={acc.id} style={styles.accountCard} onPress={() => startEdit(acc)}>
            <View style={styles.accountIcon}>
              <Ionicons
                name={acc.type === 'CVU' ? 'phone-portrait-outline' : 'business-outline'}
                size={22}
                color="#1e3a8a"
              />
            </View>
            <View style={styles.accountInfo}>
              <Text style={styles.accountBank}>{acc.bankName}</Text>
              {acc.titular ? <Text style={styles.accountTitular}>{acc.titular}</Text> : null}
              <Text style={styles.accountCbu}>{acc.cbu}</Text>
              {acc.alias ? <Text style={styles.accountAlias}>@{acc.alias}</Text> : null}
            </View>
            <TouchableOpacity onPress={() => confirmDelete(acc.id, acc.bankName)} style={styles.deleteBtn}>
              <Ionicons name="trash-outline" size={18} color="#ef4444" />
            </TouchableOpacity>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: 'white',
    borderBottomWidth: 1, borderBottomColor: '#e2e8f0',
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#1e3a8a' },
  formContent: { padding: 20, paddingBottom: 40 },
  card: {
    backgroundColor: 'white', borderRadius: 12, padding: 14, marginBottom: 12,
    borderWidth: 1, borderColor: '#e2e8f0',
  },
  formLabel: { fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 6 },
  input: {
    fontSize: 15, fontWeight: '600', color: '#0f172a',
    borderBottomWidth: 1.5, borderBottomColor: '#1e3a8a', paddingVertical: 4,
  },
  lockedValue: { fontSize: 15, fontWeight: '700', color: '#64748b', paddingVertical: 6 },
  cuitComplete: { fontSize: 18, fontWeight: '800', color: '#059669', marginBottom: 6 },
  cuitHint: { fontSize: 12, color: '#94a3b8', marginBottom: 6 },
  cuitMissing: { fontSize: 13, fontWeight: '700', color: '#ef4444', paddingVertical: 6 },
  cuitRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cuitInput: {
    fontSize: 18, fontWeight: '800', color: '#0f172a', width: 42,
    borderBottomWidth: 2, borderBottomColor: '#1e3a8a', textAlign: 'center', paddingVertical: 2,
  },
  cuitSeparator: { fontSize: 18, fontWeight: '800', color: '#94a3b8' },
  cuitDniBlock: {
    fontSize: 18, fontWeight: '700', color: '#64748b', letterSpacing: 1,
    fontFamily: 'monospace',
  },
  cuitCheckDigit: {
    fontSize: 18, fontWeight: '800', color: '#059669', fontFamily: 'monospace',
  },
  row: { flexDirection: 'row' },
  validationBadge: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#f0fdf4',
    borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4, marginTop: 8, gap: 4,
  },
  validationText: { fontSize: 12, fontWeight: '600', color: '#16a34a' },
  disclaimer: {
    fontSize: 11, color: '#94a3b8', textAlign: 'center', lineHeight: 16, marginVertical: 12,
  },
  saveBtn: {
    flexDirection: 'row', backgroundColor: '#1e3a8a', paddingVertical: 14,
    borderRadius: 12, justifyContent: 'center', alignItems: 'center', gap: 8,
  },
  saveBtnText: { color: 'white', fontSize: 16, fontWeight: '700' },
  listContent: { padding: 16, paddingBottom: 40 },
  empty: { alignItems: 'center', paddingVertical: 60 },
  emptyText: { fontSize: 15, color: '#94a3b8', marginTop: 12, marginBottom: 20 },
  emptyBtn: { backgroundColor: '#1e3a8a', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10 },
  emptyBtnText: { color: 'white', fontWeight: '700' },
  accountCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: 'white', borderRadius: 12,
    padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#e2e8f0',
  },
  accountIcon: {
    width: 42, height: 42, borderRadius: 21, backgroundColor: '#e0e7ff',
    justifyContent: 'center', alignItems: 'center', marginRight: 12,
  },
  accountInfo: { flex: 1 },
  accountBank: { fontSize: 15, fontWeight: '800', color: '#0f172a' },
  accountTitular: { fontSize: 12, color: '#475569', marginTop: 1 },
  accountCbu: { fontSize: 11, color: '#94a3b8', marginTop: 2, fontFamily: 'monospace' },
  accountAlias: { fontSize: 11, color: '#64748b', marginTop: 1 },
  deleteBtn: { padding: 8 },
});
