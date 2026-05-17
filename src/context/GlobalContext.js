import React, { createContext, useState, useEffect, useContext, useCallback } from 'react';
import AsyncStorage from '../services/LocalStorage';
import { normalizePhone } from '../utils/phoneUtils';
import { notificationService } from '../services/notificationService';
import { logger } from '../utils/logger';
import { calculateAge } from '../utils/dateUtils';

const GlobalContext = createContext();

function getDemoUsers() {
  return {
    '+541122222222': {
      phoneNumber: '+541122222222', name: 'Guille Adulto', alias: 'GuilleAdulto',
      birthDate: '10/05/1985', dni: '20123456', password: '1234', age: 40,
      associatedMinors: ['+541122221111'], points: 500,
      pointsHistory: [
        { id: 'g1', type: 'earn', sign: '+', amount: 200, detail: 'Colaboraste con un pago', date: '05/01/2026' },
        { id: 'g2', type: 'earn', sign: '+', amount: 100, detail: 'Referido unido', date: '10/01/2026' },
        { id: 'g3', type: 'redeem', sign: '-', amount: 100, detail: 'Canje: 15% desc. mensualidad 2/2026', date: '15/01/2026' },
      ],
      pendingDiscount: true, membershipType: 'premium',
    },
    '+541122223333': {
      phoneNumber: '+541122223333', name: 'Lucas Adulto', alias: 'LucasAdulto',
      birthDate: '22/08/1990', dni: '30123456', password: '1234', age: 35, points: 300,
      pointsHistory: [
        { id: 'l1', type: 'earn', sign: '+', amount: 150, detail: 'Solicitud de pago enviada', date: '03/01/2026' },
        { id: 'l2', type: 'earn', sign: '+', amount: 50, detail: 'Colaboraste con un pago', date: '12/01/2026' },
      ],
      pendingDiscount: false, membershipType: 'standard',
    },
    '+549999999999': {
      phoneNumber: '+549999999999', name: 'Paid for Me', alias: 'PaidforMe',
      birthDate: '01/01/2020', dni: '00000000', password: 'admin', age: 99,
      membershipType: 'premium', points: 0, pendingDiscount: false,
    },
    '+541122221111': {
      phoneNumber: '+541122221111', name: 'Anita Menor', alias: 'AnitaMenor',
      birthDate: '20/03/2014', dni: '50123456', password: '1234', age: 12,
      parentPhone: '+541122222222', points: 200, membershipType: 'minor',
      pointsHistory: [
        { id: 'a1', type: 'earn', sign: '+', amount: 100, detail: 'Regalo de bienvenida', date: '10/01/2026' },
        { id: 'a2', type: 'earn', sign: '+', amount: 50, detail: 'Colaboraste con un pago', date: '12/01/2026' },
      ],
      pendingDiscount: false,
    },
  };
}

function getDemoRequests() {
  return [
    {
      id: 'r1', amount: 1500, concept: 'Cuota de la escuela', status: 'pending',
      payerPhone: '+541199998888', targetPhone: '+541122223333', toPhone: '+541199998888',
      date: '15/01/2026', paymentMethod: 'Efectivo',
    },
    {
      id: 'r2', amount: 800, concept: 'Merienda', status: 'paid',
      payerPhone: '+541199998888', targetPhone: '+541122223333', toPhone: '+541199998888',
      date: '10/01/2026', paymentDate: '10/01/2026', paymentMethod: 'Mercado Pago',
    },
  ];
}

