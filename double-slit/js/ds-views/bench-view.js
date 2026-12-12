/**
 * Module 1 View Renderer: Young's Double-Slit Optical Bench, Path Difference & Fringe Screen.
 * Left stage: Optical bench diagram (source -> single slit S -> double slits S1/S2 -> screen)
 * with medium refractive tint (n > 1), optional upper-slit glass plate, geometric rays r1/r2
 * to draggable screen probe P, perpendicular path-difference foot H, and d*sin(theta) zoom inset.
 * Middle stage: Photorealistic darkroom observation screen strip in exact CIE spectral color.
 * Right stage: Synchronized 1:1 intensity plot I(x)/I0 with order labels & live P marker.
 * Classic <script defer> UMD attaching to window.EduDsLab.Views.bench.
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
    root.EduDsLab.Views.bench = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function (PhysicsDep, CUDep) {
    'use strict';

    var CANVAS_ID = 'canvas-ds-bench';
    var lastGeo = null;
    var hoverProbe = false;
    var draggingProbe = false;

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

    function computeLayout(W, H, P) {
      var compact = W < 620;
      var pad = compact ? 10 : 14;
      var gap = compact ? 8 : 12;
      var availW = W - pad * 2;
      var fullH = H - pad * 2;

      var benchRect;
      var screenRect;
      var plotRect;

      if (!compact) {
        var screenW = Math.max(76, Math.round(availW * 0.145));
        var plotW = Math.max(152, Math.round(availW * 0.255));
        var benchW = Math.max(220, availW - screenW - plotW - gap * 2);
        benchRect = { x: pad, y: pad, w: benchW, h: fullH };
        screenRect = { x: benchRect.x + benchW + gap, y: pad, w: screenW, h: fullH };
        plotRect = { x: screenRect.x + screenW + gap, y: pad, w: plotW, h: fullH };
      } else {
        var scrW = Math.max(66, Math.round(availW * 0.24));
        var pltW = Math.max(92, Math.round(availW * 0.30));
        var bncW = Math.max(130, availW - scrW - pltW - gap * 2);
        benchRect = { x: pad, y: pad, w: bncW, h: fullH };
        screenRect = { x: benchRect.x + bncW + gap, y: pad, w: scrW, h: fullH };
        plotRect = { x: screenRect.x + scrW + gap, y: pad, w: pltW, h: fullH };
      }

      var topMargin = 28;
      var botMargin = 24;
      var yTop = pad + topMargin;
      var yBot = pad + fullH - botMargin;
      var halfMm = P.SCREEN_HALF_MM;

      function xMmToCanvasY(xMm) {
        return yTop + ((halfMm - xMm) / (2 * halfMm)) * (yBot - yTop);
      }
      function canvasYToXMm(cy) {
        return halfMm - ((cy - yTop) / (yBot - yTop)) * (2 * halfMm);
      }

      return {
        compact: compact,
        benchRect: benchRect,
        screenRect: screenRect,
        plotRect: plotRect,
        yTop: yTop,
        yBot: yBot,
        yMid: (yTop + yBot) * 0.5,
        xMmToCanvasY: xMmToCanvasY,
        canvasYToXMm: canvasYToXMm
      };
    }

    function drawOpticalBench(ctx, geo, ev, t, scale, tracker, CU) {
      var rect = geo.benchRect;
      var p = ev.params;
      var rgb = p.colorRgb;
      var lightRgba = function (a) { return 'rgba(' + rgb.r + ',' + rgb.g + ',' + rgb.b + ',' + a + ')'; };

      // Studio card background
      ctx.save();
      roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 9);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.10)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.clip();

      // Geometry coordinates inside bench card
      var srcX = rect.x + Math.max(24, rect.w * 0.08);
      var singleX = rect.x + rect.w * 0.22;
      var doubleX = rect.x + rect.w * 0.40;
      var rightWallX = rect.x + rect.w - 6;
      var yMid = geo.yMid;

      // Medium chamber tint (n > 1.00) between double slits and right edge
      if (p.nMedium > 1.005) {
        var medAlpha = Math.min(0.22, 0.06 + (p.nMedium - 1.0) * 0.25);
        ctx.fillStyle = 'rgba(14, 165, 233, ' + medAlpha.toFixed(3) + ')';
        ctx.fillRect(doubleX, rect.y + 26, rightWallX - doubleX, rect.h - 46);
        ctx.strokeStyle = 'rgba(2, 132, 199, 0.35)';
        ctx.lineWidth = 1;
        ctx.strokeRect(doubleX, rect.y + 26, rightWallX - doubleX, rect.h - 46);

        ctx.font = CU.buildUiFont(geo.compact ? 9.2 : 10.5, true);
        ctx.fillStyle = '#0369A1';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'top';
        ctx.fillText(
          geo.compact
            ? 'n=' + p.nMedium.toFixed(2)
            : '介质 n = ' + p.nMedium.toFixed(2) + '（λ_n = ' + Math.round(p.lambdaEffNm) + ' nm）',
          rightWallX - 6,
          rect.y + 30
        );
      }

      // Exaggerated visual double-slit half-spacing (scales intuitively with dMm)
      var slitHalfPx = Math.min(rect.h * 0.19, 18 + ((p.dMm - 0.15) / 0.65) * 32);
      var s1Y = yMid - slitHalfPx;
      var s2Y = yMid + slitHalfPx;

      // Optical axis dashed line
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.42)';
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(srcX, yMid);
      ctx.lineTo(rightWallX, yMid);
      ctx.stroke();
      ctx.setLineDash([]);

      // Soft light cone from source -> single slit -> double slits
      var coneGrad1 = ctx.createLinearGradient(srcX, yMid, singleX, yMid);
      coneGrad1.addColorStop(0, lightRgba(0.32));
      coneGrad1.addColorStop(1, lightRgba(0.14));
      ctx.fillStyle = coneGrad1;
      ctx.beginPath();
      ctx.moveTo(srcX, yMid - 4);
      ctx.lineTo(singleX, yMid - 14);
      ctx.lineTo(singleX, yMid + 14);
      ctx.lineTo(srcX, yMid + 4);
      ctx.closePath();
      ctx.fill();

      var coneGrad2 = ctx.createLinearGradient(singleX, yMid, doubleX, yMid);
      coneGrad2.addColorStop(0, lightRgba(0.24));
      coneGrad2.addColorStop(1, lightRgba(0.10));
      ctx.fillStyle = coneGrad2;
      ctx.beginPath();
      ctx.moveTo(singleX, yMid - 4);
      ctx.lineTo(doubleX, s1Y - 12);
      ctx.lineTo(doubleX, s2Y + 12);
      ctx.lineTo(singleX, yMid + 4);
      ctx.closePath();
      ctx.fill();

      // Subtle animated wave arcs emanating from S, S1, S2
      var phaseFrac = ((t * 1.1) % 1 + 1) % 1;
      var arcStep = 14 + ((p.lambdaEffNm - 380) / 380) * 12;
      ctx.strokeStyle = lightRgba(0.22);
      ctx.lineWidth = 1.1;
      for (var rS = phaseFrac * arcStep; rS < doubleX - singleX; rS += arcStep) {
        ctx.beginPath();
        ctx.arc(singleX, yMid, rS, -0.58, 0.58);
        ctx.stroke();
      }
      var maxRightR = Math.min(rightWallX - doubleX, 150);
      for (var rD = phaseFrac * arcStep; rD < maxRightR; rD += arcStep) {
        ctx.beginPath();
        ctx.arc(doubleX, s1Y, rD, -0.72, 0.72);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(doubleX, s2Y, rD, -0.72, 0.72);
        ctx.stroke();
      }

      // Monochromatic light source lamp icon
      var srcGlow = ctx.createRadialGradient(srcX, yMid, 2, srcX, yMid, 16);
      srcGlow.addColorStop(0, lightRgba(0.95));
      srcGlow.addColorStop(0.5, lightRgba(0.35));
      srcGlow.addColorStop(1, lightRgba(0));
      ctx.fillStyle = srcGlow;
      ctx.beginPath();
      ctx.arc(srcX, yMid, 16, 0, 2 * Math.PI);
      ctx.fill();
      ctx.fillStyle = p.colorRgb.css;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(srcX, yMid, 6.5, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();

      // Single-slit plate (S) & Double-slit plate (S1, S2) with generous top clearance below title
      var plateW = 6;
      var plateTop = rect.y + (geo.compact ? 48 : 54);
      var plateBot = rect.y + rect.h - 32;
      ctx.fillStyle = '#334155';
      ctx.fillRect(singleX - plateW / 2, plateTop, plateW, Math.max(0, yMid - 6 - plateTop));
      ctx.fillRect(singleX - plateW / 2, yMid + 6, plateW, Math.max(0, plateBot - (yMid + 6)));

      // Double-slit plate (S1, S2)
      var slitGap = 5.5;
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(doubleX - plateW / 2, plateTop, plateW, Math.max(0, s1Y - slitGap - plateTop));
      ctx.fillRect(doubleX - plateW / 2, s1Y + slitGap, plateW, Math.max(0, s2Y - slitGap - (s1Y + slitGap)));
      ctx.fillRect(doubleX - plateW / 2, s2Y + slitGap, plateW, Math.max(0, plateBot - (s2Y + slitGap)));

      // Optional thin glass plate right behind upper slit S1
      if (p.plateShiftLam > 0.02) {
        var gpW = 5 + p.plateShiftLam * 3.5;
        ctx.fillStyle = 'rgba(14, 165, 233, 0.34)';
        ctx.strokeStyle = '#0284C7';
        ctx.lineWidth = 1.3;
        ctx.fillRect(doubleX + plateW / 2 + 2, s1Y - 12, gpW, 24);
        ctx.strokeRect(doubleX + plateW / 2 + 2, s1Y - 12, gpW, 24);
      }

      // Geometric rays r1 (S1 -> P) and r2 (S2 -> P)
      var pY = geo.xMmToCanvasY(ev.xMm);
      var pX = rightWallX;

      ctx.strokeStyle = p.inkCss;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(doubleX, s1Y);
      ctx.lineTo(pX, pY);
      ctx.moveTo(doubleX, s2Y);
      ctx.lineTo(pX, pY);
      ctx.stroke();

      // Highlight geometric path difference foot H on the longer ray
      var vx, vy, ux, uy, len;
      if (pY <= yMid) {
        vx = pX - doubleX;
        vy = pY - s2Y;
        len = Math.hypot(vx, vy);
        ux = vx / len;
        uy = vy / len;
        var proj = (s1Y - s2Y) * uy;
        if (proj > 4 && proj < len - 10) {
          var hx = doubleX + proj * ux;
          var hy = s2Y + proj * uy;
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = 1.1;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(doubleX, s1Y);
          ctx.lineTo(hx, hy);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = '#D97706';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(doubleX, s2Y);
          ctx.lineTo(hx, hy);
          ctx.stroke();
        }
      } else {
        vx = pX - doubleX;
        vy = pY - s1Y;
        len = Math.hypot(vx, vy);
        ux = vx / len;
        uy = vy / len;
        var proj2 = (s2Y - s1Y) * uy;
        if (proj2 > 4 && proj2 < len - 10) {
          var hx2 = doubleX + proj2 * ux;
          var hy2 = s1Y + proj2 * uy;
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = 1.1;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(doubleX, s2Y);
          ctx.lineTo(hx2, hy2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = '#D97706';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(doubleX, s1Y);
          ctx.lineTo(hx2, hy2);
          ctx.stroke();
        }
      }

      // Probe dot P on bench right edge
      ctx.beginPath();
      ctx.arc(pX - 2, pY, 4.5, 0, 2 * Math.PI);
      ctx.fillStyle = '#F59E0B';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Dimension bracket for l along bottom of bench
      var dimY = rect.y + rect.h - 14;
      var bounds = { x: rect.x + 4, y: rect.y + 4, w: rect.w - 8, h: rect.h - 8 };
      CU.drawDimensionBracket(
        ctx,
        doubleX,
        dimY,
        rightWallX - 2,
        dimY,
        geo.compact ? 'l=' + p.lM.toFixed(1) + 'm' : 'l = ' + p.lM.toFixed(2) + ' m',
        {
          color: '#334155',
          fontSize: (geo.compact ? 9.2 : 10.5) * Math.min(scale, 1.1),
          tickSize: 4,
          side: 'top',
          bg: 'rgba(255, 255, 255, 0.94)',
          borderColor: 'rgba(15, 23, 42, 0.12)',
          tracker: tracker,
          bounds: bounds
        }
      );

      // Labels for S, S1, S2, d (cleanly positioned below title line)
      CU.drawMathLabel(ctx, 'S', singleX, plateTop - 5, {
        color: '#334155',
        fontSize: geo.compact ? 9.8 : 11,
        bold: true,
        align: 'center',
        baseline: 'bottom',
        bg: 'rgba(255, 255, 255, 0.94)',
        borderColor: 'rgba(15, 23, 42, 0.10)',
        padX: 3,
        padY: 1,
        tracker: tracker,
        bounds: bounds
      });
      if (!geo.compact) {
        CU.drawMathLabel(ctx, 'S_1', doubleX - 10, s1Y, {
          color: '#0F172A',
          fontSize: 10.8,
          bold: true,
          align: 'right',
          baseline: 'middle',
          bg: 'rgba(255, 255, 255, 0.94)',
          borderColor: 'rgba(15, 23, 42, 0.12)',
          padX: 3.5,
          padY: 1,
          tracker: tracker,
          bounds: bounds
        });
        CU.drawMathLabel(ctx, 'S_2', doubleX - 10, s2Y, {
          color: '#0F172A',
          fontSize: 10.8,
          bold: true,
          align: 'right',
          baseline: 'middle',
          bg: 'rgba(255, 255, 255, 0.94)',
          borderColor: 'rgba(15, 23, 42, 0.12)',
          padX: 3.5,
          padY: 1,
          tracker: tracker,
          bounds: bounds
        });
        CU.drawMathLabel(ctx, 'd = ' + p.dMm.toFixed(2) + ' mm', doubleX, plateTop - 5, {
          color: '#0F172A',
          fontSize: 10.5,
          bold: true,
          align: 'center',
          baseline: 'bottom',
          bg: 'rgba(255, 255, 255, 0.94)',
          borderColor: 'rgba(15, 23, 42, 0.12)',
          padX: 4,
          padY: 1.5,
          tracker: tracker,
          bounds: bounds
        });
      }

      // Header title inside optical bench
      ctx.font = CU.buildUiFont(geo.compact ? 10 : 11.2, true);
      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(geo.compact ? '双缝光路' : '杨氏双缝光路示意（非等比例）', rect.x + 10, rect.y + 8);

      // Optional Geometric Path-Difference Zoom Inset (d sinθ ≈ d·x/l)
      if (p.showZoomInset && !geo.compact && rect.w >= 310 && rect.h >= 290) {
        var boxW = 152;
        var boxH = 92;
        var bx = rect.x + 10;
        var by = rect.y + rect.h - boxH - 28;

        roundedRect(ctx, bx, by, boxW, boxH, 7);
        ctx.fillStyle = 'rgba(248, 250, 252, 0.97)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.16)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.font = CU.buildUiFont(9.5, true);
        ctx.fillStyle = '#475569';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText('局部放大：Δr ≈ d sinθ', bx + 8, by + 6);

        // Mini triangle positioned cleanly below the header text so rays never cross the title
        var zsX = bx + 26;
        var zs1Y = by + 44;
        var zs2Y = by + 78;
        var ang = -0.22;
        var rayLen = 96;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(zsX, zs1Y);
        ctx.lineTo(zsX, zs2Y);
        ctx.stroke();

        ctx.strokeStyle = p.inkCss;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(zsX, zs1Y);
        ctx.lineTo(zsX + rayLen * Math.cos(ang), zs1Y + rayLen * Math.sin(ang));
        ctx.moveTo(zsX, zs2Y);
        ctx.lineTo(zsX + rayLen * Math.cos(ang), zs2Y + rayLen * Math.sin(ang));
        ctx.stroke();

        // Foot H on lower ray
        var dPx = zs2Y - zs1Y;
        var seg = dPx * Math.sin(-ang);
        var zHx = zsX + seg * Math.cos(ang);
        var zHy = zs2Y + seg * Math.sin(ang);
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1;
        ctx.setLineDash([2.5, 2]);
        ctx.beginPath();
        ctx.moveTo(zsX, zs1Y);
        ctx.lineTo(zHx, zHy);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(zsX, zs2Y);
        ctx.lineTo(zHx, zHy);
        ctx.stroke();

        ctx.font = CU.buildUiFont(9.2, true);
        ctx.fillStyle = '#0F172A';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText('d', zsX - 5, (zs1Y + zs2Y) * 0.5);
        ctx.fillStyle = '#B45309';
        ctx.textAlign = 'left';
        ctx.fillText('Δr', zHx + 6, zHy + 5);
      }
      ctx.restore();
    }

    function drawObservationScreen(ctx, geo, ev, scale, tracker, P, CU) {
      var rect = geo.screenRect;
      var p = ev.params;
      var rgb = p.colorRgb;

      // Darkroom screen bezel
      ctx.save();
      roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 9);
      ctx.fillStyle = '#090D16';
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.clip();

      // Render smooth anti-aliased spectral fringes pixel-row by pixel-row
      var yStart = Math.floor(geo.yTop);
      var yEnd = Math.ceil(geo.yBot);
      var stripX = rect.x + 8;
      var stripW = rect.w - 16;

      for (var py = yStart; py <= yEnd; py += 1) {
        var xMm = geo.canvasYToXMm(py);
        var I = P.evaluateBenchIntensity(p, xMm);
        // Perceptual gamma lift so glowing optical fringes resemble real laser screen
        var g = Math.pow(I, 0.65);
        var r = Math.round(9 + g * (rgb.r - 9));
        var gr = Math.round(13 + g * (rgb.g - 13));
        var b = Math.round(22 + g * (rgb.b - 22));
        ctx.fillStyle = 'rgb(' + r + ',' + gr + ',' + b + ')';
        ctx.fillRect(stripX, py, stripW, 1.5);
      }

      // Subtle header caption on darkroom top bar
      ctx.fillStyle = 'rgba(9, 13, 22, 0.85)';
      ctx.fillRect(rect.x, rect.y, rect.w, 24);
      ctx.font = CU.buildUiFont(geo.compact ? 9.5 : 10.5, true);
      ctx.fillStyle = '#E2E8F0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(geo.compact ? '观察屏' : '观察屏（拖动 P）', rect.x + rect.w / 2, rect.y + 12);

      // Optional bright fringe order markers & spacing bracket Δx
      if (p.showSpacingBracket) {
        var x0 = p.centerShiftMm;
        var x1 = x0 + p.deltaXMm;
        if (x1 > P.SCREEN_HALF_MM - 0.5) x1 = x0 - p.deltaXMm;
        if (Math.abs(x0) <= P.SCREEN_HALF_MM && Math.abs(x1) <= P.SCREEN_HALF_MM) {
          var y0 = geo.xMmToCanvasY(x0);
          var y1 = geo.xMmToCanvasY(x1);
          var bx = rect.x + rect.w - 13;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(bx - 4, y0);
          ctx.lineTo(bx + 2, y0);
          ctx.moveTo(bx - 1, y0);
          ctx.lineTo(bx - 1, y1);
          ctx.moveTo(bx - 4, y1);
          ctx.lineTo(bx + 2, y1);
          ctx.stroke();

          ctx.font = CU.buildUiFont(9.5, true);
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText('Δx', bx - 6, (y0 + y1) * 0.5);
        }
      }

      // Draggable amber probe horizontal indicator line + triangle pointers
      var pY = geo.xMmToCanvasY(ev.xMm);
      ctx.strokeStyle = hoverProbe || draggingProbe ? '#FBBF24' : '#F59E0B';
      ctx.lineWidth = hoverProbe || draggingProbe ? 2.2 : 1.7;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(rect.x + 2, pY);
      ctx.lineTo(rect.x + rect.w - 2, pY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Left/Right amber indicator triangles
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(rect.x + 1, pY - 5);
      ctx.lineTo(rect.x + 9, pY);
      ctx.lineTo(rect.x + 1, pY + 5);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(rect.x + rect.w - 1, pY - 5);
      ctx.lineTo(rect.x + rect.w - 9, pY);
      ctx.lineTo(rect.x + rect.w - 1, pY + 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function drawIntensityPlot(ctx, geo, ev, scale, tracker, P, CU) {
      var rect = geo.plotRect;
      var p = ev.params;

      ctx.save();
      roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 9);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.10)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.clip();

      var padL = geo.compact ? 14 : 26;
      var padR = 12;
      var plotLeft = rect.x + padL;
      var plotRight = rect.x + rect.w - padR;
      var plotW = Math.max(40, plotRight - plotLeft);

      // Header
      ctx.font = CU.buildUiFont(geo.compact ? 10 : 11.2, true);
      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(geo.compact ? '相对光强 I(x)' : '屏上相对光强分布 I(x) / I₀', rect.x + 10, rect.y + 8);

      // Subtle vertical grid lines at 0.5 and 1.0
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(plotLeft + plotW * 0.5, geo.yTop);
      ctx.lineTo(plotLeft + plotW * 0.5, geo.yBot);
      ctx.moveTo(plotRight, geo.yTop);
      ctx.lineTo(plotRight, geo.yBot);
      ctx.stroke();

      // Baseline I = 0 axis and x = 0 horizontal zero line
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(plotLeft, geo.yTop);
      ctx.lineTo(plotLeft, geo.yBot);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(100, 116, 139, 0.35)';
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(plotLeft, geo.yMid);
      ctx.lineTo(plotRight, geo.yMid);
      ctx.stroke();
      ctx.setLineDash([]);

      // Sample I(x) curve from -12 mm to +12 mm
      var samples = 220;
      var halfMm = P.SCREEN_HALF_MM;
      ctx.beginPath();
      ctx.moveTo(plotLeft, geo.yTop);
      for (var i = 0; i <= samples; i += 1) {
        var xMm = halfMm - (i / samples) * (2 * halfMm);
        var I = P.evaluateBenchIntensity(p, xMm);
        var cx = plotLeft + I * plotW;
        var cy = geo.xMmToCanvasY(xMm);
        ctx.lineTo(cx, cy);
      }
      ctx.lineTo(plotLeft, geo.yBot);
      ctx.closePath();
      var rgb = p.colorRgb;
      var grad = ctx.createLinearGradient(plotLeft, 0, plotRight, 0);
      grad.addColorStop(0, 'rgba(' + rgb.r + ',' + rgb.g + ',' + rgb.b + ', 0.06)');
      grad.addColorStop(1, 'rgba(' + rgb.r + ',' + rgb.g + ',' + rgb.b + ', 0.28)');
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      for (var j = 0; j <= samples; j += 1) {
        var xM = halfMm - (j / samples) * (2 * halfMm);
        var Iv = P.evaluateBenchIntensity(p, xM);
        var px = plotLeft + Iv * plotW;
        var py = geo.xMmToCanvasY(xM);
        if (j === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = p.inkCss;
      ctx.lineWidth = 2.0;
      ctx.stroke();

      // Optional bright order labels k = 0, ±1, ±2...
      if (p.showOrderLabels && !geo.compact) {
        ctx.font = CU.buildUiFont(9.2, true);
        ctx.fillStyle = '#475569';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        for (var k = -6; k <= 6; k += 1) {
          var kx = p.centerShiftMm + k * p.deltaXMm;
          if (Math.abs(kx) <= halfMm - 0.6) {
            var ky = geo.xMmToCanvasY(kx);
            if (Math.abs(k) <= 3) {
              ctx.fillText('k=' + (k > 0 ? '+' + k : k), plotLeft - 3, ky);
            }
          }
        }
      }

      // Live probe P marker on intensity curve
      var probeY = geo.xMmToCanvasY(ev.xMm);
      var probeX = plotLeft + ev.relIntensity * plotW;
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(plotLeft, probeY);
      ctx.lineTo(probeX, probeY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(probeX, probeY, 5.2, 0, 2 * Math.PI);
      ctx.fillStyle = '#F59E0B';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Axis footer ticks 0 / 0.5 / I₀
      ctx.font = CU.buildUiFont(9.5, true);
      ctx.fillStyle = '#64748B';
      ctx.textBaseline = 'bottom';
      ctx.textAlign = 'left';
      ctx.fillText('0', plotLeft, rect.y + rect.h - 5);
      ctx.textAlign = 'center';
      ctx.fillText('0.5 I₀', plotLeft + plotW * 0.5, rect.y + rect.h - 5);
      ctx.textAlign = 'right';
      ctx.fillText('I₀', plotRight, rect.y + rect.h - 5);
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
      var projectionMode = Boolean((layout && layout.projectionMode) || (state && state.projectionMode));
      var scale = CU.getVisualScale(W, H, projectionMode);
      var tracker = CU.createLabelTracker();

      var modState = state && state.bench ? state.bench : state || {};
      var t = state && Number.isFinite(state.t) ? state.t : 0;
      var ev = P.evaluateBenchProbe(modState);
      var geo = computeLayout(W, H, P);
      lastGeo = geo;

      ctx.fillStyle = '#FAFBFC';
      ctx.fillRect(0, 0, W, H);

      drawOpticalBench(ctx, geo, ev, t, scale, tracker, CU);
      drawObservationScreen(ctx, geo, ev, scale, tracker, P, CU);
      drawIntensityPlot(ctx, geo, ev, scale, tracker, P, CU);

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
      var sr = lastGeo.screenRect;
      var pr = lastGeo.plotRect;
      var inInteractive =
        pt.x >= sr.x - 10 &&
        pt.x <= pr.x + pr.w &&
        pt.y >= lastGeo.yTop - 8 &&
        pt.y <= lastGeo.yBot + 8;

      if (eventType === 'down') {
        if (inInteractive) {
          draggingProbe = true;
          hoverProbe = true;
          var xMm = Math.round(P.clamp(lastGeo.canvasYToXMm(pt.y), -P.SCREEN_HALF_MM, P.SCREEN_HALF_MM) * 100) / 100;
          return { patch: { probeXMm: xMm }, cursor: 'ns-resize', captured: true };
        }
        return null;
      }
      if (eventType === 'move') {
        if (draggingProbe) {
          var xm = Math.round(P.clamp(lastGeo.canvasYToXMm(pt.y), -P.SCREEN_HALF_MM, P.SCREEN_HALF_MM) * 100) / 100;
          return { patch: { probeXMm: xm }, cursor: 'ns-resize', captured: true };
        }
        hoverProbe = inInteractive;
        return { cursor: inInteractive ? 'ns-resize' : 'default' };
      }
      if (eventType === 'up' || eventType === 'cancel' || eventType === 'leave') {
        var was = draggingProbe;
        draggingProbe = false;
        if (eventType === 'leave') hoverProbe = false;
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
