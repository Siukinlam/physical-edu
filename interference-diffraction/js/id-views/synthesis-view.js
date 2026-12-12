/**
 * Module 4 View Renderer: Obstacle Diffraction (Babinet) & Double-Slit Synthesis.
 * Submode A ('obstacle'): Solid barrier of width b facing incident plane waves, draggable edges
 * to adjust b directly on canvas, geometric shadow behind obstacle, and screen amplitude profile.
 * Submode B ('doubleSlit'): Dual-slit barrier (slit width a, separation d) showing how single-slit
 * diffraction spreads both beams to overlap and interfere, with screen profile + dashed diffraction envelope!
 * Classic <script defer> UMD attaching to window.EduIdLab.Views.synthesis.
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
    root.EduIdLab.Views.synthesis = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function (PhysicsDep, CUDep, TRDep) {
    'use strict';

    var CANVAS_ID = 'canvas-synthesis';
    var GRID_COLS = 216;
    var GRID_ROWS = 156;

    var fieldCacheKey = '';
    var fieldCache = null;
    var offBuffer = null;
    var lastGeo = null;
    var hoverHandle = false;
    var draggingHandle = false;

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
        params.submode,
        params.obstacleWidth.toFixed(4),
        params.slitWidth.toFixed(4),
        params.slitSep.toFixed(4),
        params.lambda.toFixed(4),
        params.A.toFixed(3)
      ].join('|');
      if (fieldCacheKey !== key || !fieldCache) {
        fieldCache = P.computeSynthesisField(params, GRID_COLS, GRID_ROWS);
        fieldCacheKey = key;
      }
      return fieldCache;
    }

    function computeLayout(W, H, P) {
      var compact = W < 560;
      var pad = compact ? 10 : 14;
      var gap = compact ? 8 : 14;
      var availW = W - pad * 2;
      var tankH = H - pad * 2;
      var screenW = compact ? Math.max(90, Math.round(availW * 0.26)) : Math.max(158, Math.round(availW * 0.25));
      var tankW = availW - screenW - gap;

      var tankRect = { x: pad, y: pad, w: tankW, h: tankH };
      var screenRect = { x: pad + tankW + gap, y: pad, w: screenW, h: tankH };

      var xMin = P.TANK.diffXMin;
      var xMax = P.TANK.diffXMax;
      var yMin = P.TANK.diffYMin;
      var yMax = P.TANK.diffYMax;

      return {
        compact: compact,
        tankRect: tankRect,
        screenRect: screenRect,
        toCanvasX: function (wx) { return tankRect.x + ((wx - xMin) / (xMax - xMin)) * tankRect.w; },
        toCanvasY: function (wy) { return tankRect.y + ((yMax - wy) / (yMax - yMin)) * tankRect.h; },
        toWorldY: function (cy) { return yMax - ((cy - tankRect.y) / tankRect.h) * (yMax - yMin); },
        pxPerMeterX: tankRect.w / (xMax - xMin),
        pxPerMeterY: tankRect.h / (yMax - yMin),
        splitCol: Math.round(((P.TANK.barrierX - xMin) / (xMax - xMin)) * GRID_COLS)
      };
    }

    function drawObstacleOverlay(ctx, geo, params, scale, tracker, P, CU, TR) {
      var bx = geo.toCanvasX(P.TANK.barrierX);
      var sx = geo.toCanvasX(P.TANK.screenX);
      var barW = 12;
      var yTop = geo.toCanvasY(params.obstacleWidth / 2);
      var yBot = geo.toCanvasY(-params.obstacleWidth / 2);

      // Optional geometric shadow zone behind obstacle
      if (params.showShadow) {
        ctx.save();
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(bx, yTop);
        ctx.lineTo(geo.tankRect.x + geo.tankRect.w, yTop);
        ctx.moveTo(bx, yBot);
        ctx.lineTo(geo.tankRect.x + geo.tankRect.w, yBot);
        ctx.stroke();

        // Screen monitoring line
        ctx.strokeStyle = 'rgba(13, 148, 136, 0.52)';
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(sx, geo.tankRect.y);
        ctx.lineTo(sx, geo.tankRect.y + geo.tankRect.h);
        ctx.stroke();
        ctx.setLineDash([]);

        if (yBot - yTop > 28) {
          ctx.font = CU.buildUiFont(10.2, true);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.60)';
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText('障碍物几何阴影区', sx - 8, geo.toCanvasY(0));
        }
        ctx.restore();
      }

      // Hatched solid obstacle block + top/bottom draggable handles
      TR.drawBarrierSegment(ctx, bx - barW / 2, yTop, barW, Math.max(4, yBot - yTop));
      TR.drawJawHandle(ctx, bx, yTop, hoverHandle || draggingHandle);
      TR.drawJawHandle(ctx, bx, yBot, hoverHandle || draggingHandle);

      var bounds = { x: geo.tankRect.x + 4, y: geo.tankRect.y + 4, w: geo.tankRect.w - 8, h: geo.tankRect.h - 8 };
      CU.drawMathLabel(ctx, 'b = ' + params.obstacleWidth.toFixed(1) + ' m', bx - 14, geo.toCanvasY(0), {
        color: '#0F172A',
        fontSize: 11 * Math.min(scale, 1.12),
        bold: true,
        align: 'right',
        baseline: 'middle',
        bg: 'rgba(255, 255, 255, 0.94)',
        borderColor: 'rgba(15, 23, 42, 0.14)',
        padX: 5,
        padY: 2,
        tracker: tracker,
        bounds: bounds
      });
    }

    function drawDoubleSlitOverlay(ctx, geo, params, scale, tracker, P, CU, TR) {
      var bx = geo.toCanvasX(P.TANK.barrierX);
      var sx = geo.toCanvasX(P.TANK.screenX);
      var barW = 10;
      var halfD = params.slitSep / 2;
      var halfA = params.slitWidth / 2;

      var yTopSlitTop = geo.toCanvasY(halfD + halfA);
      var yTopSlitBot = geo.toCanvasY(halfD - halfA);
      var yBotSlitTop = geo.toCanvasY(-halfD + halfA);
      var yBotSlitBot = geo.toCanvasY(-halfD - halfA);

      // Screen monitoring line
      ctx.save();
      ctx.strokeStyle = 'rgba(13, 148, 136, 0.52)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(sx, geo.tankRect.y);
      ctx.lineTo(sx, geo.tankRect.y + geo.tankRect.h);
      ctx.stroke();

      // Subtle central axis y = 0
      if (params.showShadow) {
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(bx, geo.toCanvasY(0));
        ctx.lineTo(geo.tankRect.x + geo.tankRect.w, geo.toCanvasY(0));
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();

      // Three hatched barrier sections: top wall, central divider, bottom wall
      TR.drawBarrierSegment(ctx, bx - barW / 2, geo.tankRect.y, barW, Math.max(0, yTopSlitTop - geo.tankRect.y));
      TR.drawBarrierSegment(ctx, bx - barW / 2, yTopSlitBot, barW, Math.max(2, yBotSlitTop - yTopSlitBot));
      TR.drawBarrierSegment(ctx, bx - barW / 2, yBotSlitBot, barW, Math.max(0, geo.tankRect.y + geo.tankRect.h - yBotSlitBot));

      // Draggable handles at slit centers (vertical drag adjusts slit separation d!)
      var yS1 = geo.toCanvasY(halfD);
      var yS2 = geo.toCanvasY(-halfD);
      TR.drawJawHandle(ctx, bx, yS1, hoverHandle || draggingHandle);
      TR.drawJawHandle(ctx, bx, yS2, hoverHandle || draggingHandle);

      var bounds = { x: geo.tankRect.x + 4, y: geo.tankRect.y + 4, w: geo.tankRect.w - 8, h: geo.tankRect.h - 8 };
      CU.drawMathLabel(ctx, 'd = ' + params.slitSep.toFixed(1) + ' m', bx - 14, geo.toCanvasY(0), {
        color: '#0F172A',
        fontSize: 10.8 * Math.min(scale, 1.12),
        bold: true,
        align: 'right',
        baseline: 'middle',
        bg: 'rgba(255, 255, 255, 0.94)',
        borderColor: 'rgba(15, 23, 42, 0.14)',
        padX: 5,
        padY: 2,
        tracker: tracker,
        bounds: bounds
      });
    }

    function drawScreenProfile(ctx, geo, field, params, scale, CU, TR) {
      var rect = geo.screenRect;
      if (!rect) return;
      var isObs = params.submode === 'obstacle';

      ctx.save();
      ctx.beginPath();
      TR.drawRoundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 9);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.09)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      var padX = geo.compact ? 8 : 11;
      var plotLeft = rect.x + padX;
      var plotRight = rect.x + rect.w - padX;
      var plotW = Math.max(36, plotRight - plotLeft);
      var usableW = plotW - 6;

      ctx.save();
      ctx.beginPath();
      TR.drawRoundedRectPath(ctx, rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2, 8);
      ctx.clip();

      if (isObs) {
        var yTop = geo.toCanvasY(params.obstacleWidth / 2);
        var yBot = geo.toCanvasY(-params.obstacleWidth / 2);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.05)';
        ctx.fillRect(plotLeft, yTop, plotW, Math.max(0, yBot - yTop));
        if (params.showShadow) {
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(plotLeft, yTop);
          ctx.lineTo(plotRight, yTop);
          ctx.moveTo(plotLeft, yBot);
          ctx.lineTo(plotRight, yBot);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // Baseline x = plotLeft (A = 0)
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(plotLeft, rect.y + 30);
      ctx.lineTo(plotLeft, rect.y + rect.h - 24);
      ctx.stroke();

      var profile = field.screenProfile;
      var maxScale = isObs ? Math.max(params.A * 1.4, field.peakScreenAmp) : Math.max(field.peakScreenAmp * 1.05, 0.4 * params.A);

      // In double-slit mode, draw single-slit diffraction envelope dashed teal curve first
      if (!isObs && params.showEnvelope) {
        ctx.beginPath();
        for (var e = 0; e < profile.length; e += 1) {
          var ex = plotLeft + Math.min(1, profile[e].envAmp / maxScale) * usableW;
          var ey = geo.toCanvasY(profile[e].y);
          if (e === 0) ctx.moveTo(ex, ey);
          else ctx.lineTo(ex, ey);
        }
        ctx.strokeStyle = 'rgba(13, 148, 136, 0.78)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Fill and stroke resultant amplitude curve A(y)
      ctx.beginPath();
      ctx.moveTo(plotLeft, geo.toCanvasY(profile[0].y));
      for (var i = 0; i < profile.length; i += 1) {
        var px = plotLeft + Math.min(1, profile[i].amp / maxScale) * usableW;
        var py = geo.toCanvasY(profile[i].y);
        ctx.lineTo(px, py);
      }
      ctx.lineTo(plotLeft, geo.toCanvasY(profile[profile.length - 1].y));
      ctx.closePath();
      var grad = ctx.createLinearGradient(plotLeft, 0, plotRight, 0);
      grad.addColorStop(0, 'rgba(37, 99, 235, 0.06)');
      grad.addColorStop(1, 'rgba(37, 99, 235, 0.28)');
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      for (var j = 0; j < profile.length; j += 1) {
        var cx = plotLeft + Math.min(1, profile[j].amp / maxScale) * usableW;
        var cy = geo.toCanvasY(profile[j].y);
        if (j === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      }
      ctx.strokeStyle = '#1D4ED8';
      ctx.lineWidth = 2.1;
      ctx.stroke();

      // Header text
      ctx.font = CU.buildUiFont(geo.compact ? 10 : 11 * Math.min(scale, 1.08), true);
      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(
        isObs ? (geo.compact ? '屏上振幅 A(y)' : '后方观察屏振幅 A(y)') : (geo.compact ? '条纹与包络' : '双缝条纹与衍射包络'),
        rect.x + padX,
        rect.y + 9
      );

      // Legend / footer readout
      ctx.font = CU.buildUiFont(geo.compact ? 9.3 : 10, true);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      if (isObs) {
        ctx.fillStyle = field.shadowPenetration > 0.65 ? '#0F766E' : '#BE123C';
        ctx.fillText(
          '阴影区穿透率 ' + (field.shadowPenetration * 100).toFixed(0) + '%',
          rect.x + padX,
          rect.y + rect.h - 7
        );
      } else {
        ctx.fillStyle = '#0F766E';
        ctx.fillText(
          params.showEnvelope ? '虚线：单缝衍射包络' : '实线：双缝干涉振幅',
          rect.x + padX,
          rect.y + rect.h - 7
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

      var modState = state && state.synthesis ? state.synthesis : state || {};
      var t = state && Number.isFinite(state.t) ? state.t : 0;
      var params = P.sanitizeSynthesisParams(modState);
      var field = ensureField(P, params);
      var geo = computeLayout(W, H, P);
      lastGeo = geo;

      ctx.fillStyle = '#FAFBFC';
      ctx.fillRect(0, 0, W, H);

      // 1. Blit 2D wave field or amplitude heatmap
      TR.blitPhasorField(ctx, offBuffer, field, {
        rect: geo.tankRect,
        displayMode: params.displayMode,
        omegaT: params.omega * t,
        normMax: params.submode === 'obstacle' ? params.A * 1.2 : params.A * 1.15,
        rightVisualGain: field.rightVisualGain,
        splitCol: geo.splitCol,
        signConvention: 'plusIm'
      });

      // 2. Mode-specific barrier & interactive handles
      if (params.submode === 'obstacle') {
        drawObstacleOverlay(ctx, geo, params, scale, tracker, P, CU, TR);
      } else {
        drawDoubleSlitOverlay(ctx, geo, params, scale, tracker, P, CU, TR);
      }

      // Incident wavelength ruler
      var bx = geo.toCanvasX(P.TANK.barrierX);
      var rulerX1 = geo.tankRect.x + 14;
      var rulerX2 = Math.min(bx - 14, rulerX1 + params.lambda * geo.pxPerMeterX);
      var bounds = { x: geo.tankRect.x + 4, y: geo.tankRect.y + 4, w: geo.tankRect.w - 8, h: geo.tankRect.h - 8 };
      if (rulerX2 - rulerX1 >= 24) {
        var rulerY = geo.tankRect.y + 52;
        CU.drawDimensionBracket(ctx, rulerX1, rulerY, rulerX2, rulerY, 'λ = ' + params.lambda.toFixed(1) + ' m', {
          color: '#1D4ED8',
          fontSize: 10.5 * Math.min(scale, 1.1),
          tickSize: 5,
          side: 'bottom',
          bg: 'rgba(255, 255, 255, 0.94)',
          borderColor: 'rgba(37, 99, 235, 0.22)',
          tracker: tracker,
          bounds: bounds
        });
      }

      // 3. Tank frame, status tag & colorbar
      TR.drawTankFrame(ctx, geo.tankRect);
      var tagText;
      var tagTone;
      if (params.submode === 'obstacle') {
        tagText = params.obsRegimeLabel + ' · 拖动上下边缘调 b';
        tagTone = params.ratio >= 0.85 ? 'teal' : params.ratio < 0.35 ? 'crimson' : 'amber';
      } else {
        tagText = '双缝衍射+干涉综合 · 拖动缝心调间距 d';
        tagTone = 'teal';
      }
      TR.drawTankTag(ctx, geo.tankRect.x + 10, geo.tankRect.y + 10, tagText, tagTone);
      TR.drawTankColorbar(ctx, geo.tankRect, params.displayMode, scale, {
        left: params.displayMode === 'amplitude' ? '减弱/阴影' : '波谷 −',
        mid: params.displayMode === 'amplitude' ? '' : '0',
        right: params.displayMode === 'amplitude' ? '加强峰' : '波峰 +'
      });

      // 4. Right-hand observation screen profile
      drawScreenProfile(ctx, geo, field, params, scale, CU, TR);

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
      var modState = state && state.synthesis ? state.synthesis : state || {};
      var params = P.sanitizeSynthesisParams(modState);

      var bx = lastGeo.toCanvasX(P.TANK.barrierX);
      var nearBarrier = Math.abs(pt.x - bx) <= 26;
      var yH1 = params.submode === 'obstacle'
        ? lastGeo.toCanvasY(params.obstacleWidth / 2)
        : lastGeo.toCanvasY(params.slitSep / 2);
      var yH2 = params.submode === 'obstacle'
        ? lastGeo.toCanvasY(-params.obstacleWidth / 2)
        : lastGeo.toCanvasY(-params.slitSep / 2);
      var nearH = nearBarrier && (Math.abs(pt.y - yH1) <= 22 || Math.abs(pt.y - yH2) <= 22);

      function buildPatch(cy) {
        var wy = Math.abs(lastGeo.toWorldY(cy));
        if (params.submode === 'obstacle') {
          return { obstacleWidth: Math.round(P.clamp(wy * 2, 0.4, 5.6) * 10) / 10 };
        }
        var minSep = Math.max(1.6, params.slitWidth + 0.6);
        return { slitSep: Math.round(P.clamp(wy * 2, minSep, 6.2) * 10) / 10 };
      }

      if (eventType === 'down') {
        if (nearH || nearBarrier) {
          draggingHandle = true;
          hoverHandle = true;
          return { patch: buildPatch(pt.y), cursor: 'ns-resize', captured: true };
        }
        return null;
      }

      if (eventType === 'move') {
        if (draggingHandle) {
          return { patch: buildPatch(pt.y), cursor: 'ns-resize', captured: true };
        }
        hoverHandle = nearH;
        return { cursor: nearH ? 'ns-resize' : 'default' };
      }

      if (eventType === 'up' || eventType === 'cancel' || eventType === 'leave') {
        var was = draggingHandle;
        draggingHandle = false;
        if (eventType === 'leave') hoverHandle = false;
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
