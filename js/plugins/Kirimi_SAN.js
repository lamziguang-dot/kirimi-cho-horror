/*:
 * @plugindesc [霧見町怪談] SAN三段動態暗角＋低沉心跳聲＋線索微閃提示＋環境設定「畫質模式(高畫質/手機流暢)」
 * @author Kirimi-cho Dev
 *
 * @param SanVarId
 * @text SAN理智值變數ID
 * @type variable
 * @default 1
 *
 * @param TimeVarId
 * @text 時間段變數ID
 * @type variable
 * @default 2
 *
 * @help
 * 插件指令：
 *   KirimiSAN -10      (增減 SAN 值)
 *   KirimiFlash        (閃光燈白閃＋手機震動)
 */
(function() {
  var params = PluginManager.parameters('Kirimi_SAN');
  var SAN_VAR = Number(params['SanVarId'] || 1);
  var TIME_VAR = Number(params['TimeVarId'] || 2);
  var PHASE_TXT = ['晝・安全蒐證', '黃昏・濃霧逼近', '深夜・濃霧異變'];

  // 1. Graphics Quality Mode in Scene_Options (auto-detects mobile -> Eco Mode ON by default!)
  var isTouch = (typeof window !== 'undefined') && ('ontouchstart' in window || navigator.maxTouchPoints > 0 || Utils.isMobileDevice());
  ConfigManager.kirimiEcoMode = isTouch;

  var _ConfigManager_makeData = ConfigManager.makeData;
  ConfigManager.makeData = function() {
    var config = _ConfigManager_makeData.call(this);
    config.kirimiEcoMode = this.kirimiEcoMode;
    return config;
  };

  var _ConfigManager_applyData = ConfigManager.applyData;
  ConfigManager.applyData = function(config) {
    _ConfigManager_applyData.call(this, config);
    if (config.kirimiEcoMode !== undefined) this.kirimiEcoMode = !!config.kirimiEcoMode;
  };

  var _Window_Options_addGeneralOptions = Window_Options.prototype.addGeneralOptions;
  Window_Options.prototype.addGeneralOptions = function() {
    _Window_Options_addGeneralOptions.call(this);
    this.addCommand('畫質模式', 'kirimiEcoMode');
  };

  var _Window_Options_statusText = Window_Options.prototype.statusText;
  Window_Options.prototype.statusText = function(index) {
    if (this.commandSymbol(index) === 'kirimiEcoMode') {
      return this.getConfigValue('kirimiEcoMode') ? '手機流暢' : '高畫質';
    }
    return _Window_Options_statusText.call(this, index);
  };

  // 2. SAN setup & procedural muffled heartbeat (zero external audio files!)
  var _DataManager_setupNewGame = DataManager.setupNewGame;
  DataManager.setupNewGame = function() {
    _DataManager_setupNewGame.call(this);
    $gameVariables.setValue(SAN_VAR, 100);
    $gameParty.gainItem($dataItems[1], 3);
    $gameParty.gainItem($dataItems[2], 2);
  };

  function playHeartbeat(volume) {
    var ctx = WebAudio._context;
    if (!ctx || ctx.state !== 'running') return;
    try {
      var now = ctx.currentTime;
      [0, 0.18].forEach(function(delay, idx) {
        var osc = ctx.createOscillator();
        var g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(idx === 0 ? 64 : 52, now + delay);
        osc.frequency.exponentialRampToValueAtTime(28, now + delay + 0.14);
        g.gain.setValueAtTime(volume * (idx === 0 ? 1 : 0.7), now + delay);
        g.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.15);
        osc.connect(g).connect(ctx.destination);
        osc.start(now + delay); osc.stop(now + delay + 0.16);
      });
    } catch (e) {}
  }

  function changeSan(delta) {
    var val = Math.max(0, Math.min(100, $gameVariables.value(SAN_VAR) + delta));
    $gameVariables.setValue(SAN_VAR, val);
    if (delta < 0 && $gameScreen) {
      var d = -delta;
      $gameScreen.startShake(Math.min(9, Math.ceil(d/3)+2), 8, Math.min(30, 8+d));
      $gameScreen.startFlash([150,0,0,Math.min(170, 60+d*5)], 18);
      AudioManager.playSe({name: d >= 10 ? 'kirimi_se_stinger_impact' : 'kirimi_se_heartbeat_thump', volume: d >= 10 ? 70 : 80, pitch: 100, pan: 0});
    }
    if (delta < 0 && navigator.vibrate) navigator.vibrate(90);
    if (val <= 0) {
      $gameScreen.startFlash([180, 15, 15, 220], 45);
      SceneManager.goto(Scene_Gameover);
    }
  }

  var _GI_pluginCommand = Game_Interpreter.prototype.pluginCommand;
  Game_Interpreter.prototype.pluginCommand = function(command, args) {
    _GI_pluginCommand.call(this, command, args);
    if (command === 'KirimiSAN') changeSan(Number(args[0] || 0));
    else if (command === 'KirimiFlash') {
      $gameScreen.startFlash([255, 255, 245, 240], 25);
      if (navigator.vibrate) navigator.vibrate(60);
    }
  };

  // 3. Intermittent shimmer hint on inspectable clues (!Kirimi_Glint or !Crystal)
  var _Sprite_Character_update = Sprite_Character.prototype.update;
  Sprite_Character.prototype.update = function() {
    _Sprite_Character_update.call(this);
    if (this._character instanceof Game_Event && (this._character.characterName() === '!Kirimi_Glint' || this._character.characterName() === '!Crystal')) {
      var pulse = 165 + Math.floor(Math.sin(Graphics.frameCount * 0.09 + this._character.eventId()) * 90);
      this.opacity = Math.max(95, Math.min(255, pulse));
    }
  };

  // 4. Programmatic Radial Vignette + Lightweight Tiled Noise/Red-Edge Sprite
  function makeVignetteBitmap(w, h, r, g, b, innerA, outerA) {
    var bmp = new Bitmap(w, h);
    var ctx = bmp._context;
    var grad = ctx.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, w * 0.62);
    grad.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',' + innerA + ')');
    grad.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',' + outerA + ')');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    bmp._setDirty();
    return bmp;
  }

  function makeNoiseBitmap(w, h) {
    var bmp = new Bitmap(w, h);
    var ctx = bmp._context;
    for (var i = 0; i < 420; i++) {
      var x = Math.random() * w, y = Math.random() * h;
      ctx.fillStyle = Math.random() < 0.5 ? 'rgba(200,40,40,0.22)' : 'rgba(255,255,255,0.12)';
      ctx.fillRect(x, y, 2, 2);
    }
    bmp._setDirty();
    return bmp;
  }

  var _Scene_Map_createDisplayObjects = Scene_Map.prototype.createDisplayObjects;
  Scene_Map.prototype.createDisplayObjects = function() {
    _Scene_Map_createDisplayObjects.call(this);
    var hw = Math.ceil(Graphics.width * 0.5), hh = Math.ceil(Graphics.height * 0.5);

    // Vignette layer (0.5x scaled 2x, below Windows)
    this._vigDark = new Sprite(makeVignetteBitmap(hw, hh, 4, 6, 12, 0, 0.72));
    this._vigDark.scale.x = 2; this._vigDark.scale.y = 2; this._vigDark.opacity = 110;

    this._vigRed = new Sprite(makeVignetteBitmap(hw, hh, 150, 12, 16, 0, 0.68));
    this._vigRed.scale.x = 2; this._vigRed.scale.y = 2; this._vigRed.opacity = 0;

    this._noiseTile = new TilingSprite(makeNoiseBitmap(128, 128));
    this._noiseTile.move(0, 0, Graphics.width, Graphics.height);
    this._noiseTile.opacity = 0;

    var winIdx = this.children.indexOf(this._windowLayer);
    if (winIdx >= 0) {
      this.addChildAt(this._vigDark, winIdx);
      this.addChildAt(this._vigRed, winIdx + 1);
      this.addChildAt(this._noiseTile, winIdx + 2);
    } else {
      this.addChild(this._vigDark); this.addChild(this._vigRed); this.addChild(this._noiseTile);
    }

    // SAN HUD
    this._sanHud = new Sprite(new Bitmap(240, 62));
    this._sanHud.x = 14; this._sanHud.y = 14;
    this.addChild(this._sanHud);
    this._lastSan = -1; this._lastTime = -1; this._hbTimer = 90;
  };

  Scene_Map.prototype._refreshSanHud = function(san, time) {
    var bmp = this._sanHud.bitmap;
    bmp.clear();
    bmp.fillRect(0, 0, 240, 62, 'rgba(8,10,16,0.78)');
    bmp.fontSize = 14;
    bmp.textColor = time === 2 ? '#f08c82' : '#e6dcc5';
    bmp.drawText(PHASE_TXT[time] || PHASE_TXT[0], 10, 4, 220, 22, 'left');
    bmp.textColor = san < 35 ? '#ff645c' : (san < 70 ? '#f0c478' : '#d8d2c5');
    bmp.drawText('SAN  ' + san + ' / 100', 10, 26, 220, 20, 'left');
    bmp.fillRect(10, 48, 220, 7, '#222');
    var barC = san < 35 ? '#d93830' : (san < 70 ? '#d99a3b' : '#78a88b');
    bmp.fillRect(10, 48, Math.floor(220 * san / 100), 7, barC);
  };

  var _Scene_Map_update = Scene_Map.prototype.update;
  Scene_Map.prototype.update = function() {
    _Scene_Map_update.call(this);
    var san = $gameVariables.value(SAN_VAR);
    var time = $gameVariables.value(TIME_VAR);
    if (san !== this._lastSan || time !== this._lastTime) {
      this._lastSan = san; this._lastTime = time;
      this._refreshSanHud(san, time);
    }

    // 3-Tier SAN Visual & Audio Oppression
    if (san >= 70) {
      this._vigDark.opacity = 95;
      this._vigRed.opacity = 0;
      this._noiseTile.opacity = 0;
    } else if (san >= 35) {
      this._vigDark.opacity = 165;
      this._vigRed.opacity = 45 + Math.floor(Math.sin(Graphics.frameCount * 0.08) * 20);
      this._noiseTile.opacity = 0;
      if (--this._hbTimer <= 0) { this._hbTimer = 110; playHeartbeat(0.14); }
    } else {
      this._vigDark.opacity = 220;
      this._vigRed.opacity = 120 + Math.floor(Math.sin(Graphics.frameCount * 0.16) * 55);
      this._noiseTile.opacity = ConfigManager.kirimiEcoMode ? 0 : 75;
      this._noiseTile.origin.x = (this._noiseTile.origin.x + 29) % 128;
      this._noiseTile.origin.y = (this._noiseTile.origin.y + 17) % 128;
      if (--this._hbTimer <= 0) { this._hbTimer = 62; playHeartbeat(0.26); }
      if (Graphics.frameCount % 80 === 0) $gameScreen.startShake(2, 4, 12);
    }
  };
})();
