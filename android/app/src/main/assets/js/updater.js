(function (global) {
  const APP_VERSION = '1.1.0';
  const VERSION_URL = 'https://raw.githubusercontent.com/xxala157-creator/APK/main/version.json';
  const SEEN_KEY = 'openworld_last_seen_version';

  function compareVersions(a, b) {
    const pa = String(a).split('.').map(Number);
    const pb = String(b).split('.').map(Number);
    for (let i = 0; i < 3; i++) {
      const na = pa[i] || 0;
      const nb = pb[i] || 0;
      if (na > nb) return 1;
      if (na < nb) return -1;
    }
    return 0;
  }

  function showUpdateModal({ title, badge, version, changelog, downloadUrl, isNewAvailable }) {
    const overlay = document.getElementById('update-overlay');
    if (!overlay) return;
    document.getElementById('upd-title').textContent = title;
    document.getElementById('upd-badge').textContent = badge;
    document.getElementById('upd-ver').textContent = `v${version}`;
    const list = document.getElementById('upd-list');
    list.innerHTML = (changelog || []).map((item) => `<li>${item}</li>`).join('');

    const btnDl = document.getElementById('upd-download');
    if (isNewAvailable && downloadUrl) {
      btnDl.classList.remove('hidden');
      btnDl.onclick = () => {
        window.open(downloadUrl, '_blank');
      };
    } else {
      btnDl.classList.add('hidden');
    }

    document.getElementById('upd-close').onclick = () => {
      overlay.classList.add('hidden');
      try { localStorage.setItem(SEEN_KEY, APP_VERSION); } catch (_) {}
    };

    overlay.classList.remove('hidden');
  }

  async function checkForUpdates(manual = false) {
    const lastSeen = localStorage.getItem(SEEN_KEY);
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(`${VERSION_URL}?t=${Date.now()}`, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();

      if (compareVersions(data.version, APP_VERSION) > 0) {
        showUpdateModal({
          title: 'New Game Update Available!',
          badge: 'UPDATE READY',
          version: data.version,
          changelog: data.changelog,
          downloadUrl: data.downloadUrl,
          isNewAvailable: true,
        });
        return;
      }

      if (manual || lastSeen !== APP_VERSION) {
        showUpdateModal({
          title: 'Updated to Latest Version!',
          badge: 'UP TO DATE',
          version: APP_VERSION,
          changelog: data.changelog || [
            'Modern mobile UI & HUD with HP & Stamina',
            'Enhanced Minimap with friends & direction',
            'Inventory, Friends & Profile pages',
          ],
          downloadUrl: data.downloadUrl,
          isNewAvailable: false,
        });
      }
    } catch (_) {
      if (lastSeen !== APP_VERSION || manual) {
        showUpdateModal({
          title: manual ? 'Running Latest Version (Offline)' : 'Updated to Latest Version!',
          badge: 'v' + APP_VERSION,
          version: APP_VERSION,
          changelog: [
            'Modern mobile UI & HUD with HP & Stamina',
            'Enhanced Minimap with friends & direction',
            'Inventory, Friends & Profile pages',
            'Offline Solo Mode & Graphics Settings',
          ],
          isNewAvailable: false,
        });
      }
    }
  }

  global.OpenWorld = global.OpenWorld || {};
  global.OpenWorld.APP_VERSION = APP_VERSION;
  global.OpenWorld.checkForUpdates = checkForUpdates;
})(window);
