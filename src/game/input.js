import { isTouchDevice } from './settings.js';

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
    this.isTouch = isTouchDevice();

    // Virtual mobile inputs
    this.touchMove = { x: 0, y: 0 };
    this.touchFire = false;
    this.touchAds = false;
    this.touchJump = false;
    this.touchCrouch = false;
    this.touchSprint = false;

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
      else if (e.code === 'KeyF' || e.code === 'KeyE') this.cb.onBoost?.();
      else if (e.code === 'Digit1') this.cb.onSwitchWeapon?.('smg');
      else if (e.code === 'Digit2') this.cb.onSwitchWeapon?.('rifle');
      else if (e.code === 'Digit3') this.cb.onSwitchWeapon?.('sniper');
      else if (e.code === 'Digit4') this.cb.onSwitchWeapon?.('shotgun');
      else if (e.code === 'Digit5') this.cb.onSwitchWeapon?.('dmr');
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
      if (!this.enabled || this.isTouch) return;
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
      if (this.isTouch) return;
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

  // Mobile virtual input API
  setTouchMove(x, y) {
    this.touchMove.x = x;
    this.touchMove.y = y;
    this.touchSprint = y > 0.85 && !this.touchCrouch && !this.touchAds;
  }

  setTouchLookDelta(dx, dy) {
    if (!this.enabled) return;
    // Slight acceleration makes slow drags precise for headshots and fast flicks turn 180° easily
    const mag = Math.hypot(dx, dy);
    const accel = mag > 10 ? Math.min(1.85, 1 + (mag - 10) * 0.03) : 1.0;
    const base = 0.0056 * this.sensitivity * accel;
    this.cb.onLook?.(dx * base, dy * base * (this.invertY ? -1 : 1));
  }

  setTouchFire(active) {
    const was = this.touchFire;
    this.touchFire = active;
    if (active && !was && this.enabled) {
      this.cb.onShootPress?.();
    }
  }

  setTouchAds(active) {
    this.touchAds = active;
    this.cb.onAdsChange?.(active);
  }

  setTouchJump(active) {
    this.touchJump = active;
  }

  toggleTouchCrouch() {
    this.touchCrouch = !this.touchCrouch;
    return this.touchCrouch;
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) {
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
      this.touchFire = false;
      this.touchAds = false;
      this.touchJump = false;
      this.touchSprint = false;
      this.touchMove.x = 0;
      this.touchMove.y = 0;
      this.keys.clear();
      this.cb.onAdsChange?.(false);
    }
  }

  requestLock() {
    if (this.isTouch) {
      this.locked = true;
      return;
    }
    try {
      const res = this.canvas.requestPointerLock?.();
      if (res && typeof res.catch === 'function') res.catch(() => {});
    } catch {
      // Headless or restricted browsers may reject pointer lock
    }
  }

  exitLock() {
    if (this.isTouch) {
      this.locked = false;
      return;
    }
    try {
      if (document.pointerLockElement) document.exitPointerLock?.();
    } catch {
      // Ignore
    }
  }

  getMovementInput() {
    const kbForward = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
                      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const kbRight = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
                    (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);

    const forward = kbForward !== 0 ? kbForward : this.touchMove.y;
    const right = kbRight !== 0 ? kbRight : this.touchMove.x;

    return {
      forward,
      right,
      jump: this.keys.has('Space') || this.touchJump,
      sprint: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint,
      crouch: this.keys.has('ControlLeft') || this.keys.has('KeyC') || this.touchCrouch,
      ads: this.mouseDownRight || this.touchAds,
      fire: this.mouseDownLeft || this.touchFire,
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
