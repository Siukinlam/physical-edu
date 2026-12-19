/**
 * Module 1 View Renderer: Thin-Film Interference (Soap Film & Anti-Reflection Coating).
 * Soap mode:
 *   Left   - Magnified vertical soap film cross-section (air | soap | air) with animated rays,
 *            half-wave loss badges (前表面 +λ/2 vs 后表面 无), draggable height probe, phase wavelet inset.
 *   Middle - Darkroom wire-frame soap film showing horizontal mono/white fringes (top dark!).
 *   Right  - Synchronized reflected intensity curve I_ref(h) and local thickness indicator.
 * AR Coating mode:
 *   Left   - Air / MgF2 / Glass cross-section with BOTH half-wave losses canceling out + wave animation.
 *   Middle - Photorealistic camera lens surface rendered in exact computed reflected tint (purple @ 100nm).
 *   Right  - Reflectance spectrum R(λ) over 380-760 nm with rainbow wavelength bar & green dip marker.
 * Classic <script defer> UMD attaching to window.EduWoLab.Views.film.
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
    root.EduWoLab.Views.film = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function (PhysicsDep, CUDep) {
    'use strict';

    var CANVAS_ID = 'canvas-wo-film';
    var lastGeo = null;
    var hoverProbe = false;
    var draggingProbe = false;
    var offscreen = null;

    function getDeps() {
      var g = typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null;
      return {
        P: PhysicsDep || (g && g.EduWoLab ? g.EduWoLab.Physics : null),
        CU: CUDep || (g && g.EduWaveLab ? g.EduWaveLab.CanvasUtils : null)
      };
    }

    function ensureOffscreen(w, h) {
      if (typeof document === 'undefined') return null;
      if (!offscreen) offscreen = document.createElement('canvas');
      if (offscreen.width !== w || offscreen.height !== h) {
        offscreen.width = w;
        offscreen.height = h;
      }
      return offscreen;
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
        ctx.fillStyle = dark ? 'rgba(226, 232, 240, 0.88)' : '#334155';
        ctx.font = '700 11px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(title, rect.x + 12, rect.y + 9);
      }
      ctx.restore();
    }

    function drawWaveAlongSegment(ctx, x1, y1, x2, y2, amp, freq, phase, color, lineWidth) {
      var dx = x2 - x1;
      var dy = y2 - y1;
      var len = Math.hypot(dx, dy);
      if (len < 6) return;
      var nx = -dy / len;
      var ny = dx / len;
      var steps = Math.max(24, Math.round(len / 2.5));
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth || 1.6;
      ctx.beginPath();
      for (var i = 0; i <= steps; i += 1) {
        var u = i / steps;
        var s = Math.sin(u * len * freq - phase) * amp;
        var px = x1 + dx * u + nx * s;
        var py = y1 + dy * u + ny * s;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }

    function drawBadge(ctx, text, cx, cy, bg, fg, border) {
      ctx.save();
      ctx.font = '600 10px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      var tw = ctx.measureText(text).width;
      var padX = 7;
      var bh = 18;
      var bw = tw + padX * 2;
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

    function computeSoapLayout(W, H) {
      var compact = W < 620;
      var pad = compact ? 10 : 14;
      var gap = compact ? 8 : 12;
      var availW = W - pad * 2;
      var fullH = H - pad * 2;
      var leftW = Math.max(180, Math.round(availW * (compact ? 0.44 : 0.46)));
      var midW = Math.max(100, Math.round(availW * (compact ? 0.28 : 0.255)));
      var rightW = Math.max(110, availW - leftW - midW - gap * 2);
      var leftRect = { x: pad, y: pad, w: leftW, h: fullH };
      var midRect = { x: leftRect.x + leftW + gap, y: pad, w: midW, h: fullH };
      var rightRect = { x: midRect.x + midW + gap, y: pad, w: rightW, h: fullH };

      var topY = pad + 44;
      var botY = pad + fullH - 30;
      return {
        mode: 'soap',
        compact: compact,
        leftRect: leftRect,
        midRect: midRect,
        rightRect: rightRect,
        topY: topY,
        botY: botY,
        filmSpanH: Math.max(80, botY - topY)
      };
    }

    function renderSoapMode(ctx, W, H, p, t, drainOffsetNm, P, CU) {
      var geo = computeSoapLayout(W, H);
      lastGeo = geo;

      drawPanelCard(ctx, geo.leftRect, '肥皂膜纵截面放大 · 前后表面反射光程差', false);
      drawPanelCard(ctx, geo.midRect, '暗室观察 · 水平条纹', true);
      drawPanelCard(ctx, geo.rightRect, '反射相对光强 I(h)', false);

      var uProbe = p.probeU;
      var probeY = geo.topY + uProbe * geo.filmSpanH;
      var ev = P.evalSoapFilm(uProbe, p, drainOffsetNm);
      var rayColor = p.lightMode === 'white' ? '#D97706' : P.wavelengthToInkCss(p.lambdaNm);

      /* ---- Left: Magnified vertical soap film cross-section ---- */
      var lx = geo.leftRect.x;
      var lw = geo.leftRect.w;
      var frontX = lx + Math.round(lw * 0.42);
      var topHalfW = 7;
      var botHalfW = Math.min(72, lw * 0.25);

      // Air region labels
      ctx.save();
      ctx.font = '600 10.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.fillStyle = '#64748B';
      ctx.textAlign = 'center';
      ctx.fillText('空气 n = 1.00', lx + (frontX - lx) * 0.48, geo.topY + 14);
      ctx.fillText('空气', frontX + botHalfW + 24, geo.topY + 14);

      // Gravity arrow indicator
      var gravX = lx + 20;
      CU.drawArrow(ctx, gravX, geo.topY + 34, gravX, geo.topY + 78, { color: '#64748B', lineWidth: 1.4, headLength: 6 });
      ctx.fillStyle = '#64748B';
      ctx.font = '600 10px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('重力 g', gravX + 6, geo.topY + 56);

      // Soap film cross-section polygon
      ctx.beginPath();
      ctx.moveTo(frontX, geo.topY);
      var steps = 40;
      for (var i = 0; i <= steps; i += 1) {
        var u = i / steps;
        var dLocal = P.soapFilmThicknessNm(u, p, drainOffsetNm);
        var maxRef = Math.max(800, p.dBotNm);
        var thickPx = topHalfW * 0.3 + (dLocal / maxRef) * botHalfW;
        ctx.lineTo(frontX + thickPx, geo.topY + u * geo.filmSpanH);
      }
      ctx.lineTo(frontX, geo.botY);
      ctx.closePath();

      var fgGrad = ctx.createLinearGradient(frontX, geo.topY, frontX + botHalfW, geo.botY);
      fgGrad.addColorStop(0, 'rgba(186, 230, 253, 0.55)');
      fgGrad.addColorStop(1, 'rgba(14, 165, 233, 0.34)');
      ctx.fillStyle = fgGrad;
      ctx.fill();
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Film refractive index caption cleanly below film edge
      ctx.fillStyle = '#0369A1';
      ctx.font = '600 10px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('肥皂膜 n = ' + p.nFilm.toFixed(2), frontX + botHalfW * 0.45, geo.botY + 13);

      // Local film width at probe height
      var dNormProbe = ev.dNm / Math.max(800, p.dBotNm);
      var probeBackX = frontX + topHalfW * 0.3 + dNormProbe * botHalfW;
      var inX0 = lx + 56;
      var inY0 = probeY - 16;
      var hitFrontY = probeY;
      var hitBackY = probeY + 6;
      var outY1 = probeY - 30;
      var outY2 = probeY - 14;
      var phase = t * 5.2;

      // Incident & reflected rays at probe height
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(lx + 14, probeY);
      ctx.lineTo(frontX + botHalfW + 10, probeY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Incident ray
      CU.drawArrow(ctx, inX0, inY0, frontX - 2, hitFrontY, { color: rayColor, lineWidth: 1.8, headLength: 6 });
      // Beam 1 reflected off front surface (air -> soap, half-wave loss!)
      drawWaveAlongSegment(ctx, frontX - 2, hitFrontY, inX0, outY1, 3.6, 0.22, phase + Math.PI, '#DC2626', 1.7);
      CU.drawArrow(ctx, frontX - 2, hitFrontY, inX0 + 6, outY1 + 2, { color: '#DC2626', lineWidth: 1.2, headLength: 6 });

      // Refracted inside film -> back surface -> exit
      ctx.strokeStyle = 'rgba(15, 118, 110, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(frontX, hitFrontY);
      ctx.lineTo(probeBackX, hitBackY);
      ctx.lineTo(frontX, hitBackY + 8);
      ctx.stroke();

      // Beam 2 exiting front surface (no half-wave loss at back!)
      var shiftRad = 2 * Math.PI * (ev.opdGeomNm / Math.max(380, p.lambdaNm));
      drawWaveAlongSegment(ctx, frontX - 2, hitBackY + 8, inX0, outY2, 3.6, 0.22, phase + shiftRad, '#0F766E', 1.7);
      CU.drawArrow(ctx, frontX - 2, hitBackY + 8, inX0 + 6, outY2 + 2, { color: '#0F766E', lineWidth: 1.2, headLength: 6 });

      // Half-wave loss badges and phase inset ALWAYS on opposite ends of the panel (zero overlap at any probeU!)
      var badgesAtTop = probeY > geo.topY + 100;
      var badgeY = badgesAtTop ? geo.topY + 2 : geo.botY - 36;
      drawBadge(
        ctx,
        '① 前表面：光疏→光密，有半波损失 (+λ/2)',
        lx + lw * 0.52,
        badgeY,
        '#FEF2F2',
        '#B91C1C',
        '#FECACA'
      );
      drawBadge(
        ctx,
        '② 后表面：光密→光疏，无半波损失',
        lx + lw * 0.52,
        badgeY + 22,
        '#F0FDFA',
        '#0F766E',
        '#99F6E4'
      );

      // Phase superposition inset pinned to the opposite corner from the badges
      if (p.showPhaseDiagram && !geo.compact) {
        var boxW = Math.min(138, lw * 0.42);
        var boxH = 54;
        var bx = lx + lw - boxW - 10;
        var by = badgesAtTop ? geo.botY - boxH - 10 : geo.topY + 2;
        roundedRect(ctx, bx, by, boxW, boxH, 7);
        ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
        ctx.fill();
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = '#334155';
        ctx.font = '600 9.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('①② 合成位相（P 点）', bx + 7, by + 6);

        var wy = by + 33;
        var wx1 = bx + 8;
        var wx2 = bx + boxW - 8;
        var ampS = 9;
        // Wave 1 (reflected with pi shift)
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(220, 38, 38, 0.65)';
        ctx.lineWidth = 1.2;
        for (var s1 = 0; s1 <= 40; s1 += 1) {
          var su = s1 / 40;
          var yy = wy - Math.sin(su * 4 * Math.PI - phase + Math.PI) * ampS * 0.55;
          if (s1 === 0) ctx.moveTo(wx1 + (wx2 - wx1) * su, yy);
          else ctx.lineTo(wx1 + (wx2 - wx1) * su, yy);
        }
        ctx.stroke();

        // Wave 2 (shifted by 2nd/lambda * 2pi)
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(15, 118, 110, 0.72)';
        ctx.lineWidth = 1.2;
        for (var s2 = 0; s2 <= 40; s2 += 1) {
          var su2 = s2 / 40;
          var yy2 = wy - Math.sin(su2 * 4 * Math.PI - phase + shiftRad) * ampS * 0.55;
          if (s2 === 0) ctx.moveTo(wx1 + (wx2 - wx1) * su2, yy2);
          else ctx.lineTo(wx1 + (wx2 - wx1) * su2, yy2);
        }
        ctx.stroke();

        // Sum wave
        ctx.beginPath();
        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 1.6;
        for (var s3 = 0; s3 <= 40; s3 += 1) {
          var su3 = s3 / 40;
          var v1 = Math.sin(su3 * 4 * Math.PI - phase + Math.PI);
          var v2 = Math.sin(su3 * 4 * Math.PI - phase + shiftRad);
          var yy3 = wy - (v1 + v2) * ampS * 0.45;
          if (s3 === 0) ctx.moveTo(wx1 + (wx2 - wx1) * su3, yy3);
          else ctx.lineTo(wx1 + (wx2 - wx1) * su3, yy3);
        }
        ctx.stroke();
      }

      // Draggable handle on left edge of film
      ctx.beginPath();
      ctx.arc(frontX, probeY, draggingProbe || hoverProbe ? 6.5 : 5, 0, Math.PI * 2);
      ctx.fillStyle = '#D97706';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();

      /* ---- Middle: Darkroom wire-frame soap film (horizontal fringes!) ---- */
      var mr = geo.midRect;
      var framePadX = Math.max(14, Math.round(mr.w * 0.14));
      var fx = mr.x + framePadX;
      var fw = Math.max(46, mr.w - framePadX * 2);
      var fy = geo.topY;
      var fh = geo.filmSpanH;

      var osW = Math.max(1, Math.round(fw));
      var osH = Math.max(1, Math.round(fh));
      var oc = ensureOffscreen(osW, osH);
      if (oc) {
        var octx = oc.getContext('2d');
        var img = octx.createImageData(osW, osH);
        var data = img.data;
        for (var row = 0; row < osH; row += 1) {
          var uRow = row / Math.max(1, osH - 1);
          var rowEv = P.evalSoapFilm(uRow, p, drainOffsetNm);
          var rr = rowEv.rgb.r;
          var gg = rowEv.rgb.g;
          var bb = rowEv.rgb.b;
          var offBase = row * osW * 4;
          for (var col = 0; col < osW; col += 1) {
            var idx = offBase + col * 4;
            data[idx] = rr;
            data[idx + 1] = gg;
            data[idx + 2] = bb;
            data[idx + 3] = 255;
          }
        }
        octx.putImageData(img, 0, 0);
        ctx.save();
        roundedRect(ctx, fx, fy, fw, fh, 5);
        ctx.clip();
        ctx.drawImage(oc, fx, fy, fw, fh);
        ctx.restore();
      }

      // Metallic wire loop frame
      ctx.save();
      roundedRect(ctx, fx, fy, fw, fh, 5);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Top dark fringe indicator label
      ctx.fillStyle = '#E2E8F0';
      ctx.font = '600 9.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('顶部极薄 → 暗纹', fx + fw / 2, fy - 7);
      if (p.draining) {
        ctx.fillStyle = '#38BDF8';
        ctx.fillText('↓ 条纹向下移动', fx + fw / 2, fy + fh + 14);
      } else {
        ctx.fillStyle = '#94A3B8';
        ctx.fillText(p.profile === 'gravity' ? '上疏下密' : '等距平行', fx + fw / 2, fy + fh + 14);
      }

      // Horizontal probe crosshair across soap film
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(fx - 6, probeY);
      ctx.lineTo(fx + fw + 6, probeY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      /* ---- Right: Synced Reflected Intensity Curve I(h) ---- */
      var rrRect = geo.rightRect;
      var plotX = rrRect.x + 22;
      var plotW = Math.max(50, rrRect.w - 38);
      var plotY = geo.topY;
      var plotH = geo.filmSpanH;

      ctx.save();
      // Subtle gridlines
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      for (var gx = 0; gx <= 4; gx += 1) {
        var xLine = plotX + (gx / 4) * plotW;
        ctx.beginPath();
        ctx.moveTo(xLine, plotY);
        ctx.lineTo(xLine, plotY + plotH);
        ctx.stroke();
      }
      ctx.fillStyle = '#64748B';
      ctx.font = '500 9.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('0', plotX, plotY + plotH + 13);
      ctx.fillText('50%', plotX + plotW * 0.5, plotY + plotH + 13);
      ctx.fillText('100%', plotX + plotW, plotY + plotH + 13);

      // Intensity curve
      var curvePts = [];
      var samples = 140;
      for (var k = 0; k <= samples; k += 1) {
        var uk = k / samples;
        var evk = P.evalSoapFilm(uk, p, drainOffsetNm);
        curvePts.push([plotX + evk.relIntensity * plotW, plotY + uk * plotH]);
      }
      CU.drawCurve(ctx, curvePts, {
        color: p.lightMode === 'white' ? '#2563EB' : P.wavelengthToInkCss(p.lambdaNm),
        lineWidth: 2
      });

      // Probe marker
      var markerX = plotX + ev.relIntensity * plotW;
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.5)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(plotX, probeY);
      ctx.lineTo(plotX + plotW, probeY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(markerX, probeY, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#D97706';
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = '700 10px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('d = ' + Math.round(ev.dNm) + ' nm', plotX + 4, plotY - 12);
      ctx.restore();
    }

    function renderArMode(ctx, W, H, p, t, P, CU) {
      var compact = W < 620;
      var pad = compact ? 10 : 14;
      var gap = compact ? 8 : 12;
      var availW = W - pad * 2;
      var fullH = H - pad * 2;
      var leftW = Math.max(170, Math.round(availW * 0.38));
      var midW = Math.max(110, Math.round(availW * 0.25));
      var rightW = Math.max(120, availW - leftW - midW - gap * 2);

      var leftRect = { x: pad, y: pad, w: leftW, h: fullH };
      var midRect = { x: leftRect.x + leftW + gap, y: pad, w: midW, h: fullH };
      var rightRect = { x: midRect.x + midW + gap, y: pad, w: rightW, h: fullH };
      lastGeo = { mode: 'ar', compact: compact, leftRect: leftRect, midRect: midRect, rightRect: rightRect };

      var ev = P.evalArCoating(p, p.lambdaNm);

      drawPanelCard(ctx, leftRect, '增透膜三层截面 · 双半波损失抵消', false);
      drawPanelCard(ctx, midRect, '镜头镀膜实景反光色', true);
      drawPanelCard(ctx, rightRect, '反射率光谱 R(λ) · 绿光消反', false);

      /* ---- Left: Air / MgF2 / Glass cross-section ---- */
      var lx = leftRect.x;
      var lw = leftRect.w;
      var topAirH = Math.round(fullH * 0.28);
      var filmH = Math.round(Math.max(38, Math.min(82, 26 + p.arThicknessNm * 0.22)));
      var yInt1 = leftRect.y + 34 + topAirH;
      var yInt2 = yInt1 + filmH;
      var botGlassY = leftRect.y + leftRect.h - 14;

      ctx.save();
      // Coating layer
      ctx.fillStyle = 'rgba(139, 92, 246, 0.20)';
      ctx.fillRect(lx + 10, yInt1, lw - 20, filmH);
      // Glass substrate
      ctx.fillStyle = 'rgba(148, 163, 184, 0.24)';
      ctx.fillRect(lx + 10, yInt2, lw - 20, Math.max(20, botGlassY - yInt2));

      // Interfaces
      ctx.strokeStyle = '#7C3AED';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(lx + 10, yInt1);
      ctx.lineTo(lx + lw - 10, yInt1);
      ctx.stroke();

      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(lx + 10, yInt2);
      ctx.lineTo(lx + lw - 10, yInt2);
      ctx.stroke();

      // Layer labels
      ctx.fillStyle = '#475569';
      ctx.font = '600 10.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('空气 n₀ = 1.00', lx + 16, yInt1 - 16);
      ctx.fillStyle = '#6D28D9';
      ctx.fillText('MgF₂ 膜 n = ' + p.nArFilm.toFixed(2) + ' (d = ' + Math.round(p.arThicknessNm) + ' nm)', lx + 16, yInt1 + filmH / 2 - 5);
      ctx.fillStyle = '#334155';
      ctx.fillText('光学玻璃 n = ' + p.nGlass.toFixed(2), lx + 16, yInt2 + 12);

      // Animated rays
      var phase = t * 5.2;
      var cxHit1 = lx + lw * 0.44;
      var cxHit2 = lx + lw * 0.56;
      var cxExit = lx + lw * 0.68;
      var ySrc = leftRect.y + 42;
      var shiftRad = 2 * Math.PI * ((2 * p.nArFilm * p.arThicknessNm) / Math.max(380, p.lambdaNm));

      CU.drawArrow(ctx, cxHit1 - 48, ySrc, cxHit1, yInt1, { color: '#16A34A', lineWidth: 1.9, headLength: 6 });
      // Reflected ray 1 (half-wave loss)
      drawWaveAlongSegment(ctx, cxHit1, yInt1, cxHit1 + 36, ySrc, 3.6, 0.22, phase + Math.PI, '#DC2626', 1.7);
      CU.drawArrow(ctx, cxHit1, yInt1, cxHit1 + 36, ySrc, { color: '#DC2626', lineWidth: 1.1, headLength: 6 });
      // Inside film ray
      ctx.strokeStyle = '#0F766E';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cxHit1, yInt1);
      ctx.lineTo(cxHit2, yInt2);
      ctx.lineTo(cxExit, yInt1);
      ctx.stroke();
      // Reflected ray 2 (also half-wave loss -> net shift is purely geometric 2*nf*d)
      drawWaveAlongSegment(ctx, cxExit, yInt1, cxExit + 36, ySrc, 3.6, 0.22, phase + Math.PI + shiftRad, '#0F766E', 1.7);
      CU.drawArrow(ctx, cxExit, yInt1, cxExit + 36, ySrc, { color: '#0F766E', lineWidth: 1.1, headLength: 6 });

      // Transmitted ray
      CU.drawArrow(ctx, cxHit2, yInt2, cxHit2 + 28, Math.min(botGlassY - 6, yInt2 + 52), {
        color: '#16A34A',
        lineWidth: 1.6,
        headLength: 6
      });

      drawBadge(
        ctx,
        '上/下界面均发生半波损失 → 相互抵消！',
        lx + lw * 0.5,
        Math.min(botGlassY - 22, yInt2 + 54),
        '#F5F3FF',
        '#6D28D9',
        '#DDD6FE'
      );
      ctx.restore();

      /* ---- Middle: Camera lens with exact computed reflected tint ---- */
      var mr = midRect;
      var lcx = mr.x + mr.w / 2;
      var lcy = mr.y + mr.h * 0.48;
      var outerR = Math.min(mr.w * 0.42, mr.h * 0.34, 82);

      ctx.save();
      // Outer metallic barrel
      var barrelGrad = ctx.createLinearGradient(lcx - outerR, lcy - outerR, lcx + outerR, lcy + outerR);
      barrelGrad.addColorStop(0, '#475569');
      barrelGrad.addColorStop(0.5, '#1E293B');
      barrelGrad.addColorStop(1, '#334155');
      ctx.beginPath();
      ctx.arc(lcx, lcy, outerR, 0, Math.PI * 2);
      ctx.fillStyle = barrelGrad;
      ctx.fill();
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Inner lens glass tinted with hue-faithful reflected spectrum RGB (boosted for darkroom legibility)
      var glassR = outerR * 0.78;
      var tRgb = ev.lensTintRgb;
      var maxCh = Math.max(1, tRgb.r, tRgb.g, tRgb.b);
      var sheen = maxCh < 190 ? Math.min(3.4, 190 / maxCh) : 1.0;
      var lr = Math.min(255, Math.round(tRgb.r * sheen));
      var lg = Math.min(255, Math.round(tRgb.g * sheen));
      var lb = Math.min(255, Math.round(tRgb.b * sheen));
      var glassGrad = ctx.createRadialGradient(
        lcx - glassR * 0.28,
        lcy - glassR * 0.28,
        glassR * 0.08,
        lcx,
        lcy,
        glassR
      );
      glassGrad.addColorStop(0, 'rgba(' + Math.min(255, lr + 55) + ',' + Math.min(255, lg + 55) + ',' + Math.min(255, lb + 55) + ',0.95)');
      glassGrad.addColorStop(0.55, 'rgba(' + lr + ',' + lg + ',' + lb + ',0.88)');
      glassGrad.addColorStop(1, 'rgba(' + Math.round(lr * 0.28) + ',' + Math.round(lg * 0.28) + ',' + Math.round(lb * 0.28) + ',0.96)');

      ctx.beginPath();
      ctx.arc(lcx, lcy, glassR, 0, Math.PI * 2);
      ctx.fillStyle = glassGrad;
      ctx.fill();

      // Subtle curved specular highlight
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(lcx, lcy, glassR * 0.68, -Math.PI * 0.82, -Math.PI * 0.56);
      ctx.stroke();

      // Inner aperture dark hole
      ctx.beginPath();
      ctx.arc(lcx, lcy, glassR * 0.22, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.75)';
      ctx.fill();

      var tintNote =
        p.arThicknessNm >= 82 && p.arThicknessNm <= 118
          ? '绿光抵消 · 呈现经典淡紫色'
          : '膜厚 d = ' + Math.round(p.arThicknessNm) + ' nm 反光色';
      ctx.fillStyle = '#E2E8F0';
      ctx.font = '600 10.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(tintNote, lcx, lcy + outerR + 22);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '500 9.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.fillText('目标减反最小厚度 d = ' + ev.dMinNm.toFixed(1) + ' nm', lcx, lcy + outerR + 38);
      ctx.restore();

      /* ---- Right: Reflectance Spectrum R(λ) ---- */
      var rx = rightRect.x + 36;
      var ry = rightRect.y + 42;
      var rw = Math.max(80, rightRect.w - 50);
      var rh = Math.max(100, rightRect.h - 90);
      var maxR = 0.08;

      ctx.save();
      // Rainbow wavelength bar underneath X-axis
      var barH = 10;
      for (var px = 0; px < rw; px += 2) {
        var wlPx = 380 + (px / rw) * 380;
        ctx.fillStyle = P.wavelengthToRgb(wlPx).css;
        ctx.fillRect(rx + px, ry + rh + 4, 2.5, barH);
      }

      // Axes & horizontal grid
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1;
      for (var gi = 0; gi <= 4; gi += 1) {
        var gy = ry + (gi / 4) * rh;
        ctx.beginPath();
        ctx.moveTo(rx, gy);
        ctx.lineTo(rx + rw, gy);
        ctx.stroke();
        ctx.fillStyle = '#64748B';
        ctx.font = '500 9.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText((((4 - gi) / 4) * maxR * 100).toFixed(0) + '%', rx - 5, gy);
      }

      // Uncoated reference dashed line
      var uncY = ry + rh - (ev.uncoatedR / maxR) * rh;
      CU.drawDashedGuide(ctx, rx, uncY, rx + rw, uncY, { color: '#94A3B8', dash: [4, 3], lineWidth: 1.3 });
      ctx.fillStyle = '#64748B';
      ctx.font = '600 9.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('无膜玻璃 ' + (ev.uncoatedR * 100).toFixed(1) + '%', rx + rw - 2, uncY - 9);

      // Reflectance curve R(λ)
      var pts = [];
      for (var wi = 0; wi <= 95; wi += 1) {
        var wVal = 380 + (wi / 95) * 380;
        var evW = P.evalArCoating(p, wVal);
        var pxW = rx + (wi / 95) * rw;
        var pyW = ry + rh - Math.min(1, evW.fresnelR / maxR) * rh;
        pts.push([pxW, pyW]);
      }
      CU.drawCurve(ctx, pts, { color: '#7C3AED', lineWidth: 2.2 });

      // Target wavelength marker
      var tx = rx + ((p.lambdaNm - 380) / 380) * rw;
      var ty = ry + rh - Math.min(1, ev.fresnelR / maxR) * rh;
      ctx.strokeStyle = 'rgba(22, 163, 74, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(tx, ry);
      ctx.lineTo(tx, ry + rh);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(tx, ty, 5, 0, Math.PI * 2);
      ctx.fillStyle = P.wavelengthToRgb(p.lambdaNm).css;
      ctx.fill();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // X-axis tick labels
      ctx.fillStyle = '#64748B';
      ctx.font = '500 9.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      [400, 500, 550, 650, 750].forEach(function (tick) {
        var xT = rx + ((tick - 380) / 380) * rw;
        ctx.fillText(String(tick), xT, ry + rh + barH + 7);
      });
      ctx.fillText('波长 λ (nm)', rx + rw / 2, ry + rh + barH + 22);
      ctx.restore();
    }

    function render(canvas, state, options) {
      var deps = getDeps();
      var P = deps.P;
      var CU = deps.CU;
      if (!canvas || !P || !CU) return;
      var opts = options || {};
      var p = P.sanitizeFilmParams(state.film);
      var setup = CU.setupHiDPICanvas(canvas, opts.layout || {});
      if (!setup || !setup.ctx || setup.skipped || setup.cssWidth <= 0 || setup.cssHeight <= 0) return;
      var ctx = setup.ctx;
      var W = setup.cssWidth;
      var H = setup.cssHeight;

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 0, W, H);

      var t = Number.isFinite(state.t) ? state.t : 0;
      var drainOffsetNm = p.draining && p.mode === 'soap' ? ((t * 140) % 700) : 0;

      if (p.mode === 'ar') {
        renderArMode(ctx, W, H, p, t, P, CU);
      } else {
        renderSoapMode(ctx, W, H, p, t, drainOffsetNm, P, CU);
      }
    }

    function pointToProbeU(y) {
      if (!lastGeo || lastGeo.mode !== 'soap') return null;
      return Math.max(0, Math.min(1, (y - lastGeo.topY) / lastGeo.filmSpanH));
    }

    function hitProbeArea(x, y) {
      if (!lastGeo || lastGeo.mode !== 'soap') return false;
      var insideY = y >= lastGeo.topY - 12 && y <= lastGeo.botY + 12;
      var inLeft = x >= lastGeo.leftRect.x && x <= lastGeo.leftRect.x + lastGeo.leftRect.w;
      var inMid = x >= lastGeo.midRect.x && x <= lastGeo.midRect.x + lastGeo.midRect.w;
      var inRight = x >= lastGeo.rightRect.x && x <= lastGeo.rightRect.x + lastGeo.rightRect.w;
      return insideY && (inLeft || inMid || inRight);
    }

    function handlePointerDown(x, y, onChange) {
      if (!hitProbeArea(x, y)) return false;
      draggingProbe = true;
      var u = pointToProbeU(y);
      if (u !== null && typeof onChange === 'function') {
        onChange({ probeU: u });
      }
      return true;
    }

    function handlePointerMove(x, y, onChange) {
      hoverProbe = hitProbeArea(x, y);
      if (!draggingProbe) return { cursor: hoverProbe ? 'ns-resize' : 'default' };
      var u = pointToProbeU(y);
      if (u !== null && typeof onChange === 'function') {
        onChange({ probeU: u });
      }
      return { cursor: 'ns-resize' };
    }

    function handlePointerUp() {
      var was = draggingProbe;
      draggingProbe = false;
      return was;
    }

    return Object.freeze({
      CANVAS_ID: CANVAS_ID,
      render: render,
      handlePointerDown: handlePointerDown,
      handlePointerMove: handlePointerMove,
      handlePointerUp: handlePointerUp,
      isDragging: function () { return draggingProbe; }
    });
  }
);
