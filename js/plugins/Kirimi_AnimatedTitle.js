/*:
 * @plugindesc [霧見町怪談] 高畫質日式恐怖視覺小說標題畫面（HD純淨底圖＋即時細雨濃霧光影＋二段式無框日英雙語選單＋檔案室）
 * @author Kirimi-cho Dev
 *
 * @help
 * 1. 使用高解析度純淨靜態底圖 Title_KirimiCho_Clean.png，以平滑濾鏡等比清晰渲染。
 * 2. 即時 PixiJS 疊加斜向細雨、雙層無縫濃霧、路燈呼吸微光、偶發遠處微閃電。
 * 3. 二段式流程：先顯示「PRESS ANY KEY / TAP TO START」，觸碰或按鍵後解鎖音訊並淡入右下無框選單。
 * 4. 支援滑鼠 Hover 自動選取、手機加大點擊行高、明朝體日英雙語、紅光選中底線與「霧見町檔案」場景。
 */
(function() {
  var SERIF_FONT = '"Noto Serif TC", "Noto Serif JP", "Yu Mincho", "Hiragino Mincho ProN", "PMingLiU", serif';
  var VERSION_TEXT = 'VER. 1.0.0';

  function isDesktopNW() {
    return typeof Utils !== 'undefined' && Utils.isNwjs && Utils.isNwjs();
  }

  function unlockWebAudio() {
    try {
      if (typeof WebAudio !== 'undefined' && WebAudio._context && WebAudio._context.state === 'suspended') {
        WebAudio._context.resume();
      }
    } catch (e) {}
  }

  // --- 1. Seamless Procedural Fog Tile for Title ---
  function makeTitleFog(w, h) {
    var bmp = new Bitmap(w, h);
    var ctx = bmp._context;
    for (var i = 0; i < 10; i++) {
      var x = Math.random() * w, y = Math.random() * h, r = 48 + Math.random() * 68;
      for (var ox = -1; ox <= 1; ox++) {
        for (var oy = -1; oy <= 1; oy++) {
          var cx = x + ox * w, cy = y + oy * h;
          var g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
          g.addColorStop(0, 'rgba(185, 200, 222, 0.16)');
          g.addColorStop(1, 'rgba(185, 200, 222, 0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    bmp._setDirty();
    return bmp;
  }

  // --- 2. Lightweight Real-Time Rain + Lamp Glow + Distant Lightning Layer ---
  function Sprite_TitleAtmosphere() { this.initialize.apply(this, arguments); }
  Sprite_TitleAtmosphere.prototype = Object.create(PIXI.Container.prototype);
  Sprite_TitleAtmosphere.prototype.constructor = Sprite_TitleAtmosphere;

  Sprite_TitleAtmosphere.prototype.initialize = function() {
    PIXI.Container.call(this);
    var w = Graphics.width, h = Graphics.height;
    this._hw = Math.ceil(w * 0.5); this._hh = Math.ceil(h * 0.5);
    this._disposed = false;

    // Dual-layer seamless fog
    this._fogBmp = makeTitleFog(256, 256);
    this._fog1 = new TilingSprite(this._fogBmp);
    this._fog1.move(0, 0, w, h); this._fog1.opacity = 55;
    this._fog2 = new TilingSprite(this._fogBmp);
    this._fog2.move(0, 0, w, h); this._fog2.opacity = 34;
    this.addChild(this._fog1);
    this.addChild(this._fog2);

    // 0.5x offscreen canvas for slanted rain + lamp breathing glow + lightning flash
    this._fx = new Sprite(new Bitmap(this._hw, this._hh));
    this._fx.scale.x = 2; this._fx.scale.y = 2;
    this.addChild(this._fx);

    this._drops = [];
    var dropCount = (ConfigManager && ConfigManager.kirimiEcoMode) ? 36 : 68;
    for (var i = 0; i < dropCount; i++) {
      this._drops.push({
        x: Math.random() * this._hw, y: Math.random() * this._hh,
        len: 8 + Math.random() * 12, spd: 5.5 + Math.random() * 4.5, a: 0.14 + Math.random() * 0.22
      });
    }
    this._flashAlpha = 0;
    this._flashCd = 180 + Math.floor(Math.random() * 260);
  };

  Sprite_TitleAtmosphere.prototype.update = function() {
    if (this._disposed || !this._fx || !this._fx.bitmap) return;
    this._fog1.origin.x += 0.35; this._fog1.origin.y += 0.05;
    this._fog2.origin.x -= 0.20; this._fog2.origin.y += 0.08;

    if (--this._flashCd <= 0) {
      this._flashCd = 260 + Math.floor(Math.random() * 380);
      this._flashAlpha = 0.26;
    }
    if (this._flashAlpha > 0) this._flashAlpha = Math.max(0, this._flashAlpha - 0.018);

    var ctx = this._fx.bitmap._context;
    var w = this._hw, h = this._hh;
    ctx.clearRect(0, 0, w, h);

    // Subtle breathing warm glow on school porch lamp & shrine lantern
    var pulse = 0.72 + Math.sin(Graphics.frameCount * 0.05) * 0.28;
    var lamps = [
      { x: w * 0.25, y: h * 0.56, r: 58, c: '255, 200, 130' },
      { x: w * 0.80, y: h * 0.44, r: 64, c: '255, 165, 110' }
    ];
    for (var l = 0; l < lamps.length; l++) {
      var lp = lamps[l];
      var lg = ctx.createRadialGradient(lp.x, lp.y, 2, lp.x, lp.y, lp.r);
      lg.addColorStop(0, 'rgba(' + lp.c + ',' + (0.16 * pulse) + ')');
      lg.addColorStop(1, 'rgba(' + lp.c + ',0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(lp.x, lp.y, lp.r, 0, Math.PI * 2); ctx.fill();
    }

    // Slanted fine rain particles
    ctx.lineWidth = 1;
    for (var i = 0; i < this._drops.length; i++) {
      var d = this._drops[i];
      d.x -= d.spd * 0.22; d.y += d.spd;
      if (d.y > h) { d.y = -d.len; d.x = Math.random() * (w + 60); }
      if (d.x < -10) d.x = w + 10;
      ctx.strokeStyle = 'rgba(205, 220, 240, ' + d.a + ')';
      ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - d.len * 0.22, d.y + d.len); ctx.stroke();
    }

    // Distant subtle lightning wash
    if (this._flashAlpha > 0) {
      ctx.fillStyle = 'rgba(210, 225, 255, ' + this._flashAlpha + ')';
      ctx.fillRect(0, 0, w, h);
    }
    this._fx.bitmap._setDirty();
  };

  Sprite_TitleAtmosphere.prototype.dispose = function() {
    this._disposed = true;
    this.removeChildren();
    try {
      if (this._fx && this._fx.bitmap && this._fx.bitmap._baseTexture) this._fx.bitmap._baseTexture.destroy();
      if (this._fogBmp && this._fogBmp._baseTexture) this._fogBmp._baseTexture.destroy();
    } catch (e) {}
    if (this._fx) this._fx.bitmap = null;
    if (this._fog1) this._fog1.bitmap = null;
    if (this._fog2) this._fog2.bitmap = null;
  };

  // --- 3. Japanese Horror Frameless Bilingual Title Command Window ---
  Window_TitleCommand.prototype.windowWidth = function() { return 420; };
  Window_TitleCommand.prototype.lineHeight = function() { return 52; }; // Enlarged for mobile touch!
  Window_TitleCommand.prototype.standardPadding = function() { return 16; };
  Window_TitleCommand.prototype.standardFontFace = function() { return SERIF_FONT; };
  Window_TitleCommand.prototype.standardFontSize = function() { return 21; };

  Window_TitleCommand.prototype.updatePlacement = function() {
    this.x = Graphics.width - this.width - 36;
    this.y = Graphics.height - this.height - 34;
  };

  Window_TitleCommand.prototype.makeCommandList = function() {
    this.addCommand('はじめから / NEW GAME', 'newGame');
    this.addCommand('つづきから / CONTINUE', 'continue', this.isContinueEnabled());
    this.addCommand('環境設定 / OPTIONS', 'options');
    this.addCommand('霧見町檔案 / ARCHIVES', 'archives');
    if (isDesktopNW()) {
      this.addCommand('終了 / QUIT', 'quit');
    }
  };

  // Hide default RPG Maker blue frame & selection highlight box
  var _WTC_initialize = Window_TitleCommand.prototype.initialize;
  Window_TitleCommand.prototype.initialize = function() {
    _WTC_initialize.call(this);
    this.opacity = 0;
    this.backOpacity = 0;
    this._hoverIdx = -1;
  };

  Window_TitleCommand.prototype._refreshCursor = function() {
    this._windowCursorSprite.visible = false;
  };

  Window_TitleCommand.prototype.drawItem = function(index) {
    var rect = this.itemRectForText(index);
    var enabled = this.isCommandEnabled(index);
    var selected = (index === this.index());
    var ctx = this.contents._context;
    var text = this.commandName(index);

    ctx.save();
    ctx.font = (selected ? '600 ' : '400 ') + '21px ' + SERIF_FONT;
    ctx.textBaseline = 'middle';
    var cy = rect.y + rect.height / 2;
    var tx = rect.x + 34;

    if (selected) {
      var floatX = Math.sin(Graphics.frameCount * 0.1) * 3;
      // Floating white ▶ cursor
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(200, 35, 45, 0.9)';
      ctx.shadowBlur = 10;
      ctx.fillText('▶', rect.x + 8 + floatX, cy);

      // Selected text with crimson outer glow
      ctx.fillStyle = '#fff5ee';
      ctx.shadowColor = 'rgba(185, 22, 32, 0.95)';
      ctx.shadowBlur = 12;
      ctx.fillText(text, tx, cy);

      // Fine crimson decorative underline
      ctx.shadowBlur = 4;
      var grad = ctx.createLinearGradient(tx, 0, rect.x + rect.width, 0);
      grad.addColorStop(0, 'rgba(210, 38, 46, 0.95)');
      grad.addColorStop(0.75, 'rgba(165, 24, 32, 0.65)');
      grad.addColorStop(1, 'rgba(165, 24, 32, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(tx, rect.y + rect.height - 9, rect.width - 34, 1.5);
    } else {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
      ctx.shadowBlur = 6;
      ctx.fillStyle = enabled ? 'rgba(232, 224, 212, 0.82)' : 'rgba(155, 150, 145, 0.42)';
      ctx.fillText(text, tx, cy);
    }
    ctx.restore();
    this.contents._setDirty();
  };

  var _WTC_update = Window_TitleCommand.prototype.update;
  Window_TitleCommand.prototype.update = function() {
    _WTC_update.call(this);
    if (this.active) {
      // Redraw selected row smoothly for breathing ▶ animation
      if (Graphics.frameCount % 3 === 0) this.refresh();
      // PC Mouse Hover auto-select
      if (TouchInput.x >= this.x && TouchInput.x <= this.x + this.width &&
          TouchInput.y >= this.y && TouchInput.y <= this.y + this.height) {
        var ly = TouchInput.y - this.y - this.standardPadding();
        var idx = Math.floor(ly / this.itemHeight());
        if (idx >= 0 && idx < this.maxItems() && idx !== this.index()) {
          this.select(idx);
          SoundManager.playCursor();
        }
      }
    }
  };

  // --- 4. Scene_Title Refactor (HD Smooth Cover + Two-Stage Start + Gradient Backdrop + VER) ---
  var _Scene_Title_createBackground = Scene_Title.prototype.createBackground;
  Scene_Title.prototype.createBackground = function() {
    _Scene_Title_createBackground.call(this);
    if (this._backSprite1 && this._backSprite1.bitmap) {
      var bmp = this._backSprite1.bitmap;
      bmp.smooth = true; // Crisp smooth scaling for HD illustration (no jagged pixels!)
      bmp.addLoadListener(function() {
        if (bmp._baseTexture && typeof PIXI !== 'undefined') {
          bmp._baseTexture.scaleMode = PIXI.SCALE_MODES.LINEAR;
        }
      });
    }
    this._titleAtmos = new Sprite_TitleAtmosphere();
    this.addChild(this._titleAtmos);

    // Bottom-right left-fading dark gradient backdrop (hidden until Stage 2!)
    var gw = 520, gh = 330;
    this._menuBackdrop = new Sprite(new Bitmap(gw, gh));
    var bctx = this._menuBackdrop.bitmap._context;
    var bgGrad = bctx.createLinearGradient(0, 0, gw, 0);
    bgGrad.addColorStop(0, 'rgba(6, 8, 14, 0)');
    bgGrad.addColorStop(0.32, 'rgba(6, 8, 14, 0.56)');
    bgGrad.addColorStop(1, 'rgba(6, 8, 14, 0.84)');
    bctx.fillStyle = bgGrad;
    bctx.fillRect(0, 0, gw, gh);
    this._menuBackdrop.bitmap._setDirty();
    this._menuBackdrop.x = Graphics.width - gw;
    this._menuBackdrop.y = Graphics.height - gh;
    this._menuBackdrop.opacity = 0;
    this.addChild(this._menuBackdrop);

    // Stage 1 Prompt: "PRESS ANY KEY / TAP TO START"
    this._pressPrompt = new Sprite(new Bitmap(540, 48));
    var pctx = this._pressPrompt.bitmap._context;
    pctx.font = '400 18px ' + SERIF_FONT;
    pctx.textAlign = 'center'; pctx.textBaseline = 'middle';
    pctx.shadowColor = 'rgba(0,0,0,0.9)'; pctx.shadowBlur = 8;
    pctx.fillStyle = '#f0e6d2';
    pctx.fillText('PRESS ANY KEY  /  TAP TO START', 270, 24);
    this._pressPrompt.bitmap._setDirty();
    this._pressPrompt.x = Math.floor((Graphics.width - 540) / 2);
    this._pressPrompt.y = Graphics.height - 92;
    this.addChild(this._pressPrompt);

    // Bottom-left subtle version text (safe-area friendly)
    this._verSprite = new Sprite(new Bitmap(180, 28));
    var vctx = this._verSprite.bitmap._context;
    vctx.font = '400 12px "Segoe UI", sans-serif';
    vctx.fillStyle = 'rgba(220, 215, 205, 0.45)';
    vctx.fillText(VERSION_TEXT, 4, 18);
    this._verSprite.bitmap._setDirty();
    this._verSprite.x = 24;
    this._verSprite.y = Graphics.height - 34;
    this.addChild(this._verSprite);

    this._menuRevealed = false;
  };

  var _Scene_Title_createCommandWindow = Scene_Title.prototype.createCommandWindow;
  Scene_Title.prototype.createCommandWindow = function() {
    _Scene_Title_createCommandWindow.call(this);
    this._commandWindow.setHandler('archives', this.commandArchives.bind(this));
    this._commandWindow.setHandler('quit', this.commandQuit.bind(this));
    // Start hidden in Stage 1 until user taps or presses any key!
    this._commandWindow.deactivate();
    this._commandWindow.visible = false;
    this._commandWindow.contentsOpacity = 0;
  };

  Scene_Title.prototype.commandArchives = function() {
    this._commandWindow.close();
    SceneManager.push(Scene_Archives);
  };

  Scene_Title.prototype.commandQuit = function() {
    this._commandWindow.close();
    if (isDesktopNW()) window.close();
  };

  var _Scene_Title_update = Scene_Title.prototype.update;
  Scene_Title.prototype.update = function() {
    _Scene_Title_update.call(this);
    if (!this._menuRevealed) {
      // Slow breathing fade on "PRESS ANY KEY / TAP TO START"
      this._pressPrompt.opacity = 115 + Math.floor(Math.sin(Graphics.frameCount * 0.055) * 105);
      if (TouchInput.isTriggered() || Input._latestButton) {
        unlockWebAudio();
        SoundManager.playOk();
        this._menuRevealed = true;
        this._pressPrompt.visible = false;
        this._commandWindow.visible = true;
        this._commandWindow.activate();
      }
    } else {
      if (this._menuBackdrop.opacity < 255) this._menuBackdrop.opacity = Math.min(255, this._menuBackdrop.opacity + 18);
      if (this._commandWindow.contentsOpacity < 255) this._commandWindow.contentsOpacity = Math.min(255, this._commandWindow.contentsOpacity + 18);
    }
  };

  var _Scene_Title_terminate = Scene_Title.prototype.terminate;
  Scene_Title.prototype.terminate = function() {
    if (this._titleAtmos) this._titleAtmos.dispose();
    _Scene_Title_terminate.call(this);
  };

  // --- 5. Scene_Archives (霧見町檔案：CG 畫廊與角色資料) ---
  var CG_KEY = 'kirimi_cg_unlocked';
  function kirimiLoadCG(){ try { return JSON.parse(localStorage.getItem(CG_KEY) || '[]'); } catch(e){ return []; } }
  function kirimiUnlockCG(n){ var a = kirimiLoadCG(); if (a.indexOf(n) < 0) { a.push(n); try { localStorage.setItem(CG_KEY, JSON.stringify(a)); } catch(e){} } }
  function kirimiEntryUnlocked(e){ return !e.full || kirimiLoadCG().indexOf(e.pic) >= 0; }
  var _KGS_showPicture = Game_Screen.prototype.showPicture;
  Game_Screen.prototype.showPicture = function(id, name){ _KGS_showPicture.apply(this, arguments); if (name && /^CG\d\d_/.test(name)) kirimiUnlockCG(name); };

  var ARCHIVE_ENTRIES = [
    { title: '【角色檔案】淺野 悠真', pic: 'Kirimi_Yuma', desc: '霧見高中二年級・推理社唯一社員。十年前父母失蹤於霧見町，為尋找真相而轉學至此。' },
    { title: '【角色檔案】霧島 栞',   pic: 'Kirimi_Shiori', desc: '靈異研究社社長・舊書店店主之女。擁有【靈視】能力，能在深夜看見血字與隱藏暗格。' },
    { title: '【角色檔案】黑澤 健太', pic: 'Kirimi_Kenta', desc: '攝影社萬事通。隨身攜帶舊式底片相機，【閃光燈驅散】可擊退怨靈並擅長撬鎖。' },
    { title: '【角色檔案】白石 玲奈', pic: 'Kirimi_Reina', desc: '霧見神社見習巫女。能張開【御守結界】恢復全隊理智值，知曉縫影之儀的秘密。' },
    { title: '【怪談檔案】縫影者',   pic: 'Kirimi_Stitcher', desc: '濃霧中戴著斗笠、臉部被紅線縫死的神秘蓑衣人影，手持巨型沾血剪刀。' },
    { title: '【事件 CG】美術室的紅線', pic: 'CG01_ArtRoom_Blood_RedThread', desc: '序章・雨夜舊校舍美術準備室，暗紅棉線與翻倒的畫架。', full: true },
    { title: '【事件 CG】無面縫影逼近', pic: 'CG02_ShadowStitcher_Scissors', desc: '黑暗中舉起沾血剪刀的恐怖特寫。', full: true },
    { title: '【事件 CG】紅線的封口', pic: 'CG04_Murata_Silenced_Letter', desc: '第三章・B1 太平間，被紅線縫面滅口的看守員與遺書。', full: true },
    { title: '【事件 CG】三十年前的泥流', pic: 'CG05_Dam_Collapse_Flashback', desc: '終章・紅線斷裂時閃回的水庫坍方真相。', full: true },
    { title: '【結局 CG】殘缺的黎明', pic: 'CG06_NormalEnd_Rearview_RedThread', desc: 'Normal End・離鎮巴士後視鏡裡的紅線。', full: true },
    { title: '【結局 CG】無影之晴',     pic: 'CG03_TrueEnd_Sunrise_Coast', desc: 'True End・十年濃霧散去後，霧見町海岸迎來的第一道朝陽。', full: true }
  ];

  function Scene_Archives() { this.initialize.apply(this, arguments); }
  Scene_Archives.prototype = Object.create(Scene_MenuBase.prototype);
  Scene_Archives.prototype.constructor = Scene_Archives;

  Scene_Archives.prototype.create = function() {
    Scene_MenuBase.prototype.create.call(this);
    var dim = new Sprite(new Bitmap(Graphics.width, Graphics.height));
    dim.bitmap.fillRect(0, 0, Graphics.width, Graphics.height, 'rgba(6, 8, 14, 0.88)');
    this.addChildAt(dim, this.children.indexOf(this._windowLayer));
    this._help = new Window_Help(2);
    this._help.setText('【霧見町檔案 / ARCHIVES】選擇檔案預覽（按 Esc / 取消鍵返回標題）');
    this.addWindow(this._help);

    var y = this._help.height;
    this._list = new Window_ArchiveList(0, y, 390, Graphics.height - y);
    this._list.setHandler('cancel', this.popScene.bind(this));
    this._list.setHandler('ok', this.onPreview.bind(this));
    this.addWindow(this._list);

    this._preview = new Sprite();
    this._preview.x = 420; this._preview.y = y + 24;
    this.addChild(this._preview);
    this._lastIdx = -1;
  };

  Scene_Archives.prototype.onPreview = function() { this._list.activate(); };

  Scene_Archives.prototype.update = function() {
    Scene_MenuBase.prototype.update.call(this);
    var idx = this._list.index();
    if (idx !== this._lastIdx && ARCHIVE_ENTRIES[idx]) {
      this._lastIdx = idx;
      var entry = ARCHIVE_ENTRIES[idx];
      var sp = this._preview;
      if (!kirimiEntryUnlocked(entry)) {
        this._help.setText('？？？（未解鎖）\n在遊戲中目擊對應事件後解鎖。');
        sp._expectedPic = null;
        sp.bitmap = null;
        return;
      }
      this._help.setText(entry.title + '\n' + entry.desc);
      sp._expectedPic = entry.pic;
      var bmp = ImageManager.loadPicture(entry.pic);
      bmp.smooth = true;
      sp.bitmap = bmp;
      bmp.addLoadListener(function() {
        if (sp._expectedPic !== entry.pic) return;
        var maxW = Graphics.width - 450, maxH = Graphics.height - 160;
        var s = Math.min(maxW / bmp.width, maxH / bmp.height, 1);
        sp.scale.x = s; sp.scale.y = s;
      });
    }
  };

  function Window_ArchiveList() { this.initialize.apply(this, arguments); }
  Window_ArchiveList.prototype = Object.create(Window_Selectable.prototype);
  Window_ArchiveList.prototype.constructor = Window_ArchiveList;
  Window_ArchiveList.prototype.initialize = function(x, y, w, h) {
    Window_Selectable.prototype.initialize.call(this, x, y, w, h);
    this.refresh(); this.activate(); this.select(0);
  };
  Window_ArchiveList.prototype.maxItems = function() { return ARCHIVE_ENTRIES.length; };
  Window_ArchiveList.prototype.drawItem = function(i) {
    var r = this.itemRectForText(i);
    var entry = ARCHIVE_ENTRIES[i];
    this.drawText(kirimiEntryUnlocked(entry) ? entry.title : '【CG】？？？', r.x, r.y, r.width);
  };
})();
