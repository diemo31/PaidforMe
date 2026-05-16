import React, { useRef, useEffect, useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, PanResponder, AppState, AppRegistry } from 'react-native';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as Linking from 'expo-linking';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GlobalProvider } from './src/context/GlobalContext';
import { notificationService } from './src/services/notificationService';
import WelcomeScreen from './src/screens/WelcomeScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import LoginScreen from './src/screens/LoginScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import ChildScreen from './src/screens/ChildScreen';
import ParentScreen from './src/screens/ParentScreen';
import TransferScreen from './src/screens/TransferScreen';
import SetupTrustedPayersScreen from './src/screens/SetupTrustedPayersScreen';
import SelectPayerScreen from './src/screens/SelectPayerScreen';
import ContactPickerScreen from './src/screens/ContactPickerScreen';
import HistoryReceivedScreen from './src/screens/HistoryReceivedScreen';
import HistorySentScreen from './src/screens/HistorySentScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import ChangePhoneScreen from './src/screens/ChangePhoneScreen';
import ChangePasswordScreen from './src/screens/ChangePasswordScreen';
import PaymentMethodsScreen from './src/screens/PaymentMethodsScreen';
import InviteFriendScreen from './src/screens/InviteFriendScreen';
import PremiumInfoScreen from './src/screens/PremiumInfoScreen';
import TutorshipScreen from './src/screens/TutorshipScreen';
import PointsWalletScreen from './src/screens/PointsWalletScreen';
import PermissionsGatekeeperScreen from './src/screens/PermissionsGatekeeperScreen';
import MyAccountsScreen from './src/screens/MyAccountsScreen';
import RequestTransferScreen from './src/screens/RequestTransferScreen';
import GenerateQRScreen from './src/screens/GenerateQRScreen';
import RecipientsScreen from './src/screens/RecipientsScreen';
import AddRecipientScreen from './src/screens/AddRecipientScreen';
import { MyAccountsProvider } from './src/context/MyAccountsContext';
import { AgendaProvider } from './src/context/AgendaContext';

class SafetyBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('SafetyBoundary caught:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={errorStyles.container}>
          <Text style={errorStyles.title}>Algo salió mal</Text>
          <Text style={errorStyles.message}>
            {this.state.error?.message || 'Ocurrió un error inesperado.'}
          </Text>
          <TouchableOpacity style={errorStyles.button} onPress={this.handleReset}>
            <Text style={errorStyles.buttonText}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

const errorStyles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8fafc', padding: 24 },
  title: { fontSize: 24, fontWeight: '800', color: '#ef4444', marginBottom: 12 },
  message: { fontSize: 14, color: '#64748b', textAlign: 'center', marginBottom: 24, lineHeight: 20 },
  button: { backgroundColor: '#1e3a8a', paddingVertical: 14, paddingHorizontal: 32, borderRadius: 12 },
  buttonText: { color: 'white', fontSize: 16, fontWeight: '700' },
});

const Stack = createNativeStackNavigator();
const navigationRef = createNavigationContainerRef();

const NAVIGATION_PREFIX = Linking.createURL('/');

