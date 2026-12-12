/**
 * Module 3 View Renderer: Wave Snapshot (y-x) vs Vibration History (y-t) Dual-Graph Linker.
 * Renders vertically scale-matched y-x and y-t canvases with tracked particle P, optional comparison
 * particle Q (phase relation), jump-free propagation arrow, and 3 toggleable direction methods
 * (microshift, same-side, uphill/downhill slope).
 * Classic <script defer> UMD/IIFE attaching to window.EduWaveLab.Views.compare.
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
    root.EduWaveLab.Views.compare = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function (PhysicsDep, CanvasUtilsDep) {
    'use strict';

    var CANVAS_YX = 'canvas-compare-yx';
    var CANVAS_YT = 'canvas-compare-yt';
    var HIT_RADIUS = 22;
    var WINDOW_EPS = 1e-9;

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

    function resolveCanvases(canvases) {
      if (!canvases) {
        return { yx: null, yt: null };
      }
      if (Array.isArray(canvases)) {
        var foundYx = null;
        var foundYt = null;
        for (var i = 0; i < canvases.length; i += 1) {
          var el = canvases[i];
          if (!el) continue;
          if (el.id === CANVAS_YX) foundYx = el;
          else if (el.id === CANVAS_YT) foundYt = el;
        }
        return {
          yx: foundYx || canvases[0] || null,
          yt: foundYt || canvases[1] || null
        };
      }
      if (typeof canvases.getContext === 'function') {
        return canvases.id === CANVAS_YT ? { yx: null, yt: canvases } : { yx: canvases, yt: null };
      }
      return {
        yx: canvases[CANVAS_YX] || canvases.yx || canvases.compareYx || canvases.top || null,
        yt: canvases[CANVAS_YT] || canvases.yt || canvases.compareYt || canvases.bottom || null
      };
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
      var src = rootObj.compare && typeof rootObj.compare === 'object' ? rootObj.compare : rootObj;
      var waveParams = Physics.sanitizeWaveParams(src);
      var derived = Physics.computeWaveDerived(waveParams);

      var tCandidate = Physics.toFiniteNumber(rootObj.t);
      if (tCandidate === null) {
        tCandidate = Physics.toFiniteNumber(src.t);
      }
      var t0 = tCandidate !== null ? tCandidate : 0;

      var rawXP = src.xP !== undefined ? src.xP : src.probeX;
      var xP = Physics.clampParam(rawXP, 0, waveParams.domainLength, Math.min(2.0, waveParams.domainLength));
      var xQ = Physics.clampParam(src.xQ, 0, waveParams.domainLength, Math.min(4.0, waveParams.domainLength));

      return {
        waveParams: waveParams,
        derived: derived,
        t0: t0,
        xP: xP,
        xQ: xQ,
        showMicroshift: src.showMicroshift !== undefined ? Boolean(src.showMicroshift) : true,
        showSameSide: Boolean(src.showSameSide),
        showSlope: Boolean(src.showSlope),
        showQ: Boolean(src.showQ),
        projectionMode: Boolean((layout && layout.projectionMode) || rootObj.projectionMode)
      };
    }

    // Shared deterministic vertical geometry ensuring 0.0 px y_P delta between top & bottom canvases
    function computePlotGeometry(cssW, cssH, amplitude, projectionMode, CU) {
      var compact = cssW < 460;
      var short = cssH < 200;
      var padLeft = compact ? 40 : projectionMode ? 54 : 48;
      var padRight = compact ? 22 : projectionMode ? 34 : 28;
      var padTop = short ? 32 : projectionMode ? 42 : 36;
      var padBottom = short ? 26 : projectionMode ? 34 : 30;

      var plotW = Math.max(40, cssW - padLeft - padRight);
      var plotH = Math.max(40, cssH - padTop - padBottom);
      var plotRect = { x: padLeft, y: padTop, w: plotW, h: plotH };

      var yMax = Math.max(amplitude * 1.42, amplitude + 0.9);
      var yScale = CU.createLinearScale(-yMax, yMax, plotRect.y + plotRect.h, plotRect.y);

      return {
        compact: compact,
        short: short,
        plotRect: plotRect,
        yMax: yMax,
        yScale: yScale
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

    function findWavelengthPair(derived, t0, Physics) {
      var L = derived.domainLength;
      var lam = derived.wavelength;
      if (lam > L + 1e-9) {
        return null;
      }
      var k = derived.k;
      var d = derived.direction;
      var tMod = Physics.wrapTimeToPeriod(t0, derived.period);
      var sourceXMod = Physics.wrapTimeToPeriod(derived.sourceX, lam);
      var phiBase = derived.waveMode === 'causal'
        ? derived.omega * tMod + d * k * sourceXMod + derived.effectivePhi0
        : derived.omega * tMod + derived.effectivePhi0;

      // Priority: consecutive crests (pi/2) -> troughs (3pi/2) -> upward zero-crossings (0)
      var targets = [Physics.CONSTANTS.HALF_PI, 1.5 * Math.PI, 0];
      for (var ti = 0; ti < targets.length; ti += 1) {
        var xRaw = (d * (phiBase - targets[ti])) / k;
        var xBase = ((xRaw % lam) + lam) % lam;
        if (xBase + lam <= L + 1e-9) {
          return { x1: xBase, x2: Math.min(L, xBase + lam) };
        }
      }
      var fx1 = Math.max(0, 0.5 * (L - lam));
      return { x1: fx1, x2: Math.min(L, fx1 + lam) };
    }

    function computeTimeWindow(t0, period) {
      var windowSpan = 2 * period;
      var pageIdx = Math.floor((t0 + WINDOW_EPS) / windowSpan);
      var tStart = pageIdx * windowSpan;
      if (tStart === 0) tStart = 0;
      var tEnd = (pageIdx + 1) * windowSpan;
      if (tEnd === 0) tEnd = 0;
      return { pageIdx: pageIdx, tStart: tStart, tEnd: tEnd, windowSpan: windowSpan };
    }

    function quantizeWindowTime(tRaw, tStart, tEnd, period, CU) {
      var windowSpan = 2 * period;
      var pageIdx = Math.floor((tStart + WINDOW_EPS) / windowSpan);

      // Smallest 3-decimal value m/1000 strictly satisfying tMinSafe >= tStart AND page(tMinSafe) === pageIdx
      var mMin = Math.ceil((tStart - 0.5 * WINDOW_EPS) * 1000);
      var tMinSafe = mMin === 0 ? 0 : mMin / 1000;
      for (var i = 0; i < 3; i += 1) {
        if (tMinSafe >= tStart && Math.floor((tMinSafe + WINDOW_EPS) / windowSpan) >= pageIdx) {
          break;
        }
        mMin += 1;
        tMinSafe = mMin === 0 ? 0 : mMin / 1000;
      }

      // Largest 3-decimal value m/1000 strictly satisfying tMaxSafe < tEnd AND page(tMaxSafe) === pageIdx
      var rightEps = Math.max(0.001, 1e-3 * period);
      var mMax = Math.floor((tEnd - rightEps) * 1000);
      var tMaxSafe = mMax === 0 ? 0 : mMax / 1000;
      for (var j = 0; j < 3; j += 1) {
        if (tMaxSafe < tEnd && Math.floor((tMaxSafe + WINDOW_EPS) / windowSpan) <= pageIdx) {
          break;
        }
        mMax -= 1;
        tMaxSafe = mMax === 0 ? 0 : mMax / 1000;
      }
      if (tMaxSafe < tMinSafe) {
        tMaxSafe = tMinSafe;
      }

      var tQuant = Number.isFinite(tRaw) ? Math.round(tRaw * 1000) / 1000 : tMinSafe;
      var tClamped = CU.clamp(tQuant, tMinSafe, tMaxSafe);
      return tClamped === 0 ? 0 : tClamped;
    }

    function measureLabelBox(ctx, spec, opts, CU) {
      if (typeof CU.measureMathLabel === 'function') {
        return CU.measureMathLabel(ctx, spec, opts);
      }
      return { width: 24, height: 16, minTop: -12, padY: 1.5 };
    }

    function computeCandidateRect(cand, meas, bounds, CU) {
      var w = meas && Number.isFinite(meas.width) && meas.width > 0 ? meas.width : 24;
      var h = meas && Number.isFinite(meas.height) && meas.height > 0 ? meas.height : 16;
      var rw = Math.max(0.1, Math.round(w * 10) / 10);
      var rh = Math.max(0.1, Math.round(h * 10) / 10);
      var align = cand.align || 'left';
      var baseline = cand.baseline || 'alphabetic';
      var boxX = cand.x;
      if (align === 'center') {
        boxX = cand.x - w / 2;
      } else if (align === 'right') {
        boxX = cand.x - w;
      }
      var boxY;
      if (baseline === 'top') {
        boxY = cand.y;
      } else if (baseline === 'middle') {
        boxY = cand.y - h / 2;
      } else if (baseline === 'bottom') {
        boxY = cand.y - h;
      } else {
        var minTop = meas && Number.isFinite(meas.minTop) ? meas.minTop : -h * 0.78;
        var padY = meas && Number.isFinite(meas.padY) ? meas.padY : 0;
        boxY = cand.y + minTop - padY;
      }
      if (bounds && Number.isFinite(bounds.w) && Number.isFinite(bounds.h)) {
        var pad = Number.isFinite(bounds.pad) ? bounds.pad : 4;
        var minX = (Number.isFinite(bounds.x) ? bounds.x : 0) + pad;
        var minY = (Number.isFinite(bounds.y) ? bounds.y : 0) + pad;
        var maxX = (Number.isFinite(bounds.x) ? bounds.x : 0) + bounds.w - pad;
        var maxY = (Number.isFinite(bounds.y) ? bounds.y : 0) + bounds.h - pad;
        boxX = CU.clamp(boxX, minX, Math.max(minX, maxX - rw));
        boxY = CU.clamp(boxY, minY, Math.max(minY, maxY - rh));
      }
      var sx = Math.round(boxX * 10) / 10;
      var sy = Math.round(boxY * 10) / 10;
      if (bounds && Number.isFinite(bounds.w) && Number.isFinite(bounds.h)) {
        var bPad = Number.isFinite(bounds.pad) ? bounds.pad : 4;
        var bMinX = (Number.isFinite(bounds.x) ? bounds.x : 0) + bPad;
        var bMinY = (Number.isFinite(bounds.y) ? bounds.y : 0) + bPad;
        var bMaxX = (Number.isFinite(bounds.x) ? bounds.x : 0) + bounds.w - bPad;
        var bMaxY = (Number.isFinite(bounds.y) ? bounds.y : 0) + bounds.h - bPad;
        if (sx + rw > bMaxX && sx - 0.1 >= bMinX) sx = Math.round((sx - 0.1) * 10) / 10;
        if (sx < bMinX && sx + 0.1 + rw <= bMaxX) sx = Math.round((sx + 0.1) * 10) / 10;
        if (sy + rh > bMaxY && sy - 0.1 >= bMinY) sy = Math.round((sy - 0.1) * 10) / 10;
        if (sy < bMinY && sy + 0.1 + rh <= bMaxY) sy = Math.round((sy + 0.1) * 10) / 10;
      }
      return { x: sx, y: sy, w: rw, h: rh };
    }

    function rectOverlapArea(a, b, pad) {
      if (!a || !b) {
        return 0;
      }
      var p = Number.isFinite(pad) ? pad : 0;
      var ox = Math.max(0, Math.min(a.x + a.w + p, b.x + b.w) - Math.max(a.x - p, b.x));
      var oy = Math.max(0, Math.min(a.y + a.h + p, b.y + b.h) - Math.max(a.y - p, b.y));
      return ox * oy;
    }

    function sumHazardOverlap(box, hazards, pad) {
      var total = 0;
      for (var i = 0; i < hazards.length; i += 1) {
        if (hazards[i]) {
          total += rectOverlapArea(box, hazards[i], pad);
        }
      }
      return total;
    }

    function buildHazardClearCandidates(rawCands, meas, hazards, bounds, tracker, CU, opts) {
      var o = opts || {};
      var margin = Number.isFinite(o.margin) ? o.margin : 2;
      var hazardPad = Number.isFinite(o.hazardPad) ? o.hazardPad : 0.5;
      var searchLocal = o.searchLocal !== false;
      var strictZeroHazard = o.strictZeroHazard !== false;
      var canCheckTracker = Boolean(tracker && typeof tracker.overlaps === 'function');
      var canCheckOob = Boolean(tracker && typeof tracker.isOutOfBounds === 'function');

      var scored = [];
      for (var i = 0; i < rawCands.length; i += 1) {
        var c = rawCands[i];
        if (!c || !Number.isFinite(c.x) || !Number.isFinite(c.y)) {
          continue;
        }
        var box = computeCandidateRect(c, meas, bounds, CU);
        var oob = canCheckOob ? tracker.isOutOfBounds(box, bounds) : false;
        var trOverlap = canCheckTracker ? tracker.overlaps(box, margin) : false;
        var hArea = sumHazardOverlap(box, hazards, hazardPad);
        var hAreaTight = hArea > 0 ? sumHazardOverlap(box, hazards, 0) : 0;
        scored.push({
          cand: c,
          box: box,
          oob: oob,
          trOverlap: trOverlap,
          hArea: hArea,
          hAreaTight: hAreaTight,
          idx: i
        });
      }

      scored.sort(function (a, b) {
        var za = a.hAreaTight === 0 ? 0 : 1;
        var zb = b.hAreaTight === 0 ? 0 : 1;
        if (za !== zb) return za - zb;
        var pa = a.hArea === 0 ? 0 : 1;
        var pb = b.hArea === 0 ? 0 : 1;
        if (pa !== pb) return pa - pb;
        if (Math.abs(a.hArea - b.hArea) > 1e-6) return a.hArea - b.hArea;
        return a.idx - b.idx;
      });

      var clearList = [];
      var hasClearFreeSpot = false;
      for (var j = 0; j < scored.length; j += 1) {
        var item = scored[j];
        if (item.hAreaTight === 0) {
          clearList.push(item.cand);
          if (!item.oob && !item.trOverlap) {
            hasClearFreeSpot = true;
          }
        }
      }

      if (!hasClearFreeSpot && searchLocal && scored.length > 0 && bounds) {
        var anchorBox = scored[0].box;
        var stepX = Math.max(8, Math.min(18, anchorBox.w * 0.55));
        var stepY = Math.max(6, Math.min(14, anchorBox.h * 0.55));
        var maxRing = Number.isFinite(o.maxRing) ? o.maxRing : 6;
        var padPasses = hazardPad > 0 ? [hazardPad, 0] : [0];
        var bestFound = null;

        for (var pi = 0; pi < padPasses.length && !bestFound; pi += 1) {
          var curPad = padPasses[pi];
          var bestDistSq = Infinity;
          for (var ring = 1; ring <= maxRing && !bestFound; ring += 1) {
            for (var iy = -ring; iy <= ring; iy += 1) {
              for (var ix = -ring; ix <= ring; ix += 1) {
                if (Math.max(Math.abs(ix), Math.abs(iy)) !== ring) {
                  continue;
                }
                var nCand = {
                  x: anchorBox.x + ix * stepX,
                  y: anchorBox.y + iy * stepY,
                  align: 'left',
                  baseline: 'top'
                };
                var nBox = computeCandidateRect(nCand, meas, bounds, CU);
                if (canCheckOob && tracker.isOutOfBounds(nBox, bounds)) continue;
                if (canCheckTracker && tracker.overlaps(nBox, margin)) continue;
                if (sumHazardOverlap(nBox, hazards, curPad) > 0) continue;
                var d2 = (nBox.x - anchorBox.x) * (nBox.x - anchorBox.x) + (nBox.y - anchorBox.y) * (nBox.y - anchorBox.y);
                if (d2 < bestDistSq) {
                  bestDistSq = d2;
                  bestFound = { x: nBox.x, y: nBox.y, align: 'left', baseline: 'top' };
                }
              }
            }
          }
        }

        if (bestFound) {
          clearList.push(bestFound);
          hasClearFreeSpot = true;
        }
      }

      if (!strictZeroHazard || clearList.length === 0) {
        for (var k = 0; k < scored.length; k += 1) {
          if (scored[k].hAreaTight > 0) {
            clearList.push(scored[k].cand);
          }
        }
      }

      return {
        candidates: clearList.length > 0 ? clearList : rawCands,
        hasClearFreeSpot: hasClearFreeSpot
      };
    }

    function drawHazardClearLabel(ctx, spec, rawCands, drawOpts, hazards, tracker, bounds, CU, searchOpts) {
      var meas = measureLabelBox(ctx, spec, drawOpts, CU);
      var res = buildHazardClearCandidates(rawCands, meas, hazards, bounds, tracker, CU, searchOpts);
      var finalOpts = Object.assign({}, drawOpts, {
        candidates: res.candidates,
        allowNudge: false,
        skipIfBlocked: true,
        labelTracker: tracker,
        bounds: bounds
      });
      var anchor = res.candidates[0];
      return CU.drawMathLabel(ctx, spec, anchor.x, anchor.y, finalOpts);
    }

    // Minimal numeric-only closure state
    var lastLayout = {
      yx: null,
      yt: null
    };
    var dragState = {
      active: false,
      canvasId: null,
      target: null,
      lockedTimeWindow: null
    };

    function renderYX(canvas, s, setupOpts, Physics, CU) {
      var canvasId = (canvas && canvas.id) || CANVAS_YX;
      if (!canvas) {
        lastLayout.yx = null;
        if (dragState.canvasId === CANVAS_YX) {
          dragState.active = false;
          dragState.canvasId = null;
          dragState.target = null;
        }
        return {
          metric: { id: canvasId, cssWidth: 0, cssHeight: 0, pixelWidth: 0, pixelHeight: 0, dpr: 1, skipped: true, labelBoxes: [] },
          hit: null,
          pY: null
        };
      }

      var setup = CU.setupHiDPICanvas(canvas, setupOpts);
      if (setup.skipped) {
        lastLayout.yx = null;
        if (dragState.canvasId === CANVAS_YX) {
          dragState.active = false;
          dragState.canvasId = null;
          dragState.target = null;
        }
        return {
          metric: {
            id: canvasId,
            cssWidth: setup.cssWidth,
            cssHeight: setup.cssHeight,
            pixelWidth: 0,
            pixelHeight: 0,
            dpr: setup.dpr,
            skipped: true,
            labelBoxes: []
          },
          hit: null,
          pY: null
        };
      }

      var ctx = setup.ctx;
      var cssW = setup.cssWidth;
      var cssH = setup.cssHeight;
      var params = s.waveParams;
      var derived = s.derived;
      var L = derived.domainLength;
      var d = derived.direction;
      var A = params.amplitude;
      var t0 = s.t0;
      var projectionMode = s.projectionMode;
      var COLORS = CU.COLORS;
      var STROKES = CU.STROKES;

      var geom = computePlotGeometry(cssW, cssH, A, projectionMode, CU);
      var compact = geom.compact;
      var plotRect = geom.plotRect;
      var yScale = geom.yScale;
      var zeroY = yScale(0);
      var scale = CU.getVisualScale({ cssWidth: cssW, projectionMode: projectionMode, compact: compact });
      var xScale = CU.createLinearScale(0, L, plotRect.x, plotRect.x + plotRect.w);
      var labelBounds = { x: 0, y: 0, w: cssW, h: cssH, pad: 4 };
      var tracker = CU.createLabelTracker(labelBounds);

      // 1. Grid & Axes
      var xStep = CU.niceStep(L, compact ? 5 : 10);
      var xTicks = buildXTicks(L, xStep, CU);
      var yGridTicks = [
        { value: -A, major: true },
        { value: -A / 2, major: false },
        { value: 0, major: true },
        { value: A / 2, major: false },
        { value: A, major: true }
      ];
      var yAxisTicks = [
        { value: A, label: CU.formatTickNumber(A) },
        { value: -A, label: '-' + CU.formatTickNumber(A) }
      ];

      CU.drawGrid(ctx, plotRect, xTicks, yGridTicks, { xScale: xScale, yScale: yScale });
      CU.drawAxes(ctx, plotRect, {
        xScale: xScale,
        yScale: yScale,
        originX: plotRect.x,
        originY: zeroY,
        xExtendNeg: 4,
        xExtendPos: compact ? 10 : 12,
        yExtendNeg: 4,
        yExtendPos: compact ? 8 : 10,
        xTicks: xTicks,
        yTicks: yAxisTicks,
        xLabel: null,
        yLabel: null,
        originLabel: '',
        fontSize: compact ? 10 : 11,
        labelTracker: tracker,
        bounds: labelBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      // Top-left graph title badge text & top-right global propagation arrow geometry (labels deferred to Phase 2)
      var yxTitle = compact
        ? '波形图 y-x'
        : '波形图 y-x（t_0 = ' + t0.toFixed(2) + ' {rm:s} 空间快照）';
      var propHeadY = Math.max(13, plotRect.y - 16);
      var propArrowW = compact ? 26 : 36;
      var propRightX = plotRect.x + plotRect.w - 4;
      var propLeftX = propRightX - propArrowW;
      CU.drawArrow(ctx, d > 0 ? propLeftX : propRightX, propHeadY, d > 0 ? propRightX : propLeftX, propHeadY, {
        color: COLORS.navy,
        lineWidth: 2.0,
        headLength: compact ? 6.5 : 8,
        headWidth: compact ? 4.5 : 5.4,
        label: null,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });
      var propLblSpec = compact
        ? { sym: 'v', sub: '波', vec: true }
        : [{ sym: 'v', sub: '波', vec: true }, { text: d > 0 ? ' 向右' : ' 向左', italic: false }];

      // 2. Sample spatial waveform (>= 48 samples / λ_min up to 4000 samples)
      var numSamples = Math.max(260, Math.min(4000, Math.ceil((48 * L) / derived.wavelength) + 1));
      var waveSamples = Physics.sampleWaveProfile(params, 0, L, t0, numSamples);
      var pNow = Physics.computeWaveParticle(params, s.xP, t0);
      var pxP = xScale(s.xP);
      var pyP = yScale(pNow.y);

      // 3. Overlay 3 Geometry: showSlope (上下坡法: m = d * dyDx; m > 0 uphill -> down; m < 0 downhill -> up)
      if (s.showSlope) {
        var upPts = [];
        var downPts = [];
        for (var si = 0; si < waveSamples.length - 1; si += 1) {
          var s0 = waveSamples[si];
          var s1 = waveSamples[si + 1];
          var midSlope = d * 0.5 * (s0.dyDx + s1.dyDx);
          var p0 = [xScale(s0.x), yScale(s0.y)];
          var p1 = [xScale(s1.x), yScale(s1.y)];
          if (midSlope > 1e-6) {
            if (upPts.length > 0 && upPts[upPts.length - 1][0] !== p0[0]) {
              upPts.push([NaN, NaN]);
            }
            if (upPts.length === 0 || Number.isNaN(upPts[upPts.length - 1][0])) {
              upPts.push(p0);
            }
            upPts.push(p1);
          } else if (midSlope < -1e-6) {
            if (downPts.length > 0 && downPts[downPts.length - 1][0] !== p0[0]) {
              downPts.push([NaN, NaN]);
            }
            if (downPts.length === 0 || Number.isNaN(downPts[downPts.length - 1][0])) {
              downPts.push(p0);
            }
            downPts.push(p1);
          }
        }
        if (upPts.length >= 2) {
          CU.drawCurve(ctx, upPts, { color: COLORS.crimsonTint, lineWidth: 6.5, clipRect: plotRect });
          CU.drawCurve(ctx, upPts, { color: COLORS.crimson, lineWidth: 2.5, clipRect: plotRect });
        }
        if (downPts.length >= 2) {
          CU.drawCurve(ctx, downPts, { color: COLORS.blueTint, lineWidth: 6.5, clipRect: plotRect });
          CU.drawCurve(ctx, downPts, { color: COLORS.blue, lineWidth: 2.5, clipRect: plotRect });
        }
      }

      // 4. Main Spatial Wave Curve
      var wavePxPts = [];
      for (var wi = 0; wi < waveSamples.length; wi += 1) {
        wavePxPts.push([xScale(waveSamples[wi].x), yScale(waveSamples[wi].y)]);
      }
      CU.drawCurve(ctx, wavePxPts, {
        color: COLORS.wavePrimary,
        lineWidth: s.showSlope ? 1.45 : STROKES.curve * Math.min(scale, 1.15),
        fillColor: s.showSlope ? null : 'rgba(37, 99, 235, 0.065)',
        fillBaselineY: zeroY,
        clipRect: plotRect
      });

      // 5. Overlay 1 Geometry: showMicroshift (微平移法 with Crest/Trough & Near-Crest Overshoot Guard!)
      var pendingMicroshiftVel = null;
      if (s.showMicroshift) {
        var dtGhost = 0.06 * derived.period;
        var ghostSamples = Physics.sampleWaveProfile(params, 0, L, t0 + dtGhost, numSamples);
        var ghostPxPts = [];
        for (var gi = 0; gi < ghostSamples.length; gi += 1) {
          ghostPxPts.push([xScale(ghostSamples[gi].x), yScale(ghostSamples[gi].y)]);
        }
        CU.drawCurve(ctx, ghostPxPts, {
          color: COLORS.waveGhost,
          lineWidth: STROKES.curveSecondary * Math.min(scale, 1.12),
          dash: STROKES.dashGhost,
          alpha: 0.85,
          clipRect: plotRect
        });

        var pGhost = Physics.computeWaveParticle(params, s.xP, t0 + dtGhost);
        var pyGhost = yScale(pGhost.y);

        if (!pNow.active || pNow.motionDirection === 'rest') {
          // Strict rest guard: hollow ghost dot only, NO misleading motion arrow
          CU.drawParticle(ctx, pxP, pyGhost, {
            radius: 3.6,
            fill: COLORS.white,
            stroke: COLORS.waveGhost,
            strokeWidth: 1.6,
            halo: false,
            label: null
          });
        } else {
          var sameDir = (pGhost.y - pNow.y) * pNow.vy > 0;
          var vySign = pNow.vy > 0 ? 1 : -1;
          var targetTipY;
          if (sameDir) {
            CU.drawParticle(ctx, pxP, pyGhost, {
              radius: 3.4,
              fill: COLORS.white,
              stroke: COLORS.velocity,
              strokeWidth: 1.6,
              halo: false,
              label: null
            });
            var rawDy = pyGhost - pyP;
            targetTipY = Math.abs(rawDy) < 14 ? pyP - vySign * 16 : pyGhost;
          } else {
            // Near-crest overshoot band: strictly align arrow with instantaneous vy direction
            targetTipY = pyP - vySign * 16;
          }
          // Skip duplicate vertical velocity shaft when showSameSide is already drawing {vec:v}_P
          if (!s.showSameSide) {
            targetTipY = CU.clamp(targetTipY, plotRect.y + 6, plotRect.y + plotRect.h - 6);
            CU.drawArrow(ctx, pxP, pyP, pxP, targetTipY, {
              color: COLORS.velocity,
              lineWidth: 2.1,
              label: null,
              projectionMode: projectionMode,
              compact: compact,
              scale: scale
            });
            pendingMicroshiftVel = { tipY: targetTipY };
          }
        }
      }

      // 6. Wavelength Bracket Geometry λ = vT (label deferred to foreground)
      var lam = derived.wavelength;
      var bracketY = plotRect.y + 8;
      var pendingLamLabel = null;
      if (lam <= L + 1e-9) {
        var lamPair = findWavelengthPair(derived, t0, Physics);
        if (lamPair) {
          var lx1 = xScale(lamPair.x1);
          var lx2 = xScale(lamPair.x2);
          var lamSpanPx = lx2 - lx1;
          var lamLabelSpec = compact
            ? [{ sym: 'λ' }, { text: ' = ' + lam.toFixed(1) + ' m', italic: false }]
            : [
                { sym: 'λ' },
                { text: ' = ', italic: false },
                { sym: 'vT' },
                { text: ' = ' + lam.toFixed(2) + ' m', italic: false }
              ];
          if (lamSpanPx >= 24) {
            CU.drawDimensionBracket(ctx, lx1, bracketY, lx2, bracketY, null, {
              color: COLORS.navy,
              lineWidth: 1.15,
              tickSize: 4,
              projectionMode: projectionMode,
              compact: compact,
              scale: scale
            });
            pendingLamLabel = { kind: 'bracket', spec: lamLabelSpec, cx: (lx1 + lx2) / 2, y: bracketY };
          } else {
            pendingLamLabel = { kind: 'pill', spec: lamLabelSpec };
          }
        }
      } else if (lam <= 2 * L + 1e-9) {
        var halfLam = 0.5 * lam;
        var hx1 = xScale(Math.max(0, 0.5 * (L - halfLam)));
        var hx2 = xScale(Math.min(L, 0.5 * (L + halfLam)));
        CU.drawDimensionBracket(ctx, hx1, bracketY, hx2, bracketY, null, {
          color: COLORS.navy,
          lineWidth: 1.15,
          tickSize: 4,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
        pendingLamLabel = {
          kind: 'bracket',
          spec: [{ sym: 'λ' }, { text: '/2 = ' + halfLam.toFixed(1) + ' m', italic: false }],
          cx: (hx1 + hx2) / 2,
          y: bracketY
        };
      } else {
        pendingLamLabel = {
          kind: 'pill',
          spec: [{ sym: 'λ' }, { text: ' = ' + lam.toFixed(1) + ' m (> ', italic: false }, { sym: 'L' }, { text: ')', italic: false }]
        };
      }

      // 7. Overlay 2 Geometry: showSameSide (同侧法 — strictly hidden at motionDirection === 'rest')
      var pendingSameSide = null;
      if (s.showSameSide && pNow.active && pNow.motionDirection !== 'rest') {
        var vibSign = pNow.vy > 0 ? 1 : -1;
        var vibLen = Math.max(18, (compact ? 26 : 36) * (Math.abs(pNow.vy) / Math.max(1e-6, derived.vMax)));
        var vyTipY = CU.clamp(pyP - vibSign * vibLen, plotRect.y + 6, plotRect.y + plotRect.h - 6);
        var propLen = compact ? 24 : 34;
        var availX = d > 0 ? plotRect.x + plotRect.w - 6 - pxP : pxP - plotRect.x - 6;
        var availCanvasX = d > 0 ? cssW - 6 - pxP : pxP - 6;

        var propStartX = pxP;
        var propStartY = pyP;
        var propEndX;
        var drawWedge = false;
        if (availX >= 14) {
          var dPhiCross = Physics.normalizeAngle(2 * pNow.wrappedPhase - Math.PI);
          var crossPx = dPhiCross > 1e-6 ? (dPhiCross / derived.k) * (plotRect.w / L) : Infinity;
          var inwardPropLen = crossPx >= 14
            ? Math.min(propLen, crossPx - 2)
            : Math.min(propLen, Math.max(6, crossPx * 0.82));
          propEndX = pxP + d * Math.min(inwardPropLen, availX);
          drawWedge = true;
        } else if (availCanvasX >= 16) {
          // Domain-edge exact 同侧法: extend v_波 into the open canvas margin directly from P so both vectors share P & stay strictly on the SAME side of the curve!
          propEndX = pxP + d * Math.min(propLen, availCanvasX);
          drawWedge = true;
        } else {
          // Ultra-tight canvas fallback: evaluate actual curve envelope across the shifted span and place v_波 strictly on the vibSign side
          if (d > 0) {
            propEndX = plotRect.x + plotRect.w - 6;
            propStartX = Math.max(plotRect.x + 6, propEndX - 20);
          } else {
            propEndX = plotRect.x + 6;
            propStartX = Math.min(plotRect.x + plotRect.w - 6, propEndX + 20);
          }
          var xSpanStart = xScale.invert(propStartX);
          var xSpanMid = xScale.invert(0.5 * (propStartX + propEndX));
          var xSpanEnd = xScale.invert(propEndX);
          var yCurve1 = yScale(Physics.computeWaveParticle(params, xSpanStart, t0).y);
          var yCurve2 = yScale(Physics.computeWaveParticle(params, xSpanMid, t0).y);
          var yCurve3 = yScale(Physics.computeWaveParticle(params, xSpanEnd, t0).y);
          if (vibSign > 0) {
            propStartY = CU.clamp(Math.min(pyP, yCurve1, yCurve2, yCurve3) - 10, plotRect.y + 8, plotRect.y + plotRect.h - 8);
          } else {
            propStartY = CU.clamp(Math.max(pyP, yCurve1, yCurve2, yCurve3) + 10, plotRect.y + 8, plotRect.y + plotRect.h - 8);
          }
        }

        if (drawWedge) {
          var wedgeR = Math.min(13, Math.max(7, Math.abs(propEndX - propStartX) * 0.65));
          ctx.save();
          ctx.fillStyle = 'rgba(37, 99, 235, 0.14)';
          ctx.beginPath();
          ctx.moveTo(pxP, pyP);
          var aH = d > 0 ? 0 : Math.PI;
          var aV = vibSign > 0 ? -Math.PI / 2 : Math.PI / 2;
          var ccw = (d > 0 && vibSign > 0) || (d < 0 && vibSign < 0);
          ctx.arc(pxP, pyP, wedgeR, aH, aV, ccw);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        CU.drawArrow(ctx, propStartX, propStartY, propEndX, propStartY, {
          color: COLORS.navy,
          lineWidth: 2.0,
          headLength: 7.5,
          headWidth: 5.0,
          label: null,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
        CU.drawArrow(ctx, pxP, pyP, pxP, vyTipY, {
          color: COLORS.velocity,
          lineWidth: 2.2,
          label: null,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });

        pendingSameSide = {
          propStartX: propStartX,
          propEndX: propEndX,
          propStartY: propStartY,
          vibSign: vibSign,
          vyTipY: vyTipY
        };
      }

      // 8. Particle P Projection Guides, Fallback Velocity Arrow & Marker
      CU.drawDashedGuide(ctx, pxP, zeroY, pxP, pyP, {
        color: COLORS.amberDark,
        lineWidth: 1.2,
        dash: [4, 3],
        alpha: 0.72
      });
      // Horizontal y-match linkage guide to y-axis + amber tick mark
      CU.drawDashedGuide(ctx, plotRect.x, pyP, pxP, pyP, {
        color: COLORS.amber,
        lineWidth: 1.1,
        dash: [3, 3],
        alpha: 0.75
      });
      ctx.save();
      ctx.strokeStyle = COLORS.amberDark;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(plotRect.x - 4, pyP);
      ctx.lineTo(plotRect.x + 4, pyP);
      ctx.stroke();
      ctx.restore();

      // Fallback clean velocity arrow when neither microshift nor same-side already drew one
      var pendingFallbackVel = null;
      if (!s.showSameSide && !s.showMicroshift && pNow.active && pNow.motionDirection !== 'rest') {
        var fbLen = Math.max(16, (compact ? 24 : 34) * (Math.abs(pNow.vy) / Math.max(1e-6, derived.vMax)));
        var fbTipY = CU.clamp(pyP - (pNow.vy > 0 ? 1 : -1) * fbLen, plotRect.y + 6, plotRect.y + plotRect.h - 6);
        CU.drawArrow(ctx, pxP, pyP, pxP, fbTipY, {
          color: COLORS.velocity,
          lineWidth: 2.1,
          label: null,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
        pendingFallbackVel = { tipY: fbTipY };
      }

      CU.drawParticle(ctx, pxP, pyP, {
        variant: 'P',
        label: null,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      // 9. Optional Comparison Particle Q Geometry & Teal P-Q Dimension Bracket
      var hitQ = null;
      var pendingQ = null;
      if (s.showQ) {
        var qNow = Physics.computeWaveParticle(params, s.xQ, t0);
        var pxQ = xScale(s.xQ);
        var pyQ = yScale(qNow.y);
        var phaseRel = Physics.computePhaseRelation(s.xP, s.xQ, derived.wavelength);

        CU.drawDashedGuide(ctx, pxQ, zeroY, pxQ, pyQ, {
          color: COLORS.teal,
          lineWidth: 1.2,
          dash: [4, 3],
          alpha: 0.75
        });
        CU.drawParticle(ctx, pxQ, pyQ, {
          variant: 'Q',
          label: null,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });

        var pqSpan = Math.abs(pxQ - pxP);
        if (pqSpan >= 8) {
          var connY = plotRect.y + plotRect.h - 10;
          CU.drawDimensionBracket(ctx, Math.min(pxP, pxQ), connY, Math.max(pxP, pxQ), connY, null, {
            color: COLORS.teal,
            lineWidth: 1.1,
            tickSize: 3.5,
            headLength: 5.5,
            headWidth: 3.8,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          });
        }

        hitQ = { x: pxQ, y: pyQ, radius: compact ? 6 : 7 };
        pendingQ = { pxQ: pxQ, pyQ: pyQ, phaseRel: phaseRel };
      }

      // 10. ALL Foreground Labels Drawn Strictly ON TOP of Curves, Arrows & Brackets!
      // Build exact geometry hazard rects for P, v_P, v_波, and header propagation arrow so ZERO labels occlude them
      var edgePad = labelBounds.pad || 4;
      var pRad = projectionMode ? 8.5 : 8.0;
      var pDotRect = { x: pxP - pRad, y: pyP - pRad, w: 2 * pRad, h: 2 * pRad };
      var activeVelTipY = pendingSameSide
        ? pendingSameSide.vyTipY
        : pendingFallbackVel
          ? pendingFallbackVel.tipY
          : pendingMicroshiftVel
            ? pendingMicroshiftVel.tipY
            : null;
      var vPRect = activeVelTipY !== null
        ? {
            x: pxP - 5.5,
            y: Math.min(pyP, activeVelTipY) - 2,
            w: 11,
            h: Math.abs(activeVelTipY - pyP) + 4
          }
        : null;
      var vWaveRect = pendingSameSide
        ? {
            x: Math.min(pendingSameSide.propStartX, pendingSameSide.propEndX) - 2,
            y: pendingSameSide.propStartY - 5,
            w: Math.abs(pendingSameSide.propEndX - pendingSameSide.propStartX) + 4,
            h: 10
          }
        : null;
      var topPropArrowRect = { x: propLeftX - 2, y: propHeadY - 4, w: propArrowW + 4, h: 8 };
      var qDotRect = pendingQ
        ? { x: pendingQ.pxQ - 7, y: pendingQ.pyQ - 7, w: 14, h: 14 }
        : null;
      var arrowAndPHazards = [vWaveRect, vPRect, pDotRect, topPropArrowRect];
      var allFeatureHazards = [vWaveRect, vPRect, pDotRect, topPropArrowRect, qDotRect];

      // 10.0 Header title & global propagation label
      CU.drawMathLabel(ctx, yxTitle, plotRect.x, 4, {
        color: COLORS.navy,
        fontSize: compact ? 10.5 : 11.5,
        bold: true,
        align: 'left',
        baseline: 'top',
        bg: COLORS.labelBg,
        borderColor: COLORS.grid,
        padX: 5,
        padY: 1.5,
        allowNudge: false,
        skipIfBlocked: true,
        labelTracker: tracker,
        bounds: labelBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });
      drawHazardClearLabel(
        ctx,
        propLblSpec,
        [
          { x: propLeftX - 5, y: propHeadY, align: 'right', baseline: 'middle' },
          { x: propLeftX - 5, y: Math.max(4, propHeadY - 8), align: 'right', baseline: 'top' }
        ],
        {
          color: COLORS.navy,
          fontSize: compact ? 10.5 : 11.5,
          bold: true,
          bg: COLORS.labelBg,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        },
        arrowAndPHazards,
        tracker,
        labelBounds,
        CU,
        { strictZeroHazard: true, searchLocal: true, maxRing: 3 }
      );

      // 10a. Priority Hero Velocity Labels ({vec:v}_波 & {vec:v}_P) placed BEFORE edge axis labels so x / m & 'O' yield cleanly
      if (pendingSameSide) {
        var ss = pendingSameSide;
        var propFontSize = compact ? 10 : 11.5;
        var propDrawOpts = {
          color: COLORS.navy,
          fontSize: propFontSize,
          bold: true,
          bg: COLORS.labelBg,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        };
        var propMeas = measureLabelBox(ctx, '{vec:v}_波', propDrawOpts, CU);
        var inlineGap = 5;
        var inlineFits = d > 0
          ? ss.propEndX + inlineGap + propMeas.width <= cssW - edgePad - 0.5
          : ss.propEndX - inlineGap - propMeas.width >= edgePad + 0.5;
        var propMidX = 0.5 * (ss.propStartX + ss.propEndX);
        var vOff = projectionMode ? 11 : 10;
        var vAnchorX = inlineFits
          ? (d > 0
              ? Math.max(propMidX, ss.propStartX + 4 + propMeas.width * 0.5)
              : Math.min(propMidX, ss.propStartX - 4 - propMeas.width * 0.5))
          : d > 0
            ? cssW - edgePad
            : Math.min(ss.propStartX - 4, Math.max(edgePad + propMeas.width, propMidX + propMeas.width * 0.5));
        var vAlign = inlineFits ? 'center' : 'right';
        var sameSideClearsVP = d > 0
          ? cssW - edgePad - propMeas.width >= pxP + 6.5
          : edgePad + propMeas.width <= pxP - 6.5;

        var candSame = {
          x: vAnchorX,
          y: ss.propStartY - ss.vibSign * vOff,
          align: vAlign,
          baseline: ss.vibSign > 0 ? 'bottom' : 'top'
        };
        var candOpp = {
          x: vAnchorX,
          y: ss.propStartY + ss.vibSign * vOff,
          align: vAlign,
          baseline: ss.vibSign > 0 ? 'top' : 'bottom'
        };
        var candOppFar = {
          x: vAnchorX,
          y: ss.propStartY + ss.vibSign * (vOff + 5),
          align: vAlign,
          baseline: ss.vibSign > 0 ? 'top' : 'bottom'
        };
        var candInSame = {
          x: ss.propStartX - d * (pRad + 2.5),
          y: ss.propStartY - ss.vibSign * (vOff + 1),
          align: d > 0 ? 'right' : 'left',
          baseline: ss.vibSign > 0 ? 'bottom' : 'top'
        };
        var candInOpp = {
          x: ss.propStartX - d * (pRad + 2.5),
          y: ss.propStartY + ss.vibSign * (vOff + 1),
          align: d > 0 ? 'right' : 'left',
          baseline: ss.vibSign > 0 ? 'top' : 'bottom'
        };
        var candInMid = {
          x: ss.propStartX - d * (pRad + 3),
          y: ss.propStartY,
          align: d > 0 ? 'right' : 'left',
          baseline: 'middle'
        };
        var candEndSame = {
          x: ss.propEndX + d * inlineGap,
          y: ss.propStartY - ss.vibSign * vOff,
          align: d > 0 ? 'left' : 'right',
          baseline: ss.vibSign > 0 ? 'bottom' : 'top'
        };
        var candEndOpp = {
          x: ss.propEndX + d * inlineGap,
          y: ss.propStartY + ss.vibSign * vOff,
          align: d > 0 ? 'left' : 'right',
          baseline: ss.vibSign > 0 ? 'top' : 'bottom'
        };

        var propCandidates;
        if (inlineFits) {
          propCandidates = [
            { x: ss.propEndX + d * inlineGap, y: ss.propStartY, align: d > 0 ? 'left' : 'right', baseline: 'middle' },
            candSame,
            candOpp,
            candEndSame,
            candEndOpp,
            candInSame,
            candInOpp,
            candInMid
          ];
        } else if (sameSideClearsVP) {
          propCandidates = [candSame, candOpp, candOppFar, candInSame, candInOpp, candInMid];
        } else {
          propCandidates = [candOpp, candOppFar, candInOpp, candInMid, candInSame, candSame];
        }

        drawHazardClearLabel(
          ctx,
          '{vec:v}_波',
          propCandidates,
          propDrawOpts,
          arrowAndPHazards,
          tracker,
          labelBounds,
          CU,
          { strictZeroHazard: true, searchLocal: true, maxRing: 6 }
        );

        // Arrow-clear candidate selection for {vec:v}_P (strictly avoids v_波, v_P & P; zero blind nudging!)
        var vpFontSize = compact ? 10.5 : 11.5;
        var vpDrawOpts = {
          color: COLORS.velocity,
          fontSize: vpFontSize,
          bold: true,
          bg: COLORS.labelBg,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        };
        var vpMeas = measureLabelBox(ctx, '{vec:v}_P', vpDrawOpts, CU);
        var vpPrefDir = d > 0 ? -1 : 1;
        var vpPrefFits = vpPrefDir > 0
          ? pxP + 8 + vpMeas.width <= cssW - edgePad - 0.5
          : pxP - 8 - vpMeas.width >= edgePad + 0.5;
        var vpFirstDir = vpPrefFits ? vpPrefDir : -vpPrefDir;
        var vyDir = -ss.vibSign; // -1 pointing UP in canvas coords, +1 pointing DOWN
        var tipBaseline = vyDir < 0 ? 'bottom' : 'top';
        var oppTipBaseline = vyDir < 0 ? 'top' : 'bottom';
        var vpRawCands = [
          { x: pxP + vpFirstDir * 8, y: ss.vyTipY, align: vpFirstDir > 0 ? 'left' : 'right', baseline: 'middle' },
          { x: pxP + vpFirstDir * 8, y: ss.vyTipY + vyDir * 4, align: vpFirstDir > 0 ? 'left' : 'right', baseline: tipBaseline },
          { x: pxP, y: ss.vyTipY + vyDir * 5, align: 'center', baseline: tipBaseline },
          { x: pxP - vpFirstDir * 8, y: ss.vyTipY, align: vpFirstDir > 0 ? 'right' : 'left', baseline: 'middle' },
          { x: pxP - vpFirstDir * 8, y: ss.vyTipY + vyDir * 4, align: vpFirstDir > 0 ? 'right' : 'left', baseline: tipBaseline },
          { x: pxP + vpFirstDir * 9, y: 0.5 * (pyP + ss.vyTipY), align: vpFirstDir > 0 ? 'left' : 'right', baseline: 'middle' },
          { x: pxP - vpFirstDir * 9, y: 0.5 * (pyP + ss.vyTipY), align: vpFirstDir > 0 ? 'right' : 'left', baseline: 'middle' },
          { x: pxP + vpFirstDir * 8, y: ss.vyTipY + vyDir * 10, align: vpFirstDir > 0 ? 'left' : 'right', baseline: tipBaseline },
          { x: ss.propEndX + d * 6, y: ss.vyTipY, align: d > 0 ? 'left' : 'right', baseline: 'middle' },
          { x: ss.propEndX + d * 6, y: ss.vyTipY + vyDir * 4, align: d > 0 ? 'left' : 'right', baseline: tipBaseline },
          { x: pxP + vpFirstDir * 8, y: ss.propStartY + vyDir * (vOff + 1), align: vpFirstDir > 0 ? 'left' : 'right', baseline: tipBaseline },
          { x: pxP + vpFirstDir * 14, y: ss.vyTipY + vyDir * 4, align: vpFirstDir > 0 ? 'left' : 'right', baseline: tipBaseline },
          { x: pxP + vpFirstDir * 8, y: pyP - vyDir * (pRad + 3), align: vpFirstDir > 0 ? 'left' : 'right', baseline: oppTipBaseline }
        ];

        drawHazardClearLabel(
          ctx,
          '{vec:v}_P',
          vpRawCands,
          vpDrawOpts,
          arrowAndPHazards,
          tracker,
          labelBounds,
          CU,
          { strictZeroHazard: true, searchLocal: true, maxRing: 6 }
        );
      } else if (pendingFallbackVel) {
        var fbFontSize = compact ? 10.5 : 11.5;
        var fbDrawOpts = {
          color: COLORS.velocity,
          fontSize: fbFontSize,
          bold: true,
          bg: COLORS.labelBg,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        };
        var fbMeas = measureLabelBox(ctx, '{vec:v}_P', fbDrawOpts, CU);
        var fbFirstDir = pxP + 8 + fbMeas.width <= cssW - edgePad - 0.5 ? 1 : -1;
        var fbVyDir = pNow.vy > 0 ? -1 : 1;
        var fbTipBaseline = fbVyDir < 0 ? 'bottom' : 'top';
        var fbRawCands = [
          { x: pxP + fbFirstDir * 8, y: pendingFallbackVel.tipY, align: fbFirstDir > 0 ? 'left' : 'right', baseline: 'middle' },
          { x: pxP + fbFirstDir * 8, y: pendingFallbackVel.tipY + fbVyDir * 4, align: fbFirstDir > 0 ? 'left' : 'right', baseline: fbTipBaseline },
          { x: pxP, y: pendingFallbackVel.tipY + fbVyDir * 5, align: 'center', baseline: fbTipBaseline },
          { x: pxP - fbFirstDir * 8, y: pendingFallbackVel.tipY, align: fbFirstDir > 0 ? 'right' : 'left', baseline: 'middle' },
          { x: pxP - fbFirstDir * 8, y: pendingFallbackVel.tipY + fbVyDir * 4, align: fbFirstDir > 0 ? 'right' : 'left', baseline: fbTipBaseline },
          { x: pxP + fbFirstDir * 9, y: 0.5 * (pyP + pendingFallbackVel.tipY), align: fbFirstDir > 0 ? 'left' : 'right', baseline: 'middle' },
          { x: pxP - fbFirstDir * 9, y: 0.5 * (pyP + pendingFallbackVel.tipY), align: fbFirstDir > 0 ? 'right' : 'left', baseline: 'middle' }
        ];
        drawHazardClearLabel(
          ctx,
          '{vec:v}_P',
          fbRawCands,
          fbDrawOpts,
          arrowAndPHazards,
          tracker,
          labelBounds,
          CU,
          { strictZeroHazard: true, searchLocal: true, maxRing: 6 }
        );
      }

      // 10b. Origin 'O' & Axis labels (y / cm, x / m) — geometry-aware placement clearing v_波, v_P & P
      var oRawCands = [
        { x: plotRect.x - 6, y: zeroY + 13, align: 'right', baseline: 'alphabetic' },
        { x: plotRect.x - 6, y: zeroY - 5, align: 'right', baseline: 'bottom' },
        { x: plotRect.x - 6, y: zeroY + 26, align: 'right', baseline: 'alphabetic' },
        { x: plotRect.x - 6, y: zeroY - 16, align: 'right', baseline: 'bottom' },
        { x: plotRect.x - 10, y: zeroY + 13, align: 'right', baseline: 'alphabetic' },
        { x: plotRect.x - 10, y: zeroY - 5, align: 'right', baseline: 'bottom' },
        { x: plotRect.x + 10, y: zeroY + 13, align: 'left', baseline: 'alphabetic' },
        { x: plotRect.x + 10, y: zeroY - 5, align: 'left', baseline: 'bottom' }
      ];
      drawHazardClearLabel(
        ctx,
        'O',
        oRawCands,
        {
          color: COLORS.muted,
          fontSize: compact ? 10 : 11,
          bg: COLORS.labelBg,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        },
        arrowAndPHazards,
        tracker,
        labelBounds,
        CU,
        { strictZeroHazard: true, searchLocal: true, maxRing: 4 }
      );

      drawHazardClearLabel(
        ctx,
        { sym: 'y', unit: 'cm' },
        [
          { x: plotRect.x + 8, y: plotRect.y - 8, align: 'left', baseline: 'top' },
          { x: plotRect.x + 8, y: plotRect.y + 4, align: 'left', baseline: 'top' },
          { x: plotRect.x - 6, y: plotRect.y - 8, align: 'right', baseline: 'top' },
          { x: plotRect.x + 16, y: plotRect.y - 8, align: 'left', baseline: 'top' }
        ],
        {
          color: COLORS.ink,
          fontSize: compact ? 10.5 : 11.5,
          bg: COLORS.labelBg,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        },
        arrowAndPHazards,
        tracker,
        labelBounds,
        CU,
        { strictZeroHazard: true, searchLocal: true, maxRing: 5 }
      );

      var xEndPx = plotRect.x + plotRect.w + (compact ? 10 : 12);
      var xLblDrawOpts = {
        color: COLORS.ink,
        fontSize: compact ? 10.5 : 11.5,
        bg: COLORS.labelBg,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      };
      var xMeas = measureLabelBox(ctx, { sym: 'x', unit: 'm' }, xLblDrawOpts, CU);
      var rightTickBottom = zeroY + 16.5;
      var curTrackerBoxes = tracker.boxes();
      for (var bi = 0; bi < curTrackerBoxes.length; bi += 1) {
        var eb = curTrackerBoxes[bi];
        if (eb.x + eb.w >= plotRect.x + plotRect.w - 48 && eb.y >= zeroY - 2 && eb.y <= zeroY + 24) {
          if (eb.y + eb.h > rightTickBottom) {
            rightTickBottom = eb.y + eb.h;
          }
        }
      }
      var belowTickY = Math.max(zeroY + 19, Math.ceil(rightTickBottom + 2.5));
      var maxBelowY = Math.max(belowTickY, cssH - edgePad - xMeas.height - 0.5);
      var belowLowY = Math.min(maxBelowY, Math.max(belowTickY + 10, pyP + pRad + 3));
      var aboveHighY = Math.max(plotRect.y + 2, zeroY - 12);
      var leftClearX = Math.max(plotRect.x + xMeas.width + 4, Math.min(pxP - pRad - 3, plotRect.x + plotRect.w - 12));
      var farLeftClearX = Math.max(plotRect.x + xMeas.width + 4, plotRect.x + plotRect.w - (compact ? 36 : 44));
      var xRawCands = [
        { x: xEndPx, y: zeroY - 5, align: 'right', baseline: 'bottom' },
        { x: xEndPx, y: belowTickY, align: 'right', baseline: 'top' },
        { x: xEndPx, y: aboveHighY, align: 'right', baseline: 'bottom' },
        { x: xEndPx, y: belowLowY, align: 'right', baseline: 'top' },
        { x: leftClearX, y: zeroY - 5, align: 'right', baseline: 'bottom' },
        { x: leftClearX, y: belowTickY, align: 'right', baseline: 'top' },
        { x: farLeftClearX, y: zeroY - 5, align: 'right', baseline: 'bottom' },
        { x: farLeftClearX, y: belowTickY, align: 'right', baseline: 'top' },
        { x: xEndPx, y: Math.min(maxBelowY, belowTickY + 24), align: 'right', baseline: 'top' },
        { x: xEndPx, y: Math.max(plotRect.y + 2, zeroY - 28), align: 'right', baseline: 'bottom' }
      ];
      drawHazardClearLabel(
        ctx,
        { sym: 'x', unit: 'm' },
        xRawCands,
        xLblDrawOpts,
        arrowAndPHazards,
        tracker,
        labelBounds,
        CU,
        { strictZeroHazard: true, searchLocal: true, maxRing: 6 }
      );

      // 10c. Particle P label (strictly clear of v_波, v_P & P dot)
      var pOff = projectionMode ? 10 : 9;
      var pDir;
      var pVertSign;
      if (pendingSameSide) {
        var oppXDir = -d;
        var oppXFits = oppXDir > 0
          ? pxP + pOff + 14 <= cssW - edgePad
          : pxP - pOff - 14 >= edgePad;
        pDir = oppXFits ? oppXDir : -oppXDir;
        pVertSign = pendingSameSide.vibSign; // +1 => below P (opposite upward v_P); -1 => above P (opposite downward v_P)
      } else {
        pDir = pxP > plotRect.x + plotRect.w - 28 ? -1 : 1;
        pVertSign = activeVelTipY !== null && activeVelTipY < pyP ? 1 : -1;
      }
      var pVertBase1 = pVertSign > 0 ? 'top' : 'bottom';
      var pVertBase2 = pVertSign > 0 ? 'bottom' : 'top';
      var pRawCands = [
        { x: pxP + pDir * pOff, y: pyP + pVertSign * pOff, align: pDir > 0 ? 'left' : 'right', baseline: pVertBase1 },
        { x: pxP - pDir * pOff, y: pyP + pVertSign * pOff, align: pDir > 0 ? 'right' : 'left', baseline: pVertBase1 },
        { x: pxP + pDir * pOff, y: pyP - pVertSign * pOff, align: pDir > 0 ? 'left' : 'right', baseline: pVertBase2 },
        { x: pxP - pDir * pOff, y: pyP - pVertSign * pOff, align: pDir > 0 ? 'right' : 'left', baseline: pVertBase2 },
        { x: pxP + pDir * (pOff + 3), y: pyP, align: pDir > 0 ? 'left' : 'right', baseline: 'middle' },
        { x: pxP - pDir * (pOff + 3), y: pyP, align: pDir > 0 ? 'right' : 'left', baseline: 'middle' },
        { x: pxP, y: pyP + pVertSign * (pOff + 3), align: 'center', baseline: pVertBase1 },
        { x: pxP, y: pyP - pVertSign * (pOff + 3), align: 'center', baseline: pVertBase2 }
      ];
      drawHazardClearLabel(
        ctx,
        'P',
        pRawCands,
        {
          color: COLORS.amberDark,
          fontSize: compact ? 11.5 : 12.5,
          bold: true,
          bg: COLORS.labelBg,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        },
        arrowAndPHazards,
        tracker,
        labelBounds,
        CU,
        { strictZeroHazard: true, searchLocal: true, maxRing: 6 }
      );

      // 10d. Wavelength bracket label
      if (pendingLamLabel) {
        if (pendingLamLabel.kind === 'bracket') {
          drawHazardClearLabel(
            ctx,
            pendingLamLabel.spec,
            [
              { x: pendingLamLabel.cx, y: pendingLamLabel.y - 3, align: 'center', baseline: 'bottom' },
              { x: pendingLamLabel.cx, y: pendingLamLabel.y + 4, align: 'center', baseline: 'top' },
              { x: plotRect.x + plotRect.w * 0.5, y: plotRect.y + 4, align: 'center', baseline: 'top' }
            ],
            {
              color: COLORS.navy,
              fontSize: compact ? 10.5 : 11.5,
              bold: true,
              bg: COLORS.labelBg,
              projectionMode: projectionMode,
              compact: compact,
              scale: scale
            },
            arrowAndPHazards,
            tracker,
            labelBounds,
            CU,
            { strictZeroHazard: true, searchLocal: true, maxRing: 5 }
          );
        } else {
          drawHazardClearLabel(
            ctx,
            pendingLamLabel.spec,
            [
              { x: plotRect.x + plotRect.w * 0.5, y: plotRect.y + 4, align: 'center', baseline: 'top' },
              { x: plotRect.x + plotRect.w * 0.5, y: plotRect.y + 22, align: 'center', baseline: 'top' }
            ],
            {
              color: COLORS.navy,
              fontSize: compact ? 10 : 11,
              bold: true,
              bg: COLORS.labelBg,
              borderColor: COLORS.grid,
              projectionMode: projectionMode,
              compact: compact,
              scale: scale
            },
            arrowAndPHazards,
            tracker,
            labelBounds,
            CU,
            { strictZeroHazard: true, searchLocal: true, maxRing: 5 }
          );
        }
      }

      // 10e. Comparison particle Q label & phase-relation badge
      if (pendingQ) {
        var qDir = pendingQ.pxQ > plotRect.x + plotRect.w - 28 ? -1 : 1;
        drawHazardClearLabel(
          ctx,
          'Q',
          [
            { x: pendingQ.pxQ + qDir * 9, y: pendingQ.pyQ - 9, align: qDir > 0 ? 'left' : 'right', baseline: 'bottom' },
            { x: pendingQ.pxQ - qDir * 9, y: pendingQ.pyQ - 9, align: qDir > 0 ? 'right' : 'left', baseline: 'bottom' },
            { x: pendingQ.pxQ + qDir * 9, y: pendingQ.pyQ + 9, align: qDir > 0 ? 'left' : 'right', baseline: 'top' },
            { x: pendingQ.pxQ - qDir * 9, y: pendingQ.pyQ + 9, align: qDir > 0 ? 'right' : 'left', baseline: 'top' }
          ],
          {
            color: COLORS.teal,
            fontSize: compact ? 11.5 : 12.5,
            bold: true,
            bg: COLORS.labelBg,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          },
          allFeatureHazards,
          tracker,
          labelBounds,
          CU,
          { strictZeroHazard: true, searchLocal: true, maxRing: 6 }
        );

        var badgeSpec = compact
          ? [{ sym: 'P,Q' }, { text: ' ' + pendingQ.phaseRel.relationLabel, italic: false }]
          : [{ text: 'Δ', italic: false }, { sym: 'x' }, { text: ' = ' + pendingQ.phaseRel.deltaX.toFixed(1) + ' m · ' + pendingQ.phaseRel.relationLabel, italic: false }];
        var badgeAnchorX = CU.clamp(0.5 * (pxP + pendingQ.pxQ), plotRect.x + 50, plotRect.x + plotRect.w - 50);
        drawHazardClearLabel(
          ctx,
          badgeSpec,
          [
            { x: badgeAnchorX, y: plotRect.y + plotRect.h - 16, align: 'center', baseline: 'bottom' },
            { x: plotRect.x + plotRect.w * 0.5, y: plotRect.y + plotRect.h - 16, align: 'center', baseline: 'bottom' },
            { x: plotRect.x + plotRect.w - 6, y: plotRect.y + 6, align: 'right', baseline: 'top' },
            { x: plotRect.x + 6, y: plotRect.y + 6, align: 'left', baseline: 'top' }
          ],
          {
            color: COLORS.teal,
            fontSize: compact ? 10 : 11,
            bold: true,
            bg: COLORS.labelBg,
            borderColor: COLORS.teal,
            padX: 4,
            padY: 1.5,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          },
          arrowAndPHazards,
          tracker,
          labelBounds,
          CU,
          { strictZeroHazard: true, searchLocal: true, maxRing: 6 }
        );
      }

      // 10f. Slope legend pills (drawn AFTER curves & teal P-Q bracket, clear of P-Q badge, bracket, v_波 & v_P!)
      if (s.showSlope) {
        var pillY = s.showQ ? (plotRect.y + plotRect.h - 22) : (plotRect.y + plotRect.h - 4);
        var qBadgeOnLeft = Boolean(pendingQ && CU.clamp(0.5 * (pxP + pendingQ.pxQ), plotRect.x + 50, plotRect.x + plotRect.w - 50) < plotRect.x + plotRect.w * 0.42);
        if (compact) {
          var liveSlopeColor = pNow.motionDirection === 'rest'
            ? COLORS.muted
            : pNow.slopeAlongProp > 0
              ? COLORS.crimson
              : COLORS.blue;
          drawHazardClearLabel(
            ctx,
            pNow.slopeLabel,
            [
              { x: plotRect.x + 84, y: 4, align: 'left', baseline: 'top' },
              { x: plotRect.x + 6, y: pillY, align: 'left', baseline: 'bottom' },
              { x: plotRect.x + plotRect.w - 6, y: plotRect.y + 6, align: 'right', baseline: 'top' },
              { x: plotRect.x + plotRect.w * 0.5, y: pillY, align: 'center', baseline: 'bottom' }
            ],
            {
              color: liveSlopeColor,
              fontSize: 10,
              bold: true,
              bg: COLORS.labelBg,
              borderColor: liveSlopeColor,
              padX: 4,
              padY: 1.5,
              projectionMode: projectionMode,
              compact: compact,
              scale: scale
            },
            arrowAndPHazards,
            tracker,
            labelBounds,
            CU,
            { strictZeroHazard: true, searchLocal: true, maxRing: 6 }
          );
        } else if (qBadgeOnLeft) {
          drawHazardClearLabel(
            ctx,
            '上坡→下',
            [
              { x: plotRect.x + plotRect.w - 72, y: plotRect.y + 6, align: 'right', baseline: 'top' },
              { x: plotRect.x + 6, y: pillY, align: 'left', baseline: 'bottom' },
              { x: plotRect.x + plotRect.w * 0.5 - 34, y: plotRect.y + 6, align: 'center', baseline: 'top' }
            ],
            {
              color: COLORS.crimson,
              fontSize: 10.5,
              bold: true,
              bg: COLORS.labelBg,
              borderColor: COLORS.crimson,
              projectionMode: projectionMode,
              compact: compact,
              scale: scale
            },
            arrowAndPHazards,
            tracker,
            labelBounds,
            CU,
            { strictZeroHazard: true, searchLocal: true, maxRing: 6 }
          );
          drawHazardClearLabel(
            ctx,
            '下坡→上',
            [
              { x: plotRect.x + plotRect.w - 6, y: plotRect.y + 6, align: 'right', baseline: 'top' },
              { x: plotRect.x + 70, y: pillY, align: 'left', baseline: 'bottom' },
              { x: plotRect.x + plotRect.w * 0.5 + 34, y: plotRect.y + 6, align: 'center', baseline: 'top' }
            ],
            {
              color: COLORS.blue,
              fontSize: 10.5,
              bold: true,
              bg: COLORS.labelBg,
              borderColor: COLORS.blue,
              projectionMode: projectionMode,
              compact: compact,
              scale: scale
            },
            arrowAndPHazards,
            tracker,
            labelBounds,
            CU,
            { strictZeroHazard: true, searchLocal: true, maxRing: 6 }
          );
        } else {
          drawHazardClearLabel(
            ctx,
            '上坡→下',
            [
              { x: plotRect.x + 6, y: pillY, align: 'left', baseline: 'bottom' },
              { x: plotRect.x + plotRect.w - 72, y: plotRect.y + 6, align: 'right', baseline: 'top' },
              { x: plotRect.x + plotRect.w * 0.5 - 34, y: pillY, align: 'center', baseline: 'bottom' }
            ],
            {
              color: COLORS.crimson,
              fontSize: 10.5,
              bold: true,
              bg: COLORS.labelBg,
              borderColor: COLORS.crimson,
              projectionMode: projectionMode,
              compact: compact,
              scale: scale
            },
            arrowAndPHazards,
            tracker,
            labelBounds,
            CU,
            { strictZeroHazard: true, searchLocal: true, maxRing: 6 }
          );
          drawHazardClearLabel(
            ctx,
            '下坡→上',
            [
              { x: plotRect.x + 70, y: pillY, align: 'left', baseline: 'bottom' },
              { x: plotRect.x + plotRect.w - 6, y: plotRect.y + 6, align: 'right', baseline: 'top' },
              { x: plotRect.x + plotRect.w * 0.5 + 34, y: pillY, align: 'center', baseline: 'bottom' }
            ],
            {
              color: COLORS.blue,
              fontSize: 10.5,
              bold: true,
              bg: COLORS.labelBg,
              borderColor: COLORS.blue,
              projectionMode: projectionMode,
              compact: compact,
              scale: scale
            },
            arrowAndPHazards,
            tracker,
            labelBounds,
            CU,
            { strictZeroHazard: true, searchLocal: true, maxRing: 6 }
          );
        }
      }

      // 10f-2. Same-side method extremum indicator when showSameSide is ON at a crest/trough (vy = 0)
      if (s.showSameSide && pNow.active && pNow.motionDirection === 'rest') {
        var ssRestSpec = compact
          ? '同侧法：极值点'
          : [
              { text: '同侧法：极值点（', italic: false },
              { sym: 'v', sub: 'y' },
              { text: ' = 0）', italic: false }
            ];
        var ssRestY = s.showQ ? (plotRect.y + plotRect.h - 24) : (plotRect.y + plotRect.h - 4);
        drawHazardClearLabel(
          ctx,
          ssRestSpec,
          [
            { x: plotRect.x + plotRect.w - 6, y: plotRect.y + 6, align: 'right', baseline: 'top' },
            { x: plotRect.x + 6, y: ssRestY, align: 'left', baseline: 'bottom' },
            { x: plotRect.x + plotRect.w * 0.5, y: ssRestY, align: 'center', baseline: 'bottom' },
            { x: plotRect.x + plotRect.w - 6, y: ssRestY, align: 'right', baseline: 'bottom' },
            { x: plotRect.x + 6, y: plotRect.y + 6, align: 'left', baseline: 'top' }
          ],
          {
            color: COLORS.navy,
            fontSize: compact ? 10 : 10.5,
            bold: true,
            bg: COLORS.labelBg,
            borderColor: COLORS.navy,
            padX: 4,
            padY: 1.5,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          },
          arrowAndPHazards,
          tracker,
          labelBounds,
          CU,
          { strictZeroHazard: true, searchLocal: true, maxRing: 6 }
        );
      }

      // 10g. Microshift ghost waveform label (avoids bottom-right trough P / v_波 / v_P)
      if (s.showMicroshift) {
        drawHazardClearLabel(
          ctx,
          't_0 + Δt',
          [
            { x: plotRect.x + plotRect.w - 6, y: plotRect.y + plotRect.h - 4, align: 'right', baseline: 'bottom' },
            { x: plotRect.x + plotRect.w - 6, y: plotRect.y + plotRect.h - 20, align: 'right', baseline: 'bottom' },
            { x: plotRect.x + plotRect.w * 0.5, y: plotRect.y + plotRect.h - 4, align: 'center', baseline: 'bottom' },
            { x: plotRect.x + 6, y: plotRect.y + plotRect.h - 4, align: 'left', baseline: 'bottom' },
            { x: plotRect.x + plotRect.w - 6, y: plotRect.y + 4, align: 'right', baseline: 'top' }
          ],
          {
            color: COLORS.waveGhost,
            fontSize: compact ? 9.5 : 10.5,
            bg: COLORS.labelBg,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          },
          arrowAndPHazards,
          tracker,
          labelBounds,
          CU,
          { strictZeroHazard: true, searchLocal: true, maxRing: 6 }
        );
      }

      var hitYX = {
        P: { x: pxP, y: pyP, radius: compact ? 6 : 7 },
        Q: hitQ,
        plotRect: plotRect
      };

      lastLayout.yx = {
        canvasId: canvasId,
        xScale: xScale,
        plotRect: plotRect,
        domainLength: L,
        P: hitYX.P,
        Q: hitQ,
        showQ: s.showQ
      };

      return {
        metric: {
          id: canvasId,
          cssWidth: cssW,
          cssHeight: cssH,
          pixelWidth: setup.pixelWidth,
          pixelHeight: setup.pixelHeight,
          dpr: setup.dpr,
          skipped: false,
          labelBoxes: tracker.boxes()
        },
        hit: hitYX,
        pY: pyP
      };
    }

    function renderYT(canvas, s, setupOpts, Physics, CU) {
      var canvasId = (canvas && canvas.id) || CANVAS_YT;
      if (!canvas) {
        lastLayout.yt = null;
        if (dragState.canvasId === CANVAS_YT) {
          dragState.active = false;
          dragState.canvasId = null;
          dragState.target = null;
          dragState.lockedTimeWindow = null;
        }
        return {
          metric: { id: canvasId, cssWidth: 0, cssHeight: 0, pixelWidth: 0, pixelHeight: 0, dpr: 1, skipped: true, labelBoxes: [] },
          hit: null,
          pY: null,
          timeWindow: [0, 2 * s.derived.period]
        };
      }

      var setup = CU.setupHiDPICanvas(canvas, setupOpts);
      if (setup.skipped) {
        lastLayout.yt = null;
        if (dragState.canvasId === CANVAS_YT) {
          dragState.active = false;
          dragState.canvasId = null;
          dragState.target = null;
          dragState.lockedTimeWindow = null;
        }
        return {
          metric: {
            id: canvasId,
            cssWidth: setup.cssWidth,
            cssHeight: setup.cssHeight,
            pixelWidth: 0,
            pixelHeight: 0,
            dpr: setup.dpr,
            skipped: true,
            labelBoxes: []
          },
          hit: null,
          pY: null,
          timeWindow: [0, 2 * s.derived.period]
        };
      }

      var ctx = setup.ctx;
      var cssW = setup.cssWidth;
      var cssH = setup.cssHeight;
      var params = s.waveParams;
      var derived = s.derived;
      var T = derived.period;
      var A = params.amplitude;
      var t0 = s.t0;
      var projectionMode = s.projectionMode;
      var COLORS = CU.COLORS;
      var STROKES = CU.STROKES;

      var geom = computePlotGeometry(cssW, cssH, A, projectionMode, CU);
      var compact = geom.compact;
      var plotRect = geom.plotRect;
      var yScale = geom.yScale;
      var yMax = geom.yMax;
      var zeroY = yScale(0);
      var scale = CU.getVisualScale({ cssWidth: cssW, projectionMode: projectionMode, compact: compact });
      var labelBounds = { x: 0, y: 0, w: cssW, h: cssH, pad: 4 };
      var tracker = CU.createLabelTracker(labelBounds);

      // Scrub-locked 2T window strictly increasing left-to-right
      var windowSpan = 2 * T;
      var tStart;
      var tEnd;
      if (dragState.active && dragState.canvasId === CANVAS_YT && dragState.lockedTimeWindow) {
        tStart = dragState.lockedTimeWindow.tStart;
        tEnd = dragState.lockedTimeWindow.tEnd;
      } else {
        var timeWin = computeTimeWindow(t0, T);
        tStart = timeWin.tStart;
        tEnd = timeWin.tEnd;
      }
      var tScale = CU.createLinearScale(tStart, tEnd, plotRect.x, plotRect.x + plotRect.w);

      // Grid & Axes
      var tTicks = [];
      if (Math.abs(tStart) >= 1e-9) {
        tTicks.push({ value: tStart, major: true, label: CU.formatTickNumber(tStart) });
      }
      var mults = [0.5, 1.0, 1.5, 2.0];
      for (var mi = 0; mi < mults.length; mi += 1) {
        var tTickVal = tStart + mults[mi] * T;
        tTicks.push({
          value: tTickVal,
          major: mults[mi] === 1.0 || mults[mi] === 2.0,
          label: CU.formatTickNumber(tTickVal)
        });
      }

      var yGridTicks = [
        { value: -A, major: true },
        { value: -A / 2, major: false },
        { value: 0, major: true },
        { value: A / 2, major: false },
        { value: A, major: true }
      ];
      var yAxisTicks = [
        { value: A, label: CU.formatTickNumber(A) },
        { value: -A, label: '-' + CU.formatTickNumber(A) }
      ];

      CU.drawGrid(ctx, plotRect, tTicks, yGridTicks, { xScale: tScale, yScale: yScale });
      CU.drawAxes(ctx, plotRect, {
        xScale: tScale,
        yScale: yScale,
        originX: plotRect.x,
        originY: zeroY,
        xExtendNeg: 4,
        xExtendPos: compact ? 10 : 12,
        yExtendNeg: 4,
        yExtendPos: compact ? 8 : 10,
        xTicks: tTicks,
        yTicks: yAxisTicks,
        xLabel: null,
        yLabel: null,
        originLabel: '',
        fontSize: compact ? 10 : 11,
        labelTracker: tracker,
        bounds: labelBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      // Top-left title badge text (deferred to foreground pass after curves & particles)
      var ytTitle = compact
        ? '振动图像 y-t（质点 P）'
        : '振动图像 y-t（质点 P，x_P = ' + s.xP.toFixed(2) + ' {rm:m}）';

      // Curves: P solid navy, optional Q dashed teal (drawn BEFORE foreground labels!)
      var pHist = Physics.sampleVibrationHistory(params, s.xP, tStart, tEnd, 240);
      var pPts = [];
      for (var pi = 0; pi < pHist.length; pi += 1) {
        pPts.push([tScale(pHist[pi].t), yScale(pHist[pi].y)]);
      }
      if (s.showQ) {
        var qHist = Physics.sampleVibrationHistory(params, s.xQ, tStart, tEnd, 240);
        var qPts = [];
        for (var qi = 0; qi < qHist.length; qi += 1) {
          qPts.push([tScale(qHist[qi].t), yScale(qHist[qi].y)]);
        }
        CU.drawCurve(ctx, qPts, {
          color: COLORS.particleQ,
          lineWidth: STROKES.curveSecondary * Math.min(scale, 1.12),
          dash: STROKES.dashGhost,
          clipRect: plotRect
        });
      }
      CU.drawCurve(ctx, pPts, {
        color: COLORS.wavePrimary,
        lineWidth: STROKES.curve * Math.min(scale, 1.15),
        fillColor: 'rgba(37, 99, 235, 0.065)',
        fillBaselineY: zeroY,
        clipRect: plotRect
      });

      // Period bracket T geometry strictly inside [tStart, tEnd]
      var tStartMod = Physics.wrapTimeToPeriod(tStart, T);
      var xPMod = Physics.wrapTimeToPeriod(s.xP, derived.wavelength);
      var phiAtStart = derived.omega * tStartMod - derived.direction * derived.k * xPMod + derived.effectivePhi0;
      var dtToCrest = Physics.normalizeAngle(Physics.CONSTANTS.HALF_PI - phiAtStart) / derived.omega;
      var tCrest1 = tStart + dtToCrest;
      var tCrest2 = tCrest1 + T;
      var pendingTBracket = null;
      if (tCrest2 <= tEnd + 1e-6) {
        var cx1 = tScale(tCrest1);
        var cx2 = tScale(Math.min(tEnd, tCrest2));
        var tBrkY = plotRect.y + 8;
        CU.drawDimensionBracket(ctx, cx1, tBrkY, cx2, tBrkY, null, {
          color: COLORS.teal,
          lineWidth: 1.15,
          tickSize: 4,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
        pendingTBracket = { cx: (cx1 + cx2) / 2, y: tBrkY };
      }

      // Active time cursor t_0, horizontal y-match guide & tangent slope arrow
      var pNow = Physics.computeWaveParticle(params, s.xP, t0);
      var pt0X = CU.clamp(tScale(t0), plotRect.x, plotRect.x + plotRect.w);
      var pyP = yScale(pNow.y);

      CU.drawDashedGuide(ctx, pt0X, plotRect.y, pt0X, plotRect.y + plotRect.h, {
        color: COLORS.amber,
        lineWidth: 1.7,
        dash: [5, 3]
      });
      CU.drawDashedGuide(ctx, plotRect.x, pyP, pt0X, pyP, {
        color: COLORS.amber,
        lineWidth: 1.1,
        dash: [3, 3],
        alpha: 0.78
      });
      ctx.save();
      ctx.strokeStyle = COLORS.amberDark;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(plotRect.x - 4, pyP);
      ctx.lineTo(plotRect.x + 4, pyP);
      ctx.stroke();
      ctx.restore();

      // Forward tangent arrow proving left-to-right slope sign === sgn(vy)
      if (pNow.active && pNow.motionDirection !== 'rest') {
        var pxPerY = plotRect.h / (2 * yMax);
        var pxPerT = plotRect.w / windowSpan;
        var dyPerPx = -(pxPerY / Math.max(1e-6, pxPerT)) * pNow.vy;
        var mag = Math.hypot(1, dyPerPx);
        var ux = 1 / mag;
        var uy = dyPerPx / mag;
        var tanLen = compact ? 16 : 20;
        var sMax = tanLen;
        if (ux > 1e-6) {
          sMax = Math.min(sMax, (plotRect.x + plotRect.w - 4 - pt0X) / ux);
        }
        if (uy > 1e-6) {
          sMax = Math.min(sMax, (plotRect.y + plotRect.h - 4 - pyP) / uy);
        } else if (uy < -1e-6) {
          sMax = Math.min(sMax, (plotRect.y + 4 - pyP) / uy);
        }
        if (pt0X <= plotRect.x + plotRect.w - 6 && sMax >= 6) {
          CU.drawArrow(ctx, pt0X, pyP, pt0X + ux * sMax, pyP + uy * sMax, {
            color: COLORS.velocity,
            lineWidth: 2.0,
            headLength: 6.5,
            headWidth: 4.5,
            label: null,
            projectionMode: projectionMode,
            compact: compact,
            scale: scale
          });
        }
      }

      var pyQ = null;
      if (s.showQ) {
        var qNow = Physics.computeWaveParticle(params, s.xQ, t0);
        pyQ = yScale(qNow.y);
        CU.drawParticle(ctx, pt0X, pyQ, {
          variant: 'Q',
          radius: compact ? 4.4 : 5.0,
          label: null,
          projectionMode: projectionMode,
          compact: compact,
          scale: scale
        });
      }

      CU.drawParticle(ctx, pt0X, pyP, {
        variant: 'P',
        label: null,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      // Foreground labels drawn strictly ON TOP of curves, halos & amber vertical cursor!
      CU.drawMathLabel(ctx, ytTitle, plotRect.x, 4, {
        color: COLORS.navy,
        fontSize: compact ? 10.5 : 11.5,
        bold: true,
        align: 'left',
        baseline: 'top',
        bg: COLORS.labelBg,
        borderColor: COLORS.grid,
        padX: 5,
        padY: 1.5,
        allowNudge: false,
        skipIfBlocked: true,
        labelTracker: tracker,
        bounds: labelBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });
      if (Math.abs(tStart) < 1e-9) {
        CU.drawMathLabel(ctx, 'O', plotRect.x - 6, zeroY + 13, {
          color: COLORS.muted,
          fontSize: compact ? 10 : 11,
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
      }
      CU.drawMathLabel(ctx, { sym: 'y', unit: 'cm' }, plotRect.x + 8, plotRect.y - 8, {
        color: COLORS.ink,
        fontSize: compact ? 10.5 : 11.5,
        bg: COLORS.labelBg,
        candidates: [
          { x: plotRect.x + 8, y: plotRect.y - 8, align: 'left', baseline: 'top' },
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
      CU.drawMathLabel(ctx, { sym: 't', unit: 's' }, plotRect.x + plotRect.w + (compact ? 10 : 12), zeroY - 5, {
        color: COLORS.ink,
        fontSize: compact ? 10.5 : 11.5,
        bg: COLORS.labelBg,
        candidates: [
          { x: plotRect.x + plotRect.w + (compact ? 10 : 12), y: zeroY - 5, align: 'right', baseline: 'bottom' },
          { x: plotRect.x + plotRect.w + (compact ? 10 : 12), y: zeroY + 12, align: 'right', baseline: 'top' }
        ],
        allowNudge: true,
        skipIfBlocked: true,
        labelTracker: tracker,
        bounds: labelBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      if (pendingTBracket) {
        var tLblSpec = compact
          ? { sym: 'T', suffix: ' = ' + T.toFixed(1) + ' s' }
          : { sym: 'T', suffix: ' = ' + T.toFixed(2) + ' s' };
        CU.drawMathLabel(ctx, tLblSpec, pendingTBracket.cx, pendingTBracket.y - 3, {
          color: COLORS.teal,
          fontSize: compact ? 10.5 : 11.5,
          bold: true,
          bg: COLORS.labelBg,
          candidates: [
            { x: pendingTBracket.cx, y: pendingTBracket.y - 3, align: 'center', baseline: 'bottom' },
            { x: pendingTBracket.cx, y: pendingTBracket.y + 4, align: 'center', baseline: 'top' }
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

      if (s.showQ && pyQ !== null) {
        CU.drawMathLabel(ctx, 'Q', pt0X + 8, pyQ, {
          color: COLORS.teal,
          fontSize: compact ? 10.5 : 11.5,
          bold: true,
          bg: COLORS.labelBg,
          candidates: [
            { x: pt0X + 8, y: pyQ, align: 'left', baseline: 'middle' },
            { x: pt0X - 8, y: pyQ, align: 'right', baseline: 'middle' }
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

      CU.drawMathLabel(ctx, compact ? 'P' : 'P(t_0)', pt0X + 9, pyP - 9, {
        color: COLORS.amberDark,
        fontSize: compact ? 11 : 12,
        bold: true,
        bg: COLORS.labelBg,
        candidates: [
          { x: pt0X + 9, y: pyP - 9, align: 'left', baseline: 'bottom' },
          { x: pt0X - 9, y: pyP - 9, align: 'right', baseline: 'bottom' },
          { x: pt0X + 9, y: pyP + 9, align: 'left', baseline: 'top' },
          { x: pt0X - 9, y: pyP + 9, align: 'right', baseline: 'top' }
        ],
        allowNudge: true,
        skipIfBlocked: true,
        labelTracker: tracker,
        bounds: labelBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      // Cursor time badge
      var t0BadgeSpec = compact ? 't_0' : 't_0 = ' + t0.toFixed(2) + ' {rm:s}';
      CU.drawMathLabel(ctx, t0BadgeSpec, pt0X, plotRect.y + plotRect.h + 5, {
        color: COLORS.amberDark,
        fontSize: compact ? 10 : 11,
        bold: true,
        bg: COLORS.labelBg,
        borderColor: COLORS.amber,
        candidates: [
          { x: pt0X, y: plotRect.y + plotRect.h + 5, align: 'center', baseline: 'top' },
          { x: pt0X + 6, y: plotRect.y + plotRect.h - 4, align: 'left', baseline: 'bottom' },
          { x: pt0X - 6, y: plotRect.y + plotRect.h - 4, align: 'right', baseline: 'bottom' }
        ],
        allowNudge: true,
        skipIfBlocked: true,
        labelTracker: tracker,
        bounds: labelBounds,
        projectionMode: projectionMode,
        compact: compact,
        scale: scale
      });

      var hitYT = {
        cursor: { x: pt0X, y: pyP, radius: compact ? 6 : 7 },
        plotRect: plotRect,
        timeWindow: [tStart, tEnd]
      };

      lastLayout.yt = {
        canvasId: canvasId,
        tScale: tScale,
        plotRect: plotRect,
        tStart: tStart,
        tEnd: tEnd,
        period: T,
        cursorX: pt0X
      };

      return {
        metric: {
          id: canvasId,
          cssWidth: cssW,
          cssHeight: cssH,
          pixelWidth: setup.pixelWidth,
          pixelHeight: setup.pixelHeight,
          dpr: setup.dpr,
          skipped: false,
          labelBoxes: tracker.boxes()
        },
        hit: hitYT,
        pY: pyP,
        timeWindow: [tStart, tEnd]
      };
    }

    function render(canvases, state, layout) {
      var Physics = getPhysics();
      var CU = getCU();
      var resolved = resolveCanvases(canvases);

      if (!Physics || !CU) {
        return {
          canvases: [
            { id: CANVAS_YX, cssWidth: 0, cssHeight: 0, pixelWidth: 0, pixelHeight: 0, dpr: 1, skipped: true, labelBoxes: [] },
            { id: CANVAS_YT, cssWidth: 0, cssHeight: 0, pixelWidth: 0, pixelHeight: 0, dpr: 1, skipped: true, labelBoxes: [] }
          ],
          hitTargets: { yx: null, yt: null, alignment: { yxPY: 0, ytPY: 0, deltaY: 0 } }
        };
      }

      var s = normalizeState(state, layout, Physics);
      var yxRes = renderYX(resolved.yx, s, buildSetupOptions(CANVAS_YX, layout), Physics, CU);
      var ytRes = renderYT(resolved.yt, s, buildSetupOptions(CANVAS_YT, layout), Physics, CU);

      var yxPY = Number.isFinite(yxRes.pY) ? yxRes.pY : 0;
      var ytPY = Number.isFinite(ytRes.pY) ? ytRes.pY : 0;
      var deltaY = Number.isFinite(yxRes.pY) && Number.isFinite(ytRes.pY) ? Math.abs(yxRes.pY - ytRes.pY) : 0;

      return {
        canvases: [yxRes.metric, ytRes.metric],
        hitTargets: {
          yx: yxRes.hit,
          yt: ytRes.hit,
          alignment: {
            yxPY: yxPY,
            ytPY: ytPY,
            deltaY: deltaY
          }
        },
        metrics: {
          yAlignDiffPx: deltaY,
          timeWindow: ytRes.timeWindow
        }
      };
    }

    function dispatchX(target, xVal, actions) {
      if (!actions || typeof actions !== 'object') {
        return;
      }
      if (target === 'Q') {
        if (typeof actions.updateCompare === 'function') {
          actions.updateCompare({ xQ: xVal });
        } else if (typeof actions.setCompareXQ === 'function') {
          actions.setCompareXQ(xVal);
        } else if (typeof actions.setXQ === 'function') {
          actions.setXQ(xVal);
        } else if (typeof actions.updateModule === 'function') {
          actions.updateModule('compare', { xQ: xVal });
        }
      } else {
        if (typeof actions.updateCompare === 'function') {
          actions.updateCompare({ xP: xVal });
        } else if (typeof actions.setCompareXP === 'function') {
          actions.setCompareXP(xVal);
        } else if (typeof actions.setXP === 'function') {
          actions.setXP(xVal);
        } else if (typeof actions.updateModule === 'function') {
          actions.updateModule('compare', { xP: xVal });
        }
      }
    }

    function dispatchTime(tVal, actions) {
      if (!actions || typeof actions !== 'object') {
        return;
      }
      if (typeof actions.setTime === 'function') {
        actions.setTime(tVal);
      } else if (typeof actions.updateTime === 'function') {
        actions.updateTime(tVal);
      }
    }

    function insidePadded(x, y, rect, pad) {
      return Boolean(
        rect &&
          x >= rect.x - pad &&
          x <= rect.x + rect.w + pad &&
          y >= rect.y - pad &&
          y <= rect.y + rect.h + pad
      );
    }

    function handlePointer(eventType, canvasId, cssX, cssY, state, actions) {
      var CU = getCU();
      var evt = normalizeEventType(eventType);

      if (evt === 'up' || evt === 'cancel' || evt === 'leave') {
        var wasActive = dragState.active;
        dragState.active = false;
        dragState.canvasId = null;
        dragState.target = null;
        dragState.lockedTimeWindow = null;
        return { handled: wasActive, cursor: wasActive ? 'grab' : 'default' };
      }

      if (!CU || !Number.isFinite(cssX) || !Number.isFinite(cssY)) {
        return { handled: false, cursor: 'default' };
      }

      var isYx = canvasId === CANVAS_YX || canvasId === 'yx';
      var isYt = canvasId === CANVAS_YT || canvasId === 'yt';
      if (!isYx && !isYt) {
        return { handled: false, cursor: 'default' };
      }

      if (isYx) {
        var lyx = lastLayout.yx;
        if (!lyx) {
          return { handled: false, cursor: 'default' };
        }
        if (evt === 'down') {
          if (!insidePadded(cssX, cssY, lyx.plotRect, 14)) {
            return { handled: false, cursor: 'default' };
          }
          var distP = Math.hypot(cssX - lyx.P.x, cssY - lyx.P.y);
          var distQ = lyx.showQ && lyx.Q ? Math.hypot(cssX - lyx.Q.x, cssY - lyx.Q.y) : Infinity;
          var lockedTarget = lyx.showQ && distQ <= HIT_RADIUS && distQ < distP ? 'Q' : 'P';

          dragState.active = true;
          dragState.canvasId = CANVAS_YX;
          dragState.target = lockedTarget;
          dragState.lockedTimeWindow = null;

          var xVal = Math.round(CU.clamp(lyx.xScale.invert(cssX), 0, lyx.domainLength) * 100) / 100;
          dispatchX(lockedTarget, xVal, actions);
          return { handled: true, cursor: 'grabbing', activeTarget: lockedTarget };
        }
        if (evt === 'move' && dragState.active && dragState.canvasId === CANVAS_YX) {
          var moveTarget = dragState.target || 'P';
          var xMove = Math.round(CU.clamp(lyx.xScale.invert(cssX), 0, lyx.domainLength) * 100) / 100;
          dispatchX(moveTarget, xMove, actions);
          return { handled: true, cursor: 'grabbing', activeTarget: moveTarget };
        }
        if (insidePadded(cssX, cssY, lyx.plotRect, 14)) {
          var hDistP = Math.hypot(cssX - lyx.P.x, cssY - lyx.P.y);
          var hDistQ = lyx.showQ && lyx.Q ? Math.hypot(cssX - lyx.Q.x, cssY - lyx.Q.y) : Infinity;
          var nearHandle = hDistP <= HIT_RADIUS || hDistQ <= HIT_RADIUS;
          return { handled: false, cursor: nearHandle ? 'grab' : 'crosshair' };
        }
        return { handled: false, cursor: 'default' };
      }

      // Bottom canvas: canvas-compare-yt time scrub
      var lyt = lastLayout.yt;
      if (!lyt) {
        return { handled: false, cursor: 'default' };
      }
      if (evt === 'down') {
        if (!insidePadded(cssX, cssY, lyt.plotRect, 14)) {
          return { handled: false, cursor: 'default' };
        }
        if (actions && typeof actions.pause === 'function') {
          actions.pause();
        }
        dragState.active = true;
        dragState.canvasId = CANVAS_YT;
        dragState.target = 'time';
        dragState.lockedTimeWindow = { tStart: lyt.tStart, tEnd: lyt.tEnd, period: lyt.period };

        var tRaw = lyt.tScale.invert(cssX);
        var tVal = quantizeWindowTime(tRaw, lyt.tStart, lyt.tEnd, lyt.period, CU);
        dispatchTime(tVal, actions);
        return { handled: true, cursor: 'ew-resize', activeTarget: 'time' };
      }
      if (evt === 'move' && dragState.active && dragState.canvasId === CANVAS_YT) {
        var win = dragState.lockedTimeWindow || { tStart: lyt.tStart, tEnd: lyt.tEnd, period: lyt.period };
        var winPeriod = Number.isFinite(win.period) && win.period > 0 ? win.period : lyt.period;
        var lockedScale = CU.createLinearScale(win.tStart, win.tEnd, lyt.plotRect.x, lyt.plotRect.x + lyt.plotRect.w);
        var tMoveRaw = lockedScale.invert(cssX);
        var tMove = quantizeWindowTime(tMoveRaw, win.tStart, win.tEnd, winPeriod, CU);
        dispatchTime(tMove, actions);
        return { handled: true, cursor: 'ew-resize', activeTarget: 'time' };
      }
      if (insidePadded(cssX, cssY, lyt.plotRect, 14)) {
        return { handled: false, cursor: 'ew-resize' };
      }
      return { handled: false, cursor: 'default' };
    }

    return Object.freeze({
      id: 'compare',
      canvasIds: Object.freeze([CANVAS_YX, CANVAS_YT]),
      render: render,
      handlePointer: handlePointer
    });
  }
);
