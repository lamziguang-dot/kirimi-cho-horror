/*:
 * @plugindesc [霧見町怪談] 手機/電腦存檔讀檔觸控按鈕＋換圖自動存檔＋左上角任務目標追蹤
 * @author Kirimi-cho Dev
 *
 * @help
 * 功能：
 * 1. 右上角「存檔」「讀檔」觸控按鈕（電腦與手機皆可直接點擊，存於本機/瀏覽器 localStorage）。
 * 2. 每次切換地圖自動靜默存檔至 1 號欄位（Auto-Save），手機切背景也不怕進度遺失。
 * 3. 左上角顯示目前主線目標，透過插件指令更新：
 *    KirimiGoal 調查舊校舍美術準備室的暗紅棉線
 *    KirimiAutoSave
 */
(function() {
  var _DataManager_setupNewGame = DataManager.setupNewGame;
  DataManager.setupNewGame = function() {
    _DataManager_setupNewGame.call(this);
    $gameSystem._kirimiGoal = '調查舊校舍走廊與美術準備室';
  };

  function doAutoSave() {
    if (!$gameSystem.isSaveEnabled()) return;
    $gameSystem.onBeforeSave();
    if (DataManager.saveGame(1)) {
      StorageManager.cleanBackup(1);
    }
  }

  var _GI_pluginCommand = Game_Interpreter.prototype.pluginCommand;
  Game_Interpreter.prototype.pluginCommand = function(command, args) {
    _GI_pluginCommand.call(this, command, args);
    if (command === 'KirimiGoal') {
      $gameSystem._kirimiGoal = args.join(' ');
    } else if (command === 'KirimiAutoSave') {
      doAutoSave();
    }
  };

  // Auto-save whenever transferring to a new map
  var _Scene_Map_onMapLoaded = Scene_Map.prototype.onMapLoaded;
  Scene_Map.prototype.onMapLoaded = function() {
    _Scene_Map_onMapLoaded.call(this);
    if ($gamePlayer._transferring || this._transfer) {
      setTimeout(doAutoSave, 200);
    }
  };

  function makeBtn(label, x, y, w) {
    var b = new Sprite(new Bitmap(w, 34));
    b.x = x; b.y = y;
    b.bitmap.fillRect(0, 0, w, 34, 'rgba(20,24,32,0.88)');
    b.bitmap.fontSize = 14; b.bitmap.textColor = '#e6dec8';
    b.bitmap.drawText(label, 0, 0, w, 34, 'center');
    return b;
  }

  var _Scene_Map_createDisplayObjects = Scene_Map.prototype.createDisplayObjects;
  Scene_Map.prototype.createDisplayObjects = function() {
    _Scene_Map_createDisplayObjects.call(this);
    this._goalHud = new Sprite(new Bitmap(320, 28));
    this._goalHud.x = 12; this._goalHud.y = 78;
    this.addChild(this._goalHud);
    this._lastGoal = '';

    this._btnSave = makeBtn('存檔', Graphics.width - 172, 12, 58);
    this._btnLoad = makeBtn('讀檔', Graphics.width - 238, 12, 58);
    this.addChild(this._btnSave);
    this.addChild(this._btnLoad);
  };

  var _Scene_Map_update = Scene_Map.prototype.update;
  Scene_Map.prototype.update = function() {
    _Scene_Map_update.call(this);
    var busy = $gameMessage.isBusy();
    if (this._btnSave) this._btnSave.visible = !busy;
    if (this._btnLoad) this._btnLoad.visible = !busy;

    var g = ($gameSystem && $gameSystem._kirimiGoal) ? $gameSystem._kirimiGoal : '';
    if (g !== this._lastGoal && this._goalHud) {
      this._lastGoal = g;
      var bmp = this._goalHud.bitmap;
      bmp.clear();
      if (g) {
        bmp.fillRect(0, 0, 320, 28, 'rgba(10,12,16,0.75)');
        bmp.fontSize = 13; bmp.textColor = '#f0cf8e';
        bmp.drawText('目標：' + g, 8, 0, 304, 28, 'left');
      }
    }

    if (!busy && this._hitBtn && this._hitBtn(this._btnSave)) {
      SoundManager.playOk();
      SceneManager.push(Scene_Save);
    }
    if (!busy && this._hitBtn && this._hitBtn(this._btnLoad)) {
      SoundManager.playOk();
      SceneManager.push(Scene_Load);
    }
  };

  // Safe guard: prevent "Cannot read properties of undefined (reading 'pages')" when loading older saves after map updates
  var _Game_Event_findProperPageIndex = Game_Event.prototype.findProperPageIndex;
  Game_Event.prototype.findProperPageIndex = function() {
    if (!this.event() || !this.event().pages) return -1;
    return _Game_Event_findProperPageIndex.call(this);
  };
  var _Game_Event_refresh = Game_Event.prototype.refresh;
  Game_Event.prototype.refresh = function() {
    if (!this.event() || !this.event().pages) {
      this._pageIndex = -1;
      this.clearPageSettings();
      return;
    }
    _Game_Event_refresh.call(this);
  };

  // Place countdown timer cleanly at top-center so it never overlaps top-right ClueBoard button
  Sprite_Timer.prototype.updatePosition = function() {
    this.x = Math.floor((Graphics.width - this.bitmap.width) / 2);
    this.y = 14;
  };

  // Pause countdown timer automatically during event dialogues/flashbacks so reading never drains boss timer!
  var _Game_Timer_update = Game_Timer.prototype.update;
  Game_Timer.prototype.update = function(sceneActive) {
    if ($gameMap && $gameMap.isEventRunning()) return;
    _Game_Timer_update.call(this, sceneActive);
  };

  // QA Helper: optional ?testmap=11&x=13&y=13 URL param for direct map inspection
  var _Scene_Boot_start = Scene_Boot.prototype.start;
  Scene_Boot.prototype.start = function() {
    _Scene_Boot_start.call(this);
    try {
      var m = /[?&]testmap=(\d+)/.exec(window.location.search);
      if (m) {
        var mapId = parseInt(m[1], 10);
        var xm = /[?&]x=(\d+)/.exec(window.location.search);
        var ym = /[?&]y=(\d+)/.exec(window.location.search);
        DataManager.setupNewGame();
        $gamePlayer.reserveTransfer(mapId, xm ? parseInt(xm[1], 10) : 13, ym ? parseInt(ym[1], 10) : 13, 8, 0);
        SceneManager.goto(Scene_Map);
      }
    } catch (e) {}
  };
})();
