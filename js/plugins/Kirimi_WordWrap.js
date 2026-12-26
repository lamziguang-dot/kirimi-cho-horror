/*:
 * @plugindesc [霧見町怪談] 對話框中文自動換行＋精緻字體大小（徹底修復右側截字問題）
 * @author Kirimi-cho Dev
 *
 * @help
 * 自動偵測對話框剩餘寬度（含是否有頭像），超過寬度的中英文自動換行，
 * 並將對話框字體微調為 23px，讓長篇日式恐怖劇情閱讀更舒適。
 */
(function() {
  Window_Message.prototype.standardFontSize = function() {
    return 23;
  };

  Window_Message.prototype.lineHeight = function() {
    return 32;
  };

  var _Window_Message_startMessage = Window_Message.prototype.startMessage;
  Window_Message.prototype.startMessage = function() {
    _Window_Message_startMessage.call(this);
    if (this._textState && this._textState.text) {
      this._textState.text = this._kirimiWrapText(this._textState.text);
    }
  };

  Window_Message.prototype._kirimiWrapText = function(raw) {
    var maxW = this.contentsWidth() - this.newLineX() - 16;
    if (maxW < 120) maxW = this.contentsWidth() - 16;
    var lines = raw.split('\n');
    var out = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (!line) { out.push(''); continue; }
      var cur = '';
      for (var j = 0; j < line.length; j++) {
        var ch = line[j];
        // Preserve MV escape sequences (\x1bC[1] or \C[1])
        if ((ch === '\x1b' || ch === '\\') && j + 1 < line.length) {
          var esc = line.slice(j).match(/^[\x1b\\][A-Za-z]+\[\d+\]|^[\x1b\\]./);
          if (esc) { cur += esc[0]; j += esc[0].length - 1; continue; }
        }
        var test = cur + ch;
        var plain = test.replace(/[\x1b\\][A-Za-z]+\[\d+\]|[\x1b\\]./g, '');
        if (this.textWidth(plain) > maxW && cur.length > 0) {
          out.push(cur);
          cur = ch;
        } else {
          cur = test;
        }
      }
      if (cur.length > 0) out.push(cur);
    }
    return out.join('\n');
  };
})();
