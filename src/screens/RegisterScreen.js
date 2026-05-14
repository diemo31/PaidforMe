import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView,
  Modal, Alert, ActivityIndicator, KeyboardAvoidingView, Platform, Pressable,
  FlatList
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as LocalAuthentication from 'expo-local-authentication';
import { useGlobalContext } from '../context/GlobalContext';
import { COUNTRIES } from '../utils/countries';
import { normalizePhone } from '../utils/phoneUtils';
import { calculateAge } from '../utils/dateUtils';
import { computeCuitCheckDigit } from '../utils/cuitValidator';

export default function RegisterScreen({ navigation, route }) {
  const {
    usersDb, loading: globalLoading, registerNewUser, requestTutorLink,
    processReferral, getDiditStatus, recordDiditAttempt, unlockDiditWithPayment
  } = useGlobalContext();

  const [isLoginMode, setIsLoginMode] = useState(route?.params?.isLoginMode === true);
  const [selectedCountry, setSelectedCountry] = useState(COUNTRIES.find(c => c.code === 'AR'));
  const [phoneNumber, setPhoneNumber] = useState('');
  const [name, setName] = useState('');
  const [dni, setDni] = useState('');
  const [tramite, setTramite] = useState('');
  const [alias, setAlias] = useState('');
  const [cuitPrefix, setCuitPrefix] = useState('');
  const [cuitCheckDigit, setCuitCheckDigit] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [biometricPromptedForPhone, setBiometricPromptedForPhone] = useState([]);
  const [dniScanned, setDniScanned] = useState(false);
  const [isIdentityValidating, setIsIdentityValidating] = useState(false);
  const [isIdentityVerified, setIsIdentityVerified] = useState(false);
  const [isBiometricBlocked, setIsBiometricBlocked] = useState(false);
  const [diditUnlockEmail, setDiditUnlockEmail] = useState('');
  const [simulatedDiditFailure, setSimulatedDiditFailure] = useState(false);
  const [diditDebt, setDiditDebt] = useState(0);
  const [diditEmailSent, setDiditEmailSent] = useState(false);
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [permissionStep, setPermissionStep] = useState(1);
  const [pendingPermissionAction, setPendingPermissionAction] = useState(null);
  const [showCamera, setShowCamera] = useState(false);
  const [isScanningDni, setIsScanningDni] = useState(false);
  const [showScanOverlay, setShowScanOverlay] = useState(false);
  const [pendingScanData, setPendingScanData] = useState(null);
  const [cameraRef, setCameraRef] = useState(null);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [isUnderAgeParentalLink, setIsUnderAgeParentalLink] = useState(false);
  const [parentPhone, setParentPhone] = useState('');
  const [pendingTutorStatus, setPendingTutorStatus] = useState('none');
  const [modalVisible, setModalVisible] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const [countryList, setCountryList] = useState(COUNTRIES);
  const [phoneStatus, setPhoneStatus] = useState('none');
  const [needsParentLinking, setNeedsParentLinking] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [codeRequested, setCodeRequested] = useState(false);
  const [timer, setTimer] = useState(0);
  const [isPhoneVerified, setIsPhoneVerified] = useState(false);
  const [otpError, setOtpError] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [remainingTime, setRemainingTime] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [showTermsWarningModal, setShowTermsWarningModal] = useState(false);

  const computedCheckDigit = useMemo(() => {
    const prefix = cuitPrefix.replace(/[^0-9]/g, '').slice(0, 2);
    const dniDigits = (dni || '').replace(/[^0-9]/g, '').slice(0, 8);
    if (prefix.length < 2 || dniDigits.length < 8) return null;
    return computeCuitCheckDigit(prefix + dniDigits);
  }, [cuitPrefix, dni]);

  const fullCuit = useMemo(() => {
    const prefix = cuitPrefix.replace(/[^0-9]/g, '').slice(0, 2);
    const cd = cuitCheckDigit.replace(/[^0-9]/g, '').slice(0, 1);
    if (prefix.length !== 2 || !dni || !cd) return null;
    const dniDigits = dni.replace(/[^0-9]/g, '').slice(0, 8);
    if (dniDigits.length !== 8) return null;
    return `${prefix}-${dniDigits}-${cd}`;
  }, [cuitPrefix, cuitCheckDigit, dni]);

  const getFullNumber = () => `+${selectedCountry.callingCode}${phoneNumber.replace(/\D/g, '')}`;

  const findUserInDb = (db, phone) => {
    if (!db || !phone) return null;
    const norm = normalizePhone(phone);
    const key = Object.keys(db).find(k => normalizePhone(k) === norm);
    return key ? db[key] : null;
  };

  const toggleMode = () => {
    setIsLoginMode(!isLoginMode);
    setPhoneNumber(''); setOtpCode(''); setPhoneStatus('none');
    setTimer(0); setCodeRequested(false); setIsPhoneVerified(false);
    setBirthDate(''); setName(''); setDni(''); setAlias(''); setCuitPrefix(''); setCuitCheckDigit('');
    setPassword(''); setConfirmPassword(''); setLoginPassword('');
    setDniScanned(false); setIsBlocked(false); setIsIdentityVerified(false);
    setRemainingTime(''); setTermsAccepted(false);
    setIsUnderAgeParentalLink(false); setParentPhone('');
    setPendingTutorStatus('none'); setNeedsParentLinking(false);
  };

  useEffect(() => {
    const timeoutId = setTimeout(async () => {
      const digits = phoneNumber.replace(/\D/g, '');
      if (!phoneNumber || digits.length < 10) {
        setPhoneStatus('none');
        return;
      }
      if (globalLoading || Object.keys(usersDb).length === 0) return;
      if (!isLoginMode && isIdentityVerified) return;
      const fullNumber = getFullNumber();
      const userRecord = findUserInDb(usersDb, fullNumber);
      const isUsed = !!userRecord;
      if (isLoginMode) {
        if (isUsed) {
          setPhoneStatus('available');
          const age = calculateAge(userRecord.birthDate);
          const isMinor = age !== null && age >= 10 && age <= 12;
          setIsUnderAgeParentalLink(isMinor);
          if (isMinor) {
            const hasParent = !!userRecord.parentPhone;
            setNeedsParentLinking(!hasParent);
            if (hasParent) setPendingTutorStatus('none');
            else if (userRecord.pendingTutor) setPendingTutorStatus(userRecord.pendingTutor.status === 'pending' ? 'sent' : 'rejected');
          } else { setNeedsParentLinking(false); setPendingTutorStatus('none'); }
        } else {
          setPhoneStatus('taken');
        }
      } else {
        if (isUsed) {
          setPhoneStatus('taken');
          Alert.alert('Número en uso', 'Este número ya pertenece a otro usuario.', [{ text: 'OK', onPress: () => setPhoneNumber('') }]);
        } else {
          setPhoneStatus('available');
          setIsUnderAgeParentalLink(false); setPendingTutorStatus('none'); setNeedsParentLinking(false);
        }
      }
    }, 600);
    return () => clearTimeout(timeoutId);
  }, [phoneNumber, selectedCountry, isLoginMode, globalLoading, usersDb]);

  useEffect(() => {
    if (isLoginMode && phoneStatus === 'available') {
      const fullNumber = getFullNumber();
      const userRecord = findUserInDb(usersDb, fullNumber);
      if (userRecord && userRecord.biometricsEnabled && !biometricPromptedForPhone.includes(fullNumber)) {
        setBiometricPromptedForPhone(prev => [...prev, fullNumber]);
        (async () => {
          const hasHardware = await LocalAuthentication.hasHardwareAsync();
          const isEnrolled = await LocalAuthentication.isEnrolledAsync();
          if (hasHardware && isEnrolled) {
            const result = await LocalAuthentication.authenticateAsync({ promptMessage: 'Autenticación requerida para ingresar', fallbackLabel: 'Usar contraseña' });
            if (result.success) performLogin(userRecord, fullNumber);
          }
        })();
      }
    }
  }, [phoneStatus, isLoginMode, phoneNumber, usersDb]);

  useEffect(() => {
    let interval;
    if (timer > 0) {
      interval = setInterval(() => setTimer(prev => prev - 1), 1000);
    } else if (timer === 0 && codeRequested && !isPhoneVerified) {
      setCodeRequested(false);
    }
    return () => clearInterval(interval);
  }, [timer, codeRequested, isPhoneVerified]);

  const handleRequestCode = () => {
    if (phoneStatus === 'taken') {
      Alert.alert('Número Inválido', 'Asegúrate de haber ingresado una línea correcta.');
      return;
    }
    setCodeRequested(true);
    setTimer(120);
    setOtpCode('');
    setOtpError(false);
    setIsBlocked(false);
    Alert.alert('Simulación SMS', 'Has recibido un SMS.\nTu código es: 123456');
  };

  const checkBlockStatusForPhone = async (phone) => {
    try {
      const stored = await AsyncStorage.getItem('@dob_attempts');
      if (stored) {
        const attemptsData = JSON.parse(stored);
        const phoneRecord = attemptsData[phone];
        if (phoneRecord && phoneRecord.attempts >= 2 && phoneRecord.blockDate) {
          const startBlock = new Date(phoneRecord.blockDate);
          startBlock.setHours(0, 0, 0, 0);
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          const daysPassed = Math.round((today.getTime() - startBlock.getTime()) / (1000 * 60 * 60 * 24));
          const daysLeft = 30 - daysPassed;
          if (daysLeft > 0) {
            setRemainingTime(`${daysLeft} ${daysLeft === 1 ? 'día' : 'días'}`);
            Alert.alert('Bloqueado', `Disculpa, pero eres muy joven para usar esta app. El registro estará bloqueado por ${daysLeft} día(s).`, [{ text: 'Entendido', onPress: () => { setPhoneNumber(''); setBirthDate(''); setOtpCode(''); setIsPhoneVerified(false); setCodeRequested(false); setTimer(0); setIsBlocked(false); } }]);
            setIsBlocked(true);
            return true;
          } else {
            setRemainingTime('');
            phoneRecord.attempts = 0;
            phoneRecord.blockDate = null;
            attemptsData[phone] = phoneRecord;
            await AsyncStorage.setItem('@dob_attempts', JSON.stringify(attemptsData));
          }
        }
      }
    } catch (e) {}
    setIsBlocked(false);
    return false;
  };

  const handleOtpChange = async (text) => {
    setOtpCode(text);
    if (text.length === 6) {
      if (text === '123456') {
        setIsPhoneVerified(true);
        setOtpError(false);
        setTimer(0);
        const fullNumber = getFullNumber();
        await checkBlockStatusForPhone(fullNumber);
        if (!isLoginMode) {
          const dStatus = await getDiditStatus(fullNumber);
          setDiditDebt(dStatus.debt);
          if (dStatus.isBlocked) setIsBiometricBlocked(true);
        }
        if (isLoginMode) {
          const userRec = findUserInDb(usersDb, fullNumber);
          if (userRec) {
            const age = calculateAge(userRec.birthDate);
            const isMinor = age !== null && age >= 10 && age <= 12;
            setIsUnderAgeParentalLink(isMinor);
            if (isMinor) {
              const hasParent = !!userRec.parentPhone;
              setNeedsParentLinking(!hasParent);
              if (hasParent) setPendingTutorStatus('none');
              else if (userRec.pendingTutor) setPendingTutorStatus(userRec.pendingTutor.status === 'pending' ? 'sent' : 'rejected');
              else setPendingTutorStatus('none');
            } else setNeedsParentLinking(false);
          }
        }
      } else {
        setIsPhoneVerified(false);
        setOtpError(true);
      }
    } else {
      setIsPhoneVerified(false);
      setOtpError(false);
    }
  };

  const handleDateChange = (text) => {
    let cleaned = text.replace(/[^0-9]/g, '');
    if (cleaned.length >= 3 && cleaned.length <= 4) cleaned = cleaned.slice(0, 2) + '/' + cleaned.slice(2);
    else if (cleaned.length >= 5) cleaned = cleaned.slice(0, 2) + '/' + cleaned.slice(2, 4) + '/' + cleaned.slice(4, 8);
    setBirthDate(cleaned);
    if (cleaned.length === 10) {
      const age = calculateAge(cleaned);
      if (age !== -1) {
        if (age < 10) {
          Alert.alert('¡Ups!', 'Aún no tienes la edad mínima requerida (10 años).');
          setBirthDate('');
          setIsUnderAgeParentalLink(false);
          return;
        }
        setIsUnderAgeParentalLink(age >= 10 && age <= 12);
      } else setIsUnderAgeParentalLink(false);
    } else setIsUnderAgeParentalLink(false);
  };

  const handleTermsCheck = () => {
    if (termsAccepted) setTermsAccepted(false);
    else setShowTermsModal(true);
  };

  const handleAcceptTerms = () => { setShowTermsModal(false); setShowTermsWarningModal(false); setTermsAccepted(true); };
  const handleDenyTerms = () => { setShowTermsModal(false); setShowTermsWarningModal(true); };
  const handleDenyTermsFinal = () => { setShowTermsWarningModal(false); setTermsAccepted(false); };

  const handleMockScanDni = async () => {
    if (!cameraPermission?.granted) {
      const result = await requestCameraPermission();
      if (!result.granted) { Alert.alert('Permiso denegado', 'Necesitamos acceso a la cámara.'); return; }
    }
    setShowCamera(true);
  };

  const parseDniBarcode = (data) => {
    if (!data) return null;
    const parts = data.split(/[|@]/);
    if (parts.length < 7) return null;
    return { tramite: parts[0]?.trim() || '', lastName: parts[1]?.trim() || '', firstName: parts[2]?.trim() || '', dni: parts[4]?.trim() || '', birthDate: parts[6]?.trim() || '' };
  };

  const handleBarcodeScanned = ({ type, data }) => {
    if (isScanningDni || !showCamera || showScanOverlay) return;
    if (type !== 'pdf417') return;
    setIsScanningDni(true);
    const result = parseDniBarcode(data);
    if (result && result.dni && result.birthDate) {
      const fullName = `${result.lastName} ${result.firstName}`.trim();
      setPendingScanData({ ...result, fullName });
      setShowScanOverlay(true);
      setIsScanningDni(false);
    } else setIsScanningDni(false);
  };

  const handleConfirmScan = () => {
    if (pendingScanData) {
      setName(pendingScanData.fullName);
      setDni(pendingScanData.dni);
      setTramite(pendingScanData.tramite);
      setBirthDate(pendingScanData.birthDate);
      const age = calculateAge(pendingScanData.birthDate);
      if (age !== -1) {
        if (age < 10) { Alert.alert('¡Ups!', 'Edad mínima no alcanzada.'); setPendingScanData(null); setShowScanOverlay(false); setIsScanningDni(false); return; }
        setIsUnderAgeParentalLink(age >= 10 && age <= 12);
      }
      setDniScanned(true);
      setShowScanOverlay(false);
      setShowCamera(false);
      setPendingScanData(null);
    }
  };

  const handleRetryScan = () => { setPendingScanData(null); setShowScanOverlay(false); setIsScanningDni(false); };

  const performLogin = async (userRecord, fullNumber) => {
    if (userRecord?.migrationStatus === 'waiting_approval') { Alert.alert('Aguardando aprobación', 'Tu solicitud de vinculación aún está pendiente.'); return; }
    if (userRecord?.pendingTutor?.status === 'pending') { Alert.alert('Aguardando aprobación', 'El tutor debe aceptar tu solicitud.'); return; }
    if (needsParentLinking && pendingTutorStatus !== 'sent') { Alert.alert('Acción Requerida', 'Debes enviar una vinculación a tu tutor antes de ingresar.'); return; }
    if (userRecord) {
      await AsyncStorage.setItem('@user_profile', JSON.stringify(userRecord));
      navigation.replace('Dashboard', { age: userRecord.age, birthDate: userRecord.birthDate, phoneNumber: fullNumber });
    } else Alert.alert('Error', 'Cuenta no encontrada.');
  };

  const handleLoginSubmit = async () => {
    const fullNumber = getFullNumber();
    const userRecord = findUserInDb(usersDb, fullNumber);
    if (!userRecord) return;
    if (loginPassword !== userRecord.password) { Alert.alert('Error', 'Contraseña incorrecta.'); return; }
    if (!userRecord.biometricsEnabled) {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();
      if (hasHardware && isEnrolled) {
        Alert.alert('Biometría Disponible', '¿Deseas configurar el ingreso rápido con tu huella o FaceID?', [
          { text: 'No, gracias', style: 'cancel', onPress: () => performLogin(userRecord, fullNumber) },
          {
            text: 'Sí, configurar', onPress: async () => {
              const result = await LocalAuthentication.authenticateAsync({ promptMessage: 'Confirma tu identidad para habilitarlo' });
              if (result.success) {
                userRecord.biometricsEnabled = true;
                const stored = await AsyncStorage.getItem('@users_db');
                const db = stored ? JSON.parse(stored) : {};
                const key = Object.keys(usersDb).find(k => normalizePhone(k) === normalizePhone(fullNumber));
                if (key) db[key] = userRecord;
                await AsyncStorage.setItem('@users_db', JSON.stringify(db));
                Alert.alert('¡Listo!', 'Ingreso biométrico configurado.', [{ text: 'Entrar', onPress: () => performLogin(userRecord, fullNumber) }]);
              } else Alert.alert('Error', 'No se pudo configurar. Ingresando...', [{ text: 'OK', onPress: () => performLogin(userRecord, fullNumber) }]);
            }
          }
        ]);
        return;
      }
    }
    performLogin(userRecord, fullNumber);
  };

  const handleAccess = async () => {
    if (isLoginMode) { handleLoginSubmit(); return; }
    if (!isPhoneVerified) return;
    const fullNumber = getFullNumber();
    if (await checkBlockStatusForPhone(fullNumber)) return;

    const storedAttempts = await AsyncStorage.getItem('@dob_attempts');
    const attemptsData = storedAttempts ? JSON.parse(storedAttempts) : {};
    const phoneRecord = attemptsData[fullNumber] || { attempts: 0, blockDate: null };

    const age = calculateAge(birthDate);
    if (age === -1) { Alert.alert('Dato Inválido', 'Ingresa tu fecha de nacimiento correcta (DD/MM/AAAA)'); return; }
    if (age < 10) {
      phoneRecord.attempts += 1;
      if (phoneRecord.attempts >= 2) phoneRecord.blockDate = new Date().getTime();
      attemptsData[fullNumber] = phoneRecord;
      await AsyncStorage.setItem('@dob_attempts', JSON.stringify(attemptsData));
      if (phoneRecord.attempts >= 2) { Alert.alert('Bloqueado', 'Registro bloqueado por 30 días.', [{ text: 'Entendido', onPress: toggleMode }]); setIsBlocked(true); setRemainingTime('30 días'); }
      else Alert.alert('¡Ups!', 'Aún sos muy joven para esta app.');
      return;
    }
    if (age <= 12 && pendingTutorStatus !== 'sent') { Alert.alert('Acción Requerida', 'Un adulto debe validar tu cuenta.'); return; }

    delete attemptsData[fullNumber];
    await AsyncStorage.setItem('@dob_attempts', JSON.stringify(attemptsData));
    setIsIdentityValidating(true);
    setTimeout(async () => {
      const diditVerifiedData = {
        fullName: simulatedDiditFailure ? 'Falso Nombre' : name,
        dni: simulatedDiditFailure ? '99999999' : dni,
        birthDate: simulatedDiditFailure ? '01/01/2000' : birthDate,
      };
      const nameMismatch = diditVerifiedData.fullName !== name;
      const dniMismatch = diditVerifiedData.dni !== dni;
      const birthMismatch = diditVerifiedData.birthDate !== birthDate;
      const isMismatch = nameMismatch || dniMismatch || birthMismatch;
      const isSuccess = !simulatedDiditFailure;
      const result = await recordDiditAttempt(fullNumber, isSuccess, isMismatch);
      setIsIdentityValidating(false);
      if (result.success) {
        setIsIdentityVerified(true);
        setDiditDebt(result.newDebt);
        if (result.newDebt > 0) Alert.alert('✅ Identidad Validada', `Se cobrará un cargo de $${result.newDebt} USD en tu primer uso.`);
        else Alert.alert('✅ Identidad Validada', 'La biometría coincide.');
      } else {
        setDiditDebt(result.newDebt);
        if (result.isBlocked) { setIsBiometricBlocked(true); Alert.alert('Bloqueado', 'Has excedido el límite de intentos.'); }
        else {
          const reasons = [];
          if (nameMismatch) reasons.push('nombre');
          if (dniMismatch) reasons.push('DNI');
          if (birthMismatch) reasons.push('fecha de nacimiento');
          Alert.alert('Error de Validación',
            `Los datos del DNI escaneado no coinciden con los validados por Didit.me.\nDifiere en: ${reasons.join(', ')}.\nIntentos: ${result.attempts}.`);
        }
      }
    }, 2000);
  };

  const handleVerifyTutor = async () => {
    try {
      const parentWithPrefix = getFullNumber();
      const fullNumber = getFullNumber();
      if (normalizePhone(parentPhone) === normalizePhone(fullNumber)) { Alert.alert('Error', 'No puedes ser tu propio tutor.'); return; }
      const result = await requestTutorLink(fullNumber, parentWithPrefix);
      if (result.success) {
        if (result.alreadyLinked) { setPendingTutorStatus('none'); setNeedsParentLinking(false); Alert.alert('Vínculo Activo', 'Ya tienes un tutor.'); }
        else { setPendingTutorStatus('sent'); Alert.alert('Solicitud Enviada', 'En cuanto el tutor la acepte, podrás ingresar.'); }
      } else Alert.alert('Error', result.msg || 'No se pudo procesar.');
    } catch (e) { Alert.alert('Error', 'No se pudo verificar el tutor.'); }
  };

  const handleFinalRegister = async () => {
    const fullNumber = getFullNumber();
    try {
      const age = calculateAge(birthDate);
      const isMinor = age >= 10 && age <= 12;
      const aliasLower = alias.toLowerCase().trim();
      const isTaken = Object.values(usersDb).some(u => u.alias?.toLowerCase() === aliasLower);
      if (isTaken) { Alert.alert('Alias no disponible', 'Este alias ya está en uso.'); return; }
      if (!passwordValid) { Alert.alert('Error', 'La contraseña debe tener al menos 6 caracteres, una mayúscula y un número.'); return; }
      if (password !== confirmPassword) { Alert.alert('Error', 'Las contraseñas no coinciden.'); return; }

      const finalData = {
        name, alias: aliasLower, ...(!isMinor && { cuit: fullCuit }), password, age, birthDate,
        phoneNumber: fullNumber, dni, tramite, balance: 0,
        membershipType: isMinor ? 'minor' : 'standard',
        diditDebt: diditDebt > 0 ? diditDebt : 0, points: 0, pointsHistory: [],
        parentPhone: null,
        pendingTutor: isMinor ? { phone: getFullNumber(), status: 'pending' } : null,
        registrationDate: new Date().toISOString()
      };
      const success = await registerNewUser(finalData);
      if (success) {
        const storedReferrer = await AsyncStorage.getItem('@pending_referral');
        if (storedReferrer) { await processReferral(storedReferrer, fullNumber); await AsyncStorage.removeItem('@pending_referral'); }
        if (isMinor) {
          Alert.alert('Solicitud Enviada', 'En cuanto el tutor la acepte, podrás ingresar.', [{ text: 'Entendido', onPress: () => navigation.replace('Welcome') }]);
        } else {
          const hasPermission = await AsyncStorage.getItem('@device_payment_permission');
          if (!hasPermission && age >= 13) {
            setPendingPermissionAction(() => () => navigation.replace('Dashboard', { age: finalData.age, birthDate: finalData.birthDate, phoneNumber: fullNumber }));
            setShowPermissionModal(true);
          } else navigation.replace('Dashboard', { age: finalData.age, birthDate: finalData.birthDate, phoneNumber: fullNumber });
        }
      } else Alert.alert('Error', 'No se pudo completar el registro.');
    } catch (e) { Alert.alert('Error', 'Hubo un problema al guardar tus datos.'); }
  };

  const handleAcceptPermission = async () => {
    await AsyncStorage.setItem('@device_payment_permission', 'granted');
    setShowPermissionModal(false);
    if (pendingPermissionAction) pendingPermissionAction();
  };

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const isAccessEnabled = isLoginMode
    ? isPhoneVerified && !isBlocked
    : isPhoneVerified && dniScanned && alias.trim().length >= 3 && termsAccepted && !isBlocked && !isIdentityValidating && !isIdentityVerified;

  const passwordValid = password.length >= 6 && /[A-Z]/.test(password) && /\d/.test(password);
  const canValidateIdentity = !isLoginMode && isPhoneVerified && dniScanned && alias.trim().length >= 3 && termsAccepted && passwordValid && password === confirmPassword;

  if (showCamera) {
    return (
      <View style={{ flex: 1, backgroundColor: 'black' }}>
        <View style={StyleSheet.absoluteFill}>
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['pdf417'] }}
            onBarcodeScanned={handleBarcodeScanned}
            flash="off"
            enableTorch={false}
            ref={ref => setCameraRef(ref)}
          />
          <SafeAreaView style={StyleSheet.absoluteFill}>
            <View style={{ padding: 20, alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.6)' }}>
              <Text style={{ color: 'white', fontSize: 18, fontWeight: 'bold' }}>Escanea el código de barras</Text>
              <Text style={{ color: 'white', textAlign: 'center', marginTop: 5 }}>
                Los datos se leen automáticamente del código de barras del DNI.
              </Text>
            </View>
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
              <View style={{ width: 320, height: 210, borderWidth: 3, borderColor: showScanOverlay ? '#fbbf24' : '#10b981', borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.1)' }} />
              {isScanningDni && !showScanOverlay && (
                <View style={{ marginTop: 20, backgroundColor: 'rgba(0,0,0,0.7)', padding: 10, borderRadius: 8 }}>
                  <ActivityIndicator color="white" />
                  <Text style={{ color: 'white', marginTop: 5 }}>Procesando...</Text>
                </View>
              )}
            </View>
            {showScanOverlay && pendingScanData && (
              <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'white', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 25, elevation: 10 }}>
                <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1e3a8a', marginBottom: 15, textAlign: 'center' }}>¿Los datos son correctos?</Text>
                <View style={{ backgroundColor: '#f1f5f9', padding: 15, borderRadius: 12, marginBottom: 20 }}>
                  <Text style={{ fontSize: 13, color: '#64748b' }}>Nombre:</Text>
                  <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#1e293b', marginBottom: 8 }}>{pendingScanData.fullName}</Text>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <View><Text style={{ fontSize: 13, color: '#64748b' }}>DNI:</Text><Text style={{ fontSize: 16, fontWeight: 'bold', color: '#1e293b' }}>{pendingScanData.dni}</Text></View>
                    <View><Text style={{ fontSize: 13, color: '#64748b' }}>Trámite:</Text><Text style={{ fontSize: 16, fontWeight: 'bold', color: '#1e293b' }}>{pendingScanData.tramite}</Text></View>
                  </View>
                  <Text style={{ fontSize: 13, color: '#64748b', marginTop: 8 }}>Fecha Nacimiento:</Text>
                  <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#1e293b' }}>{pendingScanData.birthDate}</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <TouchableOpacity style={{ flex: 1, backgroundColor: '#f87171', padding: 16, borderRadius: 12, alignItems: 'center' }} onPress={handleRetryScan}>
                    <Text style={{ color: 'white', fontWeight: 'bold' }}>Reintentar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={{ flex: 2, backgroundColor: '#10b981', padding: 16, borderRadius: 12, alignItems: 'center' }} onPress={handleConfirmScan}>
                    <Text style={{ color: 'white', fontWeight: 'bold' }}>Aceptar Datos</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
            {!showScanOverlay && (
              <View style={{ padding: 30, backgroundColor: 'rgba(0,0,0,0.6)', flexDirection: 'row', justifyContent: 'center' }}>
                <TouchableOpacity onPress={() => setShowCamera(false)} style={{ padding: 10 }}>
                  <Text style={{ color: 'white', fontSize: 16, fontWeight: 'bold' }}>Cancelar</Text>
                </TouchableOpacity>
              </View>
            )}
          </SafeAreaView>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>{isLoginMode ? 'Reingreso' : '¡Bienvenid@!'}</Text>
        <Text style={styles.subtitle}>{isLoginMode ? 'Accede otra vez a Paid for me' : 'Identidad Segura en Paid for me'}</Text>

          <View style={styles.formCard}>
          <Text style={styles.label}>1. Autenticación Móvil</Text>
          <Text style={styles.hint}>Selecciona tu país e ingresa tu número oficial.</Text>

          <View style={styles.phoneRow}>
            <TouchableOpacity style={styles.countryPickerContainer} onPress={() => setModalVisible(true)} disabled={isPhoneVerified || isBlocked}>
              <Text style={{ fontSize: 18, fontWeight: 'bold' }}>{selectedCountry.flag} +{selectedCountry.callingCode}</Text>
            </TouchableOpacity>
            <View style={styles.phoneInputContainer}>
              <TextInput style={styles.phoneInput} placeholder="Ej. 1144445555" keyboardType="phone-pad" value={phoneNumber} onChangeText={text => setPhoneNumber(text.replace(/[^0-9]/g, ''))} editable={!isPhoneVerified && !isBlocked} />
              {phoneStatus === 'available' && <Text style={styles.phoneStatusIcon}>✔</Text>}
              {phoneStatus === 'taken' && <Text style={styles.phoneStatusIconError}>✘</Text>}
            </View>
          </View>
          {isLoginMode && phoneStatus === 'taken' && (
            <Text style={{ color: '#ef4444', fontSize: 12, fontWeight: '600', marginTop: -8, marginBottom: 8 }}>
              Este número no está registrado.
            </Text>
          )}

          {isLoginMode && phoneStatus === 'available' && (
            <View style={[styles.formRow, { marginTop: 15 }]}>
              <View style={styles.labelBox}><Text style={styles.labelBoxText}>Clave</Text></View>
              <View style={{ flex: 1, position: 'relative', justifyContent: 'center' }}>
                <TextInput style={[styles.rowInput, { width: '100%', backgroundColor: '#f1f5f9', paddingRight: 45 }]} placeholder="Contraseña" secureTextEntry={!showLoginPassword} value={loginPassword} onChangeText={setLoginPassword} />
                <TouchableOpacity style={{ position: 'absolute', right: 15 }} onPress={() => setShowLoginPassword(!showLoginPassword)}>
                  <Ionicons name={showLoginPassword ? "eye-off" : "eye"} size={22} color="#9ca3af" />
                </TouchableOpacity>
              </View>
            </View>
          )}

          {!isLoginMode && (
            <View style={styles.otpRow}>
              <TouchableOpacity style={[styles.requestCodeBtn, (codeRequested || isPhoneVerified || isBlocked || phoneStatus !== 'available') && styles.btnDisabled]} onPress={handleRequestCode} disabled={codeRequested || isPhoneVerified || isBlocked || phoneStatus !== 'available'}>
                <Text style={styles.requestCodeText}>{isPhoneVerified ? '✔ Verificado' : timer > 0 ? formatTime(timer) : 'Pide Código'}</Text>
              </TouchableOpacity>
              <View style={styles.otpInputContainer}>
                <TextInput style={[styles.otpInput, otpError && styles.inputError, isPhoneVerified && styles.inputSuccess]} placeholder="- - - -" keyboardType="number-pad" maxLength={6} value={otpCode} onChangeText={handleOtpChange} editable={codeRequested && !isPhoneVerified && !isBlocked} />
                {isPhoneVerified && <Text style={styles.statusIconSuccess}>✔</Text>}
                {otpError && <Text style={styles.statusIconError}>✘</Text>}
              </View>
            </View>
          )}

          {!isLoginMode && (
            <>
              <View style={styles.divider} />

              {isBiometricBlocked ? (
                <View style={{ marginTop: 10, backgroundColor: '#fef2f2', padding: 15, borderRadius: 12, borderColor: '#ef4444', borderWidth: 1 }}>
                  <Text style={[styles.label, { color: '#b91c1c' }]}>Acceso Bloqueado</Text>
                  <Text style={{ color: '#991b1b', marginBottom: 15 }}>Has excedido el límite de intentos. Ingresa tu correo para recibir un QR de pago.</Text>
                  <TextInput style={[styles.rowInput, { backgroundColor: 'white', borderColor: '#fca5a5', borderWidth: 1, marginBottom: 15 }]} placeholder="tu@correo.com" keyboardType="email-address" autoCapitalize="none" value={diditUnlockEmail} onChangeText={setDiditUnlockEmail} />
                  <TouchableOpacity style={[styles.button, { backgroundColor: '#ef4444' }]} onPress={() => { if (!diditUnlockEmail.includes('@')) { Alert.alert('Error', 'Ingresa un correo válido.'); return; } setDiditEmailSent(true); Alert.alert('Correo Enviado', 'Te hemos enviado un correo con el QR.'); }}>
                    <Text style={styles.buttonText}>Enviar QR de Pago</Text>
                  </TouchableOpacity>
                  {__DEV__ && diditEmailSent && (
                    <View style={{ marginTop: 20, paddingTop: 20, borderTopWidth: 1, borderColor: '#fca5a5' }}>
                      <TouchableOpacity style={[styles.button, { backgroundColor: '#10b981' }]} onPress={async () => { const fullNumber = getFullNumber(); await unlockDiditWithPayment(fullNumber); setIsBiometricBlocked(false); setDiditEmailSent(false); setDiditDebt(0); Alert.alert('Pago Recibido', 'Intentos reiniciados.'); }}>
                        <Text style={styles.buttonText}>[SIMULAR PAGO DE QR]</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              ) : (
                <>
                  <View style={{ marginTop: 10 }} pointerEvents={isPhoneVerified ? 'auto' : 'none'}>
                    <Text style={styles.label}>2. Datos Personales (Scanner)</Text>
                    <Text style={styles.hint}>Los datos se leen automáticamente del código de barras del DNI. Asegurate que la cámara lo capte totalmente.</Text>
                    {__DEV__ && isPhoneVerified && (
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10, justifyContent: 'center', backgroundColor: '#fef3c7', padding: 8, borderRadius: 8 }}>
                        <Text style={{ fontWeight: 'bold', color: '#b45309', marginRight: 10 }}>[DEV] Forzar Falla Biometría:</Text>
                        <TouchableOpacity style={{ width: 40, height: 24, borderRadius: 12, backgroundColor: simulatedDiditFailure ? '#ef4444' : '#cbd5e1', justifyContent: 'center', alignItems: simulatedDiditFailure ? 'flex-end' : 'flex-start', padding: 2 }} onPress={() => setSimulatedDiditFailure(!simulatedDiditFailure)}>
                          <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: 'white' }} />
                        </TouchableOpacity>
                      </View>
                    )}
                    {!dniScanned && !isScanningDni && (
                      <TouchableOpacity style={[styles.button, { backgroundColor: isPhoneVerified ? '#1e3a8a' : '#d1d5db', marginBottom: 15 }]} onPress={handleMockScanDni} disabled={!isPhoneVerified}>
                        <Text style={[styles.buttonText, { fontSize: 16 }]}>📷 Escanear DNI (Barcode)</Text>
                      </TouchableOpacity>
                    )}
                    {isScanningDni && (
                      <View style={{ marginVertical: 15, alignItems: 'center' }}>
                        <ActivityIndicator size="large" color="#6366f1" />
                        <Text style={{ marginTop: 10, color: '#6366f1', fontWeight: 'bold' }}>Procesando DNI...</Text>
                      </View>
                    )}
                    {dniScanned && (
                      <View style={{ marginBottom: 15, padding: 10, backgroundColor: '#ecfdf5', borderRadius: 8, borderWidth: 1, borderColor: '#10b981' }}>
                        <Text style={{ color: '#10b981', fontWeight: 'bold', textAlign: 'center' }}>✅ DNI Leído Exitosamente</Text>
                      </View>
                    )}
                    <View style={styles.formRow}>
                      <View style={[styles.labelBox, !isPhoneVerified && { backgroundColor: '#94a3b8' }]}><Text style={styles.labelBoxText}>Nombre</Text></View>
                      <TextInput style={[styles.rowInput, !isPhoneVerified ? styles.inputDisabled : { backgroundColor: '#eff6ff', borderColor: '#bfdbfe', borderWidth: 1 }]} placeholder="Nombre Leído" value={name} onChangeText={setName} editable={isPhoneVerified} />
                    </View>
                    <View style={styles.formRow}>
                      <View style={[styles.labelBox, !isPhoneVerified && { backgroundColor: '#94a3b8' }]}><Text style={styles.labelBoxText}>DNI</Text></View>
                      <TextInput style={[styles.rowInput, !isPhoneVerified ? styles.inputDisabled : { backgroundColor: '#eff6ff', borderColor: '#bfdbfe', borderWidth: 1 }]} placeholder="DNI Leído" value={dni} onChangeText={setDni} editable={isPhoneVerified} />
                    </View>
                    <View style={styles.formRow}>
                      <View style={[styles.labelBox, !isPhoneVerified && { backgroundColor: '#94a3b8' }]}><Text style={styles.labelBoxText}>Fec. Nac.</Text></View>
                      <TextInput style={[styles.rowInput, !isPhoneVerified ? styles.inputDisabled : { backgroundColor: '#eff6ff', borderColor: '#bfdbfe', borderWidth: 1 }]} placeholder="DD/MM/AAAA" value={birthDate} onChangeText={handleDateChange} editable={isPhoneVerified} />
                    </View>
                    <View style={styles.formRow}>
                      <View style={[styles.labelBox, !isPhoneVerified && { backgroundColor: '#94a3b8' }]}><Text style={styles.labelBoxText}>Trámite</Text></View>
                      <TextInput style={[styles.rowInput, !isPhoneVerified ? styles.inputDisabled : { backgroundColor: '#eff6ff', borderColor: '#bfdbfe', borderWidth: 1 }]} placeholder="Número de Trámite" value={tramite} onChangeText={setTramite} editable={isPhoneVerified} />
                    </View>
                  </View>

                  <View style={styles.divider} />

                  <View style={{ marginTop: 10 }} pointerEvents={dniScanned ? 'auto' : 'none'}>
                    <Text style={[styles.label, { color: dniScanned ? '#1e293b' : '#94a3b8' }]}>3. Perfil Público</Text>
                    <Text style={[styles.hint, { color: password.length === 0 ? '#94a3b8' : passwordValid ? '#10b981' : '#ef4444' }]}>La contraseña debe tener al menos 6 caracteres, una mayúscula y un número.</Text>
                    <View style={styles.formRow}>
                      <View style={[styles.labelBox, (!dniScanned || isBlocked || isIdentityVerified) && { backgroundColor: '#94a3b8' }]}><Text style={styles.labelBoxText}>Usuario</Text></View>
                      <TextInput style={[styles.rowInput, !dniScanned || isBlocked || isIdentityVerified ? styles.inputDisabled : { backgroundColor: '#eff6ff', borderColor: '#bfdbfe', borderWidth: 1 }, { flex: 1 }]} placeholder="Ej: carlitos99" value={alias} onChangeText={setAlias} editable={dniScanned && !isBlocked && !isIdentityVerified} autoCapitalize="none" />
                    </View>
                    {!isUnderAgeParentalLink && (
                      <View style={styles.formRow}>
                        <View style={[styles.labelBox, (!dniScanned || isBlocked || isIdentityVerified) && { backgroundColor: '#94a3b8' }]}><Text style={styles.labelBoxText}>CUIT/CUIL</Text></View>
                        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <TextInput
                            style={[styles.rowInput, !dniScanned || isBlocked || isIdentityVerified ? styles.inputDisabled : {}, { flex: 2, textAlign: 'center', fontSize: 14, fontWeight: '800', paddingVertical: 14, paddingHorizontal: 6 }]}
                            value={cuitPrefix}
                            onChangeText={setCuitPrefix}
                            keyboardType="number-pad"
                            maxLength={2}
                            placeholder="--"
                            placeholderTextColor="#94a3b8"
                            editable={dniScanned && !isBlocked && !isIdentityVerified}
                          />
                          <Text style={{ fontSize: 16, fontWeight: '800', color: '#94a3b8' }}>-</Text>
                          <View style={[styles.rowInput, !dniScanned || isBlocked || isIdentityVerified ? styles.inputDisabled : {}, { flex: 8, justifyContent: 'center', paddingVertical: 14, paddingHorizontal: 6 }]}>
                            <Text style={{ fontSize: 15, fontWeight: '700', color: '#0f172a', letterSpacing: 2, fontFamily: 'monospace', textAlign: 'center' }}>
                              {(dni || '00000000').replace(/[^0-9]/g, '').slice(0, 8) || '????????'}
                            </Text>
                          </View>
                          <Text style={{ fontSize: 16, fontWeight: '800', color: '#94a3b8' }}>-</Text>
                          <TextInput
                            style={[styles.rowInput, !dniScanned || isBlocked || isIdentityVerified ? styles.inputDisabled : {}, { flex: 1, textAlign: 'center', fontSize: 14, fontWeight: '800', paddingVertical: 14, paddingHorizontal: 6 }]}
                            value={cuitCheckDigit}
                            onChangeText={(t) => {
                              const digit = t.replace(/[^0-9]/g, '').slice(0, 1);
                              setCuitCheckDigit(digit);
                            }}
                            onBlur={() => {
                              if (!cuitCheckDigit && computedCheckDigit !== null) {
                                setCuitCheckDigit(String(computedCheckDigit));
                              }
                            }}
                            keyboardType="number-pad"
                            maxLength={1}
                            placeholder="-"
                            placeholderTextColor="#94a3b8"
                            editable={dniScanned && !isBlocked && !isIdentityVerified}
                          />
                        </View>
                      </View>
                    )}
                    <View style={styles.formRow}>
                      <View style={[styles.labelBox, (!dniScanned || isBlocked || isIdentityVerified) && { backgroundColor: '#94a3b8' }]}><Text style={styles.labelBoxText}>Contraseña</Text></View>
                      <View style={{ flex: 1, position: 'relative', justifyContent: 'center' }}>
                        <TextInput style={[styles.rowInput, !dniScanned || isBlocked || isIdentityVerified ? styles.inputDisabled : { backgroundColor: '#eff6ff', borderColor: '#bfdbfe', borderWidth: 1 }, { paddingRight: 45 }]} placeholder="Contraseña" secureTextEntry={!showPassword} value={password} onChangeText={setPassword} editable={dniScanned && !isBlocked && !isIdentityVerified} />
                        <TouchableOpacity style={{ position: 'absolute', right: 15 }} onPress={() => setShowPassword(!showPassword)}>
                          <Ionicons name={showPassword ? "eye-off" : "eye"} size={22} color="#9ca3af" />
                        </TouchableOpacity>
                      </View>
                    </View>
                    <View style={styles.formRow}>
                      <View style={[styles.labelBox, (!dniScanned || isBlocked || isIdentityVerified) && { backgroundColor: '#94a3b8' }]}><Text style={styles.labelBoxText}>Repetir</Text></View>
                      <View style={{ flex: 1, position: 'relative', justifyContent: 'center' }}>
                        <TextInput style={[styles.rowInput, !dniScanned || isBlocked || isIdentityVerified ? styles.inputDisabled : { backgroundColor: '#eff6ff', borderColor: '#bfdbfe', borderWidth: 1 }, { paddingRight: 45, marginBottom: 0 }]} placeholder="Contraseña" secureTextEntry={!showConfirmPassword} value={confirmPassword} onChangeText={setConfirmPassword} editable={dniScanned && !isBlocked && !isIdentityVerified} />
                        <TouchableOpacity style={{ position: 'absolute', right: 15 }} onPress={() => setShowConfirmPassword(!showConfirmPassword)}>
                          <Ionicons name={showConfirmPassword ? "eye-off" : "eye"} size={22} color="#9ca3af" />
                        </TouchableOpacity>
                        {dniScanned && confirmPassword.length > 0 && (
                          <Text style={{ position: 'absolute', right: 42, fontSize: 20, color: password === confirmPassword ? '#10b981' : '#ef4444' }}>
                            {password === confirmPassword ? '✔' : '✘'}
                          </Text>
                        )}
                      </View>
                    </View>
                    <TouchableOpacity style={[styles.termsRow, !dniScanned && { opacity: 0.5 }]} onPress={handleTermsCheck} disabled={!dniScanned}>
                      <View style={[styles.checkbox, termsAccepted && styles.checkboxChecked, !dniScanned && { borderColor: '#d1d5db' }]}>
                        {termsAccepted && <Text style={styles.checkboxTick}>✓</Text>}
                      </View>
                      <Text style={[styles.termsText, !dniScanned && { color: '#9ca3af', textDecorationLine: 'none' }]}>Acepto los Términos y Condiciones del Servicio</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </>
          )}

        </View>

        {!isLoginMode && (
          <>
            {!isIdentityVerified && (isLoginMode || !isUnderAgeParentalLink) && (
              <View style={{ marginTop: 20 }}>
                <TouchableOpacity
                  style={[styles.button, (isLoginMode ? phoneStatus !== 'available' || loginPassword.length === 0 : !canValidateIdentity || isIdentityValidating || !passwordValid || password !== confirmPassword) ? styles.buttonDisabled : { backgroundColor: '#10b981' }]}
                  onPress={handleAccess}
                  disabled={isLoginMode ? phoneStatus !== 'available' || loginPassword.length === 0 : !canValidateIdentity || isIdentityValidating || !passwordValid || password !== confirmPassword}
                >
                  <Text style={styles.buttonText}>
                    {isLoginMode ? 'Ingresar a mi cuenta' : isIdentityValidating ? 'Buscando con Didit.me...' : 'Validar mi Identidad'}
                  </Text>
                </TouchableOpacity>
                {!isLoginMode && (
                  <Text style={styles.disclaimer}>Aviso de Seguridad: El registro se valida por única vez. Tienes 2 intentos gratuitos de validación. A partir del 3er intento, cada validación tendrá un costo de $1 USD.</Text>
                )}
                {isLoginMode && isUnderAgeParentalLink && (
                  <Text style={[styles.hint, { color: '#0369a1', marginTop: 10, textAlign: 'center' }]}>ℹ️ Esta es una cuenta de Menor vinculada a un Adulto responsable.</Text>
                )}
              </View>
            )}

            {isIdentityVerified && (
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 10, width: '100%' }}>
                <TouchableOpacity style={[styles.button, { flex: 1, width: 'auto', backgroundColor: '#ef4444', paddingVertical: 15 }]} onPress={() => { setIsIdentityVerified(false); setDniScanned(false); setName(''); setDni(''); setTramite(''); setBirthDate(''); setAlias(''); setCuitPrefix(''); setCuitCheckDigit(''); setTermsAccepted(false); }}>
                  <Text style={[styles.buttonText, { fontSize: 16 }]}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.button, { flex: 1, width: 'auto', backgroundColor: '#1e3a8a', paddingVertical: 15 }]} onPress={handleFinalRegister} disabled={isUnderAgeParentalLink && pendingTutorStatus !== 'sent'}>
                  <Text style={[styles.buttonText, { fontSize: 16 }]}>Crear cuenta</Text>
                </TouchableOpacity>
              </View>
            )}

            {isUnderAgeParentalLink && (!isLoginMode || needsParentLinking) && pendingTutorStatus !== 'sent' && (
              <View style={{ marginTop: 15, padding: 15, backgroundColor: '#f0f9ff', borderRadius: 10, borderWidth: 1, borderColor: '#bae6fd' }}>
                <Text style={[styles.label, { color: '#0369a1' }]}>👨‍👩‍👧‍👦 {isLoginMode ? 'Asociar Adulto Responsable' : 'Vincular Tutor'}</Text>
                {pendingTutorStatus === 'rejected' && (
                  <Text style={{ fontSize: 13, color: '#0369a1', marginBottom: 10, fontWeight: 'bold', textAlign: 'center' }}>¡Ups! Se produjo un problema con la solicitud. Vuelve a intentarlo:</Text>
                )}
                <Text style={{ fontSize: 12, color: '#0c4a6e', marginBottom: 10 }}>Ingresa el número de teléfono oficial de la cuenta de tu adulto responsable.</Text>
                <TextInput style={[styles.input, isIdentityVerified && !isLoginMode ? styles.inputDisabled : null]} placeholder="11 4444 5555" value={parentPhone} onChangeText={t => setParentPhone(t.replace(/[^0-9]/g, ''))} keyboardType="numeric" editable={!(isIdentityVerified && !isLoginMode)} />
                <TouchableOpacity style={[styles.button, { marginTop: 10, backgroundColor: '#3b82f6' }]} onPress={() => { if (parentPhone.length < 8) { Alert.alert('Error', 'Ingresa un número válido'); return; } if (isLoginMode) { setPendingTutorStatus('confirming'); } else { setIsIdentityVerified(true); Alert.alert('Tutor Validado', 'Ahora puedes finalizar el registro. Se enviará una solicitud de aprobación a tu tutor al crear la cuenta.'); } }}>
                  <Text style={styles.buttonText}>{isLoginMode ? 'Solicitar Vinculación' : 'Validar Tutor y Continuar'}</Text>
                </TouchableOpacity>
              </View>
            )}
          </>
        )}

        {isLoginMode && phoneStatus === 'available' && (
          <TouchableOpacity style={[styles.button, { backgroundColor: '#1e3a8a', marginTop: 15 }]} onPress={handleAccess}>
            <Text style={styles.buttonText}>Ingresar</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity onPress={toggleMode} style={{ marginTop: 15, alignItems: 'center' }}>
          <Text style={{ color: '#2563eb', fontWeight: 'bold' }}>{isLoginMode ? '¿No tenés cuenta? Crear una' : '¿Ya tenés cuenta? Iniciar sesión'}</Text>
        </TouchableOpacity>
      </ScrollView>

      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', paddingTop: 60 }}>
          <View style={{ flex: 1, backgroundColor: 'white', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
              <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1e293b' }}>Seleccionar País</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={28} color="#64748b" />
              </TouchableOpacity>
            </View>
            <TextInput
              style={{ backgroundColor: '#f1f5f9', borderRadius: 12, padding: 14, fontSize: 15, marginBottom: 15, borderWidth: 1, borderColor: '#e2e8f0' }}
              placeholder="Buscar país..."
              value={countrySearch}
              onChangeText={(text) => {
                setCountrySearch(text);
                const lower = text.toLowerCase();
                setCountryList(COUNTRIES.filter(c => c.name.toLowerCase().includes(lower) || c.callingCode.includes(lower)));
              }}
              autoCapitalize="none"
            />
            <FlatList
              data={countryList}
              keyExtractor={(item) => item.code}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={{ flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 12, marginBottom: 4, backgroundColor: selectedCountry.code === item.code ? '#eff6ff' : 'transparent' }}
                  onPress={() => {
                    setSelectedCountry(item);
                    setModalVisible(false);
                    setCountrySearch('');
                    setCountryList(COUNTRIES);
                  }}
                >
                  <Text style={{ fontSize: 26, marginRight: 12 }}>{item.flag}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 16, fontWeight: '600', color: '#1e293b' }}>{item.name}</Text>
                    <Text style={{ fontSize: 13, color: '#64748b' }}>+{item.callingCode}</Text>
                  </View>
                  {selectedCountry.code === item.code && <Ionicons name="checkmark-circle" size={24} color="#1e3a8a" />}
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      <Modal visible={showPermissionModal} transparent animationType="slide">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 }}>
          <View style={{ backgroundColor: 'white', borderRadius: 24, padding: 24 }}>
            <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1e293b', marginBottom: 15, textAlign: 'center' }}>Permisos de Pago</Text>
            <Text style={{ color: '#64748b', textAlign: 'center', marginBottom: 20 }}>
              ¿Deseas configurar los permisos para que puedas solicitar pagos?
            </Text>
            <TouchableOpacity style={{ backgroundColor: '#1e3a8a', padding: 16, borderRadius: 12, alignItems: 'center', marginBottom: 10 }} onPress={handleAcceptPermission}>
              <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 16 }}>Sí, configurar</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => { setShowPermissionModal(false); if (pendingPermissionAction) pendingPermissionAction(); }}>
              <Text style={{ textAlign: 'center', color: '#94a3b8', fontWeight: 'bold' }}>Ahora no</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={showTermsModal} transparent animationType="fade">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 }}>
          <View style={{ backgroundColor: 'white', borderRadius: 24, padding: 24 }}>
            <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#1e293b', marginBottom: 10 }}>Términos y Condiciones</Text>
            <Text style={{ color: '#64748b', lineHeight: 22, marginBottom: 20 }}>
              Al aceptar, confirmas que los datos ingresados son correctos y aceptas las políticas de uso de Paid for Me. 
              Los menores de 13 años requieren supervisión de un adulto responsable. 
              Las comisiones aplican según el tipo de membresía.
            </Text>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TouchableOpacity style={{ flex: 1, backgroundColor: '#ef4444', padding: 14, borderRadius: 12, alignItems: 'center' }} onPress={handleDenyTerms}>
                <Text style={{ color: 'white', fontWeight: 'bold' }}>Rechazar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={{ flex: 1, backgroundColor: '#10b981', padding: 14, borderRadius: 12, alignItems: 'center' }} onPress={handleAcceptTerms}>
                <Text style={{ color: 'white', fontWeight: 'bold' }}>Aceptar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={showTermsWarningModal} transparent animationType="fade">
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 }}>
          <View style={{ backgroundColor: 'white', borderRadius: 24, padding: 24 }}>
            <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#991b1b', marginBottom: 10, textAlign: 'center' }}>⚠️ Es necesario aceptar</Text>
            <Text style={{ color: '#64748b', textAlign: 'center', marginBottom: 20 }}>
              Para usar la app debes aceptar los términos y condiciones.
            </Text>
            <TouchableOpacity style={{ backgroundColor: '#1e3a8a', padding: 14, borderRadius: 12, alignItems: 'center', marginBottom: 10 }} onPress={handleAcceptTerms}>
              <Text style={{ color: 'white', fontWeight: 'bold' }}>Aceptar</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleDenyTermsFinal}>
              <Text style={{ textAlign: 'center', color: '#94a3b8' }}>Entendido, no acepto</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  container: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: 'bold', color: '#1e3a8a', textAlign: 'center', marginBottom: 5 },
  subtitle: { fontSize: 14, color: '#64748b', textAlign: 'center', marginBottom: 20 },
  formCard: { backgroundColor: 'white', borderRadius: 24, padding: 20, elevation: 2 },
  label: { fontSize: 14, fontWeight: 'bold', color: '#1e293b', marginBottom: 5, marginTop: 10 },
  hint: { fontSize: 12, color: '#94a3b8', marginBottom: 10 },
  phoneRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  countryPickerContainer: { backgroundColor: '#f1f5f9', padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  phoneInputContainer: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#f1f5f9', borderRadius: 12, paddingHorizontal: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  phoneInput: { flex: 1, paddingVertical: 12, fontSize: 16 },
  phoneStatusIcon: { color: '#10b981', fontSize: 18, marginLeft: 8 },
  phoneStatusIconError: { color: '#ef4444', fontSize: 18, marginLeft: 8 },
  otpRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  requestCodeBtn: { backgroundColor: '#1e3a8a', paddingVertical: 12, paddingHorizontal: 15, borderRadius: 12 },
  btnDisabled: { backgroundColor: '#94a3b8' },
  requestCodeText: { color: 'white', fontWeight: 'bold', fontSize: 14 },
  otpInputContainer: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#f1f5f9', borderRadius: 12, paddingHorizontal: 12, borderWidth: 1, borderColor: '#e2e8f0' },
  otpInput: { flex: 1, paddingVertical: 12, fontSize: 18, letterSpacing: 8, textAlign: 'center' },
  inputError: { borderColor: '#ef4444' },
  inputSuccess: { borderColor: '#10b981' },
  statusIconSuccess: { color: '#10b981', fontSize: 20, marginLeft: 8 },
  statusIconError: { color: '#ef4444', fontSize: 20, marginLeft: 8 },
  divider: { height: 1, backgroundColor: '#e2e8f0', marginVertical: 15 },
  formRow: { flexDirection: 'row', alignItems: 'stretch', gap: 10, marginBottom: 8 },
  labelBox: { backgroundColor: '#1e3a8a', paddingVertical: 14, paddingHorizontal: 12, borderRadius: 8, minWidth: 85, justifyContent: 'center', alignItems: 'center' },
  labelBoxText: { color: 'white', fontWeight: 'bold', fontSize: 12 },
  rowInput: { backgroundColor: '#f1f5f9', borderRadius: 12, padding: 14, fontSize: 15, borderWidth: 1, borderColor: '#e2e8f0', flex: 1 },
  checkbox: { width: 22, height: 22, borderRadius: 4, borderWidth: 2, borderColor: '#cbd5e1', alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  checkboxChecked: { backgroundColor: '#1e3a8a', borderColor: '#1e3a8a' },
  button: { padding: 16, borderRadius: 12, alignItems: 'center', elevation: 2 },
  buttonText: { color: 'white', fontWeight: 'bold', fontSize: 16 },
  buttonDisabled: { backgroundColor: '#d1d5db' },
  termsRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 15 },
  termsText: { color: '#64748b', fontSize: 13, flex: 1 },
  checkboxTick: { color: 'white', fontWeight: 'bold', fontSize: 14 },
  inputDisabled: { backgroundColor: '#e2e8f0', color: '#94a3b8' },
  disclaimer: { fontSize: 11, color: '#94a3b8', textAlign: 'center', marginTop: 12, lineHeight: 16, paddingHorizontal: 10 },
  input: { backgroundColor: '#f1f5f9', borderRadius: 12, padding: 14, fontSize: 15, borderWidth: 1, borderColor: '#e2e8f0' },
});
