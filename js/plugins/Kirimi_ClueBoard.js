/*:
 * @plugindesc [霧見町怪談] 線索板兩兩組合推理系統（鍵盤 Tab 或點右上角「線索板」）
 * @author Kirimi-cho Dev
 *
 * @help
 * 收集重要物品（線索 ID 4~11）後，按 Tab 或點右上角「線索板」按鈕開啟。
 * 連續點選 2 個線索即可進行【推理組合】，自動獲得新真相線索！
 * 插件指令：KirimiClues
 */
(function() {
  Input.keyMapper[9] = 'kirimi_clues'; // Tab key

  var COMBOS = [
    { a: 6, b: 7, result: 10, msg: '推理成功！獲得【推理】縫影之儀真相！' },
    { a: 4, b: 8, result: 11, msg: '推理成功！獲得【推理】真兇的古紙線索！' }
  ];

  var _GI_pluginCommand = Game_Interpreter.prototype.pluginCommand;
  Game_Interpreter.prototype.pluginCommand = function(command, args) {
    _GI_pluginCommand.call(this, command, args);
    if (command === 'KirimiClues') SceneManager.push(Scene_ClueBoard);
  };

  function Window_ClueList() { this.initialize.apply(this, arguments); }
  Window_ClueList.prototype = Object.create(Window_Selectable.prototype);
  Window_ClueList.prototype.constructor = Window_ClueList;

  Window_ClueList.prototype.initialize = function(x, y, w, h) {
    Window_Selectable.prototype.initialize.call(this, x, y, w, h);
    this._pickedId = null;
    this.refresh();
    this.activate();
    this.select(0);
  };

  Window_ClueList.prototype.maxCols = function() { return 2; };
  Window_ClueList.prototype.maxItems = function() { return this._data ? this._data.length : 0; };
  Window_ClueList.prototype.item = function() { return this._data[this.index()]; };

  Window_ClueList.prototype.refresh = function() {
    this._data = $gameParty.items().filter(function(it) { return it && it.itypeId === 2; });
    this.createContents();
    this.drawAllItems();
  };

  Window_ClueList.prototype.drawItem = function(index) {
    var item = this._data[index];
    if (!item) return;
    var rect = this.itemRectForText(index);
    var prefix = (this._pickedId === item.id) ? '★ ' : '• ';
    this.changeTextColor(this._pickedId === item.id ? '#ff9482' : '#f0e8d8');
    this.drawText(prefix + item.name, rect.x, rect.y, rect.width);
  };

  function Scene_ClueBoard() { this.initialize.apply(this, arguments); }
  Scene_ClueBoard.prototype = Object.create(Scene_MenuBase.prototype);
  Scene_ClueBoard.prototype.constructor = Scene_ClueBoard;

  Scene_ClueBoard.prototype.create = function() {
    Scene_MenuBase.prototype.create.call(this);
    this._help = new Window_Help(2);
    this._help.setText('【線索板】選取 2 個線索進行推理組合（按 Esc / 雙指點螢幕返回）');
    this.addWindow(this._help);

    var y = this._help.height;
    this._list = new Window_ClueList(0, y, Graphics.width, Graphics.height - y);
    this._list.setHandler('ok', this.onPick.bind(this));
    this._list.setHandler('cancel', this.popScene.bind(this));
    this.addWindow(this._list);
  };

  Scene_ClueBoard.prototype.update = function() {
    Scene_MenuBase.prototype.update.call(this);
    var it = this._list.item();
    if (it && !this._statusLocked) {
      this._help.setText(it.name + '：' + it.description);
    }
  };

  Scene_ClueBoard.prototype.onPick = function() {
    var it = this._list.item();
    if (!it) { this._list.activate(); return; }
    this._statusLocked = false;
    if (!this._list._pickedId) {
      this._list._pickedId = it.id;
      this._list.refresh();
      this._list.activate();
      return;
    }
    var a = this._list._pickedId, b = it.id;
    this._list._pickedId = null;
    if (a !== b) {
      var hit = COMBOS.filter(function(c) { return (c.a === a && c.b === b) || (c.a === b && c.b === a); })[0];
      if (hit) {
        $gameParty.gainItem($dataItems[hit.result], 1);
        SoundManager.playRecovery();
        this._help.setText(hit.msg);
        this._statusLocked = true;
      } else {
        SoundManager.playBuzzer();
        this._help.setText('這兩個線索目前無法拼湊出新的關聯。');
        this._statusLocked = true;
      }
    }
    this._list.refresh();
    this._list.activate();
  };

  var _Scene_Map_createDisplayObjects = Scene_Map.prototype.createDisplayObjects;
  Scene_Map.prototype.createDisplayObjects = function() {
    _Scene_Map_createDisplayObjects.call(this);
    var b = new Sprite(new Bitmap(94, 34));
    b.x = Graphics.width - 106; b.y = 12;
    b.bitmap.fillRect(0, 0, 94, 34, 'rgba(38,20,22,0.86)');
    b.bitmap.fontSize = 14; b.bitmap.textColor = '#f2dec0';
    b.bitmap.drawText('線索板(Tab)', 0, 0, 94, 34, 'center');
    this._btnClues = b;
    this.addChild(b);
  };

  var _Scene_Map_update = Scene_Map.prototype.update;
  Scene_Map.prototype.update = function() {
    _Scene_Map_update.call(this);
    if (Input.isTriggered('kirimi_clues') || (this._hitBtn && this._hitBtn(this._btnClues))) {
      SoundManager.playOk();
      SceneManager.push(Scene_ClueBoard);
    }
  };
})();
