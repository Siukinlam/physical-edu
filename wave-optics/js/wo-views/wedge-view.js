/**
 * Module 2 View Renderer: Air-Wedge Interference & Surface Flatness Inspection.
 * Synchronized vertical layout:
 *   Top    - Magnified cross-section of upper standard flat glass, air wedge, spacer H,
 *            and lower workpiece with draggable concave/convex defect.
 *   Bottom - Top-down darkroom 2D interference fringes (ImageData via offscreen canvas)
 *            aligned 1:1 horizontally with cross-section, plus toggleable equal-thickness contour.
 * Classic <script defer> UMD attaching to window.EduWoLab.Views.wedge.
 */
(function (root, factory) {
  var api = factory(
    root && root.EduWoLab ? root.EduWoLab.Physics : null,
    root && root.EduWaveLab ? root.EduWaveLab.CanvasUtils : null
  );
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.EduWoLab = root.EduWoLab || {};
    root.EduWoLab.Views = root.EduWoLab.Views || {};
    root.EduWoLab.Views.wedge = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function (PhysicsDep, CUDep) {
    'use strict';

    var CANVAS_ID = 'canvas-wo-wedge';
    var lastGeo = null;
    var hoverDefect = false;
    var draggingDefect = false;
    var offscreen = null;

    function getDeps() {
      var g = typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null;
      return {
        P: PhysicsDep || (g && g.EduWoLab ? g.EduWoLab.Physics : null),
        CU: CUDep || (g && g.EduWaveLab ? g.EduWaveLab.CanvasUtils : null)
      };
    }

    function ensureOffscreen(w, h) {
      if (typeof document === 'undefined') return null;
      if (!offscreen) offscreen = document.createElement('canvas');
      if (offscreen.width !== w || offscreen.height !== h) {
        offscreen.width = w;
        offscreen.height = h;
      }
      return offscreen;
    }

    function roundedRect(ctx, x, y, w, h, r) {
      var rad = Math.max(0, Math.min(r, w / 2, h / 2));
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.arcTo(x + w, y, x + w, y + h, rad);
      ctx.arcTo(x + w, y + h, x, y + h, rad);
      ctx.arcTo(x, y + h, x, y, rad);
      ctx.arcTo(x, y, x + w, y, rad);
      ctx.closePath();
    }

    function drawPanelCard(ctx, rect, title, dark) {
      ctx.save();
      roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
      ctx.fillStyle = dark ? '#0B1120' : '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = dark ? '#1E293B' : '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.stroke();

      if (title) {
        ctx.fillStyle = dark ? 'rgba(226, 232, 240, 0.88)' : '#334155';
        ctx.font = '700 11px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(title, rect.x + 12, rect.y + 8);
      }
      ctx.restore();
    }

    function computeLayout(W, H) {
      var compact = W < 620;
      var pad = compact ? 10 : 14;
      var gap = compact ? 8 : 11;
      var availW = W - pad * 2;
      var availH = H - pad * 2 - gap;
      var topH = Math.round(availH * 0.45);
      var botH = availH - topH;

      var topRect = { x: pad, y: pad, w: availW, h: topH };
      var botRect = { x: pad, y: pad + topH + gap, w: availW, h: botH };

      var innerX = pad + (compact ? 22 : 42);
      var innerW = Math.max(120, availW - (compact ? 48 : 88));

      return {
        compact: compact,
        topRect: topRect,
        botRect: botRect,
        innerX: innerX,
        innerW: innerW,
        fringeY: botRect.y + 30,
        fringeH: Math.max(60, botRect.h - 46)
      };
    }

    function render(canvas, state, options) {
      var deps = getDeps();
      var P = deps.P;
      var CU = deps.CU;
      if (!canvas || !P || !CU) return;
      var opts = options || {};
      var p = P.sanitizeWedgeParams(state.wedge);
      var setup = CU.setupHiDPICanvas(canvas, opts.layout || {});
      if (!setup || !setup.ctx || setup.skipped || setup.cssWidth <= 0 || setup.cssHeight <= 0) return;
      var ctx = setup.ctx;
      var W = setup.cssWidth;
      var H = setup.cssHeight;

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 0, W, H);

      var geo = computeLayout(W, H);
      lastGeo = geo;

      drawPanelCard(
        ctx,
        geo.topRect,
        '侧面剖视放大 · 上标准平晶与下待测工件（可左右拖动缺陷位置）',
        false
      );
      drawPanelCard(
        ctx,
        geo.botRect,
        '俯视暗室干涉条纹 · 同一条纹空气膜厚度 d 相等',
        true
      );

      var x0 = geo.innerX;
      var w = geo.innerW;
      var spacingMm = P.wedgeFringeSpacingMm(p);

      /* ---- Top: Cross-section schematic ---- */
      var baseLineY = geo.topRect.y + geo.topRect.h - 32;
      var maxGapPx = Math.min(54, geo.topRect.h * 0.30);
      var gapScale = maxGapPx / Math.max(1.5, p.spacerUm);
      var spacerPx = p.spacerUm * gapScale;
      var plateThick = Math.max(14, Math.min(22, geo.topRect.h * 0.14));

      // Apex (left) -> Spacer (right) upper flat glass
      var yUpperApex = baseLineY - spacerPx; // Wait: wedge apex touches at left (y=baseLineY)!
      var yUpperLeft = baseLineY;
      var yUpperRight = baseLineY - spacerPx;
      // Angle of tilt for top plate
      function upperBottomY(xNorm) {
        return yUpperLeft + (yUpperRight - yUpperLeft) * xNorm;
      }

      // Compute lower workpiece surface y (shows defect clearly along center slice y=0 or dual slice)
      function lowerTopY(xNorm, sliceY) {
        var dLocalNm = P.wedgeGapNm(xNorm, sliceY, p);
        var dLocalUm = dLocalNm / 1000;
        var baseTop = upperBottomY(xNorm);
        return baseTop + dLocalUm * gapScale;
      }

      ctx.save();
      // Air wedge fill between upperBottom and lowerTop
      var sliceSamples = 120;
      ctx.beginPath();
      ctx.moveTo(x0, upperBottomY(0));
      ctx.lineTo(x0 + w, upperBottomY(1));
      for (var i = sliceSamples; i >= 0; i -= 1) {
        var u = i / sliceSamples;
        var sy = p.defectType === 'both' ? -0.44 : 0;
        ctx.lineTo(x0 + u * w, lowerTopY(u, sy));
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
      ctx.fill();

      // Lower workpiece solid block (use top slice y=-0.44 in 'both' mode so cross-section shows concave; dashed outline for convex)
      var mainSlice = p.defectType === 'both' ? -0.44 : 0;
      ctx.beginPath();
      ctx.moveTo(x0, geo.topRect.y + geo.topRect.h - 10);
      ctx.lineTo(x0, lowerTopY(0, mainSlice));
      for (var j = 1; j <= sliceSamples; j += 1) {
        var uj = j / sliceSamples;
        ctx.lineTo(x0 + uj * w, lowerTopY(uj, mainSlice));
      }
      ctx.lineTo(x0 + w, geo.topRect.y + geo.topRect.h - 10);
      ctx.closePath();
      var metalGrad = ctx.createLinearGradient(0, baseLineY - 12, 0, geo.topRect.y + geo.topRect.h - 8);
      metalGrad.addColorStop(0, '#CBD5E1');
      metalGrad.addColorStop(1, '#94A3B8');
      ctx.fillStyle = metalGrad;
      ctx.fill();

      // Workpiece top interfering surface highlight
      ctx.beginPath();
      for (var k = 0; k <= sliceSamples; k += 1) {
        var uk = k / sliceSamples;
        var yk = lowerTopY(uk, mainSlice);
        if (k === 0) ctx.moveTo(x0, yk);
        else ctx.lineTo(x0 + uk * w, yk);
      }
      ctx.strokeStyle = '#0F766E';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // In 'both' mode overlay convex slice as dashed crimson outline
      if (p.defectType === 'both') {
        ctx.beginPath();
        ctx.setLineDash([4, 3]);
        for (var m = 0; m <= sliceSamples; m += 1) {
          var um = m / sliceSamples;
          var ym = lowerTopY(um, 0.44);
          if (m === 0) ctx.moveTo(x0, ym);
          else ctx.lineTo(x0 + um * w, ym);
        }
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Upper standard glass plate
      ctx.beginPath();
      ctx.moveTo(x0, yUpperLeft);
      ctx.lineTo(x0 + w, yUpperRight);
      ctx.lineTo(x0 + w, yUpperRight - plateThick);
      ctx.lineTo(x0, yUpperLeft - plateThick);
      ctx.closePath();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
      ctx.fill();
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Emphasize upper plate bottom interfering surface
      ctx.beginPath();
      ctx.moveTo(x0, yUpperLeft);
      ctx.lineTo(x0 + w, yUpperRight);
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Right-end spacer foil (thickness H)
      var spacerW = 10;
      ctx.fillStyle = '#475569';
      ctx.fillRect(x0 + w - spacerW, yUpperRight, spacerW, spacerPx);
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 10px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('垫片 H = ' + p.spacerUm.toFixed(1) + ' μm', x0 + w - 78, yUpperRight - plateThick - 12);

      // Left apex label
      ctx.beginPath();
      ctx.arc(x0, yUpperLeft, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#0F172A';
      ctx.fill();
      ctx.textAlign = 'left';
      ctx.fillText('劈棱 (d = 0 暗纹)', x0 + 2, yUpperLeft + 18);

      // Surface labels if enabled
      if (p.showSurfaceLabels) {
        ctx.font = '600 10px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
        ctx.fillStyle = '#B45309';
        ctx.textAlign = 'center';
        ctx.fillText('① 上板下表面（无半波损失）', x0 + w * 0.26, upperBottomY(0.26) - plateThick - 10);
        ctx.fillStyle = '#0F766E';
        ctx.fillText('② 下板上表面（有半波损失 +λ/2）', x0 + w * 0.72, baseLineY + 18);
      }

      // Draggable defect vertical guide & badge
      if (p.defectType !== 'flat') {
        var defCanvasX = x0 + p.defectX * w;
        var defY = lowerTopY(p.defectX, mainSlice);
        CU.drawDashedGuide(ctx, defCanvasX, geo.topRect.y + 26, defCanvasX, geo.botRect.y + geo.botRect.h - 14, {
          color: 'rgba(217, 119, 6, 0.55)',
          dash: [4, 4],
          lineWidth: 1.3
        });

        ctx.beginPath();
        ctx.arc(defCanvasX, defY, draggingDefect || hoverDefect ? 7 : 5.5, 0, Math.PI * 2);
        ctx.fillStyle = p.defectType === 'convex' ? '#DC2626' : '#D97706';
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        var defText =
          p.defectType === 'concave'
            ? '凹陷（h = +' + p.defectHalfLam.toFixed(1) + '·λ/2）'
            : p.defectType === 'convex'
              ? '凸起（h = -' + p.defectHalfLam.toFixed(1) + '·λ/2）'
              : '上凹(+)/下凸(-)';
        ctx.fillStyle = '#92400E';
        ctx.font = '700 10px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(defText, defCanvasX, Math.max(geo.topRect.y + 30, upperBottomY(p.defectX) - plateThick - 24));
      }
      ctx.restore();

      /* ---- Bottom: Darkroom 2D Interference Fringe Map ---- */
      var osW = Math.max(24, Math.min(420, Math.round(w)));
      var osH = Math.max(24, Math.min(200, Math.round(geo.fringeH)));
      var oc = ensureOffscreen(osW, osH);
      if (oc) {
        var octx = oc.getContext('2d');
        var img = octx.createImageData(osW, osH);
        var data = img.data;
        var baseColor = P.wavelengthToRgb(p.lambdaNm);

        for (var row = 0; row < osH; row += 1) {
          var yNorm = -1 + (2 * row) / Math.max(1, osH - 1);
          var rowOff = row * osW * 4;
          for (var col = 0; col < osW; col += 1) {
            var xNorm = col / Math.max(1, osW - 1);
            var ev = P.evalWedgePoint(xNorm, yNorm, p);
            var bri = Math.pow(ev.relIntensity, 0.70);
            var idx = rowOff + col * 4;
            data[idx] = Math.round(baseColor.r * bri);
            data[idx + 1] = Math.round(baseColor.g * bri);
            data[idx + 2] = Math.round(baseColor.b * bri);
            data[idx + 3] = 255;
          }
        }
        octx.putImageData(img, 0, 0);

        ctx.save();
        roundedRect(ctx, x0, geo.fringeY, w, geo.fringeH, 6);
        ctx.clip();
        ctx.drawImage(oc, x0, geo.fringeY, w, geo.fringeH);
        ctx.restore();
      }

      // Frame border
      ctx.save();
      roundedRect(ctx, x0, geo.fringeY, w, geo.fringeH, 6);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Highlight equal-thickness contour line if enabled
      if (p.showContour) {
        var targetDNm = p.contourOrder * (p.lambdaNm * 0.5);
        var contourPts = P.traceEqualThicknessContour(targetDNm, p, 96);
        if (contourPts.length >= 2) {
          ctx.beginPath();
          for (var ci = 0; ci < contourPts.length; ci += 1) {
            var pt = contourPts[ci];
            var cx = x0 + pt.xNorm * w;
            var cy = geo.fringeY + ((pt.yNorm + 1) * 0.5) * geo.fringeH;
            if (ci === 0) ctx.moveTo(cx, cy);
            else ctx.lineTo(cx, cy);
          }
          ctx.strokeStyle = '#FBBF24';
          ctx.lineWidth = 2.4;
          ctx.stroke();

          var midPt = contourPts[Math.floor(contourPts.length * 0.14)];
          var cText = '等厚线 k=' + p.contourOrder + '（d=' + Math.round(targetDNm) + 'nm）';
          ctx.font = '700 10px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
          var ctw = ctx.measureText(cText).width;
          var clx = Math.min(x0 + w - ctw - 16, Math.max(x0 + 6, x0 + midPt.xNorm * w + 6));
          var cly = geo.fringeY + 6;
          roundedRect(ctx, clx, cly, ctw + 12, 18, 4);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = '#FDE68A';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(cText, clx + 6, cly + 9.5);
        }
      }

      // Side split labels in 'both' mode
      if (p.defectType === 'both') {
        ctx.font = '700 10px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        [
          { text: '上半区：凹陷 → 向左（劈棱）弯', cy: geo.fringeY + geo.fringeH * 0.25 },
          { text: '下半区：凸起 → 向右（厚端）弯', cy: geo.fringeY + geo.fringeH * 0.75 }
        ].forEach(function (lbl) {
          var lw2 = ctx.measureText(lbl.text).width;
          roundedRect(ctx, x0 + 6, lbl.cy - 9, lw2 + 12, 18, 4);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
          ctx.fill();
          ctx.fillStyle = 'rgba(248, 250, 252, 0.96)';
          ctx.fillText(lbl.text, x0 + 12, lbl.cy + 0.5);
        });
      }

      // Bottom scale & rule hint
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '600 9.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('← 劈棱 (薄)', x0, geo.fringeY + geo.fringeH + 11);
      ctx.textAlign = 'center';
      ctx.fillText('相邻暗纹间距 Δl = ' + spacingMm.toFixed(2) + ' mm', x0 + w * 0.5, geo.fringeY + geo.fringeH + 11);
      ctx.textAlign = 'right';
      ctx.fillText('垫片端 (厚) →', x0 + w, geo.fringeY + geo.fringeH + 11);
      ctx.restore();
    }

    function hitDefectArea(x, y) {
      if (!lastGeo) return false;
      return x >= lastGeo.innerX && x <= lastGeo.innerX + lastGeo.innerW && y >= lastGeo.topRect.y && y <= lastGeo.botRect.y + lastGeo.botRect.h;
    }

    function xToDefectX(x) {
      if (!lastGeo) return null;
      return Math.max(0.25, Math.min(0.78, (x - lastGeo.innerX) / lastGeo.innerW));
    }

    function handlePointerDown(x, y, onChange) {
      if (!hitDefectArea(x, y)) return false;
      draggingDefect = true;
      var dx = xToDefectX(x);
      if (dx !== null && typeof onChange === 'function') onChange({ defectX: dx });
      return true;
    }

    function handlePointerMove(x, y, onChange) {
      hoverDefect = hitDefectArea(x, y);
      if (!draggingDefect) return { cursor: hoverDefect ? 'ew-resize' : 'default' };
      var dx = xToDefectX(x);
      if (dx !== null && typeof onChange === 'function') onChange({ defectX: dx });
      return { cursor: 'ew-resize' };
    }

    function handlePointerUp() {
      var was = draggingDefect;
      draggingDefect = false;
      return was;
    }

    return Object.freeze({
      CANVAS_ID: CANVAS_ID,
      render: render,
      handlePointerDown: handlePointerDown,
      handlePointerMove: handlePointerMove,
      handlePointerUp: handlePointerUp,
      isDragging: function () { return draggingDefect; }
    });
  }
);