export default function App() {
  const [appState, setAppState] = useState(AppState.currentState);
  const inactivityTimer = useRef(null);
  const lastActivity = useRef(Date.now());
  const [sessionExpired, setSessionExpired] = useState(false);

  const INACTIVITY_TIMEOUT = 3 * 60 * 1000;

  const logout = useCallback(() => {
    if (navigationRef.isReady()) {
      AsyncStorage.removeItem('@user_profile');
      setSessionExpired(true);
      navigationRef.reset({ index: 0, routes: [{ name: 'Register', params: { isLoginMode: true } }] });
    }
  }, []);

  const resetInactivityTimer = useCallback(() => {
    lastActivity.current = Date.now();
    if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
    inactivityTimer.current = setTimeout(logout, INACTIVITY_TIMEOUT);
  }, [logout]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => { resetInactivityTimer(); return false; },
      onMoveShouldSetPanResponder: () => { resetInactivityTimer(); return false; },
      onPanResponderRelease: () => { resetInactivityTimer(); },
    })
  ).current;

  useEffect(() => {
    notificationService.setupHandler();

    const subscription = AppState.addEventListener('change', (state) => {
      setAppState(state);
      if (state === 'active') {
        const elapsed = Date.now() - lastActivity.current;
        if (elapsed >= INACTIVITY_TIMEOUT) {
          logout();
        } else {
          resetInactivityTimer();
        }
      } else if (state === 'background' || state === 'inactive') {
        if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
      }
    });

    const handleDeepLink = async (event) => {
      const url = event?.url || '';
      const match = url.match(/[?&]ref=([^&]+)/);
      if (match && match[1]) {
        await AsyncStorage.setItem('@pending_referral', match[1]);
      }
    };

    const linkingSub = Linking.addEventListener('url', handleDeepLink);

    Linking.getInitialURL().then((url) => {
      if (url) handleDeepLink({ url });
    });

    resetInactivityTimer();

    return () => {
      subscription?.remove();
      linkingSub?.remove();
      if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
    };
  }, []);

  return (
    <SafeAreaProvider>
       <GlobalProvider sessionExpired={sessionExpired}>
        <SafetyBoundary>
          <View style={styles.root} {...panResponder.panHandlers}>
            <StatusBar style="dark" />
            <MyAccountsProvider>
              <AgendaProvider>
              <NavigationContainer ref={navigationRef} linking={{ prefixes: [NAVIGATION_PREFIX] }}>
                <Stack.Navigator initialRouteName="PermissionsGatekeeper" screenOptions={{ animation: 'fade', headerShown: false }}>
                  <Stack.Screen name="Welcome" component={WelcomeScreen} />
                  <Stack.Screen name="Register" component={RegisterScreen} />
                  <Stack.Screen name="Login" component={LoginScreen} />
                  <Stack.Screen name="Dashboard" component={DashboardScreen} />
                  <Stack.Screen name="Transfer" component={TransferScreen} />
                  <Stack.Screen name="Child" component={ChildScreen} />
                  <Stack.Screen name="Parent" component={ParentScreen} />
                  <Stack.Screen name="SetupTrustedPayers" component={SetupTrustedPayersScreen} />
                  <Stack.Screen name="SelectPayer" component={SelectPayerScreen} />
                  <Stack.Screen name="ContactPicker" component={ContactPickerScreen} />
                  <Stack.Screen name="HistoryReceived" component={HistoryReceivedScreen} />
                  <Stack.Screen name="HistorySent" component={HistorySentScreen} />
                  <Stack.Screen name="Profile" component={ProfileScreen} />
                  <Stack.Screen name="ChangePhone" component={ChangePhoneScreen} />
                  <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
                  <Stack.Screen name="PaymentMethods" component={PaymentMethodsScreen} />
                  <Stack.Screen name="InviteFriend" component={InviteFriendScreen} />
                  <Stack.Screen name="PremiumInfo" component={PremiumInfoScreen} />
                  <Stack.Screen name="Tutorship" component={TutorshipScreen} />
                  <Stack.Screen name="PointsWallet" component={PointsWalletScreen} />
                  <Stack.Screen name="PermissionsGatekeeper" component={PermissionsGatekeeperScreen} />
                  <Stack.Screen name="MyAccounts" component={MyAccountsScreen} />
                  <Stack.Screen name="RequestTransfer" component={RequestTransferScreen} />
                  <Stack.Screen name="GenerateQR" component={GenerateQRScreen} />
                  <Stack.Screen name="Recipients" component={RecipientsScreen} />
                  <Stack.Screen name="AddRecipient" component={AddRecipientScreen} />
                </Stack.Navigator>
              </NavigationContainer>
              </AgendaProvider>
            </MyAccountsProvider>
          </View>
        </SafetyBoundary>
      </GlobalProvider>
    </SafeAreaProvider>
  );
}

AppRegistry.registerComponent('main', () => App);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f8fafc' },
});
