/**
 * Main application controller for Young's Double-Slit Interference Interactive Lab.
 * Manages reactive state store, smooth rAF optical wave animation (Module 1), DOM controls,
 * eyepiece micrometer measurement workflow, presets, misconception quizzes, ResizeObserver,
 * projection mode drawer, keyboard shortcuts, and window.__EDU_DS_SIM__ bridge.
 * Classic <script defer> attaching to window.EduDsLab.App and window.__EDU_DS_SIM__.
 */
(function (root) {
  'use strict';

  var DsLab = root.EduDsLab || {};
  var WaveLab = root.EduWaveLab || {};
  var Physics = DsLab.Physics;
  var DsMath = DsLab.MathFormat;
  var CoreMath = WaveLab.MathFormat;
  var Views = DsLab.Views || {};
  var Data = DsLab.Data;

  if (!Physics || !DsMath || !CoreMath || !Data) {
    return;
  }

  var VALID_TABS = {
    bench: true,
    spectrum: true,
    measure: true,
    envelope: true
  };

  function cloneJson(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createDefaultState() {
    return {
      activeTab: 'bench',
      playing: true,
      projectionMode: false,
      t: 0,
      activePresetId: 'ds-hene-red',
      bench: cloneJson(Physics.DEFAULTS.bench),
      spectrum: cloneJson(Physics.DEFAULTS.spectrum),
      measure: cloneJson(Physics.DEFAULTS.measure),
      envelope: cloneJson(Physics.DEFAULTS.envelope)
    };
  }

  var state = createDefaultState();
  var quizAnswers = {};
  var rafId = null;
  var lastFrameTs = null;
  var resizeRafId = null;
  var drawerOpen = false;
  var dom = {};

  function byId(id) {
    return document.getElementById(id);
  }

  function cacheDom() {
    dom.tabs = Array.prototype.slice.call(document.querySelectorAll('.nav-tab[data-tab]'));
    dom.panels = {
      bench: byId('panel-bench'),
      spectrum: byId('panel-spectrum'),
      measure: byId('panel-measure'),
      envelope: byId('panel-envelope')
    };
    dom.canvases = {
      bench: byId('canvas-ds-bench'),
      spectrum: byId('canvas-ds-spectrum'),
      measure: byId('canvas-ds-measure'),
      envelope: byId('canvas-ds-envelope')
    };

    dom.btnProjection = byId('btn-projection-mode');
    dom.btnDrawerToggle = byId('btn-drawer-toggle');
    dom.btnDrawerClose = byId('btn-drawer-close');
    dom.drawerBackdrop = byId('drawer-backdrop');
    dom.btnShortcuts = byId('btn-shortcuts-help');
    dom.shortcutsPopover = byId('shortcuts-popover');
    dom.allRangeInputs = Array.prototype.slice.call(document.querySelectorAll('input[type="range"]'));

    dom.moduleTitle = byId('module-title');
    dom.moduleSubtitle = byId('module-subtitle');
    dom.liveFormula = byId('live-formula');
    dom.btnReset = byId('btn-reset');
    dom.btnAnimToggle = byId('btn-anim-toggle');

    dom.telemetryGroups = Array.prototype.slice.call(document.querySelectorAll('.telemetry-group[data-module]'));
    dom.controlsGroups = Array.prototype.slice.call(document.querySelectorAll('.controls-group[data-module]'));
    dom.keypointsGroups = Array.prototype.slice.call(document.querySelectorAll('.keypoints-group[data-module]'));
    dom.presetBar = byId('preset-bar');
    dom.quizGrid = byId('quiz-grid');

    /* Module 1: Optical Bench */
    dom.sliderBenchLambda = byId('slider-bench-lambda');
    dom.sliderBenchD = byId('slider-bench-d');
    dom.sliderBenchL = byId('slider-bench-l');
    dom.sliderBenchN = byId('slider-bench-n');
    dom.sliderBenchPlate = byId('slider-bench-plate');
    dom.valBenchLambda = byId('val-bench-lambda');
    dom.valBenchD = byId('val-bench-d');
    dom.valBenchL = byId('val-bench-l');
    dom.valBenchN = byId('val-bench-n');
    dom.valBenchPlate = byId('val-bench-plate');
    dom.benchWlChips = Array.prototype.slice.call(document.querySelectorAll('[data-bench-wl]'));
    dom.benchNChips = Array.prototype.slice.call(document.querySelectorAll('[data-bench-n]'));
    dom.benchProbeChips = Array.prototype.slice.call(document.querySelectorAll('[data-bench-probe]'));
    dom.toggleBenchZoom = byId('toggle-bench-zoom');
    dom.toggleBenchBracket = byId('toggle-bench-bracket');
    dom.toggleBenchOrders = byId('toggle-bench-orders');

    dom.roBenchDx = byId('readout-bench-dx');
    dom.roBenchXp = byId('readout-bench-xp');
    dom.roBenchDr = byId('readout-bench-dr');
    dom.roBenchInt = byId('readout-bench-int');
    dom.roBenchLamEff = byId('readout-bench-lameff');
    dom.roBenchZone = byId('readout-bench-zone');

    /* Module 2: Spectrum & White Light */
    dom.specModeBtns = Array.prototype.slice.call(document.querySelectorAll('[data-spec-mode]'));
    dom.specDualControls = byId('spec-dual-controls');
    dom.sliderSpecD = byId('slider-spec-d');
    dom.sliderSpecL = byId('slider-spec-l');
    dom.sliderSpecLamA = byId('slider-spec-lamA');
    dom.sliderSpecLamB = byId('slider-spec-lamB');
    dom.valSpecD = byId('val-spec-d');
    dom.valSpecL = byId('val-spec-l');
    dom.valSpecLamA = byId('val-spec-lamA');
    dom.valSpecLamB = byId('val-spec-lamB');
    dom.toggleSpecOrders = byId('toggle-spec-orders');
    dom.toggleSpecCurves = byId('toggle-spec-curves');

    dom.roSpecDx1Label = byId('readout-spec-dx1-label');
    dom.roSpecDx1 = byId('readout-spec-dx1');
    dom.roSpecDx2Label = byId('readout-spec-dx2-label');
    dom.roSpecDx2 = byId('readout-spec-dx2');
    dom.roSpecCursor = byId('readout-spec-cursor');
    dom.roSpecDesc = byId('readout-spec-desc');

    /* Module 3: Wavelength Measurement Lab */
    dom.msModeBtns = Array.prototype.slice.call(document.querySelectorAll('[data-ms-mode]'));
    dom.msKnownControls = byId('ms-known-controls');
    dom.msBlindControls = byId('ms-blind-controls');
    dom.msWlChips = Array.prototype.slice.call(document.querySelectorAll('[data-ms-wl]'));
    dom.sliderMsD = byId('slider-ms-d');
    dom.sliderMsL = byId('slider-ms-l');
    dom.sliderMsReticle = byId('slider-ms-reticle');
    dom.sliderMsN = byId('slider-ms-N');
    dom.valMsD = byId('val-ms-d');
    dom.valMsL = byId('val-ms-l');
    dom.valMsReticle = byId('val-ms-reticle');
    dom.valMsN = byId('val-ms-N');
    dom.msNudgeBtns = Array.prototype.slice.call(document.querySelectorAll('[data-ms-nudge]'));
    dom.btnMsRecA1 = byId('btn-ms-rec-a1');
    dom.btnMsRecA2 = byId('btn-ms-rec-a2');
    dom.btnMsClear = byId('btn-ms-clear');
    dom.btnMsNewBlind = byId('btn-ms-new-blind');
    dom.btnMsReveal = byId('btn-ms-reveal');
    dom.toggleMsTilt = byId('toggle-ms-tilt');

    dom.roMsReticle = byId('readout-ms-reticle');
    dom.roMsDx = byId('readout-ms-dx');
    dom.roMsLam = byId('readout-ms-lam');
    dom.roMsErr = byId('readout-ms-err');

    /* Module 4: Diffraction Envelope */
    dom.envModeBtns = Array.prototype.slice.call(document.querySelectorAll('[data-env-mode]'));
    dom.sliderEnvD = byId('slider-env-d');
    dom.sliderEnvA = byId('slider-env-a');
    dom.sliderEnvLam = byId('slider-env-lam');
    dom.sliderEnvL = byId('slider-env-l');
    dom.valEnvD = byId('val-env-d');
    dom.valEnvA = byId('val-env-a');
    dom.valEnvLam = byId('val-env-lam');
    dom.valEnvL = byId('val-env-l');
    dom.toggleEnvCurve = byId('toggle-env-curve');
    dom.toggleEnvMissing = byId('toggle-env-missing');

    dom.roEnvDx = byId('readout-env-dx');
    dom.roEnvW0 = byId('readout-env-w0');
    dom.roEnvRatio = byId('readout-env-ratio');
    dom.roEnvStatus = byId('readout-env-status');
  }

  function updateRangeFill(el) {
    if (!el) return;
    var min = parseFloat(el.min);
    var max = parseFloat(el.max);
    var val = parseFloat(el.value);
    if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min || !Number.isFinite(val)) return;
    var pct = Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100));
    el.style.setProperty('--range-pct', pct.toFixed(2) + '%');
  }

  function updateAllRangeFills() {
    for (var i = 0; i < dom.allRangeInputs.length; i += 1) {
      updateRangeFill(dom.allRangeInputs[i]);
    }
  }

  function setDrawerOpen(open) {
    drawerOpen = Boolean(open && state.projectionMode);
    document.body.classList.toggle('drawer-open', drawerOpen);
    if (dom.btnDrawerToggle) {
      dom.btnDrawerToggle.setAttribute('aria-expanded', drawerOpen ? 'true' : 'false');
    }
    if (dom.drawerBackdrop) {
      dom.drawerBackdrop.hidden = !drawerOpen;
    }
  }

  function setProjectionMode(enabled) {
    state.projectionMode = Boolean(enabled);
    document.body.classList.toggle('projection-mode', state.projectionMode);
    if (dom.btnProjection) {
      dom.btnProjection.setAttribute('aria-pressed', state.projectionMode ? 'true' : 'false');
    }
    if (!state.projectionMode) setDrawerOpen(false);
    scheduleResizeRender();
  }

  function renderPresetBar() {
    if (!dom.presetBar) return;
    var presets = Data.getPresetsForModule(state.activeTab);
    var html = '';
    for (var i = 0; i < presets.length; i += 1) {
      var pr = presets[i];
      var active = state.activePresetId === pr.id ? ' is-active' : '';
      html +=
        '<button type="button" class="preset-btn' +
        active +
        '" data-preset-id="' +
        pr.id +
        '" title="' +
        CoreMath.escapeHtml(pr.description) +
        '">' +
        pr.labelHtml +
        '</button>';
    }
    dom.presetBar.innerHTML = html;
  }

  function renderQuizGrid() {
    if (!dom.quizGrid) return;
    var html = '';
    for (var i = 0; i < Data.QUIZZES.length; i += 1) {
      var q = Data.QUIZZES[i];
      var picked = quizAnswers[q.id];
      var answered = typeof picked === 'number';
      var isCorrect = answered && picked === q.correctIndex;

      html += '<article class="quiz-card" data-quiz-id="' + q.id + '">';
      html += '<p class="quiz-stem">' + q.stemHtml + '</p>';
      html += '<div class="quiz-options">';
      for (var oi = 0; oi < q.options.length; oi += 1) {
        var cls = 'quiz-option';
        if (answered) {
          if (oi === q.correctIndex) cls += ' is-correct';
          else if (oi === picked) cls += ' is-wrong';
        }
        html +=
          '<button type="button" class="' +
          cls +
          '" data-quiz-id="' +
          q.id +
          '" data-opt-index="' +
          oi +
          '">' +
          String.fromCharCode(65 + oi) +
          '. ' +
          CoreMath.escapeHtml(q.options[oi]) +
          '</button>';
      }
      html += '</div>';
      if (answered) {
        html +=
          '<div class="quiz-feedback ' +
          (isCorrect ? 'is-correct' : 'is-wrong') +
          '">' +
          (isCorrect ? '回答正确！' : '再想一想：') +
          q.explanationHtml +
          '</div>';
      }
      if (q.verifyPresetId) {
        html +=
          '<div class="quiz-actions"><button type="button" class="quiz-verify-btn" data-verify-preset="' +
          q.verifyPresetId +
          '">去上方实验实时验证 →</button></div>';
      }
      html += '</article>';
    }
    dom.quizGrid.innerHTML = html;
  }

  function syncControlsFromState() {
    dom.tabs.forEach(function (tab) {
      var on = tab.getAttribute('data-tab') === state.activeTab;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    Object.keys(dom.panels).forEach(function (k) {
      if (dom.panels[k]) dom.panels[k].hidden = k !== state.activeTab;
    });
    dom.telemetryGroups.forEach(function (g) {
      g.hidden = g.getAttribute('data-module') !== state.activeTab;
    });
    dom.controlsGroups.forEach(function (g) {
      g.hidden = g.getAttribute('data-module') !== state.activeTab;
    });
    dom.keypointsGroups.forEach(function (g) {
      g.hidden = g.getAttribute('data-module') !== state.activeTab;
    });

    var meta = Data.MODULE_META[state.activeTab];
    if (meta) {
      if (dom.moduleTitle) dom.moduleTitle.textContent = meta.title;
      if (dom.moduleSubtitle) dom.moduleSubtitle.textContent = meta.subtitle;
    }

    if (dom.btnAnimToggle) {
      dom.btnAnimToggle.textContent = state.playing ? '暂停光波' : '播放光波';
      dom.btnAnimToggle.setAttribute('aria-pressed', state.playing ? 'true' : 'false');
      dom.btnAnimToggle.hidden = state.activeTab !== 'bench';
    }

    // Module 1 controls
    var p1 = Physics.sanitizeBenchParams(state.bench);
    if (dom.sliderBenchLambda) {
      dom.sliderBenchLambda.value = Math.round(p1.lambdaNm);
      dom.valBenchLambda.innerHTML =
        '<span class="spec-swatch" style="background:' + p1.colorRgb.css + '"></span>' +
        Math.round(p1.lambdaNm) + ' nm（' + p1.colorName + '）';
    }
    if (dom.sliderBenchD) {
      dom.sliderBenchD.value = p1.dMm.toFixed(2);
      dom.valBenchD.textContent = p1.dMm.toFixed(2) + ' mm';
    }
    if (dom.sliderBenchL) {
      dom.sliderBenchL.value = p1.lM.toFixed(2);
      dom.valBenchL.textContent = p1.lM.toFixed(2) + ' m';
    }
    if (dom.sliderBenchN) {
      dom.sliderBenchN.value = p1.nMedium.toFixed(2);
      dom.valBenchN.textContent = p1.nMedium.toFixed(2);
    }
    if (dom.sliderBenchPlate) {
      dom.sliderBenchPlate.value = p1.plateShiftLam.toFixed(1);
      dom.valBenchPlate.innerHTML = p1.plateShiftLam.toFixed(1) + ' <span class="var">λ</span>';
    }
    if (dom.toggleBenchZoom) dom.toggleBenchZoom.checked = p1.showZoomInset;
    if (dom.toggleBenchBracket) dom.toggleBenchBracket.checked = p1.showSpacingBracket;
    if (dom.toggleBenchOrders) dom.toggleBenchOrders.checked = p1.showOrderLabels;

    // Module 2 controls
    var p2 = Physics.sanitizeSpectrumParams(state.spectrum);
    dom.specModeBtns.forEach(function (b) {
      var on = b.getAttribute('data-spec-mode') === p2.mode;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (dom.specDualControls) dom.specDualControls.hidden = p2.mode !== 'dualMono';
    if (dom.sliderSpecD) {
      dom.sliderSpecD.value = p2.dMm.toFixed(2);
      dom.valSpecD.textContent = p2.dMm.toFixed(2) + ' mm';
    }
    if (dom.sliderSpecL) {
      dom.sliderSpecL.value = p2.lM.toFixed(2);
      dom.valSpecL.textContent = p2.lM.toFixed(2) + ' m';
    }
    if (dom.sliderSpecLamA) {
      dom.sliderSpecLamA.value = Math.round(p2.lambdaANm);
      dom.valSpecLamA.innerHTML =
        '<span class="spec-swatch" style="background:' + Physics.wavelengthToRgb(p2.lambdaANm).css + '"></span>' +
        Math.round(p2.lambdaANm) + ' nm';
    }
    if (dom.sliderSpecLamB) {
      dom.sliderSpecLamB.value = Math.round(p2.lambdaBNm);
      dom.valSpecLamB.innerHTML =
        '<span class="spec-swatch" style="background:' + Physics.wavelengthToRgb(p2.lambdaBNm).css + '"></span>' +
        Math.round(p2.lambdaBNm) + ' nm';
    }
    if (dom.toggleSpecOrders) dom.toggleSpecOrders.checked = p2.showOrders;
    if (dom.toggleSpecCurves) dom.toggleSpecCurves.checked = p2.showRgbCurves;

    // Module 3 controls
    var p3 = Physics.sanitizeMeasureParams(state.measure);
    dom.msModeBtns.forEach(function (b) {
      var on = (b.getAttribute('data-ms-mode') === 'blind') === p3.blindMode;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (dom.msKnownControls) dom.msKnownControls.hidden = p3.blindMode;
    if (dom.msBlindControls) dom.msBlindControls.hidden = !p3.blindMode;
    if (dom.sliderMsD) {
      dom.sliderMsD.value = p3.dMm.toFixed(2);
      dom.valMsD.textContent = p3.dMm.toFixed(2) + ' mm';
    }
    if (dom.sliderMsL) {
      dom.sliderMsL.value = p3.lM.toFixed(2);
      dom.valMsL.textContent = p3.lM.toFixed(2) + ' m';
    }
    if (dom.sliderMsReticle) {
      dom.sliderMsReticle.value = p3.reticleMm.toFixed(3);
      dom.valMsReticle.textContent = p3.reticleMm.toFixed(3) + ' mm';
    }
    if (dom.sliderMsN) {
      dom.sliderMsN.value = String(p3.fringeSpanN);
      dom.valMsN.textContent = p3.fringeSpanN + ' 个间距（跨 ' + (p3.fringeSpanN + 1) + ' 条亮纹）';
    }
    if (dom.toggleMsTilt) dom.toggleMsTilt.checked = p3.tiltedReticle;

    // Module 4 controls
    var p4 = Physics.sanitizeEnvelopeParams(state.envelope);
    dom.envModeBtns.forEach(function (b) {
      var on = b.getAttribute('data-env-mode') === p4.mode;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (dom.sliderEnvD) {
      dom.sliderEnvD.value = p4.dMm.toFixed(2);
      dom.valEnvD.textContent = p4.dMm.toFixed(2) + ' mm';
    }
    if (dom.sliderEnvA) {
      var maxA = Math.min(0.24, Math.floor((p4.dMm / 1.5) * 100) / 100);
      dom.sliderEnvA.max = maxA.toFixed(2);
      dom.sliderEnvA.value = p4.aMm.toFixed(2);
      dom.valEnvA.textContent = p4.aMm.toFixed(2) + ' mm';
    }
    if (dom.sliderEnvLam) {
      dom.sliderEnvLam.value = Math.round(p4.lambdaNm);
      dom.valEnvLam.innerHTML =
        '<span class="spec-swatch" style="background:' + p4.colorRgb.css + '"></span>' +
        Math.round(p4.lambdaNm) + ' nm';
    }
    if (dom.sliderEnvL) {
      dom.sliderEnvL.value = p4.lM.toFixed(2);
      dom.valEnvL.textContent = p4.lM.toFixed(2) + ' m';
    }
    if (dom.toggleEnvCurve) dom.toggleEnvCurve.checked = p4.showEnvelope;
    if (dom.toggleEnvMissing) dom.toggleEnvMissing.checked = p4.showMissingOrders;

    renderPresetBar();
    updateAllRangeFills();
  }

  function updateTelemetryAndFormula() {
    if (state.activeTab === 'bench') {
      var ev1 = Physics.evaluateBenchProbe(state.bench);
      var p1 = ev1.params;
      if (dom.liveFormula) dom.liveFormula.innerHTML = DsMath.formatBenchEquation(ev1);
      if (dom.roBenchDx) dom.roBenchDx.innerHTML = '<span class="num">' + p1.deltaXMm.toFixed(2) + '</span> <span class="unit">mm</span>';
      if (dom.roBenchXp) dom.roBenchXp.innerHTML = CoreMath.formatSigned(ev1.xMm, 2, 'mm');
      if (dom.roBenchDr) dom.roBenchDr.innerHTML = '<span class="num">' + ev1.orderM.toFixed(2) + '</span> <span class="var">λ</span><sub>0</sub>';
      if (dom.roBenchInt) dom.roBenchInt.innerHTML = '<span class="num">' + (ev1.relIntensity * 100).toFixed(0) + '</span><span class="unit">%</span>';
      if (dom.roBenchLamEff) dom.roBenchLamEff.innerHTML = '<span class="num">' + Math.round(p1.lambdaEffNm) + '</span> <span class="unit">nm</span>';
      if (dom.roBenchZone) dom.roBenchZone.textContent = ev1.fringeLabel;
    } else if (state.activeTab === 'spectrum') {
      var p2 = Physics.sanitizeSpectrumParams(state.spectrum);
      if (dom.liveFormula) dom.liveFormula.innerHTML = DsMath.formatSpectrumEquation(p2);
      if (p2.mode === 'white') {
        if (dom.roSpecDx1Label) dom.roSpecDx1Label.innerHTML = '<span class="sem-dot dot-cobalt"></span>紫光间距 <span class="op-greek">Δ</span><span class="var">x</span><sub class="sub-zh">紫</sub>';
        if (dom.roSpecDx1) dom.roSpecDx1.innerHTML = '<span class="num">' + p2.deltaXVioletMm.toFixed(2) + '</span> <span class="unit">mm</span>';
        if (dom.roSpecDx2Label) dom.roSpecDx2Label.innerHTML = '<span class="sem-dot dot-crimson"></span>红光间距 <span class="op-greek">Δ</span><span class="var">x</span><sub class="sub-zh">红</sub>';
        if (dom.roSpecDx2) dom.roSpecDx2.innerHTML = '<span class="num">' + p2.deltaXRedMm.toFixed(2) + '</span> <span class="unit">mm</span>';
        if (dom.roSpecCursor) dom.roSpecCursor.innerHTML = CoreMath.formatSigned(p2.cursorXMm, 2, 'mm');
        if (dom.roSpecDesc) dom.roSpecDesc.textContent = Math.abs(p2.cursorXMm) < 0.25 ? '中央白亮纹（各色全加强）' : '彩色条纹区（内紫、外红）';
      } else {
        if (dom.roSpecDx1Label) dom.roSpecDx1Label.innerHTML = '<span class="sem-dot dot-crimson"></span>光束 A 间距 <span class="op-greek">Δ</span><span class="var">x</span><sub>A</sub>';
        if (dom.roSpecDx1) dom.roSpecDx1.innerHTML = '<span class="num">' + p2.deltaXAMm.toFixed(2) + '</span> <span class="unit">mm</span>';
        if (dom.roSpecDx2Label) dom.roSpecDx2Label.innerHTML = '<span class="sem-dot dot-cobalt"></span>光束 B 间距 <span class="op-greek">Δ</span><span class="var">x</span><sub>B</sub>';
        if (dom.roSpecDx2) dom.roSpecDx2.innerHTML = '<span class="num">' + p2.deltaXBMm.toFixed(2) + '</span> <span class="unit">mm</span>';
        if (dom.roSpecCursor) dom.roSpecCursor.innerHTML = CoreMath.formatSigned(p2.cursorXMm, 2, 'mm');
        var ratio = p2.deltaXAMm / Math.max(1e-6, p2.deltaXBMm);
        if (dom.roSpecDesc) dom.roSpecDesc.innerHTML = '间距比 <span class="num">' + ratio.toFixed(2) + '</span>（与波长比相等）';
      }
    } else if (state.activeTab === 'measure') {
      var p3 = Physics.sanitizeMeasureParams(state.measure);
      if (dom.liveFormula) dom.liveFormula.innerHTML = DsMath.formatMeasureEquation(p3);
      if (dom.roMsReticle) dom.roMsReticle.innerHTML = '<span class="num">' + p3.reticleMm.toFixed(3) + '</span> <span class="unit">mm</span>';
      if (dom.roMsDx) {
        dom.roMsDx.innerHTML = p3.measuredDeltaXMm !== null
          ? '<span class="num">' + p3.measuredDeltaXMm.toFixed(3) + '</span> <span class="unit">mm</span>'
          : '待记录 a₁ / a₂';
      }
      if (dom.roMsLam) {
        dom.roMsLam.innerHTML = p3.measuredLambdaNm !== null
          ? '<span class="num">' + p3.measuredLambdaNm.toFixed(1) + '</span> <span class="unit">nm</span>'
          : '—';
      }
      if (dom.roMsErr) {
        if (p3.blindMode && !p3.revealed) {
          dom.roMsErr.textContent = '盲测中（待揭晓）';
        } else if (p3.relErrorPct !== null) {
          dom.roMsErr.innerHTML =
            '<span class="num">' + (p3.relErrorPct >= 0 ? '+' : '') + p3.relErrorPct.toFixed(2) + '</span><span class="unit">%</span>（真值 ' + Math.round(p3.trueLambdaNm) + ' nm）';
        } else {
          dom.roMsErr.textContent = '真值 ' + Math.round(p3.trueLambdaNm) + ' nm';
        }
      }
    } else if (state.activeTab === 'envelope') {
      var p4 = Physics.sanitizeEnvelopeParams(state.envelope);
      if (dom.liveFormula) dom.liveFormula.innerHTML = DsMath.formatEnvelopeEquation(p4);
      if (dom.roEnvDx) dom.roEnvDx.innerHTML = '<span class="num">' + p4.deltaXMm.toFixed(2) + '</span> <span class="unit">mm</span>';
      if (dom.roEnvW0) dom.roEnvW0.innerHTML = '<span class="num">' + p4.centralDiffWidthMm.toFixed(2) + '</span> <span class="unit">mm</span>';
      if (dom.roEnvRatio) dom.roEnvRatio.innerHTML = '<span class="num">' + p4.ratioDA.toFixed(2) + '</span>';
      if (dom.roEnvStatus) {
        if (p4.mode === 'single') {
          dom.roEnvStatus.textContent = '已遮住一缝（中央光强降为 1/4）';
        } else if (p4.isExactMissing) {
          dom.roEnvStatus.textContent = '整数倍缺级：k = ±' + p4.missingRatioInt + ', ±' + (p4.missingRatioInt * 2);
        } else {
          dom.roEnvStatus.textContent = '中央衍射包络内含 ' + p4.centralFringeCount + ' 条亮纹';
        }
      }
    }
  }

  function renderActiveView() {
    var tab = state.activeTab;
    var view = Views[tab];
    var canvas = dom.canvases[tab];
    if (view && canvas) {
      view.render(canvas, state, { projectionMode: state.projectionMode });
    }
    updateTelemetryAndFormula();
  }

  function scheduleResizeRender() {
    if (resizeRafId !== null) return;
    resizeRafId = root.requestAnimationFrame(function () {
      resizeRafId = null;
      renderActiveView();
    });
  }

  function switchTab(tabId) {
    if (!VALID_TABS[tabId]) return;
    state.activeTab = tabId;
    if (state.activePresetId && (Data.getPresetById(state.activePresetId) || {}).module !== tabId) {
      state.activePresetId = null;
    }
    syncControlsFromState();
    renderActiveView();
  }

  function applyPreset(presetId) {
    var pr = Data.getPresetById(presetId);
    if (!pr) return;
    state.activeTab = pr.module;
    state.activePresetId = pr.id;
    state[pr.module] = cloneJson(pr.state);
    syncControlsFromState();
    renderActiveView();
    if (typeof root.scrollTo === 'function' && (root.scrollY || document.documentElement.scrollTop || 0) > 120) {
      root.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function resetCurrentModule() {
    state.activePresetId = null;
    state[state.activeTab] = cloneJson(Physics.DEFAULTS[state.activeTab]);
    syncControlsFromState();
    renderActiveView();
  }

  function bindPointerForCanvas(tabId) {
    var canvas = dom.canvases[tabId];
    var view = Views[tabId];
    if (!canvas || !view || typeof view.handlePointer !== 'function') return;

    function getPt(e) {
      var rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function dispatch(type, e) {
      if (state.activeTab !== tabId) return;
      var res = view.handlePointer(type, getPt(e), state);
      if (!res) return;
      if (res.cursor) canvas.style.cursor = res.cursor;
      if (res.patch && typeof res.patch === 'object') {
        state.activePresetId = null;
        var target = state[tabId];
        Object.keys(res.patch).forEach(function (k) {
          target[k] = res.patch[k];
        });
        syncControlsFromState();
        renderActiveView();
      }
    }

    canvas.addEventListener('pointerdown', function (e) {
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      }
      dispatch('down', e);
    });
    canvas.addEventListener('pointermove', function (e) { dispatch('move', e); });
    canvas.addEventListener('pointerup', function (e) { dispatch('up', e); });
    canvas.addEventListener('pointercancel', function (e) { dispatch('cancel', e); });
    canvas.addEventListener('pointerleave', function (e) { dispatch('leave', e); });
  }

  function bindEvents() {
    dom.tabs.forEach(function (tab) {
      tab.addEventListener('click', function () { switchTab(tab.getAttribute('data-tab')); });
    });

    if (dom.btnProjection) {
      dom.btnProjection.addEventListener('click', function () { setProjectionMode(!state.projectionMode); });
    }
    if (dom.btnDrawerToggle) {
      dom.btnDrawerToggle.addEventListener('click', function () { setDrawerOpen(!drawerOpen); });
    }
    if (dom.btnDrawerClose) {
      dom.btnDrawerClose.addEventListener('click', function () { setDrawerOpen(false); });
    }
    if (dom.drawerBackdrop) {
      dom.drawerBackdrop.addEventListener('click', function () { setDrawerOpen(false); });
    }
    if (dom.btnShortcuts && dom.shortcutsPopover) {
      dom.btnShortcuts.addEventListener('click', function (e) {
        e.stopPropagation();
        var open = dom.shortcutsPopover.hidden;
        dom.shortcutsPopover.hidden = !open;
        dom.btnShortcuts.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      document.addEventListener('click', function (e) {
        if (!dom.shortcutsPopover.hidden && !dom.shortcutsPopover.contains(e.target) && e.target !== dom.btnShortcuts) {
          dom.shortcutsPopover.hidden = true;
          dom.btnShortcuts.setAttribute('aria-expanded', 'false');
        }
      });
    }

    if (dom.btnReset) dom.btnReset.addEventListener('click', resetCurrentModule);
    if (dom.btnAnimToggle) {
      dom.btnAnimToggle.addEventListener('click', function () {
        state.playing = !state.playing;
        syncControlsFromState();
      });
    }

    if (dom.presetBar) {
      dom.presetBar.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-preset-id]');
        if (btn) applyPreset(btn.getAttribute('data-preset-id'));
      });
    }

    if (dom.quizGrid) {
      dom.quizGrid.addEventListener('click', function (e) {
        var opt = e.target.closest('.quiz-option');
        if (opt) {
          var qid = opt.getAttribute('data-quiz-id');
          var idx = parseInt(opt.getAttribute('data-opt-index'), 10);
          if (qid && Number.isFinite(idx)) {
            quizAnswers[qid] = idx;
            renderQuizGrid();
          }
          return;
        }
        var vBtn = e.target.closest('[data-verify-preset]');
        if (vBtn) applyPreset(vBtn.getAttribute('data-verify-preset'));
      });
    }

    /* ---- Module 1 Bindings ---- */
    if (dom.sliderBenchLambda) {
      dom.sliderBenchLambda.addEventListener('input', function () {
        state.activePresetId = null;
        state.bench.lambdaNm = parseFloat(dom.sliderBenchLambda.value);
        syncControlsFromState();
        renderActiveView();
      });
    }
    dom.benchWlChips.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.activePresetId = null;
        state.bench.lambdaNm = parseFloat(btn.getAttribute('data-bench-wl'));
        syncControlsFromState();
        renderActiveView();
      });
    });
    if (dom.sliderBenchD) {
      dom.sliderBenchD.addEventListener('input', function () {
        state.activePresetId = null;
        state.bench.dMm = parseFloat(dom.sliderBenchD.value);
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.sliderBenchL) {
      dom.sliderBenchL.addEventListener('input', function () {
        state.activePresetId = null;
        state.bench.lM = parseFloat(dom.sliderBenchL.value);
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.sliderBenchN) {
      dom.sliderBenchN.addEventListener('input', function () {
        state.activePresetId = null;
        state.bench.nMedium = parseFloat(dom.sliderBenchN.value);
        syncControlsFromState();
        renderActiveView();
      });
    }
    dom.benchNChips.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.activePresetId = null;
        state.bench.nMedium = parseFloat(btn.getAttribute('data-bench-n'));
        syncControlsFromState();
        renderActiveView();
      });
    });
    if (dom.sliderBenchPlate) {
      dom.sliderBenchPlate.addEventListener('input', function () {
        state.activePresetId = null;
        state.bench.plateShiftLam = parseFloat(dom.sliderBenchPlate.value);
        syncControlsFromState();
        renderActiveView();
      });
    }
    dom.benchProbeChips.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mult = parseFloat(btn.getAttribute('data-bench-probe'));
        var p = Physics.sanitizeBenchParams(state.bench);
        state.activePresetId = null;
        state.bench.probeXMm = Physics.clamp(p.centerShiftMm + mult * p.deltaXMm, -Physics.SCREEN_HALF_MM, Physics.SCREEN_HALF_MM);
        syncControlsFromState();
        renderActiveView();
      });
    });
    if (dom.toggleBenchZoom) {
      dom.toggleBenchZoom.addEventListener('change', function () {
        state.bench.showZoomInset = dom.toggleBenchZoom.checked;
        renderActiveView();
      });
    }
    if (dom.toggleBenchBracket) {
      dom.toggleBenchBracket.addEventListener('change', function () {
        state.bench.showSpacingBracket = dom.toggleBenchBracket.checked;
        renderActiveView();
      });
    }
    if (dom.toggleBenchOrders) {
      dom.toggleBenchOrders.addEventListener('change', function () {
        state.bench.showOrderLabels = dom.toggleBenchOrders.checked;
        renderActiveView();
      });
    }

    /* ---- Module 2 Bindings ---- */
    dom.specModeBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.activePresetId = null;
        state.spectrum.mode = btn.getAttribute('data-spec-mode');
        syncControlsFromState();
        renderActiveView();
      });
    });
    if (dom.sliderSpecD) {
      dom.sliderSpecD.addEventListener('input', function () {
        state.activePresetId = null;
        state.spectrum.dMm = parseFloat(dom.sliderSpecD.value);
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.sliderSpecL) {
      dom.sliderSpecL.addEventListener('input', function () {
        state.activePresetId = null;
        state.spectrum.lM = parseFloat(dom.sliderSpecL.value);
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.sliderSpecLamA) {
      dom.sliderSpecLamA.addEventListener('input', function () {
        state.activePresetId = null;
        state.spectrum.lambdaANm = parseFloat(dom.sliderSpecLamA.value);
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.sliderSpecLamB) {
      dom.sliderSpecLamB.addEventListener('input', function () {
        state.activePresetId = null;
        state.spectrum.lambdaBNm = parseFloat(dom.sliderSpecLamB.value);
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.toggleSpecOrders) {
      dom.toggleSpecOrders.addEventListener('change', function () {
        state.spectrum.showOrders = dom.toggleSpecOrders.checked;
        renderActiveView();
      });
    }
    if (dom.toggleSpecCurves) {
      dom.toggleSpecCurves.addEventListener('change', function () {
        state.spectrum.showRgbCurves = dom.toggleSpecCurves.checked;
        renderActiveView();
      });
    }

    /* ---- Module 3 Bindings ---- */
    dom.msModeBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var isBlind = btn.getAttribute('data-ms-mode') === 'blind';
        state.activePresetId = null;
        state.measure.blindMode = isBlind;
        state.measure.a1Mm = null;
        state.measure.a2Mm = null;
        state.measure.revealed = !isBlind;
        if (isBlind) {
          state.measure.trueLambdaNm = Physics.pickRandomBlindLambda(state.measure.trueLambdaNm);
        }
        syncControlsFromState();
        renderActiveView();
      });
    });
    dom.msWlChips.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.activePresetId = null;
        state.measure.blindMode = false;
        state.measure.trueLambdaNm = parseFloat(btn.getAttribute('data-ms-wl'));
        state.measure.a1Mm = null;
        state.measure.a2Mm = null;
        syncControlsFromState();
        renderActiveView();
      });
    });
    if (dom.sliderMsD) {
      dom.sliderMsD.addEventListener('input', function () {
        state.activePresetId = null;
        state.measure.dMm = parseFloat(dom.sliderMsD.value);
        state.measure.a1Mm = null;
        state.measure.a2Mm = null;
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.sliderMsL) {
      dom.sliderMsL.addEventListener('input', function () {
        state.activePresetId = null;
        state.measure.lM = parseFloat(dom.sliderMsL.value);
        state.measure.a1Mm = null;
        state.measure.a2Mm = null;
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.sliderMsReticle) {
      dom.sliderMsReticle.addEventListener('input', function () {
        state.measure.reticleMm = parseFloat(dom.sliderMsReticle.value);
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.sliderMsN) {
      dom.sliderMsN.addEventListener('input', function () {
        state.measure.fringeSpanN = parseInt(dom.sliderMsN.value, 10);
        syncControlsFromState();
        renderActiveView();
      });
    }
    dom.msNudgeBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var delta = parseFloat(btn.getAttribute('data-ms-nudge'));
        if (Number.isFinite(delta)) {
          state.measure.reticleMm = Math.round(Physics.clamp(state.measure.reticleMm + delta, 0, 15) * 1000) / 1000;
          syncControlsFromState();
          renderActiveView();
        }
      });
    });
    if (dom.btnMsRecA1) {
      dom.btnMsRecA1.addEventListener('click', function () {
        state.measure.a1Mm = state.measure.reticleMm;
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.btnMsRecA2) {
      dom.btnMsRecA2.addEventListener('click', function () {
        state.measure.a2Mm = state.measure.reticleMm;
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.btnMsClear) {
      dom.btnMsClear.addEventListener('click', function () {
        state.measure.a1Mm = null;
        state.measure.a2Mm = null;
        if (state.measure.blindMode) state.measure.revealed = false;
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.btnMsNewBlind) {
      dom.btnMsNewBlind.addEventListener('click', function () {
        state.measure.blindMode = true;
        state.measure.trueLambdaNm = Physics.pickRandomBlindLambda(state.measure.trueLambdaNm);
        state.measure.a1Mm = null;
        state.measure.a2Mm = null;
        state.measure.revealed = false;
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.btnMsReveal) {
      dom.btnMsReveal.addEventListener('click', function () {
        state.measure.revealed = true;
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.toggleMsTilt) {
      dom.toggleMsTilt.addEventListener('change', function () {
        state.measure.tiltedReticle = dom.toggleMsTilt.checked;
        renderActiveView();
      });
    }

    /* ---- Module 4 Bindings ---- */
    dom.envModeBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.activePresetId = null;
        state.envelope.mode = btn.getAttribute('data-env-mode');
        syncControlsFromState();
        renderActiveView();
      });
    });
    if (dom.sliderEnvD) {
      dom.sliderEnvD.addEventListener('input', function () {
        state.activePresetId = null;
        state.envelope.dMm = parseFloat(dom.sliderEnvD.value);
        var maxA = Math.min(0.24, Math.floor((state.envelope.dMm / 1.5) * 100) / 100);
        if (state.envelope.aMm > maxA) state.envelope.aMm = maxA;
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.sliderEnvA) {
      dom.sliderEnvA.addEventListener('input', function () {
        state.activePresetId = null;
        state.envelope.aMm = parseFloat(dom.sliderEnvA.value);
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.sliderEnvLam) {
      dom.sliderEnvLam.addEventListener('input', function () {
        state.activePresetId = null;
        state.envelope.lambdaNm = parseFloat(dom.sliderEnvLam.value);
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.sliderEnvL) {
      dom.sliderEnvL.addEventListener('input', function () {
        state.activePresetId = null;
        state.envelope.lM = parseFloat(dom.sliderEnvL.value);
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.toggleEnvCurve) {
      dom.toggleEnvCurve.addEventListener('change', function () {
        state.envelope.showEnvelope = dom.toggleEnvCurve.checked;
        renderActiveView();
      });
    }
    if (dom.toggleEnvMissing) {
      dom.toggleEnvMissing.addEventListener('change', function () {
        state.envelope.showMissingOrders = dom.toggleEnvMissing.checked;
        renderActiveView();
      });
    }

    // Canvas pointer listeners
    Data.TAB_ORDER.forEach(bindPointerForCanvas);

    // Keyboard shortcuts
    document.addEventListener('keydown', function (e) {
      var tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.code === 'Space' && state.activeTab === 'bench') {
        e.preventDefault();
        state.playing = !state.playing;
        syncControlsFromState();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        resetCurrentModule();
      } else if (e.key >= '1' && e.key <= '4') {
        var idx = parseInt(e.key, 10) - 1;
        if (Data.TAB_ORDER[idx]) {
          e.preventDefault();
          switchTab(Data.TAB_ORDER[idx]);
        }
      } else if (state.activeTab === 'measure' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        var step = e.shiftKey ? 0.05 : 0.01;
        var dir = e.key === 'ArrowRight' ? 1 : -1;
        state.measure.reticleMm = Math.round(Physics.clamp(state.measure.reticleMm + dir * step, 0, 15) * 1000) / 1000;
        syncControlsFromState();
        renderActiveView();
      } else if (e.key === 'Escape') {
        if (dom.shortcutsPopover && !dom.shortcutsPopover.hidden) {
          dom.shortcutsPopover.hidden = true;
          dom.btnShortcuts.setAttribute('aria-expanded', 'false');
        }
        if (drawerOpen) setDrawerOpen(false);
      }
    });

    // ResizeObserver
    var vp = document.querySelector('.stage-viewport');
    if (typeof ResizeObserver === 'function' && vp) {
      var ro = new ResizeObserver(scheduleResizeRender);
      ro.observe(vp);
    }
    root.addEventListener('resize', scheduleResizeRender);
  }

  function tick(ts) {
    if (lastFrameTs === null) lastFrameTs = ts;
    var dt = Math.min(0.05, Math.max(0, (ts - lastFrameTs) / 1000));
    lastFrameTs = ts;
    if (state.playing && state.activeTab === 'bench') {
      state.t += dt;
      var view = Views.bench;
      var canvas = dom.canvases.bench;
      if (view && canvas) {
        view.render(canvas, state, { projectionMode: state.projectionMode });
      }
    }
    rafId = root.requestAnimationFrame(tick);
  }

  function init() {
    cacheDom();
    bindEvents();
    renderQuizGrid();
    syncControlsFromState();
    renderActiveView();
    rafId = root.requestAnimationFrame(tick);
  }

  root.__EDU_DS_SIM__ = {
    getState: function () { return cloneJson(state); },
    switchTab: switchTab,
    applyPreset: applyPreset,
    setProjectionMode: setProjectionMode
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
