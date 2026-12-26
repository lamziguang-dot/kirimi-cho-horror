/*:
 * @plugindesc [霧見町怪談] 魔女之家MV風格：哥德暗角＋微閃爍暖光手電筒＋飄浮微塵（支援F鍵與手機按鈕）
 * @author Kirimi-cho Dev
 *
 * @param TimeVarId
 * @text 時間段變數ID (0晝/1黃昏/2深夜)
 * @type variable
 * @default 2
 *
 * @param LightSwitchId
 * @text 手電筒開關ID
 * @type switch
 * @default 1
 *
 * @help
 * 快捷鍵：F 切換手電筒（手機點右下角「手電筒」）
 * 插件指令：KirimiLight on/off | KirimiTime 0/1/2
 */
(function() {
  var params = PluginManager.parameters('Kirimi_Flashlight');
  var TIME_VAR = Number(params['TimeVarId'] || 2);
  var LIGHT_SW = Number(params['LightSwitchId'] || 1);

  Input.keyMapper[70] = 'kirimi_light'; // F

  var _DataManager_setupNewGame = DataManager.setupNewGame;
  DataManager.setupNewGame = function() {
    _DataManager_setupNewGame.call(this);
    $gameSwitches.setValue(LIGHT_SW, true);
    $gameVariables.setValue(TIME_VAR, 2);
  };

  var _GI_pluginCommand = Game_Interpreter.prototype.pluginCommand;
  Game_Interpreter.prototype.pluginCommand = function(command, args) {
    _GI_pluginCommand.call(this, command, args);
    if (command === 'KirimiLight') $gameSwitches.setValue(LIGHT_SW, args[0] !== 'off');
    else if (command === 'KirimiTime') $gameVariables.setValue(TIME_VAR, Number(args[0] || 0));
  };

  function Sprite_KirimiLight() { this.initialize.apply(this, arguments); }
  Sprite_KirimiLight.prototype = Object.create(Sprite.prototype);
  Sprite_KirimiLight.prototype.constructor = Sprite_KirimiLight;

  Sprite_KirimiLight.prototype.initialize = function() {
    Sprite.prototype.initialize.call(this, new Bitmap(Graphics.width, Graphics.height));
    this._angle = Math.PI / 2;
    this._motes = [];
    for (var i = 0; i < 26; i++) {
      this._motes.push({
        x: Math.random() * Graphics.width, y: Math.random() * Graphics.height,
        vx: -0.25 - Math.random() * 0.35, vy: 0.1 + Math.random() * 0.25,
        r: 1 + Math.random() * 1.6, a: 0.15 + Math.random() * 0.28
      });
    }
  };

  Sprite_KirimiLight.prototype.targetAngle = function() {
    switch ($gamePlayer.direction()) {
      case 2: return Math.PI / 2;
      case 4: return Math.PI;
      case 6: return 0;
      case 8: return -Math.PI / 2;
      default: return Math.PI / 2;
    }
  };

  Sprite_KirimiLight.prototype.update = function() {
    Sprite.prototype.update.call(this);
    var target = this.targetAngle();
    var diff = target - this._angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this._angle += diff * 0.22;

    var ctx = this.bitmap._context;
    var w = Graphics.width, h = Graphics.height;
    var time = $gameVariables.value(TIME_VAR);
    var alpha = time === 2 ? 0.88 : (time === 1 ? 0.56 : 0.26);
    var px = $gamePlayer.screenX(), py = $gamePlayer.screenY() - 22;
    var flicker = 1 + Math.sin(Graphics.frameCount * 0.17) * 0.025 + (Math.random() < 0.04 ? -0.06 : 0);

    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(6, 5, 12, ' + alpha + ')';
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'destination-out';
    // Witch's House MV style soft lantern aura around player
    var ambR = 135 * flicker;
    var amb = ctx.createRadialGradient(px, py, 20, px, py, ambR);
    amb.addColorStop(0, 'rgba(0,0,0,0.96)');
    amb.addColorStop(0.65, 'rgba(0,0,0,0.55)');
    amb.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = amb;
    ctx.beginPath(); ctx.arc(px, py, ambR, 0, Math.PI * 2); ctx.fill();

    // Directional flashlight cone
    if ($gameSwitches.value(LIGHT_SW)) {
      var range = 330 * flicker, half = 0.46;
      var cone = ctx.createRadialGradient(px, py, 14, px, py, range);
      cone.addColorStop(0, 'rgba(0,0,0,1)');
      cone.addColorStop(0.7, 'rgba(0,0,0,0.85)');
      cone.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.arc(px, py, range, this._angle - half, this._angle + half);
      ctx.closePath();
      ctx.fill();
    }

    // Subtle warm candlelight tint & floating dust motes
    ctx.globalCompositeOperation = 'source-over';
    var warm = ctx.createRadialGradient(px, py, 10, px, py, 160);
    warm.addColorStop(0, 'rgba(255, 195, 125, 0.11)');
    warm.addColorStop(1, 'rgba(255, 170, 90, 0)');
    ctx.fillStyle = warm;
    ctx.beginPath(); ctx.arc(px, py, 160, 0, Math.PI * 2); ctx.fill();

    for (var i = 0; i < this._motes.length; i++) {
      var m = this._motes[i];
      m.x = (m.x + m.vx + w) % w;
      m.y = (m.y + m.vy + h) % h;
      ctx.fillStyle = 'rgba(225, 220, 205, ' + m.a + ')';
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    this.bitmap._setDirty();
  };

  var _Spriteset_Map_createPictures = Spriteset_Map.prototype.createPictures;
  Spriteset_Map.prototype.createPictures = function() {
    this._kirimiLight = new Sprite_KirimiLight();
    this.addChild(this._kirimiLight);
    _Spriteset_Map_createPictures.call(this);
  };

  var _Scene_Map_createDisplayObjects = Scene_Map.prototype.createDisplayObjects;
  Scene_Map.prototype.createDisplayObjects = function() {
    _Scene_Map_createDisplayObjects.call(this);
    var b = new Sprite(new Bitmap(84, 34));
    b.x = Graphics.width - 96; b.y = Graphics.height - 46;
    b.bitmap.fillRect(0, 0, 84, 34, 'rgba(18,12,14,0.86)');
    b.bitmap.fontSize = 14; b.bitmap.textColor = '#f0dec0';
    b.bitmap.drawText('手電筒(F)', 0, 0, 84, 34, 'center');
    this._btnLight = b;
    this.addChild(b);
  };

  var _Scene_Map_update = Scene_Map.prototype.update;
  Scene_Map.prototype.update = function() {
    _Scene_Map_update.call(this);
    if (this._btnLight) this._btnLight.visible = !$gameMessage.isBusy();
    if (!$gameMessage.isBusy() && (Input.isTriggered('kirimi_light') || this._hitBtn(this._btnLight))) {
      $gameSwitches.setValue(LIGHT_SW, !$gameSwitches.value(LIGHT_SW));
      SoundManager.playCursor();
    }
  };

  Scene_Map.prototype._hitBtn = function(sp) {
    if (!sp || !TouchInput.isTriggered()) return false;
    var x = TouchInput.x, y = TouchInput.y;
    return x >= sp.x && x <= sp.x + sp.width && y >= sp.y && y <= sp.y + sp.height;
  };
})();
