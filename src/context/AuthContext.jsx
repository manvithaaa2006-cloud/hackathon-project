import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { db, uid } from '../lib/db.js';
import { farmerByUserId, verifierByUserId } from '../lib/service.js';
import { resolveTownCoords } from '../lib/geo.js';
import { sanitizePhone } from '../lib/otp.js';

const AuthContext = createContext(null);

const SESSION_KEY = 'farmlink.session';

export function AuthProvider({ children }) {
  const [userId, setUserId] = useState(() => {
    try {
      return localStorage.getItem(SESSION_KEY) || null;
    } catch {
      return null;
    }
  });
  const [, force] = useState(0);

  // Re-render subscribers whenever the underlying store changes
  // (e.g. profile edit, farmer record creation).
  useEffect(() => db.subscribe(() => force((n) => n + 1)), []);

  useEffect(() => {
    try {
      if (userId) localStorage.setItem(SESSION_KEY, userId);
      else localStorage.removeItem(SESSION_KEY);
    } catch {
      /* ignore */
    }
  }, [userId]);

  const user = userId ? db.get('users', userId) : null;
  const role = user?.role || null;
  const farmerProfile = user && role === 'farmer' ? farmerByUserId(user.id) : null;
  const verifierProfile =
    user && role === 'employee'
      ? (user.verifierId ? db.get('verifiers', user.verifierId) : null) || verifierByUserId(user.id)
      : null;

  const login = useCallback((email, password) => {
    const found = db
      .list('users')
      .find((u) => u.email.toLowerCase() === String(email).trim().toLowerCase());
    if (!found || found.password !== password) return { ok: false, error: 'invalid' };
    setUserId(found.id);
    return { ok: true, user: found };
  }, []);

  /** Look a user up by mobile number (used by the phone + OTP flow). */
  const findUserByPhone = useCallback((phone) => {
    const target = sanitizePhone(phone);
    if (!target) return null;
    return db.list('users').find((u) => sanitizePhone(u.phone) === target) || null;
  }, []);

  /** Sign in with a verified mobile number (no password — OTP already proved ownership). */
  const loginByPhone = useCallback(
    (phone) => {
      const found = findUserByPhone(phone);
      if (!found) return { ok: false, error: 'notFound' };
      setUserId(found.id);
      return { ok: true, user: found };
    },
    [findUserByPhone]
  );

  const register = useCallback((payload) => {
    const email = String(payload.email).trim().toLowerCase();
    if (db.list('users').some((u) => u.email.toLowerCase() === email)) {
      return { ok: false, error: 'exists' };
    }
    if (!payload.password || payload.password.length < 6) {
      return { ok: false, error: 'weakPassword' };
    }

    const newUser = db.add('users', {
      role: payload.role,
      name: payload.name.trim(),
      email,
      password: payload.password,
      phone: payload.phone?.trim() || '',
      language: payload.language || 'kn',
      village: payload.village?.trim() || '',
      district: payload.district?.trim() || '',
      // Trust layer: new buyers start unverified until their first clean handover.
      verified: payload.role !== 'buyer',
      createdAt: new Date().toISOString(),
      avatarPrompt:
        payload.role === 'farmer'
          ? 'Indian farmer standing in a green field, portrait photo'
          : 'Indian person with a bag of fresh vegetables, portrait photo',
    });

    if (payload.role === 'farmer') {
      const coords = resolveTownCoords(payload.village, payload.district);
      db.add('farmers', {
        id: uid('f'),
        userId: newUser.id,
        farmName: payload.farmName?.trim() || `${payload.name.split(' ')[0]}'s Farm`,
        name: newUser.name,
        village: newUser.village,
        district: newUser.district,
        state: 'Karnataka',
        lat: coords.lat,
        lng: coords.lng,
        deliveryRadiusKm: Number(payload.deliveryRadiusKm) || 25,
        phone: newUser.phone,
        soilType: payload.soilType || 'Red loam',
        story: payload.story || 'New farmer on FarmLink AI.',
        verified: false,
        imagePrompt: 'lush green farmland in Karnataka, aerial view',
      });
    } else if (payload.role === 'employee') {
      const coords = resolveTownCoords(payload.village, payload.district);
      const verifier = db.add('verifiers', {
        id: uid('v'),
        userId: newUser.id,
        name: newUser.name,
        phone: newUser.phone,
        town: newUser.village || 'Devanahalli',
        district: newUser.district || 'Bengaluru Rural',
        lat: coords.lat,
        lng: coords.lng,
        rating: 4.8,
        checks: 0,
        active: true,
        upi: payload.upi?.trim() || `${newUser.name.split(' ')[0].toLowerCase()}@okaxis`,
        walletBalance: 0,
        tasksThisWeek: 0,
        faceVerified: true,
        bgChecked: true,
        certifiedCategories: ['grains'],
        payoutPerLead: 450,
        urgentBonus: 120,
      });
      db.update('users', newUser.id, { verifierId: verifier.id });
    }

    setUserId(newUser.id);
    return { ok: true, user: newUser };
  }, []);

  const logout = useCallback(() => setUserId(null), []);

  const updateProfile = useCallback(
    (patch) => {
      if (!user) return { ok: false };
      const clean = { ...patch };
      delete clean.password;
      delete clean.id;
      delete clean.role;
      delete clean.email;
      const updated = db.update('users', user.id, clean);

      if (user.role === 'farmer' && farmerProfile) {
        const farmPatch = {};
        if (patch.name) farmPatch.name = patch.name;
        if (patch.farmName) farmPatch.farmName = patch.farmName;
        if (patch.village) farmPatch.village = patch.village;
        if (patch.district) farmPatch.district = patch.district;
        if (patch.phone) farmPatch.phone = patch.phone;
        if (patch.deliveryRadiusKm != null) farmPatch.deliveryRadiusKm = Number(patch.deliveryRadiusKm);
        if (patch.story) farmPatch.story = patch.story;
        if (Object.keys(farmPatch).length) db.update('farmers', farmerProfile.id, farmPatch);
      }
      return { ok: true, user: updated };
    },
    [user, farmerProfile]
  );

  const changePassword = useCallback(
    (current, next) => {
      if (!user) return { ok: false, error: 'invalid' };
      if (user.password !== current) return { ok: false, error: 'invalid' };
      if (!next || next.length < 6) return { ok: false, error: 'weakPassword' };
      db.update('users', user.id, { password: next });
      return { ok: true };
    },
    [user]
  );

  const value = useMemo(
    () => ({
      user,
      role,
      farmerProfile,
      verifierProfile,
      isAuthenticated: !!user,
      login,
      loginByPhone,
      findUserByPhone,
      register,
      logout,
      updateProfile,
      changePassword,
    }),
    [user, role, farmerProfile, verifierProfile, login, loginByPhone, findUserByPhone, register, logout, updateProfile, changePassword]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
