/**
 * Module 3 View Renderer: Single-Slit Mechanical Wave Diffraction (Kirchhoff-Fresnel).
 * Left stage: 2D ripple tank with incident plane wave, architectural hatched slit barrier
 * with directly draggable upper/lower slit jaws (live a control!), optional Huygens secondary
 * wavelet arcs, geometric shadow zone guides, and λ dimension bracket.
 * Right stage: Synchronized vertical observation screen plotting exact amplitude distribution A(y)
 * aligned 1:1 with the tank y-axis, highlighting energy diffracting into the geometric shadow!
 * Classic <script defer> UMD attaching to window.EduIdLab.Views.singleSlit.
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
    root.EduIdLab.Views.singleSlit = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function (PhysicsDep, CUDep, TRDep) {
    'use strict';

    var CANVAS_ID = 'canvas-single-slit';
    var GRID_COLS = 216;
    var GRID_ROWS = 156;

    var fieldCacheKey = '';
    var fieldCache = null;
    var offBuffer = null;
    var lastGeo = null;
    var hoverJaw = false;
    var draggingJaw = false;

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
        params.slitWidth.toFixed(4),
        params.lambda.toFixed(4),
        params.A.toFixed(3)
      ].join('|');
      if (fieldCacheKey !== key || !fieldCache) {
        fieldCache = P.computeSingleSlitField(params, GRID_COLS, GRID_ROWS);
        fieldCacheKey = key;
      }
      return fieldCache;
    }

    function computeLayout(W, H, P, showScreen) {
      var compact = W < 560;
      var pad = compact ? 10 : 14;
      var gap = compact ? 8 : 14;
      var availW = W - pad * 2;
      var tankH = H - pad * 2;
      var screenW = showScreen ? (compact ? Math.max(88, Math.round(availW * 0.25)) : Math.max(150, Math.round(availW * 0.24))) : 0;
      var tankW = showScreen ? availW - screenW - gap : availW;

      var tankRect = { x: pad, y: pad, w: tankW, h: tankH };
      var screenRect = showScreen
        ? { x: pad + tankW + gap, y: pad, w: screenW, h: tankH }
        : null;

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

    function drawHuygensWavelets(ctx, geo, params, t, P) {
      var tank = geo.tankRect;
      var bx = geo.toCanvasX(P.TANK.barrierX);
      var pxPerM = (geo.pxPerMeterX + geo.pxPerMeterY) * 0.5;
      var halfA = params.slitWidth / 2;
      var numPts = params.slitWidth < 1.2 ? 3 : params.slitWidth < 3.0 ? 5 : 7;
      var frac = (((t / params.period - 0.25) % 1) + 1) % 1;

      ctx.save();
      ctx.beginPath();
      ctx.rect(bx, tank.y, tank.x + tank.w - bx, tank.h);
      ctx.clip();

      for (var i = 0; i < numPts; i += 1) {
        var wy = numPts === 1 ? 0 : -halfA + ((i + 0.5) / numPts) * params.slitWidth;
        var sy = geo.toCanvasY(wy);

        // Secondary wavelet crest arcs (first 2 wavefronts)
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.42)';
        ctx.lineWidth = 1.05;
        ctx.setLineDash([4, 3]);
        for (var ring = 0; ring < 2; ring += 1) {
          var rM = (frac + ring) * params.lambda;
          if (rM < 0.08) continue;
          ctx.beginPath();
          ctx.arc(bx, sy, rM * pxPerM, -Math.PI / 2, Math.PI / 2);
          ctx.stroke();
        }
        ctx.setLineDash([]);

        // Small amber secondary wavelet dot at slit plane
        ctx.beginPath();
        ctx.arc(bx, sy, 2.8, 0, 2 * Math.PI);
        ctx.fillStyle = '#F59E0B';
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawGeometricShadow(ctx, geo, params, P, CU) {
      var bx = geo.toCanvasX(P.TANK.barrierX);
      var rightEdge = geo.tankRect.x + geo.tankRect.w;
      var yTop = geo.toCanvasY(params.slitWidth / 2);
      var yBot = geo.toCanvasY(-params.slitWidth / 2);

      ctx.save();
      // Subtle geometric shadow zone boundary dashed lines
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.46)';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(bx, yTop);
      ctx.lineTo(rightEdge, yTop);
      ctx.moveTo(bx, yBot);
      ctx.lineTo(rightEdge, yBot);
      ctx.stroke();
      ctx.setLineDash([]);

      // Screen monitoring line inside tank
      var sx = geo.toCanvasX(P.TANK.screenX);
      ctx.strokeStyle = 'rgba(13, 148, 136, 0.52)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(sx, geo.tankRect.y);
      ctx.lineTo(sx, geo.tankRect.y + geo.tankRect.h);
      ctx.stroke();
      ctx.setLineDash([]);

      // Subtle shadow labels if enough vertical space
      ctx.font = CU.buildUiFont(10, true);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.62)';
      ctx.textAlign = 'right';
      if (yTop - geo.tankRect.y > 22) {
        ctx.textBaseline = 'top';
        ctx.fillText('几何阴影区', sx - 6, geo.tankRect.y + 8);
      }
      if (geo.tankRect.y + geo.tankRect.h - yBot > 22) {
        ctx.textBaseline = 'bottom';
        ctx.fillText('几何阴影区', sx - 6, geo.tankRect.y + geo.tankRect.h - 8);
      }
      ctx.restore();
    }

    function drawScreenProfile(ctx, geo, field, params, scale, CU, TR) {
      var rect = geo.screenRect;
      if (!rect) return;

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
      var yTopSlit = geo.toCanvasY(params.slitWidth / 2);
      var yBotSlit = geo.toCanvasY(-params.slitWidth / 2);

      // Shade geometric shadow zones on screen card
      ctx.save();
      ctx.beginPath();
      TR.drawRoundedRectPath(ctx, rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2, 8);
      ctx.clip();

      ctx.fillStyle = 'rgba(15, 23, 42, 0.04)';
      ctx.fillRect(plotLeft, rect.y, plotW, Math.max(0, yTopSlit - rect.y));
      ctx.fillRect(plotLeft, yBotSlit, plotW, Math.max(0, rect.y + rect.h - yBotSlit));

      // Geometric shadow lines matching tank 1:1
      if (params.showShadow) {
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(plotLeft, yTopSlit);
        ctx.lineTo(plotRight, yTopSlit);
        ctx.moveTo(plotLeft, yBotSlit);
        ctx.lineTo(plotRight, yBotSlit);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Baseline x = plotLeft (A = 0)
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(plotLeft, rect.y + 28);
      ctx.lineTo(plotLeft, rect.y + rect.h - 22);
      ctx.stroke();

      // Plot vertical amplitude curve A(y)
      var profile = field.screenProfile;
      var peak = Math.max(field.peakScreenAmp, 0.25 * params.A);
      var usableW = plotW - 6;

      ctx.beginPath();
      ctx.moveTo(plotLeft, geo.toCanvasY(profile[0].y));
      for (var i = 0; i < profile.length; i += 1) {
        var px = plotLeft + (profile[i].amp / peak) * usableW;
        var py = geo.toCanvasY(profile[i].y);
        ctx.lineTo(px, py);
      }
      ctx.lineTo(plotLeft, geo.toCanvasY(profile[profile.length - 1].y));
      ctx.closePath();
      var grad = ctx.createLinearGradient(plotLeft, 0, plotRight, 0);
      grad.addColorStop(0, 'rgba(13, 148, 136, 0.08)');
      grad.addColorStop(1, 'rgba(37, 99, 235, 0.30)');
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      for (var j = 0; j < profile.length; j += 1) {
        var cx = plotLeft + (profile[j].amp / peak) * usableW;
        var cy = geo.toCanvasY(profile[j].y);
        if (j === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      }
      ctx.strokeStyle = '#0F766E';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Card header pill
      ctx.font = CU.buildUiFont(geo.compact ? 10 : 11 * Math.min(scale, 1.08), true);
      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(geo.compact ? '振幅 A(y)' : '观察屏振幅分布 A(y)', rect.x + padX, rect.y + 9);

      // Footer shadow energy percentage
      ctx.font = CU.buildUiFont(geo.compact ? 9.5 : 10.2, true);
      ctx.fillStyle = params.regime === 'significant' ? '#0F766E' : params.regime === 'geometric' ? '#BE123C' : '#B45309';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(
        '阴影区能量 ' + (field.shadowFraction * 100).toFixed(0) + '%',
        rect.x + padX,
        rect.y + rect.h - 7
      );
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

      var modState = state && state.singleSlit ? state.singleSlit : state || {};
      var t = state && Number.isFinite(state.t) ? state.t : 0;
      var params = P.sanitizeSingleSlitParams(modState);
      var field = ensureField(P, params);
      var geo = computeLayout(W, H, P, params.showScreenProfile);
      lastGeo = geo;

      ctx.fillStyle = '#FAFBFC';
      ctx.fillRect(0, 0, W, H);

      // 1. Blit 2D incident plane wave + Kirchhoff-Fresnel diffracted wave field
      TR.blitPhasorField(ctx, offBuffer, field, {
        rect: geo.tankRect,
        displayMode: params.displayMode,
        omegaT: params.omega * t,
        normMax: params.A * 1.15,
        rightVisualGain: field.rightVisualGain,
        splitCol: geo.splitCol,
        signConvention: 'plusIm'
      });

      // 2. Optional Huygens secondary wavelets inside the slit
      if (params.showHuygens && params.displayMode === 'wave') {
        drawHuygensWavelets(ctx, geo, params, t, P);
      }

      // 3. Optional geometric shadow guides & screen monitoring line
      if (params.showShadow) {
        drawGeometricShadow(ctx, geo, params, P, CU);
      }

      // 4. Architectural Hatched Slit Barrier + Draggable Jaw Handles
      var bx = geo.toCanvasX(P.TANK.barrierX);
      var barW = 10;
      var yTopJaw = geo.toCanvasY(params.slitWidth / 2);
      var yBotJaw = geo.toCanvasY(-params.slitWidth / 2);

      TR.drawBarrierSegment(ctx, bx - barW / 2, geo.tankRect.y, barW, Math.max(0, yTopJaw - geo.tankRect.y));
      TR.drawBarrierSegment(ctx, bx - barW / 2, yBotJaw, barW, Math.max(0, geo.tankRect.y + geo.tankRect.h - yBotJaw));

      TR.drawJawHandle(ctx, bx, yTopJaw, hoverJaw || draggingJaw);
      TR.drawJawHandle(ctx, bx, yBotJaw, hoverJaw || draggingJaw);

      // Slit width annotation bracket next to jaw
      var tankBounds = { x: geo.tankRect.x + 4, y: geo.tankRect.y + 4, w: geo.tankRect.w - 8, h: geo.tankRect.h - 8 };
      CU.drawMathLabel(ctx, 'a = ' + params.slitWidth.toFixed(1) + ' m', bx - 14, geo.toCanvasY(0), {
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
        bounds: tankBounds
      });

      // Incident wavelength ruler λ on left side of barrier (well below top-left status tag)
      var lamPx = params.lambda * geo.pxPerMeterX;
      var rulerX1 = geo.tankRect.x + 14;
      var rulerX2 = Math.min(bx - 14, rulerX1 + lamPx);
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
          bounds: tankBounds
        });
      }

      // 5. Tank frame, regime badge & colorbar
      TR.drawTankFrame(ctx, geo.tankRect);
      var tagTone = params.regime === 'significant' ? 'teal' : params.regime === 'geometric' ? 'crimson' : 'amber';
      TR.drawTankTag(
        ctx,
        geo.tankRect.x + 10,
        geo.tankRect.y + 10,
        params.regimeLabel + ' · 可拖动缝口调节 a',
        tagTone
      );
      TR.drawTankColorbar(ctx, geo.tankRect, params.displayMode, scale, {
        left: params.displayMode === 'amplitude' ? '阴影 0' : '波谷 −',
        mid: params.displayMode === 'amplitude' ? '' : '0',
        right: params.displayMode === 'amplitude' ? '强振幅' : '波峰 +'
      });

      // 6. Right-hand observation screen amplitude profile
      if (params.showScreenProfile) {
        drawScreenProfile(ctx, geo, field, params, scale, CU, TR);
      }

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
      var modState = state && state.singleSlit ? state.singleSlit : state || {};
      var params = P.sanitizeSingleSlitParams(modState);

      var bx = lastGeo.toCanvasX(P.TANK.barrierX);
      var yTop = lastGeo.toCanvasY(params.slitWidth / 2);
      var yBot = lastGeo.toCanvasY(-params.slitWidth / 2);
      var nearBarrier = Math.abs(pt.x - bx) <= 26;
      var nearJaw = nearBarrier && (Math.abs(pt.y - yTop) <= 22 || Math.abs(pt.y - yBot) <= 22);

      if (eventType === 'down') {
        if (nearJaw || nearBarrier) {
          draggingJaw = true;
          hoverJaw = true;
          var wy = Math.abs(lastGeo.toWorldY(pt.y));
          var newWidth = Math.round(P.clamp(wy * 2, 0.4, 6.0) * 10) / 10;
          return { patch: { slitWidth: newWidth }, cursor: 'ns-resize', captured: true };
        }
        return null;
      }

      if (eventType === 'move') {
        if (draggingJaw) {
          var wyM = Math.abs(lastGeo.toWorldY(pt.y));
          var wM = Math.round(P.clamp(wyM * 2, 0.4, 6.0) * 10) / 10;
          return { patch: { slitWidth: wM }, cursor: 'ns-resize', captured: true };
        }
        hoverJaw = nearJaw;
        return { cursor: nearJaw ? 'ns-resize' : 'default' };
      }

      if (eventType === 'up' || eventType === 'cancel' || eventType === 'leave') {
        var was = draggingJaw;
        draggingJaw = false;
        if (eventType === 'leave') hoverJaw = false;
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
