(function (global) {
  function makeNameplateSprite(text, color = '#ffffff') {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(16, 12, 224, 40);
    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text.slice(0, 16), 128, 32);

    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(4.5, 1.1, 1);
    return sprite;
  }

  function createPlayerMesh(username, colorHex = '#38bdf8') {
    const group = new THREE.Group();
    const bodyGroup = new THREE.Group();
    group.add(bodyGroup);

    const bodyMat = new THREE.MeshLambertMaterial({ color: colorHex });
    const skinMat = new THREE.MeshLambertMaterial({ color: 0xfde68a });
    const legMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const visorMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.2, 0.6), bodyMat);
    torso.position.y = 1.45;
    bodyGroup.add(torso);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.76), skinMat);
    head.position.y = 2.48;
    bodyGroup.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.1), visorMat);
    visor.position.set(0, 2.52, 0.38);
    bodyGroup.add(visor);

    const armGeo = new THREE.BoxGeometry(0.32, 0.95, 0.34);
    const armL = new THREE.Mesh(armGeo, bodyMat);
    armL.position.set(-0.72, 1.42, 0);
    bodyGroup.add(armL);

    const armR = new THREE.Mesh(armGeo, bodyMat);
    armR.position.set(0.72, 1.42, 0);
    bodyGroup.add(armR);

    const legGeo = new THREE.BoxGeometry(0.38, 0.88, 0.42);
    const legL = new THREE.Mesh(legGeo, legMat);
    legL.position.set(-0.24, 0.44, 0);
    bodyGroup.add(legL);

    const legR = new THREE.Mesh(legGeo, legMat);
    legR.position.set(0.24, 0.44, 0);
    bodyGroup.add(legR);

    const nameplate = makeNameplateSprite(username);
    nameplate.position.y = 3.45;
    group.add(nameplate);

    group.userData = { bodyGroup, bodyMat, armL, armR, legL, legR, walkPhase: 0 };
    return group;
  }

  function updatePlayerAnimation(mesh, anim, dt) {
    if (!mesh || !mesh.userData) return;
    const { bodyGroup, armL, armR, legL, legR } = mesh.userData;
    if (anim === 'walk' || anim === 'sprint') {
      const speed = anim === 'sprint' ? 15 : 10;
      mesh.userData.walkPhase += dt * speed;
      const swing = Math.sin(mesh.userData.walkPhase) * (anim === 'sprint' ? 0.8 : 0.55);
      legL.rotation.x = swing;
      legR.rotation.x = -swing;
      armL.rotation.x = -swing * 0.85;
      armR.rotation.x = swing * 0.85;
      bodyGroup.position.y = Math.abs(Math.cos(mesh.userData.walkPhase)) * 0.1;
    } else if (anim === 'jump') {
      legL.rotation.x = 0.35;
      legR.rotation.x = -0.35;
      armL.rotation.x = -0.8;
      armR.rotation.x = -0.8;
      bodyGroup.position.y = 0;
    } else {
      mesh.userData.walkPhase += dt * 2.2;
      legL.rotation.x *= 0.8;
      legR.rotation.x *= 0.8;
      armL.rotation.x = Math.sin(mesh.userData.walkPhase) * 0.05;
      armR.rotation.x = -Math.sin(mesh.userData.walkPhase) * 0.05;
      bodyGroup.position.y = Math.sin(mesh.userData.walkPhase) * 0.03;
    }
  }

  function createVehicleMesh(vData) {
    const group = new THREE.Group();
    const bodyMat = new THREE.MeshLambertMaterial({ color: vData.color || '#ef4444' });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
    const glassMat = new THREE.MeshLambertMaterial({ color: 0x93c5fd });

    if (vData.type === 'boat') {
      const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.0, 5.4), bodyMat);
      hull.position.y = 0.6;
      group.add(hull);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.0, 2.2), glassMat);
      cabin.position.set(0, 1.5, -0.3);
      group.add(cabin);
    } else {
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 4.6), bodyMat);
      chassis.position.y = 0.9;
      group.add(chassis);

      const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.9, 2.2), glassMat);
      cabin.position.set(0, 1.8, -0.2);
      group.add(cabin);

      const wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.35, 10);
      wheelGeo.rotateZ(Math.PI / 2);
      const wheelOffsets = [[-1.25, 0.48, 1.4], [1.25, 0.48, 1.4], [-1.25, 0.48, -1.4], [1.25, 0.48, -1.4]];
      for (const [wx, wy, wz] of wheelOffsets) {
        const w = new THREE.Mesh(wheelGeo, darkMat);
        w.position.set(wx, wy, wz);
        group.add(w);
      }
    }

    const label = makeNameplateSprite(vData.name, '#fbbf24');
    label.position.y = 3.2;
    group.add(label);
    return group;
  }

  function createResourceMesh(node) {
    const colorMap = {
      wood: 0x84cc16,
      iron: 0x94a3b8,
      crystal: 0x38bdf8,
      pearl: 0xf472b6,
      supply: 0xf59e0b,
    };
    const geo = node.type === 'crystal'
      ? new THREE.OctahedronGeometry(1.1)
      : new THREE.BoxGeometry(1.6, 1.6, 1.6);
    const mat = new THREE.MeshLambertMaterial({ color: colorMap[node.type] || 0xffffff });
    const mesh = new THREE.Mesh(geo, mat);
    const y = global.OpenWorld.getTerrainHeight(node.x, node.z);
    mesh.position.set(node.x, y + 1.1, node.z);
    return mesh;
  }

  function createCoopBeacon() {
    const geo = new THREE.CylinderGeometry(2.5, 2.5, 24, 16, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    return mesh;
  }

  global.OpenWorld = global.OpenWorld || {};
  global.OpenWorld.createPlayerMesh = createPlayerMesh;
  global.OpenWorld.updatePlayerAnimation = updatePlayerAnimation;
  global.OpenWorld.createVehicleMesh = createVehicleMesh;
  global.OpenWorld.createResourceMesh = createResourceMesh;
  global.OpenWorld.createCoopBeacon = createCoopBeacon;
})(window);
