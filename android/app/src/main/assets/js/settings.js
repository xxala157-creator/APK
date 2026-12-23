(function (global) {
  const STORAGE_KEY = 'openworld_settings_v1';

  const DEFAULT_SETTINGS = {
    graphicsQuality: 'medium', // 'low' | 'medium' | 'high'
    fov: 65,                   // 55 | 65 | 75
    cameraSensitivity: 1.0,    // 0.4 .. 1.8
    showMinimap: true,
    showFps: false,
  };

  class GameSettings {
    constructor() {
      this.values = { ...DEFAULT_SETTINGS };
      this.load();
    }

    load() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          this.values = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
        }
      } catch (_) {}
    }

    save() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.values));
      } catch (_) {}
    }

    applyToEngine({ renderer, camera, scene, controls }) {
      const q = this.values.graphicsQuality;
      if (q === 'low') {
        renderer.setPixelRatio(0.75);
        camera.far = 200;
        if (scene.fog) scene.fog.density = 0.0065;
      } else if (q === 'high') {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        camera.far = 420;
        if (scene.fog) scene.fog.density = 0.0028;
      } else {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
        camera.far = 300;
        if (scene.fog) scene.fog.density = 0.0042;
      }

      camera.fov = Number(this.values.fov) || 65;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);

      if (controls) {
        controls.sensitivity = Number(this.values.cameraSensitivity) || 1.0;
      }

      const mm = document.getElementById('minimap');
      if (mm) {
        mm.classList.toggle('hidden', !this.values.showMinimap);
      }
      const fpsEl = document.getElementById('hud-fps');
      if (fpsEl) {
        fpsEl.classList.toggle('hidden', !this.values.showFps);
      }
    }
  }

  global.OpenWorld = global.OpenWorld || {};
  global.OpenWorld.GameSettings = GameSettings;
})(window);
