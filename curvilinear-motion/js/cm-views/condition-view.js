/**
 * Module 1 View Renderer: Condition of Curvilinear Motion, Concave Side & Tangential/Normal Force.
 * Left card: Trajectory arena with predicted/traveled arc, concave clamping wedge, velocity/force vectors,
 *            F_τ & F_n orthogonal decomposition, angle arc θ(F, v), and draggable F tip (constantForce mode).
 * Right card: Synchronized v(t) curve (highlighting v_min turning point when α0 > 90°) + decomposition diagram.
 * Classic <script defer> UMD attaching to window.EduCmLab.Views.condition.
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
    root.EduCmLab.Views.condition = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function (PhysicsDep, CUDep) {
    'use strict';

    var CANVAS_ID = 'canvas-cm-condition';
    var FONT_UI = '"PingFang SC", "Noto Sans SC", "Microsoft YaHei", system-ui, sans-serif';
    var FONT_MATH = '"STIX Two Text", "Cambria Math", "Times New Roman", Georgia, serif';
    var lastGeo = null;
    var dragging = false;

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

    function computeLayout(W, H) {
      var compact = W < 620;
      var pad = compact ? 10 : 14;
      var gap = compact ? 10 : 12;
      if (compact) {
        var topH = Math.round((H - pad * 2 - gap) * 0.62);
        var botH = H - pad * 2 - gap - topH;
        return {
          compact: true,
          leftRect: { x: pad, y: pad, w: W - pad * 2, h: topH },
          rightTop: { x: pad, y: pad + topH + gap, w: W - pad * 2, h: botH },
          rightBot: null
        };
      }
      var availW = W - pad * 2 - gap;
      var leftW = Math.round(availW * 0.635);
      var rightW = availW - leftW;
      var fullH = H - pad * 2;
      var rtH = Math.round((fullH - gap) * 0.53);
      var rbH = fullH - gap - rtH;
      return {
        compact: false,
        leftRect: { x: pad, y: pad, w: leftW, h: fullH },
        rightTop: { x: pad + leftW + gap, y: pad, w: rightW, h: rtH },
        rightBot: { x: pad + leftW + gap, y: pad + rtH + gap, w: rightW, h: rbH }
      };
    }

    function makeWorldTransform(points, plotRect, extraPad) {
      var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (var i = 0; i < points.length; i += 1) {
        var pt = points[i];
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
      }
      var spanX = Math.max(4, maxX - minX);
      var spanY = Math.max(4, maxY - minY);
      var padFrac = extraPad || 0.24;
      minX -= spanX * padFrac * 0.7;
      maxX += spanX * padFrac * 0.9;
      minY -= spanY * padFrac * 0.9;
      maxY += spanY * padFrac * 0.85;
      var scale = Math.min(plotRect.w / (maxX - minX), plotRect.h / (maxY - minY));
      var midX = (minX + maxX) / 2;
      var midY = (minY + maxY) / 2;
      var cx = plotRect.x + plotRect.w / 2;
      var cy = plotRect.y + plotRect.h / 2;
      return {
        scale: scale,
        toSX: function (x) { return cx + (x - midX) * scale; },
        toSY: function (y) { return cy - (y - midY) * scale; },
        toWX: function (sx) { return midX + (sx - cx) / scale; },
        toWY: function (sy) { return midY - (sy - cy) / scale; }
      };
    }

    function drawRightAngleMark(ctx, ox, oy, ux, uy, vx, vy, size, color) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ox + ux * size, oy + uy * size);
      ctx.lineTo(ox + (ux + vx) * size, oy + (uy + vy) * size);
      ctx.lineTo(ox + vx * size, oy + vy * size);
      ctx.stroke();
      ctx.restore();
    }

    function drawSpeedCurve(ctx, rect, sample, ev, P, CU) {
      var pts = sample.points;
      var meta = sample.meta;
      var maxV = 0.5;
      for (var i = 0; i < pts.length; i += 1) {
        if (pts[i].speed > maxV) maxV = pts[i].speed;
      }
      maxV = Math.max(2, Math.ceil(maxV * 1.22));
      var plot = {
        x: rect.x + 42,
        y: rect.y + 36,
        w: rect.w - 58,
        h: rect.h - 62
      };
      if (plot.w < 40 || plot.h < 36) return;

      CU.drawGrid(ctx, plot, 4, 4, { color: '#F1F5F9', lineWidth: 1 });
      // Axes
      ctx.save();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(plot.x, plot.y);
      ctx.lineTo(plot.x, plot.y + plot.h);
      ctx.lineTo(plot.x + plot.w, plot.y + plot.h);
      ctx.stroke();

      // Y ticks
      ctx.fillStyle = '#64748B';
      ctx.font = '500 10px ' + FONT_UI;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (var yi = 0; yi <= 2; yi += 1) {
        var vVal = (yi / 2) * maxV;
        var yy = plot.y + plot.h - (yi / 2) * plot.h;
        ctx.fillText(vVal.toFixed(yi === 0 ? 0 : 1), plot.x - 6, yy);
      }
      // X ticks
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (var xi = 0; xi <= 2; xi += 1) {
        var tVal = (xi / 2) * meta.duration;
        var xx = plot.x + (xi / 2) * plot.w;
        ctx.fillText(tVal.toFixed(1) + 's', xx, plot.y + plot.h + 6);
      }
      ctx.fillStyle = '#475569';
      ctx.font = '600 10.5px ' + FONT_UI;
      ctx.textAlign = 'left';
      ctx.fillText('v (m/s)', plot.x + 4, plot.y - 14);
      ctx.restore();

      var curvePts = [];
      for (var k = 0; k < pts.length; k += 1) {
        var cx = plot.x + (pts[k].t / meta.duration) * plot.w;
        var cy = plot.y + plot.h - (pts[k].speed / maxV) * plot.h;
        curvePts.push([cx, cy]);
      }
      CU.drawCurve(ctx, curvePts, {
        color: '#2563EB',
        lineWidth: 2.2,
        fillColor: 'rgba(37, 99, 235, 0.14)',
        fillBaselineY: plot.y + plot.h
      });

      // Highlight v_min turning point if present
      if (meta.tMinSpeed !== null && meta.tMinSpeed > 0 && meta.tMinSpeed < meta.duration) {
        var mx = plot.x + (meta.tMinSpeed / meta.duration) * plot.w;
        var evMin = P.evalCondition(meta.params, meta.tMinSpeed);
        var my = plot.y + plot.h - (evMin.speed / maxV) * plot.h;
        CU.drawDashedGuide(ctx, mx, plot.y, mx, plot.y + plot.h, { color: '#D97706', dash: [4, 4], lineWidth: 1.2 });
        CU.drawParticle(ctx, mx, my, { radius: 4.5, fill: '#FFFFFF', stroke: '#D97706', strokeWidth: 2 });
        var labelY = Math.max(plot.y + 12, my - 16);
        drawBadge(ctx, '最小速率 ' + evMin.speed.toFixed(1), Math.max(plot.x + 44, Math.min(plot.x + plot.w - 44, mx)), labelY, '#FFFBEB', '#B45309', '#FCD34D');
      }

      // Current marker
      var curX = plot.x + (ev.t / meta.duration) * plot.w;
      var curY = plot.y + plot.h - (ev.speed / maxV) * plot.h;
      CU.drawDashedGuide(ctx, curX, curY, curX, plot.y + plot.h, { color: '#059669', dash: [3, 3], lineWidth: 1.1 });
      CU.drawParticle(ctx, curX, curY, { radius: 5.2, fill: '#059669', stroke: '#FFFFFF', strokeWidth: 2, halo: true, haloColor: 'rgba(5,150,105,0.22)', haloPad: 6 });
    }

    function drawInsetDecomposition(ctx, rect, ev, CU) {
      var cx = rect.x + rect.w * 0.44;
      var cy = rect.y + rect.h * 0.46;
      var maxLen = Math.min(rect.w, rect.h) * 0.28;
      var fMag = Math.max(0.1, ev.fMag);

      // Draw local velocity direction pointing rightward for clarity in body frame
      var vLen = maxLen * 1.18;
      CU.drawDashedGuide(ctx, rect.x + 22, cy, rect.x + rect.w - 22, cy, { color: '#CBD5E1', dash: [4, 4] });
      CU.drawDashedGuide(ctx, cx, rect.y + 34, cx, rect.y + rect.h - 28, { color: '#CBD5E1', dash: [4, 4] });

      CU.drawArrow(ctx, cx, cy, cx + vLen, cy, { color: '#2563EB', lineWidth: 2.3, headLength: 8 });
      ctx.save();
      ctx.fillStyle = '#1D4ED8';
      ctx.font = 'italic 700 12px ' + FONT_MATH;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('v (切线)', cx + vLen + 5, cy - 1);
      ctx.restore();

      if (ev.fMag < 1e-4) {
        drawBadge(ctx, 'F合 = 0（匀速直线）', rect.x + rect.w / 2, rect.y + rect.h - 22, '#ECFDF5', '#047857', '#A7F3D0');
        return;
      }

      var fScale = (maxLen * 0.96) / fMag;
      var ftX = cx + ev.ft * fScale;
      var fnY = cy + ev.fn * fScale; // concave side drawn downward in body frame

      // Rectangle guides
      CU.drawDashedGuide(ctx, ftX, cy, ftX, fnY, { color: '#94A3B8', dash: [3, 3], lineWidth: 1.1 });
      CU.drawDashedGuide(ctx, cx, fnY, ftX, fnY, { color: '#94A3B8', dash: [3, 3], lineWidth: 1.1 });

      // F_t
      if (Math.abs(ev.ft) > 0.08) {
        var ftColor = ev.ft > 0 ? '#059669' : '#DC2626';
        CU.drawArrow(ctx, cx, cy, ftX, cy, { color: ftColor, lineWidth: 2.0, headLength: 7 });
        ctx.save();
        ctx.fillStyle = ftColor;
        ctx.font = '700 11px ' + FONT_UI;
        ctx.textAlign = ev.ft > 0 ? 'center' : 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText('Fτ ' + (ev.ft > 0 ? '加速' : '减速'), ev.ft > 0 ? (cx + ftX) / 2 : ftX - 4, cy - 6);
        ctx.restore();
      }
      // F_n
      if (ev.fn > 0.08) {
        CU.drawArrow(ctx, cx, cy, cx, fnY, { color: '#D97706', lineWidth: 2.0, headLength: 7 });
        ctx.save();
        ctx.fillStyle = '#B45309';
        ctx.font = '700 11px ' + FONT_UI;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText('Fn 凹侧', cx - 6, (cy + fnY) / 2);
        ctx.restore();
      }
      // Resultant F
      CU.drawArrow(ctx, cx, cy, ftX, fnY, { color: '#DC2626', lineWidth: 2.4, headLength: 8 });
      ctx.save();
      ctx.fillStyle = '#B91C1C';
      ctx.font = 'italic 700 12px ' + FONT_MATH;
      ctx.textAlign = ev.ft >= 0 ? 'left' : 'right';
      ctx.textBaseline = 'top';
      ctx.fillText('F', ftX + (ev.ft >= 0 ? 5 : -5), fnY + 3);
      ctx.restore();

      // Angle arc
      var arcR = Math.min(26, maxLen * 0.48);
      var angF = Math.atan2(fnY - cy, ftX - cx);
      ctx.save();
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, arcR, 0, angF, false);
      ctx.stroke();
      ctx.fillStyle = '#334155';
      ctx.font = '600 10.5px ' + FONT_UI;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('θ = ' + ev.thetaDeg.toFixed(0) + '°', cx + Math.cos(angF / 2) * (arcR + 10) - 4, cy + Math.sin(angF / 2) * (arcR + 10));
      ctx.restore();

      // Rule badge at bottom
      var bg = ev.speedTrend === 'accelerating' ? '#ECFDF5' : ev.speedTrend === 'decelerating' ? '#FEF2F2' : '#FFFBEB';
      var fg = ev.speedTrend === 'accelerating' ? '#047857' : ev.speedTrend === 'decelerating' ? '#B91C1C' : '#B45309';
      var bd = ev.speedTrend === 'accelerating' ? '#A7F3D0' : ev.speedTrend === 'decelerating' ? '#FECACA' : '#FDE68A';
      drawBadge(ctx, ev.trendLabel, rect.x + rect.w / 2, rect.y + rect.h - 20, bg, fg, bd);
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
      var sample = P.sampleConditionPath(state.condition, 90);
      var meta = sample.meta;
      var p = meta.params;
      var ev = P.evalCondition(state.condition, state.t);

      drawPanelCard(
        ctx,
        layout.leftRect,
        meta.mode === 'centripetal'
          ? '匀速圆周运动 · 向心力始终垂直速度'
          : meta.mode === 'composition'
            ? '二维运动合成 · 分运动与合轨迹'
            : '恒力曲线运动 · 切线速度与凹侧合力',
        meta.mode === 'constantForce' ? '拖动红色 F 箭头末端可改初夹角' : meta.motionLabel
      );
      drawPanelCard(ctx, layout.rightTop, '速率–时间曲线 v(t)', meta.tMinSpeed !== null ? '先减后增极值点' : '实时速率追踪');
      if (layout.rightBot) {
        drawPanelCard(ctx, layout.rightBot, '随体正交分解（Fτ 改快慢 · Fn 改方向）', '凹侧判据');
      }

      /* ---- Left Arena ---- */
      var plotRect = {
        x: layout.leftRect.x + 28,
        y: layout.leftRect.y + 42,
        w: layout.leftRect.w - 56,
        h: layout.leftRect.h - 68
      };

      CU.drawGrid(ctx, plotRect, 8, 6, { color: '#F1F5F9', lineWidth: 1 });
      var tf = makeWorldTransform(sample.points, plotRect, meta.mode === 'centripetal' ? 0.3 : 0.25);

      // Save clip region for trajectory
      ctx.save();
      roundedRect(ctx, layout.leftRect.x + 2, layout.leftRect.y + 32, layout.leftRect.w - 4, layout.leftRect.h - 34, 8);
      ctx.clip();

      // Composition mode: axis projection guides
      if (meta.mode === 'composition') {
        var oxS = tf.toSX(0);
        var oyS = tf.toSY(0);
        CU.drawDashedGuide(ctx, layout.leftRect.x + 12, oyS, layout.leftRect.x + layout.leftRect.w - 12, oyS, { color: '#CBD5E1', dash: [4, 4] });
        CU.drawDashedGuide(ctx, oxS, layout.leftRect.y + 38, oxS, layout.leftRect.y + layout.leftRect.h - 14, { color: '#CBD5E1', dash: [4, 4] });
        var curXS = tf.toSX(ev.x);
        var curYS = tf.toSY(ev.y);
        CU.drawDashedGuide(ctx, curXS, curYS, curXS, oyS, { color: '#059669', dash: [3, 3], lineWidth: 1.2 });
        CU.drawDashedGuide(ctx, curXS, curYS, oxS, curYS, { color: '#0284C7', dash: [3, 3], lineWidth: 1.2 });
        CU.drawParticle(ctx, curXS, oyS, { radius: 4, fill: '#059669', stroke: '#FFFFFF', strokeWidth: 1.5 });
        CU.drawParticle(ctx, oxS, curYS, { radius: 4, fill: '#0284C7', stroke: '#FFFFFF', strokeWidth: 1.5 });
      }

      // Centripetal reference circle center
      if (meta.mode === 'centripetal') {
        var cSX = tf.toSX(0);
        var cSY = tf.toSY(0);
        ctx.save();
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(cSX, cSY, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = 'italic 700 12px ' + FONT_MATH;
        ctx.fillText('O', cSX + 7, cSY + 12);
        ctx.strokeStyle = 'rgba(148,163,184,0.38)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(cSX, cSY);
        ctx.lineTo(tf.toSX(ev.x), tf.toSY(ev.y));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Full predicted path (dashed slate)
      var fullPts = sample.points.map(function (pt) { return [tf.toSX(pt.x), tf.toSY(pt.y)]; });
      CU.drawCurve(ctx, fullPts, {
        color: meta.mode === 'centripetal' ? 'rgba(100,116,139,0.5)' : 'rgba(100,116,139,0.45)',
        lineWidth: 1.8,
        dash: meta.mode === 'centripetal' ? [] : [5, 5]
      });

      // Traveled path (solid emerald)
      var travPts = [];
      for (var i = 0; i < sample.points.length; i += 1) {
        if (sample.points[i].t <= ev.t + 1e-6) {
          travPts.push([tf.toSX(sample.points[i].x), tf.toSY(sample.points[i].y)]);
        }
      }
      travPts.push([tf.toSX(ev.x), tf.toSY(ev.y)]);
      CU.drawCurve(ctx, travPts, { color: '#059669', lineWidth: 2.8 });

      // Three-line clamping wedge at origin (constantForce & non-collinear composition)
      var forceHandle = null;
      var sx0 = tf.toSX(0);
      var sy0 = tf.toSY(0);
      if (p.showTriClamp && meta.mode === 'constantForce' && !meta.isCollinear) {
        var wedgeLen = Math.min(plotRect.w, plotRect.h) * 0.34;
        var fRad = p.angleDeg * Math.PI / 180;
        var fxU = Math.cos(fRad);
        var fyU = Math.sin(fRad); // screen y-down bends downward
        // Fill wedge between v0 (+x) and F (fxU, fyU)
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(sx0, sy0);
        ctx.lineTo(sx0 + wedgeLen, sy0);
        ctx.arc(sx0, sy0, wedgeLen, 0, fRad, false);
        ctx.closePath();
        ctx.fillStyle = 'rgba(16, 185, 129, 0.08)';
        ctx.fill();
        ctx.restore();
        CU.drawDashedGuide(ctx, sx0, sy0, sx0 + wedgeLen * 1.15, sy0, { color: 'rgba(37,99,235,0.55)', dash: [4, 4], lineWidth: 1.4 });
        CU.drawDashedGuide(ctx, sx0, sy0, sx0 + fxU * wedgeLen * 1.15, sy0 + fyU * wedgeLen * 1.15, { color: 'rgba(220,38,38,0.45)', dash: [4, 4], lineWidth: 1.4 });
        ctx.save();
        ctx.fillStyle = '#047857';
        ctx.font = '600 10.5px ' + FONT_UI;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        var midA = fRad * 0.62;
        ctx.fillText('轨迹夹在中间', sx0 + Math.cos(midA) * (wedgeLen * 0.48), sy0 + Math.sin(midA) * (wedgeLen * 0.56));
        ctx.restore();
      }

      // Draw minimum speed point marker on trajectory
      if (meta.tMinSpeed !== null && meta.tMinSpeed > 0 && meta.tMinSpeed < meta.duration) {
        var minEv = P.evalCondition(state.condition, meta.tMinSpeed);
        var msx = tf.toSX(minEv.x);
        var msy = tf.toSY(minEv.y);
        CU.drawParticle(ctx, msx, msy, { radius: 4.5, fill: '#FFFBEB', stroke: '#D97706', strokeWidth: 2 });
        drawBadge(ctx, 'v 最小 (F⊥v)', msx + 4, msy - 20, 'rgba(255,251,235,0.95)', '#B45309', '#FCD34D');
      }

      // Start point dot
      CU.drawParticle(ctx, sx0, sy0, { radius: 3.6, fill: '#FFFFFF', stroke: '#475569', strokeWidth: 1.6 });

      // Current particle
      var px = tf.toSX(ev.x);
      var py = tf.toSY(ev.y);
      var vPixScale = clampLenScale(ev.speed, 56, 86, 8);
      var fPixLen = meta.mode === 'centripetal' ? 68 : Math.max(46, Math.min(82, 40 + ev.fMag * 3.8));

      // Velocity tangent arrow (screen y-down: dy = -vy)
      if (ev.speed > 0.08) {
        var vEndX = px + (ev.vx / ev.speed) * vPixScale;
        var vEndY = py - (ev.vy / ev.speed) * vPixScale;
        CU.drawArrow(ctx, px, py, vEndX, vEndY, {
          color: '#2563EB',
          lineWidth: 2.6,
          headLength: 9,
          label: 'v',
          labelSide: 'top',
          labelOffset: 12,
          fontSize: 13
        });
      }

      // Force arrow and orthogonal decomposition
      if (ev.fMag > 0.05) {
        var fux = ev.fx / ev.fMag;
        var fuy = -ev.fy / ev.fMag; // screen y-down
        var fEndX = px + fux * fPixLen;
        var fEndY = py + fuy * fPixLen;

        if (p.showDecomp && ev.speed > 0.08 && meta.mode !== 'centripetal') {
          var tux = ev.tx;
          var tuy = -ev.ty;
          var nux = ev.nx;
          var nuy = -ev.ny;
          var ftLen = (ev.ft / ev.fMag) * fPixLen;
          var fnLen = (ev.fn / ev.fMag) * fPixLen;
          var ftX = px + tux * ftLen;
          var ftY = py + tuy * ftLen;
          var fnX = px + nux * fnLen;
          var fnY = py + nuy * fnLen;
          CU.drawDashedGuide(ctx, ftX, ftY, fEndX, fEndY, { color: '#94A3B8', dash: [3, 3], lineWidth: 1.1 });
          CU.drawDashedGuide(ctx, fnX, fnY, fEndX, fEndY, { color: '#94A3B8', dash: [3, 3], lineWidth: 1.1 });
          if (Math.abs(ftLen) > 8) {
            CU.drawArrow(ctx, px, py, ftX, ftY, { color: ev.ft > 0 ? '#059669' : '#E11D48', lineWidth: 1.9, headLength: 7 });
          }
          if (Math.abs(fnLen) > 8) {
            CU.drawArrow(ctx, px, py, fnX, fnY, { color: '#D97706', lineWidth: 1.9, headLength: 7 });
            drawRightAngleMark(ctx, px, py, tux * (ftLen >= 0 ? 1 : -1), tuy * (ftLen >= 0 ? 1 : -1), nux, nuy, 8, '#94A3B8');
          }
        }

        // Right angle mark for centripetal
        if (meta.mode === 'centripetal' && ev.speed > 0.08) {
          drawRightAngleMark(ctx, px, py, ev.vx / ev.speed, -ev.vy / ev.speed, fux, fuy, 9, '#94A3B8');
        }

        CU.drawArrow(ctx, px, py, fEndX, fEndY, {
          color: '#DC2626',
          lineWidth: 2.6,
          headLength: 9,
          label: 'F',
          labelSide: 'bottom',
          labelOffset: 13,
          fontSize: 13
        });

        // Interactive draggable handle at F tip (only constantForce mode)
        if (meta.mode === 'constantForce') {
          forceHandle = { x: fEndX, y: fEndY, ox: px, oy: py };
          ctx.save();
          ctx.beginPath();
          ctx.arc(fEndX, fEndY, dragging ? 7 : 5.5, 0, Math.PI * 2);
          ctx.fillStyle = dragging ? '#FCA5A5' : 'rgba(255,255,255,0.9)';
          ctx.fill();
          ctx.strokeStyle = '#DC2626';
          ctx.lineWidth = 1.8;
          ctx.stroke();
          ctx.restore();
        }
      }

      // Draw particle on top
      CU.drawParticle(ctx, px, py, {
        radius: 6.8,
        fill: '#0F172A',
        stroke: '#FFFFFF',
        strokeWidth: 2.2,
        halo: true,
        haloColor: 'rgba(15,23,42,0.16)',
        haloPad: 7
      });

      // Motion status pill inside top-right corner of left arena
      var badgeBg = ev.speedTrend === 'accelerating' ? '#ECFDF5' : ev.speedTrend === 'decelerating' ? '#FEF2F2' : '#FFFBEB';
      var badgeFg = ev.speedTrend === 'accelerating' ? '#047857' : ev.speedTrend === 'decelerating' ? '#B91C1C' : '#B45309';
      var badgeBd = ev.speedTrend === 'accelerating' ? '#A7F3D0' : ev.speedTrend === 'decelerating' ? '#FECACA' : '#FDE68A';
      drawBadge(
        ctx,
        'θ = ' + ev.thetaDeg.toFixed(0) + '° · ' + ev.trendLabel,
        layout.leftRect.x + layout.leftRect.w - 92,
        layout.leftRect.y + 44,
        badgeBg,
        badgeFg,
        badgeBd
      );

      // Legend pill at bottom-left
      drawBadge(
        ctx,
        '蓝：速度 v   红：合力 F   绿：Fτ   橙：Fn',
        layout.leftRect.x + 126,
        layout.leftRect.y + layout.leftRect.h - 18,
        'rgba(248,250,252,0.92)',
        '#475569',
        '#CBD5E1'
      );

      ctx.restore();

      /* ---- Right panels ---- */
      drawSpeedCurve(ctx, layout.rightTop, sample, ev, P, CU);
      if (layout.rightBot) {
        drawInsetDecomposition(ctx, layout.rightBot, ev, CU);
      }

      lastGeo = {
        mode: meta.mode,
        forceHandle: forceHandle,
        leftRect: layout.leftRect
      };
    }

    function clampLenScale(speed, base, max, perUnit) {
      return Math.max(40, Math.min(max, base + (speed - 5) * perUnit * 0.6));
    }

    function computeAngleFromPointer(x, y) {
      if (!lastGeo || !lastGeo.forceHandle) return null;
      var h = lastGeo.forceHandle;
      var dx = x - h.ox;
      var dy = y - h.oy;
      if (Math.hypot(dx, dy) < 8) return null;
      // Angle relative to +x axis in screen downward half-plane [0, 180]
      var deg = Math.atan2(Math.abs(dy), dx) * 180 / Math.PI;
      return Math.round(Math.max(0, Math.min(180, deg)));
    }

    function handlePointerDown(x, y, onChange) {
      if (!lastGeo || lastGeo.mode !== 'constantForce' || !lastGeo.forceHandle) return false;
      var h = lastGeo.forceHandle;
      if (Math.hypot(x - h.x, y - h.y) <= 22) {
        dragging = true;
        var deg = computeAngleFromPointer(x, y);
        if (deg !== null && typeof onChange === 'function') {
          onChange({ angleDeg: deg, _resetTime: true });
        }
        return true;
      }
      return false;
    }

    function handlePointerMove(x, y, onChange) {
      if (!lastGeo || lastGeo.mode !== 'constantForce' || !lastGeo.forceHandle) {
        return { cursor: 'default' };
      }
      var h = lastGeo.forceHandle;
      var near = Math.hypot(x - h.x, y - h.y) <= 22;
      if (!dragging) return { cursor: near ? 'grab' : 'default' };
      var deg = computeAngleFromPointer(x, y);
      if (deg !== null && typeof onChange === 'function') {
        onChange({ angleDeg: deg });
      }
      return { cursor: 'grabbing' };
    }

    function handlePointerUp() {
      var was = dragging;
      dragging = false;
      return was;
    }

    return Object.freeze({
      CANVAS_ID: CANVAS_ID,
      render: render,
      handlePointerDown: handlePointerDown,
      handlePointerMove: handlePointerMove,
      handlePointerUp: handlePointerUp,
      isDragging: function () { return dragging; }
    });
  }
);
