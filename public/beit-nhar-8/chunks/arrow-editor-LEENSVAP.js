import {
  HOTSPOT_ANGLE_MAX,
  TOUR_CONFIG_VERSION,
  __commonJS,
  __toESM,
  analyzeTourConfiguration,
  cloneTourConfiguration,
  validateTourConfiguration
} from "./chunk-DH4XIP5O.js";

// node_modules/qrcode-generator/qrcode.js
var require_qrcode = __commonJS({
  "node_modules/qrcode-generator/qrcode.js"(exports, module) {
    var qrcode2 = (function() {
      var qrcode3 = function(typeNumber, errorCorrectionLevel) {
        var PAD0 = 236;
        var PAD1 = 17;
        var _typeNumber = typeNumber;
        var _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
        var _modules = null;
        var _moduleCount = 0;
        var _dataCache = null;
        var _dataList = [];
        var _this = {};
        var makeImpl = function(test, maskPattern) {
          _moduleCount = _typeNumber * 4 + 17;
          _modules = (function(moduleCount) {
            var modules = new Array(moduleCount);
            for (var row = 0; row < moduleCount; row += 1) {
              modules[row] = new Array(moduleCount);
              for (var col = 0; col < moduleCount; col += 1) {
                modules[row][col] = null;
              }
            }
            return modules;
          })(_moduleCount);
          setupPositionProbePattern(0, 0);
          setupPositionProbePattern(_moduleCount - 7, 0);
          setupPositionProbePattern(0, _moduleCount - 7);
          setupPositionAdjustPattern();
          setupTimingPattern();
          setupTypeInfo(test, maskPattern);
          if (_typeNumber >= 7) {
            setupTypeNumber(test);
          }
          if (_dataCache == null) {
            _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
          }
          mapData(_dataCache, maskPattern);
        };
        var setupPositionProbePattern = function(row, col) {
          for (var r = -1; r <= 7; r += 1) {
            if (row + r <= -1 || _moduleCount <= row + r) continue;
            for (var c = -1; c <= 7; c += 1) {
              if (col + c <= -1 || _moduleCount <= col + c) continue;
              if (0 <= r && r <= 6 && (c == 0 || c == 6) || 0 <= c && c <= 6 && (r == 0 || r == 6) || 2 <= r && r <= 4 && 2 <= c && c <= 4) {
                _modules[row + r][col + c] = true;
              } else {
                _modules[row + r][col + c] = false;
              }
            }
          }
        };
        var getBestMaskPattern = function() {
          var minLostPoint = 0;
          var pattern = 0;
          for (var i = 0; i < 8; i += 1) {
            makeImpl(true, i);
            var lostPoint = QRUtil.getLostPoint(_this);
            if (i == 0 || minLostPoint > lostPoint) {
              minLostPoint = lostPoint;
              pattern = i;
            }
          }
          return pattern;
        };
        var setupTimingPattern = function() {
          for (var r = 8; r < _moduleCount - 8; r += 1) {
            if (_modules[r][6] != null) {
              continue;
            }
            _modules[r][6] = r % 2 == 0;
          }
          for (var c = 8; c < _moduleCount - 8; c += 1) {
            if (_modules[6][c] != null) {
              continue;
            }
            _modules[6][c] = c % 2 == 0;
          }
        };
        var setupPositionAdjustPattern = function() {
          var pos = QRUtil.getPatternPosition(_typeNumber);
          for (var i = 0; i < pos.length; i += 1) {
            for (var j = 0; j < pos.length; j += 1) {
              var row = pos[i];
              var col = pos[j];
              if (_modules[row][col] != null) {
                continue;
              }
              for (var r = -2; r <= 2; r += 1) {
                for (var c = -2; c <= 2; c += 1) {
                  if (r == -2 || r == 2 || c == -2 || c == 2 || r == 0 && c == 0) {
                    _modules[row + r][col + c] = true;
                  } else {
                    _modules[row + r][col + c] = false;
                  }
                }
              }
            }
          }
        };
        var setupTypeNumber = function(test) {
          var bits = QRUtil.getBCHTypeNumber(_typeNumber);
          for (var i = 0; i < 18; i += 1) {
            var mod = !test && (bits >> i & 1) == 1;
            _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
          }
          for (var i = 0; i < 18; i += 1) {
            var mod = !test && (bits >> i & 1) == 1;
            _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
          }
        };
        var setupTypeInfo = function(test, maskPattern) {
          var data = _errorCorrectionLevel << 3 | maskPattern;
          var bits = QRUtil.getBCHTypeInfo(data);
          for (var i = 0; i < 15; i += 1) {
            var mod = !test && (bits >> i & 1) == 1;
            if (i < 6) {
              _modules[i][8] = mod;
            } else if (i < 8) {
              _modules[i + 1][8] = mod;
            } else {
              _modules[_moduleCount - 15 + i][8] = mod;
            }
          }
          for (var i = 0; i < 15; i += 1) {
            var mod = !test && (bits >> i & 1) == 1;
            if (i < 8) {
              _modules[8][_moduleCount - i - 1] = mod;
            } else if (i < 9) {
              _modules[8][15 - i - 1 + 1] = mod;
            } else {
              _modules[8][15 - i - 1] = mod;
            }
          }
          _modules[_moduleCount - 8][8] = !test;
        };
        var mapData = function(data, maskPattern) {
          var inc = -1;
          var row = _moduleCount - 1;
          var bitIndex = 7;
          var byteIndex = 0;
          var maskFunc = QRUtil.getMaskFunction(maskPattern);
          for (var col = _moduleCount - 1; col > 0; col -= 2) {
            if (col == 6) col -= 1;
            while (true) {
              for (var c = 0; c < 2; c += 1) {
                if (_modules[row][col - c] == null) {
                  var dark = false;
                  if (byteIndex < data.length) {
                    dark = (data[byteIndex] >>> bitIndex & 1) == 1;
                  }
                  var mask = maskFunc(row, col - c);
                  if (mask) {
                    dark = !dark;
                  }
                  _modules[row][col - c] = dark;
                  bitIndex -= 1;
                  if (bitIndex == -1) {
                    byteIndex += 1;
                    bitIndex = 7;
                  }
                }
              }
              row += inc;
              if (row < 0 || _moduleCount <= row) {
                row -= inc;
                inc = -inc;
                break;
              }
            }
          }
        };
        var createBytes = function(buffer, rsBlocks) {
          var offset = 0;
          var maxDcCount = 0;
          var maxEcCount = 0;
          var dcdata = new Array(rsBlocks.length);
          var ecdata = new Array(rsBlocks.length);
          for (var r = 0; r < rsBlocks.length; r += 1) {
            var dcCount = rsBlocks[r].dataCount;
            var ecCount = rsBlocks[r].totalCount - dcCount;
            maxDcCount = Math.max(maxDcCount, dcCount);
            maxEcCount = Math.max(maxEcCount, ecCount);
            dcdata[r] = new Array(dcCount);
            for (var i = 0; i < dcdata[r].length; i += 1) {
              dcdata[r][i] = 255 & buffer.getBuffer()[i + offset];
            }
            offset += dcCount;
            var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
            var rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);
            var modPoly = rawPoly.mod(rsPoly);
            ecdata[r] = new Array(rsPoly.getLength() - 1);
            for (var i = 0; i < ecdata[r].length; i += 1) {
              var modIndex = i + modPoly.getLength() - ecdata[r].length;
              ecdata[r][i] = modIndex >= 0 ? modPoly.getAt(modIndex) : 0;
            }
          }
          var totalCodeCount = 0;
          for (var i = 0; i < rsBlocks.length; i += 1) {
            totalCodeCount += rsBlocks[i].totalCount;
          }
          var data = new Array(totalCodeCount);
          var index = 0;
          for (var i = 0; i < maxDcCount; i += 1) {
            for (var r = 0; r < rsBlocks.length; r += 1) {
              if (i < dcdata[r].length) {
                data[index] = dcdata[r][i];
                index += 1;
              }
            }
          }
          for (var i = 0; i < maxEcCount; i += 1) {
            for (var r = 0; r < rsBlocks.length; r += 1) {
              if (i < ecdata[r].length) {
                data[index] = ecdata[r][i];
                index += 1;
              }
            }
          }
          return data;
        };
        var createData = function(typeNumber2, errorCorrectionLevel2, dataList) {
          var rsBlocks = QRRSBlock.getRSBlocks(typeNumber2, errorCorrectionLevel2);
          var buffer = qrBitBuffer();
          for (var i = 0; i < dataList.length; i += 1) {
            var data = dataList[i];
            buffer.put(data.getMode(), 4);
            buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber2));
            data.write(buffer);
          }
          var totalDataCount = 0;
          for (var i = 0; i < rsBlocks.length; i += 1) {
            totalDataCount += rsBlocks[i].dataCount;
          }
          if (buffer.getLengthInBits() > totalDataCount * 8) {
            throw "code length overflow. (" + buffer.getLengthInBits() + ">" + totalDataCount * 8 + ")";
          }
          if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
            buffer.put(0, 4);
          }
          while (buffer.getLengthInBits() % 8 != 0) {
            buffer.putBit(false);
          }
          while (true) {
            if (buffer.getLengthInBits() >= totalDataCount * 8) {
              break;
            }
            buffer.put(PAD0, 8);
            if (buffer.getLengthInBits() >= totalDataCount * 8) {
              break;
            }
            buffer.put(PAD1, 8);
          }
          return createBytes(buffer, rsBlocks);
        };
        _this.addData = function(data, mode) {
          mode = mode || "Byte";
          var newData = null;
          switch (mode) {
            case "Numeric":
              newData = qrNumber(data);
              break;
            case "Alphanumeric":
              newData = qrAlphaNum(data);
              break;
            case "Byte":
              newData = qr8BitByte(data);
              break;
            case "Kanji":
              newData = qrKanji(data);
              break;
            default:
              throw "mode:" + mode;
          }
          _dataList.push(newData);
          _dataCache = null;
        };
        _this.isDark = function(row, col) {
          if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
            throw row + "," + col;
          }
          return _modules[row][col];
        };
        _this.getModuleCount = function() {
          return _moduleCount;
        };
        _this.make = function() {
          if (_typeNumber < 1) {
            var typeNumber2 = 1;
            for (; typeNumber2 < 40; typeNumber2++) {
              var rsBlocks = QRRSBlock.getRSBlocks(typeNumber2, _errorCorrectionLevel);
              var buffer = qrBitBuffer();
              for (var i = 0; i < _dataList.length; i++) {
                var data = _dataList[i];
                buffer.put(data.getMode(), 4);
                buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber2));
                data.write(buffer);
              }
              var totalDataCount = 0;
              for (var i = 0; i < rsBlocks.length; i++) {
                totalDataCount += rsBlocks[i].dataCount;
              }
              if (buffer.getLengthInBits() <= totalDataCount * 8) {
                break;
              }
            }
            _typeNumber = typeNumber2;
          }
          makeImpl(false, getBestMaskPattern());
        };
        _this.createTableTag = function(cellSize, margin) {
          cellSize = cellSize || 2;
          margin = typeof margin == "undefined" ? cellSize * 4 : margin;
          var qrHtml = "";
          qrHtml += '<table style="';
          qrHtml += " border-width: 0px; border-style: none;";
          qrHtml += " border-collapse: collapse;";
          qrHtml += " padding: 0px; margin: " + margin + "px;";
          qrHtml += '">';
          qrHtml += "<tbody>";
          for (var r = 0; r < _this.getModuleCount(); r += 1) {
            qrHtml += "<tr>";
            for (var c = 0; c < _this.getModuleCount(); c += 1) {
              qrHtml += '<td style="';
              qrHtml += " border-width: 0px; border-style: none;";
              qrHtml += " border-collapse: collapse;";
              qrHtml += " padding: 0px; margin: 0px;";
              qrHtml += " width: " + cellSize + "px;";
              qrHtml += " height: " + cellSize + "px;";
              qrHtml += " background-color: ";
              qrHtml += _this.isDark(r, c) ? "#000000" : "#ffffff";
              qrHtml += ";";
              qrHtml += '"/>';
            }
            qrHtml += "</tr>";
          }
          qrHtml += "</tbody>";
          qrHtml += "</table>";
          return qrHtml;
        };
        _this.createSvgTag = function(cellSize, margin, alt, title) {
          var opts = {};
          if (typeof arguments[0] == "object") {
            opts = arguments[0];
            cellSize = opts.cellSize;
            margin = opts.margin;
            alt = opts.alt;
            title = opts.title;
          }
          cellSize = cellSize || 2;
          margin = typeof margin == "undefined" ? cellSize * 4 : margin;
          alt = typeof alt === "string" ? { text: alt } : alt || {};
          alt.text = alt.text || null;
          alt.id = alt.text ? alt.id || "qrcode-description" : null;
          title = typeof title === "string" ? { text: title } : title || {};
          title.text = title.text || null;
          title.id = title.text ? title.id || "qrcode-title" : null;
          var size = _this.getModuleCount() * cellSize + margin * 2;
          var c, mc, r, mr, qrSvg = "", rect;
          rect = "l" + cellSize + ",0 0," + cellSize + " -" + cellSize + ",0 0,-" + cellSize + "z ";
          qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
          qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : "";
          qrSvg += ' viewBox="0 0 ' + size + " " + size + '" ';
          qrSvg += ' preserveAspectRatio="xMinYMin meet"';
          qrSvg += title.text || alt.text ? ' role="img" aria-labelledby="' + escapeXml([title.id, alt.id].join(" ").trim()) + '"' : "";
          qrSvg += ">";
          qrSvg += title.text ? '<title id="' + escapeXml(title.id) + '">' + escapeXml(title.text) + "</title>" : "";
          qrSvg += alt.text ? '<description id="' + escapeXml(alt.id) + '">' + escapeXml(alt.text) + "</description>" : "";
          qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
          qrSvg += '<path d="';
          for (r = 0; r < _this.getModuleCount(); r += 1) {
            mr = r * cellSize + margin;
            for (c = 0; c < _this.getModuleCount(); c += 1) {
              if (_this.isDark(r, c)) {
                mc = c * cellSize + margin;
                qrSvg += "M" + mc + "," + mr + rect;
              }
            }
          }
          qrSvg += '" stroke="transparent" fill="black"/>';
          qrSvg += "</svg>";
          return qrSvg;
        };
        _this.createDataURL = function(cellSize, margin) {
          cellSize = cellSize || 2;
          margin = typeof margin == "undefined" ? cellSize * 4 : margin;
          var size = _this.getModuleCount() * cellSize + margin * 2;
          var min = margin;
          var max = size - margin;
          return createDataURL(size, size, function(x, y) {
            if (min <= x && x < max && min <= y && y < max) {
              var c = Math.floor((x - min) / cellSize);
              var r = Math.floor((y - min) / cellSize);
              return _this.isDark(r, c) ? 0 : 1;
            } else {
              return 1;
            }
          });
        };
        _this.createImgTag = function(cellSize, margin, alt) {
          cellSize = cellSize || 2;
          margin = typeof margin == "undefined" ? cellSize * 4 : margin;
          var size = _this.getModuleCount() * cellSize + margin * 2;
          var img = "";
          img += "<img";
          img += ' src="';
          img += _this.createDataURL(cellSize, margin);
          img += '"';
          img += ' width="';
          img += size;
          img += '"';
          img += ' height="';
          img += size;
          img += '"';
          if (alt) {
            img += ' alt="';
            img += escapeXml(alt);
            img += '"';
          }
          img += "/>";
          return img;
        };
        var escapeXml = function(s) {
          var escaped = "";
          for (var i = 0; i < s.length; i += 1) {
            var c = s.charAt(i);
            switch (c) {
              case "<":
                escaped += "&lt;";
                break;
              case ">":
                escaped += "&gt;";
                break;
              case "&":
                escaped += "&amp;";
                break;
              case '"':
                escaped += "&quot;";
                break;
              default:
                escaped += c;
                break;
            }
          }
          return escaped;
        };
        var _createHalfASCII = function(margin) {
          var cellSize = 1;
          margin = typeof margin == "undefined" ? cellSize * 2 : margin;
          var size = _this.getModuleCount() * cellSize + margin * 2;
          var min = margin;
          var max = size - margin;
          var y, x, r1, r2, p;
          var blocks = {
            "\u2588\u2588": "\u2588",
            "\u2588 ": "\u2580",
            " \u2588": "\u2584",
            "  ": " "
          };
          var blocksLastLineNoMargin = {
            "\u2588\u2588": "\u2580",
            "\u2588 ": "\u2580",
            " \u2588": " ",
            "  ": " "
          };
          var ascii = "";
          for (y = 0; y < size; y += 2) {
            r1 = Math.floor((y - min) / cellSize);
            r2 = Math.floor((y + 1 - min) / cellSize);
            for (x = 0; x < size; x += 1) {
              p = "\u2588";
              if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
                p = " ";
              }
              if (min <= x && x < max && min <= y + 1 && y + 1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
                p += " ";
              } else {
                p += "\u2588";
              }
              ascii += margin < 1 && y + 1 >= max ? blocksLastLineNoMargin[p] : blocks[p];
            }
            ascii += "\n";
          }
          if (size % 2 && margin > 0) {
            return ascii.substring(0, ascii.length - size - 1) + Array(size + 1).join("\u2580");
          }
          return ascii.substring(0, ascii.length - 1);
        };
        _this.createASCII = function(cellSize, margin) {
          cellSize = cellSize || 1;
          if (cellSize < 2) {
            return _createHalfASCII(margin);
          }
          cellSize -= 1;
          margin = typeof margin == "undefined" ? cellSize * 2 : margin;
          var size = _this.getModuleCount() * cellSize + margin * 2;
          var min = margin;
          var max = size - margin;
          var y, x, r, p;
          var white = Array(cellSize + 1).join("\u2588\u2588");
          var black = Array(cellSize + 1).join("  ");
          var ascii = "";
          var line = "";
          for (y = 0; y < size; y += 1) {
            r = Math.floor((y - min) / cellSize);
            line = "";
            for (x = 0; x < size; x += 1) {
              p = 1;
              if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
                p = 0;
              }
              line += p ? white : black;
            }
            for (r = 0; r < cellSize; r += 1) {
              ascii += line + "\n";
            }
          }
          return ascii.substring(0, ascii.length - 1);
        };
        _this.renderTo2dContext = function(context, cellSize) {
          cellSize = cellSize || 2;
          var length = _this.getModuleCount();
          for (var row = 0; row < length; row++) {
            for (var col = 0; col < length; col++) {
              context.fillStyle = _this.isDark(row, col) ? "black" : "white";
              context.fillRect(row * cellSize, col * cellSize, cellSize, cellSize);
            }
          }
        };
        return _this;
      };
      qrcode3.stringToBytesFuncs = {
        "default": function(s) {
          var bytes = [];
          for (var i = 0; i < s.length; i += 1) {
            var c = s.charCodeAt(i);
            bytes.push(c & 255);
          }
          return bytes;
        }
      };
      qrcode3.stringToBytes = qrcode3.stringToBytesFuncs["default"];
      qrcode3.createStringToBytes = function(unicodeData, numChars) {
        var unicodeMap = (function() {
          var bin = base64DecodeInputStream(unicodeData);
          var read = function() {
            var b = bin.read();
            if (b == -1) throw "eof";
            return b;
          };
          var count = 0;
          var unicodeMap2 = {};
          while (true) {
            var b0 = bin.read();
            if (b0 == -1) break;
            var b1 = read();
            var b2 = read();
            var b3 = read();
            var k = String.fromCharCode(b0 << 8 | b1);
            var v = b2 << 8 | b3;
            unicodeMap2[k] = v;
            count += 1;
          }
          if (count != numChars) {
            throw count + " != " + numChars;
          }
          return unicodeMap2;
        })();
        var unknownChar = "?".charCodeAt(0);
        return function(s) {
          var bytes = [];
          for (var i = 0; i < s.length; i += 1) {
            var c = s.charCodeAt(i);
            if (c < 128) {
              bytes.push(c);
            } else {
              var b = unicodeMap[s.charAt(i)];
              if (typeof b == "number") {
                if ((b & 255) == b) {
                  bytes.push(b);
                } else {
                  bytes.push(b >>> 8);
                  bytes.push(b & 255);
                }
              } else {
                bytes.push(unknownChar);
              }
            }
          }
          return bytes;
        };
      };
      var QRMode = {
        MODE_NUMBER: 1 << 0,
        MODE_ALPHA_NUM: 1 << 1,
        MODE_8BIT_BYTE: 1 << 2,
        MODE_KANJI: 1 << 3
      };
      var QRErrorCorrectionLevel = {
        L: 1,
        M: 0,
        Q: 3,
        H: 2
      };
      var QRMaskPattern = {
        PATTERN000: 0,
        PATTERN001: 1,
        PATTERN010: 2,
        PATTERN011: 3,
        PATTERN100: 4,
        PATTERN101: 5,
        PATTERN110: 6,
        PATTERN111: 7
      };
      var QRUtil = (function() {
        var PATTERN_POSITION_TABLE = [
          [],
          [6, 18],
          [6, 22],
          [6, 26],
          [6, 30],
          [6, 34],
          [6, 22, 38],
          [6, 24, 42],
          [6, 26, 46],
          [6, 28, 50],
          [6, 30, 54],
          [6, 32, 58],
          [6, 34, 62],
          [6, 26, 46, 66],
          [6, 26, 48, 70],
          [6, 26, 50, 74],
          [6, 30, 54, 78],
          [6, 30, 56, 82],
          [6, 30, 58, 86],
          [6, 34, 62, 90],
          [6, 28, 50, 72, 94],
          [6, 26, 50, 74, 98],
          [6, 30, 54, 78, 102],
          [6, 28, 54, 80, 106],
          [6, 32, 58, 84, 110],
          [6, 30, 58, 86, 114],
          [6, 34, 62, 90, 118],
          [6, 26, 50, 74, 98, 122],
          [6, 30, 54, 78, 102, 126],
          [6, 26, 52, 78, 104, 130],
          [6, 30, 56, 82, 108, 134],
          [6, 34, 60, 86, 112, 138],
          [6, 30, 58, 86, 114, 142],
          [6, 34, 62, 90, 118, 146],
          [6, 30, 54, 78, 102, 126, 150],
          [6, 24, 50, 76, 102, 128, 154],
          [6, 28, 54, 80, 106, 132, 158],
          [6, 32, 58, 84, 110, 136, 162],
          [6, 26, 54, 82, 110, 138, 166],
          [6, 30, 58, 86, 114, 142, 170]
        ];
        var G15 = 1 << 10 | 1 << 8 | 1 << 5 | 1 << 4 | 1 << 2 | 1 << 1 | 1 << 0;
        var G18 = 1 << 12 | 1 << 11 | 1 << 10 | 1 << 9 | 1 << 8 | 1 << 5 | 1 << 2 | 1 << 0;
        var G15_MASK = 1 << 14 | 1 << 12 | 1 << 10 | 1 << 4 | 1 << 1;
        var _this = {};
        var getBCHDigit = function(data) {
          var digit = 0;
          while (data != 0) {
            digit += 1;
            data >>>= 1;
          }
          return digit;
        };
        _this.getBCHTypeInfo = function(data) {
          var d = data << 10;
          while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
            d ^= G15 << getBCHDigit(d) - getBCHDigit(G15);
          }
          return (data << 10 | d) ^ G15_MASK;
        };
        _this.getBCHTypeNumber = function(data) {
          var d = data << 12;
          while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
            d ^= G18 << getBCHDigit(d) - getBCHDigit(G18);
          }
          return data << 12 | d;
        };
        _this.getPatternPosition = function(typeNumber) {
          return PATTERN_POSITION_TABLE[typeNumber - 1];
        };
        _this.getMaskFunction = function(maskPattern) {
          switch (maskPattern) {
            case QRMaskPattern.PATTERN000:
              return function(i, j) {
                return (i + j) % 2 == 0;
              };
            case QRMaskPattern.PATTERN001:
              return function(i, j) {
                return i % 2 == 0;
              };
            case QRMaskPattern.PATTERN010:
              return function(i, j) {
                return j % 3 == 0;
              };
            case QRMaskPattern.PATTERN011:
              return function(i, j) {
                return (i + j) % 3 == 0;
              };
            case QRMaskPattern.PATTERN100:
              return function(i, j) {
                return (Math.floor(i / 2) + Math.floor(j / 3)) % 2 == 0;
              };
            case QRMaskPattern.PATTERN101:
              return function(i, j) {
                return i * j % 2 + i * j % 3 == 0;
              };
            case QRMaskPattern.PATTERN110:
              return function(i, j) {
                return (i * j % 2 + i * j % 3) % 2 == 0;
              };
            case QRMaskPattern.PATTERN111:
              return function(i, j) {
                return (i * j % 3 + (i + j) % 2) % 2 == 0;
              };
            default:
              throw "bad maskPattern:" + maskPattern;
          }
        };
        _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
          var a = qrPolynomial([1], 0);
          for (var i = 0; i < errorCorrectLength; i += 1) {
            a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0));
          }
          return a;
        };
        _this.getLengthInBits = function(mode, type) {
          if (1 <= type && type < 10) {
            switch (mode) {
              case QRMode.MODE_NUMBER:
                return 10;
              case QRMode.MODE_ALPHA_NUM:
                return 9;
              case QRMode.MODE_8BIT_BYTE:
                return 8;
              case QRMode.MODE_KANJI:
                return 8;
              default:
                throw "mode:" + mode;
            }
          } else if (type < 27) {
            switch (mode) {
              case QRMode.MODE_NUMBER:
                return 12;
              case QRMode.MODE_ALPHA_NUM:
                return 11;
              case QRMode.MODE_8BIT_BYTE:
                return 16;
              case QRMode.MODE_KANJI:
                return 10;
              default:
                throw "mode:" + mode;
            }
          } else if (type < 41) {
            switch (mode) {
              case QRMode.MODE_NUMBER:
                return 14;
              case QRMode.MODE_ALPHA_NUM:
                return 13;
              case QRMode.MODE_8BIT_BYTE:
                return 16;
              case QRMode.MODE_KANJI:
                return 12;
              default:
                throw "mode:" + mode;
            }
          } else {
            throw "type:" + type;
          }
        };
        _this.getLostPoint = function(qrcode4) {
          var moduleCount = qrcode4.getModuleCount();
          var lostPoint = 0;
          for (var row = 0; row < moduleCount; row += 1) {
            for (var col = 0; col < moduleCount; col += 1) {
              var sameCount = 0;
              var dark = qrcode4.isDark(row, col);
              for (var r = -1; r <= 1; r += 1) {
                if (row + r < 0 || moduleCount <= row + r) {
                  continue;
                }
                for (var c = -1; c <= 1; c += 1) {
                  if (col + c < 0 || moduleCount <= col + c) {
                    continue;
                  }
                  if (r == 0 && c == 0) {
                    continue;
                  }
                  if (dark == qrcode4.isDark(row + r, col + c)) {
                    sameCount += 1;
                  }
                }
              }
              if (sameCount > 5) {
                lostPoint += 3 + sameCount - 5;
              }
            }
          }
          ;
          for (var row = 0; row < moduleCount - 1; row += 1) {
            for (var col = 0; col < moduleCount - 1; col += 1) {
              var count = 0;
              if (qrcode4.isDark(row, col)) count += 1;
              if (qrcode4.isDark(row + 1, col)) count += 1;
              if (qrcode4.isDark(row, col + 1)) count += 1;
              if (qrcode4.isDark(row + 1, col + 1)) count += 1;
              if (count == 0 || count == 4) {
                lostPoint += 3;
              }
            }
          }
          for (var row = 0; row < moduleCount; row += 1) {
            for (var col = 0; col < moduleCount - 6; col += 1) {
              if (qrcode4.isDark(row, col) && !qrcode4.isDark(row, col + 1) && qrcode4.isDark(row, col + 2) && qrcode4.isDark(row, col + 3) && qrcode4.isDark(row, col + 4) && !qrcode4.isDark(row, col + 5) && qrcode4.isDark(row, col + 6)) {
                lostPoint += 40;
              }
            }
          }
          for (var col = 0; col < moduleCount; col += 1) {
            for (var row = 0; row < moduleCount - 6; row += 1) {
              if (qrcode4.isDark(row, col) && !qrcode4.isDark(row + 1, col) && qrcode4.isDark(row + 2, col) && qrcode4.isDark(row + 3, col) && qrcode4.isDark(row + 4, col) && !qrcode4.isDark(row + 5, col) && qrcode4.isDark(row + 6, col)) {
                lostPoint += 40;
              }
            }
          }
          var darkCount = 0;
          for (var col = 0; col < moduleCount; col += 1) {
            for (var row = 0; row < moduleCount; row += 1) {
              if (qrcode4.isDark(row, col)) {
                darkCount += 1;
              }
            }
          }
          var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
          lostPoint += ratio * 10;
          return lostPoint;
        };
        return _this;
      })();
      var QRMath = (function() {
        var EXP_TABLE = new Array(256);
        var LOG_TABLE = new Array(256);
        for (var i = 0; i < 8; i += 1) {
          EXP_TABLE[i] = 1 << i;
        }
        for (var i = 8; i < 256; i += 1) {
          EXP_TABLE[i] = EXP_TABLE[i - 4] ^ EXP_TABLE[i - 5] ^ EXP_TABLE[i - 6] ^ EXP_TABLE[i - 8];
        }
        for (var i = 0; i < 255; i += 1) {
          LOG_TABLE[EXP_TABLE[i]] = i;
        }
        var _this = {};
        _this.glog = function(n) {
          if (n < 1) {
            throw "glog(" + n + ")";
          }
          return LOG_TABLE[n];
        };
        _this.gexp = function(n) {
          while (n < 0) {
            n += 255;
          }
          while (n >= 256) {
            n -= 255;
          }
          return EXP_TABLE[n];
        };
        return _this;
      })();
      function qrPolynomial(num, shift) {
        if (typeof num.length == "undefined") {
          throw num.length + "/" + shift;
        }
        var _num = (function() {
          var offset = 0;
          while (offset < num.length && num[offset] == 0) {
            offset += 1;
          }
          var _num2 = new Array(num.length - offset + shift);
          for (var i = 0; i < num.length - offset; i += 1) {
            _num2[i] = num[i + offset];
          }
          return _num2;
        })();
        var _this = {};
        _this.getAt = function(index) {
          return _num[index];
        };
        _this.getLength = function() {
          return _num.length;
        };
        _this.multiply = function(e) {
          var num2 = new Array(_this.getLength() + e.getLength() - 1);
          for (var i = 0; i < _this.getLength(); i += 1) {
            for (var j = 0; j < e.getLength(); j += 1) {
              num2[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i)) + QRMath.glog(e.getAt(j)));
            }
          }
          return qrPolynomial(num2, 0);
        };
        _this.mod = function(e) {
          if (_this.getLength() - e.getLength() < 0) {
            return _this;
          }
          var ratio = QRMath.glog(_this.getAt(0)) - QRMath.glog(e.getAt(0));
          var num2 = new Array(_this.getLength());
          for (var i = 0; i < _this.getLength(); i += 1) {
            num2[i] = _this.getAt(i);
          }
          for (var i = 0; i < e.getLength(); i += 1) {
            num2[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i)) + ratio);
          }
          return qrPolynomial(num2, 0).mod(e);
        };
        return _this;
      }
      ;
      var QRRSBlock = (function() {
        var RS_BLOCK_TABLE = [
          // L
          // M
          // Q
          // H
          // 1
          [1, 26, 19],
          [1, 26, 16],
          [1, 26, 13],
          [1, 26, 9],
          // 2
          [1, 44, 34],
          [1, 44, 28],
          [1, 44, 22],
          [1, 44, 16],
          // 3
          [1, 70, 55],
          [1, 70, 44],
          [2, 35, 17],
          [2, 35, 13],
          // 4
          [1, 100, 80],
          [2, 50, 32],
          [2, 50, 24],
          [4, 25, 9],
          // 5
          [1, 134, 108],
          [2, 67, 43],
          [2, 33, 15, 2, 34, 16],
          [2, 33, 11, 2, 34, 12],
          // 6
          [2, 86, 68],
          [4, 43, 27],
          [4, 43, 19],
          [4, 43, 15],
          // 7
          [2, 98, 78],
          [4, 49, 31],
          [2, 32, 14, 4, 33, 15],
          [4, 39, 13, 1, 40, 14],
          // 8
          [2, 121, 97],
          [2, 60, 38, 2, 61, 39],
          [4, 40, 18, 2, 41, 19],
          [4, 40, 14, 2, 41, 15],
          // 9
          [2, 146, 116],
          [3, 58, 36, 2, 59, 37],
          [4, 36, 16, 4, 37, 17],
          [4, 36, 12, 4, 37, 13],
          // 10
          [2, 86, 68, 2, 87, 69],
          [4, 69, 43, 1, 70, 44],
          [6, 43, 19, 2, 44, 20],
          [6, 43, 15, 2, 44, 16],
          // 11
          [4, 101, 81],
          [1, 80, 50, 4, 81, 51],
          [4, 50, 22, 4, 51, 23],
          [3, 36, 12, 8, 37, 13],
          // 12
          [2, 116, 92, 2, 117, 93],
          [6, 58, 36, 2, 59, 37],
          [4, 46, 20, 6, 47, 21],
          [7, 42, 14, 4, 43, 15],
          // 13
          [4, 133, 107],
          [8, 59, 37, 1, 60, 38],
          [8, 44, 20, 4, 45, 21],
          [12, 33, 11, 4, 34, 12],
          // 14
          [3, 145, 115, 1, 146, 116],
          [4, 64, 40, 5, 65, 41],
          [11, 36, 16, 5, 37, 17],
          [11, 36, 12, 5, 37, 13],
          // 15
          [5, 109, 87, 1, 110, 88],
          [5, 65, 41, 5, 66, 42],
          [5, 54, 24, 7, 55, 25],
          [11, 36, 12, 7, 37, 13],
          // 16
          [5, 122, 98, 1, 123, 99],
          [7, 73, 45, 3, 74, 46],
          [15, 43, 19, 2, 44, 20],
          [3, 45, 15, 13, 46, 16],
          // 17
          [1, 135, 107, 5, 136, 108],
          [10, 74, 46, 1, 75, 47],
          [1, 50, 22, 15, 51, 23],
          [2, 42, 14, 17, 43, 15],
          // 18
          [5, 150, 120, 1, 151, 121],
          [9, 69, 43, 4, 70, 44],
          [17, 50, 22, 1, 51, 23],
          [2, 42, 14, 19, 43, 15],
          // 19
          [3, 141, 113, 4, 142, 114],
          [3, 70, 44, 11, 71, 45],
          [17, 47, 21, 4, 48, 22],
          [9, 39, 13, 16, 40, 14],
          // 20
          [3, 135, 107, 5, 136, 108],
          [3, 67, 41, 13, 68, 42],
          [15, 54, 24, 5, 55, 25],
          [15, 43, 15, 10, 44, 16],
          // 21
          [4, 144, 116, 4, 145, 117],
          [17, 68, 42],
          [17, 50, 22, 6, 51, 23],
          [19, 46, 16, 6, 47, 17],
          // 22
          [2, 139, 111, 7, 140, 112],
          [17, 74, 46],
          [7, 54, 24, 16, 55, 25],
          [34, 37, 13],
          // 23
          [4, 151, 121, 5, 152, 122],
          [4, 75, 47, 14, 76, 48],
          [11, 54, 24, 14, 55, 25],
          [16, 45, 15, 14, 46, 16],
          // 24
          [6, 147, 117, 4, 148, 118],
          [6, 73, 45, 14, 74, 46],
          [11, 54, 24, 16, 55, 25],
          [30, 46, 16, 2, 47, 17],
          // 25
          [8, 132, 106, 4, 133, 107],
          [8, 75, 47, 13, 76, 48],
          [7, 54, 24, 22, 55, 25],
          [22, 45, 15, 13, 46, 16],
          // 26
          [10, 142, 114, 2, 143, 115],
          [19, 74, 46, 4, 75, 47],
          [28, 50, 22, 6, 51, 23],
          [33, 46, 16, 4, 47, 17],
          // 27
          [8, 152, 122, 4, 153, 123],
          [22, 73, 45, 3, 74, 46],
          [8, 53, 23, 26, 54, 24],
          [12, 45, 15, 28, 46, 16],
          // 28
          [3, 147, 117, 10, 148, 118],
          [3, 73, 45, 23, 74, 46],
          [4, 54, 24, 31, 55, 25],
          [11, 45, 15, 31, 46, 16],
          // 29
          [7, 146, 116, 7, 147, 117],
          [21, 73, 45, 7, 74, 46],
          [1, 53, 23, 37, 54, 24],
          [19, 45, 15, 26, 46, 16],
          // 30
          [5, 145, 115, 10, 146, 116],
          [19, 75, 47, 10, 76, 48],
          [15, 54, 24, 25, 55, 25],
          [23, 45, 15, 25, 46, 16],
          // 31
          [13, 145, 115, 3, 146, 116],
          [2, 74, 46, 29, 75, 47],
          [42, 54, 24, 1, 55, 25],
          [23, 45, 15, 28, 46, 16],
          // 32
          [17, 145, 115],
          [10, 74, 46, 23, 75, 47],
          [10, 54, 24, 35, 55, 25],
          [19, 45, 15, 35, 46, 16],
          // 33
          [17, 145, 115, 1, 146, 116],
          [14, 74, 46, 21, 75, 47],
          [29, 54, 24, 19, 55, 25],
          [11, 45, 15, 46, 46, 16],
          // 34
          [13, 145, 115, 6, 146, 116],
          [14, 74, 46, 23, 75, 47],
          [44, 54, 24, 7, 55, 25],
          [59, 46, 16, 1, 47, 17],
          // 35
          [12, 151, 121, 7, 152, 122],
          [12, 75, 47, 26, 76, 48],
          [39, 54, 24, 14, 55, 25],
          [22, 45, 15, 41, 46, 16],
          // 36
          [6, 151, 121, 14, 152, 122],
          [6, 75, 47, 34, 76, 48],
          [46, 54, 24, 10, 55, 25],
          [2, 45, 15, 64, 46, 16],
          // 37
          [17, 152, 122, 4, 153, 123],
          [29, 74, 46, 14, 75, 47],
          [49, 54, 24, 10, 55, 25],
          [24, 45, 15, 46, 46, 16],
          // 38
          [4, 152, 122, 18, 153, 123],
          [13, 74, 46, 32, 75, 47],
          [48, 54, 24, 14, 55, 25],
          [42, 45, 15, 32, 46, 16],
          // 39
          [20, 147, 117, 4, 148, 118],
          [40, 75, 47, 7, 76, 48],
          [43, 54, 24, 22, 55, 25],
          [10, 45, 15, 67, 46, 16],
          // 40
          [19, 148, 118, 6, 149, 119],
          [18, 75, 47, 31, 76, 48],
          [34, 54, 24, 34, 55, 25],
          [20, 45, 15, 61, 46, 16]
        ];
        var qrRSBlock = function(totalCount, dataCount) {
          var _this2 = {};
          _this2.totalCount = totalCount;
          _this2.dataCount = dataCount;
          return _this2;
        };
        var _this = {};
        var getRsBlockTable = function(typeNumber, errorCorrectionLevel) {
          switch (errorCorrectionLevel) {
            case QRErrorCorrectionLevel.L:
              return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
            case QRErrorCorrectionLevel.M:
              return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
            case QRErrorCorrectionLevel.Q:
              return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
            case QRErrorCorrectionLevel.H:
              return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
            default:
              return void 0;
          }
        };
        _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {
          var rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);
          if (typeof rsBlock == "undefined") {
            throw "bad rs block @ typeNumber:" + typeNumber + "/errorCorrectionLevel:" + errorCorrectionLevel;
          }
          var length = rsBlock.length / 3;
          var list = [];
          for (var i = 0; i < length; i += 1) {
            var count = rsBlock[i * 3 + 0];
            var totalCount = rsBlock[i * 3 + 1];
            var dataCount = rsBlock[i * 3 + 2];
            for (var j = 0; j < count; j += 1) {
              list.push(qrRSBlock(totalCount, dataCount));
            }
          }
          return list;
        };
        return _this;
      })();
      var qrBitBuffer = function() {
        var _buffer = [];
        var _length = 0;
        var _this = {};
        _this.getBuffer = function() {
          return _buffer;
        };
        _this.getAt = function(index) {
          var bufIndex = Math.floor(index / 8);
          return (_buffer[bufIndex] >>> 7 - index % 8 & 1) == 1;
        };
        _this.put = function(num, length) {
          for (var i = 0; i < length; i += 1) {
            _this.putBit((num >>> length - i - 1 & 1) == 1);
          }
        };
        _this.getLengthInBits = function() {
          return _length;
        };
        _this.putBit = function(bit) {
          var bufIndex = Math.floor(_length / 8);
          if (_buffer.length <= bufIndex) {
            _buffer.push(0);
          }
          if (bit) {
            _buffer[bufIndex] |= 128 >>> _length % 8;
          }
          _length += 1;
        };
        return _this;
      };
      var qrNumber = function(data) {
        var _mode = QRMode.MODE_NUMBER;
        var _data = data;
        var _this = {};
        _this.getMode = function() {
          return _mode;
        };
        _this.getLength = function(buffer) {
          return _data.length;
        };
        _this.write = function(buffer) {
          var data2 = _data;
          var i = 0;
          while (i + 2 < data2.length) {
            buffer.put(strToNum(data2.substring(i, i + 3)), 10);
            i += 3;
          }
          if (i < data2.length) {
            if (data2.length - i == 1) {
              buffer.put(strToNum(data2.substring(i, i + 1)), 4);
            } else if (data2.length - i == 2) {
              buffer.put(strToNum(data2.substring(i, i + 2)), 7);
            }
          }
        };
        var strToNum = function(s) {
          var num = 0;
          for (var i = 0; i < s.length; i += 1) {
            num = num * 10 + chatToNum(s.charAt(i));
          }
          return num;
        };
        var chatToNum = function(c) {
          if ("0" <= c && c <= "9") {
            return c.charCodeAt(0) - "0".charCodeAt(0);
          }
          throw "illegal char :" + c;
        };
        return _this;
      };
      var qrAlphaNum = function(data) {
        var _mode = QRMode.MODE_ALPHA_NUM;
        var _data = data;
        var _this = {};
        _this.getMode = function() {
          return _mode;
        };
        _this.getLength = function(buffer) {
          return _data.length;
        };
        _this.write = function(buffer) {
          var s = _data;
          var i = 0;
          while (i + 1 < s.length) {
            buffer.put(
              getCode(s.charAt(i)) * 45 + getCode(s.charAt(i + 1)),
              11
            );
            i += 2;
          }
          if (i < s.length) {
            buffer.put(getCode(s.charAt(i)), 6);
          }
        };
        var getCode = function(c) {
          if ("0" <= c && c <= "9") {
            return c.charCodeAt(0) - "0".charCodeAt(0);
          } else if ("A" <= c && c <= "Z") {
            return c.charCodeAt(0) - "A".charCodeAt(0) + 10;
          } else {
            switch (c) {
              case " ":
                return 36;
              case "$":
                return 37;
              case "%":
                return 38;
              case "*":
                return 39;
              case "+":
                return 40;
              case "-":
                return 41;
              case ".":
                return 42;
              case "/":
                return 43;
              case ":":
                return 44;
              default:
                throw "illegal char :" + c;
            }
          }
        };
        return _this;
      };
      var qr8BitByte = function(data) {
        var _mode = QRMode.MODE_8BIT_BYTE;
        var _data = data;
        var _bytes = qrcode3.stringToBytes(data);
        var _this = {};
        _this.getMode = function() {
          return _mode;
        };
        _this.getLength = function(buffer) {
          return _bytes.length;
        };
        _this.write = function(buffer) {
          for (var i = 0; i < _bytes.length; i += 1) {
            buffer.put(_bytes[i], 8);
          }
        };
        return _this;
      };
      var qrKanji = function(data) {
        var _mode = QRMode.MODE_KANJI;
        var _data = data;
        var stringToBytes = qrcode3.stringToBytesFuncs["SJIS"];
        if (!stringToBytes) {
          throw "sjis not supported.";
        }
        !(function(c, code) {
          var test = stringToBytes(c);
          if (test.length != 2 || (test[0] << 8 | test[1]) != code) {
            throw "sjis not supported.";
          }
        })("\u53CB", 38726);
        var _bytes = stringToBytes(data);
        var _this = {};
        _this.getMode = function() {
          return _mode;
        };
        _this.getLength = function(buffer) {
          return ~~(_bytes.length / 2);
        };
        _this.write = function(buffer) {
          var data2 = _bytes;
          var i = 0;
          while (i + 1 < data2.length) {
            var c = (255 & data2[i]) << 8 | 255 & data2[i + 1];
            if (33088 <= c && c <= 40956) {
              c -= 33088;
            } else if (57408 <= c && c <= 60351) {
              c -= 49472;
            } else {
              throw "illegal char at " + (i + 1) + "/" + c;
            }
            c = (c >>> 8 & 255) * 192 + (c & 255);
            buffer.put(c, 13);
            i += 2;
          }
          if (i < data2.length) {
            throw "illegal char at " + (i + 1);
          }
        };
        return _this;
      };
      var byteArrayOutputStream = function() {
        var _bytes = [];
        var _this = {};
        _this.writeByte = function(b) {
          _bytes.push(b & 255);
        };
        _this.writeShort = function(i) {
          _this.writeByte(i);
          _this.writeByte(i >>> 8);
        };
        _this.writeBytes = function(b, off, len) {
          off = off || 0;
          len = len || b.length;
          for (var i = 0; i < len; i += 1) {
            _this.writeByte(b[i + off]);
          }
        };
        _this.writeString = function(s) {
          for (var i = 0; i < s.length; i += 1) {
            _this.writeByte(s.charCodeAt(i));
          }
        };
        _this.toByteArray = function() {
          return _bytes;
        };
        _this.toString = function() {
          var s = "";
          s += "[";
          for (var i = 0; i < _bytes.length; i += 1) {
            if (i > 0) {
              s += ",";
            }
            s += _bytes[i];
          }
          s += "]";
          return s;
        };
        return _this;
      };
      var base64EncodeOutputStream = function() {
        var _buffer = 0;
        var _buflen = 0;
        var _length = 0;
        var _base64 = "";
        var _this = {};
        var writeEncoded = function(b) {
          _base64 += String.fromCharCode(encode(b & 63));
        };
        var encode = function(n) {
          if (n < 0) {
          } else if (n < 26) {
            return 65 + n;
          } else if (n < 52) {
            return 97 + (n - 26);
          } else if (n < 62) {
            return 48 + (n - 52);
          } else if (n == 62) {
            return 43;
          } else if (n == 63) {
            return 47;
          }
          throw "n:" + n;
        };
        _this.writeByte = function(n) {
          _buffer = _buffer << 8 | n & 255;
          _buflen += 8;
          _length += 1;
          while (_buflen >= 6) {
            writeEncoded(_buffer >>> _buflen - 6);
            _buflen -= 6;
          }
        };
        _this.flush = function() {
          if (_buflen > 0) {
            writeEncoded(_buffer << 6 - _buflen);
            _buffer = 0;
            _buflen = 0;
          }
          if (_length % 3 != 0) {
            var padlen = 3 - _length % 3;
            for (var i = 0; i < padlen; i += 1) {
              _base64 += "=";
            }
          }
        };
        _this.toString = function() {
          return _base64;
        };
        return _this;
      };
      var base64DecodeInputStream = function(str) {
        var _str = str;
        var _pos = 0;
        var _buffer = 0;
        var _buflen = 0;
        var _this = {};
        _this.read = function() {
          while (_buflen < 8) {
            if (_pos >= _str.length) {
              if (_buflen == 0) {
                return -1;
              }
              throw "unexpected end of file./" + _buflen;
            }
            var c = _str.charAt(_pos);
            _pos += 1;
            if (c == "=") {
              _buflen = 0;
              return -1;
            } else if (c.match(/^\s$/)) {
              continue;
            }
            _buffer = _buffer << 6 | decode(c.charCodeAt(0));
            _buflen += 6;
          }
          var n = _buffer >>> _buflen - 8 & 255;
          _buflen -= 8;
          return n;
        };
        var decode = function(c) {
          if (65 <= c && c <= 90) {
            return c - 65;
          } else if (97 <= c && c <= 122) {
            return c - 97 + 26;
          } else if (48 <= c && c <= 57) {
            return c - 48 + 52;
          } else if (c == 43) {
            return 62;
          } else if (c == 47) {
            return 63;
          } else {
            throw "c:" + c;
          }
        };
        return _this;
      };
      var gifImage = function(width, height) {
        var _width = width;
        var _height = height;
        var _data = new Array(width * height);
        var _this = {};
        _this.setPixel = function(x, y, pixel) {
          _data[y * _width + x] = pixel;
        };
        _this.write = function(out) {
          out.writeString("GIF87a");
          out.writeShort(_width);
          out.writeShort(_height);
          out.writeByte(128);
          out.writeByte(0);
          out.writeByte(0);
          out.writeByte(0);
          out.writeByte(0);
          out.writeByte(0);
          out.writeByte(255);
          out.writeByte(255);
          out.writeByte(255);
          out.writeString(",");
          out.writeShort(0);
          out.writeShort(0);
          out.writeShort(_width);
          out.writeShort(_height);
          out.writeByte(0);
          var lzwMinCodeSize = 2;
          var raster = getLZWRaster(lzwMinCodeSize);
          out.writeByte(lzwMinCodeSize);
          var offset = 0;
          while (raster.length - offset > 255) {
            out.writeByte(255);
            out.writeBytes(raster, offset, 255);
            offset += 255;
          }
          out.writeByte(raster.length - offset);
          out.writeBytes(raster, offset, raster.length - offset);
          out.writeByte(0);
          out.writeString(";");
        };
        var bitOutputStream = function(out) {
          var _out = out;
          var _bitLength = 0;
          var _bitBuffer = 0;
          var _this2 = {};
          _this2.write = function(data, length) {
            if (data >>> length != 0) {
              throw "length over";
            }
            while (_bitLength + length >= 8) {
              _out.writeByte(255 & (data << _bitLength | _bitBuffer));
              length -= 8 - _bitLength;
              data >>>= 8 - _bitLength;
              _bitBuffer = 0;
              _bitLength = 0;
            }
            _bitBuffer = data << _bitLength | _bitBuffer;
            _bitLength = _bitLength + length;
          };
          _this2.flush = function() {
            if (_bitLength > 0) {
              _out.writeByte(_bitBuffer);
            }
          };
          return _this2;
        };
        var getLZWRaster = function(lzwMinCodeSize) {
          var clearCode = 1 << lzwMinCodeSize;
          var endCode = (1 << lzwMinCodeSize) + 1;
          var bitLength = lzwMinCodeSize + 1;
          var table = lzwTable();
          for (var i = 0; i < clearCode; i += 1) {
            table.add(String.fromCharCode(i));
          }
          table.add(String.fromCharCode(clearCode));
          table.add(String.fromCharCode(endCode));
          var byteOut = byteArrayOutputStream();
          var bitOut = bitOutputStream(byteOut);
          bitOut.write(clearCode, bitLength);
          var dataIndex = 0;
          var s = String.fromCharCode(_data[dataIndex]);
          dataIndex += 1;
          while (dataIndex < _data.length) {
            var c = String.fromCharCode(_data[dataIndex]);
            dataIndex += 1;
            if (table.contains(s + c)) {
              s = s + c;
            } else {
              bitOut.write(table.indexOf(s), bitLength);
              if (table.size() < 4095) {
                if (table.size() == 1 << bitLength) {
                  bitLength += 1;
                }
                table.add(s + c);
              }
              s = c;
            }
          }
          bitOut.write(table.indexOf(s), bitLength);
          bitOut.write(endCode, bitLength);
          bitOut.flush();
          return byteOut.toByteArray();
        };
        var lzwTable = function() {
          var _map = {};
          var _size = 0;
          var _this2 = {};
          _this2.add = function(key) {
            if (_this2.contains(key)) {
              throw "dup key:" + key;
            }
            _map[key] = _size;
            _size += 1;
          };
          _this2.size = function() {
            return _size;
          };
          _this2.indexOf = function(key) {
            return _map[key];
          };
          _this2.contains = function(key) {
            return typeof _map[key] != "undefined";
          };
          return _this2;
        };
        return _this;
      };
      var createDataURL = function(width, height, getPixel) {
        var gif = gifImage(width, height);
        for (var y = 0; y < height; y += 1) {
          for (var x = 0; x < width; x += 1) {
            gif.setPixel(x, y, getPixel(x, y));
          }
        }
        var b = byteArrayOutputStream();
        gif.write(b);
        var base64 = base64EncodeOutputStream();
        var bytes = b.toByteArray();
        for (var i = 0; i < bytes.length; i += 1) {
          base64.writeByte(bytes[i]);
        }
        base64.flush();
        return "data:image/gif;base64," + base64;
      };
      return qrcode3;
    })();
    !(function() {
      qrcode2.stringToBytesFuncs["UTF-8"] = function(s) {
        function toUTF8Array(str) {
          var utf8 = [];
          for (var i = 0; i < str.length; i++) {
            var charcode = str.charCodeAt(i);
            if (charcode < 128) utf8.push(charcode);
            else if (charcode < 2048) {
              utf8.push(
                192 | charcode >> 6,
                128 | charcode & 63
              );
            } else if (charcode < 55296 || charcode >= 57344) {
              utf8.push(
                224 | charcode >> 12,
                128 | charcode >> 6 & 63,
                128 | charcode & 63
              );
            } else {
              i++;
              charcode = 65536 + ((charcode & 1023) << 10 | str.charCodeAt(i) & 1023);
              utf8.push(
                240 | charcode >> 18,
                128 | charcode >> 12 & 63,
                128 | charcode >> 6 & 63,
                128 | charcode & 63
              );
            }
          }
          return utf8;
        }
        return toUTF8Array(s);
      };
    })();
    (function(factory) {
      if (typeof define === "function" && define.amd) {
        define([], factory);
      } else if (typeof exports === "object") {
        module.exports = factory();
      }
    })(function() {
      return qrcode2;
    });
  }
});

// src/beit-nhar-8/arrow-editor.js
var import_qrcode_generator = __toESM(require_qrcode(), 1);

// src/beit-nhar-8/lan-network.js
function selectLanAddress(addresses, index = 0) {
  if (!Array.isArray(addresses) || addresses.length === 0) return null;
  const selectedIndex = Number.isInteger(index) && index >= 0 && index < addresses.length ? index : 0;
  return addresses[selectedIndex];
}
async function copyLanUrl(text, clipboard, documentRef) {
  try {
    await clipboard.writeText(text);
    return true;
  } catch {
    try {
      const field = documentRef.createElement("textarea");
      field.value = text;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      documentRef.body.appendChild(field);
      field.select();
      const copied = documentRef.execCommand("copy");
      field.remove();
      return copied;
    } catch {
      return false;
    }
  }
}

// src/beit-nhar-8/editor-actions.js
function sceneIdBase(filename) {
  return String(filename || "scene").normalize("NFKD").toLowerCase().replace(/\.[^.]+$/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "scene";
}
function allocateSceneId(filename, takenIds) {
  const base = sceneIdBase(filename);
  let id = base;
  let suffix = 2;
  while (takenIds.has(id)) id = `${base}-${suffix++}`;
  takenIds.add(id);
  return id;
}
function sceneNameFromFilename(filename) {
  return String(filename || "\u0645\u0634\u0647\u062F \u062C\u062F\u064A\u062F").replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim() || "\u0645\u0634\u0647\u062F \u062C\u062F\u064A\u062F";
}
function buildSceneObject({
  id,
  name,
  panorama,
  thumbnail,
  sceneSettings,
  cloneSettings = (value) => value
}) {
  return {
    id,
    name,
    panorama,
    thumbnail,
    initialView: { yaw: "0deg", pitch: "0deg", zoom: 50 },
    viewSettings: cloneSettings(sceneSettings),
    links: []
  };
}
function isAddableUnusedImage(image, usedPanoramaUrls) {
  return !!image && !!image.valid && !!image.hasThumbnail && !usedPanoramaUrls.has(image.url);
}
function countAddableUnusedImages(images, usedPanoramaUrls) {
  const used = usedPanoramaUrls instanceof Set ? usedPanoramaUrls : new Set(usedPanoramaUrls);
  let count = 0;
  for (const image of images || []) {
    if (isAddableUnusedImage(image, used)) count += 1;
  }
  return count;
}
function buildUnusedSceneAdditions({
  images,
  usedPanoramaUrls,
  existingSceneIds,
  sceneSettings,
  cloneSettings = (value) => value
}) {
  const used = new Set(usedPanoramaUrls);
  const taken = new Set(existingSceneIds);
  const additions = [];
  for (const image of images || []) {
    if (!isAddableUnusedImage(image, used)) continue;
    additions.push(
      buildSceneObject({
        id: allocateSceneId(image.name, taken),
        name: sceneNameFromFilename(image.name),
        panorama: image.url,
        thumbnail: image.thumbnail,
        sceneSettings,
        cloneSettings
      })
    );
    used.add(image.url);
  }
  return additions;
}
function createSaveRevisionTracker(initialSavedRevision = null) {
  let sequence = 0;
  let queued = null;
  let saved = initialSavedRevision;
  return {
    get savedRevision() {
      return saved;
    },
    get queuedRevision() {
      return queued;
    },
    /** يثبّت خط الأساس المحفوظ (عند الإقلاع من مسودة الخادم أو بعد النشر). */
    seedSaved(serialized) {
      saved = serialized;
    },
    isSaved(serialized) {
      return saved !== null && serialized === saved;
    },
    isQueued(serialized) {
      return queued !== null && serialized === queued;
    },
    /** يبدأ محاولة حفظ جديدة: يسجّل أحدث نسخة مُدرجة ويعيد معرّف تسلسلها. */
    beginSave(serialized) {
      queued = serialized;
      sequence += 1;
      return sequence;
    },
    /** هل هذا المعرّف التسلسلي لا يزال الأحدث؟ (لتجاهل الاستجابات المتأخرة) */
    isCurrent(seq) {
      return seq === sequence;
    },
    /**
     * يؤكّد نجاح حفظ نسخة. يمسح حالة "غير محفوظ" فقط إذا كان هذا التأكيد
     * للأحدث؛ وإلا يتجاهله ويعيد false. يعيد true عند التطبيق الفعلي.
     */
    confirmSave(seq, serialized) {
      if (seq !== sequence) return false;
      saved = serialized;
      return true;
    },
    /** النسخة الحالية غير محفوظة إن اختلفت عن آخر نسخة أكّدها الخادم. */
    isDirty(currentSerialized) {
      return currentSerialized !== saved;
    }
  };
}

// src/beit-nhar-8/arrow-editor.js
var LOOPBACK_EDITOR_HOSTS = ["localhost", "127.0.0.1", "0.0.0.0", "::1"];
var isLoopbackHostname = (hostname = location.hostname) => LOOPBACK_EDITOR_HOSTS.includes(hostname);
var isPrivateLanHostname = (hostname = location.hostname) => /^(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})$/.test(hostname);
var isLocalEditorHostname = (hostname = location.hostname) => isLoopbackHostname(hostname) || isPrivateLanHostname(hostname);
function buildQrSvg(text) {
  const qr = (0, import_qrcode_generator.default)(0, "M");
  qr.addData(text);
  qr.make();
  const count = qr.getModuleCount();
  const margin = 4;
  const size = count + margin * 2;
  let cells = "";
  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (qr.isDark(row, col)) cells += `<rect x="${col + margin}" y="${row + margin}" width="1" height="1"/>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="\u0631\u0645\u0632 QR \u0644\u0641\u062A\u062D \u0631\u0627\u0628\u0637 \u0645\u062D\u0631\u0631 \u0627\u0644\u0634\u0628\u0643\u0629 \u0627\u0644\u0645\u062D\u0644\u064A\u0629"><rect width="${size}" height="${size}" fill="#ffffff"/><g fill="#000000">${cells}</g></svg>`;
}
var CSS_HREF = "./arrow-editor.css";
var INITIAL_VIEWS_KEY = "saffha:beit-nhar-8:initial-views";
var HOTSPOTS_KEY = "saffha:beit-nhar-8:hotspots";
var SCENE_SETTINGS_KEY = "saffha:beit-nhar-8:scene-settings";
var NADIR_SETTINGS_KEY = "saffha:beit-nhar-8:nadir-cover";
var FILMSTRIP_SETTINGS_KEY = "saffha:beit-nhar-8:filmstrip";
var DRAFT_CONFIG_KEY = "saffha:beit-nhar-8:draft-config-v1";
var DRAFT_SNAPSHOTS_KEY = "saffha:beit-nhar-8:draft-snapshots-v1";
var DRAFT_SNAPSHOT_LIMIT = 15;
var EDITOR_ACCORDION_KEY = "saffha:beit-nhar-8:editor-accordion-v1";
var EDITOR_TAB_KEY = "saffha:beit-nhar-8:editor-tab-v1";
var EDITOR_WIDTH_KEY = "saffha:beit-nhar-8:editor-width-v1";
var EDITOR_COLLAPSED_KEY = "saffha:beit-nhar-8:editor-collapsed-v1";
var EDITOR_WIDTH_DEFAULT = 380;
var EDITOR_WIDTH_MIN = 320;
var EDITOR_WIDTH_MAX = 560;
var EDITOR_COLLAPSED_WIDTH = 52;
var EDITOR_DOCK_BREAKPOINT = 1040;
var EDITOR_MIN_VIEWER_WIDTH = 640;
var ACCORDION_SECTIONS = [
  { id: "publish", label: "\u0627\u0644\u0646\u0634\u0631 \u0648\u0627\u0644\u0641\u062D\u0635", open: true },
  { id: "validation", label: "\u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u062C\u0648\u0644\u0629", open: true },
  { id: "connectivity", label: "\u062A\u0631\u0627\u0628\u0637 \u0627\u0644\u0645\u0634\u0627\u0647\u062F", open: true },
  { id: "current-scene", label: "\u0627\u0644\u0645\u0634\u0647\u062F \u0627\u0644\u062D\u0627\u0644\u064A", open: true },
  { id: "hotspots", label: "\u0627\u0644\u0646\u0642\u0627\u0637 \u0627\u0644\u062A\u0641\u0627\u0639\u0644\u064A\u0629", open: true },
  { id: "appearance", label: "\u0645\u0638\u0647\u0631 \u0627\u0644\u0646\u0642\u0637\u0629", open: true },
  { id: "destination", label: "\u0627\u0644\u0648\u062C\u0647\u0629 \u0648\u0627\u062A\u062C\u0627\u0647 \u0627\u0644\u0648\u0635\u0648\u0644", open: true },
  { id: "scene-view", label: "\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0639\u0631\u0636 \u0627\u0644\u0645\u0634\u0647\u062F", open: true },
  { id: "thumbnail", label: "\u0635\u0648\u0631\u0629 \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u0633\u0641\u0644\u064A", open: true },
  { id: "filmstrip", label: "\u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u0633\u0641\u0644\u064A \u0648\u062A\u0631\u0642\u064A\u0645 \u0627\u0644\u0645\u0634\u0627\u0647\u062F", open: true },
  { id: "tiles", label: "Tiles", open: true },
  { id: "images", label: "\u0627\u0644\u0635\u0648\u0631 \u0648\u0627\u0644\u0645\u0634\u0627\u0647\u062F", open: true },
  { id: "nadir", label: "\u063A\u0637\u0627\u0621 \u0623\u0633\u0641\u0644 \u0627\u0644\u0635\u0648\u0631\u0629", open: true },
  { id: "technical", label: "\u0623\u062F\u0648\u0627\u062A \u062A\u0642\u0646\u064A\u0629", open: true }
];
var EDITOR_TABS = [
  { id: "edit", label: "\u0627\u0644\u062A\u062D\u0631\u064A\u0631", sections: ["current-scene", "hotspots", "destination", "appearance"] },
  { id: "scenes", label: "\u0627\u0644\u0645\u0634\u0627\u0647\u062F", sections: ["scene-view", "thumbnail", "filmstrip", "nadir"] },
  { id: "assets", label: "\u0627\u0644\u0635\u0648\u0631 \u0648\u0627\u0644\u0645\u0644\u0641\u0627\u062A", sections: ["tiles", "images"] },
  { id: "inspection", label: "\u0627\u0644\u0641\u062D\u0635", sections: ["publish", "validation", "connectivity", "technical"] }
];
var DEFAULT_SCENE_SETTINGS = Object.freeze({
  zoom: { initial: 50, min: 0, max: 100 },
  pitchLimit: { enabled: false, up: 90, down: 90 },
  levelCorrection: { pitch: 0, roll: 0 },
  verticalAlign: 0
});
var HOTSPOT_VARIANTS = [
  { id: "ring", label: "\u062D\u0644\u0642\u0629 \u0646\u0627\u0628\u0636\u0629" },
  { id: "filled", label: "\u062F\u0627\u0626\u0631\u0629 \u0645\u0645\u062A\u0644\u0626\u0629" },
  { id: "pin", label: "\u062F\u0628\u0648\u0633 \u0645\u0648\u0642\u0639" },
  { id: "door", label: "\u0628\u0648\u0627\u0628\u0629" }
];
var toDeg = (rad) => +(rad * 180 / Math.PI).toFixed(2);
var norm360 = (d) => +((d % 360 + 360) % 360).toFixed(2);
var normaliseHotspotPosition = (yaw, pitch) => ({
  yaw: +((yaw % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2)).toFixed(6),
  pitch: +Math.max(-Math.PI / 2, Math.min(Math.PI / 2, pitch)).toFixed(6)
});
var hotspotPositionDegrees = (value, wrap = false) => {
  const degrees = typeof value === "string" && value.includes("deg") ? Number.parseFloat(value) : toDeg(Number(value));
  return wrap ? norm360(degrees) : degrees;
};
var escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[char]);
var clampHotspotAngle = (value) => {
  const angle = Number(value);
  return Number.isFinite(angle) ? Math.min(HOTSPOT_ANGLE_MAX, Math.max(0, angle)) : 0;
};
function isRecoverableDraft(draft) {
  return !!draft && typeof draft === "object" && Array.isArray(draft.scenes) && draft.scenes.length > 0 && draft.scenes.every((scene) => scene && typeof scene.id === "string") && !!draft.tourSettings && typeof draft.tourSettings === "object";
}
function extractImportedDraft(parsed) {
  if (isRecoverableDraft(parsed)) return { format: "raw", draft: parsed };
  if (parsed && typeof parsed === "object") {
    for (const key of ["config", "draft", "tour", "data"]) {
      if (isRecoverableDraft(parsed[key])) return { format: "wrapped", draft: parsed[key] };
    }
  }
  return { format: "unknown", draft: null };
}
function unsafeImportedAssetPaths(draft) {
  const bad = [];
  const unsafe = (value, prefix) => typeof value !== "string" || value.includes("..") || value.includes("\\") || !value.startsWith(prefix);
  for (const scene of Array.isArray(draft?.scenes) ? draft.scenes : []) {
    const id = typeof scene?.id === "string" ? scene.id : "?";
    if (unsafe(scene?.panorama, "/images/beit-nhar-8/")) bad.push(`${id}.panorama`);
    if (unsafe(scene?.thumbnail, "/images/beit-nhar-8/")) bad.push(`${id}.thumbnail`);
    if (scene?.tiles?.manifest != null && unsafe(scene.tiles.manifest, "/images/beit-nhar-8/tiles/")) {
      bad.push(`${id}.tiles.manifest`);
    }
  }
  return bad;
}
function loadDraftConfiguration() {
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_CONFIG_KEY) || "null");
    if (isRecoverableDraft(draft)) return draft;
  } catch {
  }
  try {
    const snapshots = JSON.parse(localStorage.getItem(DRAFT_SNAPSHOTS_KEY) || "[]");
    if (!Array.isArray(snapshots)) return null;
    for (let index = snapshots.length - 1; index >= 0; index -= 1) {
      const draft = snapshots[index]?.draft ?? snapshots[index];
      if (isRecoverableDraft(draft)) return draft;
    }
  } catch {
  }
  return null;
}
async function loadServerDraftConfiguration() {
  if (!isLocalEditorHostname(location.hostname)) return null;
  try {
    const response = await fetch("/__beit-nhar-8/draft", {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store"
    });
    if (!response.ok) return null;
    const result = await response.json();
    return isRecoverableDraft(result?.config) ? result.config : null;
  } catch {
    return null;
  }
}
function persistDraftConfiguration(config) {
  const serialized = JSON.stringify(config);
  try {
    const previousSerialized = localStorage.getItem(DRAFT_CONFIG_KEY);
    localStorage.setItem(DRAFT_CONFIG_KEY, serialized);
    try {
      const stored = JSON.parse(localStorage.getItem(DRAFT_SNAPSHOTS_KEY) || "[]");
      const snapshots = Array.isArray(stored) ? stored.filter((item) => isRecoverableDraft(item?.draft)) : [];
      const appendSnapshot = (draftSerialized) => {
        if (!draftSerialized) return;
        try {
          const draft = JSON.parse(draftSerialized);
          if (!isRecoverableDraft(draft)) return;
          if (JSON.stringify(snapshots.at(-1)?.draft) !== draftSerialized) {
            snapshots.push({ timestamp: (/* @__PURE__ */ new Date()).toISOString(), draft });
          }
        } catch {
        }
      };
      appendSnapshot(previousSerialized);
      appendSnapshot(serialized);
      localStorage.setItem(DRAFT_SNAPSHOTS_KEY, JSON.stringify(snapshots.slice(-DRAFT_SNAPSHOT_LIMIT)));
    } catch {
    }
    return true;
  } catch {
    return false;
  }
}
function viewerSafeLinks(model, nodeId) {
  return cloneTourConfiguration(model.listLinks(nodeId).filter((link) => link && link.nodeId !== nodeId && model.getNode(link.nodeId) && link.position && link.position.yaw != null && link.position.pitch != null));
}
function viewerSafeNodes(model) {
  return model.nodes.map((node) => ({
    ...cloneTourConfiguration(node),
    links: viewerSafeLinks(model, node.id)
  }));
}
function applyDraftConfiguration(config, nodes, tourSettings) {
  const copy = cloneTourConfiguration(config);
  const draftScenes = new Map(copy.scenes.map((scene) => [scene.id, scene]));
  for (const node of nodes) {
    const draft = draftScenes.get(node.id);
    if (!draft) continue;
    for (const key of [
      "name",
      "panorama",
      "thumbnail",
      "panoData",
      "initialView",
      "sceneView",
      "thumbnailView",
      "viewSettings",
      "nadirCover",
      "links",
      "sphereCorrection"
    ]) {
      delete node[key];
    }
    Object.assign(node, draft);
  }
  for (const key of Object.keys(tourSettings)) delete tourSettings[key];
  Object.assign(tourSettings, copy.tourSettings);
}
function loadInitialViews(nodes) {
  try {
    const saved = JSON.parse(localStorage.getItem(INITIAL_VIEWS_KEY) || "{}");
    for (const node of nodes) {
      if (saved[node.id]) node.initialView = saved[node.id];
    }
  } catch {
  }
}
function persistInitialViews(nodes) {
  try {
    const saved = Object.fromEntries(
      nodes.filter((node) => node.initialView).map((node) => [node.id, node.initialView])
    );
    localStorage.setItem(INITIAL_VIEWS_KEY, JSON.stringify(saved));
  } catch {
  }
}
function loadHotspots(nodes) {
  try {
    const saved = JSON.parse(localStorage.getItem(HOTSPOTS_KEY) || "null");
    if (!saved) return;
    for (const node of nodes) {
      if (Array.isArray(saved[node.id])) node.links = saved[node.id];
    }
  } catch {
  }
}
function persistHotspots(nodes) {
  try {
    const saved = Object.fromEntries(nodes.map((node) => [node.id, node.links || []]));
    localStorage.setItem(HOTSPOTS_KEY, JSON.stringify(saved));
  } catch {
  }
}
function normaliseSceneSettings(settings = {}) {
  const legacyPitch = settings.pitchLimit?.degrees;
  return {
    zoom: { ...DEFAULT_SCENE_SETTINGS.zoom, ...settings.zoom },
    pitchLimit: {
      enabled: settings.pitchLimit?.enabled ?? DEFAULT_SCENE_SETTINGS.pitchLimit.enabled,
      up: settings.pitchLimit?.up ?? legacyPitch ?? DEFAULT_SCENE_SETTINGS.pitchLimit.up,
      down: settings.pitchLimit?.down ?? legacyPitch ?? DEFAULT_SCENE_SETTINGS.pitchLimit.down
    },
    levelCorrection: {
      ...DEFAULT_SCENE_SETTINGS.levelCorrection,
      ...settings.levelCorrection
    },
    verticalAlign: settings.verticalAlign ?? DEFAULT_SCENE_SETTINGS.verticalAlign
  };
}
function loadSceneSettings(nodes) {
  try {
    const saved = JSON.parse(localStorage.getItem(SCENE_SETTINGS_KEY) || "{}");
    for (const node of nodes) {
      if (saved[node.id]) node.viewSettings = normaliseSceneSettings(saved[node.id]);
    }
  } catch {
  }
}
function persistSceneSettings(nodes) {
  try {
    const saved = Object.fromEntries(
      nodes.filter((node) => node.viewSettings).map((node) => [node.id, normaliseSceneSettings(node.viewSettings)])
    );
    localStorage.setItem(SCENE_SETTINGS_KEY, JSON.stringify(saved));
  } catch {
  }
}
function isPartialPanorama(node) {
  const p = node?.panoData;
  return !!(p && typeof p === "object" && Number.isFinite(p.fullHeight) && Number.isFinite(p.croppedHeight) && p.croppedHeight < p.fullHeight);
}
function loadNadirSettings(nodes, tourSettings) {
  try {
    const saved = JSON.parse(localStorage.getItem(NADIR_SETTINGS_KEY) || "null");
    if (!saved) return;
    if (saved.global) Object.assign(tourSettings.nadirCover, saved.global);
    for (const node of nodes) {
      if (saved.scenes?.[node.id]) node.nadirCover = { ...saved.scenes[node.id] };
    }
  } catch {
  }
}
function persistNadirSettings(nodes, tourSettings) {
  try {
    const scenes = Object.fromEntries(
      nodes.filter((node) => node.nadirCover).map((node) => [node.id, node.nadirCover])
    );
    localStorage.setItem(
      NADIR_SETTINGS_KEY,
      JSON.stringify({ global: tourSettings.nadirCover, scenes })
    );
  } catch {
  }
}
function normaliseFilmstripSettings(nodes, settings = {}) {
  const nodeIds = nodes.map((node) => node.id);
  const savedOrder = Array.isArray(settings.order) ? settings.order : [];
  return {
    enabled: settings.enabled !== false,
    hidden: Array.isArray(settings.hidden) ? settings.hidden.filter((id) => nodeIds.includes(id)) : [],
    order: [
      ...savedOrder.filter((id, index) => nodeIds.includes(id) && savedOrder.indexOf(id) === index),
      ...nodeIds.filter((id) => !savedOrder.includes(id))
    ]
  };
}
function loadFilmstripSettings(nodes, tourSettings) {
  try {
    const saved = JSON.parse(localStorage.getItem(FILMSTRIP_SETTINGS_KEY) || "null");
    tourSettings.filmstrip = normaliseFilmstripSettings(
      nodes,
      saved || tourSettings.filmstrip
    );
  } catch {
    tourSettings.filmstrip = normaliseFilmstripSettings(nodes, tourSettings.filmstrip);
  }
}
function persistFilmstripSettings(nodes, tourSettings) {
  try {
    localStorage.setItem(
      FILMSTRIP_SETTINGS_KEY,
      JSON.stringify(normaliseFilmstripSettings(nodes, tourSettings.filmstrip))
    );
  } catch {
  }
}
function createTourModel(nodes, tourSettings, baseConfiguration) {
  const model = {
    nodes,
    getNode(id) {
      return nodes.find((n) => n.id === id) || null;
    },
    /** يعيد دائمًا مصفوفة — حتى لو لم يُعرَّف links في المشهد. */
    listLinks(nodeId) {
      const node = model.getNode(nodeId);
      if (!node) return [];
      if (!Array.isArray(node.links)) node.links = [];
      return node.links;
    },
    listNodeIds() {
      return nodes.map((n) => n.id);
    },
    replaceConfiguration(config) {
      const copy = cloneTourConfiguration(config);
      nodes.splice(0, nodes.length, ...copy.scenes);
      for (const key of Object.keys(tourSettings)) delete tourSettings[key];
      Object.assign(tourSettings, copy.tourSettings);
      return nodes;
    },
    /** وجهات ممكنة لرابط جديد (لواجهة الإضافة مستقبلًا). */
    availableTargets(nodeId) {
      return model.listNodeIds().filter((id) => id !== nodeId);
    },
    setLinkPosition(nodeId, index, position) {
      const links = model.listLinks(nodeId);
      const link = links[index];
      if (!link) return null;
      link.position = position;
      return link;
    },
    /** يغيّر الوجهة فقط؛ يبقي position وtargetView كما هما. */
    setLinkTarget(nodeId, index, targetNodeId) {
      const link = model.listLinks(nodeId)[index];
      if (!link || !model.getNode(targetNodeId)) return null;
      link.nodeId = targetNodeId;
      return link;
    },
    /* اتجاه الكاميرا بعد الوصول إلى المشهد الهدف.
     * يُخزَّن على الرابط المصدر في link.data.destinationView، ويُقرأ في
     * viewer.js عبر transitionOptions -> rotateTo.
     * منفصل تمامًا عن link.position لأن كل صورة لها أصل yaw مستقل. */
    getDestinationView(nodeId, index) {
      const data = model.listLinks(nodeId)[index]?.data;
      return data?.targetView ?? data?.destinationView ?? null;
    },
    setDestinationView(nodeId, index, view) {
      const link = model.listLinks(nodeId)[index];
      if (!link) return null;
      if (!link.data) link.data = {};
      link.data.targetView = view;
      delete link.data.destinationView;
      return link;
    },
    clearDestinationView(nodeId, index) {
      const link = model.listLinks(nodeId)[index];
      if (!link?.data) return false;
      delete link.data.targetView;
      delete link.data.destinationView;
      if (!Object.keys(link.data).length) delete link.data;
      return true;
    },
    getHotspotAppearance(nodeId, index) {
      const link = model.listLinks(nodeId)[index];
      const style = link?.data?.hotspotStyle || "filled";
      const ground = link?.data?.hotspotGround ?? true;
      return {
        style,
        size: link?.data?.hotspotSize || 34,
        ground,
        orientation: link?.data?.hotspotOrientation || (style === "ring" && ground ? "angled" : "vertical"),
        angle: clampHotspotAngle(
          link?.data?.hotspotAngle ?? (style === "ring" && ground ? 45 : 0)
        )
      };
    },
    setHotspotAppearance(nodeId, index, appearance) {
      const link = model.listLinks(nodeId)[index];
      if (!link) return null;
      if (!link.data) link.data = {};
      if (appearance.style) link.data.hotspotStyle = appearance.style;
      if (appearance.size) link.data.hotspotSize = appearance.size;
      if (typeof appearance.ground === "boolean") {
        link.data.hotspotGround = appearance.ground;
      }
      if (appearance.orientation) {
        link.data.hotspotOrientation = appearance.orientation;
      }
      if (typeof appearance.angle === "number") {
        link.data.hotspotAngle = clampHotspotAngle(appearance.angle);
      }
      return link;
    },
    listEditableNavigationHotspots() {
      const editable = [];
      for (const node of nodes) {
        if (!Array.isArray(node?.links)) continue;
        node.links.forEach((link, index) => {
          if (!link || typeof link !== "object" || Array.isArray(link)) return;
          if (typeof link.nodeId !== "string" || !model.getNode(link.nodeId)) return;
          if (!link.position || typeof link.position !== "object" || Array.isArray(link.position)) return;
          if (link.data != null && (typeof link.data !== "object" || Array.isArray(link.data))) return;
          if (link.data?.hotspotType != null && link.data.hotspotType !== "navigation") return;
          editable.push({ node, link, index });
        });
      }
      return editable;
    },
    applyHotspotSizeToAll(size) {
      const value = Math.min(90, Math.max(20, Number(size)));
      const hotspots = model.listEditableNavigationHotspots();
      for (const { link } of hotspots) {
        if (!link.data) link.data = {};
        link.data.hotspotSize = value;
      }
      return hotspots.length;
    },
    applyHotspotAngleToAll(angle) {
      const value = clampHotspotAngle(angle);
      const hotspots = model.listEditableNavigationHotspots();
      for (const { link } of hotspots) {
        if (!link.data) link.data = {};
        link.data.hotspotAngle = value;
      }
      return hotspots.length;
    },
    getInitialView(nodeId) {
      const node = model.getNode(nodeId);
      return node?.sceneView ?? node?.initialView ?? null;
    },
    setInitialView(nodeId, view) {
      const node = model.getNode(nodeId);
      if (!node) return null;
      node.sceneView = view;
      return view;
    },
    clearInitialView(nodeId) {
      const node = model.getNode(nodeId);
      if (!node?.sceneView && !node?.initialView) return false;
      delete node.sceneView;
      delete node.initialView;
      return true;
    },
    getSceneSettings(nodeId) {
      const node = model.getNode(nodeId);
      return normaliseSceneSettings(node?.viewSettings);
    },
    setSceneSettings(nodeId, settings) {
      const node = model.getNode(nodeId);
      if (!node) return null;
      const normalised = normaliseSceneSettings(settings);
      if (JSON.stringify(normalised) === JSON.stringify(DEFAULT_SCENE_SETTINGS)) {
        delete node.viewSettings;
      } else {
        node.viewSettings = normalised;
      }
      return normalised;
    },
    clearSceneSetting(nodeId, key) {
      const node = model.getNode(nodeId);
      if (!node) return null;
      const current = model.getSceneSettings(nodeId);
      current[key] = structuredClone(DEFAULT_SCENE_SETTINGS[key]);
      node.viewSettings = current;
      return current;
    },
    getGlobalNadir() {
      return tourSettings.nadirCover;
    },
    getFilmstripSettings() {
      return normaliseFilmstripSettings(nodes, tourSettings.filmstrip);
    },
    setFilmstripSettings(settings) {
      tourSettings.filmstrip = normaliseFilmstripSettings(nodes, {
        ...tourSettings.filmstrip,
        ...settings
      });
      return tourSettings.filmstrip;
    },
    setFilmstripOrder(order) {
      return model.setFilmstripSettings({ order });
    },
    getSceneNumbering() {
      return { enabled: true, prefixMode: "none", language: "auto", ...tourSettings.sceneNumbering };
    },
    setSceneNumbering(settings) {
      tourSettings.sceneNumbering = { ...model.getSceneNumbering(), ...settings };
      return tourSettings.sceneNumbering;
    },
    getSceneNadir(nodeId) {
      return model.getNode(nodeId)?.nadirCover ?? null;
    },
    setGlobalNadir(settings) {
      Object.assign(tourSettings.nadirCover, settings);
      return tourSettings.nadirCover;
    },
    setSceneNadir(nodeId, settings) {
      const node = model.getNode(nodeId);
      if (!node) return null;
      node.nadirCover = { ...node.nadirCover || {}, ...settings };
      for (const key of ["diameter", "mode", "color", "blurStrength", "feather"]) {
        if (settings[key] === null) delete node.nadirCover[key];
      }
      if (settings.disabled === false) delete node.nadirCover.disabled;
      if (!Object.keys(node.nadirCover).length) delete node.nadirCover;
      return node.nadirCover ?? null;
    },
    useGlobalNadirSettings(nodeId) {
      const node = model.getNode(nodeId);
      if (!node?.nadirCover) return false;
      for (const key of ["diameter", "mode", "color", "blurStrength", "feather"]) {
        delete node.nadirCover[key];
      }
      if (!Object.keys(node.nadirCover).length) delete node.nadirCover;
      return true;
    },
    /* جاهزة للاستخدام لاحقًا من واجهة الإضافة/الحذف — غير مستعملة الآن. */
    addLink(nodeId, targetNodeId, position, appearance = {}) {
      const links = model.listLinks(nodeId);
      links.push({
        nodeId: targetNodeId,
        position,
        data: {
          hotspotId: appearance.id,
          hotspotStyle: appearance.style || "filled",
          hotspotSize: appearance.size || 34,
          hotspotGround: appearance.ground ?? true,
          hotspotOrientation: appearance.orientation || "vertical",
          hotspotAngle: appearance.angle ?? 0
        }
      });
      return links.length - 1;
    },
    duplicateLink(nodeId, index, id, yawOffset = 5) {
      const links = model.listLinks(nodeId);
      const source = links[index];
      if (!source || !model.getNode(source.nodeId)) return -1;
      const duplicate = cloneTourConfiguration(source);
      if (!duplicate.data) duplicate.data = {};
      duplicate.data.hotspotId = id;
      const yaw = typeof source.position?.yaw === "number" ? source.position.yaw * 180 / Math.PI : Number.parseFloat(source.position?.yaw);
      const pitch = typeof source.position?.pitch === "number" ? source.position.pitch * 180 / Math.PI : Number.parseFloat(source.position?.pitch);
      if (!Number.isFinite(yaw) || !Number.isFinite(pitch)) return -1;
      duplicate.position = {
        yaw: `${norm360(yaw + yawOffset)}deg`,
        pitch: `${Math.min(90, Math.max(-90, pitch))}deg`
      };
      links.splice(index + 1, 0, duplicate);
      return index + 1;
    },
    removeLink(nodeId, index) {
      const links = model.listLinks(nodeId);
      if (index < 0 || index >= links.length) return false;
      links.splice(index, 1);
      return true;
    },
    addScene(scene) {
      if (model.getNode(scene.id)) return false;
      nodes.push(scene);
      model.setFilmstripOrder([...model.getFilmstripSettings().order, scene.id]);
      return true;
    },
    inboundLinks(nodeId) {
      return nodes.flatMap((node) => model.listLinks(node.id).filter((link) => link.nodeId === nodeId).map((link) => ({ sourceId: node.id, link })));
    },
    removeScene(nodeId) {
      const index = nodes.findIndex((node) => node.id === nodeId);
      if (index < 0 || nodes.length <= 1) return false;
      nodes.splice(index, 1);
      for (const node of nodes) node.links = model.listLinks(node.id).filter((link) => link.nodeId !== nodeId);
      model.setFilmstripOrder(model.getFilmstripSettings().order.filter((id) => id !== nodeId));
      return true;
    },
    toConfiguration() {
      const baseScenes = new Map(
        (baseConfiguration?.scenes || []).map((scene) => [scene.id, scene])
      );
      return {
        version: TOUR_CONFIG_VERSION,
        tourSettings: {
          filmstrip: cloneTourConfiguration(model.getFilmstripSettings()),
          nadirCover: cloneTourConfiguration(model.getGlobalNadir()),
          sceneNumbering: cloneTourConfiguration(model.getSceneNumbering())
        },
        scenes: nodes.map((node) => {
          const base = baseScenes.get(node.id) || node;
          return {
            id: node.id,
            name: node.name,
            panorama: node.panorama,
            thumbnail: node.thumbnail,
            ...base.panoData ? { panoData: cloneTourConfiguration(base.panoData) } : {},
            ...node.initialView ? { initialView: cloneTourConfiguration(node.initialView) } : {},
            ...node.sceneView ? { sceneView: cloneTourConfiguration(node.sceneView) } : {},
            ...node.thumbnailView ? { thumbnailView: cloneTourConfiguration(node.thumbnailView) } : {},
            ...node.viewSettings ? { viewSettings: normaliseSceneSettings(node.viewSettings) } : {},
            ...node.nadirCover ? { nadirCover: cloneTourConfiguration(node.nadirCover) } : {},
            ...node.tiles ? { tiles: cloneTourConfiguration(node.tiles) } : {},
            links: model.listLinks(node.id).map((link) => ({
              nodeId: link.nodeId,
              position: cloneTourConfiguration(link.position),
              ...link.data ? { data: cloneTourConfiguration(link.data) } : {}
            }))
          };
        })
      };
    },
    /** صيغة جاهزة للّصق داخل NODES في viewer.js */
    serializeNode(nodeId) {
      const node = model.getNode(nodeId);
      const links = model.listLinks(nodeId);
      const initial = model.getInitialView(nodeId);
      const initialLine = initial ? `${node?.sceneView ? "sceneView" : "initialView"}: { yaw: ${initial.yaw}, pitch: ${initial.pitch}, zoom: ${initial.zoom} },
    ` : "";
      const settings = node?.viewSettings ? normaliseSceneSettings(node.viewSettings) : null;
      const settingsLine = settings ? `viewSettings: { zoom: { initial: ${settings.zoom.initial}, min: ${settings.zoom.min}, max: ${settings.zoom.max} }, pitchLimit: { enabled: ${settings.pitchLimit.enabled}, up: ${settings.pitchLimit.up}, down: ${settings.pitchLimit.down} }, levelCorrection: { pitch: ${settings.levelCorrection.pitch}, roll: ${settings.levelCorrection.roll} }, verticalAlign: ${settings.verticalAlign} },
    ` : "";
      const nadirFields = node?.nadirCover ? [
        node.nadirCover.diameter != null ? `diameter: ${node.nadirCover.diameter}` : null,
        node.nadirCover.mode != null ? `mode: "${node.nadirCover.mode}"` : null,
        node.nadirCover.color != null ? `color: "${node.nadirCover.color}"` : null,
        node.nadirCover.blurStrength != null ? `blurStrength: ${node.nadirCover.blurStrength}` : null,
        node.nadirCover.feather != null ? `feather: ${node.nadirCover.feather}` : null,
        node.nadirCover.disabled != null ? `disabled: ${node.nadirCover.disabled}` : null
      ].filter(Boolean) : [];
      const nadirLine = nadirFields.length ? `nadirCover: { ${nadirFields.join(", ")} },
    ` : "";
      if (!links.length) return `${initialLine}${settingsLine}${nadirLine}links: [],`;
      const body = links.map((l) => {
        const view = l.data?.targetView || l.data?.destinationView;
        const appearance = {
          style: l.data?.hotspotStyle || "filled",
          size: l.data?.hotspotSize || 34,
          ground: l.data?.hotspotGround ?? true,
          orientation: l.data?.hotspotOrientation || ((l.data?.hotspotStyle || "filled") === "ring" && (l.data?.hotspotGround ?? true) ? "angled" : "vertical"),
          angle: l.data?.hotspotAngle ?? ((l.data?.hotspotStyle || "filled") === "ring" && (l.data?.hotspotGround ?? true) ? 45 : 0)
        };
        const dataLines = [
          l.data?.hotspotId ? `hotspotId: "${l.data.hotspotId}"` : null,
          l.data?.hotspotLabel ? `hotspotLabel: ${JSON.stringify(l.data.hotspotLabel)}` : null,
          l.data?.hotspotIcon ? `hotspotIcon: ${JSON.stringify(l.data.hotspotIcon)}` : null,
          view ? `targetView: { yaw: ${JSON.stringify(view.yaw)}, pitch: ${JSON.stringify(view.pitch)}, zoom: ${view.zoom} }` : null,
          `hotspotStyle: "${appearance.style}"`,
          `hotspotSize: ${appearance.size}`,
          `hotspotGround: ${appearance.ground}`,
          `hotspotOrientation: "${appearance.orientation}"`,
          `hotspotAngle: ${appearance.angle}`
        ].filter(Boolean);
        return `      {
        nodeId: "${l.nodeId}",
        position: { yaw: ${JSON.stringify(l.position.yaw)}, pitch: ${JSON.stringify(l.position.pitch)} },
        data: { ${dataLines.join(", ")} },
      },`;
      }).join("\n");
      return `${initialLine}${settingsLine}${nadirLine}links: [
${body}
    ],`;
    },
    serializeAll() {
      return `${JSON.stringify(model.toConfiguration(), null, 2)}
`;
    }
  };
  return model;
}
function createNavigationGuard(viewer, tour, onBlocked) {
  let allow = false;
  let previewing = false;
  viewer.addEventListener(
    "ready",
    () => {
      const original = tour.setCurrentNode.bind(tour);
      tour.setCurrentNode = (...args) => {
        if (!allow && !previewing) {
          onBlocked();
          return;
        }
        allow = false;
        return original(...args);
      };
    },
    { once: true }
  );
  return {
    /* fromLink مهم: المكوّن ينتقل عند نقر السهم عبر
     *   setCurrentNode(link.nodeId, null, link)
     * وهو ما يجعله يحسب rotateTo. تمريره هنا يجعل معاينة المحرر
     * مطابقة تمامًا لما يراه الزائر عند وصوله. */
    go(nodeId, fromLink = null) {
      allow = true;
      tour.setCurrentNode(nodeId, null, fromLink);
    },
    setPreviewing(value) {
      previewing = value;
    }
  };
}
function loadStyles() {
  if (document.querySelector("link[data-arrow-editor]")) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = CSS_HREF;
  link.setAttribute("data-arrow-editor", "");
  document.head.appendChild(link);
}
function loadAccordionState() {
  try {
    const value = JSON.parse(localStorage.getItem(EDITOR_ACCORDION_KEY) || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}
function organiseAccordionSections(panel) {
  const body = panel.querySelector(".ae-body");
  const saved = loadAccordionState();
  const savedKeys = new Set(Object.entries(saved).filter(([, value]) => typeof value === "boolean").map(([key]) => key));
  const definitions = new Map(ACCORDION_SECTIONS.map((section) => [section.id, section]));
  const sections = /* @__PURE__ */ new Map();
  const requiredOpenCounts = /* @__PURE__ */ new Map();
  let currentPanel = null;
  for (const node of [...body.children]) {
    const sectionId = node.dataset.sectionStart;
    if (sectionId) {
      const definition = definitions.get(sectionId);
      if (!definition) continue;
      let section = sections.get(sectionId);
      if (!section) {
        section = document.createElement("section");
        section.className = "ae-accordion";
        section.dataset.section = sectionId;
        const heading = document.createElement("h2");
        heading.className = "ae-accordion-heading";
        const button = document.createElement("button");
        const content = document.createElement("div");
        button.type = "button";
        button.className = "ae-accordion-toggle";
        button.id = `ae-section-${sectionId}-toggle`;
        button.setAttribute("aria-controls", `ae-section-${sectionId}-content`);
        button.innerHTML = `<span class="ae-accordion-label">${definition.label}</span><span class="ae-accordion-summary" aria-hidden="true"></span><span class="ae-accordion-indicator" aria-hidden="true"></span>`;
        content.className = "ae-accordion-content";
        content.id = `ae-section-${sectionId}-content`;
        content.setAttribute("role", "region");
        content.setAttribute("aria-labelledby", button.id);
        heading.appendChild(button);
        section.append(heading, content);
        body.insertBefore(section, node);
        sections.set(sectionId, { root: section, button, content });
      }
      currentPanel = sections.get(sectionId).content;
      if (node.classList.contains("ae-sep")) node.remove();
      else currentPanel.appendChild(node);
      continue;
    }
    if (currentPanel) currentPanel.appendChild(node);
  }
  const setOpen = (sectionId, open, { persist = true } = {}) => {
    const section = sections.get(sectionId);
    if (!section) return;
    if (persist) {
      saved[sectionId] = !!open;
      try {
        localStorage.setItem(EDITOR_ACCORDION_KEY, JSON.stringify(saved));
      } catch {
      }
      savedKeys.add(sectionId);
    }
    const visiblyOpen = (requiredOpenCounts.get(sectionId) || 0) > 0 || !!open;
    section.button.setAttribute("aria-expanded", String(visiblyOpen));
    section.content.hidden = !visiblyOpen;
    section.root.classList.toggle("is-open", visiblyOpen);
  };
  const preferredOpen = (sectionId) => savedKeys.has(sectionId) ? saved[sectionId] : true;
  const beginRequiredOpen = (sectionId) => {
    requiredOpenCounts.set(sectionId, (requiredOpenCounts.get(sectionId) || 0) + 1);
    setOpen(sectionId, true, { persist: false });
    let ended = false;
    return () => {
      if (ended) return;
      ended = true;
      const remaining = Math.max(0, (requiredOpenCounts.get(sectionId) || 1) - 1);
      if (remaining) requiredOpenCounts.set(sectionId, remaining);
      else requiredOpenCounts.delete(sectionId);
      setOpen(sectionId, preferredOpen(sectionId), { persist: false });
    };
  };
  const revealRequired = (sectionId) => setOpen(sectionId, true, { persist: false });
  const setSummary = (sectionId, text, title = text) => {
    const button = sections.get(sectionId)?.button;
    const summary = button?.querySelector(".ae-accordion-summary");
    if (!summary) return;
    summary.textContent = text || "";
    summary.title = title || "";
    summary.hidden = !text;
    button.setAttribute("aria-label", text ? `${definitions.get(sectionId)?.label}: ${title || text}` : definitions.get(sectionId)?.label || "\u0642\u0633\u0645");
  };
  for (const definition of ACCORDION_SECTIONS) {
    setOpen(definition.id, savedKeys.has(definition.id) ? saved[definition.id] : true, { persist: false });
  }
  for (const [sectionId, section] of sections) {
    section.button.addEventListener("click", () => {
      const requestedOpen = section.button.getAttribute("aria-expanded") !== "true";
      setOpen(sectionId, requestedOpen);
      if ((requiredOpenCounts.get(sectionId) || 0) > 0 && !requestedOpen) {
        setOpen(sectionId, true, { persist: false });
      }
    });
  }
  return { sections, saved, savedKeys, setOpen, beginRequiredOpen, revealRequired, setSummary };
}
function organiseEditorTabs(panel, accordion) {
  const body = panel.querySelector(".ae-body");
  const tablist = document.createElement("div");
  tablist.className = "ae-tabs";
  tablist.setAttribute("role", "tablist");
  tablist.setAttribute("aria-label", "\u0623\u0642\u0633\u0627\u0645 \u0645\u062D\u0631\u0631 \u0627\u0644\u062C\u0648\u0644\u0629");
  panel.insertBefore(tablist, body);
  const tabs = /* @__PURE__ */ new Map();
  const panels = /* @__PURE__ */ new Map();
  for (const definition of EDITOR_TABS) {
    const tab = document.createElement("button");
    const tabPanel = document.createElement("div");
    tab.type = "button";
    tab.className = "ae-tab";
    tab.id = `ae-tab-${definition.id}`;
    tab.dataset.tab = definition.id;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", `ae-tabpanel-${definition.id}`);
    tab.textContent = definition.label;
    tabPanel.className = "ae-tabpanel";
    tabPanel.id = `ae-tabpanel-${definition.id}`;
    tabPanel.dataset.tabPanel = definition.id;
    tabPanel.setAttribute("role", "tabpanel");
    tabPanel.setAttribute("aria-labelledby", tab.id);
    tabPanel.tabIndex = 0;
    tablist.appendChild(tab);
    body.appendChild(tabPanel);
    tabs.set(definition.id, tab);
    panels.set(definition.id, tabPanel);
    for (const sectionId of definition.sections) {
      const section = accordion.sections.get(sectionId)?.root;
      if (section) tabPanel.appendChild(section);
    }
  }
  let storedTab = null;
  try {
    storedTab = localStorage.getItem(EDITOR_TAB_KEY);
  } catch {
  }
  let activeTab = tabs.has(storedTab) ? storedTab : "edit";
  const activate = (tabId, { persist = true, focus = false } = {}) => {
    if (!tabs.has(tabId)) tabId = "edit";
    activeTab = tabId;
    for (const [id, tab] of tabs) {
      const selected = id === tabId;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels.get(id).hidden = !selected;
    }
    if (persist) {
      try {
        localStorage.setItem(EDITOR_TAB_KEY, tabId);
      } catch {
      }
    }
    panel.dispatchEvent(new CustomEvent("ae-tab-change", { detail: { tabId } }));
    if (focus) tabs.get(tabId).focus();
  };
  tablist.addEventListener("click", (event) => {
    const tab = event.target.closest('[role="tab"]');
    if (tab) activate(tab.dataset.tab);
  });
  tablist.addEventListener("keydown", (event) => {
    const tab = event.target.closest('[role="tab"]');
    if (!tab) return;
    const ordered = EDITOR_TABS.map(({ id }) => tabs.get(id));
    const index = ordered.indexOf(tab);
    let target = null;
    if (event.key === "ArrowLeft") target = ordered[(index + 1) % ordered.length];
    else if (event.key === "ArrowRight") target = ordered[(index - 1 + ordered.length) % ordered.length];
    else if (event.key === "Home") target = ordered[0];
    else if (event.key === "End") target = ordered.at(-1);
    else if ((event.key === "Enter" || event.key === " ") && tab.dataset.tab) {
      event.preventDefault();
      activate(tab.dataset.tab);
      return;
    }
    if (target) {
      event.preventDefault();
      target.focus();
    }
  });
  activate(activeTab, { persist: false });
  return { activate, tabs, panels, get activeTab() {
    return activeTab;
  } };
}
function createPanel({
  viewer,
  tour,
  model,
  nav,
  nadirCover,
  sceneFilmstrip,
  publishedConfig,
  draftSource = "none"
}) {
  let selectedIndex = 0;
  let selectedHotspotId = null;
  let hotspotVariant = "filled";
  let hotspotSize = 34;
  let ringOnGround = true;
  let hotspotOrientation = "vertical";
  let hotspotAngle = 0;
  let previewing = false;
  let lastPublishedConfiguration = cloneTourConfiguration(publishedConfig);
  const verticalBaseY = new Map(
    model.nodes.map((node) => {
      const p = node.panoData;
      const free = p && Number.isFinite(p.fullHeight) && Number.isFinite(p.croppedHeight) ? p.fullHeight - p.croppedHeight : 0;
      return [node.id, Number.isFinite(p?.croppedY) ? p.croppedY : free / 2];
    })
  );
  const panel = document.createElement("div");
  panel.id = "arrow-editor";
  panel.dir = "rtl";
  panel.innerHTML = `
    <div class="ae-resize-handle" data-ae="resize-handle" role="separator" aria-orientation="vertical"
      aria-label="\u062A\u063A\u064A\u064A\u0631 \u0639\u0631\u0636 \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u062C\u0627\u0646\u0628\u064A\u061B \u0627\u0644\u0633\u0647\u0645 \u0627\u0644\u0623\u064A\u0633\u0631 \u064A\u0632\u064A\u062F \u0627\u0644\u0639\u0631\u0636 \u0648\u0627\u0644\u0633\u0647\u0645 \u0627\u0644\u0623\u064A\u0645\u0646 \u064A\u0646\u0642\u0635\u0647"
      title="\u0627\u0633\u062D\u0628 \u064A\u0633\u0627\u0631\u064B\u0627 \u0644\u0632\u064A\u0627\u062F\u0629 \u0627\u0644\u0639\u0631\u0636 \u0648\u064A\u0645\u064A\u0646\u064B\u0627 \u0644\u062A\u0642\u0644\u064A\u0644\u0647\u060C \u0648\u0627\u0646\u0642\u0631 \u0645\u0631\u062A\u064A\u0646 \u0644\u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0636\u0628\u0637" tabindex="0"></div>
    <div class="ae-head">
      <div class="ae-head-context">
        <b data-ae="header-scene">\u0627\u0644\u0645\u0634\u0647\u062F: \u2014</b>
        <span data-ae="header-hotspot">\u0644\u0627 \u062A\u0648\u062C\u062F \u0646\u0642\u0637\u0629 \u0645\u062D\u062F\u062F\u0629</span>
        <span class="ae-save-status" data-ae="save-status" data-state="unsaved">\u062A\u063A\u064A\u064A\u0631\u0627\u062A \u063A\u064A\u0631 \u0645\u062D\u0641\u0648\u0638\u0629</span>
      </div>
      <div class="ae-head-actions">
        <button type="button" data-ae="undo" disabled>\u062A\u0631\u0627\u062C\u0639</button>
        <button type="button" data-ae="redo" disabled>\u0625\u0639\u0627\u062F\u0629</button>
        <button type="button" data-ae="save-retry" hidden>\u0625\u0639\u0627\u062F\u0629 \u0645\u062D\u0627\u0648\u0644\u0629 \u0627\u0644\u062D\u0641\u0638</button>
        <button type="button" data-ae="preview">\u0645\u0639\u0627\u064A\u0646\u0629 \u0627\u0644\u062C\u0648\u0644\u0629</button>
        <button type="button" class="ae-min" title="\u062A\u0635\u063A\u064A\u0631 \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u062C\u0627\u0646\u0628\u064A" aria-label="\u062A\u0635\u063A\u064A\u0631 \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u062C\u0627\u0646\u0628\u064A" aria-expanded="true" aria-controls="ae-editor-body">\u2212</button>
      </div>
    </div>
    <div class="ae-rail" data-ae="rail" aria-label="\u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u062C\u0627\u0646\u0628\u064A \u0627\u0644\u0645\u0635\u063A\u0651\u0631">
      <button type="button" class="ae-rail-expand" data-ae="rail-expand" aria-label="\u062A\u0648\u0633\u064A\u0639 \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u062C\u0627\u0646\u0628\u064A" title="\u062A\u0648\u0633\u064A\u0639 \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u062C\u0627\u0646\u0628\u064A">\u2039</button>
      <span class="ae-rail-save" data-ae="rail-save" data-state="unsaved" role="status" aria-label="\u062A\u063A\u064A\u064A\u0631\u0627\u062A \u063A\u064A\u0631 \u0645\u062D\u0641\u0648\u0638\u0629" title="\u062A\u063A\u064A\u064A\u0631\u0627\u062A \u063A\u064A\u0631 \u0645\u062D\u0641\u0648\u0638\u0629">\u25CF</span>
      <span class="ae-rail-tab" data-ae="rail-tab" aria-label="\u0627\u0644\u0642\u0633\u0645 \u0627\u0644\u0646\u0634\u0637: \u0627\u0644\u062A\u062D\u0631\u064A\u0631" title="\u0627\u0644\u0642\u0633\u0645 \u0627\u0644\u0646\u0634\u0637: \u0627\u0644\u062A\u062D\u0631\u064A\u0631">\u062A</span>
      <span class="ae-rail-validation" data-ae="rail-validation" aria-label="\u0644\u0627 \u062A\u0648\u062C\u062F \u0623\u062E\u0637\u0627\u0621 \u062A\u062D\u0642\u0642" title="\u0644\u0627 \u062A\u0648\u062C\u062F \u0623\u062E\u0637\u0627\u0621 \u062A\u062D\u0642\u0642" hidden>0</span>
    </div>
    <p class="ae-note ae-global-note" data-ae="note" role="status" aria-live="polite"></p>
    <div class="ae-body" id="ae-editor-body">
      <div class="ae-publish-box" data-section-start="publish">
        <div class="ae-draft-safety-status" data-ae="draft-safety-status" data-state="saving" role="status">\u062C\u0627\u0631\u064D \u062D\u0641\u0638 \u0627\u0644\u0645\u0633\u0648\u062F\u0629\u2026</div>
        <div class="ae-draft-state" data-ae="draft-state">\u062C\u0627\u0631\u064D \u0641\u062D\u0635 \u0627\u0644\u0645\u0633\u0648\u062F\u0629\u2026</div>
        <div class="ae-actions">
          <button type="button" data-ae="validate-tour">\u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u062C\u0648\u0644\u0629</button>
          <button type="button" data-ae="download-backup">\u062A\u0646\u0632\u064A\u0644 \u0646\u0633\u062E\u0629 \u0627\u062D\u062A\u064A\u0627\u0637\u064A\u0629</button>
          <button type="button" data-ae="import-backup">\u0627\u0633\u062A\u064A\u0631\u0627\u062F \u0646\u0633\u062E\u0629 \u0627\u062D\u062A\u064A\u0627\u0637\u064A\u0629</button>
          <input type="file" data-ae="import-file" accept="application/json,.json" hidden>
          <button type="button" data-ae="open-network">\u0641\u062A\u062D \u0639\u0644\u0649 \u0627\u0644\u0647\u0627\u062A\u0641 \xB7 \u0631\u0645\u0632 QR</button>
          <button type="button" data-ae="refresh-editor">\u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0635\u0641\u062D\u0629</button>
          <button type="button" class="ae-publish-button" data-ae="publish">\u0646\u0634\u0631 \u0627\u0644\u062A\u063A\u064A\u064A\u0631\u0627\u062A</button>
          <button type="button" class="ae-button--danger" data-ae="restore-published">\u0627\u0633\u062A\u0639\u0627\u062F\u0629 \u0627\u0644\u0646\u0633\u062E\u0629 \u0627\u0644\u0645\u0646\u0634\u0648\u0631\u0629</button>
        </div>
        <p class="ae-hint" data-ae="publish-help"></p>
        <p class="ae-publish-status" data-ae="publish-status" role="status"></p>
      </div>
      <div class="ae-sep" data-section-start="validation">\u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u062C\u0648\u0644\u0629</div>
      <div class="ae-validation-summary" data-ae="validation-summary"></div>
      <div class="ae-validation-results" data-ae="validation-results"></div>

      <div class="ae-sep" data-section-start="connectivity">\u062A\u0631\u0627\u0628\u0637 \u0627\u0644\u0645\u0634\u0627\u0647\u062F</div>
      <div class="ae-connectivity-panels" data-ae="connectivity-panels"></div>
      <div class="ae-workspace-summary" data-ae="relationship-summary">
        <div class="ae-summary-metrics">
          <span><b data-ae="map-scenes-count">0</b> \u0645\u0634\u0627\u0647\u062F</span>
          <span><b data-ae="map-links-count">0</b> \u0631\u0648\u0627\u0628\u0637</span>
          <span><b data-ae="map-unreachable-count">0</b> \u063A\u064A\u0631 \u0642\u0627\u0628\u0644\u0629 \u0644\u0644\u0648\u0635\u0648\u0644</span>
          <span><b data-ae="map-broken-count">0</b> \u0645\u0643\u0633\u0648\u0631\u0629</span>
        </div>
        <button type="button" data-ae="open-map-workspace">\u0641\u062A\u062D \u062E\u0631\u064A\u0637\u0629 \u0627\u0644\u062A\u0631\u0627\u0628\u0637</button>
      </div>
      <div class="ae-sep" data-section-start="current-scene">\u0627\u0644\u0645\u0634\u0647\u062F \u0627\u0644\u062D\u0627\u0644\u064A</div>
      <p class="ae-hint">\u0627\u0646\u0642\u0631 \u0646\u0642\u0631\u064B\u0627 \u0645\u0632\u062F\u0648\u062C\u064B\u0627 \u062F\u0627\u062E\u0644 \u0627\u0644\u0635\u0648\u0631\u0629 \u0644\u0646\u0642\u0644 \u0627\u0644\u0633\u0647\u0645 \u0627\u0644\u0645\u062D\u062F\u062F \u0625\u0644\u0649 \u0630\u0644\u0643 \u0627\u0644\u0645\u0643\u0627\u0646.</p>
      <div class="ae-row"><span>\u0627\u0644\u0645\u0634\u0647\u062F \u0627\u0644\u062D\u0627\u0644\u064A</span><b data-ae="node">\u2014</b></div>
      <div class="ae-row"><span>\u0627\u0644\u0645\u0624\u0634\u0631</span><b data-ae="cursor">\u2014</b></div>
      <div class="ae-row"><span>\u0645\u0631\u0643\u0632 \u0627\u0644\u0634\u0627\u0634\u0629</span><b data-ae="center">\u2014</b></div>
      <div class="ae-sep" data-section-start="hotspots">\u0627\u0644\u0646\u0642\u0627\u0637 \u0627\u0644\u062A\u0641\u0627\u0639\u0644\u064A\u0629</div>
      <div class="ae-empty-state ae-hotspot-empty" data-ae="hotspot-empty">
        <b>\u0644\u0645 \u062A\u064F\u062D\u062F\u064E\u0651\u062F \u0646\u0642\u0637\u0629 \u062A\u0641\u0627\u0639\u0644\u064A\u0629</b>
        <p>\u0627\u0636\u063A\u0637 \u0639\u0644\u0649 \u0646\u0642\u0637\u0629 \u0645\u0648\u062C\u0648\u062F\u0629 \u0644\u062A\u0639\u062F\u064A\u0644\u0647\u0627</p>
        <p>\u0623\u0648 \u0627\u0633\u062D\u0628 \u0645\u0634\u0647\u062F\u064B\u0627 \u0625\u0644\u0649 \u0627\u0644\u0628\u0627\u0646\u0648\u0631\u0627\u0645\u0627 \u0644\u0625\u0646\u0634\u0627\u0621 \u0646\u0642\u0637\u0629 \u062C\u062F\u064A\u062F\u0629</p>
        <p>\u0623\u0648 \u0627\u0633\u062A\u062E\u062F\u0645 \u0632\u0631 \u0625\u0636\u0627\u0641\u0629 \u0646\u0642\u0637\u0629</p>
        <div class="ae-empty-actions">
          <button type="button" data-ae="empty-add">\u0625\u0636\u0627\u0641\u0629 \u0646\u0642\u0637\u0629</button>
          <button type="button" data-ae="empty-scenes">\u0641\u062A\u062D \u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0645\u0634\u0627\u0647\u062F</button>
          <button type="button" data-ae="empty-nearest">\u062A\u062D\u062F\u064A\u062F \u0623\u0642\u0631\u0628 \u0646\u0642\u0637\u0629</button>
        </div>
      </div>
      <section class="ae-hotspot-summary" data-ae="hotspot-summary" aria-live="polite" aria-label="\u0645\u0644\u062E\u0635 \u0627\u0644\u0646\u0642\u0637\u0629 \u0627\u0644\u0645\u062D\u062F\u062F\u0629" hidden>
        <div class="ae-inspector-title"><b data-ae="summary-label">\u2014</b><span data-ae="summary-type">\u2014</span></div>
        <dl>
          <div><dt>ID</dt><dd data-ae="summary-id">\u2014</dd></div>
          <div><dt>\u0627\u0644\u0645\u0634\u0647\u062F \u0627\u0644\u0645\u0635\u062F\u0631</dt><dd><button type="button" data-ae="summary-source">\u2014</button></dd></div>
          <div><dt>\u0627\u0644\u0645\u0634\u0647\u062F \u0627\u0644\u0647\u062F\u0641</dt><dd><button type="button" data-ae="summary-target">\u2014</button></dd></div>
          <div><dt>\u0627\u0644\u0645\u0648\u0636\u0639</dt><dd data-ae="summary-position">\u2014</dd></div>
          <div><dt>\u0627\u0644\u0645\u0638\u0647\u0631</dt><dd data-ae="summary-appearance">\u2014</dd></div>
        </dl>
      </section>
      <label class="ae-row ae-sel">
        <span>\u0627\u0644\u0633\u0647\u0645</span>
        <select data-ae="link"></select>
      </label>
      <div class="ae-hotspot-list" data-ae="hotspots" role="group" aria-label="\u0646\u0642\u0627\u0637 \u0627\u0644\u0645\u0634\u0647\u062F \u0627\u0644\u062D\u0627\u0644\u064A"></div>
      <h3 class="ae-inspector-group-title">\u0627\u0644\u0625\u062C\u0631\u0627\u0621\u0627\u062A</h3>
      <div class="ae-actions ae-hotspot-actions">
        <button type="button" data-ae="add-hotspot">\u0625\u0636\u0627\u0641\u0629</button>
        <button type="button" data-ae="duplicate-hotspot">\u062A\u0643\u0631\u0627\u0631</button>
        <button type="button" class="ae-button--danger" data-ae="delete-hotspot">\u062D\u0630\u0641</button>
        <button type="button" data-ae="center-btn">\u0648\u0636\u0639 \u0627\u0644\u0646\u0642\u0637\u0629 \u0641\u064A \u0627\u0644\u0648\u0633\u0637</button>
        <button type="button" data-ae="goto">\u0627\u0644\u0627\u0646\u062A\u0642\u0627\u0644 \u0625\u0644\u0649 \u0627\u0644\u0648\u062C\u0647\u0629</button>
      </div>
      <details class="ae-hotspot-advanced" data-ae="hotspot-advanced">
        <summary>\u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0645\u062A\u0642\u062F\u0645\u0629</summary>
        <div class="ae-technical-row"><span>ID \u0627\u0644\u062A\u0642\u0646\u064A</span><b data-ae="advanced-id">\u2014</b></div>
        <div class="ae-technical-row"><span>\u0627\u0644\u062A\u0633\u0645\u064A\u0629</span><b data-ae="advanced-label">\u2014</b></div>
        <div class="ae-technical-row"><span>\u0627\u0644\u0623\u064A\u0642\u0648\u0646\u0629</span><b data-ae="advanced-icon">\u2014</b></div>
        <div class="ae-technical-row"><span>\u062D\u0642\u0644 \u0627\u062A\u062C\u0627\u0647 \u0627\u0644\u0648\u0635\u0648\u0644</span><b data-ae="advanced-view-field">\u2014</b></div>
      </details>
      <div class="ae-sep" data-section-start="appearance">\u0645\u0638\u0647\u0631 \u0627\u0644\u0646\u0642\u0637\u0629</div>
      <h3 class="ae-inspector-group-title">\u0627\u0644\u0645\u0638\u0647\u0631</h3>
      <div class="ae-swatches" data-ae="variants" role="group" aria-label="\u0634\u0643\u0644 \u0646\u0642\u0637\u0629 \u0627\u0644\u0627\u0646\u062A\u0642\u0627\u0644">
        ${HOTSPOT_VARIANTS.map(
    ({ id, label }) => `
            <button type="button" class="ae-swatch${id === "filled" ? " is-active" : ""}"
              data-variant="${id}" aria-pressed="${id === "filled"}">
              <span class="bn8-hotspot${id === "filled" ? "" : ` bn8-v-${id}`}" aria-hidden="true"></span>
              <b>${label}</b>
            </button>`
  ).join("")}
      </div>
      <div class="ae-size-controls" data-ae="size-controls">
        <div class="ae-size-head"><span>\u062D\u062C\u0645 \u0627\u0644\u0634\u0643\u0644</span><output data-ae="size-out">34px</output></div>
        <div class="ae-size-adjust">
          <button type="button" data-ae="size-minus" aria-label="\u062A\u0635\u063A\u064A\u0631">\u2212</button>
          <label>
            <span>\u0623\u0635\u063A\u0631</span>
            <input type="range" data-ae="size" min="20" max="90" step="1" value="34" aria-label="\u0623\u0635\u063A\u0631 \u0625\u0644\u0649 \u0623\u0643\u0628\u0631">
            <span>\u0623\u0643\u0628\u0631</span>
          </label>
          <button type="button" data-ae="size-plus" aria-label="\u062A\u0643\u0628\u064A\u0631">+</button>
        </div>
        <div class="ae-actions"><button type="button" data-ae="apply-size-all">\u062A\u0637\u0628\u064A\u0642 \u0647\u0630\u0627 \u0627\u0644\u062D\u062C\u0645 \u0639\u0644\u0649 \u062C\u0645\u064A\u0639 \u0627\u0644\u0646\u0642\u0627\u0637</button></div>
      </div>
      <div class="ae-ring-controls" data-ae="ring-controls" hidden>
        <label class="ae-check">
          <input type="checkbox" data-ae="ring-ground" checked>
          <span>\u0645\u0638\u0647\u0631 \u0623\u0631\u0636\u064A</span>
        </label>
      </div>
      <div class="ae-orientation" data-ae="orientation-controls">
        <label class="ae-row">
          <span>\u0627\u0644\u0627\u062A\u062C\u0627\u0647</span>
          <select data-ae="orientation" aria-label="\u0627\u062A\u062C\u0627\u0647 \u0646\u0642\u0637\u0629 \u0627\u0644\u0627\u0646\u062A\u0642\u0627\u0644">
            <option value="vertical">\u0639\u0645\u0648\u062F\u064A</option>
            <option value="angled">\u0645\u0627\u0626\u0644</option>
            <option value="horizontal">\u0623\u0641\u0642\u064A / \u0623\u0631\u0636\u064A</option>
          </select>
        </label>
        <label class="ae-angle">
          <span>0\xB0 \u0639\u0645\u0648\u062F\u064A</span>
          <button type="button" data-ae="angle-minus" aria-label="\u062A\u0642\u0644\u064A\u0644 \u0632\u0627\u0648\u064A\u0629 \u0627\u0644\u0627\u062A\u062C\u0627\u0647">\u2212</button>
          <input type="range" data-ae="angle" min="0" max="${HOTSPOT_ANGLE_MAX}" step="1" value="0" dir="ltr" aria-label="\u0632\u0627\u0648\u064A\u0629 \u0627\u0644\u0627\u062A\u062C\u0627\u0647">
          <button type="button" data-ae="angle-plus" aria-label="\u0632\u064A\u0627\u062F\u0629 \u0632\u0627\u0648\u064A\u0629 \u0627\u0644\u0627\u062A\u062C\u0627\u0647">+</button>
          <span>${HOTSPOT_ANGLE_MAX}\xB0 \u0623\u0631\u0636\u064A</span>
          <output data-ae="angle-out">0\xB0</output>
        </label>
        <div class="ae-actions"><button type="button" data-ae="apply-angle-all">\u062A\u0637\u0628\u064A\u0642 \u0647\u0630\u0647 \u0627\u0644\u0632\u0627\u0648\u064A\u0629 \u0639\u0644\u0649 \u062C\u0645\u064A\u0639 \u0627\u0644\u0646\u0642\u0627\u0637</button></div>
      </div>

      <div class="ae-sep" data-section-start="destination">\u0627\u0644\u0648\u062C\u0647\u0629 \u0648\u0627\u062A\u062C\u0627\u0647 \u0627\u0644\u0648\u0635\u0648\u0644</div>
      <h3 class="ae-inspector-group-title">\u0627\u0644\u0648\u062C\u0647\u0629</h3>
      <div class="ae-route">
        <div class="ae-row"><span>\u0627\u0644\u0645\u0634\u0647\u062F \u0627\u0644\u0645\u0635\u062F\u0631</span><b data-ae="source">\u2014</b></div>
        <div class="ae-row"><span>\u0627\u0644\u0648\u062C\u0647\u0629 \u0627\u0644\u0645\u062D\u062F\u062F\u0629</span><b data-ae="target">\u2014</b></div>
        <label class="ae-row ae-sel"><span>\u0627\u062E\u062A\u064A\u0627\u0631 \u0627\u0644\u0648\u062C\u0647\u0629</span><select data-ae="destination-select" aria-label="\u0627\u062E\u062A\u064A\u0627\u0631 \u0645\u0634\u0647\u062F \u0627\u0644\u0648\u062C\u0647\u0629"></select></label>
        <div class="ae-scene-browser-tools">
          <label><span class="ae-visually-hidden">\u0627\u0644\u0628\u062D\u062B \u0641\u064A \u0627\u0644\u0645\u0634\u0627\u0647\u062F</span><input type="search" data-ae="scene-search" placeholder="\u0627\u0628\u062D\u062B \u0628\u0627\u0633\u0645 \u0627\u0644\u0645\u0634\u0647\u062F \u0623\u0648 ID" aria-label="\u0627\u0644\u0628\u062D\u062B \u0641\u064A \u0645\u0634\u0627\u0647\u062F \u0627\u0644\u0648\u062C\u0647\u0629"></label>
          <button type="button" data-ae="scene-view-toggle" aria-pressed="false" title="\u0627\u0644\u062A\u0628\u062F\u064A\u0644 \u0628\u064A\u0646 \u0627\u0644\u0634\u0628\u0643\u0629 \u0648\u0627\u0644\u0642\u0627\u0626\u0645\u0629">\u0639\u0631\u0636 \u0642\u0627\u0626\u0645\u0629</button>
        </div>
        <p class="ae-scene-search-empty" data-ae="scene-search-empty" hidden>\u0644\u0627 \u062A\u0648\u062C\u062F \u0645\u0634\u0627\u0647\u062F \u0645\u0637\u0627\u0628\u0642\u0629 \u0644\u0644\u0628\u062D\u062B.</p>
        <div class="ae-scenes" data-ae="scenes" role="group" aria-label="\u0627\u062E\u062A\u0631 \u0645\u0634\u0647\u062F \u0627\u0644\u0648\u062C\u0647\u0629"></div>
      </div>
      <div class="ae-row"><span>\u0645\u062D\u0641\u0648\u0638</span><b data-ae="dest">\u2014 (\u0633\u0644\u0648\u0643 PSV \u0627\u0644\u0627\u0641\u062A\u0631\u0627\u0636\u064A)</b></div>
      <div class="ae-actions">
        <button type="button" data-ae="dest-set">\u062A\u062D\u062F\u064A\u062F \u0627\u062A\u062C\u0627\u0647 \u0627\u0644\u0648\u0635\u0648\u0644</button>
        <button type="button" data-ae="dest-clear">\u0645\u0633\u062D</button>
      </div>
      <div class="ae-capture" data-ae="capture" hidden>
        <p>\u0648\u062C\u0651\u0647 \u0627\u0644\u0643\u0627\u0645\u064A\u0631\u0627 \u0643\u0645\u0627 \u062A\u0631\u064A\u062F \u0623\u0646 \u064A\u0631\u0627\u0647\u0627 \u0627\u0644\u0632\u0627\u0626\u0631 \u0639\u0646\u062F \u0648\u0635\u0648\u0644\u0647\u060C \u062B\u0645 \u0627\u062D\u0641\u0638.</p>
        <div class="ae-actions">
          <button type="button" data-ae="dest-save">\u062D\u0641\u0638 \u0627\u0644\u0627\u062A\u062C\u0627\u0647</button>
          <button type="button" data-ae="dest-cancel">\u0625\u0644\u063A\u0627\u0621</button>
        </div>
      </div>

      <div class="ae-sep" data-section-start="scene-view">\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0639\u0631\u0636 \u0627\u0644\u0645\u0634\u0647\u062F</div>
      <div class="ae-row"><span>\u0627\u0644\u0645\u062D\u0641\u0648\u0638</span><b data-ae="initial-view">\u2014</b></div>
      <div class="ae-actions">
        <button type="button" data-ae="initial-set">\u062A\u062D\u062F\u064A\u062F \u0627\u0644\u0639\u0631\u0636 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A</button>
        <button type="button" data-ae="initial-preview">\u0645\u0639\u0627\u064A\u0646\u0629</button>
        <button type="button" data-ae="initial-reset">\u0625\u0639\u0627\u062F\u0629 \u0636\u0628\u0637</button>
      </div>
      <div class="ae-capture" data-ae="initial-capture" hidden>
        <p>\u062F\u0648\u0651\u0631 \u0627\u0644\u0645\u0634\u0647\u062F \u0648\u0627\u0636\u0628\u0637 \u0627\u0644\u062A\u0642\u0631\u064A\u0628. \u0644\u0646 \u064A\u062A\u063A\u064A\u0631 \u0627\u0644\u0639\u0631\u0636 \u0625\u0644\u0627 \u0628\u0639\u062F \u0627\u0644\u062D\u0641\u0638.</p>
        <div class="ae-actions"><button type="button" data-ae="initial-save">\u062D\u0641\u0638</button><button type="button" data-ae="initial-cancel">\u0625\u0644\u063A\u0627\u0621</button></div>
      </div>

      <div class="ae-sep" data-section-start="thumbnail">\u0635\u0648\u0631\u0629 \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u0633\u0641\u0644\u064A</div>
      <div class="ae-row"><span>\u0627\u062A\u062C\u0627\u0647 \u0627\u0644\u0635\u0648\u0631\u0629</span><b data-ae="thumbnail-view">\u2014 (\u0627\u0644\u0633\u0644\u0648\u0643 \u0627\u0644\u062D\u0627\u0644\u064A)</b></div>
      <button type="button" data-ae="thumbnail-set">\u062A\u062D\u062F\u064A\u062F \u0635\u0648\u0631\u0629 \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u0633\u0641\u0644\u064A</button>
      <div class="ae-thumbnail-capture" data-ae="thumbnail-capture" hidden>
        <canvas data-ae="thumbnail-preview" width="320" height="160" aria-label="\u0645\u0639\u0627\u064A\u0646\u0629 \u0639\u0627\u0644\u064A\u0629 \u0627\u0644\u062F\u0642\u0629 \u0644\u0642\u0635 \u0635\u0648\u0631\u0629 \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u0633\u0641\u0644\u064A"></canvas>
        <p data-ae="thumbnail-status" role="status">\u062F\u0648\u0651\u0631 \u0627\u0644\u0645\u0634\u0647\u062F \u0648\u0627\u0636\u0628\u0637 \u0627\u0644\u062A\u0642\u0631\u064A\u0628 \u062B\u0645 \u0627\u062D\u0641\u0638.</p>
        <div class="ae-actions"><button type="button" data-ae="thumbnail-save">\u062D\u0641\u0638</button><button type="button" data-ae="thumbnail-cancel">\u0625\u0644\u063A\u0627\u0621</button></div>
      </div>

      <div class="ae-sep" data-section-start="filmstrip">\u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u0633\u0641\u0644\u064A \u0648\u062A\u0631\u0642\u064A\u0645 \u0627\u0644\u0645\u0634\u0627\u0647\u062F</div>
      <div class="ae-scene-control">
        <label class="ae-check"><input type="checkbox" data-ae="filmstrip-enabled"><span>\u0625\u0638\u0647\u0627\u0631 \u0627\u0644\u0634\u0631\u064A\u0637 \u0644\u0644\u0632\u0627\u0626\u0631</span></label>
        <p class="ae-hint">\u0631\u062A\u0651\u0628 \u0627\u0644\u0645\u0634\u0627\u0647\u062F \u0643\u0645\u0627 \u0633\u062A\u0638\u0647\u0631 \u0645\u0646 \u0627\u0644\u064A\u0633\u0627\u0631 \u0625\u0644\u0649 \u0627\u0644\u064A\u0645\u064A\u0646.</p>
        <div class="ae-filmstrip-order" data-ae="filmstrip-order" role="list"></div>
      </div>

      <div class="ae-sep" data-section-start="filmstrip">\u062A\u0631\u0642\u064A\u0645 \u0627\u0644\u0645\u0634\u0627\u0647\u062F \u0644\u0644\u0632\u0627\u0626\u0631</div>
      <div class="ae-scene-control">
        <label class="ae-check"><input type="checkbox" data-ae="numbering-enabled"><span>\u0627\u0633\u062A\u062E\u062F\u0627\u0645 \u0623\u0631\u0642\u0627\u0645 \u0645\u062A\u0633\u0644\u0633\u0644\u0629</span></label>
        <label class="ae-row ae-sel"><span>\u0627\u0644\u0639\u0631\u0636</span><select data-ae="numbering-prefix"><option value="none">\u0631\u0642\u0645 \u0641\u0642\u0637</option><option value="scene">\u0645\u0639 \u0643\u0644\u0645\u0629 \u0645\u0634\u0647\u062F / Scene</option></select></label>
        <label class="ae-row ae-sel"><span>\u0627\u0644\u0644\u063A\u0629</span><select data-ae="numbering-language"><option value="auto">\u062A\u0644\u0642\u0627\u0626\u064A</option><option value="ar">\u0627\u0644\u0639\u0631\u0628\u064A\u0629</option><option value="en">\u0627\u0644\u0625\u0646\u062C\u0644\u064A\u0632\u064A\u0629</option></select></label>
        <p class="ae-hint" data-ae="numbering-preview"></p>
      </div>

      <div class="ae-sep" data-section-start="tiles">Tiles</div>
      <div class="ae-scene-control ae-tile-card" data-ae="tile-card">
        <div class="ae-tile-card-head"><b data-ae="tile-scene-name">\u2014</b><span data-ae="tile-status" data-state="loading">\u062C\u0627\u0631\u064D \u0627\u0644\u0641\u062D\u0635\u2026</span></div>
        <dl class="ae-tile-metrics">
          <div><dt>\u062F\u0642\u0629 \u0627\u0644\u0645\u0635\u062F\u0631</dt><dd data-ae="tile-source-resolution">\u2014</dd></div>
          <div><dt>\u0623\u0639\u0644\u0649 \u062F\u0642\u0629</dt><dd data-ae="tile-highest-resolution">\u2014</dd></div>
          <div><dt>\u0627\u0644\u0625\u0635\u062F\u0627\u0631</dt><dd data-ae="tile-version">\u2014</dd></div>
          <div><dt>\u0639\u062F\u062F \u0627\u0644\u0628\u0644\u0627\u0637\u0627\u062A</dt><dd data-ae="tile-count">\u2014</dd></div>
        </dl>
        <div class="ae-actions"><button type="button" data-ae="tile-generate">\u0625\u0646\u0634\u0627\u0621 Tiles</button></div>
        <details class="ae-tile-secondary"><summary>\u062A\u0641\u0627\u0635\u064A\u0644 \u0648\u0625\u062C\u0631\u0627\u0621\u0627\u062A \u0625\u0636\u0627\u0641\u064A\u0629</summary><pre data-ae="tile-info">\u2014</pre><div class="ae-actions"><button type="button" data-ae="tile-refresh">\u0641\u062D\u0635 Tiles</button><button type="button" class="ae-button--danger" data-ae="tile-delete">\u062D\u0630\u0641 Tiles \u0627\u0644\u0645\u0646\u0634\u0623\u0629</button></div></details>
        <div class="ae-actions ae-assets-bulk"><button type="button" data-ae="tile-generate-all">\u0625\u0646\u0634\u0627\u0621 Tiles \u0644\u062C\u0645\u064A\u0639 \u0627\u0644\u0645\u0634\u0627\u0647\u062F</button></div>
      </div>

      <div class="ae-sep" data-section-start="images">\u0627\u0644\u0635\u0648\u0631 \u0648\u0627\u0644\u0645\u0634\u0627\u0647\u062F</div>
      <div class="ae-scene-control ae-image-sidebar-summary">
        <div class="ae-summary-metrics">
          <span><b data-ae="image-total-count">0</b> \u0625\u062C\u0645\u0627\u0644\u064A</span>
          <span><b data-ae="image-used-count">0</b> \u0645\u0633\u062A\u062E\u062F\u0645\u0629</span>
          <span><b data-ae="image-unused-count">0</b> \u063A\u064A\u0631 \u0645\u0633\u062A\u062E\u062F\u0645\u0629</span>
          <span><b data-ae="image-broken-count">0</b> \u062A\u0627\u0644\u0641\u0629</span>
          <span><b data-ae="image-missing-count">0</b> \u0645\u0641\u0642\u0648\u062F\u0629</span>
        </div>
        <p class="ae-hint" data-ae="image-selection-summary">\u0644\u0627 \u062A\u0648\u062C\u062F \u0635\u0648\u0631 \u0645\u062D\u062F\u062F\u0629.</p>
        <div class="ae-actions">
          <button type="button" data-ae="image-upload-compact">\u0625\u0636\u0627\u0641\u0629 \u0635\u0648\u0631</button>
          <button type="button" data-ae="image-refresh-compact">\u0641\u062D\u0635 \u0627\u0644\u0635\u0648\u0631</button>
          <button type="button" data-ae="open-image-workspace">\u0641\u062A\u062D \u0645\u0643\u062A\u0628\u0629 \u0627\u0644\u0635\u0648\u0631</button>
          <button type="button" data-ae="open-image-approval">\u0627\u0639\u062A\u0645\u0627\u062F \u0635\u0648\u0631 \u0627\u0644\u0625\u0646\u062A\u0627\u062C</button>
        </div>
        <div class="ae-actions ae-assets-bulk">
          <button type="button" data-ae="image-add-all-unused">\u0625\u0636\u0627\u0641\u0629 \u0643\u0644 \u0627\u0644\u0635\u0648\u0631 \u063A\u064A\u0631 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645\u0629 \u0643\u0645\u0634\u0627\u0647\u062F</button>
        </div>
      </div>

      <div class="ae-sep" data-section-start="scene-view">\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u062A\u0643\u0628\u064A\u0631</div>
      <div class="ae-scene-control">
        <div class="ae-control-head"><span>\u0627\u0644\u062A\u0643\u0628\u064A\u0631 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A</span><output data-ae="zoom-initial-out">50</output></div>
        <div class="ae-step-slider ae-zoom-scale" dir="ltr">
          <button type="button" data-step="zoom-initial:-1" aria-label="\u062A\u0642\u0644\u064A\u0644 \u0627\u0644\u062A\u0643\u0628\u064A\u0631 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A">\u2212</button>
          <input type="range" data-ae="zoom-initial" min="0" max="100" step="1" value="50" aria-label="\u0627\u0644\u062A\u0643\u0628\u064A\u0631 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A" dir="ltr">
          <button type="button" data-step="zoom-initial:1" aria-label="\u0632\u064A\u0627\u062F\u0629 \u0627\u0644\u062A\u0643\u0628\u064A\u0631 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A">+</button>
        </div>
        <div class="ae-control-head"><span>\u062D\u062F\u0648\u062F \u0627\u0644\u062A\u0643\u0628\u064A\u0631</span><output data-ae="zoom-limits-out">0 \u2013 100</output></div>
        <div class="ae-dual-range" data-ae="zoom-range" dir="ltr">
          <div class="ae-range-track"></div>
          <input type="range" data-ae="zoom-min" min="0" max="100" step="1" value="0" aria-label="\u0627\u0644\u062D\u062F \u0627\u0644\u0623\u062F\u0646\u0649 \u0644\u0644\u062A\u0643\u0628\u064A\u0631" dir="ltr">
          <input type="range" data-ae="zoom-max" min="0" max="100" step="1" value="100" aria-label="\u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649 \u0644\u0644\u062A\u0643\u0628\u064A\u0631" dir="ltr">
        </div>
        <div class="ae-limit-steps" dir="ltr">
          <div><span>\u0627\u0644\u0623\u062F\u0646\u0649</span><button type="button" data-step="zoom-min:-1" aria-label="\u062A\u0642\u0644\u064A\u0644 \u0627\u0644\u062D\u062F \u0627\u0644\u0623\u062F\u0646\u0649 \u0644\u0644\u062A\u0643\u0628\u064A\u0631">\u2212</button><button type="button" data-step="zoom-min:1" aria-label="\u0632\u064A\u0627\u062F\u0629 \u0627\u0644\u062D\u062F \u0627\u0644\u0623\u062F\u0646\u0649 \u0644\u0644\u062A\u0643\u0628\u064A\u0631">+</button></div>
          <div><span>\u0627\u0644\u0623\u0642\u0635\u0649</span><button type="button" data-step="zoom-max:-1" aria-label="\u062A\u0642\u0644\u064A\u0644 \u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649 \u0644\u0644\u062A\u0643\u0628\u064A\u0631">\u2212</button><button type="button" data-step="zoom-max:1" aria-label="\u0632\u064A\u0627\u062F\u0629 \u0627\u0644\u062D\u062F \u0627\u0644\u0623\u0642\u0635\u0649 \u0644\u0644\u062A\u0643\u0628\u064A\u0631">+</button></div>
        </div>
        <div class="ae-actions"><button type="button" data-ae="zoom-reset">\u0625\u0639\u0627\u062F\u0629 \u0636\u0628\u0637 \u0627\u0644\u062A\u0643\u0628\u064A\u0631</button></div>
      </div>

      <div class="ae-sep" data-section-start="scene-view">\u062D\u062F \u0627\u0644\u062D\u0631\u0643\u0629 \u0627\u0644\u0631\u0623\u0633\u064A\u0629</div>
      <div class="ae-scene-control">
        <label class="ae-check"><input type="checkbox" data-ae="pitch-enabled"><span>\u062A\u0641\u0639\u064A\u0644 \u0627\u0644\u062D\u062F</span></label>
        <div class="ae-control-head"><span>\u0623\u0642\u0635\u0649 \u0632\u0627\u0648\u064A\u0629 \u0644\u0644\u0623\u0639\u0644\u0649</span><output data-ae="pitch-up-out">90\xB0</output></div>
        <div class="ae-step-slider">
          <button type="button" data-step="pitch-up:-1" aria-label="\u062A\u0642\u0644\u064A\u0644 \u0632\u0627\u0648\u064A\u0629 \u0627\u0644\u062D\u0631\u0643\u0629 \u0644\u0644\u0623\u0639\u0644\u0649">\u2212</button><input type="range" data-ae="pitch-up" min="0" max="90" step="1" value="90" aria-label="\u0623\u0642\u0635\u0649 \u0632\u0627\u0648\u064A\u0629 \u0644\u0644\u0623\u0639\u0644\u0649"><button type="button" data-step="pitch-up:1" aria-label="\u0632\u064A\u0627\u062F\u0629 \u0632\u0627\u0648\u064A\u0629 \u0627\u0644\u062D\u0631\u0643\u0629 \u0644\u0644\u0623\u0639\u0644\u0649">+</button>
        </div>
        <div class="ae-control-head"><span>\u0623\u0642\u0635\u0649 \u0632\u0627\u0648\u064A\u0629 \u0644\u0644\u0623\u0633\u0641\u0644</span><output data-ae="pitch-down-out">90\xB0</output></div>
        <div class="ae-step-slider">
          <button type="button" data-step="pitch-down:-1" aria-label="\u062A\u0642\u0644\u064A\u0644 \u0632\u0627\u0648\u064A\u0629 \u0627\u0644\u062D\u0631\u0643\u0629 \u0644\u0644\u0623\u0633\u0641\u0644">\u2212</button><input type="range" data-ae="pitch-down" min="0" max="90" step="1" value="90" aria-label="\u0623\u0642\u0635\u0649 \u0632\u0627\u0648\u064A\u0629 \u0644\u0644\u0623\u0633\u0641\u0644"><button type="button" data-step="pitch-down:1" aria-label="\u0632\u064A\u0627\u062F\u0629 \u0632\u0627\u0648\u064A\u0629 \u0627\u0644\u062D\u0631\u0643\u0629 \u0644\u0644\u0623\u0633\u0641\u0644">+</button>
        </div>
        <div class="ae-actions"><button type="button" data-ae="pitch-reset">\u0625\u0639\u0627\u062F\u0629 \u0636\u0628\u0637 \u062D\u062F \u0627\u0644\u062D\u0631\u0643\u0629</button></div>
      </div>

      <div class="ae-sep" data-section-start="scene-view">\u062A\u0635\u062D\u064A\u062D \u0627\u0644\u0627\u0633\u062A\u0648\u0627\u0621</div>
      <div class="ae-scene-control">
        <div class="ae-control-head"><span>\u0645\u064A\u0644 \u0631\u0623\u0633\u064A</span><output data-ae="level-pitch-out">0\xB0</output></div>
        <div class="ae-step-slider"><button type="button" data-step="level-pitch:-1" aria-label="\u062A\u0642\u0644\u064A\u0644 \u0627\u0644\u0645\u064A\u0644 \u0627\u0644\u0631\u0623\u0633\u064A">\u2212</button><input type="range" data-ae="level-pitch" min="-30" max="30" step="0.5" value="0" aria-label="\u062A\u0635\u062D\u064A\u062D \u0627\u0644\u0645\u064A\u0644 \u0627\u0644\u0631\u0623\u0633\u064A"><button type="button" data-step="level-pitch:1" aria-label="\u0632\u064A\u0627\u062F\u0629 \u0627\u0644\u0645\u064A\u0644 \u0627\u0644\u0631\u0623\u0633\u064A">+</button></div>
        <div class="ae-control-head"><span>\u0627\u0644\u062F\u0648\u0631\u0627\u0646</span><output data-ae="level-roll-out">0\xB0</output></div>
        <div class="ae-step-slider"><button type="button" data-step="level-roll:-1" aria-label="\u062A\u0642\u0644\u064A\u0644 \u0627\u0644\u062F\u0648\u0631\u0627\u0646">\u2212</button><input type="range" data-ae="level-roll" min="-30" max="30" step="0.5" value="0" aria-label="\u062A\u0635\u062D\u064A\u062D \u0627\u0644\u062F\u0648\u0631\u0627\u0646"><button type="button" data-step="level-roll:1" aria-label="\u0632\u064A\u0627\u062F\u0629 \u0627\u0644\u062F\u0648\u0631\u0627\u0646">+</button></div>
        <div class="ae-actions"><button type="button" data-ae="level-reset">\u0625\u0639\u0627\u062F\u0629 \u0636\u0628\u0637 \u0627\u0644\u0627\u0633\u062A\u0648\u0627\u0621</button></div>
      </div>

      <div data-ae="vertical-section" hidden>
        <div class="ae-sep" data-section-start="scene-view">\u0627\u0644\u0645\u062D\u0627\u0630\u0627\u0629 \u0627\u0644\u0631\u0623\u0633\u064A\u0629</div>
        <div class="ae-scene-control">
          <div class="ae-control-head"><span>\u0645\u0648\u0636\u0639 \u0627\u0644\u0628\u0627\u0646\u0648\u0631\u0627\u0645\u0627 \u0627\u0644\u062C\u0632\u0626\u064A\u0629</span><output data-ae="vertical-out">0\xB0</output></div>
          <div class="ae-step-slider"><button type="button" data-step="vertical-align:-1" aria-label="\u062E\u0641\u0636 \u0627\u0644\u0645\u062D\u0627\u0630\u0627\u0629 \u0627\u0644\u0631\u0623\u0633\u064A\u0629">\u2212</button><input type="range" data-ae="vertical-align" min="-90" max="90" step="1" value="0" aria-label="\u0627\u0644\u0645\u062D\u0627\u0630\u0627\u0629 \u0627\u0644\u0631\u0623\u0633\u064A\u0629"><button type="button" data-step="vertical-align:1" aria-label="\u0631\u0641\u0639 \u0627\u0644\u0645\u062D\u0627\u0630\u0627\u0629 \u0627\u0644\u0631\u0623\u0633\u064A\u0629">+</button></div>
          <div class="ae-actions"><button type="button" data-ae="vertical-reset">\u0625\u0639\u0627\u062F\u0629 \u0636\u0628\u0637 \u0627\u0644\u0645\u062D\u0627\u0630\u0627\u0629</button></div>
        </div>
      </div>

      <div class="ae-sep" data-section-start="nadir">\u063A\u0637\u0627\u0621 \u0623\u0633\u0641\u0644 \u0627\u0644\u0635\u0648\u0631\u0629</div>
      <div class="ae-scene-control ae-nadir-controls">
        <label class="ae-check"><input type="checkbox" data-ae="nadir-enabled"><span>\u062A\u0641\u0639\u064A\u0644 \u0627\u0644\u063A\u0637\u0627\u0621 \u0639\u0627\u0644\u0645\u064A\u064B\u0627</span></label>
        <div class="ae-control-head"><span>\u0627\u0644\u0642\u0637\u0631 \u0627\u0644\u0639\u0627\u0644\u0645\u064A</span><output data-ae="nadir-global-out">24\xB0</output></div>
        <div class="ae-step-slider" dir="ltr">
          <button type="button" data-step="nadir-global:-1" aria-label="\u062A\u0642\u0644\u064A\u0644 \u0642\u0637\u0631 \u0627\u0644\u063A\u0637\u0627\u0621 \u0627\u0644\u0639\u0627\u0644\u0645\u064A">\u2212</button>
          <input type="range" data-ae="nadir-global" min="2" max="90" step="1" value="24" aria-label="\u0642\u0637\u0631 \u0627\u0644\u063A\u0637\u0627\u0621 \u0627\u0644\u0639\u0627\u0644\u0645\u064A" dir="ltr">
          <button type="button" data-step="nadir-global:1" aria-label="\u0632\u064A\u0627\u062F\u0629 \u0642\u0637\u0631 \u0627\u0644\u063A\u0637\u0627\u0621 \u0627\u0644\u0639\u0627\u0644\u0645\u064A">+</button>
        </div>
        <div class="ae-actions"><button type="button" data-ae="nadir-apply-all">\u062A\u0637\u0628\u064A\u0642 \u0639\u0644\u0649 \u0643\u0644 \u0627\u0644\u0645\u0634\u0627\u0647\u062F</button></div>
        <label class="ae-row ae-sel"><span>\u0627\u0644\u0645\u0638\u0647\u0631 \u0627\u0644\u0639\u0627\u0644\u0645\u064A</span><select data-ae="nadir-global-mode"><option value="solid">\u0644\u0648\u0646 \u062B\u0627\u0628\u062A</option><option value="blur">\u062A\u0645\u0648\u064A\u0647 \u0627\u0644\u0635\u0648\u0631\u0629</option></select></label>
        <div data-ae="nadir-global-solid"><div class="ae-color-row"><label><span>\u0627\u0644\u0644\u0648\u0646 \u0627\u0644\u0639\u0627\u0644\u0645\u064A</span><input type="color" data-ae="nadir-global-color" value="#000000"></label><output data-ae="nadir-global-hex">#000000</output></div><div class="ae-actions"><button type="button" data-ae="nadir-pick-global">\u0627\u062E\u062A\u0631 \u0645\u0646 \u0627\u0644\u0635\u0648\u0631\u0629</button></div></div>
        <div data-ae="nadir-global-blur" hidden>
          <div class="ae-control-head"><span>\u0642\u0648\u0629 \u0627\u0644\u062A\u0645\u0648\u064A\u0647</span><output data-ae="nadir-global-blur-out">12px</output></div><div class="ae-step-slider" dir="ltr"><button type="button" data-step="nadir-global-blur-strength:-1" aria-label="\u062A\u0642\u0644\u064A\u0644 \u0642\u0648\u0629 \u0627\u0644\u062A\u0645\u0648\u064A\u0647 \u0627\u0644\u0639\u0627\u0644\u0645\u064A\u0629">\u2212</button><input type="range" data-ae="nadir-global-blur-strength" min="0" max="30" step="1" value="12" dir="ltr" aria-label="\u0642\u0648\u0629 \u0627\u0644\u062A\u0645\u0648\u064A\u0647 \u0627\u0644\u0639\u0627\u0644\u0645\u064A\u0629"><button type="button" data-step="nadir-global-blur-strength:1" aria-label="\u0632\u064A\u0627\u062F\u0629 \u0642\u0648\u0629 \u0627\u0644\u062A\u0645\u0648\u064A\u0647 \u0627\u0644\u0639\u0627\u0644\u0645\u064A\u0629">+</button></div>
          <div class="ae-control-head"><span>\u062A\u0646\u0639\u064A\u0645 \u0627\u0644\u062D\u0627\u0641\u0629</span><output data-ae="nadir-global-feather-out">8%</output></div><div class="ae-step-slider" dir="ltr"><button type="button" data-step="nadir-global-feather:-1" aria-label="\u062A\u0642\u0644\u064A\u0644 \u062A\u0646\u0639\u064A\u0645 \u0627\u0644\u062D\u0627\u0641\u0629 \u0627\u0644\u0639\u0627\u0644\u0645\u064A\u0629">\u2212</button><input type="range" data-ae="nadir-global-feather" min="0" max="40" step="1" value="8" dir="ltr" aria-label="\u062A\u0646\u0639\u064A\u0645 \u0627\u0644\u062D\u0627\u0641\u0629 \u0627\u0644\u0639\u0627\u0644\u0645\u064A"><button type="button" data-step="nadir-global-feather:1" aria-label="\u0632\u064A\u0627\u062F\u0629 \u062A\u0646\u0639\u064A\u0645 \u0627\u0644\u062D\u0627\u0641\u0629 \u0627\u0644\u0639\u0627\u0644\u0645\u064A\u0629">+</button></div>
        </div>
        <div class="ae-nadir-scene-head"><b>\u0627\u0644\u0645\u0634\u0647\u062F \u0627\u0644\u062D\u0627\u0644\u064A</b><span data-ae="nadir-mode">\u064A\u0633\u062A\u062E\u062F\u0645 \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0639\u0627\u0644\u0645\u064A\u0629</span></div>
        <label class="ae-check"><input type="checkbox" data-ae="nadir-scene-disabled"><span>\u062A\u0639\u0637\u064A\u0644 \u0627\u0644\u063A\u0637\u0627\u0621 \u0641\u064A \u0647\u0630\u0627 \u0627\u0644\u0645\u0634\u0647\u062F</span></label>
        <div class="ae-control-head"><span>\u0642\u0637\u0631 \u0627\u0644\u0645\u0634\u0647\u062F</span><output data-ae="nadir-scene-out">24\xB0</output></div>
        <div class="ae-step-slider" dir="ltr">
          <button type="button" data-step="nadir-scene:-1" aria-label="\u062A\u0642\u0644\u064A\u0644 \u0642\u0637\u0631 \u063A\u0637\u0627\u0621 \u0627\u0644\u0645\u0634\u0647\u062F">\u2212</button>
          <input type="range" data-ae="nadir-scene" min="2" max="90" step="1" value="24" aria-label="\u0642\u0637\u0631 \u063A\u0637\u0627\u0621 \u0627\u0644\u0645\u0634\u0647\u062F" dir="ltr">
          <button type="button" data-step="nadir-scene:1" aria-label="\u0632\u064A\u0627\u062F\u0629 \u0642\u0637\u0631 \u063A\u0637\u0627\u0621 \u0627\u0644\u0645\u0634\u0647\u062F">+</button>
        </div>
        <div class="ae-actions">
          <button type="button" data-ae="nadir-custom">\u0627\u0633\u062A\u062E\u062F\u0627\u0645 \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0645\u062E\u0635\u0635\u0629</button>
          <button type="button" data-ae="nadir-use-global">\u0627\u0633\u062A\u062E\u062F\u0627\u0645 \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0639\u0627\u0644\u0645\u064A\u0629</button>
        </div>
        <div data-ae="nadir-scene-appearance">
          <label class="ae-row ae-sel"><span>\u0645\u0638\u0647\u0631 \u0627\u0644\u0645\u0634\u0647\u062F</span><select data-ae="nadir-scene-mode"><option value="solid">\u0644\u0648\u0646 \u062B\u0627\u0628\u062A</option><option value="blur">\u062A\u0645\u0648\u064A\u0647 \u0627\u0644\u0635\u0648\u0631\u0629</option></select></label>
          <div data-ae="nadir-scene-solid"><div class="ae-color-row"><label><span>\u0644\u0648\u0646 \u0627\u0644\u0645\u0634\u0647\u062F</span><input type="color" data-ae="nadir-scene-color" value="#000000"></label><output data-ae="nadir-scene-hex">#000000</output></div><div class="ae-actions"><button type="button" data-ae="nadir-pick-scene">\u0627\u062E\u062A\u0631 \u0645\u0646 \u0627\u0644\u0635\u0648\u0631\u0629</button></div></div>
          <div data-ae="nadir-scene-blur" hidden>
            <div class="ae-control-head"><span>\u0642\u0648\u0629 \u0627\u0644\u062A\u0645\u0648\u064A\u0647</span><output data-ae="nadir-scene-blur-out">12px</output></div><div class="ae-step-slider" dir="ltr"><button type="button" data-step="nadir-scene-blur-strength:-1" aria-label="\u062A\u0642\u0644\u064A\u0644 \u0642\u0648\u0629 \u062A\u0645\u0648\u064A\u0647 \u0627\u0644\u0645\u0634\u0647\u062F">\u2212</button><input type="range" data-ae="nadir-scene-blur-strength" min="0" max="30" step="1" value="12" dir="ltr" aria-label="\u0642\u0648\u0629 \u062A\u0645\u0648\u064A\u0647 \u0627\u0644\u0645\u0634\u0647\u062F"><button type="button" data-step="nadir-scene-blur-strength:1" aria-label="\u0632\u064A\u0627\u062F\u0629 \u0642\u0648\u0629 \u062A\u0645\u0648\u064A\u0647 \u0627\u0644\u0645\u0634\u0647\u062F">+</button></div>
            <div class="ae-control-head"><span>\u062A\u0646\u0639\u064A\u0645 \u0627\u0644\u062D\u0627\u0641\u0629</span><output data-ae="nadir-scene-feather-out">8%</output></div><div class="ae-step-slider" dir="ltr"><button type="button" data-step="nadir-scene-feather:-1" aria-label="\u062A\u0642\u0644\u064A\u0644 \u062A\u0646\u0639\u064A\u0645 \u062D\u0627\u0641\u0629 \u0627\u0644\u0645\u0634\u0647\u062F">\u2212</button><input type="range" data-ae="nadir-scene-feather" min="0" max="40" step="1" value="8" dir="ltr" aria-label="\u062A\u0646\u0639\u064A\u0645 \u062D\u0627\u0641\u0629 \u0627\u0644\u0645\u0634\u0647\u062F"><button type="button" data-step="nadir-scene-feather:1" aria-label="\u0632\u064A\u0627\u062F\u0629 \u062A\u0646\u0639\u064A\u0645 \u062D\u0627\u0641\u0629 \u0627\u0644\u0645\u0634\u0647\u062F">+</button></div>
          </div>
        </div>
        <p class="ae-hint" data-ae="nadir-pick-status">\u0627\u062E\u062A\u064A\u0627\u0631 \u0627\u0644\u0644\u0648\u0646 \u064A\u0642\u0631\u0623 \u0628\u0643\u0633\u0644 \u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u0639\u0646\u062F \u0646\u0642\u0637\u0629 \u0627\u0644\u0646\u0642\u0631.</p>
      </div>

      <div class="ae-sep" data-section-start="technical">\u0623\u062F\u0648\u0627\u062A \u062A\u0642\u0646\u064A\u0629</div>
      <pre data-ae="out">\u2014</pre>
      <div class="ae-actions">
        <button type="button" data-ae="copy-node">\u0646\u0633\u062E \u0631\u0648\u0627\u0628\u0637 \u0627\u0644\u0645\u0634\u0647\u062F \u0627\u0644\u062D\u0627\u0644\u064A</button>
        <button type="button" data-ae="copy-all">\u0646\u0633\u062E \u0627\u0644\u0625\u0639\u062F\u0627\u062F \u0627\u0644\u0643\u0627\u0645\u0644 (JSON)</button>
      </div>
    </div>`;
  document.body.appendChild(panel);
  document.body.classList.add("ae-on");
  const accordion = organiseAccordionSections(panel);
  const editorTabs = organiseEditorTabs(panel, accordion);
  const workspaceLayer = document.createElement("div");
  workspaceLayer.className = "ae-workspace-layer";
  workspaceLayer.hidden = true;
  workspaceLayer.innerHTML = `
    <section class="ae-workspace" data-workspace="relationship" role="dialog" aria-modal="true" aria-labelledby="ae-map-workspace-title" tabindex="-1" hidden>
      <header><div><h2 id="ae-map-workspace-title">\u062E\u0631\u064A\u0637\u0629 \u062A\u0631\u0627\u0628\u0637 \u0627\u0644\u0645\u0634\u0627\u0647\u062F</h2><p>\u0627\u0633\u062A\u0639\u0631\u0636 \u0645\u0633\u0627\u0631\u0627\u062A \u0627\u0644\u062C\u0648\u0644\u0629 \u0648\u0627\u0641\u062A\u062D \u0627\u0644\u0645\u0634\u0627\u0647\u062F \u0623\u0648 \u0646\u0642\u0627\u0637 \u0627\u0644\u0627\u0646\u062A\u0642\u0627\u0644 \u0645\u0628\u0627\u0634\u0631\u0629.</p></div><button type="button" data-workspace-close aria-label="\u0625\u063A\u0644\u0627\u0642 \u062E\u0631\u064A\u0637\u0629 \u0627\u0644\u062A\u0631\u0627\u0628\u0637">\u0625\u063A\u0644\u0627\u0642</button></header>
      <div class="ae-workspace-toolbar" role="toolbar" aria-label="\u0623\u062F\u0648\u0627\u062A \u0639\u0631\u0636 \u062E\u0631\u064A\u0637\u0629 \u0627\u0644\u062A\u0631\u0627\u0628\u0637">
        <button type="button" data-ae="map-zoom-in" aria-label="\u062A\u0643\u0628\u064A\u0631 \u0627\u0644\u062E\u0631\u064A\u0637\u0629">\u062A\u0643\u0628\u064A\u0631</button>
        <button type="button" data-ae="map-zoom-out" aria-label="\u062A\u0635\u063A\u064A\u0631 \u0627\u0644\u062E\u0631\u064A\u0637\u0629">\u062A\u0635\u063A\u064A\u0631</button>
        <button type="button" data-ae="map-fit">\u0645\u0644\u0627\u0621\u0645\u0629 \u0627\u0644\u0639\u0631\u0636</button>
        <button type="button" data-ae="map-reset">\u0625\u0639\u0627\u062F\u0629 \u0636\u0628\u0637 \u0627\u0644\u0639\u0631\u0636</button>
        <output data-ae="map-zoom-output">100%</output>
      </div>
      <div class="ae-relationship-map ae-workspace-map" data-ae="relationship-map" role="region" aria-label="\u062E\u0631\u064A\u0637\u0629 \u0639\u0644\u0627\u0642\u0627\u062A \u0627\u0644\u0645\u0634\u0627\u0647\u062F"></div>
    </section>
    <section class="ae-workspace" data-workspace="images" role="dialog" aria-modal="true" aria-labelledby="ae-image-workspace-title" tabindex="-1" hidden>
      <header><div><h2 id="ae-image-workspace-title">\u0645\u0643\u062A\u0628\u0629 \u0627\u0644\u0635\u0648\u0631</h2><p>\u0627\u0628\u062D\u062B \u0648\u0635\u0641\u0650\u0651 \u0627\u0644\u0635\u0648\u0631 \u0648\u062D\u062F\u062F \u0639\u062F\u0629 \u0635\u0648\u0631 \u0644\u0625\u0636\u0627\u0641\u062A\u0647\u0627 \u0643\u0645\u0634\u0627\u0647\u062F.</p></div><button type="button" data-workspace-close aria-label="\u0625\u063A\u0644\u0627\u0642 \u0645\u0643\u062A\u0628\u0629 \u0627\u0644\u0635\u0648\u0631">\u0625\u063A\u0644\u0627\u0642</button></header>
      <div class="ae-image-manager" data-ae="image-manager">
        <div class="ae-workspace-toolbar ae-image-library-toolbar">
          <label><span>\u0627\u0644\u0628\u062D\u062B</span><input type="search" data-ae="image-search" placeholder="\u0627\u0628\u062D\u062B \u0628\u0627\u0633\u0645 \u0627\u0644\u0645\u0644\u0641 \u0623\u0648 \u0627\u0644\u0645\u0634\u0647\u062F \u0623\u0648 ID" aria-label="\u0627\u0644\u0628\u062D\u062B \u0641\u064A \u0645\u0643\u062A\u0628\u0629 \u0627\u0644\u0635\u0648\u0631"></label>
          <label><span>\u0627\u0644\u062D\u0627\u0644\u0629</span><select data-ae="image-filter" aria-label="\u062A\u0635\u0641\u064A\u0629 \u0627\u0644\u0635\u0648\u0631 \u062D\u0633\u0628 \u0627\u0644\u062D\u0627\u0644\u0629"><option value="all">\u0627\u0644\u0643\u0644</option><option value="used">\u0645\u0633\u062A\u062E\u062F\u0645\u0629</option><option value="unused">\u063A\u064A\u0631 \u0645\u0633\u062A\u062E\u062F\u0645\u0629</option><option value="broken">\u062A\u0627\u0644\u0641\u0629</option><option value="missing">\u0645\u0641\u0642\u0648\u062F\u0629</option></select></label>
          <label><span>\u0627\u0644\u062A\u0631\u062A\u064A\u0628</span><select data-ae="image-sort" aria-label="\u062A\u0631\u062A\u064A\u0628 \u0627\u0644\u0635\u0648\u0631"><option value="name">\u0627\u0644\u0627\u0633\u0645</option><option value="modified">\u062A\u0627\u0631\u064A\u062E \u0627\u0644\u062A\u0639\u062F\u064A\u0644</option><option value="status">\u0627\u0644\u062D\u0627\u0644\u0629</option><option value="size">\u0627\u0644\u062D\u062C\u0645</option></select></label>
          <button type="button" data-ae="image-view-toggle" aria-pressed="false">\u0639\u0631\u0636 \u0642\u0627\u0626\u0645\u0629</button>
        </div>
        <div class="ae-actions">
          <button type="button" data-ae="image-upload">\u0631\u0641\u0639 \u0635\u0648\u0631</button>
          <button type="button" data-ae="image-refresh">\u0641\u062D\u0635 \u0627\u0644\u0635\u0648\u0631</button>
          <button type="button" data-ae="image-add-scenes">\u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0645\u062D\u062F\u062F \u0643\u0645\u0634\u0627\u0647\u062F</button>
        </div>
        <input type="file" data-ae="image-file-input" accept="image/jpeg,image/png,image/webp" multiple hidden>
        <p class="ae-hint" data-ae="image-help"></p>
        <p class="ae-image-status" data-ae="image-status" role="status"></p>
        <p class="ae-library-empty" data-ae="image-library-empty" hidden>\u0644\u0627 \u062A\u0648\u062C\u062F \u0635\u0648\u0631 \u0645\u0637\u0627\u0628\u0642\u0629 \u0644\u0644\u0628\u062D\u062B \u0648\u0627\u0644\u062A\u0635\u0641\u064A\u0629.</p>
        <div class="ae-image-library" data-ae="image-library-results" role="list" aria-label="\u0646\u062A\u0627\u0626\u062C \u0645\u0643\u062A\u0628\u0629 \u0627\u0644\u0635\u0648\u0631"></div>
      </div>
    </section>
    <section class="ae-workspace" data-workspace="import" role="dialog" aria-modal="true" aria-labelledby="ae-import-workspace-title" tabindex="-1" hidden>
      <header><div><h2 id="ae-import-workspace-title">\u0627\u0633\u062A\u064A\u0631\u0627\u062F \u0646\u0633\u062E\u0629 \u0627\u062D\u062A\u064A\u0627\u0637\u064A\u0629</h2><p>\u0639\u0627\u064A\u0646 \u0627\u0644\u0646\u0633\u062E\u0629 \u0627\u0644\u0627\u062D\u062A\u064A\u0627\u0637\u064A\u0629 \u0642\u0628\u0644 \u0627\u0633\u062A\u0639\u0627\u062F\u062A\u0647\u0627. \u0644\u0646 \u062A\u062A\u063A\u064A\u0651\u0631 \u0627\u0644\u0645\u0633\u0648\u062F\u0629 \u0627\u0644\u062D\u0627\u0644\u064A\u0629 \u0625\u0644\u0627 \u0628\u0639\u062F \u0627\u0644\u062A\u0623\u0643\u064A\u062F.</p></div><button type="button" data-workspace-close aria-label="\u0625\u063A\u0644\u0627\u0642 \u0646\u0627\u0641\u0630\u0629 \u0627\u0644\u0627\u0633\u062A\u064A\u0631\u0627\u062F">\u0625\u063A\u0644\u0627\u0642</button></header>
      <div class="ae-import-preview" data-ae="import-preview" role="region" aria-label="\u0645\u0639\u0627\u064A\u0646\u0629 \u0627\u0644\u0646\u0633\u062E\u0629 \u0627\u0644\u0627\u062D\u062A\u064A\u0627\u0637\u064A\u0629"></div>
      <div class="ae-actions ae-import-actions">
        <button type="button" class="ae-publish-button" data-ae="import-restore" disabled>\u0627\u0633\u062A\u0639\u0627\u062F\u0629 \u0627\u0644\u0646\u0633\u062E\u0629</button>
        <button type="button" data-ae="import-cancel">\u0625\u0644\u063A\u0627\u0621</button>
      </div>
    </section>
    <section class="ae-workspace" data-workspace="image-approval" role="dialog" aria-modal="true" aria-labelledby="ae-image-approval-title" tabindex="-1" hidden>
      <header><div><h2 id="ae-image-approval-title">\u0627\u0639\u062A\u0645\u0627\u062F \u0635\u0648\u0631 \u0627\u0644\u0625\u0646\u062A\u0627\u062C</h2><p>\u0631\u0627\u062C\u0639 \u0643\u0644 \u0645\u0633\u0627\u0631 \u0648\u0627\u0633\u0645 \u0648\u0628\u0635\u0645\u0629 \u0642\u0628\u0644 \u0646\u0633\u062E \u0623\u064A \u0645\u0644\u0641 \u0623\u0648 \u062A\u0639\u062F\u064A\u0644 \u0627\u0644\u0645\u0633\u0648\u062F\u0629.</p></div><button type="button" data-workspace-close aria-label="\u0625\u063A\u0644\u0627\u0642 \u0627\u0639\u062A\u0645\u0627\u062F \u0635\u0648\u0631 \u0627\u0644\u0625\u0646\u062A\u0627\u062C">\u0625\u063A\u0644\u0627\u0642</button></header>
      <div class="ae-approval-preview" data-ae="image-approval-preview" role="region" aria-label="\u0645\u0639\u0627\u064A\u0646\u0629 \u0627\u0639\u062A\u0645\u0627\u062F \u0635\u0648\u0631 \u0627\u0644\u0625\u0646\u062A\u0627\u062C"></div>
      <label class="ae-check ae-approval-confirm"><input type="checkbox" data-ae="image-approval-check"><span data-ae="image-approval-confirmation"></span></label>
      <div class="ae-actions ae-import-actions">
        <button type="button" class="ae-publish-button" data-ae="image-approval-apply" disabled>\u0627\u0639\u062A\u0645\u0627\u062F \u0648\u0646\u0633\u062E \u0627\u0644\u0635\u0648\u0631</button>
        <button type="button" data-ae="image-approval-cancel">\u0625\u0644\u063A\u0627\u0621</button>
      </div>
      <p class="ae-image-status" data-ae="image-approval-status" role="status"></p>
    </section>
    <section class="ae-workspace ae-network-workspace" data-workspace="network" role="dialog" aria-modal="true" aria-labelledby="ae-network-workspace-title" tabindex="-1" hidden>
      <header><div><h2 id="ae-network-workspace-title">\u0641\u062A\u062D \u0639\u0644\u0649 \u0627\u0644\u0647\u0627\u062A\u0641 \xB7 \u0631\u0645\u0632 QR</h2><p>\u0645\u0634\u0627\u0631\u0643\u0629 \u0645\u062D\u0644\u064A\u0629 \u0622\u0645\u0646\u0629 \u0628\u064A\u0646 \u0627\u0644\u0623\u062C\u0647\u0632\u0629 \u0627\u0644\u0645\u062A\u0635\u0644\u0629 \u0628\u0627\u0644\u0634\u0628\u0643\u0629 \u0646\u0641\u0633\u0647\u0627.</p></div><button type="button" data-workspace-close aria-label="\u0625\u063A\u0644\u0627\u0642 \u0646\u0627\u0641\u0630\u0629 \u0627\u0644\u0634\u0628\u0643\u0629">\u0625\u063A\u0644\u0627\u0642</button></header>
      <div class="ae-import-preview ae-network-body" data-ae="network-body" role="region" aria-label="\u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0648\u0635\u0648\u0644 \u0627\u0644\u0634\u0628\u0643\u0629 \u0627\u0644\u0645\u062D\u0644\u064A\u0629"></div>
      <div class="ae-actions ae-import-actions">
        <button type="button" data-ae="network-copy" disabled>\u0646\u0633\u062E \u0627\u0644\u0631\u0627\u0628\u0637</button>
        <button type="button" data-ae="network-refresh">\u062A\u062D\u062F\u064A\u062B \u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0627\u0644\u0634\u0628\u0643\u0629</button>
        <button type="button" data-ae="network-close">\u0625\u063A\u0644\u0627\u0642</button>
      </div>
      <p class="ae-network-status" data-ae="network-status" role="status" aria-live="polite"></p>
    </section>`;
  document.body.appendChild(workspaceLayer);
  const dialogLayer = document.createElement("div");
  dialogLayer.className = "ae-dialog-layer";
  dialogLayer.hidden = true;
  dialogLayer.innerHTML = `
    <div class="ae-dialog" role="dialog" aria-modal="true" aria-labelledby="ae-dialog-title" aria-describedby="ae-dialog-message" tabindex="-1">
      <h2 id="ae-dialog-title" data-ae="dialog-title"></h2>
      <p id="ae-dialog-message" data-ae="dialog-message"></p>
      <p class="ae-dialog-error" data-ae="dialog-error" role="alert" hidden></p>
      <div class="ae-actions ae-dialog-actions">
        <button type="button" data-ae="dialog-cancel"></button>
        <button type="button" class="ae-publish-button" data-ae="dialog-confirm"></button>
      </div>
    </div>`;
  document.body.appendChild(dialogLayer);
  const previewExit = document.createElement("button");
  previewExit.type = "button";
  previewExit.id = "ae-preview-exit";
  previewExit.textContent = "\u0627\u0644\u0639\u0648\u062F\u0629 \u0644\u0644\u062A\u062D\u0631\u064A\u0631 \xB7 Esc";
  previewExit.hidden = true;
  document.body.appendChild(previewExit);
  const previewBadge = document.createElement("div");
  previewBadge.id = "ae-preview-badge";
  previewBadge.textContent = "\u0645\u0639\u0627\u064A\u0646\u0629 \u0627\u0644\u0645\u0633\u0648\u062F\u0629 \u2014 \u063A\u064A\u0631 \u0645\u0646\u0634\u0648\u0631\u0629";
  previewBadge.hidden = true;
  document.body.appendChild(previewBadge);
  const crosshair = document.createElement("div");
  crosshair.id = "ae-crosshair";
  viewer.container.appendChild(crosshair);
  const hotspotDropPreview = document.createElement("div");
  hotspotDropPreview.id = "ae-hotspot-drop-preview";
  hotspotDropPreview.className = "bn8-hotspot";
  hotspotDropPreview.setAttribute("aria-hidden", "true");
  hotspotDropPreview.hidden = true;
  viewer.container.appendChild(hotspotDropPreview);
  const $ = (name) => panel.querySelector(`[data-ae="${name}"]`) || workspaceLayer.querySelector(`[data-ae="${name}"]`) || dialogLayer.querySelector(`[data-ae="${name}"]`);
  const els = {
    headerScene: $("header-scene"),
    headerHotspot: $("header-hotspot"),
    node: $("node"),
    cursor: $("cursor"),
    center: $("center"),
    link: $("link"),
    hotspots: $("hotspots"),
    hotspotEmpty: $("hotspot-empty"),
    emptyAdd: $("empty-add"),
    emptyScenes: $("empty-scenes"),
    emptyNearest: $("empty-nearest"),
    hotspotSummary: $("hotspot-summary"),
    summaryLabel: $("summary-label"),
    summaryType: $("summary-type"),
    summaryId: $("summary-id"),
    summarySource: $("summary-source"),
    summaryTarget: $("summary-target"),
    summaryPosition: $("summary-position"),
    summaryAppearance: $("summary-appearance"),
    hotspotAdvanced: $("hotspot-advanced"),
    advancedId: $("advanced-id"),
    advancedLabel: $("advanced-label"),
    advancedIcon: $("advanced-icon"),
    advancedViewField: $("advanced-view-field"),
    out: $("out"),
    note: $("note"),
    draftState: $("draft-state"),
    draftSafetyStatus: $("draft-safety-status"),
    validateTour: $("validate-tour"),
    downloadBackup: $("download-backup"),
    importBackup: $("import-backup"),
    importFile: $("import-file"),
    importPreview: $("import-preview"),
    importRestore: $("import-restore"),
    importCancel: $("import-cancel"),
    openNetwork: $("open-network"),
    networkBody: $("network-body"),
    networkCopy: $("network-copy"),
    networkRefresh: $("network-refresh"),
    networkClose: $("network-close"),
    networkStatus: $("network-status"),
    validationSummary: $("validation-summary"),
    validationResults: $("validation-results"),
    connectivityPanels: $("connectivity-panels"),
    relationshipMap: $("relationship-map"),
    mapScenesCount: $("map-scenes-count"),
    mapLinksCount: $("map-links-count"),
    mapUnreachableCount: $("map-unreachable-count"),
    mapBrokenCount: $("map-broken-count"),
    openMapWorkspace: $("open-map-workspace"),
    mapZoomIn: $("map-zoom-in"),
    mapZoomOut: $("map-zoom-out"),
    mapFit: $("map-fit"),
    mapReset: $("map-reset"),
    mapZoomOutput: $("map-zoom-output"),
    undo: $("undo"),
    redo: $("redo"),
    saveStatus: $("save-status"),
    saveRetry: $("save-retry"),
    resizeHandle: $("resize-handle"),
    railExpand: $("rail-expand"),
    railSave: $("rail-save"),
    railTab: $("rail-tab"),
    railValidation: $("rail-validation"),
    publish: $("publish"),
    restorePublished: $("restore-published"),
    publishHelp: $("publish-help"),
    publishStatus: $("publish-status"),
    centerBtn: $("center-btn"),
    goto: $("goto"),
    dest: $("dest"),
    destSet: $("dest-set"),
    destClear: $("dest-clear"),
    capture: $("capture"),
    variants: $("variants"),
    sizeControls: $("size-controls"),
    size: $("size"),
    sizeOut: $("size-out"),
    sizeMinus: $("size-minus"),
    sizePlus: $("size-plus"),
    applySizeAll: $("apply-size-all"),
    ringControls: $("ring-controls"),
    ringGround: $("ring-ground"),
    preview: $("preview"),
    source: $("source"),
    target: $("target"),
    scenes: $("scenes"),
    destinationSelect: $("destination-select"),
    sceneSearch: $("scene-search"),
    sceneViewToggle: $("scene-view-toggle"),
    sceneSearchEmpty: $("scene-search-empty"),
    initialView: $("initial-view"),
    initialSet: $("initial-set"),
    initialCapture: $("initial-capture"),
    initialPreview: $("initial-preview"),
    initialReset: $("initial-reset"),
    thumbnailView: $("thumbnail-view"),
    thumbnailSet: $("thumbnail-set"),
    thumbnailCapture: $("thumbnail-capture"),
    thumbnailPreview: $("thumbnail-preview"),
    thumbnailStatus: $("thumbnail-status"),
    filmstripEnabled: $("filmstrip-enabled"),
    filmstripOrder: $("filmstrip-order"),
    numberingEnabled: $("numbering-enabled"),
    numberingPrefix: $("numbering-prefix"),
    numberingLanguage: $("numbering-language"),
    numberingPreview: $("numbering-preview"),
    tileStatus: $("tile-status"),
    tileGenerate: $("tile-generate"),
    tileDelete: $("tile-delete"),
    tileGenerateAll: $("tile-generate-all"),
    tileInfo: $("tile-info"),
    tileRefresh: $("tile-refresh"),
    tileSceneName: $("tile-scene-name"),
    tileSourceResolution: $("tile-source-resolution"),
    tileHighestResolution: $("tile-highest-resolution"),
    tileVersion: $("tile-version"),
    tileCount: $("tile-count"),
    imageManager: $("image-manager"),
    imageUpload: $("image-upload"),
    imageRefresh: $("image-refresh"),
    imageAddScenes: $("image-add-scenes"),
    imageAddAllUnused: $("image-add-all-unused"),
    refreshEditor: $("refresh-editor"),
    dialogTitle: $("dialog-title"),
    dialogMessage: $("dialog-message"),
    dialogError: $("dialog-error"),
    dialogCancel: $("dialog-cancel"),
    dialogConfirm: $("dialog-confirm"),
    imageFileInput: $("image-file-input"),
    imageHelp: $("image-help"),
    imageStatus: $("image-status"),
    imageLibraryResults: $("image-library-results"),
    imageLibraryEmpty: $("image-library-empty"),
    imageSearch: $("image-search"),
    imageFilter: $("image-filter"),
    imageSort: $("image-sort"),
    imageViewToggle: $("image-view-toggle"),
    imageTotalCount: $("image-total-count"),
    imageUsedCount: $("image-used-count"),
    imageUnusedCount: $("image-unused-count"),
    imageBrokenCount: $("image-broken-count"),
    imageMissingCount: $("image-missing-count"),
    imageSelectionSummary: $("image-selection-summary"),
    imageUploadCompact: $("image-upload-compact"),
    imageRefreshCompact: $("image-refresh-compact"),
    openImageWorkspace: $("open-image-workspace"),
    openImageApproval: $("open-image-approval"),
    imageApprovalPreview: $("image-approval-preview"),
    imageApprovalCheck: $("image-approval-check"),
    imageApprovalConfirmation: $("image-approval-confirmation"),
    imageApprovalApply: $("image-approval-apply"),
    imageApprovalCancel: $("image-approval-cancel"),
    imageApprovalStatus: $("image-approval-status"),
    deleteHotspot: $("delete-hotspot"),
    duplicateHotspot: $("duplicate-hotspot"),
    orientationControls: $("orientation-controls"),
    orientation: $("orientation"),
    angle: $("angle"),
    angleOut: $("angle-out"),
    angleMinus: $("angle-minus"),
    anglePlus: $("angle-plus"),
    applyAngleAll: $("apply-angle-all"),
    zoomInitial: $("zoom-initial"),
    zoomInitialOut: $("zoom-initial-out"),
    zoomMin: $("zoom-min"),
    zoomMax: $("zoom-max"),
    zoomLimitsOut: $("zoom-limits-out"),
    zoomRange: $("zoom-range"),
    pitchEnabled: $("pitch-enabled"),
    pitchUp: $("pitch-up"),
    pitchUpOut: $("pitch-up-out"),
    pitchDown: $("pitch-down"),
    pitchDownOut: $("pitch-down-out"),
    levelPitch: $("level-pitch"),
    levelPitchOut: $("level-pitch-out"),
    levelRoll: $("level-roll"),
    levelRollOut: $("level-roll-out"),
    verticalSection: $("vertical-section"),
    verticalAlign: $("vertical-align"),
    verticalOut: $("vertical-out"),
    nadirEnabled: $("nadir-enabled"),
    nadirGlobal: $("nadir-global"),
    nadirGlobalOut: $("nadir-global-out"),
    nadirGlobalMode: $("nadir-global-mode"),
    nadirGlobalSolid: $("nadir-global-solid"),
    nadirGlobalBlur: $("nadir-global-blur"),
    nadirGlobalColor: $("nadir-global-color"),
    nadirGlobalHex: $("nadir-global-hex"),
    nadirGlobalBlurStrength: $("nadir-global-blur-strength"),
    nadirGlobalBlurOut: $("nadir-global-blur-out"),
    nadirGlobalFeather: $("nadir-global-feather"),
    nadirGlobalFeatherOut: $("nadir-global-feather-out"),
    nadirMode: $("nadir-mode"),
    nadirSceneDisabled: $("nadir-scene-disabled"),
    nadirScene: $("nadir-scene"),
    nadirSceneOut: $("nadir-scene-out"),
    nadirSceneAppearance: $("nadir-scene-appearance"),
    nadirSceneMode: $("nadir-scene-mode"),
    nadirSceneSolid: $("nadir-scene-solid"),
    nadirSceneBlur: $("nadir-scene-blur"),
    nadirSceneColor: $("nadir-scene-color"),
    nadirSceneHex: $("nadir-scene-hex"),
    nadirSceneBlurStrength: $("nadir-scene-blur-strength"),
    nadirSceneBlurOut: $("nadir-scene-blur-out"),
    nadirSceneFeather: $("nadir-scene-feather"),
    nadirSceneFeatherOut: $("nadir-scene-feather-out"),
    nadirPickGlobal: $("nadir-pick-global"),
    nadirPickScene: $("nadir-pick-scene"),
    nadirPickStatus: $("nadir-pick-status"),
    nadirCustom: $("nadir-custom"),
    nadirUseGlobal: $("nadir-use-global")
  };
  let activeWorkspace = null;
  let workspaceOpener = null;
  let relationshipMapZoom = 1;
  let renderedRelationshipSignature = "";
  const workspacePanel = (name) => workspaceLayer.querySelector(`[data-workspace="${name}"]`);
  const applyRelationshipMapZoom = () => {
    const svg = els.relationshipMap.querySelector("svg");
    if (svg) {
      const width = Number(svg.getAttribute("width")) || 960;
      const height = Number(svg.getAttribute("height")) || 540;
      svg.style.width = `${width * relationshipMapZoom}px`;
      svg.style.height = `${height * relationshipMapZoom}px`;
    }
    els.mapZoomOutput.value = `${Math.round(relationshipMapZoom * 100)}%`;
  };
  const closeWorkspace = ({ restoreFocus = true } = {}) => {
    if (!activeWorkspace) return;
    workspacePanel(activeWorkspace).hidden = true;
    workspaceLayer.hidden = true;
    document.body.classList.remove("ae-workspace-open");
    activeWorkspace = null;
    if (restoreFocus) workspaceOpener?.focus();
    workspaceOpener = null;
  };
  const openWorkspace = (name, opener) => {
    if (activeWorkspace) closeWorkspace({ restoreFocus: false });
    activeWorkspace = name;
    workspaceOpener = opener;
    workspaceLayer.hidden = false;
    for (const workspace of workspaceLayer.querySelectorAll("[data-workspace]")) {
      workspace.hidden = workspace.dataset.workspace !== name;
    }
    document.body.classList.add("ae-workspace-open");
    if (name === "relationship") {
      renderTourAnalysis();
      applyRelationshipMapZoom();
    } else if (name === "images") {
      renderImageManager();
    } else if (name === "network") {
      renderNetworkInfo();
    }
    requestAnimationFrame(() => workspacePanel(name)?.focus());
  };
  workspaceLayer.addEventListener("click", (event) => {
    if (event.target.closest("[data-workspace-close]")) closeWorkspace();
  });
  workspaceLayer.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeWorkspace();
      return;
    }
    if (event.key !== "Tab" || !activeWorkspace) return;
    const focusable = [...workspacePanel(activeWorkspace).querySelectorAll("button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex='-1'])")].filter((element) => !element.hidden && element.getClientRects().length);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  let dialogState = null;
  const closeDialog = () => {
    if (!dialogState) return;
    const previousFocus = dialogState.previousFocus;
    dialogState = null;
    dialogLayer.hidden = true;
    document.body.classList.remove("ae-dialog-open");
    if (previousFocus && typeof previousFocus.focus === "function") previousFocus.focus();
  };
  const openDialog = ({ title, message, confirmLabel, cancelLabel, confirmDanger = false, onConfirm, onCancel }) => {
    els.dialogTitle.textContent = title;
    els.dialogMessage.textContent = message;
    els.dialogError.hidden = true;
    els.dialogError.textContent = "";
    els.dialogConfirm.textContent = confirmLabel;
    els.dialogCancel.textContent = cancelLabel;
    els.dialogConfirm.disabled = false;
    els.dialogCancel.disabled = false;
    els.dialogConfirm.classList.toggle("ae-button--danger", confirmDanger);
    els.dialogConfirm.classList.toggle("ae-publish-button", !confirmDanger);
    dialogState = { onConfirm, onCancel, previousFocus: document.activeElement };
    dialogLayer.hidden = false;
    document.body.classList.add("ae-dialog-open");
    requestAnimationFrame(() => els.dialogConfirm.focus());
  };
  const cancelDialog = () => {
    if (!dialogState || els.dialogCancel.disabled) return;
    const handler = dialogState.onCancel;
    closeDialog();
    handler?.();
  };
  els.dialogCancel.addEventListener("click", cancelDialog);
  els.dialogConfirm.addEventListener("click", () => dialogState?.onConfirm?.());
  dialogLayer.addEventListener("click", (event) => {
    if (event.target === dialogLayer) cancelDialog();
  });
  dialogLayer.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      cancelDialog();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = [els.dialogCancel, els.dialogConfirm].filter((button) => !button.disabled);
    if (!focusable.length) {
      event.preventDefault();
      return;
    }
    const first = focusable[0];
    const last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  els.openMapWorkspace.addEventListener("click", (event) => openWorkspace("relationship", event.currentTarget));
  els.openImageWorkspace.addEventListener("click", (event) => openWorkspace("images", event.currentTarget));
  els.mapZoomIn.addEventListener("click", () => {
    relationshipMapZoom = Math.min(2, relationshipMapZoom + 0.15);
    applyRelationshipMapZoom();
  });
  els.mapZoomOut.addEventListener("click", () => {
    relationshipMapZoom = Math.max(0.5, relationshipMapZoom - 0.15);
    applyRelationshipMapZoom();
  });
  els.mapReset.addEventListener("click", () => {
    relationshipMapZoom = 1;
    els.relationshipMap.scrollTo({ left: 0, top: 0 });
    applyRelationshipMapZoom();
  });
  els.mapFit.addEventListener("click", () => {
    const svg = els.relationshipMap.querySelector("svg");
    if (!svg) return;
    relationshipMapZoom = Math.min(1.5, Math.max(0.5, (els.relationshipMap.clientWidth - 24) / Number(svg.getAttribute("width"))));
    applyRelationshipMapZoom();
  });
  const dockedMedia = window.matchMedia(`(min-width: ${EDITOR_DOCK_BREAKPOINT}px)`);
  const minimizeButton = panel.querySelector(".ae-min");
  const railTabs = /* @__PURE__ */ new Map([
    ["edit", ["\u062A", "\u0627\u0644\u062A\u062D\u0631\u064A\u0631"]],
    ["scenes", ["\u0645", "\u0627\u0644\u0645\u0634\u0627\u0647\u062F"]],
    ["assets", ["\u0635", "\u0627\u0644\u0635\u0648\u0631 \u0648\u0627\u0644\u0645\u0644\u0641\u0627\u062A"]],
    ["inspection", ["\u0641", "\u0627\u0644\u0641\u062D\u0635"]]
  ]);
  let editorWidth = EDITOR_WIDTH_DEFAULT;
  let editorCollapsed = false;
  let autoSizeFrame = 0;
  let resizeFrame = 0;
  let pendingResizeWidth = null;
  let resizeGesture = null;
  let sceneBrowserListView = false;
  try {
    const storedWidth = Number(localStorage.getItem(EDITOR_WIDTH_KEY));
    if (Number.isFinite(storedWidth) && storedWidth > 0) editorWidth = storedWidth;
    editorCollapsed = localStorage.getItem(EDITOR_COLLAPSED_KEY) === "true";
  } catch {
  }
  const editorWidthLimits = () => ({
    min: EDITOR_WIDTH_MIN,
    max: Math.max(EDITOR_WIDTH_MIN, Math.min(
      EDITOR_WIDTH_MAX,
      Math.floor(window.innerWidth * 0.42),
      window.innerWidth - EDITOR_MIN_VIEWER_WIDTH
    ))
  });
  const scheduleViewerAutoSize = () => {
    cancelAnimationFrame(autoSizeFrame);
    autoSizeFrame = requestAnimationFrame(() => {
      autoSizeFrame = 0;
      viewer.autoSize();
    });
  };
  const syncSidebarLayout = () => {
    const docked = dockedMedia.matches && !previewing;
    const { min, max } = editorWidthLimits();
    const appliedWidth = Math.min(max, Math.max(min, editorWidth));
    panel.style.setProperty("--ae-sidebar-width", `${appliedWidth}px`);
    document.body.style.setProperty(
      "--ae-editor-layout-width",
      `${docked ? editorCollapsed ? EDITOR_COLLAPSED_WIDTH : appliedWidth : 0}px`
    );
    els.resizeHandle.setAttribute("aria-valuemin", String(min));
    els.resizeHandle.setAttribute("aria-valuemax", String(max));
    els.resizeHandle.setAttribute("aria-valuenow", String(Math.round(appliedWidth)));
    els.resizeHandle.setAttribute("aria-valuetext", `${Math.round(appliedWidth)} \u0628\u0643\u0633\u0644`);
    scheduleViewerAutoSize();
  };
  const setEditorWidth = (width, { persist = false } = {}) => {
    const { min, max } = editorWidthLimits();
    editorWidth = Math.min(max, Math.max(min, Number(width) || EDITOR_WIDTH_DEFAULT));
    syncSidebarLayout();
    if (persist) {
      try {
        localStorage.setItem(EDITOR_WIDTH_KEY, String(Math.round(editorWidth)));
      } catch {
      }
    }
  };
  const setEditorCollapsed = (collapsed, { persist = true } = {}) => {
    editorCollapsed = !!collapsed;
    panel.classList.toggle("is-collapsed", editorCollapsed);
    minimizeButton.setAttribute("aria-expanded", String(!editorCollapsed));
    minimizeButton.setAttribute("aria-label", editorCollapsed ? "\u062A\u0648\u0633\u064A\u0639 \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u062C\u0627\u0646\u0628\u064A" : "\u062A\u0635\u063A\u064A\u0631 \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u062C\u0627\u0646\u0628\u064A");
    minimizeButton.title = editorCollapsed ? "\u062A\u0648\u0633\u064A\u0639 \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u062C\u0627\u0646\u0628\u064A" : "\u062A\u0635\u063A\u064A\u0631 \u0627\u0644\u0634\u0631\u064A\u0637 \u0627\u0644\u062C\u0627\u0646\u0628\u064A";
    minimizeButton.textContent = editorCollapsed ? "+" : "\u2212";
    if (persist) {
      try {
        localStorage.setItem(EDITOR_COLLAPSED_KEY, String(editorCollapsed));
      } catch {
      }
    }
    syncSidebarLayout();
  };
  const updateRailTab = (tabId) => {
    const [shortLabel, label] = railTabs.get(tabId) || railTabs.get("edit");
    els.railTab.textContent = shortLabel;
    els.railTab.title = `\u0627\u0644\u0642\u0633\u0645 \u0627\u0644\u0646\u0634\u0637: ${label}`;
    els.railTab.setAttribute("aria-label", `\u0627\u0644\u0642\u0633\u0645 \u0627\u0644\u0646\u0634\u0637: ${label}`);
  };
  panel.addEventListener("ae-tab-change", (event) => updateRailTab(event.detail.tabId));
  updateRailTab(editorTabs.activeTab);
  minimizeButton.addEventListener("click", () => setEditorCollapsed(!editorCollapsed));
  els.railExpand.addEventListener("click", () => setEditorCollapsed(false));
  els.resizeHandle.addEventListener("dblclick", () => setEditorWidth(EDITOR_WIDTH_DEFAULT, { persist: true }));
  els.resizeHandle.addEventListener("keydown", (event) => {
    if (!dockedMedia.matches || editorCollapsed) return;
    const step = event.shiftKey ? 40 : 10;
    let width = null;
    if (event.key === "ArrowLeft") width = editorWidth + step;
    else if (event.key === "ArrowRight") width = editorWidth - step;
    else if (event.key === "Home") width = editorWidthLimits().min;
    else if (event.key === "End") width = editorWidthLimits().max;
    if (width == null) return;
    event.preventDefault();
    setEditorWidth(width, { persist: true });
  });
  els.resizeHandle.addEventListener("pointerdown", (event) => {
    if (!dockedMedia.matches || editorCollapsed || event.button !== 0) return;
    event.preventDefault();
    resizeGesture = { pointerId: event.pointerId, startX: event.clientX, startWidth: editorWidth };
    els.resizeHandle.setPointerCapture(event.pointerId);
    document.body.classList.add("ae-resizing");
  });
  els.resizeHandle.addEventListener("pointermove", (event) => {
    if (!resizeGesture || resizeGesture.pointerId !== event.pointerId) return;
    event.preventDefault();
    pendingResizeWidth = resizeGesture.startWidth + resizeGesture.startX - event.clientX;
    if (resizeFrame) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      setEditorWidth(pendingResizeWidth);
    });
  });
  const finishSidebarResize = (event) => {
    if (!resizeGesture || resizeGesture.pointerId !== event.pointerId) return;
    if (resizeFrame) {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = 0;
      setEditorWidth(pendingResizeWidth);
    }
    resizeGesture = null;
    pendingResizeWidth = null;
    document.body.classList.remove("ae-resizing");
    if (els.resizeHandle.hasPointerCapture(event.pointerId)) els.resizeHandle.releasePointerCapture(event.pointerId);
    setEditorWidth(editorWidth, { persist: true });
  };
  els.resizeHandle.addEventListener("pointerup", finishSidebarResize);
  els.resizeHandle.addEventListener("pointercancel", finishSidebarResize);
  dockedMedia.addEventListener("change", syncSidebarLayout);
  window.addEventListener("resize", syncSidebarLayout);
  document.addEventListener("fullscreenchange", scheduleViewerAutoSize);
  setEditorCollapsed(editorCollapsed, { persist: false });
  const currentNodeId = () => tour.getCurrentNode()?.id ?? model.nodes[0]?.id ?? null;
  const normaliseHotspotIndex = (value) => {
    if (value === "" || value == null) return -1;
    const index = Number(value);
    return Number.isInteger(index) && index >= 0 ? index : -1;
  };
  const selectHotspot = (index, nodeId = currentNodeId()) => {
    const resolvedIndex = normaliseHotspotIndex(index);
    const link = model.listLinks(nodeId)[resolvedIndex];
    selectedIndex = link ? resolvedIndex : -1;
    selectedHotspotId = link?.data?.hotspotId || null;
    return link || null;
  };
  const reconcileHotspotSelection = (nodeId = currentNodeId()) => {
    const links = model.listLinks(nodeId);
    if (selectedHotspotId) {
      const stableIndex = links.findIndex((link) => link.data?.hotspotId === selectedHotspotId);
      if (stableIndex >= 0) {
        selectedIndex = stableIndex;
        return;
      }
      selectedIndex = -1;
      selectedHotspotId = null;
      return;
    }
    if (selectedIndex >= 0 && selectedIndex < links.length) {
      selectedHotspotId = links[selectedIndex]?.data?.hotspotId || null;
    } else {
      selectedIndex = -1;
    }
  };
  const localPublishingAvailable = isLocalEditorHostname(location.hostname);
  const publishAllowed = isLoopbackHostname(location.hostname);
  els.publish.disabled = !publishAllowed;
  els.publishHelp.textContent = publishAllowed ? "\u0627\u0644\u0646\u0634\u0631 \u0627\u0644\u0645\u062D\u0644\u064A \u064A\u062D\u062F\u0651\u062B \u0645\u0644\u0641 \u0627\u0644\u0625\u0639\u062F\u0627\u062F \u0627\u0644\u0642\u0627\u0628\u0644 \u0644\u0644\u0646\u0634\u0631 \u062B\u0645 \u064A\u0639\u064A\u062F \u0628\u0646\u0627\u0621 \u0627\u0644\u0645\u0648\u0642\u0639." : localPublishingAvailable ? "\u0627\u0644\u0646\u0634\u0631 \u064A\u062A\u0645 \u0645\u0646 \u0627\u0644\u062C\u0647\u0627\u0632 \u0627\u0644\u0645\u0636\u064A\u0641 (localhost) \u0641\u0642\u0637\u060C \u0648\u0644\u064A\u0633 \u0639\u0628\u0631 \u0631\u0627\u0628\u0637 \u0627\u0644\u0634\u0628\u0643\u0629 \u0627\u0644\u0645\u062D\u0644\u064A\u0629." : "\u0627\u0644\u0646\u0634\u0631 \u0645\u0639\u0637\u0651\u0644 \u0639\u0644\u0649 \u0627\u0644\u0645\u0648\u0642\u0639 \u0627\u0644\u0645\u0646\u0634\u0648\u0631. \u0627\u0641\u062A\u062D \u0627\u0644\u0645\u062D\u0631\u0631 \u0639\u0628\u0631 npm run dev \u0644\u0646\u0634\u0631 \u0627\u0644\u062A\u063A\u064A\u064A\u0631\u0627\u062A.";
  els.restorePublished.disabled = !publishAllowed;
  let capturing = null;
  let deletePending = null;
  let colorPicking = null;
  let hotspotSceneDrag = null;
  let hotspotAutoPanFrame = 0;
  let hotspotAutoPanTime = 0;
  let selectedNodeId = currentNodeId();
  let pendingHotspotSelection = null;
  let suppressViewerClickUntil = 0;
  let draggedHotspot = null;
  let draftSaveTimer = null;
  let deferredDraftTimer = null;
  let deferredAnalysisTimer = null;
  let deferredTechnicalTimer = null;
  let deferredHotspotPersistTimer = null;
  const revisionTracker = createSaveRevisionTracker();
  let failedDraft = null;
  let localDraftSaved = false;
  let serverDraftSaved = false;
  let draftHasDurableCopy = false;
  let draftValidationValid = true;
  let bulkAddInProgress = false;
  if (draftSource !== "browser" || !localPublishingAvailable) {
    revisionTracker.seedSaved(JSON.stringify(model.toConfiguration()));
  }
  const isEditorDirty = () => revisionTracker.isDirty(JSON.stringify(model.toConfiguration()));
  const history = [];
  let historyIndex = -1;
  let historyRestoring = false;
  let lastHistoryChange = { key: "", time: 0 };
  let forcedHistoryKey = null;
  let hotspotIdSequence = 0;
  let destructiveActionPending = false;
  let duplicateActionUntil = 0;
  let sceneViewCapture = null;
  let thumbnailCapture = null;
  let endDestinationSectionWorkflow = null;
  let endSceneViewSectionWorkflow = null;
  let endThumbnailSectionWorkflow = null;
  let thumbnailPreviewFrame = null;
  let thumbnailPreviewObserver = null;
  let thumbnailPreviewRenderToken = 0;
  const thumbnailRevisions = /* @__PURE__ */ new Map();
  const tileStates = /* @__PURE__ */ new Map();
  const processingTiles = /* @__PURE__ */ new Set();
  let bulkTiles = false;
  let bulkAppearanceBusy = false;
  let bulkAppearanceUntil = 0;
  const renderDiagnostics = new URLSearchParams(location.search).get("debugRender") === "1" ? { full: 0, appearance: 0, position: 0, analysis: 0, relationshipMap: 0, imageLibrary: 0, tiles: 0 } : null;
  const countRenderDomain = (domain) => {
    if (renderDiagnostics) {
      renderDiagnostics[domain] += 1;
      panel.dataset.renderDiagnostics = JSON.stringify(renderDiagnostics);
    }
  };
  if (renderDiagnostics) window.__beitNhar8RenderDiagnostics = renderDiagnostics;
  function uniqueHotspotId() {
    const used = new Set(model.nodes.flatMap((node) => model.listLinks(node.id).map((link) => link.data?.hotspotId).filter(Boolean)));
    let id;
    do {
      hotspotIdSequence += 1;
      id = `hotspot-${Date.now().toString(36)}-${hotspotIdSequence.toString(36)}`;
    } while (used.has(id));
    return id;
  }
  function updateHistoryButtons() {
    els.undo.disabled = historyIndex <= 0;
    els.redo.disabled = historyIndex < 0 || historyIndex >= history.length - 1;
  }
  function historyContext(config) {
    const position = viewer.getPosition();
    return {
      config: cloneTourConfiguration(config),
      sceneId: currentNodeId(),
      selectedIndex,
      selectedHotspotId,
      view: { yaw: position.yaw, pitch: position.pitch, zoom: viewer.getZoomLevel() }
    };
  }
  function classifyHistoryChange(previous, next) {
    if (!previous) return { key: "initial", groupable: false };
    if (forcedHistoryKey) {
      const key = forcedHistoryKey;
      forcedHistoryKey = null;
      return { key, groupable: false };
    }
    const previousIds = previous.scenes.map((scene) => scene.id).join("|");
    const nextIds = next.scenes.map((scene) => scene.id).join("|");
    if (previousIds !== nextIds) return { key: "scene-structure", groupable: false };
    if (JSON.stringify(previous.tourSettings?.filmstrip?.order) !== JSON.stringify(next.tourSettings?.filmstrip?.order)) {
      return { key: "filmstrip-order", groupable: false };
    }
    for (let sceneIndex = 0; sceneIndex < next.scenes.length; sceneIndex += 1) {
      const before = previous.scenes[sceneIndex];
      const after = next.scenes[sceneIndex];
      if ((before.links?.length || 0) !== (after.links?.length || 0)) {
        return { key: `hotspot-structure:${after.id}`, groupable: false };
      }
      for (let linkIndex = 0; linkIndex < (after.links?.length || 0); linkIndex += 1) {
        const oldLink = before.links[linkIndex];
        const newLink = after.links[linkIndex];
        if (JSON.stringify(oldLink.position) !== JSON.stringify(newLink.position)) {
          return { key: `hotspot-position:${after.id}:${linkIndex}`, groupable: false };
        }
        const oldView = oldLink.data?.targetView ?? oldLink.data?.destinationView;
        const newView = newLink.data?.targetView ?? newLink.data?.destinationView;
        if (JSON.stringify(oldView) !== JSON.stringify(newView)) {
          return { key: `target-view:${after.id}:${linkIndex}`, groupable: false };
        }
      }
    }
    return { key: `property:${currentNodeId()}:${selectedIndex}`, groupable: true };
  }
  function observeHistory(config) {
    if (historyRestoring) return;
    const current = history[historyIndex]?.config;
    if (current && JSON.stringify(current) === JSON.stringify(config)) return;
    const change = classifyHistoryChange(current, config);
    const now = performance.now();
    if (historyIndex >= 0 && change.groupable && lastHistoryChange.key === change.key && now - lastHistoryChange.time < 450 && historyIndex === history.length - 1) {
      history[historyIndex] = historyContext(config);
    } else {
      if (historyIndex < history.length - 1) history.splice(historyIndex + 1);
      history.push(historyContext(config));
      if (history.length > 50) history.shift();
      historyIndex = history.length - 1;
    }
    lastHistoryChange = { key: change.key, time: now };
    updateHistoryButtons();
  }
  const panoramaImages = /* @__PURE__ */ new Map();
  function setColorPicking(target) {
    colorPicking = target;
    viewer.container.classList.toggle("ae-picking-color", !!target);
    els.nadirPickStatus.textContent = target ? "\u0627\u0646\u0642\u0631 \u0623\u064A \u0646\u0642\u0637\u0629 \u0638\u0627\u0647\u0631\u0629 \u0641\u064A \u0627\u0644\u0628\u0627\u0646\u0648\u0631\u0627\u0645\u0627 \u0644\u0627\u062E\u062A\u064A\u0627\u0631 \u0644\u0648\u0646 \u0627\u0644\u0628\u0643\u0633\u0644 \u0627\u0644\u0641\u0639\u0644\u064A \xB7 Esc \u0644\u0644\u0625\u0644\u063A\u0627\u0621" : "\u0627\u062E\u062A\u064A\u0627\u0631 \u0627\u0644\u0644\u0648\u0646 \u064A\u0642\u0631\u0623 \u0628\u0643\u0633\u0644 \u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u0639\u0646\u062F \u0646\u0642\u0637\u0629 \u0627\u0644\u0646\u0642\u0631.";
  }
  async function samplePanoramaColor(data) {
    const node = model.getNode(currentNodeId());
    if (!node || data.textureX == null || data.textureY == null) return null;
    if (!panoramaImages.has(node.panorama)) {
      panoramaImages.set(node.panorama, new Promise((resolve, reject) => {
        const image2 = new Image();
        image2.crossOrigin = "anonymous";
        image2.onload = () => resolve(image2);
        image2.onerror = reject;
        image2.src = node.panorama;
      }));
    }
    const image = await panoramaImages.get(node.panorama);
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const x = Math.min(image.naturalWidth - 1, Math.max(0, Math.floor(data.textureX)));
    const y = Math.min(image.naturalHeight - 1, Math.max(0, Math.floor(data.textureY)));
    context.drawImage(image, x, y, 1, 1, 0, 0, 1, 1);
    const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
    return `#${[r, g, b].map((value) => value.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
  }
  function note(msg) {
    els.note.textContent = msg;
    clearTimeout(note._t);
    note._t = setTimeout(() => els.note.textContent = "", 2600);
  }
  function setPublishStatus(message, type = "") {
    els.publishStatus.textContent = message;
    els.publishStatus.dataset.state = type;
  }
  let currentAnalysis = null;
  let currentAnalysisSignature = "";
  const issueDestination = (item) => {
    if (item.hotspotIndex != null) return { tab: "edit", section: "appearance" };
    const context = `${item.code || ""} ${item.message || ""}`;
    if (/tile/i.test(context)) return { tab: "assets", section: "tiles" };
    if (/panorama|thumbnail|image|الصورة|البانوراما/i.test(context)) return { tab: "assets", section: "images" };
    if (/filmstrip|numbering|ترقيم|الشريط/i.test(context)) return { tab: "scenes", section: "filmstrip" };
    if (/nadir|غطاء/i.test(context)) return { tab: "scenes", section: "nadir" };
    if (/viewSettings|initialView|sceneView|zoom|pitch|levelCorrection|العرض|التكبير|الميل/i.test(context)) {
      return { tab: "scenes", section: "scene-view" };
    }
    return item.sceneId ? { tab: "edit", section: "current-scene" } : { tab: "inspection", section: "validation" };
  };
  const issueButton = (item) => {
    const scene = model.getNode(item.sceneId);
    const link = item.hotspotIndex != null ? model.listLinks(item.sceneId)[item.hotspotIndex] : null;
    const hotspotName = link?.data?.hotspotLabel || link?.data?.hotspotId || (item.hotspotIndex != null ? `\u0646\u0642\u0637\u0629 ${item.hotspotIndex + 1}` : "");
    const destination = issueDestination(item);
    return `<button type="button" class="ae-validation-item" data-issue-scene="${escapeHtml(item.sceneId || "")}" data-issue-tab="${destination.tab}" data-issue-section="${destination.section}"${item.hotspotIndex != null ? ` data-issue-hotspot="${item.hotspotIndex}"` : ""}><b>${escapeHtml(scene?.name || item.sceneId || "\u0627\u0644\u062C\u0648\u0644\u0629")}${scene?.id ? ` <small>(${escapeHtml(scene.id)})</small>` : ""}</b>${hotspotName ? `<span>${escapeHtml(hotspotName)}</span>` : ""}<small>${escapeHtml(item.message)}</small></button>`;
  };
  function renderRelationshipMap(analysis) {
    if (!analysis || activeWorkspace !== "relationship") return;
    countRenderDomain("relationshipMap");
    const filmstrip = model.getFilmstripSettings();
    const numbering = model.getSceneNumbering();
    const visibleOrder = filmstrip.order.filter((id) => !filmstrip.hidden.includes(id));
    const numberingLanguage = numbering.language === "auto" ? document.documentElement.lang?.startsWith("ar") ? "ar" : "en" : numbering.language;
    const truncateText = (value, maxLength) => value.length > maxLength ? `${value.slice(0, Math.max(1, maxLength - 1))}\u2026` : value;
    const sceneDisplay = (scene) => {
      const visibleIndex = visibleOrder.indexOf(scene.id);
      if (!numbering.enabled || visibleIndex < 0) return { primary: scene.name, secondary: "" };
      const number = visibleIndex + 1;
      const primary = numbering.prefixMode === "scene" ? `${numberingLanguage === "ar" ? "\u0645\u0634\u0647\u062F" : "Scene"} ${number}` : String(number);
      return { primary, secondary: scene.name };
    };
    const sceneThumbnail = (scene) => {
      const generated = managedImages.find((image) => image.url === scene.panorama && image.valid && image.hasThumbnail)?.thumbnail || "";
      return { primary: scene.thumbnail || generated, fallback: scene.thumbnail && generated !== scene.thumbnail ? generated : "" };
    };
    const relationshipSignature = JSON.stringify({
      scenes: model.nodes.map(({ id, name }) => ({ id, name })),
      edges: analysis.connectivity.edges,
      unreachable: analysis.connectivity.unreachable,
      deadEnds: analysis.connectivity.deadEnds
    });
    const unreachable = new Set(analysis.connectivity.unreachable);
    const deadEnds = new Set(analysis.connectivity.deadEnds);
    const current = currentNodeId();
    const sceneStates = (sceneId) => [
      sceneId === analysis.connectivity.startSceneId ? "\u0627\u0644\u0628\u062F\u0627\u064A\u0629" : "",
      sceneId === current ? "\u0627\u0644\u062D\u0627\u0644\u064A" : "",
      unreachable.has(sceneId) ? "\u063A\u064A\u0631 \u0642\u0627\u0628\u0644 \u0644\u0644\u0648\u0635\u0648\u0644" : "",
      deadEnds.has(sceneId) ? "\u0646\u0647\u0627\u064A\u0629 \u0645\u0633\u0627\u0631" : ""
    ].filter(Boolean);
    const statusBadges = (states) => {
      const widths = { "\u0627\u0644\u0628\u062F\u0627\u064A\u0629": 46, "\u0627\u0644\u062D\u0627\u0644\u064A": 42, "\u063A\u064A\u0631 \u0642\u0627\u0628\u0644 \u0644\u0644\u0648\u0635\u0648\u0644": 92, "\u0646\u0647\u0627\u064A\u0629 \u0645\u0633\u0627\u0631": 68 };
      const rows2 = [[]];
      let rowWidth = 0;
      for (const state of states) {
        const width2 = widths[state] || 56;
        if (rowWidth && rowWidth + 5 + width2 > 162) {
          rows2.push([]);
          rowWidth = 0;
        }
        rows2.at(-1).push({ state, width: width2 });
        rowWidth += (rowWidth ? 5 : 0) + width2;
      }
      return rows2.slice(0, 2).map((row, rowIndex) => {
        const total = row.reduce((sum, badge) => sum + badge.width, 0) + Math.max(0, row.length - 1) * 5;
        let x = (180 - total) / 2;
        return row.map(({ state, width: width2 }) => {
          const markup = `<g class="ae-map-badge" data-state="${escapeHtml(state)}"><rect x="${x}" y="${126 + rowIndex * 20}" width="${width2}" height="16" rx="8"></rect><text x="${x + width2 / 2}" y="${138 + rowIndex * 20}" text-anchor="middle">${escapeHtml(state)}</text></g>`;
          x += width2 + 5;
          return markup;
        }).join("");
      }).join("");
    };
    if (relationshipSignature === renderedRelationshipSignature && els.relationshipMap.querySelector("svg")) {
      for (const node of els.relationshipMap.querySelectorAll("[data-map-scene]")) {
        const scene = model.getNode(node.dataset.mapScene);
        const states = sceneStates(node.dataset.mapScene);
        const stateText = states.join(" \xB7 ") || "\u0645\u0634\u0647\u062F";
        const display = sceneDisplay(scene);
        const thumbnail = sceneThumbnail(scene);
        node.classList.toggle("is-current", node.dataset.mapScene === current);
        node.classList.toggle("is-selected", node.dataset.mapScene === current);
        node.querySelector(".ae-map-label").textContent = truncateText(display.primary, 24);
        node.querySelector(".ae-map-scene-name").textContent = truncateText(display.secondary, 28);
        node.querySelector(".ae-map-badges").innerHTML = statusBadges(states);
        const image = node.querySelector(".ae-map-thumbnail");
        image.setAttribute("href", thumbnail.primary || "");
        image.dataset.fallback = thumbnail.fallback;
        image.dataset.fallbackTried = "";
        image.hidden = !thumbnail.primary;
        node.setAttribute("aria-label", `\u0627\u0641\u062A\u062D ${scene?.name || node.dataset.mapScene}\u060C ${stateText}`);
      }
      for (const edge of els.relationshipMap.querySelectorAll("[data-map-source]")) {
        const selected = edge.dataset.mapSource === current && Number(edge.dataset.mapHotspot) === selectedIndex;
        edge.nextElementSibling?.classList.toggle("is-selected", selected);
        const stateLabel = `${selected ? "\u060C \u0627\u0644\u0631\u0627\u0628\u0637 \u0627\u0644\u0645\u062D\u062F\u062F" : ""}${edge.dataset.mapBroken === "true" ? "\u060C \u0631\u0627\u0628\u0637 \u0645\u0643\u0633\u0648\u0631" : ""}`;
        edge.setAttribute("aria-label", `${edge.dataset.mapSource} \u0625\u0644\u0649 ${edge.dataset.mapTarget || "\u0648\u062C\u0647\u0629 \u0645\u0641\u0642\u0648\u062F\u0629"}${stateLabel}`);
      }
      return;
    }
    const previousLeft = els.relationshipMap.scrollLeft;
    const previousTop = els.relationshipMap.scrollTop;
    const scenes = model.nodes;
    const columns = Math.max(1, Math.ceil(Math.sqrt(scenes.length)));
    const cellWidth = 230;
    const cellHeight = 220;
    const width = Math.max(440, columns * cellWidth + 60);
    const rows = Math.ceil(scenes.length / columns);
    const height = Math.max(250, rows * cellHeight + 70);
    const positions = new Map(scenes.map((scene, index) => [scene.id, {
      x: 40 + index % columns * cellWidth,
      y: 35 + Math.floor(index / columns) * cellHeight
    }]));
    const edges = analysis.connectivity.edges.map((edge) => {
      const source = positions.get(edge.sourceId);
      const target = positions.get(edge.targetId);
      if (!source) return "";
      const x1 = source.x + 90, y1 = source.y + 92;
      const x2 = target ? target.x + 90 : source.x + 185;
      const y2 = target ? target.y + 92 : source.y - 15;
      const midX = (x1 + x2) / 2;
      const midY = (y1 + y2) / 2 - 24;
      const selected = edge.sourceId === current && edge.hotspotIndex === selectedIndex;
      const stateLabel = `${selected ? "\u060C \u0627\u0644\u0631\u0627\u0628\u0637 \u0627\u0644\u0645\u062D\u062F\u062F" : ""}${edge.broken ? "\u060C \u0631\u0627\u0628\u0637 \u0645\u0643\u0633\u0648\u0631" : ""}`;
      const path = `M ${x1} ${y1} Q ${midX} ${midY} ${x2} ${y2}`;
      return `<path class="ae-map-edge-hit" d="${path}" tabindex="0" role="button"
        aria-label="${escapeHtml(edge.sourceId)} \u0625\u0644\u0649 ${escapeHtml(edge.targetId || "\u0648\u062C\u0647\u0629 \u0645\u0641\u0642\u0648\u062F\u0629")}${stateLabel}" data-map-source="${escapeHtml(edge.sourceId)}" data-map-target="${escapeHtml(edge.targetId || "")}" data-map-broken="${edge.broken}" data-map-hotspot="${edge.hotspotIndex}">
        <title>${escapeHtml(edge.sourceId)} \u2192 ${escapeHtml(edge.targetId || "\u0645\u0641\u0642\u0648\u062F")}${stateLabel}</title></path>
        <path class="ae-map-edge${selected ? " is-selected" : ""}${edge.broken ? " is-broken" : ""}" d="${path}" fill="none"
          marker-end="url(#${edge.broken ? "ae-map-arrow-broken" : "ae-map-arrow"})" aria-hidden="true"></path>`;
    }).join("");
    const nodesMarkup = scenes.map((scene) => {
      const p = positions.get(scene.id);
      const classes = [
        "ae-map-node",
        scene.id === analysis.connectivity.startSceneId ? "is-start" : "",
        scene.id === current ? "is-current is-selected" : "",
        unreachable.has(scene.id) ? "is-unreachable" : "",
        deadEnds.has(scene.id) ? "is-dead-end" : ""
      ].filter(Boolean).join(" ");
      const states = sceneStates(scene.id);
      const stateText = states.join(" \xB7 ") || "\u0645\u0634\u0647\u062F";
      const display = sceneDisplay(scene);
      const thumbnail = sceneThumbnail(scene);
      return `<g class="${classes}" data-map-scene="${escapeHtml(scene.id)}" transform="translate(${p.x} ${p.y})" tabindex="0" role="button" aria-label="\u0627\u0641\u062A\u062D ${escapeHtml(scene.name)}\u060C ${escapeHtml(stateText)}">
        <title>${escapeHtml(scene.name)} (${escapeHtml(scene.id)}) \u2014 ${escapeHtml(stateText)}</title>
        <rect class="ae-map-card" width="180" height="184" rx="12"></rect>
        <text class="ae-map-label" x="90" y="19" text-anchor="middle">${escapeHtml(truncateText(display.primary, 24))}</text>
        <text class="ae-map-scene-name" x="90" y="33" text-anchor="middle">${escapeHtml(truncateText(display.secondary, 28))}</text>
        <rect class="ae-map-thumbnail-placeholder" x="10" y="40" width="160" height="78" rx="7"></rect>
        <text class="ae-map-thumbnail-empty" x="90" y="83" text-anchor="middle">\u0644\u0627 \u062A\u0648\u062C\u062F \u0635\u0648\u0631\u0629 \u0645\u0635\u063A\u0631\u0629</text>
        <image class="ae-map-thumbnail" href="${escapeHtml(thumbnail.primary || "")}" data-fallback="${escapeHtml(thumbnail.fallback)}" x="10" y="40" width="160" height="78" preserveAspectRatio="xMidYMid slice"${thumbnail.primary ? "" : " hidden"}></image>
        <g class="ae-map-badges">${statusBadges(states)}</g>
        <text class="ae-map-id" x="90" y="176" text-anchor="middle">${escapeHtml(truncateText(scene.id, 28))}</text>
      </g>`;
    }).join("");
    els.relationshipMap.innerHTML = `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-label="${scenes.length} \u0645\u0634\u0627\u0647\u062F \u0648${analysis.connectivity.edges.length} \u0631\u0648\u0627\u0628\u0637">
      <defs><marker id="ae-map-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z"></path></marker><marker id="ae-map-arrow-broken" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z"></path></marker></defs>
      ${edges}${nodesMarkup}</svg>`;
    renderedRelationshipSignature = relationshipSignature;
    applyRelationshipMapZoom();
    els.relationshipMap.scrollLeft = previousLeft;
    els.relationshipMap.scrollTop = previousTop;
  }
  function renderTourAnalysis() {
    countRenderDomain("analysis");
    const analysisSignature = JSON.stringify({
      scenes: model.nodes.map((scene) => ({
        id: scene.id,
        name: scene.name,
        panorama: scene.panorama,
        thumbnail: scene.thumbnail,
        tiles: scene.tiles,
        initialView: scene.initialView,
        viewSettings: scene.viewSettings,
        links: model.listLinks(scene.id).map((link) => ({
          nodeId: link.nodeId,
          data: link.data ? {
            hotspotId: link.data.hotspotId,
            targetView: link.data.targetView,
            destinationView: link.data.destinationView
          } : null
        }))
      })),
      tourSettings: model.toConfiguration().tourSettings,
      assets: managedImages.map(({ url, valid, hasThumbnail }) => ({ url, valid, hasThumbnail })),
      thumbnails: managedThumbnailUrls
    });
    if (currentAnalysis && analysisSignature === currentAnalysisSignature) {
      els.publish.disabled = !publishAllowed || !currentAnalysis.valid;
      renderRelationshipMap(currentAnalysis);
      return currentAnalysis;
    }
    currentAnalysisSignature = analysisSignature;
    currentAnalysis = analyzeTourConfiguration(model.toConfiguration(), {
      assets: managedImages,
      thumbnailUrls: managedThumbnailUrls
    });
    els.publish.disabled = !publishAllowed || !currentAnalysis.valid;
    const { summary, connectivity, results } = currentAnalysis;
    els.railValidation.hidden = summary.errorCount === 0;
    els.railValidation.textContent = String(summary.errorCount);
    els.railValidation.title = summary.errorCount ? `${summary.errorCount} \u0623\u062E\u0637\u0627\u0621 \u062A\u062D\u0642\u0642` : "\u0644\u0627 \u062A\u0648\u062C\u062F \u0623\u062E\u0637\u0627\u0621 \u062A\u062D\u0642\u0642";
    els.railValidation.setAttribute("aria-label", els.railValidation.title);
    accordion.setSummary(
      "validation",
      `${summary.errorCount} \u0623\u062E\u0637\u0627\u0621 \xB7 ${summary.warningCount} \u062A\u062D\u0630\u064A\u0631\u0627\u062A`,
      `${summary.errorCount} \u0623\u062E\u0637\u0627\u0621 \u0648${summary.warningCount} \u062A\u062D\u0630\u064A\u0631\u0627\u062A`
    );
    els.validationSummary.innerHTML = `<b>${summary.totalScenes} \u0645\u0634\u0627\u0647\u062F</b><span>${summary.totalNavigationHotspots} \u0646\u0642\u0627\u0637 \u0627\u0646\u062A\u0642\u0627\u0644</span><span class="is-error">${summary.errorCount} \u0623\u062E\u0637\u0627\u0621</span><span class="is-warning">${summary.warningCount} \u062A\u062D\u0630\u064A\u0631\u0627\u062A</span><span>${summary.unreachableSceneCount} \u063A\u064A\u0631 \u0642\u0627\u0628\u0644\u0629 \u0644\u0644\u0648\u0635\u0648\u0644</span>`;
    const groups = [
      ["\u0627\u0644\u0623\u062E\u0637\u0627\u0621", "error", results.errors],
      ["\u0627\u0644\u062A\u062D\u0630\u064A\u0631\u0627\u062A", "warning", results.warnings],
      ["\u0645\u0639\u0644\u0648\u0645\u0627\u062A", "info", results.info]
    ];
    els.validationResults.innerHTML = groups.map(([label, type, items]) => `<details class="ae-validation-group is-${type}"${type === "error" && items.length ? " open" : ""}>
      <summary>${label} (${items.length})</summary>${items.length ? items.map(issueButton).join("") : "<p>\u0644\u0627 \u062A\u0648\u062C\u062F \u0646\u062A\u0627\u0626\u062C.</p>"}</details>`).join("");
    const panels = [
      ["\u0627\u0644\u0645\u0634\u0627\u0647\u062F \u063A\u064A\u0631 \u0627\u0644\u0642\u0627\u0628\u0644\u0629 \u0644\u0644\u0648\u0635\u0648\u0644", connectivity.unreachable, "\u0644\u0627 \u064A\u0645\u0643\u0646 \u0627\u0644\u0648\u0635\u0648\u0644 \u0625\u0644\u064A\u0647\u0627 \u0645\u0646 \u0645\u0634\u0647\u062F \u0627\u0644\u0628\u062F\u0627\u064A\u0629."],
      ["\u0627\u0644\u0645\u0634\u0627\u0647\u062F \u0627\u0644\u0645\u0639\u0632\u0648\u0644\u0629", connectivity.isolated, "\u0644\u0627 \u062A\u0645\u0644\u0643 \u0631\u0648\u0627\u0628\u0637 \u062F\u062E\u0648\u0644 \u0623\u0648 \u062E\u0631\u0648\u062C."],
      ["\u0646\u0647\u0627\u064A\u0627\u062A \u0627\u0644\u0645\u0633\u0627\u0631", connectivity.deadEnds, "\u0644\u0647\u0627 \u0631\u0648\u0627\u0628\u0637 \u062F\u062E\u0648\u0644 \u0648\u0644\u0627 \u062A\u0645\u0644\u0643 \u0631\u0648\u0627\u0628\u0637 \u062E\u0631\u0648\u062C."]
    ];
    els.connectivityPanels.innerHTML = panels.map(([label, ids, message]) => `<section><b>${label} (${ids.length})</b>` + (ids.length ? ids.map((sceneId) => issueButton({ sceneId, message })).join("") : "<p>\u0644\u0627 \u062A\u0648\u062C\u062F.</p>") + "</section>").join("") + `<section><b>\u0627\u0644\u0631\u0648\u0627\u0628\u0637 \u0627\u0644\u0645\u0643\u0633\u0648\u0631\u0629 (${connectivity.brokenLinks.length})</b>` + (connectivity.brokenLinks.length ? connectivity.brokenLinks.map((edge) => issueButton({
      sceneId: edge.sourceId,
      hotspotIndex: edge.hotspotIndex,
      hotspotId: edge.hotspotId,
      message: `\u0627\u0644\u0648\u062C\u0647\u0629 ${edge.targetId || "\u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641\u0629"} \u0645\u0641\u0642\u0648\u062F\u0629 \u0623\u0648 \u062A\u0627\u0644\u0641\u0629.`
    })).join("") : "<p>\u0644\u0627 \u062A\u0648\u062C\u062F.</p>") + "</section>";
    els.mapScenesCount.textContent = String(summary.totalScenes);
    els.mapLinksCount.textContent = String(summary.totalNavigationHotspots);
    els.mapUnreachableCount.textContent = String(summary.unreachableSceneCount);
    els.mapBrokenCount.textContent = String(connectivity.brokenLinks.length);
    renderRelationshipMap(currentAnalysis);
    return currentAnalysis;
  }
  function openAnalysisLocation(sceneId, hotspotIndex = null, { tab = "edit", section = null } = {}) {
    editorTabs.activate(tab);
    if (section) accordion.revealRequired(section);
    if (section && tab !== "edit") requestAnimationFrame(() => accordion.sections.get(section)?.button.focus());
    if (!model.getNode(sceneId)) return;
    selectHotspot(hotspotIndex != null ? hotspotIndex : -1, sceneId);
    if (currentNodeId() === sceneId) {
      render();
    } else {
      pendingHotspotSelection = hotspotIndex != null ? { nodeId: sceneId, index: hotspotIndex } : null;
      nav.go(sceneId);
    }
  }
  function setSaveStatus(state, message) {
    els.saveStatus.dataset.state = state;
    els.saveStatus.textContent = message;
    els.saveStatus.title = message;
    els.railSave.dataset.state = state;
    els.railSave.title = state === "failed" ? message : els.saveStatus.textContent;
    els.railSave.setAttribute("aria-label", els.railSave.title);
    els.saveRetry.hidden = !["failed", "local"].includes(state);
  }
  function updateDraftSafetyStatus() {
    if (serverDraftSaved) {
      const message = draftValidationValid ? "\u062A\u0645 \u062D\u0641\u0638 \u0627\u0644\u0645\u0633\u0648\u062F\u0629" : "\u062A\u0645 \u062D\u0641\u0638 \u0627\u0644\u0645\u0633\u0648\u062F\u0629 \u2014 \u062A\u0648\u062C\u062F \u0623\u062E\u0637\u0627\u0621 \u062A\u0645\u0646\u0639 \u0627\u0644\u0646\u0634\u0631 \u0641\u0642\u0637";
      els.draftSafetyStatus.dataset.state = "saved";
      els.draftSafetyStatus.textContent = message;
      setSaveStatus("saved", "\u062A\u0645 \u062D\u0641\u0638 \u0627\u0644\u0645\u0633\u0648\u062F\u0629");
      draftHasDurableCopy = true;
      return;
    }
    if (localDraftSaved) {
      const message = failedDraft ? "\u062A\u0645 \u062D\u0641\u0638 \u0627\u0644\u0645\u0633\u0648\u062F\u0629 \u0645\u062D\u0644\u064A\u064B\u0627 \u2014 \u062A\u0639\u0630\u0631 \u0627\u0644\u062D\u0641\u0638 \u0639\u0644\u0649 \u0627\u0644\u062E\u0627\u062F\u0645" : "\u0627\u0644\u0645\u0633\u0648\u062F\u0629 \u0645\u062D\u0641\u0648\u0638\u0629 \u0645\u062D\u0644\u064A\u064B\u0627 \u2014 \u062C\u0627\u0631\u064D \u0627\u0644\u062D\u0641\u0638 \u0639\u0644\u0649 \u0627\u0644\u062E\u0627\u062F\u0645";
      els.draftSafetyStatus.dataset.state = failedDraft ? "local" : "saving";
      els.draftSafetyStatus.textContent = message;
      setSaveStatus(failedDraft ? "local" : "saving", failedDraft ? "\u0627\u0644\u0645\u0633\u0648\u062F\u0629 \u0645\u062D\u0641\u0648\u0638\u0629 \u0645\u062D\u0644\u064A\u064B\u0627" : "\u062C\u0627\u0631\u064D \u0627\u0644\u062D\u0641\u0638 \u0639\u0644\u0649 \u0627\u0644\u062E\u0627\u062F\u0645\u2026");
      draftHasDurableCopy = true;
      return;
    }
    if (failedDraft) {
      els.draftSafetyStatus.dataset.state = "failed";
      els.draftSafetyStatus.textContent = "\u062A\u0639\u0630\u0631 \u062D\u0641\u0638 \u0627\u0644\u0645\u0633\u0648\u062F\u0629 \u2014 \u0644\u0627 \u062A\u063A\u0644\u0642 \u0627\u0644\u0635\u0641\u062D\u0629";
      setSaveStatus("failed", "\u062A\u0639\u0630\u0631 \u062D\u0641\u0638 \u0627\u0644\u0645\u0633\u0648\u062F\u0629");
      draftHasDurableCopy = false;
      return;
    }
    els.draftSafetyStatus.dataset.state = "saving";
    els.draftSafetyStatus.textContent = "\u062C\u0627\u0631\u064D \u062D\u0641\u0638 \u0627\u0644\u0645\u0633\u0648\u062F\u0629\u2026";
    setSaveStatus("saving", "\u062C\u0627\u0631\u064D \u062D\u0641\u0638 \u0627\u0644\u0645\u0633\u0648\u062F\u0629\u2026");
  }
  function confirmRiskyAction(message) {
    return confirm(draftHasDurableCopy ? message : `\u062A\u0648\u062C\u062F \u062A\u063A\u064A\u064A\u0631\u0627\u062A \u0644\u0645 \u062A\u064F\u062D\u0641\u0638 \u0641\u064A \u0623\u064A \u0646\u0633\u062E\u0629 \u0628\u0639\u062F. \u0644\u0627 \u062A\u062A\u0627\u0628\u0639 \u0625\u0644\u0627 \u0625\u0630\u0627 \u0643\u0646\u062A \u0645\u0633\u062A\u0639\u062F\u064B\u0627 \u0644\u0641\u0642\u062F\u0647\u0627.

${message}`);
  }
  async function saveDraftToServer(draft, serialized, sequence) {
    serverDraftSaved = false;
    updateDraftSafetyStatus();
    try {
      const response = await fetch("/__beit-nhar-8/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: serialized
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.ok) throw new Error(result?.error || `HTTP ${response.status}`);
      if (!revisionTracker.confirmSave(sequence, serialized)) return;
      failedDraft = null;
      serverDraftSaved = true;
      updateDraftSafetyStatus();
    } catch (error) {
      if (!revisionTracker.isCurrent(sequence)) return;
      failedDraft = { draft, serialized };
      serverDraftSaved = false;
      updateDraftSafetyStatus();
    }
  }
  function scheduleDraftSave(draft) {
    const serialized = JSON.stringify(draft);
    if (revisionTracker.isSaved(serialized) && !failedDraft) {
      serverDraftSaved = true;
      updateDraftSafetyStatus();
      return;
    }
    if (revisionTracker.isQueued(serialized) && !failedDraft) {
      updateDraftSafetyStatus();
      return;
    }
    failedDraft = null;
    serverDraftSaved = false;
    const sequence = revisionTracker.beginSave(serialized);
    clearTimeout(draftSaveTimer);
    updateDraftSafetyStatus();
    if (!localPublishingAvailable) {
      failedDraft = { draft, serialized };
      updateDraftSafetyStatus();
      return;
    }
    draftSaveTimer = setTimeout(() => saveDraftToServer(draft, serialized, sequence), 300);
  }
  function updateDraftState() {
    const draft = model.toConfiguration();
    observeHistory(draft);
    const validation = validateTourConfiguration(draft);
    draftValidationValid = validation.valid;
    localDraftSaved = persistDraftConfiguration(draft);
    serverDraftSaved = false;
    failedDraft = null;
    draftHasDurableCopy = localDraftSaved;
    updateDraftSafetyStatus();
    scheduleDraftSave(draft);
    const dirty = JSON.stringify(draft) !== JSON.stringify(lastPublishedConfiguration);
    els.draftState.textContent = validation.valid ? dirty ? "\u062A\u0648\u062C\u062F \u062A\u063A\u064A\u064A\u0631\u0627\u062A \u063A\u064A\u0631 \u0645\u0646\u0634\u0648\u0631\u0629" : "\u0627\u0644\u0645\u0633\u0648\u062F\u0629 \u0645\u0637\u0627\u0628\u0642\u0629 \u0644\u0622\u062E\u0631 \u0646\u0633\u062E\u0629 \u0645\u0646\u0634\u0648\u0631\u0629" : `\u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629 \u0644\u0644\u0646\u0634\u0631 (${validation.errors.length}) \u2014 \u0627\u0644\u062D\u0641\u0638 \u0645\u0633\u062A\u0645\u0631`;
    els.draftState.title = validation.valid ? "" : validation.errors.join("\n");
    els.draftState.dataset.state = validation.valid ? dirty ? "dirty" : "published" : "invalid";
    previewBadge.textContent = dirty ? "\u0645\u0639\u0627\u064A\u0646\u0629 \u0627\u0644\u0645\u0633\u0648\u062F\u0629 \u2014 \u063A\u064A\u0631 \u0645\u0646\u0634\u0648\u0631\u0629" : "\u0645\u0639\u0627\u064A\u0646\u0629 \u0627\u0644\u0645\u0633\u0648\u062F\u0629 \u2014 \u0645\u0637\u0627\u0628\u0642\u0629 \u0644\u0644\u0645\u0646\u0634\u0648\u0631";
    return { draft, validation, dirty };
  }
  function scheduleDraftState(delay = 180) {
    draftHasDurableCopy = false;
    serverDraftSaved = false;
    els.draftSafetyStatus.dataset.state = "saving";
    els.draftSafetyStatus.textContent = "\u062C\u0627\u0631\u064D \u062D\u0641\u0638 \u0627\u0644\u0645\u0633\u0648\u062F\u0629\u2026";
    setSaveStatus("unsaved", "\u062A\u063A\u064A\u064A\u0631\u0627\u062A \u063A\u064A\u0631 \u0645\u062D\u0641\u0648\u0638\u0629");
    clearTimeout(deferredDraftTimer);
    deferredDraftTimer = setTimeout(() => {
      deferredDraftTimer = null;
      updateDraftState();
    }, delay);
  }
  function flushPendingDraftState() {
    if (!deferredDraftTimer) return;
    clearTimeout(deferredDraftTimer);
    deferredDraftTimer = null;
    updateDraftState();
  }
  async function flushAndSaveLatest() {
    flushPendingDraftState();
    const draft = model.toConfiguration();
    const serialized = JSON.stringify(draft);
    if (revisionTracker.isSaved(serialized)) return;
    if (!localPublishingAvailable) throw new Error("\u0627\u0644\u062D\u0641\u0638 \u0639\u0644\u0649 \u0627\u0644\u062E\u0627\u062F\u0645 \u063A\u064A\u0631 \u0645\u062A\u0627\u062D.");
    clearTimeout(draftSaveTimer);
    const sequence = revisionTracker.beginSave(serialized);
    failedDraft = null;
    serverDraftSaved = false;
    updateDraftSafetyStatus();
    await saveDraftToServer(draft, serialized, sequence);
    if (!revisionTracker.isSaved(JSON.stringify(model.toConfiguration()))) {
      throw new Error("\u0644\u0645 \u062A\u064F\u0624\u0643\u064E\u0651\u062F \u0623\u062D\u062F\u062B \u0645\u0631\u0627\u062C\u0639\u0629.");
    }
  }
  async function saveThenReload() {
    els.dialogConfirm.disabled = true;
    els.dialogCancel.disabled = true;
    els.dialogError.hidden = true;
    els.dialogConfirm.textContent = "\u062C\u0627\u0631\u064D \u0627\u0644\u062D\u0641\u0638\u2026";
    try {
      await flushAndSaveLatest();
      location.reload();
    } catch {
      els.dialogConfirm.disabled = false;
      els.dialogCancel.disabled = false;
      els.dialogConfirm.textContent = "\u062D\u0641\u0638 \u0627\u0644\u062A\u063A\u064A\u064A\u0631\u0627\u062A \u062B\u0645 \u0627\u0644\u062A\u062D\u062F\u064A\u062B";
      els.dialogError.hidden = false;
      els.dialogError.textContent = "\u062A\u0639\u0630\u0651\u0631 \u062D\u0641\u0638 \u0627\u0644\u062A\u063A\u064A\u064A\u0631\u0627\u062A. \u0644\u0645 \u064A\u062A\u0645 \u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0635\u0641\u062D\u0629 \u0644\u062D\u0645\u0627\u064A\u0629 \u0639\u0645\u0644\u0643.";
    }
  }
  function requestEditorReload() {
    if (!isEditorDirty()) {
      location.reload();
      return;
    }
    openDialog({
      title: "\u062A\u0648\u062C\u062F \u062A\u063A\u064A\u064A\u0631\u0627\u062A \u063A\u064A\u0631 \u0645\u062D\u0641\u0648\u0638\u0629",
      message: "\u0644\u062F\u064A\u0643 \u062A\u063A\u064A\u064A\u0631\u0627\u062A \u0644\u0645 \u064A\u0643\u062A\u0645\u0644 \u062D\u0641\u0638\u0647\u0627. \u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0635\u0641\u062D\u0629 \u0627\u0644\u0622\u0646 \u0642\u062F \u064A\u0624\u062F\u064A \u0625\u0644\u0649 \u0641\u0642\u062F\u0627\u0646\u0647\u0627.",
      cancelLabel: "\u0627\u0644\u0628\u0642\u0627\u0621 \u0648\u0639\u062F\u0645 \u0627\u0644\u062A\u062D\u062F\u064A\u062B",
      confirmLabel: "\u062D\u0641\u0638 \u0627\u0644\u062A\u063A\u064A\u064A\u0631\u0627\u062A \u062B\u0645 \u0627\u0644\u062A\u062D\u062F\u064A\u062B",
      onCancel: () => {
      },
      onConfirm: () => {
        saveThenReload();
      }
    });
  }
  function scheduleTourAnalysis(delay = 240) {
    clearTimeout(deferredAnalysisTimer);
    deferredAnalysisTimer = setTimeout(() => {
      deferredAnalysisTimer = null;
      renderTourAnalysis();
    }, delay);
  }
  function scheduleTechnicalOutput(delay = 120) {
    clearTimeout(deferredTechnicalTimer);
    deferredTechnicalTimer = setTimeout(() => {
      deferredTechnicalTimer = null;
      const nodeId = currentNodeId();
      els.out.textContent = nodeId ? model.serializeNode(nodeId) : "\u2014";
    }, delay);
  }
  function scheduleHotspotPersistence(delay = 180) {
    clearTimeout(deferredHotspotPersistTimer);
    deferredHotspotPersistTimer = setTimeout(() => {
      deferredHotspotPersistTimer = null;
      persistHotspots(model.nodes);
    }, delay);
  }
  function restoreHistory(index) {
    const entry = history[index];
    if (!entry) return;
    const previousConfiguration = model.toConfiguration();
    historyRestoring = true;
    model.replaceConfiguration(entry.config);
    persistHotspots(model.nodes);
    persistInitialViews(model.nodes);
    persistSceneSettings(model.nodes);
    persistNadirSettings(model.nodes, { nadirCover: model.getGlobalNadir() });
    persistFilmstripSettings(model.nodes, { filmstrip: model.getFilmstripSettings() });
    const sceneId = model.getNode(entry.sceneId) ? entry.sceneId : model.nodes[0]?.id;
    const links = model.listLinks(sceneId);
    const restoredIndex = entry.selectedHotspotId ? links.findIndex((link) => link.data?.hotspotId === entry.selectedHotspotId) : entry.selectedIndex;
    selectHotspot(restoredIndex >= 0 && restoredIndex < links.length ? restoredIndex : -1, sceneId);
    selectedNodeId = sceneId;
    pendingHotspotSelection = null;
    tour.setNodes(viewerSafeNodes(model), sceneId);
    sceneFilmstrip.update({ immediate: true, refreshThumbnails: true });
    historyIndex = index;
    updateHistoryButtons();
    render();
    historyRestoring = false;
    updateDraftState();
    const restoreView = () => {
      if (currentNodeId() !== sceneId) return;
      viewer.rotate({ yaw: entry.view.yaw, pitch: entry.view.pitch });
      viewer.zoom(entry.view.zoom);
    };
    requestAnimationFrame(restoreView);
    syncRestoredThumbnails(previousConfiguration, entry.config);
  }
  function undo() {
    if (historyIndex > 0) restoreHistory(historyIndex - 1);
  }
  function redo() {
    if (historyIndex >= 0 && historyIndex < history.length - 1) restoreHistory(historyIndex + 1);
  }
  async function copy(text, msg) {
    try {
      await navigator.clipboard.writeText(text);
      note(msg);
    } catch {
      prompt("\u0627\u0646\u0633\u062E \u0627\u0644\u0642\u064A\u0645:", text);
    }
  }
  function updateRangeTrack() {
    const min = Number(els.zoomMin.value);
    const max = Number(els.zoomMax.value);
    els.zoomRange.style.setProperty("--range-min", `${min}%`);
    els.zoomRange.style.setProperty("--range-max", `${max}%`);
  }
  function applySceneSettings(nodeId, { useInitialZoom = false } = {}) {
    const node = model.getNode(nodeId);
    if (!node) return;
    const settings = model.getSceneSettings(nodeId);
    const correction = {
      tilt: `${settings.levelCorrection.pitch}deg`,
      roll: `${settings.levelCorrection.roll}deg`
    };
    node.sphereCorrection = correction;
    viewer.setOption("sphereCorrection", correction);
    const requestedZoom = useInitialZoom ? settings.zoom.initial : viewer.getZoomLevel();
    viewer.zoom(Math.min(settings.zoom.max, Math.max(settings.zoom.min, requestedZoom)));
    if (settings.pitchLimit.enabled) {
      const position = viewer.getPosition();
      const up = settings.pitchLimit.up * Math.PI / 180;
      const down = settings.pitchLimit.down * Math.PI / 180;
      viewer.rotate({
        yaw: position.yaw,
        pitch: Math.min(up, Math.max(-down, position.pitch))
      });
    }
    nadirCover.update();
  }
  function saveSceneSettings(settings, options) {
    const nodeId = currentNodeId();
    if (!nodeId) return;
    model.setSceneSettings(nodeId, settings);
    persistSceneSettings(model.nodes);
    applySceneSettings(nodeId, options);
    els.out.textContent = model.serializeNode(nodeId);
    updateDraftState();
  }
  function filterDestinationScenes() {
    const query = els.sceneSearch.value.trim().toLocaleLowerCase("ar");
    let visible = 0;
    for (const scene of els.scenes.querySelectorAll("[data-scene-search]")) {
      const matches = !query || scene.dataset.sceneSearch.includes(query);
      scene.hidden = !matches;
      if (matches) visible += 1;
    }
    els.sceneSearchEmpty.hidden = visible > 0;
    els.scenes.classList.toggle("is-list", sceneBrowserListView);
    els.sceneViewToggle.textContent = sceneBrowserListView ? "\u0639\u0631\u0636 \u0634\u0628\u0643\u0629" : "\u0639\u0631\u0636 \u0642\u0627\u0626\u0645\u0629";
    els.sceneViewToggle.setAttribute("aria-pressed", String(sceneBrowserListView));
  }
  function render() {
    countRenderDomain("full");
    const nodeId = currentNodeId();
    const links = nodeId ? model.listLinks(nodeId) : [];
    reconcileHotspotSelection(nodeId);
    els.node.textContent = nodeId ?? "\u2014";
    scheduleTechnicalOutput();
    els.link.innerHTML = links.length ? (selectedIndex < 0 ? `<option value="" selected>\u0644\u0627 \u062A\u0648\u062C\u062F \u0646\u0642\u0637\u0629 \u0645\u062D\u062F\u062F\u0629</option>` : "") + links.map((l, i) => `<option value="${i}">\u2192 ${l.nodeId}</option>`).join("") : `<option value="">\u0644\u0627 \u062A\u0648\u062C\u062F \u0631\u0648\u0627\u0628\u0637 \u0641\u064A \u0647\u0630\u0627 \u0627\u0644\u0645\u0634\u0647\u062F</option>`;
    els.link.value = links.length && selectedIndex >= 0 ? String(selectedIndex) : "";
    els.link.disabled = !links.length;
    const hasSelection = selectedIndex >= 0 && selectedIndex < links.length;
    const selectedLink = hasSelection ? links[selectedIndex] : null;
    const validNavigationSelection = hasSelection && model.listEditableNavigationHotspots().some(({ link }) => link === selectedLink);
    els.hotspotEmpty.hidden = hasSelection;
    els.hotspotSummary.hidden = !hasSelection;
    els.hotspotAdvanced.hidden = !hasSelection;
    els.emptyNearest.disabled = !links.length;
    const sourceNode = nodeId ? model.getNode(nodeId) : null;
    const targetNode = selectedLink ? model.getNode(selectedLink.nodeId) : null;
    const appearance = hasSelection ? model.getHotspotAppearance(nodeId, selectedIndex) : { style: "filled", size: 34, ground: true, orientation: "vertical", angle: 0 };
    hotspotVariant = appearance.style;
    hotspotSize = appearance.size;
    ringOnGround = appearance.ground;
    hotspotOrientation = appearance.orientation;
    hotspotAngle = appearance.angle;
    const styleLabel = HOTSPOT_VARIANTS.find(({ id }) => id === appearance.style)?.label || appearance.style;
    const hotspotLabel = selectedLink?.data?.hotspotLabel || targetNode?.name || selectedLink?.nodeId || "\u2014";
    const hotspotId = selectedLink?.data?.hotspotId || "\u2014";
    const yaw = selectedLink ? `${hotspotPositionDegrees(selectedLink.position?.yaw, true)}\xB0` : "\u2014";
    const pitch = selectedLink ? `${hotspotPositionDegrees(selectedLink.position?.pitch)}\xB0` : "\u2014";
    if (hasSelection) {
      const summaryValues = [
        [els.summaryLabel, hotspotLabel],
        [els.summaryId, hotspotId],
        [els.summaryPosition, `\u0627\u0644\u0627\u0646\u062D\u0631\u0627\u0641 ${yaw} \xB7 \u0627\u0644\u0645\u064A\u0644 ${pitch}`],
        [els.summaryAppearance, `${styleLabel} \xB7 ${appearance.size}px \xB7 ${appearance.angle}\xB0`]
      ];
      for (const [element, value] of summaryValues) {
        element.textContent = value;
        element.title = value;
      }
      els.summaryType.textContent = "\u0646\u0642\u0637\u0629 \u0627\u0646\u062A\u0642\u0627\u0644";
      els.summarySource.textContent = sourceNode?.name || nodeId || "\u2014";
      els.summarySource.title = sourceNode ? `${sourceNode.name} (${sourceNode.id})` : "";
      els.summaryTarget.textContent = targetNode?.name || selectedLink.nodeId || "\u2014";
      els.summaryTarget.title = targetNode ? `${targetNode.name} (${targetNode.id})` : selectedLink.nodeId;
      els.summaryTarget.disabled = !targetNode;
      els.advancedId.textContent = hotspotId;
      els.advancedId.title = hotspotId;
      els.advancedLabel.textContent = selectedLink.data?.hotspotLabel || "\u2014 (\u063A\u064A\u0631 \u0645\u062D\u062F\u062F\u0629)";
      els.advancedLabel.title = selectedLink.data?.hotspotLabel || "";
      els.advancedIcon.textContent = selectedLink.data?.hotspotIcon || "\u2014 (\u0627\u0644\u0627\u0641\u062A\u0631\u0627\u0636\u064A\u0629)";
      els.advancedIcon.title = selectedLink.data?.hotspotIcon || "";
      els.advancedViewField.textContent = selectedLink.data?.targetView ? "targetView" : selectedLink.data?.destinationView ? "destinationView (\u0642\u062F\u064A\u0645)" : "\u2014 (\u063A\u064A\u0631 \u0645\u062D\u062F\u062F)";
    }
    els.headerScene.textContent = sourceNode ? `\u0627\u0644\u0645\u0634\u0647\u062F: ${sourceNode.name}` : "\u0627\u0644\u0645\u0634\u0647\u062F: \u2014";
    els.headerScene.title = sourceNode ? `${sourceNode.name} (${sourceNode.id})` : "";
    els.headerHotspot.textContent = hasSelection ? `\u0627\u0644\u0646\u0642\u0637\u0629 ${selectedIndex + 1}: ${selectedLink.data?.hotspotLabel || targetNode?.name || selectedLink.nodeId}` : "\u0644\u0627 \u062A\u0648\u062C\u062F \u0646\u0642\u0637\u0629 \u0645\u062D\u062F\u062F\u0629";
    accordion.setSummary("current-scene", sourceNode?.name || "\u0644\u0627 \u064A\u0648\u062C\u062F \u0645\u0634\u0647\u062F", sourceNode ? `${sourceNode.name} (${sourceNode.id})` : "\u0644\u0627 \u064A\u0648\u062C\u062F \u0645\u0634\u0647\u062F \u062D\u0627\u0644\u064A");
    accordion.setSummary("hotspots", hasSelection ? hotspotLabel : "\u0644\u0627 \u062A\u0648\u062C\u062F \u0646\u0642\u0637\u0629 \u0645\u062D\u062F\u062F\u0629", hasSelection ? `${hotspotLabel} (${hotspotId})` : "\u0644\u0627 \u062A\u0648\u062C\u062F \u0646\u0642\u0637\u0629 \u062A\u0641\u0627\u0639\u0644\u064A\u0629 \u0645\u062D\u062F\u062F\u0629");
    accordion.setSummary("appearance", hasSelection ? `${styleLabel} \xB7 ${appearance.size}px \xB7 ${appearance.angle}\xB0` : "\u063A\u064A\u0631 \u0645\u062A\u0627\u062D");
    accordion.setSummary("destination", targetNode?.name || "\u0644\u0627 \u062A\u0648\u062C\u062F \u0648\u062C\u0647\u0629", targetNode ? `${targetNode.name} (${targetNode.id})` : "\u0644\u0627 \u062A\u0648\u062C\u062F \u0648\u062C\u0647\u0629 \u0645\u062D\u062F\u062F\u0629");
    els.centerBtn.disabled = !hasSelection;
    els.goto.disabled = !hasSelection;
    els.deleteHotspot.disabled = !hasSelection;
    els.deleteHotspot.textContent = "\u062D\u0630\u0641";
    els.duplicateHotspot.disabled = !hasSelection;
    els.hotspots.innerHTML = links.length ? links.map((link, index) => {
      const destination = model.getNode(link.nodeId);
      const selected = index === selectedIndex;
      return `<button type="button" data-hotspot-index="${index}"
              class="ae-hotspot-item${selected ? " is-active" : ""}"
              aria-pressed="${selected}">
              <b>\u0646\u0642\u0637\u0629 ${index + 1}</b><span>\u2192 ${destination?.name || link.nodeId}</span>
            </button>`;
    }).join("") : `<p>\u0644\u0627 \u062A\u0648\u062C\u062F \u0646\u0642\u0627\u0637 \u0627\u0646\u062A\u0642\u0627\u0644 \u0641\u064A \u0647\u0630\u0627 \u0627\u0644\u0645\u0634\u0647\u062F.</p>`;
    els.source.textContent = sourceNode ? `${sourceNode.name} (${sourceNode.id})` : "\u2014";
    els.target.textContent = targetNode ? `${targetNode.name} (${targetNode.id})` : "\u2014";
    const destinationOrder = model.getFilmstripSettings().order;
    els.destinationSelect.innerHTML = `<option value="">${hasSelection ? "\u0627\u062E\u062A\u0631 \u0645\u0634\u0647\u062F \u0627\u0644\u0648\u062C\u0647\u0629" : "\u062D\u062F\u062F \u0646\u0642\u0637\u0629 \u0623\u0648\u0644\u064B\u0627"}</option>` + model.nodes.map((scene, index) => {
      const self = scene.id === nodeId;
      const broken = !!sceneImageError(scene);
      const number = destinationOrder.indexOf(scene.id) + 1 || index + 1;
      return `<option value="${escapeHtml(scene.id)}"${self || broken ? " disabled" : ""}>${number}. ${escapeHtml(scene.name)} \xB7 ${escapeHtml(scene.id)}${self ? " \xB7 \u0627\u0644\u0645\u0634\u0647\u062F \u0627\u0644\u062D\u0627\u0644\u064A" : ""}${broken ? " \xB7 \u0635\u0648\u0631\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629" : ""}</option>`;
    }).join("");
    els.destinationSelect.value = hasSelection && targetNode ? targetNode.id : "";
    els.destinationSelect.disabled = !hasSelection;
    els.scenes.innerHTML = model.nodes.map((scene, index) => {
      const active = scene.id === selectedLink?.nodeId;
      const self = scene.id === nodeId;
      const broken = !!sceneImageError(scene);
      const unavailable = !hasSelection || self || broken;
      const number = destinationOrder.indexOf(scene.id) + 1 || index + 1;
      return `
          <button type="button" class="ae-scene${active ? " is-active" : ""}${self ? " is-self" : ""}${broken ? " is-broken" : ""}"
            data-scene-id="${escapeHtml(scene.id)}" data-scene-search="${escapeHtml(`${scene.name} ${scene.id}`.toLocaleLowerCase("ar"))}"
            data-hotspot-drag-scene="${escapeHtml(scene.id)}" draggable="true"
            aria-pressed="${active}" aria-disabled="${unavailable}" aria-label="${escapeHtml(`${number}. ${scene.name}${active ? "\u060C \u0627\u0644\u0648\u062C\u0647\u0629 \u0627\u0644\u062D\u0627\u0644\u064A\u0629" : ""}${self ? "\u060C \u0627\u0644\u0645\u0634\u0647\u062F \u0627\u0644\u0645\u0635\u062F\u0631 \u063A\u064A\u0631 \u0645\u062A\u0627\u062D" : ""}${broken ? "\u060C \u0635\u0648\u0631\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629" : ""}`)}">
            <img src="${escapeHtml(scene.panorama)}" alt="" loading="lazy">
            <span><b><em>${number}</em>${escapeHtml(scene.name)}</b><small>${escapeHtml(scene.id)}</small>${active ? "<i>\u0627\u0644\u0648\u062C\u0647\u0629 \u0627\u0644\u062D\u0627\u0644\u064A\u0629</i>" : ""}${self ? "<i>\u0627\u0644\u0645\u0634\u0647\u062F \u0627\u0644\u0645\u0635\u062F\u0631 \xB7 \u063A\u064A\u0631 \u0645\u062A\u0627\u062D</i>" : ""}${broken ? "<i>\u0635\u0648\u0631\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629 \xB7 \u063A\u064A\u0631 \u0645\u062A\u0627\u062D</i>" : ""}</span>
          </button>`;
    }).join("");
    filterDestinationScenes();
    const initialView = nodeId ? model.getInitialView(nodeId) : null;
    els.initialView.textContent = initialView ? `\u0627\u0644\u0627\u0646\u062D\u0631\u0627\u0641 ${initialView.yaw} \xB7 \u0627\u0644\u0645\u064A\u0644 ${initialView.pitch} \xB7 \u0627\u0644\u062A\u0642\u0631\u064A\u0628 ${initialView.zoom}%` : "\u2014 (\u063A\u064A\u0631 \u0645\u062D\u062F\u062F)";
    els.initialPreview.disabled = !initialView;
    els.initialReset.disabled = !initialView;
    els.initialCapture.hidden = sceneViewCapture?.nodeId !== nodeId;
    const thumbnailView = sourceNode?.thumbnailView;
    els.thumbnailView.textContent = thumbnailView ? `\u0627\u0644\u0627\u0646\u062D\u0631\u0627\u0641 ${norm360(toDeg(thumbnailView.yaw))}\xB0 \xB7 \u0627\u0644\u0645\u064A\u0644 ${toDeg(thumbnailView.pitch)}\xB0 \xB7 \u0627\u0644\u062A\u0642\u0631\u064A\u0628 ${thumbnailView.zoom}%` : "\u2014 (\u0627\u0644\u0633\u0644\u0648\u0643 \u0627\u0644\u062D\u0627\u0644\u064A)";
    els.thumbnailCapture.hidden = thumbnailCapture?.nodeId !== nodeId;
    els.initialSet.disabled = !!thumbnailCapture;
    els.thumbnailSet.disabled = !!sceneViewCapture || !localPublishingAvailable;
    const filmstripSettings = model.getFilmstripSettings();
    els.filmstripEnabled.checked = filmstripSettings.enabled;
    els.filmstripOrder.innerHTML = filmstripSettings.order.map((sceneId) => {
      const scene = model.getNode(sceneId);
      return `<div class="ae-filmstrip-order-item" data-filmstrip-scene="${sceneId}"
        role="listitem" aria-label="\u0627\u0633\u062D\u0628 \u0644\u062A\u063A\u064A\u064A\u0631 \u0645\u0648\u0636\u0639 ${scene.name}">
        <span class="ae-filmstrip-drag-handle" aria-hidden="true">\u22EE\u22EE</span>
        <img src="${scene.thumbnail}${thumbnailRevisions.has(scene.id) ? `${scene.thumbnail.includes("?") ? "&" : "?"}draft-thumb=${thumbnailRevisions.get(scene.id)}` : ""}" alt="" width="64" height="32" loading="lazy" decoding="async">
        <span class="ae-filmstrip-name">${scene.name}</span>
      </div>`;
    }).join("");
    const numbering = model.getSceneNumbering();
    els.numberingEnabled.checked = numbering.enabled;
    els.numberingPrefix.value = numbering.prefixMode;
    els.numberingLanguage.value = numbering.language;
    const visibleIndex = filmstripSettings.order.filter((id) => !filmstripSettings.hidden.includes(id)).indexOf(nodeId);
    const previewLanguage = numbering.language === "auto" ? "ar" : numbering.language;
    const previewNumber = visibleIndex >= 0 ? visibleIndex + 1 : null;
    els.numberingPreview.textContent = previewNumber == null ? `\u0627\u0644\u0645\u0634\u0647\u062F \u0645\u062E\u0641\u064A\u061B \u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u062F\u0627\u062E\u0644\u064A: ${sourceNode?.name || nodeId}` : `\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u062F\u0627\u062E\u0644\u064A: ${sourceNode?.name} \xB7 \u0639\u0631\u0636 \u0627\u0644\u0632\u0627\u0626\u0631: ${numbering.enabled ? `${numbering.prefixMode === "scene" ? previewLanguage === "ar" ? "\u0645\u0634\u0647\u062F " : "Scene " : ""}${previewNumber}` : sourceNode?.name}`;
    els.numberingPrefix.disabled = !numbering.enabled;
    els.numberingLanguage.disabled = !numbering.enabled || numbering.prefixMode === "none";
    const tileState = tileStates.get(nodeId);
    const tileProcessing = processingTiles.has(nodeId);
    const tileStatusKey = tileProcessing ? "processing" : tileState?.status || "missing";
    const tileStatusLabels = { processing: "\u0642\u064A\u062F \u0627\u0644\u0645\u0639\u0627\u0644\u062C\u0629", ready: "\u062C\u0627\u0647\u0632\u0629", missing: "\u0645\u0641\u0642\u0648\u062F\u0629", outdated: "\u0642\u062F\u064A\u0645\u0629", incomplete: "\u063A\u064A\u0631 \u0645\u0643\u062A\u0645\u0644\u0629", "original-invalid": "\u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629", "original-missing": "\u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u0645\u0641\u0642\u0648\u062F\u0629", failed: "\u0641\u0634\u0644 \u0627\u0644\u0645\u0639\u0627\u0644\u062C\u0629" };
    const tileManifest = tileState?.manifest;
    const sourceImage = managedImages.find((image) => image.url === sourceNode?.panorama);
    const sourceWidth = tileState?.sourceWidth || sourceImage?.width || tileManifest?.sourceWidth;
    const sourceHeight = tileState?.sourceHeight || sourceImage?.height || tileManifest?.sourceHeight;
    const highestLevel = tileManifest?.levels?.reduce((highest, level) => !highest || level.width * level.height > highest.width * highest.height ? level : highest, null);
    const tileCount = tileManifest?.levels?.reduce((sum, level) => sum + (Number(level.columns) || 0) * (Number(level.rows) || 0), 0);
    const tileNeedsAction = ["failed", "original-invalid", "original-missing"].includes(tileState?.status) || tileProcessing;
    if (tileNeedsAction) accordion.revealRequired("tiles", tileProcessing ? "tile-processing" : "tile-error");
    els.tileSceneName.textContent = sourceNode?.name || "\u2014";
    els.tileStatus.textContent = tileStatusLabels[tileStatusKey] || tileStatusLabels.missing;
    els.tileStatus.dataset.state = tileStatusKey;
    els.tileSourceResolution.textContent = sourceWidth && sourceHeight ? `${sourceWidth} \xD7 ${sourceHeight}` : "\u2014";
    els.tileHighestResolution.textContent = highestLevel ? `${highestLevel.width} \xD7 ${highestLevel.height}` : "\u2014";
    els.tileVersion.textContent = tileManifest?.version || sourceNode?.tiles?.version || "\u2014";
    els.tileCount.textContent = Number.isFinite(tileCount) ? String(tileCount) : "\u2014";
    accordion.setSummary("tiles", els.tileStatus.textContent);
    els.tileInfo.textContent = tileManifest ? JSON.stringify(tileManifest, null, 2) : tileState?.error || "\u2014";
    els.tileGenerate.textContent = tileProcessing ? "\u0642\u064A\u062F \u0627\u0644\u0645\u0639\u0627\u0644\u062C\u0629\u2026" : tileStatusKey === "failed" ? "\u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629" : ["original-invalid", "original-missing"].includes(tileStatusKey) ? "\u0641\u062D\u0635 Tiles" : ["ready", "outdated", "incomplete"].includes(tileStatusKey) ? "\u0625\u0639\u0627\u062F\u0629 \u0625\u0646\u0634\u0627\u0621 Tiles" : "\u0625\u0646\u0634\u0627\u0621 Tiles";
    els.tileGenerate.disabled = tileProcessing || bulkTiles || !localPublishingAvailable || !sourceNode;
    els.tileRefresh.disabled = tileProcessing || bulkTiles || !localPublishingAvailable;
    els.tileDelete.disabled = tileProcessing || bulkTiles || !tileManifest || !publishAllowed;
    els.tileGenerateAll.disabled = bulkTiles || processingTiles.size > 0 || !localPublishingAvailable;
    const sceneSettings = nodeId ? model.getSceneSettings(nodeId) : normaliseSceneSettings();
    els.zoomInitial.value = String(sceneSettings.zoom.initial);
    els.zoomInitialOut.value = `${sceneSettings.zoom.initial}`;
    els.zoomMin.value = String(sceneSettings.zoom.min);
    els.zoomMax.value = String(sceneSettings.zoom.max);
    els.zoomLimitsOut.value = `${sceneSettings.zoom.min} \u2013 ${sceneSettings.zoom.max}`;
    els.pitchEnabled.checked = sceneSettings.pitchLimit.enabled;
    els.pitchUp.disabled = !sceneSettings.pitchLimit.enabled;
    els.pitchDown.disabled = !sceneSettings.pitchLimit.enabled;
    for (const button of panel.querySelectorAll('[data-step^="pitch-"]')) {
      button.disabled = !sceneSettings.pitchLimit.enabled;
    }
    els.pitchUp.value = String(sceneSettings.pitchLimit.up);
    els.pitchDown.value = String(sceneSettings.pitchLimit.down);
    els.pitchUpOut.value = sceneSettings.pitchLimit.enabled ? `${sceneSettings.pitchLimit.up}\xB0` : "\u0628\u0644\u0627 \u062D\u062F";
    els.pitchDownOut.value = sceneSettings.pitchLimit.enabled ? `${sceneSettings.pitchLimit.down}\xB0` : "\u0628\u0644\u0627 \u062D\u062F";
    els.levelPitch.value = String(sceneSettings.levelCorrection.pitch);
    els.levelPitchOut.value = `${sceneSettings.levelCorrection.pitch}\xB0`;
    els.levelRoll.value = String(sceneSettings.levelCorrection.roll);
    els.levelRollOut.value = `${sceneSettings.levelCorrection.roll}\xB0`;
    els.verticalSection.hidden = !isPartialPanorama(sourceNode);
    els.verticalAlign.value = String(sceneSettings.verticalAlign);
    els.verticalOut.value = `${sceneSettings.verticalAlign}\xB0`;
    const globalNadir = model.getGlobalNadir();
    const sceneNadir = nodeId ? model.getSceneNadir(nodeId) : null;
    const hasCustomNadir = ["diameter", "mode", "color", "blurStrength", "feather"].some((key) => sceneNadir?.[key] != null);
    const effectiveNadirDiameter = sceneNadir?.diameter ?? globalNadir.diameter;
    const effectiveNadirMode = sceneNadir?.mode ?? globalNadir.mode ?? "solid";
    const effectiveNadirColor = sceneNadir?.color ?? globalNadir.color ?? "#000000";
    const effectiveNadirBlur = sceneNadir?.blurStrength ?? globalNadir.blurStrength ?? 12;
    const effectiveNadirFeather = sceneNadir?.feather ?? globalNadir.feather ?? 8;
    els.nadirEnabled.checked = !!globalNadir.enabled;
    els.nadirGlobal.value = String(globalNadir.diameter);
    els.nadirGlobalOut.value = `${globalNadir.diameter}\xB0`;
    els.nadirGlobalMode.value = globalNadir.mode || "solid";
    els.nadirGlobalSolid.hidden = els.nadirGlobalMode.value !== "solid";
    els.nadirGlobalBlur.hidden = els.nadirGlobalMode.value !== "blur";
    els.nadirGlobalColor.value = globalNadir.color || "#000000";
    els.nadirGlobalHex.value = (globalNadir.color || "#000000").toUpperCase();
    els.nadirGlobalBlurStrength.value = String(globalNadir.blurStrength ?? 12);
    els.nadirGlobalBlurOut.value = `${globalNadir.blurStrength ?? 12}px`;
    els.nadirGlobalFeather.value = String(globalNadir.feather ?? 8);
    els.nadirGlobalFeatherOut.value = `${globalNadir.feather ?? 8}%`;
    els.nadirMode.textContent = hasCustomNadir ? "\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0645\u062E\u0635\u0635\u0629" : "\u064A\u0633\u062A\u062E\u062F\u0645 \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0639\u0627\u0644\u0645\u064A\u0629";
    els.nadirMode.classList.toggle("is-custom", hasCustomNadir);
    els.nadirSceneDisabled.checked = !!sceneNadir?.disabled;
    els.nadirScene.value = String(effectiveNadirDiameter);
    els.nadirScene.disabled = !hasCustomNadir;
    els.nadirSceneOut.value = `${effectiveNadirDiameter}\xB0`;
    els.nadirCustom.disabled = hasCustomNadir;
    els.nadirUseGlobal.disabled = !hasCustomNadir;
    els.nadirSceneAppearance.hidden = !hasCustomNadir;
    els.nadirSceneMode.value = effectiveNadirMode;
    els.nadirSceneSolid.hidden = effectiveNadirMode !== "solid";
    els.nadirSceneBlur.hidden = effectiveNadirMode !== "blur";
    els.nadirSceneColor.value = effectiveNadirColor;
    els.nadirSceneHex.value = effectiveNadirColor.toUpperCase();
    els.nadirSceneBlurStrength.value = String(effectiveNadirBlur);
    els.nadirSceneBlurOut.value = `${effectiveNadirBlur}px`;
    els.nadirSceneFeather.value = String(effectiveNadirFeather);
    els.nadirSceneFeatherOut.value = `${effectiveNadirFeather}%`;
    for (const button of panel.querySelectorAll('[data-step^="nadir-scene:"]')) {
      button.disabled = !hasCustomNadir;
    }
    updateRangeTrack();
    for (const swatch of els.variants.querySelectorAll("[data-variant]")) {
      const active = swatch.dataset.variant === hotspotVariant;
      swatch.classList.toggle("is-active", active);
      swatch.setAttribute("aria-pressed", String(active));
    }
    els.variants.hidden = !hasSelection;
    const orientationCompatible = ["pin", "filled", "ring"].includes(hotspotVariant);
    els.sizeControls.hidden = !hasSelection || !["filled", "ring"].includes(hotspotVariant);
    els.ringControls.hidden = !hasSelection || hotspotVariant !== "ring";
    els.orientationControls.hidden = !hasSelection || !orientationCompatible;
    els.ringGround.checked = ringOnGround;
    els.orientation.value = hotspotOrientation;
    els.angle.value = String(hotspotAngle);
    els.angleOut.value = `${hotspotAngle}\xB0`;
    els.angleMinus.disabled = hotspotAngle <= 0;
    els.anglePlus.disabled = hotspotAngle >= HOTSPOT_ANGLE_MAX;
    els.size.value = String(hotspotSize);
    els.sizeOut.value = `${hotspotSize}px`;
    els.sizeMinus.disabled = !hasSelection || hotspotSize <= 20;
    els.sizePlus.disabled = !hasSelection || hotspotSize >= 90;
    els.applySizeAll.disabled = !validNavigationSelection || bulkAppearanceBusy;
    els.applyAngleAll.disabled = !validNavigationSelection || bulkAppearanceBusy;
    els.capture.hidden = !capturing;
    if (capturing) {
      const v = model.getDestinationView(capturing.sourceNodeId, capturing.linkIndex);
      els.dest.textContent = `\u0627\u0644\u062A\u0642\u0627\u0637 \u0644\u0640 ${capturing.sourceNodeId} \u2192 ${capturing.targetNodeId}`;
      els.destSet.disabled = true;
      els.destClear.disabled = !v;
    } else {
      const v = hasSelection ? model.getDestinationView(nodeId, selectedIndex) : null;
      els.dest.textContent = v ? `\u0627\u0644\u0627\u0646\u062D\u0631\u0627\u0641 ${v.yaw} \xB7 \u0627\u0644\u0645\u064A\u0644 ${v.pitch} \xB7 \u0627\u0644\u062A\u0642\u0631\u064A\u0628 ${v.zoom ?? "\u0627\u0641\u062A\u0631\u0627\u0636\u064A"}` : "\u2014 (\u0633\u0644\u0648\u0643 PSV \u0627\u0644\u0627\u0641\u062A\u0631\u0627\u0636\u064A)";
      els.destSet.disabled = !hasSelection;
      els.destClear.disabled = !v;
    }
    syncRenderedHotspots();
    scheduleTourAnalysis();
    scheduleDraftState();
  }
  function renderTileSummary() {
    countRenderDomain("tiles");
    const nodeId = currentNodeId();
    const sourceNode = model.getNode(nodeId);
    const tileState = tileStates.get(nodeId);
    const processing = processingTiles.has(nodeId);
    const status = processing ? "processing" : tileState?.status || "missing";
    const labels = { processing: "\u0642\u064A\u062F \u0627\u0644\u0645\u0639\u0627\u0644\u062C\u0629", ready: "\u062C\u0627\u0647\u0632\u0629", missing: "\u0645\u0641\u0642\u0648\u062F\u0629", outdated: "\u0642\u062F\u064A\u0645\u0629", incomplete: "\u063A\u064A\u0631 \u0645\u0643\u062A\u0645\u0644\u0629", "original-invalid": "\u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629", "original-missing": "\u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u0645\u0641\u0642\u0648\u062F\u0629", failed: "\u0641\u0634\u0644 \u0627\u0644\u0645\u0639\u0627\u0644\u062C\u0629" };
    const manifest = tileState?.manifest;
    const sourceImage = managedImages.find((image) => image.url === sourceNode?.panorama);
    const sourceWidth = tileState?.sourceWidth || sourceImage?.width || manifest?.sourceWidth;
    const sourceHeight = tileState?.sourceHeight || sourceImage?.height || manifest?.sourceHeight;
    const highest = manifest?.levels?.reduce((best, level) => !best || level.width * level.height > best.width * best.height ? level : best, null);
    const count = manifest?.levels?.reduce((sum, level) => sum + (Number(level.columns) || 0) * (Number(level.rows) || 0), 0);
    els.tileSceneName.textContent = sourceNode?.name || "\u2014";
    els.tileStatus.textContent = labels[status] || labels.missing;
    els.tileStatus.dataset.state = status;
    els.tileSourceResolution.textContent = sourceWidth && sourceHeight ? `${sourceWidth} \xD7 ${sourceHeight}` : "\u2014";
    els.tileHighestResolution.textContent = highest ? `${highest.width} \xD7 ${highest.height}` : "\u2014";
    els.tileVersion.textContent = manifest?.version || sourceNode?.tiles?.version || "\u2014";
    els.tileCount.textContent = Number.isFinite(count) ? String(count) : "\u2014";
    els.tileInfo.textContent = manifest ? JSON.stringify(manifest, null, 2) : tileState?.error || "\u2014";
    els.tileGenerate.textContent = processing ? "\u0642\u064A\u062F \u0627\u0644\u0645\u0639\u0627\u0644\u062C\u0629\u2026" : status === "failed" ? "\u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629" : ["original-invalid", "original-missing"].includes(status) ? "\u0641\u062D\u0635 Tiles" : ["ready", "outdated", "incomplete"].includes(status) ? "\u0625\u0639\u0627\u062F\u0629 \u0625\u0646\u0634\u0627\u0621 Tiles" : "\u0625\u0646\u0634\u0627\u0621 Tiles";
    els.tileGenerate.disabled = processing || bulkTiles || !localPublishingAvailable || !sourceNode;
    els.tileRefresh.disabled = processing || bulkTiles || !localPublishingAvailable;
    els.tileDelete.disabled = processing || bulkTiles || !manifest || !publishAllowed;
    els.tileGenerateAll.disabled = bulkTiles || processingTiles.size > 0 || !localPublishingAvailable;
    accordion.setSummary("tiles", els.tileStatus.textContent);
  }
  function place(yawRad, pitchRad) {
    if (!commitSelectedHotspotPosition(yawRad, pitchRad)) {
      note("\u0644\u0627 \u064A\u0648\u062C\u062F \u0633\u0647\u0645 \u0645\u062D\u062F\u062F \u0641\u064A \u0647\u0630\u0627 \u0627\u0644\u0645\u0634\u0647\u062F.");
      return;
    }
    note("\u0648\u064F\u0636\u0639\u062A \u0646\u0642\u0637\u0629 \u0627\u0644\u0627\u0646\u062A\u0642\u0627\u0644 \u0641\u064A \u0648\u0633\u0637 \u0627\u0644\u0639\u0631\u0636 \u0648\u062D\u064F\u0641\u0638 \u0645\u0648\u0636\u0639\u0647\u0627.");
  }
  function sceneImageError(scene) {
    if (!scene) return "\u0627\u0644\u0645\u0634\u0647\u062F \u0627\u0644\u0647\u062F\u0641 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F.";
    if (!scene.panorama || !scene.thumbnail) return "\u0645\u0644\u0641 \u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0634\u0647\u062F \u0627\u0644\u0647\u062F\u0641 \u0623\u0648 \u0635\u0648\u0631\u062A\u0647 \u0627\u0644\u0645\u0635\u063A\u0631\u0629 \u0645\u0641\u0642\u0648\u062F.";
    if (!managedImages.length) return "";
    const image = managedImages.find((item) => item.url === scene.panorama);
    if (!image) return "\u0645\u0644\u0641 \u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0634\u0647\u062F \u0627\u0644\u0647\u062F\u0641 \u0645\u0641\u0642\u0648\u062F.";
    if (!image.valid) return image.error || "\u0645\u0644\u0641 \u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0634\u0647\u062F \u0627\u0644\u0647\u062F\u0641 \u062A\u0627\u0644\u0641.";
    if (!managedThumbnailUrls.includes(scene.thumbnail) && (!image.hasThumbnail || image.thumbnail !== scene.thumbnail)) return "\u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0635\u063A\u0631\u0629 \u0644\u0644\u0645\u0634\u0647\u062F \u0627\u0644\u0647\u062F\u0641 \u0645\u0641\u0642\u0648\u062F\u0629 \u0623\u0648 \u063A\u064A\u0631 \u0645\u062A\u0637\u0627\u0628\u0642\u0629.";
    return "";
  }
  function createNavigationHotspot(targetNodeId, yawRad, pitchRad, successMessage) {
    const sourceNodeId = currentNodeId();
    const targetNode = model.getNode(targetNodeId);
    if (!sourceNodeId) {
      note("\u0644\u0627 \u064A\u0648\u062C\u062F \u0645\u0634\u0647\u062F \u062D\u0627\u0644\u064A \u0644\u0625\u0636\u0627\u0641\u0629 \u0646\u0642\u0637\u0629 \u0627\u0644\u0627\u0646\u062A\u0642\u0627\u0644 \u0625\u0644\u064A\u0647.");
      return false;
    }
    if (targetNodeId === sourceNodeId) {
      note("\u0644\u0627 \u064A\u0645\u0643\u0646 \u0631\u0628\u0637 \u0627\u0644\u0645\u0634\u0647\u062F \u0628\u0646\u0641\u0633\u0647.");
      return false;
    }
    const imageError = sceneImageError(targetNode);
    if (imageError) {
      note(imageError);
      return false;
    }
    const newIndex = model.addLink(
      sourceNodeId,
      targetNodeId,
      {
        yaw: `${norm360(toDeg(yawRad))}deg`,
        pitch: `${toDeg(pitchRad)}deg`
      },
      { id: uniqueHotspotId(), style: "filled", size: 34, ground: true, orientation: "vertical", angle: 0 }
    );
    persistHotspots(model.nodes);
    pendingHotspotSelection = { nodeId: sourceNodeId, index: newIndex };
    tour.updateNode({ id: sourceNodeId, links: viewerSafeLinks(model, sourceNodeId) });
    selectHotspot(newIndex, sourceNodeId);
    editorTabs.activate("edit");
    render();
    requestAnimationFrame(() => {
      if (currentNodeId() !== sourceNodeId || !model.listLinks(sourceNodeId)[newIndex]) return;
      selectHotspot(newIndex, sourceNodeId);
      render();
    });
    note(successMessage || `\u0623\u064F\u0636\u064A\u0641\u062A \u0646\u0642\u0637\u0629 \u0627\u0646\u062A\u0642\u0627\u0644 \u0625\u0644\u0649 ${targetNode.name}.`);
    return true;
  }
  function viewerPositionAt(clientX, clientY) {
    const rect = viewer.container.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;
    try {
      return {
        spherical: viewer.dataHelper.viewerCoordsToSphericalCoords({
          x: clientX - rect.left,
          y: clientY - rect.top
        }),
        x: clientX - rect.left,
        y: clientY - rect.top
      };
    } catch {
      return null;
    }
  }
  function cancelHotspotSceneDrag() {
    if (hotspotSceneDrag) hotspotSceneDrag.cancelled = true;
    cancelAnimationFrame(hotspotAutoPanFrame);
    hotspotAutoPanFrame = 0;
    hotspotAutoPanTime = 0;
    hotspotSceneDrag = null;
    hotspotDropPreview.hidden = true;
    viewer.container.classList.remove("ae-hotspot-drop-target");
    document.body.classList.remove("ae-hotspot-scene-dragging");
  }
  function hotspotAutoPanVelocity(clientX, clientY) {
    const rect = viewer.container.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;
    const edgeZone = Math.min(90, Math.max(60, Math.min(rect.width, rect.height) * 0.12));
    const ease = (distance) => {
      const depth = Math.min(1, Math.max(0, (edgeZone - distance) / edgeZone));
      return depth * depth;
    };
    const left = ease(clientX - rect.left);
    const right = ease(rect.right - clientX);
    const top = ease(clientY - rect.top);
    const bottom = ease(rect.bottom - clientY);
    return {
      yaw: (right - left) * Math.PI / 3,
      pitch: (top - bottom) * Math.PI / 4
    };
  }
  function stopHotspotAutoPan() {
    cancelAnimationFrame(hotspotAutoPanFrame);
    hotspotAutoPanFrame = 0;
    hotspotAutoPanTime = 0;
  }
  function runHotspotAutoPan(time) {
    hotspotAutoPanFrame = 0;
    const drag = hotspotSceneDrag;
    if (!drag || drag.cancelled || drag.completed || !viewer.container.isConnected || !document.hasFocus()) {
      stopHotspotAutoPan();
      return;
    }
    const velocity = hotspotAutoPanVelocity(drag.clientX, drag.clientY);
    if (!velocity || !velocity.yaw && !velocity.pitch) {
      stopHotspotAutoPan();
      return;
    }
    const elapsed = hotspotAutoPanTime ? Math.min(0.05, (time - hotspotAutoPanTime) / 1e3) : 0;
    hotspotAutoPanTime = time;
    if (elapsed) {
      const current = viewer.getPosition();
      viewer.rotate({
        yaw: current.yaw + velocity.yaw * elapsed,
        pitch: current.pitch + velocity.pitch * elapsed
      });
      const position = viewerPositionAt(drag.clientX, drag.clientY);
      if (position) {
        drag.position = position.spherical;
        hotspotDropPreview.style.left = `${position.x}px`;
        hotspotDropPreview.style.top = `${position.y}px`;
        els.cursor.textContent = `\u0627\u0644\u0627\u0646\u062D\u0631\u0627\u0641 ${norm360(toDeg(position.spherical.yaw))}\xB0 \xB7 \u0627\u0644\u0645\u064A\u0644 ${toDeg(position.spherical.pitch)}\xB0`;
      }
    }
    hotspotAutoPanFrame = requestAnimationFrame(runHotspotAutoPan);
  }
  function updateHotspotAutoPan(clientX, clientY) {
    const drag = hotspotSceneDrag;
    if (!drag) return;
    drag.clientX = clientX;
    drag.clientY = clientY;
    const velocity = hotspotAutoPanVelocity(clientX, clientY);
    if (!velocity || !velocity.yaw && !velocity.pitch) {
      stopHotspotAutoPan();
    } else if (!hotspotAutoPanFrame) {
      hotspotAutoPanTime = 0;
      hotspotAutoPanFrame = requestAnimationFrame(runHotspotAutoPan);
    }
  }
  const handleHotspotSceneDragStart = (event) => {
    const thumbnail = event.target.closest("[data-hotspot-drag-scene]");
    if (!thumbnail || !localPublishingAvailable) return;
    const targetNodeId = thumbnail.dataset.hotspotDragScene;
    const targetNode = model.getNode(targetNodeId);
    if (targetNodeId === currentNodeId()) {
      event.preventDefault();
      note("\u0644\u0627 \u064A\u0645\u0643\u0646 \u0631\u0628\u0637 \u0627\u0644\u0645\u0634\u0647\u062F \u0628\u0646\u0641\u0633\u0647.");
      return;
    }
    const imageError = sceneImageError(targetNode);
    if (imageError) {
      event.preventDefault();
      note(imageError);
      return;
    }
    hotspotSceneDrag = { targetNodeId, completed: false, cancelled: false, clientX: 0, clientY: 0, position: null };
    event.dataTransfer.effectAllowed = "link";
    event.dataTransfer.setData("text/x-beit-nhar-8-scene", targetNodeId);
    event.dataTransfer.setData("text/plain", targetNodeId);
    document.body.classList.add("ae-hotspot-scene-dragging");
  };
  panel.addEventListener("dragstart", handleHotspotSceneDragStart);
  workspaceLayer.addEventListener("dragstart", handleHotspotSceneDragStart);
  panel.addEventListener("dragend", cancelHotspotSceneDrag);
  workspaceLayer.addEventListener("dragend", cancelHotspotSceneDrag);
  viewer.container.addEventListener("dragover", (event) => {
    const drag = hotspotSceneDrag;
    if (!drag || drag.cancelled || drag.completed) return;
    const position = viewerPositionAt(event.clientX, event.clientY);
    if (!position || drag.targetNodeId === currentNodeId()) {
      event.dataTransfer.dropEffect = "none";
      hotspotDropPreview.hidden = true;
      viewer.container.classList.remove("ae-hotspot-drop-target");
      stopHotspotAutoPan();
      return;
    }
    event.preventDefault();
    event.dataTransfer.dropEffect = "link";
    hotspotDropPreview.style.left = `${position.x}px`;
    hotspotDropPreview.style.top = `${position.y}px`;
    hotspotDropPreview.hidden = false;
    viewer.container.classList.add("ae-hotspot-drop-target");
    drag.position = position.spherical;
    updateHotspotAutoPan(event.clientX, event.clientY);
  });
  viewer.container.addEventListener("dragleave", (event) => {
    if (event.relatedTarget && viewer.container.contains(event.relatedTarget)) return;
    hotspotDropPreview.hidden = true;
    viewer.container.classList.remove("ae-hotspot-drop-target");
    stopHotspotAutoPan();
  });
  viewer.container.addEventListener("drop", (event) => {
    const drag = hotspotSceneDrag;
    if (!drag || drag.cancelled || drag.completed) return;
    const position = viewerPositionAt(event.clientX, event.clientY);
    event.preventDefault();
    event.stopPropagation();
    drag.completed = true;
    suppressViewerClickUntil = performance.now() + 500;
    if (!position) {
      cancelHotspotSceneDrag();
      return;
    }
    createNavigationHotspot(
      drag.targetNodeId,
      position.spherical.yaw,
      position.spherical.pitch,
      `\u0623\u064F\u0636\u064A\u0641\u062A \u0646\u0642\u0637\u0629 \u0627\u0646\u062A\u0642\u0627\u0644 \u0625\u0644\u0649 ${model.getNode(drag.targetNodeId)?.name || drag.targetNodeId} \u0648\u062D\u062F\u062F\u062A \u0644\u0644\u062A\u062D\u0631\u064A\u0631.`
    );
    cancelHotspotSceneDrag();
  });
  window.addEventListener("blur", cancelHotspotSceneDrag);
  function setPreviewMode(value) {
    previewing = value;
    nav.setPreviewing(value);
    document.body.classList.toggle("ae-preview", value);
    previewExit.hidden = !value;
    previewBadge.hidden = !value;
    syncSidebarLayout();
    if (!value) render();
  }
  els.preview.addEventListener("click", () => setPreviewMode(true));
  previewExit.addEventListener("click", () => setPreviewMode(false));
  els.undo.addEventListener("click", undo);
  els.redo.addEventListener("click", redo);
  els.validateTour.addEventListener("click", () => {
    const validation = renderTourAnalysis();
    const { summary } = validation;
    setPublishStatus(
      validation.valid ? `\u0627\u0643\u062A\u0645\u0644 \u0627\u0644\u0641\u062D\u0635: ${summary.errorCount} \u0623\u062E\u0637\u0627\u0621\u060C ${summary.warningCount} \u062A\u062D\u0630\u064A\u0631\u0627\u062A\u060C ${summary.unreachableSceneCount} \u0645\u0634\u0627\u0647\u062F \u063A\u064A\u0631 \u0642\u0627\u0628\u0644\u0629 \u0644\u0644\u0648\u0635\u0648\u0644.` : `\u0627\u0644\u0641\u062D\u0635 \u064A\u0645\u0646\u0639 \u0627\u0644\u0646\u0634\u0631: ${summary.errorCount} \u0623\u062E\u0637\u0627\u0621 \u0648${summary.warningCount} \u062A\u062D\u0630\u064A\u0631\u0627\u062A.`,
      validation.valid ? "success" : "error"
    );
  });
  els.downloadBackup.addEventListener("click", () => {
    const draft = model.toConfiguration();
    const now = /* @__PURE__ */ new Date();
    const stamp = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
      String(now.getHours()).padStart(2, "0"),
      String(now.getMinutes()).padStart(2, "0")
    ];
    const blob = new Blob([`${JSON.stringify(draft, null, 2)}
`], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `beit-nhar-8-draft-${stamp[0]}-${stamp[1]}-${stamp[2]}-${stamp[3]}${stamp[4]}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    note(`\u0646\u064F\u0632\u0651\u0644\u062A \u0627\u0644\u0646\u0633\u062E\u0629 \u0627\u0644\u0627\u062D\u062A\u064A\u0627\u0637\u064A\u0629 ${anchor.download}.`);
  });
  const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
  let pendingImport = null;
  async function buildImportPreview(draft, filename, format) {
    const scenes = Array.isArray(draft.scenes) ? draft.scenes : [];
    const analysis = analyzeTourConfiguration(draft, { assets: managedImages, thumbnailUrls: managedThumbnailUrls });
    const hotspotCount = scenes.reduce((total, scene) => total + (Array.isArray(scene.links) ? scene.links.length : 0), 0);
    const panoramaCount = new Set(scenes.map((scene) => scene.panorama).filter(Boolean)).size;
    const assetsScanned = managedImages.length > 0;
    let missingPanorama = 0;
    let missingThumbnail = 0;
    if (assetsScanned) {
      for (const scene of scenes) {
        const asset = managedImages.find((image) => image.url === scene.panorama);
        if (!asset || !asset.valid) missingPanorama += 1;
        if (!managedThumbnailUrls.includes(scene.thumbnail) && (!asset?.hasThumbnail || asset?.thumbnail !== scene.thumbnail)) missingThumbnail += 1;
      }
    }
    let tileIssues = 0;
    const tileScenes = scenes.filter((scene) => scene.tiles);
    if (tileScenes.length && localPublishingAvailable) {
      try {
        const response = await fetch("/__beit-nhar-8/tiles/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scenes: tileScenes.map(({ id, panorama }) => ({ id, panorama })) })
        });
        const result = await response.json();
        tileIssues = response.ok && Array.isArray(result.tiles) ? result.tiles.filter((tile) => tile.status !== "ready").length : tileScenes.length;
      } catch {
        tileIssues = tileScenes.length;
      }
    }
    const unsafePaths = unsafeImportedAssetPaths(draft);
    const supportedVersion = draft.version === TOUR_CONFIG_VERSION;
    const structurallyOk = isRecoverableDraft(draft);
    const canRestore = structurallyOk && supportedVersion && unsafePaths.length === 0;
    return {
      filename,
      format,
      draft,
      scenes,
      analysis,
      hotspotCount,
      panoramaCount,
      assetsScanned,
      missingPanorama,
      missingThumbnail,
      tileIssues,
      unsafePaths,
      version: draft.version,
      supportedVersion,
      structurallyOk,
      canRestore
    };
  }
  function renderImportPreview(preview) {
    const row = (label, value, tone = "") => `<div class="ae-import-row${tone ? ` ${tone}` : ""}"><span>${escapeHtml(label)}</span><b>${escapeHtml(value)}</b></div>`;
    const formatLabel = preview.format === "raw" ? "\u0645\u0633\u0648\u062F\u0629 \u062E\u0627\u0645" : preview.format === "wrapped" ? "\u0635\u064A\u063A\u0629 \u0645\u063A\u0644\u0651\u0641\u0629" : "\u063A\u064A\u0631 \u0645\u0639\u0631\u0648\u0641\u0629";
    const errorCount = preview.analysis.summary.errorCount;
    const warningCount = preview.analysis.summary.warningCount;
    const unknown = preview.assetsScanned ? null : "\u063A\u064A\u0631 \u0645\u0641\u062D\u0648\u0635";
    els.importPreview.innerHTML = `
      ${row("\u0627\u0633\u0645 \u0627\u0644\u0645\u0644\u0641", preview.filename)}
      ${row("\u0635\u064A\u063A\u0629 \u0627\u0644\u0646\u0633\u062E\u0629", formatLabel, preview.format === "unknown" ? "is-error" : "")}
      ${row("\u0625\u0635\u062F\u0627\u0631 \u0627\u0644\u0645\u062E\u0637\u0637", preview.supportedVersion ? String(preview.version) : `${preview.version} (\u063A\u064A\u0631 \u0645\u062F\u0639\u0648\u0645)`, preview.supportedVersion ? "" : "is-error")}
      ${row("\u0639\u062F\u062F \u0627\u0644\u0645\u0634\u0627\u0647\u062F", String(preview.scenes.length))}
      ${row("\u0639\u062F\u062F \u0646\u0642\u0627\u0637 \u0627\u0644\u0627\u0646\u062A\u0642\u0627\u0644", String(preview.hotspotCount))}
      ${row("\u0645\u0634\u0647\u062F \u0627\u0644\u0628\u062F\u0627\u064A\u0629", preview.scenes[0]?.id ?? "\u2014")}
      ${row("\u0635\u0648\u0631 \u0627\u0644\u0628\u0627\u0646\u0648\u0631\u0627\u0645\u0627 \u0627\u0644\u0645\u0634\u0627\u0631 \u0625\u0644\u064A\u0647\u0627", String(preview.panoramaCount))}
      ${row("\u0635\u0648\u0631 \u0628\u0627\u0646\u0648\u0631\u0627\u0645\u0627 \u0645\u0641\u0642\u0648\u062F\u0629", unknown ?? String(preview.missingPanorama), preview.missingPanorama ? "is-warn" : "")}
      ${row("\u0635\u0648\u0631 \u0645\u0635\u063A\u0651\u0631\u0629 \u0645\u0641\u0642\u0648\u062F\u0629", unknown ?? String(preview.missingThumbnail), preview.missingThumbnail ? "is-warn" : "")}
      ${row("\u0628\u0644\u0627\u0637\u0627\u062A \u0645\u0641\u0642\u0648\u062F\u0629 \u0623\u0648 \u0642\u062F\u064A\u0645\u0629", String(preview.tileIssues), preview.tileIssues ? "is-warn" : "")}
      ${row("\u0623\u062E\u0637\u0627\u0621 \u0627\u0644\u062A\u062D\u0642\u0642", String(errorCount), errorCount ? "is-error" : "")}
      ${row("\u062A\u062D\u0630\u064A\u0631\u0627\u062A \u0627\u0644\u062A\u062D\u0642\u0642", String(warningCount), warningCount ? "is-warn" : "")}
      ${preview.unsafePaths.length ? `<p class="ae-import-block">\u0645\u0633\u0627\u0631\u0627\u062A \u0623\u0635\u0648\u0644 \u063A\u064A\u0631 \u0622\u0645\u0646\u0629 \u0645\u0631\u0641\u0648\u0636\u0629: ${escapeHtml(preview.unsafePaths.join("\u060C "))}</p>` : ""}
      ${!preview.structurallyOk ? `<p class="ae-import-block">\u0628\u0646\u064A\u0629 \u0627\u0644\u0645\u0644\u0641 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629 \u0643\u0645\u0633\u0648\u062F\u0629 \u0642\u0627\u0628\u0644\u0629 \u0644\u0644\u0627\u0633\u062A\u0639\u0627\u062F\u0629.</p>` : ""}
      ${preview.structurallyOk && !preview.supportedVersion ? `<p class="ae-import-block">\u0625\u0635\u062F\u0627\u0631 \u0627\u0644\u0645\u062E\u0637\u0637 \u063A\u064A\u0631 \u0645\u062F\u0639\u0648\u0645\u061B \u062A\u0639\u0630\u0651\u0631\u062A \u0627\u0644\u0627\u0633\u062A\u0639\u0627\u062F\u0629.</p>` : ""}
      ${preview.canRestore && errorCount ? `<p class="ae-hint">\u064A\u0645\u0643\u0646 \u0627\u0644\u0627\u0633\u062A\u0639\u0627\u062F\u0629\u060C \u0644\u0643\u0646 \u0627\u0644\u0646\u0634\u0631 \u0633\u064A\u0628\u0642\u0649 \u0645\u062D\u0638\u0648\u0631\u064B\u0627 \u062D\u062A\u0649 \u062A\u064F\u0635\u0644\u064E\u062D \u0627\u0644\u0623\u062E\u0637\u0627\u0621.</p>` : ""}
    `;
    els.importRestore.disabled = !preview.canRestore;
  }
  function applyImportedConfiguration(config, filename) {
    const previousConfiguration = model.toConfiguration();
    persistDraftConfiguration(previousConfiguration);
    model.replaceConfiguration(config);
    persistHotspots(model.nodes);
    persistInitialViews(model.nodes);
    persistSceneSettings(model.nodes);
    persistNadirSettings(model.nodes, { nadirCover: model.getGlobalNadir() });
    persistFilmstripSettings(model.nodes, { filmstrip: model.getFilmstripSettings() });
    const sceneId = model.nodes[0]?.id;
    selectedNodeId = sceneId;
    pendingHotspotSelection = null;
    selectHotspot(-1, sceneId);
    tour.setNodes(viewerSafeNodes(model), sceneId);
    sceneFilmstrip.update({ immediate: true, refreshThumbnails: true });
    forcedHistoryKey = "import";
    render();
    updateDraftState();
    scheduleTourAnalysis();
    syncRestoredThumbnails(previousConfiguration, config);
    note(`\u0627\u0633\u062A\u064F\u0639\u064A\u062F\u062A \u0627\u0644\u0646\u0633\u062E\u0629 \u0627\u0644\u0627\u062D\u062A\u064A\u0627\u0637\u064A\u0629 \xAB${filename}\xBB \u0648\u062D\u064F\u0641\u0638\u062A \u0645\u062D\u0644\u064A\u064B\u0627 \u0648\u0639\u0644\u0649 \u0627\u0644\u062E\u0627\u062F\u0645.`);
  }
  els.importBackup.addEventListener("click", () => els.importFile.click());
  els.importFile.addEventListener("change", async (event) => {
    const opener = els.importBackup;
    const file = event.target.files?.[0];
    els.importFile.value = "";
    pendingImport = null;
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      note(`\u0627\u0644\u0645\u0644\u0641 \u0643\u0628\u064A\u0631 \u062C\u062F\u064B\u0627 (\u0627\u0644\u062D\u062F ${Math.round(MAX_IMPORT_BYTES / 1024 / 1024)}MB).`);
      return;
    }
    let text;
    try {
      text = await file.text();
    } catch {
      note("\u062A\u0639\u0630\u0651\u0631\u062A \u0642\u0631\u0627\u0621\u0629 \u0627\u0644\u0645\u0644\u0641.");
      return;
    }
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      note("\u0627\u0644\u0645\u0644\u0641 \u0644\u064A\u0633 JSON \u0635\u0627\u0644\u062D\u064B\u0627.");
      return;
    }
    const { format, draft } = extractImportedDraft(parsed);
    if (!draft) {
      note("\u0644\u0627 \u064A\u062D\u062A\u0648\u064A \u0627\u0644\u0645\u0644\u0641 \u0639\u0644\u0649 \u0645\u0633\u0648\u062F\u0629 \u0642\u0627\u0628\u0644\u0629 \u0644\u0644\u0627\u0633\u062A\u0639\u0627\u062F\u0629.");
      return;
    }
    let normalized;
    try {
      normalized = cloneTourConfiguration(draft);
    } catch {
      note("\u062A\u0639\u0630\u0651\u0631\u062A \u0645\u0639\u0627\u0644\u062C\u0629 \u0627\u0644\u0645\u0633\u0648\u062F\u0629 \u0627\u0644\u0645\u0633\u062A\u0648\u0631\u062F\u0629.");
      return;
    }
    const preview = await buildImportPreview(normalized, file.name, format);
    pendingImport = preview.canRestore ? { draft: normalized, filename: file.name } : null;
    renderImportPreview(preview);
    openWorkspace("import", opener);
  });
  els.importCancel.addEventListener("click", () => {
    pendingImport = null;
    closeWorkspace();
  });
  els.importRestore.addEventListener("click", () => {
    if (!pendingImport) return;
    const { draft, filename } = pendingImport;
    pendingImport = null;
    closeWorkspace();
    applyImportedConfiguration(draft, filename);
  });
  let currentLanUrl = null;
  function renderSelectedNetworkAddress(info, index) {
    const addresses = Array.isArray(info.addresses) ? info.addresses : [];
    const selected = selectLanAddress(addresses, index);
    currentLanUrl = selected?.url || null;
    els.networkCopy.disabled = !currentLanUrl;
    const selectedPanel = els.networkBody.querySelector('[data-ae="network-selected"]');
    if (!selectedPanel) return;
    selectedPanel.innerHTML = currentLanUrl ? `<div class="ae-import-row"><span>\u0639\u0646\u0648\u0627\u0646 LAN</span><b>${escapeHtml(selected.address)}</b></div>
         <div class="ae-import-row"><span>\u0627\u0644\u0631\u0627\u0628\u0637 \u0627\u0644\u0643\u0627\u0645\u0644 \u0644\u0644\u0647\u0627\u062A\u0641</span><b dir="ltr">${escapeHtml(currentLanUrl)}</b></div>
         <div class="ae-network-qr" data-qr-url="${escapeHtml(currentLanUrl)}">${buildQrSvg(currentLanUrl)}</div>
         <p class="ae-network-qr-caption"><a href="${escapeHtml(currentLanUrl)}" rel="noopener">${escapeHtml(currentLanUrl)}</a></p>
         <p class="ae-network-ready">\u0627\u0644\u0631\u0627\u0628\u0637 \u062C\u0627\u0647\u0632</p>` : `<p class="ae-import-block">\u062A\u0639\u0630\u0631 \u0627\u0643\u062A\u0634\u0627\u0641 \u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0634\u0628\u0643\u0629</p>`;
    els.networkStatus.textContent = currentLanUrl ? "\u0627\u0644\u0631\u0627\u0628\u0637 \u062C\u0627\u0647\u0632" : "\u062A\u0639\u0630\u0631 \u0627\u0643\u062A\u0634\u0627\u0641 \u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0634\u0628\u0643\u0629";
  }
  async function renderNetworkInfo() {
    currentLanUrl = null;
    els.networkCopy.disabled = true;
    els.networkStatus.textContent = "";
    els.networkBody.innerHTML = `<p class="ae-hint">\u062C\u0627\u0631\u064D \u062C\u0644\u0628 \u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0627\u0644\u0634\u0628\u0643\u0629\u2026</p>`;
    let info;
    try {
      const response = await fetch("/__beit-nhar-8/network-info", { cache: "no-store", headers: { Accept: "application/json" } });
      info = await response.json();
      if (!response.ok || !info.ok) throw new Error(info.error || `HTTP ${response.status}`);
    } catch {
      els.networkBody.innerHTML = `<p class="ae-import-block">\u062A\u0639\u0630\u0631 \u0627\u0643\u062A\u0634\u0627\u0641 \u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0634\u0628\u0643\u0629</p>`;
      els.networkStatus.textContent = "\u062A\u0639\u0630\u0631 \u0627\u0643\u062A\u0634\u0627\u0641 \u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0634\u0628\u0643\u0629";
      return;
    }
    const addresses = Array.isArray(info.addresses) ? info.addresses : [];
    const row = (label, value) => `<div class="ae-import-row"><span>${escapeHtml(label)}</span><b>${escapeHtml(value)}</b></div>`;
    els.networkBody.innerHTML = `
      ${row("\u0631\u0627\u0628\u0637 \u0627\u0644\u0635\u0641\u062D\u0629 \u0627\u0644\u062D\u0627\u0644\u064A", location.href)}
      ${row("\u0627\u0644\u0645\u0636\u064A\u0641", String(info.bindHost || "\u2014"))}
      ${row("\u0627\u0644\u0645\u0646\u0641\u0630", String(info.port))}
      ${addresses.length > 1 ? `<label class="ae-network-selector"><span>\u0627\u062E\u062A\u0631 \u0639\u0646\u0648\u0627\u0646 \u0627\u0644\u0634\u0628\u0643\u0629</span><select data-ae="network-address">${addresses.map((item, index) => `<option value="${index}">${escapeHtml(item.name)} \xB7 ${escapeHtml(item.address)}</option>`).join("")}</select></label>` : ""}
      <div data-ae="network-selected"></div>
      <p class="ae-network-notice">\u0627\u0644\u0647\u0627\u062A\u0641 \u0648\u0627\u0644\u062C\u0647\u0627\u0632 \u064A\u062C\u0628 \u0623\u0646 \u064A\u0643\u0648\u0646\u0627 \u0639\u0644\u0649 \u0646\u0641\u0633 \u0627\u0644\u0634\u0628\u0643\u0629</p>
      ${!info.lanEditorEnabled ? `<div class="ae-network-command"><b>\u0634\u063A\u0651\u0644 \u0627\u0644\u062E\u0627\u062F\u0645 \u0628\u0648\u0636\u0639 LAN</b><code dir="ltr">${escapeHtml(info.lanCommand || "BN8_LAN_EDITOR=1 npm run dev")}</code></div>` : `<p class="ae-network-safe">\u0648\u0636\u0639 LAN \u0646\u0634\u0637. \u062A\u0628\u0642\u0649 \u0639\u0645\u0644\u064A\u0627\u062A \u0627\u0644\u0646\u0634\u0631 \u0648\u0627\u0644\u062D\u0630\u0641 \u0645\u062A\u0627\u062D\u0629 \u0645\u0646 \u0627\u0644\u062C\u0647\u0627\u0632 \u0627\u0644\u0645\u0636\u064A\u0641 \u0641\u0642\u0637.</p>`}
    `;
    renderSelectedNetworkAddress(info, 0);
    els.networkBody.querySelector('[data-ae="network-address"]')?.addEventListener("change", (event) => {
      renderSelectedNetworkAddress(info, Number(event.currentTarget.value));
    });
  }
  els.openNetwork.addEventListener("click", (event) => openWorkspace("network", event.currentTarget));
  els.networkRefresh.addEventListener("click", renderNetworkInfo);
  els.networkClose.addEventListener("click", () => closeWorkspace());
  els.networkCopy.addEventListener("click", async () => {
    if (!currentLanUrl) return;
    const copied = await copyLanUrl(currentLanUrl, navigator.clipboard, document);
    els.networkStatus.textContent = copied ? "\u062A\u0645 \u0646\u0633\u062E \u0627\u0644\u0631\u0627\u0628\u0637" : "\u062A\u0639\u0630\u0651\u0631 \u0646\u0633\u062E \u0627\u0644\u0631\u0627\u0628\u0637. \u0627\u0646\u0633\u062E\u0647 \u064A\u062F\u0648\u064A\u064B\u0627.";
    note(els.networkStatus.textContent);
  });
  const analysisClick = (event) => {
    const item = event.target.closest("[data-issue-scene]");
    if (!item) return;
    openAnalysisLocation(
      item.dataset.issueScene,
      item.dataset.issueHotspot != null ? Number(item.dataset.issueHotspot) : null,
      { tab: item.dataset.issueTab || "inspection", section: item.dataset.issueSection || "validation" }
    );
  };
  els.validationResults.addEventListener("click", analysisClick);
  els.connectivityPanels.addEventListener("click", analysisClick);
  els.relationshipMap.addEventListener("error", (event) => {
    const image = event.target.closest?.(".ae-map-thumbnail");
    if (!image) return;
    const fallback = image.dataset.fallback;
    if (fallback && image.dataset.fallbackTried !== "true") {
      image.dataset.fallbackTried = "true";
      image.setAttribute("href", fallback);
      image.hidden = false;
      return;
    }
    image.hidden = true;
  }, true);
  els.relationshipMap.addEventListener("load", (event) => {
    const image = event.target.closest?.(".ae-map-thumbnail");
    if (image) image.hidden = false;
  }, true);
  els.relationshipMap.addEventListener("click", (event) => {
    const edge = event.target.closest("[data-map-source]");
    if (edge) {
      closeWorkspace({ restoreFocus: false });
      accordion.revealRequired("hotspots", "map-navigation");
      openAnalysisLocation(edge.dataset.mapSource, Number(edge.dataset.mapHotspot), { tab: "edit", section: "appearance" });
      return;
    }
    const scene = event.target.closest("[data-map-scene]");
    if (scene) {
      closeWorkspace({ restoreFocus: false });
      openAnalysisLocation(scene.dataset.mapScene, null, { tab: "edit", section: "current-scene" });
    }
  });
  els.relationshipMap.addEventListener("keydown", (event) => {
    if (!["Enter", " "].includes(event.key)) return;
    const edge = event.target.closest("[data-map-source]");
    if (edge) {
      event.preventDefault();
      closeWorkspace({ restoreFocus: false });
      accordion.revealRequired("hotspots", "map-navigation");
      openAnalysisLocation(edge.dataset.mapSource, Number(edge.dataset.mapHotspot), { tab: "edit", section: "appearance" });
      return;
    }
    const scene = event.target.closest("[data-map-scene]");
    if (!scene) return;
    event.preventDefault();
    closeWorkspace({ restoreFocus: false });
    openAnalysisLocation(scene.dataset.mapScene, null, { tab: "edit", section: "current-scene" });
  });
  els.publish.addEventListener("click", async () => {
    if (!localPublishingAvailable) {
      setPublishStatus("\u0627\u0644\u0646\u0634\u0631 \u0645\u062A\u0627\u062D \u0641\u0642\u0637 \u0645\u0646 \u0645\u062D\u0631\u0631 \u0627\u0644\u062A\u0637\u0648\u064A\u0631 \u0627\u0644\u0645\u062D\u0644\u064A.", "error");
      return;
    }
    const { draft } = updateDraftState();
    const validation = renderTourAnalysis();
    if (!validation.valid) {
      const details = validation.results.errors.slice(0, 8).map((item) => item.message).join("\n");
      setPublishStatus(`\u0641\u0634\u0644 \u0627\u0644\u062A\u062D\u0642\u0642\u061B \u0644\u0645 \u064A\u064F\u0646\u0634\u0631 \u0623\u064A \u062A\u063A\u064A\u064A\u0631. ${validation.results.errors[0]?.message}`, "error");
      alert(`\u0644\u0627 \u064A\u0645\u0643\u0646 \u0646\u0634\u0631 \u0625\u0639\u062F\u0627\u062F \u063A\u064A\u0631 \u0635\u0627\u0644\u062D:
${details}`);
      return;
    }
    if (!confirm("\u0646\u0634\u0631 \u0627\u0644\u0645\u0633\u0648\u062F\u0629 \u0627\u0644\u062D\u0627\u0644\u064A\u0629 \u0644\u062A\u0635\u0628\u062D \u0627\u0644\u0646\u0633\u062E\u0629 \u0627\u0644\u0638\u0627\u0647\u0631\u0629 \u0644\u0643\u0644 \u0627\u0644\u0632\u0648\u0627\u0631\u061F")) return;
    els.publish.disabled = true;
    setPublishStatus("\u062C\u0627\u0631\u064D \u0646\u0634\u0631 \u0627\u0644\u0625\u0639\u062F\u0627\u062F \u0648\u0625\u0639\u0627\u062F\u0629 \u0628\u0646\u0627\u0621 \u0627\u0644\u0645\u0648\u0642\u0639\u2026", "working");
    try {
      const response = await fetch("/__beit-nhar-8/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft)
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.ok) {
        throw new Error(result?.error || `HTTP ${response.status}`);
      }
      lastPublishedConfiguration = cloneTourConfiguration(draft);
      persistDraftConfiguration(draft);
      updateDraftState();
      setPublishStatus("\u062A\u0645 \u0627\u0644\u0646\u0634\u0631 \u0628\u0646\u062C\u0627\u062D. \u0627\u0644\u0646\u0633\u062E\u0629 \u0627\u0644\u0639\u0627\u0645\u0629 \u0623\u0635\u0628\u062D\u062A \u0645\u0637\u0627\u0628\u0642\u0629 \u0644\u0647\u0630\u0647 \u0627\u0644\u0645\u0633\u0648\u062F\u0629.", "success");
    } catch (error) {
      setPublishStatus(`\u0641\u0634\u0644 \u0627\u0644\u0646\u0634\u0631 \u0648\u0644\u0645 \u0646\u062F\u0651\u0639\u0650 \u0646\u062C\u0627\u062D\u0647: ${error.message}`, "error");
    } finally {
      els.publish.disabled = !publishAllowed || !validateTourConfiguration(model.toConfiguration()).valid;
    }
  });
  els.restorePublished.addEventListener("click", () => {
    if (!confirmRiskyAction("\u0627\u0633\u062A\u0628\u062F\u0627\u0644 \u0627\u0644\u0645\u0633\u0648\u062F\u0629 \u0627\u0644\u062D\u0627\u0644\u064A\u0629 \u0628\u0622\u062E\u0631 \u0646\u0633\u062E\u0629 \u0645\u0646\u0634\u0648\u0631\u0629\u061F \u0644\u0646 \u064A\u062A\u063A\u064A\u0631 \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0645\u0646\u0634\u0648\u0631.")) return;
    if (!persistDraftConfiguration(lastPublishedConfiguration)) {
      setPublishStatus("\u062A\u0639\u0630\u0651\u0631 \u062D\u0641\u0638 \u0627\u0644\u0646\u0633\u062E\u0629 \u0627\u0644\u0645\u0646\u0634\u0648\u0631\u0629 \u0643\u0645\u0633\u0648\u062F\u0629.", "error");
      return;
    }
    location.reload();
  });
  els.refreshEditor.addEventListener("click", () => requestEditorReload());
  els.saveRetry.addEventListener("click", () => {
    if (!failedDraft) return;
    const retry = failedDraft;
    const sequence = revisionTracker.beginSave(retry.serialized);
    failedDraft = null;
    saveDraftToServer(retry.draft, retry.serialized, sequence);
  });
  window.addEventListener("online", () => {
    if (!failedDraft || !localPublishingAvailable) return;
    const retry = failedDraft;
    const sequence = revisionTracker.beginSave(retry.serialized);
    failedDraft = null;
    saveDraftToServer(retry.draft, retry.serialized, sequence);
  });
  window.addEventListener("beforeunload", (event) => {
    if (!isEditorDirty()) return;
    event.preventDefault();
    event.returnValue = "";
  });
  document.addEventListener("keydown", (event) => {
    const modifier = event.metaKey || event.ctrlKey;
    const typing = event.target instanceof Element && !!event.target.closest("input, textarea, select, [contenteditable='true']");
    if (modifier && event.shiftKey && event.key.toLowerCase() === "e" && !typing && !previewing) {
      event.preventDefault();
      setEditorCollapsed(!editorCollapsed);
      return;
    }
    if (event.key === "Escape" && (sceneViewCapture || thumbnailCapture)) {
      event.preventDefault();
      const capture = thumbnailCapture || sceneViewCapture;
      if (thumbnailCapture) {
        stopThumbnailPreviewLifecycle();
        endThumbnailSectionWorkflow?.();
        endThumbnailSectionWorkflow = null;
      } else {
        endSceneViewSectionWorkflow?.();
        endSceneViewSectionWorkflow = null;
      }
      thumbnailCapture = null;
      sceneViewCapture = null;
      if (currentNodeId() === capture.nodeId) {
        viewer.rotate({ yaw: capture.originalCamera.yaw, pitch: capture.originalCamera.pitch });
        viewer.zoom(capture.originalCamera.zoom);
      }
      render();
      note("\u0623\u064F\u0644\u063A\u064A \u0625\u0639\u062F\u0627\u062F \u0627\u0644\u0639\u0631\u0636 \u062F\u0648\u0646 \u0623\u064A \u062A\u063A\u064A\u064A\u0631.");
      return;
    }
    if (modifier && event.key.toLowerCase() === "z" && !typing && !previewing) {
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
      return;
    }
    if (modifier && event.key.toLowerCase() === "d" && !typing && !previewing && model.listLinks(currentNodeId())[selectedIndex]) {
      event.preventDefault();
      duplicateSelectedHotspot();
      return;
    }
    if ((event.key === "Delete" || event.key === "Backspace") && !typing && !previewing && model.listLinks(currentNodeId())[selectedIndex]) {
      event.preventDefault();
      deleteSelectedHotspot();
      return;
    }
    if (draggedHotspot && event.key === "Escape") {
      event.preventDefault();
      const drag = draggedHotspot;
      draggedHotspot = null;
      if (viewer.container.hasPointerCapture(drag.pointerId)) {
        viewer.container.releasePointerCapture(drag.pointerId);
      }
      const selection = resolveSelectedHotspot(drag.nodeId, drag.hotspotId, drag.index);
      if (selection) model.setLinkPosition(drag.nodeId, selection.index, drag.originalPosition);
      drag.element.style.removeProperty("translate");
      drag.element.classList.remove("is-editor-dragging");
      refreshHotspotNode(drag.nodeId);
      render();
      note("\u0623\u064F\u0644\u063A\u064A \u0646\u0642\u0644 \u0646\u0642\u0637\u0629 \u0627\u0644\u0627\u0646\u062A\u0642\u0627\u0644 \u0648\u0623\u0639\u064A\u062F \u0645\u0648\u0636\u0639\u0647\u0627 \u0627\u0644\u0623\u0635\u0644\u064A.");
      return;
    }
    if (hotspotSceneDrag && event.key === "Escape") {
      event.preventDefault();
      cancelHotspotSceneDrag();
      note("\u0623\u064F\u0644\u063A\u064A \u0633\u062D\u0628 \u0627\u0644\u0645\u0634\u0647\u062F.");
      return;
    }
    if (colorPicking && event.key === "Escape") {
      setColorPicking(null);
      return;
    }
    if (previewing && event.key === "Escape") setPreviewMode(false);
  });
  function syncRenderedHotspots() {
    const links = model.listLinks(currentNodeId());
    const hotspots = viewer.container.querySelectorAll(
      ".psv-virtual-tour-link.bn8-hotspot"
    );
    hotspots.forEach((hotspot, index) => {
      const appearance = model.getHotspotAppearance(currentNodeId(), index);
      const ringHeight = Math.round(appearance.size * 16 / 34);
      for (const variant of HOTSPOT_VARIANTS) {
        hotspot.classList.toggle(`bn8-v-${variant.id}`, variant.id === appearance.style);
      }
      const compatible = ["pin", "filled", "ring"].includes(appearance.style);
      hotspot.dataset.hotspotIndex = String(index);
      hotspot.classList.toggle("bn8-oriented", compatible);
      hotspot.classList.toggle("bn8-ground", appearance.style === "ring" && appearance.ground);
      hotspot.classList.toggle("is-editor-selected", index === selectedIndex && !!links[index]);
      hotspot.style.setProperty("--bn8-hotspot-size", `${appearance.size}px`);
      hotspot.style.setProperty("--bn8-ring-width", `${appearance.size}px`);
      hotspot.style.setProperty("--bn8-ring-height", `${ringHeight}px`);
      hotspot.style.setProperty("--bn8-hotspot-angle", `${appearance.angle}deg`);
    });
  }
  function renderHotspotAppearance() {
    countRenderDomain("appearance");
    const nodeId = currentNodeId();
    const link = model.listLinks(nodeId)[selectedIndex];
    if (!link) return;
    const appearance = model.getHotspotAppearance(nodeId, selectedIndex);
    const styleLabel = HOTSPOT_VARIANTS.find(({ id }) => id === appearance.style)?.label || appearance.style;
    els.summaryAppearance.textContent = `${styleLabel} \xB7 ${appearance.size}px \xB7 ${appearance.angle}\xB0`;
    els.summaryAppearance.title = els.summaryAppearance.textContent;
    accordion.setSummary("appearance", els.summaryAppearance.textContent);
    els.size.value = String(appearance.size);
    els.sizeOut.value = `${appearance.size}px`;
    els.sizeMinus.disabled = appearance.size <= 20;
    els.sizePlus.disabled = appearance.size >= 90;
    els.ringGround.checked = appearance.ground;
    els.orientation.value = appearance.orientation;
    els.angle.value = String(appearance.angle);
    els.angleOut.value = `${appearance.angle}\xB0`;
    els.angleMinus.disabled = appearance.angle <= 0;
    els.anglePlus.disabled = appearance.angle >= HOTSPOT_ANGLE_MAX;
    els.sizeControls.hidden = !["filled", "ring"].includes(appearance.style);
    els.ringControls.hidden = appearance.style !== "ring";
    els.orientationControls.hidden = !["pin", "filled", "ring"].includes(appearance.style);
    syncRenderedHotspots();
  }
  function renderHotspotPosition() {
    countRenderDomain("position");
    const link = resolveSelectedHotspot()?.link;
    if (!link) return;
    const value = `\u0627\u0644\u0627\u0646\u062D\u0631\u0627\u0641 ${hotspotPositionDegrees(link.position?.yaw, true)}\xB0 \xB7 \u0627\u0644\u0645\u064A\u0644 ${hotspotPositionDegrees(link.position?.pitch)}\xB0`;
    els.summaryPosition.textContent = value;
    els.summaryPosition.title = value;
    syncRenderedHotspots();
  }
  function commitTargetedHotspotEdit({ connectivity = false } = {}) {
    setSaveStatus("unsaved", "\u062A\u063A\u064A\u064A\u0631\u0627\u062A \u063A\u064A\u0631 \u0645\u062D\u0641\u0648\u0638\u0629");
    scheduleHotspotPersistence();
    scheduleTechnicalOutput();
    scheduleDraftState();
    if (connectivity) scheduleTourAnalysis();
  }
  function resolveSelectedHotspot(nodeId = currentNodeId(), hotspotId = selectedHotspotId, fallbackIndex = selectedIndex) {
    if (!nodeId) return null;
    const links = model.listLinks(nodeId);
    const index = hotspotId ? links.findIndex((link2) => link2.data?.hotspotId === hotspotId) : normaliseHotspotIndex(fallbackIndex);
    if (index < 0 || index >= links.length) return null;
    const link = links[index];
    if (nodeId === currentNodeId()) {
      selectedIndex = index;
      selectedHotspotId = link.data?.hotspotId || null;
    }
    return { nodeId, index, link, hotspotId: link.data?.hotspotId || null };
  }
  function refreshHotspotNode(nodeId) {
    tour.updateNode({ id: nodeId, links: viewerSafeLinks(model, nodeId) });
  }
  function commitSelectedHotspotPosition(yaw, pitch, selection = resolveSelectedHotspot()) {
    if (!selection || ![yaw, pitch].every(Number.isFinite)) return false;
    const updated = model.setLinkPosition(
      selection.nodeId,
      selection.index,
      normaliseHotspotPosition(yaw, pitch)
    );
    if (!updated) return false;
    refreshHotspotNode(selection.nodeId);
    renderHotspotPosition();
    commitTargetedHotspotEdit();
    return true;
  }
  function applySelectedAppearance({ commit = true } = {}) {
    const nodeId = currentNodeId();
    if (!nodeId || !model.listLinks(nodeId)[selectedIndex]) return;
    model.setHotspotAppearance(nodeId, selectedIndex, {
      style: hotspotVariant,
      size: hotspotSize,
      ground: ringOnGround,
      orientation: hotspotOrientation,
      angle: hotspotAngle
    });
    renderHotspotAppearance();
    if (commit) commitTargetedHotspotEdit();
    else setSaveStatus("unsaved", "\u062A\u063A\u064A\u064A\u0631\u0627\u062A \u063A\u064A\u0631 \u0645\u062D\u0641\u0648\u0638\u0629");
  }
  const hotspotObserver = new MutationObserver(() => {
    syncRenderedHotspots();
  });
  hotspotObserver.observe(viewer.container, { childList: true, subtree: true });
  syncRenderedHotspots();
  viewer.container.addEventListener("pointerdown", (event) => {
    if (previewing || capturing || draggedHotspot || event.button !== 0) return;
    const hotspot = event.target.closest(".psv-virtual-tour-link.bn8-hotspot.is-editor-selected");
    if (!hotspot) return;
    const index = Number(hotspot.dataset.hotspotIndex);
    const nodeId = currentNodeId();
    const link = model.listLinks(nodeId)[index];
    if (!link) return;
    draggedHotspot = {
      pointerId: event.pointerId,
      nodeId,
      index,
      hotspotId: link.data?.hotspotId || null,
      element: hotspot,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
      originalPosition: cloneTourConfiguration(link.position)
    };
    viewer.container.setPointerCapture(event.pointerId);
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  viewer.container.addEventListener("pointermove", (event) => {
    const drag = draggedHotspot;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    drag.moved = true;
    const position = viewerPositionAt(event.clientX, event.clientY);
    if (position) {
      const selection = resolveSelectedHotspot(drag.nodeId, drag.hotspotId, drag.index);
      if (selection) model.setLinkPosition(
        drag.nodeId,
        selection.index,
        normaliseHotspotPosition(position.spherical.yaw, position.spherical.pitch)
      );
      drag.element.style.translate = `${dx}px ${dy}px`;
      drag.element.classList.add("is-editor-dragging");
      els.cursor.textContent = `\u0627\u0644\u0627\u0646\u062D\u0631\u0627\u0641 ${norm360(toDeg(position.spherical.yaw))}\xB0 \xB7 \u0627\u0644\u0645\u064A\u0644 ${toDeg(position.spherical.pitch)}\xB0`;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  const finishHotspotDrag = (event) => {
    const drag = draggedHotspot;
    if (!drag || drag.pointerId !== event.pointerId) return;
    draggedHotspot = null;
    if (viewer.container.hasPointerCapture(event.pointerId)) viewer.container.releasePointerCapture(event.pointerId);
    drag.element.style.removeProperty("translate");
    drag.element.classList.remove("is-editor-dragging");
    if (drag.moved) {
      suppressViewerClickUntil = performance.now() + 500;
      const selection = resolveSelectedHotspot(drag.nodeId, drag.hotspotId, drag.index);
      const position = selection?.link?.position;
      if (selection && position && commitSelectedHotspotPosition(position.yaw, position.pitch, selection)) {
        note("\u062A\u0645 \u0646\u0642\u0644 \u0646\u0642\u0637\u0629 \u0627\u0644\u0627\u0646\u062A\u0642\u0627\u0644 \u0648\u062D\u0641\u0638 \u0645\u0648\u0636\u0639\u0647\u0627.");
      }
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  };
  viewer.container.addEventListener("pointerup", finishHotspotDrag, true);
  viewer.container.addEventListener("pointercancel", (event) => {
    const drag = draggedHotspot;
    if (!drag || drag.pointerId !== event.pointerId) return;
    draggedHotspot = null;
    const selection = resolveSelectedHotspot(drag.nodeId, drag.hotspotId, drag.index);
    if (selection) model.setLinkPosition(drag.nodeId, selection.index, drag.originalPosition);
    drag.element.style.removeProperty("translate");
    drag.element.classList.remove("is-editor-dragging");
    refreshHotspotNode(drag.nodeId);
    renderHotspotPosition();
  }, true);
  viewer.container.addEventListener(
    "click",
    (event) => {
      if (performance.now() < suppressViewerClickUntil) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      if (colorPicking) return;
      if (event.target.closest(".psv-navbar")) return;
      const hotspot = event.target.closest(".psv-virtual-tour-link.bn8-hotspot");
      deletePending = null;
      if (hotspot) {
        selectHotspot(Number(hotspot.dataset.hotspotIndex));
        editorTabs.activate("edit");
        render();
        if (!previewing) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
        return;
      }
    },
    true
  );
  els.variants.addEventListener("click", (event) => {
    const button = event.target.closest("[data-variant]");
    if (!button) return;
    hotspotVariant = button.dataset.variant;
    for (const swatch of els.variants.querySelectorAll("[data-variant]")) {
      const active = swatch.dataset.variant === hotspotVariant;
      swatch.classList.toggle("is-active", active);
      swatch.setAttribute("aria-pressed", String(active));
    }
    els.sizeControls.hidden = !["filled", "ring"].includes(hotspotVariant);
    els.ringControls.hidden = hotspotVariant !== "ring";
    els.orientationControls.hidden = !["pin", "filled", "ring"].includes(hotspotVariant);
    applySelectedAppearance();
  });
  els.size.addEventListener("input", () => {
    hotspotSize = Number(els.size.value);
    applySelectedAppearance({ commit: false });
  });
  els.size.addEventListener("change", () => commitTargetedHotspotEdit());
  els.sizeMinus.addEventListener("click", () => {
    hotspotSize = Math.max(20, hotspotSize - 1);
    applySelectedAppearance();
  });
  els.sizePlus.addEventListener("click", () => {
    hotspotSize = Math.min(90, hotspotSize + 1);
    applySelectedAppearance();
  });
  function runBulkAppearance(kind) {
    if (bulkAppearanceBusy || performance.now() < bulkAppearanceUntil) return;
    const nodeId = currentNodeId();
    const selectedLink = model.listLinks(nodeId)[selectedIndex];
    if (!selectedLink || !model.listEditableNavigationHotspots().some(({ link }) => link === selectedLink)) return;
    const count = model.listEditableNavigationHotspots().length;
    const value = kind === "size" ? hotspotSize : clampHotspotAngle(hotspotAngle);
    const unit = kind === "size" ? "px" : "\xB0";
    const propertyLabel = kind === "size" ? "\u0627\u0644\u062D\u062C\u0645" : "\u0627\u0644\u0632\u0627\u0648\u064A\u0629";
    if (!confirm(`\u0627\u0644\u0642\u064A\u0645\u0629 \u0627\u0644\u0645\u062E\u062A\u0627\u0631\u0629: ${value}${unit}
\u0639\u062F\u062F \u0627\u0644\u0646\u0642\u0627\u0637 \u0627\u0644\u0645\u062A\u0623\u062B\u0631\u0629: ${count}
\u0633\u064A\u062A\u0645 \u062A\u062D\u062F\u064A\u062B ${propertyLabel} \u0644\u062C\u0645\u064A\u0639 \u0646\u0642\u0627\u0637 \u0627\u0644\u0627\u0646\u062A\u0642\u0627\u0644 \u0641\u064A \u0643\u0644 \u0627\u0644\u0645\u0634\u0627\u0647\u062F.`)) return;
    bulkAppearanceBusy = true;
    bulkAppearanceUntil = performance.now() + 1e3;
    const before = JSON.stringify(model.toConfiguration());
    forcedHistoryKey = `bulk-hotspot-${kind}`;
    const affected = kind === "size" ? model.applyHotspotSizeToAll(value) : model.applyHotspotAngleToAll(value);
    if (JSON.stringify(model.toConfiguration()) === before) forcedHistoryKey = null;
    persistHotspots(model.nodes);
    for (const node of model.nodes) tour.updateNode({ id: node.id, links: viewerSafeLinks(model, node.id) });
    render();
    bulkAppearanceBusy = false;
    render();
    note(kind === "size" ? `\u0637\u064F\u0628\u0651\u0642 \u0627\u0644\u062D\u062C\u0645 \u0639\u0644\u0649 ${affected} \u0646\u0642\u0637\u0629` : `\u0637\u064F\u0628\u0651\u0642\u062A \u0627\u0644\u0632\u0627\u0648\u064A\u0629 \u0639\u0644\u0649 ${affected} \u0646\u0642\u0637\u0629`);
  }
  els.applySizeAll.addEventListener("click", () => runBulkAppearance("size"));
  els.applyAngleAll.addEventListener("click", () => runBulkAppearance("angle"));
  els.ringGround.addEventListener("change", () => {
    ringOnGround = els.ringGround.checked;
    applySelectedAppearance();
  });
  els.orientation.addEventListener("change", () => {
    hotspotOrientation = els.orientation.value;
    hotspotAngle = hotspotOrientation === "vertical" ? 0 : hotspotOrientation === "horizontal" ? HOTSPOT_ANGLE_MAX : 45;
    els.angle.value = String(hotspotAngle);
    els.angleOut.value = `${hotspotAngle}\xB0`;
    applySelectedAppearance();
  });
  els.angle.addEventListener("input", () => {
    hotspotAngle = clampHotspotAngle(els.angle.value);
    hotspotOrientation = hotspotAngle === 0 ? "vertical" : hotspotAngle === HOTSPOT_ANGLE_MAX ? "horizontal" : "angled";
    els.orientation.value = hotspotOrientation;
    els.angleOut.value = `${hotspotAngle}\xB0`;
    applySelectedAppearance({ commit: false });
  });
  els.angle.addEventListener("change", () => commitTargetedHotspotEdit());
  function stepHotspotAngle(delta) {
    hotspotAngle = clampHotspotAngle(hotspotAngle + delta);
    hotspotOrientation = hotspotAngle === 0 ? "vertical" : hotspotAngle === HOTSPOT_ANGLE_MAX ? "horizontal" : "angled";
    els.orientation.value = hotspotOrientation;
    els.angle.value = String(hotspotAngle);
    els.angleOut.value = `${hotspotAngle}\xB0`;
    applySelectedAppearance();
  }
  els.angleMinus.addEventListener("click", () => stepHotspotAngle(-1));
  els.anglePlus.addEventListener("click", () => stepHotspotAngle(1));
  function applyInitialView(nodeId) {
    const view = model.getInitialView(nodeId);
    if (!view) return false;
    viewer.rotate({ yaw: view.yaw, pitch: view.pitch });
    viewer.zoom(view.zoom);
    return true;
  }
  els.initialSet.addEventListener("click", () => {
    const nodeId = currentNodeId();
    if (!nodeId || thumbnailCapture) return;
    editorTabs.activate("scenes");
    const position = viewer.getPosition();
    sceneViewCapture = {
      nodeId,
      originalCamera: { yaw: position.yaw, pitch: position.pitch, zoom: viewer.getZoomLevel() }
    };
    endSceneViewSectionWorkflow?.();
    endSceneViewSectionWorkflow = accordion.beginRequiredOpen("scene-view");
    render();
    note("\u0627\u0636\u0628\u0637 \u0627\u062A\u062C\u0627\u0647 \u0627\u0644\u0645\u0634\u0647\u062F \u062B\u0645 \u0627\u0636\u063A\u0637 \u062D\u0641\u0638 \u0623\u0648 \u0625\u0644\u063A\u0627\u0621.");
  });
  $("initial-save").addEventListener("click", () => {
    if (!sceneViewCapture || sceneViewCapture.nodeId !== currentNodeId()) return;
    const nodeId = sceneViewCapture.nodeId;
    const position = viewer.getPosition();
    const zoom = viewer.getZoomLevel();
    if (![position.yaw, position.pitch, zoom].every(Number.isFinite) || Math.abs(position.pitch) > Math.PI / 2 || zoom < 0 || zoom > 100) {
      note("\u062A\u0639\u0630\u0651\u0631 \u062D\u0641\u0638 sceneView \u063A\u064A\u0631 \u0635\u0627\u0644\u062D.");
      return;
    }
    model.setInitialView(nodeId, {
      yaw: position.yaw,
      pitch: position.pitch,
      zoom: +zoom.toFixed(2)
    });
    sceneViewCapture = null;
    endSceneViewSectionWorkflow?.();
    endSceneViewSectionWorkflow = null;
    persistInitialViews(model.nodes);
    render();
    note("\u062D\u064F\u0641\u0638 sceneView \u062F\u0648\u0646 \u062A\u063A\u064A\u064A\u0631 \u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0635\u063A\u0631\u0629.");
  });
  $("initial-cancel").addEventListener("click", () => {
    if (!sceneViewCapture) return;
    const capture = sceneViewCapture;
    sceneViewCapture = null;
    endSceneViewSectionWorkflow?.();
    endSceneViewSectionWorkflow = null;
    if (currentNodeId() === capture.nodeId) {
      viewer.rotate({ yaw: capture.originalCamera.yaw, pitch: capture.originalCamera.pitch });
      viewer.zoom(capture.originalCamera.zoom);
    }
    render();
    note("\u0623\u064F\u0644\u063A\u064A \u0625\u0639\u062F\u0627\u062F \u0627\u0644\u0639\u0631\u0636 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A \u062F\u0648\u0646 \u0623\u064A \u062A\u063A\u064A\u064A\u0631.");
  });
  els.initialPreview.addEventListener("click", () => {
    const nodeId = currentNodeId();
    if (nodeId) applyInitialView(nodeId);
  });
  els.initialReset.addEventListener("click", () => {
    const nodeId = currentNodeId();
    if (!nodeId) return;
    model.clearInitialView(nodeId);
    persistInitialViews(model.nodes);
    render();
    note("\u0623\u064F\u0632\u064A\u0644 \u0627\u0644\u0639\u0631\u0636 \u0627\u0644\u0627\u0628\u062A\u062F\u0627\u0626\u064A \u0644\u0647\u0630\u0627 \u0627\u0644\u0645\u0634\u0647\u062F.");
  });
  function updateThumbnailPreview({ resizeOnly = false } = {}) {
    if (!thumbnailCapture || thumbnailPreviewFrame) return;
    thumbnailPreviewFrame = setTimeout(async () => {
      thumbnailPreviewFrame = null;
      const capture = thumbnailCapture;
      const scene = capture && model.getNode(capture.nodeId);
      if (!scene || capture !== thumbnailCapture) return;
      const canvas = els.thumbnailPreview;
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(2, Math.round(rect.width * dpr));
      const height = Math.max(1, Math.round(rect.height * dpr));
      if (resizeOnly && canvas.width === width && canvas.height === height && canvas.dataset.pixelRatio === String(dpr)) return;
      const renderToken = ++thumbnailPreviewRenderToken;
      const position = viewer.getPosition();
      try {
        const rendered = document.createElement("canvas");
        await renderThumbnailProjection(scene, {
          yaw: position.yaw,
          pitch: position.pitch,
          zoom: viewer.getZoomLevel()
        }, rendered, width, height);
        if (capture !== thumbnailCapture || renderToken !== thumbnailPreviewRenderToken) return;
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        context.drawImage(rendered, 0, 0);
        canvas.dataset.pixelRatio = String(dpr);
        canvas.dataset.renderSize = `${width}\xD7${height}`;
      } catch (error) {
        els.thumbnailStatus.textContent = `\u062A\u0639\u0630\u0651\u0631\u062A \u0645\u0639\u0627\u064A\u0646\u0629 \u0627\u0644\u0635\u0648\u0631\u0629: ${error.message}`;
      }
    }, 120);
  }
  function startThumbnailPreviewLifecycle() {
    thumbnailPreviewObserver?.disconnect();
    thumbnailPreviewObserver = new ResizeObserver(() => updateThumbnailPreview({ resizeOnly: true }));
    thumbnailPreviewObserver.observe(els.thumbnailPreview);
    window.addEventListener("resize", updateThumbnailPreviewAfterResize);
  }
  const updateThumbnailPreviewAfterResize = () => updateThumbnailPreview({ resizeOnly: true });
  function stopThumbnailPreviewLifecycle() {
    thumbnailPreviewObserver?.disconnect();
    thumbnailPreviewObserver = null;
    window.removeEventListener("resize", updateThumbnailPreviewAfterResize);
    clearTimeout(thumbnailPreviewFrame);
    thumbnailPreviewFrame = null;
    thumbnailPreviewRenderToken += 1;
  }
  const panoramaImageCache = /* @__PURE__ */ new Map();
  const panoramaPixelCache = /* @__PURE__ */ new Map();
  async function panoramaImage(url) {
    if (!panoramaImageCache.has(url)) {
      panoramaImageCache.set(url, new Promise((resolve, reject) => {
        const image = new Image();
        image.crossOrigin = "anonymous";
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error("\u062A\u0639\u0630\u0651\u0631 \u062A\u062D\u0645\u064A\u0644 \u0627\u0644\u0628\u0627\u0646\u0648\u0631\u0627\u0645\u0627 \u0627\u0644\u0623\u0635\u0644\u064A\u0629."));
        image.src = url;
      }));
    }
    return panoramaImageCache.get(url);
  }
  async function renderThumbnailProjection(scene, view, output, outputWidth, outputHeight) {
    if (!panoramaPixelCache.has(scene.panorama)) {
      panoramaPixelCache.set(scene.panorama, (async () => {
        const image = await panoramaImage(scene.panorama);
        const canvas = document.createElement("canvas");
        canvas.width = Math.min(4096, image.naturalWidth);
        canvas.height = Math.round(canvas.width / (image.naturalWidth / image.naturalHeight));
        const context = canvas.getContext("2d", { willReadFrequently: true });
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        return { width: canvas.width, height: canvas.height, pixels: context.getImageData(0, 0, canvas.width, canvas.height).data };
      })());
    }
    const source = await panoramaPixelCache.get(scene.panorama);
    output.width = outputWidth;
    output.height = outputHeight;
    const outputContext = output.getContext("2d");
    outputContext.imageSmoothingEnabled = true;
    outputContext.imageSmoothingQuality = "high";
    const frame = outputContext.createImageData(outputWidth, outputHeight);
    const horizontalFov = (110 - Math.min(100, Math.max(0, view.zoom)) * 0.9) * Math.PI / 180;
    const tanH = Math.tan(horizontalFov / 2);
    const tanV = tanH * outputHeight / outputWidth;
    const cosYaw = Math.cos(view.yaw), sinYaw = Math.sin(view.yaw);
    const cosPitch = Math.cos(view.pitch), sinPitch = Math.sin(view.pitch);
    for (let y = 0; y < outputHeight; y += 1) {
      for (let x = 0; x < outputWidth; x += 1) {
        let rx = (2 * (x + 0.5) / outputWidth - 1) * tanH;
        let ry = (1 - 2 * (y + 0.5) / outputHeight) * tanV;
        let rz = 1;
        const length = Math.hypot(rx, ry, rz);
        rx /= length;
        ry /= length;
        rz /= length;
        const pitchedY = ry * cosPitch + rz * sinPitch;
        const pitchedZ = rz * cosPitch - ry * sinPitch;
        const worldX = rx * cosYaw + pitchedZ * sinYaw;
        const worldZ = pitchedZ * cosYaw - rx * sinYaw;
        const sampleYaw = Math.atan2(worldX, worldZ);
        const samplePitch = Math.asin(Math.min(1, Math.max(-1, pitchedY)));
        const sourceX = (sampleYaw / (2 * Math.PI) + 0.5 + 1) % 1 * source.width;
        const sourceY = Math.min(source.height - 1, Math.max(0, (0.5 - samplePitch / Math.PI) * source.height));
        const sourceIndex = (Math.floor(sourceY) * source.width + Math.floor(sourceX)) * 4;
        const targetIndex = (y * outputWidth + x) * 4;
        frame.data[targetIndex] = source.pixels[sourceIndex];
        frame.data[targetIndex + 1] = source.pixels[sourceIndex + 1];
        frame.data[targetIndex + 2] = source.pixels[sourceIndex + 2];
        frame.data[targetIndex + 3] = 255;
      }
    }
    outputContext.putImageData(frame, 0, 0);
    return output;
  }
  async function generateThumbnailJpeg(scene, view) {
    const output = document.createElement("canvas");
    await renderThumbnailProjection(scene, view, output, 320, 160);
    return output.toDataURL("image/jpeg", 0.86);
  }
  async function generateThumbnailFile(scene, view) {
    const jpeg = await generateThumbnailJpeg(scene, view);
    const response = await fetch("/__beit-nhar-8/images/thumbnail", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sceneId: scene.id, panorama: scene.panorama, thumbnailView: view, jpeg })
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.ok) throw new Error(result?.error || `HTTP ${response.status}`);
    if (!managedThumbnailUrls.includes(result.thumbnail)) managedThumbnailUrls.push(result.thumbnail);
    return result.thumbnail;
  }
  async function syncRestoredThumbnails(previousConfiguration, restoredConfiguration) {
    const previousById = new Map((previousConfiguration?.scenes || []).map((scene) => [scene.id, scene]));
    for (const scene of restoredConfiguration?.scenes || []) {
      const previous = previousById.get(scene.id);
      const viewChanged = JSON.stringify(previous?.thumbnailView) !== JSON.stringify(scene.thumbnailView);
      const fileChanged = previous?.thumbnail !== scene.thumbnail;
      if (!viewChanged && !fileChanged) continue;
      if (scene.thumbnailView && localPublishingAvailable) {
        try {
          els.thumbnailStatus.textContent = `\u062C\u0627\u0631\u064D \u0627\u0633\u062A\u0639\u0627\u062F\u0629 \u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0635\u063A\u0631\u0629 \u0644\u0644\u0645\u0634\u0647\u062F ${scene.name}\u2026`;
          await generateThumbnailFile(scene, scene.thumbnailView);
          els.thumbnailStatus.textContent = "\u062A\u0645\u062A \u0627\u0633\u062A\u0639\u0627\u062F\u0629 \u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0635\u063A\u0631\u0629 \u0645\u0639 \u0633\u062C\u0644 \u0627\u0644\u062A\u0631\u0627\u062C\u0639.";
        } catch (error) {
          els.thumbnailStatus.textContent = `\u062A\u0639\u0630\u0651\u0631\u062A \u0627\u0633\u062A\u0639\u0627\u062F\u0629 \u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0635\u063A\u0631\u0629: ${error.message}`;
          note("\u0627\u0633\u062A\u064F\u0639\u064A\u062F\u062A \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A\u060C \u0644\u0643\u0646 \u062A\u0639\u0630\u0651\u0631 \u0625\u0639\u0627\u062F\u0629 \u062A\u0648\u0644\u064A\u062F \u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0635\u063A\u0631\u0629.");
        }
      }
      refreshSceneThumbnail(scene.id);
    }
  }
  function refreshSceneThumbnail(sceneId) {
    thumbnailRevisions.set(sceneId, (thumbnailRevisions.get(sceneId) || 0) + 1);
    sceneFilmstrip.update({ immediate: true, refreshThumbnailId: sceneId });
  }
  els.thumbnailSet.addEventListener("click", () => {
    const nodeId = currentNodeId();
    if (!nodeId || sceneViewCapture || !localPublishingAvailable) return;
    editorTabs.activate("scenes");
    const position = viewer.getPosition();
    thumbnailCapture = {
      nodeId,
      originalCamera: { yaw: position.yaw, pitch: position.pitch, zoom: viewer.getZoomLevel() }
    };
    endThumbnailSectionWorkflow?.();
    endThumbnailSectionWorkflow = accordion.beginRequiredOpen("thumbnail");
    els.thumbnailStatus.textContent = "\u062F\u0648\u0651\u0631 \u0627\u0644\u0645\u0634\u0647\u062F \u0648\u0627\u0636\u0628\u0637 \u0627\u0644\u062A\u0642\u0631\u064A\u0628 \u062B\u0645 \u0627\u062D\u0641\u0638.";
    render();
    startThumbnailPreviewLifecycle();
    updateThumbnailPreview();
  });
  $("thumbnail-save").addEventListener("click", async () => {
    if (!thumbnailCapture || thumbnailCapture.nodeId !== currentNodeId()) return;
    const scene = model.getNode(thumbnailCapture.nodeId);
    const position = viewer.getPosition();
    const view = { yaw: position.yaw, pitch: position.pitch, zoom: +viewer.getZoomLevel().toFixed(2) };
    if (![view.yaw, view.pitch, view.zoom].every(Number.isFinite) || Math.abs(view.pitch) > Math.PI / 2 || view.zoom < 0 || view.zoom > 100) {
      els.thumbnailStatus.textContent = "\u0642\u064A\u0645 thumbnailView \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629.";
      return;
    }
    els.thumbnailStatus.textContent = "\u062C\u0627\u0631\u064D \u062A\u0648\u0644\u064A\u062F \u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0635\u063A\u0631\u0629 \u0645\u0646 \u0627\u0644\u0628\u0627\u0646\u0648\u0631\u0627\u0645\u0627 \u0627\u0644\u0623\u0635\u0644\u064A\u0629\u2026";
    $("thumbnail-save").disabled = true;
    try {
      const thumbnail = await generateThumbnailFile(scene, view);
      scene.thumbnailView = view;
      scene.thumbnail = thumbnail;
      stopThumbnailPreviewLifecycle();
      thumbnailCapture = null;
      endThumbnailSectionWorkflow?.();
      endThumbnailSectionWorkflow = null;
      refreshSceneThumbnail(scene.id);
      render();
      note("\u062A\u0645 \u062A\u062D\u062F\u064A\u062B \u0635\u0648\u0631\u0629 \u0647\u0630\u0627 \u0627\u0644\u0645\u0634\u0647\u062F \u0641\u0642\u0637 \u062F\u0648\u0646 \u062A\u063A\u064A\u064A\u0631 sceneView \u0623\u0648 targetView.");
    } catch (error) {
      els.thumbnailStatus.textContent = `\u0641\u0634\u0644 \u0627\u0644\u062A\u0648\u0644\u064A\u062F\u061B \u0628\u0642\u064A\u062A \u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0633\u0627\u0628\u0642\u0629: ${error.message}`;
    } finally {
      $("thumbnail-save").disabled = false;
    }
  });
  $("thumbnail-cancel").addEventListener("click", () => {
    if (!thumbnailCapture) return;
    const capture = thumbnailCapture;
    stopThumbnailPreviewLifecycle();
    thumbnailCapture = null;
    endThumbnailSectionWorkflow?.();
    endThumbnailSectionWorkflow = null;
    if (currentNodeId() === capture.nodeId) {
      viewer.rotate({ yaw: capture.originalCamera.yaw, pitch: capture.originalCamera.pitch });
      viewer.zoom(capture.originalCamera.zoom);
    }
    render();
    note("\u0623\u064F\u0644\u063A\u064A \u0625\u0639\u062F\u0627\u062F \u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0635\u063A\u0631\u0629 \u062F\u0648\u0646 \u0623\u064A \u062A\u063A\u064A\u064A\u0631.");
  });
  function saveFilmstripSettings(message) {
    persistFilmstripSettings(model.nodes, { filmstrip: model.getFilmstripSettings() });
    sceneFilmstrip.update({ immediate: true });
    scheduleTechnicalOutput();
    render();
    if (message) note(message);
  }
  els.filmstripEnabled.addEventListener("change", () => {
    model.setFilmstripSettings({ enabled: els.filmstripEnabled.checked });
    saveFilmstripSettings(
      els.filmstripEnabled.checked ? "\u0641\u064F\u0639\u0651\u0644 \u0634\u0631\u064A\u0637 \u0627\u0644\u0645\u0634\u0627\u0647\u062F." : "\u0639\u064F\u0637\u0651\u0644 \u0634\u0631\u064A\u0637 \u0627\u0644\u0645\u0634\u0627\u0647\u062F."
    );
  });
  function saveNumbering(patch, message) {
    model.setSceneNumbering(patch);
    sceneFilmstrip.update({ immediate: true });
    render();
    note(message);
  }
  els.numberingEnabled.addEventListener("change", () => saveNumbering({ enabled: els.numberingEnabled.checked }, "\u062D\u064F\u062F\u0651\u062B \u062A\u0631\u0642\u064A\u0645 \u0627\u0644\u0645\u0634\u0627\u0647\u062F."));
  els.numberingPrefix.addEventListener("change", () => saveNumbering({ prefixMode: els.numberingPrefix.value }, "\u062D\u064F\u062F\u0651\u062B \u0646\u0645\u0637 \u0627\u0644\u062A\u0631\u0642\u064A\u0645."));
  els.numberingLanguage.addEventListener("change", () => saveNumbering({ language: els.numberingLanguage.value }, "\u062D\u064F\u062F\u0651\u062B\u062A \u0644\u063A\u0629 \u0627\u0644\u062A\u0631\u0642\u064A\u0645."));
  async function refreshTileStates() {
    if (!localPublishingAvailable) return;
    try {
      const response = await fetch("/__beit-nhar-8/tiles/status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scenes: model.nodes.map(({ id, panorama }) => ({ id, panorama })) }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      result.tiles.forEach((state) => tileStates.set(state.sceneId, state));
    } catch (error) {
      note(`\u0641\u0634\u0644 \u0641\u062D\u0635 \u0627\u0644\u0628\u0644\u0627\u0637\u0627\u062A: ${error.message}`);
    }
    renderTileSummary();
  }
  async function generateOne(scene) {
    const endTilesWorkflow = accordion.beginRequiredOpen("tiles");
    processingTiles.add(scene.id);
    renderTileSummary();
    try {
      const response = await fetch("/__beit-nhar-8/tiles/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sceneId: scene.id, panorama: scene.panorama }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      scene.tiles = { required: false, version: result.manifest.generationVersion, manifest: `/images/beit-nhar-8/tiles/${scene.id}/manifest.json`, sourceHash: result.manifest.sourceSha256 };
      tileStates.set(scene.id, { status: "ready", sceneId: scene.id, manifest: result.manifest });
      scheduleDraftState();
      scheduleTourAnalysis();
      note("Tiles \u062C\u0627\u0647\u0632\u0629");
    } catch (error) {
      tileStates.set(scene.id, { status: "failed", sceneId: scene.id, error: error.message });
      note(`\u0641\u0634\u0644\u062A \u0645\u0639\u0627\u0644\u062C\u0629 Tiles: ${error.message}`);
    } finally {
      processingTiles.delete(scene.id);
      endTilesWorkflow();
      renderTileSummary();
    }
  }
  els.tileGenerate.addEventListener("click", () => {
    const state = tileStates.get(currentNodeId());
    if (["original-invalid", "original-missing"].includes(state?.status)) refreshTileStates();
    else generateOne(model.getNode(currentNodeId()));
  });
  els.tileRefresh.addEventListener("click", refreshTileStates);
  els.tileDelete.addEventListener("click", async () => {
    const scene = model.getNode(currentNodeId());
    if (!scene || !confirm(`\u0647\u0644 \u062A\u0631\u064A\u062F \u062D\u0630\u0641 Tiles \u0627\u0644\u0645\u0646\u0634\u0623\u0629 \u0644\u0644\u0645\u0634\u0647\u062F \xAB${scene.name}\xBB\u061F \u0633\u062A\u0628\u0642\u0649 \u0635\u0648\u0631\u0629 \u0627\u0644\u0628\u0627\u0646\u0648\u0631\u0627\u0645\u0627 \u0627\u0644\u0623\u0635\u0644\u064A\u0629 \u0645\u062D\u0641\u0648\u0638\u0629.`)) return;
    const response = await fetch("/__beit-nhar-8/tiles/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sceneId: scene.id }) });
    const result = await response.json();
    if (!response.ok) return note(`\u0641\u0634\u0644 \u0627\u0644\u062D\u0630\u0641: ${result.error}`);
    delete scene.tiles;
    tileStates.set(scene.id, { status: "missing", sceneId: scene.id });
    renderTileSummary();
    scheduleDraftState();
    scheduleTourAnalysis();
    note("\u062D\u064F\u0630\u0641\u062A \u0627\u0644\u0628\u0644\u0627\u0637\u0627\u062A \u0648\u0628\u0642\u064A\u062A \u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0623\u0635\u0644\u064A\u0629.");
  });
  els.tileGenerateAll.addEventListener("click", async () => {
    if (bulkTiles) return;
    const endTilesWorkflow = accordion.beginRequiredOpen("tiles");
    bulkTiles = true;
    renderTileSummary();
    try {
      const response = await fetch("/__beit-nhar-8/tiles/generate-all", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scenes: model.nodes.map(({ id, panorama }) => ({ id, panorama })) }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      for (const item of result.results) {
        const scene = model.getNode(item.sceneId);
        if (item.ok && item.manifest) {
          scene.tiles = { required: false, version: item.manifest.generationVersion, manifest: `/images/beit-nhar-8/tiles/${scene.id}/manifest.json`, sourceHash: item.manifest.sourceSha256 };
          tileStates.set(scene.id, { status: "ready", sceneId: scene.id, manifest: item.manifest });
        } else if (!item.ok) tileStates.set(item.sceneId, { status: "failed", sceneId: item.sceneId, error: item.error });
      }
      scheduleDraftState();
      scheduleTourAnalysis();
      note("\u0627\u0643\u062A\u0645\u0644\u062A \u0645\u0639\u0627\u0644\u062C\u0629 \u0627\u0644\u0628\u0644\u0627\u0637\u0627\u062A \u0644\u0643\u0644 \u0627\u0644\u0645\u0634\u0627\u0647\u062F \u0627\u0644\u0645\u0624\u0647\u0644\u0629.");
    } catch (error) {
      note(`\u0641\u0634\u0644\u062A \u0627\u0644\u0645\u0639\u0627\u0644\u062C\u0629 \u0627\u0644\u062C\u0645\u0627\u0639\u064A\u0629: ${error.message}`);
    } finally {
      bulkTiles = false;
      endTilesWorkflow();
      renderTileSummary();
    }
  });
  queueMicrotask(refreshTileStates);
  let filmstripDrag = null;
  function clearFilmstripDrag() {
    els.filmstripOrder.classList.remove("is-dragging");
    for (const item of els.filmstripOrder.querySelectorAll(".ae-filmstrip-order-item")) {
      item.classList.remove("is-dragging", "is-drop-before", "is-drop-after");
    }
    filmstripDrag = null;
  }
  els.filmstripOrder.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const item = event.target.closest("[data-filmstrip-scene]");
    if (!item) return;
    filmstripDrag = {
      id: event.pointerId,
      item,
      sceneId: item.dataset.filmstripScene,
      startX: event.clientX,
      startY: event.clientY,
      active: false,
      targetId: null,
      before: true
    };
    item.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  els.filmstripOrder.addEventListener("pointermove", (event) => {
    const drag = filmstripDrag;
    if (!drag || drag.id !== event.pointerId) return;
    if (!drag.active && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 6) {
      return;
    }
    drag.active = true;
    els.filmstripOrder.classList.add("is-dragging");
    drag.item.classList.add("is-dragging");
    for (const item of els.filmstripOrder.querySelectorAll(".is-drop-before, .is-drop-after")) {
      item.classList.remove("is-drop-before", "is-drop-after");
    }
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest?.("[data-filmstrip-scene]");
    if (!target || target === drag.item || !els.filmstripOrder.contains(target)) {
      drag.targetId = null;
      return;
    }
    const rect = target.getBoundingClientRect();
    drag.targetId = target.dataset.filmstripScene;
    drag.before = event.clientY < rect.top + rect.height / 2;
    target.classList.add(drag.before ? "is-drop-before" : "is-drop-after");
    event.preventDefault();
  });
  function finishFilmstripDrag(event, cancelled = false) {
    const drag = filmstripDrag;
    if (!drag || drag.id !== event.pointerId) return;
    const { active, sceneId, targetId, before } = drag;
    if (drag.item.hasPointerCapture(event.pointerId)) {
      drag.item.releasePointerCapture(event.pointerId);
    }
    clearFilmstripDrag();
    if (cancelled || !active || !targetId) return;
    const order = model.getFilmstripSettings().order.filter((id) => id !== sceneId);
    let targetIndex = order.indexOf(targetId);
    if (targetIndex < 0) return;
    if (!before) targetIndex += 1;
    order.splice(targetIndex, 0, sceneId);
    model.setFilmstripOrder(order);
    saveFilmstripSettings("\u062A\u0645 \u062A\u062D\u062F\u064A\u062B \u062A\u0631\u062A\u064A\u0628 \u0634\u0631\u064A\u0637 \u0627\u0644\u0645\u0634\u0627\u0647\u062F.");
  }
  els.filmstripOrder.addEventListener("pointerup", (event) => finishFilmstripDrag(event));
  els.filmstripOrder.addEventListener("pointercancel", (event) => finishFilmstripDrag(event, true));
  let managedImages = [];
  let managedThumbnailUrls = [];
  const selectedImages = /* @__PURE__ */ new Set();
  let imageLibraryListView = false;
  let pendingImageApproval = null;
  function setImageStatus(message, state = "") {
    els.imageStatus.textContent = message;
    els.imageStatus.dataset.state = state;
  }
  function referencedImageUrls() {
    return new Set(model.nodes.flatMap((node) => [node.panorama, node.thumbnail]));
  }
  const formatFileSize = (bytes) => Number.isFinite(bytes) ? bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB` : "\u063A\u064A\u0631 \u0645\u062A\u0627\u062D";
  function imageLibraryRecords() {
    const byUrl = new Map(managedImages.map((image) => [image.url, image]));
    const usedUrls = new Set(model.nodes.map((scene) => scene.panorama));
    const records = managedImages.map((image) => {
      const scenes = model.nodes.filter((scene) => scene.panorama === image.url);
      const broken = !image.valid || !image.hasThumbnail || scenes.some((scene) => !managedThumbnailUrls.includes(scene.thumbnail) && image.thumbnail !== scene.thumbnail);
      return {
        key: image.url,
        image,
        scenes,
        name: image.name,
        statuses: [usedUrls.has(image.url) ? "used" : "unused", ...broken ? ["broken"] : []],
        search: `${image.name} ${image.url} ${scenes.map(({ name, id }) => `${name} ${id}`).join(" ")}`.toLocaleLowerCase("ar"),
        size: image.size || 0,
        modifiedAt: image.modifiedAt || "",
        broken
      };
    });
    for (const scene of model.nodes) {
      if (byUrl.has(scene.panorama)) continue;
      records.push({
        key: `missing:${scene.id}`,
        image: null,
        scenes: [scene],
        name: scene.name,
        statuses: ["used", "missing"],
        search: `${scene.name} ${scene.id} ${scene.panorama}`.toLocaleLowerCase("ar"),
        size: 0,
        modifiedAt: "",
        broken: true
      });
    }
    return records;
  }
  function updateImageSummary(records = imageLibraryRecords()) {
    const count = (status) => records.filter((record) => record.statuses.includes(status)).length;
    els.imageTotalCount.textContent = String(records.length);
    els.imageUsedCount.textContent = String(count("used"));
    els.imageUnusedCount.textContent = String(count("unused"));
    els.imageBrokenCount.textContent = String(count("broken"));
    els.imageMissingCount.textContent = String(count("missing"));
    els.imageSelectionSummary.textContent = selectedImages.size ? `\u062A\u0645 \u062A\u062D\u062F\u064A\u062F ${selectedImages.size} \u0635\u0648\u0631.` : "\u0644\u0627 \u062A\u0648\u062C\u062F \u0635\u0648\u0631 \u0645\u062D\u062F\u062F\u0629.";
    accordion.setSummary("images", `${records.length} \u0635\u0648\u0631 \xB7 ${count("broken") + count("missing")} \u0645\u0634\u0643\u0644\u0627\u062A`);
    updateBulkUnusedButton();
  }
  function addableUnusedCount() {
    return countAddableUnusedImages(managedImages, model.nodes.map((scene) => scene.panorama));
  }
  function updateBulkUnusedButton() {
    const count = addableUnusedCount();
    els.imageAddAllUnused.disabled = !localPublishingAvailable || bulkAddInProgress || count === 0;
    els.imageAddAllUnused.textContent = count > 0 ? `\u0625\u0636\u0627\u0641\u0629 \u0643\u0644 \u0627\u0644\u0635\u0648\u0631 \u063A\u064A\u0631 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645\u0629 \u0643\u0645\u0634\u0627\u0647\u062F (${count})` : "\u0625\u0636\u0627\u0641\u0629 \u0643\u0644 \u0627\u0644\u0635\u0648\u0631 \u063A\u064A\u0631 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645\u0629 \u0643\u0645\u0634\u0627\u0647\u062F";
    els.imageAddAllUnused.title = !localPublishingAvailable ? "\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0635\u0648\u0631 \u0645\u0639\u0637\u0651\u0644\u0629 \u0641\u064A \u0627\u0644\u0645\u0648\u0642\u0639 \u0627\u0644\u0645\u0646\u0634\u0648\u0631." : count === 0 ? "\u0644\u0627 \u062A\u0648\u062C\u062F \u0635\u0648\u0631 \u063A\u064A\u0631 \u0645\u0633\u062A\u062E\u062F\u0645\u0629." : "";
  }
  function renderImageManager() {
    const local = localPublishingAvailable;
    for (const control of [els.imageUpload, els.imageRefresh, els.imageAddScenes]) control.disabled = !local;
    els.imageUploadCompact.disabled = !local;
    els.imageRefreshCompact.disabled = !local;
    els.imageHelp.textContent = local ? "\u0627\u0644\u0645\u062C\u0644\u062F \u0627\u0644\u0645\u062D\u0644\u064A: public/images/beit-nhar-8/panoramas \u2014 \u0627\u0644\u0625\u0636\u0627\u0641\u0629 \u062A\u062D\u0641\u0638 \u0627\u0644\u0645\u0633\u0648\u062F\u0629 \u0641\u0642\u0637 \u062D\u062A\u0649 \u062A\u0636\u063A\u0637 \u0646\u0634\u0631 \u0627\u0644\u062A\u063A\u064A\u064A\u0631\u0627\u062A." : "\u0625\u062F\u0627\u0631\u0629 \u0645\u0644\u0641\u0627\u062A \u0627\u0644\u0635\u0648\u0631 \u0645\u0639\u0637\u0651\u0644\u0629 \u0641\u064A \u0627\u0644\u0645\u0648\u0642\u0639 \u0627\u0644\u0645\u0646\u0634\u0648\u0631. \u0627\u0641\u062A\u062D \u0627\u0644\u0645\u062D\u0631\u0631 \u0639\u0628\u0631 npm run dev \u0645\u062D\u0644\u064A\u064B\u0627.";
    const records = imageLibraryRecords();
    updateImageSummary(records);
    if (activeWorkspace !== "images") return;
    countRenderDomain("imageLibrary");
    const query = els.imageSearch.value.trim().toLocaleLowerCase("ar");
    const filter = els.imageFilter.value;
    const statusRank = { missing: 0, broken: 1, unused: 2, used: 3 };
    const visible = records.filter((record) => (!query || record.search.includes(query)) && (filter === "all" || record.statuses.includes(filter)));
    visible.sort((a, b) => {
      if (els.imageSort.value === "modified") return b.modifiedAt.localeCompare(a.modifiedAt);
      if (els.imageSort.value === "size") return b.size - a.size;
      if (els.imageSort.value === "status") return Math.min(...a.statuses.map((s) => statusRank[s])) - Math.min(...b.statuses.map((s) => statusRank[s]));
      return a.name.localeCompare(b.name, "ar");
    });
    const statusLabels = { used: "\u0645\u0633\u062A\u062E\u062F\u0645\u0629", unused: "\u063A\u064A\u0631 \u0645\u0633\u062A\u062E\u062F\u0645\u0629", broken: "\u062A\u0627\u0644\u0641\u0629", missing: "\u0645\u0641\u0642\u0648\u062F\u0629" };
    els.imageLibraryResults.classList.toggle("is-list", imageLibraryListView);
    els.imageViewToggle.textContent = imageLibraryListView ? "\u0639\u0631\u0636 \u0634\u0628\u0643\u0629" : "\u0639\u0631\u0636 \u0642\u0627\u0626\u0645\u0629";
    els.imageViewToggle.setAttribute("aria-pressed", String(imageLibraryListView));
    els.imageLibraryEmpty.hidden = visible.length > 0;
    els.imageLibraryResults.innerHTML = visible.map((record) => {
      const { image, scenes } = record;
      const primaryScene = scenes[0];
      const canDrag = !!primaryScene && !!image?.valid && !!image?.hasThumbnail;
      const thumbnail = primaryScene?.thumbnail || image?.thumbnail;
      const metadata = image ? `${image.width || "?"}\xD7${image.height || "?"} \xB7 ${formatFileSize(image.size)}${image.modifiedAt ? ` \xB7 ${new Date(image.modifiedAt).toLocaleDateString("ar")}` : ""}` : `\u0645\u0644\u0641 \u0627\u0644\u0635\u0648\u0631\u0629 \u0645\u0641\u0642\u0648\u062F \xB7 ${primaryScene?.panorama || ""}`;
      return `<article class="ae-library-item${record.broken ? " is-broken" : ""}" role="listitem" data-library-status="${record.statuses.join(" ")}">
        <div class="ae-library-preview">${thumbnail ? `<img src="${escapeHtml(thumbnail)}" alt="" loading="lazy" decoding="async"${canDrag ? ` data-hotspot-drag-scene="${escapeHtml(primaryScene.id)}" draggable="true"` : ' draggable="false"'}>` : '<span aria-hidden="true">\u0644\u0627 \u062A\u0648\u062C\u062F \u0645\u0639\u0627\u064A\u0646\u0629</span>'}</div>
        <div class="ae-library-content"><div class="ae-library-badges">${record.statuses.map((status) => `<span data-state="${status}">${statusLabels[status]}</span>`).join("")}</div>
        <b title="${escapeHtml(record.name)}">${escapeHtml(primaryScene?.name || record.name)}</b><small title="${escapeHtml(record.search)}">${escapeHtml(primaryScene ? `${primaryScene.id} \xB7 ${record.name}` : record.name)}</small><small>${escapeHtml(metadata)}</small>
        ${record.statuses.includes("unused") && image ? `<label class="ae-library-select"><input type="checkbox" data-image-select="${escapeHtml(image.url)}"${selectedImages.has(image.url) ? " checked" : ""}${image.valid && image.hasThumbnail ? "" : " disabled"}><span>\u062A\u062D\u062F\u064A\u062F \u0644\u0625\u0636\u0627\u0641\u062A\u0647\u0627 \u0643\u0645\u0634\u0647\u062F</span></label><input type="text" data-image-name="${escapeHtml(image.url)}" value="${escapeHtml(pathName(image.name))}" maxlength="120" aria-label="\u0627\u0633\u0645 \u0627\u0644\u0645\u0634\u0647\u062F \u0627\u0644\u062C\u062F\u064A\u062F">` : ""}
        <div class="ae-library-actions">${image?.valid ? `<button type="button" data-image-process="${escapeHtml(image.url)}">\u0625\u0639\u0627\u062F\u0629 \u0645\u0639\u0627\u0644\u062C\u0629 \u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0635\u063A\u0631\u0629</button>` : ""}${record.statuses.includes("unused") && image && publishAllowed ? `<button type="button" class="ae-button--danger" data-image-delete="${escapeHtml(image.url)}">\u062D\u0630\u0641 \u0627\u0644\u0645\u0644\u0641</button>` : ""}${primaryScene ? `<button type="button" class="ae-button--danger" data-image-remove-scene="${escapeHtml(primaryScene.id)}"${model.nodes.length <= 1 ? " disabled" : ""}>\u0625\u0632\u0627\u0644\u0629 \u0627\u0644\u0645\u0634\u0647\u062F</button>` : ""}</div></div>
      </article>`;
    }).join("");
  }
  const pathName = sceneNameFromFilename;
  async function imageApi(action, options = {}) {
    const response = await fetch(`/__beit-nhar-8/images/${action}`, options);
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.ok) throw new Error(result?.error || `HTTP ${response.status}`);
    return result;
  }
  async function refreshManagedImages(message = "\u062A\u0645 \u062A\u062D\u062F\u064A\u062B \u0642\u0627\u0626\u0645\u0629 \u0627\u0644\u0635\u0648\u0631.") {
    if (!localPublishingAvailable) return;
    setImageStatus("\u062C\u0627\u0631\u064D \u0641\u062D\u0635 \u0627\u0644\u0635\u0648\u0631\u2026", "working");
    try {
      const result = await imageApi("scan");
      managedImages = result.images;
      managedThumbnailUrls = Array.isArray(result.thumbnailUrls) ? result.thumbnailUrls : [];
      for (const url of [...selectedImages]) if (!managedImages.some((image) => image.url === url)) selectedImages.delete(url);
      renderImageManager();
      scheduleTourAnalysis();
      setImageStatus(message, "success");
    } catch (error) {
      setImageStatus(`\u062A\u0639\u0630\u0651\u0631 \u0641\u062D\u0635 \u0627\u0644\u0635\u0648\u0631: ${error.message}`, "error");
    }
  }
  const approvalDecisionLabel = (decision) => ({
    "already-approved": "\u0645\u0639\u062A\u0645\u062F\u0629 \u0645\u0633\u0628\u0642\u064B\u0627 \u2014 \u0644\u0627 \u062A\u063A\u064A\u064A\u0631",
    "duplicate-reuse": "\u0628\u0635\u0645\u0629 \u0645\u0637\u0627\u0628\u0642\u0629 \u2014 \u0625\u0639\u0627\u062F\u0629 \u0627\u0633\u062A\u062E\u062F\u0627\u0645 \u0627\u0644\u0646\u0633\u062E\u0629 \u0627\u0644\u0625\u0646\u062A\u0627\u062C\u064A\u0629",
    copy: "\u0646\u0633\u062E \u062C\u062F\u064A\u062F"
  })[decision] || decision;
  function renderImageApprovalPlan(plan) {
    els.imageApprovalPreview.innerHTML = `
      <div class="ae-approval-table-wrap">
        <table class="ae-approval-table">
          <thead><tr><th>\u0627\u0644\u0645\u0634\u0647\u062F</th><th>\u0627\u0644\u0645\u0635\u062F\u0631 \u0627\u0644\u062D\u0627\u0644\u064A</th><th>SHA-256</th><th>\u0627\u0644\u0623\u0628\u0639\u0627\u062F</th><th>\u0627\u0644\u062D\u062C\u0645</th><th>\u0627\u0633\u0645 \u0627\u0644\u0625\u0646\u062A\u0627\u062C</th><th>\u0645\u0633\u0627\u0631 \u0627\u0644\u0625\u0646\u062A\u0627\u062C</th><th>\u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0635\u063A\u0631\u0629</th><th>\u0627\u0644\u0642\u0631\u0627\u0631</th></tr></thead>
          <tbody>${plan.map((record) => `<tr>
            <td><b>${escapeHtml(record.sceneName)}</b><small>${escapeHtml(record.sceneId)}</small></td>
            <td><code>${escapeHtml(record.sourcePath)}</code></td>
            <td><code title="${escapeHtml(record.sourceSha256)}">${escapeHtml(record.sourceSha256)}</code></td>
            <td>${record.sourceWidth}\xD7${record.sourceHeight}</td>
            <td>${escapeHtml(formatFileSize(record.sourceBytes))}</td>
            <td><code>${escapeHtml(record.productionFilename)}</code></td>
            <td><code>${escapeHtml(record.productionPath)}</code></td>
            <td><code>${escapeHtml(record.thumbnailPath)}</code></td>
            <td>${escapeHtml(approvalDecisionLabel(record.decision))}</td>
          </tr>`).join("")}</tbody>
        </table>
      </div>`;
  }
  async function openImageApprovalPreview(opener) {
    pendingImageApproval = null;
    els.imageApprovalCheck.checked = false;
    els.imageApprovalApply.disabled = true;
    els.imageApprovalStatus.textContent = "\u062C\u0627\u0631\u064D \u0625\u0639\u062F\u0627\u062F \u0627\u0644\u0645\u0639\u0627\u064A\u0646\u0629 \u062F\u0648\u0646 \u062A\u063A\u064A\u064A\u0631 \u0623\u064A \u0645\u0644\u0641\u2026";
    els.imageApprovalPreview.innerHTML = "";
    openWorkspace("image-approval", opener);
    try {
      const result = await imageApi("approval/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: model.toConfiguration() })
      });
      pendingImageApproval = { plan: result.plan, confirmation: result.confirmationText };
      els.imageApprovalConfirmation.textContent = result.confirmationText;
      renderImageApprovalPlan(result.plan);
      els.imageApprovalStatus.textContent = "\u0627\u0644\u0645\u0639\u0627\u064A\u0646\u0629 \u0641\u0642\u0637\u061B \u0644\u0645 \u062A\u064F\u0646\u0633\u062E \u0645\u0644\u0641\u0627\u062A \u0648\u0644\u0645 \u062A\u062A\u063A\u064A\u0651\u0631 \u0627\u0644\u0645\u0633\u0648\u062F\u0629.";
    } catch (error) {
      els.imageApprovalConfirmation.textContent = "\u062A\u0639\u0630\u0651\u0631 \u0625\u0646\u0634\u0627\u0621 \u062E\u0637\u0629 \u0622\u0645\u0646\u0629.";
      els.imageApprovalStatus.textContent = `\u0641\u0634\u0644\u062A \u0627\u0644\u0645\u0639\u0627\u064A\u0646\u0629: ${error.message}`;
    }
  }
  function applyApprovedConfiguration(config) {
    const previousConfiguration = model.toConfiguration();
    persistDraftConfiguration(previousConfiguration);
    model.replaceConfiguration(config);
    persistHotspots(model.nodes);
    persistInitialViews(model.nodes);
    persistSceneSettings(model.nodes);
    persistNadirSettings(model.nodes, { nadirCover: model.getGlobalNadir() });
    persistFilmstripSettings(model.nodes, { filmstrip: model.getFilmstripSettings() });
    const sceneId = model.nodes[0]?.id;
    selectedNodeId = sceneId;
    pendingHotspotSelection = null;
    selectHotspot(-1, sceneId);
    tour.setNodes(viewerSafeNodes(model), sceneId);
    sceneFilmstrip.update({ immediate: true, refreshThumbnails: true });
    forcedHistoryKey = "image-approval";
    render();
    updateDraftState();
    scheduleTourAnalysis();
  }
  function applySceneAdditions(additions) {
    if (!additions.length) return 0;
    flushPendingDraftState();
    const previousConfiguration = model.toConfiguration();
    if (historyIndex < 0) observeHistory(previousConfiguration);
    try {
      for (const scene of additions) {
        if (!model.addScene(scene)) throw new Error(`\u062A\u0639\u0630\u0651\u0631 \u0625\u0646\u0634\u0627\u0621 \u0627\u0644\u0645\u0634\u0647\u062F ${scene.id}`);
      }
    } catch (error) {
      model.replaceConfiguration(previousConfiguration);
      persistFilmstripSettings(model.nodes, { filmstrip: model.getFilmstripSettings() });
      tour.setNodes(viewerSafeNodes(model), currentNodeId() || model.nodes[0]?.id);
      sceneFilmstrip.update({ immediate: true });
      render();
      renderImageManager();
      throw error;
    }
    tour.setNodes(viewerSafeNodes(model), tour.getCurrentNode()?.id || model.nodes[0]?.id);
    persistFilmstripSettings(model.nodes, { filmstrip: model.getFilmstripSettings() });
    sceneFilmstrip.update({ immediate: true });
    forcedHistoryKey = "scene-additions";
    render();
    renderImageManager();
    updateDraftState();
    return additions.length;
  }
  els.imageSearch.addEventListener("input", renderImageManager);
  els.imageFilter.addEventListener("change", renderImageManager);
  els.imageSort.addEventListener("change", renderImageManager);
  els.imageViewToggle.addEventListener("click", () => {
    imageLibraryListView = !imageLibraryListView;
    renderImageManager();
  });
  els.imageUploadCompact.addEventListener("click", (event) => {
    openWorkspace("images", event.currentTarget);
    els.imageFileInput.click();
  });
  els.imageRefreshCompact.addEventListener("click", () => refreshManagedImages());
  els.openImageApproval.addEventListener("click", (event) => openImageApprovalPreview(event.currentTarget));
  els.imageApprovalCheck.addEventListener("change", () => {
    els.imageApprovalApply.disabled = !pendingImageApproval || !els.imageApprovalCheck.checked;
  });
  els.imageApprovalCancel.addEventListener("click", () => {
    pendingImageApproval = null;
    closeWorkspace();
  });
  els.imageApprovalApply.addEventListener("click", async () => {
    if (!pendingImageApproval || !els.imageApprovalCheck.checked) return;
    els.imageApprovalApply.disabled = true;
    els.imageApprovalStatus.textContent = "\u062C\u0627\u0631\u064D \u0627\u0644\u0646\u0633\u062E \u0648\u0627\u0644\u062A\u062D\u0642\u0642 \u0648\u0627\u0644\u062D\u0641\u0638 \u0627\u0644\u0630\u0631\u064A\u2026";
    try {
      const result = await imageApi("approval/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config: model.toConfiguration(),
          plan: pendingImageApproval.plan,
          confirmed: true,
          confirmation: pendingImageApproval.confirmation
        })
      });
      pendingImageApproval = null;
      applyApprovedConfiguration(result.approved);
      closeWorkspace();
      await refreshManagedImages("\u062A\u0645 \u0627\u0639\u062A\u0645\u0627\u062F \u0635\u0648\u0631 \u0627\u0644\u0625\u0646\u062A\u0627\u062C \u0648\u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u0628\u0635\u0645\u0627\u062A \u0648\u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0645\u0633\u0648\u062F\u0629.");
      note("\u062A\u0645 \u0627\u0639\u062A\u0645\u0627\u062F \u0635\u0648\u0631 \u0627\u0644\u0625\u0646\u062A\u0627\u062C \u0641\u0642\u0637\u061B \u0628\u0642\u064A\u062A \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0643\u0627\u0645\u064A\u0631\u0627 \u0648\u0646\u0642\u0627\u0637 \u0627\u0644\u0627\u0646\u062A\u0642\u0627\u0644 \u0643\u0645\u0627 \u0647\u064A.");
    } catch (error) {
      els.imageApprovalStatus.textContent = `\u0641\u0634\u0644 \u0627\u0644\u0627\u0639\u062A\u0645\u0627\u062F\u061B \u0644\u0645 \u062A\u064F\u0639\u062F\u0651\u0644 \u0627\u0644\u0645\u0633\u0648\u062F\u0629: ${error.message}`;
      els.imageApprovalApply.disabled = !els.imageApprovalCheck.checked;
    }
  });
  els.imageUpload.addEventListener("click", () => els.imageFileInput.click());
  els.imageRefresh.addEventListener("click", () => refreshManagedImages());
  els.imageFileInput.addEventListener("change", async () => {
    const files = [...els.imageFileInput.files];
    if (!files.length) return;
    setImageStatus(`\u062C\u0627\u0631\u064D \u0631\u0641\u0639 \u0648\u0645\u0639\u0627\u0644\u062C\u0629 ${files.length} \u0635\u0648\u0631\u0629\u2026`, "working");
    try {
      const uploads = await Promise.all(files.map((file) => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve({ name: file.name, base64: String(reader.result).split(",")[1] || "" });
        reader.onerror = () => reject(new Error(`${file.name}: \u062A\u0639\u0630\u0651\u0631\u062A \u0627\u0644\u0642\u0631\u0627\u0621\u0629`));
        reader.readAsDataURL(file);
      })));
      const result = await imageApi("upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ files: uploads })
      });
      result.images.forEach((image) => selectedImages.add(image.url));
      await refreshManagedImages(`\u062A\u0645\u062A \u0645\u0639\u0627\u0644\u062C\u0629 ${result.images.length} \u0635\u0648\u0631\u0629. \u0627\u062E\u062A\u0631 \u0627\u0644\u0623\u0633\u0645\u0627\u0621 \u062B\u0645 \u0623\u0636\u0641\u0647\u0627 \u0643\u0645\u0634\u0627\u0647\u062F.`);
    } catch (error) {
      setImageStatus(`\u0641\u0634\u0644 \u0631\u0641\u0639 \u0627\u0644\u0635\u0648\u0631: ${error.message}`, "error");
    } finally {
      els.imageFileInput.value = "";
    }
  });
  els.imageManager.addEventListener("change", (event) => {
    const url = event.target.dataset.imageSelect;
    if (!url) return;
    if (event.target.checked) selectedImages.add(url);
    else selectedImages.delete(url);
    updateImageSummary();
  });
  els.imageAddScenes.addEventListener("click", () => {
    const used = new Set(model.nodes.map((scene) => scene.panorama));
    const taken = new Set(model.listNodeIds());
    const selected = managedImages.filter((image) => selectedImages.has(image.url) && image.valid && image.hasThumbnail && !used.has(image.url));
    const additions = selected.map((image) => {
      const nameInput = els.imageManager.querySelector(`[data-image-name="${CSS.escape(image.url)}"]`);
      return buildSceneObject({
        id: allocateSceneId(image.name, taken),
        name: nameInput?.value.trim() || pathName(image.name),
        panorama: image.url,
        thumbnail: image.thumbnail,
        sceneSettings: DEFAULT_SCENE_SETTINGS,
        cloneSettings: cloneTourConfiguration
      });
    });
    if (!additions.length) {
      setImageStatus("\u0627\u062E\u062A\u0631 \u0635\u0648\u0631\u0629 \u0635\u0627\u0644\u062D\u0629 \u063A\u064A\u0631 \u0645\u0633\u062A\u062E\u062F\u0645\u0629 \u0648\u0627\u062D\u062F\u0629 \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644.", "error");
      return;
    }
    try {
      const added = applySceneAdditions(additions);
      for (const image of selected) selectedImages.delete(image.url);
      setImageStatus(`\u0623\u064F\u0636\u064A\u0641 ${added} \u0645\u0634\u0647\u062F \u0625\u0644\u0649 \u0627\u0644\u0645\u0633\u0648\u062F\u0629. \u0644\u0645 \u064A\u064F\u0646\u0634\u0631 \u0628\u0639\u062F.`, "success");
    } catch (error) {
      setImageStatus(`\u062A\u0639\u0630\u0651\u0631\u062A \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0645\u0634\u0627\u0647\u062F: ${error.message}`, "error");
    }
  });
  function confirmBulkAddUnused(count) {
    return new Promise((resolve) => {
      openDialog({
        title: "\u0625\u0636\u0627\u0641\u0629 \u0643\u0644 \u0627\u0644\u0635\u0648\u0631 \u063A\u064A\u0631 \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645\u0629 \u0643\u0645\u0634\u0627\u0647\u062F",
        message: `\u0633\u064A\u062A\u0645 \u062A\u062D\u0648\u064A\u0644 ${count} \u0635\u0648\u0631 \u063A\u064A\u0631 \u0645\u0633\u062A\u062E\u062F\u0645\u0629 \u0625\u0644\u0649 \u0645\u0634\u0627\u0647\u062F \u062C\u062F\u064A\u062F\u0629. \u0647\u0644 \u062A\u0631\u064A\u062F \u0627\u0644\u0645\u062A\u0627\u0628\u0639\u0629\u061F`,
        cancelLabel: "\u0625\u0644\u063A\u0627\u0621",
        confirmLabel: "\u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0645\u0634\u0627\u0647\u062F",
        onCancel: () => resolve(false),
        onConfirm: () => {
          closeDialog();
          resolve(true);
        }
      });
    });
  }
  els.imageAddAllUnused.addEventListener("click", async () => {
    if (bulkAddInProgress) return;
    if (!localPublishingAvailable) {
      setImageStatus("\u0625\u062F\u0627\u0631\u0629 \u0627\u0644\u0635\u0648\u0631 \u0645\u0639\u0637\u0651\u0644\u0629 \u0641\u064A \u0627\u0644\u0645\u0648\u0642\u0639 \u0627\u0644\u0645\u0646\u0634\u0648\u0631.", "error");
      return;
    }
    if (addableUnusedCount() === 0) {
      updateBulkUnusedButton();
      setImageStatus("\u0644\u0627 \u062A\u0648\u062C\u062F \u0635\u0648\u0631 \u063A\u064A\u0631 \u0645\u0633\u062A\u062E\u062F\u0645\u0629.", "");
      note("\u0644\u0627 \u062A\u0648\u062C\u062F \u0635\u0648\u0631 \u063A\u064A\u0631 \u0645\u0633\u062A\u062E\u062F\u0645\u0629.");
      return;
    }
    const confirmed = await confirmBulkAddUnused(addableUnusedCount());
    if (!confirmed || bulkAddInProgress) return;
    bulkAddInProgress = true;
    updateBulkUnusedButton();
    try {
      const additions = buildUnusedSceneAdditions({
        images: managedImages,
        usedPanoramaUrls: model.nodes.map((scene) => scene.panorama),
        existingSceneIds: model.listNodeIds(),
        sceneSettings: DEFAULT_SCENE_SETTINGS,
        cloneSettings: cloneTourConfiguration
      });
      if (!additions.length) {
        setImageStatus("\u0644\u0627 \u062A\u0648\u062C\u062F \u0635\u0648\u0631 \u063A\u064A\u0631 \u0645\u0633\u062A\u062E\u062F\u0645\u0629.", "");
        note("\u0644\u0627 \u062A\u0648\u062C\u062F \u0635\u0648\u0631 \u063A\u064A\u0631 \u0645\u0633\u062A\u062E\u062F\u0645\u0629.");
        return;
      }
      const added = applySceneAdditions(additions);
      for (const scene of additions) selectedImages.delete(scene.panorama);
      setImageStatus(`\u062A\u0645\u062A \u0625\u0636\u0627\u0641\u0629 ${added} \u0645\u0634\u0627\u0647\u062F \u0628\u0646\u062C\u0627\u062D.`, "success");
      note(`\u062A\u0645\u062A \u0625\u0636\u0627\u0641\u0629 ${added} \u0645\u0634\u0627\u0647\u062F \u0628\u0646\u062C\u0627\u062D.`);
    } catch (error) {
      setImageStatus(`\u062A\u0639\u0630\u0651\u0631\u062A \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0645\u0634\u0627\u0647\u062F\u061B \u0644\u0645 \u062A\u062A\u063A\u064A\u0651\u0631 \u0627\u0644\u0645\u0633\u0648\u062F\u0629: ${error.message}`, "error");
    } finally {
      bulkAddInProgress = false;
      updateBulkUnusedButton();
    }
  });
  els.imageManager.addEventListener("click", async (event) => {
    const processUrl = event.target.dataset.imageProcess;
    const deleteUrl = event.target.dataset.imageDelete;
    const removeSceneId = event.target.dataset.imageRemoveScene;
    try {
      if (processUrl) {
        setImageStatus("\u062C\u0627\u0631\u064D \u0625\u0639\u0627\u062F\u0629 \u0645\u0639\u0627\u0644\u062C\u0629 \u0627\u0644\u0635\u0648\u0631\u0629\u2026", "working");
        await imageApi("process", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: processUrl }) });
        await refreshManagedImages("\u0627\u0643\u062A\u0645\u0644\u062A \u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0645\u0639\u0627\u0644\u062C\u0629.");
      } else if (deleteUrl) {
        if (!confirm("\u062D\u0630\u0641 \u0645\u0644\u0641 \u0627\u0644\u0635\u0648\u0631\u0629 \u0648\u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0635\u063A\u0631\u0629 \u0646\u0647\u0627\u0626\u064A\u064B\u0627\u061F \u0644\u0627 \u064A\u0645\u0643\u0646 \u0627\u0644\u062A\u0631\u0627\u062C\u0639.")) return;
        await imageApi("delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: deleteUrl }) });
        selectedImages.delete(deleteUrl);
        await refreshManagedImages("\u062D\u064F\u0630\u0641 \u0645\u0644\u0641 \u0627\u0644\u0635\u0648\u0631\u0629.");
      } else if (removeSceneId) {
        const inbound = model.inboundLinks(removeSceneId);
        const warning = inbound.length ? ` \u062A\u0648\u062C\u062F ${inbound.length} \u0646\u0642\u0637\u0629 \u0627\u0646\u062A\u0642\u0627\u0644 \u062A\u0634\u064A\u0631 \u0625\u0644\u064A\u0647 \u0648\u0633\u062A\u064F\u062D\u0630\u0641.` : "";
        if (!confirmRiskyAction(`\u0625\u0632\u0627\u0644\u0629 \u0627\u0644\u0645\u0634\u0647\u062F \u0645\u0646 \u0627\u0644\u0645\u0633\u0648\u062F\u0629\u061F${warning} \u0644\u0646 \u062A\u064F\u062D\u0630\u0641 \u0645\u0644\u0641\u0627\u062A \u0627\u0644\u0635\u0648\u0631.`)) return;
        const wasCurrent = currentNodeId() === removeSceneId;
        if (!model.removeScene(removeSceneId)) return;
        const nextId = model.nodes[0].id;
        tour.setNodes(viewerSafeNodes(model), wasCurrent ? nextId : currentNodeId());
        persistFilmstripSettings(model.nodes, { filmstrip: model.getFilmstripSettings() });
        sceneFilmstrip.update({ immediate: true });
        render();
        renderImageManager();
        setImageStatus("\u0623\u064F\u0632\u064A\u0644 \u0627\u0644\u0645\u0634\u0647\u062F \u0645\u0646 \u0627\u0644\u0645\u0633\u0648\u062F\u0629 \u0641\u0642\u0637\u061B \u0645\u0644\u0641\u0627\u062A \u0627\u0644\u0635\u0648\u0631 \u0644\u0645 \u062A\u064F\u062D\u0630\u0641.", "success");
      }
    } catch (error) {
      setImageStatus(`\u0641\u0634\u0644\u062A \u0627\u0644\u0639\u0645\u0644\u064A\u0629: ${error.message}`, "error");
    }
  });
  function updateZoomSettings(changed) {
    const nodeId = currentNodeId();
    if (!nodeId) return;
    const settings = model.getSceneSettings(nodeId);
    let min = Number(els.zoomMin.value);
    let max = Number(els.zoomMax.value);
    if (changed === "min" && min > max) min = max;
    if (changed === "max" && max < min) max = min;
    settings.zoom.min = min;
    settings.zoom.max = max;
    settings.zoom.initial = Math.min(max, Math.max(min, Number(els.zoomInitial.value)));
    els.zoomInitial.value = String(settings.zoom.initial);
    model.setSceneSettings(nodeId, settings);
    persistSceneSettings(model.nodes);
    applySceneSettings(nodeId);
    render();
  }
  els.zoomInitial.addEventListener("input", () => {
    const settings = model.getSceneSettings(currentNodeId());
    settings.zoom.initial = Math.min(
      settings.zoom.max,
      Math.max(settings.zoom.min, Number(els.zoomInitial.value))
    );
    saveSceneSettings(settings, { useInitialZoom: true });
    render();
  });
  els.zoomMin.addEventListener("input", () => updateZoomSettings("min"));
  els.zoomMax.addEventListener("input", () => updateZoomSettings("max"));
  let draggedZoomLimit = null;
  const zoomValueAt = (clientX) => {
    const rect = els.zoomRange.getBoundingClientRect();
    return Math.round(Math.min(100, Math.max(0, (clientX - rect.left) / rect.width * 100)));
  };
  const moveDraggedZoomLimit = (clientX) => {
    if (!draggedZoomLimit) return;
    const input = draggedZoomLimit === "min" ? els.zoomMin : els.zoomMax;
    input.value = String(zoomValueAt(clientX));
    updateZoomSettings(draggedZoomLimit);
  };
  els.zoomRange.addEventListener("pointerdown", (event) => {
    const value = zoomValueAt(event.clientX);
    const minDistance = Math.abs(value - Number(els.zoomMin.value));
    const maxDistance = Math.abs(value - Number(els.zoomMax.value));
    draggedZoomLimit = minDistance <= maxDistance ? "min" : "max";
    els.zoomRange.setPointerCapture(event.pointerId);
    moveDraggedZoomLimit(event.clientX);
    event.preventDefault();
  });
  els.zoomRange.addEventListener("pointermove", (event) => {
    if (draggedZoomLimit) moveDraggedZoomLimit(event.clientX);
  });
  const stopZoomLimitDrag = (event) => {
    if (!draggedZoomLimit) return;
    draggedZoomLimit = null;
    if (els.zoomRange.hasPointerCapture(event.pointerId)) {
      els.zoomRange.releasePointerCapture(event.pointerId);
    }
  };
  els.zoomRange.addEventListener("pointerup", stopZoomLimitDrag);
  els.zoomRange.addEventListener("pointercancel", stopZoomLimitDrag);
  els.pitchEnabled.addEventListener("change", () => {
    const settings = model.getSceneSettings(currentNodeId());
    settings.pitchLimit.enabled = els.pitchEnabled.checked;
    saveSceneSettings(settings);
    render();
  });
  els.pitchUp.addEventListener("input", () => {
    const settings = model.getSceneSettings(currentNodeId());
    settings.pitchLimit.up = Number(els.pitchUp.value);
    saveSceneSettings(settings);
    render();
  });
  els.pitchDown.addEventListener("input", () => {
    const settings = model.getSceneSettings(currentNodeId());
    settings.pitchLimit.down = Number(els.pitchDown.value);
    saveSceneSettings(settings);
    render();
  });
  function updateLevelCorrection() {
    const settings = model.getSceneSettings(currentNodeId());
    settings.levelCorrection.pitch = Number(els.levelPitch.value);
    settings.levelCorrection.roll = Number(els.levelRoll.value);
    saveSceneSettings(settings);
    render();
  }
  els.levelPitch.addEventListener("input", updateLevelCorrection);
  els.levelRoll.addEventListener("input", updateLevelCorrection);
  let verticalReload = 0;
  els.verticalAlign.addEventListener("input", () => {
    const nodeId = currentNodeId();
    const node = model.getNode(nodeId);
    if (!isPartialPanorama(node)) return;
    const settings = model.getSceneSettings(nodeId);
    settings.verticalAlign = Number(els.verticalAlign.value);
    model.setSceneSettings(nodeId, settings);
    persistSceneSettings(model.nodes);
    render();
    clearTimeout(verticalReload);
    verticalReload = setTimeout(() => {
      const p = node.panoData;
      const free = p.fullHeight - p.croppedHeight;
      const baseY = verticalBaseY.get(nodeId) ?? free / 2;
      node.panoData = {
        ...p,
        croppedY: Math.round(Math.min(free, Math.max(0, baseY - settings.verticalAlign / 180 * p.fullHeight)))
      };
      const position = viewer.getPosition();
      viewer.setPanorama(node.panorama, {
        panoData: node.panoData,
        sphereCorrection: node.sphereCorrection,
        position,
        zoom: viewer.getZoomLevel(),
        transition: false
      });
    }, 80);
  });
  panel.addEventListener("click", (event) => {
    const stepButton = event.target.closest("[data-step]");
    if (!stepButton) return;
    const [name, delta] = stepButton.dataset.step.split(":");
    const input = $(name);
    if (!input || input.disabled) return;
    input.value = String(
      Math.min(Number(input.max), Math.max(Number(input.min), Number(input.value) + Number(delta) * Number(input.step || 1)))
    );
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  $("zoom-reset").addEventListener("click", () => {
    const settings = model.getSceneSettings(currentNodeId());
    settings.zoom = { ...DEFAULT_SCENE_SETTINGS.zoom };
    saveSceneSettings(settings, { useInitialZoom: true });
    render();
  });
  $("pitch-reset").addEventListener("click", () => {
    const settings = model.getSceneSettings(currentNodeId());
    settings.pitchLimit = { ...DEFAULT_SCENE_SETTINGS.pitchLimit };
    saveSceneSettings(settings);
    render();
  });
  $("level-reset").addEventListener("click", () => {
    const settings = model.getSceneSettings(currentNodeId());
    settings.levelCorrection = { ...DEFAULT_SCENE_SETTINGS.levelCorrection };
    saveSceneSettings(settings);
    render();
  });
  $("vertical-reset").addEventListener("click", () => {
    els.verticalAlign.value = "0";
    els.verticalAlign.dispatchEvent(new Event("input", { bubbles: true }));
  });
  function saveNadirSettings(message) {
    persistNadirSettings(model.nodes, { nadirCover: model.getGlobalNadir() });
    nadirCover.update();
    render();
    if (message) note(message);
  }
  els.nadirEnabled.addEventListener("change", () => {
    model.setGlobalNadir({ enabled: els.nadirEnabled.checked });
    saveNadirSettings(
      els.nadirEnabled.checked ? "\u0641\u064F\u0639\u0651\u0644 \u063A\u0637\u0627\u0621 \u0627\u0644\u0642\u0627\u0639 \u0639\u0627\u0644\u0645\u064A\u064B\u0627." : "\u0639\u064F\u0637\u0651\u0644 \u063A\u0637\u0627\u0621 \u0627\u0644\u0642\u0627\u0639 \u0639\u0627\u0644\u0645\u064A\u064B\u0627."
    );
  });
  els.nadirGlobal.addEventListener("input", () => {
    model.setGlobalNadir({ diameter: Number(els.nadirGlobal.value) });
    saveNadirSettings();
  });
  const saveGlobalAppearance = () => {
    model.setGlobalNadir({
      mode: els.nadirGlobalMode.value,
      color: els.nadirGlobalColor.value.toUpperCase(),
      blurStrength: Number(els.nadirGlobalBlurStrength.value),
      feather: Number(els.nadirGlobalFeather.value)
    });
    saveNadirSettings();
  };
  els.nadirGlobalMode.addEventListener("change", saveGlobalAppearance);
  els.nadirGlobalColor.addEventListener("input", saveGlobalAppearance);
  els.nadirGlobalBlurStrength.addEventListener("input", saveGlobalAppearance);
  els.nadirGlobalFeather.addEventListener("input", saveGlobalAppearance);
  $("nadir-apply-all").addEventListener("click", () => {
    const global = model.getGlobalNadir();
    for (const node of model.nodes) {
      model.setSceneNadir(node.id, {
        diameter: null,
        mode: null,
        color: null,
        blurStrength: null,
        feather: null
      });
    }
    saveNadirSettings(`\u0637\u064F\u0628\u0651\u0642\u062A \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0639\u0627\u0644\u0645\u064A\u0629 (${global.diameter}\xB0) \u0639\u0644\u0649 \u0643\u0644 \u0627\u0644\u0645\u0634\u0627\u0647\u062F.`);
  });
  els.nadirCustom.addEventListener("click", () => {
    const nodeId = currentNodeId();
    if (!nodeId) return;
    const global = model.getGlobalNadir();
    model.setSceneNadir(nodeId, {
      diameter: global.diameter,
      mode: global.mode || "solid",
      color: global.color || "#000000",
      blurStrength: global.blurStrength ?? 12,
      feather: global.feather ?? 8
    });
    saveNadirSettings("\u0623\u0635\u0628\u062D\u062A \u0644\u0644\u0645\u0634\u0647\u062F \u0627\u0644\u062D\u0627\u0644\u064A \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0645\u062E\u0635\u0635\u0629.");
  });
  els.nadirScene.addEventListener("input", () => {
    const nodeId = currentNodeId();
    if (!nodeId || !model.getSceneNadir(nodeId)) return;
    model.setSceneNadir(nodeId, { diameter: Number(els.nadirScene.value) });
    saveNadirSettings();
  });
  els.nadirUseGlobal.addEventListener("click", () => {
    const nodeId = currentNodeId();
    if (!nodeId) return;
    model.useGlobalNadirSettings(nodeId);
    saveNadirSettings("\u0639\u0627\u062F \u0627\u0644\u0645\u0634\u0647\u062F \u0627\u0644\u062D\u0627\u0644\u064A \u0625\u0644\u0649 \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0639\u0627\u0644\u0645\u064A\u0629.");
  });
  const saveSceneAppearance = () => {
    const nodeId = currentNodeId();
    if (!nodeId || !model.getSceneNadir(nodeId)) return;
    model.setSceneNadir(nodeId, {
      mode: els.nadirSceneMode.value,
      color: els.nadirSceneColor.value.toUpperCase(),
      blurStrength: Number(els.nadirSceneBlurStrength.value),
      feather: Number(els.nadirSceneFeather.value)
    });
    saveNadirSettings();
  };
  els.nadirSceneMode.addEventListener("change", saveSceneAppearance);
  els.nadirSceneColor.addEventListener("input", saveSceneAppearance);
  els.nadirSceneBlurStrength.addEventListener("input", saveSceneAppearance);
  els.nadirSceneFeather.addEventListener("input", saveSceneAppearance);
  els.nadirPickGlobal.addEventListener("click", () => setColorPicking("global"));
  els.nadirPickScene.addEventListener("click", () => setColorPicking("scene"));
  els.nadirSceneDisabled.addEventListener("change", () => {
    const nodeId = currentNodeId();
    if (!nodeId) return;
    model.setSceneNadir(nodeId, { disabled: els.nadirSceneDisabled.checked });
    saveNadirSettings(
      els.nadirSceneDisabled.checked ? "\u0639\u064F\u0637\u0651\u0644 \u0627\u0644\u063A\u0637\u0627\u0621 \u0641\u064A \u0647\u0630\u0627 \u0627\u0644\u0645\u0634\u0647\u062F." : "\u0623\u0639\u064A\u062F \u062A\u0641\u0639\u064A\u0644 \u0627\u0644\u063A\u0637\u0627\u0621 \u0641\u064A \u0647\u0630\u0627 \u0627\u0644\u0645\u0634\u0647\u062F."
    );
  });
  els.link.addEventListener("change", () => {
    deletePending = null;
    pendingHotspotSelection = null;
    selectHotspot(els.link.value);
    render();
  });
  els.hotspots.addEventListener("click", (event) => {
    const button = event.target.closest("[data-hotspot-index]");
    if (!button) return;
    deletePending = null;
    pendingHotspotSelection = null;
    selectHotspot(Number(button.dataset.hotspotIndex));
    render();
  });
  els.emptyAdd.addEventListener("click", () => $("add-hotspot").click());
  els.emptyScenes.addEventListener("click", () => {
    editorTabs.activate("edit");
    accordion.setOpen("destination", true);
    requestAnimationFrame(() => els.sceneSearch.focus());
  });
  els.emptyNearest.addEventListener("click", () => {
    const links = model.listLinks(currentNodeId());
    if (!links.length) return;
    const camera = viewer.getPosition();
    const radians = (value) => {
      const numeric = Number.parseFloat(value);
      return typeof value === "string" && value.includes("deg") ? numeric * Math.PI / 180 : numeric;
    };
    let nearest = -1;
    let nearestDistance = Infinity;
    links.forEach((link, index) => {
      const yaw = radians(link.position?.yaw);
      const pitch = radians(link.position?.pitch);
      if (![yaw, pitch].every(Number.isFinite)) return;
      const yawDistance = Math.atan2(Math.sin(yaw - camera.yaw), Math.cos(yaw - camera.yaw));
      const distance = yawDistance ** 2 + (pitch - camera.pitch) ** 2;
      if (distance < nearestDistance) {
        nearest = index;
        nearestDistance = distance;
      }
    });
    if (nearest < 0) {
      note("\u0644\u0627 \u062A\u0648\u062C\u062F \u0646\u0642\u0637\u0629 \u0635\u0627\u0644\u062D\u0629 \u064A\u0645\u0643\u0646 \u062A\u062D\u062F\u064A\u062F\u0647\u0627.");
      return;
    }
    selectHotspot(nearest);
    render();
    note("\u062A\u0645 \u062A\u062D\u062F\u064A\u062F \u0623\u0642\u0631\u0628 \u0646\u0642\u0637\u0629 \u0625\u0644\u0649 \u0645\u0631\u0643\u0632 \u0627\u0644\u0639\u0631\u0636.");
  });
  els.summarySource.addEventListener("click", () => {
    const source = model.getNode(currentNodeId());
    if (source) note(`\u0623\u0646\u062A \u0641\u064A \u0627\u0644\u0645\u0634\u0647\u062F \u0627\u0644\u0645\u0635\u062F\u0631: ${source.name}.`);
  });
  els.summaryTarget.addEventListener("click", () => {
    const link = model.listLinks(currentNodeId())[selectedIndex];
    if (link && model.getNode(link.nodeId)) nav.go(link.nodeId, link);
  });
  els.sceneSearch.addEventListener("input", filterDestinationScenes);
  els.sceneViewToggle.addEventListener("click", () => {
    sceneBrowserListView = !sceneBrowserListView;
    filterDestinationScenes();
  });
  $("add-hotspot").addEventListener("click", () => {
    const nodeId = currentNodeId();
    const targetNodeId = model.availableTargets(nodeId)[0];
    if (!nodeId || !targetNodeId) {
      note("\u0644\u0627 \u064A\u0648\u062C\u062F \u0645\u0634\u0647\u062F \u0622\u062E\u0631 \u0645\u062A\u0627\u062D \u0643\u0648\u062C\u0647\u0629.");
      return;
    }
    const position = viewer.getPosition();
    createNavigationHotspot(
      targetNodeId,
      position.yaw,
      position.pitch,
      "\u0623\u064F\u0636\u064A\u0641\u062A \u0646\u0642\u0637\u0629 \u0627\u0646\u062A\u0642\u0627\u0644 \u062C\u062F\u064A\u062F\u0629 \u0641\u064A \u0645\u0631\u0643\u0632 \u0627\u0644\u0639\u0631\u0636 \u0627\u0644\u062D\u0627\u0644\u064A."
    );
  });
  function duplicateSelectedHotspot() {
    if (performance.now() < duplicateActionUntil) return;
    const nodeId = currentNodeId();
    const link = model.listLinks(nodeId)[selectedIndex];
    if (!link) return;
    duplicateActionUntil = performance.now() + 350;
    const duplicateIndex = model.duplicateLink(nodeId, selectedIndex, uniqueHotspotId());
    if (duplicateIndex < 0) {
      note("\u062A\u0639\u0630\u0651\u0631 \u062A\u0643\u0631\u0627\u0631 \u0646\u0642\u0637\u0629 \u0627\u0646\u062A\u0642\u0627\u0644 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D\u0629.");
      return;
    }
    selectHotspot(duplicateIndex, nodeId);
    pendingHotspotSelection = { nodeId, index: duplicateIndex };
    persistHotspots(model.nodes);
    tour.updateNode({ id: nodeId, links: viewerSafeLinks(model, nodeId) });
    render();
    note("\u062A\u0645 \u062A\u0643\u0631\u0627\u0631 \u0646\u0642\u0637\u0629 \u0627\u0644\u0627\u0646\u062A\u0642\u0627\u0644 \u0648\u062A\u062D\u062F\u064A\u062F \u0627\u0644\u0646\u0633\u062E\u0629 \u0627\u0644\u062C\u062F\u064A\u062F\u0629.");
  }
  function deleteSelectedHotspot() {
    if (destructiveActionPending) return;
    const nodeId = currentNodeId();
    const link = model.listLinks(nodeId)[selectedIndex];
    if (!link) return;
    destructiveActionPending = true;
    const source = model.getNode(nodeId);
    const target = model.getNode(link.nodeId);
    const identity = link.data?.hotspotLabel || link.data?.hotspotId || `\u0646\u0642\u0637\u0629 ${selectedIndex + 1}`;
    const confirmed = confirm(
      `\u062D\u0630\u0641 \u0646\u0642\u0637\u0629 \u0627\u0644\u0627\u0646\u062A\u0642\u0627\u0644 \xAB${identity}\xBB \u0641\u0642\u0637\u061F
\u0627\u0644\u0645\u0634\u0647\u062F \u0627\u0644\u0645\u0635\u062F\u0631: ${source?.name || nodeId}
\u0627\u0644\u0645\u0634\u0647\u062F \u0627\u0644\u0647\u062F\u0641: ${target?.name || link.nodeId}

\u0644\u0646 \u064A\u064F\u062D\u0630\u0641 \u0627\u0644\u0645\u0634\u0647\u062F \u0623\u0648 \u0635\u0648\u0631\u0629 \u0627\u0644\u0628\u0627\u0646\u0648\u0631\u0627\u0645\u0627 \u0623\u0648 \u0627\u0644\u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u0635\u063A\u0631\u0629.`
    );
    if (confirmed) {
      model.removeLink(nodeId, selectedIndex);
      selectHotspot(-1, nodeId);
      pendingHotspotSelection = null;
      persistHotspots(model.nodes);
      tour.updateNode({ id: nodeId, links: viewerSafeLinks(model, nodeId) });
      render();
      note("\u062D\u064F\u0630\u0641\u062A \u0646\u0642\u0637\u0629 \u0627\u0644\u0627\u0646\u062A\u0642\u0627\u0644 \u0641\u0642\u0637.");
    }
    setTimeout(() => {
      destructiveActionPending = false;
    }, 250);
  }
  els.duplicateHotspot.addEventListener("click", duplicateSelectedHotspot);
  els.deleteHotspot.addEventListener("click", deleteSelectedHotspot);
  function changeSelectedDestination(targetNodeId) {
    const sourceNodeId = currentNodeId();
    if (!sourceNodeId) return;
    const targetNode = model.getNode(targetNodeId);
    if (targetNodeId === sourceNodeId) {
      note("\u0644\u0627 \u064A\u0645\u0643\u0646 \u0627\u062E\u062A\u064A\u0627\u0631 \u0627\u0644\u0645\u0634\u0647\u062F \u0627\u0644\u0645\u0635\u062F\u0631 \u0648\u062C\u0647\u0629\u064B \u0644\u0646\u0641\u0633\u0647.");
      return;
    }
    const imageError = sceneImageError(targetNode);
    if (imageError) {
      note(imageError);
      return;
    }
    const link = model.listLinks(sourceNodeId)[selectedIndex];
    const previousTargetId = link?.nodeId;
    const updated = model.setLinkTarget(sourceNodeId, selectedIndex, targetNodeId);
    if (!updated) return;
    try {
      tour.updateNode({ id: sourceNodeId, links: viewerSafeLinks(model, sourceNodeId) });
    } catch (error) {
      model.setLinkTarget(sourceNodeId, selectedIndex, previousTargetId);
      render();
      note("\u062A\u0639\u0630\u0651\u0631 \u062A\u0637\u0628\u064A\u0642 \u0647\u0630\u0647 \u0627\u0644\u0648\u062C\u0647\u0629\u061B \u0623\u0639\u064A\u062F\u062A \u0627\u0644\u0648\u062C\u0647\u0629 \u0627\u0644\u0633\u0627\u0628\u0642\u0629.");
      return;
    }
    persistHotspots(model.nodes);
    render();
    note(`\u062A\u0645 \u062A\u063A\u064A\u064A\u0631 \u0627\u0644\u0648\u062C\u0647\u0629 \u0625\u0644\u0649 ${model.getNode(targetNodeId).name}.`);
  }
  els.scenes.addEventListener("click", (event) => {
    const button = event.target.closest("[data-scene-id]");
    if (!button || button.getAttribute("aria-disabled") === "true") return;
    changeSelectedDestination(button.dataset.sceneId);
  });
  els.destinationSelect.addEventListener("change", () => {
    if (els.destinationSelect.value) changeSelectedDestination(els.destinationSelect.value);
  });
  els.centerBtn.addEventListener("click", () => {
    const p = viewer.getPosition();
    place(p.yaw, p.pitch);
  });
  els.goto.addEventListener("click", () => {
    const link = model.listLinks(currentNodeId())[selectedIndex];
    if (link) nav.go(link.nodeId, link);
  });
  els.destSet.addEventListener("click", () => {
    const sourceNodeId = currentNodeId();
    const link = model.listLinks(sourceNodeId)[selectedIndex];
    if (!link) return;
    editorTabs.activate("edit");
    capturing = { sourceNodeId, linkIndex: selectedIndex, targetNodeId: link.nodeId };
    endDestinationSectionWorkflow?.();
    endDestinationSectionWorkflow = accordion.beginRequiredOpen("destination");
    nav.go(link.nodeId, link);
    note("\u0648\u062C\u0651\u0647 \u0627\u0644\u0643\u0627\u0645\u064A\u0631\u0627 \u062B\u0645 \u0627\u0636\u063A\u0637 \xAB\u0627\u062D\u0641\u0638 \u0627\u062A\u062C\u0627\u0647 \u0627\u0644\u0648\u0635\u0648\u0644\xBB.");
  });
  els.destClear.addEventListener("click", () => {
    const t = capturing ? { id: capturing.sourceNodeId, i: capturing.linkIndex } : { id: currentNodeId(), i: selectedIndex };
    model.clearDestinationView(t.id, t.i);
    persistHotspots(model.nodes);
    render();
    note("\u0623\u064F\u0644\u063A\u064A \u0627\u062A\u062C\u0627\u0647 \u0627\u0644\u0648\u0635\u0648\u0644 \u2014 \u0633\u064A\u0639\u0648\u062F \u0644\u0633\u0644\u0648\u0643 PSV \u0627\u0644\u0627\u0641\u062A\u0631\u0627\u0636\u064A.");
  });
  $("dest-save").addEventListener("click", () => {
    if (!capturing) return;
    const p = viewer.getPosition();
    const zoom = viewer.getZoomLevel();
    if (![p.yaw, p.pitch, zoom].every(Number.isFinite) || zoom < 0 || zoom > 100 || p.pitch < -Math.PI / 2 || p.pitch > Math.PI / 2) {
      note("\u062A\u0639\u0630\u0651\u0631 \u062D\u0641\u0638 \u0627\u062A\u062C\u0627\u0647 \u0648\u062C\u0647\u0629 \u063A\u064A\u0631 \u0635\u0627\u0644\u062D.");
      return;
    }
    model.setDestinationView(capturing.sourceNodeId, capturing.linkIndex, {
      yaw: p.yaw,
      pitch: p.pitch,
      zoom: Math.round(zoom * 100) / 100
    });
    persistHotspots(model.nodes);
    const src = capturing.sourceNodeId;
    capturing = null;
    endDestinationSectionWorkflow?.();
    endDestinationSectionWorkflow = null;
    nav.go(src);
    render();
    copy(model.serializeNode(src), "\u062D\u064F\u0641\u0638 \u0627\u062A\u062C\u0627\u0647 \u0627\u0644\u0648\u0635\u0648\u0644 \u0648\u0646\u064F\u0633\u062E\u062A \u0627\u0644\u0642\u064A\u0645.");
  });
  $("dest-cancel").addEventListener("click", () => {
    const src = capturing?.sourceNodeId;
    capturing = null;
    endDestinationSectionWorkflow?.();
    endDestinationSectionWorkflow = null;
    if (src) nav.go(src);
    render();
  });
  $("copy-node").addEventListener("click", () => {
    const nodeId = currentNodeId();
    if (nodeId) copy(model.serializeNode(nodeId), "\u062A\u0645 \u0646\u0633\u062E \u0631\u0648\u0627\u0628\u0637 \u0627\u0644\u0645\u0634\u0647\u062F.");
  });
  $("copy-all").addEventListener(
    "click",
    () => copy(model.serializeAll(), "\u062A\u0645 \u0646\u0633\u062E \u0627\u0644\u062C\u0648\u0644\u0629 \u0643\u0627\u0645\u0644\u0629.")
  );
  viewer.container.addEventListener("mousemove", (e) => {
    const r = viewer.container.getBoundingClientRect();
    try {
      const pos = viewer.dataHelper.viewerCoordsToSphericalCoords({
        x: e.clientX - r.left,
        y: e.clientY - r.top
      });
      els.cursor.textContent = `\u0627\u0644\u0627\u0646\u062D\u0631\u0627\u0641 ${norm360(toDeg(pos.yaw))}\xB0 \xB7 \u0627\u0644\u0645\u064A\u0644 ${toDeg(pos.pitch)}\xB0`;
    } catch {
      els.cursor.textContent = "\u2014";
    }
  });
  const updateCenter = () => {
    const p = viewer.getPosition();
    els.center.textContent = `\u0627\u0644\u0627\u0646\u062D\u0631\u0627\u0641 ${norm360(toDeg(p.yaw))}\xB0 \xB7 \u0627\u0644\u0645\u064A\u0644 ${toDeg(p.pitch)}\xB0`;
  };
  let enforcingPitch = false;
  viewer.addEventListener("position-updated", () => {
    updateCenter();
    updateThumbnailPreview();
    if (enforcingPitch) return;
    const settings = model.getSceneSettings(currentNodeId());
    if (!settings.pitchLimit.enabled) return;
    const up = settings.pitchLimit.up * Math.PI / 180;
    const down = settings.pitchLimit.down * Math.PI / 180;
    const position = viewer.getPosition();
    const pitch = Math.min(up, Math.max(-down, position.pitch));
    if (Math.abs(pitch - position.pitch) > 1e-5) {
      enforcingPitch = true;
      viewer.rotate({ yaw: position.yaw, pitch });
      enforcingPitch = false;
    }
  });
  let enforcingZoom = false;
  viewer.addEventListener("zoom-updated", () => {
    updateThumbnailPreview();
    if (enforcingZoom) return;
    const { zoom } = model.getSceneSettings(currentNodeId());
    const current = viewer.getZoomLevel();
    const clamped = Math.min(zoom.max, Math.max(zoom.min, current));
    if (Math.abs(clamped - current) > 0.01) {
      enforcingZoom = true;
      viewer.zoom(clamped);
      enforcingZoom = false;
    }
  });
  viewer.addEventListener("dblclick", ({ data }) => {
    if (!previewing) place(data.yaw, data.pitch);
  });
  viewer.addEventListener("click", async ({ data }) => {
    const target = colorPicking;
    if (!target) return;
    setColorPicking(null);
    try {
      const color = await samplePanoramaColor(data);
      if (!color) throw new Error("\u0644\u0627 \u062A\u0648\u062C\u062F \u0625\u062D\u062F\u0627\u062B\u064A\u0627\u062A \u0635\u0648\u0631\u0629 \u0639\u0646\u062F \u0647\u0630\u0647 \u0627\u0644\u0646\u0642\u0637\u0629");
      if (target === "global") {
        model.setGlobalNadir({ mode: "solid", color });
      } else {
        const nodeId = currentNodeId();
        const global = model.getGlobalNadir();
        if (!model.getSceneNadir(nodeId)) {
          model.setSceneNadir(nodeId, {
            diameter: global.diameter,
            mode: "solid",
            color,
            blurStrength: global.blurStrength ?? 12,
            feather: global.feather ?? 8
          });
        } else {
          model.setSceneNadir(nodeId, { mode: "solid", color });
        }
      }
      saveNadirSettings(`\u062A\u0645 \u0627\u062E\u062A\u064A\u0627\u0631 \u0627\u0644\u0644\u0648\u0646 ${color} \u0645\u0646 \u0628\u0643\u0633\u0644 \u0627\u0644\u0628\u0627\u0646\u0648\u0631\u0627\u0645\u0627.`);
    } catch (error) {
      note(`\u062A\u0639\u0630\u0651\u0631 \u0627\u062E\u062A\u064A\u0627\u0631 \u0627\u0644\u0644\u0648\u0646: ${error.message}`);
    }
  });
  tour.addEventListener("node-changed", () => {
    cancelHotspotSceneDrag();
    deletePending = null;
    const nodeId = currentNodeId();
    if (pendingHotspotSelection?.nodeId === nodeId) {
      selectHotspot(pendingHotspotSelection.index, nodeId);
    } else if (nodeId !== selectedNodeId) {
      pendingHotspotSelection = null;
      selectHotspot(-1, nodeId);
    }
    selectedNodeId = nodeId;
    applySceneSettings(nodeId);
    render();
  });
  viewer.addEventListener("ready", () => {
    render();
    updateCenter();
  });
  let firstViewApplied = false;
  const applyFirstLoadedView = () => {
    if (firstViewApplied) return;
    firstViewApplied = true;
    const firstNodeId = model.nodes[0]?.id;
    if (currentNodeId() === firstNodeId) {
      applySceneSettings(firstNodeId, { useInitialZoom: !model.getInitialView(firstNodeId) });
      applyInitialView(firstNodeId);
    }
  };
  if (viewer.state.ready) {
    queueMicrotask(applyFirstLoadedView);
  } else {
    viewer.addEventListener("ready", applyFirstLoadedView, { once: true });
  }
  render();
  refreshManagedImages("\u0627\u0643\u062A\u0645\u0644 \u0641\u062D\u0635 \u0645\u062C\u0644\u062F \u0627\u0644\u0635\u0648\u0631.");
  return { note, render, setPreviewMode };
}
async function initArrowEditor({
  viewer,
  tour,
  nodes,
  tourSettings,
  nadirCover,
  sceneFilmstrip,
  publishedConfig
}) {
  loadStyles();
  const serverDraft = await loadServerDraftConfiguration();
  const canonicalDraft = serverDraft || loadDraftConfiguration();
  const draftSource = serverDraft ? "server" : canonicalDraft ? "browser" : "none";
  if (canonicalDraft) {
    applyDraftConfiguration(canonicalDraft, nodes, tourSettings);
  } else {
    loadInitialViews(nodes);
    loadHotspots(nodes);
    loadSceneSettings(nodes);
    loadNadirSettings(nodes, tourSettings);
    loadFilmstripSettings(nodes, tourSettings);
  }
  const model = createTourModel(nodes, tourSettings, publishedConfig);
  let panel = null;
  const nav = createNavigationGuard(
    viewer,
    tour,
    () => panel?.note('\u0627\u0644\u062A\u0646\u0642\u0644 \u0645\u0639\u0637\u0651\u0644 \u0647\u0646\u0627 \u2014 \u0627\u0633\u062A\u062E\u062F\u0645 \u0632\u0631 "\u0627\u0646\u062A\u0642\u0644 \u0644\u0647\u0630\u0627 \u0627\u0644\u0645\u0634\u0647\u062F".')
  );
  panel = createPanel({
    viewer,
    tour,
    model,
    nav,
    nadirCover,
    sceneFilmstrip,
    publishedConfig,
    draftSource
  });
  nadirCover.update();
  sceneFilmstrip.update({ immediate: true });
  const restorePersistedHotspots = () => {
    tour.setNodes(viewerSafeNodes(model), tour.getCurrentNode()?.id || model.nodes[0]?.id);
    panel.render();
  };
  if (viewer.state.ready) {
    queueMicrotask(restorePersistedHotspots);
  } else {
    viewer.addEventListener("ready", restorePersistedHotspots, { once: true });
  }
  const api = { model, panel, nav, viewer, tour };
  window.psv = viewer;
  window.tour = tour;
  window.NODES = nodes;
  window.arrowEditor = api;
  return api;
}
export {
  buildQrSvg,
  createTourModel,
  initArrowEditor
};
