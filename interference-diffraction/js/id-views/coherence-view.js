/**
 * Module 2 View Renderer: Coherence Condition Explorer (Coherent f1 = f2 vs Incoherent f1 != f2).
 * Left stage: 2D dual-frequency wave tank showing crisp stationary interference bands when f1 = f2,
 * vs continuously drifting interference fringes & uniform smeared time-average when f1 != f2.
 * Right stage: Long-window probe P waveform & beat amplitude envelope proving why non-coherent
 * waves alternate between strong and weak (beats) and cannot maintain stable interference zones.
 * Classic <script defer> UMD attaching to window.EduIdLab.Views.coherence.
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
    root.EduIdLab.Views.coherence = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function (PhysicsDep, CUDep, TRDep) {
    'use strict';

    var CANVAS_ID = 'canvas-coherence';
    var GRID_COLS = 204;
    var GRID_ROWS = 136;

    var fieldCacheKey = '';
    var fieldCache = null;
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
        params.mode,
        params.f1.toFixed(4),
        params.f2.toFixed(4),
        params.v.toFixed(4),
        params.d.toFixed(4),
        params.deltaPhi0.toFixed(4),
        params.A.toFixed(3)
      ].join('|');
      if (fieldCacheKey !== key || !fieldCache) {
        fieldCache = P.computeCoherenceField(params, GRID_COLS, GRID_ROWS);
        fieldCacheKey = key;
      }
      return fieldCache;
    }

    function computeLayout(W, H, P) {
      var compact = W < 620;
      var pad = compact ? 10 : 14;
      var gap = compact ? 10 : 16;
      var tankRect;
      var plotRect;

      if (!compact) {
        var availW = W - pad * 2 - gap;
        var tankH = H - pad * 2;
        var tankW = Math.max(240, Math.min(availW * 0.63, tankH * 1.5));
        var fittedH = Math.min(tankH, tankW / 1.5);
        tankRect = { x: pad, y: pad + (tankH - fittedH) / 2, w: tankW, h: fittedH };
        var plotX = tankRect.x + tankRect.w + gap;
        plotRect = { x: plotX, y: pad, w: Math.max(180, W - pad - plotX), h: H - pad * 2 };
      } else {
        var topH = Math.round((H - pad * 2 - gap) * 0.62);
        tankRect = { x: pad, y: pad, w: W - pad * 2, h: topH };
        plotRect = { x: pad, y: pad + topH + gap, w: W - pad * 2, h: H - pad * 2 - gap - topH };
      }

      var xMin = P.TANK.intXMin;
      var xMax = P.TANK.intXMax;
      var yMin = P.TANK.intYMin;
      var yMax = P.TANK.intYMax;

      return {
        compact: compact,
        tankRect: tankRect,
        plotRect: plotRect,
        toCanvasX: function (wx) { return tankRect.x + ((wx - xMin) / (xMax - xMin)) * tankRect.w; },
        toCanvasY: function (wy) { return tankRect.y + ((yMax - wy) / (yMax - yMin)) * tankRect.h; },
        toWorldX: function (cx) { return xMin + ((cx - tankRect.x) / tankRect.w) * (xMax - xMin); },
        toWorldY: function (cy) { return yMax - ((cy - tankRect.y) / tankRect.h) * (yMax - yMin); }
      };
    }

    /**
     * Draw right-hand Beat / Stability Monitor:
     * Top chart: y_P(t) + instantaneous beat amplitude envelope ±A_env(t) over a wide 12s window.
     * Bottom bar: Phase difference Δφ(t) indicator showing locked phase vs rotating phase!
     */
    function drawStabilityMonitor(ctx, geo, evalRes, scale, CU, TR) {
      var rect = geo.plotRect;
      var p = evalRes.params;
      var t = evalRes.t;

      ctx.save();
      ctx.beginPath();
      TR.drawRoundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 9);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.09)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      var padX = 12;
      var headY = rect.y + 15;
      ctx.save();
      ctx.font = CU.buildUiFont(geo.compact ? 11 : 12 * Math.min(scale, 1.1), true);
      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.isCoherent ? 'P 点稳定振动包络' : 'P 点拍频起伏（强弱交替）', rect.x + padX, headY);

      var badgeText = p.isCoherent ? '稳定相干' : '条纹漂移';
      var badgeFg = p.isCoherent ? '#0F766E' : '#BE123C';
      var badgeBg = p.isCoherent ? 'rgba(13, 148, 136, 0.12)' : 'rgba(225, 29, 72, 0.11)';
      ctx.font = CU.buildUiFont(10.2, true);
      var bw = ctx.measureText(badgeText).width + 12;
      var bx = rect.x + rect.w - padX - bw;
      ctx.beginPath();
      TR.drawRoundedRectPath(ctx, bx, headY - 9, bw, 18, 999);
      ctx.fillStyle = badgeBg;
      ctx.fill();
      ctx.fillStyle = badgeFg;
      ctx.textAlign = 'center';
      ctx.fillText(badgeText, bx + bw / 2, headY + 0.5);
      ctx.restore();

      // Main waveform + beat envelope plot
      var phaseCardH = geo.compact ? 0 : 72;
      var plotTop = headY + 18;
      var plotBot = rect.y + rect.h - (geo.compact ? 16 : phaseCardH + 20);
      var plotLeft = rect.x + padX;
      var plotRight = rect.x + rect.w - padX;
      var plotW = Math.max(60, plotRight - plotLeft);
      var plotH = Math.max(44, plotBot - plotTop);

      var yLim = p.A * 2.35;
      var winSpan = p.isCoherent ? 5.5 : Math.min(16, Math.max(8, p.beatPeriod * 1.65));
      var tStart = Math.max(0, t - winSpan * 0.75);
      var tEnd = tStart + winSpan;

      var xScale = CU.createLinearScale(tStart, tEnd, plotLeft, plotRight);
      var yScale = CU.createLinearScale(-yLim, yLim, plotBot, plotTop);
      var yZero = yScale(0);

      ctx.save();
      ctx.fillStyle = '#FAFBFC';
      ctx.fillRect(plotLeft, plotTop, plotW, plotH);
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(plotLeft, yZero);
      ctx.lineTo(plotRight, yZero);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.10)';
      ctx.strokeRect(plotLeft, plotTop, plotW, plotH);
      ctx.restore();

      var samples = 180;
      var wavePts = [];
      var envTopPts = [];
      var envBotPts = [];
      var kr1 = p.k1 * evalRes.r1;
      var kr2 = p.k2 * evalRes.r2;

      for (var i = 0; i <= samples; i += 1) {
        var tau = tStart + (i / samples) * winSpan;
        var phi1 = p.omega1 * tau - kr1;
        var phi2 = p.omega2 * tau - kr2 + p.deltaPhi0;
        var yVal = p.A * (Math.sin(phi1) + Math.sin(phi2));
        var env = 2 * p.A * Math.abs(Math.cos((phi1 - phi2) / 2));
        var cx = xScale(tau);
        wavePts.push([cx, yScale(yVal)]);
        envTopPts.push([cx, yScale(env)]);
        envBotPts.push([cx, yScale(-env)]);
      }

      // Draw ±envelope dashed curves
      var envColor = p.isCoherent ? 'rgba(13, 148, 136, 0.72)' : 'rgba(225, 29, 72, 0.78)';
      CU.drawCurve(ctx, envTopPts, { color: envColor, lineWidth: 1.5, dash: [5, 3] });
      CU.drawCurve(ctx, envBotPts, { color: envColor, lineWidth: 1.5, dash: [5, 3] });
      CU.drawCurve(ctx, wavePts, { color: '#0F172A', lineWidth: 1.9 });

      // Current time marker & live bead
      var curX = xScale(t);
      var curY = yScale(evalRes.yTotal);
      ctx.save();
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.55)';
      ctx.lineWidth = 1.1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(curX, plotTop);
      ctx.lineTo(curX, plotBot);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(curX, curY, 4.5, 0, 2 * Math.PI);
      ctx.fillStyle = '#F59E0B';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
      ctx.restore();

      // Bottom Phasor / Phase-Lock Dial Card (on desktop/tablet)
      if (!geo.compact) {
        var cardY = plotBot + 10;
        var cardH = rect.y + rect.h - cardY - 10;
        ctx.save();
        ctx.beginPath();
        TR.drawRoundedRectPath(ctx, plotLeft, cardY, plotW, cardH, 8);
        ctx.fillStyle = '#F8FAFC';
        ctx.fill();
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Compact phase-difference vector dial on the left
        var dialR = Math.min(23, cardH * 0.38);
        var dcx = plotLeft + dialR + 14;
        var dcy = cardY + cardH * 0.5;
        ctx.beginPath();
        ctx.arc(dcx, dcy, dialR, 0, 2 * Math.PI);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.16)';
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Reference phasor 1 (horizontal cobalt)
        ctx.strokeStyle = '#2563EB';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(dcx, dcy);
        ctx.lineTo(dcx + dialR * 0.85, dcy);
        ctx.stroke();

        // Relative phasor 2 rotated by Δφ(P, t)
        var angle = -evalRes.wrappedDeltaPhi;
        ctx.strokeStyle = p.isCoherent ? '#0D9488' : '#E11D48';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(dcx, dcy);
        ctx.lineTo(dcx + dialR * 0.85 * Math.cos(angle), dcy + dialR * 0.85 * Math.sin(angle));
        ctx.stroke();

        // Explanatory status text next to dial
        var tx = dcx + dialR + 14;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.font = CU.buildUiFont(11, true);
        ctx.fillStyle = p.isCoherent ? '#0F766E' : '#BE123C';
        ctx.fillText(
          p.isCoherent ? '相位差 Δφ 锁死恒定' : '相位差 Δφ(t) 持续旋转',
          tx,
          cardY + 11
        );
        ctx.font = CU.buildUiFont(10.2, false);
        ctx.fillStyle = '#475569';
        var subLine1 = p.isCoherent
          ? '加强与减弱位置固定不变'
          : '拍周期 T拍 = ' + p.beatPeriod.toFixed(2) + ' s';
        var subLine2 = p.isCoherent
          ? '切换「时间平均」仍可见清晰双曲线'
          : '时间平均后强弱完全抹平（无稳定干涉）';
        ctx.fillText(subLine1, tx, cardY + 28);
        ctx.fillText(subLine2, tx, cardY + 44);
        ctx.restore();
      }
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

      var modState = state && state.coherence ? state.coherence : state || {};
      var t = state && Number.isFinite(state.t) ? state.t : 0;
      var evalRes = P.evaluateCoherenceProbe(modState, t);
      var params = evalRes.params;
      var field = ensureField(P, params);
      var geo = computeLayout(W, H, P);
      lastGeo = geo;

      ctx.fillStyle = '#FAFBFC';
      ctx.fillRect(0, 0, W, H);

      // 1. Blit 2D dual-frequency field or time-averaged amplitude map
      TR.blitCoherenceField(ctx, offBuffer, field, {
        rect: geo.tankRect,
        displayMode: params.displayMode,
        omega1T: params.omega1 * t,
        omega2T: params.omega2 * t
      });

      // 2. Dashed path lines to probe P
      ctx.save();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      var px = geo.toCanvasX(params.probeX);
      var py = geo.toCanvasY(params.probeY);
      ctx.beginPath();
      ctx.moveTo(geo.toCanvasX(params.s1.x), geo.toCanvasY(params.s1.y));
      ctx.lineTo(px, py);
      ctx.lineTo(geo.toCanvasX(params.s2.x), geo.toCanvasY(params.s2.y));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // 3. Sources & probe marker
      var bounds = { x: geo.tankRect.x + 4, y: geo.tankRect.y + 4, w: geo.tankRect.w - 8, h: geo.tankRect.h - 8 };
      TR.drawSourceMarker(
        ctx,
        geo.toCanvasX(params.s1.x),
        geo.toCanvasY(params.s1.y),
        '#2563EB',
        'S_1 (' + params.f1.toFixed(2) + ' Hz)',
        params.omega1 * t,
        scale,
        tracker,
        bounds
      );
      TR.drawSourceMarker(
        ctx,
        geo.toCanvasX(params.s2.x),
        geo.toCanvasY(params.s2.y),
        '#0D9488',
        'S_2 (' + params.f2.toFixed(2) + ' Hz)',
        params.omega2 * t + params.deltaPhi0,
        scale,
        tracker,
        bounds
      );
      TR.drawProbeMarker(ctx, px, py, hoverProbe || draggingProbe, scale, tracker, bounds);

      // 4. Tank frame, badge & colorbar
      TR.drawTankFrame(ctx, geo.tankRect);
      var tagText =
        params.displayMode === 'average'
          ? params.isCoherent
            ? '时间平均振幅：稳定双曲线清晰保留'
            : '时间平均振幅：强弱抹平为均匀 √2 A'
          : params.isCoherent
            ? '同频相干：加强/减弱区空间静止'
            : '异频非相干：波峰交点持续漂移';
      TR.drawTankTag(
        ctx,
        geo.tankRect.x + 10,
        geo.tankRect.y + 10,
        tagText,
        params.isCoherent ? 'teal' : 'crimson'
      );
      TR.drawTankColorbar(ctx, geo.tankRect, params.displayMode === 'average' ? 'amplitude' : 'wave', scale, {
        left: params.displayMode === 'average' ? '0' : '波谷 −',
        mid: params.displayMode === 'average' ? '√2 A' : '0',
        right: params.displayMode === 'average' ? '2A' : '波峰 +'
      });

      // 5. Right-side Beat / Stability Monitor
      drawStabilityMonitor(ctx, geo, evalRes, scale, CU, TR);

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
      var modState = state && state.coherence ? state.coherence : state || {};
      var params = P.sanitizeCoherenceParams(modState);
      var tank = lastGeo.tankRect;
      var px = lastGeo.toCanvasX(params.probeX);
      var py = lastGeo.toCanvasY(params.probeY);
      var dist = Math.hypot(pt.x - px, pt.y - py);
      var inTank = pt.x >= tank.x && pt.x <= tank.x + tank.w && pt.y >= tank.y && pt.y <= tank.y + tank.h;

      if (eventType === 'down') {
        if (dist <= 24 || inTank) {
          draggingProbe = true;
          hoverProbe = true;
          return {
            patch: {
              probeX: P.clamp(lastGeo.toWorldX(pt.x), P.TANK.intXMin + 0.25, P.TANK.intXMax - 0.25),
              probeY: P.clamp(lastGeo.toWorldY(pt.y), P.TANK.intYMin + 0.25, P.TANK.intYMax - 0.25)
            },
            cursor: 'grabbing',
            captured: true
          };
        }
        return null;
      }

      if (eventType === 'move') {
        if (draggingProbe) {
          return {
            patch: {
              probeX: P.clamp(lastGeo.toWorldX(pt.x), P.TANK.intXMin + 0.25, P.TANK.intXMax - 0.25),
              probeY: P.clamp(lastGeo.toWorldY(pt.y), P.TANK.intYMin + 0.25, P.TANK.intYMax - 0.25)
            },
            cursor: 'grabbing',
            captured: true
          };
        }
        hoverProbe = dist <= 22;
        return { cursor: hoverProbe ? 'grab' : inTank ? 'crosshair' : 'default' };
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
