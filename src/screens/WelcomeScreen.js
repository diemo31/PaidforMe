import React, { useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';

const BRAND_BLUE = '#4a6dad';

export default function WelcomeScreen({ navigation }) {
  const btn1Opacity = useRef(new Animated.Value(0)).current;
  const btn2Opacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const checkSession = async () => {
      const profile = await AsyncStorage.getItem('@user_profile');
      if (profile) {
        navigation.replace('Dashboard');
      }
    };
    checkSession();

    const breathing = Animated.loop(
      Animated.sequence([
        Animated.timing(logoScale, { toValue: 1.08, duration: 1400, useNativeDriver: true }),
        Animated.timing(logoScale, { toValue: 1, duration: 1400, useNativeDriver: true }),
      ])
    );
    breathing.start();

    setTimeout(() => {
      Animated.timing(btn1Opacity, { toValue: 1, duration: 600, useNativeDriver: true }).start();
    }, 2500);
    setTimeout(() => {
      Animated.timing(btn2Opacity, { toValue: 1, duration: 600, useNativeDriver: true }).start();
      breathing.stop();
      Animated.spring(logoScale, { toValue: 1, friction: 3, useNativeDriver: true }).start();
    }, 2800);
  }, []);

  return (
    <View style={styles.container}>
      <View style={styles.logoContainer}>
        <Animated.Image
          source={require('../../assets/images/icon.png')}
          style={[styles.logo, { transform: [{ scale: logoScale }] }]}
          resizeMode="contain"
        />
      </View>
      <View style={styles.buttonsContainer}>
        <Animated.View style={{ opacity: btn1Opacity }}>
          <TouchableOpacity
            style={styles.btnPrimary}
            onPress={() => navigation.navigate('Register', { isLoginMode: false })}
            activeOpacity={0.85}
          >
            <Text style={styles.btnPrimaryText}>Soy nuev@</Text>
          </TouchableOpacity>
        </Animated.View>
        <Animated.View style={{ opacity: btn2Opacity }}>
          <TouchableOpacity
            style={styles.btnSecondary}
            onPress={() => navigation.navigate('Register', { isLoginMode: true })}
            activeOpacity={0.85}
          >
            <Text style={styles.btnSecondaryText}>Ingresar</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BRAND_BLUE,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  logoContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  logo: {
    width: 225,
    height: 225,
    marginTop: 120,
    backgroundColor: 'transparent',
  },
  buttonsContainer: {
    width: '100%',
    paddingBottom: 40,
    gap: 16,
  },
  btnPrimary: {
    backgroundColor: 'white',
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  btnPrimaryText: {
    color: BRAND_BLUE,
    fontSize: 17,
    fontWeight: '700',
  },
  btnSecondary: {
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.7)',
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
  },
  btnSecondaryText: {
    color: 'white',
    fontSize: 17,
    fontWeight: '600',
  },
});
