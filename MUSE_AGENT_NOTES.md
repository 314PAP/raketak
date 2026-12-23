# Poznámky k Firebase a novým režimům (pro uživatele a Muse agenta)

Tento soubor shrnuje napojení hry **Rakeťák — Orbitální úder** na Firebase projekt **`raketak-d70cd`** s důrazem na minimální spotřebu kvót (Spark Free Tier) a na nově přidané nestřílecí úhybové levely.

---

## 1. Co je již kompletně připraveno a nasazeno v projektu

- **Konfigurace projektu (`firebase-applet-config.json`)**
  - `projectId`: `raketak-d70cd`
  - `firestoreDatabaseId`: `ai-studio-raketak-618cd942-8e76-4a9a-874b-e45d6f387155`
  - Soubor se načítá relativně (`./firebase-applet-config.json`), takže funguje na **GitHub Pages** i **Vercel** bez jakéhokoliv build kroku (`vercel.json` nasazuje staticky bez bundleru).
- **Databázové schéma (`firebase-blueprint.json`) a bezpečnostní pravidla (`firestore.rules`)**
  - Pravidla byla zkontrolována pomocí `@firebase/eslint-plugin-security-rules` a **nasazena** do Firestore databáze.
  - Databáze obsahuje **jedinou plochou kolekci** `/leaderboard/{entryId}`.
  - Každý dokument ukládá pouze: `name` (1–16 znaků), `score` (int), `wave` (int), `ship` (string), `ownerId` (= `request.auth.uid`), `updatedAt` (server timestamp).
  - Rozehrané hry, lokální statistiky a checkpointy se **nikdy** neposílají na Firebase — zůstávají výhradně v `localStorage`. Když hráč přestane hrát, průběh hry zmizí a online zůstává pouze jeho přezdívka a nejlepší skóre.
- **Klientský modul (`src/engine/firebase-lb.js` + `src/engine/hud-lb.js`)**
  - Načítá Firebase SDK v11.4.0 přímo přes ESM CDN (zero-build kompatibilní s GitHub Pages / Vercel).
  - Optimalizace pro **Spark Free Tier** (nulová zátěž pro ostatní projekty v účtu):
    - **Žádné** `onSnapshot` real-time listenery.
    - **5minutová cache** čtení (`CACHE_TTL_MS = 300000`) + omezení dotazu `limit(10)`.
    - **Max 1 dokument na hráče** (`leaderboard/{uid}`), zápis proběhne **jen tehdy**, pokud nové skóre překoná hráčův předchozí online rekord.
    - Bez přihlášení hra automaticky používá místní žebříček v `localStorage`.

---

## 2. Co zkontrolovat / dokončit v Firebase Console (pro Muse agenta i uživatele)

Pokud se po nasazení na vlastní doménu (GitHub Pages nebo Vercel) objeví chyba přihlášení Google popupem (`auth/unauthorized-domain`), udělej v **Firebase Console** (`https://console.firebase.google.com/project/raketak-d70cd/overview`) tyto 2 rychlé kroky:

1. **Povolit produkční domény pro přihlášení:**
   - Otevři **Authentication → Settings → Authorized domains → Add domain**.
   - Přidej svou GitHub Pages doménu (např. `<uzivatel>.github.io`) a Vercel doménu (např. `<projekt>.vercel.app`).
2. **Ověřit zapnutého Google poskytovatele:**
   - Otevři **Authentication → Sign-in method**.
   - Zkontroluj, že je zapnutý provider **Google** (případně doplněný Support e-mail projektu).
3. *(Volitelné)* Pokud chceš úplně minimalizovat i úvodní `testConnection` čtení při startu hry, lze odstranit volání `firebaseLb.ensureInit()` ze `src/engine/controller.js` — pak se Firebase načte až ve chvíli, kdy hráč na obrazovce *Konec hry* klikne na **Online Top 10** nebo **Uložit online**.

---

## 3. Jak fungují nestřílecí úhybové levely

- **V kampani:** Každá vlna `3, 7, 11, ...` (`pickWaveEvent` v `src/engine/waves.js`) automaticky spustí speciální nestřílecí vlnu **Úhybový koridor** (`waveEvent === 'dodge'`, délka `20 s`).
- **Samostatný režim v menu:** Na úvodní obrazovce lze přepnout mezi **Kampaň** a **Úhybová výzva** (`sim.setGameMode('dodge')`), kde běží čistě úhybové vlny na čas a skóre.
- **Pravidla během úhybové vlny:**
  - Hlavní zbraně, naváděné rakety i EMP jsou uzamčeny (`simulation.js` + vizuální zamčení levého panelu `.left-dock.dodge-mode`), aktivní zůstává **Fázový úhyb (Dash)**.
  - Hráč sbírá body za přežití každých `0,25 s`, za těsné průlety (*Near Miss*) a za drahokamy v bezpečných mezerách koridoru.
  - Po přežití odpočtu hráč získá časový bonus skóre, XP, +1 štít a plynule postupuje do další vlny (v kampani se uloží záchytný bod).
