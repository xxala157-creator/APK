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
    const bodyMat = new THREE.MeshLambertMaterial({ color: colorHex });
    const skinMat = new THREE.MeshLambertMaterial({ color: 0xfde68a });
    const legMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.2, 0.6), bodyMat);
    torso.position.y = 1.4;
    group.add(torso);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.75), skinMat);
    head.position.y = 2.45;
    group.add(head);

    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.85, 0.42), legMat);
    legL.position.set(-0.24, 0.42, 0);
    group.add(legL);

    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.85, 0.42), legMat);
    legR.position.set(0.24, 0.42, 0);
    group.add(legR);

    const nameplate = makeNameplateSprite(username);
    nameplate.position.y = 3.4;
    group.add(nameplate);

    group.userData = { legL, legR, walkPhase: 0 };
    return group;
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
  global.OpenWorld.createVehicleMesh = createVehicleMesh;
  global.OpenWorld.createResourceMesh = createResourceMesh;
  global.OpenWorld.createCoopBeacon = createCoopBeacon;
})(window);
