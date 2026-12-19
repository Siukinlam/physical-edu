/**
 * Module 3 View Renderer: Optical Diffraction & Grating.
 * Four sub-modes tailored for high-school physics:
 *   1. singleSlit       - Draggable vernier-caliper slit jaws + darkroom screen (mono/white) + I(x) curve & w0 bracket
 *   2. circularAperture - Circular pinhole schematic + 2D darkroom Airy disk LUT + radial I(r) curve (r1 = 1.22lλ/D)
 *   3. poissonSpot      - Opaque disk + shadow cone + rim wavelets (Δr = 0) + exact Fresnel 2D pattern + radial I(r)
 *   4. grating          - N-slit grating plate + diffracted rays + sharp line / rainbow spectrum + I(sin θ) curve
 * Classic <script defer> UMD attaching to window.EduWoLab.Views.diffraction.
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
    root.EduWoLab.Views.diffraction = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function (PhysicsDep, CUDep) {
    'use strict';

    var CANVAS_ID = 'canvas-wo-diffraction';
    var lastGeo = null;
    var hoverSlit = false;
    var draggingSlit = false;
    var offscreen = null;
    var airyCache = { key: '', lut: null };
    var poissonCache = { key: '', lut: null };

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
        ctx.fillText(title, rect.x + 12, rect.y + 8);
      }
      ctx.restore();
    }

    function getThreeColLayout(W, H, fLeft, fMid) {
      var compact = W < 620;
      var pad = compact ? 10 : 14;
      var gap = compact ? 8 : 11;
      var availW = W - pad * 2;
      var fullH = H - pad * 2;
      var leftW = Math.max(115, Math.round(availW * fLeft));
      var midW = Math.max(110, Math.round(availW * fMid));
      var rightW = Math.max(115, availW - leftW - midW - gap * 2);
      return {
        compact: compact,
        leftRect: { x: pad, y: pad, w: leftW, h: fullH },
        midRect: { x: pad + leftW + gap, y: pad, w: midW, h: fullH },
        rightRect: { x: pad + leftW + gap + midW + gap, y: pad, w: rightW, h: fullH },
        yTop: pad + 36,
        yBot: pad + fullH - 28
      };
    }

    function sampleLut(radii, values, r) {
      var n = radii.length;
      if (r <= radii[0]) return values[0];
      if (r >= radii[n - 1]) return values[n - 1];
      var frac = (r / radii[n - 1]) * (n - 1);
      var i0 = Math.floor(frac);
      var i1 = Math.min(n - 1, i0 + 1);
      var f = frac - i0;
      return values[i0] + (values[i1] - values[i0]) * f;
    }

    /* ---- Sub-mode 1: Single-Slit Diffraction ---- */
    function renderSingleSlit(ctx, W, H, p, P, CU) {
      var geo = getThreeColLayout(W, H, 0.34, 0.25);
      geo.mode = 'singleSlit';
      lastGeo = geo;

      drawPanelCard(ctx, geo.leftRect, '单缝装置（可上下拖动缝宽 a）', false);
      drawPanelCard(ctx, geo.midRect, '暗室光屏 · 单缝衍射条纹', true);
      drawPanelCard(ctx, geo.rightRect, '相对光强分布 I(x)', false);

      var cy = (geo.yTop + geo.yBot) * 0.5;
      var spanH = geo.yBot - geo.yTop;
      var halfMm = P.SLIT_SCREEN_HALF_MM;
      var info = P.evalSingleSlit(0, p);

      /* Left: Beam + vernier caliper slit jaws */
      var lx = geo.leftRect.x;
      var lw = geo.leftRect.w;
      var slitX = lx + Math.round(lw * 0.44);
      var gapHalfPx = Math.max(4, Math.min(44, (p.aMm / 0.50) * 42));
      geo.slitX = slitX;
      geo.cy = cy;
      geo.gapHalfPx = gapHalfPx;

      var beamColor = p.lightMode === 'white' ? 'rgba(245, 158, 11, 0.16)' : P.wavelengthToRgb(p.lambdaNm).css.replace('rgb(', 'rgba(').replace(')', ',0.20)');
      ctx.save();
      // Incoming parallel beam
      ctx.fillStyle = beamColor;
      ctx.fillRect(lx + 10, cy - 38, slitX - (lx + 10), 76);
      // Diffracting cone after slit
      var spreadHalfPx = Math.min(spanH * 0.48, ((info.firstDarkMm / halfMm) * spanH * 0.5) * 1.15);
      ctx.beginPath();
      ctx.moveTo(slitX, cy - gapHalfPx);
      ctx.lineTo(lx + lw - 10, cy - spreadHalfPx);
      ctx.lineTo(lx + lw - 10, cy + spreadHalfPx);
      ctx.lineTo(slitX, cy + gapHalfPx);
      ctx.closePath();
      ctx.fillStyle = beamColor;
      ctx.fill();

      // Solid opaque slit jaws
      ctx.fillStyle = '#334155';
      ctx.fillRect(slitX - 5, geo.yTop + 8, 10, Math.max(10, cy - gapHalfPx - (geo.yTop + 8)));
      ctx.fillRect(slitX - 5, cy + gapHalfPx, 10, Math.max(10, geo.yBot - 8 - (cy + gapHalfPx)));

      // Draggable jaw accents
      ctx.fillStyle = draggingSlit || hoverSlit ? '#7C3AED' : '#D97706';
      ctx.fillRect(slitX - 7, cy - gapHalfPx - 4, 14, 4);
      ctx.fillRect(slitX - 7, cy + gapHalfPx, 14, 4);

      // Wavefronts hint
      ctx.strokeStyle = p.lightMode === 'white' ? 'rgba(180, 83, 9, 0.48)' : P.wavelengthToInkCss(p.lambdaNm);
      ctx.lineWidth = 1.2;
      for (var wf = 0; wf < 3; wf += 1) {
        var wx = lx + 20 + wf * 20;
        if (wx < slitX - 10) {
          ctx.beginPath();
          ctx.moveTo(wx, cy - 30);
          ctx.lineTo(wx, cy + 30);
          ctx.stroke();
        }
      }
      // Curved Huygens wavefronts after slit
      for (var cw = 1; cw <= 3; cw += 1) {
        var rad = cw * Math.min(34, (lx + lw - slitX - 16) / 3.4);
        ctx.beginPath();
        ctx.arc(slitX + 4, cy, rad, -0.58, 0.58);
        ctx.stroke();
      }

      // Labels
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 10.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('a = ' + p.aMm.toFixed(2) + ' mm', slitX, geo.yBot + 8);
      ctx.fillStyle = '#64748B';
      ctx.font = '500 9.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.fillText(p.lightMode === 'white' ? '白光入射' : Math.round(p.lambdaNm) + ' nm 单色光', lx + (slitX - lx) * 0.5, cy + 52);
      ctx.fillText('l = ' + p.lM.toFixed(2) + ' m', (slitX + lx + lw) * 0.5, geo.yTop + 14);
      ctx.restore();

      /* Middle: Darkroom single-slit screen */
      var mr = geo.midRect;
      var sx = mr.x + 14;
      var sw = Math.max(40, mr.w - 28);
      var sy = geo.yTop;
      var sh = spanH;

      var osW = Math.max(2, Math.round(sw));
      var osH = Math.max(2, Math.round(sh));
      var oc = ensureOffscreen(osW, osH);
      if (oc) {
        var octx = oc.getContext('2d');
        var img = octx.createImageData(osW, osH);
        var data = img.data;
        var gam = p.boostSideLobes ? 0.50 : 0.78;
        // Scale brightness gently by aperture width to show "缝越窄越暗"
        var fluxScale = Math.max(0.32, Math.min(1.0, Math.pow(p.aMm / 0.22, 0.45)));
        for (var row = 0; row < osH; row += 1) {
          var xMm = halfMm * (1 - (2 * row) / Math.max(1, osH - 1));
          var rgb;
          if (p.lightMode === 'white') {
            rgb = P.integrateSpectrumRgb(function (wl) {
              return P.evalSingleSlitIntensity(xMm, p.aMm, p.lM, wl) * fluxScale;
            }, gam);
          } else {
            var iv = P.evalSingleSlitIntensity(xMm, p.aMm, p.lM, p.lambdaNm) * fluxScale;
            rgb = P.monoScaledRgb(p.lambdaNm, iv, gam);
          }
          var base = row * osW * 4;
          for (var col = 0; col < osW; col += 1) {
            var idx = base + col * 4;
            data[idx] = rgb.r;
            data[idx + 1] = rgb.g;
            data[idx + 2] = rgb.b;
            data[idx + 3] = 255;
          }
        }
        octx.putImageData(img, 0, 0);
        ctx.save();
        roundedRect(ctx, sx, sy, sw, sh, 6);
        ctx.clip();
        ctx.drawImage(oc, sx, sy, sw, sh);
        ctx.restore();
      }
      ctx.save();
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '600 9.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.lightMode === 'white' ? '中央白纹 · 两侧内紫外红' : '中央宽亮纹 · 两侧急剧变暗', sx + sw / 2, sy + sh + 11);
      ctx.restore();

      /* Right: Intensity plot I(x) + central width bracket w0 */
      var rr = geo.rightRect;
      var px0 = rr.x + 18;
      var pw = Math.max(50, rr.w - 36);
      var pts = [];
      for (var k = 0; k <= 180; k += 1) {
        var xVal = halfMm * (1 - (2 * k) / 180);
        var ivk = P.evalSingleSlitIntensity(xVal, p.aMm, p.lM, p.lambdaNm);
        pts.push([px0 + ivk * pw, sy + (k / 180) * sh]);
      }

      ctx.save();
      CU.drawDashedGuide(ctx, px0, cy, px0 + pw, cy, { color: '#CBD5E1', dash: [3, 3], lineWidth: 1 });
      CU.drawCurve(ctx, pts, {
        color: p.lightMode === 'white' ? '#7C3AED' : P.wavelengthToInkCss(p.lambdaNm),
        lineWidth: 2
      });

      // Central full width w0 bracket
      var yDarkUp = cy - Math.min(sh * 0.48, (info.firstDarkMm / halfMm) * (sh * 0.5));
      var yDarkDn = cy + Math.min(sh * 0.48, (info.firstDarkMm / halfMm) * (sh * 0.5));
      var bx = px0 + pw * 0.86;
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(bx - 5, yDarkUp);
      ctx.lineTo(bx + 5, yDarkUp);
      ctx.moveTo(bx, yDarkUp);
      ctx.lineTo(bx, yDarkDn);
      ctx.moveTo(bx - 5, yDarkDn);
      ctx.lineTo(bx + 5, yDarkDn);
      ctx.stroke();

      ctx.fillStyle = '#B45309';
      ctx.font = '700 9.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('w₀=' + info.centralWidthMm.toFixed(1) + 'mm', bx - 4, yDarkUp + 12);

      ctx.fillStyle = '#64748B';
      ctx.textAlign = 'left';
      ctx.fillText('0', px0, sy + sh + 11);
      ctx.textAlign = 'right';
      ctx.fillText('I/I₀ = 1', px0 + pw, sy + sh + 11);
      ctx.restore();
    }

    /* ---- Sub-mode 2: Circular Aperture (Airy Disk) ---- */
    function renderCircularAperture(ctx, W, H, p, P, CU) {
      var geo = getThreeColLayout(W, H, 0.27, 0.39);
      geo.mode = 'circularAperture';
      lastGeo = geo;

      drawPanelCard(ctx, geo.leftRect, '小圆孔衍射光路', false);
      drawPanelCard(ctx, geo.midRect, '暗室光屏 · 艾里斑与圆环', true);
      drawPanelCard(ctx, geo.rightRect, '径向光强 I(r)', false);

      var key = [p.apertureDMm.toFixed(3), p.lM.toFixed(3), p.lightMode, Math.round(p.lambdaNm), p.boostSideLobes ? 1 : 0].join('|');
      if (airyCache.key !== key || !airyCache.lut) {
        airyCache.key = key;
        airyCache.lut = P.computeAiryRadialLUT(p, 150);
      }
      var lut = airyCache.lut;
      var cy = (geo.yTop + geo.yBot) * 0.5;

      /* Left schematic */
      var lx = geo.leftRect.x;
      var lw = geo.leftRect.w;
      var plateX = lx + lw * 0.5;
      var holeR = Math.max(5, Math.min(26, (p.apertureDMm / 0.80) * 26));
      ctx.save();
      ctx.fillStyle = '#334155';
      ctx.fillRect(plateX - 4, geo.yTop + 20, 8, Math.max(8, cy - holeR - (geo.yTop + 20)));
      ctx.fillRect(plateX - 4, cy + holeR, 8, Math.max(8, geo.yBot - 20 - (cy + holeR)));
      // Light cone
      ctx.fillStyle = p.lightMode === 'white' ? 'rgba(245,158,11,0.18)' : 'rgba(22,163,74,0.18)';
      ctx.fillRect(lx + 10, cy - holeR - 8, plateX - lx - 14, (holeR + 8) * 2);
      ctx.beginPath();
      ctx.moveTo(plateX + 4, cy - holeR);
      ctx.lineTo(lx + lw - 10, cy - Math.min(72, holeR + 40));
      ctx.lineTo(lx + lw - 10, cy + Math.min(72, holeR + 40));
      ctx.lineTo(plateX + 4, cy + holeR);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 10px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('孔径 D = ' + p.apertureDMm.toFixed(2) + ' mm', plateX, geo.yBot + 8);
      ctx.fillStyle = '#64748B';
      ctx.font = '500 9.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.fillText('r₁ = 1.22 lλ/D', plateX, geo.yTop + 14);
      ctx.restore();

      /* Middle: 2D Airy disk ImageData */
      var mr = geo.midRect;
      var side = Math.max(60, Math.min(mr.w - 24, mr.h - 56));
      var mx0 = mr.x + (mr.w - side) / 2;
      var my0 = mr.y + 28 + (mr.h - 46 - side) / 2;
      var pxDim = Math.max(40, Math.min(180, Math.round(side)));
      var oc = ensureOffscreen(pxDim, pxDim);
      var rScreenMax = P.AIRY_SCREEN_HALF_MM;

      if (oc) {
        var octx = oc.getContext('2d');
        var img = octx.createImageData(pxDim, pxDim);
        var data = img.data;
        var lutN = lut.radiiMm.length;
        var lutMax = lut.rMaxMm;
        for (var row = 0; row < pxDim; row += 1) {
          var dy = (row / Math.max(1, pxDim - 1) - 0.5) * 2 * rScreenMax;
          var base = row * pxDim * 4;
          for (var col = 0; col < pxDim; col += 1) {
            var dx = (col / Math.max(1, pxDim - 1) - 0.5) * 2 * rScreenMax;
            var r = Math.hypot(dx, dy);
            var idxLut = Math.min(lutN - 1, Math.floor((r / lutMax) * (lutN - 1)));
            var c = lut.rgbLut[idxLut];
            var off = base + col * 4;
            data[off] = c.r;
            data[off + 1] = c.g;
            data[off + 2] = c.b;
            data[off + 3] = 255;
          }
        }
        octx.putImageData(img, 0, 0);
        ctx.save();
        roundedRect(ctx, mx0, my0, side, side, 8);
        ctx.clip();
        ctx.drawImage(oc, mx0, my0, side, side);
        ctx.restore();
      }

      // Dashed Airy first-dark ring indicator
      var r1Px = (lut.airyRadiusMm / rScreenMax) * (side * 0.5);
      if (r1Px > 8 && r1Px < side * 0.49) {
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.8)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(mx0 + side / 2, my0 + side / 2, r1Px, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '600 9.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('艾里斑半径 r₁ = ' + lut.airyRadiusMm.toFixed(2) + ' mm（虚线圆）', mr.x + mr.w / 2, geo.yBot + 8);
      ctx.restore();

      /* Right: Radial intensity curve I(r) */
      var rr = geo.rightRect;
      var rx = rr.x + 28;
      var rw = Math.max(60, rr.w - 42);
      var ry = geo.yTop + 14;
      var rh = Math.max(80, geo.yBot - ry - 18);

      var pts = [];
      for (var i = 0; i <= 140; i += 1) {
        var rVal = (i / 140) * rScreenMax;
        var iv = P.evalCircularApertureIntensity(rVal, p.apertureDMm, p.lM, p.lambdaNm);
        pts.push([rx + (rVal / rScreenMax) * rw, ry + rh - iv * rh]);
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
      CU.drawCurve(ctx, pts, { color: p.lightMode === 'white' ? '#2563EB' : P.wavelengthToInkCss(p.lambdaNm), lineWidth: 2.1 });

      var xR1 = rx + Math.min(1, lut.airyRadiusMm / rScreenMax) * rw;
      CU.drawDashedGuide(ctx, xR1, ry, xR1, ry + rh, { color: '#D97706', dash: [3, 3], lineWidth: 1.2 });
      ctx.fillStyle = '#B45309';
      ctx.font = '700 9.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('r₁', xR1, ry + rh + 10);
      ctx.fillStyle = '#64748B';
      ctx.fillText('径向距离 r (0 → ' + rScreenMax.toFixed(0) + ' mm)', rx + rw / 2, ry + rh + 24);
      ctx.restore();
    }

    /* ---- Sub-mode 3: Exact Fresnel Poisson/Arago Spot ---- */
    function renderPoissonSpot(ctx, W, H, p, P, CU) {
      var geo = getThreeColLayout(W, H, 0.30, 0.38);
      geo.mode = 'poissonSpot';
      lastGeo = geo;

      drawPanelCard(ctx, geo.leftRect, '不透光圆盘衍射光路', false);
      drawPanelCard(ctx, geo.midRect, '暗室光屏 · 阴影正中泊松亮斑', true);
      drawPanelCard(ctx, geo.rightRect, '精确菲涅耳径向光强 I(r)', false);

      var key = [p.diskDMm.toFixed(3), p.diskLM.toFixed(3), Math.round(p.lambdaNm)].join('|');
      if (poissonCache.key !== key || !poissonCache.lut) {
        poissonCache.key = key;
        poissonCache.lut = P.computePoissonRadialLUT(p, 160);
      }
      var lut = poissonCache.lut;
      var cy = (geo.yTop + geo.yBot) * 0.5;
      var baseColor = P.wavelengthToRgb(p.lambdaNm);

      /* Left: beam + opaque disk + geometric shadow cone + equal-path rim wavelets */
      var lx = geo.leftRect.x;
      var lw = geo.leftRect.w;
      var diskX = lx + lw * 0.36;
      var scrX = lx + lw - 16;
      var diskHalfPx = Math.max(18, Math.min(44, (p.diskDMm / 1.2) * 42));

      ctx.save();
      ctx.fillStyle = 'rgba(' + baseColor.r + ',' + baseColor.g + ',' + baseColor.b + ',0.16)';
      ctx.fillRect(lx + 10, geo.yTop + 26, diskX - (lx + 10), geo.yBot - geo.yTop - 52);

      // Geometric shadow zone behind disk
      ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
      ctx.fillRect(diskX, cy - diskHalfPx, scrX - diskX, diskHalfPx * 2);

      // Opaque circular disk edge-on
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(diskX - 4, cy - diskHalfPx, 8, diskHalfPx * 2);

      // Rim diffracted equal-path rays converging to shadow center (Δr = 0!)
      CU.drawDashedGuide(ctx, diskX + 4, cy - diskHalfPx, scrX, cy, { color: '#DC2626', dash: [4, 3], lineWidth: 1.4 });
      CU.drawDashedGuide(ctx, diskX + 4, cy + diskHalfPx, scrX, cy, { color: '#DC2626', dash: [4, 3], lineWidth: 1.4 });

      // Central bright dot on mini screen
      ctx.beginPath();
      ctx.arc(scrX, cy, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = baseColor.css;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = '#B91C1C';
      ctx.font = '700 9.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('边缘到中心 Δr = 0', (diskX + scrX) * 0.5, cy - diskHalfPx - 10);
      ctx.fillStyle = '#0F172A';
      ctx.fillText('盘径 D = ' + p.diskDMm.toFixed(2) + ' mm', diskX, geo.yBot + 8);
      ctx.restore();

      /* Middle: 2D exact Fresnel pattern */
      var mr = geo.midRect;
      var side = Math.max(60, Math.min(mr.w - 24, mr.h - 56));
      var mx0 = mr.x + (mr.w - side) / 2;
      var my0 = mr.y + 28 + (mr.h - 46 - side) / 2;
      var pxDim = Math.max(48, Math.min(180, Math.round(side)));
      var oc = ensureOffscreen(pxDim, pxDim);
      var rMax = lut.rMaxMm;
      var gam = p.boostSideLobes ? 0.58 : 0.78;

      if (oc) {
        var octx = oc.getContext('2d');
        var img = octx.createImageData(pxDim, pxDim);
        var data = img.data;
        for (var row = 0; row < pxDim; row += 1) {
          var dy = (row / Math.max(1, pxDim - 1) - 0.5) * 2 * rMax;
          var base = row * pxDim * 4;
          for (var col = 0; col < pxDim; col += 1) {
            var dx = (col / Math.max(1, pxDim - 1) - 0.5) * 2 * rMax;
            var r = Math.hypot(dx, dy);
            var rawI = r <= rMax ? sampleLut(lut.radiiMm, lut.intensity, r) : 1.0;
            var bri = Math.min(1, Math.pow(Math.max(0, rawI / 1.45), gam));
            var off = base + col * 4;
            data[off] = Math.round(baseColor.r * bri);
            data[off + 1] = Math.round(baseColor.g * bri);
            data[off + 2] = Math.round(baseColor.b * bri);
            data[off + 3] = 255;
          }
        }
        octx.putImageData(img, 0, 0);
        ctx.save();
        roundedRect(ctx, mx0, my0, side, side, 8);
        ctx.clip();
        ctx.drawImage(oc, mx0, my0, side, side);
        ctx.restore();
      }

      if (p.showShadowBoundary) {
        var srPx = (lut.shadowRadiusMm / rMax) * (side * 0.5);
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(mx0 + side / 2, my0 + side / 2, srPx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '600 9.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('虚线圆 = 几何阴影边界（中心出现亮斑）', mr.x + mr.w / 2, geo.yBot + 8);
      ctx.restore();

      /* Right: Radial Fresnel intensity plot */
      var rr = geo.rightRect;
      var rx = rr.x + 28;
      var rw = Math.max(60, rr.w - 42);
      var ry = geo.yTop + 14;
      var rh = Math.max(80, geo.yBot - ry - 18);
      var maxI = 2.0;

      var pts = [];
      for (var i = 0; i < lut.radiiMm.length; i += 1) {
        pts.push([
          rx + (lut.radiiMm[i] / rMax) * rw,
          ry + rh - Math.min(1, lut.intensity[i] / maxI) * rh
        ]);
      }

      ctx.save();
      // Shadow region shading
      var xShadow = rx + (lut.shadowRadiusMm / rMax) * rw;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.06)';
      ctx.fillRect(rx, ry, xShadow - rx, rh);
      CU.drawDashedGuide(ctx, xShadow, ry, xShadow, ry + rh, { color: '#64748B', dash: [3, 3], lineWidth: 1 });
      CU.drawDashedGuide(ctx, rx, ry + rh - (1.0 / maxI) * rh, rx + rw, ry + rh - (1.0 / maxI) * rh, { color: '#CBD5E1', dash: [3, 3], lineWidth: 1 });
      CU.drawCurve(ctx, pts, { color: P.wavelengthToInkCss(p.lambdaNm), lineWidth: 2 });

      ctx.fillStyle = '#B91C1C';
      ctx.font = '700 9.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('泊松亮斑', rx + 4, ry + rh - (1.0 / maxI) * rh - 14);
      ctx.fillStyle = '#64748B';
      ctx.textAlign = 'center';
      ctx.fillText('阴影边界 a', xShadow, ry + rh + 10);
      ctx.fillText('距中心半径 r', rx + rw / 2, ry + rh + 24);
      ctx.restore();
    }

    /* ---- Sub-mode 4: N-Slit Diffraction Grating ---- */
    function renderGrating(ctx, W, H, p, P, CU) {
      var geo = getThreeColLayout(W, H, 0.25, 0.36);
      geo.mode = 'grating';
      lastGeo = geo;

      drawPanelCard(ctx, geo.leftRect, '衍射光栅（N=' + p.slitCountN + ' 缝）', false);
      drawPanelCard(ctx, geo.midRect, '暗室光谱 · 锐化分光条纹', true);
      drawPanelCard(ctx, geo.rightRect, '相对光强 I(sin θ)', false);

      var maxSt = P.GRATING_MAX_SIN_THETA;
      var cy = (geo.yTop + geo.yBot) * 0.5;
      var sh = geo.yBot - geo.yTop;
      var gInfo = P.evalGrating(0, p);

      /* Left: N-slit grating plate schematic */
      var lx = geo.leftRect.x;
      var lw = geo.leftRect.w;
      var plateX = lx + lw * 0.45;
      var nDraw = Math.min(10, p.slitCountN);
      var plateH = Math.min(150, sh * 0.72);
      var step = plateH / nDraw;

      ctx.save();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 5;
      for (var i = 0; i <= nDraw; i += 1) {
        var yBar = cy - plateH / 2 + i * step;
        ctx.beginPath();
        ctx.moveTo(plateX, yBar - step * 0.28);
        ctx.lineTo(plateX, yBar + step * 0.28);
        ctx.stroke();
      }
      // Diffracted order rays
      var k1 = gInfo.order1SinTheta;
      var orderColors = p.lightMode === 'white' ? ['#DC2626', '#16A34A', '#7C3AED'] : [P.wavelengthToInkCss(p.lambdaNm)];
      [0, 1, -1].forEach(function (ord) {
        var st = ord * k1;
        if (Math.abs(st) > maxSt) return;
        var yEnd = cy - (st / maxSt) * (sh * 0.45);
        CU.drawArrow(ctx, plateX + 4, cy, lx + lw - 10, yEnd, {
          color: ord === 0 ? '#334155' : orderColors[0],
          lineWidth: ord === 0 ? 1.8 : 1.4,
          headLength: 5
        });
      });

      ctx.fillStyle = '#0F172A';
      ctx.font = '700 10px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(Math.round(gInfo.linesPerMm) + ' 条/mm', plateX, geo.yBot + 8);
      ctx.fillStyle = '#64748B';
      ctx.font = '500 9.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.fillText('d = ' + p.gratingDUm.toFixed(1) + ' μm', plateX, geo.yTop + 14);
      ctx.restore();

      /* Middle: Grating spectrum screen */
      var mr = geo.midRect;
      var sx = mr.x + 14;
      var sw = Math.max(40, mr.w - 28);
      var sy = geo.yTop;
      var osW = Math.max(2, Math.round(sw));
      var osH = Math.max(60, Math.round(sh));
      var oc = ensureOffscreen(osW, osH);
      if (oc) {
        var octx = oc.getContext('2d');
        var img = octx.createImageData(osW, osH);
        var data = img.data;
        var gam = p.boostSideLobes ? 0.52 : 0.78;
        for (var row = 0; row < osH; row += 1) {
          var stVal = maxSt * (1 - (2 * row) / Math.max(1, osH - 1));
          var rgb;
          if (p.lightMode === 'white') {
            rgb = P.integrateSpectrumRgb(function (wl) {
              return P.evalGratingIntensityAtSinTheta(stVal, p.slitCountN, p.gratingDUm, wl);
            }, gam);
          } else {
            var iv = P.evalGratingIntensityAtSinTheta(stVal, p.slitCountN, p.gratingDUm, p.lambdaNm);
            rgb = P.monoScaledRgb(p.lambdaNm, iv, gam);
          }
          var base = row * osW * 4;
          for (var col = 0; col < osW; col += 1) {
            var off = base + col * 4;
            data[off] = rgb.r;
            data[off + 1] = rgb.g;
            data[off + 2] = rgb.b;
            data[off + 3] = 255;
          }
        }
        octx.putImageData(img, 0, 0);
        ctx.save();
        roundedRect(ctx, sx, sy, sw, sh, 6);
        ctx.clip();
        ctx.drawImage(oc, sx, sy, sw, sh);
        ctx.restore();
      }
      ctx.save();
      ctx.fillStyle = '#E2E8F0';
      ctx.font = '700 9.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('k = 0', sx + 6, cy - 3);
      if (gInfo.order1SinTheta <= maxSt * 0.94) {
        var dy1 = (gInfo.order1SinTheta / maxSt) * (sh * 0.5);
        ctx.fillText('k = +1', sx + 6, cy - dy1);
        ctx.fillText('k = −1', sx + 6, cy + dy1);
      }
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '600 9.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('d sin θ = kλ · 峰值 ∝ N² = ' + gInfo.peakEnhancement, sx + sw / 2, sy + sh + 11);
      ctx.restore();

      /* Right: Multi-slit intensity plot */
      var rr = geo.rightRect;
      var px0 = rr.x + 18;
      var pw = Math.max(50, rr.w - 34);
      var pts = [];
      for (var k = 0; k <= 320; k += 1) {
        var stK = maxSt * (1 - (2 * k) / 320);
        var ivk = P.evalGratingIntensityAtSinTheta(stK, p.slitCountN, p.gratingDUm, p.lambdaNm);
        pts.push([px0 + ivk * pw, sy + (k / 320) * sh]);
      }
      ctx.save();
      CU.drawDashedGuide(ctx, px0, cy, px0 + pw, cy, { color: '#CBD5E1', dash: [3, 3], lineWidth: 1 });
      CU.drawCurve(ctx, pts, {
        color: p.lightMode === 'white' ? '#7C3AED' : P.wavelengthToInkCss(p.lambdaNm),
        lineWidth: 1.9
      });
      ctx.fillStyle = '#64748B';
      ctx.font = '500 9.5px "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('主极大归一化强度', px0 + pw * 0.5, sy + sh + 11);
      ctx.restore();
    }

    function render(canvas, state, options) {
      var deps = getDeps();
      var P = deps.P;
      var CU = deps.CU;
      if (!canvas || !P || !CU) return;
      var opts = options || {};
      var p = P.sanitizeDiffractionParams(state.diffraction);
      var setup = CU.setupHiDPICanvas(canvas, opts.layout || {});
      if (!setup || !setup.ctx || setup.skipped || setup.cssWidth <= 0 || setup.cssHeight <= 0) return;
      var ctx = setup.ctx;
      var W = setup.cssWidth;
      var H = setup.cssHeight;

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 0, W, H);

      if (p.mode === 'circularAperture') {
        renderCircularAperture(ctx, W, H, p, P, CU);
      } else if (p.mode === 'poissonSpot') {
        renderPoissonSpot(ctx, W, H, p, P, CU);
      } else if (p.mode === 'grating') {
        renderGrating(ctx, W, H, p, P, CU);
      } else {
        renderSingleSlit(ctx, W, H, p, P, CU);
      }
    }

    function hitSlitArea(x, y) {
      if (!lastGeo || lastGeo.mode !== 'singleSlit') return false;
      return Math.abs(x - lastGeo.slitX) <= 28 && y >= lastGeo.yTop && y <= lastGeo.yBot;
    }

    function yToSlitAMm(y) {
      if (!lastGeo || lastGeo.mode !== 'singleSlit') return null;
      var halfPx = Math.max(4, Math.min(44, Math.abs(y - lastGeo.cy)));
      return Math.max(0.05, Math.min(0.50, (halfPx / 42) * 0.50));
    }

    function handlePointerDown(x, y, onChange) {
      if (!hitSlitArea(x, y)) return false;
      draggingSlit = true;
      var a = yToSlitAMm(y);
      if (a !== null && typeof onChange === 'function') onChange({ aMm: Math.round(a * 100) / 100 });
      return true;
    }

    function handlePointerMove(x, y, onChange) {
      hoverSlit = hitSlitArea(x, y);
      if (!draggingSlit) return { cursor: hoverSlit ? 'ns-resize' : 'default' };
      var a = yToSlitAMm(y);
      if (a !== null && typeof onChange === 'function') onChange({ aMm: Math.round(a * 100) / 100 });
      return { cursor: 'ns-resize' };
    }

    function handlePointerUp() {
      var was = draggingSlit;
      draggingSlit = false;
      return was;
    }

    return Object.freeze({
      CANVAS_ID: CANVAS_ID,
      render: render,
      handlePointerDown: handlePointerDown,
      handlePointerMove: handlePointerMove,
      handlePointerUp: handlePointerUp,
      isDragging: function () { return draggingSlit; }
    });
  }
);
