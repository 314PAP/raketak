# Poznámky k Firebase, GitHub Secret Scanning a novým režimům (pro uživatele a Muse agenta)

Tento soubor shrnuje napojení hry **Rakeťák — Orbitální úder** na Firebase projekt **`raketak-d70cd`** s důrazem na bezpečnost v GitHubu, minimální spotřebu kvót (Spark Free Tier) a na nově přidané nestřílecí úhybové levely.

---

## 1. Proč GitHub nahlásil varování a jak je to opraveno

- **Příčina:** Automatický skener GitHubu hlásí každý soubor v repozitáři obsahující vzor Google API klíče (`AIza...`), což nastalo při nahrání souboru `firebase-applet-config.json` (vygenerovaného při provizování Firebase v AI Studiu).
- **Technický kontext:** Firebase Web `apiKey` je veřejný identifikátor projektu pro prohlížeč (databázi chrání `firestore.rules` a povolené domény), ale do veřejného Git repozitáře nepatří v prostém textu, aby nedocházelo k bezpečnostním alertům.
- **Provedená oprava:**
  - Přidán soubor **`.gitignore`**, který vylučuje `firebase-applet-config.json`, `.env` a lokální klíče z dalších pushů na GitHub.
  - Přidána bezpečná šablona **`firebase-applet-config.example.json`** a **`.env.example`** bez jakýchkoliv reálných klíčů.
  - Server **`server.js`** umí načíst konfiguraci buď z lokálního `firebase-applet-config.json`, nebo z proměnné prostředí `FIREBASE_CONFIG_JSON`.

### Co udělat pro vyčištění již odeslaného alertu na GitHubu (`314PAP/raketak`)

1. Pokud byl `firebase-applet-config.json` v Gitu už dříve uložen (`commit 55e2f2969`), v lokálním gitu ho odeber ze sledování příkazem:
   `git rm --cached firebase-applet-config.json`
2. V **Google Cloud Console → APIs & Services → Credentials** u tohoto Browser API klíče nastav **Application restrictions → Websites (HTTP referrers)** pouze pro své domény (`https://314pap.github.io/*`, `https://*.vercel.app/*`, `http://localhost:3000/*`) — případně klíč zrotuj (vygeneruj nový a starý smaž), pokud chceš zrušit alert z historie.
3. Na GitHubu v záložce **Security → Secret scanning** existující alert uzavři (jako *Revoked* po rotaci klíče, nebo *Used in tests / False positive* pro veřejný Firebase Web identifikátor po omezení HTTP referrerů).

---

## 2. Co je již připraveno v kódu a databázi

- **Databázové schéma (`firebase-blueprint.json`) a pravidla (`firestore.rules`)**
  - Pravidla byla ověřena přes `@firebase/eslint-plugin-security-rules` a nasazena do Firestore databáze (`raketak-d70cd`, databáze `ai-studio-raketak-618cd942-8e76-4a9a-874b-e45d6f387155`).
  - Jediná kolekce `/leaderboard/{entryId}` ukládá pouze: `name` (1–16 znaků), `score`, `wave`, `ship`, `ownerId` (`request.auth.uid`), `updatedAt`.
  - Rozehrané hry a checkpointy se do Firebase neposílají – zůstávají jen v `localStorage`.
- **Optimalizace kvót (Spark Free Tier)** (`src/engine/firebase-lb.js` + `src/engine/hud-lb.js`)
  - Žádné `onSnapshot` listenery, 5minutová cache čtení (`limit(10)`), max 1 dokument na hráče a zápis pouze při překonání osobního rekordu.
  - Bez přítomnosti konfigurace nebo offline se automaticky používá místní žebříček bez jakýchkoliv chyb.

---

## 3. Co dokončit pro funkční Online žebříček na GitHub Pages / Vercel

1. **Povolit produkční domény ve Firebase Console:**
   - **Authentication → Settings → Authorized domains → Add domain**: přidej `314pap.github.io` a svou Vercel doménu (`*.vercel.app`).
   - Zkontroluj, že v **Authentication → Sign-in method** je zapnutý **Google** provider.
2. **Dodat konfiguraci bez klíčů v Gitu:**
   - **Vercel / Node:** nastav environment proměnnou `FIREBASE_CONFIG_JSON` podle `firebase-applet-config.example.json` (pokud nasazuješ Node server), případně vlož `firebase-applet-config.json` v build kroku z Vercel Env Var.
   - **GitHub Pages (pokud chceš Online Top 10 bez klíče v repu):** přepni Pages na **GitHub Actions** a do **Settings → Secrets and variables → Actions** přidej secret `FIREBASE_APPLET_CONFIG` s JSON konfigurací, kterou deploy workflow při sestavení zapíše do `firebase-applet-config.json`.

---

## 4. Nestřílecí úhybové levely

- **V kampani:** Každá vlna `3, 7, 11, ...` (`pickWaveEvent` v `src/engine/waves.js`) spustí úhybový koridor (`20 s`).
- **Samostatně:** Na úvodní obrazovce přepínač **Kampaň / Úhybová výzva**.
- Zbraně, rakety i EMP jsou během úhybu zamčené, funguje **Fázový úhyb (Dash)** a hráč sbírá skóre za přežití, těsné průlety a drahokamy.
