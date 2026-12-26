/*:
 * @plugindesc [霧見町怪談] 隊伍交談系統（鍵盤 T 或右上「交談」按鈕，隨地圖與章節變數動態對話）
 * @author Kirimi-cho Dev
 *
 * @help
 * 隨時按 T（手機點右上「交談」）聽取夥伴或悠真對當前地點與主線進度的看法，
 * 兼具角色陪伴感與防卡關提示。
 */
(function() {
  Input.keyMapper[84] = 'kirimi_talk'; // T key

  function getPartyTalkLines() {
    var mapId = $gameMap.mapId();
    var chap = $gameVariables.value(6);
    var hasShiori = $gameParty.members().some(function(a) { return a.actorId() === 2; });
    var hasKenta  = $gameParty.members().some(function(a) { return a.actorId() === 3; });
    var hasReina  = $gameParty.members().some(function(a) { return a.actorId() === 4; });

    if (chap === 0 && mapId === 1) {
      return [
        { face: 'Kirimi_Faces', idx: 0, text: '悠真：「趁天還沒完全黑，先跟走廊上的佐藤老師和霧島栞打聲招呼吧。」' }
      ];
    }
    if (chap === 10 && mapId === 1) {
      return [
        { face: 'Kirimi_Faces', idx: 0, text: '悠真：「走廊上的暗紅棉線一路往右側美術準備室延伸……\\.爸爸的懷錶應該就掉在附近。」' }
      ];
    }
    if (chap === 20 && mapId === 1) {
      return [
        { face: 'Kirimi_Faces', idx: 0, text: '悠真：「沒時間猶豫了！快從走廊缺口往下層跑，躲進左下方的【鞋櫃／儲物櫃】屏住呼吸！」' }
      ];
    }
    if (mapId === 5) {
      if (!$gameParty.hasItem($dataItems[12])) {
        return [{ face: 'Kirimi_Faces', idx: hasShiori ? 1 : 0, text: (hasShiori ? '栞：「玄關左側鞋櫃纏滿了紅線，去翻翻看悠真爸爸的懷錶是不是掉在那裡！」' : '悠真：「先搜查一樓左右鞋櫃，找回爸爸的懷錶吧。」') }];
      }
      if (!$gameParty.hasItem($dataItems[13])) {
        return [{ face: 'Kirimi_Faces', idx: hasShiori ? 1 : 0, text: (hasShiori ? '栞：「懷錶停在『23:40』……玄關右上方木門通往【教務室】，去看看裡面有沒有密碼箱！」' : '悠真：「去右上方木門進入【教務室】找找線索。」') }];
      }
      if (!$gameParty.hasItem($dataItems[14])) {
        return [{ face: 'Kirimi_Faces', idx: 1, text: '栞：「我們已經有教務室備用鑰匙了！回二樓西側打開【深夜圖書館】鐵門，解開四書謎題吧。」' }];
      }
      return [{ face: 'Kirimi_Faces', idx: 1, text: '栞：「拿到了舊校舍大門鑰匙！快去玄關正下方的玻璃大門逃出去！」' }];
    }
    if (mapId === 8) {
      return [
        { face: 'Kirimi_Faces', idx: hasShiori ? 1 : 0, text: '栞：「教務室左側的鐵櫃需要四位數密碼（懷錶時間 2340）。下方隔間會議桌也有重要提示喔。」' }
      ];
    }
    if (mapId === 6) {
      return [
        { face: 'Kirimi_Faces', idx: 1, text: '栞：「四個角落的紅線書台要照順序翻開：\\n①霧起（左上）→ ②紅線（右上）→ ③無面（左下）→ ④舊言（右下）。」' }
      ];
    }
    if (mapId === 7) {
      return [
        { face: 'Kirimi_Faces', idx: 1, text: '栞：「鬼打牆的無盡樓梯……相信我的【靈視】：\\n第 1 層走【西】，第 2 層走【北（鏡子）】，第 3 層走【東】！」' }
      ];
    }
    if (mapId === 2) {
      if (hasKenta && $gameParty.hasItem($dataItems[8])) {
        return [{ face: 'Kirimi_Faces', idx: 2, text: '健太：「村田都留遺書指明東邊神社了！對了，天黑時記得讓栞用【靈視】查查書店右上角書架！」' }];
      }
      return [
        { face: 'Kirimi_Faces', idx: 1, text: '栞：「先跟父親（霧島宗介）和新井警官問問情報，再從西門前往【仁愛廢棄醫院】調查吧。」' }
      ];
    }
    if (mapId === 3) {
      return [
        { face: 'Kirimi_Faces', idx: hasKenta ? 2 : 1, text: hasKenta ? '健太：「保險箱交給我撬開！別忘了去病房下方找看守員村田問清楚。」' : '栞：「這間廢棄醫院好陰森……先在走廊裡找找有沒有其他人或能幫上忙的線索。」' }
      ];
    }
    if (mapId === 4) {
      return [
        { face: 'Kirimi_Faces', idx: hasReina ? 3 : 0, text: hasReina ? '玲奈：「本殿前方的縫影者就是一切的幕後黑手。先按 Tab 確認線索板，再上前推理對決吧。」' : '悠真：「穿過三重赤鳥居往本殿前進……空氣冷得像冰一樣。」' }
      ];
    }
    return [
      { face: 'Kirimi_Faces', idx: 0, text: '悠真：「保持冷靜，仔細檢查周圍每一個可疑的角落，按 Tab 隨時整理線索板。」' }
    ];
  }

  function triggerPartyTalk() {
    if ($gameMessage.isBusy() || $gameMap.isEventRunning()) return;
    var list = getPartyTalkLines();
    if (!list || !list.length) return;
    SoundManager.playOk();
    list.forEach(function(item) {
      $gameMessage.setFaceImage(item.face || '', item.idx || 0);
      $gameMessage.setBackground(0);
      $gameMessage.setPositionType(2);
      $gameMessage.add(item.text);
    });
  }

  var _Scene_Map_createDisplayObjects = Scene_Map.prototype.createDisplayObjects;
  Scene_Map.prototype.createDisplayObjects = function() {
    _Scene_Map_createDisplayObjects.call(this);
    var b = new Sprite(new Bitmap(74, 34));
    b.x = Graphics.width - 320; b.y = 12;
    b.bitmap.fillRect(0, 0, 74, 34, 'rgba(26,30,42,0.88)');
    b.bitmap.fontSize = 14; b.bitmap.textColor = '#e8dfc8';
    b.bitmap.drawText('交談(T)', 0, 0, 74, 34, 'center');
    this._btnTalk = b;
    this.addChild(b);
  };

  var _Scene_Map_update = Scene_Map.prototype.update;
  Scene_Map.prototype.update = function() {
    _Scene_Map_update.call(this);
    var busy = $gameMessage.isBusy();
    if (this._btnTalk) this._btnTalk.visible = !busy;
    if (!busy && (Input.isTriggered('kirimi_talk') || (this._hitBtn && this._hitBtn(this._btnTalk)))) {
      triggerPartyTalk();
    }
  };
})();
