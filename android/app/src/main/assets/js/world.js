(function (global) {
  function getTerrainHeight(x, z) {
    // Sea basin in bottom-right (x > 95, z > 95) with a central secret island at (235, 225)
    const distIsland = Math.hypot(x - 235, z - 225);
    const distSea = Math.hypot(x - 190, z - 190);
    if (distSea < 105) {
      if (distIsland < 28) {
        return Math.max(-1.5, (28 - distIsland) * 0.18);
      }
      return -2.2;
    }

    // Flat Metro Harbor City around (0, 0)
    const distCity = Math.hypot(x, z);
    if (distCity < 70) return 0;

    // Flat Greenleaf Village around (-165, -125)
    const distVillage = Math.hypot(x + 165, z + 125);
    if (distVillage < 48) return 0.5;

    // Frostpeak Mountains around (175, -160)
    const distMtn = Math.hypot(x - 175, z + 160);
    let mtnH = 0;
    if (distMtn < 105) {
      const t = 1 - distMtn / 105;
      mtnH = t * t * 26 + Math.sin(x * 0.08) * Math.cos(z * 0.08) * 3.5 * t;
    }

    // Gentle rolling hills in forest / countryside
    const hills = (Math.sin(x * 0.025) + Math.cos(z * 0.025)) * 1.4;
    const blend = Math.min(1, Math.max(0, (distCity - 70) / 35));
    return Math.max(0, (hills + 1.2) * blend + mtnH);
  }

  class OpenWorldScene {
    constructor(scene) {
      this.scene = scene;
      this.streetLampLights = [];
      this.windowMaterials = [];
      this.waterMesh = null;
      this.sunLight = null;
      this.hemiLight = null;
      this.sunMesh = null;

      this.buildLighting();
      this.buildTerrain();
      this.buildWater();
      this.buildRoads();
      this.buildCity();
      this.buildVillage();
      this.buildForest();
      this.buildMountainsAndSecrets();
    }

    buildLighting() {
      this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x334155, 0.75);
      this.scene.add(this.hemiLight);

      this.sunLight = new THREE.DirectionalLight(0xfffbeb, 1.1);
      this.sunLight.position.set(100, 140, 60);
      this.scene.add(this.sunLight);

      const sunGeo = new THREE.SphereGeometry(10, 16, 16);
      const sunMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
      this.sunMesh = new THREE.Mesh(sunGeo, sunMat);
      this.scene.add(this.sunMesh);
    }

    buildTerrain() {
      const size = 800;
      const segs = 110;
      const geo = new THREE.PlaneGeometry(size, size, segs, segs);
      geo.rotateX(-Math.PI / 2);

      const pos = geo.attributes.position;
      const colors = new Float32Array(pos.count * 3);

      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const y = getTerrainHeight(x, z);
        pos.setY(i, y);

        let r = 0.24, g = 0.58, b = 0.28; // Grass
        const distCity = Math.hypot(x, z);
        const distSea = Math.hypot(x - 190, z - 190);

        if (y < -0.5) {
          r = 0.76; g = 0.70; b = 0.50; // Seabed sand
        } else if (distSea < 115 && y < 1.2) {
          r = 0.88; g = 0.80; b = 0.56; // Beach sand
        } else if (distCity < 68) {
          r = 0.34; g = 0.37; b = 0.42; // City concrete
        } else if (y > 14) {
          r = 0.92; g = 0.95; b = 0.98; // Snow peak
        } else if (y > 5.5) {
          r = 0.46; g = 0.45; b = 0.44; // Mountain rock
        } else if (Math.hypot(x + 160, z - 140) < 90) {
          r = 0.16; g = 0.44; b = 0.22; // Deep forest
        }

        colors[i * 3] = r;
        colors[i * 3 + 1] = g;
        colors[i * 3 + 2] = b;
      }

      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.computeVertexNormals();

      const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
      const terrain = new THREE.Mesh(geo, mat);
      this.scene.add(terrain);
    }

    buildWater() {
      const geo = new THREE.PlaneGeometry(240, 240, 24, 24);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshLambertMaterial({
        color: 0x0284c7,
        transparent: true,
        opacity: 0.78,
      });
      this.waterMesh = new THREE.Mesh(geo, mat);
      this.waterMesh.position.set(190, -0.35, 190);
      this.scene.add(this.waterMesh);
    }

    addRoadSegment(x1, z1, x2, z2, width = 7) {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const angle = Math.atan2(dx, dz);
      const geo = new THREE.BoxGeometry(width, 0.25, len);
      const mat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
      const road = new THREE.Mesh(geo, mat);
      const midX = (x1 + x2) / 2;
      const midZ = (z1 + z2) / 2;
      road.position.set(midX, getTerrainHeight(midX, midZ) + 0.12, midZ);
      road.rotation.y = angle;
      this.scene.add(road);

      // Dashed center lane markings
      const dashCount = Math.max(2, Math.floor(len / 9));
      const dashGeo = new THREE.BoxGeometry(0.28, 0.28, 3.2);
      const dashMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
      for (let i = 1; i < dashCount; i++) {
        const t = i / dashCount;
        const px = x1 + dx * t;
        const pz = z1 + dz * t;
        const dash = new THREE.Mesh(dashGeo, dashMat);
        dash.position.set(px, getTerrainHeight(px, pz) + 0.14, pz);
        dash.rotation.y = angle;
        this.scene.add(dash);
      }
    }

    buildRoads() {
      // City cross-streets
      this.addRoadSegment(-65, 0, 65, 0, 8);
      this.addRoadSegment(0, -65, 0, 65, 8);
      // City -> Village
      this.addRoadSegment(-45, -35, -165, -125, 6);
      // Village -> Forest
      this.addRoadSegment(-165, -125, -160, 140, 6);
      // City -> Forest
      this.addRoadSegment(-35, 35, -160, 140, 6);
      // City -> Mountains base
      this.addRoadSegment(35, -35, 125, -110, 6);
      // City -> Harbor Dock
      this.addRoadSegment(35, 35, 120, 130, 6);
    }

    buildCity() {
      const winMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
      this.windowMaterials.push(winMat);

      const buildings = [
        [24, 24, 14, 28, 14, 0x475569],
        [-26, 24, 16, 36, 16, 0x334155],
        [26, -24, 14, 22, 14, 0x64748b],
        [-26, -26, 18, 42, 18, 0x1e293b],
        [45, 14, 12, 18, 12, 0x475569],
        [-45, -14, 12, 20, 12, 0x334155],
        [14, 46, 12, 16, 12, 0x0ea5e9], // Shop & Quest HQ
      ];

      for (const [x, z, w, h, d, col] of buildings) {
        const b = new THREE.Mesh(
          new THREE.BoxGeometry(w, h, d),
          new THREE.MeshLambertMaterial({ color: col })
        );
        b.position.set(x, h / 2, z);
        this.scene.add(b);

        const strip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 1.5, d + 0.2), winMat);
        strip.position.set(x, h * 0.65, z);
        this.scene.add(strip);

        const strip2 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 1.2, d + 0.2), winMat);
        strip2.position.set(x, h * 0.35, z);
        this.scene.add(strip2);

        if (h >= 28) {
          const ant = new THREE.Mesh(
            new THREE.CylinderGeometry(0.15, 0.25, 6, 6),
            new THREE.MeshLambertMaterial({ color: 0x94a3b8 })
          );
          ant.position.set(x, h + 3, z);
          this.scene.add(ant);
        }
      }

      // Central City Park Plaza & Fountain at (-14, 14)
      const parkBase = new THREE.Mesh(
        new THREE.CylinderGeometry(8.5, 9, 0.4, 16),
        new THREE.MeshLambertMaterial({ color: 0x22c55e })
      );
      parkBase.position.set(-14, 0.2, 14);
      this.scene.add(parkBase);

      const fountainRim = new THREE.Mesh(
        new THREE.CylinderGeometry(3.5, 3.8, 1.0, 14),
        new THREE.MeshLambertMaterial({ color: 0xcbd5e1 })
      );
      fountainRim.position.set(-14, 0.6, 14);
      this.scene.add(fountainRim);

      const fountainWater = new THREE.Mesh(
        new THREE.CylinderGeometry(1.0, 1.4, 2.8, 10),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
      );
      fountainWater.position.set(-14, 1.6, 14);
      this.scene.add(fountainWater);

      // Harbor Wooden Pier
      const pier = new THREE.Mesh(
        new THREE.BoxGeometry(7, 0.6, 22),
        new THREE.MeshLambertMaterial({ color: 0x92400e })
      );
      pier.position.set(115, 0.4, 130);
      pier.rotation.y = Math.PI / 4;
      this.scene.add(pier);

      // Streetlamps
      const lampCoords = [[10, 10], [-10, 10], [10, -10], [-10, -10], [38, 0], [-38, 0]];
      const poleMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
      const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      for (const [lx, lz] of lampCoords) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 6, 6), poleMat);
        pole.position.set(lx, 3, lz);
        this.scene.add(pole);

        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 8), bulbMat);
        bulb.position.set(lx, 6.2, lz);
        this.scene.add(bulb);
        this.streetLampLights.push(bulb);
      }
    }

    buildVillage() {
      const cottages = [[-155, -115], [-180, -120], [-160, -145], [-145, -135]];
      const wallMat = new THREE.MeshLambertMaterial({ color: 0xd97706 });
      const roofMat = new THREE.MeshLambertMaterial({ color: 0x991b1b });

      for (const [cx, cz] of cottages) {
        const y = getTerrainHeight(cx, cz);
        const wall = new THREE.Mesh(new THREE.BoxGeometry(8, 5, 8), wallMat);
        wall.position.set(cx, y + 2.5, cz);
        this.scene.add(wall);

        const roof = new THREE.Mesh(new THREE.ConeGeometry(6.5, 4, 4), roofMat);
        roof.position.set(cx, y + 7, cz);
        roof.rotation.y = Math.PI / 4;
        this.scene.add(roof);
      }

      // Village Stone Well
      const wy = getTerrainHeight(-165, -125);
      const well = new THREE.Mesh(
        new THREE.CylinderGeometry(1.8, 2.0, 1.8, 10),
        new THREE.MeshLambertMaterial({ color: 0x64748b })
      );
      well.position.set(-165, wy + 0.9, -125);
      this.scene.add(well);
    }

    buildForest() {
      const trunkGeo = new THREE.CylinderGeometry(0.5, 0.7, 4, 6);
      const trunkMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
      const leafGeo = new THREE.ConeGeometry(3.2, 7.5, 7);
      const leafMat = new THREE.MeshLambertMaterial({ color: 0x15803d });

      // Deterministic tree placement in Whispering Woods
      for (let i = 0; i < 65; i++) {
        const angle = i * 2.39996;
        const rad = 18 + (i % 11) * 7.2;
        const tx = -160 + Math.cos(angle) * rad;
        const tz = 140 + Math.sin(angle) * rad;
        const ty = getTerrainHeight(tx, tz);

        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.set(tx, ty + 2, tz);
        this.scene.add(trunk);

        const leaves = new THREE.Mesh(leafGeo, leafMat);
        leaves.position.set(tx, ty + 6.8, tz);
        this.scene.add(leaves);
      }
    }

    buildMountainsAndSecrets() {
      // Mountain Peak Shrine (220, -210)
      const shrineY = getTerrainHeight(220, -210);
      const shrine = new THREE.Mesh(
        new THREE.CylinderGeometry(4, 5, 6, 6),
        new THREE.MeshLambertMaterial({ color: 0xa855f7 })
      );
      shrine.position.set(220, shrineY + 3, -210);
      this.scene.add(shrine);

      // Hidden Forest Cave (-235, 195)
      const caveY = getTerrainHeight(-235, 195);
      const cave = new THREE.Mesh(
        new THREE.DodecahedronGeometry(6),
        new THREE.MeshLambertMaterial({ color: 0x334155 })
      );
      cave.position.set(-235, caveY + 3, 195);
      this.scene.add(cave);

      // Old Lighthouse Vault (115, 125)
      const lhY = getTerrainHeight(115, 125);
      const lh = new THREE.Mesh(
        new THREE.CylinderGeometry(2.2, 3.2, 18, 10),
        new THREE.MeshLambertMaterial({ color: 0xf8fafc })
      );
      lh.position.set(115, lhY + 9, 125);
      this.scene.add(lh);

      // Sunken Island Temple (245, 235)
      const tmY = getTerrainHeight(245, 235);
      const temple = new THREE.Mesh(
        new THREE.BoxGeometry(10, 7, 10),
        new THREE.MeshLambertMaterial({ color: 0x14b8a6 })
      );
      temple.position.set(245, tmY + 3.5, 235);
      this.scene.add(temple);
    }

    updateDayNight(dayTime, timeSec) {
      // dayTime in [0, 1): 0.25 = sunrise, 0.5 = noon, 0.75 = sunset, 0.0 = midnight
      const angle = (dayTime - 0.25) * Math.PI * 2;
      const sunY = Math.sin(angle) * 140;
      const sunX = Math.cos(angle) * 140;

      this.sunLight.position.set(sunX, Math.max(15, sunY), 50);
      this.sunMesh.position.set(sunX * 1.4, sunY * 1.4, 50);

      const daylight = Math.max(0, Math.sin(angle));
      this.sunLight.intensity = 0.2 + daylight * 1.05;
      this.hemiLight.intensity = 0.28 + daylight * 0.6;

      // Sky color interpolation
      const skyColor = new THREE.Color();
      if (daylight > 0.25) {
        skyColor.setRGB(0.22 + daylight * 0.28, 0.52 + daylight * 0.30, 0.85 + daylight * 0.12);
      } else if (daylight > 0.02) {
        skyColor.setRGB(0.75, 0.38, 0.28); // Sunset/Sunrise
      } else {
        skyColor.setRGB(0.04, 0.07, 0.16); // Night
      }

      this.scene.background = skyColor;
      if (this.scene.fog) this.scene.fog.color.copy(skyColor);

      // Night window & streetlamp glow
      const isNight = daylight < 0.18;
      for (const wm of this.windowMaterials) {
        wm.color.setHex(isNight ? 0xfef08a : 0x334155);
      }
      for (const bulb of this.streetLampLights) {
        bulb.visible = isNight;
      }

      if (this.waterMesh) {
        this.waterMesh.position.y = -0.35 + Math.sin(timeSec * 1.6) * 0.08;
      }
    }
  }

  global.OpenWorld = global.OpenWorld || {};
  global.OpenWorld.getTerrainHeight = getTerrainHeight;
  global.OpenWorld.OpenWorldScene = OpenWorldScene;
})(window);
