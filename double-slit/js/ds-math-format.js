/**
 * Semantic HTML/CSS Math Typography Formatters for Young's Double-Slit Interference Lab.
 * Builds on window.EduWaveLab.MathFormat with zero external CDN dependencies.
 * Classic <script defer> UMD attaching to window.EduDsLab.MathFormat.
 */
(function (root, factory) {
  var mf = root && root.EduWaveLab ? root.EduWaveLab.MathFormat : null;
  var api = factory(mf);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.EduDsLab = root.EduDsLab || {};
    root.EduDsLab.MathFormat = api;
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

    function formatBenchEquation(ev) {
      var mf = getMF();
      if (!mf || !ev || !ev.params) return '';
      var p = ev.params;

      var lamTerm = p.nMedium > 1.005 ? mf.frac(mf.sym('λ', '0'), mf.sym('n')) : mf.sym('λ');
      var c1 =
        mf.sym('Δx') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.frac(mf.sym('l'), mf.sym('d')) +
        lamTerm +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(p.deltaXMm, 2) + ' ' + mf.unit('mm'), 'blue');

      var tone =
        ev.fringeType === 'bright'
          ? 'teal'
          : ev.fringeType === 'dark'
            ? 'crimson'
            : 'amber';

      var c2 =
        mf.sym('Δr', '光程') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(ev.orderM, 2) + ' ' + mf.sym('λ', '0'), tone);

      var c3 =
        mf.frac(mf.sym('I', 'P'), mf.sym('I', '0')) +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.fn('cos') +
        '<sup>2</sup>(' +
        mf.sym('π') +
        mf.frac(mf.sym('Δr'), mf.sym('λ')) +
        ') ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(ev.relIntensity * 100, 0) + mf.unit('%'), tone);

      return '<span class="math-expr">' + clause(c1) + sep() + clause(c2) + sep() + clause(c3) + '</span>';
    }

    function formatSpectrumEquation(p) {
      var mf = getMF();
      if (!mf || !p) return '';
      if (p.mode === 'white') {
        var w1 =
          mf.sym('Δx') +
          ' ' +
          mf.op('∝') +
          ' ' +
          mf.sym('λ') +
          ' <span class="math-cond">中央白亮纹（各色光 Δr = 0 同相叠加）</span>';
        var w2 =
          mf.sym('Δx', '紫') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(p.deltaXVioletMm, 2) + ' ' + mf.unit('mm'), 'blue') +
          ' ' +
          mf.op('<') +
          ' ' +
          mf.sym('Δx', '红') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(p.deltaXRedMm, 2) + ' ' + mf.unit('mm'), 'crimson') +
          ' <span class="math-cond">内紫、外红</span>';
        return '<span class="math-expr">' + clause(w1) + sep() + clause(w2) + '</span>';
      }

      var m1 =
        mf.sym('Δx', 'A') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(p.deltaXAMm, 2) + ' ' + mf.unit('mm'), 'crimson') +
        ' <span class="math-cond">(' + Math.round(p.lambdaANm) + ' nm)</span>';
      var m2 =
        mf.sym('Δx', 'B') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(p.deltaXBMm, 2) + ' ' + mf.unit('mm'), 'blue') +
        ' <span class="math-cond">(' + Math.round(p.lambdaBNm) + ' nm)</span>';
      var ratio = p.deltaXAMm / Math.max(1e-6, p.deltaXBMm);
      var m3 =
        mf.frac(mf.sym('Δx', 'A'), mf.sym('Δx', 'B')) +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.frac(mf.sym('λ', 'A'), mf.sym('λ', 'B')) +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(ratio, 2), 'teal');
      return '<span class="math-expr">' + clause(m1) + sep() + clause(m2) + sep() + clause(m3) + '</span>';
    }

    function formatMeasureEquation(p) {
      var mf = getMF();
      if (!mf || !p) return '';
      var c1 =
        mf.sym('Δx') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.frac('|' + mf.sym('a', '2') + ' ' + mf.op('−') + ' ' + mf.sym('a', '1') + '|', mf.sym('N')) +
        '，' +
        mf.sym('λ') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.frac(mf.sym('d'), mf.sym('l')) +
        mf.sym('Δx');

      var c2;
      if (p.measuredLambdaNm !== null) {
        c2 =
          mf.sym('λ', '测') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(p.measuredLambdaNm, 1) + ' ' + mf.unit('nm'), 'teal');
      } else {
        c2 = '<span class="math-cond">请先后对准两条亮纹中心并点击记录 a₁ 与 a₂</span>';
      }

      var c3 =
        mf.sym('N') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight('<span class="num">' + p.fringeSpanN + '</span> <span class="unit">个间距</span>', 'navy');

      return '<span class="math-expr">' + clause(c1) + sep() + clause(c2) + sep() + clause(c3) + '</span>';
    }

    function formatEnvelopeEquation(p) {
      var mf = getMF();
      if (!mf || !p) return '';

      if (p.mode === 'single') {
        var s1 =
          mf.sym('I', '单') +
          '(' + mf.sym('x') + ') ' +
          mf.op('=') +
          ' ' +
          mf.frac(mf.sym('I', '0'), '<span class="num">4</span>') +
          ' ' +
          mf.fn('sinc') +
          '<sup>2</sup>(' + mf.sym('β') + ')';
        var s2 =
          '<span class="math-cond">中央亮纹全宽</span> ' +
          mf.sym('w', '0') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.frac('<span class="num">2</span>' + mf.sym('l') + mf.sym('λ'), mf.sym('a')) +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(p.centralDiffWidthMm, 2) + ' ' + mf.unit('mm'), 'amber');
        return '<span class="math-expr">' + clause(s1) + sep() + clause(s2) + '</span>';
      }

      var e1 =
        mf.sym('I') +
        '(' + mf.sym('x') + ') ' +
        mf.op('=') +
        ' ' +
        mf.sym('I', '0') +
        ' ' +
        mf.fn('cos') +
        '<sup>2</sup>(' + mf.sym('α') + ') · ' +
        mf.fn('sinc') +
        '<sup>2</sup>(' + mf.sym('β') + ')';

      var e2 =
        mf.frac(mf.sym('d'), mf.sym('a')) +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(p.ratioDA, 2), p.isExactMissing ? 'crimson' : 'teal') +
        (p.isExactMissing
          ? ' <span class="math-cond">出现缺级 k = ±' + p.missingRatioInt + ', ±' + (p.missingRatioInt * 2) + '</span>'
          : ' <span class="math-cond">中央包络含 ' + p.centralFringeCount + ' 条亮纹</span>');

      return '<span class="math-expr">' + clause(e1) + sep() + clause(e2) + '</span>';
    }

    return Object.freeze({
      formatBenchEquation: formatBenchEquation,
      formatSpectrumEquation: formatSpectrumEquation,
      formatMeasureEquation: formatMeasureEquation,
      formatEnvelopeEquation: formatEnvelopeEquation
    });
  }
);
