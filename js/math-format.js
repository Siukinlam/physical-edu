/**
 * Zero-CDN semantic HTML/CSS math typography formatter for SHM and Mechanical Waves.
 * Pure string builders with zero DOM dependency; UMD dual-export for browser and Node.js.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.EduWaveLab = root.EduWaveLab || {};
    root.EduWaveLab.MathFormat = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function () {
    'use strict';

    var TWO_PI = 2 * Math.PI;
    var CJK_RE = /[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]/;
    var ALLOWED_TONES = {
      navy: true,
      amber: true,
      crimson: true,
      blue: true,
      green: true,
      teal: true
    };

    var PI_FRACTIONS = [
      { rad: Math.PI / 6, num: 'π', den: '6' },
      { rad: Math.PI / 4, num: 'π', den: '4' },
      { rad: Math.PI / 3, num: 'π', den: '3' },
      { rad: Math.PI / 2, num: 'π', den: '2' },
      { rad: (2 * Math.PI) / 3, num: '2π', den: '3' },
      { rad: (3 * Math.PI) / 4, num: '3π', den: '4' },
      { rad: (5 * Math.PI) / 6, num: '5π', den: '6' },
      { rad: Math.PI, num: 'π', den: '' },
      { rad: (7 * Math.PI) / 6, num: '7π', den: '6' },
      { rad: (5 * Math.PI) / 4, num: '5π', den: '4' },
      { rad: (4 * Math.PI) / 3, num: '4π', den: '3' },
      { rad: (3 * Math.PI) / 2, num: '3π', den: '2' },
      { rad: (5 * Math.PI) / 3, num: '5π', den: '3' },
      { rad: (7 * Math.PI) / 4, num: '7π', den: '4' },
      { rad: (11 * Math.PI) / 6, num: '11π', den: '6' }
    ];

    function toSafeString(val) {
      if (typeof val === 'string') {
        return val;
      }
      if (typeof val === 'number') {
        return Number.isFinite(val) ? String(val === 0 ? 0 : val) : '';
      }
      if (typeof val === 'boolean') {
        return val ? 'true' : 'false';
      }
      return '';
    }

    function escapeHtml(str) {
      var text = toSafeString(str);
      if (text === '') {
        return '';
      }
      return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function normalizeDecimals(decimals, fallback, maxDec) {
      if (typeof decimals === 'number' && Number.isFinite(decimals)) {
        return Math.max(0, Math.min(maxDec, Math.floor(decimals)));
      }
      return fallback;
    }

    function parseFiniteNumber(val) {
      if (typeof val === 'number') {
        return Number.isFinite(val) ? val : null;
      }
      if (typeof val === 'string') {
        var trimmed = val.trim();
        if (trimmed === '') {
          return null;
        }
        var parsed = Number(trimmed);
        return Number.isFinite(parsed) ? parsed : null;
      }
      return null;
    }

    function safeNumber(val, fallback, decimals) {
      var fb = typeof fallback === 'number' && Number.isFinite(fallback) ? fallback : 0;
      var dec = normalizeDecimals(decimals, 6, 12);
      var parsed = parseFiniteNumber(val);
      var num = parsed !== null ? parsed : fb;
      if (num === 0) {
        return 0;
      }
      if (Math.abs(num) < Math.pow(10, -dec) && Number(Math.abs(num).toFixed(dec)) === 0) {
        return 0;
      }
      return num;
    }

    function formatFixed(num, decimals) {
      var dec = normalizeDecimals(decimals, 2, 12);
      var safe = safeNumber(num, 0, dec);
      var fixed = Math.abs(safe).toFixed(dec);
      if (Number(fixed) === 0 || safe >= 0) {
        return fixed;
      }
      return '-' + fixed;
    }

    function pickPositive(primary, secondary, defaultVal, decimals) {
      var dec = normalizeDecimals(decimals, 2, 12);
      var def = typeof defaultVal === 'number' && Number.isFinite(defaultVal) && defaultVal > 0 ? defaultVal : 1;
      var pNum = parseFiniteNumber(primary);
      if (pNum !== null && pNum > 0) {
        var pSafe = safeNumber(pNum, 0, dec);
        if (pSafe > 0) {
          return pSafe;
        }
      }
      var sNum = parseFiniteNumber(secondary);
      if (sNum !== null && sNum > 0) {
        var sSafe = safeNumber(sNum, 0, dec);
        if (sSafe > 0) {
          return sSafe;
        }
      }
      return def;
    }

    function pickSign(primary, secondary, defaultSign) {
      var pNum = parseFiniteNumber(primary);
      if (pNum !== null && pNum !== 0) {
        return pNum < 0 ? -1 : 1;
      }
      var sNum = parseFiniteNumber(secondary);
      if (sNum !== null && sNum !== 0) {
        return sNum < 0 ? -1 : 1;
      }
      return defaultSign < 0 ? -1 : 1;
    }

    function pickFinite(primary, secondary, defaultVal) {
      var pNum = parseFiniteNumber(primary);
      if (pNum !== null) {
        return pNum;
      }
      var sNum = parseFiniteNumber(secondary);
      if (sNum !== null) {
        return sNum;
      }
      return defaultVal;
    }

    function renderVarRun(rawName) {
      var text = toSafeString(rawName);
      if (text === '') {
        return '';
      }
      if (text === 'Δ' || text === '∂' || text === 'Ω' || text === 'Φ') {
        return '<span class="op-greek">' + escapeHtml(text) + '</span>';
      }
      if ((text.charAt(0) === 'Δ' || text.charAt(0) === '∂') && text.length > 1) {
        return (
          '<span class="op-greek">' +
          escapeHtml(text.charAt(0)) +
          '</span><span class="var">' +
          escapeHtml(text.slice(1)) +
          '</span>'
        );
      }
      return '<span class="var">' + escapeHtml(text) + '</span>';
    }

    function sym(name, sub, sup) {
      var out = renderVarRun(name);
      var subStr = toSafeString(sub);
      var supStr = toSafeString(sup);
      if (subStr !== '') {
        var subCls = CJK_RE.test(subStr) ? ' class="sub-zh"' : '';
        out += '<sub' + subCls + '>' + escapeHtml(subStr) + '</sub>';
      }
      if (supStr !== '') {
        out += '<sup>' + escapeHtml(supStr) + '</sup>';
      }
      return out;
    }

    function vec(name, sub) {
      return '<span class="math-vec">' + sym(name, sub) + '</span>';
    }

    function frac(numHtml, denHtml) {
      return (
        '<span class="frac">' +
        '<span class="frac-num">' +
        toSafeString(numHtml) +
        '</span>' +
        '<span class="frac-den">' +
        toSafeString(denHtml) +
        '</span>' +
        '</span>'
      );
    }

    function sqrt(innerHtml) {
      return (
        '<span class="sqrt">' +
        '<span class="sqrt-sign" aria-hidden="true">√</span>' +
        '<span class="sqrt-body">' +
        toSafeString(innerHtml) +
        '</span>' +
        '</span>'
      );
    }

    function fn(name) {
      return '<span class="fn">' + escapeHtml(name) + '</span>';
    }

    function op(symbol) {
      return '<span class="op">' + escapeHtml(symbol) + '</span>';
    }

    function unit(unitStr) {
      if (typeof unitStr !== 'string') {
        return '';
      }
      var raw = unitStr.trim();
      if (raw === '') {
        return '';
      }
      if (raw === '°') {
        return '<span class="unit unit-deg">°</span>';
      }
      var escaped = escapeHtml(raw);
      var withSup = escaped.replace(/\^\{([^}]+)\}|\^(-?\d+)/g, function (_, braced, plain) {
        return '<sup>' + (braced !== undefined ? braced : plain) + '</sup>';
      });
      return '<span class="unit">' + withSup + '</span>';
    }

    function highlight(html, tone) {
      var safeTone =
        typeof tone === 'string' &&
        Object.prototype.hasOwnProperty.call(ALLOWED_TONES, tone) &&
        ALLOWED_TONES[tone] === true
          ? tone
          : 'navy';
      return '<span class="math-hl hl-' + safeTone + '">' + toSafeString(html) + '</span>';
    }

    function formatSigned(val, decimals, unitStr) {
      var dec = normalizeDecimals(decimals, 2, 8);
      var num = safeNumber(val, 0, dec);
      var fixed = Math.abs(num).toFixed(dec);
      var sign = Number(fixed) === 0 || num >= 0 ? '+' : '-';
      var body = '<span class="num">' + sign + fixed + '</span>';
      if (typeof unitStr !== 'string') {
        return body;
      }
      var trimmedUnit = unitStr.trim();
      var unitHtml = unit(trimmedUnit);
      if (unitHtml === '') {
        return body;
      }
      var sep = trimmedUnit === '°' ? '' : ' ';
      return body + sep + unitHtml;
    }

    function formatUnsigned(val, decimals, unitStr) {
      var dec = normalizeDecimals(decimals, 2, 8);
      var num = Math.max(0, safeNumber(val, 0, dec));
      var fixed = Math.abs(num).toFixed(dec);
      var body = '<span class="num">' + fixed + '</span>';
      if (typeof unitStr !== 'string') {
        return body;
      }
      var trimmedUnit = unitStr.trim();
      var unitHtml = unit(trimmedUnit);
      if (unitHtml === '') {
        return body;
      }
      var sep = trimmedUnit === '°' ? '' : ' ';
      return body + sep + unitHtml;
    }

    function renderPiToken(numStr) {
      var escaped = escapeHtml(numStr);
      return escaped.replace(/π/g, '<span class="var">π</span>');
    }

    function formatPhasePi(rad) {
      var raw = safeNumber(rad, 0, 6);
      var norm = raw % TWO_PI;
      if (norm < 0) {
        norm += TWO_PI;
      }
      if (norm < 0.015 || Math.abs(TWO_PI - norm) < 0.015) {
        return '<span class="num">0</span>';
      }
      for (var i = 0; i < PI_FRACTIONS.length; i += 1) {
        var item = PI_FRACTIONS[i];
        if (Math.abs(norm - item.rad) <= 0.015) {
          if (item.den === '') {
            return renderPiToken(item.num);
          }
          return frac(renderPiToken(item.num), '<span class="num">' + item.den + '</span>');
        }
      }
      return '<span class="num">' + norm.toFixed(2) + '</span> ' + unit('rad');
    }

    function formatTimeReadout(t, period) {
      var tSafe = safeNumber(t, 0, 2);
      var pSafe = safeNumber(period, 2.0, 6);
      if (pSafe <= 1e-6) {
        pSafe = 2.0;
      }
      var cycles = safeNumber(tSafe / pSafe, 0, 2);
      return (
        '<span class="math-inline">' +
        sym('t') +
        ' ' +
        op('=') +
        ' <span class="num">' +
        formatFixed(tSafe, 2) +
        '</span> ' +
        unit('s') +
        ' <span class="time-period">(<span class="num">' +
        formatFixed(cycles, 2) +
        '</span> ' +
        sym('T') +
        ')</span></span>'
      );
    }

    function formatPhaseTail(phi0) {
      var p = safeNumber(phi0, 0, 4);
      var norm = p % TWO_PI;
      if (norm < 0) {
        norm += TWO_PI;
      }
      if (norm < 0.015 || Math.abs(TWO_PI - norm) < 0.015) {
        return '';
      }
      return ' ' + op('+') + ' ' + highlight(formatPhasePi(norm), 'amber');
    }

    function formatShmEquation(params, state) {
      var p = params && typeof params === 'object' ? params : {};
      var s = state && typeof state === 'object' ? state : {};
      var oscType = p.oscillatorType === 'pendulum' || s.oscillatorType === 'pendulum' ? 'pendulum' : 'spring';
      var phi0 = pickFinite(p.phi0, s.phi0, 0);
      var phaseTail = formatPhaseTail(phi0);

      if (oscType === 'pendulum') {
        var length = pickPositive(p.length, s.length, 1.0, 4);
        var gravity = pickPositive(p.gravity, s.gravity, 9.8, 4);
        var thetaMaxDeg = pickPositive(p.thetaMaxDeg, s.thetaMaxDeg, 5.0, 1);
        var omegaPendDefault = Math.sqrt(9.8);
        var omegaPendCalc = Math.sqrt(gravity / length);
        var omegaPend = pickPositive(s.omega, omegaPendCalc, omegaPendDefault, 2);
        var periodPend = pickPositive(s.period, TWO_PI / omegaPendCalc, TWO_PI / omegaPendDefault, 2);

        return (
          '<span class="math-expr">' +
          '<span class="math-clause">' +
          sym('θ') +
          '(' +
          sym('t') +
          ') ' +
          op('=') +
          ' ' +
          highlight('<span class="num">' + thetaMaxDeg.toFixed(1) + '</span>' + unit('°'), 'navy') +
          ' ' +
          fn('sin') +
          '(' +
          highlight('<span class="num">' + omegaPend.toFixed(2) + '</span>', 'blue') +
          sym('t') +
          phaseTail +
          ')</span>' +
          '<span class="math-sep" aria-hidden="true">|</span>' +
          '<span class="math-clause">' +
          sym('T') +
          ' ' +
          op('=') +
          ' <span class="num">2</span>' +
          sym('π') +
          sqrt(frac(sym('l'), sym('g'))) +
          ' ' +
          op('=') +
          ' ' +
          highlight('<span class="num">' + periodPend.toFixed(2) + '</span> ' + unit('s'), 'teal') +
          '</span></span>'
        );
      }

      var A = pickPositive(p.A, s.amplitudeCm, 5.0, 1);
      var k = pickPositive(p.k, s.kEff, 16.0, 4);
      var m = pickPositive(p.m, s.mass, 1.0, 4);
      var omegaCalc = Math.sqrt(k / m);
      var omega = pickPositive(s.omega, omegaCalc, 4.0, 2);
      var period = pickPositive(s.period, TWO_PI / omegaCalc, TWO_PI / 4.0, 2);

      return (
        '<span class="math-expr">' +
        '<span class="math-clause">' +
        sym('x') +
        '(' +
        sym('t') +
        ') ' +
        op('=') +
        ' ' +
        highlight('<span class="num">' + A.toFixed(1) + '</span>', 'navy') +
        ' ' +
        fn('sin') +
        '(' +
        highlight('<span class="num">' + omega.toFixed(2) + '</span>', 'blue') +
        sym('t') +
        phaseTail +
        ') ' +
        unit('cm') +
        '</span>' +
        '<span class="math-sep" aria-hidden="true">|</span>' +
        '<span class="math-clause">' +
        sym('T') +
        ' ' +
        op('=') +
        ' <span class="num">2</span>' +
        sym('π') +
        sqrt(frac(sym('m'), sym('k'))) +
        ' ' +
        op('=') +
        ' ' +
        highlight('<span class="num">' + period.toFixed(2) + '</span> ' + unit('s'), 'teal') +
        '</span></span>'
      );
    }

    function formatWaveEquation(params, derived) {
      var p = params && typeof params === 'object' ? params : {};
      var d = derived && typeof derived === 'object' ? derived : {};
      var speed = pickPositive(d.speed, p.speed, 2.0, 1);
      var period = pickPositive(d.period, p.period, 2.0, 1);
      var amplitude = pickPositive(d.amplitude, p.amplitude, 3.0, 1);
      var wavelength = pickPositive(d.wavelength, speed * period, 4.0, 2);
      var omega = pickPositive(d.omega, TWO_PI / period, Math.PI, 2);
      var direction = pickSign(d.direction, p.direction, 1);
      var rawWaveMode = typeof d.waveMode === 'string' ? d.waveMode : p.waveMode;
      var waveMode = rawWaveMode === 'causal' ? 'causal' : 'steady';
      var isLongitudinal = p.waveType === 'longitudinal';
      var lhs = isLongitudinal ? sym('Δx') + '(' + sym('x', '0') + ', ' + sym('t') + ')' : sym('y') + '(' + sym('x') + ', ' + sym('t') + ')';
      var spaceSign = direction > 0 ? '-' : '+';

      var waveClause;
      if (waveMode === 'causal') {
        var s0 = pickSign(d.sourceInitialDir, p.sourceInitialDir, 1);
        var signPrefix = s0 < 0 ? op('-') + ' ' : '';
        waveClause =
          lhs +
          ' ' +
          op('=') +
          ' ' +
          signPrefix +
          highlight('<span class="num">' + amplitude.toFixed(1) + '</span>', 'navy') +
          ' ' +
          fn('sin') +
          '[' +
          highlight('<span class="num">' + omega.toFixed(2) + '</span>', 'blue') +
          '(' +
          sym('t') +
          ' ' +
          op('-') +
          ' ' +
          frac(sym('s'), '<span class="num">' + speed.toFixed(1) + '</span>') +
          ')] ' +
          unit('cm') +
          ' <span class="math-cond">(' +
          sym('t') +
          ' ' +
          op('≥') +
          ' ' +
          frac(sym('s'), sym('v')) +
          ')</span>';
      } else {
        var phaseTail = formatPhaseTail(pickFinite(d.phi0, p.phi0, 0));
        waveClause =
          lhs +
          ' ' +
          op('=') +
          ' ' +
          highlight('<span class="num">' + amplitude.toFixed(1) + '</span>', 'navy') +
          ' ' +
          fn('sin') +
          '[<span class="num">2</span>' +
          sym('π') +
          '(' +
          frac(sym('t'), '<span class="num">' + period.toFixed(1) + '</span>') +
          ' ' +
          op(spaceSign) +
          ' ' +
          frac(sym('x'), '<span class="num">' + wavelength.toFixed(2) + '</span>') +
          ')' +
          phaseTail +
          '] ' +
          unit('cm');
      }

      var lambdaClause =
        sym('λ') +
        ' ' +
        op('=') +
        ' ' +
        sym('v') +
        sym('T') +
        ' ' +
        op('=') +
        ' ' +
        highlight('<span class="num">' + wavelength.toFixed(2) + '</span> ' + unit('m'), 'teal');

      return (
        '<span class="math-expr">' +
        '<span class="math-clause">' +
        waveClause +
        '</span>' +
        '<span class="math-sep" aria-hidden="true">|</span>' +
        '<span class="math-clause">' +
        lambdaClause +
        '</span></span>'
      );
    }

    function formatCompareEquation(params, derived, probe) {
      var p = params && typeof params === 'object' ? params : {};
      var d = derived && typeof derived === 'object' ? derived : {};
      var pr = probe && typeof probe === 'object' ? probe : null;
      var speed = pickPositive(d.speed, p.speed, 2.0, 2);
      var period = pickPositive(d.period, p.period, 2.0, 2);
      var amplitude = pickPositive(d.amplitude, p.amplitude, 4.0, 1);
      var wavelength = pickPositive(d.wavelength, speed * period, 4.0, 2);
      var omega = pickPositive(d.omega, TWO_PI / period, Math.PI, 2);
      var k = pickPositive(d.k, TWO_PI / wavelength, TWO_PI / 4.0, 2);
      var direction = pickSign(d.direction, p.direction, 1);
      var spaceSign = direction > 0 ? '-' : '+';
      var velSign = direction > 0 ? '-' : '+';
      var phaseTail = formatPhaseTail(pickFinite(d.phi0, p.phi0, 0));

      var probeSuffix = '';
      if (pr && Number.isFinite(pr.x)) {
        probeSuffix =
          '<span class="math-sep" aria-hidden="true">|</span>' +
          '<span class="math-clause">' +
          sym('x', 'P') +
          ' ' +
          op('=') +
          ' ' +
          highlight('<span class="num">' + formatFixed(pr.x, 2) + '</span> ' + unit('m'), 'amber') +
          '</span>';
      }

      return (
        '<span class="math-expr">' +
        '<span class="math-clause">' +
        sym('y') +
        '(' +
        sym('x') +
        ', ' +
        sym('t') +
        ') ' +
        op('=') +
        ' ' +
        highlight('<span class="num">' + amplitude.toFixed(1) + '</span>', 'navy') +
        ' ' +
        fn('sin') +
        '(<span class="num">' +
        omega.toFixed(2) +
        '</span>' +
        sym('t') +
        ' ' +
        op(spaceSign) +
        ' <span class="num">' +
        k.toFixed(2) +
        '</span>' +
        sym('x') +
        phaseTail +
        ') ' +
        unit('cm') +
        '</span>' +
        '<span class="math-sep" aria-hidden="true">|</span>' +
        '<span class="math-clause">' +
        sym('λ') +
        ' ' +
        op('=') +
        ' ' +
        sym('v') +
        sym('T') +
        ' ' +
        op('=') +
        ' ' +
        highlight('<span class="num">' + wavelength.toFixed(2) + '</span> ' + unit('m'), 'teal') +
        '</span>' +
        '<span class="math-sep" aria-hidden="true">|</span>' +
        '<span class="math-clause">' +
        sym('v', 'y') +
        ' ' +
        op('=') +
        ' ' +
        op(velSign) +
        sym('v') +
        op('·') +
        frac(sym('∂y'), sym('∂x')) +
        '</span>' +
        probeSuffix +
        '</span>'
      );
    }

    function formatSuperpositionEquation(params, derived) {
      var p = params && typeof params === 'object' ? params : {};
      var d = derived && typeof derived === 'object' ? derived : {};
      var rawMode = typeof d.mode === 'string' ? d.mode : p.mode;
      var mode = rawMode === 'standing' ? 'standing' : 'pulses';

      if (mode === 'standing') {
        var A = pickPositive(d.A, p.A1, 3.0, 1);
        var speedS = pickPositive(d.speed, p.speed, 2.0, 2);
        var periodS = pickPositive(d.period, p.period, 2.0, 2);
        var wavelength = pickPositive(d.wavelength, speedS * periodS, 4.0, 2);
        var halfLambda = pickPositive(d.halfWavelength, wavelength / 2, 2.0, 2);
        var twoA = pickPositive(2 * A, 6.0, 6.0, 1);

        return (
          '<span class="math-expr">' +
          '<span class="math-clause">' +
          sym('y') +
          '(' +
          sym('x') +
          ', ' +
          sym('t') +
          ') ' +
          op('=') +
          ' ' +
          highlight('<span class="num">' + twoA.toFixed(1) + '</span>', 'amber') +
          ' ' +
          fn('sin') +
          '(' +
          sym('k') +
          sym('x') +
          ')' +
          fn('cos') +
          '(' +
          sym('ω') +
          sym('t') +
          ') ' +
          unit('cm') +
          '</span>' +
          '<span class="math-sep" aria-hidden="true">|</span>' +
          '<span class="math-clause">相邻波节间距 ' +
          frac(sym('λ'), '<span class="num">2</span>') +
          ' ' +
          op('=') +
          ' ' +
          highlight('<span class="num">' + halfLambda.toFixed(2) + '</span> ' + unit('m'), 'teal') +
          '</span></span>'
        );
      }

      var A1 = pickPositive(d.A1, p.A1, 3.0, 1);
      var A2 = pickPositive(d.A2, p.A2, 3.0, 1);
      var speedP = pickPositive(d.speed, p.speed, 2.0, 1);
      var polarity = pickSign(d.polarity, p.polarity, 1);
      var polarityText = polarity < 0 ? '反向脉冲' : '同向脉冲';
      var polarityTone = polarity < 0 ? 'crimson' : 'blue';

      return (
        '<span class="math-expr">' +
        '<span class="math-clause">' +
        sym('y') +
        '(' +
        sym('x') +
        ', ' +
        sym('t') +
        ') ' +
        op('=') +
        ' ' +
        sym('y', '1') +
        ' ' +
        op('+') +
        ' ' +
        sym('y', '2') +
        '</span>' +
        '<span class="math-sep" aria-hidden="true">|</span>' +
        '<span class="math-clause">' +
        sym('v', 'y') +
        ' ' +
        op('=') +
        ' ' +
        sym('v', 'y1') +
        ' ' +
        op('+') +
        ' ' +
        sym('v', 'y2') +
        '</span>' +
        '<span class="math-sep" aria-hidden="true">|</span>' +
        '<span class="math-clause">' +
        highlight(polarityText, polarityTone) +
        '，' +
        sym('A', '1') +
        ' ' +
        op('=') +
        ' <span class="num">' +
        A1.toFixed(1) +
        '</span> ' +
        unit('cm') +
        '，' +
        sym('A', '2') +
        ' ' +
        op('=') +
        ' <span class="num">' +
        A2.toFixed(1) +
        '</span> ' +
        unit('cm') +
        '，' +
        sym('v') +
        ' ' +
        op('=') +
        ' <span class="num">' +
        speedP.toFixed(1) +
        '</span> ' +
        unit('m/s') +
        '</span></span>'
      );
    }

    function formatMotionStateLabel(motionState) {
      if (motionState === 'accelerating') {
        return '加速运动（v 与 a 同向）';
      }
      if (motionState === 'decelerating') {
        return '减速运动（v 与 a 反向）';
      }
      if (motionState === 'turnaround' || motionState === 'rest') {
        return '最大位移（瞬时静止）';
      }
      if (motionState === 'equilibrium') {
        return '平衡位置（速度最大）';
      }
      return '简谐振动进行中';
    }

    function formatWaveDirLabel(motionDirection, active) {
      if (active === false) {
        return '尚未起振';
      }
      if (motionDirection === 'up') {
        return '向上振动';
      }
      if (motionDirection === 'down') {
        return '向下振动';
      }
      return '瞬时静止';
    }

    function resolvePhaseRelationLabel(phaseRel) {
      if (typeof phaseRel.relationLabel === 'string') {
        var trimmed = phaseRel.relationLabel.trim();
        if (trimmed !== '') {
          return trimmed;
        }
      }
      if (phaseRel.relation === 'in_phase') {
        return '同相点';
      }
      if (phaseRel.relation === 'anti_phase') {
        return '反相点';
      }
      if (phaseRel.relation === 'quadrature') {
        return '正交点';
      }
      return '一般相位差';
    }

    function formatPhaseRelLabel(phaseRel, showQ) {
      if (showQ === false || !phaseRel || typeof phaseRel !== 'object') {
        return '未开启对比质点 ' + sym('Q');
      }
      var deltaX = Math.max(0, safeNumber(phaseRel.deltaX, 0, 2));
      var rawPhi = pickFinite(phaseRel.wrappedDeltaPhiRad, phaseRel.deltaPhiRad, 0);
      var phiHtml = formatPhasePi(rawPhi);
      var relLabel = resolvePhaseRelationLabel(phaseRel);
      return (
        sym('Δx') +
        ' ' +
        op('=') +
        ' <span class="num">' +
        formatFixed(deltaX, 2) +
        '</span> ' +
        unit('m') +
        '，' +
        sym('Δφ') +
        ' ' +
        op('=') +
        ' ' +
        phiHtml +
        '（' +
        escapeHtml(relLabel) +
        '）'
      );
    }

    return Object.freeze({
      escapeHtml: escapeHtml,
      safeNumber: safeNumber,
      sym: sym,
      vec: vec,
      frac: frac,
      sqrt: sqrt,
      fn: fn,
      op: op,
      unit: unit,
      highlight: highlight,
      formatSigned: formatSigned,
      formatUnsigned: formatUnsigned,
      formatPhasePi: formatPhasePi,
      formatTimeReadout: formatTimeReadout,
      formatShmEquation: formatShmEquation,
      formatWaveEquation: formatWaveEquation,
      formatCompareEquation: formatCompareEquation,
      formatSuperpositionEquation: formatSuperpositionEquation,
      formatMotionStateLabel: formatMotionStateLabel,
      formatWaveDirLabel: formatWaveDirLabel,
      formatPhaseRelLabel: formatPhaseRelLabel
    });
  }
);
