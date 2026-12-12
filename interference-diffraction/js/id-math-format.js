/**
 * Semantic HTML/CSS Math Typography Formatters for Mechanical Wave Interference & Diffraction.
 * Builds on window.EduWaveLab.MathFormat with zero external CDN dependencies.
 * Classic <script defer> UMD dual-export attaching to window.EduIdLab.MathFormat.
 */
(function (root, factory) {
  var mf = root && root.EduWaveLab ? root.EduWaveLab.MathFormat : null;
  var api = factory(mf);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.EduIdLab = root.EduIdLab || {};
    root.EduIdLab.MathFormat = api;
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

    function numSpan(val, decimals) {
      var n = Number.isFinite(val) ? val : 0;
      var s = Math.abs(n).toFixed(decimals);
      var prefix = Number(s) === 0 || n >= 0 ? '' : '-';
      return '<span class="num">' + prefix + s + '</span>';
    }

    /**
     * Module 1 live formula strip:
     * Shows constructive/destructive condition for current phaseMode + probe P Δr and A_P.
     */
    function formatInterferenceEquation(evalRes) {
      var mf = getMF();
      if (!mf || !evalRes || !evalRes.params) return '';
      var p = evalRes.params;
      var isAnti = p.phaseMode === 'antiphase';

      var condStr;
      if (!isAnti) {
        condStr =
          mf.sym('Δr') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(mf.sym('k') + mf.sym('λ'), 'teal') +
          ' <span class="math-cond">加强（同相源）</span>';
      } else {
        condStr =
          mf.sym('Δr') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight('(' + mf.sym('k') + ' ' + mf.op('+') + ' ' + mf.frac('<span class="num">1</span>', '<span class="num">2</span>') + ')' + mf.sym('λ'), 'teal') +
          ' <span class="math-cond">加强（反相源）</span>';
      }

      var deltaTone =
        evalRes.zoneType === 'constructive'
          ? 'teal'
          : evalRes.zoneType === 'destructive'
            ? 'crimson'
            : 'amber';

      var probeClause =
        mf.sym('Δr') +
        ' ' +
        mf.op('=') +
        ' |' +
        mf.sym('r', '1') +
        ' ' +
        mf.op('−') +
        ' ' +
        mf.sym('r', '2') +
        '| ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(evalRes.deltaRLambda, 2) + ' ' + mf.sym('λ'), deltaTone);

      var ampClause =
        mf.sym('A', 'P') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(evalRes.resultantAmp, 2) + ' ' + mf.unit('cm'), deltaTone);

      return '<span class="math-expr">' + clause(condStr) + sep() + clause(probeClause) + sep() + clause(ampClause) + '</span>';
    }

    /**
     * Module 2 live formula strip:
     * Shows coherence condition f1 = f2, Δφ(t), or beat frequency Δf = |f1 - f2|.
     */
    function formatCoherenceEquation(evalRes) {
      var mf = getMF();
      if (!mf || !evalRes || !evalRes.params) return '';
      var p = evalRes.params;

      if (p.isCoherent) {
        var c1 =
          mf.sym('f', '1') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.sym('f', '2') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(p.f1, 2) + ' ' + mf.unit('Hz'), 'teal');
        var c2 =
          mf.sym('Δφ', '0') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(mf.formatPhasePi(p.deltaPhi0), 'blue') +
          ' <span class="math-cond">恒定</span>';
        var c3 =
          mf.sym('λ') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.frac(mf.sym('v'), mf.sym('f')) +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(p.lambda1, 2) + ' ' + mf.unit('m'), 'navy');
        return '<span class="math-expr">' + clause(c1) + sep() + clause(c2) + sep() + clause(c3) + '</span>';
      }

      var b1 =
        mf.sym('f', '1') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(p.f1, 2) + ' ' + mf.unit('Hz'), 'blue') +
        ' ' +
        mf.op('≠') +
        ' ' +
        mf.sym('f', '2') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(p.f2, 2) + ' ' + mf.unit('Hz'), 'crimson');
      var b2 =
        mf.sym('Δf') +
        ' ' +
        mf.op('=') +
        ' |' +
        mf.sym('f', '1') +
        ' ' +
        mf.op('−') +
        ' ' +
        mf.sym('f', '2') +
        '| ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(p.df, 2) + ' ' + mf.unit('Hz'), 'amber');
      var b3 =
        mf.sym('T', '拍') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.frac('<span class="num">1</span>', mf.sym('Δf')) +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(p.beatPeriod, 2) + ' ' + mf.unit('s'), 'crimson');
      return '<span class="math-expr">' + clause(b1) + sep() + clause(b2) + sep() + clause(b3) + '</span>';
    }

    /**
     * Module 3 live formula strip:
     * Shows λ/a ratio, diffraction condition, and first diffraction half-angle.
     */
    function formatSingleSlitEquation(params) {
      var mf = getMF();
      if (!mf || !params) return '';
      var ratioTone =
        params.regime === 'significant' ? 'teal' : params.regime === 'geometric' ? 'crimson' : 'amber';

      var c1 =
        mf.frac(mf.sym('λ'), mf.sym('a')) +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.frac(numSpan(params.lambda, 2), numSpan(params.slitWidth, 2)) +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(params.ratio, 2), ratioTone);

      var c2;
      if (params.ratio >= 1.0) {
        c2 =
          mf.sym('λ') +
          ' ' +
          mf.op('≥') +
          ' ' +
          mf.sym('a') +
          ' <span class="math-cond">全向明显衍射（无一级暗纹）</span>';
      } else {
        c2 =
          mf.fn('sin') +
          mf.sym('θ', '1') +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.frac(mf.sym('λ'), mf.sym('a')) +
          ' ' +
          mf.op('⇒') +
          ' ' +
          mf.sym('θ', '1') +
          ' ' +
          mf.op('≈') +
          ' ' +
          mf.highlight(numSpan(params.firstMinAngleDeg, 1) + mf.unit('°'), 'blue');
      }

      var c3 =
        mf.sym('v') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.frac(mf.sym('λ'), mf.sym('T')) +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(params.speed, 2) + ' ' + mf.unit('m/s'), 'navy');

      return '<span class="math-expr">' + clause(c1) + sep() + clause(c2) + sep() + clause(c3) + '</span>';
    }

    /**
     * Module 4 live formula strip:
     * Obstacle mode -> λ/b ratio; Double-slit mode -> Δy ≈ Lλ/d and λ/a envelope ratio.
     */
    function formatSynthesisEquation(params) {
      var mf = getMF();
      if (!mf || !params) return '';

      if (params.submode === 'obstacle') {
        var obsRatio = params.lambda / params.obstacleWidth;
        var tone = obsRatio >= 0.85 ? 'teal' : obsRatio < 0.35 ? 'crimson' : 'amber';
        var o1 =
          mf.frac(mf.sym('λ'), mf.sym('b')) +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.frac(numSpan(params.lambda, 2), numSpan(params.obstacleWidth, 2)) +
          ' ' +
          mf.op('=') +
          ' ' +
          mf.highlight(numSpan(obsRatio, 2), tone);
        var o2 =
          obsRatio >= 0.85
            ? '<span class="math-cond">障碍物尺度与波长相当或更小：波明显绕过障碍物</span>'
            : obsRatio < 0.35
              ? '<span class="math-cond">障碍物远大于波长：后方出现清晰静水阴影区</span>'
              : '<span class="math-cond">波沿障碍物上下边缘部分绕入阴影区</span>';
        return '<span class="math-expr">' + clause(o1) + sep() + clause(o2) + '</span>';
      }

      var d1 =
        mf.sym('Δy') +
        ' ' +
        mf.op('≈') +
        ' ' +
        mf.frac(mf.sym('L') + mf.sym('λ'), mf.sym('d')) +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(params.fringeSpacing, 2) + ' ' + mf.unit('m'), 'blue');
      var d2 =
        mf.frac(mf.sym('λ'), mf.sym('a')) +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(params.lambda / params.slitWidth, 2), 'teal') +
        ' <span class="math-cond">单缝衍射张角</span>';
      var d3 =
        mf.sym('d') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(params.slitSep, 1) + ' ' + mf.unit('m'), 'navy') +
        '，' +
        mf.sym('a') +
        ' ' +
        mf.op('=') +
        ' ' +
        mf.highlight(numSpan(params.slitWidth, 1) + ' ' + mf.unit('m'), 'navy');
      return '<span class="math-expr">' + clause(d1) + sep() + clause(d2) + sep() + clause(d3) + '</span>';
    }

    return Object.freeze({
      formatInterferenceEquation: formatInterferenceEquation,
      formatCoherenceEquation: formatCoherenceEquation,
      formatSingleSlitEquation: formatSingleSlitEquation,
      formatSynthesisEquation: formatSynthesisEquation
    });
  }
);
