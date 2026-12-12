/**
 * Shared 2D Ripple Tank Renderer Utilities for Interference & Diffraction Lab.
 * Precomputed Swiss Scientific Studio diverging & amplitude RGB LUTs, offscreen ImageData
 * blitting, architectural hatched barriers, draggable jaw handles, sources, and colorbars.
 * Classic <script defer> UMD attaching to window.EduIdLab.TankRenderer.
 */
(function (root, factory) {
  var cu = root && root.EduWaveLab ? root.EduWaveLab.CanvasUtils : null;
  var api = factory(cu);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.EduIdLab = root.EduIdLab || {};
    root.EduIdLab.TankRenderer = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function (CUDep) {
    'use strict';

    function getCU() {
      if (CUDep) return CUDep;
      var g = typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null;
      return g && g.EduWaveLab ? g.EduWaveLab.CanvasUtils : null;
    }

    function lerp(a, b, t) {
      return a + (b - a) * t;
    }

    function sampleGradient(stops, u) {
      var x = u <= 0 ? 0 : u >= 1 ? 1 : u;
      for (var i = 0; i < stops.length - 1; i += 1) {
        var s0 = stops[i];
        var s1 = stops[i + 1];
        if (x >= s0[0] && x <= s1[0]) {
          var span = s1[0] - s0[0];
          var f = span > 1e-9 ? (x - s0[0]) / span : 0;
          return [
            Math.round(lerp(s0[1], s1[1], f)),
            Math.round(lerp(s0[2], s1[2], f)),
            Math.round(lerp(s0[3], s1[3], f))
          ];
        }
      }
      var last = stops[stops.length - 1];
      return [last[1], last[2], last[3]];
    }

    // Diverging Swiss Studio Wave Colormap: Rose-Crimson (-1) <-> Porcelain (0) <-> Studio Cobalt (+1)
    var WAVE_STOPS = [
      [0.0, 159, 18, 57],     // #9F1239 deep rose trough
      [0.14, 225, 29, 72],    // #E11D48 studio crimson
      [0.34, 252, 165, 179],  // #FCA5B3 soft coral trough
      [0.5, 248, 250, 252],   // #F8FAFC luminous porcelain equilibrium
      [0.66, 147, 197, 253],  // #93C5FD soft sky crest
      [0.86, 37, 99, 235],    // #2563EB studio cobalt
      [1.0, 30, 58, 138]      // #1E3A8A deep cobalt crest
    ];

    // Amplitude / Intensity Envelope Colormap: Alabaster (0) -> Luminous Teal -> Studio Cobalt -> Navy (1)
    var AMP_STOPS = [
      [0.0, 248, 250, 252],   // #F8FAFC quiet node / shadow
      [0.22, 204, 251, 241],  // #CCFBF1 pale teal mist
      [0.52, 20, 184, 166],   // #14B8A6 crisp teal
      [0.82, 29, 78, 216],    // #1D4ED8 rich cobalt
      [1.0, 15, 23, 42]       // #0F172A deep studio navy peak
    ];

    var WAVE_LUT = new Uint8ClampedArray(256 * 3);
    var AMP_LUT = new Uint8ClampedArray(256 * 3);

    (function buildLuts() {
      for (var i = 0; i < 256; i += 1) {
        var u = i / 255;
        // Apply gentle contrast curve around equilibrium 0.5 for crisp ripples
        var signed = (u - 0.5) * 2;
        var shaped = 0.5 + 0.5 * Math.sign(signed) * Math.pow(Math.abs(signed), 0.86);
        var wc = sampleGradient(WAVE_STOPS, shaped);
        WAVE_LUT[i * 3] = wc[0];
        WAVE_LUT[i * 3 + 1] = wc[1];
        WAVE_LUT[i * 3 + 2] = wc[2];

        var ac = sampleGradient(AMP_STOPS, Math.pow(u, 0.92));
        AMP_LUT[i * 3] = ac[0];
        AMP_LUT[i * 3 + 1] = ac[1];
        AMP_LUT[i * 3 + 2] = ac[2];
      }
    })();

    /**
     * Reusable offscreen buffer manager for smooth HiDPI field blitting.
     */
    function createOffscreenBuffer() {
      var offCanvas = null;
      var offCtx = null;
      var imgData = null;
      var curW = 0;
      var curH = 0;

      function ensure(cols, rows) {
        if (typeof document === 'undefined') {
          return null;
        }
        if (!offCanvas) {
          offCanvas = document.createElement('canvas');
        }
        if (curW !== cols || curH !== rows || !offCtx || !imgData) {
          offCanvas.width = cols;
          offCanvas.height = rows;
          offCtx = offCanvas.getContext('2d');
          imgData = offCtx ? offCtx.createImageData(cols, rows) : null;
          curW = cols;
          curH = rows;
        }
        return { canvas: offCanvas, ctx: offCtx, imgData: imgData };
      }

      return { ensure: ensure };
    }

    /**
     * Render a precomputed phasor field (uRe, uIm, amp) into an offscreen buffer and blit onto rect.
     * Convention:
     *   signConvention === 'minusIm': z = uRe * sin(ωt) - uIm * cos(ωt)  (Module 1)
     *   signConvention === 'plusIm' : z = uRe * sin(ωt) + uIm * cos(ωt)  (Modules 3 & 4)
     */
    function blitPhasorField(ctx, buffer, field, opts) {
      var o = opts || {};
      var rect = o.rect;
      if (!rect || !field) return;
      var res = buffer.ensure(field.cols, field.rows);
      if (!res || !res.imgData) return;

      var data = res.imgData.data;
      var n = field.cols * field.rows;
      var isAmp = o.displayMode === 'amplitude';
      var normAmp = Math.max(1e-6, o.normMax || field.maxAmp || field.A || 1);
      var rightGain = o.rightVisualGain || 1;
      var splitCol = Number.isFinite(o.splitCol) ? o.splitCol : -1;
      var cols = field.cols;

      if (isAmp) {
        var ampArr = field.amp;
        for (var i = 0; i < n; i += 1) {
          var gain = splitCol >= 0 && (i % cols) >= splitCol ? rightGain : 1;
          var v = (ampArr[i] * gain) / normAmp;
          if (v < 0) v = 0;
          if (v > 1) v = 1;
          var lutIdx = (v * 255 + 0.5) | 0;
          var p = i * 4;
          var l3 = lutIdx * 3;
          data[p] = AMP_LUT[l3];
          data[p + 1] = AMP_LUT[l3 + 1];
          data[p + 2] = AMP_LUT[l3 + 2];
          data[p + 3] = 255;
        }
      } else {
        var uRe = field.uRe;
        var uIm = field.uIm;
        var sinWt = Math.sin(o.omegaT || 0);
        var cosWt = Math.cos(o.omegaT || 0);
        var imCoeff = o.signConvention === 'minusIm' ? -cosWt : cosWt;
        var invNorm = 1 / normAmp;

        for (var j = 0; j < n; j += 1) {
          var g = splitCol >= 0 && (j % cols) >= splitCol ? rightGain : 1;
          var z = (uRe[j] * sinWt + uIm[j] * imCoeff) * g * invNorm;
          if (z < -1) z = -1;
          if (z > 1) z = 1;
          var idxW = ((z * 0.5 + 0.5) * 255 + 0.5) | 0;
          var q = j * 4;
          var w3 = idxW * 3;
          data[q] = WAVE_LUT[w3];
          data[q + 1] = WAVE_LUT[w3 + 1];
          data[q + 2] = WAVE_LUT[w3 + 2];
          data[q + 3] = 255;
        }
      }

      res.ctx.putImageData(res.imgData, 0, 0);
      ctx.save();
      ctx.beginPath();
      drawRoundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 9);
      ctx.clip();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(res.canvas, rect.x, rect.y, rect.w, rect.h);
      ctx.restore();
    }

    /**
     * Blit independent dual-frequency field for Module 2 (Coherence Explorer).
     */
    function blitCoherenceField(ctx, buffer, field, opts) {
      var o = opts || {};
      var rect = o.rect;
      if (!rect || !field) return;
      var res = buffer.ensure(field.cols, field.rows);
      if (!res || !res.imgData) return;

      var data = res.imgData.data;
      var n = field.cols * field.rows;
      var isAvg = o.displayMode === 'average';
      var normMax = Math.max(1e-6, field.maxAmp || 4);

      if (isAvg) {
        var avg = field.avgAmp;
        for (var i = 0; i < n; i += 1) {
          var v = avg[i] / normMax;
          if (v < 0) v = 0;
          if (v > 1) v = 1;
          var li = (v * 255 + 0.5) | 0;
          var p = i * 4;
          var l3 = li * 3;
          data[p] = AMP_LUT[l3];
          data[p + 1] = AMP_LUT[l3 + 1];
          data[p + 2] = AMP_LUT[l3 + 2];
          data[p + 3] = 255;
        }
      } else {
        var c1 = field.c1;
        var s1 = field.s1;
        var c2 = field.c2;
        var s2 = field.s2;
        var sin1 = Math.sin(o.omega1T || 0);
        var cos1 = Math.cos(o.omega1T || 0);
        var sin2 = Math.sin(o.omega2T || 0);
        var cos2 = Math.cos(o.omega2T || 0);
        var scale = field.A / normMax;

        for (var j = 0; j < n; j += 1) {
          var y1 = sin1 * c1[j] - cos1 * s1[j];
          var y2 = sin2 * c2[j] - cos2 * s2[j];
          var z = (y1 + y2) * scale;
          if (z < -1) z = -1;
          if (z > 1) z = 1;
          var idxW = ((z * 0.5 + 0.5) * 255 + 0.5) | 0;
          var q = j * 4;
          var w3 = idxW * 3;
          data[q] = WAVE_LUT[w3];
          data[q + 1] = WAVE_LUT[w3 + 1];
          data[q + 2] = WAVE_LUT[w3 + 2];
          data[q + 3] = 255;
        }
      }

      res.ctx.putImageData(res.imgData, 0, 0);
      ctx.save();
      ctx.beginPath();
      drawRoundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 9);
      ctx.clip();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(res.canvas, rect.x, rect.y, rect.w, rect.h);
      ctx.restore();
    }

    function drawRoundedRectPath(ctx, x, y, w, h, r) {
      var rad = Math.min(r, w / 2, h / 2);
      ctx.moveTo(x + rad, y);
      ctx.arcTo(x + w, y, x + w, y + h, rad);
      ctx.arcTo(x + w, y + h, x, y + h, rad);
      ctx.arcTo(x, y + h, x, y, rad);
      ctx.arcTo(x, y, x + w, y, rad);
      ctx.closePath();
    }

    /**
     * Draw sleek hairline tank frame + optional subtle coordinate ticks.
     */
    function drawTankFrame(ctx, rect) {
      ctx.save();
      ctx.beginPath();
      drawRoundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, 9);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();
    }

    /**
     * Draw a subtle floating colorbar pill at the bottom-left inside the tank.
     */
    function drawTankColorbar(ctx, rect, mode, scale, labels) {
      var CU = getCU();
      var barW = Math.min(126, rect.w * 0.28);
      var barH = 8;
      var padX = 9;
      var padY = 6;
      var boxW = barW + padX * 2;
      var boxH = 30;
      var bx = rect.x + 10;
      var by = rect.y + rect.h - boxH - 10;

      ctx.save();
      ctx.beginPath();
      drawRoundedRectPath(ctx, bx, by, boxW, boxH, 7);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.11)';
      ctx.lineWidth = 1;
      ctx.stroke();

      var gx = bx + padX;
      var gy = by + padY;
      var grad = ctx.createLinearGradient(gx, 0, gx + barW, 0);
      if (mode === 'amplitude' || mode === 'average') {
        grad.addColorStop(0.0, '#F8FAFC');
        grad.addColorStop(0.28, '#CCFBF1');
        grad.addColorStop(0.58, '#14B8A6');
        grad.addColorStop(0.84, '#1D4ED8');
        grad.addColorStop(1.0, '#0F172A');
      } else {
        grad.addColorStop(0.0, '#9F1239');
        grad.addColorStop(0.18, '#E11D48');
        grad.addColorStop(0.5, '#F8FAFC');
        grad.addColorStop(0.82, '#2563EB');
        grad.addColorStop(1.0, '#1E3A8A');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      drawRoundedRectPath(ctx, gx, gy, barW, barH, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
      ctx.lineWidth = 0.75;
      ctx.stroke();

      var fontSize = Math.max(9.5, 10 * Math.min(scale || 1, 1.1));
      ctx.font = CU ? CU.buildUiFont(fontSize, true) : '600 10px sans-serif';
      ctx.fillStyle = '#334155';
      ctx.textBaseline = 'top';
      var lblLeft = labels && labels.left ? labels.left : mode === 'wave' ? '波谷 −' : '弱 0';
      var lblMid = labels && labels.mid ? labels.mid : mode === 'wave' ? '0' : '';
      var lblRight = labels && labels.right ? labels.right : mode === 'wave' ? '波峰 +' : '强';

      ctx.textAlign = 'left';
      ctx.fillText(lblLeft, gx, gy + barH + 2.5);
      if (lblMid) {
        ctx.textAlign = 'center';
        ctx.fillText(lblMid, gx + barW / 2, gy + barH + 2.5);
      }
      ctx.textAlign = 'right';
      ctx.fillText(lblRight, gx + barW, gy + barH + 2.5);
      ctx.restore();
    }

    /**
     * Draw an architectural hatched barrier segment (used for slits & obstacles).
     */
    function drawBarrierSegment(ctx, x, y, w, h) {
      if (h <= 0.5 || w <= 0.5) return;
      ctx.save();
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(x, y, w, h);

      // Subtle diagonal architectural hatching
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.22)';
      ctx.lineWidth = 1;
      var step = 7;
      for (var d = -h; d < w + h; d += step) {
        ctx.beginPath();
        ctx.moveTo(x + d, y);
        ctx.lineTo(x + d + h, y + h);
        ctx.stroke();
      }
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.25;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      ctx.restore();
    }

    /**
     * Draw an interactive grip handle on a slit/obstacle jaw edge.
     */
    function drawJawHandle(ctx, cx, cy, hovered) {
      ctx.save();
      var r = hovered ? 6.5 : 5.2;
      ctx.fillStyle = hovered ? '#F59E0B' : '#FFFFFF';
      ctx.strokeStyle = hovered ? '#B45309' : '#0F172A';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
      // Small horizontal grip tick
      ctx.strokeStyle = hovered ? '#FFFFFF' : '#475569';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx - 2.3, cy);
      ctx.lineTo(cx + 2.3, cy);
      ctx.stroke();
      ctx.restore();
    }

    /**
     * Draw a pulsing coherent wave source marker (S1 / S2).
     */
    function drawSourceMarker(ctx, sx, sy, color, labelSpec, pulsePhase, scale, tracker, bounds) {
      var CU = getCU();
      var pulse = 0.5 + 0.5 * Math.sin(pulsePhase || 0);
      ctx.save();
      // Soft halo
      ctx.beginPath();
      ctx.arc(sx, sy, 10 + 3.5 * pulse, 0, 2 * Math.PI);
      ctx.fillStyle = color === '#0D9488' ? 'rgba(13, 148, 136, 0.22)' : 'rgba(37, 99, 235, 0.22)';
      ctx.fill();

      // White collar + crisp core
      ctx.beginPath();
      ctx.arc(sx, sy, 6.2, 0, 2 * Math.PI);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = color;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(sx, sy, 2.8, 0, 2 * Math.PI);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.restore();

      if (CU && labelSpec) {
        CU.drawMathLabel(ctx, labelSpec, sx, sy + 18, {
          color: '#0F172A',
          fontSize: 11.5 * Math.min(scale || 1, 1.15),
          bold: true,
          align: 'center',
          baseline: 'top',
          bg: 'rgba(255, 255, 255, 0.94)',
          borderColor: 'rgba(15, 23, 42, 0.14)',
          padX: 4.5,
          padY: 1.8,
          tracker: tracker,
          bounds: bounds
        });
      }
    }

    /**
     * Draw the draggable amber probe particle P inside the 2D tank.
     */
    function drawProbeMarker(ctx, px, py, hovered, scale, tracker, bounds) {
      var CU = getCU();
      ctx.save();
      // Translucent outer target ring
      ctx.beginPath();
      ctx.arc(px, py, hovered ? 14 : 11.5, 0, 2 * Math.PI);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.24)';
      ctx.fill();

      // Solid amber core with deep amber border
      ctx.beginPath();
      ctx.arc(px, py, hovered ? 6.8 : 5.8, 0, 2 * Math.PI);
      ctx.fillStyle = '#F59E0B';
      ctx.fill();
      ctx.lineWidth = 2.1;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(px, py, hovered ? 7.9 : 6.9, 0, 2 * Math.PI);
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#B45309';
      ctx.stroke();
      ctx.restore();

      if (CU) {
        var labelY = py - 15 < (bounds ? bounds.y + 16 : 16) ? py + 17 : py - 15;
        var base = labelY > py ? 'top' : 'bottom';
        CU.drawMathLabel(ctx, 'P', px, labelY, {
          color: '#B45309',
          fontSize: 12.5 * Math.min(scale || 1, 1.15),
          bold: true,
          align: 'center',
          baseline: base,
          bg: 'rgba(255, 255, 255, 0.95)',
          borderColor: 'rgba(180, 83, 9, 0.28)',
          padX: 5,
          padY: 1.8,
          tracker: tracker,
          bounds: bounds
        });
      }
    }

    /**
     * Draw a compact pill badge inside the tank top-left corner.
     */
    function drawTankTag(ctx, x, y, text, tone) {
      var CU = getCU();
      ctx.save();
      ctx.font = CU ? CU.buildUiFont(11, true) : '600 11px sans-serif';
      var tw = ctx.measureText(text).width;
      var padX = 8;
      var h = 22;
      var w = tw + padX * 2;

      var bg = 'rgba(255, 255, 255, 0.92)';
      var border = 'rgba(15, 23, 42, 0.12)';
      var fg = '#0F172A';
      if (tone === 'teal') {
        bg = 'rgba(240, 253, 250, 0.95)';
        border = 'rgba(13, 148, 136, 0.30)';
        fg = '#0F766E';
      } else if (tone === 'crimson') {
        bg = 'rgba(255, 241, 242, 0.95)';
        border = 'rgba(225, 29, 72, 0.30)';
        fg = '#BE123C';
      } else if (tone === 'amber') {
        bg = 'rgba(255, 251, 235, 0.95)';
        border = 'rgba(217, 119, 6, 0.30)';
        fg = '#B45309';
      }

      ctx.beginPath();
      drawRoundedRectPath(ctx, x, y, w, h, 999);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = border;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = fg;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x + padX, y + h / 2 + 0.5);
      ctx.restore();
      return w;
    }

    return Object.freeze({
      createOffscreenBuffer: createOffscreenBuffer,
      blitPhasorField: blitPhasorField,
      blitCoherenceField: blitCoherenceField,
      drawRoundedRectPath: drawRoundedRectPath,
      drawTankFrame: drawTankFrame,
      drawTankColorbar: drawTankColorbar,
      drawBarrierSegment: drawBarrierSegment,
      drawJawHandle: drawJawHandle,
      drawSourceMarker: drawSourceMarker,
      drawProbeMarker: drawProbeMarker,
      drawTankTag: drawTankTag
    });
  }
);
