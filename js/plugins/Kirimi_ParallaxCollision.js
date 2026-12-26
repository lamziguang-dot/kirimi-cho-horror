/*:
 * @plugindesc [霧見町怪談] Parallax 隱形碰撞與積水區域（Region 10=阻擋，Region 1=積水水窪，Region 2=可通行）
 * @author Kirimi-cho Dev
 *
 * @help
 * - Region ID 10：隱形牆壁／家具阻擋（不可通行）
 * - Region ID 1 ：積水水窪（可通行，踩上會觸發漣漪、淡出濕腳印與踩水聲）
 * - Region ID 2 ：強制可通行地板
 */
(function() {
  var _Game_Map_isPassable = Game_Map.prototype.isPassable;
  Game_Map.prototype.isPassable = function(x, y, d) {
    var r = this.regionId(x, y);
    if (r === 10) return false;
    if (r === 1 || r === 2) return true;
    return _Game_Map_isPassable.call(this, x, y, d);
  };
})();
