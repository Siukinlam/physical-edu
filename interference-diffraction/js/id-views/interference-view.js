/**
 * Module 1 View Renderer: 2D Two-Source Mechanical Wave Interference.
 * Left stage: 2D ripple tank with smooth ImageData wavefield or amplitude heatmap,
 * textbook solid-crest / dashed-trough concentric wavefront arcs, analytic constructive
 * and destructive hyperbolas, segment S1S2 extrema markers, and draggable probe P with r1/r2 rays.
 * Right stage: Real-time probe P vibration monitor plotting y1(t), y2(t), and resultant y_P(t),
 * plus a live vertical oscillation gauge proving constructive points still oscillate through zero/trough.
 * Classic <script defer> UMD attaching to window.EduIdLab.Views.interference.
 */
(function (root, factory) {
  var api = factory(
    root && root.EduIdLab ? root.EduIdLab.Physics : null,
    root && root.EduWaveLab ? root.EduWaveLab.CanvasUtils : null,
    root && root.EduIdLab ? root.EduIdLab.TankRenderer : null
  );
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.EduIdLab = root.EduIdLab || {};
    root.EduIdLab.Views = root.EduIdLab.Views || {};
    root.EduIdLab.Views.interference = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function (PhysicsDep, CUDep, TRDep) {
    'use strict';

    var CANVAS_ID = 'canvas-interference';
    var GRID_COLS = 216;
    var GRID_ROWS = 144;

    var fieldCacheKey = '';
    var fieldCache = null;
    var hyperbolaCacheKey = '';
    var hyperbolaCache = null;
    var offBuffer = null;

    var lastGeo = null;
    var hoverProbe = false;
    var draggingProbe = false;

    function getDeps() {
      var g = typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null;
      return {
        P: PhysicsDep || (g && g.EduIdLab ? g.EduIdLab.Physics : null),
        CU: CUDep || (g && g.EduWaveLab ? g.EduWaveLab.CanvasUtils : null),
        TR: TRDep || (g && g.EduIdLab ? g.EduIdLab.TankRenderer : null)
      };
    }

    function ensureField(P, params) {
      var key = [
        params.lambda.toFixed(4),
        params.d.toFixed(4),
        params.A1.toFixed(3),
        params.A2.toFixed(3),
        params.phaseMode
      ].join('|');
      if (fieldCacheKey !== key || !fieldCache) {
        fieldCache = P.computeInterferenceField(params, GRID_COLS, GRID_ROWS);
        fieldCacheKey = key;
      }
      if (hyperbolaCacheKey !== key || !hyperbolaCache) {
        hyperbolaCache = P.buildInterferenceHyperbolas(params);
        hyperbolaCacheKey = key;
      }
      return { field: fieldCache, hyperbolas: hyperbolaCache };
    }

    function computeLayout(W, H, P) {
      var compact = W < 620;
      var pad = compact ? 10 : 14;
      var gap = compact ? 10 : 16;
      var tankRect;
      var plotRect;

      if (!compact) {
        // Reserve right column for y(t) vibration monitor; preserve 3:2 physical aspect ratio inside tank
        var availW = W - pad * 2 - gap;
        var tankH = H - pad * 2;
        var idealTankW = Math.min(availW * 0.65, tankH * 1.5);
        var tankW = Math.max(240, idealTankW);
        // Re-center vertically if tank is slightly shorter than full H
        var fittedTankH = Math.min(tankH, tankW / 1.5);
        var tankY = pad + (tankH - fittedTankH) / 2;
        tankRect = { x: pad, y: tankY, w: tankW, h: fittedTankH };
        var plotX = tankRect.x + tankRect.w + gap;
        plotRect = { x: plotX, y: pad, w: Math.max(170, W - pad - plotX), h: H - pad * 2 };
      } else {
        var topH = Math.round((H - pad * 2 - gap) * 0.63);
        tankRect = { x: pad, y: pad, w: W - pad * 2, h: topH };
        plotRect = { x: pad, y: pad + topH + gap, w: W - pad * 2, h: H - pad * 2 - gap - topH };
      }

      var xMin = P.TANK.intXMin;
      var xMax = P.TANK.intXMax;
      var yMin = P.TANK.intYMin;
      var yMax = P.TANK.intYMax;

      function toCanvasX(wx) {
        return tankRect.x + ((wx - xMin) / (xMax - xMin)) * tankRect.w;
      }
      function toCanvasY(wy) {
        return tankRect.y + ((yMax - wy) / (yMax - yMin)) * tankRect.h;
      }
      function toWorldX(cx) {
        return xMin + ((cx - tankRect.x) / tankRect.w) * (xMax - xMin);
      }
      function toWorldY(cy) {
        return yMax - ((cy - tankRect.y) / tankRect.h) * (yMax - yMin);
      }

      return {
        compact: compact,
        tankRect: tankRect,
        plotRect: plotRect,
        toCanvasX: toCanvasX,
        toCanvasY: toCanvasY,
        toWorldX: toWorldX,
        toWorldY: toWorldY,
        pxPerMeterX: tankRect.w / (xMax - xMin),
        pxPerMeterY: tankRect.h / (yMax - yMin)
      };
    }

    /**
     * Draw textbook solid-line (wave crest) and dashed-line (wave trough) circles from S1 & S2.
     */
    function drawWavefrontCircles(ctx, geo, params, t) {
      var tank = geo.tankRect;
      var pxPerM = (geo.pxPerMeterX + geo.pxPerMeterY) * 0.5;
      var maxR = 14.5;
      var lambda = params.lambda;
      // Crest occurs when sin(ωt - kr + φ0) = +1 => kr = ωt + φ0 - π/2 + 2πn => r = (t/T + φ0/2π - 1/4 + n)*λ
      // Trough occurs when sin(...) = -1 => r = (t/T + φ0/2π - 3/4 + n)*λ
      var fracT = t / params.period;

      function drawSourceArcs(src, phi0, crestColor, troughColor) {
        var sx = geo.toCanvasX(src.x);
        var sy = geo.toCanvasY(src.y);
        var phiShift = phi0 / (2 * Math.PI);

        // Crests (solid lines)
        var baseCrest = (((fracT + phiShift - 0.25) % 1) + 1) % 1;
        ctx.strokeStyle = crestColor;
        ctx.lineWidth = 1.15;
        ctx.setLineDash([]);
        for (var rC = baseCrest * lambda; rC <= maxR; rC += lambda) {
          if (rC < 0.12) continue;
          ctx.beginPath();
          ctx.arc(sx, sy, rC * pxPerM, 0, 2 * Math.PI);
          ctx.stroke();
        }

        // Troughs (dashed lines)
        var baseTrough = (((fracT + phiShift - 0.75) % 1) + 1) % 1;
        ctx.strokeStyle = troughColor;
        ctx.lineWidth = 0.95;
        ctx.setLineDash([4, 4]);
        for (var rT = baseTrough * lambda; rT <= maxR; rT += lambda) {
          if (rT < 0.12) continue;
          ctx.beginPath();
          ctx.arc(sx, sy, rT * pxPerM, 0, 2 * Math.PI);
          ctx.stroke();
        }
      }

      ctx.save();
      ctx.beginPath();
      ctx.rect(tank.x, tank.y, tank.w, tank.h);
      ctx.clip();
      drawSourceArcs(params.s1, 0, 'rgba(30, 58, 138, 0.42)', 'rgba(37, 99, 235, 0.28)');
      drawSourceArcs(params.s2, params.deltaPhi0, 'rgba(15, 118, 110, 0.42)', 'rgba(13, 148, 136, 0.28)');
      ctx.setLineDash([]);
      ctx.restore();
    }

    /**
     * Draw analytic constructive (teal solid) & destructive (crimson dashed) hyperbola families.
     */
    function drawHyperbolas(ctx, geo, hyperbolas, isAmpMode) {
      var tank = geo.tankRect;
      ctx.save();
      ctx.beginPath();
      ctx.rect(tank.x, tank.y, tank.w, tank.h);
      ctx.clip();

      for (var i = 0; i < hyperbolas.length; i += 1) {
        var h = hyperbolas[i];
        if (!h.points || h.points.length < 2) continue;
        ctx.beginPath();
        for (var j = 0; j < h.points.length; j += 1) {
          var cx = geo.toCanvasX(h.points[j].x);
          var cy = geo.toCanvasY(h.points[j].y);
          if (j === 0) ctx.moveTo(cx, cy);
          else ctx.lineTo(cx, cy);
        }
        if (h.type === 'constructive') {
          ctx.strokeStyle = isAmpMode ? 'rgba(255, 255, 255, 0.72)' : 'rgba(13, 148, 136, 0.72)';
          ctx.lineWidth = h.deltaR < 1e-4 ? 1.9 : 1.45;
          ctx.setLineDash([]);
        } else {
          ctx.strokeStyle = isAmpMode ? 'rgba(225, 29, 72, 0.70)' : 'rgba(225, 29, 72, 0.58)';
          ctx.lineWidth = 1.25;
          ctx.setLineDash([5, 4]);
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();
    }

    /**
     * Draw S1-S2 baseline and subtle extrema ticks along segment S1S2.
     */
    function drawSourceAxis(ctx, geo, params, lineCounts) {
      var y0 = geo.toCanvasY(0);
      var x1 = geo.toCanvasX(params.s1.x);
      var x2 = geo.toCanvasX(params.s2.x);

      ctx.save();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.lineWidth = 1.1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(x1, y0);
      ctx.lineTo(x2, y0);
      ctx.stroke();
      ctx.setLineDash([]);

      // Small dots on S1S2 showing constructive (teal filled) & destructive (crimson hollow) points
      for (var i = 0; i < lineCounts.constructiveX.length; i += 1) {
        var cx = geo.toCanvasX(lineCounts.constructiveX[i]);
        ctx.beginPath();
        ctx.arc(cx, y0, 3.1, 0, 2 * Math.PI);
        ctx.fillStyle = '#0D9488';
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      for (var j = 0; j < lineCounts.destructiveX.length; j += 1) {
        var dx = geo.toCanvasX(lineCounts.destructiveX[j]);
        ctx.beginPath();
        ctx.arc(dx, y0, 3.0, 0, 2 * Math.PI);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#E11D48';
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
      ctx.restore();
    }

    /**
     * Draw path-length rays r1, r2 from S1, S2 to probe P with clean midpoint distance labels.
     */
    function drawProbeRays(ctx, geo, evalRes, scale, tracker, CU) {
      var p = evalRes.params;
      var px = geo.toCanvasX(p.probeX);
      var py = geo.toCanvasY(p.probeY);
      var s1x = geo.toCanvasX(p.s1.x);
      var s1y = geo.toCanvasY(p.s1.y);
      var s2x = geo.toCanvasX(p.s2.x);
      var s2y = geo.toCanvasY(p.s2.y);

      ctx.save();
      ctx.lineWidth = 1.65;
      ctx.setLineDash([5, 3.5]);

      // Ray r1 (Cobalt)
      ctx.strokeStyle = '#1D4ED8';
      ctx.beginPath();
      ctx.moveTo(s1x, s1y);
      ctx.lineTo(px, py);
      ctx.stroke();

      // Ray r2 (Teal)
      ctx.strokeStyle = '#0F766E';
      ctx.beginPath();
      ctx.moveTo(s2x, s2y);
      ctx.lineTo(px, py);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.restore();

      if (CU) {
        var m1x = (s1x + px) * 0.5;
        var m1y = (s1y + py) * 0.5;
        var m2x = (s2x + px) * 0.5;
        var m2y = (s2y + py) * 0.5;
        var bounds = { x: geo.tankRect.x + 6, y: geo.tankRect.y + 6, w: geo.tankRect.w - 12, h: geo.tankRect.h - 12 };
        CU.drawMathLabel(ctx, 'r_1 = ' + evalRes.r1.toFixed(2) + ' m', m1x - 8, m1y - 4, {
          color: '#1D4ED8',
          fontSize: 10.5 * Math.min(scale, 1.12),
          bold: true,
          align: 'right',
          baseline: 'bottom',
          bg: 'rgba(255, 255, 255, 0.94)',
          borderColor: 'rgba(37, 99, 235, 0.25)',
          padX: 4.5,
          padY: 1.8,
          tracker: tracker,
          bounds: bounds
        });
        CU.drawMathLabel(ctx, 'r_2 = ' + evalRes.r2.toFixed(2) + ' m', m2x + 8, m2y - 4, {
          color: '#0F766E',
          fontSize: 10.5 * Math.min(scale, 1.12),
          bold: true,
          align: 'left',
          baseline: 'bottom',
          bg: 'rgba(255, 255, 255, 0.94)',
          borderColor: 'rgba(13, 148, 136, 0.25)',
          padX: 4.5,
          padY: 1.8,
          tracker: tracker,
          bounds: bounds
        });
      }
    }

    /**
     * Right-side panel: Probe P Real-Time Vibration Monitor y1(t), y2(t), and y_P(t) = y1 + y2.
     */
    function drawProbeMonitor(ctx, geo, evalRes, scale, tracker, CU, TR) {
      var rect = geo.plotRect;
      var p = evalRes.params;
      var t = evalRes.t;
      var T = p.period;

      // Subtle studio card frame inside canvas
      ctx.save();
      ctx.beginPath();
      TR.drawRoundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 9);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.09)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      // Header title & zone pill
      var padX = 12;
      var headY = rect.y + 14;
      ctx.save();
      ctx.font = CU.buildUiFont(geo.compact ? 11 : 12 * Math.min(scale, 1.1), true);
      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('质点 P 实时合成振动', rect.x + padX, headY);

      var badgeColor =
        evalRes.zoneType === 'constructive'
          ? '#0F766E'
          : evalRes.zoneType === 'destructive'
            ? '#BE123C'
            : '#B45309';
      var badgeBg =
        evalRes.zoneType === 'constructive'
          ? 'rgba(13, 148, 136, 0.12)'
          : evalRes.zoneType === 'destructive'
            ? 'rgba(225, 29, 72, 0.11)'
            : 'rgba(245, 158, 11, 0.14)';
      var shortBadge =
        evalRes.zoneType === 'constructive'
          ? '振动加强'
          : evalRes.zoneType === 'destructive'
            ? '振动减弱'
            : '一般叠加';
      ctx.font = CU.buildUiFont(10.2, true);
      var bw = ctx.measureText(shortBadge).width + 12;
      var bx = rect.x + rect.w - padX - bw;
      ctx.beginPath();
      TR.drawRoundedRectPath(ctx, bx, headY - 9, bw, 18, 999);
      ctx.fillStyle = badgeBg;
      ctx.fill();
      ctx.fillStyle = badgeColor;
      ctx.textAlign = 'center';
      ctx.fillText(shortBadge, bx + bw / 2, headY + 0.5);
      ctx.restore();

      // Compact legend row (y1, y2, y_合)
      var legY = headY + 18;
      var legItems = [
        { label: 'y₁ (S₁)', color: '#2563EB', dash: [4, 3] },
        { label: 'y₂ (S₂)', color: '#0D9488', dash: [4, 3] },
        { label: 'y合 = y₁+y₂', color: '#0F172A', dash: [] }
      ];
      ctx.save();
      ctx.font = CU.buildUiFont(10, true);
      var lx = rect.x + padX;
      for (var li = 0; li < legItems.length; li += 1) {
        var it = legItems[li];
        ctx.strokeStyle = it.color;
        ctx.lineWidth = it.dash.length ? 1.6 : 2.3;
        ctx.setLineDash(it.dash);
        ctx.beginPath();
        ctx.moveTo(lx, legY);
        ctx.lineTo(lx + 14, legY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#475569';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(it.label, lx + 17, legY);
        lx += 17 + ctx.measureText(it.label).width + 10;
      }
      ctx.restore();

      // Plot area: left narrow vertical gauge + main y-t curve area
      var topY = legY + 12;
      var botPad = geo.compact ? 22 : 34;
      var gaugeW = geo.compact ? 22 : 28;
      var plotLeft = rect.x + padX + gaugeW + 10;
      var plotRight = rect.x + rect.w - 12;
      var plotTop = topY;
      var plotBot = rect.y + rect.h - botPad;
      var plotW = Math.max(60, plotRight - plotLeft);
      var plotH = Math.max(44, plotBot - plotTop);

      var yMaxPlot = Math.max(4.5, (p.A1 + p.A2) * 1.18);
      var tSpan = 2.0 * T;
      var tStart = Math.max(0, t - tSpan * 0.72);
      var tEnd = tStart + tSpan;

      var xScale = CU.createLinearScale(tStart, tEnd, plotLeft, plotRight);
      var yScale = CU.createLinearScale(-yMaxPlot, yMaxPlot, plotBot, plotTop);
      var yZero = yScale(0);

      // Subtle background plot well
      ctx.save();
      ctx.fillStyle = '#FAFBFC';
      ctx.fillRect(plotLeft, plotTop, plotW, plotH);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 0.8;

      // Horizontal ±A_res envelope guides
      var envTop = yScale(evalRes.resultantAmp);
      var envBot = yScale(-evalRes.resultantAmp);
      if (evalRes.resultantAmp > 0.08) {
        ctx.fillStyle =
          evalRes.zoneType === 'constructive'
            ? 'rgba(13, 148, 136, 0.06)'
            : evalRes.zoneType === 'destructive'
              ? 'rgba(225, 29, 72, 0.05)'
              : 'rgba(245, 158, 11, 0.06)';
        ctx.fillRect(plotLeft, envTop, plotW, envBot - envTop);
      }

      // Zero axis
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(plotLeft, yZero);
      ctx.lineTo(plotRight, yZero);
      ctx.stroke();

      // Plot frame border
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.10)';
      ctx.lineWidth = 1;
      ctx.strokeRect(plotLeft, plotTop, plotW, plotH);
      ctx.restore();

      // Sample curves y1(tau), y2(tau), yTotal(tau)
      var samples = 110;
      var pts1 = [];
      var pts2 = [];
      var ptsTot = [];
      var kr1 = p.k * evalRes.r1;
      var kr2 = p.k * evalRes.r2;
      for (var s = 0; s <= samples; s += 1) {
        var tau = tStart + (s / samples) * tSpan;
        var yy1 = p.A1 * Math.sin(p.omega * tau - kr1);
        var yy2 = p.A2 * Math.sin(p.omega * tau - kr2 + p.deltaPhi0);
        var cx = xScale(tau);
        pts1.push([cx, yScale(yy1)]);
        pts2.push([cx, yScale(yy2)]);
        ptsTot.push([cx, yScale(yy1 + yy2)]);
      }

      CU.drawCurve(ctx, pts1, { color: 'rgba(37, 99, 235, 0.72)', lineWidth: 1.35, dash: [4, 3] });
      CU.drawCurve(ctx, pts2, { color: 'rgba(13, 148, 136, 0.72)', lineWidth: 1.35, dash: [4, 3] });
      CU.drawCurve(ctx, ptsTot, {
        color: '#0F172A',
        lineWidth: 2.3,
        fillColor: 'rgba(245, 158, 11, 0.14)',
        fillBaselineY: yZero
      });

      // Current time vertical marker & moving amber bead on yTotal
      var curX = xScale(t);
      var curY = yScale(evalRes.yTotal);
      ctx.save();
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.55)';
      ctx.lineWidth = 1.15;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(curX, plotTop);
      ctx.lineTo(curX, plotBot);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(curX, curY, 4.8, 0, 2 * Math.PI);
      ctx.fillStyle = '#F59E0B';
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();

      // Left vertical oscillation track for P (live physical up-down motion!)
      var gx = rect.x + padX + gaugeW * 0.5;
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(gx, plotTop + 4);
      ctx.lineTo(gx, plotBot - 4);
      ctx.stroke();

      // Active amplitude span bar on track
      if (evalRes.resultantAmp > 0.05) {
        ctx.strokeStyle = badgeColor;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(gx, envTop);
        ctx.lineTo(gx, envBot);
        ctx.stroke();
      }
      // Equilibrium tick
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(gx - 7, yZero);
      ctx.lineTo(gx + 7, yZero);
      ctx.stroke();

      // Live oscillating particle P bead on vertical track
      ctx.beginPath();
      ctx.arc(gx, curY, 5.5, 0, 2 * Math.PI);
      ctx.fillStyle = '#F59E0B';
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = '#B45309';
      ctx.stroke();

      // Footer note reminding amplitude vs instantaneous displacement
      if (!geo.compact) {
        ctx.font = CU.buildUiFont(10.2, false);
        ctx.fillStyle = '#64748B';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(
          'A_P = ' + evalRes.resultantAmp.toFixed(2) + ' cm  ·  y_P(t) = ' + (evalRes.yTotal >= 0 ? '+' : '') + evalRes.yTotal.toFixed(2) + ' cm',
          rect.x + padX,
          plotBot + 9
        );
      }
      ctx.restore();
    }

    function render(canvas, state, layout) {
      var deps = getDeps();
      var P = deps.P;
      var CU = deps.CU;
      var TR = deps.TR;
      if (!canvas || !P || !CU || !TR) return null;

      var setup = CU.setupHiDPICanvas(canvas, layout || {});
      if (!setup || !setup.ctx || setup.cssWidth <= 0 || setup.cssHeight <= 0) {
        return { skipped: true, labelBoxes: [] };
      }
      if (!offBuffer) {
        offBuffer = TR.createOffscreenBuffer();
      }

      var ctx = setup.ctx;
      var W = setup.cssWidth;
      var H = setup.cssHeight;
      var projectionMode = Boolean((layout && layout.projectionMode) || (state && state.projectionMode));
      var scale = CU.getVisualScale(W, H, projectionMode);
      var tracker = CU.createLabelTracker();

      var modState = state && state.interference ? state.interference : state || {};
      var t = state && Number.isFinite(state.t) ? state.t : 0;
      var evalRes = P.evaluateInterferenceProbe(modState, t);
      var params = evalRes.params;
      var cached = ensureField(P, params);
      var geo = computeLayout(W, H, P);
      lastGeo = geo;

      // Clean studio backdrop
      ctx.fillStyle = '#FAFBFC';
      ctx.fillRect(0, 0, W, H);

      // 1. Blit 2D wave field or amplitude map
      TR.blitPhasorField(ctx, offBuffer, cached.field, {
        rect: geo.tankRect,
        displayMode: params.displayMode,
        omegaT: params.omega * t,
        normMax: params.A1 + params.A2,
        signConvention: 'minusIm'
      });

      // 2. Optional textbook wavefront circles (solid crest, dashed trough)
      if (params.showWavefronts) {
        drawWavefrontCircles(ctx, geo, params, t);
      }

      // 3. Optional analytic constructive/destructive hyperbolas
      if (params.showHyperbolas) {
        drawHyperbolas(ctx, geo, cached.hyperbolas, params.displayMode === 'amplitude');
      }

      // 4. Segment S1-S2 axis & extrema ticks
      drawSourceAxis(ctx, geo, params, evalRes.lineCounts);

      // 5. Optional path-length rays r1, r2
      if (params.showRays) {
        drawProbeRays(ctx, geo, evalRes, scale, tracker, CU);
      }

      // 6. Sources S1, S2 & draggable probe P
      var tankBounds = { x: geo.tankRect.x + 4, y: geo.tankRect.y + 4, w: geo.tankRect.w - 8, h: geo.tankRect.h - 8 };
      TR.drawSourceMarker(
        ctx,
        geo.toCanvasX(params.s1.x),
        geo.toCanvasY(params.s1.y),
        '#2563EB',
        'S_1',
        params.omega * t,
        scale,
        tracker,
        tankBounds
      );
      TR.drawSourceMarker(
        ctx,
        geo.toCanvasX(params.s2.x),
        geo.toCanvasY(params.s2.y),
        '#0D9488',
        'S_2',
        params.omega * t + params.deltaPhi0,
        scale,
        tracker,
        tankBounds
      );
      TR.drawProbeMarker(
        ctx,
        geo.toCanvasX(params.probeX),
        geo.toCanvasY(params.probeY),
        hoverProbe || draggingProbe,
        scale,
        tracker,
        tankBounds
      );

      // 7. Tank frame, corner tag, and colorbar
      TR.drawTankFrame(ctx, geo.tankRect);
      var tagText = params.displayMode === 'amplitude' ? '振幅分布热图 |A(x,y)|' : '拖动黄点 P 实时测波程差 Δr';
      TR.drawTankTag(ctx, geo.tankRect.x + 10, geo.tankRect.y + 10, tagText, 'neutral');
      TR.drawTankColorbar(ctx, geo.tankRect, params.displayMode, scale, {
        left: params.displayMode === 'amplitude' ? '减弱 |A₁−A₂|' : '波谷 −',
        mid: params.displayMode === 'amplitude' ? '' : '0',
        right: params.displayMode === 'amplitude' ? '加强 A₁+A₂' : '波峰 +'
      });

      // 8. Right-side Probe P Real-Time Vibration Monitor
      drawProbeMonitor(ctx, geo, evalRes, scale, tracker, CU, TR);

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
      var modState = state && state.interference ? state.interference : state || {};
      var params = P.sanitizeInterferenceParams(modState);
      var tank = lastGeo.tankRect;

      var px = lastGeo.toCanvasX(params.probeX);
      var py = lastGeo.toCanvasY(params.probeY);
      var dist = Math.hypot(pt.x - px, pt.y - py);
      var inTank = pt.x >= tank.x && pt.x <= tank.x + tank.w && pt.y >= tank.y && pt.y <= tank.y + tank.h;

      if (eventType === 'down') {
        if (dist <= 24 || inTank) {
          draggingProbe = true;
          hoverProbe = true;
          var wx = P.clamp(lastGeo.toWorldX(pt.x), P.TANK.intXMin + 0.25, P.TANK.intXMax - 0.25);
          var wy = P.clamp(lastGeo.toWorldY(pt.y), P.TANK.intYMin + 0.25, P.TANK.intYMax - 0.25);
          return { patch: { probeX: wx, probeY: wy }, cursor: 'grabbing', captured: true };
        }
        return null;
      }

      if (eventType === 'move') {
        if (draggingProbe) {
          var mx = P.clamp(lastGeo.toWorldX(pt.x), P.TANK.intXMin + 0.25, P.TANK.intXMax - 0.25);
          var my = P.clamp(lastGeo.toWorldY(pt.y), P.TANK.intYMin + 0.25, P.TANK.intYMax - 0.25);
          return { patch: { probeX: mx, probeY: my }, cursor: 'grabbing', captured: true };
        }
        hoverProbe = dist <= 22;
        return { cursor: hoverProbe ? 'grab' : inTank ? 'crosshair' : 'default' };
      }

      if (eventType === 'up' || eventType === 'cancel' || eventType === 'leave') {
        var wasDragging = draggingProbe;
        draggingProbe = false;
        if (eventType === 'leave') hoverProbe = false;
        return { cursor: 'default', released: wasDragging };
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
