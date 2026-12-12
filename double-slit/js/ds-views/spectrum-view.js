/**
 * Module 2 View Renderer: White-Light 31-Wavelength Spectral Interference & Dual-Monochromatic Comparison.
 * White mode: Full-width photorealistic white-light fringe screen (central white k=0 + violet-inside/red-outside
 * rainbow orders), stacked Violet (420nm) / Green (532nm) / Red (650nm) alignment strips, and synchronized
 * RGB intensity curves with draggable horizontal inspection cursor x.
 * Dual-mono mode: Side-by-side vertically stacked darkroom screens for λ_A vs λ_B on identical x-scale
 * with Δx brackets and overlaid I_A(x) / I_B(x) intensity plots.
 * Classic <script defer> UMD attaching to window.EduDsLab.Views.spectrum.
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
    root.EduDsLab.Views.spectrum = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function (PhysicsDep, CUDep) {
    'use strict';

    var CANVAS_ID = 'canvas-ds-spectrum';
    var lastGeo = null;
    var draggingCursor = false;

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

    function drawMonoStrip(ctx, x, y, w, h, lambdaNm, dMm, lM, halfMm, label, deltaXMm, showOrders, CU, P) {
      var rgb = P.wavelengthToRgb(lambdaNm);
      ctx.save();
      roundedRect(ctx, x, y, w, h, 7);
      ctx.fillStyle = '#090D16';
      ctx.fill();
      ctx.clip();

      var x0 = Math.floor(x);
      var x1 = Math.ceil(x + w);
      for (var px = x0; px <= x1; px += 1) {
        var xMm = -halfMm + ((px - x) / w) * (2 * halfMm);
        var c = Math.cos((Math.PI * xMm) / deltaXMm);
        var g = Math.pow(c * c, 0.66);
        var r = Math.round(9 + g * (rgb.r - 9));
        var gr = Math.round(13 + g * (rgb.g - 13));
        var b = Math.round(22 + g * (rgb.b - 22));
        ctx.fillStyle = 'rgb(' + r + ',' + gr + ',' + b + ')';
        ctx.fillRect(px, y, 1.5, h);
      }

      // Label badge top-left
      ctx.font = CU.buildUiFont(10.2, true);
      var tw = ctx.measureText(label).width;
      roundedRect(ctx, x + 8, y + 6, tw + 14, 18, 999);
      ctx.fillStyle = 'rgba(9, 13, 22, 0.78)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.20)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x + 15, y + 15.5);

      // Optional k = 0, +1 tick marks
      if (showOrders) {
        var cx0 = x + w * 0.5;
        var cx1 = x + ((deltaXMm + halfMm) / (2 * halfMm)) * w;
        if (cx1 < x + w - 16) {
          var by = y + h - 10;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(cx0, by - 4);
          ctx.lineTo(cx0, by + 3);
          ctx.moveTo(cx0, by);
          ctx.lineTo(cx1, by);
          ctx.moveTo(cx1, by - 4);
          ctx.lineTo(cx1, by + 3);
          ctx.stroke();
          ctx.font = CU.buildUiFont(9.4, true);
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText('Δx=' + deltaXMm.toFixed(2) + 'mm', (cx0 + cx1) * 0.5, by - 2);
        }
      }
      ctx.restore();
    }

    function drawWhiteStrip(ctx, x, y, w, h, p, halfMm, CU, P) {
      ctx.save();
      roundedRect(ctx, x, y, w, h, 8);
      ctx.fillStyle = '#090D16';
      ctx.fill();
      ctx.clip();

      var x0 = Math.floor(x);
      var x1 = Math.ceil(x + w);
      for (var px = x0; px <= x1; px += 1) {
        var xMm = -halfMm + ((px - x) / w) * (2 * halfMm);
        var c = P.evaluateWhiteLightRgb(p.dMm, p.lM, xMm);
        ctx.fillStyle = c.css;
        ctx.fillRect(px, y, 1.5, h);
      }

      // Header badge
      var title = w < 460
        ? '白光双缝干涉（中央白 · 内紫外红）'
        : '真实白光双缝干涉条纹（31 波长光谱合成：中央白亮纹 · 两侧内紫、外红）';
      ctx.font = CU.buildUiFont(10.5, true);
      var tw = ctx.measureText(title).width;
      roundedRect(ctx, x + 8, y + 6, Math.min(w - 16, tw + 16), 20, 999);
      ctx.fillStyle = 'rgba(9, 13, 22, 0.78)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, x + 16, y + 16.5);

      // Callout labels for central white & 1st order inner violet / outer red
      if (p.showOrders && w > 380) {
        var cxMid = x + w * 0.5;
        ctx.font = CU.buildUiFont(9.5, true);
        ctx.fillStyle = '#0F172A';
        var tagW = 58;
        roundedRect(ctx, cxMid - tagW / 2, y + h - 22, tagW, 16, 4);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('中央白纹 k=0', cxMid, y + h - 14);
      }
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
      var modState = state && state.spectrum ? state.spectrum : state || {};
      var p = P.sanitizeSpectrumParams(modState);

      var pad = W < 540 ? 10 : 14;
      var halfMm = P.SCREEN_HALF_MM;
      var stripLeft = pad;
      var stripW = W - pad * 2;

      var toCanvasX = function (xMm) { return stripLeft + ((xMm + halfMm) / (2 * halfMm)) * stripW; };
      var toWorldX = function (cx) { return -halfMm + ((cx - stripLeft) / stripW) * (2 * halfMm); };
      lastGeo = { left: stripLeft, w: stripW, top: pad, bot: H - pad, toCanvasX: toCanvasX, toWorldX: toWorldX };

      ctx.fillStyle = '#FAFBFC';
      ctx.fillRect(0, 0, W, H);

      var plotTop;
      var plotH;
      var gap = 8;
      var availH = H - pad * 2;

      if (p.mode === 'white') {
        var whiteH = Math.round(availH * 0.28);
        var subStripH = Math.round(availH * 0.105);
        var curY = pad;

        // 1. Photorealistic white-light fringe screen
        drawWhiteStrip(ctx, stripLeft, curY, stripW, whiteH, p, halfMm, CU, P);
        curY += whiteH + gap;

        // 2. Three aligned RGB decomposition strips (Violet 420 / Green 532 / Red 650)
        drawMonoStrip(ctx, stripLeft, curY, stripW, subStripH, 420, p.dMm, p.lM, halfMm, '紫光分量 420 nm', p.deltaXVioletMm, p.showOrders, CU, P);
        curY += subStripH + 5;
        drawMonoStrip(ctx, stripLeft, curY, stripW, subStripH, 532, p.dMm, p.lM, halfMm, '绿光分量 532 nm', p.deltaXGreenMm, p.showOrders, CU, P);
        curY += subStripH + 5;
        drawMonoStrip(ctx, stripLeft, curY, stripW, subStripH, 650, p.dMm, p.lM, halfMm, '红光分量 650 nm', p.deltaXRedMm, p.showOrders, CU, P);
        curY += subStripH + gap;

        plotTop = curY;
        plotH = Math.max(60, H - pad - plotTop);
      } else {
        // Dual monochromatic comparison
        var monoH = Math.round(availH * 0.27);
        var curY2 = pad;
        drawMonoStrip(
          ctx, stripLeft, curY2, stripW, monoH, p.lambdaANm, p.dMm, p.lM, halfMm,
          '光束 A：' + Math.round(p.lambdaANm) + ' nm（' + P.wavelengthName(p.lambdaANm) + '）',
          p.deltaXAMm, p.showOrders, CU, P
        );
        curY2 += monoH + gap;
        drawMonoStrip(
          ctx, stripLeft, curY2, stripW, monoH, p.lambdaBNm, p.dMm, p.lM, halfMm,
          '光束 B：' + Math.round(p.lambdaBNm) + ' nm（' + P.wavelengthName(p.lambdaBNm) + '）',
          p.deltaXBMm, p.showOrders, CU, P
        );
        curY2 += monoH + gap;
        plotTop = curY2;
        plotH = Math.max(76, H - pad - plotTop);
      }

      // Bottom synchronized intensity curve panel
      ctx.save();
      roundedRect(ctx, stripLeft, plotTop, stripW, plotH, 8);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.10)';
      ctx.lineWidth = 1;
      ctx.stroke();

      var innerTop = plotTop + 20;
      var innerBot = plotTop + plotH - 18;
      var yScale = CU.createLinearScale(0, 1.05, innerBot, innerTop);

      // Axis baseline & center x=0 line
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(stripLeft + 8, innerBot);
      ctx.lineTo(stripLeft + stripW - 8, innerBot);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(100, 116, 139, 0.30)';
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(toCanvasX(0), innerTop);
      ctx.lineTo(toCanvasX(0), innerBot);
      ctx.stroke();
      ctx.setLineDash([]);

      // Plot curves
      var samples = 240;
      function plotIntensityCurve(deltaXMm, color, lw, dash) {
        var pts = [];
        for (var i = 0; i <= samples; i += 1) {
          var xMm = -halfMm + (i / samples) * (2 * halfMm);
          var c = Math.cos((Math.PI * xMm) / deltaXMm);
          pts.push([toCanvasX(xMm), yScale(c * c)]);
        }
        CU.drawCurve(ctx, pts, { color: color, lineWidth: lw, dash: dash || null });
      }

      if (p.showRgbCurves) {
        if (p.mode === 'white') {
          plotIntensityCurve(p.deltaXVioletMm, '#6D28D9', 1.65);
          plotIntensityCurve(p.deltaXGreenMm, '#059669', 1.65);
          plotIntensityCurve(p.deltaXRedMm, '#DC2626', 1.85);
        } else {
          plotIntensityCurve(p.deltaXAMm, P.wavelengthToInkCss(p.lambdaANm), 2.1);
          plotIntensityCurve(p.deltaXBMm, P.wavelengthToInkCss(p.lambdaBNm), 2.0, [5, 3]);
        }
      }

      // Header inside intensity card
      var compactSpec = W < 540;
      ctx.font = CU.buildUiFont(compactSpec ? 9.6 : 10.2, true);
      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(
        compactSpec
          ? (p.mode === 'white' ? '光谱光强曲线' : '双单色光强对比')
          : p.mode === 'white'
            ? '各色光强叠加曲线（拖动竖直黄线查看任意位置光谱配色）'
            : '双单色光强分布对比（实线 A vs 虚线 B）',
        stripLeft + 10,
        plotTop + 5
      );

      // X-axis mm ticks
      ctx.font = CU.buildUiFont(9.3, true);
      ctx.fillStyle = '#64748B';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      for (var tick = -10; tick <= 10; tick += 5) {
        ctx.fillText(tick + ' mm', toCanvasX(tick), plotTop + plotH - 3);
      }
      ctx.restore();

      // Draggable vertical amber inspection cursor spanning ALL strips & curve!
      var curX = toCanvasX(p.cursorXMm);
      ctx.save();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(curX, pad);
      ctx.lineTo(curX, H - pad - 18);
      ctx.stroke();
      ctx.setLineDash([]);

      // Live color swatch pill parked cleanly in top-right of intensity card header (zero title overlap!)
      var swatchColor = p.mode === 'white' ? P.evaluateWhiteLightRgb(p.dMm, p.lM, p.cursorXMm).css : P.wavelengthToRgb(p.lambdaANm).css;
      var pillText = 'x = ' + (p.cursorXMm >= 0 ? '+' : '') + p.cursorXMm.toFixed(2) + ' mm';
      ctx.font = CU.buildUiFont(9.8, true);
      var pw = ctx.measureText(pillText).width + 26;
      var pxPill = stripLeft + stripW - pw - 8;
      var pyPill = plotTop + 3;
      roundedRect(ctx, pxPill, pyPill, pw, 18, 999);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(pxPill + 10, pyPill + 9, 4.5, 0, 2 * Math.PI);
      ctx.fillStyle = swatchColor;
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      ctx.fillStyle = '#B45309';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(pillText, pxPill + 18, pyPill + 9.5);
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

    function handlePointer(eventType, pt, state) {
      var deps = getDeps();
      var P = deps.P;
      if (!lastGeo || !P || !pt) return null;
      var inside = pt.x >= lastGeo.left && pt.x <= lastGeo.left + lastGeo.w && pt.y >= lastGeo.top && pt.y <= lastGeo.bot;

      if (eventType === 'down') {
        if (inside) {
          draggingCursor = true;
          var xm = Math.round(P.clamp(lastGeo.toWorldX(pt.x), -P.SCREEN_HALF_MM, P.SCREEN_HALF_MM) * 100) / 100;
          return { patch: { cursorXMm: xm }, cursor: 'ew-resize', captured: true };
        }
        return null;
      }
      if (eventType === 'move') {
        if (draggingCursor) {
          var xm2 = Math.round(P.clamp(lastGeo.toWorldX(pt.x), -P.SCREEN_HALF_MM, P.SCREEN_HALF_MM) * 100) / 100;
          return { patch: { cursorXMm: xm2 }, cursor: 'ew-resize', captured: true };
        }
        return { cursor: inside ? 'ew-resize' : 'default' };
      }
      if (eventType === 'up' || eventType === 'cancel' || eventType === 'leave') {
        var was = draggingCursor;
        draggingCursor = false;
        return { cursor: 'default', released: was };
      }
      return null;
    }

    return Object.freeze({
      canvasId: CANVAS_ID,
      render: render,
      handlePointer: handlePointer
    });
  }
);
