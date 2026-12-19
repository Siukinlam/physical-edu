/**
 * Pure deterministic physics engine for High-School Curvilinear Motion & Projectile Lab.
 * Covers:
 *   1. Condition of curvilinear motion, concave side, tangential/normal force, circular motion & composition
 *   2. River-crossing boat kinematics (min time, min distance for both v_b > v_w and v_b < v_w, parabolic flow)
 *   3. Rope & rod constrained velocity decomposition (shore pulley boat, car hoist, sliding corner rod)
 *   4. Horizontal projectile (midpoint rule, strobe), inclined-plane projectile, and oblique projectile
 * Classic <script defer> UMD attaching to window.EduCmLab.Physics (and module.exports for Node tests).
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.EduCmLab = root.EduCmLab || {};
    root.EduCmLab.Physics = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function () {
    'use strict';

    var G = 10; // High-school standard gravity in m/s² (matches Lectures 13 & 14)
    var DEG = Math.PI / 180;
    var RAD = 180 / Math.PI;

    function clamp(val, min, max) {
      var n = Number(val);
      if (!Number.isFinite(n)) return min;
      if (n < min) return min;
      if (n > max) return max;
      return n;
    }

    function pickNum(val, fallback, min, max) {
      var n = Number(val);
      if (!Number.isFinite(n)) return fallback;
      return clamp(n, min, max);
    }

    var DEFAULTS = Object.freeze({
      condition: Object.freeze({
        mode: 'constantForce', // 'constantForce' | 'centripetal' | 'composition'
        v0: 6,
        forceN: 4,
        massKg: 1,
        angleDeg: 120,
        showDecomp: true,
        showTriClamp: true,
        circV: 5,
        circR: 3.5,
        compVx0: 4,
        compAx: 2,
        compVy0: 2,
        compAy: -2
      }),
      boat: Object.freeze({
        riverWidth: 120,
        vBoat: 5,
        vWater: 3,
        strategy: 'minTime', // 'minTime' | 'minDist' | 'manual'
        headingDeg: 90,
        flowProfile: 'uniform', // 'uniform' | 'parabolic'
        showGhostCompare: true,
        showVectorCircle: true
      }),
      constraint: Object.freeze({
        scenario: 'pullBoat', // 'pullBoat' | 'carLift' | 'slidingRod'
        driveSpeed: 2.4,
        geomSize: 6,
        angleDeg: 37,
        showWrongDecomp: false,
        showCurve: true
      }),
      projectile: Object.freeze({
        mode: 'flat', // 'flat' | 'incline' | 'oblique'
        inclineType: 'landOnIncline', // 'landOnIncline' | 'hitPerpendicular'
        v0: 10,
        heightM: 20,
        inclineDeg: 37,
        launchDeg: 45,
        strobeDt: 0.4,
        showProjections: true,
        showMidpoint: true,
        showStrobe: true,
        showDeltaV: true,
        showCompareAngle: true
      })
    });

    /* ==================== Module 1: Condition & Trajectory ==================== */

    function sanitizeConditionParams(raw) {
      var d = DEFAULTS.condition;
      var s = raw || {};
      var mode = s.mode === 'centripetal' || s.mode === 'composition' ? s.mode : 'constantForce';
      return {
        mode: mode,
        v0: pickNum(s.v0, d.v0, 2, 12),
        forceN: pickNum(s.forceN, d.forceN, 1, 12),
        massKg: pickNum(s.massKg, d.massKg, 0.5, 4),
        angleDeg: pickNum(s.angleDeg, d.angleDeg, 0, 180),
        showDecomp: s.showDecomp !== false,
        showTriClamp: s.showTriClamp !== false,
        circV: pickNum(s.circV, d.circV, 2, 10),
        circR: pickNum(s.circR, d.circR, 2, 6),
        compVx0: pickNum(s.compVx0, d.compVx0, 0, 8),
        compAx: pickNum(s.compAx, d.compAx, -4, 6),
        compVy0: pickNum(s.compVy0, d.compVy0, 0, 8),
        compAy: pickNum(s.compAy, d.compAy, -4, 6)
      };
    }

    function getConditionMeta(raw) {
      var p = sanitizeConditionParams(raw);
      if (p.mode === 'centripetal') {
        var omega = p.circV / p.circR;
        var period = (2 * Math.PI * p.circR) / p.circV;
        var an = (p.circV * p.circV) / p.circR;
        var fn = p.massKg * an;
        return {
          params: p,
          mode: 'centripetal',
          duration: period,
          loop: true,
          omega: omega,
          period: period,
          aMag: an,
          fMag: fn,
          tMinSpeed: null,
          motionClass: 'uniform_circular',
          motionLabel: '匀速圆周运动（F ⊥ v 仅变向）'
        };
      }

      if (p.mode === 'composition') {
        var aMagC = Math.hypot(p.compAx, p.compAy);
        var v0MagC = Math.hypot(p.compVx0, p.compVy0);
        var cross = p.compVx0 * p.compAy - p.compVy0 * p.compAx;
        var dot0 = p.compVx0 * p.compAx + p.compVy0 * p.compAy;
        var tMinC = aMagC > 1e-6 && dot0 < -1e-6 ? -dot0 / (aMagC * aMagC) : null;
        var mClass = 'curvilinear';
        var mLabel = '匀变速曲线运动（v₀ 与 a 不共线）';
        if (aMagC < 1e-4) {
          mClass = 'uniform_linear';
          mLabel = '匀速直线运动（两匀速合成）';
        } else if (v0MagC < 1e-4 || Math.abs(cross) < 1e-4) {
          mClass = 'accel_linear';
          mLabel = '匀变速直线运动（v₀ 与 a 共线）';
        }
        var durC = tMinC !== null ? clamp(tMinC * 2.2, 2.4, 5.0) : 3.0;
        return {
          params: p,
          mode: 'composition',
          duration: durC,
          loop: false,
          aMag: aMagC,
          fMag: p.massKg * aMagC,
          cross: cross,
          tMinSpeed: tMinC !== null && tMinC <= durC ? tMinC : null,
          vMinSpeed: tMinC !== null ? Math.hypot(p.compVx0 + p.compAx * tMinC, p.compVy0 + p.compAy * tMinC) : v0MagC,
          motionClass: mClass,
          motionLabel: mLabel
        };
      }

      /* constantForce */
      var a = p.forceN / p.massKg;
      var rad = p.angleDeg * DEG;
      var ax = a * Math.cos(rad);
      var ay = -a * Math.sin(rad); // y-up physics frame, bends downward for 0 < angle < 180
      var isCollinear = p.angleDeg <= 0.5 || p.angleDeg >= 179.5;
      var tMinSpeed = p.angleDeg > 90.5 && p.angleDeg < 179.5 ? (-p.v0 * Math.cos(rad)) / a : null;
      var tStop = p.angleDeg >= 179.5 ? p.v0 / a : null;
      var duration = 3.0;
      if (tMinSpeed !== null) {
        duration = clamp(tMinSpeed * 2.35, 2.6, 6.0);
      } else if (tStop !== null) {
        duration = clamp(tStop * 1.75, 2.6, 5.5);
      }
      var vMinSpeed = tMinSpeed !== null ? p.v0 * Math.sin(rad) : p.angleDeg >= 179.5 ? 0 : p.v0;
      var motionLabel = isCollinear
        ? (p.angleDeg <= 0.5 ? '匀加速直线运动（F 与 v₀ 同向）' : '匀减速后反向直线运动（共线）')
        : '匀变速曲线运动（恒力弯向凹侧）';
      return {
        params: p,
        mode: 'constantForce',
        duration: duration,
        loop: false,
        aMag: a,
        ax: ax,
        ay: ay,
        fMag: p.forceN,
        fx: p.forceN * Math.cos(rad),
        fy: -p.forceN * Math.sin(rad),
        isCollinear: isCollinear,
        tMinSpeed: tMinSpeed,
        tStop: tStop,
        vMinSpeed: vMinSpeed,
        motionClass: isCollinear ? 'accel_linear' : 'curvilinear',
        motionLabel: motionLabel
      };
    }

    function evalCondition(raw, tInput) {
      var meta = getConditionMeta(raw);
      var p = meta.params;
      var t = meta.loop
        ? ((Number(tInput) || 0) % meta.duration + meta.duration) % meta.duration
        : clamp(Number(tInput) || 0, 0, meta.duration);

      var x, y, vx, vy, ax, ay, fx, fy;
      if (meta.mode === 'centripetal') {
        var phi = meta.omega * t;
        x = p.circR * Math.cos(phi);
        y = p.circR * Math.sin(phi);
        vx = -p.circV * Math.sin(phi);
        vy = p.circV * Math.cos(phi);
        ax = -meta.aMag * Math.cos(phi);
        ay = -meta.aMag * Math.sin(phi);
        fx = p.massKg * ax;
        fy = p.massKg * ay;
      } else if (meta.mode === 'composition') {
        x = p.compVx0 * t + 0.5 * p.compAx * t * t;
        y = p.compVy0 * t + 0.5 * p.compAy * t * t;
        vx = p.compVx0 + p.compAx * t;
        vy = p.compVy0 + p.compAy * t;
        ax = p.compAx;
        ay = p.compAy;
        fx = p.massKg * ax;
        fy = p.massKg * ay;
      } else {
        ax = meta.ax;
        ay = meta.ay;
        fx = meta.fx;
        fy = meta.fy;
        x = p.v0 * t + 0.5 * ax * t * t;
        y = 0.5 * ay * t * t;
        vx = p.v0 + ax * t;
        vy = ay * t;
      }

      var speed = Math.hypot(vx, vy);
      var aMag = Math.hypot(ax, ay);
      var fMag = Math.hypot(fx, fy);
      var thetaRad = 0;
      var thetaDeg = 0;
      var ft = 0;
      var fn = 0;
      var speedTrend = 'uniform';
      var trendLabel = '匀速运动（速率不变）';

      if (meta.mode === 'centripetal') {
        thetaRad = Math.PI / 2;
        thetaDeg = 90;
        ft = 0;
        fn = fMag;
        speedTrend = 'constant';
        trendLabel = '直角 · 速率不变仅变向';
      } else if (fMag < 1e-6) {
        thetaRad = 0;
        thetaDeg = 0;
        ft = 0;
        fn = 0;
        speedTrend = 'constant';
        trendLabel = '合力为零 · 匀速直线';
      } else if (speed < 1e-5) {
        thetaRad = 0;
        thetaDeg = 0;
        ft = fMag;
        fn = 0;
        speedTrend = 'turning';
        trendLabel = '瞬时静止 · 即将反向加速';
      } else {
        var cosT = clamp((vx * fx + vy * fy) / (speed * fMag), -1, 1);
        thetaRad = Math.acos(cosT);
        thetaDeg = thetaRad * RAD;
        ft = fMag * cosT;
        fn = fMag * Math.sin(thetaRad);
        if (Math.abs(ft) < Math.max(0.03, fMag * 0.02)) {
          speedTrend = 'minimum';
          trendLabel = '直角 · 速率极小瞬间';
        } else if (ft > 0) {
          speedTrend = 'accelerating';
          trendLabel = thetaDeg < 1 ? '同向共线 · 匀加速' : '锐角 · 速率增大';
        } else {
          speedTrend = 'decelerating';
          trendLabel = thetaDeg > 179 ? '反向共线 · 减速中' : '钝角 · 速率减小';
        }
      }

      // Unit tangent and inward normal (pointing toward F_n concave side)
      var tx = speed > 1e-5 ? vx / speed : (fMag > 1e-5 ? fx / fMag : 1);
      var ty = speed > 1e-5 ? vy / speed : (fMag > 1e-5 ? fy / fMag : 0);
      var crossVF = tx * fy - ty * fx;
      var normSign = crossVF >= 0 ? 1 : -1;
      var nx = -ty * normSign;
      var ny = tx * normSign;

      return {
        meta: meta,
        params: p,
        t: t,
        progress: meta.duration > 0 ? t / meta.duration : 0,
        x: x,
        y: y,
        vx: vx,
        vy: vy,
        speed: speed,
        ax: ax,
        ay: ay,
        aMag: aMag,
        fx: fx,
        fy: fy,
        fMag: fMag,
        thetaRad: thetaRad,
        thetaDeg: thetaDeg,
        ft: ft,
        fn: fn,
        tx: tx,
        ty: ty,
        nx: nx,
        ny: ny,
        speedTrend: speedTrend,
        trendLabel: trendLabel
      };
    }

    function sampleConditionPath(raw, steps) {
      var meta = getConditionMeta(raw);
      var n = Math.max(24, steps || 80);
      var pts = [];
      for (var i = 0; i <= n; i += 1) {
        var t = (i / n) * meta.duration;
        pts.push(evalCondition(raw, t));
      }
      return { meta: meta, points: pts };
    }

    /* ==================== Module 2: River-Crossing Boat ==================== */

    function sanitizeBoatParams(raw) {
      var d = DEFAULTS.boat;
      var s = raw || {};
      var strategy = s.strategy === 'minDist' || s.strategy === 'manual' ? s.strategy : 'minTime';
      var flowProfile = s.flowProfile === 'parabolic' ? 'parabolic' : 'uniform';
      return {
        riverWidth: pickNum(s.riverWidth, d.riverWidth, 60, 240),
        vBoat: pickNum(s.vBoat, d.vBoat, 2, 10),
        vWater: pickNum(s.vWater, d.vWater, 0, 10),
        strategy: strategy,
        headingDeg: pickNum(s.headingDeg, d.headingDeg, 15, 165),
        flowProfile: flowProfile,
        showGhostCompare: s.showGhostCompare !== false,
        showVectorCircle: s.showVectorCircle !== false
      };
    }

    function resolveBoatStrategyHeading(p, overrideStrategy) {
      var strat = overrideStrategy || p.strategy;
      var vb = p.vBoat;
      var vw = p.vWater;

      if (strat === 'minTime') {
        return {
          headingDeg: 90,
          regime: 'minTime',
          regimeLabel: '最短时间（船头垂直河岸）'
        };
      }
      if (strat === 'minDist') {
        if (vw < 1e-6) {
          return {
            headingDeg: 90,
            regime: 'perpendicular',
            regimeLabel: '静水直达正对岸'
          };
        }
        if (vb > vw + 1e-6) {
          return {
            headingDeg: Math.acos(clamp(vw / vb, -1, 1)) * RAD,
            regime: 'perpendicular',
            regimeLabel: '船速 > 水速 · 垂直正对岸'
          };
        }
        if (vb < vw - 1e-6) {
          return {
            headingDeg: Math.acos(clamp(vb / vw, -1, 1)) * RAD,
            regime: 'tangent',
            regimeLabel: '船速 < 水速 · v船 ⊥ v合 相切最短'
          };
        }
        return {
          headingDeg: 15,
          regime: 'equal_edge',
          regimeLabel: '船速等于水速，无法正对岸'
        };
      }
      return {
        headingDeg: clamp(p.headingDeg, 15, 165),
        regime: 'manual',
        regimeLabel: '自由操控船头指向'
      };
    }

    function boatWaterSpeedAtU(u, vWater, flowProfile) {
      if (flowProfile === 'parabolic') {
        var uc = clamp(u, 0, 1);
        return 4 * vWater * uc * (1 - uc);
      }
      return vWater;
    }

    function getBoatMeta(raw, overrideStrategy) {
      var p = sanitizeBoatParams(raw);
      var resolved = resolveBoatStrategyHeading(p, overrideStrategy);
      var thetaRad = resolved.headingDeg * DEG;
      var vbx = -p.vBoat * Math.cos(thetaRad);
      var vby = Math.max(1e-4, p.vBoat * Math.sin(thetaRad));
      var T = p.riverWidth / vby;
      var tMin = p.riverWidth / p.vBoat;

      // Uniform landing
      var xLandUniform = (p.vWater + vbx) * T;
      var vxUniform = p.vWater + vbx;
      var vResUniform = Math.hypot(vxUniform, vby);

      // Parabolic landing: ∫0..1 4*vw*s*(1-s) ds = (2/3)*vw
      var avgWater = p.flowProfile === 'parabolic' ? (2 / 3) * p.vWater : p.vWater;
      var xLand = (avgWater + vbx) * T;
      var displacement = Math.hypot(xLand, p.riverWidth);

      // Analytic shortest displacement reference (for uniform current)
      var sMinTheory = p.riverWidth;
      var regimeTheory = 'perpendicular';
      if (p.vBoat < p.vWater - 1e-6) {
        sMinTheory = (p.vWater / p.vBoat) * p.riverWidth;
        regimeTheory = 'tangent';
      } else if (Math.abs(p.vBoat - p.vWater) <= 1e-6 && p.vWater > 0) {
        sMinTheory = Infinity;
        regimeTheory = 'equal_edge';
      }

      // Compute trajectory path length via 64 segments
      var segs = 64;
      var pathLen = 0;
      var pxPrev = 0;
      var pyPrev = 0;
      for (var i = 1; i <= segs; i += 1) {
        var u = i / segs;
        var wxInt = p.flowProfile === 'parabolic'
          ? p.vWater * (2 * u * u - (4 / 3) * u * u * u)
          : p.vWater * u;
        var px = T * (wxInt + vbx * u);
        var py = p.riverWidth * u;
        pathLen += Math.hypot(px - pxPrev, py - pyPrev);
        pxPrev = px;
        pyPrev = py;
      }

      return {
        params: p,
        headingDeg: resolved.headingDeg,
        thetaRad: thetaRad,
        regime: resolved.regime,
        regimeLabel: resolved.regimeLabel,
        regimeTheory: regimeTheory,
        vbx: vbx,
        vby: vby,
        duration: T,
        tMin: tMin,
        vxUniform: vxUniform,
        vResUniform: vResUniform,
        xLandUniform: xLandUniform,
        xLand: xLand,
        displacement: displacement,
        pathLength: pathLen,
        sMinTheory: sMinTheory,
        canReachOpposite: p.vBoat > p.vWater + 1e-6 || p.vWater < 1e-6
      };
    }

    function evalBoat(raw, tInput, overrideStrategy) {
      var meta = getBoatMeta(raw, overrideStrategy);
      var p = meta.params;
      var t = clamp(Number(tInput) || 0, 0, meta.duration);
      var u = meta.duration > 0 ? t / meta.duration : 0;
      var vwLocal = boatWaterSpeedAtU(u, p.vWater, p.flowProfile);
      var wxInt = p.flowProfile === 'parabolic'
        ? p.vWater * (2 * u * u - (4 / 3) * u * u * u)
        : p.vWater * u;
      var x = meta.duration * (wxInt + meta.vbx * u);
      var y = p.riverWidth * u;
      var vx = vwLocal + meta.vbx;
      var vy = meta.vby;
      var vRes = Math.hypot(vx, vy);
      var driftDeg = Math.atan2(x, Math.max(1e-6, y)) * RAD;
      var dotBvRes = meta.vbx * vx + meta.vby * vy;

      return {
        meta: meta,
        params: p,
        t: t,
        progress: u,
        x: x,
        y: y,
        vwLocal: vwLocal,
        vbx: meta.vbx,
        vby: meta.vby,
        vx: vx,
        vy: vy,
        vRes: vRes,
        driftDeg: driftDeg,
        dotBvRes: dotBvRes
      };
    }

    function sampleBoatPath(raw, steps, overrideStrategy) {
      var meta = getBoatMeta(raw, overrideStrategy);
      var n = Math.max(20, steps || 64);
      var pts = [];
      for (var i = 0; i <= n; i += 1) {
        pts.push(evalBoat(raw, (i / n) * meta.duration, overrideStrategy));
      }
      return { meta: meta, points: pts };
    }

    /* ==================== Module 3: Constrained Velocity ==================== */

    function sanitizeConstraintParams(raw) {
      var d = DEFAULTS.constraint;
      var s = raw || {};
      var scenario = s.scenario === 'carLift' || s.scenario === 'slidingRod' ? s.scenario : 'pullBoat';
      return {
        scenario: scenario,
        driveSpeed: pickNum(s.driveSpeed, d.driveSpeed, 1, 10),
        geomSize: pickNum(s.geomSize, d.geomSize, 4, 10),
        angleDeg: pickNum(s.angleDeg, d.angleDeg, 20, 74),
        showWrongDecomp: Boolean(s.showWrongDecomp),
        showCurve: s.showCurve !== false
      };
    }

    function getConstraintBounds(scenario) {
      if (scenario === 'slidingRod') {
        return { minDeg: 20, maxDeg: 74, increasingAngle: false };
      }
      if (scenario === 'carLift') {
        return { minDeg: 22, maxDeg: 74, increasingAngle: false };
      }
      return { minDeg: 22, maxDeg: 74, increasingAngle: true };
    }

    function getConstraintMeta(raw) {
      var p = sanitizeConstraintParams(raw);
      var b = getConstraintBounds(p.scenario);
      var H = p.geomSize;
      var vDrive = p.driveSpeed;
      var duration = 4.0;
      var L0 = 0;
      var Lmin = 0;
      var x0 = 0;
      var xMax = 0;

      if (p.scenario === 'pullBoat') {
        L0 = H / Math.sin(b.minDeg * DEG);
        Lmin = H / Math.sin(b.maxDeg * DEG);
        duration = (L0 - Lmin) / vDrive;
      } else if (p.scenario === 'carLift') {
        x0 = H / Math.tan(b.maxDeg * DEG);
        xMax = H / Math.tan(b.minDeg * DEG);
        duration = (xMax - x0) / vDrive;
      } else {
        x0 = H * Math.cos(b.maxDeg * DEG);
        xMax = H * Math.cos(b.minDeg * DEG);
        duration = (xMax - x0) / vDrive;
      }

      return {
        params: p,
        scenario: p.scenario,
        minDeg: b.minDeg,
        maxDeg: b.maxDeg,
        increasingAngle: b.increasingAngle,
        H: H,
        vDrive: vDrive,
        L0: L0,
        Lmin: Lmin,
        x0: x0,
        xMax: xMax,
        duration: Math.max(0.5, duration)
      };
    }

    function constraintAngleToTime(raw, angleDeg) {
      var meta = getConstraintMeta(raw);
      var aDeg = clamp(angleDeg, meta.minDeg, meta.maxDeg);
      var rad = aDeg * DEG;
      if (meta.scenario === 'pullBoat') {
        var L = meta.H / Math.sin(rad);
        return clamp((meta.L0 - L) / meta.vDrive, 0, meta.duration);
      }
      if (meta.scenario === 'carLift') {
        var x = meta.H / Math.tan(rad);
        return clamp((x - meta.x0) / meta.vDrive, 0, meta.duration);
      }
      var xB = meta.H * Math.cos(rad);
      return clamp((xB - meta.x0) / meta.vDrive, 0, meta.duration);
    }

    function evalConstraintAtAngle(raw, angleDeg) {
      return evalConstraint(raw, constraintAngleToTime(raw, angleDeg));
    }

    function evalConstraint(raw, tInput) {
      var meta = getConstraintMeta(raw);
      var t = clamp(Number(tInput) || 0, 0, meta.duration);
      var H = meta.H;
      var v = meta.vDrive;

      if (meta.scenario === 'pullBoat') {
        var L = Math.max(H / Math.sin(meta.maxDeg * DEG), meta.L0 - v * t);
        var x = Math.sqrt(Math.max(1e-6, L * L - H * H));
        var sinT = clamp(H / L, 0, 1);
        var cosT = clamp(x / L, 1e-4, 1);
        var thetaDeg = Math.asin(sinT) * RAD;
        var vObj = v / cosT;
        var vPar = v;
        var vPerp = v * (sinT / cosT);
        // Exact d²x/dt² magnitude = v0² * H² / x³ = v0² * sin³θ / (H * cos³θ)
        var aObj = (v * v * H * H) / (x * x * x);
        return {
          meta: meta,
          params: meta.params,
          t: t,
          progress: t / meta.duration,
          angleDeg: thetaDeg,
          angleRad: thetaDeg * DEG,
          x: x,
          y: 0,
          ropeLen: L,
          vDrive: v,
          vObj: vObj,
          vPar: vPar,
          vPerp: vPerp,
          aObj: aObj,
          formulaStr: 'v船 = v₀ / cosθ',
          stateLabel: 'θ 增大 → 加速且 a 增大',
          tensionRatio: null,
          weightState: null
        };
      }

      if (meta.scenario === 'carLift') {
        var xc = meta.x0 + v * t;
        var Lc = Math.hypot(xc, H);
        var cosA = clamp(xc / Lc, 0, 1);
        var sinA = clamp(H / Lc, 1e-4, 1);
        var alphaDeg = Math.asin(sinA) * RAD;
        var vA = v * cosA;
        var vPerpC = v * sinA;
        // Exact d(vCar * x / sqrt(x²+H²))/dt = vCar² * H² / L³ = vCar² * sin³α / H > 0
        var aA = (v * v * H * H) / (Lc * Lc * Lc);
        var tensionRatio = 1 + aA / G;
        return {
          meta: meta,
          params: meta.params,
          t: t,
          progress: t / meta.duration,
          angleDeg: alphaDeg,
          angleRad: alphaDeg * DEG,
          x: xc,
          y: H - (Lc - Math.hypot(meta.x0, H)) * 0.4,
          ropeLen: Lc,
          vDrive: v,
          vObj: vA,
          vPar: vA,
          vPerp: vPerpC,
          aObj: aA,
          formulaStr: 'vA = v车 cosα',
          stateLabel: '重物加速上升 · 超重',
          tensionRatio: tensionRatio,
          weightState: '超重'
        };
      }

      /* slidingRod */
      var xB = clamp(meta.x0 + v * t, meta.H * Math.cos(meta.maxDeg * DEG), meta.H * Math.cos(meta.minDeg * DEG));
      var yA = Math.sqrt(Math.max(1e-6, H * H - xB * xB));
      var cosR = clamp(xB / H, 0, 1);
      var sinR = clamp(yA / H, 1e-4, 1);
      var thetaR = Math.asin(sinR) * RAD;
      var vParR = v * cosR;
      var vAR = v * (cosR / sinR); // vB * cotθ
      // Exact d(vB * xB / sqrt(L²-xB²))/dt = vB² * L² / yA³
      var aAR = (v * v * H * H) / (yA * yA * yA);
      return {
        meta: meta,
        params: meta.params,
        t: t,
        progress: t / meta.duration,
        angleDeg: thetaR,
        angleRad: thetaR * DEG,
        x: xB,
        y: yA,
        ropeLen: H,
        vDrive: v,
        vObj: vAR,
        vPar: vParR,
        vPerp: v * sinR,
        vPerpA: vAR * cosR,
        aObj: aAR,
        formulaStr: 'vA = vB cotθ',
        stateLabel: 'A 端沿墙加速下滑',
        tensionRatio: null,
        weightState: null
      };
    }

    function sampleConstraintCurve(raw, steps) {
      var meta = getConstraintMeta(raw);
      var n = Math.max(24, steps || 60);
      var pts = [];
      for (var i = 0; i <= n; i += 1) {
        var ang = meta.minDeg + (i / n) * (meta.maxDeg - meta.minDeg);
        pts.push(evalConstraintAtAngle(raw, ang));
      }
      return { meta: meta, points: pts };
    }

    /* ==================== Module 4: Projectile & Incline ==================== */

    function sanitizeProjectileParams(raw) {
      var d = DEFAULTS.projectile;
      var s = raw || {};
      var mode = s.mode === 'incline' || s.mode === 'oblique' ? s.mode : 'flat';
      var inclineType = s.inclineType === 'hitPerpendicular' ? 'hitPerpendicular' : 'landOnIncline';
      return {
        mode: mode,
        inclineType: inclineType,
        v0: pickNum(s.v0, d.v0, 4, 25),
        heightM: pickNum(s.heightM, d.heightM, 5, 45),
        inclineDeg: pickNum(s.inclineDeg, d.inclineDeg, 15, 60),
        launchDeg: pickNum(s.launchDeg, d.launchDeg, 15, 80),
        strobeDt: pickNum(s.strobeDt, d.strobeDt, 0.2, 0.5),
        showProjections: s.showProjections !== false,
        showMidpoint: s.showMidpoint !== false,
        showStrobe: s.showStrobe !== false,
        showDeltaV: s.showDeltaV !== false,
        showCompareAngle: s.showCompareAngle !== false
      };
    }

    function getProjectileMeta(raw) {
      var p = sanitizeProjectileParams(raw);
      var v0 = p.v0;

      if (p.mode === 'incline') {
        var betaRad = p.inclineDeg * DEG;
        var tanB = Math.tan(betaRad);
        var cosB = Math.cos(betaRad);
        var sinB = Math.sin(betaRad);

        if (p.inclineType === 'hitPerpendicular') {
          var Tperp = v0 / (G * tanB);
          var xHit = v0 * Tperp;
          var yDropHit = 0.5 * G * Tperp * Tperp;
          var vyHit = v0 / tanB;
          var vHit = v0 / sinB;
          return {
            params: p,
            mode: 'incline',
            inclineType: 'hitPerpendicular',
            duration: Tperp,
            xLand: xHit,
            yDropLand: yDropHit,
            yStart: Math.max(yDropHit * 1.18, yDropHit + 2),
            betaRad: betaRad,
            betaDeg: p.inclineDeg,
            vyLand: vyHit,
            vLand: vHit,
            alphaLandDeg: 90 - p.inclineDeg,
            tMaxDist: null,
            dMax: null,
            slantL: null
          };
        }

        /* landOnIncline */
        var Tincl = (2 * v0 * tanB) / G;
        var xLandI = v0 * Tincl;
        var yDropI = 0.5 * G * Tincl * Tincl;
        var slantL = xLandI / cosB;
        var tMaxDist = Tincl / 2;
        var dMax = (v0 * v0 * sinB * tanB) / (2 * G);
        var alphaLandDeg = Math.atan(2 * tanB) * RAD;
        return {
          params: p,
          mode: 'incline',
          inclineType: 'landOnIncline',
          duration: Tincl,
          xLand: xLandI,
          yDropLand: yDropI,
          yStart: yDropI,
          betaRad: betaRad,
          betaDeg: p.inclineDeg,
          vyLand: G * Tincl,
          vLand: Math.hypot(v0, G * Tincl),
          alphaLandDeg: alphaLandDeg,
          tMaxDist: tMaxDist,
          dMax: dMax,
          slantL: slantL
        };
      }

      if (p.mode === 'oblique') {
        var launchRad = p.launchDeg * DEG;
        var vx0 = v0 * Math.cos(launchRad);
        var vy0 = v0 * Math.sin(launchRad);
        var tApex = vy0 / G;
        var Tobl = 2 * tApex;
        var hMax = (vy0 * vy0) / (2 * G);
        var range = (v0 * v0 * Math.sin(2 * launchRad)) / G;
        var compDeg = 90 - p.launchDeg;
        var compRad = compDeg * DEG;
        var compT = (2 * v0 * Math.sin(compRad)) / G;
        var compHMax = (v0 * Math.sin(compRad)) * (v0 * Math.sin(compRad)) / (2 * G);
        return {
          params: p,
          mode: 'oblique',
          duration: Tobl,
          vx0: vx0,
          vy0: vy0,
          tApex: tApex,
          hMax: hMax,
          range: range,
          compDeg: compDeg,
          compT: compT,
          compHMax: compHMax,
          yStart: 0
        };
      }

      /* flat */
      var Tflat = Math.sqrt((2 * p.heightM) / G);
      var rangeFlat = v0 * Tflat;
      var vyEnd = G * Tflat;
      var vEnd = Math.hypot(v0, vyEnd);
      var alphaEndDeg = Math.atan2(vyEnd, v0) * RAD;
      var thetaEndDeg = Math.atan2(p.heightM, Math.max(1e-6, rangeFlat)) * RAD;
      return {
        params: p,
        mode: 'flat',
        duration: Tflat,
        range: rangeFlat,
        yStart: p.heightM,
        vyLand: vyEnd,
        vLand: vEnd,
        alphaLandDeg: alphaEndDeg,
        thetaLandDeg: thetaEndDeg
      };
    }

    function evalProjectile(raw, tInput) {
      var meta = getProjectileMeta(raw);
      var p = meta.params;
      var t = clamp(Number(tInput) || 0, 0, meta.duration);

      if (meta.mode === 'oblique') {
        var xO = meta.vx0 * t;
        var yO = Math.max(0, meta.vy0 * t - 0.5 * G * t * t);
        var vxO = meta.vx0;
        var vyO = meta.vy0 - G * t; // y-up
        var vO = Math.hypot(vxO, vyO);
        var cosG = vO > 1e-6 ? clamp(-vyO / vO, -1, 1) : 0; // dot(v, g) / (|v|g)
        var gravAngleDeg = Math.acos(cosG) * RAD;
        var trendO = Math.abs(vyO) < 0.08 ? '最小速率（最高点）' : vyO > 0 ? '钝角 · 速率减小' : '锐角 · 速率增大';
        return {
          meta: meta,
          params: p,
          t: t,
          progress: meta.duration > 0 ? t / meta.duration : 0,
          x: xO,
          yAlt: yO,
          yDrop: -yO,
          vx: vxO,
          vy: vyO,
          speed: vO,
          gravAngleDeg: gravAngleDeg,
          trendLabel: trendO,
          tanAlpha: vxO > 1e-6 ? Math.abs(vyO) / vxO : 0,
          alphaDeg: Math.atan2(Math.abs(vyO), Math.max(1e-6, vxO)) * RAD,
          tanTheta: xO > 1e-6 ? yO / xO : 0,
          thetaDeg: Math.atan2(yO, Math.max(1e-6, xO)) * RAD,
          midpointX: xO / 2
        };
      }

      /* flat & incline share horizontal launch */
      var x = p.v0 * t;
      var yDrop = 0.5 * G * t * t;
      var yAlt = meta.yStart - yDrop;
      var vx = p.v0;
      var vyDown = G * t;
      var speed = Math.hypot(vx, vyDown);
      var tanAlpha = vyDown / vx;
      var alphaDeg = Math.atan(tanAlpha) * RAD;
      var tanTheta = x > 1e-6 ? yDrop / x : 0;
      var thetaDeg = Math.atan(tanTheta) * RAD;
      // Backward velocity extension line hits y = yStart at exact midpoint x - yDrop / tanAlpha = x / 2
      var midpointX = tanAlpha > 1e-6 ? x - yDrop / tanAlpha : 0;

      return {
        meta: meta,
        params: p,
        t: t,
        progress: meta.duration > 0 ? t / meta.duration : 0,
        x: x,
        yDrop: yDrop,
        yAlt: yAlt,
        vx: vx,
        vy: -vyDown, // y-up velocity component
        vyDown: vyDown,
        speed: speed,
        tanAlpha: tanAlpha,
        alphaDeg: alphaDeg,
        tanTheta: tanTheta,
        thetaDeg: thetaDeg,
        midpointX: midpointX
      };
    }

    function sampleProjectilePath(raw, steps) {
      var meta = getProjectileMeta(raw);
      var n = Math.max(24, steps || 80);
      var pts = [];
      for (var i = 0; i <= n; i += 1) {
        pts.push(evalProjectile(raw, (i / n) * meta.duration));
      }
      return { meta: meta, points: pts };
    }

    function getStrobeTimes(raw) {
      var meta = getProjectileMeta(raw);
      var dt = meta.params.strobeDt;
      var list = [0];
      for (var k = 1; k * dt <= meta.duration + 1e-6; k += 1) {
        var tk = k * dt;
        if (tk <= meta.duration + 1e-6) {
          list.push(Math.min(meta.duration, tk));
        }
      }
      return list;
    }

    function getModuleDuration(tabId, state) {
      if (tabId === 'condition') return getConditionMeta(state.condition).duration;
      if (tabId === 'boat') return getBoatMeta(state.boat).duration;
      if (tabId === 'constraint') return getConstraintMeta(state.constraint).duration;
      if (tabId === 'projectile') return getProjectileMeta(state.projectile).duration;
      return 3.0;
    }

    return Object.freeze({
      G: G,
      DEG: DEG,
      RAD: RAD,
      DEFAULTS: DEFAULTS,
      clamp: clamp,
      sanitizeConditionParams: sanitizeConditionParams,
      getConditionMeta: getConditionMeta,
      evalCondition: evalCondition,
      sampleConditionPath: sampleConditionPath,
      sanitizeBoatParams: sanitizeBoatParams,
      resolveBoatStrategyHeading: resolveBoatStrategyHeading,
      boatWaterSpeedAtU: boatWaterSpeedAtU,
      getBoatMeta: getBoatMeta,
      evalBoat: evalBoat,
      sampleBoatPath: sampleBoatPath,
      sanitizeConstraintParams: sanitizeConstraintParams,
      getConstraintBounds: getConstraintBounds,
      getConstraintMeta: getConstraintMeta,
      constraintAngleToTime: constraintAngleToTime,
      evalConstraintAtAngle: evalConstraintAtAngle,
      evalConstraint: evalConstraint,
      sampleConstraintCurve: sampleConstraintCurve,
      sanitizeProjectileParams: sanitizeProjectileParams,
      getProjectileMeta: getProjectileMeta,
      evalProjectile: evalProjectile,
      sampleProjectilePath: sampleProjectilePath,
      getStrobeTimes: getStrobeTimes,
      getModuleDuration: getModuleDuration
    });
  }
);
