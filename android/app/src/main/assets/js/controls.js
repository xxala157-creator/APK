(function (global) {
  class TouchControls {
    constructor() {
      this.moveX = 0;
      this.moveY = 0;
      this.yaw = 0;
      this.pitch = 0.35;
      this.sensitivity = 1.0;
      this.sprint = false;
      this.jumpPressed = false;
      this.keys = {};

      this.joyTouchId = null;
      this.lookTouchId = null;
      this.lastLookX = 0;
      this.lastLookY = 0;

      this.initJoystick();
      this.initLookPad();
      this.initButtons();
      this.initKeyboard();
    }

    initJoystick() {
      const zone = document.getElementById('joystick-zone');
      const knob = document.getElementById('joystick-knob');
      const maxR = 40;

      const updateKnob = (clientX, clientY) => {
        const rect = zone.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        let dx = clientX - cx;
        let dy = clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        this.moveX = dx / maxR;
        this.moveY = dy / maxR;
      };

      zone.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (this.joyTouchId === null && e.changedTouches.length > 0) {
          const t = e.changedTouches[0];
          this.joyTouchId = t.identifier;
          updateKnob(t.clientX, t.clientY);
        }
      }, { passive: false });

      zone.addEventListener('touchmove', (e) => {
        e.preventDefault();
        for (const t of e.changedTouches) {
          if (t.identifier === this.joyTouchId) {
            updateKnob(t.clientX, t.clientY);
          }
        }
      }, { passive: false });

      const resetJoy = (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === this.joyTouchId) {
            this.joyTouchId = null;
            this.moveX = 0;
            this.moveY = 0;
            knob.style.transform = 'translate(0px, 0px)';
          }
        }
      };
      zone.addEventListener('touchend', resetJoy);
      zone.addEventListener('touchcancel', resetJoy);
    }

    initLookPad() {
      const zone = document.getElementById('look-zone');
      zone.addEventListener('touchstart', (e) => {
        if (this.lookTouchId === null && e.changedTouches.length > 0) {
          const t = e.changedTouches[0];
          this.lookTouchId = t.identifier;
          this.lastLookX = t.clientX;
          this.lastLookY = t.clientY;
        }
      }, { passive: true });

      zone.addEventListener('touchmove', (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === this.lookTouchId) {
            const dx = t.clientX - this.lastLookX;
            const dy = t.clientY - this.lastLookY;
            this.lastLookX = t.clientX;
            this.lastLookY = t.clientY;
            this.yaw -= dx * 0.007 * this.sensitivity;
            this.pitch = Math.max(0.08, Math.min(1.15, this.pitch + dy * 0.005 * this.sensitivity));
          }
        }
      }, { passive: true });

      const endLook = (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === this.lookTouchId) {
            this.lookTouchId = null;
          }
        }
      };
      zone.addEventListener('touchend', endLook);
      zone.addEventListener('touchcancel', endLook);
    }

    initButtons() {
      const btnSprint = document.getElementById('btn-sprint');
      btnSprint.addEventListener('click', () => {
        this.sprint = !this.sprint;
        btnSprint.classList.toggle('active', this.sprint);
      });

      const btnJump = document.getElementById('btn-jump');
      btnJump.addEventListener('touchstart', (e) => {
        e.preventDefault();
        this.jumpPressed = true;
      }, { passive: false });
      btnJump.addEventListener('click', () => {
        this.jumpPressed = true;
      });
    }

    initKeyboard() {
      window.addEventListener('keydown', (e) => { this.keys[e.code] = true; });
      window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    }

    getInputVector() {
      let x = this.moveX;
      let y = this.moveY;
      if (this.keys['KeyW'] || this.keys['ArrowUp']) y = -1;
      if (this.keys['KeyS'] || this.keys['ArrowDown']) y = 1;
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) x = -1;
      if (this.keys['KeyD'] || this.keys['ArrowRight']) x = 1;
      if (this.keys['Space']) this.jumpPressed = true;
      const len = Math.hypot(x, y);
      if (len > 1) {
        x /= len;
        y /= len;
      }
      return { x, y };
    }
  }

  global.OpenWorld = global.OpenWorld || {};
  global.OpenWorld.TouchControls = TouchControls;
})(window);
