import { Alert, Platform } from 'react-native';
import Constants from 'expo-constants';

const isExpoGo = Constants.appOwnership === 'expo';

let Notifications = null;
if (!isExpoGo) {
  try {
    Notifications = require('expo-notifications');
  } catch (e) {
    console.log("notificationService: expo-notifications no disponible.");
  }
} else {
  console.log("notificationService: Expo Go detectado. Usando Alert.");
}

export const notificationService = {
  setupHandler: () => {
    if (isExpoGo || !Notifications) {
      console.log("notificationService: Saltando setupHandler (Expo Go).");
      return;
    }
    try {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowAlert: true,
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: true,
        }),
      });
    } catch (e) {
      console.error("Error en setupHandler:", e);
    }
  },

  sendNotification: async (title, body, badgeCount = 0) => {
    console.log(`[Notificación] ${title}: ${body}`);
    if (isExpoGo || !Notifications) {
      Alert.alert(title, body, [{ text: 'Entendido', style: 'default' }]);
      return;
    }
    try {
      await Notifications.scheduleNotificationAsync({
        content: { title, body, badge: badgeCount, sound: true },
        trigger: null,
      });
    } catch (e) {
      console.error("Fallo al enviar notificación real:", e);
      Alert.alert(title, body);
    }
  },

  setBadge: async (count) => {
    if (isExpoGo || !Notifications) return;
    try {
      await Notifications.setBadgeCountAsync(count);
    } catch (e) {
      console.log("No se pudo setear el badge:", e);
    }
  }
};
