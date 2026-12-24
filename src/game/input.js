export class InputController {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.cb = callbacks;
    this.keys = new Set();
    this.mouseDownLeft = false;
    this.mouseDownRight = false;
    this.locked = false;
    this.enabled = false;
    this.sensitivity = 1.0;
    this.invertY = false;

    this.onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();

      const wasDown = this.keys.has(e.code);
      this.keys.add(e.code);

      if (e.code === 'Tab') {
        this.cb.onScoreboard?.(true);
      }

      if (!this.enabled || wasDown) return;

      if (e.code === 'KeyR') this.cb.onReload?.();
      else if (e.code === 'Digit1') this.cb.onSwitchWeapon?.('rifle');
      else if (e.code === 'Digit2') this.cb.onSwitchWeapon?.('sniper');
      else if (e.code === 'KeyQ') this.cb.onToggleWeapon?.();
    };

    this.onKeyUp = (e) => {
      this.keys.delete(e.code);
      if (e.code === 'Tab') {
        this.cb.onScoreboard?.(false);
      }
    };

    this.onMouseMove = (e) => {
      if (!this.locked || !this.enabled) return;
      const base = 0.0022 * this.sensitivity;
      const dx = e.movementX || 0;
      const dy = e.movementY || 0;
      this.cb.onLook?.(dx * base, dy * base * (this.invertY ? -1 : 1));
    };

    this.onMouseDown = (e) => {
      if (!this.enabled) return;
      if (!this.locked) {
        this.requestLock();
        return;
      }
      if (e.button === 0) {
        this.mouseDownLeft = true;
        this.cb.onShootPress?.();
      } else if (e.button === 2) {
        this.mouseDownRight = true;
        this.cb.onAdsChange?.(true);
      }
    };

    this.onMouseUp = (e) => {
      if (e.button === 0) this.mouseDownLeft = false;
      else if (e.button === 2) {
        this.mouseDownRight = false;
        this.cb.onAdsChange?.(false);
      }
    };

    this.onWheel = (e) => {
      if (!this.enabled || !this.locked) return;
      if (Math.abs(e.deltaY) > 4) this.cb.onToggleWeapon?.();
    };

    this.onContextMenu = (e) => {
      if (this.locked || this.enabled) e.preventDefault();
    };

    this.onPointerLockChange = () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (!this.locked) {
        this.mouseDownLeft = false;
        this.mouseDownRight = false;
        this.keys.clear();
        this.cb.onAdsChange?.(false);
        this.cb.onScoreboard?.(false);
      }
      this.cb.onLockChange?.(this.locked);
    };

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    document.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) {
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
      this.keys.clear();
      this.cb.onAdsChange?.(false);
    }
  }

  requestLock() {
    try {
      const res = this.canvas.requestPointerLock?.();
      if (res && typeof res.catch === 'function') res.catch(() => {});
    } catch {
      // Headless or restricted browsers may reject pointer lock
    }
  }

  exitLock() {
    try {
      if (document.pointerLockElement) document.exitPointerLock?.();
    } catch {
      // Ignore
    }
  }

  getMovementInput() {
    const forward = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
                    (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const right = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
                  (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    return {
      forward,
      right,
      jump: this.keys.has('Space'),
      sprint: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
      crouch: this.keys.has('ControlLeft') || this.keys.has('KeyC'),
      ads: this.mouseDownRight,
      fire: this.mouseDownLeft,
    };
  }

  dispose() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    document.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
  }
}
