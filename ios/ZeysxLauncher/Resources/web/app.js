// Zeysx Launcher — Main Controller (Launcher UI, Skins, Touch/Desktop Controls, Modes)

(function () {
  const STORAGE_KEY = 'zeysx_launcher_profile_v1';

  const SKINS = [
    { id: 'zeysx',  name: 'Zeysx Şövalye', head: '#f1c27d', hair: '#0f172a', eyes: '#10b981', shirt: '#059669', pants: '#1e293b' },
    { id: 'steve',  name: 'Klasik Steve',  head: '#d9a177', hair: '#4a2c16', eyes: '#3b82f6', shirt: '#06b6d4', pants: '#1d4ed8' },
    { id: 'shadow', name: 'Gölge Ninja',   head: '#1f2937', hair: '#09090b', eyes: '#a855f7', shirt: '#111827', pants: '#18181b' },
    { id: 'royal',  name: 'Altın Kral',    head: '#f5cfa0', hair: '#facc15', eyes: '#0ea5e9', shirt: '#7c3aed', pants: '#312e81' },
    { id: 'blaze',  name: 'Alev Savaşçı',  head: '#fb923c', hair: '#dc2626', eyes: '#fef08a', shirt: '#b91c1c', pants: '#451a03' },
    { id: 'cyber',  name: 'Neon Cyber',    head: '#cbd5e1', hair: '#0284c7', eyes: '#34d399', shirt: '#0f172a', pants: '#0369a1' }
  ];

  const defaultState = {
    username: 'ZeysxOyuncu',
    skin: 'zeysx',
    coins: 500,
    mined: 0,
    bestIslandLevel: 1,
    parkourBest: null,
    fov: 75,
    touchMode: 'auto',
    sound: true,
    sensitivity: 1.0,
    lastMode: 'towny'
  };

  let state = loadState();
  let engine = null;
  let toastTimer = null;
  let chatOpen = false;
  let blocksOpen = false;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? { ...defaultState, ...JSON.parse(raw) } : { ...defaultState };
    } catch {
      return { ...defaultState };
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
    refreshProfileUI();
  }

  // Register Service Worker for PWA/offline
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // Draw pixel character avatar on canvas
  function drawSkinAvatar(canvas, skinId, fullBody = false) {
    const ctx = canvas.getContext('2d');
    const skin = SKINS.find((s) => s.id === skinId) || SKINS[0];
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!fullBody) {
      // 36x36 Face icon
      ctx.fillStyle = skin.head;
      ctx.fillRect(4, 4, 28, 28);
      ctx.fillStyle = skin.hair;
      ctx.fillRect(4, 4, 28, 9);
      ctx.fillRect(4, 13, 4, 5);
      ctx.fillRect(28, 13, 4, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(9, 17, 6, 4);
      ctx.fillRect(21, 17, 6, 4);
      ctx.fillStyle = skin.eyes;
      ctx.fillRect(11, 17, 4, 4);
      ctx.fillRect(21, 17, 4, 4);
      ctx.fillStyle = '#7c4a2d';
      ctx.fillRect(14, 25, 8, 3);
      return;
    }

    // 160x220 Full body Minecraft character
    // Head
    ctx.fillStyle = skin.head;
    ctx.fillRect(52, 18, 56, 56);
    ctx.fillStyle = skin.hair;
    ctx.fillRect(52, 18, 56, 16);
    ctx.fillRect(52, 34, 8, 10);
    ctx.fillRect(100, 34, 8, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(62, 42, 12, 8);
    ctx.fillRect(86, 42, 12, 8);
    ctx.fillStyle = skin.eyes;
    ctx.fillRect(66, 42, 8, 8);
    ctx.fillRect(86, 42, 8, 8);
    ctx.fillStyle = '#7c4a2d';
    ctx.fillRect(72, 58, 16, 6);

    // Torso
    ctx.fillStyle = skin.shirt;
    ctx.fillRect(48, 76, 64, 68);
    // Z Emblem on chest
    ctx.fillStyle = '#34d399';
    ctx.fillRect(68, 92, 24, 5);
    ctx.fillRect(78, 97, 8, 12);
    ctx.fillRect(68, 109, 24, 5);

    // Arms
    ctx.fillStyle = skin.shirt;
    ctx.fillRect(24, 76, 22, 34);
    ctx.fillRect(114, 76, 22, 34);
    ctx.fillStyle = skin.head;
    ctx.fillRect(24, 110, 22, 30);
    ctx.fillRect(114, 110, 22, 30);

    // Legs
    ctx.fillStyle = skin.pants;
    ctx.fillRect(48, 146, 30, 58);
    ctx.fillRect(82, 146, 30, 58);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(48, 194, 30, 10);
    ctx.fillRect(82, 194, 30, 10);
  }

  function refreshProfileUI() {
    document.getElementById('sidebar-username').textContent = state.username;
    document.getElementById('profile-name-preview').textContent = state.username;
    document.getElementById('username-input').value = state.username;
    document.getElementById('stat-coins').textContent = state.coins.toLocaleString('tr-TR');
    document.getElementById('stat-mined').textContent = state.mined.toLocaleString('tr-TR');
    document.getElementById('stat-islevel').textContent = `Lv. ${state.bestIslandLevel}`;
    document.getElementById('stat-parkour').textContent = state.parkourBest ? `${state.parkourBest}s` : '--';

    drawSkinAvatar(document.getElementById('mini-avatar'), state.skin, false);
    drawSkinAvatar(document.getElementById('skin-preview'), state.skin, true);

    document.getElementById('opt-fov').value = state.fov;
    document.getElementById('fov-val').textContent = state.fov;
    document.getElementById('opt-touch').value = state.touchMode;
    document.getElementById('opt-sound').checked = state.sound;
    document.getElementById('opt-sens').value = state.sensitivity;
    document.getElementById('sens-val').textContent = state.sensitivity.toFixed(1);
    window.zeysxSound.enabled = state.sound;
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

  // Navigation Tabs
  function switchTab(tabId) {
    window.zeysxSound.click();
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabId));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tabId}`));
  }

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
  document.getElementById('sidebar-player-pill').addEventListener('click', () => switchTab('profile'));

  // Profile Save
  document.getElementById('btn-save-profile').addEventListener('click', () => {
    const val = document.getElementById('username-input').value.trim();
    if (val) state.username = val.slice(0, 16);
    window.zeysxSound.coin();
    saveState();
  });

  // Settings listeners
  document.getElementById('opt-fov').addEventListener('input', (e) => {
    state.fov = Number(e.target.value);
    if (engine) engine.fov = state.fov;
    saveState();
  });
  document.getElementById('opt-touch').addEventListener('change', (e) => {
    state.touchMode = e.target.value;
    updateTouchVisibility();
    saveState();
  });
  document.getElementById('opt-sound').addEventListener('change', (e) => {
    state.sound = e.target.checked;
    window.zeysxSound.enabled = state.sound;
    saveState();
  });
  document.getElementById('opt-sens').addEventListener('input', (e) => {
    state.sensitivity = Number(e.target.value);
    if (engine) engine.sensitivity = state.sensitivity;
    saveState();
  });
  document.getElementById('btn-reset-data').addEventListener('click', () => {
    if (confirm('Tüm Zeysx Launcher profil ve rekor verileri sıfırlansın mı?')) {
      localStorage.removeItem(STORAGE_KEY);
      state = { ...defaultState };
      saveState();
      buildSkinGrid();
    }
  });

  // External Web / Eaglercraft Server Launcher
  function openExternalClient(url) {
    if (!url || !/^https?:\/\//i.test(url)) {
      alert('Lütfen geçerli bir https:// adresi girin.');
      return;
    }
    window.zeysxSound.click();
    document.getElementById('external-url-label').textContent = url;
    document.getElementById('external-open-tab').href = url;
    document.getElementById('external-iframe').src = url;
    document.getElementById('external-screen').classList.remove('hidden');
  }

  document.getElementById('btn-open-custom-url').addEventListener('click', () => {
    openExternalClient(document.getElementById('custom-web-url').value.trim());
  });
  document.querySelectorAll('[data-preset-url]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('custom-web-url').value = btn.dataset.presetUrl;
      openExternalClient(btn.dataset.presetUrl);
    });
  });
  document.getElementById('btn-close-external').addEventListener('click', () => {
    document.getElementById('external-iframe').src = 'about:blank';
    document.getElementById('external-screen').classList.add('hidden');
  });

  // ================= 3D GAME LAUNCHER & HUD =================
  function isTouchDevice() {
    if (state.touchMode === 'on') return true;
    if (state.touchMode === 'off') return false;
    return ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  }

  function updateTouchVisibility() {
    const touchEl = document.getElementById('touch-controls');
    touchEl.classList.toggle('hidden', !isTouchDevice());
  }

  function showToast(msg) {
    const el = document.getElementById('hud-toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  function pushChat(msg) {
    const log = document.getElementById('hud-chat-log');
    const div = document.createElement('div');
    div.className = 'chat-msg';
    div.textContent = msg;
    log.appendChild(div);
    while (log.children.length > 5) log.removeChild(log.firstChild);
    setTimeout(() => div.remove(), 9000);
  }

  function renderHotbar() {
    if (!engine) return;
    const hb = document.getElementById('hud-hotbar');
    hb.innerHTML = '';
    engine.hotbar.forEach((bId, i) => {
      const slot = document.createElement('div');
      slot.className = 'hotbar-slot' + (engine.selectedSlot === i ? ' active' : '');
      const num = document.createElement('span');
      num.className = 'slot-num';
      num.textContent = i + 1;
      slot.appendChild(num);
      slot.appendChild(engine.getBlockIconCanvas(bId));
      if (engine.selectedSlot === i && window.ZEYSX_BLOCK_META[bId]) {
        const tip = document.createElement('div');
        tip.className = 'slot-name-tip';
        tip.textContent = window.ZEYSX_BLOCK_META[bId].name;
        slot.appendChild(tip);
      }
      slot.addEventListener('click', (ev) => {
        ev.stopPropagation();
        engine.selectedSlot = i;
        window.zeysxSound.click();
        renderHotbar();
      });
      hb.appendChild(slot);
    });
  }

  function buildBlockPicker() {
    const grid = document.getElementById('block-grid');
    grid.innerHTML = '';
    Object.entries(window.ZEYSX_BLOCK_META).forEach(([idStr, meta]) => {
      const id = Number(idStr);
      if (meta.unbreakable || meta.liquid) return;
      const btn = document.createElement('button');
      btn.className = 'block-pick-btn';
      btn.appendChild(engine.getBlockIconCanvas(id));
      const lbl = document.createElement('span');
      lbl.textContent = meta.name;
      btn.appendChild(lbl);
      btn.addEventListener('click', () => {
        engine.hotbar[engine.selectedSlot] = id;
        window.zeysxSound.click();
        renderHotbar();
        closeBlockPicker();
      });
      grid.appendChild(btn);
    });
  }

  function updateScoreboard(eng) {
    const modeNames = {
      towny: '🏰 TOWNY',
      skyblock: '🏝️ SKYBLOCK',
      minigame: '🎯 MINIGAME',
      faction: '⚔️ FACTION'
    };
    document.getElementById('sb-mode').textContent = modeNames[eng.mode] || eng.mode.toUpperCase();

    const rows = [];
    rows.push(['Oyuncu', state.username]);
    rows.push(['Altın', `${state.coins} 🪙`]);

    if (eng.mode === 'towny') {
      rows.push(['Kasaba', eng.modeState.townName]);
      rows.push(['Claim', `${eng.modeState.claims} Bölge`]);
      document.getElementById('hud-sub-bar').textContent = `🏰 ${eng.modeState.townName} • Claim: ${eng.modeState.claims}`;
    } else if (eng.mode === 'skyblock') {
      if (eng.modeState.islandLevel > state.bestIslandLevel) {
        state.bestIslandLevel = eng.modeState.islandLevel;
        saveState();
      }
      rows.push(['Ada Seviyesi', `Lv. ${eng.modeState.islandLevel}`]);
      rows.push(['Jeneratör', `${eng.modeState.cobbleMined} Taş`]);
      document.getElementById('hud-sub-bar').textContent = `🏝️ Ada Lv.${eng.modeState.islandLevel} • Su+Lav Kırıktaş Jeneratörü`;
    } else if (eng.mode === 'minigame') {
      rows.push(['Parkur', `${eng.modeState.parkourTime.toFixed(1)}s`]);
      rows.push(['Arena Puan', `${eng.modeState.arenaScore}`]);
      document.getElementById('hud-sub-bar').textContent = `🎯 Süre: ${eng.modeState.parkourTime.toFixed(1)}s • Puan: ${eng.modeState.arenaScore}`;
    } else if (eng.mode === 'faction') {
      rows.push(['Klan', `[${eng.modeState.factionName}]`]);
      rows.push(['Baskın / Kill', `${eng.modeState.raidsDone} / ${eng.modeState.kills}`]);
      document.getElementById('hud-sub-bar').textContent = `⚔️ Klan [${eng.modeState.factionName}] • Güç: 10/10`;
    }

    document.getElementById('sb-rows').innerHTML = rows
      .map(([k, v]) => `<div class="sb-row"><span>${k}</span><b>${v}</b></div>`)
      .join('');

    const p = eng.player;
    document.getElementById('sb-coords').textContent =
      `XYZ: ${Math.floor(p.x)} / ${Math.floor(p.y)} / ${Math.floor(p.z)} • ${eng.fps} FPS`;
  }

  function ensureEngine() {
    if (engine) return engine;
    const canvas = document.getElementById('game-canvas');
    engine = new window.VoxelEngine(canvas, {
      getUsername: () => state.username,
      onNotify: (m) => showToast(m),
      onChat: (m) => pushChat(m),
      onAddCoins: (amt) => {
        state.coins += amt;
        saveState();
      },
      onBlockMined: () => {
        state.mined += 1;
        saveState();
      },
      onParkourRecord: (t) => {
        if (!state.parkourBest || t < state.parkourBest) {
          state.parkourBest = t;
          saveState();
        }
      },
      onModeLoaded: (mode) => {
        const actionBtn = document.getElementById('btn-mode-action');
        const labels = {
          towny: '🏰 Arazi Claim',
          skyblock: '🏝️ Adaya Dön (/is)',
          minigame: '🏁 Parkur Sıfırla',
          faction: '🧨 TNT Ateşle'
        };
        actionBtn.textContent = labels[mode] || '⚡ Eylem';
        renderHotbar();
        buildBlockPicker();
        updateScoreboard(engine);
      },
      onHudTick: (eng) => updateScoreboard(eng)
    });

    setupDesktopControls(canvas);
    setupTouchControls(canvas);
    return engine;
  }

  function launchMode(mode) {
    window.zeysxSound.click();
    state.lastMode = mode;
    saveState();

    const eng = ensureEngine();
    eng.fov = state.fov;
    eng.sensitivity = state.sensitivity;

    document.getElementById('game-screen').classList.remove('hidden');
    updateTouchVisibility();

    eng.loadMode(mode);
    eng.start();

    const welcomes = {
      towny: '🏰 Zeysx Towny\'ye hoş geldin! "Arazi Claim" ile kasabanı büyüt, maden kaz!',
      skyblock: '🏝️ Zeysx Skyblock! Kırıktaş jeneratörünü kaz ve komşu adalara köprü kur!',
      minigame: '🎯 Zeysx Minigame! Lav Parkuru\'nu geç veya güneydeki PvP Arenası\'nda hedefleri vur!',
      faction: '⚔️ Zeysx Faction! Doğu yönündeki düşman kalesini TNT ile patlat ve ganimeti al!'
    };
    pushChat(welcomes[mode]);
    showToast(welcomes[mode]);

    if (!isTouchDevice()) {
      document.getElementById('pointer-hint').classList.remove('hidden');
    } else {
      document.getElementById('pointer-hint').classList.add('hidden');
    }
  }

  function exitGame() {
    if (document.pointerLockElement) document.exitPointerLock();
    if (engine) engine.stop();
    document.getElementById('game-screen').classList.add('hidden');
    document.getElementById('pointer-hint').classList.add('hidden');
    closeChat();
    closeBlockPicker();
    refreshProfileUI();
  }

  // Launch button bindings
  document.querySelectorAll('[data-launch]').forEach((btn) => {
    btn.addEventListener('click', () => launchMode(btn.dataset.launch));
  });
  document.getElementById('btn-hero-quickplay').addEventListener('click', () => launchMode(state.lastMode || 'towny'));

  // HUD buttons
  document.getElementById('btn-exit-game').addEventListener('click', exitGame);
  document.getElementById('btn-hint-exit').addEventListener('click', exitGame);
  document.getElementById('btn-mode-action').addEventListener('click', () => {
    if (engine) engine.triggerModeQuickAction();
  });

  // Block Picker Modal
  function openBlockPicker() {
    blocksOpen = true;
    if (document.pointerLockElement) document.exitPointerLock();
    document.getElementById('block-modal').classList.remove('hidden');
  }
  function closeBlockPicker() {
    blocksOpen = false;
    document.getElementById('block-modal').classList.add('hidden');
  }
  document.getElementById('btn-open-blocks').addEventListener('click', openBlockPicker);
  document.getElementById('btn-close-blocks').addEventListener('click', closeBlockPicker);

  // Chat / Command Bar
  function openChat() {
    chatOpen = true;
    if (document.pointerLockElement) document.exitPointerLock();
    document.getElementById('hud-chat-input-wrap').classList.remove('hidden');
    const inp = document.getElementById('hud-chat-input');
    inp.value = '';
    setTimeout(() => inp.focus(), 30);
  }
  function closeChat() {
    chatOpen = false;
    document.getElementById('hud-chat-input-wrap').classList.add('hidden');
  }
  function sendChat() {
    const inp = document.getElementById('hud-chat-input');
    const text = inp.value.trim();
    if (text && engine) engine.runCommand(text);
    closeChat();
  }
  document.getElementById('btn-open-chat').addEventListener('click', openChat);
  document.getElementById('hud-chat-send').addEventListener('click', sendChat);
  document.getElementById('hud-chat-close').addEventListener('click', closeChat);
  document.getElementById('hud-chat-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') sendChat();
    if (e.key === 'Escape') closeChat();
  });

  // Desktop Pointer Lock + Keyboard + Mouse
  function setupDesktopControls(canvas) {
    const hint = document.getElementById('pointer-hint');
    const requestLock = () => {
      if (isTouchDevice() || chatOpen || blocksOpen) return;
      if (canvas.requestPointerLock) canvas.requestPointerLock();
    };

    document.getElementById('btn-resume-play').addEventListener('click', requestLock);
    canvas.addEventListener('click', () => {
      if (!isTouchDevice() && !document.pointerLockElement) requestLock();
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    document.addEventListener('pointerlockchange', () => {
      if (!engine || !engine.running || isTouchDevice()) return;
      const locked = document.pointerLockElement === canvas;
      hint.classList.toggle('hidden', locked || chatOpen || blocksOpen);
    });

    document.addEventListener('mousemove', (e) => {
      if (!engine || !engine.running) return;
      if (document.pointerLockElement === canvas) {
        const s = 0.0024 * engine.sensitivity;
        engine.player.yaw -= e.movementX * s;
        engine.player.pitch = Math.max(-1.52, Math.min(1.52, engine.player.pitch - e.movementY * s));
      }
    });

    window.addEventListener('mousedown', (e) => {
      if (!engine || !engine.running || document.pointerLockElement !== canvas) return;
      if (e.button === 0) engine.actionBreak();
      else if (e.button === 2) engine.actionPlace();
    });

    window.addEventListener('wheel', (e) => {
      if (!engine || !engine.running || chatOpen || blocksOpen) return;
      const dir = e.deltaY > 0 ? 1 : -1;
      engine.selectedSlot = (engine.selectedSlot + dir + 9) % 9;
      renderHotbar();
    });

    window.addEventListener('keydown', (e) => {
      if (!engine || !engine.running) return;
      if (chatOpen) return;
      if (e.code === 'KeyT' && !blocksOpen) {
        e.preventDefault();
        openChat();
        return;
      }
      if (e.code === 'KeyE') {
        e.preventDefault();
        blocksOpen ? closeBlockPicker() : openBlockPicker();
        return;
      }
      if (e.code.startsWith('Digit')) {
        const d = Number(e.code.replace('Digit', ''));
        if (d >= 1 && d <= 9) {
          engine.selectedSlot = d - 1;
          renderHotbar();
        }
      }
      engine.keys[e.code] = true;
    });

    window.addEventListener('keyup', (e) => {
      if (engine) engine.keys[e.code] = false;
    });
  }

  // Mobile / iOS Touch Controls (Joystick + Right-side Look + Action Buttons)
  function setupTouchControls(canvas) {
    const joyZone = document.getElementById('joystick-zone');
    const joyKnob = document.getElementById('joystick-knob');
    let joyTouchId = null;
    let joyOrigin = { x: 0, y: 0 };

    joyZone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      joyTouchId = t.identifier;
      const rect = joyZone.getBoundingClientRect();
      joyOrigin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      updateJoy(t.clientX, t.clientY);
    }, { passive: false });

    joyZone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === joyTouchId) updateJoy(t.clientX, t.clientY);
      }
    }, { passive: false });

    const resetJoy = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyTouchId) {
          joyTouchId = null;
          engine.joy = { x: 0, y: 0 };
          joyKnob.style.transform = 'translate(0px, 0px)';
        }
      }
    };
    joyZone.addEventListener('touchend', resetJoy);
    joyZone.addEventListener('touchcancel', resetJoy);

    function updateJoy(cx, cy) {
      const maxR = 40;
      let dx = cx - joyOrigin.x;
      let dy = cy - joyOrigin.y;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      engine.joy = { x: dx / maxR, y: dy / maxR };
    }

    // Touch-drag on canvas to look around
    let lookTouchId = null;
    let lastLook = { x: 0, y: 0 };

    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (lookTouchId !== null) return;
      const t = e.changedTouches[0];
      lookTouchId = t.identifier;
      lastLook = { x: t.clientX, y: t.clientY };
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === lookTouchId && engine) {
          const dx = t.clientX - lastLook.x;
          const dy = t.clientY - lastLook.y;
          lastLook = { x: t.clientX, y: t.clientY };
          const s = 0.0055 * engine.sensitivity;
          engine.player.yaw -= dx * s;
          engine.player.pitch = Math.max(-1.52, Math.min(1.52, engine.player.pitch - dy * s));
        }
      }
    }, { passive: false });

    const endLook = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === lookTouchId) lookTouchId = null;
      }
    };
    canvas.addEventListener('touchend', endLook);
    canvas.addEventListener('touchcancel', endLook);

    // Action buttons
    const btnJump = document.getElementById('touch-jump');
    btnJump.addEventListener('touchstart', (e) => { e.preventDefault(); if (engine) engine.keys['Space'] = true; }, { passive: false });
    btnJump.addEventListener('touchend', (e) => { e.preventDefault(); if (engine) engine.keys['Space'] = false; }, { passive: false });

    document.getElementById('touch-break').addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (engine) engine.actionBreak();
    }, { passive: false });

    document.getElementById('touch-place').addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (engine) engine.actionPlace();
    }, { passive: false });
  }

  // Subtle live online counter variation
  setInterval(() => {
    const el = document.getElementById('online-count');
    if (el) {
      const n = 1410 + Math.floor(Math.random() * 48);
      el.textContent = n.toLocaleString('en-US');
    }
  }, 6000);

  // Initialize
  buildSkinGrid();
  refreshProfileUI();
})();
