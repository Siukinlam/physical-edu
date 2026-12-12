/**
 * Pure Optical Physics Engine for Young's Double-Slit Interference Interactive Lab.
 * Provides CIE-calibrated visible wavelength -> sRGB mapping, 31-wavelength spectral white-light
 * interference integration, exact/paraxial path-difference & fringe spacing Δx = (l/d)*(λ0/n),
 * glass-plate optical path shift, micrometer measurement protocol, and Fraunhofer double-slit
 * intensity with finite single-slit diffraction envelope & missing-order detection.
 * Zero DOM dependencies; UMD dual-export for classic <script defer> and Node.js testing.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.EduDsLab = root.EduDsLab || {};
    root.EduDsLab.Physics = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function () {
    'use strict';

    var SCREEN_HALF_MM = 12.0; // Observation screen spans x in [-12, +12] mm

    var PRESET_WAVELENGTHS = Object.freeze([
      Object.freeze({ nm: 420, name: '紫光' }),
      Object.freeze({ nm: 470, name: '蓝光' }),
      Object.freeze({ nm: 532, name: '绿光' }),
      Object.freeze({ nm: 589, name: '钠黄光' }),
      Object.freeze({ nm: 615, name: '橙光' }),
      Object.freeze({ nm: 650, name: '红光' })
    ]);

    var BLIND_POOL = Object.freeze([436, 486, 514, 546, 589, 633, 656]);

    var DEFAULTS = Object.freeze({
      bench: Object.freeze({
        lambdaNm: 633,      // He-Ne red laser (nm)
        dMm: 0.30,          // slit separation d (mm)
        lM: 1.00,           // slit-to-screen distance l (m)
        nMedium: 1.00,      // refractive index between slits and screen
        plateShiftLam: 0.0, // extra optical path behind upper slit S1 in wavelengths
        probeXMm: 2.11,     // draggable point P on screen (mm), default k=1 bright fringe
        showZoomInset: true,
        showSpacingBracket: true,
        showOrderLabels: true
      }),
      spectrum: Object.freeze({
        mode: 'white',      // 'white' | 'dualMono'
        dMm: 0.32,
        lM: 1.00,
        lambdaANm: 650,     // red
        lambdaBNm: 440,     // violet-blue
        cursorXMm: 1.80,
        showOrders: true,
        showRgbCurves: true
      }),
      measure: Object.freeze({
        blindMode: false,
        trueLambdaNm: 589,  // sodium D line (nm)
        dMm: 0.25,
        lM: 0.80,
        reticleMm: 4.500,   // micrometer reading in [0.000, 15.000] mm; center fringe at 7.500 mm
        fringeSpanN: 5,     // number of fringe intervals N = k2 - k1
        a1Mm: null,
        a2Mm: null,
        revealed: false,
        tiltedReticle: false
      }),
      envelope: Object.freeze({
        mode: 'double',     // 'double' | 'single' | 'compare'
        dMm: 0.40,
        aMm: 0.10,          // single slit width a (mm); default d/a = 4 -> missing orders k = ±4
        lambdaNm: 532,
        lM: 1.00,
        showEnvelope: true,
        showMissingOrders: true
      })
    });

    function toFinite(val) {
      if (typeof val === 'number') return Number.isFinite(val) ? val : null;
      if (typeof val === 'string' && val.trim() !== '') {
        var n = Number(val);
        return Number.isFinite(n) ? n : null;
      }
      return null;
    }

    function clamp(v, min, max) {
      var n = toFinite(v);
      if (n === null) return min;
      if (n < min) return min;
      if (n > max) return max;
      return n === 0 ? 0 : n;
    }

    /**
     * Smooth CIE-inspired visible wavelength (380..760 nm) to linear RGB [0..1] + sRGB [0..255].
     * Produces vibrant, physically faithful spectral colors suitable for dark optical screens & UI accents.
     */
    function wavelengthToRgb(lambdaNm) {
      var wl = clamp(lambdaNm, 380, 760);
      var r = 0;
      var g = 0;
      var b = 0;

      if (wl >= 380 && wl < 440) {
        r = -(wl - 440) / (440 - 380);
        g = 0;
        b = 1;
      } else if (wl >= 440 && wl < 490) {
        r = 0;
        g = (wl - 440) / (490 - 440);
        b = 1;
      } else if (wl >= 490 && wl < 510) {
        r = 0;
        g = 1;
        b = -(wl - 510) / (510 - 490);
      } else if (wl >= 510 && wl < 580) {
        r = (wl - 510) / (580 - 510);
        g = 1;
        b = 0;
      } else if (wl >= 580 && wl < 645) {
        r = 1;
        g = -(wl - 645) / (645 - 580);
        b = 0;
      } else if (wl >= 645 && wl <= 760) {
        r = 1;
        g = 0;
        b = 0;
      }

      // Smooth intensity falloff near UV/IR visibility edges
      var factor = 1.0;
      if (wl >= 380 && wl < 420) {
        factor = 0.35 + 0.65 * ((wl - 380) / (420 - 380));
      } else if (wl > 685 && wl <= 760) {
        factor = 0.35 + 0.65 * ((760 - wl) / (760 - 685));
      }

      var gamma = 0.8;
      var sr = r > 0 ? Math.round(255 * Math.pow(r * factor, gamma)) : 0;
      var sg = g > 0 ? Math.round(255 * Math.pow(g * factor, gamma)) : 0;
      var sb = b > 0 ? Math.round(255 * Math.pow(b * factor, gamma)) : 0;

      return {
        r: sr,
        g: sg,
        b: sb,
        lr: r * factor,
        lg: g * factor,
        lb: b * factor,
        css: 'rgb(' + sr + ', ' + sg + ', ' + sb + ')'
      };
    }

    /**
     * Darker high-contrast version of a spectral color for light-background plots & text labels.
     */
    function wavelengthToInkCss(lambdaNm) {
      var c = wavelengthToRgb(lambdaNm);
      // Darken bright yellows/cyans so curves & labels stay crisp on white studio paper
      var lum = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
      var scale = lum > 155 ? 140 / lum : lum < 85 ? 1.0 : 0.86;
      var rr = Math.min(220, Math.round(c.r * scale));
      var gg = Math.min(185, Math.round(c.g * scale));
      var bb = Math.min(225, Math.round(c.b * scale));
      return 'rgb(' + rr + ', ' + gg + ', ' + bb + ')';
    }

    function wavelengthName(lambdaNm) {
      var wl = clamp(lambdaNm, 380, 760);
      if (wl < 445) return '紫光';
      if (wl < 492) return '蓝光';
      if (wl < 515) return '青光';
      if (wl < 568) return '绿光';
      if (wl < 596) return '黄光';
      if (wl < 626) return '橙光';
      return '红光';
    }

    /**
     * Exact sinc(u) = sin(u)/u with smooth u -> 0 limit.
     */
    function sinc(u) {
      if (Math.abs(u) < 1e-7) return 1 - (u * u) / 6;
      return Math.sin(u) / u;
    }

    /* ==================== Module 1: Optical Bench & Path Difference ==================== */

    function sanitizeBenchParams(raw) {
      var s = raw && typeof raw === 'object' ? raw : {};
      var d0 = DEFAULTS.bench;
      var lambdaNm = clamp(s.lambdaNm !== undefined ? s.lambdaNm : d0.lambdaNm, 380, 760);
      var dMm = clamp(s.dMm !== undefined ? s.dMm : d0.dMm, 0.15, 0.80);
      var lM = clamp(s.lM !== undefined ? s.lM : d0.lM, 0.40, 1.60);
      var nMedium = clamp(s.nMedium !== undefined ? s.nMedium : d0.nMedium, 1.00, 1.60);
      var plateShiftLam = clamp(s.plateShiftLam !== undefined ? s.plateShiftLam : d0.plateShiftLam, 0.0, 2.5);
      var probeXMm = clamp(s.probeXMm !== undefined ? s.probeXMm : d0.probeXMm, -SCREEN_HALF_MM, SCREEN_HALF_MM);

      // Wavelength in medium: λ_n = λ_0 / n (in nm)
      var lambdaEffNm = lambdaNm / nMedium;
      // Fringe spacing Δx = (l / d) * λ_n
      // Units check: l [m] / d [mm] * λ_n [nm] = (l / (d*1e-3)) * (λ_n*1e-9) [m] = (l * λ_n / d) * 1e-6 [m] = (l * λ_n / d) * 1e-3 [mm]
      var deltaXMm = (lM * lambdaEffNm) / (dMm * 1000);
      // Central zero-order fringe shifts upward (+x) toward upper slit S1 when glass plate slows S1 beam:
      // Effective optical path diff ΔL = n*(r2 - r1) - plateShiftLam * λ0 = 0 -> x0 = (plateShiftLam * λ0 / n) * (l / d) = plateShiftLam * Δx
      var centerShiftMm = plateShiftLam * deltaXMm;

      return {
        lambdaNm: lambdaNm,
        lambdaEffNm: lambdaEffNm,
        dMm: dMm,
        lM: lM,
        nMedium: nMedium,
        plateShiftLam: plateShiftLam,
        deltaXMm: deltaXMm,
        centerShiftMm: centerShiftMm,
        probeXMm: probeXMm,
        colorRgb: wavelengthToRgb(lambdaNm),
        inkCss: wavelengthToInkCss(lambdaNm),
        colorName: wavelengthName(lambdaNm),
        showZoomInset: s.showZoomInset !== undefined ? Boolean(s.showZoomInset) : d0.showZoomInset,
        showSpacingBracket: s.showSpacingBracket !== undefined ? Boolean(s.showSpacingBracket) : d0.showSpacingBracket,
        showOrderLabels: s.showOrderLabels !== undefined ? Boolean(s.showOrderLabels) : d0.showOrderLabels
      };
    }

    /**
     * Evaluate optical path difference, phase difference, relative intensity I(x)/I0,
     * and bright/dark fringe classification at screen coordinate xMm.
     */
    function evaluateBenchProbe(rawParams, overrideXMm) {
      var p = sanitizeBenchParams(rawParams);
      var xMm = overrideXMm !== undefined ? clamp(overrideXMm, -SCREEN_HALF_MM, SCREEN_HALF_MM) : p.probeXMm;

      // Paraxial geometric path difference Δr_geom = d * x / l (in nm):
      // d [mm] * x [mm] / l [m] = (d*1e-3)*(x*1e-3)/l [m] = (d * x / l) * 1e-6 [m] = (d * x / l) * 1e3 [nm]
      var geomDeltaRNm = (p.dMm * xMm * 1000) / p.lM;
      // Optical path difference ΔL = n * Δr_geom - plateShiftLam * λ0 (in nm)
      var opdNm = p.nMedium * geomDeltaRNm - p.plateShiftLam * p.lambdaNm;
      // In vacuum wavelengths (= in medium wavelengths for Δr_geom if plate=0): order m = ΔL / λ0
      var orderM = opdNm / p.lambdaNm;
      var phaseRad = 2 * Math.PI * orderM;
      var cosHalf = Math.cos(Math.PI * orderM);
      var relIntensity = cosHalf * cosHalf; // I / I0 in [0, 1]

      var nearestInt = Math.round(orderM);
      var distToBright = Math.abs(orderM - nearestInt);
      var nearestHalf = Math.floor(orderM) + 0.5;
      var distToDark = Math.abs(orderM - nearestHalf);

      var fringeType = 'intermediate';
      var fringeLabel = '明暗过渡区';
      if (distToBright <= 0.08) {
        fringeType = 'bright';
        fringeLabel = nearestInt === 0 ? '中央亮纹 (k = 0)' : '第 ' + Math.abs(nearestInt) + ' 级亮纹 (k = ' + (nearestInt > 0 ? '+' : '') + nearestInt + ')';
      } else if (distToDark <= 0.08) {
        fringeType = 'dark';
        var darkOrd = orderM >= 0 ? Math.floor(orderM) + 1 : Math.floor(Math.abs(orderM)) + 1;
        fringeLabel = '第 ' + darkOrd + ' 级暗纹';
      } else if (relIntensity >= 0.72) {
        fringeType = 'near-bright';
        fringeLabel = '近亮纹区';
      } else if (relIntensity <= 0.28) {
        fringeType = 'near-dark';
        fringeLabel = '近暗纹区';
      }

      return {
        params: p,
        xMm: xMm,
        geomDeltaRNm: geomDeltaRNm,
        opdNm: opdNm,
        orderM: orderM,
        phaseRad: phaseRad,
        relIntensity: relIntensity,
        fringeType: fringeType,
        fringeLabel: fringeLabel
      };
    }

    function evaluateBenchIntensity(params, xMm) {
      var orderM = (xMm - params.centerShiftMm) / params.deltaXMm;
      var c = Math.cos(Math.PI * orderM);
      return c * c;
    }

    /* ==================== Module 2: White-Light & Dual-Spectrum Comparison ==================== */

    // Precomputed 31-wavelength spectral integration table (380..740 nm) normalized to pure neutral white at x = 0
    var WHITE_SPECTRUM = (function buildWhiteTable() {
      var samples = [];
      var sumR = 0;
      var sumG = 0;
      var sumB = 0;
      for (var wl = 380; wl <= 740; wl += 12) {
        var rgb = wavelengthToRgb(wl);
        samples.push({ nm: wl, lr: rgb.lr, lg: rgb.lg, lb: rgb.lb });
        sumR += rgb.lr;
        sumG += rgb.lg;
        sumB += rgb.lb;
      }
      // Normalize per-channel sums so constructive overlap at x = 0 yields pure neutral D65 white (1, 1, 1)
      return samples.map(function (s) {
        return {
          nm: s.nm,
          wr: s.lr / Math.max(1e-6, sumR),
          wg: s.lg / Math.max(1e-6, sumG),
          wb: s.lb / Math.max(1e-6, sumB)
        };
      });
    })();

    function sanitizeSpectrumParams(raw) {
      var s = raw && typeof raw === 'object' ? raw : {};
      var d0 = DEFAULTS.spectrum;
      var mode = s.mode === 'dualMono' ? 'dualMono' : 'white';
      var dMm = clamp(s.dMm !== undefined ? s.dMm : d0.dMm, 0.20, 0.80);
      var lM = clamp(s.lM !== undefined ? s.lM : d0.lM, 0.50, 1.60);
      var lambdaANm = clamp(s.lambdaANm !== undefined ? s.lambdaANm : d0.lambdaANm, 380, 760);
      var lambdaBNm = clamp(s.lambdaBNm !== undefined ? s.lambdaBNm : d0.lambdaBNm, 380, 760);
      var cursorXMm = clamp(s.cursorXMm !== undefined ? s.cursorXMm : d0.cursorXMm, -SCREEN_HALF_MM, SCREEN_HALF_MM);

      return {
        mode: mode,
        dMm: dMm,
        lM: lM,
        lambdaANm: lambdaANm,
        lambdaBNm: lambdaBNm,
        deltaXAMm: (lM * lambdaANm) / (dMm * 1000),
        deltaXBMm: (lM * lambdaBNm) / (dMm * 1000),
        deltaXVioletMm: (lM * 420) / (dMm * 1000),
        deltaXGreenMm: (lM * 532) / (dMm * 1000),
        deltaXRedMm: (lM * 650) / (dMm * 1000),
        cursorXMm: cursorXMm,
        showOrders: s.showOrders !== undefined ? Boolean(s.showOrders) : d0.showOrders,
        showRgbCurves: s.showRgbCurves !== undefined ? Boolean(s.showRgbCurves) : d0.showRgbCurves
      };
    }

    /**
     * Exact 31-wavelength spectral integration for white-light interference RGB at screen coordinate xMm.
     */
    function evaluateWhiteLightRgb(dMm, lM, xMm) {
      var rLin = 0;
      var gLin = 0;
      var bLin = 0;
      var geomDeltaRNm = (dMm * xMm * 1000) / lM;
      for (var i = 0; i < WHITE_SPECTRUM.length; i += 1) {
        var sp = WHITE_SPECTRUM[i];
        var c = Math.cos((Math.PI * geomDeltaRNm) / sp.nm);
        var I = c * c;
        rLin += sp.wr * I;
        gLin += sp.wg * I;
        bLin += sp.wb * I;
      }
      // Subtle sRGB gamma lift so secondary rainbow orders glow realistically on dark optical screen
      var gamma = 0.72;
      var r = Math.min(255, Math.round(255 * Math.pow(clamp(rLin, 0, 1), gamma)));
      var g = Math.min(255, Math.round(255 * Math.pow(clamp(gLin, 0, 1), gamma)));
      var b = Math.min(255, Math.round(255 * Math.pow(clamp(bLin, 0, 1), gamma)));
      return { r: r, g: g, b: b, rLin: rLin, gLin: gLin, bLin: bLin, css: 'rgb(' + r + ',' + g + ',' + b + ')' };
    }

    /* ==================== Module 3: Measuring Wavelength Lab (Micrometer & Reticle) ==================== */

    var MEASURE_CENTER_MM = 7.500; // k = 0 central bright fringe positioned at micrometer reading 7.500 mm

    function sanitizeMeasureParams(raw) {
      var s = raw && typeof raw === 'object' ? raw : {};
      var d0 = DEFAULTS.measure;
      var blindMode = Boolean(s.blindMode);
      var trueLambdaNm = clamp(s.trueLambdaNm !== undefined ? s.trueLambdaNm : d0.trueLambdaNm, 380, 760);
      var dMm = clamp(s.dMm !== undefined ? s.dMm : d0.dMm, 0.20, 0.50);
      var lM = clamp(s.lM !== undefined ? s.lM : d0.lM, 0.60, 1.20);
      var reticleMm = clamp(s.reticleMm !== undefined ? s.reticleMm : d0.reticleMm, 0.0, 15.0);
      var fringeSpanN = Math.round(clamp(s.fringeSpanN !== undefined ? s.fringeSpanN : d0.fringeSpanN, 1, 8));
      var a1Mm = s.a1Mm !== null && s.a1Mm !== undefined ? clamp(s.a1Mm, 0.0, 15.0) : null;
      var a2Mm = s.a2Mm !== null && s.a2Mm !== undefined ? clamp(s.a2Mm, 0.0, 15.0) : null;

      var trueDeltaXMm = (lM * trueLambdaNm) / (dMm * 1000);
      // Alignment check: distance from nearest bright fringe center
      var relOrder = (reticleMm - MEASURE_CENTER_MM) / trueDeltaXMm;
      var nearestOrder = Math.round(relOrder);
      var alignOffsetMm = (relOrder - nearestOrder) * trueDeltaXMm;
      var isAlignedBright = Math.abs(relOrder - nearestOrder) <= 0.06;

      // Computed student measurement if both a1 and a2 are recorded
      var measuredDeltaXMm = null;
      var measuredLambdaNm = null;
      var relErrorPct = null;
      if (a1Mm !== null && a2Mm !== null && Math.abs(a2Mm - a1Mm) > 0.05) {
        measuredDeltaXMm = Math.abs(a2Mm - a1Mm) / fringeSpanN;
        // λ = (d / l) * Δx  (with d [mm], Δx [mm], l [m] -> λ [nm] = d * Δx * 1000 / l)
        measuredLambdaNm = (dMm * measuredDeltaXMm * 1000) / lM;
        var rawErr = ((measuredLambdaNm - trueLambdaNm) / trueLambdaNm) * 100;
        relErrorPct = Math.abs(rawErr) < 0.005 ? 0 : rawErr;
      }

      // Micrometer decomposition (sleeve main half-mm ticks + thimble 0..50)
      var sleeveHalfSteps = Math.floor(reticleMm * 2 + 1e-9);
      var sleeveMm = sleeveHalfSteps * 0.5;
      var thimbleDiv = (reticleMm - sleeveMm) / 0.01; // 0 .. 50

      return {
        blindMode: blindMode,
        trueLambdaNm: trueLambdaNm,
        dMm: dMm,
        lM: lM,
        reticleMm: reticleMm,
        fringeSpanN: fringeSpanN,
        a1Mm: a1Mm,
        a2Mm: a2Mm,
        revealed: Boolean(s.revealed),
        tiltedReticle: Boolean(s.tiltedReticle),
        trueDeltaXMm: trueDeltaXMm,
        centerMm: MEASURE_CENTER_MM,
        relOrder: relOrder,
        nearestOrder: nearestOrder,
        alignOffsetMm: alignOffsetMm,
        isAlignedBright: isAlignedBright,
        measuredDeltaXMm: measuredDeltaXMm,
        measuredLambdaNm: measuredLambdaNm,
        relErrorPct: relErrorPct,
        sleeveMm: sleeveMm,
        thimbleDiv: thimbleDiv,
        colorRgb: wavelengthToRgb(trueLambdaNm),
        inkCss: wavelengthToInkCss(trueLambdaNm),
        colorName: wavelengthName(trueLambdaNm)
      };
    }

    function pickRandomBlindLambda(currentNm) {
      var candidates = BLIND_POOL.filter(function (v) { return Math.abs(v - currentNm) > 15; });
      var list = candidates.length ? candidates : BLIND_POOL;
      return list[Math.floor(Math.random() * list.length)];
    }

    /* ==================== Module 4: Finite-Slit Envelope, Single-Slit Comparison & Missing Orders ==================== */

    function sanitizeEnvelopeParams(raw) {
      var s = raw && typeof raw === 'object' ? raw : {};
      var d0 = DEFAULTS.envelope;
      var mode = s.mode === 'single' ? 'single' : s.mode === 'compare' ? 'compare' : 'double';
      var dMm = clamp(s.dMm !== undefined ? s.dMm : d0.dMm, 0.20, 0.80);
      var maxA = Math.min(0.24, Math.floor((dMm / 1.5) * 100) / 100);
      var aMm = clamp(s.aMm !== undefined ? s.aMm : d0.aMm, 0.04, Math.max(0.04, maxA));
      var lambdaNm = clamp(s.lambdaNm !== undefined ? s.lambdaNm : d0.lambdaNm, 380, 760);
      var lM = clamp(s.lM !== undefined ? s.lM : d0.lM, 0.50, 1.50);

      var deltaXMm = (lM * lambdaNm) / (dMm * 1000);
      // Single-slit central maximum full width = 2 * l * λ / a
      var centralDiffWidthMm = (2 * lM * lambdaNm) / (aMm * 1000);
      var ratioDA = dMm / aMm;

      // Detect integer or near-integer d/a missing interference orders (k = m * d/a)
      var missingOrders = [];
      var nearestRatio = Math.round(ratioDA);
      var isExactMissing = nearestRatio >= 2 && Math.abs(ratioDA - nearestRatio) <= 0.06;
      if (isExactMissing) {
        for (var m = 1; m <= 3; m += 1) {
          var kOrd = m * nearestRatio;
          var xPos = kOrd * deltaXMm;
          if (xPos <= SCREEN_HALF_MM - 0.2) {
            missingOrders.push({ k: kOrd, xMm: xPos });
            missingOrders.push({ k: -kOrd, xMm: -xPos });
          }
        }
      }

      // Count bright interference maxima strictly inside the central diffraction peak (-lλ/a < x < +lλ/a)
      var halfCentral = centralDiffWidthMm / 2;
      var maxKInside = Math.floor(halfCentral / deltaXMm - 1e-6);
      var centralFringeCount = 2 * maxKInside + 1;

      return {
        mode: mode,
        dMm: dMm,
        aMm: aMm,
        lambdaNm: lambdaNm,
        lM: lM,
        deltaXMm: deltaXMm,
        centralDiffWidthMm: centralDiffWidthMm,
        ratioDA: ratioDA,
        isExactMissing: isExactMissing,
        missingRatioInt: isExactMissing ? nearestRatio : null,
        missingOrders: missingOrders,
        centralFringeCount: centralFringeCount,
        colorRgb: wavelengthToRgb(lambdaNm),
        inkCss: wavelengthToInkCss(lambdaNm),
        colorName: wavelengthName(lambdaNm),
        showEnvelope: s.showEnvelope !== undefined ? Boolean(s.showEnvelope) : d0.showEnvelope,
        showMissingOrders: s.showMissingOrders !== undefined ? Boolean(s.showMissingOrders) : d0.showMissingOrders
      };
    }

    /**
     * Evaluate Fraunhofer intensity components at screen coordinate xMm:
     *   envelope = sinc^2(π a x / (λ l))
     *   interference = cos^2(π d x / (λ l))
     *   doubleI = envelope * interference
     *   singleI = 0.25 * envelope  (blocking one slit cuts amplitude in half -> intensity 1/4!)
     */
    function evaluateEnvelopeIntensity(params, xMm) {
      // alpha = π d x / (λ l) = π * x / Δx
      var alpha = (Math.PI * xMm) / params.deltaXMm;
      // beta = π a x / (λ l) = alpha * (a / d)
      var beta = alpha * (params.aMm / params.dMm);
      var cosA = Math.cos(alpha);
      var sB = sinc(beta);
      var env = sB * sB;
      var interf = cosA * cosA;
      return {
        interference: interf,
        envelope: env,
        doubleI: env * interf,
        singleI: 0.25 * env,
        singleNormI: env
      };
    }

    return Object.freeze({
      SCREEN_HALF_MM: SCREEN_HALF_MM,
      PRESET_WAVELENGTHS: PRESET_WAVELENGTHS,
      DEFAULTS: DEFAULTS,
      toFinite: toFinite,
      clamp: clamp,
      sinc: sinc,
      wavelengthToRgb: wavelengthToRgb,
      wavelengthToInkCss: wavelengthToInkCss,
      wavelengthName: wavelengthName,
      sanitizeBenchParams: sanitizeBenchParams,
      evaluateBenchProbe: evaluateBenchProbe,
      evaluateBenchIntensity: evaluateBenchIntensity,
      sanitizeSpectrumParams: sanitizeSpectrumParams,
      evaluateWhiteLightRgb: evaluateWhiteLightRgb,
      sanitizeMeasureParams: sanitizeMeasureParams,
      pickRandomBlindLambda: pickRandomBlindLambda,
      sanitizeEnvelopeParams: sanitizeEnvelopeParams,
      evaluateEnvelopeIntensity: evaluateEnvelopeIntensity
    });
  }
);
