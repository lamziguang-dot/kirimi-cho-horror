/*:
 * @plugindesc [霧見町怪談] 四層渲染＋0.5x離屏冷藍黑動態光影＋雙層視差濃霧＋暴雨閃電＋水窪漣漪/濕腳印物件池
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
 * 事件備註支援：
 *   <Light: radius, #rrggbb, flicker>   定點光源 (flicker: 0無 / 1微閃 / 2日光燈閃爍)
 *   <Overhead>                          將事件渲染於角色上方的前景遮擋層
 * 插件指令：
 *   KirimiLight on / off
 *   KirimiTime 0 / 1 / 2
 */
(function() {
  var params = PluginManager.parameters('Kirimi_Atmosphere');
  var TIME_VAR = Number(params['TimeVarId'] || 2);
  var LIGHT_SW = Number(params['LightSwitchId'] || 1);

  Input.keyMapper[70] = 'kirimi_light'; // F key

  // 1. Crisp Nearest-Neighbor pixel rendering globally
  if (typeof PIXI !== 'undefined' && PIXI.settings) {
    PIXI.settings.SCALE_MODE = PIXI.SCALE_MODES.NEAREST;
  }
  var _Bitmap_initialize = Bitmap.prototype.initialize;
  Bitmap.prototype.initialize = function(width, height) {
    _Bitmap_initialize.call(this, width, height);
    if (this._context) this._context.imageSmoothingEnabled = false;
  };
  var _Graphics_createCanvas = Graphics._createCanvas;
  Graphics._createCanvas = function() {
    _Graphics_createCanvas.call(this);
    if (this._canvas) {
      this._canvas.style.imageRendering = 'pixelated';
    }
  };

  // Helper: detect mobile/eco quality mode
  function isEcoMode() {
    return ConfigManager && ConfigManager.kirimiEcoMode;
  }

  // 2. New game defaults & Plugin commands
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

  // 3. Layer 2 Enhancement: Elliptical Contact Shadow under every character + <Overhead> Layer 3 support
  var _Sprite_Character_initMembers = Sprite_Character.prototype.initMembers;
  Sprite_Character.prototype.initMembers = function() {
    _Sprite_Character_initMembers.call(this);
    this._contactShadow = null;
  };

  var _Sprite_Character_setCharacter = Sprite_Character.prototype.setCharacter;
  Sprite_Character.prototype.setCharacter = function(character) {
    _Sprite_Character_setCharacter.call(this, character);
    if (character && !this._contactShadow && (character instanceof Game_Player || character instanceof Game_Follower || (character instanceof Game_Event && character.characterName()))) {
      var sh = new Sprite(new Bitmap(36, 14));
      var ctx = sh.bitmap._context;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.beginPath(); ctx.ellipse(18, 7, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
      sh.bitmap._setDirty();
      sh.anchor.x = 0.5; sh.anchor.y = 0.5; sh.y = -2;
      this.addChildAt(sh, 0);
      this._contactShadow = sh;
    }
  };

  var _Sprite_Character_updatePosition = Sprite_Character.prototype.updatePosition;
  Sprite_Character.prototype.updatePosition = function() {
    _Sprite_Character_updatePosition.call(this);
    var isOverhead = (this._character instanceof Game_Event && this._character.event() && this._character.event().note.indexOf('<Overhead>') >= 0);
    var isNoShadow = (this._character instanceof Game_Event && this._character.event() && this._character.event().note.indexOf('<NoShadow>') >= 0);
    if (this._contactShadow) {
      this._contactShadow.visible = !!(this._character && this._character.characterName() && !this._character.isTransparent() && !isOverhead && !isNoShadow);
    }
    if (isOverhead) {
      this.z = 6; // Above characters (Layer 3 Foreground Occlusion)
    }
  };

  // 4. Procedural Splash Sound (Web Audio, zero external SE dependency!)
  function playPuddleSplash() {
    var ctx = WebAudio._context;
    if (!ctx || ctx.state !== 'running') return;
    try {
      var dur = 0.11, len = Math.floor(ctx.sampleRate * dur);
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = ctx.createBufferSource(); src.buffer = buf;
      var flt = ctx.createBiquadFilter(); flt.type = 'bandpass';
      flt.frequency.value = 650 + Math.random() * 480; // randomized pitch!
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.14, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      src.connect(flt).connect(g).connect(ctx.destination);
      src.start();
    } catch (e) {}
  }

  function playThunderRumble() {
    var ctx = WebAudio._context;
    if (!ctx || ctx.state !== 'running') return;
    try {
      var dur = 1.4, len = Math.floor(ctx.sampleRate * dur);
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.4);
      var src = ctx.createBufferSource(); src.buffer = buf;
      var flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 180;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.24, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      src.connect(flt).connect(g).connect(ctx.destination);
      src.start();
    } catch (e) {}
  }

  // 5. Layer 4: 0.5x Offscreen Dynamic Lighting + Dual-Layer Fog + Pooled Particles & Footprints
  function Sprite_KirimiAtmosphere() { this.initialize.apply(this, arguments); }
  Sprite_KirimiAtmosphere.prototype = Object.create(PIXI.Container.prototype);
  Sprite_KirimiAtmosphere.prototype.constructor = Sprite_KirimiAtmosphere;

  Sprite_KirimiAtmosphere.prototype.initialize = function() {
    PIXI.Container.call(this);
    var w = Graphics.width, h = Graphics.height;
    this._hw = Math.ceil(w * 0.5); this._hh = Math.ceil(h * 0.5);
    this._angle = Math.PI / 2;

    // 0.5x offscreen lightmap scaled 2x via hardware GPU
    this._lightSprite = new Sprite(new Bitmap(this._hw, this._hh));
    this._lightSprite.scale.x = 2; this._lightSprite.scale.y = 2;
    this.addChild(this._lightSprite);

    // Dual-layer parallax drifting fog (pre-baked lightweight tile)
    this._fogTex = this._makeFogBitmap(256, 256);
    this._fog1 = new TilingSprite(this._fogTex);
    this._fog1.move(0, 0, w, h); this._fog1.opacity = 38;
    this._fog2 = new TilingSprite(this._fogTex);
    this._fog2.move(0, 0, w, h); this._fog2.opacity = 24;
    this.addChild(this._fog1);
    this.addChild(this._fog2);

    // Pooled micro-FX canvas (0.5x scale for mobile performance!)
    this._fxSprite = new Sprite(new Bitmap(this._hw, this._hh));
    this._fxSprite.scale.x = 2; this._fxSprite.scale.y = 2;
    this.addChild(this._fxSprite);

    // Object pools with strict caps
    this._motes = [];
    var moteCap = isEcoMode() ? 10 : 22;
    for (var i = 0; i < moteCap; i++) {
      this._motes.push({
        x: Math.random() * this._hw, y: Math.random() * this._hh,
        vx: -0.14 - Math.random() * 0.18, vy: 0.06 + Math.random() * 0.14,
        r: 0.8 + Math.random() * 1.1, a: 0.16 + Math.random() * 0.25
      });
    }
    this._ripples = [];    // pool max 12
    this._footprints = []; // pool max 16
    this._lastTileX = -1; this._lastTileY = -1; this._wetSteps = 0;
    this._lightningCd = 240 + Math.floor(Math.random() * 360);
    this._pointLights = this._scanPointLights();
    this._exitEvents = this._scanExitEvents();
  };

  Sprite_KirimiAtmosphere.prototype._scanExitEvents = function() {
    var list = [];
    if (!$gameMap || !$gameMap.events) return list;
    $gameMap.events().forEach(function(ev) {
      if (!ev || !ev.event()) return;
      var hasTransfer = ev.event().pages.some(function(pg) {
        return pg.list && pg.list.some(function(c) { return c.code === 201; });
      });
      if (hasTransfer) list.push(ev);
    });
    return list;
  };

  Sprite_KirimiAtmosphere.prototype._makeFogBitmap = function(w, h) {
    var bmp = new Bitmap(w, h);
    var ctx = bmp._context;
    for (var i = 0; i < 12; i++) {
      var x = Math.random() * w, y = Math.random() * h, r = 44 + Math.random() * 64;
      for (var ox = -1; ox <= 1; ox++) {
        for (var oy = -1; oy <= 1; oy++) {
          var cx = x + ox * w, cy = y + oy * h;
          var grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
          grad.addColorStop(0, 'rgba(180, 196, 220, 0.20)');
          grad.addColorStop(1, 'rgba(180, 196, 220, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    bmp._setDirty();
    return bmp;
  };

  Sprite_KirimiAtmosphere.prototype._scanPointLights = function() {
    var list = [];
    if (!$gameMap || !$gameMap.events) return list;
    $gameMap.events().forEach(function(ev) {
      if (!ev || !ev.event()) return;
      var m = ev.event().note.match(/<Light:\s*(\d+)\s*,\s*([^,>]+)(?:\s*,\s*(\d+))?>/i);
      if (m) {
        list.push({ ev: ev, radius: Number(m[1]), color: m[2].trim(), flicker: Number(m[3] || 0) });
      }
    });
    return list;
  };

  Sprite_KirimiAtmosphere.prototype._targetAngle = function() {
    switch ($gamePlayer.direction()) {
      case 2: return Math.PI / 2;
      case 4: return Math.PI;
      case 6: return 0;
      case 8: return -Math.PI / 2;
      default: return Math.PI / 2;
    }
  };

  Sprite_KirimiAtmosphere.prototype._checkPuddleSteps = function() {
    var px = $gamePlayer.x, py = $gamePlayer.y;
    if (px === this._lastTileX && py === this._lastTileY) return;
    this._lastTileX = px; this._lastTileY = py;
    var r = $gameMap.regionId(px, py);
    if (r === 1) {
      this._wetSteps = 5;
      playPuddleSplash();
      if (this._ripples.length < 12) {
        this._ripples.push({ mx: px + 0.5, my: py + 0.7, r: 2, life: 1.0 });
      }
    } else if (this._wetSteps > 0) {
      this._wetSteps--;
      if (this._footprints.length < 16) {
        this._footprints.push({ mx: px + 0.5, my: py + 0.85, life: 1.0 });
      }
    }
  };

  Sprite_KirimiAtmosphere.prototype._updateStormLightning = function() {
    var bgs = $dataMap && $dataMap.bgs ? $dataMap.bgs.name : '';
    if (bgs !== 'Storm1' && bgs !== 'Storm2') return;
    this._lightningCd--;
    if (this._lightningCd <= 0) {
      this._lightningCd = 360 + Math.floor(Math.random() * 480);
      // Double flash + delayed thunder
      $gameScreen.startFlash([220, 232, 255, 165], 8);
      setTimeout(function() {
        if ($gameScreen) $gameScreen.startFlash([235, 244, 255, 195], 12);
      }, 150);
      setTimeout(playThunderRumble, 650 + Math.random() * 450);
    }
  };

  Sprite_KirimiAtmosphere.prototype.update = function() {
    if (this._disposed || !this._lightSprite || !this._lightSprite.bitmap || !this._fxSprite || !this._fxSprite.bitmap) return;
    var eco = isEcoMode();
    var target = this._targetAngle();
    var diff = target - this._angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this._angle += diff * 0.24;

    // Dual-layer parallax fog drift
    this._fog1.origin.x += eco ? 0.18 : 0.32;
    this._fog1.origin.y += 0.08;
    this._fog2.visible = !eco;
    if (!eco) { this._fog2.origin.x -= 0.16; this._fog2.origin.y += 0.12; }

    this._checkPuddleSteps();
    this._updateStormLightning();

    // Update 0.5x lightmap every frame (or every 2nd frame in eco mode)
    if (!eco || Graphics.frameCount % 2 === 0) this._renderLightmap();
    this._renderMicroFx();
  };

  Sprite_KirimiAtmosphere.prototype._renderLightmap = function() {
    var ctx = this._lightSprite.bitmap._context;
    var w = this._hw, h = this._hh;
    var time = $gameVariables.value(TIME_VAR);
    var alpha = time === 2 ? 0.87 : (time === 1 ? 0.54 : 0.22);
    var px = $gamePlayer.screenX() * 0.5, py = ($gamePlayer.screenY() - 22) * 0.5;
    var flick = 1 + Math.sin(Graphics.frameCount * 0.15) * 0.02 + (Math.random() < 0.03 ? -0.05 : 0);

    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);
    // Cold blue-black gothic darkness (#101626)
    ctx.fillStyle = 'rgba(16, 22, 38, ' + alpha + ')';
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'destination-out';
    // Soft ambient halo around player
    var ambR = 76 * flick;
    var amb = ctx.createRadialGradient(px, py, 10, px, py, ambR);
    amb.addColorStop(0, 'rgba(0,0,0,0.96)');
    amb.addColorStop(0.65, 'rgba(0,0,0,0.55)');
    amb.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = amb;
    ctx.beginPath(); ctx.arc(px, py, ambR, 0, Math.PI * 2); ctx.fill();

    // Soft-edge warm directional flashlight cone
    if ($gameSwitches.value(LIGHT_SW)) {
      var range = 205 * flick, half = 0.45;
      var cone = ctx.createRadialGradient(px, py, 8, px, py, range);
      cone.addColorStop(0, 'rgba(0,0,0,1)');
      cone.addColorStop(0.72, 'rgba(0,0,0,0.82)');
      cone.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.arc(px, py, range, this._angle - half, this._angle + half);
      ctx.closePath();
      ctx.fill();
    }

    // Event-note Point Lights (<Light: radius, color, flicker>)
    for (var i = 0; i < this._pointLights.length; i++) {
      var pl = this._pointLights[i];
      var lx = pl.ev.screenX() * 0.5, ly = (pl.ev.screenY() - 20) * 0.5;
      var pf = 1;
      if (pl.flicker === 1) pf = 0.92 + Math.sin(Graphics.frameCount * 0.18 + i) * 0.08;
      else if (pl.flicker === 2) pf = (Math.random() < 0.08) ? 0.35 : 1.0;
      var r = pl.radius * 0.5 * pf;
      var pg = ctx.createRadialGradient(lx, ly, 4, lx, ly, r);
      pg.addColorStop(0, 'rgba(0,0,0,0.92)');
      pg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.arc(lx, ly, r, 0, Math.PI * 2); ctx.fill();
    }

    // Warm candlelight tint on player cone
    ctx.globalCompositeOperation = 'source-over';
    var warm = ctx.createRadialGradient(px, py, 6, px, py, 95);
    warm.addColorStop(0, 'rgba(255, 200, 130, 0.10)');
    warm.addColorStop(1, 'rgba(255, 175, 95, 0)');
    ctx.fillStyle = warm;
    ctx.beginPath(); ctx.arc(px, py, 95, 0, Math.PI * 2); ctx.fill();

    ctx.restore();
    this._lightSprite.bitmap._setDirty();
  };

  Sprite_KirimiAtmosphere.prototype._renderMicroFx = function() {
    var ctx = this._fxSprite.bitmap._context;
    var w = this._hw, h = this._hh;
    ctx.clearRect(0, 0, w, h);

    // Moonlight dust motes
    for (var i = 0; i < this._motes.length; i++) {
      var m = this._motes[i];
      m.x = (m.x + m.vx + w) % w;
      m.y = (m.y + m.vy + h) % h;
      ctx.fillStyle = 'rgba(220, 230, 245, ' + m.a + ')';
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
    }

    // Puddle ripples (in map coordinates projected to 0.5x screen!)
    var tw = $gameMap.tileWidth(), th = $gameMap.tileHeight();
    var ox = $gameMap.displayX() * tw, oy = $gameMap.displayY() * th;
    for (var j = this._ripples.length - 1; j >= 0; j--) {
      var rp = this._ripples[j];
      rp.r += 0.45; rp.life -= 0.025;
      if (rp.life <= 0) { this._ripples.splice(j, 1); continue; }
      var sx = (rp.mx * tw - ox) * 0.5, sy = (rp.my * th - oy) * 0.5;
      ctx.strokeStyle = 'rgba(180, 210, 240, ' + (rp.life * 0.55) + ')';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(sx, sy, rp.r, rp.r * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
    }

    // Fading wet footprints
    for (var k = this._footprints.length - 1; k >= 0; k--) {
      var fp = this._footprints[k];
      fp.life -= 0.006;
      if (fp.life <= 0) { this._footprints.splice(k, 1); continue; }
      var fx = (fp.mx * tw - ox) * 0.5, fy = (fp.my * th - oy) * 0.5;
      ctx.fillStyle = 'rgba(120, 155, 195, ' + (fp.life * 0.42) + ')';
      ctx.beginPath(); ctx.ellipse(fx - 2, fy, 1.8, 2.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(fx + 2, fy + 1, 1.8, 2.6, 0, 0, Math.PI * 2); ctx.fill();
    }
    // Subtle atmospheric floor glow on map exits/stairs so doorways are always readable in the dark
    var exitPulse = 0.25 + Math.sin(Graphics.frameCount * 0.06) * 0.14;
    for (var eIdx = 0; eIdx < this._exitEvents.length; eIdx++) {
      var exEv = this._exitEvents[eIdx];
      var ex = exEv.screenX() * 0.5, ey = (exEv.screenY() - 10) * 0.5;
      var eg = ctx.createRadialGradient(ex, ey, 2, ex, ey, 16);
      eg.addColorStop(0, 'rgba(215, 225, 245, ' + exitPulse + ')');
      eg.addColorStop(1, 'rgba(215, 225, 245, 0)');
      ctx.fillStyle = eg;
      ctx.beginPath(); ctx.arc(ex, ey, 16, 0, Math.PI * 2); ctx.fill();
    }

    this._fxSprite.bitmap._setDirty();
  };

  Sprite_KirimiAtmosphere.prototype.dispose = function() {
    this._disposed = true;
    this.visible = false;
    this.removeChildren();
    var bmps = [
      this._lightSprite ? this._lightSprite.bitmap : null,
      this._fxSprite ? this._fxSprite.bitmap : null,
      this._fogTex
    ];
    if (this._lightSprite) this._lightSprite.bitmap = null;
    if (this._fxSprite) this._fxSprite.bitmap = null;
    if (this._fog1) this._fog1.bitmap = null;
    if (this._fog2) this._fog2.bitmap = null;
    bmps.forEach(function(b) {
      try {
        if (b && b._baseTexture) b._baseTexture.destroy();
      } catch (e) {}
    });
  };

  // Mount Layer 4 inside Spriteset_Map strictly BELOW Show Picture CGs & Dialogue Windows!
  var _Spriteset_Map_createPictures = Spriteset_Map.prototype.createPictures;
  Spriteset_Map.prototype.createPictures = function() {
    this._kirimiAtmos = new Sprite_KirimiAtmosphere();
    this.addChild(this._kirimiAtmos);
    _Spriteset_Map_createPictures.call(this);
  };

  // Clean up GPU textures on Scene_Map terminate to prevent mobile memory overflow!
  var _Scene_Map_terminate = Scene_Map.prototype.terminate;
  Scene_Map.prototype.terminate = function() {
    if (this._spriteset && this._spriteset._kirimiAtmos) {
      this._spriteset._kirimiAtmos.dispose();
    }
    _Scene_Map_terminate.call(this);
  };

  // Keyboard F toggle
  var _Scene_Map_update = Scene_Map.prototype.update;
  Scene_Map.prototype.update = function() {
    _Scene_Map_update.call(this);
    if (!$gameMessage.isBusy() && Input.isTriggered('kirimi_light')) {
      $gameSwitches.setValue(LIGHT_SW, !$gameSwitches.value(LIGHT_SW));
      SoundManager.playCursor();
    }
  };

  // Shared helper for touch buttons across Kirimi plugins
  Scene_Map.prototype._hitBtn = function(sp) {
    if (!sp || !sp.visible || !TouchInput.isTriggered()) return false;
    var x = TouchInput.x, y = TouchInput.y;
    return x >= sp.x && x <= sp.x + sp.width && y >= sp.y && y <= sp.y + sp.height;
  };
})();
