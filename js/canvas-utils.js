/**
 * HiDPI Canvas utilities, physvg-grade drawing primitives, and labelBoxes collision telemetry.
 * UMD dual-export for classic <script defer> browser loading and Node.js testing.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.EduWaveLab = root.EduWaveLab || {};
    root.EduWaveLab.CanvasUtils = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function () {
    'use strict';

    var COLORS = Object.freeze({
      // Swiss Scientific Studio harmonious palette
      navy: '#0F172A',
      amber: '#F59E0B',
      amberDark: '#B45309',
      crimson: '#E11D48',
      blue: '#2563EB',
      green: '#0D9488',
      teal: '#0D9488',
      white: '#FFFFFF',
      backdrop: '#F3F5F9',
      plotSurface: '#FAFBFC',
      surface: '#F1F5F9',
      grid: 'rgba(148, 163, 184, 0.34)',
      gridMinor: 'rgba(148, 163, 184, 0.18)',
      axis: '#475569',
      ink: '#0F172A',
      muted: '#64748B',
      ghost: '#94A3B8',
      hatch: '#94A3B8',

      // Soft translucent washes for halos, phase sectors, energy & longitudinal bands
      amberTint: 'rgba(245, 158, 11, 0.22)',
      crimsonTint: 'rgba(225, 29, 72, 0.14)',
      blueTint: 'rgba(37, 99, 235, 0.15)',
      greenTint: 'rgba(13, 148, 136, 0.15)',
      tealTint: 'rgba(13, 148, 136, 0.16)',
      navyTint: 'rgba(15, 23, 42, 0.08)',
      labelBg: 'rgba(250, 251, 252, 0.92)',
      pillBg: 'rgba(255, 255, 255, 0.95)',

      // Semantic physics aliases
      displacement: '#0F172A',
      velocity: '#2563EB',
      acceleration: '#E11D48',
      force: '#E11D48',
      kinetic: '#2563EB',
      potential: '#0D9488',
      totalEnergy: '#0F172A',
      particleP: '#F59E0B',
      particlePStroke: '#B45309',
      particleQ: '#0D9488',
      wavePrimary: '#0F172A',
      waveGhost: '#94A3B8'
    });

    var STROKES = Object.freeze({
      grid: 0.85,
      guide: 1.05,
      hatch: 0.95,
      axis: 1.35,
      structure: 1.55,
      spring: 1.85,
      curveSecondary: 1.7,
      vector: 2.2,
      curve: 2.45,
      dashGuide: Object.freeze([4, 3]),
      dashGhost: Object.freeze([6, 4]),
      dashRail: Object.freeze([3, 3])
    });

    var FONTS = Object.freeze({
      mathFamily: '"STIX Two Math", "Cambria Math", "Times New Roman", "Liberation Serif", Georgia, serif',
      uiFamily: '"Inter", "SF Pro Text", "PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", system-ui, sans-serif',
      monoFamily: '"SF Mono", ui-monospace, "SFMono-Regular", "Liberation Mono", "DejaVu Sans Mono", monospace',
      baseSize: 13,
      cnSize: 12,
      tickSize: 11.2,
      titleSize: 13.5,
      subRatio: 0.72,
      supRatio: 0.72,
      subDyRatio: 0.24,
      supDyRatio: -0.38,
      projectionFactor: 1.22,
      compactFactor: 0.88
    });

    var CJK_CHAR_RE = /[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]/;
    var ITALIC_CHAR_RE = /^[A-Za-zαβγδεζηθικλμνξπρστυφχψω]$/;

    /* ==================== Basic Math & Scale Utilities ==================== */

    function clamp(v, min, max) {
      if (!Number.isFinite(v)) {
        return min === 0 ? 0 : min;
      }
      if (v < min) {
        return min === 0 ? 0 : min;
      }
      if (v > max) {
        return max === 0 ? 0 : max;
      }
      return v === 0 ? 0 : v;
    }

    function round1(v) {
      if (!Number.isFinite(v)) {
        return 0;
      }
      var r = Math.round(v * 10) / 10;
      return r === 0 ? 0 : r;
    }

    function isValidRect(r) {
      return Boolean(
        r &&
          typeof r === 'object' &&
          Number.isFinite(r.x) &&
          Number.isFinite(r.y) &&
          Number.isFinite(r.w) &&
          Number.isFinite(r.h) &&
          r.w > 0 &&
          r.h > 0
      );
    }

    function sanitizeDash(dash) {
      if (!Array.isArray(dash)) {
        return null;
      }
      var out = [];
      for (var i = 0; i < dash.length; i += 1) {
        var v = dash[i];
        if (Number.isFinite(v) && v >= 0) {
          out.push(v);
        }
      }
      return out;
    }

    function toSafeLabelString(val) {
      if (val === null || val === undefined) {
        return '';
      }
      var t = typeof val;
      if (t === 'string') {
        return val;
      }
      if (t === 'number') {
        return Number.isFinite(val) ? String(val === 0 ? 0 : val) : '';
      }
      if (t === 'boolean' || t === 'bigint') {
        return String(val);
      }
      // Safely reject objects (incl. Object.create(null)), symbols, and functions via pure typeof checks
      return '';
    }

    function createLinearScale(d0, d1, r0, r1) {
      var dom0 = Number.isFinite(d0) ? d0 : 0;
      var dom1 = Number.isFinite(d1) ? d1 : 1;
      var rng0 = Number.isFinite(r0) ? r0 : 0;
      var rng1 = Number.isFinite(r1) ? r1 : 1;
      var dSpan = dom1 - dom0;
      var rSpan = rng1 - rng0;
      var rMin = Math.min(rng0, rng1);
      var rMax = Math.max(rng0, rng1);
      var rMid = rng0 / 2 + rng1 / 2;

      function scale(v) {
        if (
          !Number.isFinite(v) ||
          !Number.isFinite(dSpan) ||
          !Number.isFinite(rSpan) ||
          Math.abs(dSpan) < 1e-12
        ) {
          return rMid;
        }
        var out = rng0 + ((v - dom0) / dSpan) * rSpan;
        return Number.isFinite(out) ? out : rMid;
      }

      scale.domain = [dom0, dom1];
      scale.range = [rng0, rng1];
      scale.invert = function invert(px) {
        if (
          !Number.isFinite(px) ||
          !Number.isFinite(dSpan) ||
          !Number.isFinite(rSpan) ||
          Math.abs(rSpan) < 1e-12
        ) {
          return dom0;
        }
        var out = dom0 + ((px - rng0) / rSpan) * dSpan;
        return Number.isFinite(out) ? out : dom0;
      };
      scale.clamp = function clampScale(v) {
        return clamp(scale(v), rMin, rMax);
      };
      return scale;
    }

    function niceStep(span, targetTicks) {
      var s = Math.abs(Number.isFinite(span) ? span : 1);
      if (s < 1e-12) {
        return 1;
      }
      var target = Number.isFinite(targetTicks) && targetTicks > 0 ? targetTicks : 5;
      var rough = s / target;
      if (!Number.isFinite(rough) || rough <= 0) {
        return 1;
      }
      var exp = Math.floor(Math.log10(rough));
      var mag = Math.pow(10, exp);
      if (!Number.isFinite(mag) || mag <= 0) {
        return 1;
      }
      var frac = rough / mag;
      var nice;
      if (frac <= 1.2) {
        nice = 1;
      } else if (frac <= 2.2) {
        nice = 2;
      } else if (frac <= 3.5) {
        nice = 2.5;
      } else if (frac <= 6.5) {
        nice = 5;
      } else {
        nice = 10;
      }
      var step = nice * mag;
      return Number.isFinite(step) && step > 0 ? step : 1;
    }

    function formatTickNumber(val, decimals) {
      if (!Number.isFinite(val)) {
        return '0';
      }
      var clean = Math.abs(val) < 1e-11 ? 0 : val;
      var text;
      if (typeof decimals === 'number' && Number.isFinite(decimals)) {
        text = clean.toFixed(Math.max(0, Math.min(6, Math.floor(decimals))));
      } else if (Math.abs(clean - Math.round(clean)) < 1e-9) {
        text = String(Math.round(clean));
      } else {
        text = clean.toFixed(2).replace(/\.?0+$/, '');
      }
      if (/^-0(?:\.0+)?$/.test(text)) {
        return text.slice(1);
      }
      return text;
    }

    function getVisualScale(opts) {
      var o = opts || {};
      if (Number.isFinite(o.scale) && o.scale > 0) {
        return o.scale;
      }
      var isCompact = Boolean(o.compact || (Number.isFinite(o.cssWidth) && o.cssWidth < 460));
      if (o.projectionMode && !isCompact) {
        return FONTS.projectionFactor;
      }
      if (o.projectionMode && isCompact) {
        return 1.04;
      }
      if (isCompact) {
        return FONTS.compactFactor;
      }
      return 1.0;
    }

    function buildMathFont(size, opts) {
      var o = opts || {};
      var px = Number.isFinite(size) && size > 0 ? size : FONTS.baseSize;
      return (o.italic ? 'italic ' : '') + (o.bold ? '700 ' : '') + px.toFixed(1) + 'px ' + FONTS.mathFamily;
    }

    function buildUiFont(size, opts) {
      var o = opts || {};
      var px = Number.isFinite(size) && size > 0 ? size : FONTS.cnSize;
      return (o.bold ? '600 ' : '') + px.toFixed(1) + 'px ' + FONTS.uiFamily;
    }

    function pathRoundedRect(ctx, x, y, w, h, r) {
      if (
        !ctx ||
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        !Number.isFinite(w) ||
        !Number.isFinite(h) ||
        w <= 0 ||
        h <= 0
      ) {
        return false;
      }
      var safeR = Number.isFinite(r) ? r : 0;
      var rad = Math.max(0, Math.min(safeR, w / 2, h / 2));
      ctx.beginPath();
      if (rad < 0.5) {
        ctx.rect(x, y, w, h);
        return true;
      }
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
      return true;
    }

    /* ==================== HiDPI Canvas Setup ==================== */

    function setupHiDPICanvas(canvas, options) {
      var opts = options || {};
      if (!canvas) {
        return {
          ctx: null,
          cssWidth: 0,
          cssHeight: 0,
          pixelWidth: 0,
          pixelHeight: 0,
          dpr: 1,
          skipped: true
        };
      }

      var rawDpr =
        opts.dpr != null
          ? opts.dpr
          : typeof window !== 'undefined' && Number.isFinite(window.devicePixelRatio)
            ? window.devicePixelRatio
            : 1;
      var maxDpr = Number.isFinite(opts.maxDpr) && opts.maxDpr >= 1 ? opts.maxDpr : 3;
      var dpr = clamp(rawDpr, 1, maxDpr);

      var rect =
        typeof canvas.getBoundingClientRect === 'function'
          ? canvas.getBoundingClientRect()
          : { width: 0, height: 0 };
      var cssWidth = opts.cssWidth != null ? opts.cssWidth : rect.width || canvas.clientWidth || 0;
      var cssHeight = opts.cssHeight != null ? opts.cssHeight : rect.height || canvas.clientHeight || 0;

      if (!Number.isFinite(cssWidth) || !Number.isFinite(cssHeight) || cssWidth < 2 || cssHeight < 2) {
        return {
          ctx: null,
          cssWidth: Number.isFinite(cssWidth) ? Math.max(0, cssWidth) : 0,
          cssHeight: Number.isFinite(cssHeight) ? Math.max(0, cssHeight) : 0,
          pixelWidth: 0,
          pixelHeight: 0,
          dpr: dpr,
          skipped: true
        };
      }

      var pixelWidth = Math.max(1, Math.round(cssWidth * dpr));
      var pixelHeight = Math.max(1, Math.round(cssHeight * dpr));
      if (!Number.isFinite(pixelWidth) || !Number.isFinite(pixelHeight)) {
        return {
          ctx: null,
          cssWidth: 0,
          cssHeight: 0,
          pixelWidth: 0,
          pixelHeight: 0,
          dpr: dpr,
          skipped: true
        };
      }
      if (canvas.width !== pixelWidth) {
        canvas.width = pixelWidth;
      }
      if (canvas.height !== pixelHeight) {
        canvas.height = pixelHeight;
      }

      var ctx = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
      if (!ctx) {
        return {
          ctx: null,
          cssWidth: cssWidth,
          cssHeight: cssHeight,
          pixelWidth: pixelWidth,
          pixelHeight: pixelHeight,
          dpr: dpr,
          skipped: true
        };
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalAlpha = 1;
      if (typeof ctx.setLineDash === 'function') {
        ctx.setLineDash([]);
      }
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'miter';
      ctx.shadowBlur = 0;
      ctx.shadowColor = 'transparent';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';

      if (opts.clear !== false) {
        var bg = opts.background === undefined ? COLORS.plotSurface : opts.background;
        var cw = Math.ceil(cssWidth);
        var ch = Math.ceil(cssHeight);
        if (bg === null || bg === 'transparent') {
          ctx.clearRect(0, 0, cw, ch);
        } else {
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, cw, ch);
        }
      }

      return {
        ctx: ctx,
        cssWidth: cssWidth,
        cssHeight: cssHeight,
        pixelWidth: pixelWidth,
        pixelHeight: pixelHeight,
        dpr: dpr,
        skipped: false
      };
    }

    /* ==================== Label Bounding-Box Telemetry & Collision Avoidance ==================== */

    var NUDGE_RING_OFFSETS = (function buildNudgeRings() {
      var out = [];
      for (var ring = 1; ring <= 6; ring += 1) {
        var ringPts = [];
        for (var iy = -ring; iy <= ring; iy += 1) {
          for (var ix = -ring; ix <= ring; ix += 1) {
            if (Math.max(Math.abs(ix), Math.abs(iy)) === ring) {
              ringPts.push([ix, iy]);
            }
          }
        }
        ringPts.sort(function (a, b) {
          var da = a[0] * a[0] + a[1] * a[1];
          var db = b[0] * b[0] + b[1] * b[1];
          if (da !== db) return da - db;
          var ax = Math.abs(a[0]);
          var bx = Math.abs(b[0]);
          if (ax !== bx) return ax - bx;
          if (a[1] !== b[1]) return a[1] - b[1];
          return b[0] - a[0];
        });
        for (var k = 0; k < ringPts.length; k += 1) {
          out.push(ringPts[k]);
        }
      }
      return out;
    })();

    function normalizeBounds(b) {
      if (!b || typeof b !== 'object') {
        return { minX: -Infinity, minY: -Infinity, maxX: Infinity, maxY: Infinity, bounded: false };
      }
      var bx = Number.isFinite(b.x) ? b.x : 0;
      var by = Number.isFinite(b.y) ? b.y : 0;
      var bw = b.w != null ? b.w : b.width;
      var bh = b.h != null ? b.h : b.height;
      if (!Number.isFinite(bw) || !Number.isFinite(bh) || bw <= 0 || bh <= 0) {
        return { minX: -Infinity, minY: -Infinity, maxX: Infinity, maxY: Infinity, bounded: false };
      }
      var rawPad = Number.isFinite(b.pad) ? b.pad : 4;
      var pad = clamp(rawPad, 0, Math.min(bw, bh) / 2);
      var minX = bx + pad;
      var minY = by + pad;
      var maxX = bx + bw - pad;
      var maxY = by + bh - pad;
      if (!Number.isFinite(minX) || !Number.isFinite(minY) || !Number.isFinite(maxX) || !Number.isFinite(maxY)) {
        return { minX: -Infinity, minY: -Infinity, maxX: Infinity, maxY: Infinity, bounded: false };
      }
      if (maxX < minX) {
        maxX = minX;
      }
      if (maxY < minY) {
        maxY = minY;
      }
      return {
        minX: minX,
        minY: minY,
        maxX: maxX,
        maxY: maxY,
        bounded: true
      };
    }

    function isBoxOutOfNormalizedBounds(box, nb) {
      if (!box) {
        return false;
      }
      if (!Number.isFinite(box.x) || !Number.isFinite(box.y) || !Number.isFinite(box.w) || !Number.isFinite(box.h)) {
        return true;
      }
      if (!nb.bounded) {
        return false;
      }
      return (
        box.x < nb.minX - 0.1 ||
        box.y < nb.minY - 0.1 ||
        box.x + box.w > nb.maxX + 0.1 ||
        box.y + box.h > nb.maxY + 0.1
      );
    }

    function rectOverlap(a, b, margin) {
      var m = Number.isFinite(margin) ? margin : 0;
      return (
        a.x < b.x + b.w + m &&
        a.x + a.w + m > b.x &&
        a.y < b.y + b.h + m &&
        a.y + a.h + m > b.y
      );
    }

    function overlapArea(a, b) {
      var ox = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
      var oy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
      return ox * oy;
    }

    function createLabelTracker(bounds) {
      var list = [];
      var defaultBounds = normalizeBounds(bounds);

      function add(text, x, y, w, h) {
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(w) || !Number.isFinite(h)) {
          return null;
        }
        if (w <= 0 || h <= 0) {
          return null;
        }
        var box = {
          text: toSafeLabelString(text),
          x: round1(x),
          y: round1(y),
          w: Math.max(0.1, round1(w)),
          h: Math.max(0.1, round1(h))
        };
        list.push(box);
        return { text: box.text, x: box.x, y: box.y, w: box.w, h: box.h };
      }

      function boxes() {
        var out = new Array(list.length);
        for (var i = 0; i < list.length; i += 1) {
          var b = list[i];
          out[i] = { text: b.text, x: b.x, y: b.y, w: b.w, h: b.h };
        }
        return out;
      }

      function findOverlaps(margin) {
        var m = Number.isFinite(margin) ? margin : 0;
        var hits = [];
        for (var i = 0; i < list.length; i += 1) {
          for (var j = i + 1; j < list.length; j += 1) {
            if (rectOverlap(list[i], list[j], m)) {
              hits.push({
                indexA: i,
                indexB: j,
                a: list[i],
                b: list[j],
                area: round1(overlapArea(list[i], list[j]))
              });
            }
          }
        }
        return hits;
      }

      function overlaps(boxOrMargin, margin) {
        if (boxOrMargin && typeof boxOrMargin === 'object') {
          var m = Number.isFinite(margin) ? margin : 0;
          for (var i = 0; i < list.length; i += 1) {
            if (rectOverlap(boxOrMargin, list[i], m)) {
              return true;
            }
          }
          return false;
        }
        return findOverlaps(typeof boxOrMargin === 'number' ? boxOrMargin : 0);
      }

      function isOutOfBounds(box, customBounds) {
        var nb = customBounds ? normalizeBounds(customBounds) : defaultBounds;
        return isBoxOutOfNormalizedBounds(box, nb);
      }

      function findOutOfBounds(customBounds) {
        var nb = customBounds ? normalizeBounds(customBounds) : defaultBounds;
        if (!nb.bounded) {
          return [];
        }
        var out = [];
        for (var i = 0; i < list.length; i += 1) {
          var box = list[i];
          var edges = [];
          if (box.x < nb.minX - 0.1) edges.push('left');
          if (box.x + box.w > nb.maxX + 0.1) edges.push('right');
          if (box.y < nb.minY - 0.1) edges.push('top');
          if (box.y + box.h > nb.maxY + 0.1) edges.push('bottom');
          if (edges.length > 0) {
            out.push({ index: i, box: box, edges: edges });
          }
        }
        return out;
      }

      function clampBox(x, y, w, h, customBounds) {
        var nb = customBounds ? normalizeBounds(customBounds) : defaultBounds;
        var sw = Number.isFinite(w) && w > 0 ? w : 0;
        var sh = Number.isFinite(h) && h > 0 ? h : 0;
        var sx = Number.isFinite(x) ? x : nb.bounded ? nb.minX : 0;
        var sy = Number.isFinite(y) ? y : nb.bounded ? nb.minY : 0;
        if (!nb.bounded) {
          return { x: sx, y: sy, clamped: sx !== x || sy !== y };
        }
        var cx = clamp(sx, nb.minX, Math.max(nb.minX, nb.maxX - sw));
        var cy = clamp(sy, nb.minY, Math.max(nb.minY, nb.maxY - sh));
        return { x: cx, y: cy, clamped: cx !== x || cy !== y };
      }

      function totalOverlapArea(candBox, margin) {
        var sum = 0;
        var m = Number.isFinite(margin) ? margin : 0;
        for (var i = 0; i < list.length; i += 1) {
          if (rectOverlap(candBox, list[i], m)) {
            sum += overlapArea(candBox, list[i]) + 0.1;
          }
        }
        return sum;
      }

      function tryPlace(text, candidates, w, h, opts) {
        if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
          return {
            placed: false,
            collided: true,
            x: null,
            y: null,
            w: 0,
            h: 0,
            box: null
          };
        }
        var o = opts || {};
        var margin = Number.isFinite(o.margin) ? Math.max(0, o.margin) : 2;
        var doClamp = o.clamp !== false;
        var skipIfBlocked = Boolean(o.skipIfBlocked);
        var allowNudge = Boolean(o.allowNudge);
        var record = o.record !== false;
        var customBounds = o.bounds || null;
        var nb = customBounds ? normalizeBounds(customBounds) : defaultBounds;
        var rw = Math.max(0.1, round1(w));
        var rh = Math.max(0.1, round1(h));

        function snapCandidate(px, py) {
          var xVal = px;
          var yVal = py;
          if (doClamp && nb.bounded) {
            xVal = clamp(xVal, nb.minX, Math.max(nb.minX, nb.maxX - rw));
            yVal = clamp(yVal, nb.minY, Math.max(nb.minY, nb.maxY - rh));
          }
          var sx = round1(xVal);
          var sy = round1(yVal);
          if (doClamp && nb.bounded) {
            if (sx + rw > nb.maxX && sx - 0.1 >= nb.minX) {
              sx = round1(sx - 0.1);
            }
            if (sx < nb.minX && sx + 0.1 + rw <= nb.maxX) {
              sx = round1(sx + 0.1);
            }
            if (sy + rh > nb.maxY && sy - 0.1 >= nb.minY) {
              sy = round1(sy - 0.1);
            }
            if (sy < nb.minY && sy + 0.1 + rh <= nb.maxY) {
              sy = round1(sy + 0.1);
            }
          }
          return { x: sx, y: sy, w: rw, h: rh };
        }

        var cands = Array.isArray(candidates) ? candidates : [candidates];
        var evaluated = [];

        // Phase 0: Caller candidates in priority order
        for (var i = 0; i < cands.length; i += 1) {
          var c = cands[i];
          if (!c || !Number.isFinite(c.x) || !Number.isFinite(c.y)) {
            continue;
          }
          var candBox = snapCandidate(c.x, c.y);
          evaluated.push(candBox);
          if (!isBoxOutOfNormalizedBounds(candBox, nb) && !overlaps(candBox, margin)) {
            var recorded = record ? add(text, candBox.x, candBox.y, rw, rh) : candBox;
            return {
              placed: true,
              collided: false,
              x: candBox.x,
              y: candBox.y,
              w: rw,
              h: rh,
              box: recorded
            };
          }
        }

        if (allowNudge && evaluated.length > 0) {
          var base = evaluated[0];
          var stepY = Number.isFinite(o.nudgeStep) && o.nudgeStep > 0 ? o.nudgeStep : rh + margin + 2;
          var stepX = Number.isFinite(o.nudgeStep) && o.nudgeStep > 0 ? o.nudgeStep : rw + margin + 2;

          // Phase 1A: Expanding concentric rings 1..6 (168 offsets)
          for (var k = 0; k < NUDGE_RING_OFFSETS.length; k += 1) {
            var ox = NUDGE_RING_OFFSETS[k][0];
            var oy = NUDGE_RING_OFFSETS[k][1];
            var nBox = snapCandidate(base.x + ox * stepX, base.y + oy * stepY);
            if (k < 24) {
              evaluated.push(nBox);
            }
            if (!isBoxOutOfNormalizedBounds(nBox, nb) && !overlaps(nBox, margin)) {
              var nudged = record ? add(text, nBox.x, nBox.y, rw, rh) : nBox;
              return {
                placed: true,
                collided: false,
                x: nBox.x,
                y: nBox.y,
                w: rw,
                h: rh,
                box: nudged
              };
            }
          }

          // Phase 1B: Bounded distance-pruned fine fallback grid scan
          if (nb.bounded) {
            var availMinX = nb.minX;
            var availMaxX = nb.maxX - rw;
            var availMinY = nb.minY;
            var availMaxY = nb.maxY - rh;
            if (availMaxX >= availMinX && availMaxY >= availMinY) {
              var spanX = availMaxX - availMinX;
              var spanY = availMaxY - availMinY;
              var cols = spanX <= 0 ? 1 : clamp(Math.ceil(spanX / Math.max(8, (rw + margin) * 0.5)) + 1, 2, 28);
              var rows = spanY <= 0 ? 1 : clamp(Math.ceil(spanY / Math.max(8, (rh + margin) * 0.5)) + 1, 2, 24);
              var marginsToTry = margin > 0.2 ? [margin, 0.2] : [margin];
              var bestGrid = null;
              for (var mi = 0; mi < marginsToTry.length && !bestGrid; mi += 1) {
                var mTry = marginsToTry[mi];
                var bestDistSq = Infinity;
                for (var ci = 0; ci < cols; ci += 1) {
                  var gx = cols === 1 ? availMinX : availMinX + (spanX * ci) / (cols - 1);
                  var dx = gx - base.x;
                  var dxSq = dx * dx;
                  if (dxSq >= bestDistSq) {
                    continue;
                  }
                  for (var ri = 0; ri < rows; ri += 1) {
                    var gy = rows === 1 ? availMinY : availMinY + (spanY * ri) / (rows - 1);
                    var dy = gy - base.y;
                    var d2 = dxSq + dy * dy;
                    if (d2 >= bestDistSq) {
                      continue;
                    }
                    var gBox = snapCandidate(gx, gy);
                    if (!isBoxOutOfNormalizedBounds(gBox, nb) && !overlaps(gBox, mTry)) {
                      bestDistSq = d2;
                      bestGrid = gBox;
                    }
                  }
                }
              }
              if (bestGrid) {
                var gridBox = record ? add(text, bestGrid.x, bestGrid.y, rw, rh) : bestGrid;
                return {
                  placed: true,
                  collided: false,
                  x: bestGrid.x,
                  y: bestGrid.y,
                  w: rw,
                  h: rh,
                  box: gridBox
                };
              }
            }
          }
        }

        if (skipIfBlocked || evaluated.length === 0) {
          return {
            placed: false,
            collided: true,
            x: null,
            y: null,
            w: rw,
            h: rh,
            box: null
          };
        }

        var best = evaluated[0];
        var bestScore = totalOverlapArea(best, margin);
        for (var j = 1; j < evaluated.length; j += 1) {
          var score = totalOverlapArea(evaluated[j], margin);
          if (score < bestScore) {
            best = evaluated[j];
            bestScore = score;
          }
        }

        var finalBox = record ? add(text, best.x, best.y, rw, rh) : best;
        return {
          placed: true,
          collided: true,
          x: best.x,
          y: best.y,
          w: rw,
          h: rh,
          box: finalBox
        };
      }

      function clear() {
        list.length = 0;
      }

      function getBounds() {
        return {
          minX: defaultBounds.minX,
          minY: defaultBounds.minY,
          maxX: defaultBounds.maxX,
          maxY: defaultBounds.maxY,
          bounded: defaultBounds.bounded
        };
      }

      return {
        add: add,
        boxes: boxes,
        overlaps: overlaps,
        findOverlaps: findOverlaps,
        isOutOfBounds: isOutOfBounds,
        findOutOfBounds: findOutOfBounds,
        clampBox: clampBox,
        tryPlace: tryPlace,
        clear: clear,
        getBounds: getBounds
      };
    }

    /* ==================== Textbook Canvas Math Label Parser & Renderer ==================== */

    function pushRun(runs, text, kind, italic, bold, script, vec) {
      if (!text) {
        return;
      }
      var last = runs.length > 0 ? runs[runs.length - 1] : null;
      if (
        last &&
        !vec &&
        !last.vec &&
        last.kind === kind &&
        last.italic === italic &&
        last.bold === bold &&
        last.script === script
      ) {
        last.text += text;
        return;
      }
      runs.push({
        text: text,
        kind: kind,
        italic: Boolean(italic),
        bold: Boolean(bold),
        script: script || 'normal',
        vec: Boolean(vec)
      });
    }

    function appendSegmentRuns(runs, str, opts) {
      var forceUpright = Boolean(opts.forceUpright);
      var bold = Boolean(opts.bold);
      var script = opts.script || 'normal';
      var isTextMode = opts.mode === 'text';

      for (var i = 0; i < str.length; i += 1) {
        var ch = str.charAt(i);
        var prev = i > 0 ? str.charAt(i - 1) : '';
        var next = i + 1 < str.length ? str.charAt(i + 1) : '';

        if (ch === "'") {
          pushRun(runs, '\u2032', 'math', false, bold, script, false);
          continue;
        }

        if (ch === '-') {
          var isHyphenBetweenVars =
            script === 'normal' &&
            /[A-Za-z]/.test(prev) &&
            /[A-Za-z]/.test(next);
          var glyph = isHyphenBetweenVars ? '-' : '\u2212';
          pushRun(runs, glyph, 'math', false, bold, script, false);
          continue;
        }

        if (CJK_CHAR_RE.test(ch)) {
          pushRun(runs, ch, 'ui', false, bold, script, false);
          continue;
        }

        var italic =
          !forceUpright &&
          !isTextMode &&
          script === 'normal' &&
          ITALIC_CHAR_RE.test(ch);
        pushRun(runs, ch, 'math', italic, bold, script, false);
      }
    }

    function readBracedOrSingle(str, startIdx) {
      if (startIdx >= str.length) {
        return { content: '', nextIdx: startIdx };
      }
      if (str.charAt(startIdx) === '{') {
        var depth = 1;
        var idx = startIdx + 1;
        while (idx < str.length && depth > 0) {
          var c = str.charAt(idx);
          if (c === '{') depth += 1;
          else if (c === '}') depth -= 1;
          idx += 1;
        }
        var end = depth === 0 ? idx - 1 : idx;
        return {
          content: str.slice(startIdx + 1, Math.max(startIdx + 1, end)),
          nextIdx: idx
        };
      }
      return {
        content: str.charAt(startIdx),
        nextIdx: startIdx + 1
      };
    }

    function parseStringIntoRuns(str, runs, plainParts, opts) {
      var mode = opts.mode || 'math';
      var bold = Boolean(opts.bold);
      var i = 0;

      while (i < str.length) {
        var ch = str.charAt(i);

        if (ch === '{') {
          var grp = readBracedOrSingle(str, i);
          var inner = grp.content;
          if (inner.indexOf('rm:') === 0) {
            var rmText = inner.slice(3);
            appendSegmentRuns(runs, rmText, { forceUpright: true, bold: bold, script: 'normal', mode: mode });
            plainParts.push(rmText);
            i = grp.nextIdx;
            continue;
          }
          if (inner.indexOf('vec:') === 0) {
            var vecText = inner.slice(4);
            if (vecText.length > 0) {
              var isCjkVec = CJK_CHAR_RE.test(vecText);
              var isItalicVec = !isCjkVec && mode !== 'text' && ITALIC_CHAR_RE.test(vecText.charAt(0));
              pushRun(runs, vecText, isCjkVec ? 'ui' : 'math', isItalicVec, bold, 'normal', true);
              plainParts.push(vecText);
            }
            i = grp.nextIdx;
            continue;
          }
          appendSegmentRuns(runs, inner, { forceUpright: false, bold: bold, script: 'normal', mode: mode });
          plainParts.push(inner);
          i = grp.nextIdx;
          continue;
        }

        if ((ch === '_' || ch === '^') && i + 1 < str.length) {
          var scriptType = ch === '_' ? 'sub' : 'sup';
          var scriptGrp = readBracedOrSingle(str, i + 1);
          appendSegmentRuns(runs, scriptGrp.content, {
            forceUpright: true,
            bold: bold,
            script: scriptType,
            mode: mode
          });
          plainParts.push(ch + scriptGrp.content);
          i = scriptGrp.nextIdx;
          continue;
        }

        // Accumulate normal run until next special token
        var j = i + 1;
        while (j < str.length) {
          var cj = str.charAt(j);
          if (cj === '{' || cj === '_' || cj === '^') {
            break;
          }
          j += 1;
        }
        var slice = str.slice(i, j);
        appendSegmentRuns(runs, slice, { forceUpright: false, bold: bold, script: 'normal', mode: mode });
        plainParts.push(slice);
        i = j;
      }
    }

    function parseObjectIntoRuns(obj, runs, plainParts, opts) {
      var bold = obj.bold !== undefined ? Boolean(obj.bold) : Boolean(opts.bold);
      var mode = typeof obj.mode === 'string' && obj.mode ? obj.mode : opts.mode || 'math';

      if (obj.prefix !== undefined) {
        var prefixStr = toSafeLabelString(obj.prefix);
        if (prefixStr.length > 0) {
          parseStringIntoRuns(prefixStr, runs, plainParts, { mode: mode, bold: bold });
        }
      }

      if (obj.text !== undefined) {
        var textStr = toSafeLabelString(obj.text);
        if (textStr.length > 0) {
          var script = obj.sub ? 'sub' : obj.sup ? 'sup' : 'normal';
          var kind = CJK_CHAR_RE.test(textStr) ? 'ui' : 'math';
          var italic =
            obj.italic !== undefined
              ? Boolean(obj.italic)
              : kind === 'math' && script === 'normal' && ITALIC_CHAR_RE.test(textStr.charAt(0));
          pushRun(runs, textStr, kind, italic, bold, script, Boolean(obj.vec));
          plainParts.push((script === 'sub' ? '_' : script === 'sup' ? '^' : '') + textStr);
        }
        return;
      }

      if (obj.sym !== undefined) {
        var symStr = toSafeLabelString(obj.sym);
        if (symStr.length > 0) {
          if (obj.vec) {
            var symKind = CJK_CHAR_RE.test(symStr) ? 'ui' : 'math';
            var symItalic = symKind === 'math' && ITALIC_CHAR_RE.test(symStr.charAt(0));
            pushRun(runs, symStr, symKind, symItalic, bold, 'normal', true);
            plainParts.push(symStr);
          } else {
            appendSegmentRuns(runs, symStr, { forceUpright: false, bold: bold, script: 'normal', mode: mode });
            plainParts.push(symStr);
          }
        }
      }

      if (obj.sub !== undefined && obj.sub !== '') {
        var subStr = toSafeLabelString(obj.sub);
        if (subStr.length > 0) {
          appendSegmentRuns(runs, subStr, { forceUpright: true, bold: bold, script: 'sub', mode: mode });
          plainParts.push('_' + subStr);
        }
      }

      if (obj.sup !== undefined && obj.sup !== '') {
        var supStr = toSafeLabelString(obj.sup);
        if (supStr.length > 0) {
          appendSegmentRuns(runs, supStr, { forceUpright: true, bold: bold, script: 'sup', mode: mode });
          plainParts.push('^' + supStr);
        }
      }

      if (obj.unit !== undefined && obj.unit !== '') {
        var unitStr = toSafeLabelString(obj.unit);
        if (unitStr.length > 0) {
          appendSegmentRuns(runs, ' / ', { forceUpright: true, bold: bold, script: 'normal', mode: 'text' });
          plainParts.push(' / ');
          parseStringIntoRuns(unitStr, runs, plainParts, { mode: 'text', bold: bold });
        }
      }

      if (obj.suffix !== undefined && obj.suffix !== '') {
        var suffixStr = toSafeLabelString(obj.suffix);
        if (suffixStr.length > 0) {
          appendSegmentRuns(runs, suffixStr, { forceUpright: true, bold: bold, script: 'normal', mode: 'text' });
          plainParts.push(suffixStr);
        }
      }
    }

    function parseMathSpec(spec, opts) {
      var o = opts && typeof opts === 'object' ? opts : {};
      var runs = [];
      var plainParts = [];

      if (spec === null || spec === undefined) {
        return { runs: runs, plainText: '' };
      }

      if (Array.isArray(spec)) {
        for (var i = 0; i < spec.length; i += 1) {
          var item = spec[i];
          if (item && typeof item === 'object' && !Array.isArray(item)) {
            parseObjectIntoRuns(item, runs, plainParts, o);
          } else {
            var itemStr = toSafeLabelString(item);
            if (itemStr.length > 0) {
              parseStringIntoRuns(itemStr, runs, plainParts, o);
            }
          }
        }
      } else if (typeof spec === 'object') {
        parseObjectIntoRuns(spec, runs, plainParts, o);
      } else {
        var specStr = toSafeLabelString(spec);
        if (specStr.length > 0) {
          parseStringIntoRuns(specStr, runs, plainParts, o);
        }
      }

      return {
        runs: runs,
        plainText: plainParts.join('')
      };
    }

    function measureMathLabel(ctx, spec, opts) {
      var o = opts || {};
      var scale = getVisualScale(o);
      var rawFontSize = Number.isFinite(o.fontSize) && o.fontSize > 0 ? o.fontSize : FONTS.baseSize;
      var baseSize = rawFontSize * scale;
      var parsed = parseMathSpec(spec, o);
      var runs = parsed.runs;

      var measuredRuns = new Array(runs.length);
      var totalAdvance = 0;
      var minTop = -baseSize * 0.78;
      var maxBottom = baseSize * 0.22;

      if (ctx && typeof ctx.save === 'function') {
        ctx.save();
      }

      for (var i = 0; i < runs.length; i += 1) {
        var run = runs[i];
        var runSize =
          run.script === 'normal'
            ? baseSize
            : Math.max(8.5, baseSize * (run.script === 'sub' ? FONTS.subRatio : FONTS.supRatio));
        var dy =
          run.script === 'sub'
            ? baseSize * FONTS.subDyRatio
            : run.script === 'sup'
              ? baseSize * FONTS.supDyRatio
              : 0;
        var fontStr =
          run.kind === 'ui'
            ? buildUiFont(runSize, { bold: run.bold })
            : buildMathFont(runSize, { italic: run.italic, bold: run.bold });

        var metrics = { width: run.text.length * runSize * 0.6 };
        if (ctx) {
          ctx.font = fontStr;
          if (typeof ctx.measureText === 'function') {
            metrics = ctx.measureText(run.text) || metrics;
          }
        }

        var rawWidth =
          Number.isFinite(metrics.width) && metrics.width >= 0 ? metrics.width : run.text.length * runSize * 0.6;
        var width = rawWidth + (run.italic ? runSize * 0.06 : 0);
        var ascent =
          Number.isFinite(metrics.actualBoundingBoxAscent) && metrics.actualBoundingBoxAscent > 0
            ? metrics.actualBoundingBoxAscent
            : runSize * 0.8;
        var descent =
          Number.isFinite(metrics.actualBoundingBoxDescent) && metrics.actualBoundingBoxDescent > 0
            ? metrics.actualBoundingBoxDescent
            : runSize * 0.22;
        var vecHeadroom = run.vec ? Math.max(3.5, baseSize * 0.28) : 0;

        minTop = Math.min(minTop, dy - ascent - vecHeadroom);
        maxBottom = Math.max(maxBottom, dy + descent);

        measuredRuns[i] = {
          text: run.text,
          kind: run.kind,
          italic: run.italic,
          bold: run.bold,
          script: run.script,
          vec: run.vec,
          font: fontStr,
          size: runSize,
          dy: dy,
          xOffset: totalAdvance,
          width: width,
          ascent: ascent,
          descent: descent
        };
        totalAdvance += width;
      }

      if (ctx && typeof ctx.restore === 'function') {
        ctx.restore();
      }

      var hasBg = Boolean(o.bg || o.borderColor);
      var padX = hasBg ? (Number.isFinite(o.padX) && o.padX >= 0 ? o.padX : 3) : 0;
      var padY = hasBg ? (Number.isFinite(o.padY) && o.padY >= 0 ? o.padY : 1.5) : 0;
      var contentH = Math.max(baseSize, maxBottom - minTop);

      return {
        runs: measuredRuns,
        plainText: parsed.plainText,
        baseSize: baseSize,
        totalAdvance: totalAdvance,
        minTop: minTop,
        maxBottom: maxBottom,
        padX: padX,
        padY: padY,
        width: totalAdvance + 2 * padX,
        height: contentH + 2 * padY
      };
    }

    function anchorToTopLeft(ax, ay, align, baseline, meas) {
      var boxX = ax;
      if (align === 'center') {
        boxX = ax - meas.width / 2;
      } else if (align === 'right') {
        boxX = ax - meas.width;
      }

      var boxY;
      if (baseline === 'top') {
        boxY = ay;
      } else if (baseline === 'middle') {
        boxY = ay - meas.height / 2;
      } else if (baseline === 'bottom') {
        boxY = ay - meas.height;
      } else {
        // alphabetic baseline
        boxY = ay + meas.minTop - meas.padY;
      }
      return { x: boxX, y: boxY };
    }

    function drawMiniVectorArrow(ctx, x, y, width, color, size) {
      var xStart = x + 0.5;
      var xEnd = x + Math.max(width - 0.5, size * 0.45);
      var head = Math.max(2.2, Math.min(3.5, size * 0.22));
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(0.9, size * 0.08);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(xStart, y);
      ctx.lineTo(xEnd, y);
      ctx.moveTo(xEnd - head, y - head * 0.65);
      ctx.lineTo(xEnd, y);
      ctx.lineTo(xEnd - head, y + head * 0.65);
      ctx.stroke();
      ctx.restore();
    }

    function drawMathLabel(ctx, spec, x, y, opts) {
      var o = opts || {};
      var hasFiniteCandidate = Number.isFinite(x) && Number.isFinite(y);
      if (!hasFiniteCandidate && Array.isArray(o.candidates)) {
        for (var ci = 0; ci < o.candidates.length; ci += 1) {
          var cc = o.candidates[ci];
          if (cc && Number.isFinite(cc.x) && Number.isFinite(cc.y)) {
            hasFiniteCandidate = true;
            break;
          }
        }
      }
      if (!hasFiniteCandidate) {
        var parsedEarly = parseMathSpec(spec, o);
        return { drawn: false, box: null, width: 0, height: 0, plainText: parsedEarly.plainText };
      }

      var meas = measureMathLabel(ctx, spec, o);
      if (meas.runs.length === 0) {
        return { drawn: false, box: null, width: 0, height: 0, plainText: '' };
      }

      var defaultAlign = o.align || 'left';
      var defaultBaseline = o.baseline || 'alphabetic';
      var topLeftCandidates = [];

      if (Array.isArray(o.candidates) && o.candidates.length > 0) {
        for (var i = 0; i < o.candidates.length; i += 1) {
          var cand = o.candidates[i];
          if (!cand || !Number.isFinite(cand.x) || !Number.isFinite(cand.y)) {
            continue;
          }
          topLeftCandidates.push(
            anchorToTopLeft(
              cand.x,
              cand.y,
              cand.align || defaultAlign,
              cand.baseline || defaultBaseline,
              meas
            )
          );
        }
      }
      if (topLeftCandidates.length === 0 && Number.isFinite(x) && Number.isFinite(y)) {
        topLeftCandidates.push(anchorToTopLeft(x, y, defaultAlign, defaultBaseline, meas));
      }
      if (
        topLeftCandidates.length === 0 ||
        !Number.isFinite(meas.width) ||
        !Number.isFinite(meas.height) ||
        meas.width <= 0 ||
        meas.height <= 0
      ) {
        return { drawn: false, box: null, width: 0, height: 0, plainText: meas.plainText };
      }

      var boxX = topLeftCandidates[0].x;
      var boxY = topLeftCandidates[0].y;
      var placedBox = {
        text: meas.plainText,
        x: round1(boxX),
        y: round1(boxY),
        w: Math.max(0.1, round1(meas.width)),
        h: Math.max(0.1, round1(meas.height))
      };

      if (o.labelTracker && typeof o.labelTracker.tryPlace === 'function') {
        var placement = o.labelTracker.tryPlace(meas.plainText, topLeftCandidates, meas.width, meas.height, {
          margin: o.margin,
          clamp: o.clamp,
          skipIfBlocked: o.skipIfBlocked,
          allowNudge: o.allowNudge,
          record: o.record,
          bounds: o.bounds
        });
        if (!placement.placed) {
          return { drawn: false, box: null, width: meas.width, height: meas.height, plainText: meas.plainText };
        }
        boxX = placement.x;
        boxY = placement.y;
        placedBox = placement.box;
      }

      if (!Number.isFinite(boxX) || !Number.isFinite(boxY)) {
        return { drawn: false, box: null, width: 0, height: 0, plainText: meas.plainText };
      }

      if (ctx) {
        ctx.save();
        if (o.bg || o.borderColor) {
          var isBadge = Boolean(o.borderColor);
          var borderRadius = Number.isFinite(o.borderRadius) ? o.borderRadius : isBadge ? 6 : 4;
          ctx.save();
          if (isBadge) {
            ctx.shadowColor = 'rgba(15, 23, 42, 0.07)';
            ctx.shadowBlur = 6;
            ctx.shadowOffsetY = 1.5;
          }
          pathRoundedRect(ctx, boxX, boxY, meas.width, meas.height, borderRadius);
          if (o.bg) {
            ctx.fillStyle = isBadge && o.bg === COLORS.labelBg ? COLORS.pillBg : o.bg;
            ctx.fill();
          }
          ctx.shadowColor = 'transparent';
          ctx.shadowBlur = 0;
          ctx.shadowOffsetY = 0;
          if (o.borderColor) {
            ctx.strokeStyle = o.borderColor;
            ctx.globalAlpha = 0.45;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
          ctx.restore();
        }

        var color = o.color || COLORS.ink;
        var drawX = boxX + meas.padX;
        var baselineY = boxY + meas.padY - meas.minTop;

        ctx.fillStyle = color;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';

        for (var r = 0; r < meas.runs.length; r += 1) {
          var run = meas.runs[r];
          ctx.font = run.font;
          ctx.fillText(run.text, drawX + run.xOffset, baselineY + run.dy);
          if (run.vec) {
            drawMiniVectorArrow(ctx, drawX + run.xOffset, baselineY + run.dy - run.ascent - 2.2, run.width, color, run.size);
          }
        }
        ctx.restore();
      }

      return {
        drawn: true,
        box: placedBox,
        width: meas.width,
        height: meas.height,
        plainText: meas.plainText
      };
    }

    /* ==================== physvg-Grade Primitives ==================== */

    function resolveTickPixel(tick, scale) {
      var hasScale = typeof scale === 'function';
      if (typeof tick === 'number') {
        return Number.isFinite(tick) ? (hasScale ? scale(tick) : tick) : NaN;
      }
      if (tick && typeof tick === 'object') {
        if (Number.isFinite(tick.px)) {
          return tick.px;
        }
        if (Number.isFinite(tick.value) && hasScale) {
          return scale(tick.value);
        }
      }
      return NaN;
    }

    function drawGrid(ctx, rect, xTicks, yTicks, opts) {
      if (!ctx || !isValidRect(rect)) {
        return;
      }
      var o = opts || {};
      var lineWidth = Number.isFinite(o.lineWidth) && o.lineWidth > 0 ? o.lineWidth : STROKES.grid;
      var snap = lineWidth <= 1.2;
      var color = o.color || COLORS.gridMinor;
      var majorColor = o.majorColor || COLORS.grid;
      var dash = sanitizeDash(o.dash);

      ctx.save();
      ctx.lineWidth = lineWidth;
      if (dash !== null && typeof ctx.setLineDash === 'function') {
        ctx.setLineDash(dash);
      }

      var xs = Array.isArray(xTicks) ? xTicks : [];
      for (var i = 0; i < xs.length; i += 1) {
        var tx = resolveTickPixel(xs[i], o.xScale);
        if (!Number.isFinite(tx) || tx < rect.x - 0.5 || tx > rect.x + rect.w + 0.5) {
          continue;
        }
        var px = snap ? Math.round(tx) + 0.5 : tx;
        ctx.strokeStyle = xs[i] && xs[i].major ? majorColor : color;
        ctx.beginPath();
        ctx.moveTo(px, rect.y);
        ctx.lineTo(px, rect.y + rect.h);
        ctx.stroke();
      }

      var ys = Array.isArray(yTicks) ? yTicks : [];
      for (var j = 0; j < ys.length; j += 1) {
        var ty = resolveTickPixel(ys[j], o.yScale);
        if (!Number.isFinite(ty) || ty < rect.y - 0.5 || ty > rect.y + rect.h + 0.5) {
          continue;
        }
        var py = snap ? Math.round(ty) + 0.5 : ty;
        ctx.strokeStyle = ys[j] && ys[j].major ? majorColor : color;
        ctx.beginPath();
        ctx.moveTo(rect.x, py);
        ctx.lineTo(rect.x + rect.w, py);
        ctx.stroke();
      }

      if (o.border) {
        ctx.strokeStyle = o.borderColor || COLORS.grid;
        ctx.lineWidth = 1;
        if (typeof ctx.setLineDash === 'function') {
          ctx.setLineDash([]);
        }
        ctx.strokeRect(Math.round(rect.x) + 0.5, Math.round(rect.y) + 0.5, Math.round(rect.w), Math.round(rect.h));
      }

      ctx.restore();
    }

    function drawTriangleHead(ctx, tipX, tipY, ux, uy, headLen, headWidth, color) {
      if (
        !ctx ||
        !Number.isFinite(tipX) ||
        !Number.isFinite(tipY) ||
        !Number.isFinite(ux) ||
        !Number.isFinite(uy) ||
        !Number.isFinite(headLen) ||
        !Number.isFinite(headWidth) ||
        headLen <= 0 ||
        headWidth <= 0
      ) {
        return;
      }
      var bx = tipX - ux * headLen;
      var by = tipY - uy * headLen;
      var nx = -uy;
      var ny = ux;
      var hw = headWidth / 2;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(bx + nx * hw, by + ny * hw);
      ctx.lineTo(bx - nx * hw, by - ny * hw);
      ctx.closePath();
      ctx.fill();
    }

    function drawAxes(ctx, rect, opts) {
      if (!ctx || !isValidRect(rect)) {
        return;
      }
      var o = opts || {};
      var scale = getVisualScale(o);
      var xScaleFn = typeof o.xScale === 'function' ? o.xScale : null;
      var yScaleFn = typeof o.yScale === 'function' ? o.yScale : null;
      var originX = Number.isFinite(o.originX)
        ? o.originX
        : xScaleFn
          ? clamp(xScaleFn(0), rect.x, rect.x + rect.w)
          : rect.x;
      var originY = Number.isFinite(o.originY)
        ? o.originY
        : yScaleFn
          ? clamp(yScaleFn(0), rect.y, rect.y + rect.h)
          : rect.y + rect.h / 2;

      var xExtendNeg = Number.isFinite(o.xExtendNeg) && o.xExtendNeg >= 0 ? o.xExtendNeg : 6;
      var xExtendPos = Number.isFinite(o.xExtendPos) && o.xExtendPos >= 0 ? o.xExtendPos : 12;
      var yExtendNeg = Number.isFinite(o.yExtendNeg) && o.yExtendNeg >= 0 ? o.yExtendNeg : 6;
      var yExtendPos = Number.isFinite(o.yExtendPos) && o.yExtendPos >= 0 ? o.yExtendPos : 12;
      var color = o.color || COLORS.axis;
      var lineWidth = Number.isFinite(o.lineWidth) && o.lineWidth > 0 ? o.lineWidth : STROKES.axis * Math.min(scale, 1.15);
      var drawAxisHead = o.arrowLength !== 0 && o.arrowWidth !== 0;
      var arrowLength = drawAxisHead
        ? Number.isFinite(o.arrowLength) && o.arrowLength > 0
          ? o.arrowLength
          : 8 * scale
        : 0;
      var arrowWidth = drawAxisHead
        ? Number.isFinite(o.arrowWidth) && o.arrowWidth > 0
          ? o.arrowWidth
          : 5.4 * scale
        : 0;
      var tickLen = Number.isFinite(o.tickLen) && o.tickLen >= 0 ? o.tickLen : 4;
      var tickFontSize = Number.isFinite(o.fontSize) && o.fontSize > 0 ? o.fontSize : FONTS.tickSize;
      var axisFontSize = Number.isFinite(o.axisFontSize) && o.axisFontSize > 0 ? o.axisFontSize : FONTS.baseSize;

      var xStart = rect.x - xExtendNeg;
      var xEnd = rect.x + rect.w + xExtendPos;
      var yBottom = rect.y + rect.h + yExtendNeg;
      var yTop = rect.y - yExtendPos;
      if (!Number.isFinite(xStart) || !Number.isFinite(xEnd) || !Number.isFinite(yBottom) || !Number.isFinite(yTop)) {
        return;
      }

      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'butt';

      // X-axis shaft + right arrowhead
      ctx.beginPath();
      ctx.moveTo(xStart, originY);
      ctx.lineTo(xEnd - arrowLength * 0.7, originY);
      ctx.stroke();
      if (drawAxisHead && arrowLength > 0 && arrowWidth > 0) {
        drawTriangleHead(ctx, xEnd, originY, 1, 0, arrowLength, arrowWidth, color);
      }

      // Y-axis shaft + up arrowhead
      ctx.beginPath();
      ctx.moveTo(originX, yBottom);
      ctx.lineTo(originX, yTop + arrowLength * 0.7);
      ctx.stroke();
      if (drawAxisHead && arrowLength > 0 && arrowWidth > 0) {
        drawTriangleHead(ctx, originX, yTop, 0, -1, arrowLength, arrowWidth, color);
      }

      // Tick marks
      var xTicks = Array.isArray(o.xTicks) ? o.xTicks : [];
      var yTicks = Array.isArray(o.yTicks) ? o.yTicks : [];
      if (tickLen > 0) {
        ctx.lineWidth = 1;
        for (var i = 0; i < xTicks.length; i += 1) {
          var tx = resolveTickPixel(xTicks[i], xScaleFn);
          if (!Number.isFinite(tx) || tx < rect.x - 0.5 || tx > rect.x + rect.w + 0.5) continue;
          ctx.beginPath();
          ctx.moveTo(tx, originY - tickLen);
          ctx.lineTo(tx, originY + tickLen * 0.6);
          ctx.stroke();
        }
        for (var j = 0; j < yTicks.length; j += 1) {
          var ty = resolveTickPixel(yTicks[j], yScaleFn);
          if (!Number.isFinite(ty) || ty < rect.y - 0.5 || ty > rect.y + rect.h + 0.5) continue;
          ctx.beginPath();
          ctx.moveTo(originX - tickLen * 0.6, ty);
          ctx.lineTo(originX + tickLen, ty);
          ctx.stroke();
        }
      }
      ctx.restore();

      var labelBaseOpts = {
        color: color,
        labelTracker: o.labelTracker || null,
        bounds: o.bounds || null,
        projectionMode: Boolean(o.projectionMode),
        compact: Boolean(o.compact),
        scale: o.scale
      };

      // Priority 1: Axis labels
      if (o.yLabel) {
        drawMathLabel(ctx, o.yLabel, originX + 8, yTop + 4, {
          color: labelBaseOpts.color,
          fontSize: axisFontSize,
          bg: COLORS.labelBg,
          labelTracker: labelBaseOpts.labelTracker,
          bounds: labelBaseOpts.bounds,
          projectionMode: labelBaseOpts.projectionMode,
          compact: labelBaseOpts.compact,
          scale: labelBaseOpts.scale,
          candidates: [
            { x: originX + 8, y: yTop + 2, align: 'left', baseline: 'top' },
            { x: originX - 8, y: yTop + 2, align: 'right', baseline: 'top' }
          ],
          allowNudge: true
        });
      }

      if (o.xLabel) {
        drawMathLabel(ctx, o.xLabel, xEnd, originY + 14, {
          color: labelBaseOpts.color,
          fontSize: axisFontSize,
          bg: COLORS.labelBg,
          labelTracker: labelBaseOpts.labelTracker,
          bounds: labelBaseOpts.bounds,
          projectionMode: labelBaseOpts.projectionMode,
          compact: labelBaseOpts.compact,
          scale: labelBaseOpts.scale,
          candidates: [
            { x: xEnd, y: originY + 14, align: 'right', baseline: 'top' },
            { x: xEnd, y: originY - 8, align: 'right', baseline: 'bottom' }
          ],
          allowNudge: true
        });
      }

      // Priority 2: Origin label
      var hasOriginLabel = o.originLabel !== null && o.originLabel !== false && o.originLabel !== '';
      if (hasOriginLabel) {
        drawMathLabel(ctx, o.originLabel === undefined ? 'O' : o.originLabel, originX - 6, originY + 13, {
          color: COLORS.muted,
          fontSize: tickFontSize,
          align: 'right',
          baseline: 'alphabetic',
          bg: COLORS.labelBg,
          labelTracker: labelBaseOpts.labelTracker,
          bounds: labelBaseOpts.bounds,
          projectionMode: labelBaseOpts.projectionMode,
          compact: labelBaseOpts.compact,
          scale: labelBaseOpts.scale,
          allowNudge: false,
          skipIfBlocked: true
        });
      }

      // Priority 3: Numeric / symbolic tick labels (strictly non-overlapping, never nudged off tick)
      for (var yi = 0; yi < yTicks.length; yi += 1) {
        var yItem = yTicks[yi];
        var yPx = resolveTickPixel(yItem, yScaleFn);
        if (!Number.isFinite(yPx) || yPx < rect.y - 0.5 || yPx > rect.y + rect.h + 0.5) continue;
        if (hasOriginLabel && Math.abs(yPx - originY) < 10) continue;
        var yTxt = yItem && typeof yItem === 'object' ? yItem.label : formatTickNumber(yItem);
        if (yTxt == null || yTxt === '') continue;
        drawMathLabel(ctx, yTxt, originX - 6, yPx, {
          color: COLORS.muted,
          fontSize: tickFontSize,
          align: 'right',
          baseline: 'middle',
          labelTracker: labelBaseOpts.labelTracker,
          bounds: labelBaseOpts.bounds,
          projectionMode: labelBaseOpts.projectionMode,
          compact: labelBaseOpts.compact,
          scale: labelBaseOpts.scale,
          allowNudge: false,
          skipIfBlocked: true
        });
      }

      for (var xi = 0; xi < xTicks.length; xi += 1) {
        var xItem = xTicks[xi];
        var xPx = resolveTickPixel(xItem, xScaleFn);
        if (!Number.isFinite(xPx) || xPx < rect.x - 0.5 || xPx > rect.x + rect.w + 0.5) continue;
        if (hasOriginLabel && Math.abs(xPx - originX) < 12) continue;
        var xTxt = xItem && typeof xItem === 'object' ? xItem.label : formatTickNumber(xItem);
        if (xTxt == null || xTxt === '') continue;
        drawMathLabel(ctx, xTxt, xPx, originY + 14, {
          color: COLORS.muted,
          fontSize: tickFontSize,
          align: 'center',
          baseline: 'alphabetic',
          labelTracker: labelBaseOpts.labelTracker,
          bounds: labelBaseOpts.bounds,
          projectionMode: labelBaseOpts.projectionMode,
          compact: labelBaseOpts.compact,
          scale: labelBaseOpts.scale,
          allowNudge: false,
          skipIfBlocked: true
        });
      }
    }

    function drawHatchedWall(ctx, x, y, width, height, side, opts) {
      if (
        !ctx ||
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        !Number.isFinite(width) ||
        !Number.isFinite(height) ||
        width <= 0 ||
        height <= 0
      ) {
        return;
      }
      var span = width + height;
      if (
        !Number.isFinite(span) ||
        !Number.isFinite(x + span + height) ||
        !Number.isFinite(x - height) ||
        !Number.isFinite(y + height)
      ) {
        return;
      }
      var o = opts || {};
      var wallSide = side || 'left';
      var fill = o.fill || COLORS.surface;
      var hatchColor = o.hatchColor || 'rgba(100, 116, 139, 0.42)';
      var hatchWidth = Number.isFinite(o.hatchWidth) && o.hatchWidth > 0 ? o.hatchWidth : STROKES.hatch;
      var rawStep = Number.isFinite(o.step) && o.step > 1 ? o.step : 6;
      var step = Math.max(rawStep, span / 2000 + height / 2000);
      var borderColor = o.color || '#334155';
      var lineWidth = Number.isFinite(o.lineWidth) && o.lineWidth > 0 ? o.lineWidth : 2.0;

      ctx.save();
      if (!o.fill && typeof ctx.createLinearGradient === 'function') {
        var wallGrad =
          wallSide === 'top' || wallSide === 'above' || wallSide === 'ceiling'
            ? ctx.createLinearGradient(x, y, x, y + height)
            : ctx.createLinearGradient(x, y, x + width, y);
        wallGrad.addColorStop(0, '#F1F5F9');
        wallGrad.addColorStop(1, '#E2E8F0');
        ctx.fillStyle = wallGrad;
      } else {
        ctx.fillStyle = fill;
      }
      ctx.fillRect(x, y, width, height);

      ctx.beginPath();
      ctx.rect(x, y, width, height);
      ctx.clip();

      ctx.strokeStyle = hatchColor;
      ctx.lineWidth = hatchWidth;
      ctx.beginPath();
      for (var d = -height; d <= span; d += step) {
        ctx.moveTo(x + d, y + height);
        ctx.lineTo(x + d + height, y);
      }
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (wallSide === 'left') {
        ctx.moveTo(x + width, y);
        ctx.lineTo(x + width, y + height);
      } else if (wallSide === 'right') {
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + height);
      } else if (wallSide === 'top' || wallSide === 'above' || wallSide === 'ceiling') {
        ctx.moveTo(x, y + height);
        ctx.lineTo(x + width, y + height);
      } else {
        // bottom / below / ground
        ctx.moveTo(x, y);
        ctx.lineTo(x + width, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    function drawSpring(ctx, x1, y1, x2, y2, coils, amplitude, opts) {
      if (!ctx) {
        return;
      }
      if (!Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(x2) || !Number.isFinite(y2)) {
        return;
      }
      var o = opts || {};
      var scale = getVisualScale(o);
      var dx = x2 - x1;
      var dy = y2 - y1;
      var L = Math.hypot(dx, dy);

      ctx.save();
      var mainColor = o.color || '#334155';
      var baseWidth = Number.isFinite(o.lineWidth) && o.lineWidth > 0 ? o.lineWidth : STROKES.spring * Math.min(scale, 1.15);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      if (!Number.isFinite(L) || L < 2) {
        ctx.strokeStyle = mainColor;
        ctx.lineWidth = baseWidth;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
        return;
      }

      var n = clamp(Math.round(Number.isFinite(coils) ? coils : 10), 2, 200);
      var amp = Number.isFinite(amplitude) ? Math.abs(amplitude) : 10;
      var lead = Number.isFinite(o.lead) && o.lead >= 0 ? o.lead : 12;
      var minLead = Number.isFinite(o.minLead) && o.minLead >= 0 ? o.minLead : 3;
      var effLead = Math.min(lead, Math.max(minLead, L * 0.16));
      if (2 * effLead >= L * 0.7) {
        effLead = L * 0.15;
      }

      var ux = dx / L;
      var uy = dy / L;
      var nx = -uy;
      var ny = ux;
      var coilLen = L - 2 * effLead;
      var seg = coilLen / (2 * n);

      function traceSpringPath(offX, offY) {
        ctx.beginPath();
        ctx.moveTo(x1 + offX, y1 + offY);
        ctx.lineTo(x1 + ux * effLead + offX, y1 + uy * effLead + offY);
        for (var k = 0; k < 2 * n; k += 1) {
          var t = effLead + (k + 0.5) * seg;
          var sgn = k % 2 === 0 ? 1 : -1;
          var sx = x1 + ux * t + nx * amp * sgn + offX;
          var sy = y1 + uy * t + ny * amp * sgn + offY;
          if (Number.isFinite(sx) && Number.isFinite(sy)) {
            ctx.lineTo(sx, sy);
          }
        }
        ctx.lineTo(x2 - ux * effLead + offX, y2 - uy * effLead + offY);
        ctx.lineTo(x2 + offX, y2 + offY);
      }

      // Pass 1: subtle soft underside depth shadow (skip for tiny longitudinal micro-springs)
      if (baseWidth >= 1.3 && amp >= 4.5) {
        traceSpringPath(0, 1.5);
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.12)';
        ctx.lineWidth = baseWidth + 1.0;
        ctx.stroke();
      }

      // Pass 2: machined steel coil body
      traceSpringPath(0, 0);
      ctx.strokeStyle = mainColor;
      ctx.lineWidth = baseWidth;
      ctx.stroke();

      // Pass 3: subtle specular top sheen on large oscillator springs
      if (baseWidth >= 1.4 && amp >= 5) {
        traceSpringPath(0, -0.55);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
        ctx.lineWidth = Math.max(0.55, baseWidth * 0.32);
        ctx.stroke();
      }

      ctx.restore();
    }

    function drawBlock(ctx, x, y, w, h, opts) {
      if (
        !ctx ||
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        !Number.isFinite(w) ||
        !Number.isFinite(h) ||
        w <= 0 ||
        h <= 0
      ) {
        return;
      }
      var o = opts || {};
      var radius = Number.isFinite(o.radius) && o.radius >= 0 ? o.radius : 6;
      ctx.save();

      // Subtle grounded studio drop shadow
      ctx.shadowColor = 'rgba(15, 23, 42, 0.14)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 3;

      pathRoundedRect(ctx, x, y, w, h, radius);
      if (typeof ctx.createLinearGradient === 'function') {
        var blockGrad = ctx.createLinearGradient(x, y, x, y + h);
        blockGrad.addColorStop(0, '#FFFFFF');
        blockGrad.addColorStop(0.52, '#F1F5F9');
        blockGrad.addColorStop(1, '#DDE5F0');
        ctx.fillStyle = blockGrad;
      } else {
        ctx.fillStyle = o.fill || COLORS.surface;
      }
      ctx.fill();

      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // Delicate inner top specular highlight edge
      if (w > 10 && h > 8) {
        ctx.save();
        pathRoundedRect(ctx, x + 1, y + 1, w - 2, h - 2, Math.max(1, radius - 1));
        ctx.clip();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x + 2, y + 1.5);
        ctx.lineTo(x + w - 2, y + 1.5);
        ctx.stroke();
        ctx.restore();
      }

      pathRoundedRect(ctx, x, y, w, h, radius);
      ctx.strokeStyle = o.stroke || '#1E293B';
      ctx.lineWidth = Number.isFinite(o.lineWidth) && o.lineWidth > 0 ? o.lineWidth : 1.65;
      ctx.stroke();
      ctx.restore();

      var label = o.label === undefined ? 'm' : o.label;
      if (label) {
        drawMathLabel(ctx, label, x + w / 2, y + h / 2, {
          color: o.labelColor || COLORS.navy,
          align: 'center',
          baseline: 'middle',
          bold: true,
          labelTracker: o.labelTracker || null,
          bounds: o.bounds || null,
          projectionMode: Boolean(o.projectionMode),
          compact: Boolean(o.compact),
          scale: o.scale
        });
      }
    }

    function drawPendulumRig(ctx, pivotX, pivotY, bobX, bobY, bobRadius, opts) {
      var r = Number.isFinite(bobRadius) && bobRadius > 0 ? bobRadius : 12;
      if (!Number.isFinite(pivotX) || !Number.isFinite(pivotY) || !Number.isFinite(bobX) || !Number.isFinite(bobY)) {
        return { pivotX: 0, pivotY: 0, bobX: 0, bobY: 0, bobRadius: r, stringLength: 0, angleRad: 0 };
      }
      var L = Math.hypot(bobX - pivotX, bobY - pivotY);
      var theta = Math.atan2(bobX - pivotX, bobY - pivotY);
      if (!ctx || !Number.isFinite(L) || L < 4) {
        return { pivotX: pivotX, pivotY: pivotY, bobX: bobX, bobY: bobY, bobRadius: r, stringLength: 0, angleRad: 0 };
      }

      var o = opts || {};
      var ceilingWidth = Number.isFinite(o.ceilingWidth) && o.ceilingWidth > 0 ? o.ceilingWidth : 76;
      var ceilingHeight = Number.isFinite(o.ceilingHeight) && o.ceilingHeight > 0 ? o.ceilingHeight : 12;
      var showEquilibrium = o.showEquilibrium !== false;
      var showArc = o.showArc !== false;
      var showAngleMark = o.showAngleMark !== false;
      var angleLabel = o.angleLabel === undefined ? 'θ' : o.angleLabel;
      var eqLabel = o.equilibriumLabel === undefined ? 'O' : o.equilibriumLabel;

      // 1. Hatched ceiling
      drawHatchedWall(ctx, pivotX - ceilingWidth / 2, pivotY - ceilingHeight, ceilingWidth, ceilingHeight, 'top');

      // 2. Vertical equilibrium guide
      if (showEquilibrium) {
        drawDashedGuide(ctx, pivotX, pivotY, pivotX, pivotY + L + r + 10, {
          color: COLORS.ghost,
          lineWidth: STROKES.guide,
          dash: STROKES.dashGuide
        });
        if (eqLabel) {
          drawMathLabel(ctx, eqLabel, pivotX, pivotY + L + r + 18, {
            color: COLORS.muted,
            fontSize: FONTS.tickSize,
            align: 'center',
            baseline: 'top',
            bg: COLORS.labelBg,
            labelTracker: o.labelTracker || null,
            bounds: o.bounds || null,
            projectionMode: Boolean(o.projectionMode),
            compact: Boolean(o.compact),
            scale: o.scale,
            skipIfBlocked: true
          });
        }
      }

      // 3. Circular swing arc
      if (showArc) {
        var rawMaxVis = Number.isFinite(o.maxVisualAngleRad) && o.maxVisualAngleRad > 0 ? o.maxVisualAngleRad : 0.16;
        var maxVisAngle = Math.min(Math.PI, Math.max(Math.abs(theta), rawMaxVis));
        ctx.save();
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = STROKES.guide;
        if (typeof ctx.setLineDash === 'function') {
          ctx.setLineDash(STROKES.dashGuide);
        }
        ctx.beginPath();
        ctx.arc(pivotX, pivotY, L, Math.PI / 2 - maxVisAngle, Math.PI / 2 + maxVisAngle, false);
        ctx.stroke();
        ctx.restore();
      }

      // 4. Small angle sector tint & arc
      if (showAngleMark && Math.abs(theta) > 0.015) {
        var rArc = clamp(L * 0.28, Math.min(18, L * 0.6), 36);
        var aDown = Math.PI / 2;
        var aBob = Math.PI / 2 - theta;
        var startA = Math.min(aDown, aBob);
        var endA = Math.max(aDown, aBob);

        ctx.save();
        ctx.fillStyle = COLORS.amberTint;
        ctx.beginPath();
        ctx.moveTo(pivotX, pivotY);
        ctx.arc(pivotX, pivotY, rArc, startA, endA, false);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = COLORS.amberDark;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(pivotX, pivotY, rArc, startA, endA, false);
        ctx.stroke();
        ctx.restore();

        if (angleLabel) {
          var midA = (startA + endA) / 2;
          var lx = pivotX + (rArc + 12) * Math.cos(midA);
          var ly = pivotY + (rArc + 12) * Math.sin(midA);
          drawMathLabel(ctx, angleLabel, lx, ly, {
            color: COLORS.amberDark,
            fontSize: FONTS.tickSize,
            align: 'center',
            baseline: 'middle',
            bg: COLORS.labelBg,
            labelTracker: o.labelTracker || null,
            bounds: o.bounds || null,
            projectionMode: Boolean(o.projectionMode),
            compact: Boolean(o.compact),
            scale: o.scale,
            allowNudge: true,
            skipIfBlocked: true
          });
        }
      }

      // 5. Taut string + pivot pin
      ctx.save();
      ctx.strokeStyle = o.stringColor || '#334155';
      ctx.lineWidth = Number.isFinite(o.stringWidth) && o.stringWidth > 0 ? o.stringWidth : 1.75;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(bobX, bobY);
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 6. Machined metallic circular bob + subtle shadow & specular catchlight
      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
      ctx.shadowBlur = 7;
      ctx.shadowOffsetY = 2.5;
      var fillStyle = o.bobFill || '#0F172A';
      if (typeof ctx.createRadialGradient === 'function') {
        var grad = ctx.createRadialGradient(
          bobX - r * 0.34,
          bobY - r * 0.34,
          r * 0.1,
          bobX,
          bobY,
          r
        );
        grad.addColorStop(0, o.bobHighlight || '#64748B');
        grad.addColorStop(0.55, '#1E293B');
        grad.addColorStop(1, fillStyle);
        ctx.fillStyle = grad;
      } else {
        ctx.fillStyle = fillStyle;
      }
      ctx.beginPath();
      ctx.arc(bobX, bobY, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.strokeStyle = o.bobStroke || '#0F172A';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();

      var bobLabel = o.bobLabel === undefined ? 'm' : o.bobLabel;
      if (bobLabel && r >= 9) {
        drawMathLabel(ctx, bobLabel, bobX, bobY, {
          color: o.bobLabelColor || COLORS.white,
          fontSize: Math.min(FONTS.baseSize, r * 1.05),
          align: 'center',
          baseline: 'middle',
          bold: true,
          labelTracker: o.labelTracker || null,
          bounds: o.bounds || null,
          projectionMode: Boolean(o.projectionMode),
          compact: Boolean(o.compact),
          scale: o.scale,
          record: false
        });
      }

      return {
        pivotX: pivotX,
        pivotY: pivotY,
        bobX: bobX,
        bobY: bobY,
        bobRadius: r,
        stringLength: L,
        angleRad: theta
      };
    }

    function drawArrow(ctx, x1, y1, x2, y2, opts) {
      var o = opts || {};
      var minLength = Number.isFinite(o.minLength) && o.minLength > 0 ? o.minLength : 3;
      if (!Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(x2) || !Number.isFinite(y2)) {
        return { drawn: false, length: 0, labelResult: null };
      }
      var dx = x2 - x1;
      var dy = y2 - y1;
      var len = Math.hypot(dx, dy);
      if (!Number.isFinite(len) || len <= 0 || len < minLength) {
        return { drawn: false, length: 0, labelResult: null };
      }

      var scale = getVisualScale(o);
      var color = o.color || COLORS.ink;
      var lineWidth = Number.isFinite(o.lineWidth) && o.lineWidth > 0 ? o.lineWidth : STROKES.vector * Math.min(scale, 1.15);
      var doubleEnded = Boolean(o.doubleEnded);
      var drawHead = o.headLength !== 0 && o.headWidth !== 0;
      var baseHeadLen = Number.isFinite(o.headLength) && o.headLength > 0 ? o.headLength : 9 * scale;
      var baseHeadWidth = Number.isFinite(o.headWidth) && o.headWidth > 0 ? o.headWidth : 6 * scale;
      var hl = 0;
      var hw = 0;
      if (drawHead) {
        var maxHeadRatio = doubleEnded ? 0.45 : 0.55;
        var shrinkThreshold = doubleEnded ? baseHeadLen * 2.4 : baseHeadLen * 1.8;
        hl = len < shrinkThreshold ? Math.min(baseHeadLen, len * maxHeadRatio) : baseHeadLen;
        hw = baseHeadLen > 0 ? baseHeadWidth * (hl / baseHeadLen) : 0;
      }
      var ux = dx / len;
      var uy = dy / len;
      var nx = -uy;
      var ny = ux;
      var dash = sanitizeDash(o.dash);

      if (ctx) {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = 'butt';
        if (dash !== null && typeof ctx.setLineDash === 'function') {
          ctx.setLineDash(dash);
        }

        var sx = doubleEnded ? x1 + ux * (hl * 0.85) : x1;
        var sy = doubleEnded ? y1 + uy * (hl * 0.85) : y1;
        var ex = x2 - ux * (hl * 0.85);
        var ey = y2 - uy * (hl * 0.85);

        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        if (typeof ctx.setLineDash === 'function') {
          ctx.setLineDash([]);
        }
        if (drawHead && hl > 0 && hw > 0) {
          drawTriangleHead(ctx, x2, y2, ux, uy, hl, hw, color);
          if (doubleEnded) {
            drawTriangleHead(ctx, x1, y1, -ux, -uy, hl, hw, color);
          }
        }
        ctx.restore();
      }

      var labelResult = null;
      if (o.label) {
        var pos = o.labelPos || 'end';
        var bx = pos === 'mid' ? (x1 + x2) / 2 : pos === 'start' ? x1 : x2;
        var by = pos === 'mid' ? (y1 + y2) / 2 : pos === 'start' ? y1 : y2;
        var off = Number.isFinite(o.labelOffset) ? o.labelOffset : 10;

        // Choose preferred normal direction pointing upward/rightward
        var prefSign = ny < 0 || (Math.abs(ny) < 1e-6 && nx > 0) ? 1 : -1;
        if (o.labelSide === 'left' || o.labelSide === 'top' || o.labelSide === 1) {
          prefSign = 1;
        } else if (o.labelSide === 'right' || o.labelSide === 'bottom' || o.labelSide === -1) {
          prefSign = -1;
        }

        var candidates = [
          { x: bx + nx * off * prefSign, y: by + ny * off * prefSign, align: 'center', baseline: 'middle' },
          { x: bx - nx * off * prefSign, y: by - ny * off * prefSign, align: 'center', baseline: 'middle' },
          { x: x2 + ux * (off + 4), y: y2 + uy * (off + 4), align: 'center', baseline: 'middle' }
        ];

        labelResult = drawMathLabel(ctx, o.label, candidates[0].x, candidates[0].y, {
          color: o.labelColor || color,
          fontSize: o.fontSize || FONTS.baseSize,
          bg: o.labelBg === undefined ? COLORS.labelBg : o.labelBg,
          candidates: candidates,
          allowNudge: true,
          labelTracker: o.labelTracker || null,
          bounds: o.bounds || null,
          projectionMode: Boolean(o.projectionMode),
          compact: Boolean(o.compact),
          scale: o.scale
        });
      }

      return { drawn: true, length: len, labelResult: labelResult };
    }

    function drawDashedGuide(ctx, x1, y1, x2, y2, opts) {
      if (!ctx || !Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(x2) || !Number.isFinite(y2)) {
        return;
      }
      var o = opts || {};
      var dash = sanitizeDash(o.dash);
      ctx.save();
      ctx.strokeStyle = o.color || COLORS.ghost;
      ctx.lineWidth = Number.isFinite(o.lineWidth) && o.lineWidth > 0 ? o.lineWidth : STROKES.guide;
      if (Number.isFinite(o.alpha)) {
        ctx.globalAlpha = clamp(o.alpha, 0, 1);
      }
      if (typeof ctx.setLineDash === 'function') {
        ctx.setLineDash(dash !== null ? dash : STROKES.dashGuide);
      }
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    }

    var PARTICLE_PRESETS = Object.freeze({
      medium: { radius: 4.3, fill: '#1E293B', stroke: COLORS.white, strokeWidth: 1.4, halo: false, haloColor: null },
      tracked: { radius: 6.4, fill: COLORS.amber, stroke: COLORS.white, strokeWidth: 2.2, outerRing: COLORS.amberDark, halo: true, haloColor: COLORS.amberTint, haloPad: 7.5 },
      P: { radius: 6.4, fill: COLORS.amber, stroke: COLORS.white, strokeWidth: 2.2, outerRing: COLORS.amberDark, halo: true, haloColor: COLORS.amberTint, haloPad: 7.5 },
      compare: { radius: 5.9, fill: COLORS.teal, stroke: COLORS.white, strokeWidth: 2.0, outerRing: '#0F766E', halo: true, haloColor: COLORS.tealTint, haloPad: 6.5 },
      Q: { radius: 5.9, fill: COLORS.teal, stroke: COLORS.white, strokeWidth: 2.0, outerRing: '#0F766E', halo: true, haloColor: COLORS.tealTint, haloPad: 6.5 },
      node: { radius: 5.0, fill: COLORS.white, stroke: COLORS.navy, strokeWidth: 2.3, halo: false, haloColor: null },
      antinode: { radius: 5.8, fill: COLORS.amber, stroke: COLORS.white, strokeWidth: 2.0, outerRing: COLORS.amberDark, halo: true, haloColor: COLORS.amberTint, haloPad: 6.5 },
      source: { radius: 6.0, fill: COLORS.crimson, stroke: COLORS.white, strokeWidth: 2.2, outerRing: '#BE123C', halo: true, haloColor: COLORS.crimsonTint, haloPad: 7.0 },
      S: { radius: 6.0, fill: COLORS.crimson, stroke: COLORS.white, strokeWidth: 2.2, outerRing: '#BE123C', halo: true, haloColor: COLORS.crimsonTint, haloPad: 7.0 },
      inactive: { radius: 3.6, fill: COLORS.white, stroke: 'rgba(148, 163, 184, 0.72)', strokeWidth: 1.5, halo: false, haloColor: null }
    });

    function drawParticle(ctx, x, y, opts) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        return { x: null, y: null, radius: 0, labelResult: null };
      }
      var o = opts || {};
      var hasVariant =
        typeof o.variant === 'string' && Object.prototype.hasOwnProperty.call(PARTICLE_PRESETS, o.variant);
      var preset = hasVariant ? PARTICLE_PRESETS[o.variant] : PARTICLE_PRESETS.medium;
      var scale = getVisualScale(o);
      var r = Number.isFinite(o.radius) && o.radius > 0 ? o.radius : preset.radius * (o.projectionMode ? 1.14 : 1.0);
      var fill = o.fill !== undefined ? o.fill : preset.fill;
      var stroke = o.stroke !== undefined ? o.stroke : preset.stroke;
      var strokeWidth = Number.isFinite(o.strokeWidth) ? Math.max(0, o.strokeWidth) : preset.strokeWidth;
      var showHalo = o.halo !== undefined ? Boolean(o.halo) : preset.halo;
      var haloColor = o.haloColor || preset.haloColor;
      var defaultHaloPad = preset.haloPad || 6;
      var haloPad = Number.isFinite(o.haloPad) ? Math.max(0, o.haloPad) : defaultHaloPad;
      var outerRing = o.stroke === undefined ? preset.outerRing : null;

      if (ctx && Number.isFinite(r) && r > 0) {
        ctx.save();
        if (showHalo && haloColor && haloPad > 0 && r + haloPad > 0) {
          var haloR = r + haloPad;
          if (typeof ctx.createRadialGradient === 'function') {
            var haloGrad = ctx.createRadialGradient(x, y, r * 0.45, x, y, haloR);
            haloGrad.addColorStop(0, haloColor);
            haloGrad.addColorStop(0.65, haloColor);
            haloGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = haloGrad;
          } else {
            ctx.fillStyle = haloColor;
          }
          ctx.beginPath();
          ctx.arc(x, y, haloR, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        if (stroke && strokeWidth > 0) {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = strokeWidth;
          ctx.stroke();
        }
        if (outerRing && r >= 4) {
          ctx.strokeStyle = outerRing;
          ctx.globalAlpha = 0.72;
          ctx.lineWidth = 1.15;
          ctx.beginPath();
          ctx.arc(x, y, r + strokeWidth * 0.5, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      var labelResult = null;
      if (o.label) {
        var dist = r + 8;
        var candidates = [
          { x: x + dist, y: y - dist, align: 'left', baseline: 'bottom' },
          { x: x - dist, y: y - dist, align: 'right', baseline: 'bottom' },
          { x: x + dist, y: y + dist, align: 'left', baseline: 'top' },
          { x: x - dist, y: y + dist, align: 'right', baseline: 'top' }
        ];
        labelResult = drawMathLabel(ctx, o.label, candidates[0].x, candidates[0].y, {
          color: o.labelColor || (o.variant === 'Q' || o.variant === 'compare' ? COLORS.teal : COLORS.ink),
          fontSize: o.fontSize || FONTS.baseSize,
          bold: o.labelBold !== undefined ? Boolean(o.labelBold) : true,
          bg: o.labelBg === undefined ? COLORS.labelBg : o.labelBg,
          candidates: candidates,
          allowNudge: true,
          labelTracker: o.labelTracker || null,
          bounds: o.bounds || null,
          projectionMode: Boolean(o.projectionMode),
          compact: Boolean(o.compact),
          scale: o.scale || (scale !== 1 ? scale : null)
        });
      }

      return { x: x, y: y, radius: r, labelResult: labelResult };
    }

    function drawDimensionBracket(ctx, x1, y1, x2, y2, label, opts) {
      if (!Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(x2) || !Number.isFinite(y2)) {
        return { drawn: false, span: 0, labelResult: null };
      }
      var o = opts || {};
      var dx = x2 - x1;
      var dy = y2 - y1;
      var span = Math.hypot(dx, dy);
      if (!Number.isFinite(span) || span < 1) {
        return { drawn: false, span: 0, labelResult: null };
      }

      var color = o.color || COLORS.navy;
      var lineWidth = Number.isFinite(o.lineWidth) && o.lineWidth > 0 ? o.lineWidth : 1.1;
      var tickSize = Number.isFinite(o.tickSize) && o.tickSize >= 0 ? o.tickSize : 5;
      var headLength =
        o.headLength === 0 ? 0 : Number.isFinite(o.headLength) && o.headLength > 0 ? o.headLength : 6.5;
      var headWidth =
        o.headWidth === 0 ? 0 : Number.isFinite(o.headWidth) && o.headWidth > 0 ? o.headWidth : 4.2;
      var minSpan = Number.isFinite(o.minSpan) && o.minSpan >= 0 ? o.minSpan : 16;

      var ux = dx / span;
      var uy = dy / span;
      var nx = -uy;
      var ny = ux;

      if (ctx) {
        if (tickSize > 0) {
          ctx.save();
          ctx.strokeStyle = color;
          ctx.lineWidth = lineWidth;
          // Perpendicular end ticks
          ctx.beginPath();
          ctx.moveTo(x1 - nx * tickSize, y1 - ny * tickSize);
          ctx.lineTo(x1 + nx * tickSize, y1 + ny * tickSize);
          ctx.moveTo(x2 - nx * tickSize, y2 - ny * tickSize);
          ctx.lineTo(x2 + nx * tickSize, y2 + ny * tickSize);
          ctx.stroke();
          ctx.restore();
        }

        if (span >= minSpan) {
          drawArrow(ctx, x1, y1, x2, y2, {
            color: color,
            lineWidth: lineWidth,
            headLength: headLength,
            headWidth: headWidth,
            doubleEnded: true,
            minLength: 2,
            projectionMode: Boolean(o.projectionMode),
            compact: Boolean(o.compact),
            scale: o.scale
          });
        } else {
          ctx.save();
          ctx.strokeStyle = color;
          ctx.lineWidth = lineWidth;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.restore();
        }
      }

      var labelResult = null;
      if (label) {
        var mx = (x1 + x2) / 2;
        var my = (y1 + y2) / 2;
        var gap = Number.isFinite(o.gap) ? o.gap : 6;
        var side = o.side || 'top';
        var candidates;

        if (side === 'center') {
          candidates = [
            { x: mx, y: my, align: 'center', baseline: 'middle' },
            { x: mx, y: my - gap - 8, align: 'center', baseline: 'bottom' }
          ];
        } else if (side === 'bottom') {
          candidates = [
            { x: mx, y: my + gap, align: 'center', baseline: 'top' },
            { x: mx, y: my - gap, align: 'center', baseline: 'bottom' }
          ];
        } else if (side === 'left') {
          candidates = [
            { x: mx - gap, y: my, align: 'right', baseline: 'middle' },
            { x: mx + gap, y: my, align: 'left', baseline: 'middle' }
          ];
        } else if (side === 'right') {
          candidates = [
            { x: mx + gap, y: my, align: 'left', baseline: 'middle' },
            { x: mx - gap, y: my, align: 'right', baseline: 'middle' }
          ];
        } else {
          // top default
          candidates = [
            { x: mx, y: my - gap, align: 'center', baseline: 'bottom' },
            { x: mx, y: my + gap, align: 'center', baseline: 'top' }
          ];
        }

        labelResult = drawMathLabel(ctx, label, candidates[0].x, candidates[0].y, {
          color: o.labelColor || color,
          fontSize: o.fontSize || FONTS.baseSize,
          bg: o.labelBg === undefined ? COLORS.labelBg : o.labelBg,
          candidates: candidates,
          allowNudge: true,
          labelTracker: o.labelTracker || null,
          bounds: o.bounds || null,
          projectionMode: Boolean(o.projectionMode),
          compact: Boolean(o.compact),
          scale: o.scale
        });
      }

      return { drawn: true, span: span, labelResult: labelResult };
    }

    function drawCurve(ctx, points, opts) {
      if (!ctx || !Array.isArray(points) || points.length < 2) {
        return;
      }
      var o = opts || {};
      var scale = getVisualScale(o);
      var dash = sanitizeDash(o.dash);

      ctx.save();
      if (isValidRect(o.clipRect)) {
        ctx.beginPath();
        ctx.rect(o.clipRect.x, o.clipRect.y, o.clipRect.w, o.clipRect.h);
        ctx.clip();
      }

      if (Number.isFinite(o.alpha)) {
        ctx.globalAlpha = clamp(o.alpha, 0, 1);
      }

      // Optional fill under curve down to fillBaselineY (soft vertical gradient fade)
      if (o.fillColor && Number.isFinite(o.fillBaselineY)) {
        var minY = o.fillBaselineY;
        var maxY = o.fillBaselineY;
        var inFill = false;
        var hasFillSeg = false;
        var segStartX = 0;
        var segLastX = 0;
        ctx.beginPath();
        for (var fi = 0; fi < points.length; fi += 1) {
          var fp = points[fi];
          var fx = Array.isArray(fp) ? fp[0] : fp ? fp.x : NaN;
          var fy = Array.isArray(fp) ? fp[1] : fp ? fp.y : NaN;
          if (Number.isFinite(fx) && Number.isFinite(fy)) {
            if (fy < minY) minY = fy;
            if (fy > maxY) maxY = fy;
            if (!inFill) {
              segStartX = fx;
              ctx.moveTo(fx, o.fillBaselineY);
              ctx.lineTo(fx, fy);
              inFill = true;
              hasFillSeg = true;
            } else {
              ctx.lineTo(fx, fy);
            }
            segLastX = fx;
          } else if (inFill) {
            ctx.lineTo(segLastX, o.fillBaselineY);
            ctx.lineTo(segStartX, o.fillBaselineY);
            ctx.closePath();
            inFill = false;
          }
        }
        if (inFill) {
          ctx.lineTo(segLastX, o.fillBaselineY);
          ctx.lineTo(segStartX, o.fillBaselineY);
          ctx.closePath();
        }
        if (hasFillSeg) {
          var useGrad = o.fillGradient !== false && typeof ctx.createLinearGradient === 'function';
          var spanAbove = o.fillBaselineY - minY;
          var spanBelow = maxY - o.fillBaselineY;
          if (useGrad && (spanAbove > 3 || spanBelow > 3)) {
            var gTop = minY;
            var gBot = maxY;
            var grad = ctx.createLinearGradient(0, gTop, 0, gBot);
            var baseStop = gBot > gTop ? clamp((o.fillBaselineY - gTop) / (gBot - gTop), 0, 1) : 1;
            if (spanAbove > 3 && spanBelow > 3) {
              grad.addColorStop(0, o.fillColor);
              grad.addColorStop(baseStop, 'rgba(255, 255, 255, 0)');
              grad.addColorStop(1, o.fillColor);
            } else if (spanAbove > 3) {
              grad.addColorStop(0, o.fillColor);
              grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
            } else {
              grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
              grad.addColorStop(1, o.fillColor);
            }
            ctx.fillStyle = grad;
          } else {
            ctx.fillStyle = o.fillColor;
          }
          ctx.fill();
        }
      }

      ctx.strokeStyle = o.color || COLORS.navy;
      ctx.lineWidth = Number.isFinite(o.lineWidth) && o.lineWidth > 0 ? o.lineWidth : STROKES.curve * Math.min(scale, 1.15);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      if (dash !== null && typeof ctx.setLineDash === 'function') {
        ctx.setLineDash(dash);
      }

      ctx.beginPath();
      var penDown = false;
      var hasStrokeSeg = false;
      for (var i = 0; i < points.length; i += 1) {
        var pt = points[i];
        var px = Array.isArray(pt) ? pt[0] : pt ? pt.x : NaN;
        var py = Array.isArray(pt) ? pt[1] : pt ? pt.y : NaN;
        if (Number.isFinite(px) && Number.isFinite(py)) {
          if (!penDown) {
            ctx.moveTo(px, py);
            penDown = true;
          } else {
            ctx.lineTo(px, py);
            hasStrokeSeg = true;
          }
        } else {
          penDown = false;
        }
      }
      if (hasStrokeSeg) {
        ctx.stroke();
      }
      ctx.restore();
    }

    return Object.freeze({
      COLORS: COLORS,
      STROKES: STROKES,
      FONTS: FONTS,
      clamp: clamp,
      createLinearScale: createLinearScale,
      niceStep: niceStep,
      formatTickNumber: formatTickNumber,
      getVisualScale: getVisualScale,
      buildMathFont: buildMathFont,
      buildUiFont: buildUiFont,
      setupHiDPICanvas: setupHiDPICanvas,
      createLabelTracker: createLabelTracker,
      parseMathSpec: parseMathSpec,
      measureMathLabel: measureMathLabel,
      drawMathLabel: drawMathLabel,
      drawGrid: drawGrid,
      drawAxes: drawAxes,
      drawHatchedWall: drawHatchedWall,
      drawSpring: drawSpring,
      drawBlock: drawBlock,
      drawPendulumRig: drawPendulumRig,
      drawArrow: drawArrow,
      drawDashedGuide: drawDashedGuide,
      drawParticle: drawParticle,
      drawDimensionBracket: drawDimensionBracket,
      drawCurve: drawCurve
    });
  }
);
