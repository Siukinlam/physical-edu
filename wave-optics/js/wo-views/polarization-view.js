/**
 * Module 4 View Renderer: Optical Polarization (Malus's Law, Glare Sunglasses, 3D Cinema).
 *   1. analyzer - Oblique optical bench with natural light -> P1 -> polarized wave -> draggable P2
 *                 -> transmitted wave -> screen, plus synced I2/I1 = cos²θ curve and rope/spring inset.
 *   2. glare    - Sun -> water/glass Brewster reflection schematic + live "through sunglasses" water scene
 *                 where horizontal glare disappears at 90° vertical lens axis to reveal underwater fish.
 *   3. cinema3d - Dual orthogonal projectors (0°/90°) -> metallic screen -> 3D glasses + L/R/Binocular previews.
 * Classic <script defer> UMD attaching to window.EduWoLab.Views.polarization.
 */
(function (root, factory) {
  var api = factory(
    root && root.EduWoLab ? root.EduWoLab.Physics : null,
    root && root.EduWaveLab ? root.EduWaveLab.CanvasUtils : null
  );
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.EduWoLab = root.EduWoLab || {};
    root.EduWoLab.Views = root.EduWoLab.Views || {};
    root.EduWoLab.Views.polarization = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function (PhysicsDep, CUDep) {
    'use strict';

    var CANVAS_ID = 'canvas-wo-polarization';
    var lastGeo = null;
    var draggingP2 = false;
    var hoverP2 = false;

    function getDeps() {
      var g = typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null;
      return {
        P: PhysicsDep || (g && g.EduWoLab ? g.EduWoLab.Physics : null),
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

    function drawPanelCard(ctx, rect, title, dark) {
      ctx.save();
      roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
      ctx.fillStyle = dark ? '#0B1120' : '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = dark ? '#1E293B' : '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.stroke();
      if (title) {
        ctx.fillStyle = dark ? 'rgba(226, 232, 240, 0.9)' : '#334155';
        ctx.font = '700 11px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(title, rect.x + 12, rect.y + 8);
      }
      ctx.restore();
    }

    function drawPolarizerDisc(ctx, cx, cy, r, axisDeg, label, highlight, strokeColor) {
      var rad = (-axisDeg * Math.PI) / 180; // 90 deg = vertical up, 0 deg = horizontal right
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = highlight ? 'rgba(124, 58, 237, 0.14)' : 'rgba(241, 245, 249, 0.88)';
      ctx.fill();
      ctx.strokeStyle = strokeColor || (highlight ? '#7C3AED' : '#475569');
      ctx.lineWidth = highlight ? 2.5 : 1.8;
      ctx.stroke();

      // Parallel slit lines along transmission axis
      var cosA = Math.cos(rad);
      var sinA = Math.sin(rad);
      var perpX = -sinA;
      var perpY = cosA;
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.35)';
      ctx.lineWidth = 1;
      for (var d = -r * 0.72; d <= r * 0.72 + 0.1; d += r * 0.24) {
        var halfLen = Math.sqrt(Math.max(0, r * r * 0.86 - d * d));
        ctx.beginPath();
        ctx.moveTo(cx + perpX * d - cosA * halfLen, cy + perpY * d - sinA * halfLen);
        ctx.lineTo(cx + perpX * d + cosA * halfLen, cy + perpY * d + sinA * halfLen);
        ctx.stroke();
      }

      // Main bold transmission axis arrow
      ctx.strokeStyle = strokeColor || '#7C3AED';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx - cosA * (r * 0.82), cy - sinA * (r * 0.82));
      ctx.lineTo(cx + cosA * (r * 0.82), cy + sinA * (r * 0.82));
      ctx.stroke();

      // Top draggable handle knob on main axis
      if (highlight) {
        ctx.beginPath();
        ctx.arc(cx + cosA * r, cy + sinA * r, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#7C3AED';
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      ctx.fillStyle = '#0F172A';
      ctx.font = '700 10px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, cx, cy + r + 14);
      ctx.restore();
    }

    /* ---- Sub-mode 1: Two Polarizers & Malus's Law ---- */
    function renderAnalyzer(ctx, W, H, p, t, P, CU) {
      var compact = W < 620;
      var pad = compact ? 10 : 14;
      var gap = compact ? 8 : 11;
      var availW = W - pad * 2;
      var availH = H - pad * 2 - gap;
      var topH = Math.round(availH * 0.59);
      var botH = availH - topH;

      var topRect = { x: pad, y: pad, w: availW, h: topH };
      var botLeftW = p.showMechanicalAnalogy && !compact ? Math.round(availW * 0.54) : availW;
      var botCurveRect = { x: pad, y: pad + topH + gap, w: botLeftW, h: botH };
      var botAnalogyRect =
        p.showMechanicalAnalogy && !compact
          ? { x: pad + botLeftW + gap, y: pad + topH + gap, w: availW - botLeftW - gap, h: botH }
          : null;

      var ev = P.evalAnalyzer(p);

      drawPanelCard(ctx, topRect, '偏振光路 · 可直接拖动检偏器 P₂ 旋转透振方向', false);
      drawPanelCard(ctx, botCurveRect, '马吕斯定律 I₂ / I₁ = cos²θ', false);
      if (botAnalogyRect) {
        drawPanelCard(ctx, botAnalogyRect, '机械波类比：为何偏振证明光是横波？', false);
      }

      var cy = topRect.y + Math.round(topRect.h * 0.52);
      var discR = Math.min(44, Math.max(28, topRect.h * 0.24));
      var xSrc = topRect.x + Math.round(topRect.w * 0.11);
      var xP1 = topRect.x + Math.round(topRect.w * 0.34);
      var xP2 = topRect.x + Math.round(topRect.w * 0.62);
      var xScr = topRect.x + Math.round(topRect.w * 0.87);

      lastGeo = {
        mode: 'analyzer',
        p2Cx: xP2,
        p2Cy: cy,
        p2R: discR
      };

      var phase = t * 5.2;

      ctx.save();
      // Optical axis baseline
      CU.drawDashedGuide(ctx, xSrc, cy, xScr, cy, { color: '#CBD5E1', dash: [4, 4], lineWidth: 1.2 });

      // Unpolarized source star vectors
      for (var ai = 0; ai < 6; ai += 1) {
        var ang = (ai * Math.PI) / 6 + Math.sin(phase * 0.4 + ai) * 0.08;
        var vx = Math.cos(ang) * 20;
        var vy = Math.sin(ang) * 20;
        ctx.strokeStyle = 'rgba(217, 119, 6, 0.72)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(xSrc - vx, cy - vy);
        ctx.lineTo(xSrc + vx, cy + vy);
        ctx.stroke();
      }
      ctx.fillStyle = '#B45309';
      ctx.font = '700 10px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('自然光 I₀', xSrc, cy + discR + 14);

      // Wave between P1 and P2 (polarized at p1Deg)
      var r1 = (-p.p1Deg * Math.PI) / 180;
      var ux1 = Math.cos(r1) * 0.42;
      var uy1 = Math.sin(r1);
      var wStart1 = xP1 + discR * 0.55;
      var wEnd1 = xP2 - discR * 0.55;
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (var s1 = 0; s1 <= 64; s1 += 1) {
        var u1 = s1 / 64;
        var wx = wStart1 + (wEnd1 - wStart1) * u1;
        var osc = Math.sin(u1 * 6 * Math.PI - phase) * 24;
        var px = wx + ux1 * osc;
        var py = cy + uy1 * osc;
        if (s1 === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Wave between P2 and screen (polarized at p2Deg, scaled by cos theta)
      var r2 = (-p.p2Deg * Math.PI) / 180;
      var ux2 = Math.cos(r2) * 0.42;
      var uy2 = Math.sin(r2);
      var wStart2 = xP2 + discR * 0.55;
      var wEnd2 = xScr - 16;
      var outAmp = 24 * ev.ampRatio;
      ctx.strokeStyle = ev.isExtinction ? '#94A3B8' : '#0F766E';
      ctx.lineWidth = ev.isExtinction ? 1.4 : 2;
      ctx.beginPath();
      for (var s2 = 0; s2 <= 64; s2 += 1) {
        var u2 = s2 / 64;
        var wx2 = wStart2 + (wEnd2 - wStart2) * u2;
        var osc2 = Math.sin(u2 * 6 * Math.PI - phase) * outAmp;
        var px2 = wx2 + ux2 * osc2;
        var py2 = cy + uy2 * osc2;
        if (s2 === 0) ctx.moveTo(px2, py2);
        else ctx.lineTo(px2, py2);
      }
      ctx.stroke();

      // Draw P1 and draggable P2
      drawPolarizerDisc(ctx, xP1, cy, discR, p.p1Deg, '起偏器 P₁ (' + Math.round(p.p1Deg) + '°)', false, '#2563EB');
      drawPolarizerDisc(
        ctx,
        xP2,
        cy,
        discR,
        p.p2Deg,
        '检偏器 P₂ (' + Math.round(p.p2Deg % 180) + '°)',
        draggingP2 || hoverP2 || true,
        '#7C3AED'
      );

      // Output glowing intensity screen
      var scrW = 34;
      var scrH = discR * 1.9;
      roundedRect(ctx, xScr - scrW / 2, cy - scrH / 2, scrW, scrH, 6);
      ctx.fillStyle = '#0F172A';
      ctx.fill();
      var gLum = Math.round(255 * Math.pow(ev.i2OverI1, 0.55));
      var spotGrad = ctx.createRadialGradient(xScr, cy, 2, xScr, cy, discR * 0.72);
      spotGrad.addColorStop(0, 'rgba(' + gLum + ',' + Math.round(gLum * 0.96) + ',' + Math.round(gLum * 0.75) + ',0.98)');
      spotGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = spotGrad;
      ctx.fillRect(xScr - scrW / 2 + 2, cy - scrH / 2 + 2, scrW - 4, scrH - 4);
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.5;
      roundedRect(ctx, xScr - scrW / 2, cy - scrH / 2, scrW, scrH, 6);
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = '700 10px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ev.isExtinction ? '消光（暗）' : '光强 ' + Math.round(ev.i2OverI1 * 100) + '% I₁', xScr, cy + discR + 14);
      ctx.restore();

      /* Bottom-left: Malus cos²(θ) curve */
      var rx = botCurveRect.x + 32;
      var rw = Math.max(80, botCurveRect.w - 48);
      var ry = botCurveRect.y + 32;
      var rh = Math.max(46, botCurveRect.h - 54);
      var pts = [];
      for (var deg = 0; deg <= 180; deg += 3) {
        var c = Math.cos((deg * Math.PI) / 180);
        pts.push([rx + (deg / 180) * rw, ry + rh - c * c * rh]);
      }
      ctx.save();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rx, ry + rh);
      ctx.lineTo(rx + rw, ry + rh);
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx, ry + rh);
      ctx.stroke();
      CU.drawCurve(ctx, pts, { color: '#7C3AED', lineWidth: 2.2 });

      var curDeg = ev.thetaDeg;
      var mx = rx + (curDeg / 180) * rw;
      var my = ry + rh - ev.i2OverI1 * rh;
      CU.drawDashedGuide(ctx, mx, ry, mx, ry + rh, { color: '#D97706', dash: [3, 3], lineWidth: 1.2 });
      ctx.beginPath();
      ctx.arc(mx, my, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#D97706';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = '#64748B';
      ctx.font = '500 9.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      [0, 45, 90, 135, 180].forEach(function (tk) {
        ctx.fillText(tk + '°', rx + (tk / 180) * rw, ry + rh + 11);
      });
      ctx.restore();

      /* Bottom-right: Transverse rope vs longitudinal spring analogy */
      if (botAnalogyRect) {
        var ax = botAnalogyRect.x + 14;
        var aw = botAnalogyRect.w - 28;
        var yRope = botAnalogyRect.y + botAnalogyRect.h * 0.44;
        var ySpring = botAnalogyRect.y + botAnalogyRect.h * 0.78;
        var slitX = ax + aw * 0.52;

        ctx.save();
        // Vertical slit barriers
        ctx.fillStyle = '#475569';
        ctx.fillRect(slitX - 3, yRope - 18, 6, 36);
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(slitX - 1.5, yRope - 12, 3, 24);

        // Transverse rope wave blocked when theta near 90°
        ctx.strokeStyle = '#2563EB';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (var i = 0; i <= 30; i += 1) {
          var u = i / 30;
          var x = ax + (slitX - ax - 6) * u;
          var y = yRope - Math.sin(u * 4 * Math.PI - phase) * 9;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        var ropePass = ev.ampRatio;
        ctx.strokeStyle = ropePass < 0.12 ? '#DC2626' : '#0F766E';
        ctx.beginPath();
        for (var i2 = 0; i2 <= 24; i2 += 1) {
          var u2 = i2 / 24;
          var x2 = slitX + 6 + (ax + aw - (slitX + 6)) * u2;
          var y2 = yRope - Math.sin(u2 * 3 * Math.PI - phase) * 9 * ropePass;
          if (i2 === 0) ctx.moveTo(x2, y2);
          else ctx.lineTo(x2, y2);
        }
        ctx.stroke();

        // Longitudinal spring wave always passes straight through slit
        ctx.fillStyle = '#64748B';
        for (var d = 0; d < 16; d += 1) {
          var sx = ax + (d / 15) * aw + Math.sin(d * 0.9 - phase) * 3.5;
          ctx.beginPath();
          ctx.arc(sx, ySpring, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#475569';
        ctx.font = '600 9.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('横波（绳波）：受狭缝方向阻挡 ' + (ropePass < 0.12 ? '✗ 无法通过' : '✓ 按 cosθ 通过'), ax, yRope - 25);
        ctx.fillText('纵波（声/弹簧波）：无偏振现象，始终直接通过', ax, ySpring - 16);
        ctx.restore();
      }
    }

    /* ---- Sub-mode 2: Brewster Reflection Glare & Polarized Sunglasses ---- */
    function renderGlare(ctx, W, H, p, P, CU) {
      lastGeo = { mode: 'glare' };
      var compact = W < 620;
      var pad = compact ? 10 : 14;
      var gap = compact ? 8 : 12;
      var availW = W - pad * 2;
      var fullH = H - pad * 2;
      var leftRect = { x: pad, y: pad, w: Math.round(availW * 0.50), h: fullH };
      var rightRect = { x: pad + leftRect.w + gap, y: pad, w: availW - leftRect.w - gap, h: fullH };
      var ev = P.evalGlare(p);

      drawPanelCard(ctx, leftRect, ev.mediumName + '反射起偏与布儒斯特角 (θB = ' + ev.brewsterDeg.toFixed(1) + '°)', false);
      drawPanelCard(ctx, rightRect, '透过偏振镜视角（透振轴 ' + Math.round(p.lensAxisDeg) + '°）', true);

      /* Left: Ray diagram */
      var lx = leftRect.x;
      var lw = leftRect.w;
      var ySurf = leftRect.y + Math.round(leftRect.h * 0.57);
      var hitX = lx + lw * 0.50;
      var tiRad = (p.incidenceDeg * Math.PI) / 180;
      var rayLen = Math.min(lw * 0.36, leftRect.h * 0.38);
      var sx = hitX - Math.sin(tiRad) * rayLen;
      var sy = ySurf - Math.cos(tiRad) * rayLen;
      var rx = hitX + Math.sin(tiRad) * rayLen;
      var ry = ySurf - Math.cos(tiRad) * rayLen;

      ctx.save();
      // Water / glass block
      ctx.fillStyle = p.medium === 'glass' ? 'rgba(148, 163, 184, 0.25)' : 'rgba(14, 165, 233, 0.22)';
      ctx.fillRect(lx + 12, ySurf, lw - 24, leftRect.y + leftRect.h - ySurf - 16);
      ctx.strokeStyle = p.medium === 'glass' ? '#475569' : '#0284C7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(lx + 12, ySurf);
      ctx.lineTo(lx + lw - 12, ySurf);
      ctx.stroke();

      // Normal dashed line
      CU.drawDashedGuide(ctx, hitX, ySurf - rayLen - 8, hitX, ySurf + 70, { color: '#94A3B8', dash: [4, 4], lineWidth: 1.2 });

      // Incident natural sunlight
      CU.drawArrow(ctx, sx, sy, hitX, ySurf, { color: '#D97706', lineWidth: 2.2, headLength: 7 });
      // Reflected glare ray (mostly horizontal s-polarized dots!)
      CU.drawArrow(ctx, hitX, ySurf, rx, ry, { color: '#DC2626', lineWidth: 2.2, headLength: 7 });
      for (var d = 0.25; d <= 0.78; d += 0.24) {
        var px = hitX + (rx - hitX) * d;
        var py = ySurf + (ry - ySurf) * d;
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = '#DC2626';
        ctx.fill();
      }

      // Sunglasses miniature lens intercepting reflected glare
      var gx = hitX + (rx - hitX) * 0.85;
      var gy = ySurf + (ry - ySurf) * 0.85;
      drawPolarizerDisc(ctx, gx, gy, 18, p.lensAxisDeg, '', false, '#7C3AED');

      // Refracted beam
      var sinT = Math.sin(tiRad) / ev.n;
      var tRad = Math.asin(Math.min(1, sinT));
      CU.drawArrow(ctx, hitX, ySurf, hitX + Math.sin(tRad) * 68, ySurf + Math.cos(tRad) * 68, {
        color: '#0F766E',
        lineWidth: 1.6,
        headLength: 6
      });

      ctx.fillStyle = '#0F172A';
      ctx.font = '700 10px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('● 点 = 水平偏振眩光 (占 ' + Math.round(ev.polarizationDegree * 100) + '%)', lx + lw * 0.5, leftRect.y + leftRect.h - 24);
      ctx.fillStyle = '#B45309';
      ctx.textAlign = 'right';
      ctx.fillText('θᵢ = ' + Math.round(p.incidenceDeg) + '°', hitX - 6, ySurf - rayLen * 0.62);
      ctx.restore();

      /* Right: Live "Through Polarized Sunglasses" Water Scene */
      var wx = rightRect.x + 14;
      var wy = rightRect.y + 34;
      var ww = rightRect.w - 28;
      var wh = rightRect.h - 68;

      ctx.save();
      roundedRect(ctx, wx, wy, ww, wh, 8);
      ctx.clip();

      // Deep underwater backdrop
      var waterGrad = ctx.createLinearGradient(0, wy, 0, wy + wh);
      waterGrad.addColorStop(0, '#0C4A6E');
      waterGrad.addColorStop(1, '#082F49');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(wx, wy, ww, wh);

      // Pebbles at bottom
      ctx.fillStyle = '#334155';
      for (var pi = 0; pi < 9; pi += 1) {
        var pxP = wx + (pi + 0.5) * (ww / 9);
        ctx.beginPath();
        ctx.ellipse(pxP, wy + wh - 12, 16 + (pi % 3) * 5, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Swimming fish revealed as glare decreases!
      function drawFish(fx, fy, scale, col) {
        ctx.save();
        ctx.translate(fx, fy);
        ctx.scale(scale, scale);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(0, 0, 22, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(-32, -9);
        ctx.lineTo(-32, 9);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(13, -2, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      drawFish(wx + ww * 0.34, wy + wh * 0.48, 1.0, '#F59E0B');
      drawFish(wx + ww * 0.68, wy + wh * 0.66, -0.82, '#38BDF8');

      // Surface glare overlay proportional to residual glareAfter!
      var glareAlpha = Math.max(0, Math.min(0.92, (ev.glareAfter / Math.max(0.01, ev.glareBefore)) * 0.88));
      var gGrad = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
      gGrad.addColorStop(0, 'rgba(255, 255, 255, ' + glareAlpha.toFixed(3) + ')');
      gGrad.addColorStop(0.5, 'rgba(241, 245, 249, ' + (glareAlpha * 0.78).toFixed(3) + ')');
      gGrad.addColorStop(1, 'rgba(255, 255, 255, ' + (glareAlpha * 0.92).toFixed(3) + ')');
      ctx.fillStyle = gGrad;
      ctx.fillRect(wx, wy, ww, wh);
      ctx.restore();

      ctx.save();
      ctx.fillStyle = ev.glareSuppressionPct > 70 ? '#5EEAD4' : '#FCA5A5';
      ctx.font = '700 10.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        p.lensAxisDeg >= 78
          ? '眩光抑制 ' + Math.round(ev.glareSuppressionPct) + '% · 水下清晰可见！'
          : '镜片接近水平，眩光穿透刺眼',
        rightRect.x + rightRect.w / 2,
        wy + wh + 14
      );
      ctx.restore();
    }

    /* ---- Sub-mode 3: Polarized 3D Cinema ---- */
    function renderCinema3d(ctx, W, H, p, P, CU) {
      lastGeo = { mode: 'cinema3d' };
      var compact = W < 620;
      var pad = compact ? 10 : 14;
      var gap = compact ? 8 : 12;
      var availW = W - pad * 2;
      var fullH = H - pad * 2;
      var leftRect = { x: pad, y: pad, w: Math.round(availW * 0.46), h: fullH };
      var rightRect = { x: pad + leftRect.w + gap, y: pad, w: availW - leftRect.w - gap, h: fullH };
      var ev = P.evalCinema3d(p);

      drawPanelCard(ctx, leftRect, '正交偏振投影 (0° / 90°) 与眼镜', false);
      drawPanelCard(ctx, rightRect, '观影视觉预览：' + ev.effectLabel, true);

      /* Left: Dual projector schematic */
      var lx = leftRect.x;
      var lw = leftRect.w;
      var cy = leftRect.y + leftRect.h * 0.45;
      var scrX = lx + lw - 24;

      ctx.save();
      roundedRect(ctx, lx + 16, cy - 52, 54, 28, 5);
      ctx.fillStyle = '#DBEAFE';
      ctx.fill();
      ctx.strokeStyle = '#2563EB';
      ctx.stroke();
      ctx.fillStyle = '#1E40AF';
      ctx.font = '700 10px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('左机 0°', lx + 43, cy - 35);

      roundedRect(ctx, lx + 16, cy + 24, 54, 28, 5);
      ctx.fillStyle = '#FCE7F3';
      ctx.fill();
      ctx.strokeStyle = '#DB2777';
      ctx.stroke();
      ctx.fillStyle = '#9D174D';
      ctx.fillText('右机 90°', lx + 43, cy + 41);

      CU.drawArrow(ctx, lx + 70, cy - 38, scrX - 6, cy - 8, { color: '#2563EB', lineWidth: 1.8, headLength: 6 });
      CU.drawArrow(ctx, lx + 70, cy + 38, scrX - 6, cy + 8, { color: '#DB2777', lineWidth: 1.8, headLength: 6 });

      // Metallic silver screen
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(scrX - 4, cy - 68, 8, 136);
      ctx.fillStyle = '#334155';
      ctx.fillText('金属保偏幕', scrX - 24, cy + 84);

      // Glasses tilted by tiltDeg
      var gx = lx + lw * 0.52;
      var gy = leftRect.y + leftRect.h - 46;
      ctx.translate(gx, gy);
      ctx.rotate((p.tiltDeg * Math.PI) / 180);
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.4;
      roundedRect(ctx, -38, -14, 30, 24, 5);
      ctx.fillStyle = 'rgba(37, 99, 235, 0.22)';
      ctx.fill();
      ctx.stroke();
      roundedRect(ctx, 8, -14, 30, 24, 5);
      ctx.fillStyle = 'rgba(219, 39, 119, 0.22)';
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.lineTo(8, -4);
      ctx.stroke();
      ctx.font = '700 9px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#1E40AF';
      ctx.fillText('L 0°', -23, -2);
      ctx.fillStyle = '#9D174D';
      ctx.fillText('R 90°', 23, -2);
      ctx.restore();

      /* Right: Left eye / Right eye / Binocular viewports */
      var rx = rightRect.x + 14;
      var rw = rightRect.w - 28;
      var boxW = (rw - 12) / 2;
      var boxH = Math.min(96, (rightRect.h - 90) * 0.45);
      var yTop = rightRect.y + 38;
      var yBot = yTop + boxH + 18;

      function drawEyeFrame(x, y, w, h, title, blueAlpha, pinkAlpha) {
        ctx.save();
        roundedRect(ctx, x, y, w, h, 7);
        ctx.fillStyle = '#020617';
        ctx.fill();
        ctx.strokeStyle = '#334155';
        ctx.stroke();

        // Blue star slightly shifted left (left eye view)
        var cx = x + w / 2;
        var cyF = y + h / 2 + 4;
        if (blueAlpha > 0.02) {
          ctx.fillStyle = 'rgba(59, 130, 246, ' + blueAlpha.toFixed(2) + ')';
          ctx.beginPath();
          ctx.arc(cx - 10, cyF, 17, 0, Math.PI * 2);
          ctx.fill();
        }
        // Pink circle slightly shifted right (right eye view)
        if (pinkAlpha > 0.02) {
          ctx.fillStyle = 'rgba(236, 72, 153, ' + pinkAlpha.toFixed(2) + ')';
          ctx.beginPath();
          ctx.arc(cx + 10, cyF, 17, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#E2E8F0';
        ctx.font = '600 9.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(title, cx, y + 12);
        ctx.restore();
      }

      drawEyeFrame(rx, yTop, boxW, boxH, '左眼接收画面', ev.leftDesired, ev.leftLeak);
      drawEyeFrame(rx + boxW + 12, yTop, boxW, boxH, '右眼接收画面', ev.rightLeak, ev.rightDesired);
      drawEyeFrame(
        rx,
        yBot,
        rw,
        Math.max(70, rightRect.h - (yBot - rightRect.y) - 22),
        '大脑双眼融合 · 歪头角 φ = ' + Math.round(p.tiltDeg) + '°（串扰 ' + Math.round(ev.crosstalkPct) + '%）',
        Math.max(ev.leftDesired, ev.rightLeak),
        Math.max(ev.rightDesired, ev.leftLeak)
      );
    }

    function render(canvas, state, options) {
      var deps = getDeps();
      var P = deps.P;
      var CU = deps.CU;
      if (!canvas || !P || !CU) return;
      var opts = options || {};
      var p = P.sanitizePolarizationParams(state.polarization);
      var setup = CU.setupHiDPICanvas(canvas, opts.layout || {});
      if (!setup || !setup.ctx || setup.skipped || setup.cssWidth <= 0 || setup.cssHeight <= 0) return;
      var ctx = setup.ctx;
      var W = setup.cssWidth;
      var H = setup.cssHeight;

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 0, W, H);

      var t = Number.isFinite(state.t) ? state.t : 0;
      if (p.mode === 'glare') {
        renderGlare(ctx, W, H, p, P, CU);
      } else if (p.mode === 'cinema3d') {
        renderCinema3d(ctx, W, H, p, P, CU);
      } else {
        renderAnalyzer(ctx, W, H, p, t, P, CU);
      }
    }

    function hitP2(x, y) {
      if (!lastGeo || lastGeo.mode !== 'analyzer') return false;
      return Math.hypot(x - lastGeo.p2Cx, y - lastGeo.p2Cy) <= lastGeo.p2R + 18;
    }

    function pointerToP2Deg(x, y) {
      if (!lastGeo || lastGeo.mode !== 'analyzer') return null;
      var rad = Math.atan2(-(y - lastGeo.p2Cy), x - lastGeo.p2Cx);
      var deg = (rad * 180) / Math.PI;
      if (deg < 0) deg += 360;
      return Math.round(deg) % 360;
    }

    function handlePointerDown(x, y, onChange) {
      if (!hitP2(x, y)) return false;
      draggingP2 = true;
      var deg = pointerToP2Deg(x, y);
      if (deg !== null && typeof onChange === 'function') onChange({ p2Deg: deg });
      return true;
    }

    function handlePointerMove(x, y, onChange) {
      hoverP2 = hitP2(x, y);
      if (!draggingP2) return { cursor: hoverP2 ? 'grab' : 'default' };
      var deg = pointerToP2Deg(x, y);
      if (deg !== null && typeof onChange === 'function') onChange({ p2Deg: deg });
      return { cursor: 'grabbing' };
    }

    function handlePointerUp() {
      var was = draggingP2;
      draggingP2 = false;
      return was;
    }

    return Object.freeze({
      CANVAS_ID: CANVAS_ID,
      render: render,
      handlePointerDown: handlePointerDown,
      handlePointerMove: handlePointerMove,
      handlePointerUp: handlePointerUp,
      isDragging: function () { return draggingP2; }
    });
  }
);
