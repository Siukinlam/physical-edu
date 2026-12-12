/**
 * Module 4 View Renderer: Wave Superposition, Independent Propagation & Standing Waves.
 * Renders dual Gaussian pulses (with analytic velocity arrows proving non-zero kinetic motion
 * at exact destructive cancellation) and coherent standing waves (envelope ±2A|sin kx|,
 * stationary hollow nodes, oscillating amber antinodes, λ/2 bracket).
 * Classic <script defer> UMD/IIFE attaching to window.EduWaveLab.Views.superposition.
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
    root.EduWaveLab.Views.superposition = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function (PhysicsDep, CanvasUtilsDep) {
    'use strict';

    var CANVAS_ID = 'canvas-superposition';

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
      return canvases[CANVAS_ID] || canvases.superposition || canvases.main || null;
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

    function normalizeState(state, layout, Physics) {
      var rootObj = state && typeof state === 'object' ? state : {};
      var raw = rootObj.superposition && typeof rootObj.superposition === 'object' ? rootObj.superposition : rootObj;
      var params = Physics.sanitizeSuperpositionParams(raw);

      var tCandidate = Physics.toFiniteNumber(rootObj.t);
      if (tCandidate === null) {
        tCandidate = Physics.toFiniteNumber(raw.t);
      }
      var tSafe = tCandidate !== null ? tCandidate : 0;

      return {
        params: params,
        t: tSafe,
        showComponents: raw.showComponents !== undefined ? Boolean(raw.showComponents) : true,
        showVelocity: raw.showVelocity !== undefined ? Boolean(raw.showVelocity) : true,
        showEnvelope: raw.showEnvelope !== undefined ? Boolean(raw.showEnvelope) : true,
        projectionMode: Boolean((layout && layout.projectionMode) || rootObj.projectionMode)
      };
    }

    function buildXTicks(L, xStep, CU) {
      var ticks = [];
      for (var k = 1; k <= 80; k += 1) {
        var val = k * xStep;
        if (val > L + 1e-9) break;
        ticks.push({ value: val, major: true, label: CU.formatTickNumber(val) });
      }
      return ticks;
    }

    function drawLegendItems(ctx, items, rightX, yMid, compact, projectionMode, scale, tracker, labelBounds, CU) {
      var cursorX = rightX;
      var swatchW = 16;
      for (var i = items.length - 1; i >= 0; i -= 1) {
        var it = items[i];
        var lblRes = CU.drawMathLabel(ctx, it.spec, cursorX, yMid, {
          color: it.color,
          fontSize: compact ? 10 : 11,
          bold: Boolean(it.bold),
          align: 'right',
          baseline: 'middle',
          bg: CU.COLORS.labelBg,
          allowNudge: false,
          skipIfBlocked: true,
          labelTracker: tracker,
          bounds: labelBounds,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
        if (!lblRes.drawn || !lblRes.box) {
          continue;
        }
        var lineRight = lblRes.box.x - 4;
        var lineLeft = lineRight - swatchW;
        if (lineLeft >= labelBounds.x + 8) {
          ctx.save();
          ctx.strokeStyle = it.color;
          ctx.lineWidth = it.lineWidth || 1.8;
          if (it.dash && typeof ctx.setLineDash === 'function') {
            ctx.setLineDash(it.dash);
          }
          ctx.beginPath();
          ctx.moveTo(lineLeft, yMid);
          ctx.lineTo(lineRight, yMid);
          ctx.stroke();
          ctx.restore();
          cursorX = lineLeft - 10;
        } else {
          cursorX = lblRes.box.x - 10;
        }
      }
    }

    // Minimal numeric-only closure state
    var lastLayout = null;
    var viewState = {
      isDragging: false,
      probeX: null,
      selectedAntinodeX: null
    };

    function renderPulses(ctx, cssW, cssH, plotRect, s, tracker, labelBounds, Physics, CU) {
      var params = s.params;
      var tSafe = s.t;
      var L = params.domainLength;
      var projectionMode = s.projectionMode;
      var compact = cssW < 460;
      var scale = CU.getVisualScale({ cssWidth: cssW, projectionMode: projectionMode, compact: compact });
      var COLORS = CU.COLORS;
      var STROKES = CU.STROKES;

      var derived = Physics.computePulseDerived(params);
      var xScale = CU.createLinearScale(0, L, plotRect.x, plotRect.x + plotRect.w);
      var yLimit = Math.max(derived.maxCombinedAmplitude * 1.25, 2.5);
      var yScale = CU.createLinearScale(-yLimit, yLimit, plotRect.y + plotRect.h, plotRect.y);
      var zeroY = yScale(0);

      // 1. Grid, Collision Center Guide & Axes
      var xStep = CU.niceStep(L, compact ? 5 : 10);
      var xTicks = buildXTicks(L, xStep, CU);
      var yStep = CU.niceStep(yLimit, compact ? 2 : 3);
      var yTicks = [];
      for (var k = 1; k <= 10; k += 1) {
        var yv = k * yStep;
        if (yv > yLimit * 0.94) break;
        yTicks.push(yv);
        yTicks.push(-yv);
      }
      yTicks.sort(function (a, b) { return a - b; });

      CU.drawGrid(ctx, plotRect, xTicks, yTicks, { xScale: xScale, yScale: yScale });

      var collX = xScale(derived.collisionX);
      CU.drawDashedGuide(ctx, collX, plotRect.y + 4, collX, plotRect.y + plotRect.h - 4, {
        color: COLORS.grid,
        lineWidth: 1.1,
        dash: [4, 3],
        alpha: 0.72
      });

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

      // Evaluate center & event status
      var centerPt = Physics.computePulseSuperposition(params, derived.collisionX, tSafe);
      var c1 = centerPt.c1;
      var c2 = centerPt.c2;
      var sep = Math.abs(c1 - c2);
      var exited =
        (c1 > L + 3 * derived.sigma || c1 < -3 * derived.sigma) &&
        (c2 > L + 3 * derived.sigma || c2 < -3 * derived.sigma);
      var isNearCancel = params.polarity < 0 && sep <= 0.45 * derived.sigma;
      var isNearConstruct = params.polarity > 0 && sep <= 0.65 * derived.sigma;

      // Top-left event callout badge
      var badgeSpec;
      var badgeColor = COLORS.navy;
      var badgeBorder = COLORS.grid;
      if (isNearCancel && Math.abs(params.A1 - params.A2) < 0.15) {
        badgeSpec = cssW >= 600
          ? '反向抵消瞬间：y ≈ 0，但 v_y ≠ 0（能量转为动能）'
          : '抵消瞬间：y ≈ 0，v_y ≠ 0';
        badgeColor = COLORS.velocity;
        badgeBorder = COLORS.velocity;
      } else if (isNearCancel) {
        badgeSpec = cssW >= 600
          ? '反向叠加减弱：v_y ≠ 0，两波独立传播'
          : '反向减弱：v_y ≠ 0';
        badgeColor = COLORS.velocity;
        badgeBorder = COLORS.velocity;
      } else if (isNearConstruct) {
        badgeSpec = cssW >= 540 ? '同向叠加增强：y = y_1 + y_2' : '同向叠加增强';
        badgeColor = COLORS.amberDark;
        badgeBorder = COLORS.amber;
      } else if (exited) {
        badgeSpec = cssW >= 560 ? '两脉冲已独立穿出区域（重置可重播）' : '脉冲已穿出区域';
        badgeColor = COLORS.muted;
      } else if (c1 > c2 + 2.0 * derived.sigma) {
        badgeSpec = cssW >= 560 ? '独立穿过：波形与波速保持不变' : '独立穿过：波形不变';
        badgeColor = COLORS.green;
        badgeBorder = COLORS.green;
      } else {
        badgeSpec = cssW >= 540 ? '双脉冲相向传播：y = y_1 + y_2' : '双脉冲相向传播';
      }

      // Top-left event callout badge & legend deferred to Section 6 (Phase 2) after all geometry!

      // 2. Sample & Draw Component Waves + Solid Navy Resultant (Geometry First!)
      var pulseSamples = Math.min(2000, Math.max(320, Math.ceil((L / derived.sigma) * 28) + 1));
      var pts = Physics.samplePulseSuperposition(params, 0, L, tSafe, pulseSamples);

      var y1Pts = [];
      var y2Pts = [];
      var totPts = [];
      for (var i = 0; i < pts.length; i += 1) {
        var px = xScale(pts[i].x);
        y1Pts.push([px, yScale(pts[i].y1)]);
        y2Pts.push([px, yScale(pts[i].y2)]);
        totPts.push([px, yScale(pts[i].yTotal)]);
      }

      if (s.showComponents) {
        CU.drawCurve(ctx, y1Pts, {
          color: COLORS.blue,
          lineWidth: STROKES.curveSecondary * Math.min(scale, 1.15),
          dash: [6, 4],
          alpha: 0.85,
          clipRect: plotRect
        });
        CU.drawCurve(ctx, y2Pts, {
          color: COLORS.teal,
          lineWidth: STROKES.curveSecondary * Math.min(scale, 1.15),
          dash: [3, 3],
          alpha: 0.85,
          clipRect: plotRect
        });
      }

      CU.drawCurve(ctx, totPts, {
        color: COLORS.navy,
        lineWidth: 2.7 * Math.min(scale, 1.15),
        fillColor: 'rgba(37, 99, 235, 0.10)',
        fillBaselineY: zeroY,
        clipRect: plotRect
      });

      // 3. Component Propagation Direction Mini-Arrows Geometry (y_1 ->, y_2 <-) when separated
      var pendingY1Lbl = null;
      var pendingY2Lbl = null;
      if (sep > 1.0 * derived.sigma) {
        if (c1 >= 0.4 && c1 <= L - 0.4) {
          var c1Px = xScale(c1);
          var c1TopY = Math.max(plotRect.y + 16, yScale(params.A1) - 14);
          CU.drawArrow(ctx, c1Px - 12, c1TopY, c1Px + 12, c1TopY, {
            color: COLORS.blue,
            lineWidth: 1.7,
            headLength: 6,
            headWidth: 4,
            label: null
          });
          pendingY1Lbl = { x: c1Px, y: c1TopY };
        }
        if (c2 >= 0.4 && c2 <= L - 0.4) {
          var c2Px = xScale(c2);
          var c2PeakY = params.polarity > 0
            ? Math.max(plotRect.y + 16, yScale(params.A2) - 14)
            : Math.min(plotRect.y + plotRect.h - 16, yScale(-params.A2) + 14);
          CU.drawArrow(ctx, c2Px + 12, c2PeakY, c2Px - 12, c2PeakY, {
            color: COLORS.teal,
            lineWidth: 1.7,
            headLength: 6,
            headWidth: 4,
            label: null
          });
          pendingY2Lbl = { x: c2Px, y: c2PeakY };
        }
      }

      // 4. Analytic Velocity Arrows Geometry (showVelocity) — Guaranteed collisionX ± σ Anchors!
      var peakAnchorPx = null;
      var peakTipY = null;
      if (s.showVelocity) {
        var vRef = Math.max(derived.maxCancellationSpeed, 1e-6);
        var maxArrowPx = CU.clamp(plotRect.h * 0.23, 24, 52);
        var pxPerM = plotRect.w / Math.max(1e-6, L);
        var minStepM = (compact ? 16 : 20) / Math.max(pxPerM, 1);
        var subdiv = Math.max(1, Math.min(2, Math.floor(derived.sigma / Math.max(minStepM, 1e-6))));
        var stepM = Math.max(minStepM, derived.sigma / subdiv);

        var anchors = [];
        var maxSteps = Math.ceil(L / Math.max(stepM, 0.05)) + 2;
        for (var sk = -maxSteps; sk <= maxSteps; sk += 1) {
          var axCand = derived.collisionX + sk * stepM;
          if (axCand >= 0.2 && axCand <= L - 0.2) {
            anchors.push(axCand);
          }
        }

        // Explicitly guarantee exact collisionX ± sigma anchors during overlap / destructive cancellation
        if (sep <= 1.5 * derived.sigma) {
          var mustAnchors = [derived.collisionX - derived.sigma, derived.collisionX + derived.sigma];
          for (var ma = 0; ma < mustAnchors.length; ma += 1) {
            var targetX = mustAnchors[ma];
            if (targetX < 0.2 || targetX > L - 0.2) continue;
            var filtered = [];
            for (var fi = 0; fi < anchors.length; fi += 1) {
              if (Math.abs(anchors[fi] - targetX) > 0.5 * minStepM) {
                filtered.push(anchors[fi]);
              }
            }
            filtered.push(targetX);
            anchors = filtered;
          }
          anchors.sort(function (a, b) { return a - b; });
        }

        var peakVyAbs = 0;
        for (var ai = 0; ai < anchors.length; ai += 1) {
          var ax = anchors[ai];
          var apt = Physics.computePulseSuperposition(params, ax, tSafe);
          var ratio = apt.vyTotal / vRef;
          if (Math.abs(ratio) < 0.06) {
            continue;
          }
          var dyPx = -ratio * maxArrowPx;
          if (Math.abs(dyPx) < 6) {
            if (Math.abs(ratio) >= 0.12) {
              dyPx = dyPx >= 0 ? 6 : -6;
            } else {
              continue;
            }
          }
          var axPx = xScale(ax);
          var baseY = yScale(apt.yTotal);
          var tipY = CU.clamp(baseY + dyPx, plotRect.y + 6, plotRect.y + plotRect.h - 6);

          CU.drawParticle(ctx, axPx, baseY, {
            radius: 2.2,
            fill: COLORS.velocity,
            stroke: null,
            strokeWidth: 0,
            halo: false,
            label: null
          });
          CU.drawArrow(ctx, axPx, baseY, axPx, tipY, {
            color: COLORS.velocity,
            lineWidth: isNearCancel ? 2.4 : 2.0,
            headLength: compact ? 6.5 : 8,
            headWidth: compact ? 4.4 : 5.4,
            label: null,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          });

          if (Math.abs(apt.vyTotal) > peakVyAbs) {
            peakVyAbs = Math.abs(apt.vyTotal);
            peakAnchorPx = axPx;
            peakTipY = tipY;
          }
        }
      }

      // 5. Overlap Center Marker & Optional User Inspection Probe
      if (sep <= 2.4 * derived.sigma) {
        CU.drawParticle(ctx, collX, yScale(centerPt.yTotal), {
          variant: 'P',
          radius: compact ? 4.8 : 5.4,
          label: null,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
      }

      if (viewState.probeX !== null && Number.isFinite(viewState.probeX)) {
        var clampedProbe = CU.clamp(viewState.probeX, 0, L);
        var prPt = Physics.computePulseSuperposition(params, clampedProbe, tSafe);
        var prPx = xScale(clampedProbe);
        var prPy = yScale(prPt.yTotal);
        CU.drawDashedGuide(ctx, prPx, plotRect.y + 4, prPx, plotRect.y + plotRect.h - 4, {
          color: COLORS.amberDark,
          lineWidth: 1.2,
          dash: [4, 3],
          alpha: 0.7
        });
        CU.drawParticle(ctx, prPx, prPy, {
          variant: 'P',
          radius: compact ? 4.6 : 5.2,
          label: null
        });
      }

      // 6. ALL Foreground Header, Origin, Axis & Pulse Labels Drawn Strictly ON TOP of Curves, Arrows & Probe!
      CU.drawMathLabel(ctx, badgeSpec, plotRect.x, 5, {
        color: badgeColor,
        fontSize: compact ? 10.5 : 12,
        bold: true,
        align: 'left',
        baseline: 'top',
        bg: COLORS.labelBg,
        borderColor: badgeBorder,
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

      if (cssW >= 560) {
        var legendItems = [{ spec: 'y', color: COLORS.navy, bold: true, lineWidth: 2.4 }];
        if (s.showComponents) {
          legendItems.push({ spec: 'y_1', color: COLORS.blue, lineWidth: 1.6, dash: [6, 4] });
          legendItems.push({ spec: 'y_2', color: COLORS.teal, lineWidth: 1.6, dash: [3, 3] });
        }
        if (s.showVelocity) {
          legendItems.push({ spec: '{vec:v}_y', color: COLORS.velocity, bold: true, lineWidth: 2.0 });
        }
        drawLegendItems(ctx, legendItems, plotRect.x + plotRect.w, 15, compact, projectionMode, scale, tracker, labelBounds, CU);
      }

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
      CU.drawMathLabel(ctx, { sym: 'x', unit: 'm' }, plotRect.x + plotRect.w + xExtPos, zeroY - 6, {
        color: COLORS.ink,
        fontSize: compact ? 11 : 12.5,
        bg: COLORS.labelBg,
        candidates: [
          { x: plotRect.x + plotRect.w + xExtPos, y: zeroY - 6, align: 'right', baseline: 'bottom' },
          { x: plotRect.x + plotRect.w + xExtPos, y: zeroY + 14, align: 'right', baseline: 'top' }
        ],
        allowNudge: true,
        skipIfBlocked: true,
        labelTracker: tracker,
        bounds: labelBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      if (pendingY1Lbl) {
        CU.drawMathLabel(ctx, 'y_1', pendingY1Lbl.x, pendingY1Lbl.y - 4, {
          color: COLORS.blue,
          fontSize: compact ? 10.5 : 11.5,
          bold: true,
          bg: COLORS.labelBg,
          candidates: [
            { x: pendingY1Lbl.x, y: pendingY1Lbl.y - 4, align: 'center', baseline: 'bottom' },
            { x: pendingY1Lbl.x + 16, y: pendingY1Lbl.y, align: 'left', baseline: 'middle' }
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
      if (pendingY2Lbl) {
        CU.drawMathLabel(ctx, 'y_2', pendingY2Lbl.x, params.polarity > 0 ? pendingY2Lbl.y - 4 : pendingY2Lbl.y + 4, {
          color: COLORS.teal,
          fontSize: compact ? 10.5 : 11.5,
          bold: true,
          bg: COLORS.labelBg,
          candidates: [
            { x: pendingY2Lbl.x, y: params.polarity > 0 ? pendingY2Lbl.y - 4 : pendingY2Lbl.y + 4, align: 'center', baseline: params.polarity > 0 ? 'bottom' : 'top' },
            { x: pendingY2Lbl.x - 16, y: pendingY2Lbl.y, align: 'right', baseline: 'middle' }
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
      if (peakAnchorPx !== null && peakTipY !== null) {
        var pulseVyLeft = peakAnchorPx + 9 + (compact ? 26 : 32) > cssW - (compact ? 4 : 6);
        var pulseVyCands = pulseVyLeft
          ? [
              { x: peakAnchorPx - 9, y: peakTipY, align: 'right', baseline: 'middle' },
              { x: peakAnchorPx + 9, y: peakTipY, align: 'left', baseline: 'middle' },
              { x: peakAnchorPx, y: peakTipY - 8, align: 'center', baseline: 'bottom' }
            ]
          : [
              { x: peakAnchorPx + 9, y: peakTipY, align: 'left', baseline: 'middle' },
              { x: peakAnchorPx - 9, y: peakTipY, align: 'right', baseline: 'middle' },
              { x: peakAnchorPx, y: peakTipY - 8, align: 'center', baseline: 'bottom' }
            ];
        CU.drawMathLabel(ctx, '{vec:v}_y', pulseVyCands[0].x, pulseVyCands[0].y, {
          color: COLORS.velocity,
          fontSize: compact ? 11 : 12,
          bold: true,
          bg: COLORS.labelBg,
          candidates: pulseVyCands,
          allowNudge: true,
          skipIfBlocked: true,
          labelTracker: tracker,
          bounds: labelBounds,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
      }

      return {
        mode: 'pulses',
        xScale: xScale,
        domainLength: L,
        plotRect: plotRect,
        hitTargets: {
          mode: 'pulses',
          plotRect: plotRect,
          collisionCenter: { x: collX, y: yScale(centerPt.yTotal) }
        }
      };
    }

    function renderStanding(ctx, cssW, cssH, plotRect, s, tracker, labelBounds, Physics, CU) {
      var params = s.params;
      var tSafe = s.t;
      var L = params.domainLength;
      var projectionMode = s.projectionMode;
      var compact = cssW < 460;
      var scale = CU.getVisualScale({ cssWidth: cssW, projectionMode: projectionMode, compact: compact });
      var COLORS = CU.COLORS;
      var STROKES = CU.STROKES;

      var loci = Physics.computeStandingWaveLoci(params);
      var A = loci.A; // === params.A1
      var xScale = CU.createLinearScale(0, L, plotRect.x, plotRect.x + plotRect.w);
      var yLimit = 2.35 * A;
      var yScale = CU.createLinearScale(-yLimit, yLimit, plotRect.y + plotRect.h, plotRect.y);
      var zeroY = yScale(0);

      // 1. Grid & Axes
      var xStep = CU.niceStep(L, compact ? 5 : 10);
      var xTicks = buildXTicks(L, xStep, CU);
      var yTicks = [-2 * A, -A, A, 2 * A];

      CU.drawGrid(ctx, plotRect, xTicks, yTicks, { xScale: xScale, yScale: yScale });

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

      // Top-left status pill text (pill & legend deferred to Section 8 after all geometry!)
      var statusSpec = cssW >= 680
        ? '相干驻波：波节间距 λ/2 = ' + loci.halfWavelength.toFixed(2) + ' {rm:m}，波腹振幅 2A = ' + (2 * A).toFixed(1) + ' {rm:cm}'
        : '相干驻波：λ/2 = ' + loci.halfWavelength.toFixed(2) + ' {rm:m}';

      // 2. Smooth Standing Wave Curves (>= 48 samples / λ_min) — Geometry First!
      var standSamples = Math.min(4000, Math.max(360, Math.ceil((48 * L) / loci.wavelength) + 1));
      var pts = Physics.sampleStandingWaveProfile(params, 0, L, tSafe, standSamples);

      var envPosPts = [];
      var envNegPts = [];
      var y1Pts = [];
      var y2Pts = [];
      var totPts = [];
      for (var i = 0; i < pts.length; i += 1) {
        var px = xScale(pts[i].x);
        envPosPts.push([px, yScale(pts[i].envelope)]);
        envNegPts.push([px, yScale(-pts[i].envelope)]);
        y1Pts.push([px, yScale(pts[i].y1)]);
        y2Pts.push([px, yScale(pts[i].y2)]);
        totPts.push([px, yScale(pts[i].yTotal)]);
      }

      // 3. Optional Envelope ±2A|sin(kx)|
      if (s.showEnvelope && envPosPts.length >= 2) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(plotRect.x, plotRect.y, plotRect.w, plotRect.h);
        ctx.clip();
        ctx.fillStyle = 'rgba(37, 99, 235, 0.055)';
        ctx.beginPath();
        ctx.moveTo(envPosPts[0][0], envPosPts[0][1]);
        for (var ep = 1; ep < envPosPts.length; ep += 1) {
          ctx.lineTo(envPosPts[ep][0], envPosPts[ep][1]);
        }
        for (var en = envNegPts.length - 1; en >= 0; en -= 1) {
          ctx.lineTo(envNegPts[en][0], envNegPts[en][1]);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        CU.drawCurve(ctx, envPosPts, {
          color: COLORS.ghost,
          lineWidth: 1.3,
          dash: [4, 3],
          alpha: 0.78,
          clipRect: plotRect
        });
        CU.drawCurve(ctx, envNegPts, {
          color: COLORS.ghost,
          lineWidth: 1.3,
          dash: [4, 3],
          alpha: 0.78,
          clipRect: plotRect
        });
      }

      // 4. Optional Counter-Propagating Components y_1, y_2
      if (s.showComponents) {
        CU.drawCurve(ctx, y1Pts, {
          color: COLORS.blue,
          lineWidth: 1.5,
          dash: [6, 4],
          alpha: 0.65,
          clipRect: plotRect
        });
        CU.drawCurve(ctx, y2Pts, {
          color: COLORS.teal,
          lineWidth: 1.5,
          dash: [3, 3],
          alpha: 0.65,
          clipRect: plotRect
        });
      }

      // 5. Solid Navy Resultant y = 2A sin(kx) cos(ωt)
      CU.drawCurve(ctx, totPts, {
        color: COLORS.navy,
        lineWidth: 2.6 * Math.min(scale, 1.15),
        clipRect: plotRect
      });

      // 6. Stationary Hollow 波节 Rings & Oscillating Amber 波腹 Markers + Velocity Arrows Geometry
      var halfLambdaPx = (loci.halfWavelength / L) * plotRect.w;
      var antinodes = loci.antinodes;
      var nodes = loci.nodes;

      // Pick single primary highlighted antinode
      var primaryAntiIdx = -1;
      if (antinodes.length > 0) {
        var targetAntiX = viewState.selectedAntinodeX !== null ? viewState.selectedAntinodeX : 0.38 * L;
        var bestDist = Infinity;
        for (var ai = 0; ai < antinodes.length; ai += 1) {
          var dist = Math.abs(antinodes[ai] - targetAntiX);
          if (dist < bestDist) {
            bestDist = dist;
            primaryAntiIdx = ai;
          }
        }
      }

      // Antinode vertical oscillation guide rails
      var yTop2A = yScale(2 * A);
      var yBot2A = yScale(-2 * A);
      for (var ra = 0; ra < antinodes.length; ra += 1) {
        var isPrimaryRail = ra === primaryAntiIdx;
        if (!isPrimaryRail && halfLambdaPx < 40) {
          continue;
        }
        var raxPx = xScale(antinodes[ra]);
        CU.drawDashedGuide(ctx, raxPx, yTop2A, raxPx, yBot2A, {
          color: COLORS.amber,
          lineWidth: isPrimaryRail ? 1.5 : 1.0,
          dash: [4, 3],
          alpha: isPrimaryRail ? 0.85 : 0.30
        });
        if (isPrimaryRail) {
          ctx.save();
          ctx.strokeStyle = COLORS.amberDark;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(raxPx - 4, yTop2A);
          ctx.lineTo(raxPx + 4, yTop2A);
          ctx.moveTo(raxPx - 4, yBot2A);
          ctx.lineTo(raxPx + 4, yBot2A);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Antinode velocity arrows (strictly zeroed when |sin(ωt)| < 1e-6!)
      var tMod = Physics.wrapTimeToPeriod(tSafe, loci.period);
      var wt = loci.omega * tMod;
      var sinWt = Math.sin(wt);
      var drawAntiVel = s.showVelocity && Math.abs(sinWt) >= 1e-6;
      var pendingStandVy = null;

      if (drawAntiVel && antinodes.length > 0) {
        var vMaxStand = Math.max(2 * A * loci.omega, 1e-9);
        var amp2APx = Math.abs(yScale(2 * A) - zeroY);
        var maxArrowPx = CU.clamp(amp2APx * 0.44, 16, 46);
        var stride = Math.max(1, Math.ceil((compact ? 22 : 26) / Math.max(halfLambdaPx, 1)));

        for (var vi = 0; vi < antinodes.length; vi += 1) {
          var isPrimV = vi === primaryAntiIdx;
          if (!isPrimV && vi % stride !== 0) {
            continue;
          }
          var xaV = antinodes[vi];
          var stV = Physics.computeStandingWave(params, xaV, tSafe);
          var vxPx = xScale(xaV);
          var baseY = yScale(stV.yTotal);
          var tipY = CU.clamp(
            baseY - (stV.vy / vMaxStand) * maxArrowPx,
            plotRect.y + 6,
            plotRect.y + plotRect.h - 6
          );
          CU.drawArrow(ctx, vxPx, baseY, vxPx, tipY, {
            color: COLORS.velocity,
            lineWidth: isPrimV ? 2.2 : 1.7,
            headLength: compact ? 6.5 : 8,
            headWidth: compact ? 4.4 : 5.2,
            label: null,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          });

          if (isPrimV && Math.abs(tipY - baseY) >= 5) {
            pendingStandVy = { x: vxPx, tipY: tipY };
          }
        }
      }

      // Draw all oscillating amber antinode markers
      var antiR = CU.clamp(Math.min(projectionMode ? 5.2 : 4.6, halfLambdaPx * 0.24), 2.0, 5.2);
      var primaryAntiPx = -1e9;
      var primaryAntiPy = zeroY;
      for (var da = 0; da < antinodes.length; da += 1) {
        var xa = antinodes[da];
        var stA = Physics.computeStandingWave(params, xa, tSafe);
        var aPx = xScale(xa);
        var aPy = yScale(stA.yTotal);
        var isPrimA = da === primaryAntiIdx;
        if (isPrimA) {
          primaryAntiPx = aPx;
          primaryAntiPy = aPy;
        }
        CU.drawParticle(ctx, aPx, aPy, {
          variant: 'antinode',
          halo: isPrimA || halfLambdaPx >= 32,
          radius: isPrimA ? Math.max(antiR, compact ? 5.2 : 6.0) : antiR,
          label: null,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
      }

      // Draw all stationary hollow node rings
      var nodeR = CU.clamp(Math.min(projectionMode ? 5.2 : 4.6, halfLambdaPx * 0.28), 2.0, 5.2);
      var labeledNodeIdx = -1;
      for (var dn = 0; dn < nodes.length; dn += 1) {
        var nPx = xScale(nodes[dn]);
        CU.drawParticle(ctx, nPx, zeroY, {
          variant: 'node',
          radius: nodeR,
          strokeWidth: nodeR < 3 ? 1.5 : 2.2,
          label: null
        });
        if (
          labeledNodeIdx < 0 &&
          nPx >= plotRect.x + 44 &&
          nPx <= plotRect.x + plotRect.w - 44 &&
          Math.abs(nPx - primaryAntiPx) >= 44
        ) {
          labeledNodeIdx = dn;
        }
      }
      if (labeledNodeIdx < 0 && nodes.length > 0) {
        labeledNodeIdx = nodes.length > 1 ? 1 : 0;
      }

      // 7. Guarded λ/2 Node-Spacing Dimension Bracket Geometry
      var pendingHalfLam = null;
      if (nodes.length >= 2 && halfLambdaPx >= 32) {
        var pairIdx = nodes.length >= 3 ? 1 : 0;
        var nx1 = xScale(nodes[pairIdx]);
        var nx2 = xScale(nodes[pairIdx + 1]);
        var brkY = plotRect.y + plotRect.h - 10;
        CU.drawDimensionBracket(ctx, nx1, brkY, nx2, brkY, null, {
          color: COLORS.teal,
          lineWidth: 1.2,
          tickSize: 4,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
        pendingHalfLam = { cx: (nx1 + nx2) / 2, y: brkY };
      }

      // 8. ALL Foreground Header, Origin, Axis & Standing-Wave Labels Drawn Strictly ON TOP of Curves, Envelope & Rings!
      CU.drawMathLabel(ctx, statusSpec, plotRect.x, 5, {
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

      if (cssW >= 640) {
        var standLegend = [{ spec: 'y', color: COLORS.navy, bold: true, lineWidth: 2.4 }];
        if (s.showEnvelope) {
          standLegend.push({ spec: '±2A|{rm:sin} kx|', color: COLORS.ghost, lineWidth: 1.4, dash: [4, 3] });
        }
        if (s.showComponents) {
          standLegend.push({ spec: 'y_1 / y_2', color: COLORS.blue, lineWidth: 1.5, dash: [5, 3] });
        }
        drawLegendItems(ctx, standLegend, plotRect.x + plotRect.w, 15, compact, projectionMode, scale, tracker, labelBounds, CU);
      }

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
      CU.drawMathLabel(ctx, { sym: 'x', unit: 'm' }, plotRect.x + plotRect.w + xExtPos, zeroY - 6, {
        color: COLORS.ink,
        fontSize: compact ? 11 : 12.5,
        bg: COLORS.labelBg,
        candidates: [
          { x: plotRect.x + plotRect.w + xExtPos, y: zeroY - 6, align: 'right', baseline: 'bottom' },
          { x: plotRect.x + plotRect.w + xExtPos, y: zeroY + 14, align: 'right', baseline: 'top' }
        ],
        allowNudge: true,
        skipIfBlocked: true,
        labelTracker: tracker,
        bounds: labelBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      if (pendingStandVy) {
        var standVyLeft = pendingStandVy.x + 9 + (compact ? 26 : 32) > cssW - (compact ? 4 : 6);
        var standVyCands = standVyLeft
          ? [
              { x: pendingStandVy.x - 9, y: pendingStandVy.tipY, align: 'right', baseline: 'middle' },
              { x: pendingStandVy.x + 9, y: pendingStandVy.tipY, align: 'left', baseline: 'middle' }
            ]
          : [
              { x: pendingStandVy.x + 9, y: pendingStandVy.tipY, align: 'left', baseline: 'middle' },
              { x: pendingStandVy.x - 9, y: pendingStandVy.tipY, align: 'right', baseline: 'middle' }
            ];
        CU.drawMathLabel(ctx, '{vec:v}_y', standVyCands[0].x, standVyCands[0].y, {
          color: COLORS.velocity,
          fontSize: compact ? 10.5 : 12,
          bold: true,
          bg: COLORS.labelBg,
          candidates: standVyCands,
          allowNudge: true,
          skipIfBlocked: true,
          labelTracker: tracker,
          bounds: labelBounds,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
      }

      if (primaryAntiIdx >= 0) {
        var antiLbl = compact ? '波腹' : '波腹 (2A)';
        CU.drawMathLabel(ctx, antiLbl, primaryAntiPx + 10, primaryAntiPy - 10, {
          color: COLORS.amberDark,
          fontSize: compact ? 11 : 12,
          bold: true,
          bg: COLORS.labelBg,
          candidates: [
            { x: primaryAntiPx + 10, y: primaryAntiPy - 10, align: 'left', baseline: 'bottom' },
            { x: primaryAntiPx - 10, y: primaryAntiPy - 10, align: 'right', baseline: 'bottom' },
            { x: primaryAntiPx + 10, y: primaryAntiPy + 10, align: 'left', baseline: 'top' },
            { x: primaryAntiPx - 10, y: primaryAntiPy + 10, align: 'right', baseline: 'top' }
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

      if (labeledNodeIdx >= 0) {
        var lnPx = xScale(nodes[labeledNodeIdx]);
        CU.drawMathLabel(ctx, '波节', lnPx, zeroY + 12, {
          color: COLORS.navy,
          fontSize: compact ? 11 : 12,
          bold: true,
          bg: COLORS.labelBg,
          candidates: [
            { x: lnPx, y: zeroY + 12, align: 'center', baseline: 'top' },
            { x: lnPx, y: zeroY - 12, align: 'center', baseline: 'bottom' },
            { x: lnPx + 10, y: zeroY + 10, align: 'left', baseline: 'top' },
            { x: lnPx - 10, y: zeroY + 10, align: 'right', baseline: 'top' }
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

      if (pendingHalfLam) {
        var brkLbl = cssW >= 500
          ? 'λ/2 = ' + loci.halfWavelength.toFixed(2) + ' {rm:m}'
          : 'λ/2';
        CU.drawMathLabel(ctx, brkLbl, pendingHalfLam.cx, pendingHalfLam.y - 5, {
          color: COLORS.teal,
          fontSize: compact ? 10.5 : 11.5,
          bold: true,
          bg: COLORS.labelBg,
          candidates: [
            { x: pendingHalfLam.cx, y: pendingHalfLam.y - 5, align: 'center', baseline: 'bottom' },
            { x: pendingHalfLam.cx, y: pendingHalfLam.y + 5, align: 'center', baseline: 'top' }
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

      return {
        mode: 'standing',
        xScale: xScale,
        domainLength: L,
        plotRect: plotRect,
        hitTargets: {
          mode: 'standing',
          plotRect: plotRect,
          primaryAntinode: primaryAntiIdx >= 0 ? { x: primaryAntiPx, y: primaryAntiPy, xMeters: antinodes[primaryAntiIdx] } : null,
          nodeCount: nodes.length,
          antinodeCount: antinodes.length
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
        viewState.isDragging = false;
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
        viewState.isDragging = false;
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

      var cssW = setup.cssWidth;
      var cssH = setup.cssHeight;
      var s = normalizeState(state, layout, Physics);
      var compact = cssW < 460;
      var short = cssH < 220;
      var projectionMode = s.projectionMode;

      var labelBounds = { x: 0, y: 0, w: cssW, h: cssH, pad: compact ? 4 : 6 };
      var tracker = CU.createLabelTracker(labelBounds);

      var padLeft = compact ? 42 : projectionMode ? 60 : 52;
      var padRight = compact ? 18 : projectionMode ? 32 : 26;
      var padTop = short
        ? Math.max(24, Math.round(cssH * 0.16))
        : (compact ? (projectionMode ? 44 : 38) : projectionMode ? 54 : 46);
      var padBottom = short
        ? Math.max(16, Math.round(cssH * 0.12))
        : (compact ? 32 : projectionMode ? 42 : 36);
      var plotRect = {
        x: padLeft,
        y: padTop,
        w: Math.max(40, cssW - padLeft - padRight),
        h: Math.max(24, cssH - padTop - padBottom)
      };

      var res = s.params.mode === 'standing'
        ? renderStanding(setup.ctx, cssW, cssH, plotRect, s, tracker, labelBounds, Physics, CU)
        : renderPulses(setup.ctx, cssW, cssH, plotRect, s, tracker, labelBounds, Physics, CU);

      lastLayout = {
        canvasId: canvasId,
        mode: res.mode,
        xScale: res.xScale,
        domainLength: res.domainLength,
        plotRect: plotRect,
        hitRect: {
          x: plotRect.x - 10,
          y: plotRect.y - 10,
          w: plotRect.w + 20,
          h: plotRect.h + 20
        },
        hitTargets: res.hitTargets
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
        hitTargets: res.hitTargets
      };
    }

    function insideRect(x, y, r) {
      return Boolean(r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    }

    function applySupPointer(cssX, actions, CU) {
      var clampedPx = CU.clamp(cssX, lastLayout.plotRect.x, lastLayout.plotRect.x + lastLayout.plotRect.w);
      var xVal = Math.round(CU.clamp(lastLayout.xScale.invert(clampedPx), 0, lastLayout.domainLength) * 100) / 100;
      if (lastLayout.mode === 'standing') {
        viewState.selectedAntinodeX = xVal;
      } else {
        viewState.probeX = xVal;
      }
      if (actions && typeof actions === 'object') {
        if (typeof actions.updateSuperposition === 'function') {
          actions.updateSuperposition({ probeX: xVal });
        } else if (typeof actions.setSuperpositionProbeX === 'function') {
          actions.setSuperpositionProbeX(xVal);
        } else if (typeof actions.requestRender === 'function') {
          actions.requestRender();
        }
      }
      return xVal;
    }

    function handlePointer(eventType, canvasId, cssX, cssY, state, actions) {
      var CU = getCU();
      var evt = normalizeEventType(eventType);

      if (evt === 'up' || evt === 'cancel' || evt === 'leave') {
        var wasDragging = viewState.isDragging;
        viewState.isDragging = false;
        return { handled: wasDragging, cursor: wasDragging ? 'pointer' : 'default' };
      }

      if (!CU || !lastLayout || !Number.isFinite(cssX) || !Number.isFinite(cssY)) {
        return { handled: false, cursor: 'default' };
      }
      if (canvasId && canvasId !== lastLayout.canvasId && canvasId !== CANVAS_ID) {
        return { handled: false, cursor: 'default' };
      }

      if (evt === 'down') {
        if (!insideRect(cssX, cssY, lastLayout.hitRect)) {
          if (lastLayout.mode === 'pulses') {
            viewState.probeX = null;
          }
          return { handled: false, cursor: 'default' };
        }
        viewState.isDragging = true;
        var nextX = applySupPointer(cssX, actions, CU);
        return { handled: true, cursor: 'grabbing', probeX: nextX };
      }

      if (evt === 'move' && viewState.isDragging) {
        var movedX = applySupPointer(cssX, actions, CU);
        return { handled: true, cursor: 'grabbing', probeX: movedX };
      }

      if (insideRect(cssX, cssY, lastLayout.hitRect)) {
        return {
          handled: false,
          cursor: lastLayout.mode === 'standing' ? 'pointer' : 'crosshair'
        };
      }
      return { handled: false, cursor: 'default' };
    }

    return Object.freeze({
      id: 'superposition',
      canvasIds: Object.freeze([CANVAS_ID]),
      render: render,
      handlePointer: handlePointer
    });
  }
);
