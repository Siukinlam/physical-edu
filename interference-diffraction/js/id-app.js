/**
 * Main application controller for Mechanical Wave Interference & Diffraction Interactive Lab.
 * Manages reactive state store, rAF simulation clock, DOM controls, pointer interaction,
 * classroom presets, misconception micro-checks, ResizeObserver, projection mode drawer,
 * and window.__EDU_ID_SIM__ bridge.
 * Classic <script defer> attaching to window.EduIdLab.App and window.__EDU_ID_SIM__.
 */
(function (root) {
  'use strict';

  var IdLab = root.EduIdLab || {};
  var WaveLab = root.EduWaveLab || {};
  var Physics = IdLab.Physics;
  var IdMath = IdLab.MathFormat;
  var CoreMath = WaveLab.MathFormat;
  var Views = IdLab.Views || {};
  var Data = IdLab.Data;

  if (!Physics || !IdMath || !CoreMath || !Data) {
    return;
  }

  var VALID_TABS = {
    interference: true,
    coherence: true,
    singleSlit: true,
    synthesis: true
  };

  var ALLOWED_SPEEDS = [0.25, 0.5, 1, 1.5];

  function cloneJson(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createDefaultState() {
    return {
      activeTab: 'interference',
      playing: true,
      projectionMode: false,
      t: 0,
      speed: 1,
      activePresetId: 'int-standard',
      interference: cloneJson(Physics.DEFAULTS.interference),
      coherence: cloneJson(Physics.DEFAULTS.coherence),
      singleSlit: cloneJson(Physics.DEFAULTS.singleSlit),
      synthesis: cloneJson(Physics.DEFAULTS.synthesis)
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
      interference: byId('panel-interference'),
      coherence: byId('panel-coherence'),
      singleSlit: byId('panel-singleSlit'),
      synthesis: byId('panel-synthesis')
    };
    dom.canvases = {
      interference: byId('canvas-interference'),
      coherence: byId('canvas-coherence'),
      singleSlit: byId('canvas-single-slit'),
      synthesis: byId('canvas-synthesis')
    };

    dom.btnProjection = byId('btn-projection-mode');
    dom.btnDrawerToggle = byId('btn-drawer-toggle');
    dom.btnDrawerClose = byId('btn-drawer-close');
    dom.drawerBackdrop = byId('drawer-backdrop');
    dom.btnShortcuts = byId('btn-shortcuts-help');
    dom.shortcutsPopover = byId('shortcuts-popover');
    dom.deepeningDrawer = byId('deepening-drawer');
    dom.allRangeInputs = Array.prototype.slice.call(document.querySelectorAll('input[type="range"]'));

    dom.moduleTitle = byId('module-title');
    dom.moduleSubtitle = byId('module-subtitle');
    dom.liveFormula = byId('live-formula');

    dom.btnPlayPause = byId('btn-play-pause');
    dom.btnStepBack = byId('btn-step-back');
    dom.btnStepForward = byId('btn-step-forward');
    dom.btnReset = byId('btn-reset');
    dom.jumpButtons = Array.prototype.slice.call(document.querySelectorAll('[data-jump]'));
    dom.speedButtons = Array.prototype.slice.call(document.querySelectorAll('.speed-btn[data-speed]'));
    dom.readoutTime = byId('readout-time');

    dom.telemetryGroups = Array.prototype.slice.call(document.querySelectorAll('.telemetry-group[data-module]'));
    dom.controlsGroups = Array.prototype.slice.call(document.querySelectorAll('.controls-group[data-module]'));
    dom.keypointsGroups = Array.prototype.slice.call(document.querySelectorAll('.keypoints-group[data-module]'));
    dom.presetBar = byId('preset-bar');
    dom.quizGrid = byId('quiz-grid');

    /* Module 1: Interference */
    dom.intPhaseBtns = Array.prototype.slice.call(document.querySelectorAll('[data-int-phase]'));
    dom.intDisplayBtns = Array.prototype.slice.call(document.querySelectorAll('[data-int-display]'));
    dom.sliderIntLambda = byId('slider-int-lambda');
    dom.sliderIntD = byId('slider-int-d');
    dom.sliderIntT = byId('slider-int-T');
    dom.sliderIntA2 = byId('slider-int-A2');
    dom.valIntLambda = byId('val-int-lambda');
    dom.valIntD = byId('val-int-d');
    dom.valIntT = byId('val-int-T');
    dom.valIntA2 = byId('val-int-A2');
    dom.probeJumpBtns = Array.prototype.slice.call(document.querySelectorAll('[data-probe-jump]'));
    dom.toggleIntWavefronts = byId('toggle-int-wavefronts');
    dom.toggleIntHyperbolas = byId('toggle-int-hyperbolas');
    dom.toggleIntRays = byId('toggle-int-rays');

    dom.roIntR = byId('readout-int-r');
    dom.roIntDeltaR = byId('readout-int-deltar');
    dom.roIntAmp = byId('readout-int-amp');
    dom.roIntY = byId('readout-int-y');
    dom.roIntCounts = byId('readout-int-counts');
    dom.roIntZone = byId('readout-int-zone');

    /* Module 2: Coherence */
    dom.cohModeBtns = Array.prototype.slice.call(document.querySelectorAll('[data-coh-mode]'));
    dom.cohDisplayBtns = Array.prototype.slice.call(document.querySelectorAll('[data-coh-display]'));
    dom.sliderCohF1 = byId('slider-coh-f1');
    dom.sliderCohF2 = byId('slider-coh-f2');
    dom.sliderCohPhi = byId('slider-coh-phi');
    dom.sliderCohV = byId('slider-coh-v');
    dom.valCohF1 = byId('val-coh-f1');
    dom.valCohF2 = byId('val-coh-f2');
    dom.valCohPhi = byId('val-coh-phi');
    dom.valCohV = byId('val-coh-v');
    dom.cohF2Row = byId('coh-f2-row');
    dom.cohPhiChips = Array.prototype.slice.call(document.querySelectorAll('[data-coh-phi]'));

    dom.roCohFreqs = byId('readout-coh-freqs');
    dom.roCohDf = byId('readout-coh-df');
    dom.roCohEnv = byId('readout-coh-env');
    dom.roCohStatus = byId('readout-coh-status');

    /* Module 3: Single Slit */
    dom.ssDisplayBtns = Array.prototype.slice.call(document.querySelectorAll('[data-ss-display]'));
    dom.sliderSsA = byId('slider-ss-a');
    dom.sliderSsLambda = byId('slider-ss-lambda');
    dom.sliderSsT = byId('slider-ss-T');
    dom.valSsA = byId('val-ss-a');
    dom.valSsLambda = byId('val-ss-lambda');
    dom.valSsT = byId('val-ss-T');
    dom.toggleSsShadow = byId('toggle-ss-shadow');
    dom.toggleSsHuygens = byId('toggle-ss-huygens');
    dom.toggleSsScreen = byId('toggle-ss-screen');

    dom.roSsRatio = byId('readout-ss-ratio');
    dom.roSsAngle = byId('readout-ss-angle');
    dom.roSsShadow = byId('readout-ss-shadow');
    dom.roSsRegime = byId('readout-ss-regime');

    /* Module 4: Synthesis */
    dom.synSubmodeBtns = Array.prototype.slice.call(document.querySelectorAll('[data-syn-submode]'));
    dom.synDisplayBtns = Array.prototype.slice.call(document.querySelectorAll('[data-syn-display]'));
    dom.synObstacleGroup = byId('syn-obstacle-controls');
    dom.synDoubleGroup = byId('syn-double-controls');
    dom.sliderSynB = byId('slider-syn-b');
    dom.sliderSynA = byId('slider-syn-a');
    dom.sliderSynD = byId('slider-syn-d');
    dom.sliderSynLambda = byId('slider-syn-lambda');
    dom.valSynB = byId('val-syn-b');
    dom.valSynA = byId('val-syn-a');
    dom.valSynD = byId('val-syn-d');
    dom.valSynLambda = byId('val-syn-lambda');
    dom.toggleSynShadow = byId('toggle-syn-shadow');
    dom.toggleSynEnvelope = byId('toggle-syn-envelope');
    dom.synEnvelopeRow = byId('syn-envelope-row');

    dom.roSynMetric1Label = byId('readout-syn-m1-label');
    dom.roSynMetric1 = byId('readout-syn-m1');
    dom.roSynMetric2Label = byId('readout-syn-m2-label');
    dom.roSynMetric2 = byId('readout-syn-m2');
    dom.roSynMetric3Label = byId('readout-syn-m3-label');
    dom.roSynMetric3 = byId('readout-syn-m3');
    dom.roSynStatus = byId('readout-syn-status');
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

  function getActivePeriod() {
    if (state.activeTab === 'interference') return state.interference.period;
    if (state.activeTab === 'coherence') return 1 / Math.max(0.1, state.coherence.f1);
    if (state.activeTab === 'singleSlit') return state.singleSlit.period;
    return state.synthesis.period;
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
    if (!state.projectionMode) {
      setDrawerOpen(false);
    }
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
        var letter = String.fromCharCode(65 + oi);
        html +=
          '<button type="button" class="' +
          cls +
          '" data-quiz-id="' +
          q.id +
          '" data-opt-index="' +
          oi +
          '">' +
          letter +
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
    // Tabs & Panels
    for (var ti = 0; ti < dom.tabs.length; ti += 1) {
      var tab = dom.tabs[ti];
      var active = tab.getAttribute('data-tab') === state.activeTab;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    }
    var keys = Object.keys(dom.panels);
    for (var pi = 0; pi < keys.length; pi += 1) {
      var k = keys[pi];
      if (dom.panels[k]) dom.panels[k].hidden = k !== state.activeTab;
    }
    for (var gi = 0; gi < dom.telemetryGroups.length; gi += 1) {
      dom.telemetryGroups[gi].hidden = dom.telemetryGroups[gi].getAttribute('data-module') !== state.activeTab;
    }
    for (var ci = 0; ci < dom.controlsGroups.length; ci += 1) {
      dom.controlsGroups[ci].hidden = dom.controlsGroups[ci].getAttribute('data-module') !== state.activeTab;
    }
    for (var ki = 0; ki < dom.keypointsGroups.length; ki += 1) {
      dom.keypointsGroups[ki].hidden = dom.keypointsGroups[ki].getAttribute('data-module') !== state.activeTab;
    }

    var meta = Data.MODULE_META[state.activeTab];
    if (meta) {
      if (dom.moduleTitle) dom.moduleTitle.textContent = meta.title;
      if (dom.moduleSubtitle) dom.moduleSubtitle.textContent = meta.subtitle;
    }

    // Transport bar
    if (dom.btnPlayPause) {
      dom.btnPlayPause.textContent = state.playing ? '暂停' : '播放';
      dom.btnPlayPause.setAttribute('aria-pressed', state.playing ? 'true' : 'false');
    }
    for (var si = 0; si < dom.speedButtons.length; si += 1) {
      var sb = dom.speedButtons[si];
      var sp = parseFloat(sb.getAttribute('data-speed'));
      var on = Math.abs(sp - state.speed) < 1e-4;
      sb.classList.toggle('is-active', on);
      sb.setAttribute('aria-pressed', on ? 'true' : 'false');
    }

    // Module 1 controls
    var s1 = Physics.sanitizeInterferenceParams(state.interference);
    dom.intPhaseBtns.forEach(function (btn) {
      var on = btn.getAttribute('data-int-phase') === s1.phaseMode;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    dom.intDisplayBtns.forEach(function (btn) {
      var on = btn.getAttribute('data-int-display') === s1.displayMode;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (dom.sliderIntLambda) {
      dom.sliderIntLambda.value = s1.lambda.toFixed(1);
      dom.valIntLambda.textContent = s1.lambda.toFixed(1) + ' m';
    }
    if (dom.sliderIntD) {
      dom.sliderIntD.value = s1.d.toFixed(1);
      dom.valIntD.textContent = s1.d.toFixed(1) + ' m';
    }
    if (dom.sliderIntT) {
      dom.sliderIntT.value = s1.period.toFixed(1);
      dom.valIntT.textContent = s1.period.toFixed(1) + ' s';
    }
    if (dom.sliderIntA2) {
      dom.sliderIntA2.value = s1.A2.toFixed(1);
      dom.valIntA2.textContent = s1.A2.toFixed(1) + ' cm';
    }
    if (dom.toggleIntWavefronts) dom.toggleIntWavefronts.checked = s1.showWavefronts;
    if (dom.toggleIntHyperbolas) dom.toggleIntHyperbolas.checked = s1.showHyperbolas;
    if (dom.toggleIntRays) dom.toggleIntRays.checked = s1.showRays;

    // Module 2 controls
    var s2 = Physics.sanitizeCoherenceParams(state.coherence);
    dom.cohModeBtns.forEach(function (btn) {
      var on = btn.getAttribute('data-coh-mode') === s2.mode;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    dom.cohDisplayBtns.forEach(function (btn) {
      var on = btn.getAttribute('data-coh-display') === s2.displayMode;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (dom.sliderCohF1) {
      dom.sliderCohF1.value = s2.f1.toFixed(2);
      dom.valCohF1.textContent = s2.f1.toFixed(2) + ' Hz';
    }
    if (dom.sliderCohF2) {
      dom.sliderCohF2.value = s2.f2.toFixed(2);
      dom.sliderCohF2.disabled = s2.mode === 'coherent';
      dom.valCohF2.textContent = s2.f2.toFixed(2) + ' Hz';
    }
    if (dom.cohF2Row) {
      dom.cohF2Row.classList.toggle('is-disabled-row', s2.mode === 'coherent');
    }
    if (dom.sliderCohPhi) {
      dom.sliderCohPhi.value = s2.deltaPhi0.toFixed(2);
      dom.valCohPhi.innerHTML = CoreMath.formatPhasePi(s2.deltaPhi0);
    }
    if (dom.sliderCohV) {
      dom.sliderCohV.value = s2.v.toFixed(1);
      dom.valCohV.textContent = s2.v.toFixed(1) + ' m/s';
    }

    // Module 3 controls
    var s3 = Physics.sanitizeSingleSlitParams(state.singleSlit);
    dom.ssDisplayBtns.forEach(function (btn) {
      var on = btn.getAttribute('data-ss-display') === s3.displayMode;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (dom.sliderSsA) {
      dom.sliderSsA.value = s3.slitWidth.toFixed(1);
      dom.valSsA.textContent = s3.slitWidth.toFixed(1) + ' m';
    }
    if (dom.sliderSsLambda) {
      dom.sliderSsLambda.value = s3.lambda.toFixed(1);
      dom.valSsLambda.textContent = s3.lambda.toFixed(1) + ' m';
    }
    if (dom.sliderSsT) {
      dom.sliderSsT.value = s3.period.toFixed(1);
      dom.valSsT.textContent = s3.period.toFixed(1) + ' s';
    }
    if (dom.toggleSsShadow) dom.toggleSsShadow.checked = s3.showShadow;
    if (dom.toggleSsHuygens) dom.toggleSsHuygens.checked = s3.showHuygens;
    if (dom.toggleSsScreen) dom.toggleSsScreen.checked = s3.showScreenProfile;

    // Module 4 controls
    var s4 = Physics.sanitizeSynthesisParams(state.synthesis);
    dom.synSubmodeBtns.forEach(function (btn) {
      var on = btn.getAttribute('data-syn-submode') === s4.submode;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    dom.synDisplayBtns.forEach(function (btn) {
      var on = btn.getAttribute('data-syn-display') === s4.displayMode;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (dom.synObstacleGroup) dom.synObstacleGroup.hidden = s4.submode !== 'obstacle';
    if (dom.synDoubleGroup) dom.synDoubleGroup.hidden = s4.submode !== 'doubleSlit';
    if (dom.synEnvelopeRow) dom.synEnvelopeRow.hidden = s4.submode !== 'doubleSlit';
    if (dom.sliderSynB) {
      dom.sliderSynB.value = s4.obstacleWidth.toFixed(1);
      dom.valSynB.textContent = s4.obstacleWidth.toFixed(1) + ' m';
    }
    if (dom.sliderSynA) {
      dom.sliderSynA.value = s4.slitWidth.toFixed(1);
      dom.valSynA.textContent = s4.slitWidth.toFixed(1) + ' m';
    }
    if (dom.sliderSynD) {
      var minSep = Math.max(1.6, s4.slitWidth + 0.6);
      dom.sliderSynD.min = minSep.toFixed(1);
      dom.sliderSynD.value = s4.slitSep.toFixed(1);
      dom.valSynD.textContent = s4.slitSep.toFixed(1) + ' m';
    }
    if (dom.sliderSynLambda) {
      dom.sliderSynLambda.value = s4.lambda.toFixed(1);
      dom.valSynLambda.textContent = s4.lambda.toFixed(1) + ' m';
    }
    if (dom.toggleSynShadow) dom.toggleSynShadow.checked = s4.showShadow;
    if (dom.toggleSynEnvelope) dom.toggleSynEnvelope.checked = s4.showEnvelope;

    renderPresetBar();
    updateAllRangeFills();
  }

  function updateTelemetryAndFormula() {
    var T = getActivePeriod();
    if (dom.readoutTime) {
      dom.readoutTime.innerHTML = CoreMath.formatTimeReadout(state.t, T);
    }

    if (state.activeTab === 'interference') {
      var ev1 = Physics.evaluateInterferenceProbe(state.interference, state.t);
      if (dom.liveFormula) dom.liveFormula.innerHTML = IdMath.formatInterferenceEquation(ev1);
      if (dom.roIntR) {
        dom.roIntR.innerHTML =
          '<span class="num">' + ev1.r1.toFixed(2) + '</span> / <span class="num">' + ev1.r2.toFixed(2) + '</span> <span class="unit">m</span>';
      }
      if (dom.roIntDeltaR) {
        dom.roIntDeltaR.innerHTML =
          '<span class="num">' + ev1.deltaR.toFixed(2) + '</span> <span class="unit">m</span> (<span class="num">' + ev1.deltaRLambda.toFixed(2) + '</span><span class="var">λ</span>)';
      }
      if (dom.roIntAmp) {
        dom.roIntAmp.innerHTML = '<span class="num">' + ev1.resultantAmp.toFixed(2) + '</span> <span class="unit">cm</span>';
      }
      if (dom.roIntY) {
        dom.roIntY.innerHTML = CoreMath.formatSigned(ev1.yTotal, 2, 'cm');
      }
      if (dom.roIntCounts) {
        dom.roIntCounts.innerHTML =
          '加强 <span class="num">' + ev1.lineCounts.constructiveCount + '</span> / 减弱 <span class="num">' + ev1.lineCounts.destructiveCount + '</span>';
      }
      if (dom.roIntZone) {
        dom.roIntZone.textContent = ev1.zoneLabel;
      }
    } else if (state.activeTab === 'coherence') {
      var ev2 = Physics.evaluateCoherenceProbe(state.coherence, state.t);
      var p2 = ev2.params;
      if (dom.liveFormula) dom.liveFormula.innerHTML = IdMath.formatCoherenceEquation(ev2);
      if (dom.roCohFreqs) {
        dom.roCohFreqs.innerHTML =
          '<span class="num">' + p2.f1.toFixed(2) + '</span> / <span class="num">' + p2.f2.toFixed(2) + '</span> <span class="unit">Hz</span>';
      }
      if (dom.roCohDf) {
        dom.roCohDf.innerHTML = p2.isCoherent
          ? '<span class="num">0.00</span> <span class="unit">Hz</span>（同频）'
          : '<span class="num">' + p2.df.toFixed(2) + '</span> <span class="unit">Hz</span>（<span class="var">T</span><sub class="sub-zh">拍</sub>=' + p2.beatPeriod.toFixed(1) + 's）';
      }
      if (dom.roCohEnv) {
        dom.roCohEnv.innerHTML = '<span class="num">' + ev2.instEnvelope.toFixed(2) + '</span> <span class="unit">cm</span>';
      }
      if (dom.roCohStatus) {
        dom.roCohStatus.textContent = p2.isCoherent
          ? '稳定相干干涉（强弱区空间固定）'
          : '无法稳定干涉（条纹持续漂移）';
      }
    } else if (state.activeTab === 'singleSlit') {
      var m3 = Physics.evaluateSingleSlitMetrics(state.singleSlit);
      var p3 = m3.params;
      if (dom.liveFormula) dom.liveFormula.innerHTML = IdMath.formatSingleSlitEquation(p3);
      if (dom.roSsRatio) {
        dom.roSsRatio.innerHTML = '<span class="num">' + p3.ratio.toFixed(2) + '</span>';
      }
      if (dom.roSsAngle) {
        dom.roSsAngle.innerHTML =
          p3.ratio >= 1.0
            ? '全向扩散（90°）'
            : '<span class="num">' + p3.firstMinAngleDeg.toFixed(1) + '</span><span class="unit unit-deg">°</span>';
      }
      if (dom.roSsShadow) {
        dom.roSsShadow.innerHTML = '<span class="num">' + (m3.shadowFraction * 100).toFixed(1) + '</span><span class="unit">%</span>';
      }
      if (dom.roSsRegime) {
        dom.roSsRegime.textContent = p3.regimeLabel;
      }
    } else if (state.activeTab === 'synthesis') {
      var m4 = Physics.evaluateSynthesisMetrics(state.synthesis);
      var p4 = m4.params;
      if (dom.liveFormula) dom.liveFormula.innerHTML = IdMath.formatSynthesisEquation(p4);
      if (p4.submode === 'obstacle') {
        if (dom.roSynMetric1Label) dom.roSynMetric1Label.innerHTML = '<span class="sem-dot dot-cobalt"></span>波长与障碍物比 <span class="var">λ</span>/<span class="var">b</span>';
        if (dom.roSynMetric1) dom.roSynMetric1.innerHTML = '<span class="num">' + p4.ratio.toFixed(2) + '</span>';
        if (dom.roSynMetric2Label) dom.roSynMetric2Label.innerHTML = '<span class="sem-dot dot-teal"></span>阴影区波幅穿透率';
        if (dom.roSynMetric2) dom.roSynMetric2.innerHTML = '<span class="num">' + (m4.shadowPenetration * 100).toFixed(1) + '</span><span class="unit">%</span>';
        if (dom.roSynMetric3Label) dom.roSynMetric3Label.innerHTML = '<span class="sem-dot dot-slate"></span>尺度参数 (<span class="var">b</span> / <span class="var">λ</span>)';
        if (dom.roSynMetric3) dom.roSynMetric3.innerHTML = '<span class="num">' + p4.obstacleWidth.toFixed(1) + '</span> / <span class="num">' + p4.lambda.toFixed(1) + '</span> <span class="unit">m</span>';
        if (dom.roSynStatus) dom.roSynStatus.textContent = p4.obsRegimeLabel;
      } else {
        if (dom.roSynMetric1Label) dom.roSynMetric1Label.innerHTML = '<span class="sem-dot dot-cobalt"></span>理论条纹间距 <span class="op-greek">Δ</span><span class="var">y</span>';
        if (dom.roSynMetric1) dom.roSynMetric1.innerHTML = '<span class="num">' + p4.fringeSpacing.toFixed(2) + '</span> <span class="unit">m</span>';
        if (dom.roSynMetric2Label) dom.roSynMetric2Label.innerHTML = '<span class="sem-dot dot-teal"></span>单缝衍射比 <span class="var">λ</span>/<span class="var">a</span>';
        if (dom.roSynMetric2) dom.roSynMetric2.innerHTML = '<span class="num">' + (p4.lambda / p4.slitWidth).toFixed(2) + '</span>';
        if (dom.roSynMetric3Label) dom.roSynMetric3Label.innerHTML = '<span class="sem-dot dot-slate"></span>缝距与缝宽 (<span class="var">d</span> / <span class="var">a</span>)';
        if (dom.roSynMetric3) dom.roSynMetric3.innerHTML = '<span class="num">' + p4.slitSep.toFixed(1) + '</span> / <span class="num">' + p4.slitWidth.toFixed(1) + '</span> <span class="unit">m</span>';
        if (dom.roSynStatus) dom.roSynStatus.textContent = '单缝衍射包络调制双缝干涉';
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
    var presets = Data.getPresetsForModule(tabId);
    if (presets.length && (!state.activePresetId || (Data.getPresetById(state.activePresetId) || {}).module !== tabId)) {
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
    state.t = typeof pr.t === 'number' ? pr.t : 0;
    state.playing = pr.playing !== undefined ? Boolean(pr.playing) : true;
    state[pr.module] = cloneJson(pr.state);
    syncControlsFromState();
    renderActiveView();
    // Scroll cleanly back to stage when triggered from below-the-fold quiz
    if (typeof root.scrollTo === 'function' && (root.scrollY || document.documentElement.scrollTop || 0) > 120) {
      root.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function resetCurrentModule() {
    state.t = 0;
    state.activePresetId = null;
    state[state.activeTab] = cloneJson(Physics.DEFAULTS[state.activeTab]);
    syncControlsFromState();
    renderActiveView();
  }

  function bindPointerForCanvas(tabId) {
    var canvas = dom.canvases[tabId];
    var view = Views[tabId];
    if (!canvas || !view || typeof view.handlePointer !== 'function') return;

    function getLocalPt(e) {
      var rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function dispatch(type, e) {
      if (state.activeTab !== tabId) return;
      var res = view.handlePointer(type, getLocalPt(e), state);
      if (!res) return;
      if (res.cursor) canvas.style.cursor = res.cursor;
      if (res.patch && typeof res.patch === 'object') {
        state.activePresetId = null;
        var target = state[tabId];
        var keys = Object.keys(res.patch);
        for (var i = 0; i < keys.length; i += 1) {
          target[keys[i]] = res.patch[keys[i]];
        }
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
    // Tabs
    dom.tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        switchTab(tab.getAttribute('data-tab'));
      });
    });

    // Projection & Drawer & Shortcuts
    if (dom.btnProjection) {
      dom.btnProjection.addEventListener('click', function () {
        setProjectionMode(!state.projectionMode);
      });
    }
    if (dom.btnDrawerToggle) {
      dom.btnDrawerToggle.addEventListener('click', function () {
        setDrawerOpen(!drawerOpen);
      });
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

    // Transport Controls
    if (dom.btnPlayPause) {
      dom.btnPlayPause.addEventListener('click', function () {
        state.playing = !state.playing;
        syncControlsFromState();
      });
    }
    if (dom.btnStepBack) {
      dom.btnStepBack.addEventListener('click', function () {
        state.playing = false;
        state.t = Math.max(0, state.t - getActivePeriod() / 16);
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.btnStepForward) {
      dom.btnStepForward.addEventListener('click', function () {
        state.playing = false;
        state.t += getActivePeriod() / 16;
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.btnReset) {
      dom.btnReset.addEventListener('click', resetCurrentModule);
    }
    dom.jumpButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mult = parseFloat(btn.getAttribute('data-jump'));
        if (Number.isFinite(mult)) {
          state.playing = false;
          state.t = mult * getActivePeriod();
          syncControlsFromState();
          renderActiveView();
        }
      });
    });
    dom.speedButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var sp = parseFloat(btn.getAttribute('data-speed'));
        if (ALLOWED_SPEEDS.indexOf(sp) >= 0) {
          state.speed = sp;
          syncControlsFromState();
        }
      });
    });

    // Preset bar delegation
    if (dom.presetBar) {
      dom.presetBar.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-preset-id]');
        if (btn) applyPreset(btn.getAttribute('data-preset-id'));
      });
    }

    // Quiz delegation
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
        if (vBtn) {
          applyPreset(vBtn.getAttribute('data-verify-preset'));
        }
      });
    }

    /* ---- Module 1 Bindings ---- */
    dom.intPhaseBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.activePresetId = null;
        state.interference.phaseMode = btn.getAttribute('data-int-phase');
        syncControlsFromState();
        renderActiveView();
      });
    });
    dom.intDisplayBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.interference.displayMode = btn.getAttribute('data-int-display');
        syncControlsFromState();
        renderActiveView();
      });
    });
    if (dom.sliderIntLambda) {
      dom.sliderIntLambda.addEventListener('input', function () {
        state.activePresetId = null;
        state.interference.lambda = parseFloat(dom.sliderIntLambda.value);
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.sliderIntD) {
      dom.sliderIntD.addEventListener('input', function () {
        state.activePresetId = null;
        state.interference.d = parseFloat(dom.sliderIntD.value);
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.sliderIntT) {
      dom.sliderIntT.addEventListener('input', function () {
        state.activePresetId = null;
        state.interference.period = parseFloat(dom.sliderIntT.value);
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.sliderIntA2) {
      dom.sliderIntA2.addEventListener('input', function () {
        state.activePresetId = null;
        state.interference.A2 = parseFloat(dom.sliderIntA2.value);
        syncControlsFromState();
        renderActiveView();
      });
    }
    dom.probeJumpBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mode = btn.getAttribute('data-probe-jump');
        var p = Physics.sanitizeInterferenceParams(state.interference);
        var pos;
        if (mode === 'center') pos = { x: 0, y: 2.2 };
        else if (mode === 'half') pos = Physics.locateProbeForDeltaR(p, 0.5 * p.lambda, 2.15);
        else if (mode === 'one') pos = Physics.locateProbeForDeltaR(p, 1.0 * p.lambda, 2.15);
        else pos = { x: 0, y: 0 };
        state.activePresetId = null;
        state.interference.probeX = pos.x;
        state.interference.probeY = pos.y;
        syncControlsFromState();
        renderActiveView();
      });
    });
    if (dom.toggleIntWavefronts) {
      dom.toggleIntWavefronts.addEventListener('change', function () {
        state.interference.showWavefronts = dom.toggleIntWavefronts.checked;
        renderActiveView();
      });
    }
    if (dom.toggleIntHyperbolas) {
      dom.toggleIntHyperbolas.addEventListener('change', function () {
        state.interference.showHyperbolas = dom.toggleIntHyperbolas.checked;
        renderActiveView();
      });
    }
    if (dom.toggleIntRays) {
      dom.toggleIntRays.addEventListener('change', function () {
        state.interference.showRays = dom.toggleIntRays.checked;
        renderActiveView();
      });
    }

    /* ---- Module 2 Bindings ---- */
    dom.cohModeBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.activePresetId = null;
        var m = btn.getAttribute('data-coh-mode');
        state.coherence.mode = m;
        if (m === 'coherent') {
          state.coherence.f2 = state.coherence.f1;
        } else if (Math.abs(state.coherence.f2 - state.coherence.f1) < 0.05) {
          state.coherence.f2 = Math.min(1.2, state.coherence.f1 + 0.18);
        }
        syncControlsFromState();
        renderActiveView();
      });
    });
    dom.cohDisplayBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.coherence.displayMode = btn.getAttribute('data-coh-display');
        syncControlsFromState();
        renderActiveView();
      });
    });
    if (dom.sliderCohF1) {
      dom.sliderCohF1.addEventListener('input', function () {
        state.activePresetId = null;
        state.coherence.f1 = parseFloat(dom.sliderCohF1.value);
        if (state.coherence.mode === 'coherent') state.coherence.f2 = state.coherence.f1;
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.sliderCohF2) {
      dom.sliderCohF2.addEventListener('input', function () {
        state.activePresetId = null;
        state.coherence.mode = 'incoherent';
        state.coherence.f2 = parseFloat(dom.sliderCohF2.value);
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.sliderCohPhi) {
      dom.sliderCohPhi.addEventListener('input', function () {
        state.activePresetId = null;
        state.coherence.deltaPhi0 = parseFloat(dom.sliderCohPhi.value);
        syncControlsFromState();
        renderActiveView();
      });
    }
    dom.cohPhiChips.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var v = btn.getAttribute('data-coh-phi');
        var map = { '0': 0, 'pi/2': Math.PI / 2, 'pi': Math.PI, '3pi/2': (3 * Math.PI) / 2 };
        if (map[v] !== undefined) {
          state.activePresetId = null;
          state.coherence.deltaPhi0 = map[v];
          syncControlsFromState();
          renderActiveView();
        }
      });
    });
    if (dom.sliderCohV) {
      dom.sliderCohV.addEventListener('input', function () {
        state.activePresetId = null;
        state.coherence.v = parseFloat(dom.sliderCohV.value);
        syncControlsFromState();
        renderActiveView();
      });
    }

    /* ---- Module 3 Bindings ---- */
    dom.ssDisplayBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.singleSlit.displayMode = btn.getAttribute('data-ss-display');
        syncControlsFromState();
        renderActiveView();
      });
    });
    if (dom.sliderSsA) {
      dom.sliderSsA.addEventListener('input', function () {
        state.activePresetId = null;
        state.singleSlit.slitWidth = parseFloat(dom.sliderSsA.value);
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.sliderSsLambda) {
      dom.sliderSsLambda.addEventListener('input', function () {
        state.activePresetId = null;
        state.singleSlit.lambda = parseFloat(dom.sliderSsLambda.value);
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.sliderSsT) {
      dom.sliderSsT.addEventListener('input', function () {
        state.activePresetId = null;
        state.singleSlit.period = parseFloat(dom.sliderSsT.value);
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.toggleSsShadow) {
      dom.toggleSsShadow.addEventListener('change', function () {
        state.singleSlit.showShadow = dom.toggleSsShadow.checked;
        renderActiveView();
      });
    }
    if (dom.toggleSsHuygens) {
      dom.toggleSsHuygens.addEventListener('change', function () {
        state.singleSlit.showHuygens = dom.toggleSsHuygens.checked;
        renderActiveView();
      });
    }
    if (dom.toggleSsScreen) {
      dom.toggleSsScreen.addEventListener('change', function () {
        state.singleSlit.showScreenProfile = dom.toggleSsScreen.checked;
        renderActiveView();
      });
    }

    /* ---- Module 4 Bindings ---- */
    dom.synSubmodeBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.activePresetId = null;
        state.synthesis.submode = btn.getAttribute('data-syn-submode');
        syncControlsFromState();
        renderActiveView();
      });
    });
    dom.synDisplayBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.synthesis.displayMode = btn.getAttribute('data-syn-display');
        syncControlsFromState();
        renderActiveView();
      });
    });
    if (dom.sliderSynB) {
      dom.sliderSynB.addEventListener('input', function () {
        state.activePresetId = null;
        state.synthesis.obstacleWidth = parseFloat(dom.sliderSynB.value);
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.sliderSynA) {
      dom.sliderSynA.addEventListener('input', function () {
        state.activePresetId = null;
        state.synthesis.slitWidth = parseFloat(dom.sliderSynA.value);
        var minSep = Math.max(1.6, state.synthesis.slitWidth + 0.6);
        if (state.synthesis.slitSep < minSep) state.synthesis.slitSep = minSep;
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.sliderSynD) {
      dom.sliderSynD.addEventListener('input', function () {
        state.activePresetId = null;
        state.synthesis.slitSep = parseFloat(dom.sliderSynD.value);
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.sliderSynLambda) {
      dom.sliderSynLambda.addEventListener('input', function () {
        state.activePresetId = null;
        state.synthesis.lambda = parseFloat(dom.sliderSynLambda.value);
        syncControlsFromState();
        renderActiveView();
      });
    }
    if (dom.toggleSynShadow) {
      dom.toggleSynShadow.addEventListener('change', function () {
        state.synthesis.showShadow = dom.toggleSynShadow.checked;
        renderActiveView();
      });
    }
    if (dom.toggleSynEnvelope) {
      dom.toggleSynEnvelope.addEventListener('change', function () {
        state.synthesis.showEnvelope = dom.toggleSynEnvelope.checked;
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

      if (e.code === 'Space') {
        e.preventDefault();
        state.playing = !state.playing;
        syncControlsFromState();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        state.playing = false;
        state.t = Math.max(0, state.t - getActivePeriod() / 16);
        syncControlsFromState();
        renderActiveView();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        state.playing = false;
        state.t += getActivePeriod() / 16;
        syncControlsFromState();
        renderActiveView();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        resetCurrentModule();
      } else if (e.key >= '1' && e.key <= '4') {
        var idx = parseInt(e.key, 10) - 1;
        if (Data.TAB_ORDER[idx]) {
          e.preventDefault();
          switchTab(Data.TAB_ORDER[idx]);
        }
      } else if (e.key === 'Escape') {
        if (dom.shortcutsPopover && !dom.shortcutsPopover.hidden) {
          dom.shortcutsPopover.hidden = true;
          dom.btnShortcuts.setAttribute('aria-expanded', 'false');
        }
        if (drawerOpen) setDrawerOpen(false);
      }
    });

    // ResizeObserver
    var stageViewport = document.querySelector('.stage-viewport');
    if (typeof ResizeObserver === 'function' && stageViewport) {
      var ro = new ResizeObserver(scheduleResizeRender);
      ro.observe(stageViewport);
    }
    root.addEventListener('resize', scheduleResizeRender);
  }

  function tick(ts) {
    if (lastFrameTs === null) lastFrameTs = ts;
    var dt = Math.min(0.05, Math.max(0, (ts - lastFrameTs) / 1000));
    lastFrameTs = ts;
    if (state.playing) {
      state.t += dt * state.speed;
      renderActiveView();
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

  // Expose lightweight testing/automation bridge
  root.__EDU_ID_SIM__ = {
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
