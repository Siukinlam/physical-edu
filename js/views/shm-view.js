/**
 * Module 1 View Renderer: Simple Harmonic Motion (SHM) Lab.
 * Renders spring-mass or small-angle simple pendulum, synchronized CCW reference circle,
 * normalized live vectors, time-aligned x-t / v-t / a-t graphs, and mechanical energy bars + T/2 trace.
 * Classic <script defer> UMD/IIFE attaching to window.EduWaveLab.Views.shm.
 */
(function (root, factory) {
  var api = factory(
    root && root.EduWaveLab ? root.EduWaveLab.Physics : null,
    root && root.EduWaveLab ? root.EduWaveLab.CanvasUtils : null
  );
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.EduWaveLab = root.EduWaveLab || {};
    root.EduWaveLab.Views = root.EduWaveLab.Views || {};
    root.EduWaveLab.Views.shm = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function (PhysicsDep, CanvasUtilsDep) {
    'use strict';

    var CANVAS_ID = 'canvas-shm';

    function getPhysics() {
      if (PhysicsDep) {
        return PhysicsDep;
      }
      var g = typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null;
      return g && g.EduWaveLab ? g.EduWaveLab.Physics : null;
    }

    function getCU() {
      if (CanvasUtilsDep) {
        return CanvasUtilsDep;
      }
      var g = typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null;
      return g && g.EduWaveLab ? g.EduWaveLab.CanvasUtils : null;
    }

    function resolveCanvas(canvases) {
      if (!canvases) {
        return null;
      }
      if (typeof canvases.getContext === 'function') {
        return canvases;
      }
      if (Array.isArray(canvases)) {
        for (var i = 0; i < canvases.length; i += 1) {
          if (canvases[i] && canvases[i].id === CANVAS_ID) {
            return canvases[i];
          }
        }
        return canvases[0] || null;
      }
      return canvases[CANVAS_ID] || canvases.shm || canvases.main || null;
    }

    function buildSetupOptions(canvasId, layout) {
      var l = layout && typeof layout === 'object' ? layout : {};
      var perSize = l.sizes && l.sizes[canvasId] && typeof l.sizes[canvasId] === 'object' ? l.sizes[canvasId] : null;
      var opts = {};
      if (Number.isFinite(l.dpr)) {
        opts.dpr = l.dpr;
      }
      if (Number.isFinite(l.maxDpr)) {
        opts.maxDpr = l.maxDpr;
      }
      if (perSize && Number.isFinite(perSize.cssWidth)) {
        opts.cssWidth = perSize.cssWidth;
      } else if (Number.isFinite(l.cssWidth)) {
        opts.cssWidth = l.cssWidth;
      }
      if (perSize && Number.isFinite(perSize.cssHeight)) {
        opts.cssHeight = perSize.cssHeight;
      } else if (Number.isFinite(l.cssHeight)) {
        opts.cssHeight = l.cssHeight;
      }
      return opts;
    }

    function normalizeEventType(eventType) {
      if (typeof eventType !== 'string') {
        return '';
      }
      var e = eventType.toLowerCase();
      if (e === 'down' || e === 'pointerdown' || e === 'mousedown') return 'down';
      if (e === 'move' || e === 'pointermove' || e === 'mousemove') return 'move';
      if (e === 'up' || e === 'pointerup' || e === 'mouseup') return 'up';
      if (e === 'cancel' || e === 'pointercancel') return 'cancel';
      if (e === 'leave' || e === 'pointerleave') return 'leave';
      if (e === 'hover') return 'hover';
      return e;
    }

    function drawPanelFrame(ctx, rect, CU, fill) {
      var r = 10;
      var x = rect.x;
      var y = rect.y;
      var w = rect.w;
      var h = rect.h;
      var rad = Math.min(r, w / 2, h / 2);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.lineTo(x + w - rad, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
      ctx.lineTo(x + w, y + h - rad);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
      ctx.lineTo(x + rad, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
      ctx.lineTo(x, y + rad);
      ctx.quadraticCurveTo(x, y, x + rad, y);
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.065)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    function makePanelBounds(panel, pad, maxW, maxH) {
      var p = Number.isFinite(pad) ? pad : 2;
      var x1 = panel.x + p;
      var y1 = panel.y + p;
      var x2 = panel.x + panel.w - p;
      var y2 = panel.y + panel.h - p;
      if (Number.isFinite(maxW)) {
        x1 = Math.max(0, Math.min(maxW, x1));
        x2 = Math.max(0, Math.min(maxW, x2));
      }
      if (Number.isFinite(maxH)) {
        y1 = Math.max(0, Math.min(maxH, y1));
        y2 = Math.max(0, Math.min(maxH, y2));
      }
      return {
        x: x1,
        y: y1,
        w: Math.max(0, x2 - x1),
        h: Math.max(0, y2 - y1),
        pad: Math.min(2, p)
      };
    }

    function clampRayLength(startX, startY, ux, uy, desiredLen, minX, maxX, minY, maxY) {
      if (!Number.isFinite(desiredLen) || desiredLen <= 0) {
        return 0;
      }
      var maxLen = desiredLen;
      if (ux > 1e-9) {
        maxLen = Math.min(maxLen, (maxX - startX) / ux);
      } else if (ux < -1e-9) {
        maxLen = Math.min(maxLen, (minX - startX) / ux);
      }
      if (uy > 1e-9) {
        maxLen = Math.min(maxLen, (maxY - startY) / uy);
      } else if (uy < -1e-9) {
        maxLen = Math.min(maxLen, (minY - startY) / uy);
      }
      return Math.max(0, maxLen);
    }

    function normalizeState(state, layout, Physics) {
      var rootObj = state && typeof state === 'object' ? state : {};
      var raw = rootObj.shm && typeof rootObj.shm === 'object' ? rootObj.shm : rootObj;
      var params = Physics.sanitizeShmParams(raw);
      var tCandidate = Physics.toFiniteNumber(rootObj.t);
      if (tCandidate === null) {
        tCandidate = Physics.toFiniteNumber(raw.t);
      }
      var tSafe = tCandidate !== null ? tCandidate : 0;
      var projectionMode = Boolean((layout && layout.projectionMode) || rootObj.projectionMode);

      return {
        params: params,
        t: tSafe,
        projectionMode: projectionMode,
        showRefCircle: raw.showRefCircle !== undefined ? Boolean(raw.showRefCircle) : true,
        showVectors: raw.showVectors !== undefined ? Boolean(raw.showVectors) : true,
        showVaGraphs: raw.showVaGraphs !== undefined ? Boolean(raw.showVaGraphs) : true,
        showEnergy: raw.showEnergy !== undefined ? Boolean(raw.showEnergy) : true
      };
    }

    function formatMotionBadge(motionState, compact) {
      if (motionState === 'turnaround') {
        return {
          text: compact ? '最大位移' : '最大位移（瞬时静止）',
          color: '#B45309',
          border: '#F59E0B',
          bg: 'rgba(255, 251, 235, 0.96)'
        };
      }
      if (motionState === 'equilibrium') {
        return {
          text: compact ? '平衡位置' : '平衡位置（速度最大）',
          color: '#1D4ED8',
          border: '#2563EB',
          bg: 'rgba(239, 246, 255, 0.96)'
        };
      }
      if (motionState === 'accelerating') {
        return {
          text: compact ? '加速中' : '加速（靠近平衡位置）',
          color: '#0F766E',
          border: '#0D9488',
          bg: 'rgba(240, 253, 250, 0.96)'
        };
      }
      return {
        text: compact ? '减速中' : '减速（远离平衡位置）',
        color: '#BE123C',
        border: '#E11D48',
        bg: 'rgba(255, 241, 242, 0.96)'
      };
    }

    // Minimal numeric-only closure state (zero DOM, zero state/actions refs)
    var lastHitTargets = null;
    var drag = {
      active: false,
      target: null,
      tStart: 0,
      tEnd: 1,
      cosSign: 1
    };

    function render(canvases, state, layout) {
      var Physics = getPhysics();
      var CU = getCU();
      var canvas = resolveCanvas(canvases);
      var canvasId = (canvas && canvas.id) || CANVAS_ID;

      if (!Physics || !CU || !canvas) {
        lastHitTargets = null;
        drag.active = false;
        drag.target = null;
        return {
          canvases: [
            {
              id: canvasId,
              cssWidth: 0,
              cssHeight: 0,
              pixelWidth: 0,
              pixelHeight: 0,
              dpr: 1,
              skipped: true,
              labelBoxes: []
            }
          ],
          hitTargets: null
        };
      }

      var setup = CU.setupHiDPICanvas(canvas, buildSetupOptions(canvasId, layout));
      if (setup.skipped) {
        lastHitTargets = null;
        drag.active = false;
        drag.target = null;
        return {
          canvases: [
            {
              id: canvasId,
              cssWidth: setup.cssWidth,
              cssHeight: setup.cssHeight,
              pixelWidth: 0,
              pixelHeight: 0,
              dpr: setup.dpr,
              skipped: true,
              labelBoxes: []
            }
          ],
          hitTargets: null
        };
      }

      var ctx = setup.ctx;
      var cssW = setup.cssWidth;
      var cssH = setup.cssHeight;
      var s = normalizeState(state, layout, Physics);
      var params = s.params;
      var tSafe = s.t;
      var projectionMode = s.projectionMode;
      var compact = cssW < 460;
      var scale = CU.getVisualScale({ cssWidth: cssW, projectionMode: projectionMode, compact: compact });
      var COLORS = CU.COLORS;
      var STROKES = CU.STROKES;

      var shmState = Physics.computeShmState(params, tSafe);
      var derived = Physics.computeShmDerived(params);
      var tracker = CU.createLabelTracker({ x: 0, y: 0, w: cssW, h: cssH, pad: 4 });

      /* ==================== 1. Responsive Multi-Zone Layout ==================== */
      var short = cssH < 240;
      var outerPad = short
        ? Math.min(compact ? 4 : 5, Math.max(2, Math.floor(cssH * 0.03)))
        : (compact ? 5 : 8);
      var gap = short ? 3 : (compact ? 4 : 6);
      var innerX = outerPad;
      var innerY = outerPad;
      var innerW = Math.max(10, cssW - 2 * outerPad);
      var innerH = Math.max(10, cssH - 2 * outerPad);

      var nGraphRows = 1 + (s.showVaGraphs ? 1 : 0) + (s.showEnergy ? 1 : 0);
      var rowGap = short ? 3 : 4;
      var topH;
      if (short) {
        var shortTopRatio = nGraphRows === 3 ? 0.30 : nGraphRows === 2 ? 0.34 : 0.38;
        topH = Math.round(CU.clamp(innerH * shortTopRatio, Math.min(44, innerH * 0.30), innerH * 0.40));
      } else if (nGraphRows === 3) {
        topH = CU.clamp(innerH * (compact ? 0.255 : 0.285), compact ? 84 : 88, compact ? 108 : 138);
      } else if (nGraphRows === 2) {
        topH = CU.clamp(innerH * 0.30, compact ? 92 : 98, 146);
      } else {
        topH = CU.clamp(innerH * 0.35, compact ? 100 : 112, 162);
      }
      var maxTopH = Math.max(0, innerH - gap - nGraphRows * (rowGap + 8));
      if (topH > Math.min(innerH * 0.48, maxTopH)) {
        topH = Math.max(0, Math.min(innerH * 0.45, maxTopH));
      }

      var mainY = innerY + topH + gap;
      var mainH = Math.max(0, innerY + innerH - mainY);

      var leftW = 0;
      var graphColX = innerX;
      var graphColW = innerW;
      if (s.showRefCircle) {
        leftW = compact
          ? CU.clamp(innerW * 0.305, 92, 108)
          : CU.clamp(innerW * 0.245, 156, 224);
        leftW = Math.min(leftW, Math.max(40, innerW * 0.38));
        graphColX = innerX + leftW + gap;
        graphColW = Math.max(20, innerW - leftW - gap);
      }

      var xtH;
      var vaH = 0;
      var etH = 0;
      if (nGraphRows === 3) {
        var avail3 = Math.max(0, mainH - 2 * rowGap);
        xtH = Math.round(avail3 * (short ? 0.40 : 0.45));
        vaH = Math.round(avail3 * (short ? 0.30 : 0.29));
        if (xtH + vaH > avail3) {
          vaH = Math.max(0, avail3 - xtH);
        }
        etH = Math.max(0, avail3 - xtH - vaH);
      } else if (nGraphRows === 2) {
        var avail2 = Math.max(0, mainH - rowGap);
        xtH = Math.round(avail2 * (short ? 0.54 : 0.57));
        var secondH = Math.max(0, avail2 - xtH);
        if (s.showVaGraphs) {
          vaH = secondH;
        } else {
          etH = secondH;
        }
      } else {
        xtH = mainH;
      }

      var xtPanel = { x: graphColX, y: mainY, w: graphColW, h: xtH };
      var vaPanel = s.showVaGraphs
        ? { x: graphColX, y: xtPanel.y + xtPanel.h + rowGap, w: graphColW, h: vaH }
        : null;
      var etPanel = s.showEnergy
        ? {
            x: graphColX,
            y: (vaPanel ? vaPanel.y + vaPanel.h : xtPanel.y + xtPanel.h) + rowGap,
            w: graphColW,
            h: etH
          }
        : null;

      var lowerLeftH = Math.max(0, mainH - xtPanel.h - rowGap);
      var energyInLowerLeft = s.showEnergy && s.showRefCircle && lowerLeftH >= 72;

      var oscPanel;
      var energyBarPanel = null;
      var circlePanel = null;

      if (s.showEnergy && !energyInLowerLeft) {
        var barW = compact
          ? CU.clamp(innerW * 0.30, 88, 108)
          : CU.clamp(innerW * 0.23, 148, 200);
        barW = Math.min(barW, Math.max(40, innerW * 0.36));
        oscPanel = { x: innerX, y: innerY, w: Math.max(40, innerW - barW - gap), h: topH };
        energyBarPanel = { x: innerX + oscPanel.w + gap, y: innerY, w: Math.max(20, innerW - oscPanel.w - gap), h: topH };
      } else {
        oscPanel = { x: innerX, y: innerY, w: innerW, h: topH };
      }

      if (s.showRefCircle) {
        if (energyInLowerLeft) {
          circlePanel = { x: innerX, y: mainY, w: leftW, h: xtPanel.h };
          energyBarPanel = { x: innerX, y: mainY + xtPanel.h + rowGap, w: leftW, h: lowerLeftH };
        } else {
          circlePanel = { x: innerX, y: mainY, w: leftW, h: mainH };
        }
      }

      // Draw subtle studio subplot surfaces
      drawPanelFrame(ctx, oscPanel, CU, '#FFFFFF');
      if (circlePanel) {
        drawPanelFrame(ctx, circlePanel, CU, '#FFFFFF');
      }
      if (energyBarPanel) {
        drawPanelFrame(ctx, energyBarPanel, CU, '#FFFFFF');
      }
      drawPanelFrame(ctx, xtPanel, CU, '#FFFFFF');
      if (vaPanel) {
        drawPanelFrame(ctx, vaPanel, CU, '#FFFFFF');
      }
      if (etPanel) {
        drawPanelFrame(ctx, etPanel, CU, '#FFFFFF');
      }

      var boundsPad = short ? 1 : 3;
      var oscBounds = makePanelBounds(oscPanel, boundsPad, cssW, cssH);
      var circleBounds = circlePanel ? makePanelBounds(circlePanel, boundsPad, cssW, cssH) : null;
      var barBounds = energyBarPanel ? makePanelBounds(energyBarPanel, boundsPad, cssW, cssH) : null;
      var xtBounds = makePanelBounds(xtPanel, boundsPad, cssW, cssH);
      var vaBounds = vaPanel ? makePanelBounds(vaPanel, boundsPad, cssW, cssH) : null;
      var etBounds = etPanel ? makePanelBounds(etPanel, boundsPad, cssW, cssH) : null;

      /* ==================== 2. Shared Time Scale & Exact Reference-Circle Alignment ==================== */
      var plotLeft = graphColX + (compact ? 26 : projectionMode ? 44 : 38);
      var plotRight = graphColX + graphColW - (compact ? 14 : projectionMode ? 24 : 20);
      var plotW = Math.max(36, plotRight - plotLeft);

      var tSpan = (compact ? 1.5 : 2.0) * derived.period;
      var tStart;
      var tEnd;
      if (drag.active && drag.target === 'timeGraph' && Number.isFinite(drag.tStart) && drag.tEnd > drag.tStart) {
        tStart = drag.tStart;
        tEnd = drag.tEnd;
      } else if (tSafe < 0) {
        tStart = tSafe - 0.15 * tSpan;
        tEnd = tStart + tSpan;
      } else if (tSafe > 0.85 * tSpan) {
        tStart = tSafe - 0.85 * tSpan;
        tEnd = tStart + tSpan;
      } else {
        tStart = 0;
        tEnd = tSpan;
      }
      var tScale = CU.createLinearScale(tStart, tEnd, plotLeft, plotRight);
      var tCursorX = CU.clamp(tScale(tSafe), plotLeft, plotRight);

      // Vertical scale for x-t AND Reference Circle (exact 0.0 px alignment)
      var xtPadTop = Math.min(compact ? 15 : 18, Math.max(5, Math.floor(xtPanel.h * 0.20)));
      var xtPadBot = Math.min(compact ? 12 : 14, Math.max(5, Math.floor(xtPanel.h * 0.16)));
      var availHalfH = Math.max(6, (xtPanel.h - xtPadTop - xtPadBot) / 2);
      var xtOriginY = xtPanel.y + xtPadTop + availHalfH;

      var yAxisMax;
      if (params.oscillatorType === 'pendulum') {
        yAxisMax = Math.max(1.0, params.length * (5.0 * Physics.CONSTANTS.DEG_TO_RAD) * 100 * 1.15);
      } else {
        yAxisMax = 8.5;
      }

      var effHalfH = availHalfH;
      if (s.showRefCircle && circlePanel) {
        var titleH = short
          ? 4
          : (compact ? (projectionMode ? 19 : 16) : (projectionMode ? 24 : 20));
        var dotHaloClear = short ? 2 : (compact ? 6 : 8);
        var maxRByWidth = Math.max(6, circlePanel.w * 0.40 - 4);
        var maxRByTop = xtOriginY - (circlePanel.y + titleH) - dotHaloClear;
        var maxRByBot = (circlePanel.y + circlePanel.h - (short ? 4 : 6)) - xtOriginY;
        var maxRByHeight = Math.max(6, Math.min(availHalfH - 1, maxRByTop, maxRByBot));
        var maxCircleR = Math.min(maxRByWidth, maxRByHeight);
        var maxRatio = params.oscillatorType === 'pendulum' ? 1 / 1.15 : 8.0 / 8.5;
        var halfForCircle = maxCircleR / maxRatio;
        effHalfH = Math.max(Math.min(6, availHalfH), Math.min(availHalfH, halfForCircle));
      }

      var xtPlotRect = {
        x: plotLeft,
        y: xtOriginY - effHalfH,
        w: plotW,
        h: 2 * effHalfH
      };
      var xtYScale = CU.createLinearScale(-yAxisMax, yAxisMax, xtPlotRect.y + xtPlotRect.h, xtPlotRect.y);
      var xtNowY = xtYScale(shmState.x);

      // Reference circle center & dot (exact algebraic match: dotY === xtNowY)
      var cx = circlePanel ? circlePanel.x + circlePanel.w * 0.5 : 0;
      var cy = xtOriginY;
      var R_px = xtOriginY - xtYScale(shmState.amplitudeCm);
      var dotX = cx + R_px * shmState.refCircle.cos;
      var dotY = cy - R_px * shmState.refCircle.sin;

      /* ==================== 3. Row 1: Physical Oscillator Zone (Strict 2-Phase: Geometry First, Labels Last) ==================== */
      var oscTitleSpec = params.oscillatorType === 'pendulum'
        ? (compact ? '单摆（θ_m ≤ 5°）' : '单摆简谐运动（小角近似 θ_m ≤ 5°）')
        : (compact ? '弹簧振子' : '水平弹簧振子（无摩擦）');
      var badge = formatMotionBadge(shmState.motionState, compact || oscPanel.w < 460);

      var eqX = oscPanel.x + oscPanel.w * 0.5;
      var strokePx = 40;
      var bobX = eqX;
      var bobY = oscPanel.y + oscPanel.h * 0.56;
      var blockH = Math.min(compact ? 20 : 26, Math.max(12, Math.round(oscPanel.h * 0.28)));
      var blockW = Math.min(compact ? 28 : 38, Math.max(18, Math.round(blockH * 1.45)));
      var pivotX = eqX;
      var pivotY = oscPanel.y + (oscPanel.h < 76 ? 10 : compact ? 16 : 20);
      var bobR = oscPanel.h < 76 ? Math.max(5.5, Math.min(8.0, oscPanel.h * 0.11)) : compact ? 8.0 : 10.0;
      var visMaxTheta = shmState.thetaMaxRad * 3.5;

      // Deferred Phase 3B label descriptors (keeps exact label registration priority!)
      var showAmpTicks = false;
      var trackY = bobY;
      var pendRig = null;
      var pendLPx = 0;
      var pendingSpringX = null;
      var pendingSpringV = null;
      var pendingSpringA = null;
      var pendingSpringF = null;
      var pendingSpringAF = null;
      var pendingPendV = null;
      var pendingPendA = null;

      // ---------- Phase 3A: ALL oscPanel Geometry (zero drawMathLabel calls) ----------
      if (params.oscillatorType === 'spring') {
        var wallW = compact ? 10 : 14;
        var wallX = oscPanel.x + (compact ? 8 : 12);
        trackY = oscPanel.y + Math.min(
          oscPanel.h - blockH * 0.5 - 6,
          Math.max(oscPanel.h * 0.55, Math.min(oscPanel.h * 0.62, compact ? 42 : 48))
        );
        var wallTop = Math.max(oscPanel.y + (oscPanel.h < 76 ? 14 : 20), trackY - blockH * 0.85);
        var wallBot = Math.min(oscPanel.y + oscPanel.h - 4, trackY + blockH * 0.85);
        if (wallBot <= wallTop + 6) {
          wallTop = Math.max(oscPanel.y + 4, trackY - blockH * 0.5);
          wallBot = Math.min(oscPanel.y + oscPanel.h - 4, trackY + blockH * 0.5);
        }

        var leftLimit = wallX + wallW + (compact ? 26 : 42);
        var rightLimit = oscPanel.x + oscPanel.w - (compact ? 18 : 28);
        var availHalf = Math.max(30, (rightLimit - leftLimit) / 2);
        var maxVecLen = CU.clamp(availHalf * 0.42, 20, compact ? 34 : 56);
        var trigBound = Math.sqrt(Math.max(100, availHalf * availHalf - maxVecLen * maxVecLen)) - blockW * 0.35;
        var maxStrokeAtAmax = Math.max(16, Math.min(availHalf * 0.62, trigBound));

        eqX = (leftLimit + rightLimit) / 2;
        strokePx = maxStrokeAtAmax * (shmState.amplitudeCm / 8.0);
        bobX = eqX + strokePx * shmState.xNorm;
        bobY = trackY;

        // Hatched left wall & frictionless floor rail
        CU.drawHatchedWall(ctx, wallX, wallTop, wallW, Math.max(10, wallBot - wallTop), 'left');
        ctx.save();
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(wallX + wallW, trackY + blockH / 2 + 1);
        ctx.lineTo(oscPanel.x + oscPanel.w - 8, trackY + blockH / 2 + 1);
        ctx.stroke();
        ctx.restore();

        // Equilibrium guide O and faint +-A ticks
        CU.drawDashedGuide(
          ctx,
          eqX,
          Math.max(oscPanel.y + (oscPanel.h < 76 ? 14 : 22), trackY - blockH - 8),
          eqX,
          Math.max(trackY + blockH / 2 + 2, oscPanel.y + oscPanel.h - (oscPanel.h < 76 ? 6 : 14)),
          {
            color: COLORS.ghost,
            lineWidth: 1.0,
            dash: STROKES.dashGuide
          }
        );

        showAmpTicks = strokePx >= 24 && !compact && oscPanel.h >= 72;
        if (showAmpTicks) {
          var tickTopY = trackY + blockH / 2 + 1;
          ctx.save();
          ctx.strokeStyle = COLORS.grid;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(eqX - strokePx, tickTopY - 3);
          ctx.lineTo(eqX - strokePx, tickTopY + 5);
          ctx.moveTo(eqX + strokePx, tickTopY - 3);
          ctx.lineTo(eqX + strokePx, tickTopY + 5);
          ctx.stroke();
          ctx.restore();
        }

        // Precision steel spring & machined mass block
        CU.drawSpring(
          ctx,
          wallX + wallW,
          trackY,
          bobX - blockW / 2,
          trackY,
          compact ? 8 : 11,
          Math.min(compact ? 5.5 : 7.5, blockH * 0.32),
          { color: '#334155', lineWidth: 1.85, lead: compact ? 6 : 10, projectionMode: projectionMode, compact: compact, scale: scale }
        );
        CU.drawBlock(ctx, bobX - blockW / 2, trackY - blockH / 2, blockW, blockH, {
          fill: COLORS.surface,
          stroke: '#1E293B',
          lineWidth: 1.65,
          label: null
        });

        // Live normalized vector arrows (spring)
        if (s.showVectors) {
          // Displacement vector x along floor when |bobX - eqX| >= 8
          var dispDx = bobX - eqX;
          if (Math.abs(dispDx) >= 8) {
            var dispY = trackY + blockH / 2 + (compact ? 6 : 7);
            var dispEnd = CU.clamp(bobX, oscPanel.x + 8, oscPanel.x + oscPanel.w - 8);
            CU.drawArrow(ctx, eqX, dispY, dispEnd, dispY, {
              color: COLORS.displacement,
              lineWidth: 1.6,
              headLength: 6.5,
              headWidth: 4.5,
              label: null,
              projectionMode: projectionMode,
              compact: compact,
              scale: scale
            });
            pendingSpringX = { anchor: eqX + dispDx * 0.35, midX: eqX + dispDx * 0.5, dispY: dispY };
          }

          // Velocity vector v above block (strictly omitted at rest)
          if (!shmState.isRest && Math.abs(shmState.vNorm) >= 1e-6) {
            var vLen = shmState.vNorm * maxVecLen;
            if (Math.abs(vLen) >= 5) {
              var vyArrow = trackY - blockH / 2 - (compact ? 7 : 10);
              var vxEnd = CU.clamp(bobX + vLen, oscPanel.x + 8, oscPanel.x + oscPanel.w - 8);
              CU.drawArrow(ctx, bobX, vyArrow, vxEnd, vyArrow, {
                color: COLORS.velocity,
                lineWidth: 2.1,
                label: null,
                projectionMode: projectionMode,
                compact: compact,
                scale: scale
              });
              pendingSpringV = { vxEnd: vxEnd, vyArrow: vyArrow, vLen: vLen };
            }
          }

          // Acceleration a & restoring force F_回 (strictly omitted at equilibrium)
          if (Math.abs(shmState.aNorm) >= 1e-6) {
            var aLen = shmState.aNorm * maxVecLen;
            if (Math.abs(aLen) >= 5) {
              var axEnd = CU.clamp(bobX + aLen, oscPanel.x + 8, oscPanel.x + oscPanel.w - 8);
              if (oscPanel.h >= 122 && !compact) {
                var aRowY = trackY + blockH / 2 + 16;
                var fRowY = Math.min(oscPanel.y + oscPanel.h - 10, trackY + blockH / 2 + 30);
                CU.drawArrow(ctx, bobX, aRowY, axEnd, aRowY, {
                  color: COLORS.acceleration,
                  lineWidth: 2.0,
                  label: null,
                  projectionMode: projectionMode,
                  compact: compact,
                  scale: scale
                });
                CU.drawArrow(ctx, bobX, fRowY, axEnd, fRowY, {
                  color: COLORS.force,
                  lineWidth: 1.8,
                  dash: [5, 2],
                  label: null,
                  projectionMode: projectionMode,
                  compact: compact,
                  scale: scale
                });
                pendingSpringA = { axEnd: axEnd, aRowY: aRowY, aLen: aLen };
                pendingSpringF = { axEnd: axEnd, fRowY: fRowY, aLen: aLen };
              } else {
                var afY = Math.min(oscPanel.y + oscPanel.h - 14, trackY + blockH / 2 + (compact ? 15 : 19));
                CU.drawArrow(ctx, bobX, afY, axEnd, afY, {
                  color: COLORS.acceleration,
                  lineWidth: 2.0,
                  label: null,
                  projectionMode: projectionMode,
                  compact: compact,
                  scale: scale
                });
                pendingSpringAF = { axEnd: axEnd, afY: afY, aLen: aLen };
              }
            }
          }
        }
      } else {
        // Simple pendulum mode (small-angle <= 5 deg exaggerated 3.5x for visual clarity)
        pivotX = oscPanel.x + oscPanel.w * 0.5;
        var pendCeilH = oscPanel.h < 76 ? 6 : compact ? 8 : 10;
        pivotY = oscPanel.y + pendCeilH + (oscPanel.h < 76 ? 4 : compact ? 8 : 10);
        // Reserve bottom clearance so equilibrium dashed guide (+10), O label, and downward tangent restoring vector stay strictly inside oscPanel
        var bottomReserve = oscPanel.h < 76
          ? bobR + 14
          : bobR + (compact ? 26 : 30);
        var lMaxPx = Math.max(16, oscPanel.y + oscPanel.h - pivotY - bottomReserve);
        var lMinPx = lMaxPx * 0.58;
        var lNorm = CU.clamp((params.length - 0.25) / 2.25, 0, 1);
        var lPx = lMinPx + (lMaxPx - lMinPx) * lNorm;
        pendLPx = lPx;
        var visExag = 3.5;
        var visTheta = shmState.theta * visExag;
        visMaxTheta = Math.max(0.06, shmState.thetaMaxRad * visExag);
        bobX = pivotX + lPx * Math.sin(visTheta);
        bobY = pivotY + lPx * Math.cos(visTheta);
        eqX = pivotX;
        strokePx = Math.max(12, lPx * Math.sin(visMaxTheta));

        pendRig = CU.drawPendulumRig(ctx, pivotX, pivotY, bobX, bobY, bobR, {
          ceilingWidth: compact ? 52 : 76,
          ceilingHeight: pendCeilH,
          showEquilibrium: true,
          showArc: true,
          showAngleMark: true,
          maxVisualAngleRad: Math.max(0.14, visMaxTheta),
          angleLabel: null,
          equilibriumLabel: null,
          bobLabel: null,
          labelTracker: tracker,
          bounds: oscBounds,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });

        if (s.showVectors) {
          var pendVecMax = CU.clamp(oscPanel.w * 0.14, 18, compact ? 32 : 52);
          var tx = Math.cos(visTheta);
          var ty = -Math.sin(visTheta);
          var vecMinX = oscPanel.x + 8;
          var vecMaxX = oscPanel.x + oscPanel.w - 8;
          var vecMinY = oscPanel.y + 8;
          var vecMaxY = oscPanel.y + oscPanel.h - 6;

          if (!shmState.isRest && Math.abs(shmState.vNorm) >= 1e-6) {
            var pvLen = shmState.vNorm * pendVecMax;
            if (Math.abs(pvLen) >= 5) {
              var vDir = pvLen >= 0 ? 1 : -1;
              var vUx = vDir * tx;
              var vUy = vDir * ty;
              var pvStartX = bobX;
              var pvStartY = bobY - bobR - 3;
              if (pvStartY < vecMinY + 4) {
                pvStartX = bobX + vUx * (bobR + 2);
                pvStartY = bobY + vUy * (bobR + 2);
              }
              var pvSafeLen = clampRayLength(pvStartX, pvStartY, vUx, vUy, Math.abs(pvLen), vecMinX, vecMaxX, vecMinY, vecMaxY);
              if (pvSafeLen >= 4) {
                var pvEndX = pvStartX + vUx * pvSafeLen;
                var pvEndY = pvStartY + vUy * pvSafeLen;
                CU.drawArrow(ctx, pvStartX, pvStartY, pvEndX, pvEndY, {
                  color: COLORS.velocity,
                  lineWidth: 2.0,
                  label: null,
                  projectionMode: projectionMode,
                  compact: compact,
                  scale: scale
                });
                pendingPendV = { pvEndX: pvEndX, pvEndY: pvEndY, vDir: vDir };
              }
            }
          }

          if (Math.abs(shmState.aNorm) >= 1e-6) {
            var paLen = shmState.aNorm * pendVecMax;
            if (Math.abs(paLen) >= 5) {
              var aDir = paLen >= 0 ? 1 : -1;
              var aUx = aDir * tx;
              var aUy = aDir * ty;
              var paStartX = bobX;
              var paStartY = bobY + bobR + 3;
              if (paStartY > vecMaxY - 4) {
                paStartX = bobX + aUx * (bobR + 2);
                paStartY = bobY + aUy * (bobR + 2);
              }
              var paSafeLen = clampRayLength(paStartX, paStartY, aUx, aUy, Math.abs(paLen), vecMinX, vecMaxX, vecMinY, vecMaxY);
              if (paSafeLen >= 4) {
                var paEndX = paStartX + aUx * paSafeLen;
                var paEndY = paStartY + aUy * paSafeLen;
                CU.drawArrow(ctx, paStartX, paStartY, paEndX, paEndY, {
                  color: COLORS.acceleration,
                  lineWidth: 2.0,
                  label: null,
                  projectionMode: projectionMode,
                  compact: compact,
                  scale: scale
                });
                pendingPendA = { paEndX: paEndX, paEndY: paEndY, aDir: aDir };
              }
            }
          }
        }
      }

      // ---------- Phase 3B: ALL oscPanel Foreground Labels (IDENTICAL Priority Order!) ----------
      CU.drawMathLabel(ctx, oscTitleSpec, oscPanel.x + 8, oscPanel.y + 5, {
        color: COLORS.navy,
        fontSize: compact ? 11 : 12,
        bold: true,
        align: 'left',
        baseline: 'top',
        bg: COLORS.labelBg,
        labelTracker: tracker,
        bounds: oscBounds,
        allowNudge: false,
        skipIfBlocked: true,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      CU.drawMathLabel(ctx, badge.text, oscPanel.x + oscPanel.w - 8, oscPanel.y + 5, {
        color: badge.color,
        fontSize: compact ? 10.5 : 11.5,
        bold: true,
        align: 'right',
        baseline: 'top',
        bg: badge.bg || COLORS.pillBg,
        borderColor: badge.border,
        borderRadius: 7,
        padX: 7,
        padY: 2.5,
        labelTracker: tracker,
        bounds: oscBounds,
        allowNudge: true,
        skipIfBlocked: true,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      if (params.oscillatorType === 'spring') {
        CU.drawMathLabel(ctx, 'm', bobX, trackY, {
          color: COLORS.navy,
          fontSize: Math.min(compact ? 11.5 : 13, blockH * 0.72),
          bold: true,
          align: 'center',
          baseline: 'middle',
          labelTracker: tracker,
          bounds: oscBounds,
          allowNudge: false,
          skipIfBlocked: true,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });

        CU.drawMathLabel(ctx, 'O', eqX, oscPanel.y + oscPanel.h - 3, {
          color: COLORS.muted,
          fontSize: oscPanel.h < 76 ? 9.5 : 11,
          align: 'center',
          baseline: 'bottom',
          bg: COLORS.labelBg,
          labelTracker: tracker,
          bounds: oscBounds,
          allowNudge: false,
          skipIfBlocked: true,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });

        if (showAmpTicks) {
          CU.drawMathLabel(ctx, '-A', eqX - strokePx, oscPanel.y + oscPanel.h - 4, {
            color: COLORS.muted,
            fontSize: 10.5,
            align: 'center',
            baseline: 'bottom',
            labelTracker: tracker,
            bounds: oscBounds,
            allowNudge: false,
            skipIfBlocked: true,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          });
          CU.drawMathLabel(ctx, '+A', eqX + strokePx, oscPanel.y + oscPanel.h - 4, {
            color: COLORS.muted,
            fontSize: 10.5,
            align: 'center',
            baseline: 'bottom',
            labelTracker: tracker,
            bounds: oscBounds,
            allowNudge: false,
            skipIfBlocked: true,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          });
        }

        if (pendingSpringX) {
          CU.drawMathLabel(ctx, 'x', pendingSpringX.anchor, pendingSpringX.dispY + 5, {
            color: COLORS.displacement,
            fontSize: 11,
            align: 'center',
            baseline: 'top',
            bg: COLORS.labelBg,
            candidates: [
              { x: pendingSpringX.anchor, y: pendingSpringX.dispY + 5, align: 'center', baseline: 'top' },
              { x: pendingSpringX.midX, y: pendingSpringX.dispY - 5, align: 'center', baseline: 'bottom' }
            ],
            allowNudge: true,
            skipIfBlocked: true,
            labelTracker: tracker,
            bounds: oscBounds,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          });
        }

        if (pendingSpringV) {
          CU.drawMathLabel(ctx, '{vec:v}', pendingSpringV.vxEnd + (pendingSpringV.vLen > 0 ? 5 : -5), pendingSpringV.vyArrow, {
            color: COLORS.velocity,
            fontSize: compact ? 11.5 : 12.5,
            bold: true,
            bg: COLORS.labelBg,
            candidates: [
              { x: pendingSpringV.vxEnd + (pendingSpringV.vLen > 0 ? 5 : -5), y: pendingSpringV.vyArrow, align: pendingSpringV.vLen > 0 ? 'left' : 'right', baseline: 'middle' },
              { x: (bobX + pendingSpringV.vxEnd) / 2, y: pendingSpringV.vyArrow - 6, align: 'center', baseline: 'bottom' }
            ],
            allowNudge: true,
            skipIfBlocked: true,
            labelTracker: tracker,
            bounds: oscBounds,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          });
        }

        if (pendingSpringA && pendingSpringF) {
          CU.drawMathLabel(ctx, '{vec:a}', pendingSpringA.axEnd + (pendingSpringA.aLen > 0 ? 5 : -5), pendingSpringA.aRowY, {
            color: COLORS.acceleration,
            fontSize: 12,
            bold: true,
            bg: COLORS.labelBg,
            candidates: [
              { x: pendingSpringA.axEnd + (pendingSpringA.aLen > 0 ? 5 : -5), y: pendingSpringA.aRowY, align: pendingSpringA.aLen > 0 ? 'left' : 'right', baseline: 'middle' },
              { x: bobX + (pendingSpringA.aLen > 0 ? -5 : 5), y: pendingSpringA.aRowY, align: pendingSpringA.aLen > 0 ? 'right' : 'left', baseline: 'middle' }
            ],
            allowNudge: true,
            skipIfBlocked: true,
            labelTracker: tracker,
            bounds: oscBounds,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          });
          CU.drawMathLabel(ctx, '{vec:F}_回', pendingSpringF.axEnd + (pendingSpringF.aLen > 0 ? 5 : -5), pendingSpringF.fRowY, {
            color: COLORS.force,
            fontSize: 11.5,
            bold: true,
            bg: COLORS.labelBg,
            candidates: [
              { x: pendingSpringF.axEnd + (pendingSpringF.aLen > 0 ? 5 : -5), y: pendingSpringF.fRowY, align: pendingSpringF.aLen > 0 ? 'left' : 'right', baseline: 'middle' },
              { x: bobX + (pendingSpringF.aLen > 0 ? -5 : 5), y: pendingSpringF.fRowY, align: pendingSpringF.aLen > 0 ? 'right' : 'left', baseline: 'middle' }
            ],
            allowNudge: true,
            skipIfBlocked: true,
            labelTracker: tracker,
            bounds: oscBounds,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          });
        } else if (pendingSpringAF) {
          CU.drawMathLabel(ctx, compact ? '{vec:a}' : '{vec:a}, {vec:F}_回', pendingSpringAF.axEnd + (pendingSpringAF.aLen > 0 ? 5 : -5), pendingSpringAF.afY, {
            color: COLORS.acceleration,
            fontSize: compact ? 11 : 11.5,
            bold: true,
            bg: COLORS.labelBg,
            candidates: [
              { x: pendingSpringAF.axEnd + (pendingSpringAF.aLen > 0 ? 5 : -5), y: pendingSpringAF.afY, align: pendingSpringAF.aLen > 0 ? 'left' : 'right', baseline: 'middle' },
              { x: bobX + (pendingSpringAF.aLen > 0 ? -5 : 6), y: pendingSpringAF.afY, align: pendingSpringAF.aLen > 0 ? 'right' : 'left', baseline: 'middle' }
            ],
            allowNudge: true,
            skipIfBlocked: true,
            labelTracker: tracker,
            bounds: oscBounds,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          });
        }
      } else {
        // Pendulum deferred 'θ' label (strictly ON TOP of pendulum string, bob & restoring vector!)
        if (pendRig && Math.abs(pendRig.angleRad) > 0.015 && pendRig.stringLength >= 4) {
          var rArc = CU.clamp(pendRig.stringLength * 0.28, Math.min(18, pendRig.stringLength * 0.6), 36);
          var midA = (Math.PI / 2 + (Math.PI / 2 - pendRig.angleRad)) / 2;
          var thetaLx = pivotX + (rArc + 12) * Math.cos(midA);
          var thetaLy = pivotY + (rArc + 12) * Math.sin(midA);
          CU.drawMathLabel(ctx, 'θ', thetaLx, thetaLy, {
            color: COLORS.amberDark,
            fontSize: CU.FONTS.tickSize,
            align: 'center',
            baseline: 'middle',
            bg: COLORS.labelBg,
            allowNudge: true,
            skipIfBlocked: true,
            labelTracker: tracker,
            bounds: oscBounds,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          });
        }

        CU.drawMathLabel(ctx, 'm', bobX, bobY, {
          color: COLORS.white,
          fontSize: Math.min(11.5, bobR * 1.05),
          bold: true,
          align: 'center',
          baseline: 'middle',
          labelTracker: tracker,
          bounds: oscBounds,
          allowNudge: false,
          skipIfBlocked: true,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });

        if (oscPanel.h >= 72) {
          var pendOY = Math.min(oscPanel.y + oscPanel.h - 3, pivotY + pendLPx + bobR + 22);
          CU.drawMathLabel(ctx, 'O', pivotX, pendOY, {
            color: COLORS.muted,
            fontSize: compact ? 10 : 11,
            align: 'center',
            baseline: 'bottom',
            bg: COLORS.labelBg,
            labelTracker: tracker,
            bounds: oscBounds,
            allowNudge: false,
            skipIfBlocked: true,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          });
        }

        if (pendingPendV) {
          CU.drawMathLabel(ctx, '{vec:v}', pendingPendV.pvEndX + (pendingPendV.vDir > 0 ? 5 : -5), pendingPendV.pvEndY, {
            color: COLORS.velocity,
            fontSize: compact ? 11 : 12,
            bold: true,
            bg: COLORS.labelBg,
            candidates: [
              { x: pendingPendV.pvEndX + (pendingPendV.vDir > 0 ? 5 : -5), y: pendingPendV.pvEndY, align: pendingPendV.vDir > 0 ? 'left' : 'right', baseline: 'middle' },
              { x: pendingPendV.pvEndX, y: pendingPendV.pvEndY - 6, align: 'center', baseline: 'bottom' }
            ],
            allowNudge: true,
            skipIfBlocked: true,
            labelTracker: tracker,
            bounds: oscBounds,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          });
        }

        if (pendingPendA) {
          CU.drawMathLabel(ctx, compact ? '{vec:F}_回' : '{vec:a}, {vec:F}_回', pendingPendA.paEndX + (pendingPendA.aDir > 0 ? 5 : -5), pendingPendA.paEndY, {
            color: COLORS.acceleration,
            fontSize: compact ? 10.5 : 11.5,
            bold: true,
            bg: COLORS.labelBg,
            candidates: [
              { x: pendingPendA.paEndX + (pendingPendA.aDir > 0 ? 5 : -5), y: pendingPendA.paEndY, align: pendingPendA.aDir > 0 ? 'left' : 'right', baseline: 'middle' },
              { x: pendingPendA.paEndX, y: pendingPendA.paEndY - 6, align: 'center', baseline: 'bottom' }
            ],
            allowNudge: true,
            skipIfBlocked: true,
            labelTracker: tracker,
            bounds: oscBounds,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          });
        }
      }

      /* ==================== 4. CCW Reference Circle Panel (Geometry; Labels Deferred After Projection Line) ==================== */
      var pendingPhiLabel = null;
      var pendingPhi0Label = null;
      if (s.showRefCircle && circlePanel) {
        // Subtle crosshairs through (cx, cy)
        var crossPad = Math.min(circlePanel.w * 0.44, R_px + 10);
        CU.drawDashedGuide(ctx, cx - crossPad, cy, cx + crossPad, cy, {
          color: COLORS.grid,
          lineWidth: 1.0,
          dash: [3, 3]
        });
        CU.drawDashedGuide(ctx, cx, cy - Math.min(effHalfH, R_px + 8), cx, cy + Math.min(effHalfH, R_px + 8), {
          color: COLORS.grid,
          lineWidth: 1.0,
          dash: [3, 3]
        });

        // Reference circle rim with subtle frosted studio disk
        if (R_px >= 4) {
          ctx.save();
          ctx.fillStyle = 'rgba(37, 99, 235, 0.03)';
          ctx.beginPath();
          ctx.arc(cx, cy, R_px, 0, Physics.CONSTANTS.TWO_PI);
          ctx.fill();
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 1.65;
          ctx.stroke();
          ctx.restore();

          // CCW phase sector for current wrappedAngle (0 -> -wrappedAngle, anticlockwise = true)
          var wrappedAngle = shmState.refCircle.wrappedAngle;
          if (wrappedAngle > 0.04 && R_px >= 8) {
            var rSec = Math.max(6, Math.min(R_px * 0.46, 22));
            ctx.save();
            ctx.fillStyle = COLORS.amberTint;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.arc(cx, cy, rSec, 0, -wrappedAngle, true);
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = COLORS.amberDark;
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.arc(cx, cy, rSec, 0, -wrappedAngle, true);
            ctx.stroke();
            ctx.restore();

            // Defer phase angle label φ until after horizontal projection line so bg masks strokes cleanly
            var midPhi = wrappedAngle * 0.5;
            var phiLblR = rSec + (compact ? 8 : 10);
            pendingPhiLabel = {
              x: cx + phiLblR * Math.cos(midPhi),
              y: cy - phiLblR * Math.sin(midPhi)
            };
          }

          // Initial phase ray φ_0
          if (params.phi0 > 0.03) {
            var phi0X = cx + R_px * Math.cos(params.phi0);
            var phi0Y = cy - R_px * Math.sin(params.phi0);
            CU.drawDashedGuide(ctx, cx, cy, phi0X, phi0Y, {
              color: COLORS.teal,
              lineWidth: 1.2,
              dash: [4, 3]
            });
            var r0Arc = Math.max(5, Math.min(R_px * 0.28, 13));
            ctx.save();
            ctx.strokeStyle = COLORS.teal;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.arc(cx, cy, r0Arc, 0, -params.phi0, true);
            ctx.stroke();
            ctx.restore();
            pendingPhi0Label = {
              x: cx + (R_px * 0.68) * Math.cos(params.phi0),
              y: cy - (R_px * 0.68) * Math.sin(params.phi0)
            };
          }

          // Radius vector to rotating point + vertical projection leg onto vertical axis
          ctx.save();
          ctx.strokeStyle = COLORS.amberDark;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(dotX, dotY);
          ctx.stroke();
          ctx.restore();

          // Vertical displacement segment on vertical diameter showing x = A sin(phi)
          if (Math.abs(dotY - cy) >= 3) {
            ctx.save();
            ctx.strokeStyle = COLORS.navy;
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx, dotY);
            ctx.stroke();
            ctx.restore();
          }

          // Center pin
          ctx.save();
          ctx.fillStyle = COLORS.navy;
          ctx.beginPath();
          ctx.arc(cx, cy, 2.5, 0, Physics.CONSTANTS.TWO_PI);
          ctx.fill();
          ctx.restore();

          // Subtle CCW arrow arc at upper-right rim
          if (R_px >= 20 && !compact) {
            var ccwR = R_px + 6;
            var aStart = -0.35;
            var aEnd = -0.95;
            ctx.save();
            ctx.strokeStyle = COLORS.muted;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.arc(cx, cy, ccwR, aStart, aEnd, true);
            ctx.stroke();
            var tipX = cx + ccwR * Math.cos(aEnd);
            var tipY = cy + ccwR * Math.sin(aEnd);
            // Tangent for CCW (decreasing canvas angle) is (sin(aEnd), -cos(aEnd))
            var txCcw = Math.sin(aEnd);
            var tyCcw = -Math.cos(aEnd);
            ctx.fillStyle = COLORS.muted;
            ctx.beginPath();
            ctx.moveTo(tipX, tipY);
            ctx.lineTo(tipX - txCcw * 5 - tyCcw * 2.5, tipY - tyCcw * 5 + txCcw * 2.5);
            ctx.lineTo(tipX - txCcw * 5 + tyCcw * 2.5, tipY - tyCcw * 5 - txCcw * 2.5);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        }
      }

      /* ==================== 5. Sample Synchronized History Once ==================== */
      var numHistSamples = Math.min(800, Math.max(160, Math.round(plotW * 0.75)));
      var history = Physics.sampleShmHistory(params, tStart, tEnd, numHistSamples);

      // Build shared time ticks (symbolic when tStart === 0, numeric otherwise)
      var tTicks = [];
      if (Math.abs(tStart) < 1e-9) {
        var fracDefs = compact
          ? [
              { f: 0.5, label: 'T/2', major: false },
              { f: 1.0, label: 'T', major: true },
              { f: 1.5, label: '3T/2', major: false }
            ]
          : [
              { f: 0.5, label: 'T/2', major: false },
              { f: 1.0, label: 'T', major: true },
              { f: 1.5, label: '3T/2', major: false },
              { f: 2.0, label: '2T', major: true }
            ];
        for (var ti = 0; ti < fracDefs.length; ti += 1) {
          var tv = fracDefs[ti].f * derived.period;
          if (tv <= tEnd + 1e-9) {
            tTicks.push({ value: tv, label: fracDefs[ti].label, major: fracDefs[ti].major });
          }
        }
      } else {
        var tStep = CU.niceStep(tSpan, compact ? 3 : 5);
        var firstTick = Math.ceil(tStart / tStep) * tStep;
        for (var tv2 = firstTick; tv2 <= tEnd + 1e-9; tv2 += tStep) {
          tTicks.push({ value: tv2, label: CU.formatTickNumber(tv2, 1), major: true });
        }
      }

      /* ==================== 6. Row 2A: x-t Graph ==================== */
      var xtGridY = [-shmState.amplitudeCm, 0, shmState.amplitudeCm];
      CU.drawGrid(ctx, xtPlotRect, tTicks, xtGridY, { xScale: tScale, yScale: xtYScale });

      // Dashed +-A amplitude guides
      var yPlusA = xtYScale(shmState.amplitudeCm);
      var yMinusA = xtYScale(-shmState.amplitudeCm);
      CU.drawDashedGuide(ctx, plotLeft, yPlusA, plotRight, yPlusA, {
        color: COLORS.grid,
        lineWidth: 1.0,
        dash: [4, 3]
      });
      CU.drawDashedGuide(ctx, plotLeft, yMinusA, plotRight, yMinusA, {
        color: COLORS.grid,
        lineWidth: 1.0,
        dash: [4, 3]
      });

      var xtYTicks = Math.abs(yPlusA - xtOriginY) >= 12
        ? [
            { value: shmState.amplitudeCm, label: '+A' },
            { value: -shmState.amplitudeCm, label: '-A' }
          ]
        : [];
      var xtYTicksForAxes = [];
      for (var xya = 0; xya < xtYTicks.length; xya += 1) {
        xtYTicksForAxes.push({ value: xtYTicks[xya].value, label: '' });
      }
      var xtAxisFontSize = compact ? 10 : 11;

      CU.drawAxes(ctx, xtPlotRect, {
        xScale: tScale,
        yScale: xtYScale,
        originX: plotLeft,
        originY: xtOriginY,
        xExtendNeg: 4,
        xExtendPos: compact ? 8 : 12,
        yExtendNeg: short ? 2 : 4,
        yExtendPos: short ? 5 : (compact ? 8 : 10),
        xTicks: tTicks,
        yTicks: xtYTicksForAxes,
        xLabel: null,
        yLabel: null,
        originLabel: '',
        fontSize: xtAxisFontSize,
        labelTracker: tracker,
        bounds: xtBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      // Plot x(t) curve BEFORE foreground labels so labelBg cleanly masks curve & cursor strokes
      var xtPoints = [];
      for (var xi = 0; xi < history.length; xi += 1) {
        xtPoints.push([tScale(history[xi].t), xtYScale(history[xi].x)]);
      }
      CU.drawCurve(ctx, xtPoints, {
        color: COLORS.navy,
        lineWidth: STROKES.curve * Math.min(scale, 1.15),
        fillColor: 'rgba(37, 99, 235, 0.065)',
        fillBaselineY: xtOriginY,
        clipRect: xtPlotRect
      });

      // Continuous vertical amber time cursor on x-t
      CU.drawDashedGuide(ctx, tCursorX, xtPanel.y + 4, tCursorX, xtPanel.y + xtPanel.h - 4, {
        color: COLORS.amber,
        lineWidth: 1.5,
        dash: [4, 3]
      });

      // Exact horizontal dashed projection line from Reference Circle dot to x-t point!
      if (s.showRefCircle && circlePanel && R_px >= 4) {
        CU.drawDashedGuide(ctx, dotX, dotY, tCursorX, xtNowY, {
          color: COLORS.amberDark,
          lineWidth: 1.4,
          dash: [5, 3],
          alpha: 0.9
        });
        // Rotating reference particle drawn cleanly above projection line
        CU.drawParticle(ctx, dotX, dotY, {
          variant: 'P',
          radius: short ? 3.8 : compact ? 4.8 : 5.6,
          label: null,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
      }

      // Live amber point on x-t
      CU.drawParticle(ctx, tCursorX, xtNowY, {
        variant: 'P',
        radius: short ? 3.8 : compact ? 4.8 : 5.6,
        label: null,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      // Foreground Reference Circle & x-t labels drawn strictly ON TOP of curves & projection line
      if (s.showRefCircle && circlePanel) {
        CU.drawMathLabel(ctx, compact || short ? '参考圆' : '参考圆（逆时针 ω）', circlePanel.x + 6, circlePanel.y + (short ? 2 : 4), {
          color: COLORS.navy,
          fontSize: short ? 9.5 : compact ? 10.5 : 11.5,
          bold: true,
          align: 'left',
          baseline: 'top',
          bg: COLORS.labelBg,
          labelTracker: tracker,
          bounds: circleBounds,
          allowNudge: false,
          skipIfBlocked: true,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
        if (pendingPhiLabel) {
          CU.drawMathLabel(ctx, 'φ', pendingPhiLabel.x, pendingPhiLabel.y, {
            color: COLORS.amberDark,
            fontSize: compact ? 10.5 : 11.5,
            align: 'center',
            baseline: 'middle',
            bg: COLORS.labelBg,
            allowNudge: true,
            skipIfBlocked: true,
            labelTracker: tracker,
            bounds: circleBounds,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          });
        }
        if (pendingPhi0Label) {
          CU.drawMathLabel(ctx, 'φ_0', pendingPhi0Label.x, pendingPhi0Label.y, {
            color: COLORS.teal,
            fontSize: compact ? 9.5 : 10.5,
            align: 'center',
            baseline: 'middle',
            bg: COLORS.labelBg,
            allowNudge: true,
            skipIfBlocked: true,
            labelTracker: tracker,
            bounds: circleBounds,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          });
        }
      }

      // Deferred x-t Origin 'O' and ±A tick labels (drawn after brown projection line & P halo; preserves O > ±A precedence)
      var hasXtOrigin = Math.abs(tStart) < 1e-9;
      if (hasXtOrigin) {
        CU.drawMathLabel(ctx, 'O', plotLeft - 6, xtOriginY + 13, {
          color: COLORS.muted,
          fontSize: xtAxisFontSize,
          align: 'right',
          baseline: 'alphabetic',
          bg: COLORS.labelBg,
          allowNudge: false,
          skipIfBlocked: true,
          labelTracker: tracker,
          bounds: xtBounds,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
      }
      for (var xyi = 0; xyi < xtYTicks.length; xyi += 1) {
        var xytPy = xtYScale(xtYTicks[xyi].value);
        if (!Number.isFinite(xytPy) || xytPy < xtPlotRect.y - 0.5 || xytPy > xtPlotRect.y + xtPlotRect.h + 0.5) continue;
        if (hasXtOrigin && Math.abs(xytPy - xtOriginY) < 10) continue;
        CU.drawMathLabel(ctx, xtYTicks[xyi].label, plotLeft - 6, xytPy, {
          color: COLORS.muted,
          fontSize: xtAxisFontSize,
          align: 'right',
          baseline: 'middle',
          bg: COLORS.labelBg,
          padX: 2,
          padY: 1,
          allowNudge: false,
          skipIfBlocked: true,
          labelTracker: tracker,
          bounds: xtBounds,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
      }

      var xtYLabelY = Math.max(xtPanel.y + (short ? 2 : 4), xtPlotRect.y - (compact ? 10 : 12));
      CU.drawMathLabel(ctx, compact ? 'x' : { sym: 'x', unit: 'cm' }, plotLeft + 7, xtYLabelY, {
        color: COLORS.navy,
        fontSize: compact ? 11 : 12,
        bold: true,
        align: 'left',
        baseline: 'top',
        bg: COLORS.labelBg,
        allowNudge: true,
        skipIfBlocked: true,
        labelTracker: tracker,
        bounds: xtBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });
      CU.drawMathLabel(ctx, compact ? 't' : { sym: 't', unit: 's' }, plotRight + (compact ? 6 : 10), xtOriginY - 5, {
        color: COLORS.ink,
        fontSize: compact ? 10.5 : 11.5,
        align: 'right',
        baseline: 'bottom',
        bg: COLORS.labelBg,
        candidates: [
          { x: plotRight + (compact ? 6 : 10), y: xtOriginY - 5, align: 'right', baseline: 'bottom' },
          { x: plotRight + (compact ? 6 : 10), y: xtOriginY + 6, align: 'right', baseline: 'top' }
        ],
        allowNudge: true,
        skipIfBlocked: true,
        labelTracker: tracker,
        bounds: xtBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      /* ==================== 7. Row 2B: v-t & a-t Synchronized Graph ==================== */
      if (vaPanel && vaPanel.h >= 12) {
        var vaPadTop = Math.min(compact ? 10 : 12, Math.max(4, Math.floor(vaPanel.h * 0.16)));
        var vaPadBot = Math.min(compact ? 9 : 11, Math.max(4, Math.floor(vaPanel.h * 0.16)));
        var vaPlotRect = {
          x: plotLeft,
          y: vaPanel.y + vaPadTop,
          w: plotW,
          h: Math.max(6, vaPanel.h - vaPadTop - vaPadBot)
        };
        var vaYScale = CU.createLinearScale(-1.22, 1.22, vaPlotRect.y + vaPlotRect.h, vaPlotRect.y);
        var vaOriginY = vaYScale(0);

        CU.drawGrid(ctx, vaPlotRect, tTicks, [-1, 0, 1], { xScale: tScale, yScale: vaYScale });
        CU.drawAxes(ctx, vaPlotRect, {
          xScale: tScale,
          yScale: vaYScale,
          originX: plotLeft,
          originY: vaOriginY,
          xExtendNeg: 4,
          xExtendPos: compact ? 8 : 12,
          yExtendNeg: short ? 2 : 3,
          yExtendPos: short ? 3 : (compact ? 6 : 8),
          xTicks: [],
          yTicks: vaPlotRect.h >= 46 ? [{ value: 1, label: '+1' }, { value: -1, label: '-1' }] : [],
          xLabel: null,
          yLabel: null,
          originLabel: '',
          fontSize: compact ? 9.5 : 10.5,
          labelTracker: tracker,
          bounds: vaBounds,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });

        var vPts = [];
        var aPts = [];
        for (var vi = 0; vi < history.length; vi += 1) {
          var hx = tScale(history[vi].t);
          vPts.push([hx, vaYScale(history[vi].vNorm)]);
          aPts.push([hx, vaYScale(history[vi].aNorm)]);
        }

        CU.drawCurve(ctx, vPts, {
          color: COLORS.velocity,
          lineWidth: 1.9 * Math.min(scale, 1.12),
          clipRect: vaPlotRect
        });
        CU.drawCurve(ctx, aPts, {
          color: COLORS.acceleration,
          lineWidth: 1.7 * Math.min(scale, 1.12),
          dash: [5, 3],
          clipRect: vaPlotRect
        });

        CU.drawDashedGuide(ctx, tCursorX, vaPanel.y + 3, tCursorX, vaPanel.y + vaPanel.h - 3, {
          color: COLORS.amber,
          lineWidth: 1.5,
          dash: [4, 3]
        });

        // Live v and a dots
        CU.drawParticle(ctx, tCursorX, vaYScale(shmState.vNorm), {
          radius: compact ? 3.5 : 4.2,
          fill: COLORS.velocity,
          stroke: COLORS.white,
          strokeWidth: 1.2,
          halo: false,
          label: null
        });
        CU.drawParticle(ctx, tCursorX, vaYScale(shmState.aNorm), {
          radius: compact ? 3.5 : 4.2,
          fill: COLORS.acceleration,
          stroke: COLORS.white,
          strokeWidth: 1.2,
          halo: false,
          label: null
        });

        // Inline v-t and a-t legend
        CU.drawMathLabel(ctx, 'v-t', plotLeft + 6, vaPanel.y + 3, {
          color: COLORS.velocity,
          fontSize: compact ? 10 : 11,
          bold: true,
          align: 'left',
          baseline: 'top',
          bg: COLORS.labelBg,
          allowNudge: true,
          skipIfBlocked: true,
          labelTracker: tracker,
          bounds: vaBounds,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
        CU.drawMathLabel(ctx, 'a-t', plotLeft + (compact ? 32 : 40), vaPanel.y + 3, {
          color: COLORS.acceleration,
          fontSize: compact ? 10 : 11,
          bold: true,
          align: 'left',
          baseline: 'top',
          bg: COLORS.labelBg,
          allowNudge: true,
          skipIfBlocked: true,
          labelTracker: tracker,
          bounds: vaBounds,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
      }

      /* ==================== 8. Row 2C: Energy Trace E_k / E_p (T/2 Double Frequency) ==================== */
      if (etPanel && etPanel.h >= 12) {
        var etPadTop = Math.min(compact ? 10 : 12, Math.max(4, Math.floor(etPanel.h * 0.16)));
        var etPadBot = Math.min(compact ? 10 : 12, Math.max(4, Math.floor(etPanel.h * 0.16)));
        var etPlotRect = {
          x: plotLeft,
          y: etPanel.y + etPadTop,
          w: plotW,
          h: Math.max(6, etPanel.h - etPadTop - etPadBot)
        };
        var etYScale = CU.createLinearScale(0, 1.18, etPlotRect.y + etPlotRect.h, etPlotRect.y);
        var etZeroY = etYScale(0);
        var etOneY = etYScale(1.0);

        CU.drawGrid(ctx, etPlotRect, tTicks, [0.5, 1.0], { xScale: tScale, yScale: etYScale });
        CU.drawAxes(ctx, etPlotRect, {
          xScale: tScale,
          yScale: etYScale,
          originX: plotLeft,
          originY: etZeroY,
          xExtendNeg: 4,
          xExtendPos: compact ? 8 : 12,
          yExtendNeg: short ? 1 : 2,
          yExtendPos: short ? 3 : (compact ? 6 : 8),
          xTicks: [],
          yTicks: etPlotRect.h >= 34 ? [{ value: 1.0, label: 'E_总' }] : [],
          xLabel: null,
          yLabel: null,
          originLabel: '',
          fontSize: compact ? 9.5 : 10.5,
          labelTracker: tracker,
          bounds: etBounds,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });

        // Constant E_total horizontal dashed line
        CU.drawDashedGuide(ctx, plotLeft, etOneY, plotRight, etOneY, {
          color: COLORS.totalEnergy,
          lineWidth: 1.2,
          dash: [5, 3]
        });

        var ekPts = [];
        var epPts = [];
        for (var ei = 0; ei < history.length; ei += 1) {
          var ex = tScale(history[ei].t);
          ekPts.push([ex, etYScale(history[ei].EkRatio)]);
          epPts.push([ex, etYScale(history[ei].EpRatio)]);
        }

        CU.drawCurve(ctx, ekPts, {
          color: COLORS.kinetic,
          lineWidth: 1.8 * Math.min(scale, 1.12),
          fillColor: COLORS.blueTint,
          fillBaselineY: etZeroY,
          clipRect: etPlotRect
        });
        CU.drawCurve(ctx, epPts, {
          color: COLORS.potential,
          lineWidth: 1.8 * Math.min(scale, 1.12),
          fillColor: COLORS.greenTint,
          fillBaselineY: etZeroY,
          clipRect: etPlotRect
        });

        CU.drawDashedGuide(ctx, tCursorX, etPanel.y + 3, tCursorX, etPanel.y + etPanel.h - 3, {
          color: COLORS.amber,
          lineWidth: 1.5,
          dash: [4, 3]
        });

        CU.drawParticle(ctx, tCursorX, etYScale(shmState.EkRatio), {
          radius: compact ? 3.5 : 4.2,
          fill: COLORS.kinetic,
          stroke: COLORS.white,
          strokeWidth: 1.2,
          halo: false,
          label: null
        });
        CU.drawParticle(ctx, tCursorX, etYScale(shmState.EpRatio), {
          radius: compact ? 3.5 : 4.2,
          fill: COLORS.potential,
          stroke: COLORS.white,
          strokeWidth: 1.2,
          halo: false,
          label: null
        });

        // Double-frequency T/2 bracket geometry drawn BEFORE foreground E_k / E_p / T/2 labels
        var pendingHalfT = null;
        if (!compact && etPanel.h >= 60 && Math.abs(tStart) < 1e-9) {
          var halfT = derived.period * 0.5;
          var brkX1 = tScale(halfT);
          var brkX2 = tScale(derived.period);
          if (brkX2 - brkX1 >= 34 && brkX2 <= plotRight - 6) {
            var brkY = etPlotRect.y + 5;
            CU.drawDimensionBracket(ctx, brkX1, brkY, brkX2, brkY, null, {
              color: COLORS.navy,
              lineWidth: 1.0,
              tickSize: 3,
              headLength: 5,
              headWidth: 3.5,
              projectionMode: projectionMode,
              compact: compact,
              scale: scale
            });
            pendingHalfT = { cx: (brkX1 + brkX2) / 2, y: brkY + 6 };
          }
        }

        // Inline energy trace labels (Phase 2)
        CU.drawMathLabel(ctx, 'E_k', plotLeft + 6, etPanel.y + 3, {
          color: COLORS.kinetic,
          fontSize: compact ? 10 : 11,
          bold: true,
          align: 'left',
          baseline: 'top',
          bg: COLORS.labelBg,
          allowNudge: true,
          skipIfBlocked: true,
          labelTracker: tracker,
          bounds: etBounds,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
        CU.drawMathLabel(ctx, 'E_p', plotLeft + (compact ? 28 : 34), etPanel.y + 3, {
          color: COLORS.potential,
          fontSize: compact ? 10 : 11,
          bold: true,
          align: 'left',
          baseline: 'top',
          bg: COLORS.labelBg,
          allowNudge: true,
          skipIfBlocked: true,
          labelTracker: tracker,
          bounds: etBounds,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
        if (pendingHalfT) {
          CU.drawMathLabel(ctx, 'T/2', pendingHalfT.cx, pendingHalfT.y, {
            color: COLORS.navy,
            fontSize: 10.5,
            align: 'center',
            baseline: 'top',
            bg: COLORS.labelBg,
            allowNudge: true,
            skipIfBlocked: true,
            labelTracker: tracker,
            bounds: etBounds,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          });
        }
      }

      /* ==================== 9. Energy Bars Panel (Strict 2-Phase: Tracks/Fills First, Labels Last) ==================== */
      if (energyBarPanel) {
        var barShort = energyBarPanel.h < 72;
        var barTitle = compact || barShort || energyBarPanel.w < 135
          ? '机械能'
          : '机械能（E_总 = ' + derived.Etotal_mJ.toFixed(1) + ' {rm:mJ}）';

        var bPadTop = barShort
          ? Math.max(projectionMode ? 19 : 16, Math.floor(energyBarPanel.h * 0.36))
          : (compact ? 22 : (projectionMode ? 28 : 24));
        var bPadBot = barShort
          ? Math.max(projectionMode ? 16 : 14, Math.floor(energyBarPanel.h * 0.30))
          : (compact ? 20 : 22);
        var bPadX = compact ? 10 : 16;
        var barAreaH = Math.max(6, energyBarPanel.h - bPadTop - bPadBot);
        var barBaseY = energyBarPanel.y + bPadTop + barAreaH;
        var barAreaW = Math.max(24, energyBarPanel.w - 2 * bPadX);
        var colW = barAreaW / 3;
        var singleBarW = CU.clamp(colW * 0.56, 8, 28);

        var bars = [
          { label: 'E_k', ratio: shmState.EkRatio, color: COLORS.kinetic, tint: COLORS.blueTint },
          { label: 'E_p', ratio: shmState.EpRatio, color: COLORS.potential, tint: COLORS.greenTint },
          { label: 'E_总', ratio: 1.0, color: COLORS.totalEnergy, tint: COLORS.navyTint }
        ];

        // Baseline
        ctx.save();
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(energyBarPanel.x + bPadX * 0.6, barBaseY);
        ctx.lineTo(energyBarPanel.x + energyBarPanel.w - bPadX * 0.6, barBaseY);
        ctx.stroke();
        ctx.restore();

        // Phase 1: Rounded studio bar tracks & smooth gradient fills
        function traceTopRoundedRect(x0, y0, w0, h0, r0) {
          var rad = Math.max(0, Math.min(r0, w0 / 2, h0));
          ctx.beginPath();
          ctx.moveTo(x0, y0 + h0);
          ctx.lineTo(x0, y0 + rad);
          ctx.quadraticCurveTo(x0, y0, x0 + rad, y0);
          ctx.lineTo(x0 + w0 - rad, y0);
          ctx.quadraticCurveTo(x0 + w0, y0, x0 + w0, y0 + rad);
          ctx.lineTo(x0 + w0, y0 + h0);
          ctx.closePath();
        }

        var barCapR = Math.min(6, singleBarW * 0.32);
        for (var bi = 0; bi < bars.length; bi += 1) {
          var b = bars[bi];
          var bCx = energyBarPanel.x + bPadX + (bi + 0.5) * colW;
          var bx = bCx - singleBarW / 2;
          var fillH = CU.clamp(b.ratio, 0, 1) * barAreaH;

          // Subtle recessed track
          ctx.save();
          traceTopRoundedRect(bx, energyBarPanel.y + bPadTop, singleBarW, barAreaH, barCapR);
          ctx.fillStyle = b.tint;
          ctx.fill();

          // Smooth rounded filled bar
          if (fillH > 1.0) {
            var fy = barBaseY - fillH;
            traceTopRoundedRect(bx, fy, singleBarW, fillH, Math.min(barCapR, fillH * 0.5));
            if (typeof ctx.createLinearGradient === 'function') {
              var bGrad = ctx.createLinearGradient(0, fy, 0, barBaseY);
              bGrad.addColorStop(0, b.color);
              bGrad.addColorStop(1, b.color);
              ctx.fillStyle = bGrad;
            } else {
              ctx.fillStyle = b.color;
            }
            ctx.fill();

            // Subtle top inner sheen
            if (fillH > 4) {
              ctx.globalAlpha = 0.22;
              ctx.fillStyle = '#FFFFFF';
              traceTopRoundedRect(bx + 1.5, fy + 1.5, Math.max(1, singleBarW - 3), Math.min(4, fillH * 0.25), Math.max(1, barCapR - 2));
              ctx.fill();
            }
          }
          ctx.restore();
        }

        // Phase 2: Foreground bar title (Priority 1) followed by E_k, E_p, E_总 labels
        CU.drawMathLabel(ctx, barTitle, energyBarPanel.x + energyBarPanel.w / 2, energyBarPanel.y + (barShort ? 2 : 4), {
          color: COLORS.navy,
          fontSize: barShort ? 9.5 : compact ? 10.5 : 11.5,
          bold: true,
          align: 'center',
          baseline: 'top',
          bg: COLORS.labelBg,
          allowNudge: false,
          skipIfBlocked: true,
          labelTracker: tracker,
          bounds: barBounds,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });

        for (var bl = 0; bl < bars.length; bl += 1) {
          var blItem = bars[bl];
          var blCx = energyBarPanel.x + bPadX + (bl + 0.5) * colW;
          CU.drawMathLabel(ctx, blItem.label, blCx, barBaseY + 4, {
            color: blItem.color,
            fontSize: compact ? 10 : 11,
            bold: true,
            align: 'center',
            baseline: 'top',
            allowNudge: false,
            skipIfBlocked: true,
            labelTracker: tracker,
            bounds: barBounds,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          });
        }
      }

      /* ==================== 10. Hit Targets & Alignment Telemetry ==================== */
      var alignment = {
        refCircleDotY: dotY,
        xtPointY: xtNowY,
        deltaY: Math.abs(dotY - xtNowY)
      };

      lastHitTargets = {
        canvasId: canvasId,
        oscillatorType: params.oscillatorType,
        oscPanel: { x: oscPanel.x, y: oscPanel.y, w: oscPanel.w, h: oscPanel.h },
        eqX: eqX,
        strokePx: strokePx,
        bobX: bobX,
        bobY: bobY,
        blockW: blockW,
        blockH: blockH,
        pivotX: pivotX,
        pivotY: pivotY,
        bobR: bobR,
        visMaxTheta: visMaxTheta,
        showRefCircle: s.showRefCircle,
        circlePanel: circlePanel ? { x: circlePanel.x, y: circlePanel.y, w: circlePanel.w, h: circlePanel.h } : null,
        cx: cx,
        cy: cy,
        R: R_px,
        dotX: dotX,
        dotY: dotY,
        graphArea: { x: plotLeft, y: mainY, w: plotW, h: mainH },
        tStart: tStart,
        tEnd: tEnd,
        plotLeft: plotLeft,
        plotRight: plotRight,
        alignment: alignment
      };

      return {
        canvases: [
          {
            id: canvasId,
            cssWidth: cssW,
            cssHeight: cssH,
            pixelWidth: setup.pixelWidth,
            pixelHeight: setup.pixelHeight,
            dpr: setup.dpr,
            skipped: false,
            labelBoxes: tracker.boxes()
          }
        ],
        hitTargets: lastHitTargets
      };
    }

    function dispatchPhi0(newPhi0, actions) {
      if (!actions || typeof actions !== 'object') {
        return;
      }
      if (typeof actions.updateShm === 'function') {
        actions.updateShm({ phi0: newPhi0 });
      } else if (typeof actions.setShmPhase === 'function') {
        actions.setShmPhase(newPhi0);
      } else if (typeof actions.updateModule === 'function') {
        actions.updateModule('shm', { phi0: newPhi0 });
      }
    }

    function dispatchTime(newT, actions) {
      if (!actions || typeof actions !== 'object') {
        return;
      }
      if (typeof actions.setTime === 'function') {
        actions.setTime(newT);
      } else if (typeof actions.updateTime === 'function') {
        actions.updateTime(newT);
      }
    }

    function hitTestTarget(cssX, cssY, ht) {
      if (!ht) {
        return null;
      }
      if (ht.showRefCircle && ht.circlePanel && ht.R >= 4) {
        var dDot = Math.hypot(cssX - ht.dotX, cssY - ht.dotY);
        var dCenter = Math.hypot(cssX - ht.cx, cssY - ht.cy);
        var inCirclePanel =
          cssX >= ht.circlePanel.x &&
          cssX <= ht.circlePanel.x + ht.circlePanel.w &&
          cssY >= ht.circlePanel.y &&
          cssY <= ht.circlePanel.y + ht.circlePanel.h;
        if (dDot <= 20 || (inCirclePanel && Math.abs(dCenter - ht.R) <= 16)) {
          return 'refCircle';
        }
      }
      if (ht.oscPanel) {
        var inOsc =
          cssX >= ht.oscPanel.x &&
          cssX <= ht.oscPanel.x + ht.oscPanel.w &&
          cssY >= ht.oscPanel.y &&
          cssY <= ht.oscPanel.y + ht.oscPanel.h;
        var nearBob =
          ht.oscillatorType === 'pendulum'
            ? Math.hypot(cssX - ht.bobX, cssY - ht.bobY) <= ht.bobR + 14
            : Math.abs(cssX - ht.bobX) <= ht.blockW * 0.5 + 12 &&
              Math.abs(cssY - ht.bobY) <= ht.blockH * 0.5 + 12;
        if (nearBob || inOsc) {
          return 'oscillator';
        }
      }
      if (ht.graphArea) {
        var ga = ht.graphArea;
        if (cssX >= ga.x - 6 && cssX <= ga.x + ga.w + 6 && cssY >= ga.y && cssY <= ga.y + ga.h) {
          return 'timeGraph';
        }
      }
      return null;
    }

    function applyDragTarget(target, cssX, cssY, state, actions, Physics, CU) {
      var ht = lastHitTargets;
      if (!ht) {
        return;
      }
      var s = normalizeState(state, null, Physics);
      var derived = Physics.computeShmDerived(s.params);
      var tMod = Physics.wrapTimeToPeriod(s.t, derived.period);

      if (target === 'refCircle') {
        var angle = Physics.normalizeAngle(Math.atan2(-(cssY - ht.cy), cssX - ht.cx));
        var newPhi0 = Physics.normalizeAngle(angle - derived.omega * tMod);
        dispatchPhi0(Math.round(newPhi0 * 1000) / 1000, actions);
      } else if (target === 'oscillator') {
        var rawNorm;
        if (ht.oscillatorType === 'pendulum') {
          var ang = Math.atan2(cssX - ht.pivotX, Math.max(8, cssY - ht.pivotY));
          rawNorm = CU.clamp(ang / Math.max(0.05, ht.visMaxTheta), -1, 1);
        } else {
          rawNorm = CU.clamp((cssX - ht.eqX) / Math.max(8, ht.strokePx), -1, 1);
        }
        var asinVal = Math.asin(rawNorm);
        var targetAngle = drag.cosSign >= 0
          ? Physics.normalizeAngle(asinVal)
          : Physics.normalizeAngle(Math.PI - asinVal);
        var bobPhi0 = Physics.normalizeAngle(targetAngle - derived.omega * tMod);
        dispatchPhi0(Math.round(bobPhi0 * 1000) / 1000, actions);
      } else if (target === 'timeGraph') {
        var spanPx = Math.max(1, ht.plotRight - ht.plotLeft);
        var u = CU.clamp((cssX - ht.plotLeft) / spanPx, 0, 1);
        var newT = Math.max(0, drag.tStart + u * (drag.tEnd - drag.tStart));
        dispatchTime(Math.round(newT * 1000) / 1000, actions);
      }
    }

    function handlePointer(eventType, canvasId, cssX, cssY, state, actions) {
      var Physics = getPhysics();
      var CU = getCU();
      var evt = normalizeEventType(eventType);

      if (evt === 'up' || evt === 'cancel' || evt === 'leave') {
        var wasActive = drag.active;
        drag.active = false;
        drag.target = null;
        return { handled: wasActive, cursor: 'default', activeTarget: null };
      }

      if (!Physics || !CU || !lastHitTargets || !Number.isFinite(cssX) || !Number.isFinite(cssY)) {
        return { handled: false, cursor: 'default', activeTarget: null };
      }
      if (canvasId && canvasId !== lastHitTargets.canvasId && canvasId !== CANVAS_ID) {
        return { handled: false, cursor: 'default', activeTarget: null };
      }

      if (evt === 'down') {
        var target = hitTestTarget(cssX, cssY, lastHitTargets);
        if (!target) {
          return { handled: false, cursor: 'default', activeTarget: null };
        }
        if (actions && typeof actions.pause === 'function') {
          actions.pause();
        }
        drag.active = true;
        drag.target = target;
        drag.tStart = lastHitTargets.tStart;
        drag.tEnd = lastHitTargets.tEnd;
        var st = Physics.computeShmState(normalizeState(state, null, Physics).params, normalizeState(state, null, Physics).t);
        drag.cosSign = st.refCircle.cos >= -1e-6 ? 1 : -1;

        applyDragTarget(target, cssX, cssY, state, actions, Physics, CU);
        return {
          handled: true,
          cursor: target === 'timeGraph' ? 'ew-resize' : 'grabbing',
          activeTarget: target
        };
      }

      if (evt === 'move' && drag.active && drag.target) {
        applyDragTarget(drag.target, cssX, cssY, state, actions, Physics, CU);
        return {
          handled: true,
          cursor: drag.target === 'timeGraph' ? 'ew-resize' : 'grabbing',
          activeTarget: drag.target
        };
      }

      // Hover or non-dragging move
      var hoverTarget = hitTestTarget(cssX, cssY, lastHitTargets);
      var hoverCursor = hoverTarget === 'timeGraph' ? 'ew-resize' : hoverTarget ? 'grab' : 'default';
      return { handled: false, cursor: hoverCursor, activeTarget: hoverTarget };
    }

    return Object.freeze({
      id: 'shm',
      canvasIds: Object.freeze([CANVAS_ID]),
      render: render,
      handlePointer: handlePointer
    });
  }
);
