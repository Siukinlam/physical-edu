/**
 * Pure analytical physics engine for Simple Harmonic Motion and Mechanical Waves.
 * Zero DOM dependencies; UMD dual-export for browser classic <script defer> and Node.js.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.EduWaveLab = root.EduWaveLab || {};
    root.EduWaveLab.Physics = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function () {
    'use strict';

    function deepFreeze(obj) {
      if (obj === null || typeof obj !== 'object') {
        return obj;
      }
      var keys = Object.keys(obj);
      for (var i = 0; i < keys.length; i += 1) {
        deepFreeze(obj[keys[i]]);
      }
      return Object.freeze(obj);
    }

    var TWO_PI = 2 * Math.PI;
    var HALF_PI = Math.PI / 2;
    var DEG_TO_RAD = Math.PI / 180;
    var RAD_TO_DEG = 180 / Math.PI;

    var CONSTANTS = deepFreeze({
      TWO_PI: TWO_PI,
      HALF_PI: HALF_PI,
      DEG_TO_RAD: DEG_TO_RAD,
      RAD_TO_DEG: RAD_TO_DEG,
      CREST_COS_EPS: 1e-6,
      DUST_EPS: 1e-12,
      TIME_EPS: 1e-12,
      LONGITUDINAL_MAX_KA: 0.45,
      LONGITUDINAL_VISUAL_SCALE_M_PER_CM: 0.06,
      LONGITUDINAL_STRAIN_THRESHOLD: 0.5,
      PHASE_TOL_RAD: 0.03
    });

    var DEFAULTS = deepFreeze({
      shm: {
        oscillatorType: 'spring',
        A: 5.0,
        k: 16.0,
        m: 1.0,
        phi0: 0,
        length: 1.0,
        gravity: 9.8,
        thetaMaxDeg: 5.0
      },
      wave: {
        speed: 2.0,
        period: 2.0,
        amplitude: 4.0,
        direction: 1,
        phi0: 0,
        waveMode: 'steady',
        domainLength: 10.0,
        sourceInitialDir: 1
      },
      waveFormation: {
        speed: 2.0,
        period: 2.0,
        amplitude: 3.0,
        direction: 1,
        phi0: 0,
        waveMode: 'causal',
        domainLength: 10.0,
        sourceInitialDir: 1
      },
      superposition: {
        mode: 'pulses',
        polarity: 1,
        A1: 3.0,
        A2: 3.0,
        speed: 2.0,
        period: 2.0,
        sigma: 0.65,
        x10: 2.0,
        x20: 8.0,
        domainLength: 10.0
      }
    });

    var BOUNDS = deepFreeze({
      shm: {
        A: [1.0, 8.0],
        k: [4.0, 64.0],
        m: [0.25, 4.0],
        length: [0.25, 2.5],
        gravity: [1.6, 20.0],
        thetaMaxDeg: [1.0, 5.0]
      },
      wave: {
        speed: [1.0, 6.0],
        period: [0.5, 4.0],
        amplitude: [1.0, 6.0],
        domainLength: [2.0, 40.0]
      },
      superposition: {
        A1: [1.0, 5.0],
        A2: [1.0, 5.0],
        speed: [1.0, 6.0],
        period: [0.5, 4.0],
        sigma: [0.3, 1.5],
        domainLength: [4.0, 24.0]
      }
    });

    function cleanZero(val) {
      return val === 0 ? 0 : val;
    }

    function isRecord(val) {
      return val !== null && typeof val === 'object' && !Array.isArray(val);
    }

    function toFiniteNumber(val) {
      if (typeof val === 'number') {
        return Number.isFinite(val) ? cleanZero(val) : null;
      }
      if (typeof val === 'string') {
        var trimmed = val.trim();
        if (trimmed === '') {
          return null;
        }
        var parsed = Number(trimmed);
        return Number.isFinite(parsed) ? cleanZero(parsed) : null;
      }
      return null;
    }

    function clampParam(val, min, max, fallback) {
      var n = toFiniteNumber(val);
      if (n === null) {
        return cleanZero(fallback);
      }
      if (n < min) {
        return cleanZero(min);
      }
      if (n > max) {
        return cleanZero(max);
      }
      return cleanZero(n);
    }

    function sanitizeSign(val, fallback) {
      var fb = fallback < 0 ? -1 : 1;
      if (typeof val === 'string') {
        var s = val.trim().toLowerCase();
        if (s === 'left' || s === 'down' || s === 'opposite' || s === '-') {
          return -1;
        }
        if (s === 'right' || s === 'up' || s === 'same' || s === '+') {
          return 1;
        }
      }
      var n = toFiniteNumber(val);
      if (n === null || n === 0) {
        return fb;
      }
      return n < 0 ? -1 : 1;
    }

    function normalizeAngle(rad) {
      var n = toFiniteNumber(rad);
      if (n === null) {
        return 0;
      }
      var a = n % TWO_PI;
      if (a < 0) {
        a += TWO_PI;
      }
      if (a >= TWO_PI || a === 0) {
        return 0;
      }
      return a;
    }

    function wrapTimeToPeriod(t, period) {
      var tNum = toFiniteNumber(t);
      var pNum = toFiniteNumber(period);
      if (tNum === null || pNum === null || pNum <= 0) {
        return 0;
      }
      var m = tNum % pNum;
      if (m < 0) {
        m += pNum;
      }
      if (m >= pNum || m === 0) {
        return 0;
      }
      return m;
    }

    function pickField(src, canonicalKey, aliases) {
      if (src[canonicalKey] !== undefined) {
        return src[canonicalKey];
      }
      if (aliases) {
        for (var i = 0; i < aliases.length; i += 1) {
          var alias = aliases[i];
          if (src[alias] !== undefined) {
            return src[alias];
          }
        }
      }
      return undefined;
    }

    function sanitizeSampleCount(numSamples, defaultCount) {
      var n = toFiniteNumber(numSamples);
      if (n === null) {
        return defaultCount;
      }
      var rounded = Math.round(n);
      if (rounded < 2) {
        return 2;
      }
      if (rounded > 4000) {
        return 4000;
      }
      return rounded;
    }

    function interpolateGridPoint(a, b, i, denom) {
      if (denom <= 0 || i <= 0) {
        return cleanZero(a);
      }
      if (i >= denom) {
        return cleanZero(b);
      }
      var span = b - a;
      if (Number.isFinite(span)) {
        var scaled = span * i;
        if (Number.isFinite(scaled)) {
          return cleanZero(a + scaled / denom);
        }
        return cleanZero(a + (span / denom) * i);
      }
      var ratio = i / denom;
      return cleanZero(a * (1 - ratio) + b * ratio);
    }

    /* ==================== Sanitizers ==================== */

    function sanitizeShmParams(raw) {
      var src = isRecord(raw) ? raw : {};
      var d = DEFAULTS.shm;
      var b = BOUNDS.shm;
      var oscType = src.oscillatorType === 'pendulum' ? 'pendulum' : 'spring';
      var rawPhi0 = pickField(src, 'phi0', ['phase0']);

      return {
        oscillatorType: oscType,
        A: clampParam(pickField(src, 'A', ['amplitude']), b.A[0], b.A[1], d.A),
        k: clampParam(pickField(src, 'k', ['stiffness']), b.k[0], b.k[1], d.k),
        m: clampParam(pickField(src, 'm', ['mass']), b.m[0], b.m[1], d.m),
        phi0: rawPhi0 === undefined ? d.phi0 : normalizeAngle(rawPhi0),
        length: clampParam(pickField(src, 'length', ['l']), b.length[0], b.length[1], d.length),
        gravity: clampParam(pickField(src, 'gravity', ['g']), b.gravity[0], b.gravity[1], d.gravity),
        thetaMaxDeg: clampParam(
          pickField(src, 'thetaMaxDeg', ['theta']),
          b.thetaMaxDeg[0],
          b.thetaMaxDeg[1],
          d.thetaMaxDeg
        )
      };
    }

    function sanitizeWaveParams(raw) {
      var src = isRecord(raw) ? raw : {};
      var d = DEFAULTS.wave;
      var b = BOUNDS.wave;
      var rawMode = src.waveMode;
      if (rawMode === undefined && (src.mode === 'steady' || src.mode === 'causal')) {
        rawMode = src.mode;
      }
      var waveMode = rawMode === 'causal' ? 'causal' : 'steady';
      var rawPhi0 = pickField(src, 'phi0', ['phase0']);

      return {
        speed: clampParam(pickField(src, 'speed', ['v']), b.speed[0], b.speed[1], d.speed),
        period: clampParam(pickField(src, 'period', ['T']), b.period[0], b.period[1], d.period),
        amplitude: clampParam(pickField(src, 'amplitude', ['A']), b.amplitude[0], b.amplitude[1], d.amplitude),
        direction: sanitizeSign(pickField(src, 'direction', ['d']), d.direction),
        phi0: rawPhi0 === undefined ? d.phi0 : normalizeAngle(rawPhi0),
        waveMode: waveMode,
        domainLength: clampParam(
          pickField(src, 'domainLength', ['L']),
          b.domainLength[0],
          b.domainLength[1],
          d.domainLength
        ),
        sourceInitialDir: sanitizeSign(pickField(src, 'sourceInitialDir', ['s0']), d.sourceInitialDir)
      };
    }

    function sanitizeSuperpositionParams(raw) {
      var src = isRecord(raw) ? raw : {};
      var d = DEFAULTS.superposition;
      var b = BOUNDS.superposition;
      var mode = src.mode === 'standing' ? 'standing' : 'pulses';
      var domainLength = clampParam(
        pickField(src, 'domainLength', ['L']),
        b.domainLength[0],
        b.domainLength[1],
        d.domainLength
      );
      var x10Fallback = Math.min(d.x10, 0.2 * domainLength);
      var x20Fallback = Math.min(d.x20, 0.8 * domainLength);

      return {
        mode: mode,
        polarity: sanitizeSign(pickField(src, 'polarity', ['s2']), d.polarity),
        A1: clampParam(pickField(src, 'A1', ['A', 'amplitude']), b.A1[0], b.A1[1], d.A1),
        A2: clampParam(src.A2, b.A2[0], b.A2[1], d.A2),
        speed: clampParam(pickField(src, 'speed', ['v']), b.speed[0], b.speed[1], d.speed),
        period: clampParam(pickField(src, 'period', ['T']), b.period[0], b.period[1], d.period),
        sigma: clampParam(pickField(src, 'sigma', ['width']), b.sigma[0], b.sigma[1], d.sigma),
        x10: clampParam(src.x10, 0, domainLength, x10Fallback),
        x20: clampParam(src.x20, 0, domainLength, x20Fallback),
        domainLength: domainLength
      };
    }

    /* ==================== Module 1: Simple Harmonic Motion ==================== */

    function computeShmDerived(params) {
      var clean = sanitizeShmParams(params);
      var omega;
      var period;
      var freq;
      var amplitudeM;
      var amplitudeCm;
      var kEff;
      var thetaMaxDeg = 0;
      var thetaMaxRad = 0;

      if (clean.oscillatorType === 'pendulum') {
        omega = Math.sqrt(clean.gravity / clean.length);
        period = TWO_PI / omega;
        freq = 1 / period;
        thetaMaxDeg = clean.thetaMaxDeg;
        thetaMaxRad = clean.thetaMaxDeg * DEG_TO_RAD;
        amplitudeM = clean.length * thetaMaxRad;
        amplitudeCm = amplitudeM * 100;
        kEff = (clean.m * clean.gravity) / clean.length;
      } else {
        omega = Math.sqrt(clean.k / clean.m);
        period = TWO_PI / omega;
        freq = 1 / period;
        amplitudeCm = clean.A;
        amplitudeM = clean.A / 100;
        kEff = clean.k;
      }

      var vMaxM = amplitudeM * omega;
      var vMaxCm = amplitudeCm * omega;
      var aMax = amplitudeM * omega * omega;
      var aMaxCm = aMax * 100;
      var FMax = kEff * amplitudeM;
      var Etotal = 0.5 * kEff * amplitudeM * amplitudeM;
      var Etotal_mJ = Etotal * 1000;

      return {
        params: clean,
        oscillatorType: clean.oscillatorType,
        omega: omega,
        period: period,
        freq: freq,
        amplitudeCm: amplitudeCm,
        amplitudeM: amplitudeM,
        kEff: kEff,
        mass: clean.m,
        vMaxCm: vMaxCm,
        vMaxM: vMaxM,
        aMax: aMax,
        aMaxCm: aMaxCm,
        FMax: FMax,
        Etotal: Etotal,
        Etotal_mJ: Etotal_mJ,
        thetaMaxDeg: thetaMaxDeg,
        thetaMaxRad: thetaMaxRad,
        length: clean.length,
        gravity: clean.gravity,
        phi0: clean.phi0
      };
    }

    function computeShmStateFromDerived(d, t) {
      var tNum = toFiniteNumber(t);
      var tSafe = tNum === null ? 0 : cleanZero(tNum);
      var tMod = wrapTimeToPeriod(tSafe, d.period);
      var wrappedPhase = normalizeAngle(d.omega * tMod + d.phi0);
      var phaseRaw = d.omega * tSafe + d.phi0;
      var phase = Number.isFinite(phaseRaw) ? cleanZero(phaseRaw) : wrappedPhase;

      var sinPhiRaw = Math.sin(wrappedPhase);
      var cosPhiRaw = Math.cos(wrappedPhase);
      var sinPhi = Math.abs(sinPhiRaw) < CONSTANTS.DUST_EPS ? 0 : sinPhiRaw;
      var cosPhi = Math.abs(cosPhiRaw) < CONSTANTS.DUST_EPS ? 0 : cosPhiRaw;

      var x_m = cleanZero(d.amplitudeM * sinPhi);
      var x = cleanZero(d.amplitudeCm * sinPhi);
      var v_m = cleanZero(d.vMaxM * cosPhi);
      var v = cleanZero(d.vMaxCm * cosPhi);
      var a = cleanZero(-d.omega * d.omega * x_m);
      var a_cm = cleanZero(a * 100);
      var F = cleanZero(-d.kEff * x_m);

      var Ek = cleanZero(0.5 * d.mass * v_m * v_m);
      var Ep = cleanZero(0.5 * d.kEff * x_m * x_m);
      var Etotal = d.Etotal;
      var Ek_mJ = cleanZero(Ek * 1000);
      var Ep_mJ = cleanZero(Ep * 1000);
      var Etotal_mJ = d.Etotal_mJ;

      var xNorm = cleanZero(sinPhi);
      var vNorm = cleanZero(cosPhi);
      var aNorm = sinPhi === 0 ? 0 : -sinPhi;
      var EkRatio = cleanZero(cosPhi * cosPhi);
      var EpRatio = cleanZero(sinPhi * sinPhi);

      var theta = 0;
      var thetaDeg = 0;
      var thetaDot = 0;
      if (d.oscillatorType === 'pendulum') {
        theta = cleanZero(d.thetaMaxRad * sinPhi);
        thetaDeg = cleanZero(d.thetaMaxDeg * sinPhi);
        thetaDot = cleanZero(d.thetaMaxRad * d.omega * cosPhi);
      }

      var motionState;
      var motionStateLabel;
      var isRest = false;

      if (Math.abs(cosPhiRaw) < CONSTANTS.CREST_COS_EPS) {
        motionState = 'turnaround';
        motionStateLabel = '最大位移（瞬时静止）';
        isRest = true;
        v_m = 0;
        v = 0;
        vNorm = 0;
        thetaDot = 0;
      } else if (Math.abs(sinPhiRaw) < CONSTANTS.CREST_COS_EPS) {
        motionState = 'equilibrium';
        motionStateLabel = '平衡位置（速度最大）';
      } else if (v_m * a > 0) {
        motionState = 'accelerating';
        motionStateLabel = '加速运动（v 与 a 同向）';
      } else {
        motionState = 'decelerating';
        motionStateLabel = '减速运动（v 与 a 反向）';
      }

      var refCircle = {
        angle: phase,
        wrappedAngle: wrappedPhase,
        cos: cosPhi,
        sin: sinPhi,
        x: cosPhi,
        y: sinPhi,
        vx: sinPhi === 0 ? 0 : -sinPhi,
        vy: cosPhi
      };

      return {
        t: tSafe,
        oscillatorType: d.oscillatorType,
        omega: d.omega,
        period: d.period,
        freq: d.freq,
        amplitudeCm: d.amplitudeCm,
        amplitudeM: d.amplitudeM,
        kEff: d.kEff,
        mass: d.mass,
        vMaxCm: d.vMaxCm,
        vMaxM: d.vMaxM,
        aMax: d.aMax,
        FMax: d.FMax,
        phase: phase,
        wrappedPhase: wrappedPhase,
        x: x,
        x_m: x_m,
        v: v,
        v_m: v_m,
        a: a,
        a_cm: a_cm,
        F: F,
        Ek: Ek,
        Ep: Ep,
        Etotal: Etotal,
        Ek_mJ: Ek_mJ,
        Ep_mJ: Ep_mJ,
        Etotal_mJ: Etotal_mJ,
        xNorm: xNorm,
        vNorm: vNorm,
        aNorm: aNorm,
        EkRatio: EkRatio,
        EpRatio: EpRatio,
        theta: theta,
        thetaDeg: thetaDeg,
        thetaDot: thetaDot,
        thetaMaxRad: d.thetaMaxRad,
        refCircle: refCircle,
        motionState: motionState,
        motionStateLabel: motionStateLabel,
        isRest: isRest
      };
    }

    function computeShmState(params, t) {
      var d = computeShmDerived(params);
      return computeShmStateFromDerived(d, t);
    }

    function sampleShmHistory(params, tStart, tEnd, numSamples) {
      var d = computeShmDerived(params);
      var sNum = toFiniteNumber(tStart);
      var eNum = toFiniteNumber(tEnd);
      var t0 = sNum === null ? 0 : sNum;
      var t1 = eNum === null ? t0 + 2.5 * d.period : eNum;
      if (t1 < t0) {
        var tmp = t0;
        t0 = t1;
        t1 = tmp;
      }
      var span = t1 - t0;
      var defaultCount = Math.max(200, Math.min(2000, Math.ceil(span / (d.period / 40)) + 1));
      var count = sanitizeSampleCount(numSamples, defaultCount);
      var out = new Array(count);
      var denom = count - 1;

      for (var i = 0; i < count; i += 1) {
        var ti = interpolateGridPoint(t0, t1, i, denom);
        var st = computeShmStateFromDerived(d, ti);
        out[i] = {
          t: st.t,
          x: st.x,
          x_m: st.x_m,
          v: st.v,
          v_m: st.v_m,
          a: st.a,
          F: st.F,
          xNorm: st.xNorm,
          vNorm: st.vNorm,
          aNorm: st.aNorm,
          Ek: st.Ek,
          Ep: st.Ep,
          Etotal: st.Etotal,
          EkRatio: st.EkRatio,
          EpRatio: st.EpRatio
        };
      }
      return out;
    }

    /* ==================== Modules 2 & 3: Travelling Mechanical Waves ==================== */

    function computeWaveDerived(params) {
      var clean = sanitizeWaveParams(params);
      var wavelength = clean.speed * clean.period;
      var freq = 1 / clean.period;
      var omega = TWO_PI / clean.period;
      var k = TWO_PI / wavelength;
      var sourceX = clean.direction > 0 ? 0 : clean.domainLength;
      var effectivePhi0 =
        clean.waveMode === 'causal' ? (clean.sourceInitialDir < 0 ? Math.PI : 0) : clean.phi0;
      var vMax = clean.amplitude * omega;
      var aMax = clean.amplitude * omega * omega;
      var maxSlope = clean.amplitude * k;

      return {
        params: clean,
        speed: clean.speed,
        period: clean.period,
        amplitude: clean.amplitude,
        amplitudeM: clean.amplitude / 100,
        direction: clean.direction,
        directionSign: clean.direction,
        phi0: clean.phi0,
        effectivePhi0: effectivePhi0,
        waveMode: clean.waveMode,
        domainLength: clean.domainLength,
        sourceInitialDir: clean.sourceInitialDir,
        sourceX: sourceX,
        wavelength: wavelength,
        freq: freq,
        omega: omega,
        k: k,
        vMax: vMax,
        aMax: aMax,
        maxSlope: maxSlope
      };
    }

    function computeWavefrontX(params, t) {
      var d = computeWaveDerived(params);
      var tNum = toFiniteNumber(t);
      var tSafe = tNum === null ? 0 : cleanZero(tNum);

      if (d.waveMode !== 'causal') {
        var endX = d.direction > 0 ? d.domainLength : 0;
        return {
          waveMode: 'steady',
          active: true,
          sourceX: d.sourceX,
          traveledDistance: d.domainLength,
          xFront: endX,
          clampedXFront: endX,
          inDomain: false
        };
      }

      var active = tSafe >= 0;
      var rawTraveled = active ? d.speed * tSafe : 0;
      var traveledDistance = active
        ? Number.isFinite(rawTraveled)
          ? cleanZero(rawTraveled)
          : Number.MAX_VALUE
        : 0;
      var rawXFront = d.sourceX + d.direction * traveledDistance;
      var xFront = Number.isFinite(rawXFront)
        ? cleanZero(rawXFront)
        : d.direction > 0
          ? Number.MAX_VALUE
          : -Number.MAX_VALUE;
      var clampedXFront = cleanZero(Math.min(d.domainLength, Math.max(0, xFront)));
      var inDomain = active && traveledDistance <= d.domainLength + CONSTANTS.DUST_EPS;

      return {
        waveMode: 'causal',
        active: active,
        sourceX: d.sourceX,
        traveledDistance: traveledDistance,
        xFront: xFront,
        clampedXFront: clampedXFront,
        inDomain: inDomain
      };
    }

    function computeWaveParticleFromDerived(d, x, t) {
      var xNum = toFiniteNumber(x);
      var tNum = toFiniteNumber(t);
      var xSafe = xNum === null ? 0 : cleanZero(xNum);
      var tSafe = tNum === null ? 0 : cleanZero(tNum);

      var active = true;
      var arrivalTime = 0;
      var phase = 0;
      var wrappedPhase = 0;

      if (d.waveMode === 'causal') {
        var distFromSource = d.direction * (xSafe - d.sourceX);
        if (distFromSource < -CONSTANTS.DUST_EPS) {
          active = false;
        } else {
          var s = Math.max(0, distFromSource);
          arrivalTime = cleanZero(s / d.speed);
          if (tSafe < 0 || tSafe + CONSTANTS.TIME_EPS < arrivalTime) {
            active = false;
          } else {
            var dtSinceArrival = Math.max(0, tSafe - arrivalTime);
            var dtMod = wrapTimeToPeriod(dtSinceArrival, d.period);
            wrappedPhase = normalizeAngle(d.omega * dtMod + d.effectivePhi0);
            var causalPhaseRaw = d.omega * dtSinceArrival + d.effectivePhi0;
            phase = Number.isFinite(causalPhaseRaw) ? cleanZero(causalPhaseRaw) : wrappedPhase;
          }
        }
      } else {
        var tMod = wrapTimeToPeriod(tSafe, d.period);
        var xMod = wrapTimeToPeriod(xSafe, d.wavelength);
        wrappedPhase = normalizeAngle(d.omega * tMod - d.direction * d.k * xMod + d.phi0);
        var steadyPhaseRaw = d.omega * tSafe - d.direction * d.k * xSafe + d.phi0;
        phase = Number.isFinite(steadyPhaseRaw) ? cleanZero(steadyPhaseRaw) : wrappedPhase;
      }

      if (!active) {
        return {
          x: xSafe,
          t: tSafe,
          active: false,
          arrivalTime: arrivalTime,
          phase: 0,
          wrappedPhase: 0,
          y: 0,
          vy: 0,
          ay: 0,
          dyDx: 0,
          slopeAlongProp: 0,
          motionDirection: 'rest',
          motionDirectionLabel: '未起振',
          slopeLabel: '未起振',
          sameSideDot: 0,
          speed: d.speed,
          period: d.period,
          wavelength: d.wavelength,
          omega: d.omega,
          k: d.k,
          direction: d.direction
        };
      }

      var sinPhiRaw = Math.sin(wrappedPhase);
      var cosPhiRaw = Math.cos(wrappedPhase);
      var sinPhi = Math.abs(sinPhiRaw) < CONSTANTS.DUST_EPS ? 0 : sinPhiRaw;
      var y = cleanZero(d.amplitude * sinPhi);
      var ay = cleanZero(-d.omega * d.omega * y);

      var vy;
      var dyDx;
      var slopeAlongProp;
      var sameSideDot;
      var motionDirection;
      var motionDirectionLabel;
      var slopeLabel;

      if (Math.abs(cosPhiRaw) < CONSTANTS.CREST_COS_EPS) {
        vy = 0;
        dyDx = 0;
        slopeAlongProp = 0;
        sameSideDot = 0;
        motionDirection = 'rest';
        motionDirectionLabel = '瞬时静止';
        slopeLabel = '极值点';
      } else {
        vy = cleanZero(d.amplitude * d.omega * cosPhiRaw);
        dyDx = cleanZero(-d.direction * d.amplitude * d.k * cosPhiRaw);
        slopeAlongProp = cleanZero(d.direction * dyDx);
        sameSideDot = cleanZero(-d.direction * dyDx * vy);
        if (vy > 0) {
          motionDirection = 'up';
          motionDirectionLabel = '向上振动';
        } else {
          motionDirection = 'down';
          motionDirectionLabel = '向下振动';
        }
        slopeLabel = slopeAlongProp > 0 ? '上坡（向下）' : '下坡（向上）';
      }

      return {
        x: xSafe,
        t: tSafe,
        active: true,
        arrivalTime: arrivalTime,
        phase: phase,
        wrappedPhase: wrappedPhase,
        y: y,
        vy: vy,
        ay: ay,
        dyDx: dyDx,
        slopeAlongProp: slopeAlongProp,
        motionDirection: motionDirection,
        motionDirectionLabel: motionDirectionLabel,
        slopeLabel: slopeLabel,
        sameSideDot: sameSideDot,
        speed: d.speed,
        period: d.period,
        wavelength: d.wavelength,
        omega: d.omega,
        k: d.k,
        direction: d.direction
      };
    }

    function computeWaveParticle(params, x, t) {
      var d = computeWaveDerived(params);
      return computeWaveParticleFromDerived(d, x, t);
    }

    function flipWaveDirectionKeepSnapshot(params, t0) {
      var clean = sanitizeWaveParams(params);
      var t0Num = toFiniteNumber(t0);
      var t0Safe = t0Num === null ? 0 : t0Num;
      var omega = TWO_PI / clean.period;
      var t0Mod = wrapTimeToPeriod(t0Safe, clean.period);
      var phi0New = normalizeAngle(Math.PI - 2 * omega * t0Mod - clean.phi0);

      return {
        speed: clean.speed,
        period: clean.period,
        amplitude: clean.amplitude,
        direction: -clean.direction,
        phi0: phi0New,
        waveMode: clean.waveMode,
        domainLength: clean.domainLength,
        sourceInitialDir: clean.sourceInitialDir
      };
    }

    function sampleWaveProfile(params, xMin, xMax, t, numSamples) {
      var d = computeWaveDerived(params);
      var minNum = toFiniteNumber(xMin);
      var maxNum = toFiniteNumber(xMax);
      var x0 = minNum === null ? 0 : minNum;
      var x1 = maxNum === null ? d.domainLength : maxNum;
      if (x1 < x0) {
        var tmp = x0;
        x0 = x1;
        x1 = tmp;
      }
      var tNum = toFiniteNumber(t);
      var tSafe = tNum === null ? 0 : tNum;
      var span = x1 - x0;
      var defaultCount = Math.max(240, Math.min(2000, Math.ceil(span / (d.wavelength / 40)) + 1));
      var count = sanitizeSampleCount(numSamples, defaultCount);
      var out = new Array(count);
      var denom = count - 1;

      for (var i = 0; i < count; i += 1) {
        var xi = interpolateGridPoint(x0, x1, i, denom);
        var p = computeWaveParticleFromDerived(d, xi, tSafe);
        out[i] = {
          x: p.x,
          y: p.y,
          vy: p.vy,
          ay: p.ay,
          dyDx: p.dyDx,
          active: p.active,
          phase: p.phase
        };
      }
      return out;
    }

    function sampleVibrationHistory(params, xProbe, tStart, tEnd, numSamples) {
      var d = computeWaveDerived(params);
      var xNum = toFiniteNumber(xProbe);
      var xSafe = xNum === null ? 0 : xNum;
      var sNum = toFiniteNumber(tStart);
      var eNum = toFiniteNumber(tEnd);
      var t0 = sNum === null ? 0 : sNum;
      var t1 = eNum === null ? t0 + 2.5 * d.period : eNum;
      if (t1 < t0) {
        var tmp = t0;
        t0 = t1;
        t1 = tmp;
      }
      var span = t1 - t0;
      var defaultCount = Math.max(200, Math.min(2000, Math.ceil(span / (d.period / 40)) + 1));
      var count = sanitizeSampleCount(numSamples, defaultCount);
      var out = new Array(count);
      var denom = count - 1;

      for (var i = 0; i < count; i += 1) {
        var ti = interpolateGridPoint(t0, t1, i, denom);
        var p = computeWaveParticleFromDerived(d, xSafe, ti);
        out[i] = {
          t: p.t,
          y: p.y,
          vy: p.vy,
          ay: p.ay,
          active: p.active,
          phase: p.phase
        };
      }
      return out;
    }

    /* ==================== Longitudinal Mechanical Wave ==================== */

    function getLongitudinalAmplitude(d) {
      var visualM = d.amplitude * CONSTANTS.LONGITUDINAL_VISUAL_SCALE_M_PER_CM;
      var maxNonCrossingM = CONSTANTS.LONGITUDINAL_MAX_KA / d.k;
      var amplitudeL = Math.min(visualM, maxNonCrossingM);
      var maxStrain = d.k * amplitudeL;
      return {
        amplitudeL: amplitudeL,
        maxStrain: maxStrain
      };
    }

    function computeLongitudinalParticleFromDerived(d, longAmp, xEq, t) {
      var xNum = toFiniteNumber(xEq);
      var tNum = toFiniteNumber(t);
      var xSafe = xNum === null ? 0 : cleanZero(xNum);
      var tSafe = tNum === null ? 0 : cleanZero(tNum);
      var p = computeWaveParticleFromDerived(d, xSafe, tSafe);

      if (!p.active) {
        return {
          xEq: xSafe,
          t: tSafe,
          dx: 0,
          xPos: xSafe,
          vx: 0,
          strain: 0,
          strainNorm: 0,
          amplitudeL: longAmp.amplitudeL,
          maxStrain: longAmp.maxStrain,
          region: 'neutral',
          regionLabel: '未起振',
          active: false,
          arrivalTime: p.arrivalTime,
          phase: 0,
          wrappedPhase: 0
        };
      }

      var sinPhiRaw = Math.sin(p.wrappedPhase);
      var cosPhiRaw = Math.cos(p.wrappedPhase);
      var sinPhi = Math.abs(sinPhiRaw) < CONSTANTS.DUST_EPS ? 0 : sinPhiRaw;
      var cosPhi = Math.abs(cosPhiRaw) < CONSTANTS.DUST_EPS ? 0 : cosPhiRaw;

      var dx = cleanZero(longAmp.amplitudeL * sinPhi);
      var xPos = cleanZero(xSafe + dx);
      var vx =
        Math.abs(cosPhiRaw) < CONSTANTS.CREST_COS_EPS
          ? 0
          : cleanZero(longAmp.amplitudeL * d.omega * cosPhiRaw);
      var strain = cleanZero(-d.direction * d.k * longAmp.amplitudeL * cosPhi);
      var strainNorm = cleanZero(-d.direction * cosPhi);

      var region = 'neutral';
      var regionLabel = '过渡区';
      if (strainNorm <= -CONSTANTS.LONGITUDINAL_STRAIN_THRESHOLD) {
        region = 'compression';
        regionLabel = '密部';
      } else if (strainNorm >= CONSTANTS.LONGITUDINAL_STRAIN_THRESHOLD) {
        region = 'rarefaction';
        regionLabel = '疏部';
      }

      return {
        xEq: xSafe,
        t: tSafe,
        dx: dx,
        xPos: xPos,
        vx: vx,
        strain: strain,
        strainNorm: strainNorm,
        amplitudeL: longAmp.amplitudeL,
        maxStrain: longAmp.maxStrain,
        region: region,
        regionLabel: regionLabel,
        active: true,
        arrivalTime: p.arrivalTime,
        phase: p.phase,
        wrappedPhase: p.wrappedPhase
      };
    }

    function computeLongitudinalParticle(params, xEq, t) {
      var d = computeWaveDerived(params);
      var longAmp = getLongitudinalAmplitude(d);
      return computeLongitudinalParticleFromDerived(d, longAmp, xEq, t);
    }

    function sampleLongitudinalProfile(params, xMin, xMax, t, numSamples) {
      var d = computeWaveDerived(params);
      var longAmp = getLongitudinalAmplitude(d);
      var minNum = toFiniteNumber(xMin);
      var maxNum = toFiniteNumber(xMax);
      var x0 = minNum === null ? 0 : minNum;
      var x1 = maxNum === null ? d.domainLength : maxNum;
      if (x1 < x0) {
        var tmp = x0;
        x0 = x1;
        x1 = tmp;
      }
      var tNum = toFiniteNumber(t);
      var tSafe = tNum === null ? 0 : tNum;
      var span = x1 - x0;
      var defaultCount = Math.max(240, Math.min(2000, Math.ceil(span / (d.wavelength / 40)) + 1));
      var count = sanitizeSampleCount(numSamples, defaultCount);
      var out = new Array(count);
      var denom = count - 1;

      for (var i = 0; i < count; i += 1) {
        var xi = interpolateGridPoint(x0, x1, i, denom);
        out[i] = computeLongitudinalParticleFromDerived(d, longAmp, xi, tSafe);
      }
      return out;
    }

    function collectLongitudinalPeakX(d, phiAtZero, targetPhi, tSafe) {
      var out = [];
      var lambda = d.wavelength;
      var rawBase = (d.direction * (phiAtZero - targetPhi)) / d.k;
      var xBase = ((rawBase % lambda) + lambda) % lambda;
      if (xBase >= lambda - CONSTANTS.DUST_EPS || xBase < CONSTANTS.DUST_EPS) {
        xBase = 0;
      }
      var maxSteps = Math.ceil((d.domainLength + lambda) / lambda) + 2;
      for (var n = 0; n <= maxSteps; n += 1) {
        var xCand = xBase + n * lambda;
        if (xCand > d.domainLength + 1e-9) {
          break;
        }
        var xClamped = cleanZero(Math.min(d.domainLength, Math.max(0, xCand)));
        if (out.length > 0 && Math.abs(xClamped - out[out.length - 1]) < 1e-9) {
          continue;
        }
        if (d.waveMode === 'causal') {
          if (tSafe < 0) {
            continue;
          }
          var dist = d.direction * (xClamped - d.sourceX);
          if (dist < -CONSTANTS.DUST_EPS) {
            continue;
          }
          var arr = Math.max(0, dist) / d.speed;
          if (tSafe + CONSTANTS.TIME_EPS < arr) {
            continue;
          }
        }
        out.push(xClamped);
      }
      return out;
    }

    function computeLongitudinalLoci(params, t) {
      var d = computeWaveDerived(params);
      var longAmp = getLongitudinalAmplitude(d);
      var tNum = toFiniteNumber(t);
      var tSafe = tNum === null ? 0 : cleanZero(tNum);

      if (d.waveMode === 'causal' && tSafe < 0) {
        return {
          compressions: [],
          rarefactions: [],
          amplitudeL: longAmp.amplitudeL,
          maxStrain: longAmp.maxStrain
        };
      }

      var tMod = wrapTimeToPeriod(tSafe, d.period);
      var sourceXMod = wrapTimeToPeriod(d.sourceX, d.wavelength);
      var phiAtZero =
        d.waveMode === 'steady'
          ? d.omega * tMod + d.phi0
          : d.omega * tMod + d.direction * d.k * sourceXMod + d.effectivePhi0;

      var compTarget = d.direction > 0 ? 0 : Math.PI;
      var rareTarget = d.direction > 0 ? Math.PI : 0;

      return {
        compressions: collectLongitudinalPeakX(d, phiAtZero, compTarget, tSafe),
        rarefactions: collectLongitudinalPeakX(d, phiAtZero, rareTarget, tSafe),
        amplitudeL: longAmp.amplitudeL,
        maxStrain: longAmp.maxStrain
      };
    }

    /* ==================== Module 4: Pulse Superposition & Standing Wave ==================== */

    function computePulseDerived(params) {
      var clean = sanitizeSuperpositionParams(params);
      var collisionTime = cleanZero((clean.x20 - clean.x10) / (2 * clean.speed));
      var collisionX = cleanZero(0.5 * (clean.x10 + clean.x20));
      var maxCombinedAmplitude = clean.A1 + clean.A2;
      var maxCancellationSpeed = ((clean.speed * maxCombinedAmplitude) / clean.sigma) * Math.exp(-0.5);

      return {
        params: clean,
        mode: clean.mode,
        polarity: clean.polarity,
        A1: clean.A1,
        A2: clean.A2,
        speed: clean.speed,
        period: clean.period,
        sigma: clean.sigma,
        x10: clean.x10,
        x20: clean.x20,
        domainLength: clean.domainLength,
        collisionTime: collisionTime,
        collisionX: collisionX,
        maxCombinedAmplitude: maxCombinedAmplitude,
        maxCancellationSpeed: maxCancellationSpeed,
        cancellationPeakOffsets: [-clean.sigma, clean.sigma]
      };
    }

    function computePulseAtClean(clean, xSafe, tSafe) {
      var rawC1 = clean.x10 + clean.speed * tSafe;
      var rawC2 = clean.x20 - clean.speed * tSafe;
      var c1 = Number.isFinite(rawC1)
        ? cleanZero(rawC1)
        : tSafe >= 0
          ? Number.MAX_VALUE
          : -Number.MAX_VALUE;
      var c2 = Number.isFinite(rawC2)
        ? cleanZero(rawC2)
        : tSafe >= 0
          ? -Number.MAX_VALUE
          : Number.MAX_VALUE;
      var u1 = xSafe - rawC1;
      var u2 = xSafe - rawC2;
      var invSig2 = 1 / (clean.sigma * clean.sigma);

      var y1 = cleanZero(clean.A1 * Math.exp(-0.5 * u1 * u1 * invSig2));
      var y2 = cleanZero(clean.polarity * clean.A2 * Math.exp(-0.5 * u2 * u2 * invSig2));
      var yTotal = cleanZero(y1 + y2);

      var vy1 = y1 === 0 ? 0 : cleanZero(clean.speed * u1 * invSig2 * y1);
      var vy2 = y2 === 0 ? 0 : cleanZero(-clean.speed * u2 * invSig2 * y2);
      var vyTotal = cleanZero(vy1 + vy2);

      return {
        x: xSafe,
        t: tSafe,
        c1: c1,
        c2: c2,
        y1: y1,
        y2: y2,
        yTotal: yTotal,
        vy1: vy1,
        vy2: vy2,
        vyTotal: vyTotal
      };
    }

    function computePulseSuperposition(params, x, t) {
      var clean = sanitizeSuperpositionParams(params);
      var xNum = toFiniteNumber(x);
      var tNum = toFiniteNumber(t);
      var xSafe = xNum === null ? 0 : cleanZero(xNum);
      var tSafe = tNum === null ? 0 : cleanZero(tNum);
      return computePulseAtClean(clean, xSafe, tSafe);
    }

    function samplePulseSuperposition(params, xMin, xMax, t, numSamples) {
      var clean = sanitizeSuperpositionParams(params);
      var minNum = toFiniteNumber(xMin);
      var maxNum = toFiniteNumber(xMax);
      var x0 = minNum === null ? 0 : minNum;
      var x1 = maxNum === null ? clean.domainLength : maxNum;
      if (x1 < x0) {
        var tmp = x0;
        x0 = x1;
        x1 = tmp;
      }
      var tNum = toFiniteNumber(t);
      var tSafe = tNum === null ? 0 : cleanZero(tNum);
      var count = sanitizeSampleCount(numSamples, 240);
      var out = new Array(count);
      var span = x1 - x0;
      var denom = count - 1;

      for (var i = 0; i < count; i += 1) {
        var xi = interpolateGridPoint(x0, x1, i, denom);
        var pt = computePulseAtClean(clean, xi, tSafe);
        out[i] = {
          x: pt.x,
          y1: pt.y1,
          y2: pt.y2,
          yTotal: pt.yTotal,
          vy1: pt.vy1,
          vy2: pt.vy2,
          vyTotal: pt.vyTotal
        };
      }
      return out;
    }

    function computeStandingWaveLoci(params) {
      var clean = sanitizeSuperpositionParams(params);
      var A = clean.A1;
      var wavelength = clean.speed * clean.period;
      var halfWavelength = wavelength / 2;
      var omega = TWO_PI / clean.period;
      var k = TWO_PI / wavelength;
      var nodes = [];
      var antinodes = [];

      var maxN = Math.ceil(clean.domainLength / halfWavelength) + 2;
      for (var n = 0; n <= maxN; n += 1) {
        var xn = n * halfWavelength;
        if (xn <= clean.domainLength + 1e-9) {
          nodes.push(cleanZero(Math.min(clean.domainLength, xn)));
        }
        var xa = (n + 0.5) * halfWavelength;
        if (xa <= clean.domainLength + 1e-9) {
          antinodes.push(cleanZero(Math.min(clean.domainLength, xa)));
        }
      }

      return {
        A: A,
        wavelength: wavelength,
        halfWavelength: halfWavelength,
        omega: omega,
        k: k,
        maxEnvelope: 2 * A,
        domainLength: clean.domainLength,
        period: clean.period,
        speed: clean.speed,
        nodes: nodes,
        antinodes: antinodes
      };
    }

    function computeStandingWave(params, x, t) {
      var loci = computeStandingWaveLoci(params);
      var xNum = toFiniteNumber(x);
      var tNum = toFiniteNumber(t);
      var xSafe = xNum === null ? 0 : cleanZero(xNum);
      var tSafe = tNum === null ? 0 : cleanZero(tNum);
      var tMod = wrapTimeToPeriod(tSafe, loci.period);
      var xMod = wrapTimeToPeriod(xSafe, loci.wavelength);

      var kx = loci.k * xMod;
      var wt = loci.omega * tMod;

      var sinKxRaw = Math.sin(kx);
      var cosWtRaw = Math.cos(wt);
      var sinWtRaw = Math.sin(wt);
      var sinKx = Math.abs(sinKxRaw) < CONSTANTS.DUST_EPS ? 0 : sinKxRaw;
      var cosWt = Math.abs(cosWtRaw) < CONSTANTS.DUST_EPS ? 0 : cosWtRaw;
      var sinWt = Math.abs(sinWtRaw) < CONSTANTS.DUST_EPS ? 0 : sinWtRaw;

      var y1Raw = loci.A * Math.sin(kx - wt);
      var y2Raw = loci.A * Math.sin(kx + wt);
      var y1 = Math.abs(y1Raw) < CONSTANTS.DUST_EPS ? 0 : cleanZero(y1Raw);
      var y2 = Math.abs(y2Raw) < CONSTANTS.DUST_EPS ? 0 : cleanZero(y2Raw);
      var yTotal = cleanZero(2 * loci.A * sinKx * cosWt);
      var vy = cleanZero(-2 * loci.A * loci.omega * sinKx * sinWt);
      var ay = cleanZero(-loci.omega * loci.omega * yTotal);
      var envelope = cleanZero(2 * loci.A * Math.abs(sinKx));

      return {
        x: xSafe,
        t: tSafe,
        A: loci.A,
        wavelength: loci.wavelength,
        omega: loci.omega,
        k: loci.k,
        y1: y1,
        y2: y2,
        yTotal: yTotal,
        vy: vy,
        ay: ay,
        envelope: envelope,
        nodes: loci.nodes,
        antinodes: loci.antinodes
      };
    }

    function sampleStandingWaveProfile(params, xMin, xMax, t, numSamples) {
      var loci = computeStandingWaveLoci(params);
      var minNum = toFiniteNumber(xMin);
      var maxNum = toFiniteNumber(xMax);
      var x0 = minNum === null ? 0 : minNum;
      var x1 = maxNum === null ? loci.domainLength : maxNum;
      if (x1 < x0) {
        var tmp = x0;
        x0 = x1;
        x1 = tmp;
      }
      var tNum = toFiniteNumber(t);
      var tSafe = tNum === null ? 0 : cleanZero(tNum);
      var tMod = wrapTimeToPeriod(tSafe, loci.period);
      var wt = loci.omega * tMod;
      var cosWtRaw = Math.cos(wt);
      var sinWtRaw = Math.sin(wt);
      var cosWt = Math.abs(cosWtRaw) < CONSTANTS.DUST_EPS ? 0 : cosWtRaw;
      var sinWt = Math.abs(sinWtRaw) < CONSTANTS.DUST_EPS ? 0 : sinWtRaw;

      var span = x1 - x0;
      var defaultCount = Math.max(240, Math.min(2000, Math.ceil(span / (loci.wavelength / 40)) + 1));
      var count = sanitizeSampleCount(numSamples, defaultCount);
      var out = new Array(count);
      var denom = count - 1;

      for (var i = 0; i < count; i += 1) {
        var xi = interpolateGridPoint(x0, x1, i, denom);
        var xMod = wrapTimeToPeriod(xi, loci.wavelength);
        var kx = loci.k * xMod;
        var sinKxRaw = Math.sin(kx);
        var sinKx = Math.abs(sinKxRaw) < CONSTANTS.DUST_EPS ? 0 : sinKxRaw;
        var y1Raw = loci.A * Math.sin(kx - wt);
        var y2Raw = loci.A * Math.sin(kx + wt);
        out[i] = {
          x: xi,
          y1: Math.abs(y1Raw) < CONSTANTS.DUST_EPS ? 0 : cleanZero(y1Raw),
          y2: Math.abs(y2Raw) < CONSTANTS.DUST_EPS ? 0 : cleanZero(y2Raw),
          yTotal: cleanZero(2 * loci.A * sinKx * cosWt),
          vy: cleanZero(-2 * loci.A * loci.omega * sinKx * sinWt),
          envelope: cleanZero(2 * loci.A * Math.abs(sinKx))
        };
      }
      return out;
    }

    /* ==================== Phase Difference & Target Q Helpers ==================== */

    function computePhaseRelation(xP, xQ, wavelength, toleranceRad) {
      var xPNum = toFiniteNumber(xP);
      var xQNum = toFiniteNumber(xQ);
      var xPSafe = xPNum === null ? 0 : cleanZero(xPNum);
      var xQSafe = xQNum === null ? 0 : cleanZero(xQNum);

      var lambdaRaw = toFiniteNumber(wavelength);
      var lambda =
        lambdaRaw === null || lambdaRaw < 1e-9
          ? DEFAULTS.wave.speed * DEFAULTS.wave.period
          : lambdaRaw;

      var tol = clampParam(toleranceRad, 1e-9, Math.PI / 8, CONSTANTS.PHASE_TOL_RAD);
      var lo = Math.min(xPSafe, xQSafe);
      var hi = Math.max(xPSafe, xQSafe);
      var deltaXRaw = hi - lo;
      var deltaX = Number.isFinite(deltaXRaw) ? cleanZero(deltaXRaw) : Number.MAX_VALUE;
      var ratioLambdaRaw = deltaX / lambda;
      var ratioLambda = Number.isFinite(ratioLambdaRaw) ? cleanZero(ratioLambdaRaw) : Number.MAX_VALUE;
      var deltaPhiRaw = TWO_PI * ratioLambda;
      var deltaPhiRad = Number.isFinite(deltaPhiRaw) ? cleanZero(deltaPhiRaw) : Number.MAX_VALUE;

      var wrappedDeltaPhiRad;
      if (Number.isFinite(deltaXRaw) && Number.isFinite(deltaPhiRaw)) {
        wrappedDeltaPhiRad = normalizeAngle(deltaPhiRad);
      } else {
        var loMod = wrapTimeToPeriod(lo, lambda);
        var hiMod = wrapTimeToPeriod(hi, lambda);
        var remX = wrapTimeToPeriod(hiMod - loMod, lambda);
        wrappedDeltaPhiRad = normalizeAngle(TWO_PI * (remX / lambda));
      }
      var wrappedRatio = cleanZero(wrappedDeltaPhiRad / TWO_PI);

      var distInPhase = Math.min(wrappedDeltaPhiRad, TWO_PI - wrappedDeltaPhiRad);
      var distAntiPhase = Math.abs(wrappedDeltaPhiRad - Math.PI);
      var distQuadrature = Math.min(
        Math.abs(wrappedDeltaPhiRad - HALF_PI),
        Math.abs(wrappedDeltaPhiRad - 3 * HALF_PI)
      );

      var relation;
      var relationLabel;
      if (distInPhase <= tol) {
        relation = 'in_phase';
        relationLabel = '同相点';
      } else if (distAntiPhase <= tol) {
        relation = 'anti_phase';
        relationLabel = '反相点';
      } else if (distQuadrature <= tol) {
        relation = 'quadrature';
        relationLabel = '正交点';
      } else {
        relation = 'general';
        relationLabel = '一般相位差';
      }

      return {
        xP: xPSafe,
        xQ: xQSafe,
        wavelength: lambda,
        deltaX: deltaX,
        deltaPhiRad: deltaPhiRad,
        wrappedDeltaPhiRad: wrappedDeltaPhiRad,
        ratioLambda: ratioLambda,
        wrappedRatio: wrappedRatio,
        relation: relation,
        relationLabel: relationLabel
      };
    }

    function computeTargetQPosition(xP, wavelength, targetType, domainLength) {
      var LRaw = toFiniteNumber(domainLength);
      var L = LRaw === null || LRaw <= 0 ? DEFAULTS.wave.domainLength : LRaw;
      var xPClamped = clampParam(xP, 0, L, Math.min(2.0, L));
      var lambdaRaw = toFiniteNumber(wavelength);
      var lambda =
        lambdaRaw === null || lambdaRaw < 1e-9
          ? DEFAULTS.wave.speed * DEFAULTS.wave.period
          : lambdaRaw;

      var offset;
      if (targetType === 'in_phase') {
        offset = lambda;
      } else if (targetType === 'anti_phase') {
        offset = 0.5 * lambda;
      } else if (targetType === 'quadrature') {
        offset = 0.25 * lambda;
      } else {
        offset = 0.5 * lambda;
      }

      if (xPClamped + offset <= L + 1e-9) {
        return cleanZero(Math.min(L, xPClamped + offset));
      }
      if (xPClamped - offset >= -1e-9) {
        return cleanZero(Math.max(0, xPClamped - offset));
      }
      if (targetType === 'in_phase') {
        return cleanZero(xPClamped);
      }
      return cleanZero(Math.min(L, Math.max(0, xPClamped + offset)));
    }

    return Object.freeze({
      CONSTANTS: CONSTANTS,
      DEFAULTS: DEFAULTS,
      BOUNDS: BOUNDS,
      toFiniteNumber: toFiniteNumber,
      clampParam: clampParam,
      sanitizeSign: sanitizeSign,
      normalizeAngle: normalizeAngle,
      wrapTimeToPeriod: wrapTimeToPeriod,
      sanitizeShmParams: sanitizeShmParams,
      sanitizeWaveParams: sanitizeWaveParams,
      sanitizeSuperpositionParams: sanitizeSuperpositionParams,
      computeShmDerived: computeShmDerived,
      computeShmState: computeShmState,
      sampleShmHistory: sampleShmHistory,
      computeWaveDerived: computeWaveDerived,
      computeWavefrontX: computeWavefrontX,
      computeWaveParticle: computeWaveParticle,
      flipWaveDirectionKeepSnapshot: flipWaveDirectionKeepSnapshot,
      sampleWaveProfile: sampleWaveProfile,
      sampleVibrationHistory: sampleVibrationHistory,
      computeLongitudinalParticle: computeLongitudinalParticle,
      sampleLongitudinalProfile: sampleLongitudinalProfile,
      computeLongitudinalLoci: computeLongitudinalLoci,
      computePulseDerived: computePulseDerived,
      computePulseSuperposition: computePulseSuperposition,
      samplePulseSuperposition: samplePulseSuperposition,
      computeStandingWaveLoci: computeStandingWaveLoci,
      computeStandingWave: computeStandingWave,
      sampleStandingWaveProfile: sampleStandingWaveProfile,
      computePhaseRelation: computePhaseRelation,
      computeTargetQPosition: computeTargetQPosition
    });
  }
);
