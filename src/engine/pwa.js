// PWA install prompt, iOS install instructions, offline status, and instant update flow.
export function initPwa(doc = document, win = window) {
  const btnInstallTitle = doc.getElementById('btn-install-title');
  const btnInstallPause = doc.getElementById('btn-install-pause');
  const iosModal = doc.getElementById('ios-install-modal');
  const btnIosClose = doc.getElementById('btn-ios-close');
  const updateBanner = doc.getElementById('pwa-update-banner');
  const btnUpdateNow = doc.getElementById('btn-pwa-update');
  const btnUpdateDismiss = doc.getElementById('btn-pwa-dismiss');
  const btnCheckUpdate = doc.getElementById('btn-check-update');
  const offlineBadge = doc.getElementById('offline-badge');

  let deferredPrompt = null;
  let waitingWorker = null;
  let refreshing = false;

  const isStandalone = () =>
    Boolean(win.matchMedia && win.matchMedia('(display-mode: standalone)').matches) ||
    Boolean(win.navigator && win.navigator.standalone === true);

  const isIOS = () => {
    const ua = (win.navigator?.userAgent || '').toLowerCase();
    return /iphone|ipad|ipod/.test(ua) || (ua.includes('mac') && 'ontouchend' in doc);
  };

  function syncInstallButtons() {
    const installed = isStandalone();
    const canInstall = !installed && (Boolean(deferredPrompt) || isIOS());
    const label = deferredPrompt ? 'Nainstalovat aplikaci' : 'Jak nainstalovat (iOS)';
    for (const btn of [btnInstallTitle, btnInstallPause]) {
      if (!btn) continue;
      btn.classList.toggle('hidden', !canInstall);
      btn.textContent = label;
    }
  }

  async function triggerInstall() {
    if (isStandalone()) return;
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') deferredPrompt = null;
      } catch { /* ignore */ }
      syncInstallButtons();
      return;
    }
    if (isIOS() && iosModal) {
      iosModal.classList.remove('hidden');
    }
  }

  btnInstallTitle?.addEventListener('click', triggerInstall);
  btnInstallPause?.addEventListener('click', triggerInstall);
  btnIosClose?.addEventListener('click', () => iosModal?.classList.add('hidden'));
  iosModal?.addEventListener('click', (e) => {
    if (e.target === iosModal) iosModal.classList.add('hidden');
  });

  win.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    syncInstallButtons();
  });

  win.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    syncInstallButtons();
  });

  // Offline / Online indicator
  function syncOnline() {
    if (!offlineBadge || !win.navigator) return;
    offlineBadge.classList.toggle('hidden', win.navigator.onLine !== false);
  }
  win.addEventListener('online', syncOnline);
  win.addEventListener('offline', syncOnline);
  syncOnline();
  syncInstallButtons();

  // Service Worker registration & instant update prompt
  function showUpdateBanner(worker) {
    if (!worker) return;
    waitingWorker = worker;
    updateBanner?.classList.remove('hidden');
  }

  function applyUpdate() {
    if (!waitingWorker) return;
    if (btnUpdateNow) {
      btnUpdateNow.disabled = true;
      btnUpdateNow.textContent = 'Aktualizuji…';
    }
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  }

  btnUpdateNow?.addEventListener('click', applyUpdate);
  btnUpdateDismiss?.addEventListener('click', () => updateBanner?.classList.add('hidden'));

  let regRef = null;
  let updateNoteTimer = null;
  const flashCheckMsg = (msg) => {
    if (!btnCheckUpdate) return;
    btnCheckUpdate.textContent = msg;
    if (updateNoteTimer) clearTimeout(updateNoteTimer);
    updateNoteTimer = setTimeout(() => { btnCheckUpdate.textContent = 'Aktualizace'; }, 2200);
  };
  async function checkForUpdate(manual = false) {
    if (!regRef && win.navigator?.serviceWorker?.getRegistration) {
      try { regRef = await win.navigator.serviceWorker.getRegistration(); } catch { /* ignore */ }
    }
    if (!regRef) {
      if (manual) flashCheckMsg('Aktualizace není dostupná');
      return;
    }
    try {
      await regRef.update();
      if (regRef.waiting) showUpdateBanner(regRef.waiting);
      else if (manual) flashCheckMsg('Hra je aktuální');
    } catch {
      if (manual) flashCheckMsg('Offline režim');
    }
  }

  btnCheckUpdate?.addEventListener('click', () => checkForUpdate(true));

  if (win.navigator && 'serviceWorker' in win.navigator) {
    win.navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return;
      refreshing = true;
      win.location.reload();
    });

    win.addEventListener('load', () => {
      win.navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
        .then((reg) => {
          regRef = reg;
          if (reg.waiting && win.navigator.serviceWorker.controller) {
            showUpdateBanner(reg.waiting);
          }
          reg.addEventListener('updatefound', () => {
            const next = reg.installing;
            if (!next) return;
            next.addEventListener('statechange', () => {
              if (next.state === 'installed' && win.navigator.serviceWorker.controller) {
                showUpdateBanner(next);
              }
            });
          });
          setInterval(() => checkForUpdate(false), 45000);
          doc.addEventListener('visibilitychange', () => {
            if (doc.visibilityState === 'visible') checkForUpdate(false);
          });
        })
        .catch(() => { /* ignore registration failures in restricted environments */ });
    });
  }

  return { checkForUpdate, triggerInstall };
}
