/*:
 * @plugindesc [霧見町怪談] 手遊觸控虛擬搖桿＋右側快捷鍵（電腦端自動隱藏）＋iOS Safari 首次觸控解鎖音效
 * @author Kirimi-cho Dev
 *
 * @help
 * 1. 偵測觸控裝置時自動顯示：
 *    - 左下：半透明虛擬搖桿（防止追逐戰純點擊移動誤撞牆）
 *    - 右下：調查(OK)、取消(Menu)、奔跑(Shift)、手電筒(F)
 * 2. 電腦非觸控裝置自動隱藏虛擬搖桿（僅保留右上存檔／讀檔／線索板）。
 * 3. 首次觸控自動解鎖 Web Audio（解決 iOS Safari 靜音問題）。
 */
(function() {
  var isTouchDevice = (typeof window !== 'undefined') && ('ontouchstart' in window || navigator.maxTouchPoints > 0 || Utils.isMobileDevice());

  // 1. iOS Safari / Mobile Web Audio Unlock on first user touch/pointer
  function unlockAudio() {
    try {
      if (typeof WebAudio !== 'undefined' && WebAudio._context && WebAudio._context.state === 'suspended') {
        WebAudio._context.resume();
      }
    } catch (e) {}
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('touchstart', unlockAudio, { passive: true, once: false });
    window.addEventListener('pointerdown', unlockAudio, { passive: true, once: false });
  }

  // 2. Virtual Joystick & Action Buttons (DOM overlay for buttery-smooth multi-touch on mobile!)
  if (!isTouchDevice) return;

  var wrap = document.createElement('div');
  wrap.id = 'kirimi-mobile-pad';
  wrap.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:999;display:none;';
  wrap.innerHTML =
    '<div id="km-joy" style="position:fixed;left:max(24px,env(safe-area-inset-left));bottom:max(24px,env(safe-area-inset-bottom));width:124px;height:124px;border-radius:50%;background:rgba(16,22,38,0.42);border:2px solid rgba(220,210,190,0.35);pointer-events:auto;touch-action:none;">' +
      '<div id="km-knob" style="position:absolute;left:38px;top:38px;width:48px;height:48px;border-radius:50%;background:rgba(225,215,195,0.45);border:1px solid rgba(255,255,255,0.6);"></div>' +
    '</div>' +
    '<div style="position:fixed;right:max(20px,env(safe-area-inset-right));bottom:max(20px,env(safe-area-inset-bottom));display:grid;grid-template-columns:64px 64px;gap:10px;pointer-events:auto;">' +
      '<button data-act="shift" style="height:52px;border-radius:10px;background:rgba(20,26,38,0.62);color:#e8dfc8;border:1px solid rgba(210,200,180,0.4);font-size:14px;">奔跑</button>' +
      '<button data-act="kirimi_light" style="height:52px;border-radius:10px;background:rgba(38,28,20,0.68);color:#f2dfb4;border:1px solid rgba(230,200,140,0.5);font-size:14px;">手電筒</button>' +
      '<button data-act="cancel" style="height:52px;border-radius:10px;background:rgba(34,18,22,0.66);color:#f0c4bc;border:1px solid rgba(210,120,110,0.45);font-size:14px;">取消</button>' +
      '<button data-act="ok" style="height:52px;border-radius:10px;background:rgba(48,26,24,0.78);color:#fff2dc;border:1px solid rgba(235,175,130,0.65);font-size:15px;font-weight:bold;">調查</button>' +
    '</div>';
  document.body.appendChild(wrap);

  var joy = wrap.querySelector('#km-joy');
  var knob = wrap.querySelector('#km-knob');
  var joyId = null;

  function setDir(dx, dy) {
    Input._currentState['left']  = dx < -18;
    Input._currentState['right'] = dx >  18;
    Input._currentState['up']    = dy < -18;
    Input._currentState['down']  = dy >  18;
  }

  joy.addEventListener('touchstart', function(e) {
    e.preventDefault(); e.stopPropagation();
    if (joyId !== null) return;
    var t = e.changedTouches[0]; joyId = t.identifier;
    moveJoy(t);
  }, { passive: false });

  function moveJoy(t) {
    var rect = joy.getBoundingClientRect();
    var cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    var dx = t.clientX - cx, dy = t.clientY - cy;
    var dist = Math.hypot(dx, dy), maxR = 40;
    if (dist > maxR) { dx = dx / dist * maxR; dy = dy / dist * maxR; }
    knob.style.left = (38 + dx) + 'px'; knob.style.top = (38 + dy) + 'px';
    setDir(dx, dy);
  }

  joy.addEventListener('touchmove', function(e) {
    e.preventDefault(); e.stopPropagation();
    for (var i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyId) moveJoy(e.changedTouches[i]);
    }
  }, { passive: false });

  function endJoy(e) {
    for (var i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joyId) {
        joyId = null; knob.style.left = '38px'; knob.style.top = '38px';
        setDir(0, 0);
      }
    }
  }
  joy.addEventListener('touchend', endJoy);
  joy.addEventListener('touchcancel', endJoy);

  wrap.querySelectorAll('button[data-act]').forEach(function(btn) {
    var act = btn.getAttribute('data-act');
    btn.addEventListener('touchstart', function(e) {
      e.preventDefault(); e.stopPropagation();
      Input._currentState[act] = true;
    }, { passive: false });
    btn.addEventListener('touchend', function(e) {
      e.preventDefault(); e.stopPropagation();
      Input._currentState[act] = false;
    }, { passive: false });
  });

  // Show virtual pad ONLY on Scene_Map when no dialogue is open
  var _Scene_Map_update = Scene_Map.prototype.update;
  Scene_Map.prototype.update = function() {
    _Scene_Map_update.call(this);
    wrap.style.display = ($gameMessage && !$gameMessage.isBusy()) ? 'block' : 'none';
  };
  var _Scene_Map_terminate = Scene_Map.prototype.terminate;
  Scene_Map.prototype.terminate = function() {
    wrap.style.display = 'none';
    setDir(0, 0);
    _Scene_Map_terminate.call(this);
  };
})();
