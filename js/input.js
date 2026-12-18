/* 键盘 + 指针输入
 * 动作映射集中在这里；菜单/按钮点击使用画布内的逻辑坐标。
 */
(function (global) {
  'use strict';
  const DMY = (global.DMY = global.DMY || {});

  const CODE_TO_ACTION = {
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    KeyJ: 'fire',
    KeyK: 'slash',
    KeyL: 'spread',
    KeyU: 'skill',
    KeyI: 'shield',
    KeyO: 'eat',
    KeyP: 'pause',
    KeyR: 'restart',
    KeyH: 'hardcore',
    Escape: 'back',
    KeyT: 'back',
    KeyM: 'mute'
  };

  const ACTION_CODES = {};
  Object.keys(CODE_TO_ACTION).forEach(function (code) {
    const action = CODE_TO_ACTION[code];
    if (!ACTION_CODES[action]) ACTION_CODES[action] = [];
    ACTION_CODES[action].push(code);
  });

  function isEditableTarget(target) {
    if (!target || !target.tagName) return false;
    const tag = target.tagName.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'button') return true;
    return !!target.isContentEditable;
  }

  class Input {
    constructor(canvas, width, height) {
      this.canvas = canvas;
      this.width = width;
      this.height = height;
      this.downCodes = new Set();
      /* 左右同时按下（或某个方向键的 keyup 丢失）时的最后有效方向，避免自机被互相抵消而卡住 */
      this.lastMoveDir = 0;
      this.pressed = Object.create(null);
      this.pointer = { x: 0, y: 0 };
      this.onGesture = null;
      this._bind();
    }

    _bind() {
      const self = this;

      global.addEventListener('keydown', function (e) {
        if (isEditableTarget(e.target)) return;
        const action = CODE_TO_ACTION[e.code];
        if (!action) return;
        if (e.code === 'Space' || e.code === 'ArrowLeft' || e.code === 'ArrowRight' ||
            e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'Tab') {
          e.preventDefault();
        }
        const alreadyDown = self.downCodes.has(e.code);
        self.downCodes.add(e.code);
        if ((action === 'left' || action === 'right') && (!alreadyDown || self.lastMoveDir === 0)) {
          self.lastMoveDir = action === 'left' ? -1 : 1;
        }
        if (!e.repeat) {
          self.pressed[action] = true;
          if (self.onGesture) self.onGesture();
        }
      }, { passive: false });

      global.addEventListener('keyup', function (e) {
        self.downCodes.delete(e.code);
        const action = CODE_TO_ACTION[e.code];
        if (action === 'left' || action === 'right') self._resolveMoveDir();
      });

      global.addEventListener('blur', function () {
        self.clearHeld();
      });

      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', function () {
          if (document.hidden) self.clearHeld();
        });
      }

      this.canvas.addEventListener('pointerdown', function (e) {
        if (e.button !== undefined && e.button !== 0) return;
        e.preventDefault();
        /* 从调参输入框点回画面时，把焦点还给画布，保证方向键 / J 立刻生效 */
        const active = document.activeElement;
        if (active && active !== self.canvas && isEditableTarget(active) && active.blur) active.blur();
        try { self.canvas.focus({ preventScroll: true }); } catch (err) { /* 忽略旧浏览器 */ }
        const rect = self.canvas.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        self.pointer.x = (e.clientX - rect.left) * self.width / rect.width;
        self.pointer.y = (e.clientY - rect.top) * self.height / rect.height;
        self.pressed.pointer = true;
        if (self.onGesture) self.onGesture();
      }, { passive: false });

      this.canvas.addEventListener('contextmenu', function (e) {
        e.preventDefault();
      });
    }

    isDown(action) {
      return this._anyDown(action);
    }

    _anyDown(action) {
      const codes = ACTION_CODES[action];
      if (!codes) return false;
      for (let i = 0; i < codes.length; i++) {
        if (this.downCodes.has(codes[i])) return true;
      }
      return false;
    }

    _resolveMoveDir() {
      const left = this._anyDown('left');
      const right = this._anyDown('right');
      if (!left && !right) this.lastMoveDir = 0;
      else if (!right) this.lastMoveDir = -1;
      else if (!left) this.lastMoveDir = 1;
      /* 两边都还按着时保留最后按下的方向 */
    }

    moveDir() {
      const left = this._anyDown('left');
      const right = this._anyDown('right');
      if (left && right) return this.lastMoveDir !== 0 ? this.lastMoveDir : 1;
      if (left) return -1;
      if (right) return 1;
      return 0;
    }

    wasPressed(action) {
      return !!this.pressed[action];
    }

    consumePointer() {
      if (!this.pressed.pointer) return null;
      this.pressed.pointer = false;
      return this.pointer;
    }

    endFrame() {
      for (const k in this.pressed) {
        if (this.pressed[k]) this.pressed[k] = false;
      }
    }

    clearHeld() {
      this.downCodes.clear();
      this.lastMoveDir = 0;
    }
  }

  Input.CODE_TO_ACTION = CODE_TO_ACTION;
  DMY.Input = Input;
})(window);
