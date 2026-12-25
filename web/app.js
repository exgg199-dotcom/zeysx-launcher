// Zeysx Launcher v1.1 — Real Minecraft: Java Edition Web & iOS Launcher

(function () {
  const STORAGE_KEY = 'zeysx_java_launcher_v1';

  const SKINS = [
    { id: 'zeysx',  name: 'Zeysx Şövalye', head: '#f1c27d', hair: '#0f172a', eyes: '#10b981', shirt: '#059669', pants: '#1e293b' },
    { id: 'steve',  name: 'Klasik Steve',  head: '#d9a177', hair: '#4a2c16', eyes: '#3b82f6', shirt: '#06b6d4', pants: '#1d4ed8' },
    { id: 'shadow', name: 'Gölge Ninja',   head: '#1f2937', hair: '#09090b', eyes: '#a855f7', shirt: '#111827', pants: '#18181b' },
    { id: 'royal',  name: 'Altın Kral',    head: '#f5cfa0', hair: '#facc15', eyes: '#0ea5e9', shirt: '#7c3aed', pants: '#312e81' },
    { id: 'blaze',  name: 'Alev Savaşçı',  head: '#fb923c', hair: '#dc2626', eyes: '#fef08a', shirt: '#b91c1c', pants: '#451a03' },
    { id: 'cyber',  name: 'Neon Cyber',    head: '#cbd5e1', hair: '#0284c7', eyes: '#34d399', shirt: '#0f172a', pants: '#0369a1' }
  ];

  const DEFAULT_SERVERS = {
    towny: 'oyna.aesirmc.com',
    skyblock: 'play.craftavia.net',
    minigame: 'play.craftavia.net',
    faction: 'play.knightnw.com'
  };

  const MODE_LABELS = {
    towny: '🏰 Towny',
    skyblock: '🏝️ Skyblock',
    minigame: '🎯 Minigame',
    faction: '⚔️ Faction'
  };

  const defaultState = {
    username: 'ZeysxOyuncu',
    skin: 'zeysx',
    version: '1.20.4',
    servers: { ...DEFAULT_SERVERS },
    proxy: '',
    autoConnect: false,
    sound: true
  };

  let state = loadState();
  let activeServerIp = '';
  let activeBlobUrl = null;
  let toastTimer = null;

  function isIOSNativeApp() {
    return !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.zeysxNative);
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...defaultState, servers: { ...DEFAULT_SERVERS } };
      const parsed = JSON.parse(raw);
      return {
        ...defaultState,
        ...parsed,
        servers: { ...DEFAULT_SERVERS, ...(parsed.servers || {}) }
      };
    } catch {
      return { ...defaultState, servers: { ...DEFAULT_SERVERS } };
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
    refreshUI();
  }

  function showToast(msg) {
    const el = document.getElementById('global-toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  // Register Service Worker on HTTP/HTTPS
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // Draw pixel character avatar
  function drawSkinAvatar(canvas, skinId, fullBody = false) {
    const ctx = canvas.getContext('2d');
    const skin = SKINS.find((s) => s.id === skinId) || SKINS[0];
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!fullBody) {
      ctx.fillStyle = skin.head; ctx.fillRect(4, 4, 28, 28);
      ctx.fillStyle = skin.hair; ctx.fillRect(4, 4, 28, 9);
      ctx.fillRect(4, 13, 4, 5); ctx.fillRect(28, 13, 4, 5);
      ctx.fillStyle = '#fff'; ctx.fillRect(9, 17, 6, 4); ctx.fillRect(21, 17, 6, 4);
      ctx.fillStyle = skin.eyes; ctx.fillRect(11, 17, 4, 4); ctx.fillRect(21, 17, 4, 4);
      ctx.fillStyle = '#7c4a2d'; ctx.fillRect(14, 25, 8, 3);
      return;
    }

    ctx.fillStyle = skin.head; ctx.fillRect(52, 18, 56, 56);
    ctx.fillStyle = skin.hair; ctx.fillRect(52, 18, 56, 16);
    ctx.fillRect(52, 34, 8, 10); ctx.fillRect(100, 34, 8, 10);
    ctx.fillStyle = '#fff'; ctx.fillRect(62, 42, 12, 8); ctx.fillRect(86, 42, 12, 8);
    ctx.fillStyle = skin.eyes; ctx.fillRect(66, 42, 8, 8); ctx.fillRect(86, 42, 8, 8);
    ctx.fillStyle = '#7c4a2d'; ctx.fillRect(72, 58, 16, 6);

    ctx.fillStyle = skin.shirt; ctx.fillRect(48, 76, 64, 68);
    ctx.fillStyle = '#34d399';
    ctx.fillRect(68, 92, 24, 5); ctx.fillRect(78, 97, 8, 12); ctx.fillRect(68, 109, 24, 5);

    ctx.fillStyle = skin.shirt; ctx.fillRect(24, 76, 22, 34); ctx.fillRect(114, 76, 22, 34);
    ctx.fillStyle = skin.head; ctx.fillRect(24, 110, 22, 30); ctx.fillRect(114, 110, 22, 30);
    ctx.fillStyle = skin.pants; ctx.fillRect(48, 146, 30, 58); ctx.fillRect(82, 146, 30, 58);
    ctx.fillStyle = '#0f172a'; ctx.fillRect(48, 194, 30, 10); ctx.fillRect(82, 194, 30, 10);
  }

  function refreshUI() {
    document.getElementById('sidebar-username').textContent = state.username;
    document.getElementById('profile-name-preview').textContent = state.username;
    document.getElementById('username-input').value = state.username;
    document.getElementById('top-version-select').value = state.version;

    for (const mode of ['towny', 'skyblock', 'minigame', 'faction']) {
      document.getElementById(`ip-label-${mode}`).textContent = state.servers[mode];
      document.getElementById(`cfg-ip-${mode}`).value = state.servers[mode];
    }
    document.getElementById('cfg-proxy').value = state.proxy || '';
    document.getElementById('opt-autoconnect').checked = !!state.autoConnect;
    document.getElementById('opt-sound').checked = !!state.sound;
    window.zeysxSound.enabled = !!state.sound;

    const iosBadge = isIOSNativeApp()
      ? 'iOS Yerel Uygulama (.IPA • Tam Ekran WKWebView Aktif)'
      : 'Web Tarayıcı (mcraft.fun Java Gömülü)';
    document.getElementById('ios-mode-status').textContent = iosBadge;
    if (isIOSNativeApp()) {
      document.getElementById('runtime-badge').textContent = 'iOS IPA • Gerçek Minecraft Java';
    }

    drawSkinAvatar(document.getElementById('mini-avatar'), state.skin, false);
    drawSkinAvatar(document.getElementById('skin-preview'), state.skin, true);
  }

  function buildSkinGrid() {
    const grid = document.getElementById('skin-grid');
    grid.innerHTML = '';
    SKINS.forEach((s) => {
      const btn = document.createElement('button');
      btn.className = 'skin-item' + (state.skin === s.id ? ' active' : '');
      btn.innerHTML = `
        <span class="skin-swatch" style="background: linear-gradient(135deg, ${s.shirt}, ${s.eyes});"></span>
        <span>${s.name}</span>
      `;
      btn.addEventListener('click', () => {
        window.zeysxSound.click();
        state.skin = s.id;
        saveState();
        buildSkinGrid();
      });
      grid.appendChild(btn);
    });
  }

  // Build Real Minecraft Java Web Client URL (mcraft.fun — zardoy/minecraft-web-client)
  function buildMinecraftJavaUrl({ ip = '', name = '', version = state.version } = {}) {
    const params = new URLSearchParams();
    if (state.username) params.set('username', state.username);
    if (ip) {
      params.set('ip', ip.trim());
      if (name) params.set('name', name);
      if (version) params.set('version', version);
      if (state.proxy && state.proxy.trim()) params.set('proxy', state.proxy.trim());
      if (state.autoConnect) params.set('autoConnect', 'true');
    } else if (version) {
      params.set('version', version);
    }
    return `https://mcraft.fun/?${params.toString()}`;
  }

  // Launch Real Minecraft Java inside Zeysx Launcher (iframe on Web, native fullscreen WKWebView or iframe on iOS)
  function openEmbeddedJavaClient(url, badgeTitle, serverIp = '') {
    window.zeysxSound.click();
    activeServerIp = serverIp || '';

    // Inside native iOS .IPA app, open directly in top-level WKWebView for max WebGL speed & zero frame restrictions!
    if (isIOSNativeApp() && !url.startsWith('blob:')) {
      window.webkit.messageHandlers.zeysxNative.postMessage({
        action: 'openGame',
        url,
        title: badgeTitle,
        ip: activeServerIp
      });
      return;
    }

    const screen = document.getElementById('java-screen');
    const iframe = document.getElementById('java-iframe');
    const loading = document.getElementById('java-loading');

    document.getElementById('java-mode-badge').textContent = badgeTitle;
    document.getElementById('java-url-label').textContent = serverIp ? `IP: ${serverIp} • Java ${state.version}` : url;
    document.getElementById('java-open-tab').href = url;
    document.getElementById('btn-copy-active-ip').classList.toggle('hidden', !serverIp);
    document.getElementById('java-loading-title').textContent = `${badgeTitle} Başlatılıyor...`;
    document.getElementById('java-loading-sub').textContent = serverIp
      ? `Gerçek Minecraft Java istemcisi (${serverIp}) yükleniyor...`
      : 'Gerçek Minecraft Java istemcisi yükleniyor...';

    loading.classList.remove('hidden');
    screen.classList.remove('hidden');

    iframe.onload = () => {
      setTimeout(() => loading.classList.add('hidden'), 500);
    };
    iframe.src = url;
  }

  // Open sites with X-Frame-Options: DENY (AesirMC Web, Eaglercraft.com)
  // On iOS .IPA -> opens natively INSIDE the app via WKWebView!
  // On Web browser -> opens cleanly in a new fullscreen tab!
  function openDirectJavaPortal(url, title) {
    window.zeysxSound.click();
    if (isIOSNativeApp()) {
      window.webkit.messageHandlers.zeysxNative.postMessage({
        action: 'openGame',
        url,
        title,
        ip: ''
      });
      return;
    }
    window.open(url, '_blank', 'noopener');
    showToast(`🌐 ${title} yeni sekmede açıldı!`);
  }

  function closeJavaScreen() {
    const iframe = document.getElementById('java-iframe');
    iframe.onload = null;
    iframe.src = 'about:blank';
    document.getElementById('java-screen').classList.add('hidden');
    if (activeBlobUrl) {
      URL.revokeObjectURL(activeBlobUrl);
      activeBlobUrl = null;
    }
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  }

  function copyText(text) {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(`📋 Kopyalandı: ${text}`)).catch(() => {});
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast(`📋 Kopyalandı: ${text}`);
    }
  }

  // Navigation Tabs
  function switchTab(tabId) {
    window.zeysxSound.click();
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabId));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tabId}`));
  }
  document.querySelectorAll('.nav-btn').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));
  document.getElementById('sidebar-player-pill').addEventListener('click', () => switchTab('profile'));

  // Top Version Select
  document.getElementById('top-version-select').addEventListener('change', (e) => {
    state.version = e.target.value;
    saveState();
    showToast(`☕ Sürüm seçildi: Minecraft Java ${state.version}`);
  });

  // Quick Launch Buttons
  document.getElementById('btn-hero-quickplay').addEventListener('click', () => {
    const url = buildMinecraftJavaUrl({ version: state.version });
    openEmbeddedJavaClient(url, `☕ Minecraft Java ${state.version}`);
  });

  document.getElementById('btn-launch-java-sp').addEventListener('click', () => {
    const url = buildMinecraftJavaUrl({ version: state.version });
    openEmbeddedJavaClient(url, `☕ Minecraft Java ${state.version}`);
  });

  document.getElementById('btn-launch-aesirmc').addEventListener('click', () => {
    openDirectJavaPortal('https://web.aesirmc.com', '🛡️ AesirMC Web');
  });

  document.getElementById('btn-quick-connect').addEventListener('click', () => {
    const ip = document.getElementById('quick-ip-input').value.trim();
    if (!ip) {
      showToast('⚠️ Lütfen bir Java sunucu IP adresi yaz!');
      return;
    }
    const url = buildMinecraftJavaUrl({ ip, name: `Zeysx (${ip})`, version: state.version });
    openEmbeddedJavaClient(url, `☕ Java • ${ip}`, ip);
  });

  // 4 Mode Launch Buttons (Towny, Skyblock, Minigame, Faction)
  document.querySelectorAll('[data-launch-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.launchMode;
      const ip = state.servers[mode] || DEFAULT_SERVERS[mode];
      const label = MODE_LABELS[mode] || mode;
      const url = buildMinecraftJavaUrl({ ip, name: `Zeysx ${label}`, version: state.version });
      openEmbeddedJavaClient(url, `${label} (Java ${state.version})`, ip);
    });
  });

  // Preset server chips on Mode Cards
  document.querySelectorAll('[data-set-ip]').forEach((chip) => {
    chip.addEventListener('click', () => {
      window.zeysxSound.click();
      const mode = chip.dataset.setIp;
      const ip = chip.dataset.ip;
      state.servers[mode] = ip;
      saveState();
      showToast(`✓ ${MODE_LABELS[mode]} sunucusu: ${ip}`);
    });
  });

  // Copy IP Buttons on Mode Cards
  document.querySelectorAll('[data-copy-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.copyMode;
      copyText(state.servers[mode]);
    });
  });

  // Java Clients Tab
  document.querySelectorAll('[data-open-java-version]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ver = btn.dataset.openJavaVersion;
      state.version = ver;
      saveState();
      const url = buildMinecraftJavaUrl({ version: ver });
      openEmbeddedJavaClient(url, `☕ Minecraft Java ${ver}`);
    });
  });

  document.querySelectorAll('[data-open-direct]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openDirectJavaPortal(btn.dataset.openDirect, btn.textContent.replace('▶', '').trim());
    });
  });

  document.getElementById('btn-open-custom-url').addEventListener('click', () => {
    const url = document.getElementById('custom-web-url').value.trim();
    if (!/^https?:\/\//i.test(url)) {
      showToast('⚠️ Geçerli bir https:// adresi gir!');
      return;
    }
    openEmbeddedJavaClient(url, '🌐 Özel Web İstemci');
  });

  // Local Offline Eaglercraft HTML File Runner
  document.getElementById('offline-html-input').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (activeBlobUrl) URL.revokeObjectURL(activeBlobUrl);
    activeBlobUrl = URL.createObjectURL(file);
    openEmbeddedJavaClient(activeBlobUrl, `📂 ${file.name}`);
    e.target.value = '';
  });

  // Embedded Game Topbar Controls
  document.getElementById('btn-close-java').addEventListener('click', closeJavaScreen);
  document.getElementById('btn-copy-active-ip').addEventListener('click', () => copyText(activeServerIp));
  document.getElementById('btn-fullscreen-java').addEventListener('click', () => {
    const el = document.getElementById('java-screen');
    if (!document.fullscreenElement && el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    } else if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  });

  // Profile & Settings
  document.getElementById('btn-save-profile').addEventListener('click', () => {
    const val = document.getElementById('username-input').value.trim();
    if (val) state.username = val.slice(0, 16);
    window.zeysxSound.coin();
    saveState();
    showToast(`✓ Kullanıcı adı kaydedildi: ${state.username}`);
  });

  document.getElementById('btn-save-servers').addEventListener('click', () => {
    for (const mode of ['towny', 'skyblock', 'minigame', 'faction']) {
      const v = document.getElementById(`cfg-ip-${mode}`).value.trim();
      if (v) state.servers[mode] = v;
    }
    state.proxy = document.getElementById('cfg-proxy').value.trim();
    window.zeysxSound.coin();
    saveState();
    showToast('💾 Sunucu ayarları kaydedildi!');
  });

  document.getElementById('btn-reset-servers').addEventListener('click', () => {
    state.servers = { ...DEFAULT_SERVERS };
    state.proxy = '';
    saveState();
    showToast('↺ Varsayılan sunucu IP adresleri geri yüklendi.');
  });

  document.getElementById('opt-autoconnect').addEventListener('change', (e) => {
    state.autoConnect = e.target.checked;
    saveState();
  });

  document.getElementById('opt-sound').addEventListener('change', (e) => {
    state.sound = e.target.checked;
    saveState();
  });

  document.getElementById('btn-reset-data').addEventListener('click', () => {
    if (confirm('Tüm Zeysx Launcher ayarları sıfırlansın mı?')) {
      localStorage.removeItem(STORAGE_KEY);
      state = { ...defaultState, servers: { ...DEFAULT_SERVERS } };
      saveState();
      buildSkinGrid();
    }
  });

  // Init
  buildSkinGrid();
  refreshUI();
})();
