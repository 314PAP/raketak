// Ultra-lightweight Firebase Firestore leaderboard client (Spark free-tier optimized)
// Uses 5-minute read caching, bounded limit(10) getDocs (zero onSnapshot listeners),
// and writes at most 1 compact document per verified user only on a new personal best.

export const OperationType = Object.freeze({
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
});

const FB_CDN = 'https' + '://www.gstatic.com/firebasejs/11.4.0';
const CACHE_TTL_MS = 5 * 60 * 1000;
const NAME_RE = /^[a-zA-Z0-9áčďéěíňóřšťúůýžÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ _-]{1,16}$/;

export function sanitizePlayerName(raw) {
  const clean = String(raw || '').trim().replace(/\s+/g, ' ').slice(0, 16);
  return NAME_RE.test(clean) ? clean : '';
}

const FALLBACK_CONFIG = {
  "apiKey": "AIzaSyDaGjv7mt0vnUPityJm1QabCAWkfVt8WPg",
  "authDomain": "raketak-d70cd.firebaseapp.com",
  "projectId": "raketak-d70cd",
  "storageBucket": "raketak-d70cd.firebasestorage.app",
  "messagingSenderId": "738565934112",
  "appId": "1:738565934112:web:a722f2f66c4eb06bb8c045",
  "firestoreDatabaseId": "ai-studio-raketak-618cd942-8e76-4a9a-874b-e45d6f387155"
};

export function createFirebaseLeaderboard() {
  let sdk = null;
  let app = null;
  let auth = null;
  let db = null;
  let googleProvider = null;
  let initPromise = null;
  let cachedTop = [];
  let lastFetchAt = 0;
  let personalBest = 0;
  let connectionChecked = false;
  let offlineFlag = false;

  function buildAuthInfo() {
    const u = auth?.currentUser;
    return {
      userId: u?.uid ?? null,
      email: u?.email ?? null,
      emailVerified: u?.emailVerified ?? null,
      isAnonymous: u?.isAnonymous ?? null,
      tenantId: u?.tenantId ?? null,
      providerInfo: (u?.providerData || []).map((p) => ({
        providerId: p.providerId ?? null,
        email: p.email ?? null,
      })),
    };
  }

  function handleFirestoreError(error, operationType, path) {
    const errInfo = {
      error: error instanceof Error ? error.message : String(error),
      authInfo: buildAuthInfo(),
      operationType,
      path,
    };
    console.error('Firestore Error: ', JSON.stringify(errInfo));
    throw new Error(JSON.stringify(errInfo));
  }

  async function testConnection() {
    if (connectionChecked || !sdk || !db) return;
    connectionChecked = true;
    try {
      await sdk.getDocFromServer(sdk.doc(db, 'test', 'connection'));
    } catch (err) {
      if (err instanceof Error && err.message.includes('the client is offline')) {
        offlineFlag = true;
        console.error('Please check your Firebase configuration.');
      }
    }
  }

  async function ensureInit() {
    if (db) return true;
    if (typeof window === 'undefined' || typeof fetch !== 'function') return false;
    if (!initPromise) {
      initPromise = (async () => {
        try {
          let cfg = FALLBACK_CONFIG;
          try {
            const res = await fetch('./firebase-applet-config.json', { cache: 'no-cache' });
            if (res.ok) cfg = await res.json();
          } catch { /* use built-in config (GitHub Pages has no config file) */ }
          if (!cfg?.projectId || !cfg?.firestoreDatabaseId) return false;
          const [fbApp, fbAuth, fbStore] = await Promise.all([
            import(`${FB_CDN}/firebase-app.js`),
            import(`${FB_CDN}/firebase-auth.js`),
            import(`${FB_CDN}/firebase-firestore.js`),
          ]);
          sdk = { ...fbApp, ...fbAuth, ...fbStore };
          app = sdk.getApps().length ? sdk.getApp() : sdk.initializeApp(cfg);
          db = sdk.getFirestore(app, cfg.firestoreDatabaseId);
          auth = sdk.getAuth(app);
          googleProvider = new sdk.GoogleAuthProvider();
          testConnection();
          return true;
        } catch {
          return false;
        }
      })();
    }
    return initPromise;
  }

  async function fetchTopScores(force = false) {
    if (!force && cachedTop.length > 0 && Date.now() - lastFetchAt < CACHE_TTL_MS) {
      return cachedTop;
    }
    const ready = await ensureInit();
    if (!ready || !db || !sdk) return cachedTop;
    const path = 'leaderboard';
    try {
      const q = sdk.query(
        sdk.collection(db, path),
        sdk.orderBy('score', 'desc'),
        sdk.limit(10),
      );
      const snap = await sdk.getDocs(q);
      cachedTop = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      lastFetchAt = Date.now();
      return cachedTop;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  async function signInAndSubmit({ name, score, wave, ship }) {
    const cleanName = sanitizePlayerName(name);
    if (!cleanName) return { ok: false, reason: 'Zadej platné jméno (1–16 znaků).' };
    const cleanScore = Math.floor(Number(score) || 0);
    const cleanWave = Math.max(1, Math.min(999, Math.floor(Number(wave) || 1)));
    const cleanShip = String(ship || 'Valkýra').trim().slice(0, 20) || 'Valkýra';
    if (cleanScore <= 0) return { ok: false, reason: 'Skóre musí být větší než 0.' };

    const ready = await ensureInit();
    if (!ready || !db || !auth || !sdk) {
      return { ok: false, reason: 'Offline nebo Firebase není dostupný.' };
    }

    let user = auth.currentUser;
    if (!user) {
      try {
        const cred = await sdk.signInWithPopup(auth, googleProvider);
        user = cred.user;
      } catch (err) {
        return { ok: false, reason: err?.code === 'auth/popup-closed-by-user' ? 'Přihlášení zrušeno.' : 'Přihlášení se nezdařilo.' };
      }
    }
    if (!user?.uid || !user.emailVerified) {
      return { ok: false, reason: 'Účet vyžaduje ověřený e-mail Google.' };
    }

    const docPath = `leaderboard/${user.uid}`;
    const docRef = sdk.doc(db, 'leaderboard', user.uid);
    let existingScore = personalBest;
    if (existingScore === 0) {
      try {
        const snap = await sdk.getDoc(docRef);
        if (snap.exists()) existingScore = Number(snap.data()?.score) || 0;
        personalBest = existingScore;
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, docPath);
      }
    }

    if (cleanScore <= existingScore) {
      return { ok: false, reason: `Tvůj rekord online (${existingScore.toLocaleString('cs-CZ')}) je už vyšší.` };
    }

    const payload = {
      name: cleanName,
      score: cleanScore,
      wave: cleanWave,
      ship: cleanShip,
      ownerId: user.uid,
      updatedAt: sdk.serverTimestamp(),
    };
    try {
      await sdk.setDoc(docRef, payload);
      personalBest = cleanScore;
      lastFetchAt = 0;
      const top = await fetchTopScores(true);
      return { ok: true, top };
    } catch (error) {
      handleFirestoreError(error, existingScore > 0 ? OperationType.UPDATE : OperationType.CREATE, docPath);
    }
  }

  return {
    getUser: () => auth?.currentUser || null,
    isOffline: () => offlineFlag,
    getCachedTop: () => cachedTop,
    ensureInit,
    fetchTopScores,
    signInAndSubmit,
  };
}
