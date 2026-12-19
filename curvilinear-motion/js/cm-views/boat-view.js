/**
 * Module 2 View Renderer: River-Crossing Boat Kinematics & Speed Vector Circle.
 * Left card: Top-down river with animated streamlines (proportional to v_w(y)), banks, docks O & O',
 *            rotated boat hull, velocity arrows, predicted/traveled curve, and ghost comparison path.
 * Right card: Interactive Speed Vector Circle / Triangle Diagram (drag boat-vector tip on dashed circle!).
 *             Highlights perpendicular right-angle tangency when v_boat < v_water.
 * Classic <script defer> UMD attaching to window.EduCmLab.Views.boat.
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
    root.EduCmLab.Views.boat = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function (PhysicsDep, CUDep) {
    'use strict';

    var CANVAS_ID = 'canvas-cm-boat';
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
        var topH = Math.round((H - pad * 2 - gap) * 0.58);
        return {
          compact: true,
          leftRect: { x: pad, y: pad, w: W - pad * 2, h: topH },
          rightRect: { x: pad, y: pad + topH + gap, w: W - pad * 2, h: H - pad * 2 - gap - topH }
        };
      }
      var availW = W - pad * 2 - gap;
      var leftW = Math.round(availW * 0.61);
      return {
        compact: false,
        leftRect: { x: pad, y: pad, w: leftW, h: H - pad * 2 },
        rightRect: { x: pad + leftW + gap, y: pad, w: availW - leftW, h: H - pad * 2 }
      };
    }

    function drawBoatHull(ctx, x, y, headingRad, scale) {
      // headingRad is angle measured from upstream (-x) toward across-river (+y physics / -y screen)
      var angleScreen = Math.atan2(-Math.sin(headingRad), -Math.cos(headingRad));
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angleScreen);
      var L = 18 * scale;
      var B = 6.5 * scale;
      // Soft wake trail
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.moveTo(-L * 0.9, -B * 0.4);
      ctx.lineTo(-L * 1.9, -B * 1.15);
      ctx.lineTo(-L * 1.9, B * 1.15);
      ctx.lineTo(-L * 0.9, B * 0.4);
      ctx.closePath();
      ctx.fill();

      // Boat body pointing +x local
      ctx.beginPath();
      ctx.moveTo(L, 0);
      ctx.quadraticCurveTo(L * 0.35, -B, -L * 0.78, -B * 0.8);
      ctx.lineTo(-L * 0.9, 0);
      ctx.lineTo(-L * 0.78, B * 0.8);
      ctx.quadraticCurveTo(L * 0.35, B, L, 0);
      ctx.closePath();
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Deck accent
      ctx.beginPath();
      ctx.moveTo(L * 0.45, 0);
      ctx.lineTo(-L * 0.45, -B * 0.42);
      ctx.lineTo(-L * 0.45, B * 0.42);
      ctx.closePath();
      ctx.fillStyle = '#059669';
      ctx.fill();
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
      var meta = P.getBoatMeta(state.boat);
      var p = meta.params;
      var ev = P.evalBoat(state.boat, state.t);
      var sample = P.sampleBoatPath(state.boat, 64);

      drawPanelCard(
        ctx,
        layout.leftRect,
        p.flowProfile === 'parabolic' ? '俯视河道 · 江心急流抛物线流速' : '俯视河道 · 匀流速小船渡河',
        '河宽 d = ' + p.riverWidth.toFixed(0) + ' m · ' + meta.regimeLabel
      );
      drawPanelCard(
        ctx,
        layout.rightRect,
        '速度矢量圆合成图',
        '拖动蓝点改变船头方向'
      );

      /* ---- Left: River Arena ---- */
      var lr = layout.leftRect;
      var bankTop = lr.y + 62;
      var bankBot = lr.y + lr.h - 54;
      var riverH = Math.max(100, bankBot - bankTop);
      var riverX = lr.x + 14;
      var riverW = lr.w - 28;

      // Determine horizontal scaling so full trajectory + opposite dock fit comfortably
      var ghostStrat = p.strategy === 'minDist' ? 'minTime' : 'minDist';
      var ghostSample = p.showGhostCompare ? P.sampleBoatPath(state.boat, 48, ghostStrat) : null;
      var maxAbsX = Math.max(p.riverWidth * 0.65, Math.abs(meta.xLand));
      if (ghostSample && Number.isFinite(ghostSample.meta.xLand)) {
        maxAbsX = Math.max(maxAbsX, Math.abs(ghostSample.meta.xLand));
      }
      var minXWorld = Math.min(-p.riverWidth * 0.35, meta.xLand - 18);
      var maxXWorld = Math.max(p.riverWidth * 0.65, meta.xLand + 22);
      if (ghostSample && Number.isFinite(ghostSample.meta.xLand)) {
        minXWorld = Math.min(minXWorld, ghostSample.meta.xLand - 16);
        maxXWorld = Math.max(maxXWorld, ghostSample.meta.xLand + 16);
      }
      var scaleY = riverH / p.riverWidth;
      var scaleX = (riverW - 44) / Math.max(80, maxXWorld - minXWorld);
      var worldScale = Math.min(scaleY, scaleX * 1.15);
      // Anchor start dock horizontally for intuitive reading
      var dockFrac = maxXWorld > 0 && minXWorld < 0 ? (-minXWorld / (maxXWorld - minXWorld)) : 0.36;
      var startSX = riverX + 24 + (riverW - 48) * Math.max(0.22, Math.min(0.46, dockFrac));
      var useScaleX = Math.min(worldScale, (riverX + riverW - 26 - startSX) / Math.max(30, maxXWorld), (startSX - (riverX + 26)) / Math.max(30, -minXWorld));
      var toSX = function (xw) { return startSX + xw * useScaleX; };
      var toSY = function (yw) { return bankBot - (yw / p.riverWidth) * riverH; };

      // Water surface
      ctx.save();
      var waterGrad = ctx.createLinearGradient(0, bankTop, 0, bankBot);
      if (p.flowProfile === 'parabolic') {
        waterGrad.addColorStop(0, '#E0F2FE');
        waterGrad.addColorStop(0.5, '#BAE6FD');
        waterGrad.addColorStop(1, '#E0F2FE');
      } else {
        waterGrad.addColorStop(0, '#DBEAFE');
        waterGrad.addColorStop(1, '#EFF6FF');
      }
      ctx.fillStyle = waterGrad;
      ctx.fillRect(riverX, bankTop, riverW, riverH);

      // Animated streamlines
      var numRows = 6;
      var animT = Number.isFinite(state.t) ? state.t : 0;
      for (var ri = 1; ri <= numRows; ri += 1) {
        var uRow = ri / (numRows + 1);
        var syRow = bankBot - uRow * riverH;
        var vLocal = P.boatWaterSpeedAtU(uRow, p.vWater, p.flowProfile);
        var dashSpeed = (animT * (14 + vLocal * 9)) % 68;
        ctx.strokeStyle = p.flowProfile === 'parabolic'
          ? 'rgba(2, 132, 199, ' + (0.14 + 0.34 * (4 * uRow * (1 - uRow))).toFixed(2) + ')'
          : 'rgba(2, 132, 199, 0.28)';
        ctx.lineWidth = p.flowProfile === 'parabolic' ? 1.2 + 1.1 * (4 * uRow * (1 - uRow)) : 1.3;
        for (var sx = riverX - 40 + dashSpeed; sx < riverX + riverW - 10; sx += 68) {
          if (vLocal < 0.08) continue;
          var segLen = Math.min(34, 14 + vLocal * 2.2);
          var xA = Math.max(riverX + 2, sx);
          var xB = Math.min(riverX + riverW - 6, sx + segLen);
          if (xB - xA > 6) {
            ctx.beginPath();
            ctx.moveTo(xA, syRow);
            ctx.lineTo(xB, syRow);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(xB - 4, syRow - 2.5);
            ctx.lineTo(xB, syRow);
            ctx.lineTo(xB - 4, syRow + 2.5);
            ctx.stroke();
          }
        }
      }

      // Riverbanks
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(riverX, bankTop - 22, riverW, 22);
      ctx.fillRect(riverX, bankBot, riverW, 22);
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(riverX, bankTop);
      ctx.lineTo(riverX + riverW, bankTop);
      ctx.moveTo(riverX, bankBot);
      ctx.lineTo(riverX + riverW, bankBot);
      ctx.stroke();

      // Opposite dock reference line O -> O'
      CU.drawDashedGuide(ctx, toSX(0), bankTop, toSX(0), bankBot, { color: 'rgba(15,23,42,0.34)', dash: [4, 4], lineWidth: 1.3 });

      // Ghost comparison trajectory
      if (ghostSample && ghostSample.meta.regime !== 'equal_edge') {
        var gPts = ghostSample.points.map(function (pt) { return [toSX(pt.x), toSY(pt.y)]; });
        CU.drawCurve(ctx, gPts, { color: 'rgba(100,116,139,0.52)', lineWidth: 1.6, dash: [5, 5] });
        var gxEnd = toSX(ghostSample.meta.xLand);
        CU.drawParticle(ctx, gxEnd, bankTop, { radius: 3.4, fill: '#FFFFFF', stroke: '#64748B', strokeWidth: 1.5 });
        ctx.fillStyle = '#64748B';
        ctx.font = '500 10px ' + FONT_UI;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(ghostStrat === 'minTime' ? '最短时间参考' : '最短位移参考', Math.max(riverX + 38, Math.min(riverX + riverW - 38, gxEnd)), bankTop - 6);
      }

      // Active predicted path
      var predPts = sample.points.map(function (pt) { return [toSX(pt.x), toSY(pt.y)]; });
      CU.drawCurve(ctx, predPts, { color: 'rgba(5, 150, 105, 0.36)', lineWidth: 2, dash: [4, 4] });

      // Active traveled path
      var travPts = [];
      for (var ti = 0; ti < sample.points.length; ti += 1) {
        if (sample.points[ti].t <= ev.t + 1e-6) {
          travPts.push([toSX(sample.points[ti].x), toSY(sample.points[ti].y)]);
        }
      }
      var boatSX = toSX(ev.x);
      var boatSY = toSY(ev.y);
      travPts.push([boatSX, boatSY]);
      CU.drawCurve(ctx, travPts, { color: '#059669', lineWidth: 2.8 });

      // Docks O, O', landing P
      CU.drawParticle(ctx, toSX(0), bankBot, { radius: 5, fill: '#0F172A', stroke: '#FFFFFF', strokeWidth: 1.8 });
      CU.drawParticle(ctx, toSX(0), bankTop, { radius: 4.5, fill: '#FFFFFF', stroke: '#0F172A', strokeWidth: 1.8 });
      var landSX = toSX(meta.xLand);
      CU.drawParticle(ctx, landSX, bankTop, { radius: 5.5, fill: '#059669', stroke: '#FFFFFF', strokeWidth: 1.8 });

      ctx.fillStyle = '#0F172A';
      ctx.font = '700 11px ' + FONT_UI;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('出发点 O', toSX(0), bankBot + 6);
      ctx.textBaseline = 'bottom';
      ctx.fillText("正对岸 O'", toSX(0), bankTop - 25);

      // Drift dimension bracket along top bank
      if (Math.abs(meta.xLand) > 4) {
        ctx.fillStyle = '#047857';
        ctx.font = '600 10.5px ' + FONT_UI;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText('偏移 ' + (meta.xLand >= 0 ? '下游 ' : '上游 ') + Math.abs(meta.xLand).toFixed(1) + ' m', (toSX(0) + landSX) / 2, bankTop - 6);
      }

      // Water velocity label on river left
      drawBadge(
        ctx,
        '水流 → v水' + (p.flowProfile === 'parabolic' ? '(中) = ' : ' = ') + p.vWater.toFixed(1) + ' m/s',
        riverX + 86,
        bankTop + 18,
        'rgba(255,255,255,0.88)',
        '#0369A1',
        '#BAE6FD'
      );

      // Velocity arrows attached to boat
      var vScale = Math.max(5.5, Math.min(8.5, 42 / Math.max(3, p.vBoat, p.vWater)));
      var bxEnd = boatSX + ev.vbx * vScale;
      var byEnd = boatSY - ev.vby * vScale;
      var rxEnd = boatSX + ev.vx * vScale;
      var ryEnd = boatSY - ev.vy * vScale;

      // Parallelogram / tip-to-tail water arrow
      CU.drawDashedGuide(ctx, bxEnd, byEnd, rxEnd, ryEnd, { color: '#0284C7', dash: [3, 3], lineWidth: 1.5 });
      CU.drawArrow(ctx, boatSX, boatSY, bxEnd, byEnd, { color: '#2563EB', lineWidth: 2.2, headLength: 8 });
      if (ev.vwLocal > 0.08) {
        CU.drawArrow(ctx, bxEnd, byEnd, rxEnd, ryEnd, { color: '#0284C7', lineWidth: 2.0, headLength: 7 });
      }
      CU.drawArrow(ctx, boatSX, boatSY, rxEnd, ryEnd, { color: '#059669', lineWidth: 2.6, headLength: 9 });

      drawBoatHull(ctx, boatSX, boatSY, meta.thetaRad, 0.92);

      // Legend bottom strip
      drawBadge(
        ctx,
        '蓝：v船   浅蓝：v水   绿：v合（实际航迹）',
        lr.x + lr.w / 2,
        lr.y + lr.h - 17,
        '#F8FAFC',
        '#475569',
        '#CBD5E1'
      );
      ctx.restore();

      /* ---- Right: Interactive Speed Vector Circle ---- */
      var rr = layout.rightRect;
      ctx.save();
      roundedRect(ctx, rr.x + 2, rr.y + 30, rr.w - 4, rr.h - 32, 8);
      ctx.clip();

      var vcPadX = 28;
      var vcTop = rr.y + 62;
      var vcBot = rr.y + rr.h - 42;
      var vcW = Math.max(80, rr.w - vcPadX * 2);
      var vcH = Math.max(100, vcBot - vcTop);
      var horizSpan = p.vWater + p.vBoat * 2.15 + 1.2;
      var vertSpan = p.vBoat * 2.2 + 0.8;
      var pxPerMs = Math.min(vcW / horizSpan, vcH / vertSpan);
      var totalW = (p.vWater + p.vBoat) * pxPerMs;
      var originX = rr.x + vcPadX + Math.max(p.vBoat * pxPerMs * 0.15, (vcW - totalW) * 0.5 + p.vBoat * pxPerMs * 0.08);
      var originY = vcTop + vcH * 0.52;

      // Axes (bank line)
      CU.drawDashedGuide(ctx, rr.x + 18, originY, rr.x + rr.w - 18, originY, { color: '#94A3B8', dash: [4, 4], lineWidth: 1.2 });
      CU.drawDashedGuide(ctx, originX, vcTop - 2, originX, vcBot + 4, { color: '#CBD5E1', dash: [4, 4], lineWidth: 1.1 });

      // Tip of v_water vector = circle center
      var wTipX = originX + p.vWater * pxPerMs;
      var wTipY = originY;
      var circleR = p.vBoat * pxPerMs;
      var resTipX = wTipX + meta.vbx * pxPerMs;
      var resTipY = originY - meta.vby * pxPerMs;

      // Dashed circle showing all possible resultant velocity tips (radius = v_boat)
      if (p.showVectorCircle) {
        ctx.save();
        ctx.strokeStyle = 'rgba(37, 99, 235, 0.36)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(wTipX, wTipY, circleR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Vector v_water (cyan)
      if (p.vWater > 0.05) {
        CU.drawArrow(ctx, originX, originY, wTipX, wTipY, {
          color: '#0284C7',
          lineWidth: 2.5,
          headLength: 8,
          label: 'v水',
          labelPos: 'mid',
          labelSide: 'bottom',
          labelOffset: 13
        });
      }

      // Vector v_boat (from water tip to resultant tip, cobalt)
      CU.drawArrow(ctx, wTipX, wTipY, resTipX, resTipY, {
        color: '#2563EB',
        lineWidth: 2.5,
        headLength: 8,
        label: 'v船',
        labelPos: 'mid',
        labelSide: 'top',
        labelOffset: 13
      });

      // Vector v_resultant (origin to resultant tip, emerald)
      CU.drawArrow(ctx, originX, originY, resTipX, resTipY, {
        color: '#059669',
        lineWidth: 2.7,
        headLength: 9,
        label: 'v合',
        labelPos: 'mid',
        labelSide: 'left',
        labelOffset: 13
      });

      // Highlight tangency right-angle when v_b < v_w and minDist
      if (meta.regime === 'tangent') {
        var u1x = (wTipX - resTipX) / Math.max(1, circleR);
        var u1y = (wTipY - resTipY) / Math.max(1, circleR);
        var rLen = Math.hypot(originX - resTipX, originY - resTipY);
        var u2x = (originX - resTipX) / Math.max(1, rLen);
        var u2y = (originY - resTipY) / Math.max(1, rLen);
        drawRightAngle(ctx, resTipX, resTipY, u1x, u1y, u2x, u2y, 10, '#D97706');
        drawBadge(ctx, '切线极值：v船 ⊥ v合', rr.x + rr.w / 2, rr.y + 44, '#FFFBEB', '#B45309', '#FCD34D');
      } else if (meta.regime === 'perpendicular') {
        drawRightAngle(ctx, originX, originY, 1, 0, 0, -1, 10, '#059669');
        drawBadge(ctx, '船速 > 水速：合速度⊥岸（斜边为 v船）', rr.x + rr.w / 2, rr.y + 44, '#ECFDF5', '#047857', '#A7F3D0');
      } else if (meta.regime === 'equal_edge') {
        drawBadge(ctx, 'v船 = v水：无法垂直正对岸', rr.x + rr.w / 2, rr.y + 44, '#FEF2F2', '#B91C1C', '#FECACA');
      } else {
        drawBadge(ctx, 'θ(上游) = ' + meta.headingDeg.toFixed(1) + '° · v⊥ = ' + meta.vby.toFixed(2) + ' m/s', rr.x + rr.w / 2, rr.y + 44, '#EFF6FF', '#1D4ED8', '#BFDBFE');
      }

      // Origin & draggable handle at resTip
      CU.drawParticle(ctx, originX, originY, { radius: 3.6, fill: '#0F172A', stroke: '#FFFFFF', strokeWidth: 1.5 });
      CU.drawParticle(ctx, resTipX, resTipY, {
        radius: dragging ? 7 : 5.8,
        fill: '#2563EB',
        stroke: '#FFFFFF',
        strokeWidth: 2,
        halo: true,
        haloColor: 'rgba(37,99,235,0.22)',
        haloPad: 6
      });

      // Summary line at bottom of vector card
      ctx.save();
      ctx.fillStyle = '#475569';
      ctx.font = '600 11px ' + FONT_UI;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        '合速度 |v合| = ' + meta.vResUniform.toFixed(2) + ' m/s   ·   t = ' + meta.duration.toFixed(1) + ' s',
        rr.x + rr.w / 2,
        rr.y + rr.h - 22
      );
      ctx.restore();
      ctx.restore();

      lastGeo = {
        centerX: wTipX,
        centerY: wTipY,
        radius: circleR,
        handleX: resTipX,
        handleY: resTipY
      };
    }

    function pointerToHeadingDeg(x, y) {
      if (!lastGeo) return null;
      var dx = x - lastGeo.centerX;
      var dy = lastGeo.centerY - y; // upward positive
      if (dy < 2) dy = 2;
      // Angle measured from upstream (-x) toward across-river (+y)
      var deg = Math.atan2(dy, -dx) * 180 / Math.PI;
      return Math.round(Math.max(15, Math.min(165, deg)) * 10) / 10;
    }

    function handlePointerDown(x, y, onChange) {
      if (!lastGeo) return false;
      var distHandle = Math.hypot(x - lastGeo.handleX, y - lastGeo.handleY);
      var distRing = Math.abs(Math.hypot(x - lastGeo.centerX, y - lastGeo.centerY) - lastGeo.radius);
      if (distHandle <= 24 || (y <= lastGeo.centerY + 8 && distRing <= 16)) {
        dragging = true;
        var deg = pointerToHeadingDeg(x, y);
        if (deg !== null && typeof onChange === 'function') {
          onChange({ strategy: 'manual', headingDeg: deg });
        }
        return true;
      }
      return false;
    }

    function handlePointerMove(x, y, onChange) {
      if (!lastGeo) return { cursor: 'default' };
      var distHandle = Math.hypot(x - lastGeo.handleX, y - lastGeo.handleY);
      var distRing = Math.abs(Math.hypot(x - lastGeo.centerX, y - lastGeo.centerY) - lastGeo.radius);
      if (!dragging) {
        return { cursor: (distHandle <= 24 || (y <= lastGeo.centerY + 8 && distRing <= 16)) ? 'grab' : 'default' };
      }
      var deg = pointerToHeadingDeg(x, y);
      if (deg !== null && typeof onChange === 'function') {
        onChange({ strategy: 'manual', headingDeg: deg });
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
