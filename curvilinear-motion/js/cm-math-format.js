/**
 * Semantic HTML/CSS Math Typography Formatters for Curvilinear Motion & Projectile Lab.
 * Builds on window.EduWaveLab.MathFormat with zero external CDN dependencies.
 * Classic <script defer> UMD attaching to window.EduCmLab.MathFormat.
 */
(function (root, factory) {
  var mf = root && root.EduWaveLab ? root.EduWaveLab.MathFormat : null;
  var api = factory(mf);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.EduCmLab = root.EduCmLab || {};
    root.EduCmLab.MathFormat = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function (MF) {
    'use strict';

    function getMF() {
      if (MF) return MF;
      var g = typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null;
      return g && g.EduWaveLab ? g.EduWaveLab.MathFormat : null;
    }

    function clause(inner) {
      return '<span class="math-clause">' + inner + '</span>';
    }

    function sep() {
      return '<span class="math-sep" aria-hidden="true">|</span>';
    }

    function numSpan(val, dec) {
      var n = Number.isFinite(val) ? val : 0;
      var s = Math.abs(n).toFixed(dec);
      var pre = Number(s) === 0 || n >= 0 ? '' : '-';
      return '<span class="num">' + pre + s + '</span>';
    }

    function formatConditionEquation(ev) {
      var mf = getMF();
      if (!mf || !ev || !ev.meta) return '';
      var m = ev.meta;

      if (m.mode === 'centripetal') {
        var c1 =
          mf.sym('a', 'n') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.frac(mf.sym('v') + '<sup>2</sup>', mf.sym('R')) +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(m.aMag, 2) + ' ' + mf.unit('m/s²'), 'amber');
        var c2 =
          mf.sym('F', 'τ') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight('<span class="num">0</span>', 'teal');
        var c3 =
          mf.sym('T') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.frac('<span class="num">2π</span>' + mf.sym('R'), mf.sym('v')) +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(m.period, 2) + ' ' + mf.unit('s'), 'blue');
        return '<span class="math-expr">' + clause(c1) + sep() + clause(c2) + sep() + clause(c3) + '</span>';
      }

      var tone = ev.speedTrend === 'accelerating' ? 'teal' : ev.speedTrend === 'decelerating' ? 'crimson' : 'amber';
      var e1 =
        mf.sym('F', 'τ') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.sym('F') +
        mf.fn('cos') +
        mf.sym('θ') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(ev.ft, 2) + ' ' + mf.unit('N'), tone);
      var e2 =
        mf.sym('F', 'n') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.sym('F') +
        mf.fn('sin') +
        mf.sym('θ') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(ev.fn, 2) + ' ' + mf.unit('N'), 'amber');
      var e3 =
        mf.sym('θ') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(ev.thetaDeg, 1) + '°', tone) +
        ' <span class="math-cond">' +
        mf.escapeHtml(ev.trendLabel) +
        '</span>';
      return '<span class="math-expr">' + clause(e1) + sep() + clause(e2) + sep() + clause(e3) + '</span>';
    }

    function formatBoatEquation(ev) {
      var mf = getMF();
      if (!mf || !ev || !ev.meta) return '';
      var m = ev.meta;
      var p = m.params;

      var b1 =
        mf.sym('t') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.frac(mf.sym('d'), mf.sym('v', '船') + mf.fn('sin') + mf.sym('θ')) +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(m.duration, 1) + ' ' + mf.unit('s'), 'teal');

      var b2;
      if (m.regime === 'perpendicular') {
        b2 =
          mf.fn('cos') +
          mf.sym('θ') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.frac(mf.sym('v', '水'), mf.sym('v', '船')) +
          ' ' +
          mf.op('⇒') +
          ' ' +
          mf.sym('θ') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(m.headingDeg, 1) + '°', 'blue');
      } else if (m.regime === 'tangent') {
        b2 =
          mf.fn('cos') +
          mf.sym('θ') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.frac(mf.sym('v', '船'), mf.sym('v', '水')) +
          ' ' +
          mf.op('⇒') +
          ' ' +
          mf.sym('s', 'min') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.frac(mf.sym('v', '水'), mf.sym('v', '船')) +
          mf.sym('d') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(m.sMinTheory, 1) + ' ' + mf.unit('m'), 'amber');
      } else if (m.regime === 'equal_edge') {
        b2 = mf.highlight('<span class="math-cond">v船 = v水，无法垂直到达正对岸</span>', 'crimson');
      } else {
        b2 =
          mf.sym('v', '⊥') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(m.vby, 2) + ' ' + mf.unit('m/s'), 'blue') +
          (p.flowProfile === 'parabolic' ? ' <span class="math-cond">（江心急流时间不变）</span>' : '');
      }

      var b3 =
        mf.sym('s') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(m.displacement, 1) + ' ' + mf.unit('m'), m.regime === 'perpendicular' ? 'teal' : 'amber');
      return '<span class="math-expr">' + clause(b1) + sep() + clause(b2) + sep() + clause(b3) + '</span>';
    }

    function formatConstraintEquation(ev) {
      var mf = getMF();
      if (!mf || !ev || !ev.meta) return '';
      var m = ev.meta;

      if (m.scenario === 'pullBoat') {
        var p1 =
          mf.sym('v', '船') +
          mf.fn('cos') +
          mf.sym('θ') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.sym('v', '0') +
          ' ' +
          mf.op('⇒') +
          ' ' +
          mf.sym('v', '船') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.frac(mf.sym('v', '0'), mf.fn('cos') + mf.sym('θ')) +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(ev.vObj, 2) + ' ' + mf.unit('m/s'), 'blue');
        var p2 =
          mf.sym('θ') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(ev.angleDeg, 1) + '°', 'amber') +
          ' <span class="math-cond">（θ 增大 → 加速且 a 增大）</span>';
        return '<span class="math-expr">' + clause(p1) + sep() + clause(p2) + '</span>';
      }

      if (m.scenario === 'carLift') {
        var c1 =
          mf.sym('v', 'A') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.sym('v', '车') +
          mf.fn('cos') +
          mf.sym('α') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(ev.vObj, 2) + ' ' + mf.unit('m/s'), 'blue');
        var c2 =
          mf.sym('a', 'A') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(ev.aObj, 2) + ' ' + mf.unit('m/s²'), 'crimson') +
          ' <span class="math-cond">（T / mg = ' +
          numSpan(ev.tensionRatio, 2) +
          ' · 超重）</span>';
        return '<span class="math-expr">' + clause(c1) + sep() + clause(c2) + '</span>';
      }

      var r1 =
        mf.sym('v', 'A') +
        mf.fn('sin') +
        mf.sym('θ') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.sym('v', 'B') +
        mf.fn('cos') +
        mf.sym('θ') +
        ' ' +
        mf.op('⇒') +
        ' ' +
        mf.sym('v', 'A') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.sym('v', 'B') +
        mf.fn('cot') +
        mf.sym('θ') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(ev.vObj, 2) + ' ' + mf.unit('m/s'), 'blue');
      var r2 =
        mf.sym('v', '∥') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(ev.vPar, 2) + ' ' + mf.unit('m/s'), 'teal') +
        ' <span class="math-cond">（沿杆分量相等）</span>';
      return '<span class="math-expr">' + clause(r1) + sep() + clause(r2) + '</span>';
    }

    function formatProjectileEquation(ev) {
      var mf = getMF();
      if (!mf || !ev || !ev.meta) return '';
      var m = ev.meta;

      if (m.mode === 'incline') {
        if (m.inclineType === 'hitPerpendicular') {
          var h1 =
            mf.sym('t') +
            ' ' +
            mf.op('=') +
            ' ' +
            mf.frac(mf.sym('v', '0'), mf.sym('g') + mf.fn('tan') + mf.sym('β')) +
            ' ' +
            mf.op('=') +
            ' ' +
            mf.highlight(numSpan(m.duration, 2) + ' ' + mf.unit('s'), 'teal');
          var h2 =
            mf.sym('v', '撞') +
            ' ' +
            mf.op('=') +
            ' ' +
            mf.frac(mf.sym('v', '0'), mf.fn('sin') + mf.sym('β')) +
            ' ' +
            mf.op('=') +
            ' ' +
            mf.highlight(numSpan(m.vLand, 2) + ' ' + mf.unit('m/s'), 'blue');
          return '<span class="math-expr">' + clause(h1) + sep() + clause(h2) + '</span>';
        }
        var i1 =
          mf.sym('t') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.frac('<span class="num">2</span>' + mf.sym('v', '0') + mf.fn('tan') + mf.sym('β'), mf.sym('g')) +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(m.duration, 2) + ' ' + mf.unit('s'), 'teal');
        var i2 =
          mf.fn('tan') +
          mf.sym('α') +
          ' ' +
          mf.op('=') +
          ' <span class="num">2</span>' +
          mf.fn('tan') +
          mf.sym('β') +
          ' ' +
          mf.op('⇒') +
          ' ' +
          mf.sym('α') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(m.alphaLandDeg, 1) + '°', 'amber') +
          ' <span class="math-cond">（与 v₀ 无关）</span>';
        return '<span class="math-expr">' + clause(i1) + sep() + clause(i2) + '</span>';
      }

      if (m.mode === 'oblique') {
        var o1 =
          mf.sym('H') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.frac(mf.sym('v', '0') + '<sup>2</sup>' + mf.fn('sin') + '<sup>2</sup>' + mf.sym('θ'), '<span class="num">2</span>' + mf.sym('g')) +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(m.hMax, 2) + ' ' + mf.unit('m'), 'blue');
        var o2 =
          mf.sym('R') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.frac(mf.sym('v', '0') + '<sup>2</sup>' + mf.fn('sin') + '<span class="num">2</span>' + mf.sym('θ'), mf.sym('g')) +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(m.range, 2) + ' ' + mf.unit('m'), 'teal');
        var o3 =
          '<span class="math-cond">互补角 ' + numSpan(m.compDeg, 0) + '° 射程相等</span>';
        return '<span class="math-expr">' + clause(o1) + sep() + clause(o2) + sep() + clause(o3) + '</span>';
      }

      /* flat */
      var f1 =
        mf.sym('x') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.sym('v', '0') +
        mf.sym('t') +
        ', ' +
        mf.sym('y') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.frac('<span class="num">1</span>', '<span class="num">2</span>') +
        mf.sym('g') +
        mf.sym('t') +
        '<sup>2</sup>';
      var f2 =
        mf.fn('tan') +
        mf.sym('α') +
        ' ' +
        mf.op('=') +
        ' <span class="num">2</span>' +
        mf.fn('tan') +
        mf.sym('θ') +
        ' <span class="math-cond">(' +
        numSpan(ev.tanAlpha, 2) +
        ' vs ' +
        numSpan(ev.tanTheta, 2) +
        ')</span>';
      var f3 =
        mf.sym('x', '中点') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(ev.midpointX, 2) + ' ' + mf.unit('m'), 'amber');
      return '<span class="math-expr">' + clause(f1) + sep() + clause(f2) + sep() + clause(f3) + '</span>';
    }

    return Object.freeze({
      formatConditionEquation: formatConditionEquation,
      formatBoatEquation: formatBoatEquation,
      formatConstraintEquation: formatConstraintEquation,
      formatProjectileEquation: formatProjectileEquation
    });
  }
);
