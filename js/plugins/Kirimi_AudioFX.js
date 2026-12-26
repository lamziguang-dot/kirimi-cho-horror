/*:
 * @plugindesc [霧見町怪談] 日式恐怖動態音效引擎（材質腳步聲＋門/翻紙/手電筒/快門/神樂鈴＋SAN心跳＋追逐壓迫）
 * @author Kirimi-cho Dev
 *
 * @help
 * 自動根據地面材質播放隨機音調 (90~110) 腳步聲：
 * - Region 1 水窪：交由 Kirimi_Atmosphere 播放踩水聲
 * - 神社/醫院/無盡樓梯：kirimi_se_step_stone
 * - 校舍/教務室/圖書館/書店：kirimi_se_step_wood
 * 並自動為換圖(木拉門)、獲得線索(翻紙)、手電筒(開關)、閃光燈(快門)、御守(神樂鈴)補齊音效！
 */
(function() {
  var STONE_MAPS = [3, 4, 7];

  function playSE(name, vol, minPitch, maxPitch) {
    if (!name) return;
    var p = minPitch + Math.floor(Math.random() * ((maxPitch || minPitch) - minPitch + 1));
    AudioManager.playSe({ name: name, volume: vol || 75, pitch: p || 100, pan: 0 });
  }

  // 1. Surface-aware randomized-pitch footsteps
  var _Game_Player_increaseSteps = Game_Player.prototype.increaseSteps;
  Game_Player.prototype.increaseSteps = function() {
    _Game_Player_increaseSteps.call(this);
    var r = $gameMap.regionId(this.x, this.y);
    if (r === 1) return; // Puddle splash handled by Kirimi_Atmosphere
    var isStone = STONE_MAPS.indexOf($gameMap.mapId()) >= 0;
    playSE(isStone ? 'kirimi_se_step_stone' : 'kirimi_se_step_wood', 42, 90, 110);
  };

  // 2. Door slide SE on cross-map transfers
  var _Game_Player_reserveTransfer = Game_Player.prototype.reserveTransfer;
  Game_Player.prototype.reserveTransfer = function(mapId, x, y, d, fadeType) {
    if ($gameMap && $gameMap.mapId() > 0 && mapId !== $gameMap.mapId()) {
      playSE('kirimi_se_door', 70, 95, 105);
    }
    _Game_Player_reserveTransfer.call(this, mapId, x, y, d, fadeType);
  };

  // 3. Paper rustle SE when obtaining any key clue item (itypeId === 2)
  var _Game_Party_gainItem = Game_Party.prototype.gainItem;
  Game_Party.prototype.gainItem = function(item, amount, includeEquip) {
    _Game_Party_gainItem.call(this, item, amount, includeEquip);
    if (item && amount > 0 && item.itypeId === 2 && $gameMap && $gameMap.mapId() > 0) {
      playSE('kirimi_se_paper', 80, 96, 104);
    }
  };

  // 4. Flashlight toggle, Camera flash shutter, Talisman kagura bell
  var _GI_pluginCommand = Game_Interpreter.prototype.pluginCommand;
  Game_Interpreter.prototype.pluginCommand = function(command, args) {
    _GI_pluginCommand.call(this, command, args);
    if (command === 'KirimiFlash') {
      playSE('kirimi_se_shutter', 90, 98, 102);
    } else if (command === 'KirimiSAN' && Number(args[0] || 0) > 0) {
      playSE('kirimi_se_bell', 75, 96, 104);
    } else if (command === 'KirimiLight') {
      playSE('kirimi_se_flashlight', 75, 96, 104);
    }
  };

  // Also play flashlight click on manual F key press
  var _Scene_Map_update = Scene_Map.prototype.update;
  Scene_Map.prototype.update = function() {
    if (!$gameMessage.isBusy() && Input.isTriggered('kirimi_light')) {
      playSE('kirimi_se_flashlight', 75, 95, 105);
    }
    _Scene_Map_update.call(this);
  };
})();
