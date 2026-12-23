(function (global) {
  const {
    getTerrainHeight,
    OpenWorldScene,
    createPlayerMesh,
    createVehicleMesh,
    createResourceMesh,
    createCoopBeacon,
    NetworkClient,
    TouchControls,
  } = global.OpenWorld;

  const canvas = document.getElementById('game-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x60a5fa, 0.0042);

  const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.5, 320);
  const worldScene = new OpenWorldScene(scene);
  const controls = new global.OpenWorld.TouchControls();
  const gameSettings = new global.OpenWorld.GameSettings();
  gameSettings.applyToEngine({ renderer, camera, scene, controls });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Game State
  let myPlayer = null;
  let worldMeta = null;
  let localMesh = null;
  let drivingVehicleId = null;
  let dayTime = 0.45;
  let velY = 0;
  let grounded = true;

  const remotePlayers = new Map(); // username -> { mesh, targetX, targetY, targetZ, targetYaw, anim }
  const vehicleMeshes = new Map(); // id -> { mesh, data }
  const resourceMeshes = new Map(); // id -> { mesh, node }
  let coopState = { active: false, participants: [] };
  const coopBeacon = createCoopBeacon();
  scene.add(coopBeacon);

  // Toast helper
  let toastTimer = null;
  function showToast(text, isError = false) {
    const el = document.getElementById('toast');
    el.textContent = text;
    el.style.background = isError ? 'rgba(220, 38, 38, 0.92)' : 'rgba(16, 185, 129, 0.92)';
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  function addChatLine(html, isSys = false) {
    const box = document.getElementById('chat-box');
    const div = document.createElement('div');
    div.className = isSys ? 'chat-line chat-sys' : 'chat-line';
    div.innerHTML = html;
    box.appendChild(div);
    while (box.children.length > 25) box.removeChild(box.firstChild);
    box.scrollTop = box.scrollHeight;
  }

  function updateHud() {
    if (!myPlayer) return;
    document.getElementById('hud-name').textContent = myPlayer.username;
    document.getElementById('hud-level').textContent = myPlayer.level;
    document.getElementById('hud-coins').textContent = myPlayer.coins;

    const totalHours = Math.floor(dayTime * 24);
    const totalMins = Math.floor((dayTime * 24 * 60) % 60);
    document.getElementById('hud-time').textContent =
      `${String(totalHours).padStart(2, '0')}:${String(totalMins).padStart(2, '0')}`;

    if (worldMeta) {
      let zoneName = 'Open Countryside';
      for (const b of worldMeta.biomes) {
        if (Math.hypot(myPlayer.x - b.x, myPlayer.z - b.z) <= b.radius) {
          zoneName = b.name;
          break;
        }
      }
      document.getElementById('hud-zone').textContent = zoneName;
    }

    const btnDrive = document.getElementById('btn-drive');
    btnDrive.textContent = drivingVehicleId ? 'Exit' : 'Drive';
    btnDrive.classList.toggle('active', Boolean(drivingVehicleId));
  }

  function drawMinimap() {
    if (!myPlayer) return;
    const mm = document.getElementById('minimap');
    const ctx = mm.getContext('2d');
    const w = mm.width;
    const h = mm.height;
    ctx.clearRect(0, 0, w, h);

    const toMap = (wx, wz) => [((wx + 400) / 800) * w, ((wz + 400) / 800) * h];

    // Biomes
    if (worldMeta) {
      const colors = { city: '#64748b', village: '#d97706', forest: '#15803d', mountains: '#cbd5e1', sea: '#0284c7' };
      for (const b of worldMeta.biomes) {
        const [mx, my] = toMap(b.x, b.z);
        ctx.fillStyle = colors[b.id] || '#475569';
        ctx.beginPath();
        ctx.arc(mx, my, (b.radius / 800) * w, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Vehicles
    ctx.fillStyle = '#fbbf24';
    for (const v of vehicleMeshes.values()) {
      const [vx, vz] = toMap(v.data.x, v.data.z);
      ctx.fillRect(vx - 1.5, vz - 1.5, 3, 3);
    }

    // Remote Players
    ctx.fillStyle = '#f43f5e';
    for (const rp of remotePlayers.values()) {
      const [rx, rz] = toMap(rp.targetX, rp.targetZ);
      ctx.beginPath();
      ctx.arc(rx, rz, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Local Player
    const [px, pz] = toMap(myPlayer.x, myPlayer.z);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(px, pz, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Network setup
  const net = new NetworkClient(
    (msg) => {
      switch (msg.type) {
        case 'auth_ok': {
          myPlayer = msg.player;
          worldMeta = msg.worldMeta;
          dayTime = msg.dayTime;

          document.getElementById('login-overlay').classList.add('hidden');
          document.getElementById('hud').classList.remove('hidden');

          if (localMesh) scene.remove(localMesh);
          localMesh = createPlayerMesh(myPlayer.username, myPlayer.avatarColor);
          localMesh.position.set(myPlayer.x, getTerrainHeight(myPlayer.x, myPlayer.z), myPlayer.z);
          scene.add(localMesh);

          // Spawn resources
          for (const r of resourceMeshes.values()) scene.remove(r.mesh);
          resourceMeshes.clear();
          for (const node of worldMeta.resources) {
            const mesh = createResourceMesh(node);
            scene.add(mesh);
            resourceMeshes.set(node.id, { mesh, node });
          }

          updateHud();
          showToast(msg.isNew ? 'Character created! Welcome!' : `Welcome back, ${myPlayer.username}!`);
          break;
        }
        case 'auth_error':
          document.getElementById('login-error').textContent = msg.error;
          break;
        case 'world_snapshot': {
          dayTime = msg.dayTime;
          const activeNames = new Set();
          for (const p of msg.players) {
            if (!myPlayer || p.username === myPlayer.username) continue;
            activeNames.add(p.username);
            let entry = remotePlayers.get(p.username);
            if (!entry) {
              const mesh = createPlayerMesh(p.username, p.avatarColor);
              mesh.position.set(p.x, p.y, p.z);
              scene.add(mesh);
              entry = { mesh, targetX: p.x, targetY: p.y, targetZ: p.z, targetYaw: p.yaw, anim: p.anim };
              remotePlayers.set(p.username, entry);
            } else {
              entry.targetX = p.x;
              entry.targetY = p.y;
              entry.targetZ = p.z;
              entry.targetYaw = p.yaw;
              entry.anim = p.anim;
            }
          }
          for (const [uname, entry] of remotePlayers.entries()) {
            if (!activeNames.has(uname)) {
              scene.remove(entry.mesh);
              remotePlayers.delete(uname);
            }
          }

          // Vehicles
          for (const v of msg.vehicles) {
            let entry = vehicleMeshes.get(v.id);
            if (!entry) {
              const mesh = createVehicleMesh(v);
              scene.add(mesh);
              entry = { mesh, data: v };
              vehicleMeshes.set(v.id, entry);
            } else {
              entry.data = v;
            }
            if (v.id !== drivingVehicleId) {
              const vy = getTerrainHeight(v.x, v.z);
              entry.mesh.position.set(v.x, v.type === 'boat' ? Math.max(-0.2, vy) : vy, v.z);
              entry.mesh.rotation.y = v.yaw;
            }
          }

          // Depleted resources
          const depletedSet = new Set(msg.depletedNodes || []);
          for (const [id, r] of resourceMeshes.entries()) {
            r.mesh.visible = !depletedSet.has(id);
          }
          break;
        }
        case 'position_correction':
          if (myPlayer) {
            myPlayer.x = msg.x;
            myPlayer.z = msg.z;
            showToast('Server corrected position', true);
          }
          break;
        case 'chat':
          addChatLine(`<b style="color:${msg.avatarColor}">${msg.username}:</b> ${msg.text}`);
          break;
        case 'system_chat':
          addChatLine(msg.text, true);
          break;
        case 'secret_discovered':
          myPlayer = msg.player;
          updateHud();
          showToast(`Secret Found: ${msg.name}! +$${msg.rewardCoins}`);
          break;
        case 'gather_ok':
          myPlayer = msg.player;
          updateHud();
          showToast(`Gathered +1 ${msg.item} (+${msg.rewardXp} XP)`);
          break;
        case 'shop_ok':
          myPlayer = msg.player;
          updateHud();
          showToast(msg.action === 'buy' ? `Purchased ${msg.itemId}!` : `Sold ${msg.itemId}!`);
          if (!document.getElementById('modal').classList.contains('hidden')) openShopModal();
          break;
        case 'quest_updated':
          myPlayer = msg.player;
          if (!document.getElementById('modal').classList.contains('hidden')) openQuestsModal();
          break;
        case 'quest_claimed':
          myPlayer = msg.player;
          updateHud();
          showToast(`Quest Complete! +$${msg.rewardCoins}`);
          if (!document.getElementById('modal').classList.contains('hidden')) openQuestsModal();
          break;
        case 'vehicle_state':
          drivingVehicleId = msg.driving ? msg.vehicleId : null;
          updateHud();
          showToast(drivingVehicleId ? 'Entered Vehicle!' : 'Exited Vehicle');
          break;
        case 'coop_update':
          coopState = msg;
          updateCoopBeacon();
          break;
        case 'coop_finished':
          myPlayer = msg.player;
          updateHud();
          showToast(`Co-op Rally Finished! +$${msg.rewardCoins}`);
          coopBeacon.visible = false;
          break;
        case 'error':
          showToast(msg.error, true);
          break;
        default:
          break;
      }
    },
    (status) => {
      if (status === 'error') {
        document.getElementById('login-error').textContent = 'Connection failed. Check server URL.';
      }
    }
  );

  function updateCoopBeacon() {
    if (!myPlayer || !worldMeta || !coopState.active) {
      coopBeacon.visible = false;
      return;
    }
    const me = coopState.participants.find((p) => p.username === myPlayer.username);
    if (!me || me.finished) {
      coopBeacon.visible = false;
      return;
    }
    const cp = worldMeta.coopActivities[0].checkpoints[me.checkpointIndex];
    if (cp) {
      coopBeacon.visible = true;
      coopBeacon.position.set(cp.x, getTerrainHeight(cp.x, cp.z) + 12, cp.z);
    }
  }

  // Login buttons
  document.getElementById('btn-connect').addEventListener('click', () => {
    const serverUrl = document.getElementById('inp-server').value.trim();
    const username = document.getElementById('inp-user').value.trim();
    const password = document.getElementById('inp-pass').value;
    const avatarColor = document.getElementById('inp-color').value;
    document.getElementById('login-error').textContent = '';
    net.connect(serverUrl, { username, password, avatarColor });
  });

  document.getElementById('btn-solo').addEventListener('click', () => {
    const username = document.getElementById('inp-user').value.trim() || 'Explorer';
    const avatarColor = document.getElementById('inp-color').value;
    document.getElementById('login-error').textContent = '';
    net.connectSolo({ username, avatarColor });
  });

  function openSettingsModal() {
    const v = gameSettings.values;
    modalTitle.textContent = 'Game & Graphics Settings';
    modalBody.innerHTML = `
      <div class="list-item">
        <div><b>Graphics Quality</b><br/><small style="color:#94a3b8;">Resolution & draw distance</small></div>
        <select id="set-gfx" style="background:#0f172a;color:#fff;padding:6px;border-radius:6px;border:1px solid #475569;">
          <option value="low" ${v.graphicsQuality === 'low' ? 'selected' : ''}>Low (Fastest)</option>
          <option value="medium" ${v.graphicsQuality === 'medium' ? 'selected' : ''}>Medium</option>
          <option value="high" ${v.graphicsQuality === 'high' ? 'selected' : ''}>High (Best)</option>
        </select>
      </div>
      <div class="list-item">
        <div><b>Field of View (FOV)</b><br/><small style="color:#94a3b8;">Camera zoom angle</small></div>
        <select id="set-fov" style="background:#0f172a;color:#fff;padding:6px;border-radius:6px;border:1px solid #475569;">
          <option value="55" ${Number(v.fov) === 55 ? 'selected' : ''}>55° (Close)</option>
          <option value="65" ${Number(v.fov) === 65 ? 'selected' : ''}>65° (Normal)</option>
          <option value="75" ${Number(v.fov) === 75 ? 'selected' : ''}>75° (Wide)</option>
        </select>
      </div>
      <div class="list-item">
        <div><b>Camera Sensitivity</b><br/><small id="set-sens-val" style="color:#94a3b8;">${v.cameraSensitivity}x</small></div>
        <input id="set-sens" type="range" min="0.4" max="1.8" step="0.1" value="${v.cameraSensitivity}" />
      </div>
      <div class="list-item">
        <div><b>Show Minimap</b></div>
        <input id="set-minimap" type="checkbox" ${v.showMinimap ? 'checked' : ''} />
      </div>
      <div class="list-item">
        <div><b>Show FPS Counter</b></div>
        <input id="set-fps" type="checkbox" ${v.showFps ? 'checked' : ''} />
      </div>
      <button id="set-save" class="btn btn-primary">Save & Apply</button>
    `;

    document.getElementById('set-sens').addEventListener('input', (e) => {
      document.getElementById('set-sens-val').textContent = `${e.target.value}x`;
    });

    document.getElementById('set-save').addEventListener('click', () => {
      gameSettings.values.graphicsQuality = document.getElementById('set-gfx').value;
      gameSettings.values.fov = Number(document.getElementById('set-fov').value);
      gameSettings.values.cameraSensitivity = Number(document.getElementById('set-sens').value);
      gameSettings.values.showMinimap = document.getElementById('set-minimap').checked;
      gameSettings.values.showFps = document.getElementById('set-fps').checked;
      gameSettings.save();
      gameSettings.applyToEngine({ renderer, camera, scene, controls });
      modal.classList.add('hidden');
      showToast('Settings saved!');
    });

    modal.classList.remove('hidden');
  }

  document.getElementById('btn-open-settings').addEventListener('click', openSettingsModal);

  // Modals
  const modal = document.getElementById('modal');
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  document.getElementById('btn-close-modal').addEventListener('click', () => modal.classList.add('hidden'));

  function openShopModal() {
    if (!myPlayer || !worldMeta) return;
    modalTitle.textContent = `Market & Inventory ($${myPlayer.coins})`;
    modalBody.innerHTML = '';

    for (const item of Object.values(worldMeta.items)) {
      const owned = myPlayer.inventory[item.id] || 0;
      const row = document.createElement('div');
      row.className = 'list-item';
      row.innerHTML = `
        <div>
          <b>${item.name}</b> (Owned: ${owned})<br/>
          <small style="color:#94a3b8;">Buy: $${item.buyPrice} | Sell: $${item.sellPrice}</small>
        </div>
        <div style="display:flex;gap:6px;">
          <button class="btn btn-sm btn-green" data-buy="${item.id}">Buy</button>
          <button class="btn btn-sm btn-amber" data-sell="${item.id}">Sell</button>
        </div>
      `;
      modalBody.appendChild(row);
    }

    modalBody.querySelectorAll('[data-buy]').forEach((b) =>
      b.addEventListener('click', () => net.send({ type: 'shop_buy', itemId: b.dataset.buy, qty: 1 }))
    );
    modalBody.querySelectorAll('[data-sell]').forEach((b) =>
      b.addEventListener('click', () => net.send({ type: 'shop_sell', itemId: b.dataset.sell, qty: 1 }))
    );
    modal.classList.remove('hidden');
  }

  function openQuestsModal() {
    if (!myPlayer || !worldMeta) return;
    modalTitle.textContent = 'Quests & Secrets';
    modalBody.innerHTML = `<p style="margin-bottom:8px;color:#38bdf8;">Secrets Discovered: ${myPlayer.discoveredSecrets.length}/${worldMeta.secrets.length}</p>`;

    for (const q of worldMeta.quests) {
      const st = myPlayer.quests[q.id];
      let actionHtml = `<button class="btn btn-sm" data-acc="${q.id}">Accept</button>`;
      if (st?.status === 'active') actionHtml = `<span style="color:#fbbf24;">Active (${st.progress || 0})</span>`;
      if (st?.status === 'ready') actionHtml = `<button class="btn btn-sm btn-green" data-claim="${q.id}">Claim $${q.rewardCoins}</button>`;
      if (st?.status === 'completed') actionHtml = `<span style="color:#4ade80;">Done</span>`;

      const row = document.createElement('div');
      row.className = 'list-item';
      row.innerHTML = `
        <div>
          <b>${q.title}</b> (+$${q.rewardCoins})<br/>
          <small style="color:#94a3b8;">${q.description}</small>
        </div>
        <div>${actionHtml}</div>
      `;
      modalBody.appendChild(row);
    }

    modalBody.querySelectorAll('[data-acc]').forEach((b) =>
      b.addEventListener('click', () => net.send({ type: 'quest_accept', questId: b.dataset.acc }))
    );
    modalBody.querySelectorAll('[data-claim]').forEach((b) =>
      b.addEventListener('click', () => net.send({ type: 'quest_claim', questId: b.dataset.claim }))
    );
    modal.classList.remove('hidden');
  }

  function openChatModal() {
    modalTitle.textContent = 'World Chat';
    modalBody.innerHTML = `
      <p style="color:#94a3b8;margin-bottom:8px;">Send a message to all players on the server:</p>
      <div class="chat-input-row">
        <input id="chat-modal-inp" type="text" maxlength="140" placeholder="Type message..." />
        <button id="chat-modal-send" class="btn btn-sm">Send</button>
      </div>
    `;
    modal.classList.remove('hidden');
    const inp = document.getElementById('chat-modal-inp');
    const sendFn = () => {
      const txt = inp.value.trim();
      if (txt) {
        net.send({ type: 'chat', text: txt });
        modal.classList.add('hidden');
      }
    };
    document.getElementById('chat-modal-send').addEventListener('click', sendFn);
    inp.focus();
  }

  document.getElementById('btn-open-shop').addEventListener('click', openShopModal);
  document.getElementById('btn-open-quests').addEventListener('click', openQuestsModal);
  document.getElementById('btn-open-chat').addEventListener('click', openChatModal);
  document.getElementById('btn-coop').addEventListener('click', () => {
    net.send({ type: 'coop_join' });
    showToast('Joined Co-op Rally! Follow the yellow beacon!');
  });

  // Interact (Gather nearest resource OR Co-op checkpoint)
  document.getElementById('btn-interact').addEventListener('click', () => {
    if (!myPlayer) return;
    if (coopBeacon.visible) {
      const distCp = Math.hypot(myPlayer.x - coopBeacon.position.x, myPlayer.z - coopBeacon.position.z);
      if (distCp <= 18) {
        net.send({ type: 'coop_checkpoint' });
        return;
      }
    }
    let nearestId = null;
    let nearestDist = 12;
    for (const [id, r] of resourceMeshes.entries()) {
      if (!r.mesh.visible) continue;
      const d = Math.hypot(myPlayer.x - r.node.x, myPlayer.z - r.node.z);
      if (d < nearestDist) {
        nearestDist = d;
        nearestId = id;
      }
    }
    if (nearestId) {
      net.send({ type: 'gather', nodeId: nearestId });
    } else {
      showToast('No resource or checkpoint nearby', true);
    }
  });

  // Drive / Exit vehicle
  document.getElementById('btn-drive').addEventListener('click', () => {
    if (!myPlayer) return;
    if (drivingVehicleId) {
      net.send({ type: 'vehicle_exit' });
      return;
    }
    let nearestVeh = null;
    let nearestDist = 12;
    for (const [id, v] of vehicleMeshes.entries()) {
      if (v.data.driver) continue;
      const d = Math.hypot(myPlayer.x - v.data.x, myPlayer.z - v.data.z);
      if (d < nearestDist) {
        nearestDist = d;
        nearestVeh = id;
      }
    }
    if (nearestVeh) {
      net.send({ type: 'vehicle_enter', vehicleId: nearestVeh });
    } else {
      showToast('No available vehicle nearby', true);
    }
  });

  // Main Render & Physics Loop
  let lastTime = performance.now();
  let lastNetSend = 0;
  let fpsFrames = 0;
  let fpsLastCheck = performance.now();

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    fpsFrames += 1;
    if (now - fpsLastCheck >= 1000) {
      const fpsEl = document.getElementById('hud-fps');
      if (fpsEl && !fpsEl.classList.contains('hidden')) {
        fpsEl.textContent = `${Math.round((fpsFrames * 1000) / (now - fpsLastCheck))} FPS`;
      }
      fpsFrames = 0;
      fpsLastCheck = now;
    }

    worldScene.updateDayNight(dayTime, now / 1000);

    if (myPlayer && localMesh) {
      const inp = controls.getInputVector();
      const isMoving = Math.abs(inp.x) > 0.05 || Math.abs(inp.y) > 0.05;

      const speed = drivingVehicleId ? 28 : (controls.sprint ? 12.5 : 8.0);
      if (isMoving) {
        const sin = Math.sin(controls.yaw);
        const cos = Math.cos(controls.yaw);
        const worldDx = inp.x * cos + inp.y * sin;
        const worldDz = -inp.x * sin + inp.y * cos;

        myPlayer.x = Math.max(-380, Math.min(380, myPlayer.x + worldDx * speed * dt));
        myPlayer.z = Math.max(-380, Math.min(380, myPlayer.z + worldDz * speed * dt));
        myPlayer.yaw = Math.atan2(worldDx, worldDz);
      }

      const groundY = getTerrainHeight(myPlayer.x, myPlayer.z);
      if (controls.jumpPressed && grounded && !drivingVehicleId) {
        velY = 9.5;
        grounded = false;
      }
      controls.jumpPressed = false;

      if (!grounded) {
        velY -= 24 * dt;
        myPlayer.y += velY * dt;
        if (myPlayer.y <= groundY) {
          myPlayer.y = groundY;
          velY = 0;
          grounded = true;
        }
      } else {
        myPlayer.y = drivingVehicleId ? Math.max(-0.2, groundY) : groundY;
      }

      localMesh.visible = !drivingVehicleId;
      localMesh.position.set(myPlayer.x, myPlayer.y, myPlayer.z);
      localMesh.rotation.y = myPlayer.yaw;

      if (isMoving && !drivingVehicleId) {
        localMesh.userData.walkPhase += dt * 10;
        const swing = Math.sin(localMesh.userData.walkPhase) * 0.55;
        localMesh.userData.legL.rotation.x = swing;
        localMesh.userData.legR.rotation.x = -swing;
      } else {
        localMesh.userData.legL.rotation.x = 0;
        localMesh.userData.legR.rotation.x = 0;
      }

      if (drivingVehicleId && vehicleMeshes.has(drivingVehicleId)) {
        const vm = vehicleMeshes.get(drivingVehicleId).mesh;
        vm.position.set(myPlayer.x, myPlayer.y, myPlayer.z);
        vm.rotation.y = myPlayer.yaw;
      }

      // Third-person camera follow
      const camDist = drivingVehicleId ? 13 : 9;
      const camH = Math.sin(controls.pitch) * camDist;
      const camBack = Math.cos(controls.pitch) * camDist;
      camera.position.set(
        myPlayer.x + Math.sin(controls.yaw) * camBack,
        myPlayer.y + 2.5 + camH,
        myPlayer.z + Math.cos(controls.yaw) * camBack
      );
      camera.lookAt(myPlayer.x, myPlayer.y + 2.0, myPlayer.z);

      // Send 20Hz move updates
      if (now - lastNetSend >= 50) {
        lastNetSend = now;
        net.send({
          type: 'move',
          x: myPlayer.x,
          y: myPlayer.y,
          z: myPlayer.z,
          yaw: myPlayer.yaw,
          anim: isMoving ? 'walk' : 'idle',
        });
        updateHud();
        drawMinimap();
      }
    } else {
      // Idle scenic camera before login
      const t = now * 0.0002;
      camera.position.set(Math.cos(t) * 85, 38, Math.sin(t) * 85);
      camera.lookAt(0, 5, 0);
    }

    // Interpolate remote players
    for (const rp of remotePlayers.values()) {
      rp.mesh.position.x += (rp.targetX - rp.mesh.position.x) * 0.25;
      rp.mesh.position.y += (rp.targetY - rp.mesh.position.y) * 0.25;
      rp.mesh.position.z += (rp.targetZ - rp.mesh.position.z) * 0.25;
      rp.mesh.rotation.y = rp.targetYaw;
    }

    // Spin crystals/resources gently
    for (const r of resourceMeshes.values()) {
      if (r.mesh.visible) r.mesh.rotation.y += dt * 1.2;
    }

    renderer.render(scene, camera);
  }

  requestAnimationFrame(animate);
})(window);
