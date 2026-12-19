/**
 * Pure Optical Physics Engine for Wave Optics Interactive Lab (High School Edition).
 * Covers:
 *   1. Thin-film interference (soap film with gravity drainage & AR lens coating with half-wave loss)
 *   2. Air-wedge interference flatness inspection (concave/convex defects & equal-thickness contours)
 *   3. Optical diffraction & grating (white-light single slit, Airy disk, exact Fresnel Poisson spot, N-slit grating)
 *   4. Optical polarization (Malus's law, Brewster glare & sunglasses, 3D polarized cinema)
 * Zero DOM dependencies; UMD dual-export for classic <script defer> and Node.js testing.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.EduWoLab = root.EduWoLab || {};
    root.EduWoLab.Physics = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function () {
    'use strict';

    var SPEC_SAMPLES = 31;
    var SPEC_MIN_NM = 380;
    var SPEC_MAX_NM = 760;
    var WEDGE_LENGTH_MM = 30.0;
    var SLIT_SCREEN_HALF_MM = 16.0;
    var AIRY_SCREEN_HALF_MM = 8.0;
    var GRATING_MAX_SIN_THETA = 0.38;

    var DEFAULTS = Object.freeze({
      film: Object.freeze({
        mode: 'soap',            // 'soap' | 'ar'
        lightMode: 'mono',       // 'mono' | 'white'
        lambdaNm: 550,           // green-yellow reference (nm)
        nFilm: 1.33,             // soap film refractive index
        nArFilm: 1.38,           // MgF2 anti-reflection coating refractive index
        nGlass: 1.52,            // optical crown glass refractive index
        profile: 'gravity',      // 'wedge' | 'gravity'
        dTopNm: 0,               // top thickness (nm)
        dBotNm: 1400,            // bottom thickness (nm)
        arThicknessNm: 100,      // AR coating thickness (nm)
        probeU: 0.36,            // normalized vertical height probe on soap film [0=top, 1=bottom]
        draining: false,         // animate liquid draining downward
        showPhaseDiagram: true
      }),
      wedge: Object.freeze({
        lambdaNm: 589,           // sodium D line (nm)
        spacerUm: 3.0,           // spacer thickness H (μm)
        defectType: 'concave',   // 'flat' | 'concave' | 'convex' | 'both'
        defectHalfLam: 1.2,      // defect depth/height in units of λ0/2
        defectX: 0.48,           // normalized defect center x in [0.25, 0.78]
        showContour: true,
        contourOrder: 4,         // equal-thickness line order k (dark line d = k * λ0/2)
        showSurfaceLabels: true
      }),
      diffraction: Object.freeze({
        mode: 'singleSlit',      // 'singleSlit' | 'circularAperture' | 'poissonSpot' | 'grating'
        lightMode: 'white',      // 'mono' | 'white'
        lambdaNm: 532,
        aMm: 0.14,               // single slit width a (mm)
        lM: 1.00,                // slit/aperture to screen distance (m)
        apertureDMm: 0.30,       // circular aperture diameter D (mm)
        diskDMm: 1.20,           // opaque disk diameter D (mm) for Poisson spot (NF ≈ 2.27 crisp spot!)
        diskLM: 0.25,            // disk-to-screen distance (m)
        slitCountN: 8,           // grating slit count N
        gratingDUm: 4.0,         // grating constant d (μm)
        boostSideLobes: true,    // gentle perceptual gamma boost on darkroom diffraction screen
        showShadowBoundary: true
      }),
      polarization: Object.freeze({
        mode: 'analyzer',        // 'analyzer' | 'glare' | 'cinema3d'
        p1Deg: 90,               // Polarizer P1 transmission axis [0..180] deg
        p2Deg: 90,               // Analyzer P2 transmission axis [0..360] deg
        showMechanicalAnalogy: true,
        medium: 'water',         // 'water' | 'glass'
        incidenceDeg: 53,        // reflection angle of incidence [20..80] deg
        lensAxisDeg: 90,         // sunglasses transmission axis [0=horizontal, 90=vertical]
        viewerMode: 'glasses',   // 'glasses' | 'naked' | 'oneEye'
        tiltDeg: 0               // head tilt angle [-90..90] deg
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

    function sinc(u) {
      if (Math.abs(u) < 1e-7) return 1 - (u * u) / 6;
      return Math.sin(u) / u;
    }

    /* ==================== Spectral Color Utilities ==================== */

    function wavelengthToRgb(lambdaNm) {
      var wl = clamp(lambdaNm, SPEC_MIN_NM, SPEC_MAX_NM);
      var r = 0;
      var g = 0;
      var b = 0;

      if (wl >= 380 && wl < 440) {
        r = -(wl - 440) / 60;
        g = 0;
        b = 1;
      } else if (wl >= 440 && wl < 490) {
        r = 0;
        g = (wl - 440) / 50;
        b = 1;
      } else if (wl >= 490 && wl < 510) {
        r = 0;
        g = 1;
        b = -(wl - 510) / 20;
      } else if (wl >= 510 && wl < 580) {
        r = (wl - 510) / 70;
        g = 1;
        b = 0;
      } else if (wl >= 580 && wl < 645) {
        r = 1;
        g = -(wl - 645) / 65;
        b = 0;
      } else if (wl >= 645 && wl <= 760) {
        r = 1;
        g = 0;
        b = 0;
      }

      var factor = 1.0;
      if (wl >= 380 && wl < 420) {
        factor = 0.35 + 0.65 * ((wl - 380) / 40);
      } else if (wl > 685 && wl <= 760) {
        factor = 0.35 + 0.65 * ((760 - wl) / 75);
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

    function wavelengthToInkCss(lambdaNm) {
      var c = wavelengthToRgb(lambdaNm);
      var lum = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
      var scale = lum > 155 ? 140 / lum : lum < 85 ? 1.0 : 0.86;
      var rr = Math.min(220, Math.round(c.r * scale));
      var gg = Math.min(185, Math.round(c.g * scale));
      var bb = Math.min(225, Math.round(c.b * scale));
      return 'rgb(' + rr + ', ' + gg + ', ' + bb + ')';
    }

    function wavelengthName(lambdaNm) {
      var wl = clamp(lambdaNm, SPEC_MIN_NM, SPEC_MAX_NM);
      if (wl < 445) return '紫光';
      if (wl < 492) return '蓝光';
      if (wl < 515) return '青光';
      if (wl < 568) return '绿光';
      if (wl < 596) return '黄光';
      if (wl < 626) return '橙光';
      return '红光';
    }

    // Precompute 31 visible spectrum samples & white normalization sums
    var SPEC_TABLE = [];
    var WHITE_NORM = { r: 0, g: 0, b: 0 };
    (function initSpectrumTable() {
      var step = (SPEC_MAX_NM - SPEC_MIN_NM) / (SPEC_SAMPLES - 1);
      for (var i = 0; i < SPEC_SAMPLES; i += 1) {
        var wl = SPEC_MIN_NM + i * step;
        var c = wavelengthToRgb(wl);
        SPEC_TABLE.push({ wl: wl, lr: c.lr, lg: c.lg, lb: c.lb });
        WHITE_NORM.r += c.lr;
        WHITE_NORM.g += c.lg;
        WHITE_NORM.b += c.lb;
      }
    })();

    /**
     * Integrate spectral reflectance/transmittance intensity over 31 wavelengths (380..760 nm),
     * normalized so uniform intensity 1.0 maps exactly to sRGB (255, 255, 255).
     */
    function integrateSpectrumRgb(evalIntensityFn, gamma) {
      var gam = gamma !== undefined ? gamma : 0.78;
      var sr = 0;
      var sg = 0;
      var sb = 0;
      for (var i = 0; i < SPEC_TABLE.length; i += 1) {
        var s = SPEC_TABLE[i];
        var inten = clamp(evalIntensityFn(s.wl), 0, 1);
        sr += s.lr * inten;
        sg += s.lg * inten;
        sb += s.lb * inten;
      }
      var nr = clamp(sr / WHITE_NORM.r, 0, 1);
      var ng = clamp(sg / WHITE_NORM.g, 0, 1);
      var nb = clamp(sb / WHITE_NORM.b, 0, 1);
      var rr = nr > 0 ? Math.round(255 * Math.pow(nr, gam)) : 0;
      var gg = ng > 0 ? Math.round(255 * Math.pow(ng, gam)) : 0;
      var bb = nb > 0 ? Math.round(255 * Math.pow(nb, gam)) : 0;
      return {
        r: rr,
        g: gg,
        b: bb,
        lr: nr,
        lg: ng,
        lb: nb,
        css: 'rgb(' + rr + ', ' + gg + ', ' + bb + ')'
      };
    }

    function monoScaledRgb(lambdaNm, relIntensity, gamma) {
      var c = wavelengthToRgb(lambdaNm);
      var gam = gamma !== undefined ? gamma : 0.72;
      var k = Math.pow(clamp(relIntensity, 0, 1), gam);
      var rr = Math.round(c.r * k);
      var gg = Math.round(c.g * k);
      var bb = Math.round(c.b * k);
      return { r: rr, g: gg, b: bb, css: 'rgb(' + rr + ', ' + gg + ', ' + bb + ')' };
    }

    /* ==================== Bessel Functions J0(x), J1(x) ==================== */

    /**
     * Pure-JS Bessel function J0(x) using power series for |x| <= 8 and Hankel asymptotic expansion for |x| > 8.
     */
    function besselJ0(x) {
      var ax = Math.abs(x);
      if (ax < 1e-12) return 1.0;
      if (ax <= 8.0) {
        var half = ax * 0.5;
        var half2 = -half * half;
        var term = 1.0;
        var sum = 1.0;
        for (var k = 1; k <= 34; k += 1) {
          term *= half2 / (k * k);
          sum += term;
          if (Math.abs(term) < 1e-13 * Math.max(1, Math.abs(sum))) break;
        }
        return sum;
      }
      // Hankel asymptotic expansion for z > 8
      var z = ax;
      var inv8z = 1.0 / (8.0 * z);
      var inv2 = inv8z * inv8z;
      var p = 1.0 - 4.5 * inv2 + 459.375 * inv2 * inv2;
      var q = -inv8z + 37.5 * inv2 * inv8z;
      // More exact coefficients: P0 = 1 - 9/(2!(8z)^2) + 9*25*49/(4!(8z)^4) - ...
      // Q0 = -1/(8z) + 1*9*25/(3!(8z)^3) - ...
      var p1 = 9.0 / 2.0;
      var p2 = (9.0 * 25.0 * 49.0) / 24.0;
      var p3 = (9.0 * 25.0 * 49.0 * 81.0 * 121.0) / 720.0;
      var q1 = 1.0;
      var q2 = (1.0 * 9.0 * 25.0) / 6.0;
      var q3 = (1.0 * 9.0 * 25.0 * 49.0 * 81.0) / 120.0;
      p = 1.0 - p1 * inv2 + p2 * inv2 * inv2 - p3 * inv2 * inv2 * inv2;
      q = inv8z * (-q1 + q2 * inv2 - q3 * inv2 * inv2);
      var chi = z - 0.25 * Math.PI;
      return Math.sqrt(2.0 / (Math.PI * z)) * (p * Math.cos(chi) - q * Math.sin(chi));
    }

    /**
     * Pure-JS Bessel function J1(x) using power series for |x| <= 8 and Hankel asymptotic expansion for |x| > 8.
     */
    function besselJ1(x) {
      var sign = x < 0 ? -1 : 1;
      var ax = Math.abs(x);
      if (ax < 1e-12) return 0.0;
      if (ax <= 8.0) {
        var half = ax * 0.5;
        var half2 = -half * half;
        var term = half;
        var sum = half;
        for (var k = 1; k <= 34; k += 1) {
          term *= half2 / (k * (k + 1));
          sum += term;
          if (Math.abs(term) < 1e-13 * Math.max(1e-8, Math.abs(sum))) break;
        }
        return sign * sum;
      }
      // Hankel asymptotic expansion for J1(z), mu = 4*1^2 = 4:
      // P1 = 1 + (mu-1)(mu-9)/(2!(8z)^2) - (mu-1)(mu-9)(mu-25)(mu-49)/(4!(8z)^4) + ...
      // Wait: standard sign: P1 = 1 - (mu-1)(mu-9)/(2!(8z)^2) + (mu-1)(mu-9)(mu-25)(mu-49)/(4!(8z)^4)
      // Q1 = (mu-1)/(8z) - (mu-1)(mu-9)(mu-25)/(3!(8z)^3) + ...
      var z = ax;
      var inv8z = 1.0 / (8.0 * z);
      var inv2 = inv8z * inv8z;
      var p1 = (3.0 * -5.0) / 2.0;                                 // -15/2 => -p1 = +15/2
      var p2 = (3.0 * -5.0 * -21.0 * -45.0) / 24.0;                // -14175/24
      var p3 = (3.0 * -5.0 * -21.0 * -45.0 * -77.0 * -117.0) / 720.0;
      var q1 = 3.0;
      var q2 = (3.0 * -5.0 * -21.0) / 6.0;                         // 315/6 = 52.5
      var q3 = (3.0 * -5.0 * -21.0 * -45.0 * -77.0) / 120.0;
      var p = 1.0 - p1 * inv2 + p2 * inv2 * inv2 - p3 * inv2 * inv2 * inv2;
      var q = inv8z * (q1 - q2 * inv2 + q3 * inv2 * inv2);
      var chi = z - 0.75 * Math.PI;
      return sign * Math.sqrt(2.0 / (Math.PI * z)) * (p * Math.cos(chi) - q * Math.sin(chi));
    }

    /* ==================== Module 1: Thin-Film Interference ==================== */

    function sanitizeFilmParams(raw) {
      var s = raw && typeof raw === 'object' ? raw : {};
      var d0 = DEFAULTS.film;
      var mode = s.mode === 'ar' ? 'ar' : 'soap';
      var lightMode = s.lightMode === 'mono' ? 'mono' : 'white';
      var profile = s.profile === 'wedge' ? 'wedge' : 'gravity';
      var dTopNm = clamp(s.dTopNm !== undefined ? s.dTopNm : d0.dTopNm, 0, 400);
      var dBotNm = clamp(s.dBotNm !== undefined ? s.dBotNm : d0.dBotNm, Math.max(dTopNm + 300, 600), 2200);
      return {
        mode: mode,
        lightMode: lightMode,
        lambdaNm: clamp(s.lambdaNm !== undefined ? s.lambdaNm : d0.lambdaNm, SPEC_MIN_NM, SPEC_MAX_NM),
        nFilm: clamp(s.nFilm !== undefined ? s.nFilm : d0.nFilm, 1.25, 1.45),
        nArFilm: clamp(s.nArFilm !== undefined ? s.nArFilm : d0.nArFilm, 1.20, 1.48),
        nGlass: clamp(s.nGlass !== undefined ? s.nGlass : d0.nGlass, 1.45, 1.75),
        profile: profile,
        dTopNm: dTopNm,
        dBotNm: dBotNm,
        arThicknessNm: clamp(s.arThicknessNm !== undefined ? s.arThicknessNm : d0.arThicknessNm, 0, 320),
        probeU: clamp(s.probeU !== undefined ? s.probeU : d0.probeU, 0, 1),
        draining: Boolean(s.draining),
        showPhaseDiagram: s.showPhaseDiagram !== undefined ? Boolean(s.showPhaseDiagram) : d0.showPhaseDiagram
      };
    }

    /**
     * Thickness d(u) in nm along normalized vertical height u in [0=top, 1=bottom].
     * Gravity drainage thins the film at every fixed height (subtracts drainOffsetNm, clamped >= 0),
     * shifting constant-thickness fringes downward (larger u).
     */
    function soapFilmThicknessNm(u, rawParams, drainOffsetNm) {
      var p = sanitizeFilmParams(rawParams);
      var uu = clamp(u, 0, 1);
      var shaped = p.profile === 'gravity' ? Math.pow(uu, 1.45) : uu;
      var base = p.dTopNm + (p.dBotNm - p.dTopNm) * shaped;
      var drain = drainOffsetNm !== undefined ? Math.max(0, toFinite(drainOffsetNm) || 0) : 0;
      return Math.max(0, base - drain);
    }

    /**
     * Evaluate soap-film interference (air / soap / air).
     * Front reflection (air -> soap): half-wave loss (+lambda/2).
     * Back reflection (soap -> air): no half-wave loss.
     * Effective OPD = 2*n*d + lambda0/2  =>  I_ref = sin^2(2*pi*n*d / lambda0).
     */
    function evalSoapFilm(u, rawParams, drainOffsetNm) {
      var p = sanitizeFilmParams(rawParams);
      var dNm = soapFilmThicknessNm(u, p, drainOffsetNm);
      var opdGeomNm = 2 * p.nFilm * dNm;
      var opdEffNm = opdGeomNm + p.lambdaNm * 0.5;
      var orderM = opdGeomNm / p.lambdaNm;
      var s = Math.sin(Math.PI * orderM);
      var relIntensity = s * s;

      var fringeType = relIntensity >= 0.85 ? 'bright' : relIntensity <= 0.15 ? 'dark' : 'mid';
      var rgb;
      if (p.lightMode === 'white') {
        rgb = integrateSpectrumRgb(function (wl) {
          var v = Math.sin((2 * Math.PI * p.nFilm * dNm) / wl);
          return v * v;
        }, 0.78);
      } else {
        rgb = monoScaledRgb(p.lambdaNm, relIntensity, 0.72);
      }

      return {
        u: clamp(u, 0, 1),
        dNm: dNm,
        opdGeomNm: opdGeomNm,
        opdEffNm: opdEffNm,
        orderM: orderM,
        relIntensity: relIntensity,
        fringeType: fringeType,
        rgb: rgb,
        params: p
      };
    }

    /**
     * Evaluate single-layer anti-reflection coating (air n0=1 / film nf / glass ng).
     * Both interfaces have half-wave loss (n0 < nf < ng), so half-wave losses cancel:
     *   OPD_eff = 2 * nf * d.
     *   Two-beam phase factor: I_ref = cos^2(2 * pi * nf * d / lambda).
     *   Minimum AR thickness: d_min = lambda0 / (4 * nf).
     */
    function evalArCoating(rawParams, targetWlNm) {
      var p = sanitizeFilmParams(rawParams);
      var wl = targetWlNm !== undefined ? clamp(targetWlNm, SPEC_MIN_NM, SPEC_MAX_NM) : p.lambdaNm;
      var n0 = 1.0;
      var nf = p.nArFilm;
      var ng = p.nGlass;
      var dNm = p.arThicknessNm;

      var dMinNm = p.lambdaNm / (4 * nf);
      var delta = (2 * Math.PI * nf * dNm) / wl;
      var c = Math.cos(delta);
      var phaseRef = c * c; // vanishes exactly at d = wl / (4 * nf)

      var r1 = (n0 - nf) / (n0 + nf);
      var r2 = (nf - ng) / (nf + ng);
      var cos2d = Math.cos(2 * delta);
      var num = r1 * r1 + r2 * r2 + 2 * r1 * r2 * cos2d;
      var den = 1 + r1 * r1 * r2 * r2 + 2 * r1 * r2 * cos2d;
      var fresnelR = clamp(num / Math.max(1e-12, den), 0, 1);

      var uncoatedR = ((n0 - ng) / (n0 + ng)) * ((n0 - ng) / (n0 + ng));
      var lensTintRgb = integrateSpectrumRgb(function (sampleWl) {
        var cc = Math.cos((2 * Math.PI * nf * dNm) / sampleWl);
        return cc * cc;
      }, 0.78);

      return {
        wlNm: wl,
        dNm: dNm,
        dMinNm: dMinNm,
        opdEffNm: 2 * nf * dNm,
        orderHalfLam: (2 * nf * dNm) / (p.lambdaNm * 0.5),
        phaseRef: phaseRef,
        fresnelR: fresnelR,
        uncoatedR: uncoatedR,
        reductionPct: clamp((1 - fresnelR / Math.max(1e-9, uncoatedR)) * 100, -300, 100),
        lensTintRgb: lensTintRgb,
        params: p
      };
    }

    /* ==================== Module 2: Air-Wedge Flatness Inspection ==================== */

    function sanitizeWedgeParams(raw) {
      var s = raw && typeof raw === 'object' ? raw : {};
      var d0 = DEFAULTS.wedge;
      var defectType =
        s.defectType === 'flat' || s.defectType === 'convex' || s.defectType === 'both'
          ? s.defectType
          : 'concave';
      return {
        lambdaNm: clamp(s.lambdaNm !== undefined ? s.lambdaNm : d0.lambdaNm, SPEC_MIN_NM, SPEC_MAX_NM),
        spacerUm: clamp(s.spacerUm !== undefined ? s.spacerUm : d0.spacerUm, 1.5, 6.0),
        defectType: defectType,
        defectHalfLam: clamp(s.defectHalfLam !== undefined ? s.defectHalfLam : d0.defectHalfLam, 0, 2.0),
        defectX: clamp(s.defectX !== undefined ? s.defectX : d0.defectX, 0.25, 0.78),
        showContour: s.showContour !== undefined ? Boolean(s.showContour) : d0.showContour,
        contourOrder: Math.round(clamp(s.contourOrder !== undefined ? s.contourOrder : d0.contourOrder, 1, 14)),
        showSurfaceLabels: s.showSurfaceLabels !== undefined ? Boolean(s.showSurfaceLabels) : d0.showSurfaceLabels
      };
    }

    function gaussian2D(x, y, cx, cy, sx, sy) {
      var dx = (x - cx) / sx;
      var dy = (y - cy) / sy;
      return Math.exp(-0.5 * (dx * dx + dy * dy));
    }

    /**
     * Local air-wedge gap thickness d(xNorm, yNorm) in nm.
     * xNorm in [0=apex/left, 1=spacer/right], yNorm in [-1=top, +1=bottom].
     * Concave defect (workpiece dips down) -> air gap INCREASES -> fringes bend LEFT toward apex.
     * Convex defect (workpiece rises up) -> air gap DECREASES -> fringes bend RIGHT toward thick spacer.
     */
    function wedgeGapNm(xNorm, yNorm, rawParams) {
      var p = sanitizeWedgeParams(rawParams);
      var x = clamp(xNorm, 0, 1);
      var y = clamp(yNorm, -1, 1);
      var hSpacerNm = p.spacerUm * 1000;
      var d0 = x * hSpacerNm;
      var hDefNm = p.defectHalfLam * (p.lambdaNm * 0.5);
      var delta = 0;

      if (p.defectType === 'concave') {
        delta = hDefNm * gaussian2D(x, y, p.defectX, 0.0, 0.075, 0.22);
      } else if (p.defectType === 'convex') {
        delta = -hDefNm * gaussian2D(x, y, p.defectX, 0.0, 0.075, 0.22);
      } else if (p.defectType === 'both') {
        delta =
          hDefNm * gaussian2D(x, y, p.defectX, -0.44, 0.075, 0.17) -
          hDefNm * gaussian2D(x, y, p.defectX, 0.44, 0.075, 0.17);
      }

      return Math.max(0, d0 + delta);
    }

    /**
     * Reflected air-wedge intensity:
     * Glass->air (top plate bottom): no half-wave loss.
     * Air->glass (workpiece top): half-wave loss (+lambda/2).
     * I_ref = sin^2(2 * pi * d / lambda0) => apex d=0 is dark.
     */
    function evalWedgePoint(xNorm, yNorm, rawParams) {
      var p = sanitizeWedgeParams(rawParams);
      var dNm = wedgeGapNm(xNorm, yNorm, p);
      var s = Math.sin((2 * Math.PI * dNm) / p.lambdaNm);
      var relIntensity = s * s;
      return {
        dNm: dNm,
        relIntensity: relIntensity,
        fringeType: relIntensity >= 0.85 ? 'bright' : relIntensity <= 0.15 ? 'dark' : 'mid',
        orderM: (2 * dNm) / p.lambdaNm
      };
    }

    function wedgeFringeSpacingMm(rawParams) {
      var p = sanitizeWedgeParams(rawParams);
      return (WEDGE_LENGTH_MM * p.lambdaNm) / (2 * p.spacerUm * 1000);
    }

    /**
     * Trace equal-thickness contour line d(x, y) = targetDNm across y in [-1, 1].
     * Picks the root closest to nominal flat-wedge x0 = targetDNm / (spacerUm * 1000).
     */
    function traceEqualThicknessContour(targetDNm, rawParams, samples) {
      var p = sanitizeWedgeParams(rawParams);
      var count = Math.max(20, samples || 90);
      var xNom = clamp(targetDNm / (p.spacerUm * 1000), 0.01, 0.99);
      var gridN = 80;
      var pts = [];

      for (var i = 0; i <= count; i += 1) {
        var y = -1 + (2 * i) / count;
        var bestX = null;
        var bestDist = Infinity;

        var prevX = 0;
        var prevF = wedgeGapNm(prevX, y, p) - targetDNm;
        for (var j = 1; j <= gridN; j += 1) {
          var curX = j / gridN;
          var curF = wedgeGapNm(curX, y, p) - targetDNm;
          if (Math.abs(curF) < 1e-6) {
            var dExact = Math.abs(curX - xNom);
            if (dExact < bestDist) {
              bestDist = dExact;
              bestX = curX;
            }
          } else if ((prevF < 0 && curF > 0) || (prevF > 0 && curF < 0)) {
            var lo = prevX;
            var hi = curX;
            var fLo = prevF;
            for (var it = 0; it < 14; it += 1) {
              var mid = 0.5 * (lo + hi);
              var fMid = wedgeGapNm(mid, y, p) - targetDNm;
              if ((fLo <= 0 && fMid <= 0) || (fLo >= 0 && fMid >= 0)) {
                lo = mid;
                fLo = fMid;
              } else {
                hi = mid;
              }
            }
            var rootX = 0.5 * (lo + hi);
            var dist = Math.abs(rootX - xNom);
            if (dist < bestDist) {
              bestDist = dist;
              bestX = rootX;
            }
          }
          prevX = curX;
          prevF = curF;
        }
        if (bestX !== null) {
          pts.push({ xNorm: bestX, yNorm: y });
        }
      }
      return pts;
    }

    /* ==================== Module 3: Diffraction & Grating ==================== */

    function sanitizeDiffractionParams(raw) {
      var s = raw && typeof raw === 'object' ? raw : {};
      var d0 = DEFAULTS.diffraction;
      var mode =
        s.mode === 'circularAperture' || s.mode === 'poissonSpot' || s.mode === 'grating'
          ? s.mode
          : 'singleSlit';
      var lightMode = s.lightMode === 'mono' ? 'mono' : 'white';
      return {
        mode: mode,
        lightMode: lightMode,
        lambdaNm: clamp(s.lambdaNm !== undefined ? s.lambdaNm : d0.lambdaNm, SPEC_MIN_NM, SPEC_MAX_NM),
        aMm: clamp(s.aMm !== undefined ? s.aMm : d0.aMm, 0.05, 0.50),
        lM: clamp(s.lM !== undefined ? s.lM : d0.lM, 0.50, 1.50),
        apertureDMm: clamp(s.apertureDMm !== undefined ? s.apertureDMm : d0.apertureDMm, 0.10, 0.80),
        diskDMm: clamp(s.diskDMm !== undefined ? s.diskDMm : d0.diskDMm, 0.60, 1.50),
        diskLM: clamp(s.diskLM !== undefined ? s.diskLM : d0.diskLM, 0.20, 0.60),
        slitCountN: Math.round(clamp(s.slitCountN !== undefined ? s.slitCountN : d0.slitCountN, 2, 16)),
        gratingDUm: clamp(s.gratingDUm !== undefined ? s.gratingDUm : d0.gratingDUm, 2.0, 10.0),
        boostSideLobes: s.boostSideLobes !== undefined ? Boolean(s.boostSideLobes) : d0.boostSideLobes,
        showShadowBoundary: s.showShadowBoundary !== undefined ? Boolean(s.showShadowBoundary) : d0.showShadowBoundary
      };
    }

    function evalSingleSlitIntensity(xMm, aMm, lM, lambdaNm) {
      // beta = pi * a * x / (lambda * l); units: a[mm]*x[mm] / (lambda[nm]*l[m]) * 1000
      var beta = (Math.PI * aMm * xMm * 1000) / (lambdaNm * lM);
      var s = sinc(beta);
      return s * s;
    }

    function evalSingleSlit(xMm, rawParams) {
      var p = sanitizeDiffractionParams(rawParams);
      var relIntensity = evalSingleSlitIntensity(xMm, p.aMm, p.lM, p.lambdaNm);
      var centralWidthMm = (2 * p.lM * p.lambdaNm) / (p.aMm * 1000);
      var firstDarkMm = centralWidthMm * 0.5;
      var fluxFactor = p.aMm / 0.14;
      return {
        xMm: xMm,
        relIntensity: relIntensity,
        centralWidthMm: centralWidthMm,
        firstDarkMm: firstDarkMm,
        fluxFactor: fluxFactor,
        params: p
      };
    }

    function evalCircularApertureIntensity(rMm, apertureDMm, lM, lambdaNm) {
      var u = (Math.PI * apertureDMm * Math.abs(rMm) * 1000) / (lambdaNm * lM);
      if (u < 1e-6) return 1.0;
      var amp = (2 * besselJ1(u)) / u;
      return amp * amp;
    }

    function evalCircularAperture(rMm, rawParams) {
      var p = sanitizeDiffractionParams(rawParams);
      var relIntensity = evalCircularApertureIntensity(rMm, p.apertureDMm, p.lM, p.lambdaNm);
      var airyRadiusMm = (1.22 * p.lM * p.lambdaNm) / (p.apertureDMm * 1000);
      return {
        rMm: Math.abs(rMm),
        relIntensity: relIntensity,
        airyRadiusMm: airyRadiusMm,
        airyDiameterMm: airyRadiusMm * 2,
        params: p
      };
    }

    function computeAiryRadialLUT(rawParams, numR) {
      var p = sanitizeDiffractionParams(rawParams);
      var n = Math.max(48, numR || 140);
      var rMax = AIRY_SCREEN_HALF_MM * 1.45;
      var radiiMm = new Array(n);
      var intensity = new Array(n);
      var rgbLut = new Array(n);

      for (var i = 0; i < n; i += 1) {
        var r = (i / (n - 1)) * rMax;
        radiiMm[i] = r;
        var val = evalCircularApertureIntensity(r, p.apertureDMm, p.lM, p.lambdaNm);
        intensity[i] = val;
        if (p.lightMode === 'white') {
          var boost = p.boostSideLobes ? 0.55 : 0.78;
          rgbLut[i] = integrateSpectrumRgb(function (wl) {
            return evalCircularApertureIntensity(r, p.apertureDMm, p.lM, wl);
          }, boost);
        } else {
          var bMono = p.boostSideLobes ? 0.48 : 0.72;
          rgbLut[i] = monoScaledRgb(p.lambdaNm, val, bMono);
        }
      }

      return {
        radiiMm: radiiMm,
        intensity: intensity,
        rgbLut: rgbLut,
        rMaxMm: rMax,
        airyRadiusMm: (1.22 * p.lM * p.lambdaNm) / (p.apertureDMm * 1000),
        params: p
      };
    }

    /**
     * Exact Fresnel diffraction radial LUT for an opaque circular disk (Poisson/Arago spot)
     * using Babinet's principle and midpoint quadrature:
     *   U_disk(r) = 1 - (2π / (i λ l)) * exp(i π r² / (λ l)) * ∫_0^a exp(i π ρ² / (λ l)) * J0(2π r ρ / (λ l)) ρ dρ
     * At r = 0: |U_disk(0)|^2 = |exp(i π N_F)|^2 = 1.0 exactly!
     */
    function computePoissonRadialLUT(rawParams, numR) {
      var p = sanitizeDiffractionParams(rawParams);
      var aMm = p.diskDMm * 0.5;
      var aM = aMm * 1e-3;
      var lM = p.diskLM;
      var lamM = p.lambdaNm * 1e-9;
      var invLamL = 1.0 / (lamM * lM);
      var fresnelN = aM * aM * invLamL;

      var nR = Math.max(60, numR || 160);
      var rMaxMm = 2.4 * aMm;
      var nSteps = Math.max(160, Math.ceil(fresnelN * 56));
      var dRho = aM / nSteps;

      // Precompute rho samples & Fresnel quadratic phase factor exp(i * pi * rho^2 / (lam * l))
      var rhoArr = new Float64Array(nSteps);
      var cosRho = new Float64Array(nSteps);
      var sinRho = new Float64Array(nSteps);
      var twoPiRhoDRho = new Float64Array(nSteps);
      var twoPiInv = 2 * Math.PI * invLamL;
      var piInv = Math.PI * invLamL;

      for (var j = 0; j < nSteps; j += 1) {
        var rho = (j + 0.5) * dRho;
        var phase = piInv * rho * rho;
        rhoArr[j] = rho;
        cosRho[j] = Math.cos(phase);
        sinRho[j] = Math.sin(phase);
        twoPiRhoDRho[j] = twoPiInv * rho * dRho;
      }

      var radiiMm = new Array(nR);
      var intensity = new Array(nR);

      for (var i = 0; i < nR; i += 1) {
        var rMm = (i / (nR - 1)) * rMaxMm;
        var rM = rMm * 1e-3;
        var kr = twoPiInv * rM;
        var sumRe = 0.0;
        var sumIm = 0.0;

        for (var k = 0; k < nSteps; k += 1) {
          var j0 = besselJ0(kr * rhoArr[k]);
          var w = twoPiRhoDRho[k] * j0;
          sumRe += w * cosRho[k];
          sumIm += w * sinRho[k];
        }

        // Multiply by exp(i * pi * r^2 / (lam * l))
        var rPhase = piInv * rM * rM;
        var cr = Math.cos(rPhase);
        var sr = Math.sin(rPhase);
        var aRe = cr * sumRe - sr * sumIm;
        var bIm = sr * sumRe + cr * sumIm;

        // U_ap = -i * (aRe + i * bIm) = bIm - i * aRe
        // U_disk = 1 - U_ap = (1 - bIm) + i * aRe
        var dRe = 1.0 - bIm;
        var dIm = aRe;

        radiiMm[i] = rMm;
        intensity[i] = dRe * dRe + dIm * dIm;
      }

      return {
        radiiMm: radiiMm,
        intensity: intensity,
        rMaxMm: rMaxMm,
        shadowRadiusMm: aMm,
        fresnelN: fresnelN,
        nSteps: nSteps,
        params: p
      };
    }

    /**
     * Normalized N-slit diffraction grating intensity at angular position sinTheta = x / sqrt(x^2 + l^2).
     * Slit width a = d / 4 so orders k = ±4, ±8 are naturally missing.
     */
    function evalGratingIntensityAtSinTheta(sinTheta, slitCountN, gratingDUm, lambdaNm) {
      var dNm = gratingDUm * 1000;
      var aNm = dNm * 0.25;
      var beta = (Math.PI * aNm * sinTheta) / lambdaNm;
      var gamma = (Math.PI * dNm * sinTheta) / lambdaNm;
      var env = sinc(beta);
      var env2 = env * env;

      var sinG = Math.sin(gamma);
      var intf;
      if (Math.abs(sinG) < 1e-7) {
        intf = 1.0;
      } else {
        var ratio = Math.sin(slitCountN * gamma) / (slitCountN * sinG);
        intf = ratio * ratio;
      }
      return env2 * intf;
    }

    function evalGrating(sinTheta, rawParams) {
      var p = sanitizeDiffractionParams(rawParams);
      var st = clamp(sinTheta, -GRATING_MAX_SIN_THETA, GRATING_MAX_SIN_THETA);
      var relIntensity = evalGratingIntensityAtSinTheta(st, p.slitCountN, p.gratingDUm, p.lambdaNm);
      var dNm = p.gratingDUm * 1000;
      var order1SinTheta = p.lambdaNm / dNm;
      var linesPerMm = 1000 / p.gratingDUm;
      return {
        sinTheta: st,
        xMm: st * 1000, // equivalent screen coordinate at l = 1.0 m
        relIntensity: relIntensity,
        peakEnhancement: p.slitCountN * p.slitCountN,
        linesPerMm: linesPerMm,
        order1SinTheta: order1SinTheta,
        order2SinTheta: order1SinTheta * 2,
        params: p
      };
    }

    /* ==================== Module 4: Optical Polarization ==================== */

    function sanitizePolarizationParams(raw) {
      var s = raw && typeof raw === 'object' ? raw : {};
      var d0 = DEFAULTS.polarization;
      var mode = s.mode === 'glare' || s.mode === 'cinema3d' ? s.mode : 'analyzer';
      var medium = s.medium === 'glass' ? 'glass' : 'water';
      var viewerMode = s.viewerMode === 'naked' || s.viewerMode === 'oneEye' ? s.viewerMode : 'glasses';
      return {
        mode: mode,
        p1Deg: clamp(s.p1Deg !== undefined ? s.p1Deg : d0.p1Deg, 0, 180),
        p2Deg: clamp(s.p2Deg !== undefined ? s.p2Deg : d0.p2Deg, 0, 360),
        showMechanicalAnalogy:
          s.showMechanicalAnalogy !== undefined ? Boolean(s.showMechanicalAnalogy) : d0.showMechanicalAnalogy,
        medium: medium,
        incidenceDeg: clamp(s.incidenceDeg !== undefined ? s.incidenceDeg : d0.incidenceDeg, 20, 80),
        lensAxisDeg: clamp(s.lensAxisDeg !== undefined ? s.lensAxisDeg : d0.lensAxisDeg, 0, 90),
        viewerMode: viewerMode,
        tiltDeg: clamp(s.tiltDeg !== undefined ? s.tiltDeg : d0.tiltDeg, -90, 90)
      };
    }

    /**
     * Two-polarizer Malus's law evaluator.
     * Unpolarized natural light passing P1 always yields I1 = 0.5 * I_nat regardless of P1 angle.
     * Passing P2 yields I2 = I1 * cos^2(theta) where theta = P2 - P1.
     */
    function evalAnalyzer(rawParams) {
      var p = sanitizePolarizationParams(rawParams);
      var relDegRaw = p.p2Deg - p.p1Deg;
      var relRad = (relDegRaw * Math.PI) / 180;
      var c = Math.cos(relRad);
      var s = Math.sin(relRad);
      // Canonical display angle in [0, 180]
      var modDeg = ((relDegRaw % 180) + 180) % 180;
      var i1Ratio = 0.5;
      var i2OverI1 = c * c;
      var i2OverINat = i1Ratio * i2OverI1;

      return {
        p1Deg: p.p1Deg,
        p2Deg: p.p2Deg,
        thetaDeg: modDeg,
        acuteThetaDeg: modDeg > 90 ? 180 - modDeg : modDeg,
        ampRatio: Math.abs(c),
        blockedAmpRatio: Math.abs(s),
        i1OverINat: i1Ratio,
        i2OverI1: i2OverI1,
        i2OverINat: i2OverINat,
        isExtinction: i2OverI1 < 0.005,
        isMax: i2OverI1 > 0.995,
        params: p
      };
    }

    /**
     * Exact Fresnel reflection polarization for glare off water (n=1.33) or glass (n=1.50).
     * s-polarization is horizontal (parallel to water surface); p-polarization is vertical (in plane of incidence).
     * lensAxisDeg = 0 (horizontal, passes glare) .. 90 (vertical sunglasses, blocks horizontal glare!).
     */
    function evalGlare(rawParams) {
      var p = sanitizePolarizationParams(rawParams);
      var n = p.medium === 'glass' ? 1.50 : 1.33;
      var brewsterDeg = (Math.atan(n) * 180) / Math.PI;
      var ti = (p.incidenceDeg * Math.PI) / 180;
      var sinT = Math.sin(ti) / n;
      var cosI = Math.cos(ti);
      var cosT = Math.sqrt(Math.max(0, 1 - sinT * sinT));

      var rs = (cosI - n * cosT) / (cosI + n * cosT);
      var rp = (n * cosI - cosT) / (n * cosI + cosT);
      var Rs = rs * rs; // horizontal glare
      var Rp = rp * rp; // vertical glare

      var lensRad = (p.lensAxisDeg * Math.PI) / 180;
      var cl = Math.cos(lensRad);
      var sl = Math.sin(lensRad);

      var glareBefore = 0.5 * (Rs + Rp);
      var glareAfter = 0.5 * (Rs * cl * cl + Rp * sl * sl);
      var polarizationDegree = (Rs - Rp) / Math.max(1e-9, Rs + Rp);
      var underwaterSignal = 0.5;
      var glareSuppressionPct = clamp((1 - glareAfter / Math.max(1e-9, glareBefore)) * 100, 0, 100);
      var clarityScore = clamp((underwaterSignal / (underwaterSignal + glareAfter * 6.0)) * 100, 0, 100);

      return {
        n: n,
        mediumName: p.medium === 'glass' ? '玻璃表面' : '湖面水波',
        incidenceDeg: p.incidenceDeg,
        brewsterDeg: brewsterDeg,
        nearBrewster: Math.abs(p.incidenceDeg - brewsterDeg) <= 2.5,
        lensAxisDeg: p.lensAxisDeg,
        Rs: Rs,
        Rp: Rp,
        glareBefore: glareBefore,
        glareAfter: glareAfter,
        polarizationDegree: polarizationDegree,
        underwaterSignal: underwaterSignal,
        glareSuppressionPct: glareSuppressionPct,
        clarityScore: clarityScore,
        params: p
      };
    }

    /**
     * Polarized 3D cinema evaluator (orthogonal linear polarizers L=0°, R=90°).
     */
    function evalCinema3d(rawParams) {
      var p = sanitizePolarizationParams(rawParams);
      var phi = (p.tiltDeg * Math.PI) / 180;
      var c2 = Math.cos(phi) * Math.cos(phi);
      var s2 = Math.sin(phi) * Math.sin(phi);

      var leftDesired = 0.5;
      var leftLeak = 0.5;
      var rightDesired = 0.5;
      var rightLeak = 0.5;
      var effectLabel = '裸眼重叠（重影）';

      if (p.viewerMode === 'glasses') {
        leftDesired = c2;
        leftLeak = s2;
        rightDesired = c2;
        rightLeak = s2;
        if (s2 < 0.02) effectLabel = '清晰立体（无串扰）';
        else if (s2 < 0.25) effectLabel = '轻微重影（歪头串扰）';
        else if (s2 > 0.85) effectLabel = '左右眼反转（严重错位）';
        else effectLabel = '明显重影（歪头串扰）';
      } else if (p.viewerMode === 'oneEye') {
        leftDesired = c2;
        leftLeak = s2;
        rightDesired = 0;
        rightLeak = 0;
        effectLabel = '单眼清晰但无立体感（2D）';
      }

      var crosstalkPct = p.viewerMode === 'naked' ? 50 : leftLeak * 100;

      return {
        viewerMode: p.viewerMode,
        tiltDeg: p.tiltDeg,
        leftDesired: leftDesired,
        leftLeak: leftLeak,
        rightDesired: rightDesired,
        rightLeak: rightLeak,
        crosstalkPct: crosstalkPct,
        effectLabel: effectLabel,
        params: p
      };
    }

    return Object.freeze({
      SPEC_SAMPLES: SPEC_SAMPLES,
      SPEC_MIN_NM: SPEC_MIN_NM,
      SPEC_MAX_NM: SPEC_MAX_NM,
      WEDGE_LENGTH_MM: WEDGE_LENGTH_MM,
      SLIT_SCREEN_HALF_MM: SLIT_SCREEN_HALF_MM,
      AIRY_SCREEN_HALF_MM: AIRY_SCREEN_HALF_MM,
      GRATING_MAX_SIN_THETA: GRATING_MAX_SIN_THETA,
      DEFAULTS: DEFAULTS,
      clamp: clamp,
      sinc: sinc,
      wavelengthToRgb: wavelengthToRgb,
      wavelengthToInkCss: wavelengthToInkCss,
      wavelengthName: wavelengthName,
      integrateSpectrumRgb: integrateSpectrumRgb,
      monoScaledRgb: monoScaledRgb,
      besselJ0: besselJ0,
      besselJ1: besselJ1,
      sanitizeFilmParams: sanitizeFilmParams,
      soapFilmThicknessNm: soapFilmThicknessNm,
      evalSoapFilm: evalSoapFilm,
      evalArCoating: evalArCoating,
      sanitizeWedgeParams: sanitizeWedgeParams,
      wedgeGapNm: wedgeGapNm,
      evalWedgePoint: evalWedgePoint,
      wedgeFringeSpacingMm: wedgeFringeSpacingMm,
      traceEqualThicknessContour: traceEqualThicknessContour,
      sanitizeDiffractionParams: sanitizeDiffractionParams,
      evalSingleSlitIntensity: evalSingleSlitIntensity,
      evalSingleSlit: evalSingleSlit,
      evalCircularApertureIntensity: evalCircularApertureIntensity,
      evalCircularAperture: evalCircularAperture,
      computeAiryRadialLUT: computeAiryRadialLUT,
      computePoissonRadialLUT: computePoissonRadialLUT,
      evalGratingIntensityAtSinTheta: evalGratingIntensityAtSinTheta,
      evalGrating: evalGrating,
      sanitizePolarizationParams: sanitizePolarizationParams,
      evalAnalyzer: evalAnalyzer,
      evalGlare: evalGlare,
      evalCinema3d: evalCinema3d
    });
  }
);
