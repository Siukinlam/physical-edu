/**
 * Module 3 View Renderer: Mandatory Lab "Measuring Wavelength via Double-Slit Interference".
 * Left-top: Circular optical eyepiece viewfinder showing magnified spectral fringes and
 * precision crosshair reticle (supports horizontal drag to pan handwheel + tilt error demo).
 * Left-bottom: Realistic animated micrometer (螺旋测微器: fixed 0.5mm sleeve + rotating 0-50 thimble).
 * Right panel: Full 0..15 mm fringe overview strip showing recorded a1 & a2 pins, N-interval bracket,
 * and step-by-step live calculation readout card.
 * Classic <script defer> UMD attaching to window.EduDsLab.Views.measure.
 */
(function (root, factory) {
  var api = factory(
    root && root.EduDsLab ? root.EduDsLab.Physics : null,
    root && root.EduWaveLab ? root.EduWaveLab.CanvasUtils : null
  );
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.EduDsLab = root.EduDsLab || {};
    root.EduDsLab.Views = root.EduDsLab.Views || {};
    root.EduDsLab.Views.measure = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function (PhysicsDep, CUDep) {
    'use strict';

    var CANVAS_ID = 'canvas-ds-measure';
    var EYEPIECE_HALF_MM = 2.6; // Magnified eyepiece covers ±2.6 mm around reticle
    var lastGeo = null;
    var draggingEyepiece = false;
    var dragStartX = 0;
    var dragStartReticle = 0;

    function getDeps() {
      var g = typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null;
      return {
        P: PhysicsDep || (g && g.EduDsLab ? g.EduDsLab.Physics : null),
        CU: CUDep || (g && g.EduWaveLab ? g.EduWaveLab.CanvasUtils : null)
      };
    }

    function roundedRect(ctx, x, y, w, h, r) {
      var rad = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.arcTo(x + w, y, x + w, y + h, rad);
      ctx.arcTo(x + w, y + h, x, y + h, rad);
      ctx.arcTo(x, y + h, x, y, rad);
      ctx.arcTo(x, y, x + w, y, rad);
      ctx.closePath();
    }

    /**
     * Draw circular telescope eyepiece with magnified glowing fringes and crosshair reticle.
     */
    function drawEyepiece(ctx, rect, p, CU) {
      ctx.save();
      roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 9);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.10)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Header & alignment badge
      ctx.font = CU.buildUiFont(11, true);
      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('测量头目镜视场（左右拖动调节手轮）', rect.x + 11, rect.y + 8);

      var statusText = p.tiltedReticle
        ? '分划板倾斜（需调平行）'
        : p.isAlignedBright
          ? '已对准亮纹中心'
          : '偏离亮纹 ' + Math.abs(p.alignOffsetMm).toFixed(2) + ' mm';
      var statusFg = p.tiltedReticle ? '#BE123C' : p.isAlignedBright ? '#0F766E' : '#64748B';
      var statusBg = p.tiltedReticle
        ? 'rgba(225, 29, 72, 0.11)'
        : p.isAlignedBright
          ? 'rgba(13, 148, 136, 0.12)'
          : 'rgba(100, 116, 139, 0.10)';
      ctx.font = CU.buildUiFont(9.8, true);
      var stW = ctx.measureText(statusText).width + 12;
      roundedRect(ctx, rect.x + rect.w - stW - 10, rect.y + 6, stW, 18, 999);
      ctx.fillStyle = statusBg;
      ctx.fill();
      ctx.fillStyle = statusFg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(statusText, rect.x + rect.w - stW / 2 - 10, rect.y + 15.5);

      // Circular eyepiece aperture
      var cx = rect.x + rect.w * 0.5;
      var cy = rect.y + 28 + (rect.h - 34) * 0.5;
      var rad = Math.max(46, Math.min((rect.w - 32) * 0.44, (rect.h - 40) * 0.48));

      // Dark outer metallic eyepiece ring
      ctx.beginPath();
      ctx.arc(cx, cy, rad + 5, 0, 2 * Math.PI);
      ctx.fillStyle = '#1E293B';
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Clip interior of eyepiece
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, 2 * Math.PI);
      ctx.clip();

      ctx.fillStyle = '#070A12';
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);

      // Render magnified spectral fringes sliding past fixed central crosshair
      var rgb = p.colorRgb;
      var xStart = Math.floor(cx - rad);
      var xEnd = Math.ceil(cx + rad);
      for (var px = xStart; px <= xEnd; px += 1) {
        // Screen position seen at pixel px: worldMm = reticleMm + ((px - cx)/rad) * EYEPIECE_HALF_MM
        var worldMm = p.reticleMm + ((px - cx) / rad) * EYEPIECE_HALF_MM;
        var c = Math.cos((Math.PI * (worldMm - p.centerMm)) / p.trueDeltaXMm);
        var g = Math.pow(c * c, 0.65);
        var r = Math.round(7 + g * (rgb.r - 7));
        var gr = Math.round(10 + g * (rgb.g - 10));
        var b = Math.round(18 + g * (rgb.b - 18));
        ctx.fillStyle = 'rgb(' + r + ',' + gr + ',' + b + ')';
        ctx.fillRect(px, cy - rad, 1.5, rad * 2);
      }

      // Soft optical vignette near circular bezel edge
      var vig = ctx.createRadialGradient(cx, cy, rad * 0.55, cx, cy, rad);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(0,0,0,0.48)');
      ctx.fillStyle = vig;
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);

      // Subtle pins inside eyepiece if a1 or a2 are inside current view
      function drawPinInEye(mmVal, label) {
        if (mmVal === null) return;
        var dxPx = ((mmVal - p.reticleMm) / EYEPIECE_HALF_MM) * rad;
        if (Math.abs(dxPx) > rad - 6) return;
        var ex = cx + dxPx;
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(ex, cy - rad);
        ctx.lineTo(ex, cy + rad);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = CU.buildUiFont(9.5, true);
        ctx.fillStyle = '#FBBF24';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(label, ex, cy - rad + 8);
      }
      drawPinInEye(p.a1Mm, 'a₁');
      drawPinInEye(p.a2Mm, 'a₂');

      // Precision crosshair reticle (分划板中心刻线) — tilts ~11° in error demo mode!
      ctx.save();
      ctx.translate(cx, cy);
      if (p.tiltedReticle) {
        ctx.rotate((11 * Math.PI) / 180);
      }
      // Subtle white outline + crisp dark hairline so crosshair is legible on both bright & dark fringes
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(0, -rad);
      ctx.lineTo(0, rad);
      ctx.moveTo(-rad, 0);
      ctx.lineTo(rad, 0);
      ctx.stroke();

      ctx.strokeStyle = p.isAlignedBright && !p.tiltedReticle ? '#10B981' : '#0F172A';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(0, -rad);
      ctx.lineTo(0, rad);
      ctx.moveTo(-rad, 0);
      ctx.lineTo(rad, 0);
      ctx.stroke();
      ctx.restore();

      ctx.restore(); // end eyepiece clip
      ctx.restore();
      return { cx: cx, cy: cy, rad: rad };
    }

    /**
     * Draw realistic rotating Micrometer (螺旋测微器: fixed sleeve + rotating 0-50 thimble).
     */
    function drawMicrometer(ctx, rect, p, CU) {
      ctx.save();
      roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 9);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.10)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Header & decomposed reading pill
      ctx.font = CU.buildUiFont(10.6, true);
      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('螺旋测微器读数示意图', rect.x + 11, rect.y + 7);

      var breakdown =
        p.sleeveMm.toFixed(1) + ' + ' + p.thimbleDiv.toFixed(1) + '×0.01 = ' + p.reticleMm.toFixed(3) + ' mm';
      ctx.font = CU.buildUiFont(10.2, true);
      ctx.fillStyle = '#1D4ED8';
      ctx.textAlign = 'right';
      ctx.fillText(breakdown, rect.x + rect.w - 11, rect.y + 7);

      // Mechanical sleeve & rotating thimble geometry
      var bodyTop = rect.y + 28;
      var bodyH = Math.max(46, rect.h - 36);
      var midY = bodyTop + bodyH * 0.5;
      var sleeveX = rect.x + 14;
      var thimbleW = Math.min(82, rect.w * 0.28);
      var maxSleeveW = rect.w - 28 - thimbleW;
      var pxPerMm = Math.min(18, maxSleeveW / 15.8);
      var thimbleEdgeX = sleeveX + 8 + p.reticleMm * pxPerMm;

      // Fixed metallic sleeve (0 .. 15 mm)
      var sleeveGrad = ctx.createLinearGradient(0, bodyTop + 6, 0, bodyTop + bodyH - 6);
      sleeveGrad.addColorStop(0, '#E2E8F0');
      sleeveGrad.addColorStop(0.45, '#F8FAFC');
      sleeveGrad.addColorStop(1, '#CBD5E1');
      ctx.fillStyle = sleeveGrad;
      ctx.fillRect(sleeveX, bodyTop + 8, Math.max(24, thimbleEdgeX - sleeveX), bodyH - 16);
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1;
      ctx.strokeRect(sleeveX, bodyTop + 8, Math.max(24, thimbleEdgeX - sleeveX), bodyH - 16);

      // Horizontal datum line on fixed sleeve
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(sleeveX, midY);
      ctx.lineTo(thimbleEdgeX, midY);
      ctx.stroke();

      // Upper 1 mm ticks & lower 0.5 mm half-ticks exposed to the left of thimble edge
      ctx.font = CU.buildUiFont(8.8, true);
      ctx.fillStyle = '#334155';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      for (var half = 0; half <= 30; half += 1) {
        var mmVal = half * 0.5;
        if (mmVal > p.reticleMm + 0.001) break;
        var tx = sleeveX + 8 + mmVal * pxPerMm;
        if (half % 2 === 0) {
          var isMajor5 = half % 10 === 0;
          ctx.beginPath();
          ctx.moveTo(tx, midY);
          ctx.lineTo(tx, midY - (isMajor5 ? 11 : 7));
          ctx.stroke();
          if (isMajor5) {
            ctx.fillText(String(mmVal), tx, midY - 12);
          }
        } else {
          ctx.beginPath();
          ctx.moveTo(tx, midY);
          ctx.lineTo(tx, midY + 7);
          ctx.stroke();
        }
      }

      // Rotating bevelled thimble drum
      var drumGrad = ctx.createLinearGradient(0, bodyTop, 0, bodyTop + bodyH);
      drumGrad.addColorStop(0, '#CBD5E1');
      drumGrad.addColorStop(0.35, '#FFFFFF');
      drumGrad.addColorStop(0.75, '#E2E8F0');
      drumGrad.addColorStop(1, '#94A3B8');

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(thimbleEdgeX, bodyTop + 7);
      ctx.lineTo(thimbleEdgeX + 14, bodyTop + 1);
      ctx.lineTo(thimbleEdgeX + thimbleW, bodyTop + 1);
      ctx.lineTo(thimbleEdgeX + thimbleW, bodyTop + bodyH - 1);
      ctx.lineTo(thimbleEdgeX + 14, bodyTop + bodyH - 1);
      ctx.lineTo(thimbleEdgeX, bodyTop + bodyH - 7);
      ctx.closePath();
      ctx.fillStyle = drumGrad;
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.15;
      ctx.stroke();
      ctx.clip();

      // Rotating thimble divisions (0..49 wrapping modulo 50)
      var pxPerDiv = (bodyH - 14) / 14;
      var centerDiv = p.thimbleDiv;
      ctx.font = CU.buildUiFont(8.8, true);
      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      for (var off = -8; off <= 8; off += 1) {
        var rawIdx = Math.round(centerDiv) + off;
        var dy = -(rawIdx - centerDiv) * pxPerDiv; // upward increases thimble number
        var ty = midY + dy;
        if (ty < bodyTop + 3 || ty > bodyTop + bodyH - 3) continue;
        var dispVal = ((rawIdx % 50) + 50) % 50;
        var isFive = dispVal % 5 === 0;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = isFive ? 1.2 : 0.85;
        ctx.beginPath();
        ctx.moveTo(thimbleEdgeX + 2, ty);
        ctx.lineTo(thimbleEdgeX + (isFive ? 17 : 11), ty);
        ctx.stroke();
        if (isFive) {
          ctx.fillText(String(dispVal), thimbleEdgeX + 20, ty);
        }
      }
      ctx.restore();

      // Crisp cobalt indicator arrow right on the datum line
      ctx.fillStyle = '#2563EB';
      ctx.beginPath();
      ctx.moveTo(thimbleEdgeX - 5, midY - 3);
      ctx.lineTo(thimbleEdgeX, midY);
      ctx.lineTo(thimbleEdgeX - 5, midY + 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    /**
     * Draw right-side Full 0..15 mm Overview Strip + Step-by-Step Experiment Worksheet Card.
     */
    function drawWorkbench(ctx, rect, p, CU) {
      ctx.save();
      roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 9);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.10)';
      ctx.lineWidth = 1;
      ctx.stroke();

      var padX = 12;
      var innerW = rect.w - padX * 2;
      ctx.font = CU.buildUiFont(11.2, true);
      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('干涉条纹全貌与累积法数据记录单', rect.x + padX, rect.y + 9);

      // 1. Mini full 0..15 mm fringe strip with a1, a2, and current reticle markers
      var stripY = rect.y + 30;
      var stripH = 44;
      var stripX = rect.x + padX;
      var toX = function (mm) { return stripX + (mm / 15.0) * innerW; };

      ctx.save();
      roundedRect(ctx, stripX, stripY, innerW, stripH, 6);
      ctx.fillStyle = '#090D16';
      ctx.fill();
      ctx.clip();
      var rgb = p.colorRgb;
      for (var px = 0; px <= innerW; px += 1) {
        var mm = (px / innerW) * 15.0;
        var c = Math.cos((Math.PI * (mm - p.centerMm)) / p.trueDeltaXMm);
        var g = Math.pow(c * c, 0.65);
        ctx.fillStyle =
          'rgb(' +
          Math.round(9 + g * (rgb.r - 9)) + ',' +
          Math.round(13 + g * (rgb.g - 13)) + ',' +
          Math.round(22 + g * (rgb.b - 22)) + ')';
        ctx.fillRect(stripX + px, stripY, 1.5, stripH);
      }

      // Current eyepiece window bracket
      var winL = toX(Math.max(0, p.reticleMm - EYEPIECE_HALF_MM));
      var winR = toX(Math.min(15, p.reticleMm + EYEPIECE_HALF_MM));
      ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
      ctx.fillRect(winL, stripY, winR - winL, stripH);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(winL, stripY + 0.5, winR - winL, stripH - 1);

      // Current reticle amber line
      var rx = toX(p.reticleMm);
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rx, stripY);
      ctx.lineTo(rx, stripY + stripH);
      ctx.stroke();
      ctx.restore();

      // Ruler scale 0, 5, 10, 15 mm + recorded a1 / a2 flags below strip
      var rulerY = stripY + stripH + 6;
      ctx.font = CU.buildUiFont(9.2, true);
      ctx.fillStyle = '#64748B';
      ctx.textBaseline = 'top';
      for (var tMm = 0; tMm <= 15; tMm += 5) {
        ctx.textAlign = tMm === 0 ? 'left' : tMm === 15 ? 'right' : 'center';
        ctx.fillText(tMm + ' mm', toX(tMm), rulerY);
      }

      // Draw a1 / a2 pins and N-interval bracket if recorded
      if (p.a1Mm !== null) {
        var x1 = toX(p.a1Mm);
        ctx.fillStyle = '#2563EB';
        ctx.beginPath();
        ctx.arc(x1, stripY + 7, 4, 0, 2 * Math.PI);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      if (p.a2Mm !== null) {
        var x2 = toX(p.a2Mm);
        ctx.fillStyle = '#0D9488';
        ctx.beginPath();
        ctx.arc(x2, stripY + 7, 4, 0, 2 * Math.PI);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      if (p.a1Mm !== null && p.a2Mm !== null) {
        var bx1 = toX(Math.min(p.a1Mm, p.a2Mm));
        var bx2 = toX(Math.max(p.a1Mm, p.a2Mm));
        var by = stripY + stripH - 7;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(bx1, by);
        ctx.lineTo(bx2, by);
        ctx.stroke();
      }

      // 2. Structured Lab Calculation Table Card
      var cardY = rulerY + 22;
      var cardH = Math.max(96, rect.y + rect.h - cardY - 12);
      roundedRect(ctx, stripX, cardY, innerW, cardH, 8);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();

      var rows = [
        { k: '装置已知参数', v: 'd = ' + p.dMm.toFixed(2) + ' mm,  l = ' + p.lM.toFixed(2) + ' m', c: '#334155' },
        { k: '起始位置 a₁', v: p.a1Mm !== null ? p.a1Mm.toFixed(3) + ' mm' : '未记录（先对准亮纹点「记 a₁」）', c: p.a1Mm !== null ? '#1D4ED8' : '#94A3B8' },
        { k: '终止位置 a₂', v: p.a2Mm !== null ? p.a2Mm.toFixed(3) + ' mm' : '未记录（跨 N 间距后点「记 a₂」）', c: p.a2Mm !== null ? '#0F766E' : '#94A3B8' },
        {
          k: '平均间距 Δx = |a₂−a₁|/' + p.fringeSpanN,
          v: p.measuredDeltaXMm !== null ? p.measuredDeltaXMm.toFixed(3) + ' mm' : '—',
          c: '#0F172A'
        },
        {
          k: '测得波长 λ测 = (d/l)·Δx',
          v: p.measuredLambdaNm !== null ? p.measuredLambdaNm.toFixed(1) + ' nm' : '—',
          c: '#0F766E'
        },
        {
          k: p.blindMode && !p.revealed ? '未知滤光片真值' : '标准真值 / 相对误差',
          v: p.blindMode && !p.revealed
            ? '已隐藏（测完后点击「揭晓真值」）'
            : Math.round(p.trueLambdaNm) + ' nm' +
              (p.relErrorPct !== null ? '  （误差 ' + (p.relErrorPct >= 0 ? '+' : '') + p.relErrorPct.toFixed(2) + '%）' : ''),
          c: p.relErrorPct !== null && Math.abs(p.relErrorPct) <= 2 ? '#059669' : '#B45309'
        }
      ];

      var rowStep = Math.min(26, (cardH - 14) / rows.length);
      var ry = cardY + 10;
      for (var i = 0; i < rows.length; i += 1) {
        if (ry + rowStep > cardY + cardH + 2) break;
        ctx.font = CU.buildUiFont(10.2, false);
        ctx.fillStyle = '#64748B';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(rows[i].k, stripX + 10, ry + rowStep * 0.45);

        ctx.font = CU.buildUiFont(10.5, true);
        ctx.fillStyle = rows[i].c;
        ctx.textAlign = 'right';
        ctx.fillText(rows[i].v, stripX + innerW - 10, ry + rowStep * 0.45);

        if (i < rows.length - 1) {
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.06)';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(stripX + 8, ry + rowStep - 1);
          ctx.lineTo(stripX + innerW - 8, ry + rowStep - 1);
          ctx.stroke();
        }
        ry += rowStep;
      }
      ctx.restore();
    }

    function render(canvas, state, layout) {
      var deps = getDeps();
      var P = deps.P;
      var CU = deps.CU;
      if (!canvas || !P || !CU) return null;

      var setup = CU.setupHiDPICanvas(canvas, layout || {});
      if (!setup || !setup.ctx || setup.cssWidth <= 0 || setup.cssHeight <= 0) {
        return { skipped: true, labelBoxes: [] };
      }

      var ctx = setup.ctx;
      var W = setup.cssWidth;
      var H = setup.cssHeight;
      var tracker = CU.createLabelTracker();
      var modState = state && state.measure ? state.measure : state || {};
      var p = P.sanitizeMeasureParams(modState);

      var compact = W < 620;
      var pad = compact ? 10 : 14;
      var gap = compact ? 8 : 12;

      var eyeRect, microRect, workRect;
      if (!compact) {
        var leftW = Math.round((W - pad * 2 - gap) * 0.54);
        var rightW = W - pad * 2 - gap - leftW;
        var microH = Math.max(96, Math.round((H - pad * 2 - gap) * 0.31));
        var eyeH = H - pad * 2 - gap - microH;
        eyeRect = { x: pad, y: pad, w: leftW, h: eyeH };
        microRect = { x: pad, y: pad + eyeH + gap, w: leftW, h: microH };
        workRect = { x: pad + leftW + gap, y: pad, w: rightW, h: H - pad * 2 };
      } else {
        var topH = Math.round((H - pad * 2 - gap) * 0.62);
        eyeRect = { x: pad, y: pad, w: W - pad * 2, h: topH };
        microRect = { x: pad, y: pad + topH + gap, w: W - pad * 2, h: H - pad * 2 - gap - topH };
        workRect = null;
      }

      ctx.fillStyle = '#FAFBFC';
      ctx.fillRect(0, 0, W, H);

      var eyeCircle = drawEyepiece(ctx, eyeRect, p, CU);
      drawMicrometer(ctx, microRect, p, CU);
      if (workRect) {
        drawWorkbench(ctx, workRect, p, CU);
      }

      lastGeo = { eyeRect: eyeRect, eyeCircle: eyeCircle };

      return {
        canvasId: CANVAS_ID,
        cssWidth: W,
        cssHeight: H,
        pixelWidth: setup.pixelWidth,
        pixelHeight: setup.pixelHeight,
        dpr: setup.dpr,
        skipped: false,
        labelBoxes: typeof tracker.boxes === 'function' ? tracker.boxes() : []
      };
    }

    function handlePointer(eventType, pt, state) {
      var deps = getDeps();
      var P = deps.P;
      if (!lastGeo || !P || !pt) return null;
      var modState = state && state.measure ? state.measure : state || {};
      var p = P.sanitizeMeasureParams(modState);
      var er = lastGeo.eyeRect;
      var ec = lastGeo.eyeCircle;
      var inEye = pt.x >= er.x && pt.x <= er.x + er.w && pt.y >= er.y && pt.y <= er.y + er.h;

      if (eventType === 'down') {
        if (inEye) {
          draggingEyepiece = true;
          dragStartX = pt.x;
          dragStartReticle = p.reticleMm;
          return { cursor: 'grabbing', captured: true };
        }
        return null;
      }
      if (eventType === 'move') {
        if (draggingEyepiece) {
          // Dragging fringes left/right pans reticle smoothly
          var dxPx = pt.x - dragStartX;
          var deltaMm = -(dxPx / Math.max(40, ec.rad)) * EYEPIECE_HALF_MM;
          var nextVal = Math.round(P.clamp(dragStartReticle + deltaMm, 0, 15) * 1000) / 1000;
          return { patch: { reticleMm: nextVal }, cursor: 'grabbing', captured: true };
        }
        return { cursor: inEye ? 'grab' : 'default' };
      }
      if (eventType === 'up' || eventType === 'cancel' || eventType === 'leave') {
        var was = draggingEyepiece;
        draggingEyepiece = false;
        return { cursor: 'default', released: was };
      }
      return null;
    }

    return Object.freeze({
      canvasId: CANVAS_ID,
      render: render,
      handlePointer: handlePointer
    });
  }
);
