import * as Contacts from 'expo-contacts';
import { Camera } from 'expo-camera';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const PermissionsService = {
  requestAllPermissions: async () => {
    console.log('[PERMISSIONS] Iniciando secuencia maestra...');
    const results = { camera: false, contacts: false, notifications: false };

    try {
      const { status: camStatus } = await Camera.requestCameraPermissionsAsync();
      results.camera = camStatus === 'granted';

      const { status: conStatus } = await Contacts.requestPermissionsAsync();
      results.contacts = conStatus === 'granted';

      const { status: notStatus } = await Notifications.requestPermissionsAsync();
      results.notifications = notStatus === 'granted';

      await AsyncStorage.setItem('@permissions_requested', 'true');
      return results;
    } catch (error) {
      console.error('[PERMISSIONS] Error en secuencia:', error);
      return results;
    }
  },

  checkPermissionsStatus: async () => {
    const hasRequested = await AsyncStorage.getItem('@permissions_requested');
    return hasRequested === 'true';
  }
};