export const GlobalProvider = ({ children, sessionExpired }) => {
  const [userProfile, setUserProfile] = useState(null);
  const [usersDb, setUsersDb] = useState({});
  const [globalRequests, setGlobalRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (sessionExpired) {
      setUserProfile(null);
    }
  }, [sessionExpired]);

  const DB_VERSION = '6';

  const addSystemNotification = async (phone, title, body) => {
    try {
      const updatedDb = { ...usersDb };
      const norm = normalizePhone(phone);
      const key = Object.keys(updatedDb).find(k => normalizePhone(k) === norm) || phone;
      if (updatedDb[key]) {
        if (!updatedDb[key].notificationInbox) updatedDb[key].notificationInbox = [];
        updatedDb[key].notificationInbox.push({
          id: Date.now().toString() + Math.random().toString(36).substr(2, 5),
          title, body,
          date: new Date().toLocaleString(),
          read: false
        });
        setUsersDb(updatedDb);
        await AsyncStorage.setItem('@users_db', JSON.stringify(updatedDb));
        if (userProfile && normalizePhone(userProfile.phoneNumber) === norm) {
          setUserProfile(updatedDb[key]);
          await AsyncStorage.setItem('@user_profile', JSON.stringify(updatedDb[key]));
        }
      }
    } catch (e) {
      logger.error('GlobalContext', 'Error añadiendo notificación', e);
    }
  };

  const processReferral = async (referrerPhone, newUserPhone) => {
    try {
      const updatedDb = { ...usersDb };
      const refNorm = normalizePhone(referrerPhone);
      const newNorm = normalizePhone(newUserPhone);
      const refKey = Object.keys(updatedDb).find(k => normalizePhone(k) === refNorm);
      const newKey = Object.keys(updatedDb).find(k => normalizePhone(k) === newNorm);
      if (!refKey || !newKey) return;
      const referrer = updatedDb[refKey];
      const newUser = updatedDb[newKey];
      const now = new Date().toLocaleString();

      // Referrer gets +50 points
      referrer.points = (referrer.points || 0) + 50;
      referrer.pointsHistory = [{
        id: Date.now().toString() + 'REF', type: 'earn', sign: '+', amount: 50,
        detail: `Referido unido: @${newUser.alias || 'Usuario'}`, date: now
      }, ...(referrer.pointsHistory || [])];
      addSystemNotification(refKey, '¡Genial!', `Tu amigo @${newUser.alias || 'Usuario'} se unió. ¡Sumaste 50 puntos!`);

      // Referred gets +50 points
      newUser.points = (newUser.points || 0) + 50;
      newUser.pointsHistory = [{
        id: Date.now().toString() + 'REFN', type: 'earn', sign: '+', amount: 50,
        detail: 'Regalo de bienvenida (Invitación)', date: now
      }, ...(newUser.pointsHistory || [])];

      if (newUser.age >= 13) {
        // Referred (≥13) gets 50% off first premium month, valid 30 days from registration
        const thirtyDaysFromRegistration = new Date();
        thirtyDaysFromRegistration.setDate(thirtyDaysFromRegistration.getDate() + 30);
        newUser.referralDiscountExpiry = thirtyDaysFromRegistration.toISOString();
        addSystemNotification(newKey, '¡Bienvenido!', 'Por unirte vía invitación, tenés 50% de descuento en tu primer mes Premium. Válido por 30 días.');
      } else {
        addSystemNotification(newKey, '¡Bienvenido!', 'Por unirte mediante un amigo, te regalamos 50 puntos.');
      }

      setUsersDb(updatedDb);
      await AsyncStorage.setItem('@users_db', JSON.stringify(updatedDb));
    } catch (e) {
      logger.error('GlobalContext', 'Error procesando referido', e);
    }
  };

  const checkAndProcessMigration = async (profile, db) => {
    if (!profile || !profile.birthDate) return profile;
    const age = calculateAge(profile.birthDate);
    if (age < 0 || age < 13) return profile;
    const wasMinor = profile.membershipType === 'minor' || profile.pendingTutor;
    if (!wasMinor) return profile;
    if (!profile.parentPhone) return profile;

    logger.info('Migration', `Graduación: ${profile.phoneNumber} cumplió 13 años.`);
    const updatedDb = { ...db };
    const myNorm = normalizePhone(profile.phoneNumber);
    const myKey = Object.keys(updatedDb).find(k => normalizePhone(k) === myNorm);
    if (!myKey) return profile;

    const tutorPhone = profile.parentPhone;
    const tutorNorm = normalizePhone(tutorPhone);
    const tutorKey = Object.keys(updatedDb).find(k => normalizePhone(k) === tutorNorm);
    if (tutorNorm === myNorm) return profile;

    delete updatedDb[myKey].parentPhone;
    delete updatedDb[myKey].pendingTutor;
    updatedDb[myKey].migrationNoticePending = true;
    updatedDb[myKey].membershipType = 'standard';

    if (tutorKey && updatedDb[tutorKey]) {
      if (updatedDb[tutorKey].associatedMinors) {
        updatedDb[tutorKey].associatedMinors = updatedDb[tutorKey].associatedMinors.filter(m => normalizePhone(m) !== myNorm);
      }
      if (!updatedDb[tutorKey].notificationInbox) updatedDb[tutorKey].notificationInbox = [];
      updatedDb[tutorKey].notificationInbox.push({
        id: 'GRAD_' + Date.now().toString(),
        title: 'Graduación de Menor',
        body: `${profile.alias || profile.name}, es ahora usuario pleno, la tutoría fue desvinculada automáticamente de tu cuenta.`,
        date: new Date().toLocaleString(), read: false
      });
    }
    setUsersDb(updatedDb);
    await AsyncStorage.setItem('@users_db', JSON.stringify(updatedDb));
    return { ...updatedDb[myKey] };
  };

  useEffect(() => {
    const loadState = async () => {
      try {
        const storedVersion = await AsyncStorage.getItem('@db_version');
        if (storedVersion !== DB_VERSION) {
          logger.info('GlobalContext', `DB desactualizada (${storedVersion} → ${DB_VERSION}). Limpiando...`);
          await AsyncStorage.removeItem('@users_db');
          await AsyncStorage.removeItem('@user_profile');
          await AsyncStorage.removeItem('@global_requests');
          await AsyncStorage.setItem('@db_version', DB_VERSION);
        }

        const profileStr = await AsyncStorage.getItem('@user_profile');
        if (profileStr) setUserProfile(JSON.parse(profileStr));

        let newDb = {};
        let dbNeedsSave = false;

        const dbStr = await AsyncStorage.getItem('@users_db');
        if (dbStr) {
          const oldDb = JSON.parse(dbStr);
          Object.keys(oldDb).forEach(key => {
            const norm = normalizePhone(key);
            const prefKey = `+54${norm}`;
            if (!newDb[prefKey]) {
              newDb[prefKey] = { ...oldDb[key], phoneNumber: prefKey };
            } else {
              const existing = newDb[prefKey];
              const incoming = oldDb[key];
              if (!existing.alias && incoming.alias) existing.alias = incoming.alias;
              if (!existing.parentPhone && incoming.parentPhone) existing.parentPhone = incoming.parentPhone;
              if ((existing.points || 0) < (incoming.points || 0)) existing.points = incoming.points;
              const existingIds = new Set((existing.pointsHistory || []).map(h => h.id));
              (incoming.pointsHistory || []).forEach(h => {
                if (!existingIds.has(h.id)) {
                  if (!existing.pointsHistory) existing.pointsHistory = [];
                  existing.pointsHistory.push(h);
                }
              });
              dbNeedsSave = true;
            }
          });
        }

        // Ensure demo users always exist in DB (don't overwrite existing)
        const demoUsers = getDemoUsers();
        Object.keys(demoUsers).forEach(demoKey => {
          const demoNorm = normalizePhone(demoKey);
          const existingKey = Object.keys(newDb).find(k => normalizePhone(k) === demoNorm);
          if (!existingKey) {
            newDb[demoKey] = demoUsers[demoKey];
            dbNeedsSave = true;
          }
        });

        // One-time: reset Lucas to standard
        const lucasNorm = normalizePhone('+541122223333');
        const lucasKey = Object.keys(newDb).find(k => normalizePhone(k) === lucasNorm);
        if (lucasKey && newDb[lucasKey]) {
          newDb[lucasKey] = { ...newDb[lucasKey], membershipType: 'standard' };
          dbNeedsSave = true;
        }

        if (dbNeedsSave) {
          await AsyncStorage.setItem('@users_db', JSON.stringify(newDb));
        }
        setUsersDb(newDb);

        // Seed demo requests if none exist
        const reqsStr = await AsyncStorage.getItem('@global_requests');
        if (!reqsStr) {
          const demoRequests = getDemoRequests();
          await AsyncStorage.setItem('@global_requests', JSON.stringify(demoRequests));
          setGlobalRequests(demoRequests);
        } else {
          setGlobalRequests(JSON.parse(reqsStr));
        }

        if (profileStr) {
          const prof = JSON.parse(profileStr);
          const meNorm = normalizePhone(prof.phoneNumber);
          const meKey = Object.keys(newDb).find(k => normalizePhone(k) === meNorm);
          if (meKey && newDb[meKey]) {
            const migratedProfile = await checkAndProcessMigration(newDb[meKey], newDb);
            setUserProfile(migratedProfile);
            await AsyncStorage.setItem('@user_profile', JSON.stringify(migratedProfile));
          }
        }
      } catch (error) {
        logger.error('GlobalContext', 'Error cargando estado', error);
      } finally {
        setLoading(false);
      }
    };
    loadState();
  }, []);

  const updateProfile = async (newProfileData) => {
    try {
      const updatedProfile = { ...userProfile, ...newProfileData };
      setUserProfile(updatedProfile);
      await AsyncStorage.setItem('@user_profile', JSON.stringify(updatedProfile));
      if (updatedProfile.phoneNumber) {
        const updatedDb = { ...usersDb };
        const currentNormal = normalizePhone(updatedProfile.phoneNumber);
        const dbKey = Object.keys(updatedDb).find(k => normalizePhone(k) === currentNormal) || updatedProfile.phoneNumber;
        updatedDb[dbKey] = updatedProfile;
        setUsersDb(updatedDb);
        await AsyncStorage.setItem('@users_db', JSON.stringify(updatedDb));
      }
    } catch (error) {
      logger.error('GlobalContext', 'Error sincronizando perfil', error);
    }
  };

  const addRequesterPoints = async (requesterPhone) => {
    try {
      const updatedDb = { ...usersDb };
      const now = new Date().toLocaleString();
      const norm = normalizePhone(requesterPhone);
      const key = Object.keys(updatedDb).find(k => normalizePhone(k) === norm);
      if (key) {
        updatedDb[key].points = (parseInt(updatedDb[key].points, 10) || 0) + 2;
        if (!updatedDb[key].pointsHistory) updatedDb[key].pointsHistory = [];
        updatedDb[key].pointsHistory.unshift({
          id: Date.now().toString() + 'R', type: 'earn', sign: '+', amount: 2,
          detail: 'Solicitud de pago enviada', date: now
        });
        await AsyncStorage.setItem('@users_db', JSON.stringify(updatedDb));
        if (userProfile && normalizePhone(userProfile.phoneNumber) === norm) {
          setUserProfile(updatedDb[key]);
          await AsyncStorage.setItem('@user_profile', JSON.stringify(updatedDb[key]));
        }
      }
    } catch (error) {
      logger.error('GlobalContext', 'Error sumando puntos al solicitante', error);
    }
  };

  const addPayerPoints = async (payerPhone) => {
    try {
      const updatedDb = { ...usersDb };
      const now = new Date().toLocaleString();
      const norm = normalizePhone(payerPhone);
      const key = Object.keys(updatedDb).find(k => normalizePhone(k) === norm);
      if (key) {
        updatedDb[key].points = (parseInt(updatedDb[key].points, 10) || 0) + 3;
        if (!updatedDb[key].pointsHistory) updatedDb[key].pointsHistory = [];
        updatedDb[key].pointsHistory.unshift({
          id: Date.now().toString() + 'C', type: 'earn', sign: '+', amount: 3,
          detail: 'Colaboraste con un pago', date: now
        });
        await AsyncStorage.setItem('@users_db', JSON.stringify(updatedDb));
        if (userProfile && normalizePhone(userProfile.phoneNumber) === norm) {
          setUserProfile(updatedDb[key]);
          await AsyncStorage.setItem('@user_profile', JSON.stringify(updatedDb[key]));
        }
      }
    } catch (error) {
      logger.error('GlobalContext', 'Error sumando puntos al pagador', error);
    }
  };

  const deductPoints = async (phone, amountToDeduct, deductionDetail) => {
    try {
      const intsToDeduct = parseInt(amountToDeduct, 10);
      const updatedDb = { ...usersDb };
      const sessionKey = Object.keys(updatedDb).find(k => normalizePhone(k) === normalizePhone(phone));
      if (sessionKey && (parseInt(updatedDb[sessionKey].points, 10) || 0) >= intsToDeduct) {
        updatedDb[sessionKey].points = parseInt(updatedDb[sessionKey].points, 10) - intsToDeduct;
        if (!updatedDb[sessionKey].pointsHistory) updatedDb[sessionKey].pointsHistory = [];
        updatedDb[sessionKey].pointsHistory.unshift({
          id: Date.now().toString() + 'D', type: 'redeem', sign: '-',
          amount: intsToDeduct, detail: deductionDetail, date: new Date().toLocaleString()
        });
        setUsersDb(updatedDb);
        await AsyncStorage.setItem('@users_db', JSON.stringify(updatedDb));
        if (userProfile && normalizePhone(userProfile.phoneNumber) === normalizePhone(phone)) {
          setUserProfile(updatedDb[sessionKey]);
          await AsyncStorage.setItem('@user_profile', JSON.stringify(updatedDb[sessionKey]));
        }
        return true;
      }
      return false;
    } catch (e) {
      logger.error('GlobalContext', 'Fallo deduciendo puntos', e);
      return false;
    }
  };

  const transferPoints = async (toPhone, amountStr) => {
    try {
      const amount = parseInt(amountStr, 10);
      if (isNaN(amount) || amount <= 0) return { success: false, msg: 'Monto inválido' };
      const myNorm = normalizePhone(userProfile?.phoneNumber);
      const toNorm = normalizePhone(toPhone);
      const updatedDb = { ...usersDb };
      const myKey = Object.keys(updatedDb).find(k => normalizePhone(k) === myNorm);
      const toKey = Object.keys(updatedDb).find(k => normalizePhone(k) === toNorm);
      if (!myKey || (parseInt(updatedDb[myKey].points, 10) || 0) < amount) {
        return { success: false, msg: 'No tienes puntos suficientes' };
      }
      if (!toKey) return { success: false, msg: 'El usuario destino no existe' };
      const now = new Date().toLocaleString();
      updatedDb[myKey].points = (parseInt(updatedDb[myKey].points, 10) || 0) - amount;
      if (!updatedDb[myKey].pointsHistory) updatedDb[myKey].pointsHistory = [];
      updatedDb[myKey].pointsHistory.unshift({
        id: Date.now().toString() + 'S', type: 'transfer', sign: '-', amount,
        detail: `Enviados a ${toPhone}`, date: now
      });
      updatedDb[toKey].points = (parseInt(updatedDb[toKey].points, 10) || 0) + amount;
      if (!updatedDb[toKey].pointsHistory) updatedDb[toKey].pointsHistory = [];
      updatedDb[toKey].pointsHistory.unshift({
        id: Date.now().toString() + 'R', type: 'transfer', sign: '+', amount,
        detail: `Recibidos de ${normalizePhone(userProfile.phoneNumber)}`, date: now
      });
      setUsersDb(updatedDb);
      await AsyncStorage.setItem('@users_db', JSON.stringify(updatedDb));
      setUserProfile(updatedDb[myKey]);
      await AsyncStorage.setItem('@user_profile', JSON.stringify(updatedDb[myKey]));
      return { success: true, msg: 'Transferencia completada' };
    } catch (e) {
      logger.error('GlobalContext', 'Error en transferencia P2P', e);
      return { success: false, msg: 'Error de red' };
    }
  };

  const saveRequests = async (newRequests) => {
    try {
      setGlobalRequests(newRequests);
      await AsyncStorage.setItem('@global_requests', JSON.stringify(newRequests));
    } catch (error) {
      logger.error('GlobalContext', 'Error guardando historial', error);
    }
  };

  const addRequest = async (request) => {
    const newReqs = [request, ...globalRequests];
    await saveRequests(newReqs);
  };

  const updateRequestStatus = async (reqId, newStatus) => {
    let updatedReq = null;
    const newReqs = globalRequests.map(req => {
      if (req.id === reqId) {
        updatedReq = { ...req, status: newStatus, paymentDate: newStatus === 'paid' ? new Date().toLocaleString() : null };
        return updatedReq;
      }
      return req;
    });
    await saveRequests(newReqs);

    if (updatedReq && updatedReq.type === 'premium_subscription' && newStatus === 'paid') {
      const payerNorm = normalizePhone(updatedReq.payerPhone || updatedReq.fromPhone);
      const updatedDb = { ...usersDb };
      Object.keys(updatedDb).forEach(key => {
        if (normalizePhone(key) === payerNorm) {
          updatedDb[key] = { ...updatedDb[key], membershipType: 'premium' };
        }
      });
      setUsersDb(updatedDb);
      await AsyncStorage.setItem('@users_db', JSON.stringify(updatedDb));
      if (userProfile && normalizePhone(userProfile.phoneNumber) === payerNorm) {
        const updatedProfile = { ...userProfile, membershipType: 'premium' };
        setUserProfile(updatedProfile);
        await AsyncStorage.setItem('@user_profile', JSON.stringify(updatedProfile));
      }
    }
  };

  const getDiditStatus = async (phone) => {
    try {
      const stored = await AsyncStorage.getItem('@didit_status');
      const statusData = stored ? JSON.parse(stored) : {};
      const norm = normalizePhone(phone);
      return statusData[norm] || { attempts: 0, debt: 0, isBlocked: false };
    } catch (e) {
      return { attempts: 0, debt: 0, isBlocked: false };
    }
  };

  const recordDiditAttempt = async (phone, isSuccess, isMismatch) => {
    try {
      const stored = await AsyncStorage.getItem('@didit_status');
      const statusData = stored ? JSON.parse(stored) : {};
      const norm = normalizePhone(phone);
      const record = statusData[norm] || { attempts: 0, debt: 0, isBlocked: false };
      record.attempts += 1;
      if (record.attempts === 3) record.debt = 1;
      if (record.attempts === 4) record.debt = 2;
      if (record.attempts === 5) record.debt = 3;
      if (record.attempts >= 6) { record.debt = 4; record.isBlocked = true; }
      statusData[norm] = record;
      await AsyncStorage.setItem('@didit_status', JSON.stringify(statusData));
      return { success: isSuccess && !isMismatch, newDebt: record.debt, isBlocked: record.isBlocked, attempts: record.attempts };
    } catch (e) {
      logger.error('GlobalContext', 'Error en recordDiditAttempt', e);
      return { success: false, newDebt: 0, isBlocked: false, attempts: 0 };
    }
  };

  const unlockDiditWithPayment = async (phone) => {
    try {
      const stored = await AsyncStorage.getItem('@didit_status');
      const statusData = stored ? JSON.parse(stored) : {};
      const norm = normalizePhone(phone);
      statusData[norm] = { attempts: 0, debt: 0, isBlocked: false };
      await AsyncStorage.setItem('@didit_status', JSON.stringify(statusData));
      return true;
    } catch (e) {
      logger.error('GlobalContext', 'Error en unlockDiditWithPayment', e);
      return false;
    }
  };

  const registerNewUser = async (userData) => {
    try {
      const updatedDb = { ...usersDb };
      const norm = normalizePhone(userData.phoneNumber);
      const dbKey = `+54${norm}`;
      updatedDb[dbKey] = { ...userData, phoneNumber: dbKey };
      setUsersDb(updatedDb);
      await AsyncStorage.setItem('@users_db', JSON.stringify(updatedDb));
      if (userProfile && normalizePhone(userProfile.phoneNumber) === norm) {
        setUserProfile(updatedDb[dbKey]);
        await AsyncStorage.setItem('@user_profile', JSON.stringify(updatedDb[dbKey]));
      }
      return true;
    } catch (e) {
      logger.error('GlobalContext', 'Error registrando usuario', e);
      return false;
    }
  };

  const requestTutorLink = async (minorPhone, tutorPhone) => {
    try {
      const updatedDb = { ...usersDb };
      const minorNorm = normalizePhone(minorPhone);
      const minorKey = Object.keys(updatedDb).find(k => normalizePhone(k) === minorNorm);
      if (minorKey) {
        if (updatedDb[minorKey].parentPhone) {
          return { success: true, alreadyLinked: true };
        }
        updatedDb[minorKey].pendingTutor = { phone: tutorPhone, status: 'pending' };
        setUsersDb(updatedDb);
        await AsyncStorage.setItem('@users_db', JSON.stringify(updatedDb));
        return { success: true };
      }
      return { success: false, msg: 'Usuario no encontrado' };
    } catch (e) {
      logger.error('GlobalContext', 'Error solicitando tutor', e);
      return { success: false, msg: 'Error de servidor' };
    }
  };

  const approveTutorRequest = async (minorPhone) => {
    try {
      const updatedDb = { ...usersDb };
      const minorNorm = normalizePhone(minorPhone);
      Object.keys(updatedDb).forEach(key => {
        if (normalizePhone(key) === minorNorm) {
          updatedDb[key].parentPhone = userProfile.phoneNumber;
          delete updatedDb[key].pendingTutor;
        }
      });
      const updatedProfile = { ...userProfile };
      if (!updatedProfile.associatedMinors) updatedProfile.associatedMinors = [];
      if (!updatedProfile.associatedMinors.includes(minorNorm)) {
        updatedProfile.associatedMinors.push(minorNorm);
      }
      const tutorNorm = normalizePhone(userProfile.phoneNumber);
      const tutorKey = Object.keys(updatedDb).find(k => normalizePhone(k) === tutorNorm) || userProfile.phoneNumber;
      updatedDb[tutorKey] = updatedProfile;
      setUsersDb(updatedDb);
      await AsyncStorage.setItem('@users_db', JSON.stringify(updatedDb));
      setUserProfile(updatedProfile);
      await AsyncStorage.setItem('@user_profile', JSON.stringify(updatedProfile));
      logger.info('GlobalContext', `Handshake exitoso: Tutor ${tutorNorm} -> Menor ${minorNorm}`);
    } catch (error) {
      logger.error('GlobalContext', 'Error approveTutorRequest', error);
    }
  };

  const redeemMonthlyDiscount = async () => {
    try {
      const COST = 100;
      if (!userProfile || (userProfile.points || 0) < COST) {
        return { success: false, msg: 'Saldo de puntos insuficiente.' };
      }
      if (userProfile.pendingDiscount) {
        return { success: false, msg: 'Ya tienes un descuento pendiente. Podrás canjear de nuevo una vez utilizado.' };
      }
      const now = new Date();
      const nextMonth = `${now.getMonth() + 2}/${now.getFullYear()}`;
      const updatedProfile = {
        ...userProfile,
        points: userProfile.points - COST,
        pendingDiscount: true,
        discountAppliedMonth: nextMonth,
        pointsHistory: [{
          id: Date.now().toString(), type: 'redeem', amount: COST, sign: '-',
          detail: `Canje: 15% desc. mensualidad ${nextMonth}`,
          date: new Date().toLocaleDateString()
        }, ...(userProfile.pointsHistory || [])]
      };
      await updateProfile(updatedProfile);
      return { success: true };
    } catch (error) {
      logger.error('GlobalContext', 'Error en canje de puntos', error);
      return { success: false, msg: 'Error de servidor' };
    }
  };

  const consumeMonthlyDiscount = async () => {
    try {
      if (userProfile && userProfile.pendingDiscount) {
        await updateProfile({ ...userProfile, pendingDiscount: false, discountAppliedMonth: null });
      }
    } catch (error) {
      logger.error('GlobalContext', 'Error consumiendo descuento', error);
    }
  };

  const changePassword = async (currentPassword, newPassword) => {
    try {
      if (userProfile.password !== currentPassword) {
        return { success: false, msg: 'La contraseña actual no es correcta.' };
      }
      await updateProfile({ password: newPassword });
      await addSystemNotification(
        userProfile.phoneNumber,
        'Contraseña Actualizada',
        'Tu contraseña ha sido cambiada exitosamente.'
      );
      return { success: true };
    } catch (e) {
      logger.error('GlobalContext', 'Error cambiando contraseña', e);
      return { success: false, msg: 'Error al cambiar la contraseña.' };
    }
  };

  return (
    <GlobalContext.Provider value={{
      userProfile, usersDb, updateProfile,
      addRequesterPoints, addPayerPoints, deductPoints, transferPoints,
      globalRequests, addRequest, updateRequestStatus, saveRequests,
      approveTutorRequest, registerNewUser, requestTutorLink,
      getDiditStatus, recordDiditAttempt, unlockDiditWithPayment,
      redeemMonthlyDiscount, consumeMonthlyDiscount,
      processReferral, addSystemNotification, loading,
      changePassword
    }}>
      {children}
    </GlobalContext.Provider>
  );
};

export const useGlobalContext = () => {
  const context = useContext(GlobalContext);
  if (!context) {
    throw new Error('useGlobalContext debe usarse DENTRO de un GlobalProvider');
  }
  return context;
};
