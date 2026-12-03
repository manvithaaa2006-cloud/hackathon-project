/**
 * Optional Firebase adapter.
 *
 * The app runs entirely on the localStorage data layer by default
 * (src/lib/db.js). This module is the single place to switch to real
 * Firebase Auth + Cloud Firestore without touching any page component.
 *
 * HOW TO ENABLE
 *   1. npm install firebase
 *   2. Create .env.local with:
 *        VITE_DATA_BACKEND=firebase
 *        VITE_FIREBASE_API_KEY=...
 *        VITE_FIREBASE_AUTH_DOMAIN=...
 *        VITE_FIREBASE_PROJECT_ID=...
 *        VITE_FIREBASE_STORAGE_BUCKET=...
 *        VITE_FIREBASE_MESSAGING_SENDER_ID=...
 *        VITE_FIREBASE_APP_ID=...
 *   3. Deploy the security rules in firestore.rules.
 *
 * FIRESTORE COLLECTION MAPPING
 *   users            { role, name, email, phone, language, village, district, createdAt }
 *   farmers          { userId, farmName, village, district, lat, lng, deliveryRadiusKm, ... }
 *   crops            { farmerId, cropKey, title, quantityKg, reservedKg, pricePerKg, mandiPricePerKg, available, harvestDate }
 *   orders           { orderNo, buyerId, farmerId, cropId, quantityKg, totalAmount, status, timeline[] }
 *   reviews          { orderId, farmerId, buyerId, rating, comment, createdAt }
 *   conversations    { userId, messages[] }
 *   farmingGuides    { title, category, language, content, tags[] }
 *   governmentSchemes{ name, ministry, eligibility, benefits, documents, language }
 *
 * The shape mirrors src/lib/db.js exactly, so a Firestore-backed
 * implementation is a drop-in replacement.
 */

export const FIREBASE_CONFIG = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured =
  import.meta.env.VITE_DATA_BACKEND === 'firebase' && !!FIREBASE_CONFIG.projectId;

let cached = null;

/**
 * Lazily create the Firebase app + Firestore handle.
 * Returns null when Firebase is not configured or not installed, so callers
 * can safely fall back to the localStorage backend.
 */
export async function getFirebase() {
  if (!isFirebaseConfigured) return null;
  if (cached) return cached;
  try {
    const [{ initializeApp }, firestore] = await Promise.all([
      import(/* @vite-ignore */ 'firebase/app'),
      import(/* @vite-ignore */ 'firebase/firestore'),
    ]);
    const app = initializeApp(FIREBASE_CONFIG);
    cached = { app, db: firestore.getFirestore(app), firestore };
    return cached;
  } catch (err) {
    console.warn(
      '[FarmLink AI] VITE_DATA_BACKEND=firebase but the "firebase" package is not installed. ' +
        'Run `npm install firebase`. Falling back to the local data layer.',
      err
    );
    return null;
  }
}
