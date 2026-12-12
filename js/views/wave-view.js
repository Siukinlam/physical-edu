/**
 * Module 2 View Renderer: From Simple Harmonic Motion to Mechanical Waves.
 * Renders transverse coupled oscillators (with fixed-x vertical rails, tracked particle P,
 * phase-lag & wavelength ruler, causal wavefront & source S) and longitudinal compression/rarefaction
 * bands strictly aligned above a synchronized Δx-x displacement graph.
 * Classic <script defer> UMD/IIFE attaching to window.EduWaveLab.Views.wave.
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
    root.EduWaveLab.Views.wave = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function (PhysicsDep, CanvasUtilsDep) {
    'use strict';

    var CANVAS_ID = 'canvas-wave';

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
      return canvases[CANVAS_ID] || canvases.wave || canvases.main || null;
    }

    function buildSetupOptions(canvasId, layout) {
      var l = layout && typeof layout === 'object' ? layout : {};
      var perSize = l.sizes && l.sizes[canvasId] && typeof l.sizes[canvasId] === 'object' ? l.sizes[canvasId] : null;
      var opts = {};
      if (Number.isFinite(l.dpr)) opts.dpr = l.dpr;
      if (Number.isFinite(l.maxDpr)) opts.maxDpr = l.maxDpr;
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

    function pickDefined(obj, keys) {
      for (var i = 0; i < keys.length; i += 1) {
        if (obj[keys[i]] !== undefined) {
          return obj[keys[i]];
        }
      }
      return undefined;
    }

    function normalizeState(state, layout, Physics) {
      var rootObj = state && typeof state === 'object' ? state : {};
      var raw = rootObj.wave && typeof rootObj.wave === 'object' ? rootObj.wave : rootObj;
      var wfDef = Physics.DEFAULTS.waveFormation;

      // Resolve canonical keys and M1 aliases first, ignoring undefined so Module 2 waveFormation defaults apply cleanly
      var rawMode = raw.waveMode;
      if (rawMode === undefined && (raw.waveRegime === 'causal' || raw.waveRegime === 'steady')) {
        rawMode = raw.waveRegime;
      }
      if (rawMode === undefined && (raw.mode === 'causal' || raw.mode === 'steady')) {
        rawMode = raw.mode;
      }
      var resolvedMode = rawMode === 'causal' || rawMode === 'steady' ? rawMode : wfDef.waveMode;

      var speedVal = pickDefined(raw, ['speed', 'v']);
      var periodVal = pickDefined(raw, ['period', 'T']);
      var ampVal = pickDefined(raw, ['amplitude', 'A']);
      var dirVal = pickDefined(raw, ['direction', 'd']);
      var phi0Val = pickDefined(raw, ['phi0', 'phase0']);
      var domainVal = pickDefined(raw, ['domainLength', 'L']);
      var s0Val = pickDefined(raw, ['sourceInitialDir', 's0']);

      var merged = {
        speed: Physics.toFiniteNumber(speedVal) !== null ? speedVal : wfDef.speed,
        period: Physics.toFiniteNumber(periodVal) !== null ? periodVal : wfDef.period,
        amplitude: Physics.toFiniteNumber(ampVal) !== null ? ampVal : wfDef.amplitude,
        direction: dirVal !== undefined && dirVal !== null ? dirVal : wfDef.direction,
        phi0: Physics.toFiniteNumber(phi0Val) !== null ? phi0Val : wfDef.phi0,
        waveMode: resolvedMode,
        domainLength: Physics.toFiniteNumber(domainVal) !== null ? domainVal : wfDef.domainLength,
        sourceInitialDir: s0Val !== undefined && s0Val !== null ? s0Val : wfDef.sourceInitialDir
      };
      var params = Physics.sanitizeWaveParams(merged);
      var derived = Physics.computeWaveDerived(params);

      var tCandidate = Physics.toFiniteNumber(rootObj.t);
      if (tCandidate === null) {
        tCandidate = Physics.toFiniteNumber(raw.t);
      }
      var tSafe = tCandidate !== null ? tCandidate : 0;

      var waveType = raw.waveType === 'longitudinal' ? 'longitudinal' : 'transverse';
      var rawProbeX = raw.probeX !== undefined ? raw.probeX : raw.xP;
      var probeX = Physics.clampParam(rawProbeX, 0, derived.domainLength, Math.min(2.0, derived.domainLength));

      return {
        params: params,
        derived: derived,
        t: tSafe,
        waveType: waveType,
        probeX: probeX,
        showRails: raw.showRails !== undefined ? Boolean(raw.showRails) : true,
        showPhaseRuler: raw.showPhaseRuler !== undefined ? Boolean(raw.showPhaseRuler) : true,
        projectionMode: Boolean((layout && layout.projectionMode) || rootObj.projectionMode)
      };
    }

    function buildXTicks(L, xStep, CU) {
      var ticks = [];
      var maxIter = 80;
      for (var k = 1; k <= maxIter; k += 1) {
        var val = k * xStep;
        if (val > L + 1e-9) {
          break;
        }
        ticks.push({ value: val, major: true, label: CU.formatTickNumber(val) });
      }
      return ticks;
    }

    function getCausalActiveInterval(params, wf) {
      var L = params.domainLength;
      if (params.waveMode !== 'causal') {
        return { x0: 0, x1: L, active: true };
      }
      if (!wf.active || wf.traveledDistance <= 1e-9) {
        return { x0: 0, x1: 0, active: false };
      }
      if (params.direction > 0) {
        return { x0: 0, x1: wf.clampedXFront, active: wf.clampedXFront > 1e-9 };
      }
      return { x0: wf.clampedXFront, x1: L, active: L - wf.clampedXFront > 1e-9 };
    }

    function findActiveCrestPair(params, derived, tSafe, actInterval, Physics) {
      if (!actInterval.active || derived.wavelength > actInterval.x1 - actInterval.x0 + 1e-9) {
        return null;
      }
      var lam = derived.wavelength;
      var k = derived.k;
      var d = derived.direction;
      var tMod = Physics.wrapTimeToPeriod(tSafe, derived.period);
      var sourceXMod = Physics.wrapTimeToPeriod(derived.sourceX, lam);
      var phiBase = params.waveMode === 'causal'
        ? derived.omega * tMod + d * k * sourceXMod + derived.effectivePhi0
        : derived.omega * tMod + derived.effectivePhi0;

      // Solve phiBase - d * k * x === pi/2 (mod 2pi)
      var rawX = (d * (phiBase - Physics.CONSTANTS.HALF_PI)) / k;
      var xMod = ((rawX % lam) + lam) % lam;
      var startK = Math.ceil((actInterval.x0 - xMod - 1e-9) / lam);
      for (var n = startK; n <= startK + 40; n += 1) {
        var x1 = xMod + n * lam;
        var x2 = x1 + lam;
        if (x1 >= actInterval.x0 - 1e-9 && x2 <= actInterval.x1 + 1e-9) {
          return { x1: Math.max(actInterval.x0, x1), x2: Math.min(actInterval.x1, x2) };
        }
        if (x2 > actInterval.x1 + 1e-9) {
          break;
        }
      }
      return null;
    }

    function drawPropArrowGeometry(ctx, plotRect, yPos, d, compact, projectionMode, scale, CU) {
      var arrowW = compact ? 30 : 46;
      var xRight = plotRect.x + plotRect.w - 4;
      var xLeft = xRight - arrowW;
      var ax1 = d > 0 ? xLeft : xRight;
      var ax2 = d > 0 ? xRight : xLeft;

      CU.drawArrow(ctx, ax1, yPos, ax2, yPos, {
        color: CU.COLORS.navy,
        lineWidth: 2.0,
        headLength: compact ? 7 : 8.5,
        headWidth: compact ? 4.8 : 5.6,
        label: null,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      return { xLeft: xLeft, xRight: xRight, yPos: yPos };
    }

    function drawPropArrowLabel(ctx, arrowGeo, compact, projectionMode, scale, tracker, labelBounds, CU) {
      CU.drawMathLabel(ctx, { sym: 'v', sub: '波', vec: true }, arrowGeo.xLeft - 6, arrowGeo.yPos, {
        color: CU.COLORS.navy,
        fontSize: compact ? 11 : 12.5,
        bold: true,
        align: 'right',
        baseline: 'middle',
        bg: CU.COLORS.labelBg,
        allowNudge: true,
        skipIfBlocked: true,
        labelTracker: tracker,
        bounds: labelBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });
    }

    // Minimal numeric-only closure state
    var lastLayout = null;
    var isDragging = false;

    function renderTransverse(ctx, cssW, cssH, s, tracker, Physics, CU) {
      var params = s.params;
      var derived = s.derived;
      var tSafe = s.t;
      var L = derived.domainLength;
      var d = derived.direction;
      var projectionMode = s.projectionMode;
      var compact = cssW < 460;
      var scale = CU.getVisualScale({ cssWidth: cssW, projectionMode: projectionMode, compact: compact });
      var COLORS = CU.COLORS;
      var STROKES = CU.STROKES;
      var labelBounds = { x: 0, y: 0, w: cssW, h: cssH, pad: compact ? 4 : 6 };

      var short = cssH < 220;
      var padLeft = compact ? 38 : projectionMode ? 56 : 48;
      var padRight = compact ? 18 : projectionMode ? 32 : 26;
      var padTop = short
        ? Math.max(24, Math.round(cssH * 0.16))
        : (compact ? (projectionMode ? 44 : 38) : projectionMode ? 54 : 44);
      var padBottom = short
        ? Math.max(16, Math.round(cssH * 0.12))
        : (compact ? 32 : projectionMode ? 42 : 36);

      var plotRect = {
        x: padLeft,
        y: padTop,
        w: Math.max(40, cssW - padLeft - padRight),
        h: Math.max(24, cssH - padTop - padBottom)
      };

      var xScale = CU.createLinearScale(0, L, plotRect.x, plotRect.x + plotRect.w);
      var yLimit = 7.2;
      var yScale = CU.createLinearScale(-yLimit, yLimit, plotRect.y + plotRect.h, plotRect.y);
      var zeroY = yScale(0);

      var wf = Physics.computeWavefrontX(params, tSafe);
      var actInterval = getCausalActiveInterval(params, wf);

      // 1. Undisturbed causal region tint
      if (params.waveMode === 'causal') {
        ctx.save();
        ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
        if (!wf.active) {
          ctx.fillRect(plotRect.x, plotRect.y, plotRect.w, plotRect.h);
        } else if (wf.inDomain) {
          var wfPxTint = xScale(wf.clampedXFront);
          if (d > 0) {
            ctx.fillRect(wfPxTint, plotRect.y, Math.max(0, plotRect.x + plotRect.w - wfPxTint), plotRect.h);
          } else {
            ctx.fillRect(plotRect.x, plotRect.y, Math.max(0, wfPxTint - plotRect.x), plotRect.h);
          }
        }
        ctx.restore();
      }

      // 2. Grid & Axes
      var xStep = CU.niceStep(L, compact ? 5 : 10);
      var xTicks = buildXTicks(L, xStep, CU);
      var yTicks = plotRect.h >= 240 && !projectionMode ? [-6, -4, -2, 2, 4, 6] : [-6, -3, 3, 6];

      CU.drawGrid(ctx, plotRect, xTicks, yTicks, { xScale: xScale, yScale: yScale });

      // 3. Vertical Guide Rails (showRails) & Tracked Particle P Vertical Track (Δx = 0)
      var minByLambda = Math.ceil((8 * L) / derived.wavelength) + 1;
      var baseMin = compact ? 21 : 33;
      var particleCount = Math.min(641, Math.max(baseMin, minByLambda));
      var pitchPx = plotRect.w / Math.max(1, particleCount - 1);
      var pPx = xScale(s.probeX);
      var yTopA = yScale(params.amplitude);
      var yBotA = yScale(-params.amplitude);

      if (s.showRails) {
        var railStep = Math.max(1, Math.ceil((compact ? 18 : 22) / Math.max(pitchPx, 0.1)));
        for (var ri = 0; ri < particleCount; ri += railStep) {
          var rxi = (ri / (particleCount - 1)) * L;
          var rpx = xScale(rxi);
          if (Math.abs(rpx - pPx) < 4) {
            continue;
          }
          CU.drawDashedGuide(ctx, rpx, yTopA, rpx, yBotA, {
            color: COLORS.grid,
            lineWidth: 0.9,
            dash: STROKES.dashRail,
            alpha: 0.72
          });
        }
      }

      // Tracked particle P dedicated vertical Δx = 0 track
      var trackTop = Math.max(plotRect.y + 4, yTopA - 5);
      var trackBot = Math.min(plotRect.y + plotRect.h - 4, yBotA + 5);
      if (s.showRails) {
        ctx.save();
        ctx.strokeStyle = COLORS.amber;
        ctx.globalAlpha = 0.85;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(pPx, trackTop);
        ctx.lineTo(pPx, trackBot);
        ctx.moveTo(pPx - 4, yTopA);
        ctx.lineTo(pPx + 4, yTopA);
        ctx.moveTo(pPx - 4, yBotA);
        ctx.lineTo(pPx + 4, yBotA);
        ctx.stroke();
        ctx.restore();
      } else {
        CU.drawDashedGuide(ctx, pPx, trackTop, pPx, trackBot, {
          color: COLORS.amber,
          lineWidth: 1.2,
          dash: [4, 3],
          alpha: 0.45
        });
      }

      // Draw axes with xLabel/yLabel drawn separately via skipIfBlocked: true
      var xExtPos = compact ? 10 : 14;
      var yExtPos = compact ? 10 : 12;
      CU.drawAxes(ctx, plotRect, {
        xScale: xScale,
        yScale: yScale,
        originX: plotRect.x,
        originY: zeroY,
        xExtendNeg: 4,
        xExtendPos: xExtPos,
        yExtendNeg: 6,
        yExtendPos: yExtPos,
        xTicks: xTicks,
        yTicks: yTicks,
        xLabel: null,
        yLabel: null,
        originLabel: '',
        labelTracker: tracker,
        bounds: labelBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      // 4. Smooth Wave Curve (>= 48 samples / λ_min) with soft gradient studio wash
      var curveLineWidth = STROKES.curve * Math.min(scale, 1.15);
      if (params.waveMode === 'steady') {
        var steadySamples = Math.min(4000, Math.max(360, Math.ceil((48 * L) / derived.wavelength) + 1));
        var steadyProfile = Physics.sampleWaveProfile(params, 0, L, tSafe, steadySamples);
        var steadyPts = [];
        for (var si = 0; si < steadyProfile.length; si += 1) {
          steadyPts.push([xScale(steadyProfile[si].x), yScale(steadyProfile[si].y)]);
        }
        CU.drawCurve(ctx, steadyPts, {
          color: COLORS.navy,
          lineWidth: curveLineWidth,
          fillColor: 'rgba(37, 99, 235, 0.085)',
          fillBaselineY: zeroY,
          clipRect: plotRect
        });
      } else {
        // Inactive rest guide on undisturbed segment
        if (!actInterval.active) {
          CU.drawDashedGuide(ctx, xScale(0), zeroY, xScale(L), zeroY, {
            color: COLORS.grid,
            lineWidth: 1.6,
            dash: [5, 4]
          });
        } else {
          if (actInterval.x0 > 1e-6) {
            CU.drawDashedGuide(ctx, xScale(0), zeroY, xScale(actInterval.x0), zeroY, {
              color: COLORS.grid,
              lineWidth: 1.6,
              dash: [5, 4]
            });
          }
          if (actInterval.x1 < L - 1e-6) {
            CU.drawDashedGuide(ctx, xScale(actInterval.x1), zeroY, xScale(L), zeroY, {
              color: COLORS.grid,
              lineWidth: 1.6,
              dash: [5, 4]
            });
          }

          var actSpan = actInterval.x1 - actInterval.x0;
          if (actSpan > 1e-6) {
            var actSamples = Math.min(4000, Math.max(80, Math.ceil((48 * actSpan) / derived.wavelength) + 1));
            var actProfile = Physics.sampleWaveProfile(params, actInterval.x0, actInterval.x1, tSafe, actSamples);
            var actPts = [];
            for (var ai = 0; ai < actProfile.length; ai += 1) {
              actPts.push([xScale(actProfile[ai].x), yScale(actProfile[ai].y)]);
            }
            // Pin exact C^0 wavefront join at y = 0
            if (wf.inDomain && actPts.length >= 2) {
              if (d > 0) {
                actPts[actPts.length - 1] = [xScale(wf.clampedXFront), zeroY];
              } else {
                actPts[0] = [xScale(wf.clampedXFront), zeroY];
              }
            }
            CU.drawCurve(ctx, actPts, {
              color: COLORS.navy,
              lineWidth: curveLineWidth,
              fillColor: 'rgba(37, 99, 235, 0.085)',
              fillBaselineY: zeroY,
              clipRect: plotRect
            });
          }
        }
      }

      // 5. Discrete Medium Particles (strictly fixed x_i(t) === x_{i,0})
      var baseR = compact ? 3.3 : projectionMode ? 4.7 : 4.1;
      var particleR = CU.clamp(Math.min(baseR, pitchPx * 0.34), 1.6, baseR);
      var strokeW = particleR >= 2.5 ? 1.1 : 0;
      var sourcePx = xScale(derived.sourceX);

      for (var pi = 0; pi < particleCount; pi += 1) {
        var xi = (pi / (particleCount - 1)) * L;
        var px = xScale(xi);
        if (Math.abs(px - pPx) < 4.5) {
          continue;
        }
        if (params.waveMode === 'causal' && Math.abs(px - sourcePx) < 4.5) {
          continue;
        }
        var pt = Physics.computeWaveParticle(params, xi, tSafe);
        CU.drawParticle(ctx, px, pt.active ? yScale(pt.y) : zeroY, {
          variant: pt.active ? 'medium' : 'inactive',
          radius: pt.active ? particleR : Math.max(1.5, particleR * 0.85),
          strokeWidth: pt.active ? strokeW : 1.1,
          label: null
        });
      }

      // 6. Causal Wave Source S & Wavefront Marker (Geometry First, Then Foreground Axis & Causal Labels)
      var hasTransWf = params.waveMode === 'causal' && wf.active && wf.inDomain && wf.traveledDistance > 1e-4 && wf.traveledDistance < L - 1e-4;
      var srcPy = zeroY;
      var wfPx = 0;

      if (params.waveMode === 'causal') {
        var srcPt = Physics.computeWaveParticle(params, derived.sourceX, tSafe);
        srcPy = srcPt.active ? yScale(srcPt.y) : zeroY;

        if (tSafe <= 0.05 * derived.period) {
          var s0Len = compact ? 18 : 22;
          var s0TipY = CU.clamp(srcPy - params.sourceInitialDir * s0Len, plotRect.y + 6, plotRect.y + plotRect.h - 6);
          CU.drawArrow(ctx, sourcePx, srcPy, sourcePx, s0TipY, {
            color: COLORS.crimson,
            lineWidth: 2.0,
            label: null,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          });
        }

        CU.drawParticle(ctx, sourcePx, srcPy, {
          variant: 'source',
          radius: compact ? 5.2 : 6.0,
          label: null,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });

        if (hasTransWf) {
          wfPx = xScale(wf.clampedXFront);
          CU.drawDashedGuide(ctx, wfPx, plotRect.y + 4, wfPx, plotRect.y + plotRect.h - 4, {
            color: COLORS.crimson,
            lineWidth: 1.4,
            dash: [5, 3],
            alpha: 0.8
          });
          var wfTipY = CU.clamp(zeroY - params.sourceInitialDir * 18, plotRect.y + 8, plotRect.y + plotRect.h - 8);
          CU.drawArrow(ctx, wfPx, zeroY, wfPx, wfTipY, {
            color: COLORS.crimson,
            lineWidth: 1.9,
            headLength: 6.5,
            headWidth: 4.5,
            label: null,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          });
          CU.drawParticle(ctx, wfPx, zeroY, {
            radius: compact ? 3.8 : 4.4,
            fill: COLORS.white,
            stroke: COLORS.crimson,
            strokeWidth: 2.0,
            halo: false,
            label: null
          });
        }
      }

      // 1.8 Optional Phase-Lag & Wavelength Dimension Brackets Geometry (showPhaseRuler; labels deferred to Phase 2)
      var lamGeo = null;
      var phaseGeo = null;
      if (s.showPhaseRuler) {
        var lambdaPx = (derived.wavelength / L) * plotRect.w;
        var crestPair = findActiveCrestPair(params, derived, tSafe, actInterval, Physics);
        if (crestPair && lambdaPx >= 32) {
          var lamX1 = xScale(crestPair.x1);
          var lamX2 = xScale(crestPair.x2);
          var lamY = Math.max(plotRect.y + 12, yTopA - 12);
          CU.drawDimensionBracket(ctx, lamX1, lamY, lamX2, lamY, null, {
            color: COLORS.navy,
            lineWidth: 1.15,
            tickSize: 4,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          });
          lamGeo = { x1: lamX1, x2: lamX2, y: lamY };
        }

        // Source-to-P Phase-Lag Bracket (Δx, Δφ)
        var phaseRel = Physics.computePhaseRelation(derived.sourceX, s.probeX, derived.wavelength);
        var spanPx = Math.abs(pPx - sourcePx);
        if (spanPx >= 32) {
          var brkY = plotRect.y + plotRect.h - 10;
          var bx1 = Math.min(sourcePx, pPx);
          var bx2 = Math.max(sourcePx, pPx);
          CU.drawDimensionBracket(ctx, bx1, brkY, bx2, brkY, null, {
            color: COLORS.teal,
            lineWidth: 1.15,
            tickSize: 4,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          });
          phaseGeo = { bx1: bx1, bx2: bx2, brkY: brkY, phaseRel: phaseRel };
        }
      }

      // 1.9 Velocity Vector v_P Arrow Geometry (label deferred to Phase 2)
      var probe = Physics.computeWaveParticle(params, s.probeX, tSafe);
      var pPy = probe.active ? yScale(probe.y) : zeroY;
      var hasVArrow = probe.active && probe.motionDirection !== 'rest' && Math.abs(probe.vy) > 1e-6;
      var tipY = pPy;

      if (hasVArrow) {
        var maxVArrowPx = CU.clamp(plotRect.h * 0.22, 22, 48);
        tipY = CU.clamp(
          pPy - (probe.vy / Math.max(derived.vMax, 1e-9)) * maxVArrowPx,
          plotRect.y + 6,
          plotRect.y + plotRect.h - 6
        );
        CU.drawArrow(ctx, pPx, pPy, pPx, tipY, {
          color: COLORS.velocity,
          lineWidth: 2.2,
          label: null,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
      }

      // 1.10 Amber Tracked Particle P Geometry (label deferred to Phase 2)
      CU.drawParticle(ctx, pPx, pPy, {
        variant: 'P',
        label: null,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      // 1.11 Header Propagation Arrow v_波 Geometry (label deferred to Phase 2)
      var propArrowGeo = drawPropArrowGeometry(ctx, plotRect, Math.max(12, Math.round(padTop * 0.38)), d, compact, projectionMode, scale, CU);

      // ==================== PHASE 2: ALL FOREGROUND LABELS (PRIORITY ORDER) ====================

      // 2.1 Top Header Badge
      var headerText;
      if (cssW >= 600) {
        headerText = params.waveMode === 'causal'
          ? '横波 · 波源起振（' + (params.sourceInitialDir > 0 ? '向上' : '向下') + '起振）'
          : '横波 · 稳态行波（质点只上下振动）';
      } else {
        headerText = params.waveMode === 'causal' ? '横波 · 波源起振' : '横波 · 稳态行波';
      }
      CU.drawMathLabel(ctx, headerText, plotRect.x, short ? 4 : 5, {
        color: COLORS.navy,
        fontSize: compact ? 11 : 12.5,
        bold: true,
        align: 'left',
        baseline: 'top',
        bg: COLORS.labelBg,
        borderColor: COLORS.grid,
        padX: 5,
        padY: 2,
        allowNudge: true,
        skipIfBlocked: true,
        labelTracker: tracker,
        bounds: labelBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      // 2.2 Propagation Velocity Label {vec:v}_波 & Deferred Origin 'O'
      drawPropArrowLabel(ctx, propArrowGeo, compact, projectionMode, scale, tracker, labelBounds, CU);

      CU.drawMathLabel(ctx, 'O', plotRect.x - 6, zeroY + 13, {
        color: COLORS.muted,
        fontSize: CU.FONTS.tickSize,
        align: 'right',
        baseline: 'alphabetic',
        bg: COLORS.labelBg,
        allowNudge: false,
        skipIfBlocked: true,
        labelTracker: tracker,
        bounds: labelBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      // 2.3 y / cm Axis Label
      CU.drawMathLabel(ctx, { sym: 'y', unit: 'cm' }, plotRect.x + 8, plotRect.y - yExtPos + 2, {
        color: COLORS.ink,
        fontSize: compact ? 11 : 12.5,
        bg: COLORS.labelBg,
        candidates: [
          { x: plotRect.x + 8, y: plotRect.y - yExtPos + 2, align: 'left', baseline: 'top' },
          { x: plotRect.x + 8, y: plotRect.y + 4, align: 'left', baseline: 'top' }
        ],
        allowNudge: true,
        skipIfBlocked: true,
        labelTracker: tracker,
        bounds: labelBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      // 2.4 x / m Axis Label (sidesteps right-edge P & v_P arrow cleanly, clearing xTick at zeroY + 14)
      var xEndPx = plotRect.x + plotRect.w + xExtPos;
      var preferXBelow = false;
      if (pPx >= plotRect.x + plotRect.w - 36) {
        var pOccTop = Math.min(pPy - 8, hasVArrow ? tipY - 4 : pPy - 8);
        var pOccBot = Math.max(pPy + 8, hasVArrow ? tipY + 4 : pPy + 8);
        var aboveOverlap = Math.max(0, Math.min(pOccBot, zeroY - 6) - Math.max(pOccTop, zeroY - 24));
        var belowOverlap = Math.max(0, Math.min(pOccBot, zeroY + 35) - Math.max(pOccTop, zeroY + 19));
        if (aboveOverlap > belowOverlap) {
          preferXBelow = true;
        }
      }
      var xLabelCands = preferXBelow
        ? [
            { x: xEndPx, y: zeroY + 19, align: 'right', baseline: 'top' },
            { x: xEndPx, y: zeroY - 6, align: 'right', baseline: 'bottom' }
          ]
        : [
            { x: xEndPx, y: zeroY - 6, align: 'right', baseline: 'bottom' },
            { x: xEndPx, y: zeroY + 19, align: 'right', baseline: 'top' }
          ];
      CU.drawMathLabel(ctx, { sym: 'x', unit: 'm' }, xLabelCands[0].x, xLabelCands[0].y, {
        color: COLORS.ink,
        fontSize: compact ? 11 : 12.5,
        bg: COLORS.labelBg,
        candidates: xLabelCands,
        allowNudge: true,
        skipIfBlocked: true,
        labelTracker: tracker,
        bounds: labelBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      // 2.5 Tracked Particle P Label (inward near right wall, opposite vertical side from v_P arrow)
      var pNearRight = pPx > plotRect.x + plotRect.w - 38;
      var pSideX1 = pNearRight ? pPx - 10 : pPx + 10;
      var pAlign1 = pNearRight ? 'right' : 'left';
      var pSideX2 = pNearRight ? pPx + 10 : pPx - 10;
      var pAlign2 = pNearRight ? 'left' : 'right';
      var preferPBelow = hasVArrow && probe.vy > 0;
      var pY1 = preferPBelow ? pPy + 10 : pPy - 10;
      var pBase1 = preferPBelow ? 'top' : 'bottom';
      var pY2 = preferPBelow ? pPy - 10 : pPy + 10;
      var pBase2 = preferPBelow ? 'bottom' : 'top';
      CU.drawMathLabel(ctx, 'P', pSideX1, pY1, {
        color: COLORS.amberDark,
        fontSize: compact ? 12 : 13,
        bold: true,
        bg: COLORS.labelBg,
        candidates: [
          { x: pSideX1, y: pY1, align: pAlign1, baseline: pBase1 },
          { x: pSideX1, y: pY2, align: pAlign1, baseline: pBase2 },
          { x: pSideX2, y: pY1, align: pAlign2, baseline: pBase1 },
          { x: pSideX2, y: pY2, align: pAlign2, baseline: pBase2 }
        ],
        allowNudge: true,
        skipIfBlocked: true,
        labelTracker: tracker,
        bounds: labelBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      // 2.6 Particle Velocity Label {vec:v}_P (strictly inward near right wall so it never clamps onto arrow)
      if (hasVArrow) {
        var vpCands = pNearRight
          ? [
              { x: pPx - 9, y: tipY, align: 'right', baseline: 'middle' },
              { x: pPx - 9, y: (pPy + tipY) / 2, align: 'right', baseline: 'middle' },
              { x: pPx - 9, y: tipY + (probe.vy > 0 ? -12 : 12), align: 'right', baseline: probe.vy > 0 ? 'bottom' : 'top' }
            ]
          : [
              { x: pPx + 9, y: tipY, align: 'left', baseline: 'middle' },
              { x: pPx - 9, y: tipY, align: 'right', baseline: 'middle' },
              { x: pPx + 9, y: (pPy + tipY) / 2, align: 'left', baseline: 'middle' }
            ];
        CU.drawMathLabel(ctx, '{vec:v}_P', vpCands[0].x, vpCands[0].y, {
          color: COLORS.velocity,
          fontSize: compact ? 11 : 12.5,
          bold: true,
          bg: COLORS.labelBg,
          candidates: vpCands,
          allowNudge: true,
          skipIfBlocked: true,
          labelTracker: tracker,
          bounds: labelBounds,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
      }

      // 2.7 Causal Source S Label (clears λ bracket cleanly for both d = +1 and d = -1)
      if (params.waveMode === 'causal') {
        var sXIn = sourcePx + (d > 0 ? 10 : -10);
        var sAlign = d > 0 ? 'left' : 'right';
        var sNearLam = Boolean(
          lamGeo &&
          ((d > 0 && lamGeo.x1 <= sourcePx + 34) || (d < 0 && lamGeo.x2 >= sourcePx - 34)) &&
          srcPy <= lamGeo.y + 34
        );
        var sCands = sNearLam
          ? [
              { x: sXIn, y: Math.max(srcPy + 12, lamGeo.y + 10), align: sAlign, baseline: 'top' },
              { x: sXIn, y: Math.min(srcPy - 10, lamGeo.y - 6), align: sAlign, baseline: 'bottom' },
              { x: sourcePx + (d > 0 ? 10 : -38), y: Math.max(srcPy + 12, lamGeo.y + 10), align: sAlign, baseline: 'top' }
            ]
          : [
              { x: sXIn, y: srcPy - 10, align: sAlign, baseline: 'bottom' },
              { x: sXIn, y: srcPy + 10, align: sAlign, baseline: 'top' }
            ];
        CU.drawMathLabel(ctx, 'S', sCands[0].x, sCands[0].y, {
          color: COLORS.crimson,
          fontSize: compact ? 11.5 : 13,
          bold: true,
          bg: COLORS.labelBg,
          candidates: sCands,
          allowNudge: true,
          skipIfBlocked: true,
          labelTracker: tracker,
          bounds: labelBounds,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
      }

      // 2.8 Causal Wavefront Label 波前
      if (hasTransWf) {
        var wfCandsTrans;
        if (wfPx < plotRect.x + 18) {
          wfCandsTrans = [
            { x: plotRect.x + 4, y: plotRect.y + 6, align: 'left', baseline: 'top' },
            { x: wfPx + 8, y: plotRect.y + 6, align: 'left', baseline: 'top' }
          ];
        } else if (wfPx > plotRect.x + plotRect.w - 18) {
          wfCandsTrans = [
            { x: plotRect.x + plotRect.w - 4, y: plotRect.y + 6, align: 'right', baseline: 'top' },
            { x: wfPx - 8, y: plotRect.y + 6, align: 'right', baseline: 'top' }
          ];
        } else {
          wfCandsTrans = [
            { x: wfPx, y: plotRect.y + 6, align: 'center', baseline: 'top' },
            { x: wfPx + (d > 0 ? 8 : -8), y: plotRect.y + 6, align: d > 0 ? 'left' : 'right', baseline: 'top' }
          ];
        }
        CU.drawMathLabel(ctx, '波前', wfCandsTrans[0].x, wfCandsTrans[0].y, {
          color: COLORS.crimson,
          fontSize: compact ? 10.5 : 11.5,
          bold: true,
          bg: COLORS.labelBg,
          candidates: wfCandsTrans,
          allowNudge: true,
          skipIfBlocked: true,
          labelTracker: tracker,
          bounds: labelBounds,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
      }

      // 2.9 Wavelength Bracket Label λ
      if (lamGeo) {
        var lamSpec = compact
          ? 'λ'
          : [{ sym: 'λ' }, { text: ' = ' + derived.wavelength.toFixed(2) + ' m', italic: false }];
        CU.drawMathLabel(ctx, lamSpec, (lamGeo.x1 + lamGeo.x2) / 2, lamGeo.y - 4, {
          color: COLORS.navy,
          fontSize: compact ? 11 : 12,
          bold: true,
          bg: COLORS.labelBg,
          candidates: [
            { x: (lamGeo.x1 + lamGeo.x2) / 2, y: lamGeo.y - 4, align: 'center', baseline: 'bottom' },
            { x: (lamGeo.x1 + lamGeo.x2) / 2, y: lamGeo.y + 5, align: 'center', baseline: 'top' }
          ],
          allowNudge: true,
          skipIfBlocked: true,
          labelTracker: tracker,
          bounds: labelBounds,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
      }

      // 2.10 Source-to-P Phase-Lag Label Δx / Δφ
      if (phaseGeo) {
        var phaseSpec = compact
          ? 'Δφ = ' + (2 * phaseGeo.phaseRel.ratioLambda).toFixed(1) + 'π'
          : 'Δx = ' + phaseGeo.phaseRel.deltaX.toFixed(1) + ' {rm:m}, Δφ = ' + (2 * phaseGeo.phaseRel.ratioLambda).toFixed(2) + 'π';
        CU.drawMathLabel(ctx, phaseSpec, (phaseGeo.bx1 + phaseGeo.bx2) / 2, phaseGeo.brkY - 5, {
          color: COLORS.teal,
          fontSize: compact ? 10.5 : 11.5,
          bold: true,
          bg: COLORS.labelBg,
          candidates: [
            { x: (phaseGeo.bx1 + phaseGeo.bx2) / 2, y: phaseGeo.brkY - 5, align: 'center', baseline: 'bottom' },
            { x: (phaseGeo.bx1 + phaseGeo.bx2) / 2, y: phaseGeo.brkY + 5, align: 'center', baseline: 'top' }
          ],
          allowNudge: true,
          skipIfBlocked: true,
          labelTracker: tracker,
          bounds: labelBounds,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
      }

      // 2.11 Vertical Rail Invariant Label Δx = 0
      if (s.showRails) {
        CU.drawMathLabel(ctx, 'Δx = 0', pPx, Math.min(plotRect.y + plotRect.h - 4, yBotA + 14), {
          color: COLORS.amberDark,
          fontSize: compact ? 10 : 11,
          bold: true,
          bg: COLORS.labelBg,
          candidates: [
            { x: pPx, y: Math.min(plotRect.y + plotRect.h - 4, yBotA + 12), align: 'center', baseline: 'top' },
            { x: pPx + 8, y: yBotA + 4, align: 'left', baseline: 'top' },
            { x: pPx - 8, y: yBotA + 4, align: 'right', baseline: 'top' }
          ],
          allowNudge: true,
          skipIfBlocked: true,
          labelTracker: tracker,
          bounds: labelBounds,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
      }

      var hitRect = {
        x: plotRect.x - 10,
        y: plotRect.y - 10,
        w: plotRect.w + 20,
        h: plotRect.h + 20
      };
      return {
        mode: 'transverse',
        xScale: xScale,
        xMinPx: plotRect.x,
        xMaxPx: plotRect.x + plotRect.w,
        domainLength: L,
        hitRect: hitRect,
        pPx: pPx,
        pPy: pPy,
        hitTargets: {
          mode: 'transverse',
          plotRect: plotRect,
          P: { x: pPx, y: pPy, radius: compact ? 6 : 7 }
        }
      };
    }

    function renderLongitudinal(ctx, cssW, cssH, s, tracker, Physics, CU) {
      var params = s.params;
      var derived = s.derived;
      var tSafe = s.t;
      var L = derived.domainLength;
      var d = derived.direction;
      var projectionMode = s.projectionMode;
      var compact = cssW < 460;
      var scale = CU.getVisualScale({ cssWidth: cssW, projectionMode: projectionMode, compact: compact });
      var COLORS = CU.COLORS;
      var STROKES = CU.STROKES;
      var labelBounds = { x: 0, y: 0, w: cssW, h: cssH, pad: compact ? 4 : 6 };

      var short = cssH < 220;
      var padLeft = compact ? 42 : projectionMode ? 60 : 52;
      var padRight = compact ? 18 : projectionMode ? 32 : 26;
      var headerH = short
        ? Math.max(20, Math.round(cssH * (projectionMode ? 0.145 : 0.13)))
        : (compact ? (projectionMode ? 32 : 28) : projectionMode ? 40 : 34);
      var footerH = short
        ? Math.max(14, Math.round(cssH * 0.095))
        : (compact ? 26 : projectionMode ? 36 : 30);
      var gapBetween = short
        ? Math.max(12, Math.round(cssH * 0.095))
        : (compact ? (projectionMode ? 24 : 20) : projectionMode ? 32 : 26);
      var usableH = Math.max(24, cssH - headerH - footerH - gapBetween);

      var upperH = Math.round(usableH * (short ? 0.39 : 0.40));
      var upperRect = {
        x: padLeft,
        y: headerH,
        w: Math.max(40, cssW - padLeft - padRight),
        h: Math.max(12, upperH)
      };
      var bandMidY = upperRect.y + upperRect.h * 0.56;

      var lowerY = upperRect.y + upperRect.h + gapBetween;
      var lowerRect = {
        x: padLeft,
        y: lowerY,
        w: upperRect.w,
        h: Math.max(12, cssH - lowerY - footerH)
      };

      // Strictly shared horizontal xScale across upper band and lower Δx-x graph
      var xScale = CU.createLinearScale(0, L, upperRect.x, upperRect.x + upperRect.w);

      var maxVisAL = Math.min(
        Physics.BOUNDS.wave.amplitude[1] * Physics.CONSTANTS.LONGITUDINAL_VISUAL_SCALE_M_PER_CM,
        Physics.CONSTANTS.LONGITUDINAL_MAX_KA / derived.k
      );
      var dxAxisLimit = Math.max(maxVisAL * 1.28, 1e-4);
      var yScale = CU.createLinearScale(-dxAxisLimit, dxAxisLimit, lowerRect.y + lowerRect.h, lowerRect.y);
      var lowerZeroY = yScale(0);

      var wf = Physics.computeWavefrontX(params, tSafe);
      var actInterval = getCausalActiveInterval(params, wf);
      var loci = Physics.computeLongitudinalLoci(params, tSafe);

      // 1. Shared vertical 密部 & 疏部 translucent bands & center lines (badges deferred to foreground!)
      var halfBandM = Math.min(derived.wavelength * 0.14, L * 0.08);
      var minBadgePitchPx = compact ? 60 : 78;
      var pendingCompBadges = [];
      var pendingRareBadges = [];

      if (actInterval.active) {
        for (var ci = 0; ci < loci.compressions.length; ci += 1) {
          var xc = loci.compressions[ci];
          var c0 = Math.max(actInterval.x0, xc - halfBandM);
          var c1 = Math.min(actInterval.x1, xc + halfBandM);
          if (c1 <= c0 + 1e-6) {
            continue;
          }
          var cx0 = xScale(c0);
          var cx1 = xScale(c1);
          var bwC = cx1 - cx0;
          ctx.save();
          ctx.fillStyle = 'rgba(225, 29, 72, 0.085)';
          ctx.fillRect(cx0, upperRect.y, bwC, upperRect.h);
          ctx.fillRect(cx0, lowerRect.y, bwC, lowerRect.h);
          ctx.restore();

          var cCenterPx = xScale(xc);
          if (xc >= actInterval.x0 - 1e-9 && xc <= actInterval.x1 + 1e-9) {
            CU.drawDashedGuide(ctx, cCenterPx, upperRect.y + 2, cCenterPx, lowerRect.y + lowerRect.h - 2, {
              color: COLORS.crimson,
              lineWidth: 1.0,
              dash: [4, 3],
              alpha: 0.42
            });
            if (bwC >= 10) {
              pendingCompBadges.push({ cxPx: cCenterPx, bw: bwC });
            }
          }
        }

        for (var ri = 0; ri < loci.rarefactions.length; ri += 1) {
          var xr = loci.rarefactions[ri];
          var r0 = Math.max(actInterval.x0, xr - halfBandM);
          var r1 = Math.min(actInterval.x1, xr + halfBandM);
          if (r1 <= r0 + 1e-6) {
            continue;
          }
          var rx0 = xScale(r0);
          var rx1 = xScale(r1);
          var bwR = rx1 - rx0;
          ctx.save();
          ctx.fillStyle = 'rgba(13, 148, 136, 0.09)';
          ctx.fillRect(rx0, upperRect.y, bwR, upperRect.h);
          ctx.fillRect(rx0, lowerRect.y, bwR, lowerRect.h);
          ctx.restore();

          var rCenterPx = xScale(xr);
          if (xr >= actInterval.x0 - 1e-9 && xr <= actInterval.x1 + 1e-9) {
            CU.drawDashedGuide(ctx, rCenterPx, upperRect.y + 2, rCenterPx, lowerRect.y + lowerRect.h - 2, {
              color: COLORS.teal,
              lineWidth: 1.0,
              dash: [4, 3],
              alpha: 0.42
            });
            if (bwR >= 10) {
              pendingRareBadges.push({ cxPx: rCenterPx, bw: bwR });
            }
          }
        }
      }

      // Undisturbed causal tint across both bands
      if (params.waveMode === 'causal') {
        ctx.save();
        ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
        if (!wf.active) {
          ctx.fillRect(upperRect.x, upperRect.y, upperRect.w, upperRect.h);
          ctx.fillRect(lowerRect.x, lowerRect.y, lowerRect.w, lowerRect.h);
        } else if (wf.inDomain) {
          var wfTintPx = xScale(wf.clampedXFront);
          if (d > 0) {
            var wTintR = Math.max(0, upperRect.x + upperRect.w - wfTintPx);
            ctx.fillRect(wfTintPx, upperRect.y, wTintR, upperRect.h);
            ctx.fillRect(wfTintPx, lowerRect.y, wTintR, lowerRect.h);
          } else {
            var wTintL = Math.max(0, wfTintPx - upperRect.x);
            ctx.fillRect(upperRect.x, upperRect.y, wTintL, upperRect.h);
            ctx.fillRect(lowerRect.x, lowerRect.y, wTintL, lowerRect.h);
          }
        }
        ctx.restore();
      }

      // 2. Upper Coupled Particle / Spring Band (strictly clipped inside upperRect!)
      ctx.save();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.10)';
      ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(upperRect.x) + 0.5, Math.round(upperRect.y) + 0.5, Math.round(upperRect.w), Math.round(upperRect.h));
      ctx.restore();

      var longCount = Math.min(641, Math.max(compact ? 25 : 41, Math.ceil((8 * L) / derived.wavelength) + 1));
      var longPts = Physics.sampleLongitudinalProfile(params, 0, L, tSafe, longCount);
      var longPitchPx = upperRect.w / Math.max(1, longCount - 1);

      ctx.save();
      ctx.beginPath();
      ctx.rect(upperRect.x + 1, upperRect.y + 1, Math.max(2, upperRect.w - 2), Math.max(2, upperRect.h - 2));
      ctx.clip();

      // Subtle center line & strided equilibrium ticks
      ctx.strokeStyle = COLORS.gridMinor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(upperRect.x, bandMidY);
      ctx.lineTo(upperRect.x + upperRect.w, bandMidY);
      ctx.stroke();

      var eqTickStride = Math.max(1, Math.ceil(18 / Math.max(longPitchPx, 0.1)));
      ctx.strokeStyle = COLORS.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (var ti = 0; ti < longPts.length; ti += eqTickStride) {
        var txEq = xScale(longPts[ti].xEq);
        ctx.moveTo(txEq, upperRect.y + upperRect.h - 6);
        ctx.lineTo(txEq, upperRect.y + upperRect.h - 1);
      }
      ctx.stroke();

      // Mini-springs between adjacent beads when pitchPx >= 10, else clean backbone
      if (longPitchPx >= 10) {
        for (var sp = 0; sp < longPts.length - 1; sp += 1) {
          var sx1 = xScale(longPts[sp].xPos);
          var sx2 = xScale(longPts[sp + 1].xPos);
          CU.drawSpring(ctx, sx1, bandMidY, sx2, bandMidY, 3, 4.2, {
            color: COLORS.ghost,
            lineWidth: 1.0,
            lead: 2,
            minLead: 1
          });
        }
      } else {
        ctx.strokeStyle = COLORS.ghost;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(upperRect.x, bandMidY);
        ctx.lineTo(upperRect.x + upperRect.w, bandMidY);
        ctx.stroke();
      }

      // Draw longitudinal medium beads color-coded by strain region
      var beadR = CU.clamp(Math.min(compact ? 3.2 : 4.0, longPitchPx * 0.30), 1.4, 4.3);
      for (var bi = 0; bi < longPts.length; bi += 1) {
        var lp = longPts[bi];
        var bx = xScale(lp.xPos);
        var beadColor = !lp.active
          ? COLORS.white
          : lp.region === 'compression'
            ? COLORS.crimson
            : lp.region === 'rarefaction'
              ? COLORS.teal
              : COLORS.navy;
        CU.drawParticle(ctx, bx, bandMidY, {
          radius: beadR,
          fill: beadColor,
          stroke: lp.active ? COLORS.white : COLORS.grid,
          strokeWidth: lp.active ? (beadR >= 2.4 ? 0.9 : 0) : 1.1,
          halo: false,
          label: null
        });
      }
      ctx.restore();

      // 3. Lower Synchronized Δx-x Graph (Grid, Axes, Curve, Zero-Crossing Rings)
      var xStep = CU.niceStep(L, compact ? 5 : 10);
      var xTicks = buildXTicks(L, xStep, CU);
      var ampLYPx = Math.abs(yScale(loci.amplitudeL) - lowerZeroY);
      var yTicks = ampLYPx >= 13
        ? [
            { value: loci.amplitudeL, label: '+A_L' },
            { value: -loci.amplitudeL, label: '-A_L' }
          ]
        : [];

      CU.drawGrid(ctx, lowerRect, xTicks, yTicks, { xScale: xScale, yScale: yScale });

      var xExtPos = compact ? 10 : 14;
      var yExtPos = short ? 6 : (compact ? 8 : 10);
      var lowerAxisFontSize = short ? 8.5 : compact ? 10 : 11;
      var yTicksForAxes = [];
      for (var yta = 0; yta < yTicks.length; yta += 1) {
        yTicksForAxes.push({ value: yTicks[yta].value, label: '' });
      }
      CU.drawAxes(ctx, lowerRect, {
        xScale: xScale,
        yScale: yScale,
        originX: lowerRect.x,
        originY: lowerZeroY,
        xExtendNeg: 4,
        xExtendPos: xExtPos,
        yExtendNeg: short ? 2 : 4,
        yExtendPos: yExtPos,
        xTicks: xTicks,
        yTicks: yTicksForAxes,
        xLabel: null,
        yLabel: null,
        originLabel: '',
        fontSize: lowerAxisFontSize,
        labelTracker: tracker,
        bounds: labelBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      // Active Δx-x curve (>= 48 samples / λ) drawn BEFORE foreground axis labels
      var curveLW = STROKES.curve * Math.min(scale, 1.15);
      if (params.waveMode === 'steady') {
        var dxSamples = Math.min(4000, Math.max(320, Math.ceil((48 * L) / derived.wavelength) + 1));
        var dxProfile = Physics.sampleLongitudinalProfile(params, 0, L, tSafe, dxSamples);
        var dxPts = [];
        for (var di = 0; di < dxProfile.length; di += 1) {
          dxPts.push([xScale(dxProfile[di].xEq), yScale(dxProfile[di].dx)]);
        }
        CU.drawCurve(ctx, dxPts, {
          color: COLORS.navy,
          lineWidth: curveLW,
          fillColor: 'rgba(37, 99, 235, 0.075)',
          fillBaselineY: lowerZeroY,
          clipRect: lowerRect
        });
      } else {
        if (!actInterval.active) {
          CU.drawDashedGuide(ctx, xScale(0), lowerZeroY, xScale(L), lowerZeroY, {
            color: COLORS.grid,
            lineWidth: 1.5,
            dash: [5, 4]
          });
        } else {
          if (actInterval.x0 > 1e-6) {
            CU.drawDashedGuide(ctx, xScale(0), lowerZeroY, xScale(actInterval.x0), lowerZeroY, {
              color: COLORS.grid,
              lineWidth: 1.5,
              dash: [5, 4]
            });
          }
          if (actInterval.x1 < L - 1e-6) {
            CU.drawDashedGuide(ctx, xScale(actInterval.x1), lowerZeroY, xScale(L), lowerZeroY, {
              color: COLORS.grid,
              lineWidth: 1.5,
              dash: [5, 4]
            });
          }
          var actSpanL = actInterval.x1 - actInterval.x0;
          if (actSpanL > 1e-6) {
            var actSamplesL = Math.min(4000, Math.max(80, Math.ceil((48 * actSpanL) / derived.wavelength) + 1));
            var actProfL = Physics.sampleLongitudinalProfile(params, actInterval.x0, actInterval.x1, tSafe, actSamplesL);
            var actPtsL = [];
            for (var al = 0; al < actProfL.length; al += 1) {
              actPtsL.push([xScale(actProfL[al].xEq), yScale(actProfL[al].dx)]);
            }
            if (wf.inDomain && actPtsL.length >= 2) {
              if (d > 0) {
                actPtsL[actPtsL.length - 1] = [xScale(wf.clampedXFront), lowerZeroY];
              } else {
                actPtsL[0] = [xScale(wf.clampedXFront), lowerZeroY];
              }
            }
            CU.drawCurve(ctx, actPtsL, {
              color: COLORS.navy,
              lineWidth: curveLW,
              fillColor: 'rgba(37, 99, 235, 0.075)',
              fillBaselineY: lowerZeroY,
              clipRect: lowerRect
            });
          }
        }
      }

      // Zero-crossing rings on lowerZeroY at compression & rarefaction centers
      var lambdaPxL = (derived.wavelength / L) * lowerRect.w;
      if (actInterval.active && lambdaPxL >= 24) {
        for (var zc = 0; zc < loci.compressions.length; zc += 1) {
          var zcx = loci.compressions[zc];
          if (zcx >= actInterval.x0 - 1e-9 && zcx <= actInterval.x1 + 1e-9) {
            CU.drawParticle(ctx, xScale(zcx), lowerZeroY, {
              radius: 3.4,
              fill: COLORS.white,
              stroke: COLORS.crimson,
              strokeWidth: 1.8,
              halo: false,
              label: null
            });
          }
        }
        for (var zr = 0; zr < loci.rarefactions.length; zr += 1) {
          var zrx = loci.rarefactions[zr];
          if (zrx >= actInterval.x0 - 1e-9 && zrx <= actInterval.x1 + 1e-9) {
            CU.drawParticle(ctx, xScale(zrx), lowerZeroY, {
              radius: 3.4,
              fill: COLORS.white,
              stroke: COLORS.teal,
              strokeWidth: 1.8,
              halo: false,
              label: null
            });
          }
        }
      }

      // 4. Wavefront Vertical Line & Tracked Particle P + Causal Source S (Strictly Clipped Inside upperRect)
      var hasLongWf = params.waveMode === 'causal' && wf.active && wf.inDomain && wf.traveledDistance > 1e-4 && wf.traveledDistance < L - 1e-4;
      var wfPxL = hasLongWf ? xScale(wf.clampedXFront) : null;

      if (hasLongWf) {
        CU.drawDashedGuide(ctx, wfPxL, upperRect.y + 2, wfPxL, lowerRect.y + lowerRect.h - 2, {
          color: COLORS.crimson,
          lineWidth: 1.4,
          dash: [5, 3],
          alpha: 0.8
        });
      }

      var probeLong = Physics.computeLongitudinalParticle(params, s.probeX, tSafe);
      var eqPx = xScale(s.probeX);
      // Clamp strictly to [upperRect.x, upperRect.x + upperRect.w] so posPx NEVER crosses to the wrong side of eqPx at domain edges!
      var posPx = CU.clamp(xScale(probeLong.xPos), upperRect.x, upperRect.x + upperRect.w);
      var lowerPY = yScale(probeLong.dx);

      // Vertical alignment dashed line from upper equilibrium position down to lower Δx-x dot
      CU.drawDashedGuide(ctx, eqPx, Math.max(upperRect.y + 6, bandMidY - 14), eqPx, lowerPY, {
        color: COLORS.amberDark,
        lineWidth: 1.4,
        dash: [4, 3],
        alpha: 0.85
      });

      // Clip ALL upper-band S, P (with halo), equilibrium triangle, Δx & v_P arrows strictly inside upperRect!
      ctx.save();
      ctx.beginPath();
      ctx.rect(upperRect.x + 1, upperRect.y + 1, Math.max(2, upperRect.w - 2), Math.max(2, upperRect.h - 2));
      ctx.clip();

      // Upward amber equilibrium triangle at bottom of upperRect
      ctx.fillStyle = COLORS.amberDark;
      ctx.beginPath();
      ctx.moveTo(eqPx, upperRect.y + upperRect.h - 7);
      ctx.lineTo(eqPx - 4, upperRect.y + upperRect.h - 1);
      ctx.lineTo(eqPx + 4, upperRect.y + upperRect.h - 1);
      ctx.closePath();
      ctx.fill();

      // Horizontal displacement Δx arrow from equilibrium to current xPos
      if (Math.abs(posPx - eqPx) >= 6) {
        var dxArrY = Math.min(upperRect.y + upperRect.h - 9, bandMidY + 13);
        CU.drawArrow(ctx, eqPx, dxArrY, posPx, dxArrY, {
          color: COLORS.amberDark,
          lineWidth: 1.6,
          headLength: 5.5,
          headWidth: 3.8,
          label: null
        });
      }

      // Horizontal velocity arrow v_P above P (strictly preserves sign; omitted if clipped below 5px)
      var vMaxLong = Math.max(loci.amplitudeL * derived.omega, 1e-9);
      if (probeLong.active && Math.abs(probeLong.vx) > 1e-6) {
        var maxVxPx = CU.clamp(upperRect.w * 0.08, 16, 36);
        var vxEndPx = CU.clamp(posPx + (probeLong.vx / vMaxLong) * maxVxPx, upperRect.x, upperRect.x + upperRect.w);
        if (Math.abs(vxEndPx - posPx) >= 5) {
          var vxArrY = Math.max(upperRect.y + 14, bandMidY - 15);
          CU.drawArrow(ctx, posPx, vxArrY, vxEndPx, vxArrY, {
            color: COLORS.velocity,
            lineWidth: 2.0,
            headLength: 6.5,
            headWidth: 4.4,
            label: null
          });
        }
      }

      // Causal Source S marker strictly clipped inside upperRect
      if (params.waveMode === 'causal') {
        var srcLong = Physics.computeLongitudinalParticle(params, derived.sourceX, tSafe);
        var srcLPx = CU.clamp(xScale(srcLong.xPos), upperRect.x, upperRect.x + upperRect.w);
        CU.drawParticle(ctx, srcLPx, bandMidY, {
          variant: 'source',
          radius: compact ? 4.8 : 5.4,
          label: null
        });
      }

      // Amber particle P on upper band (strictly clipped inside upperRect!)
      CU.drawParticle(ctx, posPx, bandMidY, {
        variant: 'P',
        radius: compact ? 5.2 : 6.0,
        label: null,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });
      ctx.restore();

      // Amber particle P on lower Δx-x graph
      CU.drawParticle(ctx, eqPx, lowerPY, {
        variant: 'P',
        radius: compact ? 4.6 : 5.4,
        label: null,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      // Header Propagation Arrow v_波 Geometry (drawn in Phase 1 before ALL foreground labels)
      var propArrowGeoL = drawPropArrowGeometry(ctx, upperRect, Math.max(11, Math.round(headerH * 0.44)), d, compact, projectionMode, scale, CU);

      // 5. ALL Foreground Labels Drawn ON TOP (Header, Deferred O/±A_L, Lower Axes, Wavefront, P, and Deferred 密部/疏部 Badges)
      var longTitle = cssW >= 660
        ? '纵波：密部对应 Δx = 0 负斜率，疏部对应正斜率'
        : '纵波 · 密部/疏部对照';
      CU.drawMathLabel(ctx, longTitle, upperRect.x, short ? 2 : 4, {
        color: COLORS.navy,
        fontSize: compact ? 10.5 : 12,
        bold: true,
        align: 'left',
        baseline: 'top',
        bg: COLORS.labelBg,
        borderColor: COLORS.grid,
        padX: 5,
        padY: 2,
        allowNudge: false,
        skipIfBlocked: true,
        labelTracker: tracker,
        bounds: labelBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      drawPropArrowLabel(ctx, propArrowGeoL, compact, projectionMode, scale, tracker, labelBounds, CU);

      // Deferred lower-plot Origin 'O' and ±A_L tick labels (drawn after lower P halo; preserves O > ±A_L precedence)
      CU.drawMathLabel(ctx, 'O', lowerRect.x - 6, lowerZeroY + 13, {
        color: COLORS.muted,
        fontSize: lowerAxisFontSize,
        align: 'right',
        baseline: 'alphabetic',
        bg: COLORS.labelBg,
        allowNudge: false,
        skipIfBlocked: true,
        labelTracker: tracker,
        bounds: labelBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });
      for (var yti = 0; yti < yTicks.length; yti += 1) {
        var ytPy = yScale(yTicks[yti].value);
        if (!Number.isFinite(ytPy) || ytPy < lowerRect.y - 0.5 || ytPy > lowerRect.y + lowerRect.h + 0.5) continue;
        if (Math.abs(ytPy - lowerZeroY) < 10) continue;
        CU.drawMathLabel(ctx, yTicks[yti].label, lowerRect.x - 6, ytPy, {
          color: COLORS.muted,
          fontSize: lowerAxisFontSize,
          align: 'right',
          baseline: 'middle',
          allowNudge: false,
          skipIfBlocked: true,
          labelTracker: tracker,
          bounds: labelBounds,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
      }

      // Lower Δx / x axis labels & subtitle drawn strictly ON TOP of Δx-x curve
      CU.drawMathLabel(ctx, 'Δx', lowerRect.x + 8, lowerRect.y - yExtPos, {
        color: COLORS.ink,
        fontSize: compact ? 11 : 12,
        bold: true,
        bg: COLORS.labelBg,
        candidates: [
          { x: lowerRect.x + 8, y: lowerRect.y - yExtPos, align: 'left', baseline: 'top' },
          { x: lowerRect.x + 8, y: lowerRect.y + 3, align: 'left', baseline: 'top' }
        ],
        allowNudge: true,
        skipIfBlocked: true,
        labelTracker: tracker,
        bounds: labelBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });
      CU.drawMathLabel(ctx, { sym: 'x', unit: 'm' }, lowerRect.x + lowerRect.w + xExtPos, lowerZeroY - 5, {
        color: COLORS.ink,
        fontSize: compact ? 10.5 : 12,
        bg: COLORS.labelBg,
        candidates: [
          { x: lowerRect.x + lowerRect.w + xExtPos, y: lowerZeroY - 5, align: 'right', baseline: 'bottom' },
          { x: lowerRect.x + lowerRect.w + xExtPos, y: lowerZeroY + 12, align: 'right', baseline: 'top' }
        ],
        allowNudge: true,
        skipIfBlocked: true,
        labelTracker: tracker,
        bounds: labelBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });
      CU.drawMathLabel(ctx, compact || short ? 'Δx-x' : '位移图像 Δx-x（向右为正）', lowerRect.x + lowerRect.w, lowerRect.y - (short ? 2 : 4), {
        color: COLORS.muted,
        fontSize: short ? 9.5 : compact ? 10 : 11,
        align: 'right',
        baseline: 'bottom',
        bg: COLORS.labelBg,
        allowNudge: true,
        skipIfBlocked: true,
        labelTracker: tracker,
        bounds: labelBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      if (hasLongWf) {
        var wfCandsLong;
        if (wfPxL < lowerRect.x + 18) {
          wfCandsLong = [
            { x: lowerRect.x + 4, y: lowerRect.y + 5, align: 'left', baseline: 'top' },
            { x: wfPxL + 8, y: lowerRect.y + 5, align: 'left', baseline: 'top' }
          ];
        } else if (wfPxL > lowerRect.x + lowerRect.w - 18) {
          wfCandsLong = [
            { x: lowerRect.x + lowerRect.w - 4, y: lowerRect.y + 5, align: 'right', baseline: 'top' },
            { x: wfPxL - 8, y: lowerRect.y + 5, align: 'right', baseline: 'top' }
          ];
        } else {
          wfCandsLong = [
            { x: wfPxL, y: lowerRect.y + 5, align: 'center', baseline: 'top' },
            { x: wfPxL + (d > 0 ? 8 : -8), y: lowerRect.y + 5, align: d > 0 ? 'left' : 'right', baseline: 'top' }
          ];
        }
        CU.drawMathLabel(ctx, '波前', wfCandsLong[0].x, wfCandsLong[0].y, {
          color: COLORS.crimson,
          fontSize: compact ? 10 : 11,
          bold: true,
          bg: COLORS.labelBg,
          candidates: wfCandsLong,
          allowNudge: true,
          skipIfBlocked: true,
          labelTracker: tracker,
          bounds: labelBounds,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
      }

      // Shared strict inner bounds for ALL upper-band labels (P, 密部, 疏部) — 3 px inside upperRect border
      var upperBadgeBounds = {
        x: upperRect.x + 2,
        y: upperRect.y + 2,
        w: Math.max(4, upperRect.w - 4),
        h: Math.max(4, upperRect.h - 4),
        pad: 1
      };

      var pDirSide = probeLong.vx >= 0 ? -1 : 1;
      var pWallMargin = projectionMode ? 34 : 28;
      if (posPx < upperRect.x + pWallMargin) {
        pDirSide = 1;
      } else if (posPx > upperRect.x + upperRect.w - pWallMargin) {
        pDirSide = -1;
      }
      var pInAlign = pDirSide > 0 ? 'left' : 'right';
      var pOutAlign = pDirSide > 0 ? 'right' : 'left';
      CU.drawMathLabel(ctx, 'P', posPx + pDirSide * 10, bandMidY + 11, {
        color: COLORS.amberDark,
        fontSize: compact ? 11.5 : 12.5,
        bold: true,
        bg: COLORS.labelBg,
        candidates: [
          { x: posPx + pDirSide * 10, y: bandMidY + 11, align: pInAlign, baseline: 'top' },
          { x: posPx + pDirSide * 10, y: bandMidY - 12, align: pInAlign, baseline: 'bottom' },
          { x: posPx + pDirSide * 11, y: bandMidY, align: pInAlign, baseline: 'middle' },
          { x: posPx - pDirSide * 10, y: bandMidY + 11, align: pOutAlign, baseline: 'top' },
          { x: posPx - pDirSide * 10, y: bandMidY - 12, align: pOutAlign, baseline: 'bottom' }
        ],
        allowNudge: true,
        skipIfBlocked: true,
        labelTracker: tracker,
        bounds: upperBadgeBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      // Deferred foreground 密部 / 疏部 badges: strictly inside upperBadgeBounds, ON TOP of tint & wavefront, nudged onto active side of wavefront!
      var activeSideDir = d > 0 ? -1 : 1;

      function placeRegionBadges(list, text, color) {
        var lastBadgeX = -1e9;
        var count = 0;
        for (var idx = 0; idx < list.length; idx += 1) {
          if (count >= 3) break;
          var item = list[idx];
          if (item.cxPx - lastBadgeX < minBadgePitchPx) continue;

          var badgeY = upperRect.y + 3;
          var cands;
          if (hasLongWf && Math.abs(item.cxPx - wfPxL) < 20) {
            var wfOffX = wfPxL + activeSideDir * 4;
            var wfAlign = activeSideDir < 0 ? 'right' : 'left';
            cands = [
              { x: wfOffX, y: badgeY, align: wfAlign, baseline: 'top' },
              { x: wfOffX, y: upperRect.y + upperRect.h - 3, align: wfAlign, baseline: 'bottom' }
            ];
          } else if (item.cxPx - upperRect.x < 18) {
            cands = [
              { x: upperRect.x + 3, y: badgeY, align: 'left', baseline: 'top' },
              { x: upperRect.x + 3, y: upperRect.y + upperRect.h - 3, align: 'left', baseline: 'bottom' }
            ];
          } else if (upperRect.x + upperRect.w - item.cxPx < 18) {
            cands = [
              { x: upperRect.x + upperRect.w - 3, y: badgeY, align: 'right', baseline: 'top' },
              { x: upperRect.x + upperRect.w - 3, y: upperRect.y + upperRect.h - 3, align: 'right', baseline: 'bottom' }
            ];
          } else {
            cands = [
              { x: item.cxPx, y: badgeY, align: 'center', baseline: 'top' },
              { x: item.cxPx, y: upperRect.y + upperRect.h - 3, align: 'center', baseline: 'bottom' }
            ];
          }

          var res = CU.drawMathLabel(ctx, text, cands[0].x, cands[0].y, {
            color: color,
            fontSize: compact ? 10 : 11,
            bold: true,
            align: cands[0].align,
            baseline: cands[0].baseline,
            bg: COLORS.labelBg,
            candidates: cands,
            allowNudge: true,
            skipIfBlocked: true,
            labelTracker: tracker,
            bounds: upperBadgeBounds,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          });
          if (res.drawn) {
            lastBadgeX = item.cxPx;
            count += 1;
          }
        }
      }

      placeRegionBadges(pendingCompBadges, '密部', COLORS.crimson);
      placeRegionBadges(pendingRareBadges, '疏部', COLORS.teal);

      var unionHitRect = {
        x: upperRect.x - 10,
        y: upperRect.y - 6,
        w: upperRect.w + 20,
        h: lowerRect.y + lowerRect.h - upperRect.y + 12
      };

      return {
        mode: 'longitudinal',
        xScale: xScale,
        xMinPx: upperRect.x,
        xMaxPx: upperRect.x + upperRect.w,
        domainLength: L,
        hitRect: unionHitRect,
        pPx: eqPx,
        pPy: bandMidY,
        hitTargets: {
          mode: 'longitudinal',
          upperRect: upperRect,
          lowerRect: lowerRect,
          P: { x: posPx, y: bandMidY, eqX: eqPx, lowerY: lowerPY, radius: compact ? 6 : 7 }
        }
      };
    }

    function render(canvases, state, layout) {
      var Physics = getPhysics();
      var CU = getCU();
      var canvas = resolveCanvas(canvases);
      var canvasId = (canvas && canvas.id) || CANVAS_ID;

      if (!Physics || !CU || !canvas) {
        lastLayout = null;
        isDragging = false;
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
        lastLayout = null;
        isDragging = false;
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

      var s = normalizeState(state, layout, Physics);
      var tracker = CU.createLabelTracker({ x: 0, y: 0, w: setup.cssWidth, h: setup.cssHeight, pad: 4 });

      var res = s.waveType === 'longitudinal'
        ? renderLongitudinal(setup.ctx, setup.cssWidth, setup.cssHeight, s, tracker, Physics, CU)
        : renderTransverse(setup.ctx, setup.cssWidth, setup.cssHeight, s, tracker, Physics, CU);

      lastLayout = {
        canvasId: canvasId,
        mode: res.mode,
        xScale: res.xScale,
        xMinPx: res.xMinPx,
        xMaxPx: res.xMaxPx,
        domainLength: res.domainLength,
        hitRect: res.hitRect,
        pPx: res.pPx,
        pPy: res.pPy,
        hitTargets: res.hitTargets
      };

      return {
        canvases: [
          {
            id: canvasId,
            cssWidth: setup.cssWidth,
            cssHeight: setup.cssHeight,
            pixelWidth: setup.pixelWidth,
            pixelHeight: setup.pixelHeight,
            dpr: setup.dpr,
            skipped: false,
            labelBoxes: tracker.boxes()
          }
        ],
        hitTargets: res.hitTargets
      };
    }

    function applyProbeX(cssX, actions, CU) {
      var clampedPx = CU.clamp(cssX, lastLayout.xMinPx, lastLayout.xMaxPx);
      var newProbeX = Math.round(CU.clamp(lastLayout.xScale.invert(clampedPx), 0, lastLayout.domainLength) * 100) / 100;
      if (actions && typeof actions === 'object') {
        if (typeof actions.updateWave === 'function') {
          actions.updateWave({ probeX: newProbeX });
        } else if (typeof actions.setWaveProbeX === 'function') {
          actions.setWaveProbeX(newProbeX);
        } else if (typeof actions.setProbeX === 'function') {
          actions.setProbeX(newProbeX);
        } else if (typeof actions.updateModule === 'function') {
          actions.updateModule('wave', { probeX: newProbeX });
        }
      }
      return newProbeX;
    }

    function insideRect(x, y, r) {
      return Boolean(r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    }

    function handlePointer(eventType, canvasId, cssX, cssY, state, actions) {
      var CU = getCU();
      var evt = normalizeEventType(eventType);

      if (evt === 'up' || evt === 'cancel' || evt === 'leave') {
        var wasDragging = isDragging;
        isDragging = false;
        return { handled: wasDragging, cursor: wasDragging ? 'grab' : 'default' };
      }

      if (!CU || !lastLayout || !Number.isFinite(cssX) || !Number.isFinite(cssY)) {
        return { handled: false, cursor: 'default' };
      }
      if (canvasId && canvasId !== lastLayout.canvasId && canvasId !== CANVAS_ID) {
        return { handled: false, cursor: 'default' };
      }

      if (evt === 'down') {
        if (!insideRect(cssX, cssY, lastLayout.hitRect)) {
          return { handled: false, cursor: 'default' };
        }
        isDragging = true;
        var nextX = applyProbeX(cssX, actions, CU);
        return { handled: true, cursor: 'grabbing', probeX: nextX };
      }

      if (evt === 'move' && isDragging) {
        var movedX = applyProbeX(cssX, actions, CU);
        return { handled: true, cursor: 'grabbing', probeX: movedX };
      }

      if (insideRect(cssX, cssY, lastLayout.hitRect)) {
        var nearP =
          Math.hypot(cssX - lastLayout.pPx, cssY - lastLayout.pPy) <= 18 ||
          Math.abs(cssX - lastLayout.pPx) <= 10;
        return { handled: false, cursor: nearP ? 'grab' : 'ew-resize' };
      }
      return { handled: false, cursor: 'default' };
    }

    return Object.freeze({
      id: 'wave',
      canvasIds: Object.freeze([CANVAS_ID]),
      render: render,
      handlePointer: handlePointer
    });
  }
);
