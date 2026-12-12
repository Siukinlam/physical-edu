/**
 * Pure Physics Engine for Mechanical Wave Interference & Diffraction Interactive Lab.
 * Provides exact analytic 2D two-source interference, coherent/incoherent beat dynamics,
 * and 2D Kirchhoff-Fresnel / Huygens-Fresnel complex phasor solvers for single-slit,
 * Babinet obstacle diffraction, and double-slit diffraction-interference synthesis.
 * Zero DOM dependencies; UMD dual-export for classic <script defer> and Node.js tests.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.EduIdLab = root.EduIdLab || {};
    root.EduIdLab.Physics = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function () {
    'use strict';

    var TWO_PI = 2 * Math.PI;
    var INV_SQRT_2 = Math.SQRT1_2;

    var TANK = Object.freeze({
      // Two-source interference & coherence tank: x in [-6, 6] m, y in [-4, 4] m
      intXMin: -6.0,
      intXMax: 6.0,
      intYMin: -4.0,
      intYMax: 4.0,
      // Diffraction tank: x in [0, 12] m, y in [-4.5, 4.5] m
      diffXMin: 0.0,
      diffXMax: 12.0,
      diffYMin: -4.5,
      diffYMax: 4.5,
      barrierX: 3.2,
      screenX: 11.2
    });

    var DEFAULTS = Object.freeze({
      interference: Object.freeze({
        lambda: 2.0,
        d: 6.0,
        period: 1.6,
        A1: 2.0,
        A2: 2.0,
        phaseMode: 'inphase', // 'inphase' (Δφ0 = 0) | 'antiphase' (Δφ0 = π)
        displayMode: 'wave',  // 'wave' | 'amplitude'
        probeX: 0.0,
        probeY: 2.2,
        showWavefronts: true,
        showHyperbolas: true,
        showRays: true
      }),
      coherence: Object.freeze({
        mode: 'coherent',     // 'coherent' | 'incoherent'
        f1: 0.6,
        f2: 0.6,
        v: 1.6,
        d: 5.6,
        deltaPhi0: 0,
        A: 2.0,
        displayMode: 'wave',  // 'wave' | 'average'
        probeX: 0.0,
        probeY: 2.2,
        showTimeAvg: false
      }),
      singleSlit: Object.freeze({
        slitWidth: 1.5,
        lambda: 2.0,
        period: 1.6,
        A: 2.0,
        displayMode: 'wave',  // 'wave' | 'amplitude'
        showShadow: true,
        showHuygens: true,
        showScreenProfile: true
      }),
      synthesis: Object.freeze({
        submode: 'obstacle',  // 'obstacle' | 'doubleSlit'
        obstacleWidth: 1.4,
        slitWidth: 0.9,
        slitSep: 3.4,
        lambda: 1.8,
        period: 1.6,
        A: 2.0,
        displayMode: 'wave',  // 'wave' | 'amplitude'
        showShadow: true,
        showEnvelope: true
      })
    });

    function toFiniteNumber(val) {
      if (typeof val === 'number') {
        return Number.isFinite(val) ? val : null;
      }
      if (typeof val === 'string' && val.trim() !== '') {
        var n = Number(val);
        return Number.isFinite(n) ? n : null;
      }
      return null;
    }

    function clamp(v, min, max) {
      var n = toFiniteNumber(v);
      if (n === null) {
        return min;
      }
      if (n < min) return min;
      if (n > max) return max;
      return n === 0 ? 0 : n;
    }

    function wrapAngleZeroTwoPi(rad) {
      var r = toFiniteNumber(rad);
      if (r === null) return 0;
      var wrapped = ((r % TWO_PI) + TWO_PI) % TWO_PI;
      return Math.abs(wrapped) < 1e-12 ? 0 : wrapped;
    }

    function wrapAngleMinusPiPi(rad) {
      var w = wrapAngleZeroTwoPi(rad);
      if (w > Math.PI) w -= TWO_PI;
      return Math.abs(w) < 1e-12 ? 0 : w;
    }

    /* ==================== Module 1: Two-Source 2D Interference ==================== */

    function sanitizeInterferenceParams(raw) {
      var s = raw && typeof raw === 'object' ? raw : {};
      var d0 = DEFAULTS.interference;
      var lambda = clamp(s.lambda !== undefined ? s.lambda : d0.lambda, 0.8, 4.0);
      var d = clamp(s.d !== undefined ? s.d : d0.d, 2.0, 9.6);
      var period = clamp(s.period !== undefined ? s.period : d0.period, 0.8, 3.2);
      var A1 = clamp(s.A1 !== undefined ? s.A1 : d0.A1, 1.0, 3.0);
      var A2 = clamp(s.A2 !== undefined ? s.A2 : d0.A2, 0.5, 3.0);
      var phaseMode = s.phaseMode === 'antiphase' ? 'antiphase' : 'inphase';
      var displayMode = s.displayMode === 'amplitude' ? 'amplitude' : 'wave';
      var probeX = clamp(s.probeX !== undefined ? s.probeX : d0.probeX, TANK.intXMin + 0.25, TANK.intXMax - 0.25);
      var probeY = clamp(s.probeY !== undefined ? s.probeY : d0.probeY, TANK.intYMin + 0.25, TANK.intYMax - 0.25);
      var deltaPhi0 = phaseMode === 'antiphase' ? Math.PI : 0;

      return {
        lambda: lambda,
        d: d,
        period: period,
        freq: 1 / period,
        omega: TWO_PI / period,
        k: TWO_PI / lambda,
        speed: lambda / period,
        A1: A1,
        A2: A2,
        phaseMode: phaseMode,
        deltaPhi0: deltaPhi0,
        displayMode: displayMode,
        probeX: probeX,
        probeY: probeY,
        s1: { x: -d / 2, y: 0 },
        s2: { x: d / 2, y: 0 },
        showWavefronts: s.showWavefronts !== undefined ? Boolean(s.showWavefronts) : d0.showWavefronts,
        showHyperbolas: s.showHyperbolas !== undefined ? Boolean(s.showHyperbolas) : d0.showHyperbolas,
        showRays: s.showRays !== undefined ? Boolean(s.showRays) : d0.showRays
      };
    }

    /**
     * Exact interference analysis at probe point P(x, y) and time t.
     * Wave 1: y1 = A1 * sin(ωt - k*r1)
     * Wave 2: y2 = A2 * sin(ωt - k*r2 + Δφ0)
     */
    function evaluateInterferenceProbe(rawParams, t) {
      var p = sanitizeInterferenceParams(rawParams);
      var tSafe = toFiniteNumber(t) !== null ? Number(t) : 0;
      var r1 = Math.hypot(p.probeX - p.s1.x, p.probeY - p.s1.y);
      var r2 = Math.hypot(p.probeX - p.s2.x, p.probeY - p.s2.y);
      var deltaRSigned = r1 - r2;
      var deltaR = Math.abs(deltaRSigned);
      var deltaRLambda = deltaR / p.lambda;

      // Phase difference Φ1 - Φ2 = k*(r2 - r1) - Δφ0
      var deltaPhi = p.k * (r2 - r1) - p.deltaPhi0;
      var cosDeltaPhi = Math.cos(deltaPhi);
      var resultantAmp = Math.sqrt(Math.max(0, p.A1 * p.A1 + p.A2 * p.A2 + 2 * p.A1 * p.A2 * cosDeltaPhi));

      var y1 = p.A1 * Math.sin(p.omega * tSafe - p.k * r1);
      var y2 = p.A2 * Math.sin(p.omega * tSafe - p.k * r2 + p.deltaPhi0);
      var yTotal = y1 + y2;

      var vy1 = p.A1 * p.omega * Math.cos(p.omega * tSafe - p.k * r1);
      var vy2 = p.A2 * p.omega * Math.cos(p.omega * tSafe - p.k * r2 + p.deltaPhi0);
      var vyTotal = vy1 + vy2;

      var maxAmp = p.A1 + p.A2;
      var minAmp = Math.abs(p.A1 - p.A2);
      var normStrength = maxAmp > minAmp + 1e-9 ? (resultantAmp - minAmp) / (maxAmp - minAmp) : 1;

      var zoneType = 'intermediate';
      var zoneLabel = '一般叠加区';
      if (cosDeltaPhi >= 0.96) {
        zoneType = 'constructive';
        zoneLabel = '振动加强点';
      } else if (cosDeltaPhi <= -0.96) {
        zoneType = 'destructive';
        zoneLabel = minAmp < 1e-6 ? '振动减弱点（始终静止）' : '振动减弱点（振幅 ' + minAmp.toFixed(1) + ' cm）';
      } else if (cosDeltaPhi >= 0.65) {
        zoneType = 'near-constructive';
        zoneLabel = '近加强区';
      } else if (cosDeltaPhi <= -0.65) {
        zoneType = 'near-destructive';
        zoneLabel = '近减弱区';
      }

      var lineCounts = countSegmentExtrema(p.d, p.lambda, p.phaseMode);

      return {
        params: p,
        t: tSafe,
        r1: r1,
        r2: r2,
        deltaRSigned: deltaRSigned,
        deltaR: deltaR,
        deltaRLambda: deltaRLambda,
        deltaPhi: deltaPhi,
        wrappedDeltaPhi: wrapAngleMinusPiPi(deltaPhi),
        cosDeltaPhi: cosDeltaPhi,
        resultantAmp: resultantAmp,
        maxAmp: maxAmp,
        minAmp: minAmp,
        normStrength: normStrength,
        y1: y1,
        y2: y2,
        yTotal: yTotal,
        vyTotal: vyTotal,
        zoneType: zoneType,
        zoneLabel: zoneLabel,
        lineCounts: lineCounts
      };
    }

    /**
     * Exact count and x-positions of constructive and destructive points on the
     * open segment S1S2 (excluding the two sources themselves).
     */
    function countSegmentExtrema(d, lambda, phaseMode) {
      var ratio = d / lambda;
      var eps = 1e-6;
      var integerPts = [];
      var halfIntPts = [];

      // Δr_signed = 2x in (-d, d)
      // Integer multiples: 2x = n * λ -> x = n * λ / 2, |n| < d/λ
      var maxInt = Math.floor(ratio - eps);
      for (var n = -maxInt; n <= maxInt; n += 1) {
        integerPts.push((n * lambda) / 2);
      }

      // Half-integer multiples: 2x = (m + 0.5) * λ -> |m + 0.5| < d/λ
      var maxHalf = Math.floor(ratio - 0.5 - eps);
      for (var m = -maxHalf - 1; m <= maxHalf; m += 1) {
        var order = m + 0.5;
        if (Math.abs(order) < ratio - eps) {
          halfIntPts.push((order * lambda) / 2);
        }
      }

      var constructiveX = phaseMode === 'antiphase' ? halfIntPts : integerPts;
      var destructiveX = phaseMode === 'antiphase' ? integerPts : halfIntPts;

      return {
        constructiveCount: constructiveX.length,
        destructiveCount: destructiveX.length,
        constructiveX: constructiveX,
        destructiveX: destructiveX
      };
    }

    /**
     * Generate analytic hyperbola curve families for constructive and destructive loci.
     * Each branch is { type, order, deltaR, points: [{x, y}, ...] }.
     */
    function buildInterferenceHyperbolas(rawParams) {
      var p = sanitizeInterferenceParams(rawParams);
      var c = p.d / 2;
      var eps = 1e-4;
      var curves = [];
      var maxOrder = Math.floor(p.d / p.lambda);

      function addFamily(deltaRVal, type, orderLabel) {
        var absDr = Math.abs(deltaRVal);
        if (absDr >= p.d - 0.04) {
          return;
        }
        if (absDr < eps) {
          // Central perpendicular bisector x = 0
          curves.push({
            type: type,
            order: orderLabel,
            deltaR: 0,
            points: [
              { x: 0, y: TANK.intYMin },
              { x: 0, y: TANK.intYMax }
            ]
          });
          return;
        }

        var a = absDr / 2;
        var bSq = c * c - a * a;
        if (bSq <= 1e-6) {
          return;
        }
        var b = Math.sqrt(bSq);
        var maxSinh = Math.max(
          Math.abs(TANK.intYMax) / b,
          Math.abs(TANK.intXMax) / a
        );
        var sMax = Math.asinh(maxSinh * 1.12);
        var steps = 56;
        var rightPts = [];
        var leftPts = [];

        for (var i = 0; i <= steps; i += 1) {
          var s = -sMax + (2 * sMax * i) / steps;
          var rx = a * Math.cosh(s);
          var ry = b * Math.sinh(s);
          if (rx <= TANK.intXMax + 0.5 && Math.abs(ry) <= TANK.intYMax + 0.5) {
            rightPts.push({ x: rx, y: ry });
            leftPts.push({ x: -rx, y: ry });
          }
        }
        if (rightPts.length >= 2) {
          curves.push({ type: type, order: orderLabel, deltaR: absDr, branch: 1, points: rightPts });
          curves.push({ type: type, order: orderLabel, deltaR: absDr, branch: -1, points: leftPts });
        }
      }

      var intType = p.phaseMode === 'antiphase' ? 'destructive' : 'constructive';
      var halfType = p.phaseMode === 'antiphase' ? 'constructive' : 'destructive';

      for (var k = 0; k <= maxOrder; k += 1) {
        addFamily(k * p.lambda, intType, k);
      }
      for (var m = 0; m <= maxOrder; m += 1) {
        addFamily((m + 0.5) * p.lambda, halfType, m + 0.5);
      }

      return curves;
    }

    /**
     * Find a clean probe point (x, y) in the upper half-tank with exact target Δr = targetDeltaR
     * (signed r1 - r2 = targetDeltaR) at comfortable viewing height yTarget.
     */
    function locateProbeForDeltaR(rawParams, targetDeltaR, yTarget) {
      var p = sanitizeInterferenceParams(rawParams);
      var y = clamp(yTarget !== undefined ? yTarget : 2.1, TANK.intYMin + 0.5, TANK.intYMax - 0.5);
      var c = p.d / 2;
      var absDr = Math.abs(targetDeltaR);
      if (absDr < 1e-6) {
        return { x: 0, y: y };
      }
      if (absDr >= p.d - 0.08) {
        return { x: (targetDeltaR >= 0 ? 1 : -1) * Math.min(c + 0.8, TANK.intXMax - 0.6), y: 0 };
      }
      var a = absDr / 2;
      var b = Math.sqrt(Math.max(1e-6, c * c - a * a));
      var xAbs = a * Math.sqrt(1 + (y * y) / (b * b));
      var xMax = TANK.intXMax - 0.5;
      if (xAbs > xMax) {
        // Reduce y so hyperbola stays comfortably inside the tank
        var ratio = Math.max(0, (xMax * xMax) / (a * a) - 1);
        y = Math.sign(y || 1) * b * Math.sqrt(ratio);
        xAbs = xMax;
      }
      return {
        x: (targetDeltaR >= 0 ? 1 : -1) * xAbs,
        y: y
      };
    }

    /**
     * Precompute complex spatial phasor (uRe, uIm, amp) on a (cols x rows) grid
     * for Module 1 two-source coherent interference.
     * Frame evaluation is then: z(i, t) = uRe[i] * sin(ωt) - uIm[i] * cos(ωt).
     */
    function computeInterferenceField(rawParams, cols, rows) {
      var p = sanitizeInterferenceParams(rawParams);
      var w = Math.max(16, Math.floor(cols));
      var h = Math.max(16, Math.floor(rows));
      var n = w * h;
      var uRe = new Float32Array(n);
      var uIm = new Float32Array(n);
      var amp = new Float32Array(n);

      var xSpan = TANK.intXMax - TANK.intXMin;
      var ySpan = TANK.intYMax - TANK.intYMin;
      var s1x = p.s1.x;
      var s1y = p.s1.y;
      var s2x = p.s2.x;
      var s2y = p.s2.y;
      var k = p.k;
      var A1 = p.A1;
      var A2 = p.A2;
      var dPhi0 = p.deltaPhi0;
      var maxAmp = A1 + A2;

      for (var row = 0; row < h; row += 1) {
        // Canvas row 0 is top (y = intYMax)
        var y = TANK.intYMax - ((row + 0.5) / h) * ySpan;
        var dy1 = y - s1y;
        var dy2 = y - s2y;
        var dy1Sq = dy1 * dy1;
        var dy2Sq = dy2 * dy2;
        var rowOff = row * w;

        for (var col = 0; col < w; col += 1) {
          var x = TANK.intXMin + ((col + 0.5) / w) * xSpan;
          var dx1 = x - s1x;
          var dx2 = x - s2x;
          var r1 = Math.sqrt(dx1 * dx1 + dy1Sq);
          var r2 = Math.sqrt(dx2 * dx2 + dy2Sq);

          var a1 = k * r1;
          var a2 = k * r2 - dPhi0;
          var re = A1 * Math.cos(a1) + A2 * Math.cos(a2);
          var im = A1 * Math.sin(a1) + A2 * Math.sin(a2);
          var idx = rowOff + col;
          uRe[idx] = re;
          uIm[idx] = im;
          amp[idx] = Math.sqrt(re * re + im * im);
        }
      }

      return {
        cols: w,
        rows: h,
        uRe: uRe,
        uIm: uIm,
        amp: amp,
        maxAmp: maxAmp
      };
    }

    /* ==================== Module 2: Coherence & Beats Explorer ==================== */

    function sanitizeCoherenceParams(raw) {
      var s = raw && typeof raw === 'object' ? raw : {};
      var d0 = DEFAULTS.coherence;
      var mode = s.mode === 'incoherent' ? 'incoherent' : 'coherent';
      var f1 = clamp(s.f1 !== undefined ? s.f1 : d0.f1, 0.35, 1.25);
      var f2Raw = s.f2 !== undefined ? s.f2 : d0.f2;
      var f2 = mode === 'coherent' ? f1 : clamp(f2Raw, 0.35, 1.25);
      var v = clamp(s.v !== undefined ? s.v : d0.v, 1.0, 3.0);
      var d = clamp(s.d !== undefined ? s.d : d0.d, 2.4, 8.8);
      var deltaPhi0 = wrapAngleZeroTwoPi(s.deltaPhi0 !== undefined ? s.deltaPhi0 : d0.deltaPhi0);
      var A = clamp(s.A !== undefined ? s.A : d0.A, 1.0, 3.0);
      var displayMode = s.displayMode === 'average' ? 'average' : 'wave';
      var probeX = clamp(s.probeX !== undefined ? s.probeX : d0.probeX, TANK.intXMin + 0.25, TANK.intXMax - 0.25);
      var probeY = clamp(s.probeY !== undefined ? s.probeY : d0.probeY, TANK.intYMin + 0.25, TANK.intYMax - 0.25);

      var lambda1 = v / f1;
      var lambda2 = v / f2;
      var df = Math.abs(f1 - f2);
      var isCoherent = df < 1e-4;

      return {
        mode: mode,
        f1: f1,
        f2: f2,
        omega1: TWO_PI * f1,
        omega2: TWO_PI * f2,
        v: v,
        lambda1: lambda1,
        lambda2: lambda2,
        k1: TWO_PI / lambda1,
        k2: TWO_PI / lambda2,
        d: d,
        deltaPhi0: deltaPhi0,
        A: A,
        df: df,
        beatPeriod: df > 1e-4 ? 1 / df : Infinity,
        isCoherent: isCoherent,
        displayMode: displayMode,
        probeX: probeX,
        probeY: probeY,
        s1: { x: -d / 2, y: 0 },
        s2: { x: d / 2, y: 0 }
      };
    }

    function evaluateCoherenceProbe(rawParams, t) {
      var p = sanitizeCoherenceParams(rawParams);
      var tSafe = toFiniteNumber(t) !== null ? Number(t) : 0;
      var r1 = Math.hypot(p.probeX - p.s1.x, p.probeY - p.s1.y);
      var r2 = Math.hypot(p.probeX - p.s2.x, p.probeY - p.s2.y);

      var phi1 = p.omega1 * tSafe - p.k1 * r1;
      var phi2 = p.omega2 * tSafe - p.k2 * r2 + p.deltaPhi0;
      var deltaPhi = phi1 - phi2;
      var y1 = p.A * Math.sin(phi1);
      var y2 = p.A * Math.sin(phi2);
      var yTotal = y1 + y2;
      var instEnvelope = 2 * p.A * Math.abs(Math.cos(deltaPhi / 2));

      return {
        params: p,
        t: tSafe,
        r1: r1,
        r2: r2,
        deltaR: Math.abs(r1 - r2),
        deltaPhi: deltaPhi,
        wrappedDeltaPhi: wrapAngleMinusPiPi(deltaPhi),
        y1: y1,
        y2: y2,
        yTotal: yTotal,
        instEnvelope: instEnvelope,
        rmsAmp: p.isCoherent ? instEnvelope : Math.SQRT2 * p.A
      };
    }

    /**
     * Precompute spatial trig tables for Module 2 (supports independent f1 != f2 at 60fps).
     */
    function computeCoherenceField(rawParams, cols, rows) {
      var p = sanitizeCoherenceParams(rawParams);
      var w = Math.max(16, Math.floor(cols));
      var h = Math.max(16, Math.floor(rows));
      var n = w * h;
      var c1 = new Float32Array(n);
      var s1 = new Float32Array(n);
      var c2 = new Float32Array(n);
      var s2 = new Float32Array(n);
      var avgAmp = new Float32Array(n);

      var xSpan = TANK.intXMax - TANK.intXMin;
      var ySpan = TANK.intYMax - TANK.intYMin;
      var s1x = p.s1.x;
      var s2x = p.s2.x;
      var k1 = p.k1;
      var k2 = p.k2;
      var dPhi0 = p.deltaPhi0;
      var A = p.A;
      var maxAmp = 2 * A;
      var incoherentAvg = Math.SQRT2 * A;

      for (var row = 0; row < h; row += 1) {
        var y = TANK.intYMax - ((row + 0.5) / h) * ySpan;
        var ySq = y * y;
        var rowOff = row * w;
        for (var col = 0; col < w; col += 1) {
          var x = TANK.intXMin + ((col + 0.5) / w) * xSpan;
          var r1 = Math.sqrt((x - s1x) * (x - s1x) + ySq);
          var r2 = Math.sqrt((x - s2x) * (x - s2x) + ySq);
          var a1 = k1 * r1;
          var a2 = k2 * r2 - dPhi0;
          var idx = rowOff + col;
          c1[idx] = Math.cos(a1);
          s1[idx] = Math.sin(a1);
          c2[idx] = Math.cos(a2);
          s2[idx] = Math.sin(a2);
          if (p.isCoherent) {
            avgAmp[idx] = 2 * A * Math.abs(Math.cos((a1 - a2) / 2));
          } else {
            avgAmp[idx] = incoherentAvg;
          }
        }
      }

      return {
        cols: w,
        rows: h,
        c1: c1,
        s1: s1,
        c2: c2,
        s2: s2,
        avgAmp: avgAmp,
        maxAmp: maxAmp,
        A: A
      };
    }

    /* ==================== Shared 2D Kirchhoff-Fresnel Quadrature Helper ==================== */

    /**
     * Evaluate the 2D Kirchhoff-Fresnel complex phasor U(x, y) = uRe + i*uIm for a vertical
     * aperture segment [yMin, yMax] at x = xBarrier, illuminated by unit-amplitude plane wave
     * incident from the left (phase 0 at x = xBarrier).
     *
     * U(x, y) = sqrt(k / 2π) * exp(+i π/4) * ∫ [ (1 + Δx/r) / (2 * sqrt(r)) ] * exp(-i k r) dy'
     * Stationary phase for wide aperture -> exact exp(-i k Δx) with amplitude 1.000!
     */
    function buildApertureSources(yMin, yMax, lambda) {
      var width = Math.max(0.05, yMax - yMin);
      var targetStep = Math.min(0.11, lambda / 6.5);
      var n = Math.max(15, Math.min(72, Math.ceil(width / targetStep)));
      var dy = width / n;
      var ys = new Float64Array(n);
      for (var i = 0; i < n; i += 1) {
        ys[i] = yMin + (i + 0.5) * dy;
      }
      return { ys: ys, dy: dy, n: n };
    }

    function evalKirchhoffAperture(dx, y, k, sources, outPair) {
      var ys = sources.ys;
      var dy = sources.dy;
      var n = sources.n;
      var pref = Math.sqrt(k / TWO_PI) * dy;
      var dxEff = dx > 0.03 ? dx : 0.03;
      var dxSq = dxEff * dxEff;
      var softSq = 0.0064; // (0.08 m)^2 near-mouth softening

      var sumRe = 0;
      var sumIm = 0;
      for (var j = 0; j < n; j += 1) {
        var dyj = y - ys[j];
        var rSq = dxSq + dyj * dyj + softSq;
        var r = Math.sqrt(rSq);
        var invSqrtR = 1 / Math.sqrt(r);
        var obliquity = 0.5 * (1 + dxEff / r);
        var w = obliquity * invSqrtR;
        var kr = k * r;
        sumRe += w * Math.cos(kr);
        sumIm -= w * Math.sin(kr);
      }

      // Multiply by exp(+i π/4) = (1 + i) / sqrt(2) and prefactor
      var scale = pref * INV_SQRT_2;
      outPair[0] = scale * (sumRe - sumIm);
      outPair[1] = scale * (sumRe + sumIm);
    }

    /* ==================== Module 3: Single-Slit Diffraction ==================== */

    function sanitizeSingleSlitParams(raw) {
      var s = raw && typeof raw === 'object' ? raw : {};
      var d0 = DEFAULTS.singleSlit;
      var slitWidth = clamp(s.slitWidth !== undefined ? s.slitWidth : d0.slitWidth, 0.4, 6.0);
      var lambda = clamp(s.lambda !== undefined ? s.lambda : d0.lambda, 0.6, 3.6);
      var period = clamp(s.period !== undefined ? s.period : d0.period, 0.8, 3.2);
      var A = clamp(s.A !== undefined ? s.A : d0.A, 1.0, 3.0);
      var displayMode = s.displayMode === 'amplitude' ? 'amplitude' : 'wave';
      var ratio = lambda / slitWidth;

      var regime = 'moderate';
      var regimeLabel = '较明显衍射（过渡区）';
      if (ratio >= 0.85) {
        regime = 'significant';
        regimeLabel = '明显衍射（λ ≳ a）';
      } else if (ratio < 0.35) {
        regime = 'geometric';
        regimeLabel = '近似直线传播（a ≫ λ）';
      }

      var firstMinAngleDeg = ratio < 1 ? (Math.asin(ratio) * 180) / Math.PI : 90;

      return {
        slitWidth: slitWidth,
        lambda: lambda,
        period: period,
        freq: 1 / period,
        omega: TWO_PI / period,
        k: TWO_PI / lambda,
        speed: lambda / period,
        A: A,
        ratio: ratio,
        regime: regime,
        regimeLabel: regimeLabel,
        firstMinAngleDeg: firstMinAngleDeg,
        displayMode: displayMode,
        showShadow: s.showShadow !== undefined ? Boolean(s.showShadow) : d0.showShadow,
        showHuygens: s.showHuygens !== undefined ? Boolean(s.showHuygens) : d0.showHuygens,
        showScreenProfile: s.showScreenProfile !== undefined ? Boolean(s.showScreenProfile) : d0.showScreenProfile
      };
    }

    function computeSingleSlitField(rawParams, cols, rows) {
      var p = sanitizeSingleSlitParams(rawParams);
      var w = Math.max(16, Math.floor(cols));
      var h = Math.max(16, Math.floor(rows));
      var n = w * h;
      var uRe = new Float32Array(n);
      var uIm = new Float32Array(n);
      var amp = new Float32Array(n);

      var xSpan = TANK.diffXMax - TANK.diffXMin;
      var ySpan = TANK.diffYMax - TANK.diffYMin;
      var xb = TANK.barrierX;
      var k = p.k;
      var A = p.A;
      var halfA = p.slitWidth / 2;
      var sources = buildApertureSources(-halfA, halfA, p.lambda);
      var pair = [0, 0];
      var maxRightAmp = 0.001;

      for (var row = 0; row < h; row += 1) {
        var y = TANK.diffYMax - ((row + 0.5) / h) * ySpan;
        var rowOff = row * w;
        for (var col = 0; col < w; col += 1) {
          var x = TANK.diffXMin + ((col + 0.5) / w) * xSpan;
          var idx = rowOff + col;
          if (x < xb) {
            // Incident plane wave travelling +x: z = A * sin(ωt - k*(x - xb))
            // Stored with convention z = uRe*sin(ωt) + uIm*cos(ωt) -> uRe = A cos(k(x-xb)), uIm = -A sin(k(x-xb))
            var phase = k * (x - xb);
            uRe[idx] = A * Math.cos(phase);
            uIm[idx] = -A * Math.sin(phase);
            amp[idx] = A;
          } else {
            var dx = x - xb;
            evalKirchhoffAperture(dx, y, k, sources, pair);
            var re = A * pair[0];
            var im = A * pair[1];
            var aVal = Math.sqrt(re * re + im * im);
            uRe[idx] = re;
            uIm[idx] = im;
            amp[idx] = aVal;
            if (dx > 0.35 && aVal > maxRightAmp) {
              maxRightAmp = aVal;
            }
          }
        }
      }

      // Compute high-resolution observation screen profile at x = TANK.screenX
      var screenSamples = 141;
      var screenProfile = new Array(screenSamples);
      var dxScreen = TANK.screenX - xb;
      var totalEnergy = 0;
      var shadowEnergy = 0;
      var peakScreenAmp = 1e-6;

      for (var si = 0; si < screenSamples; si += 1) {
        var sy = TANK.diffYMin + (si / (screenSamples - 1)) * ySpan;
        evalKirchhoffAperture(dxScreen, sy, k, sources, pair);
        var sAmp = A * Math.hypot(pair[0], pair[1]);
        var energy = sAmp * sAmp;
        totalEnergy += energy;
        if (Math.abs(sy) > halfA) {
          shadowEnergy += energy;
        }
        if (sAmp > peakScreenAmp) {
          peakScreenAmp = sAmp;
        }
        screenProfile[si] = { y: sy, amp: sAmp };
      }

      var shadowFraction = totalEnergy > 1e-9 ? shadowEnergy / totalEnergy : 0;
      // Display gain gently keeps narrow slits legible on classroom projectors while preserving physical profile
      var rightVisualGain = clamp(A / Math.max(0.32 * A, maxRightAmp), 1.0, 2.6);

      return {
        cols: w,
        rows: h,
        uRe: uRe,
        uIm: uIm,
        amp: amp,
        A: A,
        maxRightAmp: maxRightAmp,
        rightVisualGain: rightVisualGain,
        screenProfile: screenProfile,
        peakScreenAmp: peakScreenAmp,
        shadowFraction: shadowFraction,
        params: p
      };
    }

    /* ==================== Module 4: Obstacle Diffraction & Double-Slit Synthesis ==================== */

    function sanitizeSynthesisParams(raw) {
      var s = raw && typeof raw === 'object' ? raw : {};
      var d0 = DEFAULTS.synthesis;
      var submode = s.submode === 'doubleSlit' ? 'doubleSlit' : 'obstacle';
      var obstacleWidth = clamp(s.obstacleWidth !== undefined ? s.obstacleWidth : d0.obstacleWidth, 0.4, 5.6);
      var slitWidth = clamp(s.slitWidth !== undefined ? s.slitWidth : d0.slitWidth, 0.4, 2.2);
      var minSep = Math.max(1.6, slitWidth + 0.6);
      var slitSep = clamp(s.slitSep !== undefined ? s.slitSep : d0.slitSep, minSep, 6.2);
      var lambda = clamp(s.lambda !== undefined ? s.lambda : d0.lambda, 0.6, 3.2);
      var period = clamp(s.period !== undefined ? s.period : d0.period, 0.8, 3.2);
      var A = clamp(s.A !== undefined ? s.A : d0.A, 1.0, 3.0);
      var displayMode = s.displayMode === 'amplitude' ? 'amplitude' : 'wave';

      var ratio = submode === 'obstacle' ? lambda / obstacleWidth : lambda / slitWidth;
      var screenL = TANK.screenX - TANK.barrierX;
      var fringeSpacing = (screenL * lambda) / slitSep;

      var obsRegimeLabel = '较明显绕射（过渡区）';
      if (lambda / obstacleWidth >= 0.85) {
        obsRegimeLabel = '明显绕射（阴影几乎消失）';
      } else if (lambda / obstacleWidth < 0.35) {
        obsRegimeLabel = '直线遮挡（清晰静水阴影）';
      }

      return {
        submode: submode,
        obstacleWidth: obstacleWidth,
        slitWidth: slitWidth,
        slitSep: slitSep,
        lambda: lambda,
        period: period,
        freq: 1 / period,
        omega: TWO_PI / period,
        k: TWO_PI / lambda,
        speed: lambda / period,
        A: A,
        ratio: ratio,
        screenL: screenL,
        fringeSpacing: fringeSpacing,
        obsRegimeLabel: obsRegimeLabel,
        displayMode: displayMode,
        showShadow: s.showShadow !== undefined ? Boolean(s.showShadow) : d0.showShadow,
        showEnvelope: s.showEnvelope !== undefined ? Boolean(s.showEnvelope) : d0.showEnvelope
      };
    }

    function computeSynthesisField(rawParams, cols, rows) {
      var p = sanitizeSynthesisParams(rawParams);
      var w = Math.max(16, Math.floor(cols));
      var h = Math.max(16, Math.floor(rows));
      var n = w * h;
      var uRe = new Float32Array(n);
      var uIm = new Float32Array(n);
      var amp = new Float32Array(n);

      var xSpan = TANK.diffXMax - TANK.diffXMin;
      var ySpan = TANK.diffYMax - TANK.diffYMin;
      var xb = TANK.barrierX;
      var k = p.k;
      var A = p.A;

      var isObstacle = p.submode === 'obstacle';
      var obsSources = isObstacle ? buildApertureSources(-p.obstacleWidth / 2, p.obstacleWidth / 2, p.lambda) : null;
      var halfD = p.slitSep / 2;
      var halfA = p.slitWidth / 2;
      var topSlitSources = !isObstacle ? buildApertureSources(halfD - halfA, halfD + halfA, p.lambda) : null;
      var botSlitSources = !isObstacle ? buildApertureSources(-halfD - halfA, -halfD + halfA, p.lambda) : null;
      var centerEnvSources = !isObstacle ? buildApertureSources(-halfA, halfA, p.lambda) : null;

      var pair1 = [0, 0];
      var pair2 = [0, 0];
      var maxRightAmp = 0.001;

      for (var row = 0; row < h; row += 1) {
        var y = TANK.diffYMax - ((row + 0.5) / h) * ySpan;
        var rowOff = row * w;
        for (var col = 0; col < w; col += 1) {
          var x = TANK.diffXMin + ((col + 0.5) / w) * xSpan;
          var idx = rowOff + col;
          if (x < xb) {
            var phase = k * (x - xb);
            uRe[idx] = A * Math.cos(phase);
            uIm[idx] = -A * Math.sin(phase);
            amp[idx] = A;
          } else {
            var dx = x - xb;
            var re;
            var im;
            if (isObstacle) {
              // Exact Babinet's principle: U_obstacle = U_plane - U_slit(b)
              evalKirchhoffAperture(dx, y, k, obsSources, pair1);
              var ph = k * dx;
              var planeRe = Math.cos(ph);
              var planeIm = -Math.sin(ph);
              re = A * (planeRe - pair1[0]);
              im = A * (planeIm - pair1[1]);
            } else {
              // Exact double-slit Kirchhoff-Fresnel sum
              evalKirchhoffAperture(dx, y, k, topSlitSources, pair1);
              evalKirchhoffAperture(dx, y, k, botSlitSources, pair2);
              re = A * (pair1[0] + pair2[0]);
              im = A * (pair1[1] + pair2[1]);
            }
            var aVal = Math.sqrt(re * re + im * im);
            uRe[idx] = re;
            uIm[idx] = im;
            amp[idx] = aVal;
            if (dx > 0.35 && aVal > maxRightAmp) {
              maxRightAmp = aVal;
            }
          }
        }
      }

      // High-resolution screen profile at x = TANK.screenX
      var screenSamples = 161;
      var screenProfile = new Array(screenSamples);
      var dxScreen = TANK.screenX - xb;
      var peakScreenAmp = 1e-6;
      var shadowAmpSum = 0;
      var shadowCount = 0;
      var obsHalfB = p.obstacleWidth / 2;

      for (var si = 0; si < screenSamples; si += 1) {
        var sy = TANK.diffYMin + (si / (screenSamples - 1)) * ySpan;
        var sAmp;
        var envAmp = 0;
        if (isObstacle) {
          evalKirchhoffAperture(dxScreen, sy, k, obsSources, pair1);
          var phS = k * dxScreen;
          var rO = Math.cos(phS) - pair1[0];
          var iO = -Math.sin(phS) - pair1[1];
          sAmp = A * Math.hypot(rO, iO);
          if (Math.abs(sy) <= obsHalfB) {
            shadowAmpSum += sAmp;
            shadowCount += 1;
          }
        } else {
          evalKirchhoffAperture(dxScreen, sy, k, topSlitSources, pair1);
          evalKirchhoffAperture(dxScreen, sy, k, botSlitSources, pair2);
          sAmp = A * Math.hypot(pair1[0] + pair2[0], pair1[1] + pair2[1]);
          evalKirchhoffAperture(dxScreen, sy, k, centerEnvSources, pair1);
          envAmp = 2 * A * Math.hypot(pair1[0], pair1[1]);
        }
        if (sAmp > peakScreenAmp) {
          peakScreenAmp = sAmp;
        }
        screenProfile[si] = { y: sy, amp: sAmp, envAmp: envAmp };
      }

      var shadowPenetration = isObstacle && shadowCount > 0 ? shadowAmpSum / (shadowCount * A) : 0;
      var rightVisualGain = isObstacle
        ? 1.0
        : clamp(A / Math.max(0.32 * A, maxRightAmp), 1.0, 2.4);

      return {
        cols: w,
        rows: h,
        uRe: uRe,
        uIm: uIm,
        amp: amp,
        A: A,
        maxRightAmp: maxRightAmp,
        rightVisualGain: rightVisualGain,
        screenProfile: screenProfile,
        peakScreenAmp: peakScreenAmp,
        shadowPenetration: shadowPenetration,
        params: p
      };
    }

    /**
     * Lightweight 1D screen evaluation for Module 3 telemetry (shadow energy fraction).
     */
    function evaluateSingleSlitMetrics(rawParams) {
      var p = sanitizeSingleSlitParams(rawParams);
      var ySpan = TANK.diffYMax - TANK.diffYMin;
      var halfA = p.slitWidth / 2;
      var sources = buildApertureSources(-halfA, halfA, p.lambda);
      var dxScreen = TANK.screenX - TANK.barrierX;
      var pair = [0, 0];
      var samples = 97;
      var totalE = 0;
      var shadowE = 0;
      for (var i = 0; i < samples; i += 1) {
        var sy = TANK.diffYMin + (i / (samples - 1)) * ySpan;
        evalKirchhoffAperture(dxScreen, sy, p.k, sources, pair);
        var e = pair[0] * pair[0] + pair[1] * pair[1];
        totalE += e;
        if (Math.abs(sy) > halfA) shadowE += e;
      }
      return {
        params: p,
        shadowFraction: totalE > 1e-9 ? shadowE / totalE : 0
      };
    }

    /**
     * Lightweight 1D screen evaluation for Module 4 telemetry (obstacle penetration / double-slit fringes).
     */
    function evaluateSynthesisMetrics(rawParams) {
      var p = sanitizeSynthesisParams(rawParams);
      if (p.submode !== 'obstacle') {
        var halfRange = TANK.diffYMax;
        var approxFringes = Math.max(1, Math.floor((2 * halfRange) / Math.max(0.2, p.fringeSpacing)) + 1);
        return {
          params: p,
          shadowPenetration: 0,
          visibleFringes: approxFringes
        };
      }
      var obsHalfB = p.obstacleWidth / 2;
      var obsSources = buildApertureSources(-obsHalfB, obsHalfB, p.lambda);
      var dxScreen = TANK.screenX - TANK.barrierX;
      var phS = p.k * dxScreen;
      var planeRe = Math.cos(phS);
      var planeIm = -Math.sin(phS);
      var pair = [0, 0];
      var samples = 41;
      var sum = 0;
      for (var i = 0; i < samples; i += 1) {
        var sy = -obsHalfB + (i / (samples - 1)) * p.obstacleWidth;
        evalKirchhoffAperture(dxScreen, sy, p.k, obsSources, pair);
        sum += Math.hypot(planeRe - pair[0], planeIm - pair[1]);
      }
      return {
        params: p,
        shadowPenetration: sum / samples,
        visibleFringes: 0
      };
    }

    return Object.freeze({
      TWO_PI: TWO_PI,
      TANK: TANK,
      DEFAULTS: DEFAULTS,
      toFiniteNumber: toFiniteNumber,
      clamp: clamp,
      wrapAngleZeroTwoPi: wrapAngleZeroTwoPi,
      wrapAngleMinusPiPi: wrapAngleMinusPiPi,
      sanitizeInterferenceParams: sanitizeInterferenceParams,
      evaluateInterferenceProbe: evaluateInterferenceProbe,
      countSegmentExtrema: countSegmentExtrema,
      buildInterferenceHyperbolas: buildInterferenceHyperbolas,
      locateProbeForDeltaR: locateProbeForDeltaR,
      computeInterferenceField: computeInterferenceField,
      sanitizeCoherenceParams: sanitizeCoherenceParams,
      evaluateCoherenceProbe: evaluateCoherenceProbe,
      computeCoherenceField: computeCoherenceField,
      sanitizeSingleSlitParams: sanitizeSingleSlitParams,
      computeSingleSlitField: computeSingleSlitField,
      evaluateSingleSlitMetrics: evaluateSingleSlitMetrics,
      sanitizeSynthesisParams: sanitizeSynthesisParams,
      computeSynthesisField: computeSynthesisField,
      evaluateSynthesisMetrics: evaluateSynthesisMetrics
    });
  }
);
