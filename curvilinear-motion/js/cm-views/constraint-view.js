/**
 * Module 3 View Renderer: Rope & Rod Constrained Velocity Decomposition.
 * Scenarios:
 *   1. pullBoat   - Shore pulley pulling boat (v_boat = v0 / cosθ)
 *   2. carLift    - Car pulling block A over pulley (v_A = v_car * cosα, superweight T > mg)
 *   3. slidingRod - Rigid rod AB sliding against wall & floor (v_A = v_B * cotθ)
 * Left card: Physical rig with enlarged orthogonal velocity decomposition rectangle + optional wrong-decomposition overlay.
 *            Direct horizontal dragging of boat / car / rod end B.
 * Right card: Speed vs angle curve + two-end along-rope equality bar (v₁∥ = v₂∥).
 * Classic <script defer> UMD attaching to window.EduCmLab.Views.constraint.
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
    root.EduCmLab.Views.constraint = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function (PhysicsDep, CUDep) {
    'use strict';

    var CANVAS_ID = 'canvas-cm-constraint';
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

    function drawRightAngle(ctx, ox, oy, ux, uy, vx, vy, size, color) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(ox + ux * size, oy + uy * size);
      ctx.lineTo(ox + (ux + vx) * size, oy + (uy + vy) * size);
      ctx.lineTo(ox + vx * size, oy + vy * size);
      ctx.stroke();
      ctx.restore();
    }

    function drawPulley(ctx, cx, cy, r) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#E2E8F0';
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#0F172A';
      ctx.fill();
      ctx.restore();
    }

    function computeLayout(W, H) {
      var compact = W < 620;
      var pad = compact ? 10 : 14;
      var gap = compact ? 10 : 12;
      if (compact) {
        var topH = Math.round((H - pad * 2 - gap) * 0.6);
        return {
          compact: true,
          leftRect: { x: pad, y: pad, w: W - pad * 2, h: topH },
          rightTop: { x: pad, y: pad + topH + gap, w: W - pad * 2, h: H - pad * 2 - gap - topH },
          rightBot: null
        };
      }
      var availW = W - pad * 2 - gap;
      var leftW = Math.round(availW * 0.62);
      var rightW = availW - leftW;
      var fullH = H - pad * 2;
      var rtH = Math.round((fullH - gap) * 0.64);
      return {
        compact: false,
        leftRect: { x: pad, y: pad, w: leftW, h: fullH },
        rightTop: { x: pad + leftW + gap, y: pad, w: rightW, h: rtH },
        rightBot: { x: pad + leftW + gap, y: pad + rtH + gap, w: rightW, h: fullH - gap - rtH }
      };
    }

    function drawSpeedAngleCurve(ctx, rect, curveData, ev, CU) {
      var pts = curveData.points;
      var meta = curveData.meta;
      var maxV = 1;
      for (var i = 0; i < pts.length; i += 1) {
        if (pts[i].vObj > maxV) maxV = pts[i].vObj;
        if (pts[i].vDrive > maxV) maxV = pts[i].vDrive;
      }
      maxV = Math.min(maxV, Math.max(ev.vObj, ev.vDrive) * 2.2);
      maxV = Math.max(3, Math.ceil(maxV * 1.15));

      var plot = {
        x: rect.x + 42,
        y: rect.y + 38,
        w: rect.w - 56,
        h: rect.h - 68
      };
      if (plot.w < 40 || plot.h < 40) return;

      CU.drawGrid(ctx, plot, 4, 4, { color: '#F1F5F9', lineWidth: 1 });
      ctx.save();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(plot.x, plot.y);
      ctx.lineTo(plot.x, plot.y + plot.h);
      ctx.lineTo(plot.x + plot.w, plot.y + plot.h);
      ctx.stroke();

      ctx.fillStyle = '#64748B';
      ctx.font = '500 10px ' + FONT_UI;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (var yi = 0; yi <= 2; yi += 1) {
        var vVal = (yi / 2) * maxV;
        ctx.fillText(vVal.toFixed(yi === 0 ? 0 : 1), plot.x - 6, plot.y + plot.h - (yi / 2) * plot.h);
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      [meta.minDeg, Math.round((meta.minDeg + meta.maxDeg) / 2), meta.maxDeg].forEach(function (deg) {
        var xT = plot.x + ((deg - meta.minDeg) / (meta.maxDeg - meta.minDeg)) * plot.w;
        ctx.fillText(deg + '°', xT, plot.y + plot.h + 6);
      });
      ctx.fillStyle = '#475569';
      ctx.font = '600 10.5px ' + FONT_UI;
      ctx.textAlign = 'left';
      ctx.fillText('速度 (m/s)', plot.x + 4, plot.y - 16);
      ctx.textAlign = 'right';
      ctx.fillText(meta.scenario === 'carLift' ? '夹角 α（右移减小）' : meta.scenario === 'pullBoat' ? '夹角 θ（靠岸增大）' : '夹角 θ（下滑减小）', plot.x + plot.w, plot.y + plot.h + 20);
      ctx.restore();

      // Reference drive speed line
      var yd = plot.y + plot.h - (ev.vDrive / maxV) * plot.h;
      CU.drawDashedGuide(ctx, plot.x, yd, plot.x + plot.w, yd, { color: '#94A3B8', dash: [4, 4], lineWidth: 1.2 });

      var cPts = [];
      for (var k = 0; k < pts.length; k += 1) {
        var val = Math.min(maxV, pts[k].vObj);
        var cx = plot.x + ((pts[k].angleDeg - meta.minDeg) / (meta.maxDeg - meta.minDeg)) * plot.w;
        var cy = plot.y + plot.h - (val / maxV) * plot.h;
        cPts.push([cx, cy]);
      }
      CU.drawCurve(ctx, cPts, {
        color: '#2563EB',
        lineWidth: 2.3,
        fillColor: 'rgba(37,99,235,0.12)',
        fillBaselineY: plot.y + plot.h
      });

      // Live operating point
      var ox = plot.x + ((ev.angleDeg - meta.minDeg) / (meta.maxDeg - meta.minDeg)) * plot.w;
      var oy = plot.y + plot.h - (Math.min(maxV, ev.vObj) / maxV) * plot.h;
      CU.drawDashedGuide(ctx, ox, oy, ox, plot.y + plot.h, { color: '#059669', dash: [3, 3] });
      CU.drawParticle(ctx, ox, oy, { radius: 5.5, fill: '#059669', stroke: '#FFFFFF', strokeWidth: 2, halo: true, haloColor: 'rgba(5,150,105,0.2)', haloPad: 6 });

      drawBadge(
        ctx,
        ev.formulaStr + ' = ' + ev.vObj.toFixed(2) + ' m/s',
        plot.x + plot.w / 2,
        plot.y + 12,
        '#EFF6FF',
        '#1D4ED8',
        '#BFDBFE'
      );
    }

    function drawEqualityBar(ctx, rect, ev) {
      var barMaxW = Math.max(60, rect.w - 118);
      var maxSpd = Math.max(3, ev.vDrive * 1.15, ev.vObj * 1.1);
      var parW = Math.max(6, (ev.vPar / maxSpd) * barMaxW);
      var objW = Math.max(6, (ev.vObj / maxSpd) * barMaxW);
      var x0 = rect.x + 86;
      var y1 = rect.y + 42;
      var y2 = rect.y + 72;

      ctx.save();
      ctx.font = '600 11px ' + FONT_UI;
      ctx.fillStyle = '#047857';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText('端 1 沿绳 v∥', x0 - 10, y1 + 7);
      ctx.fillText('端 2 沿绳 v∥', x0 - 10, y2 + 7);

      roundedRect(ctx, x0, y1, parW, 14, 4);
      ctx.fillStyle = '#10B981';
      ctx.fill();
      roundedRect(ctx, x0, y2, parW, 14, 4);
      ctx.fillStyle = '#059669';
      ctx.fill();

      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'left';
      ctx.fillText(ev.vPar.toFixed(2) + ' m/s', x0 + parW + 8, y1 + 7);
      ctx.fillText(ev.vPar.toFixed(2) + ' m/s', x0 + parW + 8, y2 + 7);

      if (rect.h > 112) {
        var y3 = rect.y + 100;
        ctx.fillStyle = '#1D4ED8';
        ctx.textAlign = 'right';
        ctx.fillText('实际合速 v', x0 - 10, y3 + 7);
        roundedRect(ctx, x0, y3, Math.min(barMaxW, objW), 14, 4);
        ctx.fillStyle = '#2563EB';
        ctx.fill();
        ctx.fillStyle = '#1D4ED8';
        ctx.textAlign = 'left';
        ctx.fillText(ev.vObj.toFixed(2) + ' m/s', x0 + Math.min(barMaxW, objW) + 8, y3 + 7);
      }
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
      var meta = P.getConstraintMeta(state.constraint);
      var p = meta.params;
      var ev = P.evalConstraint(state.constraint, state.t);
      var curveData = P.sampleConstraintCurve(state.constraint, 60);

      var titles = {
        pullBoat: '岸边定滑轮拉小船（例 4 模型）',
        carLift: '汽车跨滑轮拉重物上升（练 3 模型）',
        slidingRod: '墙角细杆 AB 下滑（作 3 模型）'
      };
      drawPanelCard(ctx, layout.leftRect, titles[p.scenario], '拖动运动物体可任意调节夹角');
      drawPanelCard(ctx, layout.rightTop, '被带动端速度随夹角变化', ev.stateLabel);
      if (layout.rightBot) {
        drawPanelCard(ctx, layout.rightBot, '绳 / 杆两端沿轴分量严格相等', 'v₁∥ = v₂∥');
      }

      var lr = layout.leftRect;
      var px0, py0, dragMinX, dragMaxX, scale;
      var handlePos = null;

      ctx.save();
      if (p.scenario === 'pullBoat') {
        var maxX = meta.H / Math.tan(meta.minDeg * Math.PI / 180);
        var waterY = lr.y + lr.h - 74;
        var shoreX = lr.x + 116;
        scale = Math.min((lr.w - 170) / (maxX * 1.04), (waterY - (lr.y + 66)) / (meta.H * 1.05));
        var pulleyX = shoreX;
        var pulleyY = waterY - meta.H * scale;
        var boatX = pulleyX + ev.x * scale;
        var boatY = waterY;

        // Dock & wall
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(lr.x + 12, pulleyY + 8, shoreX - (lr.x + 12), waterY + 56 - (pulleyY + 8));
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(lr.x + 12, pulleyY + 8, shoreX - (lr.x + 12), waterY + 56 - (pulleyY + 8));

        // Water
        ctx.fillStyle = '#DBEAFE';
        ctx.fillRect(shoreX, waterY, lr.x + lr.w - 12 - shoreX, 56);
        ctx.strokeStyle = '#0284C7';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(shoreX, waterY);
        ctx.lineTo(lr.x + lr.w - 12, waterY);
        ctx.stroke();

        // Rope from hand (left) over pulley to boat
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(lr.x + 28, pulleyY - 12);
        ctx.lineTo(pulleyX, pulleyY - 12);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(pulleyX, pulleyY);
        ctx.lineTo(boatX, boatY - 8);
        ctx.stroke();
        // Pull arrow v0
        CU.drawArrow(ctx, lr.x + 80, pulleyY - 22, lr.x + 30, pulleyY - 22, { color: '#059669', lineWidth: 2.3, headLength: 8, label: 'v₀', labelPos: 'mid', labelSide: 'top', labelOffset: 10 });

        drawPulley(ctx, pulleyX, pulleyY, 12);

        // Boat hull
        roundedRect(ctx, boatX - 24, boatY - 12, 48, 16, 6);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Angle arc at boat
        var angRad = ev.angleRad;
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(boatX, boatY - 8, 30, Math.PI, Math.PI + angRad, false);
        ctx.stroke();
        ctx.fillStyle = '#B45309';
        ctx.font = '700 11px ' + FONT_UI;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText('θ = ' + ev.angleDeg.toFixed(1) + '°', boatX - 33, boatY - 12);

        // Enlarged Orthogonal Decomposition at boat (actual v_boat is horizontal LEFT = hypotenuse!)
        var vScale = Math.min(26, 86 / Math.max(2, ev.vObj));
        var ox = boatX;
        var oy = boatY - 8;
        var rux = -Math.cos(angRad);
        var ruy = -Math.sin(angRad); // along rope up-left
        var nux = -Math.sin(angRad);
        var nuy = Math.cos(angRad); // perpendicular down-left
        var hypLen = ev.vObj * vScale;
        var parLen = ev.vPar * vScale;
        var perpLen = ev.vPerp * vScale;
        var hx = ox - hypLen;
        var hy = oy;
        var pxPar = ox + rux * parLen;
        var pyPar = oy + ruy * parLen;
        var pxPerp = ox + nux * perpLen;
        var pyPerp = oy + nuy * perpLen;

        // Rectangle dashed lines
        CU.drawDashedGuide(ctx, hx, hy, pxPar, pyPar, { color: '#94A3B8', dash: [3, 3] });
        CU.drawDashedGuide(ctx, hx, hy, pxPerp, pyPerp, { color: '#94A3B8', dash: [3, 3] });
        drawRightAngle(ctx, pxPar, pyPar, -rux, -ruy, (hx - pxPar) / Math.max(1, perpLen), (hy - pyPar) / Math.max(1, perpLen), 8, '#059669');

        CU.drawArrow(ctx, ox, oy, pxPar, pyPar, { color: '#059669', lineWidth: 2.3, headLength: 8, label: 'v∥=v₀', labelPos: 'mid', labelSide: 'top', labelOffset: 15 });
        CU.drawArrow(ctx, ox, oy, pxPerp, pyPerp, { color: '#D97706', lineWidth: 2.0, headLength: 7, label: 'v⊥', labelPos: 'end', labelSide: 'bottom', labelOffset: 11 });
        CU.drawArrow(ctx, ox, oy, hx, hy, { color: '#1E293B', lineWidth: 2.8, headLength: 9, label: 'v船(合)', labelPos: 'end', labelSide: 'bottom', labelOffset: 14 });

        if (p.showWrongDecomp) {
          // Student mistake: treating v_rope = v0 as hypotenuse -> horizontal = v0 cosθ (WRONG!)
          var wrongX = ox - parLen * Math.cos(angRad);
          CU.drawDashedGuide(ctx, pxPar, pyPar, wrongX, oy, { color: '#DC2626', dash: [4, 3], lineWidth: 1.8 });
          drawBadge(ctx, '✗ 错把 v₀ 当斜边 (v₀cosθ < v₀)', lr.x + lr.w - 118, lr.y + 52, '#FEF2F2', '#B91C1C', '#FECACA');
        }

        handlePos = { x: boatX, y: boatY - 6, pulleyX: pulleyX, pulleyY: pulleyY };
        px0 = pulleyX;
        py0 = pulleyY;
        dragMinX = pulleyX + (meta.H / Math.tan(meta.maxDeg * Math.PI / 180)) * scale;
        dragMaxX = pulleyX + maxX * scale;
      } else if (p.scenario === 'carLift') {
        var maxXc = meta.H / Math.tan(meta.minDeg * Math.PI / 180);
        var roadY = lr.y + lr.h - 76;
        var towerX = lr.x + 122;
        scale = Math.min((lr.w - 175) / (maxXc * 1.04), (roadY - (lr.y + 66)) / (meta.H * 1.05));
        var pulX = towerX;
        var pulY = roadY - meta.H * scale;
        var carX = pulX + ev.x * scale;
        var carY = roadY - 12;
        var blockY = pulY + 56 + (ev.y - meta.H) * scale * 0.45;
        blockY = Math.max(pulY + 34, Math.min(roadY - 38, blockY));

        // Tower & road
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(towerX - 18, pulY, 18, roadY - pulY);
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(towerX - 18, pulY, 18, roadY - pulY);
        ctx.beginPath();
        ctx.moveTo(lr.x + 16, roadY);
        ctx.lineTo(lr.x + lr.w - 16, roadY);
        ctx.stroke();

        // Rope to block A and car
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2.3;
        ctx.beginPath();
        ctx.moveTo(pulX - 36, blockY);
        ctx.lineTo(pulX - 36, pulY);
        ctx.moveTo(pulX - 10, pulY);
        ctx.lineTo(carX - 18, carY);
        ctx.stroke();

        // Horizontal beam extending left to hang block A
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(pulX - 38, pulY);
        ctx.lineTo(pulX, pulY);
        ctx.stroke();
        drawPulley(ctx, pulX, pulY, 11);
        drawPulley(ctx, pulX - 36, pulY, 7);

        // Block A + superweight badge
        roundedRect(ctx, pulX - 52, blockY, 32, 28, 4);
        ctx.fillStyle = '#FEF3C7';
        ctx.fill();
        ctx.strokeStyle = '#B45309';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = '#92400E';
        ctx.font = '700 12px ' + FONT_UI;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('A', pulX - 36, blockY + 14);
        CU.drawArrow(ctx, pulX - 64, blockY + 24, pulX - 64, Math.max(pulY + 16, blockY - ev.vObj * 10), { color: '#059669', lineWidth: 2.2, headLength: 7 });
        drawBadge(ctx, '超重 T/mg=' + ev.tensionRatio.toFixed(2), pulX - 36, blockY + 42, '#FEF2F2', '#B91C1C', '#FECACA');

        // Car body
        roundedRect(ctx, carX - 24, carY - 12, 48, 22, 6);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(carX - 13, roadY - 1, 5, 0, Math.PI * 2);
        ctx.arc(carX + 13, roadY - 1, 5, 0, Math.PI * 2);
        ctx.fill();

        // Angle arc at car
        var aRad = ev.angleRad;
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(carX - 18, carY, 28, Math.PI, Math.PI + aRad, false);
        ctx.stroke();
        ctx.fillStyle = '#B45309';
        ctx.font = '700 11px ' + FONT_UI;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText('α=' + ev.angleDeg.toFixed(1) + '°', carX - 50, carY - 8);

        // Decomposition at car (v_car rightward is actual hypotenuse!)
        var vSc = Math.min(20, 82 / Math.max(2, ev.vDrive));
        var oxC = carX - 18;
        var oyC = carY;
        var hLen = ev.vDrive * vSc;
        var parC = ev.vPar * vSc;
        var perpC = ev.vPerp * vSc;
        // along rope away from pulley = (+cosα, +sinα) in screen coords
        var rcx = Math.cos(aRad);
        var rcy = Math.sin(aRad);
        var ncx = Math.sin(aRad);
        var ncy = -Math.cos(aRad);
        CU.drawDashedGuide(ctx, oxC + hLen, oyC, oxC + rcx * parC, oyC + rcy * parC, { color: '#94A3B8', dash: [3, 3] });
        CU.drawDashedGuide(ctx, oxC + hLen, oyC, oxC + ncx * perpC, oyC + ncy * perpC, { color: '#94A3B8', dash: [3, 3] });
        CU.drawArrow(ctx, oxC, oyC, oxC + rcx * parC, oyC + rcy * parC, { color: '#059669', lineWidth: 2.3, headLength: 8, label: 'v∥=vA', labelPos: 'end', labelSide: 'bottom', labelOffset: 15 });
        CU.drawArrow(ctx, oxC, oyC, oxC + ncx * perpC, oyC + ncy * perpC, { color: '#D97706', lineWidth: 2.0, headLength: 7 });
        CU.drawArrow(ctx, oxC, oyC, oxC + hLen, oyC, { color: '#1E293B', lineWidth: 2.8, headLength: 9, label: 'v车(合)', labelPos: 'end', labelSide: 'top', labelOffset: 14 });

        if (p.showWrongDecomp) {
          drawBadge(ctx, '✗ 错把 v车 当沿绳分量 (会算出 vA = v车/cosα)', lr.x + lr.w - 156, lr.y + 52, '#FEF2F2', '#B91C1C', '#FECACA');
        }

        handlePos = { x: carX, y: carY, pulleyX: pulX, pulleyY: pulY };
        px0 = pulX;
        py0 = pulY;
        dragMinX = pulX + (meta.H / Math.tan(meta.maxDeg * Math.PI / 180)) * scale;
        dragMaxX = pulX + maxXc * scale;
      } else {
        /* slidingRod */
        var cornerX = lr.x + 108;
        var floorY = lr.y + lr.h - 68;
        scale = Math.min((lr.w - 175) / meta.H, (floorY - (lr.y + 68)) / meta.H);
        var xBS = cornerX + ev.x * scale;
        var yAS = floorY - ev.y * scale;

        // Hatched wall & floor
        CU.drawHatchedWall(ctx, cornerX - 18, lr.y + 46, 18, floorY - (lr.y + 46), 'right', { color: '#CBD5E1', bg: '#F1F5F9' });
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cornerX, lr.y + 46);
        ctx.lineTo(cornerX, floorY);
        ctx.lineTo(lr.x + lr.w - 18, floorY);
        ctx.stroke();

        // Rigid rod AB
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cornerX + 2, yAS);
        ctx.lineTo(xBS, floorY - 2);
        ctx.stroke();

        // End rollers A & B
        CU.drawParticle(ctx, cornerX + 2, yAS, { radius: 6.5, fill: '#2563EB', stroke: '#FFFFFF', strokeWidth: 2 });
        CU.drawParticle(ctx, xBS, floorY - 2, { radius: 6.5, fill: '#059669', stroke: '#FFFFFF', strokeWidth: 2 });

        // Angle θ at B
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(xBS, floorY - 2, 28, Math.PI, Math.PI + ev.angleRad, false);
        ctx.stroke();
        ctx.fillStyle = '#B45309';
        ctx.font = '700 11px ' + FONT_UI;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText('θ=' + ev.angleDeg.toFixed(1) + '°', xBS - 32, floorY - 6);

        // Velocity decompositions along rod direction (from A to B)
        var ruxR = Math.cos(ev.angleRad);
        var ruyR = Math.sin(ev.angleRad);
        var vScR = Math.min(22, 68 / Math.max(2, ev.vObj, ev.vDrive));
        // End B (rightward v_B)
        CU.drawArrow(ctx, xBS, floorY - 2, xBS + ev.vDrive * vScR, floorY - 2, { color: '#1E293B', lineWidth: 2.5, headLength: 8, label: 'vB', labelPos: 'end', labelSide: 'top', labelOffset: 10 });
        CU.drawArrow(ctx, xBS, floorY - 2, xBS + ruxR * ev.vPar * vScR, floorY - 2 + ruyR * ev.vPar * vScR, { color: '#059669', lineWidth: 2.1, headLength: 7, label: 'v∥', labelPos: 'end', labelSide: 'bottom', labelOffset: 10 });
        // End A (downward v_A)
        CU.drawArrow(ctx, cornerX + 2, yAS, cornerX + 2, yAS + ev.vObj * vScR, { color: '#2563EB', lineWidth: 2.5, headLength: 8, label: 'vA', labelPos: 'end', labelSide: 'left', labelOffset: 12 });
        CU.drawArrow(ctx, cornerX + 2, yAS, cornerX + 2 + ruxR * ev.vPar * vScR, yAS + ruyR * ev.vPar * vScR, { color: '#059669', lineWidth: 2.1, headLength: 7, label: 'v∥', labelPos: 'end', labelSide: 'top', labelOffset: 10 });

        if (p.showWrongDecomp) {
          drawBadge(ctx, '✗ 错写成 vA cosθ = vB sinθ', cornerX + 148, lr.y + 62, '#FEF2F2', '#B91C1C', '#FECACA');
        }

        handlePos = { x: xBS, y: floorY - 2, pulleyX: cornerX, pulleyY: floorY };
        px0 = cornerX;
        py0 = floorY;
        dragMinX = cornerX + meta.H * Math.cos(meta.maxDeg * Math.PI / 180) * scale;
        dragMaxX = cornerX + meta.H * Math.cos(meta.minDeg * Math.PI / 180) * scale;
      }

      // Legend pill at bottom
      drawBadge(
        ctx,
        '黑：实际合速度（斜边）   绿：沿绳/杆相等分量 v∥   橙：垂直分量 v⊥',
        lr.x + lr.w / 2,
        lr.y + lr.h - 17,
        '#F8FAFC',
        '#475569',
        '#CBD5E1'
      );
      ctx.restore();

      drawSpeedAngleCurve(ctx, layout.rightTop, curveData, ev, CU);
      if (layout.rightBot) {
        drawEqualityBar(ctx, layout.rightBot, ev);
      }

      lastGeo = {
        scenario: p.scenario,
        meta: meta,
        scale: scale,
        originX: px0,
        handlePos: handlePos,
        dragMinX: dragMinX,
        dragMaxX: dragMaxX
      };
    }

    function pointerToAngle(x) {
      if (!lastGeo) return null;
      var dx = Math.max(0.1, (x - lastGeo.originX) / lastGeo.scale);
      var m = lastGeo.meta;
      var deg;
      if (lastGeo.scenario === 'slidingRod') {
        var cosT = Math.max(0, Math.min(1, dx / m.H));
        deg = Math.acos(cosT) * 180 / Math.PI;
      } else {
        deg = Math.atan2(m.H, dx) * 180 / Math.PI;
      }
      return Math.round(Math.max(m.minDeg, Math.min(m.maxDeg, deg)) * 10) / 10;
    }

    function handlePointerDown(x, y, onChange) {
      if (!lastGeo || !lastGeo.handlePos) return false;
      if (Math.hypot(x - lastGeo.handlePos.x, y - lastGeo.handlePos.y) <= 36) {
        dragging = true;
        var ang = pointerToAngle(x);
        if (ang !== null && typeof onChange === 'function') {
          onChange({ angleDeg: ang, _syncAngleToTime: true });
        }
        return true;
      }
      return false;
    }

    function handlePointerMove(x, y, onChange) {
      if (!lastGeo || !lastGeo.handlePos) return { cursor: 'default' };
      var near = Math.hypot(x - lastGeo.handlePos.x, y - lastGeo.handlePos.y) <= 36;
      if (!dragging) return { cursor: near ? 'ew-resize' : 'default' };
      var ang = pointerToAngle(x);
      if (ang !== null && typeof onChange === 'function') {
        onChange({ angleDeg: ang, _syncAngleToTime: true });
      }
      return { cursor: 'ew-resize' };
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
