/**
 * fitur-pendakian.js — Jejak Nusantara: Ekspedisi Gunung
 * Modul terpisah & aman (tanpa mengubah logika inti index.html):
 * 1. Lapor Pos Basecamp & Registrasi SIMAKSI ([E])
 * 2. Mendirikan Tenda Camp & Memasak / Menyeduh Kopi Hangat ([T] & [E])
 * 3. Operasi Semut — Pungut Sampah di Jalur Pendakian ([E])
 * 4. Tantangan Cuaca Kabut Tebal & Peringatan Hipotermia (> 2.200 MDPL)
 */
(function () {
  try {
    'use strict';

    // =========================================================================
    // 1. STATE MODUL
    // =========================================================================
    const state = {
      activeMapId: null,
      trackedWorldRoot: null,
      simaksiRegistered: {},      // { [mapId]: true }
      peduliAlamScore: 0,
      collectedTrashTotal: 0,
      bodyTemp: 37.0,
      warmBuffSeconds: 0,
      simaksiMeshGroup: null,
      simaksiPos: null,
      trashItems: [],             // [{ id, mesh, pos, collected }]
      campGroup: null,
      campPos: null,
      campFlame: null,
      campLight: null,
      dialogOpen: null,           // null | 'simaksi' | 'camp'
      activePrompt: null,         // { key, text, type, data }
      toastTimer: null,
      lastTickTime: performance.now()
    };

    // =========================================================================
    // 2. SAFE ACCESSORS KE GLOBAL index.html
    // =========================================================================
    function getMapId() {
      try {
        if (typeof currentMap !== 'undefined' && currentMap && currentMap.id) return currentMap.id;
      } catch (_) {}
      return 'rumah';
    }

    function isInGameplay() {
      const titleScreen = document.getElementById('title-screen');
      return !!titleScreen && titleScreen.classList.contains('hidden');
    }

    function isMountainMap() {
      const id = getMapId();
      return id === 'semeru' || id === 'toba' || id === 'ijen';
    }

    function safeGetTerrainHeight(x, z) {
      try {
        if (typeof getTerrainHeight === 'function') return getTerrainHeight(x, z);
      } catch (_) {}
      return 0;
    }

    function getCurrentMdpl() {
      try {
        const el = document.getElementById('hud-mdpl');
        if (el && el.textContent) {
          const digits = el.textContent.replace(/[^\d]/g, '');
          if (digits) return parseInt(digits, 10);
        }
      } catch (_) {}
      return 1500;
    }

    function isWeatherCold() {
      try {
        if (typeof weatherState !== 'undefined' && weatherState) {
          if (weatherState.mode === 'rain' || weatherState.mode === 'storm' || weatherState.mode === 'fog') {
            return true;
          }
          if (typeof weatherState.rainIntensity === 'number' && weatherState.rainIntensity > 0.25) return true;
        }
      } catch (_) {}
      return false;
    }

    function getPlayerPos() {
      try {
        if (typeof player !== 'undefined' && player && player.pos) return player.pos;
      } catch (_) {}
      return null;
    }

    function getPlayerYaw() {
      try {
        if (typeof player !== 'undefined' && player && typeof player.yaw === 'number') return player.yaw;
      } catch (_) {}
      return 0;
    }

    function isDriving() {
      try {
        if (typeof inJeep !== 'undefined') return !!inJeep;
      } catch (_) {}
      return false;
    }

    function unlockPointer() {
      try {
        if (document.pointerLockElement && document.exitPointerLock) {
          document.exitPointerLock();
        }
      } catch (_) {}
    }

    // =========================================================================
    // 3. STYLES & UI
    // =========================================================================
    function injectStyles() {
      if (document.getElementById('jn-fitur-pendakian-styles')) return;
      const style = document.createElement('style');
      style.id = 'jn-fitur-pendakian-styles';
      style.textContent = `
        #jn-hike-hud {
          position: fixed;
          top: 56px;
          right: 16px;
          z-index: 8200;
          display: none;
          flex-direction: column;
          align-items: flex-end;
          gap: 6px;
          pointer-events: none;
          font-family: 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif;
        }
        #jn-hike-hud.visible { display: flex; }

        .jn-hike-pill {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 5px 11px;
          border-radius: 999px;
          font-size: 11.5px;
          font-weight: 700;
          color: #f8fafc;
          background: rgba(15, 23, 42, 0.76);
          border: 1px solid rgba(148, 163, 184, 0.28);
          backdrop-filter: blur(8px);
          box-shadow: 0 6px 18px rgba(0, 0, 0, 0.28);
        }
        .jn-hike-pill.ok {
          color: #a7f3d0;
          border-color: rgba(52, 211, 153, 0.5);
          background: rgba(6, 78, 59, 0.78);
        }
        .jn-hike-pill.cold {
          color: #fecaca;
          border-color: rgba(248, 113, 113, 0.75);
          background: rgba(127, 29, 29, 0.85);
        }

        #jn-hike-prompt {
          position: fixed;
          bottom: 112px;
          left: 50%;
          transform: translateX(-50%);
          z-index: 8500;
          display: none;
          align-items: center;
          gap: 8px;
          padding: 9px 16px;
          border-radius: 999px;
          background: rgba(15, 23, 42, 0.88);
          border: 1px solid rgba(251, 191, 36, 0.65);
          color: #fef3c7;
          font-family: 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif;
          font-size: 13px;
          font-weight: 700;
          box-shadow: 0 10px 26px rgba(0, 0, 0, 0.42);
          pointer-events: none;
        }
        #jn-hike-prompt.visible { display: inline-flex; }

        #jn-hypo-warning {
          position: fixed;
          top: 98px;
          left: 50%;
          transform: translateX(-50%);
          z-index: 8800;
          display: none;
          align-items: center;
          gap: 8px;
          padding: 9px 18px;
          border-radius: 12px;
          background: rgba(127, 29, 29, 0.92);
          border: 1px solid rgba(252, 165, 165, 0.85);
          color: #fef2f2;
          font-family: 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif;
          font-size: 13px;
          font-weight: 800;
          box-shadow: 0 12px 28px rgba(127, 29, 29, 0.5);
          animation: jnHypoPulse 1.4s ease-in-out infinite;
          pointer-events: none;
          text-align: center;
          max-width: 92vw;
        }
        #jn-hypo-warning.visible { display: inline-flex; }
        @keyframes jnHypoPulse {
          0%, 100% { transform: translateX(-50%) scale(1); }
          50% { transform: translateX(-50%) scale(1.03); }
        }

        #jn-hike-toast {
          position: fixed;
          bottom: 162px;
          left: 50%;
          transform: translateX(-50%) translateY(10px);
          z-index: 9600;
          opacity: 0;
          pointer-events: none;
          padding: 9px 18px;
          border-radius: 12px;
          background: rgba(6, 78, 59, 0.94);
          border: 1px solid rgba(52, 211, 153, 0.7);
          color: #ecfdf5;
          font-family: 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif;
          font-size: 13px;
          font-weight: 700;
          box-shadow: 0 12px 28px rgba(0, 0, 0, 0.4);
          transition: opacity 0.25s ease, transform 0.25s ease;
          max-width: 90vw;
          text-align: center;
        }
        #jn-hike-toast.visible {
          opacity: 1;
          transform: translateX(-50%) translateY(0);
        }

        #jn-hike-modal {
          position: fixed;
          inset: 0;
          z-index: 10060;
          display: none;
          align-items: center;
          justify-content: center;
          padding: 16px;
          background: rgba(2, 6, 23, 0.72);
          backdrop-filter: blur(8px);
          font-family: 'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif;
        }
        #jn-hike-modal.open { display: flex; }

        .jn-hm-card {
          width: min(460px, 100%);
          background: linear-gradient(160deg, rgba(15, 23, 42, 0.97), rgba(28, 35, 31, 0.96));
          border: 1px solid rgba(251, 191, 36, 0.45);
          border-radius: 18px;
          padding: 22px 24px;
          color: #f8fafc;
          box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
        }
        .jn-hm-title {
          margin: 0 0 6px;
          font-size: 20px;
          font-weight: 800;
          color: #fef3c7;
        }
        .jn-hm-sub {
          margin: 0 0 14px;
          font-size: 13px;
          color: #cbd5e1;
          line-height: 1.5;
        }
        .jn-hm-list {
          display: grid;
          gap: 8px;
          margin-bottom: 16px;
        }
        .jn-hm-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 9px 12px;
          border-radius: 10px;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(148, 163, 184, 0.18);
          font-size: 13px;
        }
        .jn-hm-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 9px;
          justify-content: flex-end;
        }
        .jn-hm-btn {
          padding: 10px 15px;
          border-radius: 10px;
          border: 1px solid rgba(148, 163, 184, 0.35);
          background: rgba(30, 41, 59, 0.88);
          color: #e2e8f0;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
        }
        .jn-hm-btn.primary {
          background: linear-gradient(135deg, #059669, #047857);
          border-color: rgba(52, 211, 153, 0.7);
          color: #ecfdf5;
        }
        .jn-hm-btn.warm {
          background: linear-gradient(135deg, #d97706, #b45309);
          border-color: rgba(251, 191, 36, 0.75);
          color: #fffbeb;
        }
        .jn-hm-btn:hover { filter: brightness(1.08); }
      `;
      document.head.appendChild(style);
    }

    function ensureUI() {
      injectStyles();

      if (!document.getElementById('jn-hike-hud')) {
        const hud = document.createElement('div');
        hud.id = 'jn-hike-hud';
        hud.innerHTML = `
          <div class="jn-hike-pill" id="jn-pill-simaksi">📋 SIMAKSI: Belum Daftar</div>
          <div class="jn-hike-pill" id="jn-pill-temp">🌡️ Suhu Tubuh: 37.0°C</div>
          <div class="jn-hike-pill" id="jn-pill-eco">♻️ Peduli Alam: 0</div>
          <div class="jn-hike-pill" id="jn-pill-camp">⛺ [T] Dirikan Tenda Camp</div>
        `;
        document.body.appendChild(hud);
      }

      if (!document.getElementById('jn-hike-prompt')) {
        const p = document.createElement('div');
        p.id = 'jn-hike-prompt';
        document.body.appendChild(p);
      }

      if (!document.getElementById('jn-hypo-warning')) {
        const w = document.createElement('div');
        w.id = 'jn-hypo-warning';
        w.textContent = '⚠ Waspada Hipotermia! Segera minum Kopi Hangat / dirikan Tenda [T]';
        document.body.appendChild(w);
      }

      if (!document.getElementById('jn-hike-toast')) {
        const t = document.createElement('div');
        t.id = 'jn-hike-toast';
        document.body.appendChild(t);
      }

      if (!document.getElementById('jn-hike-modal')) {
        const m = document.createElement('div');
        m.id = 'jn-hike-modal';
        m.setAttribute('role', 'dialog');
        m.setAttribute('aria-modal', 'true');
        m.innerHTML = `<div class="jn-hm-card" id="jn-hm-card"></div>`;
        m.addEventListener('click', (e) => {
          if (e.target === m) closeModal();
        });
        document.body.appendChild(m);
      }
    }

    function showToast(msg) {
      const el = document.getElementById('jn-hike-toast');
      if (!el) return;
      el.textContent = msg;
      el.classList.add('visible');
      if (state.toastTimer) clearTimeout(state.toastTimer);
      state.toastTimer = setTimeout(() => el.classList.remove('visible'), 3600);
    }

    function closeModal() {
      const m = document.getElementById('jn-hike-modal');
      if (m) m.classList.remove('open');
      state.dialogOpen = null;
    }

    // =========================================================================
    // 4. OBJEK 3D: POS SIMAKSI, SAMPAH JALUR, & TENDA CAMP
    // =========================================================================
    function clearMapObjects() {
      state.simaksiMeshGroup = null;
      state.simaksiPos = null;
      state.trashItems = [];
      state.campGroup = null;
      state.campPos = null;
      state.campFlame = null;
      state.campLight = null;
    }

    function buildSimaksiPost() {
      if (typeof THREE === 'undefined' || typeof worldRoot === 'undefined' || !worldRoot) return;
      if (typeof currentMap === 'undefined' || !currentMap || !currentMap.spawn) return;

      const sp = currentMap.spawn;
      const sx = sp.x - 4.2;
      const sz = sp.z - 2.6;
      const sy = safeGetTerrainHeight(sx, sz);

      const group = new THREE.Group();
      group.position.set(sx, sy, sz);
      group.rotation.y = 0.35;

      // Meja registrasi kayu
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.9 });
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1c, roughness: 0.95 });
      const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 0.85), woodMat);
      tableTop.position.set(0, 0.86, 0);
      tableTop.castShadow = tableTop.receiveShadow = true;
      group.add(tableTop);

      [[-0.82, -0.32], [0.82, -0.32], [-0.82, 0.32], [0.82, 0.32]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.08), darkMat);
        leg.position.set(lx, 0.425, lz);
        group.add(leg);
      });

      // Buku / papan registrasi SIMAKSI di atas meja
      const clipboard = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.04, 0.3),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 })
      );
      clipboard.position.set(0.25, 0.93, 0.05);
      clipboard.rotation.y = -0.2;
      group.add(clipboard);

      // Papan nama SIMAKSI
      const signPost = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.55, 0.08), darkMat);
      signPost.position.set(-1.15, 0.78, -0.25);
      group.add(signPost);
      const signBoard = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.46, 0.06),
        new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.75 })
      );
      signBoard.position.set(-1.15, 1.48, -0.25);
      group.add(signBoard);

      // Petugas Basecamp (Ranger)
      const officer = new THREE.Group();
      officer.position.set(0, 0, -0.78);
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.28, 0.9, 10),
        new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.8 })
      );
      body.position.y = 1.02;
      body.castShadow = true;
      officer.add(body);

      const legs = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.18, 0.7, 10),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 })
      );
      legs.position.y = 0.35;
      officer.add(legs);

      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0xd6a57a, roughness: 0.72 })
      );
      head.position.y = 1.62;
      officer.add(head);

      const hat = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.26, 0.14, 12),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.65 })
      );
      hat.position.y = 1.76;
      officer.add(hat);

      group.add(officer);
      worldRoot.add(group);

      state.simaksiMeshGroup = group;
      state.simaksiPos = new THREE.Vector3(sx, sy, sz);
    }

    function buildOperasiSemutTrash() {
      if (typeof THREE === 'undefined' || typeof worldRoot === 'undefined' || !worldRoot) return;
      if (typeof activeTrailSamples === 'undefined' || !activeTrailSamples || activeTrailSamples.length < 6) return;

      const bottleMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8, transparent: true, opacity: 0.78, roughness: 0.25, metalness: 0.1
      });
      const capMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 });
      const wrapperMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.48 });

      const count = 9;
      for (let i = 0; i < count; i++) {
        const t = 0.12 + (i / (count - 1)) * 0.82;
        const idx = Math.min(activeTrailSamples.length - 1, Math.floor(t * (activeTrailSamples.length - 1)));
        const sample = activeTrailSamples[idx];
        const side = i % 2 === 0 ? 1 : -1;
        const tx = sample.x + side * (1.1 + (i % 3) * 0.45);
        const tz = sample.z + (i % 3 - 1) * 0.55;
        const ty = safeGetTerrainHeight(tx, tz);

        const item = new THREE.Group();
        if (i % 2 === 0) {
          // Botol plastik
          const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.34, 8), bottleMat);
          bottle.rotation.z = Math.PI * 0.42;
          bottle.position.y = 0.12;
          item.add(bottle);
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.07, 8), capMat);
          cap.rotation.z = Math.PI * 0.42;
          cap.position.set(-0.18, 0.16, 0);
          item.add(cap);
        } else {
          // Bungkus makanan
          const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.22), wrapperMat);
          wrap.position.y = 0.05;
          wrap.rotation.y = i * 0.7;
          item.add(wrap);
        }
        // Penanda kilau kecil agar mudah dilihat di jalur
        const glow = new THREE.Mesh(
          new THREE.RingGeometry(0.24, 0.32, 16),
          new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
        );
        glow.rotation.x = -Math.PI / 2;
        glow.position.y = 0.04;
        item.add(glow);

        item.position.set(tx, ty, tz);
        worldRoot.add(item);

        state.trashItems.push({
          id: `sampah-${i}`,
          mesh: item,
          pos: new THREE.Vector3(tx, ty, tz),
          collected: false
        });
      }
    }

    function toggleCampTent() {
      if (!isInGameplay() || !isMountainMap() || isDriving()) return;
      if (typeof THREE === 'undefined' || typeof worldRoot === 'undefined' || !worldRoot) return;
      const pPos = getPlayerPos();
      if (!pPos) return;

      if (state.campGroup) {
        worldRoot.remove(state.campGroup);
        state.campGroup = null;
        state.campPos = null;
        state.campFlame = null;
        state.campLight = null;
        if (state.dialogOpen === 'camp') closeModal();
        showToast('⛺ Tenda Camp dibongkar & disimpan kembali ke carrier.');
        updateHUD();
        return;
      }

      const yaw = getPlayerYaw();
      const cx = pPos.x - Math.sin(yaw) * 3.1;
      const cz = pPos.z - Math.cos(yaw) * 3.1;
      const cy = safeGetTerrainHeight(cx, cz);

      const camp = new THREE.Group();
      camp.position.set(cx, cy, cz);
      camp.rotation.y = yaw;

      // Tenda dome
      const tentMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.78 });
      const flyMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.8 });
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(1.45, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
        tentMat
      );
      dome.scale.set(1.05, 0.86, 1.35);
      dome.castShadow = dome.receiveShadow = true;
      camp.add(dome);

      const doorFlap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.08), flyMat);
      doorFlap.position.set(0, 0.46, 1.52);
      camp.add(doorFlap);

      // Kompor portable / api unggun kecil di depan tenda
      const fireRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.08, 6, 12),
        new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.95 })
      );
      fireRing.rotation.x = Math.PI / 2;
      fireRing.position.set(0.95, 0.08, 1.65);
      camp.add(fireRing);

      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.42, 8),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
      );
      flame.position.set(0.95, 0.28, 1.65);
      camp.add(flame);

      const fireLight = new THREE.PointLight(0xff9f43, 2.2, 9, 1.6);
      fireLight.position.set(0.95, 0.65, 1.65);
      camp.add(fireLight);

      worldRoot.add(camp);
      state.campGroup = camp;
      state.campPos = new THREE.Vector3(cx, cy, cz);
      state.campFlame = flame;
      state.campLight = fireLight;

      showToast('⛺ Tenda Camp berdiri! Dekati & tekan [E] untuk istirahat atau seduh kopi hangat.');
      updateHUD();
    }

    // =========================================================================
    // 5. DIALOG SIMAKSI & TENDA CAMP
    // =========================================================================
    function openSimaksiDialog() {
      const m = document.getElementById('jn-hike-modal');
      const card = document.getElementById('jn-hm-card');
      if (!m || !card) return;
      unlockPointer();
      state.dialogOpen = 'simaksi';

      const mapId = getMapId();
      const already = !!state.simaksiRegistered[mapId];
      const hasCarrier = true;
      const hasDrink = (typeof inventory !== 'undefined' && inventory)
        ? ((inventory.water || 0) + (inventory.coffee || 0)) > 0
        : true;
      const hasLight = true;

      card.innerHTML = `
        <h3 class="jn-hm-title">📋 Pos Basecamp • Registrasi SIMAKSI</h3>
        <p class="jn-hm-sub">Petugas Basecamp memeriksa kelengkapan keselamatan pendakian Anda sebelum menuju puncak.</p>
        <div class="jn-hm-list">
          <div class="jn-hm-item"><span>🎒 Tas Carrier & Perlengkapan</span><strong>${hasCarrier ? '✔ Lengkap' : '⚠ Belum'}</strong></div>
          <div class="jn-hm-item"><span>💧 Logistik Air / Kopi Hangat</span><strong>${hasDrink ? '✔ Tersedia' : '⚠ Kosong'}</strong></div>
          <div class="jn-hm-item"><span>🔦 Senter / Penerangan</span><strong>${hasLight ? '✔ Siap' : '⚠ Belum'}</strong></div>
          <div class="jn-hm-item"><span>📄 Status SIMAKSI</span><strong>${already ? 'SIMAKSI Terdaftar ✔' : 'Menunggu Registrasi'}</strong></div>
        </div>
        <div class="jn-hm-actions">
          <button type="button" class="jn-hm-btn" id="jn-hm-close">Tutup</button>
          <button type="button" class="jn-hm-btn primary" id="jn-hm-register">${already ? 'Perbarui Bonus Stamina' : 'Daftar & Ambil SIMAKSI ✔'}</button>
        </div>
      `;
      m.classList.add('open');

      card.querySelector('#jn-hm-close').addEventListener('click', closeModal);
      card.querySelector('#jn-hm-register').addEventListener('click', () => {
        state.simaksiRegistered[mapId] = true;
        if (typeof player !== 'undefined' && player) {
          player.stamina = 100;
          player.exhausted = false;
        }
        state.bodyTemp = Math.max(state.bodyTemp, 37.0);
        showToast('✔ SIMAKSI Terdaftar! Bonus Stamina awal 100% diberikan.');
        closeModal();
        updateHUD();
      });
    }

    function openCampDialog() {
      const m = document.getElementById('jn-hike-modal');
      const card = document.getElementById('jn-hm-card');
      if (!m || !card) return;
      unlockPointer();
      state.dialogOpen = 'camp';

      card.innerHTML = `
        <h3 class="jn-hm-title">⛺ Tenda Camp & Kompor Portable</h3>
        <p class="jn-hm-sub">Suhu tubuh saat ini: <strong>${state.bodyTemp.toFixed(1)}°C</strong>. Pilih aktivitas pemulihan sebelum melanjutkan pendakian.</p>
        <div class="jn-hm-actions" style="justify-content:stretch;flex-direction:column;">
          <button type="button" class="jn-hm-btn primary" id="jn-camp-rest">😴 Beristirahat di Tenda (Stamina 100% & Suhu 37.0°C)</button>
          <button type="button" class="jn-hm-btn warm" id="jn-camp-cook">☕ Seduh Kopi & Masak Hangat (Lapar 100% & Kehangatan Ekstra)</button>
          <button type="button" class="jn-hm-btn" id="jn-camp-close">Tutup</button>
        </div>
      `;
      m.classList.add('open');

      card.querySelector('#jn-camp-rest').addEventListener('click', () => {
        if (typeof player !== 'undefined' && player) {
          player.stamina = 100;
          player.exhausted = false;
        }
        state.bodyTemp = 37.0;
        showToast('😴 Istirahat selesai! Stamina 100% & Suhu Tubuh normal 37.0°C.');
        closeModal();
        updateHUD();
      });

      card.querySelector('#jn-camp-cook').addEventListener('click', () => {
        if (typeof player !== 'undefined' && player) {
          player.hunger = 100;
          if (typeof player.thirst === 'number') {
            player.thirst = Math.min(100, player.thirst + 50);
          }
        }
        state.bodyTemp = 37.4;
        state.warmBuffSeconds = 90;
        showToast('☕ Kopi & makanan hangat dinikmati! Bar Lapar penuh & tubuh hangat ekstra.');
        closeModal();
        updateHUD();
      });

      card.querySelector('#jn-camp-close').addEventListener('click', closeModal);
    }

    // =========================================================================
    // 6. UPDATE LOOP & INTERAKSI
    // =========================================================================
    function syncMapState() {
      const mapId = getMapId();
      const rootRef = (typeof worldRoot !== 'undefined') ? worldRoot : null;
      if (mapId !== state.activeMapId || rootRef !== state.trackedWorldRoot) {
        state.activeMapId = mapId;
        state.trackedWorldRoot = rootRef;
        clearMapObjects();
        if (isMountainMap() && rootRef) {
          buildSimaksiPost();
          buildOperasiSemutTrash();
        }
      }
    }

    function updateHUD() {
      const hud = document.getElementById('jn-hike-hud');
      if (!hud) return;
      const show = isInGameplay() && isMountainMap();
      hud.classList.toggle('visible', show);
      if (!show) {
        const w = document.getElementById('jn-hypo-warning');
        if (w) w.classList.remove('visible');
        return;
      }

      const simaksiEl = document.getElementById('jn-pill-simaksi');
      const registered = !!state.simaksiRegistered[getMapId()];
      simaksiEl.textContent = registered ? '✔ SIMAKSI Terdaftar' : '📋 SIMAKSI: Belum Daftar';
      simaksiEl.classList.toggle('ok', registered);

      const tempEl = document.getElementById('jn-pill-temp');
      tempEl.textContent = `🌡️ Suhu Tubuh: ${state.bodyTemp.toFixed(1)}°C`;
      tempEl.classList.toggle('cold', state.bodyTemp < 35.5);

      const ecoEl = document.getElementById('jn-pill-eco');
      ecoEl.textContent = `♻️ Peduli Alam: ${state.peduliAlamScore}`;

      const campEl = document.getElementById('jn-pill-camp');
      campEl.textContent = state.campGroup ? '⛺ [T] Bongkar Tenda' : '⛺ [T] Dirikan Tenda Camp';

      const warnEl = document.getElementById('jn-hypo-warning');
      if (warnEl) warnEl.classList.toggle('visible', state.bodyTemp < 35.5);
    }

    function tick() {
      try {
        const now = performance.now();
        const dt = Math.min(0.5, (now - state.lastTickTime) / 1000);
        state.lastTickTime = now;

        if (!isInGameplay()) {
          updateHUD();
          return;
        }

        syncMapState();
        if (!isMountainMap()) {
          const p = document.getElementById('jn-hike-prompt');
          if (p) p.classList.remove('visible');
          updateHUD();
          return;
        }

        // Animasi api unggun / kompor tenda
        if (state.campFlame) {
          const flick = 0.88 + Math.sin(now * 0.018) * 0.14 + Math.cos(now * 0.031) * 0.08;
          state.campFlame.scale.set(1, flick, 1);
          if (state.campLight) state.campLight.intensity = 1.9 + flick * 0.55;
        }

        // Update Suhu Tubuh (Hipotermia di > 2.200 MDPL atau cuaca kabut/hujan)
        const mdpl = getCurrentMdpl();
        const cold = isWeatherCold();
        const nearCamp = state.campPos && getPlayerPos() &&
          Math.hypot(getPlayerPos().x - state.campPos.x, getPlayerPos().z - state.campPos.z) < 5.5;

        if (state.warmBuffSeconds > 0) state.warmBuffSeconds = Math.max(0, state.warmBuffSeconds - dt);

        if (nearCamp) {
          state.bodyTemp = Math.min(37.0, state.bodyTemp + dt * 0.35);
        } else if (state.warmBuffSeconds > 0) {
          state.bodyTemp = Math.max(36.6, state.bodyTemp - dt * 0.01);
        } else if (mdpl > 2200 || cold) {
          const rate = (mdpl > 2200 ? 0.045 : 0.02) + (cold ? 0.035 : 0);
          state.bodyTemp = Math.max(33.5, state.bodyTemp - dt * rate);
        } else {
          state.bodyTemp = Math.min(37.0, state.bodyTemp + dt * 0.08);
        }

        // Deteksi prompt interaksi terdekat
        state.activePrompt = null;
        const pPos = getPlayerPos();
        if (pPos && !isDriving() && !state.dialogOpen) {
          if (state.campPos && Math.hypot(pPos.x - state.campPos.x, pPos.z - state.campPos.z) < 4.2) {
            state.activePrompt = { type: 'camp', text: '[E] Tenda Camp • Istirahat / Seduh Kopi' };
          } else if (state.simaksiPos && Math.hypot(pPos.x - state.simaksiPos.x, pPos.z - state.simaksiPos.z) < 4.6) {
            state.activePrompt = {
              type: 'simaksi',
              text: state.simaksiRegistered[getMapId()]
                ? '[E] Pos Basecamp • SIMAKSI Terdaftar ✔'
                : '[E] Lapor Pos Basecamp & Registrasi SIMAKSI'
            };
          } else {
            for (let i = 0; i < state.trashItems.length; i++) {
              const item = state.trashItems[i];
              if (item.collected) continue;
              if (Math.hypot(pPos.x - item.pos.x, pPos.z - item.pos.z) < 3.8) {
                state.activePrompt = { type: 'trash', data: item, text: '[E] Pungut Sampah - Operasi Semut' };
                break;
              }
            }
          }
        }

        const promptEl = document.getElementById('jn-hike-prompt');
        if (promptEl) {
          if (state.activePrompt) {
            promptEl.textContent = state.activePrompt.text;
            promptEl.classList.add('visible');
          } else {
            promptEl.classList.remove('visible');
          }
        }

        updateHUD();
      } catch (err) {
        console.warn('Fitur Pendakian tick:', err);
      }
    }

    function handleKeyDown(e) {
      if (!isInGameplay() || !isMountainMap()) return;
      if (e.repeat) return;

      if (e.code === 'KeyT' && !isDriving() && !state.dialogOpen) {
        toggleCampTent();
        return;
      }

      if (e.code === 'Escape' && state.dialogOpen) {
        closeModal();
        return;
      }

      if (e.code === 'KeyE' && state.activePrompt && !state.dialogOpen && !isDriving()) {
        if (state.activePrompt.type === 'simaksi') {
          openSimaksiDialog();
        } else if (state.activePrompt.type === 'camp') {
          openCampDialog();
        } else if (state.activePrompt.type === 'trash') {
          const item = state.activePrompt.data;
          if (item && !item.collected) {
            item.collected = true;
            if (item.mesh && item.mesh.parent) item.mesh.parent.remove(item.mesh);
            state.peduliAlamScore += 10;
            state.collectedTrashTotal += 1;
            showToast(`♻️ Sampah dipungut! Peduli Alam +10 (Total: ${state.peduliAlamScore})`);
            state.activePrompt = null;
            updateHUD();
          }
        }
      }
    }

    function init() {
      ensureUI();
      window.addEventListener('keydown', handleKeyDown);
      setInterval(tick, 180);
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  } catch (e) {
    console.warn('Fitur Pendakian:', e);
  }
})();
