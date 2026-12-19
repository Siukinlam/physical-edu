/**
 * Module 4 View Renderer: Projectile Motion & Inclined Plane Models.
 * Modes:
 *   flat    - Horizontal projectile with simultaneous x/y projections, strobe dots, backward midpoint extension.
 *   incline - Land on incline (t = T/2 max distance + parallel landing comparison) OR hit incline perpendicularly (90°).
 *   oblique - Symmetric oblique launch with apex check (v ≠ 0, a = g), g-v angle badge & complementary-angle comparison.
 * Right card: Δv = gΔt Velocity Vector Triangle fan showing constant vx and equal vertical increments.
 * Classic <script defer> UMD attaching to window.EduCmLab.Views.projectile.
 */
(function (root, factory) {
  var api = factory(
    root && root.EduCmLab ? root.EduCmLab.Physics : null,
    root && root.EduWaveLab ? root.EduWaveLab.CanvasUtils : null
  );
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.EduCmLab = root.EduCmLab || {};
    root.EduCmLab.Views = root.EduCmLab.Views || {};
    root.EduCmLab.Views.projectile = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function (PhysicsDep, CUDep) {
    'use strict';

    var CANVAS_ID = 'canvas-cm-projectile';
    var FONT_UI = '"PingFang SC", "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif';
    var FONT_MATH = '"STIX Two Text", "Cambria Math", "Times New Roman", Georgia, serif';

    function getDeps() {
      var g = typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null;
      return {
        P: PhysicsDep || (g && g.EduCmLab ? g.EduCmLab.Physics : null),
        CU: CUDep || (g && g.EduWaveLab ? g.EduWaveLab.CanvasUtils : null)
      };
    }

    function roundedRect(ctx, x, y, w, h, r) {
      var rad = Math.max(0, Math.min(r, w / 2, h / 2));
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.arcTo(x + w, y, x + w, y + h, rad);
      ctx.arcTo(x + w, y + h, x, y + h, rad);
      ctx.arcTo(x, y + h, x, y, rad);
      ctx.arcTo(x, y, x + w, y, rad);
      ctx.closePath();
    }

    function drawPanelCard(ctx, rect, title, subtitle) {
      ctx.save();
      roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.stroke();

      if (title) {
        ctx.fillStyle = '#1E293B';
        ctx.font = '700 12px ' + FONT_UI;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(title, rect.x + 13, rect.y + 10);
      }
      if (subtitle) {
        ctx.fillStyle = '#64748B';
        ctx.font = '500 10.5px ' + FONT_UI;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'top';
        ctx.fillText(subtitle, rect.x + rect.w - 13, rect.y + 11);
      }
      ctx.restore();
    }

    function drawBadge(ctx, text, cx, cy, bg, fg, border) {
      ctx.save();
      ctx.font = '600 10.5px ' + FONT_UI;
      var tw = ctx.measureText(text).width;
      var bw = tw + 12;
      var bh = 19;
      roundedRect(ctx, cx - bw / 2, cy - bh / 2, bw, bh, 5);
      ctx.fillStyle = bg;
      ctx.fill();
      if (border) {
        ctx.strokeStyle = border;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.fillStyle = fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, cx, cy + 0.5);
      ctx.restore();
    }

    function drawRightAngle(ctx, ox, oy, ux, uy, vx, vy, size, color) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(ox + ux * size, oy + uy * size);
      ctx.lineTo(ox + (ux + vx) * size, oy + (uy + vy) * size);
      ctx.lineTo(ox + vx * size, oy + vy * size);
      ctx.stroke();
      ctx.restore();
    }

    function computeLayout(W, H) {
      var compact = W < 620;
      var pad = compact ? 10 : 14;
      var gap = compact ? 10 : 12;
      if (compact) {
        var topH = Math.round((H - pad * 2 - gap) * 0.62);
        return {
          compact: true,
          leftRect: { x: pad, y: pad, w: W - pad * 2, h: topH },
          rightTop: { x: pad, y: pad + topH + gap, w: W - pad * 2, h: H - pad * 2 - gap - topH },
          rightBot: null
        };
      }
      var availW = W - pad * 2 - gap;
      var leftW = Math.round(availW * 0.66);
      var rightW = availW - leftW;
      var fullH = H - pad * 2;
      var rtH = Math.round((fullH - gap) * 0.66);
      return {
        compact: false,
        leftRect: { x: pad, y: pad, w: leftW, h: fullH },
        rightTop: { x: pad + leftW + gap, y: pad, w: rightW, h: rtH },
        rightBot: { x: pad + leftW + gap, y: pad + rtH + gap, w: rightW, h: fullH - gap - rtH }
      };
    }

    function drawDeltaVTriangle(ctx, rect, meta, ev, P, CU) {
      var vx = meta.mode === 'oblique' ? meta.vx0 : meta.params.v0;
      var vyStart = meta.mode === 'oblique' ? meta.vy0 : 0; // y-up
      var vyEnd = vyStart - P.G * meta.duration;
      var maxYUp = Math.max(2, vyStart + 2);
      var maxYDown = Math.max(4, -vyEnd + 2);
      var padL = 24;
      var padR = 32;
      var topY = rect.y + 42;
      var botY = rect.y + rect.h - 24;
      var wAvail = Math.max(60, rect.w - padL - padR);
      var hAvail = Math.max(70, botY - topY);

      var scale = Math.min(wAvail / Math.max(4, vx * 1.15), hAvail / (maxYUp + maxYDown));
      var ox = rect.x + padL;
      var oy = topY + maxYUp * scale;

      // Vertical tip locus line (constant vx!)
      var xTip = ox + vx * scale;
      CU.drawDashedGuide(ctx, xTip, topY, xTip, botY, { color: '#CBD5E1', dash: [4, 4], lineWidth: 1.3 });
      CU.drawDashedGuide(ctx, ox, oy, xTip + 8, oy, { color: '#E2E8F0', dash: [3, 3], lineWidth: 1.1 });

      // Strobe velocity fan
      var nSteps = 4;
      for (var i = 0; i <= nSteps; i += 1) {
        var ti = (i / nSteps) * meta.duration;
        var vyi = vyStart - P.G * ti;
        var yTip = oy - vyi * scale;
        ctx.save();
        ctx.strokeStyle = i === 0 ? '#64748B' : 'rgba(37, 99, 235, 0.28)';
        ctx.lineWidth = i === 0 ? 1.8 : 1.2;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(xTip, yTip);
        ctx.stroke();
        ctx.fillStyle = '#0284C7';
        ctx.beginPath();
        ctx.arc(xTip, yTip, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Live velocity arrow
      var curVy = meta.mode === 'oblique' ? ev.vy : -ev.vyDown;
      var curTipY = oy - curVy * scale;
      CU.drawArrow(ctx, ox, oy, xTip, oy, { color: '#059669', lineWidth: 1.8, headLength: 6 });
      CU.drawArrow(ctx, ox, oy, xTip, curTipY, { color: '#2563EB', lineWidth: 2.5, headLength: 8 });
      // Δv downward arrow from v0 tip to current tip
      var y0Tip = oy - vyStart * scale;
      if (Math.abs(curTipY - y0Tip) > 8) {
        CU.drawArrow(ctx, xTip + 4, y0Tip, xTip + 4, curTipY, { color: '#DC2626', lineWidth: 2.1, headLength: 7 });
        ctx.save();
        ctx.fillStyle = '#B91C1C';
        ctx.font = '600 10px ' + FONT_UI;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('Δv', xTip + 9, (y0Tip + curTipY) / 2);
        ctx.restore();
      }

      ctx.save();
      ctx.fillStyle = '#047857';
      ctx.font = '600 10px ' + FONT_UI;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('vx 恒定 = ' + vx.toFixed(1), (ox + xTip) / 2, oy - 5);
      ctx.fillStyle = '#475569';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('相等 Δt 内速度增量 Δv = gΔt 恒竖直向下', rect.x + rect.w / 2, rect.y + rect.h - 17);
      ctx.restore();
    }

    function drawSummaryBox(ctx, rect, meta, ev) {
      ctx.save();
      ctx.font = '600 11px ' + FONT_UI;
      ctx.fillStyle = '#334155';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      var x = rect.x + 14;
      var y = rect.y + 34;
      var lines = [];
      if (meta.mode === 'flat') {
        lines.push('总飞行时间 T = √(2h/g) = ' + meta.duration.toFixed(2) + ' s');
        lines.push('速度偏角 tanα = ' + ev.tanAlpha.toFixed(2) + '（= 2 × ' + ev.tanTheta.toFixed(2) + '）');
        lines.push('反向延长交点 x = ' + ev.midpointX.toFixed(2) + ' m（总水平 ' + ev.x.toFixed(2) + ' m）');
      } else if (meta.mode === 'incline' && meta.inclineType === 'landOnIncline') {
        lines.push('落点时间 T = 2v₀tanβ/g = ' + meta.duration.toFixed(2) + ' s');
        lines.push('最远点时刻 T/2 = ' + meta.tMaxDist.toFixed(2) + ' s（v ∥ 斜面）');
        lines.push('落点偏角 α = ' + meta.alphaLandDeg.toFixed(1) + '°（与 v₀ 无关！）');
      } else if (meta.mode === 'incline') {
        lines.push('正撞时间 t = v₀/(g·tanβ) = ' + meta.duration.toFixed(2) + ' s');
        lines.push('撞击竖直分速 vy = ' + meta.vyLand.toFixed(2) + ' m/s');
        lines.push('撞击合速度 v = v₀/sinβ = ' + meta.vLand.toFixed(2) + ' m/s');
      } else {
        lines.push('最高点时刻 t = ' + meta.tApex.toFixed(2) + ' s，最大高度 ' + meta.hMax.toFixed(2) + ' m');
        lines.push('射程 R = ' + meta.range.toFixed(2) + ' m（互补角 ' + meta.compDeg.toFixed(0) + '° 同射程）');
        lines.push('重力与速度夹角：' + ev.gravAngleDeg.toFixed(0) + '° · ' + ev.trendLabel);
      }
      lines.forEach(function (line, idx) {
        ctx.fillText(line, x, y + idx * 21);
      });
      ctx.restore();
    }

    function render(canvas, state, options) {
      var deps = getDeps();
      var P = deps.P;
      var CU = deps.CU;
      if (!canvas || !P || !CU) return;
      var opts = options || {};
      var setup = CU.setupHiDPICanvas(canvas, opts.layout || {});
      if (!setup || !setup.ctx || setup.skipped || setup.cssWidth <= 0 || setup.cssHeight <= 0) return;

      var ctx = setup.ctx;
      var W = setup.cssWidth;
      var H = setup.cssHeight;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 0, W, H);

      var layout = computeLayout(W, H);
      var sample = P.sampleProjectilePath(state.projectile, 80);
      var meta = sample.meta;
      var p = meta.params;
      var ev = P.evalProjectile(state.projectile, state.t);

      var modeTitles = {
        flat: '平抛运动 · 等时分运动与中点推论',
        incline: meta.inclineType === 'hitPerpendicular' ? '斜面平抛 · 垂直撞击斜面（90° 正撞）' : '斜面平抛 · 顺斜面落点与最远点',
        oblique: '斜抛运动 · 匀变速曲线与互补角同射程'
      };
      drawPanelCard(ctx, layout.leftRect, modeTitles[meta.mode], 'g = ' + P.G + ' m/s²');
      drawPanelCard(ctx, layout.rightTop, '速度矢量三角形 Δv = gΔt', '水平 vx 恒定');
      if (layout.rightBot) {
        drawPanelCard(ctx, layout.rightBot, '核心推论与实时校验', '');
      }

      /* ---- Left Trajectory Arena ---- */
      var lr = layout.leftRect;
      var plot = {
        x: lr.x + 48,
        y: lr.y + 48,
        w: lr.w - 72,
        h: lr.h - 90
      };

      var maxXWorld, maxYWorld;
      if (meta.mode === 'oblique') {
        maxXWorld = Math.max(meta.range, (p.v0 * p.v0) / P.G * 0.9) * 1.06;
        maxYWorld = Math.max(meta.hMax, meta.compHMax) * 1.18;
      } else if (meta.mode === 'incline') {
        maxXWorld = Math.max(6, meta.xLand) * 1.14;
        maxYWorld = Math.max(6, meta.yStart) * 1.14;
      } else {
        maxXWorld = Math.max(6, meta.range) * 1.08;
        maxYWorld = Math.max(5, meta.yStart) * 1.12;
      }

      var scale = Math.min(plot.w / maxXWorld, plot.h / maxYWorld);
      var ox = plot.x + 8;
      var groundY = plot.y + plot.h - 6;
      var toSX = function (xw) { return ox + xw * scale; };
      var toSY = function (yw) { return groundY - yw * scale; };

      CU.drawGrid(ctx, { x: ox, y: groundY - maxYWorld * scale, w: maxXWorld * scale, h: maxYWorld * scale }, 6, 5, { color: '#F1F5F9', lineWidth: 1 });

      // Ground / Axes
      ctx.save();
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ox, groundY);
      ctx.lineTo(ox + maxXWorld * scale, groundY);
      ctx.moveTo(ox, groundY);
      ctx.lineTo(ox, groundY - maxYWorld * scale);
      ctx.stroke();

      // Axis labels
      ctx.fillStyle = '#64748B';
      ctx.font = '500 10px ' + FONT_UI;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText('x = ' + (maxXWorld / 1.08).toFixed(0) + ' m', ox + maxXWorld * scale, groundY + 5);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText('y', ox - 8, groundY - maxYWorld * scale + 6);

      // Mode-specific geometry
      var y0S = toSY(meta.yStart);
      if (meta.mode === 'flat') {
        // Launch platform ledge
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(ox - 26, y0S, 26, groundY - y0S);
        ctx.strokeStyle = '#64748B';
        ctx.strokeRect(ox - 26, y0S, 26, groundY - y0S);
        // Top reference line
        CU.drawDashedGuide(ctx, ox, y0S, toSX(meta.range), y0S, { color: '#CBD5E1', dash: [4, 4] });
        if (p.showProjections) {
          var projX = toSX(ev.x);
          var projY = toSY(ev.yAlt);
          CU.drawDashedGuide(ctx, projX, y0S, projX, projY, { color: '#059669', dash: [3, 3], lineWidth: 1.2 });
          CU.drawDashedGuide(ctx, ox, projY, projX, projY, { color: '#D97706', dash: [3, 3], lineWidth: 1.2 });
          CU.drawParticle(ctx, projX, y0S, { radius: 4.5, fill: '#059669', stroke: '#FFFFFF', strokeWidth: 1.6 });
          CU.drawParticle(ctx, ox, projY, { radius: 4.5, fill: '#D97706', stroke: '#FFFFFF', strokeWidth: 1.6 });
        }
      } else if (meta.mode === 'incline' && meta.inclineType === 'landOnIncline') {
        // Downward incline triangle from (0, yStart) to (xLand, 0)
        ctx.beginPath();
        ctx.moveTo(ox, y0S);
        ctx.lineTo(toSX(meta.xLand * 1.06), toSY(Math.max(-1, meta.yStart - meta.xLand * 1.06 * Math.tan(meta.betaRad))));
        ctx.lineTo(ox, groundY);
        ctx.closePath();
        ctx.fillStyle = '#F1F5F9';
        ctx.fill();
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Compare trajectory at 0.72 * v0 launched from the EXACT SAME top of incline (0, meta.yStart)
        if (p.showCompareAngle) {
          var compParams = Object.assign({}, p, { v0: p.v0 * 0.72 });
          var compSample = P.sampleProjectilePath(compParams, 48);
          var compPts = compSample.points.map(function (pt) { return [toSX(pt.x), toSY(meta.yStart - pt.yDrop)]; });
          CU.drawCurve(ctx, compPts, { color: 'rgba(124, 58, 237, 0.58)', lineWidth: 1.7, dash: [4, 4] });
          var endC = compSample.points[compSample.points.length - 1];
          var ecX = toSX(endC.x);
          var ecY = toSY(meta.yStart - endC.yDrop);
          var ecLen = 40;
          CU.drawParticle(ctx, ecX, ecY, { radius: 4, fill: '#FFFFFF', stroke: '#7C3AED', strokeWidth: 1.8 });
          CU.drawArrow(ctx, ecX, ecY, ecX + (endC.vx / endC.speed) * ecLen, ecY + (endC.vyDown / endC.speed) * ecLen, { color: '#7C3AED', lineWidth: 2.2, headLength: 8, label: '0.72v₀', labelPos: 'end', labelSide: 'right', labelOffset: 10 });
        }

        // Max distance marker at t = T/2 (velocity parallel to incline!)
        var maxEv = P.evalProjectile(state.projectile, meta.tMaxDist);
        var mxS = toSX(maxEv.x);
        var myS = toSY(maxEv.yAlt);
        CU.drawParticle(ctx, mxS, myS, { radius: 4.5, fill: '#FFFFFF', stroke: '#D97706', strokeWidth: 2 });
        ctx.fillStyle = '#B45309';
        ctx.font = '600 10px ' + FONT_UI;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText('T/2 最远点 (v ∥ 斜面)', mxS + 6, myS - 5);
      } else if (meta.mode === 'incline' && meta.inclineType === 'hitPerpendicular') {
        // Upward sloping incline passing through (xHit, yStart - yDropHit)
        var hitYAlt = meta.yStart - meta.yDropLand;
        var tanB = Math.tan(meta.betaRad);
        var xBot = Math.max(meta.xLand * 0.35, meta.xLand - hitYAlt / tanB);
        var yBot = hitYAlt - (meta.xLand - xBot) * tanB;
        var xTop = meta.xLand * 1.12;
        var yTop = hitYAlt + (xTop - meta.xLand) * tanB;
        ctx.beginPath();
        ctx.moveTo(toSX(xBot), toSY(yBot));
        ctx.lineTo(toSX(xTop), toSY(yTop));
        ctx.lineTo(toSX(xTop), groundY);
        ctx.lineTo(toSX(xBot), groundY);
        ctx.closePath();
        ctx.fillStyle = '#F1F5F9';
        ctx.fill();
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(toSX(xBot), toSY(yBot));
        ctx.lineTo(toSX(xTop), toSY(yTop));
        ctx.stroke();

        // Crisp 90° perpendicular impact indicator
        var hsx = toSX(meta.xLand);
        var hsy = toSY(hitYAlt);
        drawRightAngle(ctx, hsx, hsy, -Math.cos(meta.betaRad), Math.sin(meta.betaRad), -Math.sin(meta.betaRad), -Math.cos(meta.betaRad), 11, '#DC2626');
        drawBadge(ctx, '90° 正撞', hsx - 54, hsy - 28, '#FEF2F2', '#B91C1C', '#FECACA');
      } else if (meta.mode === 'oblique' && p.showCompareAngle) {
        // Complementary angle ghost trajectory (90° - θ) lands at identical range R!
        var compO = Object.assign({}, p, { launchDeg: meta.compDeg });
        var compOS = P.sampleProjectilePath(compO, 60);
        var compOPts = compOS.points.map(function (pt) { return [toSX(pt.x), toSY(pt.yAlt)]; });
        CU.drawCurve(ctx, compOPts, { color: 'rgba(124,58,237,0.45)', lineWidth: 1.6, dash: [5, 5] });
        var apexC = P.evalProjectile(compO, compOS.meta.tApex);
        ctx.fillStyle = '#6D28D9';
        ctx.font = '600 10px ' + FONT_UI;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText('互补角 ' + meta.compDeg.toFixed(0) + '°（同射程）', toSX(apexC.x), toSY(apexC.yAlt) - 5);
      }

      // Predicted full arc
      var fullPts = sample.points.map(function (pt) { return [toSX(pt.x), toSY(pt.yAlt)]; });
      CU.drawCurve(ctx, fullPts, { color: 'rgba(37, 99, 235, 0.34)', lineWidth: 1.8, dash: [5, 5] });

      // Traveled arc
      var travPts = [];
      for (var i = 0; i < sample.points.length; i += 1) {
        if (sample.points[i].t <= ev.t + 1e-6) {
          travPts.push([toSX(sample.points[i].x), toSY(sample.points[i].yAlt)]);
        }
      }
      var ballSX = toSX(ev.x);
      var ballSY = toSY(ev.yAlt);
      travPts.push([ballSX, ballSY]);
      CU.drawCurve(ctx, travPts, { color: '#059669', lineWidth: 2.8 });

      // Strobe dots (flat mode)
      if (meta.mode === 'flat' && p.showStrobe) {
        var strobeTimes = P.getStrobeTimes(state.projectile);
        for (var si = 1; si < strobeTimes.length; si += 1) {
          var st = strobeTimes[si];
          if (st > ev.t + 1e-6) break;
          var sev = P.evalProjectile(state.projectile, st);
          CU.drawParticle(ctx, toSX(sev.x), toSY(sev.yAlt), { radius: 3.4, fill: '#FFFFFF', stroke: '#059669', strokeWidth: 1.6 });
        }
      }

      // Backward velocity extension line -> exact horizontal midpoint (flat mode)
      if (meta.mode === 'flat' && p.showMidpoint && ev.t > 0.08) {
        var midSX = toSX(ev.midpointX);
        CU.drawDashedGuide(ctx, ballSX, ballSY, midSX, y0S, { color: '#D97706', dash: [5, 4], lineWidth: 1.8 });
        CU.drawParticle(ctx, midSX, y0S, { radius: 4.8, fill: '#FEF3C7', stroke: '#D97706', strokeWidth: 2 });
        drawBadge(ctx, '中点 x/2', midSX, y0S - 18, '#FFFBEB', '#B45309', '#FCD34D');
        // Displacement chord from launch to ball
        CU.drawDashedGuide(ctx, ox, y0S, ballSX, ballSY, { color: 'rgba(100,116,139,0.5)', dash: [3, 3], lineWidth: 1.3 });
      }

      // Apex badge in oblique mode
      if (meta.mode === 'oblique') {
        var axS = toSX(meta.vx0 * meta.tApex);
        var ayS = toSY(meta.hMax);
        CU.drawParticle(ctx, axS, ayS, { radius: 4.2, fill: '#FFFFFF', stroke: '#D97706', strokeWidth: 2 });
        ctx.fillStyle = '#B45309';
        ctx.font = '600 10px ' + FONT_UI;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText('最高点 v≠0, a=g', axS, ayS - 7);
      }

      // Instantaneous velocity vector (vx, vy, v)
      var vLen = 52;
      var vux = ev.vx / Math.max(0.1, ev.speed);
      var vuy = -(meta.mode === 'oblique' ? ev.vy : -ev.vyDown) / Math.max(0.1, ev.speed);
      CU.drawArrow(ctx, ballSX, ballSY, ballSX + vux * vLen, ballSY + vuy * vLen, {
        color: '#2563EB',
        lineWidth: 2.5,
        headLength: 8,
        label: 'v',
        labelPos: 'end',
        labelSide: 'top',
        labelOffset: 10
      });
      // Gravity arrow mg in oblique mode
      if (meta.mode === 'oblique') {
        CU.drawArrow(ctx, ballSX, ballSY, ballSX, ballSY + 34, { color: '#DC2626', lineWidth: 2.0, headLength: 7, label: 'G', labelPos: 'end', labelSide: 'right', labelOffset: 10 });
      }

      // Projectile ball
      CU.drawParticle(ctx, ballSX, ballSY, {
        radius: 6.5,
        fill: '#0F172A',
        stroke: '#FFFFFF',
        strokeWidth: 2.2,
        halo: true,
        haloColor: 'rgba(15,23,42,0.16)',
        haloPad: 6
      });

      drawBadge(
        ctx,
        '蓝：合速度 v   绿：实际轨迹   ' + (meta.mode === 'flat' ? '橙：中点延长线' : meta.mode === 'oblique' ? '红：重力 G' : meta.inclineType === 'hitPerpendicular' ? '红：90° 正撞标记' : '紫：不同初速对比'),
        lr.x + lr.w / 2,
        lr.y + lr.h - 17,
        '#F8FAFC',
        '#475569',
        '#CBD5E1'
      );
      ctx.restore();

      /* ---- Right Δv vector triangle + summary ---- */
      drawDeltaVTriangle(ctx, layout.rightTop, meta, ev, P, CU);
      if (layout.rightBot) {
        drawSummaryBox(ctx, layout.rightBot, meta, ev);
      }
    }

    return Object.freeze({
      CANVAS_ID: CANVAS_ID,
      render: render,
      handlePointerDown: function () { return false; },
      handlePointerMove: function () { return { cursor: 'default' }; },
      handlePointerUp: function () { return false; },
      isDragging: function () { return false; }
    });
  }
);
