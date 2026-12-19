/**
 * Semantic HTML/CSS Math Typography Formatters for Wave Optics Interactive Lab.
 * Builds on window.EduWaveLab.MathFormat with zero external CDN dependencies.
 * Classic <script defer> UMD attaching to window.EduWoLab.MathFormat.
 */
(function (root, factory) {
  var mf = root && root.EduWaveLab ? root.EduWaveLab.MathFormat : null;
  var api = factory(mf);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.EduWoLab = root.EduWoLab || {};
    root.EduWoLab.MathFormat = api;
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

    function formatFilmEquation(ev) {
      var mf = getMF();
      if (!mf || !ev || !ev.params) return '';
      var p = ev.params;

      if (p.mode === 'ar') {
        var a1 =
          mf.sym('ΔL', '有效') +
          ' ' +
          mf.op('=') +
          ' <span class="num">2</span>' +
          mf.sym('n', '膜') +
          mf.sym('d') +
          ' <span class="math-cond">（双界面半波损失抵消）</span>';
        var a2 =
          mf.sym('d', 'min') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.frac(mf.sym('λ', '0'), '<span class="num">4</span>' + mf.sym('n', '膜')) +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(ev.dMinNm, 1) + ' ' + mf.unit('nm'), 'teal');
        var tone = ev.phaseRef < 0.08 ? 'teal' : ev.phaseRef > 0.7 ? 'crimson' : 'amber';
        var a3 =
          mf.sym('R', '物理') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(ev.fresnelR * 100, 2) + mf.unit('%'), tone);
        return '<span class="math-expr">' + clause(a1) + sep() + clause(a2) + sep() + clause(a3) + '</span>';
      }

      var c1 =
        mf.sym('ΔL', '有效') +
        ' ' +
        mf.op('=') +
        ' <span class="num">2</span>' +
        mf.sym('n') +
        mf.sym('d') +
        ' ' +
        mf.op('+') +
        ' ' +
        mf.frac(mf.sym('λ', '0'), '<span class="num">2</span>');
      var c2 =
        '<span class="math-cond">d → 0 顶部暗纹</span> ' +
        mf.sym('2nd') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(ev.orderM, 2) + ' ' + mf.sym('λ', '0'), 'blue');
      var sTone = ev.fringeType === 'bright' ? 'teal' : ev.fringeType === 'dark' ? 'crimson' : 'amber';
      var c3 =
        mf.sym('I', '反') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.fn('sin') +
        '<sup>2</sup>(' +
        mf.frac('<span class="num">2π</span>' + mf.sym('nd'), mf.sym('λ', '0')) +
        ') ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(ev.relIntensity * 100, 0) + mf.unit('%'), sTone);

      return '<span class="math-expr">' + clause(c1) + sep() + clause(c2) + sep() + clause(c3) + '</span>';
    }

    function formatWedgeEquation(p, spacingMm) {
      var mf = getMF();
      if (!mf || !p) return '';
      var w1 =
        mf.sym('ΔL', '有效') +
        ' ' +
        mf.op('=') +
        ' <span class="num">2</span>' +
        mf.sym('d') +
        ' ' +
        mf.op('+') +
        ' ' +
        mf.frac(mf.sym('λ', '0'), '<span class="num">2</span>') +
        ' <span class="math-cond">（劈棱 d = 0 处为暗纹）</span>';
      var w2 =
        mf.sym('Δl') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.frac(mf.sym('L') + mf.sym('λ', '0'), '<span class="num">2</span>' + mf.sym('H')) +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(spacingMm, 2) + ' ' + mf.unit('mm'), 'blue');
      var rule =
        p.defectType === 'concave'
          ? '凹陷 → 条纹向劈棱（左）弯'
          : p.defectType === 'convex'
            ? '凸起 → 条纹向厚端（右）弯'
            : p.defectType === 'both'
              ? '上凹向左弯 · 下凸向右弯'
              : '表面平整 → 条纹笔直等距';
      var tone = p.defectType === 'flat' ? 'teal' : p.defectType === 'convex' ? 'crimson' : 'amber';
      var w3 = mf.highlight('<span class="math-cond">' + rule + '</span>', tone);
      return '<span class="math-expr">' + clause(w1) + sep() + clause(w2) + sep() + clause(w3) + '</span>';
    }

    function formatDiffractionEquation(p, info) {
      var mf = getMF();
      if (!mf || !p || !info) return '';

      if (p.mode === 'singleSlit') {
        var s1 =
          mf.sym('I') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.sym('I', '0') +
          ' ' +
          mf.fn('sinc') +
          '<sup>2</sup>(' +
          mf.frac(mf.sym('πa') + mf.fn('sin') + mf.sym('θ'), mf.sym('λ')) +
          ')';
        var s2 =
          '<span class="math-cond">中央全宽</span> ' +
          mf.sym('w', '0') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.frac('<span class="num">2</span>' + mf.sym('lλ'), mf.sym('a')) +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(info.centralWidthMm, 2) + ' ' + mf.unit('mm'), 'amber');
        return '<span class="math-expr">' + clause(s1) + sep() + clause(s2) + '</span>';
      }

      if (p.mode === 'circularAperture') {
        var c1 =
          mf.sym('I') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.sym('I', '0') +
          ' [' +
          mf.frac('<span class="num">2</span>' + mf.sym('J', '1') + '(' + mf.sym('u') + ')', mf.sym('u')) +
          ']<sup>2</sup>';
        var c2 =
          '<span class="math-cond">艾里斑半径</span> ' +
          mf.sym('r', '1') +
          ' ' +
          mf.op('=') +
          ' ' +
          '<span class="num">1.22</span>' +
          mf.frac(mf.sym('lλ'), mf.sym('D')) +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(info.airyRadiusMm, 2) + ' ' + mf.unit('mm'), 'blue');
        return '<span class="math-expr">' + clause(c1) + sep() + clause(c2) + '</span>';
      }

      if (p.mode === 'poissonSpot') {
        var p1 =
          '<span class="math-cond">圆盘边缘各点到中心</span> ' +
          mf.sym('Δr') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight('<span class="num">0</span>', 'teal');
        var p2 =
          mf.sym('N', 'F') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.frac(mf.sym('a') + '<sup>2</sup>', mf.sym('λl')) +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(info.fresnelN, 2), 'blue');
        var p3 =
          mf.sym('I', '中心') +
          ' / ' +
          mf.sym('I', '0') +
          ' ' +
          mf.op('≈') +
          ' ' +
          mf.highlight(numSpan(info.centerIntensity * 100, 1) + mf.unit('%'), 'crimson');
        return '<span class="math-expr">' + clause(p1) + sep() + clause(p2) + sep() + clause(p3) + '</span>';
      }

      var g1 =
        mf.sym('d') +
        mf.fn('sin') +
        mf.sym('θ') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.sym('kλ') +
        ' <span class="math-cond">（k = 0, ±1, ±2）</span>';
      var g2 =
        '<span class="math-cond">主极大锐度 ∝</span> ' +
        mf.sym('N') +
        '<sup>2</sup> ' +
        mf.op('=') +
        ' ' +
        mf.highlight('<span class="num">' + (p.slitCountN * p.slitCountN) + '</span>', 'teal');
      var g3 =
        '<span class="math-cond">刻线密度</span> ' +
        mf.highlight(numSpan(info.linesPerMm, 0) + ' ' + mf.unit('条/mm'), 'blue');
      return '<span class="math-expr">' + clause(g1) + sep() + clause(g2) + sep() + clause(g3) + '</span>';
    }

    function formatPolarizationEquation(p, ev) {
      var mf = getMF();
      if (!mf || !p || !ev) return '';

      if (p.mode === 'analyzer') {
        var tone = ev.isExtinction ? 'crimson' : ev.isMax ? 'teal' : 'blue';
        var a1 =
          mf.sym('I', '1') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.frac('<span class="num">1</span>', '<span class="num">2</span>') +
          mf.sym('I', '自然');
        var a2 =
          mf.sym('I', '2') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.sym('I', '1') +
          ' ' +
          mf.fn('cos') +
          '<sup>2</sup>' +
          mf.sym('θ') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(ev.i2OverI1 * 100, 1) + mf.unit('%') + ' ' + mf.sym('I', '1'), tone);
        var a3 =
          mf.sym('θ') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(ev.acuteThetaDeg, 0) + '°', tone);
        return '<span class="math-expr">' + clause(a1) + sep() + clause(a2) + sep() + clause(a3) + '</span>';
      }

      if (p.mode === 'glare') {
        var g1 =
          mf.fn('tan') +
          mf.sym('θ', 'B') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.sym('n') +
          ' ⇒ ' +
          mf.sym('θ', 'B') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(ev.brewsterDeg, 1) + '°', 'amber');
        var g2 =
          '<span class="math-cond">眩光抑制</span> ' +
          mf.highlight(numSpan(ev.glareSuppressionPct, 0) + mf.unit('%'), ev.glareSuppressionPct > 70 ? 'teal' : 'crimson');
        var g3 =
          '<span class="math-cond">镜片透振轴</span> ' +
          mf.highlight(numSpan(ev.lensAxisDeg, 0) + '°' + (ev.lensAxisDeg >= 75 ? '（竖直）' : ev.lensAxisDeg <= 15 ? '（水平）' : ''), 'blue');
        return '<span class="math-expr">' + clause(g1) + sep() + clause(g2) + sep() + clause(g3) + '</span>';
      }

      var c1 =
        '<span class="math-cond">左眼 0° / 右眼 90° 正交偏振</span>';
      var c2 =
        '<span class="math-cond">串扰占比</span> ' +
        mf.fn('sin') +
        '<sup>2</sup>' +
        mf.sym('φ') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(ev.crosstalkPct, 1) + mf.unit('%'), ev.crosstalkPct < 5 ? 'teal' : 'crimson');
      var c3 = mf.highlight('<span class="math-cond">' + ev.effectLabel + '</span>', ev.crosstalkPct < 5 ? 'teal' : 'amber');
      return '<span class="math-expr">' + clause(c1) + sep() + clause(c2) + sep() + clause(c3) + '</span>';
    }

    return Object.freeze({
      formatFilmEquation: formatFilmEquation,
      formatWedgeEquation: formatWedgeEquation,
      formatDiffractionEquation: formatDiffractionEquation,
      formatPolarizationEquation: formatPolarizationEquation
    });
  }
);
