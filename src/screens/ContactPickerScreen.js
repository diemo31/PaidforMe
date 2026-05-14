import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, FlatList,
  ActivityIndicator, Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Contacts from 'expo-contacts';

export default function ContactPickerScreen({ route, navigation }) {
  const onSelect = route?.params?.onSelect;

  const [permissionGranted, setPermissionGranted] = useState(null);
  const [contacts, setContacts] = useState([]);
  const [filteredContacts, setFilteredContacts] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    requestPermissionAndLoad();
  }, []);

  const requestPermissionAndLoad = async () => {
    setLoading(true);
    try {
      const { status } = await Contacts.requestPermissionsAsync();
      if (status === 'granted') {
        setPermissionGranted(true);
        const { data } = await Contacts.getContactsAsync({
          fields: [Contacts.Fields.Name, Contacts.Fields.PhoneNumbers],
        });
        const withPhones = data
          .filter(c => c.name && c.phoneNumbers && c.phoneNumbers.length > 0)
          .map(c => ({
            id: c.id,
            name: c.name,
            phone: c.phoneNumbers[0].number.replace(/\D/g, ''),
            rawPhone: c.phoneNumbers[0].number,
          }))
          .filter(c => c.phone.length >= 6);
        const unique = withPhones.filter(
          (c, i, arr) => arr.findIndex(x => x.phone === c.phone) === i
        );
        unique.sort((a, b) => a.name.localeCompare(b.name));
        setContacts(unique);
        setFilteredContacts(unique);
      } else {
        setPermissionGranted(false);
      }
    } catch (e) {
      setPermissionGranted(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!search.trim()) {
      setFilteredContacts(contacts);
      return;
    }
    const q = search.toLowerCase();
    const filtered = contacts.filter(c =>
      c.name.toLowerCase().includes(q) || c.phone.includes(q)
    );
    setFilteredContacts(filtered);
  }, [search, contacts]);

  const handleSelect = (contact) => {
    if (onSelect) {
      onSelect(contact);
    }
    navigation.goBack();
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#1e3a8a" />
          <Text style={styles.loadingText}>Cargando contactos...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (permissionGranted === false) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerContainer}>
          <Ionicons name="people-outline" size={64} color="#ef4444" />
          <Text style={styles.permissionTitle}>Permiso Denegado</Text>
          <Text style={styles.permissionText}>
            Necesitamos acceso a tus contactos para seleccionar un pagador de confianza.
            {'\n\n'}
            Ve a Configuración &gt; Privacidad &gt; Contactos y activa el permiso para esta app.
          </Text>
          <TouchableOpacity style={styles.retryButton} onPress={requestPermissionAndLoad}>
            <Ionicons name="refresh" size={20} color="white" />
            <Text style={styles.retryButtonText}>Reintentar</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <Text style={styles.backButtonText}>Volver</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBack}>
          <Ionicons name="arrow-back" size={24} color="#1e3a8a" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Seleccionar Contacto</Text>
        <View style={styles.headerBack} />
      </View>
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#94a3b8" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar por nombre o teléfono..."
          placeholderTextColor="#94a3b8"
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={20} color="#94a3b8" />
          </TouchableOpacity>
        )}
      </View>
      {filteredContacts.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="search-outline" size={64} color="#cbd5e1" />
          <Text style={styles.emptyText}>
            {search ? 'No se encontraron contactos' : 'No hay contactos disponibles'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredContacts}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.contactItem} onPress={() => handleSelect(item)}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{item.name[0].toUpperCase()}</Text>
              </View>
              <View style={styles.contactInfo}>
                <Text style={styles.contactName} numberOfLines={1}>{item.name}</Text>
                <Text style={styles.contactPhone}>{item.rawPhone || item.phone}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#cbd5e1" />
            </TouchableOpacity>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  loadingText: { marginTop: 16, fontSize: 15, color: '#64748b' },
  permissionTitle: { fontSize: 20, fontWeight: 'bold', color: '#1e293b', marginTop: 16 },
  permissionText: { fontSize: 14, color: '#64748b', textAlign: 'center', marginTop: 8, lineHeight: 22 },
  retryButton: {
    flexDirection: 'row', backgroundColor: '#1e3a8a', paddingVertical: 14,
    paddingHorizontal: 24, borderRadius: 12, alignItems: 'center', gap: 8,
    marginTop: 24,
  },
  retryButtonText: { color: 'white', fontWeight: 'bold', fontSize: 15 },
  backButton: { marginTop: 16, padding: 8 },
  backButtonText: { color: '#64748b', fontWeight: 'bold', fontSize: 15 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0', backgroundColor: 'white',
  },
  headerBack: { width: 40 },
  headerTitle: { fontSize: 17, fontWeight: 'bold', color: '#1e293b' },
  searchContainer: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: 'white',
    marginHorizontal: 16, marginVertical: 12, borderRadius: 12,
    paddingHorizontal: 12, borderWidth: 1, borderColor: '#e2e8f0',
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, paddingVertical: 12, fontSize: 15, color: '#1e293b' },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { fontSize: 15, color: '#94a3b8', marginTop: 12 },
  listContent: { paddingHorizontal: 16, paddingBottom: 20 },
  contactItem: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: 'white',
    borderRadius: 14, padding: 12, marginBottom: 6, elevation: 1,
    borderWidth: 1, borderColor: '#f1f5f9',
  },
  avatar: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: '#1e3a8a',
    justifyContent: 'center', alignItems: 'center', marginRight: 12,
  },
  avatarText: { color: 'white', fontSize: 18, fontWeight: 'bold' },
  contactInfo: { flex: 1 },
  contactName: { fontSize: 15, fontWeight: 'bold', color: '#1e293b' },
  contactPhone: { fontSize: 13, color: '#64748b', marginTop: 2 },
});
