/**
 * Module 4 View Renderer: Finite-Slit Diffraction Envelope, Blocking One Slit & Missing Orders.
 * Supports 3 modes:
 *   - 'double': Real Fraunhofer double-slit fringes I = I0 cos²(α) sinc²(β) + teal envelope + missing-order markers
 *   - 'single': Blocking one slit -> I_single = (I0/4) sinc²(β) proving central peak drops to 1/4 & fine fringes vanish
 *   - 'compare': Vertically stacked darkroom strips comparing Double-Slit vs Single-Slit side-by-side (Gaokao favorite!)
 * Classic <script defer> UMD attaching to window.EduDsLab.Views.envelope.
 */
(function (root, factory) {
  var api = factory(
    root && root.EduDsLab ? root.EduDsLab.Physics : null,
    root && root.EduWaveLab ? root.EduWaveLab.CanvasUtils : null
  );
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.EduDsLab = root.EduDsLab || {};
    root.EduDsLab.Views = root.EduDsLab.Views || {};
    root.EduDsLab.Views.envelope = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function (PhysicsDep, CUDep) {
    'use strict';

    var CANVAS_ID = 'canvas-ds-envelope';

    function getDeps() {
      var g = typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null;
      return {
        P: PhysicsDep || (g && g.EduDsLab ? g.EduDsLab.Physics : null),
        CU: CUDep || (g && g.EduWaveLab ? g.EduWaveLab.CanvasUtils : null)
      };
    }

    function roundedRect(ctx, x, y, w, h, r) {
      var rad = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.arcTo(x + w, y, x + w, y + h, rad);
      ctx.arcTo(x + w, y + h, x, y + h, rad);
      ctx.arcTo(x, y + h, x, y, rad);
      ctx.arcTo(x, y, x + w, y, rad);
      ctx.closePath();
    }

    function drawFringeStrip(ctx, x, y, w, h, p, stripKind, label, P, CU) {
      var rgb = p.colorRgb;
      var halfMm = P.SCREEN_HALF_MM;

      ctx.save();
      roundedRect(ctx, x, y, w, h, 8);
      ctx.fillStyle = '#090D16';
      ctx.fill();
      ctx.clip();

      var x0 = Math.floor(x);
      var x1 = Math.ceil(x + w);
      for (var px = x0; px <= x1; px += 1) {
        var xMm = -halfMm + ((px - x) / w) * (2 * halfMm);
        var val = P.evaluateEnvelopeIntensity(p, xMm);
        var I;
        if (stripKind === 'double') {
          I = val.doubleI;
        } else if (stripKind === 'singleTrue') {
          // Authentic 1/4 peak brightness drop with subtle gamma so side lobes remain faintly perceptible
          I = val.singleI;
        } else {
          // Normalized single-slit pattern for morphological comparison (wide central peak + narrow dim side peaks)
          I = val.singleNormI;
        }
        var g = Math.pow(Math.max(0, Math.min(1, I)), 0.56);
        var r = Math.round(9 + g * (rgb.r - 9));
        var gr = Math.round(13 + g * (rgb.g - 13));
        var b = Math.round(22 + g * (rgb.b - 22));
        ctx.fillStyle = 'rgb(' + r + ',' + gr + ',' + b + ')';
        ctx.fillRect(px, y, 1.5, h);
      }

      // Badge top-left
      ctx.font = CU.buildUiFont(10.3, true);
      var tw = ctx.measureText(label).width;
      roundedRect(ctx, x + 8, y + 6, Math.min(w - 16, tw + 16), 19, 999);
      ctx.fillStyle = 'rgba(9, 13, 22, 0.80)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 0.85;
      ctx.stroke();
      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x + 16, y + 16);
      ctx.restore();
    }

    function render(canvas, state, layout) {
      var deps = getDeps();
      var P = deps.P;
      var CU = deps.CU;
      if (!canvas || !P || !CU) return null;

      var setup = CU.setupHiDPICanvas(canvas, layout || {});
      if (!setup || !setup.ctx || setup.cssWidth <= 0 || setup.cssHeight <= 0) {
        return { skipped: true, labelBoxes: [] };
      }

      var ctx = setup.ctx;
      var W = setup.cssWidth;
      var H = setup.cssHeight;
      var tracker = CU.createLabelTracker();
      var modState = state && state.envelope ? state.envelope : state || {};
      var p = P.sanitizeEnvelopeParams(modState);

      var pad = W < 540 ? 10 : 14;
      var gap = 10;
      var stripX = pad;
      var stripW = W - pad * 2;
      var halfMm = P.SCREEN_HALF_MM;
      var toX = function (xMm) { return stripX + ((xMm + halfMm) / (2 * halfMm)) * stripW; };

      ctx.fillStyle = '#FAFBFC';
      ctx.fillRect(0, 0, W, H);

      var plotTop;
      var availH = H - pad * 2;
      if (p.mode === 'compare') {
        var sH = Math.round(availH * 0.21);
        drawFringeStrip(
          ctx, stripX, pad, stripW, sH, p, 'double',
          '双缝干涉条纹（等宽等间距 Δx = ' + p.deltaXMm.toFixed(2) + ' mm · 受单缝包络调制）',
          P, CU
        );
        drawFringeStrip(
          ctx, stripX, pad + sH + 6, stripW, sH, p, 'singleNorm',
          '单缝衍射条纹（中央最宽最亮 w₀ = ' + p.centralDiffWidthMm.toFixed(2) + ' mm · 两侧急剧变暗）',
          P, CU
        );
        plotTop = pad + sH * 2 + 6 + gap;
      } else if (p.mode === 'single') {
        var sH1 = Math.round(availH * 0.30);
        drawFringeStrip(
          ctx, stripX, pad, stripW, sH1, p, 'singleTrue',
          '已遮住一条缝 → 单缝衍射图样（中央峰值光强降为双缝时的 1/4）',
          P, CU
        );
        plotTop = pad + sH1 + gap;
      } else {
        var sH2 = Math.round(availH * 0.30);
        drawFringeStrip(
          ctx, stripX, pad, stripW, sH2, p, 'double',
          '真实双缝干涉光学条纹（d/a = ' + p.ratioDA.toFixed(2) + (p.isExactMissing ? ' · 出现整数倍缺级！' : '') + '）',
          P, CU
        );
        plotTop = pad + sH2 + gap;
      }

      // Bottom synchronized Fraunhofer Intensity Plot
      var plotH = Math.max(96, H - pad - plotTop);
      ctx.save();
      roundedRect(ctx, stripX, plotTop, stripW, plotH, 9);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.10)';
      ctx.lineWidth = 1;
      ctx.stroke();

      var innerL = stripX + 34;
      var innerR = stripX + stripW - 14;
      var innerTop = plotTop + 26;
      var innerBot = plotTop + plotH - 22;
      var xScale = CU.createLinearScale(-halfMm, halfMm, innerL, innerR);
      var yScale = CU.createLinearScale(0, 1.08, innerBot, innerTop);

      // Subtle horizontal grid at I = 0.25, 0.50, 1.00
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 0.85;
      var yTicks = [0.25, 0.5, 1.0];
      ctx.font = CU.buildUiFont(9, true);
      ctx.fillStyle = '#64748B';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (var yi = 0; yi < yTicks.length; yi += 1) {
        var gy = yScale(yTicks[yi]);
        ctx.beginPath();
        ctx.moveTo(innerL, gy);
        ctx.lineTo(innerR, gy);
        ctx.stroke();
        ctx.fillText(yTicks[yi] === 1 ? 'I₀' : yTicks[yi] === 0.25 ? 'I₀/4' : '0.5', innerL - 5, gy);
      }

      // Baseline I = 0 and center axis x = 0
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(innerL, innerBot);
      ctx.lineTo(innerR, innerBot);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(100, 116, 139, 0.30)';
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(xScale(0), innerTop);
      ctx.lineTo(xScale(0), innerBot);
      ctx.stroke();
      ctx.setLineDash([]);

      var samples = 340;
      var ptsDouble = [];
      var ptsEnv = [];
      var ptsSingleTrue = [];

      for (var i = 0; i <= samples; i += 1) {
        var xMm = -halfMm + (i / samples) * (2 * halfMm);
        var val = P.evaluateEnvelopeIntensity(p, xMm);
        var cx = xScale(xMm);
        ptsDouble.push([cx, yScale(val.doubleI)]);
        ptsEnv.push([cx, yScale(val.envelope)]);
        ptsSingleTrue.push([cx, yScale(val.singleI)]);
      }

      var rgb = p.colorRgb;
      if (p.mode === 'single') {
        // Ghost reference of double-slit peak height (I0)
        CU.drawCurve(ctx, ptsDouble, { color: 'rgba(148, 163, 184, 0.42)', lineWidth: 1.2, dash: [3, 3] });
        CU.drawCurve(ctx, ptsSingleTrue, {
          color: p.inkCss,
          lineWidth: 2.3,
          fillColor: 'rgba(' + rgb.r + ',' + rgb.g + ',' + rgb.b + ', 0.24)',
          fillBaselineY: innerBot
        });
      } else {
        if (p.showEnvelope) {
          CU.drawCurve(ctx, ptsEnv, { color: '#0D9488', lineWidth: 1.75, dash: [6, 4] });
        }
        CU.drawCurve(ctx, ptsDouble, {
          color: p.inkCss,
          lineWidth: 2.1,
          fillColor: 'rgba(' + rgb.r + ',' + rgb.g + ',' + rgb.b + ', 0.20)',
          fillBaselineY: innerBot
        });

        // Missing-Order Callouts (k = ±d/a, ±2d/a)
        if (p.showMissingOrders && p.isExactMissing && p.missingOrders.length > 0) {
          for (var mi = 0; mi < p.missingOrders.length; mi += 1) {
            var mo = p.missingOrders[mi];
            var mx = xScale(mo.xMm);
            var my = yScale(0);
            ctx.beginPath();
            ctx.arc(mx, my, 5, 0, 2 * Math.PI);
            ctx.fillStyle = '#FFFFFF';
            ctx.fill();
            ctx.strokeStyle = '#E11D48';
            ctx.lineWidth = 2;
            ctx.stroke();

            if (Math.abs(mo.k) === p.missingRatioInt) {
              var lbl = '缺级 k=' + (mo.k > 0 ? '+' : '') + mo.k;
              ctx.font = CU.buildUiFont(9.5, true);
              var lw = ctx.measureText(lbl).width + 10;
              var lx = Math.max(innerL + 2, Math.min(innerR - lw - 2, mx - lw / 2));
              var ly = innerBot - 26;
              roundedRect(ctx, lx, ly, lw, 17, 999);
              ctx.fillStyle = 'rgba(255, 241, 242, 0.96)';
              ctx.fill();
              ctx.strokeStyle = 'rgba(225, 29, 72, 0.35)';
              ctx.lineWidth = 1;
              ctx.stroke();
              ctx.fillStyle = '#BE123C';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(lbl, lx + lw / 2, ly + 8.8);
            }
          }
        }
      }

      // Header inside intensity card
      var compactEnv = W < 560;
      ctx.font = CU.buildUiFont(compactEnv ? 9.8 : 10.6, true);
      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      var titleText = compactEnv
        ? (p.mode === 'single' ? '单缝衍射光强 I单 = (I₀/4) sinc²β' : '双缝光强与单缝衍射包络')
        : p.mode === 'single'
          ? '遮住一缝后的单缝衍射光强 I单(x) = (I₀/4) sinc²(β)（灰虚线为原双缝参考）'
          : '双缝真实光强分布 I(x) = I₀ cos²(α) · sinc²(β)（青虚线为单缝衍射包络）';
      ctx.fillText(titleText, stripX + 12, plotTop + 7);

      // X-axis mm ticks
      ctx.font = CU.buildUiFont(9.2, true);
      ctx.fillStyle = '#64748B';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      for (var tMm = -10; tMm <= 10; tMm += 5) {
        ctx.fillText(tMm + ' mm', xScale(tMm), plotTop + plotH - 4);
      }
      ctx.restore();

      return {
        canvasId: CANVAS_ID,
        cssWidth: W,
        cssHeight: H,
        pixelWidth: setup.pixelWidth,
        pixelHeight: setup.pixelHeight,
        dpr: setup.dpr,
        skipped: false,
        labelBoxes: typeof tracker.boxes === 'function' ? tracker.boxes() : []
      };
    }

    return Object.freeze({
      canvasId: CANVAS_ID,
      render: render
    });
  }
);
