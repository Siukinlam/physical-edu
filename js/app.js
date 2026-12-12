/**
 * Main application controller for SHM and Mechanical Waves Interactive Lab.
 * Manages reactive state store, rAF simulation clock, DOM controls, pointer interaction,
 * classroom presets, misconception micro-checks, ResizeObserver, and window.__EDU_SIM__ bridge.
 * Classic <script defer> attaching to window.EduWaveLab.App and window.__EDU_SIM__.
 */
(function (root) {
  'use strict';

  var Lab = root.EduWaveLab || {};
  var Physics = Lab.Physics;
  var MathFormat = Lab.MathFormat;
  var Views = Lab.Views || {};
  var Data = Lab.Data;

  if (!Physics || !MathFormat || !Data) {
    return;
  }

  var VALID_TABS = {
    shm: true,
    wave: true,
    compare: true,
    superposition: true
  };

  var CANVAS_IDS = [
    'canvas-shm',
    'canvas-wave',
    'canvas-compare-yx',
    'canvas-compare-yt',
    'canvas-superposition'
  ];

  var ALLOWED_SPEEDS = [0.25, 0.5, 1, 1.5];

  function cleanZero(val) {
    return val === 0 ? 0 : val;
  }

  function cloneJsonSafe(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createDefaultShmState() {
    var d = Physics.DEFAULTS.shm;
    return {
      oscillatorType: d.oscillatorType,
      A: d.A,
      k: d.k,
      m: d.m,
      phi0: d.phi0,
      length: d.length,
      gravity: d.gravity,
      thetaMaxDeg: d.thetaMaxDeg,
      showRefCircle: true,
      showVectors: true,
      showVaGraphs: true,
      showEnergy: true
    };
  }

  function createDefaultWaveState() {
    var d = Physics.DEFAULTS.waveFormation;
    return {
      waveType: 'transverse',
      waveMode: d.waveMode,
      sourceInitialDir: d.sourceInitialDir,
      direction: d.direction,
      speed: d.speed,
      period: d.period,
      amplitude: d.amplitude,
      phi0: d.phi0,
      domainLength: d.domainLength,
      probeX: 2.0,
      showRails: true,
      showPhaseRuler: true
    };
  }

  function createDefaultCompareState() {
    var d = Physics.DEFAULTS.wave;
    return {
      direction: d.direction,
      speed: d.speed,
      period: d.period,
      amplitude: d.amplitude,
      phi0: d.phi0,
      waveMode: 'steady',
      domainLength: d.domainLength,
      sourceInitialDir: d.sourceInitialDir,
      xP: 2.0,
      xQ: 4.0,
      showMicroshift: true,
      showSameSide: false,
      showSlope: false,
      showQ: false
    };
  }

  function createDefaultSuperpositionState() {
    var d = Physics.DEFAULTS.superposition;
    return {
      mode: d.mode,
      polarity: d.polarity,
      A1: d.A1,
      A2: d.A2,
      speed: d.speed,
      period: d.period,
      sigma: d.sigma,
      x10: d.x10,
      x20: d.x20,
      domainLength: d.domainLength,
      showComponents: true,
      showVelocity: true,
      showEnvelope: true
    };
  }

  var state = {
    activeTab: 'shm',
    playing: true,
    projectionMode: false,
    t: 0,
    speed: 1,
    activePresetId: null,
    shm: createDefaultShmState(),
    wave: createDefaultWaveState(),
    compare: createDefaultCompareState(),
    superposition: createDefaultSuperpositionState()
  };

  var renderMetrics = {
    drawCount: 0,
    canvases: {}
  };

  for (var ci = 0; ci < CANVAS_IDS.length; ci += 1) {
    renderMetrics.canvases[CANVAS_IDS[ci]] = {
      cssWidth: 0,
      cssHeight: 0,
      pixelWidth: 0,
      pixelHeight: 0,
      dpr: 1,
      drawCount: 0,
      skipped: true,
      labelBoxes: []
    };
  }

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
    dom.stageColumn = document.querySelector('.stage-column');
    dom.stageViewport = document.querySelector('.stage-viewport');
    dom.tabs = Array.prototype.slice.call(document.querySelectorAll('.nav-tab[data-tab]'));
    dom.panels = {
      shm: byId('panel-shm'),
      wave: byId('panel-wave'),
      compare: byId('panel-compare'),
      superposition: byId('panel-superposition')
    };
    dom.canvases = {
      'canvas-shm': byId('canvas-shm'),
      'canvas-wave': byId('canvas-wave'),
      'canvas-compare-yx': byId('canvas-compare-yx'),
      'canvas-compare-yt': byId('canvas-compare-yt'),
      'canvas-superposition': byId('canvas-superposition')
    };

    dom.btnProjection = byId('btn-projection-mode');
    dom.btnDrawerToggle = byId('btn-drawer-toggle');
    dom.btnDrawerClose = byId('btn-drawer-close');
    dom.drawerBackdrop = byId('drawer-backdrop');
    dom.btnShortcuts = byId('btn-shortcuts-help');
    dom.shortcutsPopover = byId('shortcuts-popover');
    dom.btnJumpCompareTable = byId('btn-jump-compare-table');
    dom.deepeningDrawer = byId('deepening-drawer');
    dom.compareTableHeading = byId('compare-table-heading');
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

    /* Module 1: SHM */
    dom.shmModeBtns = Array.prototype.slice.call(document.querySelectorAll('[data-shm-mode]'));
    dom.shmSpringControls = byId('shm-spring-controls');
    dom.shmPendulumControls = byId('shm-pendulum-controls');
    dom.sliderShmA = byId('slider-shm-A');
    dom.sliderShmK = byId('slider-shm-k');
    dom.sliderShmM = byId('slider-shm-m');
    dom.sliderShmL = byId('slider-shm-l');
    dom.sliderShmG = byId('slider-shm-g');
    dom.sliderShmTheta = byId('slider-shm-theta');
    dom.sliderShmPhi0 = byId('slider-shm-phi0');
    dom.valShmA = byId('val-shm-A');
    dom.valShmK = byId('val-shm-k');
    dom.valShmM = byId('val-shm-m');
    dom.valShmL = byId('val-shm-l');
    dom.valShmG = byId('val-shm-g');
    dom.valShmTheta = byId('val-shm-theta');
    dom.valShmPhi0 = byId('val-shm-phi0');
    dom.phiButtons = Array.prototype.slice.call(document.querySelectorAll('[data-phi0]'));
    dom.toggleShmRefCircle = byId('toggle-shm-refcircle');
    dom.toggleShmVectors = byId('toggle-shm-vectors');
    dom.toggleShmVaGraphs = byId('toggle-shm-va-graphs');
    dom.toggleShmEnergy = byId('toggle-shm-energy');
    dom.readoutShmX = byId('readout-shm-x');
    dom.readoutShmV = byId('readout-shm-v');
    dom.readoutShmA = byId('readout-shm-a');
    dom.readoutShmF = byId('readout-shm-F');
    dom.readoutShmT = byId('readout-shm-T');
    dom.readoutShmEk = byId('readout-shm-Ek');
    dom.readoutShmEp = byId('readout-shm-Ep');
    dom.readoutShmEtotal = byId('readout-shm-Etotal');
    dom.readoutShmState = byId('readout-shm-state');

    /* Module 2: Wave Formation */
    dom.waveTypeBtns = Array.prototype.slice.call(document.querySelectorAll('[data-wave-type]'));
    dom.waveRegimeBtns = Array.prototype.slice.call(document.querySelectorAll('[data-wave-regime]'));
    dom.waveCausalControls = byId('wave-causal-controls');
    dom.waveStartBtns = Array.prototype.slice.call(document.querySelectorAll('[data-start-dir]'));
    dom.waveDirBtns = Array.prototype.slice.call(document.querySelectorAll('[data-wave-dir]'));
    dom.sliderWaveV = byId('slider-wave-v');
    dom.sliderWaveT = byId('slider-wave-T');
    dom.sliderWaveA = byId('slider-wave-A');
    dom.sliderWaveProbeX = byId('slider-wave-probeX');
    dom.valWaveV = byId('val-wave-v');
    dom.valWaveT = byId('val-wave-T');
    dom.valWaveA = byId('val-wave-A');
    dom.valWaveProbeX = byId('val-wave-probeX');
    dom.toggleWaveRails = byId('toggle-wave-rails');
    dom.toggleWavePhaseRuler = byId('toggle-wave-phase-ruler');
    dom.readoutWaveV = byId('readout-wave-v');
    dom.readoutWaveT = byId('readout-wave-T');
    dom.readoutWaveF = byId('readout-wave-f');
    dom.readoutWaveLambda = byId('readout-wave-lambda');
    dom.readoutWaveProbeY = byId('readout-wave-probe-y');
    dom.readoutWaveProbeVy = byId('readout-wave-probe-vy');

    /* Module 3: Dual-Graph Compare */
    dom.compareDirBtns = Array.prototype.slice.call(document.querySelectorAll('[data-compare-dir]'));
    dom.sliderCompareV = byId('slider-compare-v');
    dom.sliderCompareT = byId('slider-compare-T');
    dom.sliderCompareA = byId('slider-compare-A');
    dom.sliderCompareXP = byId('slider-compare-xP');
    dom.sliderCompareXQ = byId('slider-compare-xQ');
    dom.valCompareV = byId('val-compare-v');
    dom.valCompareT = byId('val-compare-T');
    dom.valCompareA = byId('val-compare-A');
    dom.valCompareXP = byId('val-compare-xP');
    dom.valCompareXQ = byId('val-compare-xQ');
    dom.toggleMethodMicroshift = byId('toggle-method-microshift');
    dom.toggleMethodSameSide = byId('toggle-method-sameside');
    dom.toggleMethodSlope = byId('toggle-method-slope');
    dom.compareQBox = byId('compare-q-box');
    dom.toggleCompareQ = byId('toggle-compare-Q');
    dom.qTargetBtns = Array.prototype.slice.call(document.querySelectorAll('[data-q-target]'));
    dom.readoutCompareV = byId('readout-compare-v');
    dom.readoutCompareT = byId('readout-compare-T');
    dom.readoutCompareLambda = byId('readout-compare-lambda');
    dom.readoutCompareXP = byId('readout-compare-xP');
    dom.readoutCompareYP = byId('readout-compare-yP');
    dom.readoutCompareVyP = byId('readout-compare-vyP');
    dom.readoutCompareDirP = byId('readout-compare-dirP');
    dom.readoutComparePhaseRel = byId('readout-compare-phase-rel');

    /* Module 4: Superposition & Standing Wave */
    dom.supModeBtns = Array.prototype.slice.call(document.querySelectorAll('[data-sup-mode]'));
    dom.supPolarityBtns = Array.prototype.slice.call(document.querySelectorAll('[data-sup-polarity]'));
    dom.supOnlyBlocks = Array.prototype.slice.call(document.querySelectorAll('[data-sup-only]'));
    dom.labelSupA1 = byId('label-sup-A1');
    dom.sliderSupA1 = byId('slider-sup-A1');
    dom.sliderSupA2 = byId('slider-sup-A2');
    dom.sliderSupV = byId('slider-sup-v');
    dom.sliderSupT = byId('slider-sup-T');
    dom.valSupA1 = byId('val-sup-A1');
    dom.valSupA2 = byId('val-sup-A2');
    dom.valSupV = byId('val-sup-v');
    dom.valSupT = byId('val-sup-T');
    dom.toggleSupComponents = byId('toggle-sup-components');
    dom.toggleSupVelocity = byId('toggle-sup-velocity');
    dom.toggleSupEnvelope = byId('toggle-sup-envelope');
    dom.readoutSupPeak = byId('readout-sup-peak');
    dom.readoutSupNodes = byId('readout-sup-nodes');
    dom.readoutSupCenterY = byId('readout-sup-center-y');
    dom.readoutSupCenterVy = byId('readout-sup-center-vy');
  }

  /* ==================== Physics Computation Snapshot ==================== */

  function getActivePeriod() {
    if (state.activeTab === 'shm') {
      return Physics.computeShmDerived(state.shm).period;
    }
    if (state.activeTab === 'wave') {
      return state.wave.period;
    }
    if (state.activeTab === 'compare') {
      return state.compare.period;
    }
    return state.superposition.period;
  }

  function computeSuperpositionMetrics(supParams, t) {
    var clean = Physics.sanitizeSuperpositionParams(supParams);
    var pulseDerived = Physics.computePulseDerived(clean);
    var standingLoci = Physics.computeStandingWaveLoci(clean);

    if (clean.mode === 'standing') {
      var centerX = clean.domainLength / 2;
      var centerStanding = Physics.computeStandingWave(clean, centerX, t);
      var wt = standingLoci.omega * Physics.wrapTimeToPeriod(t, standingLoci.period);
      var peakAbsY = cleanZero(2 * standingLoci.A * Math.abs(Math.cos(wt)));

      // Pick antinode closest to center for characteristic antinode velocity
      var bestAntinodeX = standingLoci.antinodes.length > 0 ? standingLoci.antinodes[0] : centerX;
      var bestDist = Math.abs(bestAntinodeX - centerX);
      for (var ai = 1; ai < standingLoci.antinodes.length; ai += 1) {
        var d = Math.abs(standingLoci.antinodes[ai] - centerX);
        if (d < bestDist) {
          bestDist = d;
          bestAntinodeX = standingLoci.antinodes[ai];
        }
      }
      var antinodeState = Physics.computeStandingWave(clean, bestAntinodeX, t);

      return {
        mode: 'standing',
        derived: standingLoci,
        pulseDerived: pulseDerived,
        standingLoci: standingLoci,
        peakAbsY: peakAbsY,
        nodeCount: standingLoci.nodes.length,
        nodes: standingLoci.nodes,
        antinodes: standingLoci.antinodes,
        centerX: centerX,
        centerY: centerStanding.yTotal,
        centerVy: centerStanding.vy,
        characteristicX: bestAntinodeX,
        characteristicVy: antinodeState.vy
      };
    }

    var pts = Physics.samplePulseSuperposition(clean, 0, clean.domainLength, t, 241);
    var centerPulse = Physics.computePulseSuperposition(clean, pulseDerived.collisionX, t);
    var maxAbsY = Math.abs(centerPulse.yTotal);
    var maxAbsVy = Math.abs(centerPulse.vyTotal);
    var charVy = centerPulse.vyTotal;
    var charX = pulseDerived.collisionX;

    // Also probe exact cancellation velocity peaks at collisionX +/- sigma
    var extraXs = [
      pulseDerived.collisionX + pulseDerived.sigma,
      pulseDerived.collisionX - pulseDerived.sigma
    ];
    for (var ei = 0; ei < extraXs.length; ei += 1) {
      var ex = extraXs[ei];
      if (ex >= 0 && ex <= clean.domainLength) {
        var ePt = Physics.computePulseSuperposition(clean, ex, t);
        if (Math.abs(ePt.yTotal) > maxAbsY) {
          maxAbsY = Math.abs(ePt.yTotal);
        }
        if (Math.abs(ePt.vyTotal) > maxAbsVy + 1e-9) {
          maxAbsVy = Math.abs(ePt.vyTotal);
          charVy = ePt.vyTotal;
          charX = ex;
        }
      }
    }

    for (var i = 0; i < pts.length; i += 1) {
      var ay = Math.abs(pts[i].yTotal);
      if (ay > maxAbsY) {
        maxAbsY = ay;
      }
      var avy = Math.abs(pts[i].vyTotal);
      if (avy > maxAbsVy + 1e-9) {
        maxAbsVy = avy;
        charVy = pts[i].vyTotal;
        charX = pts[i].x;
      }
    }

    var sep = Math.abs(centerPulse.c1 - centerPulse.c2);
    var statusLabel;
    if (clean.polarity < 0 && sep <= 0.45 * clean.sigma) {
      statusLabel = '反向相消叠加';
    } else if (clean.polarity > 0 && sep <= 0.65 * clean.sigma) {
      statusLabel = '同向叠加增强';
    } else if (centerPulse.c1 > centerPulse.c2 + 2.0 * clean.sigma) {
      statusLabel = '独立穿行不变';
    } else {
      statusLabel = '双脉冲独立传播';
    }

    return {
      mode: 'pulses',
      derived: pulseDerived,
      pulseDerived: pulseDerived,
      standingLoci: standingLoci,
      peakAbsY: cleanZero(maxAbsY),
      nodeCount: 0,
      statusLabel: statusLabel,
      centerX: pulseDerived.collisionX,
      centerY: centerPulse.yTotal,
      centerVy: centerPulse.vyTotal,
      characteristicX: charX,
      characteristicVy: cleanZero(charVy),
      c1: centerPulse.c1,
      c2: centerPulse.c2
    };
  }

  function computeAllTelemetry() {
    var t = state.t;

    var shmState = Physics.computeShmState(state.shm, t);

    var waveDerived = Physics.computeWaveDerived(state.wave);
    var waveFront = Physics.computeWavefrontX(state.wave, t);
    var waveProbe = Physics.computeWaveParticle(state.wave, state.wave.probeX, t);
    var longProbe = Physics.computeLongitudinalParticle(state.wave, state.wave.probeX, t);
    var longLoci = Physics.computeLongitudinalLoci(state.wave, t);

    var compareDerived = Physics.computeWaveDerived(state.compare);
    var compareProbeP = Physics.computeWaveParticle(state.compare, state.compare.xP, t);
    var compareProbeQ = Physics.computeWaveParticle(state.compare, state.compare.xQ, t);
    var comparePhaseRel = Physics.computePhaseRelation(
      state.compare.xP,
      state.compare.xQ,
      compareDerived.wavelength
    );

    var supMetrics = computeSuperpositionMetrics(state.superposition, t);

    return {
      activePeriod: getActivePeriod(),
      shm: shmState,
      wave: {
        derived: waveDerived,
        wavefront: waveFront,
        probe: waveProbe,
        longitudinalProbe: longProbe,
        longitudinalLoci: longLoci
      },
      compare: {
        derived: compareDerived,
        probeP: compareProbeP,
        probeQ: compareProbeQ,
        phaseRelation: comparePhaseRel
      },
      superposition: supMetrics
    };
  }

  /* ==================== State Sanitizing Updaters ==================== */

  function sanitizeAndApplyShm(patch) {
    var merged = Object.assign({}, state.shm, patch || {});
    var clean = Physics.sanitizeShmParams(merged);
    state.shm = {
      oscillatorType: clean.oscillatorType,
      A: clean.A,
      k: clean.k,
      m: clean.m,
      phi0: clean.phi0,
      length: clean.length,
      gravity: clean.gravity,
      thetaMaxDeg: clean.thetaMaxDeg,
      showRefCircle: Boolean(merged.showRefCircle),
      showVectors: Boolean(merged.showVectors),
      showVaGraphs: Boolean(merged.showVaGraphs),
      showEnergy: Boolean(merged.showEnergy)
    };
  }

  function sanitizeAndApplyWave(patch) {
    var merged = Object.assign({}, state.wave, patch || {});
    var clean = Physics.sanitizeWaveParams(merged);
    var waveType = merged.waveType === 'longitudinal' ? 'longitudinal' : 'transverse';
    var probeX = Physics.clampParam(merged.probeX, 0, clean.domainLength, Math.min(2.0, clean.domainLength));
    state.wave = {
      waveType: waveType,
      waveMode: clean.waveMode,
      sourceInitialDir: clean.sourceInitialDir,
      direction: clean.direction,
      speed: clean.speed,
      period: clean.period,
      amplitude: clean.amplitude,
      phi0: clean.phi0,
      domainLength: clean.domainLength,
      probeX: probeX,
      showRails: Boolean(merged.showRails),
      showPhaseRuler: Boolean(merged.showPhaseRuler)
    };
  }

  function sanitizeAndApplyCompare(patch) {
    var merged = Object.assign({}, state.compare, patch || {});
    merged.waveMode = 'steady';
    var clean = Physics.sanitizeWaveParams(merged);
    var xP = Physics.clampParam(merged.xP, 0, clean.domainLength, Math.min(2.0, clean.domainLength));
    var xQ = Physics.clampParam(merged.xQ, 0, clean.domainLength, Math.min(4.0, clean.domainLength));
    state.compare = {
      direction: clean.direction,
      speed: clean.speed,
      period: clean.period,
      amplitude: clean.amplitude,
      phi0: clean.phi0,
      waveMode: 'steady',
      domainLength: clean.domainLength,
      sourceInitialDir: clean.sourceInitialDir,
      xP: xP,
      xQ: xQ,
      showMicroshift: Boolean(merged.showMicroshift),
      showSameSide: Boolean(merged.showSameSide),
      showSlope: Boolean(merged.showSlope),
      showQ: Boolean(merged.showQ)
    };
  }

  function sanitizeAndApplySuperposition(patch) {
    var merged = Object.assign({}, state.superposition, patch || {});
    var clean = Physics.sanitizeSuperpositionParams(merged);
    state.superposition = {
      mode: clean.mode,
      polarity: clean.polarity,
      A1: clean.A1,
      A2: clean.A2,
      speed: clean.speed,
      period: clean.period,
      sigma: clean.sigma,
      x10: clean.x10,
      x20: clean.x20,
      domainLength: clean.domainLength,
      showComponents: Boolean(merged.showComponents),
      showVelocity: Boolean(merged.showVelocity),
      showEnvelope: Boolean(merged.showEnvelope)
    };
  }

  /* ==================== Rendering Views & Metrics ==================== */

  function recordCanvasMetrics(canvasResults) {
    if (!Array.isArray(canvasResults)) {
      return;
    }
    var drewAny = false;
    for (var i = 0; i < canvasResults.length; i += 1) {
      var item = canvasResults[i];
      if (!item || !item.id) {
        continue;
      }
      var prev = renderMetrics.canvases[item.id] || { drawCount: 0 };
      var nextCount = item.skipped ? prev.drawCount : prev.drawCount + 1;
      if (!item.skipped) {
        drewAny = true;
      }
      renderMetrics.canvases[item.id] = {
        cssWidth: Number.isFinite(item.cssWidth) ? item.cssWidth : 0,
        cssHeight: Number.isFinite(item.cssHeight) ? item.cssHeight : 0,
        pixelWidth: Number.isFinite(item.pixelWidth) ? item.pixelWidth : 0,
        pixelHeight: Number.isFinite(item.pixelHeight) ? item.pixelHeight : 0,
        dpr: Number.isFinite(item.dpr) ? item.dpr : 1,
        drawCount: nextCount,
        skipped: Boolean(item.skipped),
        labelBoxes: Array.isArray(item.labelBoxes) ? item.labelBoxes : []
      };
    }
    if (drewAny) {
      renderMetrics.drawCount += 1;
    }
  }

  function renderActiveView() {
    var tab = state.activeTab;
    var view = Views[tab];
    if (!view || typeof view.render !== 'function') {
      return;
    }
    var layout = {
      projectionMode: state.projectionMode,
      dpr: typeof window.devicePixelRatio === 'number' && window.devicePixelRatio > 0 ? window.devicePixelRatio : 1
    };

    var canvasArg;
    if (tab === 'compare') {
      canvasArg = {
        'canvas-compare-yx': dom.canvases['canvas-compare-yx'],
        'canvas-compare-yt': dom.canvases['canvas-compare-yt']
      };
    } else if (tab === 'shm') {
      canvasArg = dom.canvases['canvas-shm'];
    } else if (tab === 'wave') {
      canvasArg = dom.canvases['canvas-wave'];
    } else {
      canvasArg = dom.canvases['canvas-superposition'];
    }

    var result = view.render(canvasArg, state, layout);
    if (result && result.canvases) {
      recordCanvasMetrics(result.canvases);
    }
  }

  /* ==================== DOM Synchronization ==================== */

  function setSegmentedActive(buttons, attrName, activeValue) {
    var targetStr = String(activeValue);
    for (var i = 0; i < buttons.length; i += 1) {
      var btn = buttons[i];
      var match = btn.getAttribute(attrName) === targetStr;
      btn.classList.toggle('is-active', match);
      btn.setAttribute('aria-pressed', match ? 'true' : 'false');
    }
  }

  function syncPresetsBar() {
    if (!dom.presetBar) {
      return;
    }
    var presets = Data.getPresetsForModule(state.activeTab);
    var html = '';
    for (var i = 0; i < presets.length; i += 1) {
      var p = presets[i];
      var isActive = state.activePresetId === p.id;
      html +=
        '<button type="button" class="preset-btn' +
        (isActive ? ' is-active' : '') +
        '" data-preset-id="' +
        MathFormat.escapeHtml(p.id) +
        '" data-testid="preset-' +
        MathFormat.escapeHtml(p.id) +
        '" aria-pressed="' +
        (isActive ? 'true' : 'false') +
        '" title="' +
        MathFormat.escapeHtml(p.description) +
        '">' +
        p.labelHtml +
        '</button>';
    }
    dom.presetBar.innerHTML = html;
  }

  var PLAY_ICON_SVG =
    '<svg class="ui-icon-sm" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">' +
    '<path d="M3.5 2.4a.75.75 0 0 1 1.13-.65l7.2 4.35a.75.75 0 0 1 0 1.29l-7.2 4.35a.75.75 0 0 1-1.13-.65V2.4z"/>' +
    '</svg>';
  var PAUSE_ICON_SVG =
    '<svg class="ui-icon-sm" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">' +
    '<rect x="3" y="2.2" width="3" height="9.6" rx="1"/>' +
    '<rect x="8" y="2.2" width="3" height="9.6" rx="1"/>' +
    '</svg>';

  function syncPlayPauseButton() {
    if (!dom.btnPlayPause) {
      return;
    }
    dom.btnPlayPause.innerHTML =
      (state.playing ? PAUSE_ICON_SVG : PLAY_ICON_SVG) +
      '<span>' +
      (state.playing ? '暂停' : '播放') +
      '</span>';
    dom.btnPlayPause.setAttribute('aria-pressed', state.playing ? 'true' : 'false');
  }

  function syncSpeedButtons() {
    setSegmentedActive(dom.speedButtons, 'data-speed', state.speed);
  }

  function syncDrawerUI() {
    var activeDrawer = state.projectionMode && drawerOpen;
    document.body.classList.toggle('drawer-open', activeDrawer);
    if (dom.drawerBackdrop) {
      dom.drawerBackdrop.hidden = !activeDrawer;
    }
    if (dom.btnDrawerToggle) {
      dom.btnDrawerToggle.setAttribute('aria-expanded', activeDrawer ? 'true' : 'false');
      var lbl = dom.btnDrawerToggle.querySelector('.drawer-toggle-label');
      if (lbl) {
        lbl.textContent = activeDrawer ? '收起控制' : '展开控制';
      }
    }
  }

  function setDrawerOpen(open) {
    drawerOpen = Boolean(open) && state.projectionMode;
    syncDrawerUI();
  }

  function syncProjectionModeUI() {
    document.body.classList.toggle('projection-mode', state.projectionMode);
    if (dom.btnProjection) {
      dom.btnProjection.setAttribute('aria-pressed', state.projectionMode ? 'true' : 'false');
    }
    if (!state.projectionMode) {
      drawerOpen = false;
    }
    syncDrawerUI();
  }

  function updateSliderFill(el) {
    if (!el) {
      return;
    }
    var min = parseFloat(el.min);
    var max = parseFloat(el.max);
    var val = parseFloat(el.value);
    if (!Number.isFinite(min) || !Number.isFinite(max) || !Number.isFinite(val) || max <= min) {
      return;
    }
    var pct = Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100));
    el.style.setProperty('--range-pct', pct.toFixed(2) + '%');
  }

  function syncAllSliderFills() {
    if (!dom.allRangeInputs) {
      return;
    }
    for (var i = 0; i < dom.allRangeInputs.length; i += 1) {
      updateSliderFill(dom.allRangeInputs[i]);
    }
  }

  function syncModuleVisibility() {
    var tab = state.activeTab;
    for (var i = 0; i < dom.tabs.length; i += 1) {
      var tBtn = dom.tabs[i];
      var isCurrent = tBtn.getAttribute('data-tab') === tab;
      tBtn.classList.toggle('is-active', isCurrent);
      tBtn.setAttribute('aria-selected', isCurrent ? 'true' : 'false');
    }

    var tabKeys = Data.TAB_ORDER;
    for (var k = 0; k < tabKeys.length; k += 1) {
      var key = tabKeys[k];
      if (dom.panels[key]) {
        dom.panels[key].hidden = key !== tab;
      }
    }

    for (var t = 0; t < dom.telemetryGroups.length; t += 1) {
      dom.telemetryGroups[t].hidden = dom.telemetryGroups[t].getAttribute('data-module') !== tab;
    }
    for (var c = 0; c < dom.controlsGroups.length; c += 1) {
      dom.controlsGroups[c].hidden = dom.controlsGroups[c].getAttribute('data-module') !== tab;
    }
    for (var g = 0; g < dom.keypointsGroups.length; g += 1) {
      dom.keypointsGroups[g].hidden = dom.keypointsGroups[g].getAttribute('data-module') !== tab;
    }

    if (dom.btnJumpCompareTable) {
      dom.btnJumpCompareTable.hidden = tab !== 'compare';
    }

    var meta = Data.MODULE_META[tab];
    if (meta) {
      if (dom.moduleTitle) {
        dom.moduleTitle.textContent = meta.title;
      }
      if (dom.moduleSubtitle) {
        dom.moduleSubtitle.textContent = meta.subtitle;
      }
    }
  }

  function syncControlsFromState() {
    /* Module 1: SHM */
    setSegmentedActive(dom.shmModeBtns, 'data-shm-mode', state.shm.oscillatorType);
    if (dom.shmSpringControls) {
      dom.shmSpringControls.hidden = state.shm.oscillatorType !== 'spring';
    }
    if (dom.shmPendulumControls) {
      dom.shmPendulumControls.hidden = state.shm.oscillatorType !== 'pendulum';
    }
    if (dom.sliderShmA) dom.sliderShmA.value = String(state.shm.A);
    if (dom.sliderShmK) dom.sliderShmK.value = String(state.shm.k);
    if (dom.sliderShmM) dom.sliderShmM.value = String(state.shm.m);
    if (dom.sliderShmL) dom.sliderShmL.value = String(state.shm.length);
    if (dom.sliderShmG) dom.sliderShmG.value = String(state.shm.gravity);
    if (dom.sliderShmTheta) dom.sliderShmTheta.value = String(state.shm.thetaMaxDeg);
    if (dom.sliderShmPhi0) dom.sliderShmPhi0.value = String(Math.min(6.28, state.shm.phi0));

    if (dom.valShmA) dom.valShmA.innerHTML = MathFormat.formatUnsigned(state.shm.A, 1, 'cm');
    if (dom.valShmK) dom.valShmK.innerHTML = MathFormat.formatUnsigned(state.shm.k, 1, 'N/m');
    if (dom.valShmM) dom.valShmM.innerHTML = MathFormat.formatUnsigned(state.shm.m, 2, 'kg');
    if (dom.valShmL) dom.valShmL.innerHTML = MathFormat.formatUnsigned(state.shm.length, 2, 'm');
    if (dom.valShmG) dom.valShmG.innerHTML = MathFormat.formatUnsigned(state.shm.gravity, 1, 'm/s^2');
    if (dom.valShmTheta) dom.valShmTheta.innerHTML = MathFormat.formatUnsigned(state.shm.thetaMaxDeg, 1, '°');
    if (dom.valShmPhi0) dom.valShmPhi0.innerHTML = MathFormat.formatPhasePi(state.shm.phi0);

    if (dom.toggleShmRefCircle) dom.toggleShmRefCircle.checked = state.shm.showRefCircle;
    if (dom.toggleShmVectors) dom.toggleShmVectors.checked = state.shm.showVectors;
    if (dom.toggleShmVaGraphs) dom.toggleShmVaGraphs.checked = state.shm.showVaGraphs;
    if (dom.toggleShmEnergy) dom.toggleShmEnergy.checked = state.shm.showEnergy;

    /* Module 2: Wave Formation */
    setSegmentedActive(dom.waveTypeBtns, 'data-wave-type', state.wave.waveType);
    setSegmentedActive(dom.waveRegimeBtns, 'data-wave-regime', state.wave.waveMode);
    if (dom.waveCausalControls) {
      dom.waveCausalControls.hidden = state.wave.waveMode !== 'causal';
    }
    setSegmentedActive(dom.waveStartBtns, 'data-start-dir', state.wave.sourceInitialDir);
    setSegmentedActive(dom.waveDirBtns, 'data-wave-dir', state.wave.direction);

    if (dom.sliderWaveV) dom.sliderWaveV.value = String(state.wave.speed);
    if (dom.sliderWaveT) dom.sliderWaveT.value = String(state.wave.period);
    if (dom.sliderWaveA) dom.sliderWaveA.value = String(state.wave.amplitude);
    if (dom.sliderWaveProbeX) dom.sliderWaveProbeX.value = String(state.wave.probeX);

    if (dom.valWaveV) dom.valWaveV.innerHTML = MathFormat.formatUnsigned(state.wave.speed, 1, 'm/s');
    if (dom.valWaveT) dom.valWaveT.innerHTML = MathFormat.formatUnsigned(state.wave.period, 1, 's');
    if (dom.valWaveA) dom.valWaveA.innerHTML = MathFormat.formatUnsigned(state.wave.amplitude, 1, 'cm');
    if (dom.valWaveProbeX) dom.valWaveProbeX.innerHTML = MathFormat.formatUnsigned(state.wave.probeX, 2, 'm');

    if (dom.toggleWaveRails) dom.toggleWaveRails.checked = state.wave.showRails;
    if (dom.toggleWavePhaseRuler) dom.toggleWavePhaseRuler.checked = state.wave.showPhaseRuler;

    /* Module 3: Dual-Graph Compare */
    setSegmentedActive(dom.compareDirBtns, 'data-compare-dir', state.compare.direction);
    if (dom.sliderCompareV) dom.sliderCompareV.value = String(state.compare.speed);
    if (dom.sliderCompareT) dom.sliderCompareT.value = String(state.compare.period);
    if (dom.sliderCompareA) dom.sliderCompareA.value = String(state.compare.amplitude);
    if (dom.sliderCompareXP) dom.sliderCompareXP.value = String(state.compare.xP);
    if (dom.sliderCompareXQ) dom.sliderCompareXQ.value = String(state.compare.xQ);

    if (dom.valCompareV) dom.valCompareV.innerHTML = MathFormat.formatUnsigned(state.compare.speed, 1, 'm/s');
    if (dom.valCompareT) dom.valCompareT.innerHTML = MathFormat.formatUnsigned(state.compare.period, 1, 's');
    if (dom.valCompareA) dom.valCompareA.innerHTML = MathFormat.formatUnsigned(state.compare.amplitude, 1, 'cm');
    if (dom.valCompareXP) dom.valCompareXP.innerHTML = MathFormat.formatUnsigned(state.compare.xP, 2, 'm');
    if (dom.valCompareXQ) dom.valCompareXQ.innerHTML = MathFormat.formatUnsigned(state.compare.xQ, 2, 'm');

    if (dom.toggleMethodMicroshift) dom.toggleMethodMicroshift.checked = state.compare.showMicroshift;
    if (dom.toggleMethodSameSide) dom.toggleMethodSameSide.checked = state.compare.showSameSide;
    if (dom.toggleMethodSlope) dom.toggleMethodSlope.checked = state.compare.showSlope;
    if (dom.toggleCompareQ) dom.toggleCompareQ.checked = state.compare.showQ;
    if (dom.compareQBox) {
      dom.compareQBox.classList.toggle('is-muted', !state.compare.showQ);
    }

    /* Module 4: Superposition & Standing Wave */
    setSegmentedActive(dom.supModeBtns, 'data-sup-mode', state.superposition.mode);
    setSegmentedActive(dom.supPolarityBtns, 'data-sup-polarity', state.superposition.polarity);
    for (var s = 0; s < dom.supOnlyBlocks.length; s += 1) {
      var blk = dom.supOnlyBlocks[s];
      blk.hidden = blk.getAttribute('data-sup-only') !== state.superposition.mode;
    }
    if (dom.labelSupA1) {
      dom.labelSupA1.innerHTML =
        state.superposition.mode === 'standing'
          ? '单列波振幅 ' + MathFormat.sym('A')
          : '脉冲 1 振幅 ' + MathFormat.sym('A', '1');
    }

    if (dom.sliderSupA1) dom.sliderSupA1.value = String(state.superposition.A1);
    if (dom.sliderSupA2) dom.sliderSupA2.value = String(state.superposition.A2);
    if (dom.sliderSupV) dom.sliderSupV.value = String(state.superposition.speed);
    if (dom.sliderSupT) dom.sliderSupT.value = String(state.superposition.period);

    if (dom.valSupA1) dom.valSupA1.innerHTML = MathFormat.formatUnsigned(state.superposition.A1, 1, 'cm');
    if (dom.valSupA2) dom.valSupA2.innerHTML = MathFormat.formatUnsigned(state.superposition.A2, 1, 'cm');
    if (dom.valSupV) dom.valSupV.innerHTML = MathFormat.formatUnsigned(state.superposition.speed, 1, 'm/s');
    if (dom.valSupT) dom.valSupT.innerHTML = MathFormat.formatUnsigned(state.superposition.period, 1, 's');

    if (dom.toggleSupComponents) dom.toggleSupComponents.checked = state.superposition.showComponents;
    if (dom.toggleSupVelocity) dom.toggleSupVelocity.checked = state.superposition.showVelocity;
    if (dom.toggleSupEnvelope) dom.toggleSupEnvelope.checked = state.superposition.showEnvelope;

    syncAllSliderFills();
    syncPlayPauseButton();
    syncSpeedButtons();
    syncProjectionModeUI();
  }

  function syncTelemetryDOM(computed) {
    if (dom.readoutTime) {
      dom.readoutTime.innerHTML = MathFormat.formatTimeReadout(state.t, computed.activePeriod);
    }

    /* Live Formula Strip */
    if (dom.liveFormula) {
      if (state.activeTab === 'shm') {
        dom.liveFormula.innerHTML = MathFormat.formatShmEquation(state.shm, computed.shm);
      } else if (state.activeTab === 'wave') {
        dom.liveFormula.innerHTML = MathFormat.formatWaveEquation(state.wave, computed.wave.derived);
      } else if (state.activeTab === 'compare') {
        dom.liveFormula.innerHTML = MathFormat.formatCompareEquation(
          state.compare,
          computed.compare.derived,
          { x: state.compare.xP }
        );
      } else {
        dom.liveFormula.innerHTML = MathFormat.formatSuperpositionEquation(
          state.superposition,
          computed.superposition.derived
        );
      }
    }

    /* Module 1 Readouts */
    var shm = computed.shm;
    if (dom.readoutShmX) dom.readoutShmX.innerHTML = MathFormat.formatSigned(shm.x, 2, 'cm');
    if (dom.readoutShmV) dom.readoutShmV.innerHTML = MathFormat.formatSigned(shm.v, 2, 'cm/s');
    if (dom.readoutShmA) dom.readoutShmA.innerHTML = MathFormat.formatSigned(shm.a, 2, 'm/s^2');
    if (dom.readoutShmF) dom.readoutShmF.innerHTML = MathFormat.formatSigned(shm.F, 2, 'N');
    if (dom.readoutShmT) dom.readoutShmT.innerHTML = MathFormat.formatUnsigned(shm.period, 2, 's');
    if (dom.readoutShmEk) dom.readoutShmEk.innerHTML = MathFormat.formatUnsigned(shm.Ek, 4, 'J');
    if (dom.readoutShmEp) dom.readoutShmEp.innerHTML = MathFormat.formatUnsigned(shm.Ep, 4, 'J');
    if (dom.readoutShmEtotal) dom.readoutShmEtotal.innerHTML = MathFormat.formatUnsigned(shm.Etotal, 4, 'J');
    if (dom.readoutShmState) dom.readoutShmState.textContent = MathFormat.formatMotionStateLabel(shm.motionState);

    /* Module 2 Readouts */
    var wd = computed.wave.derived;
    var wp = computed.wave.probe;
    var lp = computed.wave.longitudinalProbe;
    if (dom.readoutWaveV) dom.readoutWaveV.innerHTML = MathFormat.formatUnsigned(wd.speed, 2, 'm/s');
    if (dom.readoutWaveT) dom.readoutWaveT.innerHTML = MathFormat.formatUnsigned(wd.period, 2, 's');
    if (dom.readoutWaveF) dom.readoutWaveF.innerHTML = MathFormat.formatUnsigned(wd.freq, 2, 'Hz');
    if (dom.readoutWaveLambda) dom.readoutWaveLambda.innerHTML = MathFormat.formatUnsigned(wd.wavelength, 2, 'm');
    if (state.wave.waveType === 'longitudinal') {
      if (dom.readoutWaveProbeY) dom.readoutWaveProbeY.innerHTML = MathFormat.formatSigned(lp.dx * 100, 2, 'cm');
      if (dom.readoutWaveProbeVy) dom.readoutWaveProbeVy.innerHTML = MathFormat.formatSigned(lp.vx * 100, 2, 'cm/s');
    } else {
      if (dom.readoutWaveProbeY) dom.readoutWaveProbeY.innerHTML = MathFormat.formatSigned(wp.y, 2, 'cm');
      if (dom.readoutWaveProbeVy) dom.readoutWaveProbeVy.innerHTML = MathFormat.formatSigned(wp.vy, 2, 'cm/s');
    }

    /* Module 3 Readouts */
    var cd = computed.compare.derived;
    var cp = computed.compare.probeP;
    if (dom.readoutCompareV) dom.readoutCompareV.innerHTML = MathFormat.formatUnsigned(cd.speed, 2, 'm/s');
    if (dom.readoutCompareT) dom.readoutCompareT.innerHTML = MathFormat.formatUnsigned(cd.period, 2, 's');
    if (dom.readoutCompareLambda) dom.readoutCompareLambda.innerHTML = MathFormat.formatUnsigned(cd.wavelength, 2, 'm');
    if (dom.readoutCompareXP) dom.readoutCompareXP.innerHTML = MathFormat.formatUnsigned(state.compare.xP, 2, 'm');
    if (dom.readoutCompareYP) dom.readoutCompareYP.innerHTML = MathFormat.formatSigned(cp.y, 2, 'cm');
    if (dom.readoutCompareVyP) dom.readoutCompareVyP.innerHTML = MathFormat.formatSigned(cp.vy, 2, 'cm/s');
    if (dom.readoutCompareDirP) {
      dom.readoutCompareDirP.textContent = MathFormat.formatWaveDirLabel(cp.motionDirection, cp.active);
    }
    if (dom.readoutComparePhaseRel) {
      dom.readoutComparePhaseRel.innerHTML = MathFormat.formatPhaseRelLabel(
        computed.compare.phaseRelation,
        state.compare.showQ
      );
    }

    /* Module 4 Readouts */
    var sup = computed.superposition;
    if (dom.readoutSupPeak) dom.readoutSupPeak.innerHTML = MathFormat.formatUnsigned(sup.peakAbsY, 2, 'cm');
    if (dom.readoutSupNodes) {
      if (sup.mode === 'standing') {
        dom.readoutSupNodes.innerHTML =
          '波节 <span class="num">' +
          sup.nodeCount +
          '</span> 个（间距 <span class="num">' +
          sup.standingLoci.halfWavelength.toFixed(2) +
          '</span> ' +
          MathFormat.unit('m') +
          '）';
      } else {
        dom.readoutSupNodes.textContent = sup.statusLabel;
      }
    }
    if (dom.readoutSupCenterY) dom.readoutSupCenterY.innerHTML = MathFormat.formatSigned(sup.centerY, 2, 'cm');
    if (dom.readoutSupCenterVy) {
      dom.readoutSupCenterVy.innerHTML = MathFormat.formatSigned(sup.centerVy, 2, 'cm/s');
    }
  }

  function updateUIAndRender(syncControls) {
    if (syncControls) {
      syncControlsFromState();
    }
    var computed = computeAllTelemetry();
    syncTelemetryDOM(computed);
    renderActiveView();
    return computed;
  }

  /* ==================== Quiz Rendering & Interaction ==================== */

  function renderQuizSection() {
    if (!dom.quizGrid) {
      return;
    }
    var quizzes = Data.QUIZZES;
    var html = '';
    for (var i = 0; i < quizzes.length; i += 1) {
      var q = quizzes[i];
      html += '<article class="quiz-card" data-quiz-card="' + q.id + '" data-testid="quiz-card-' + q.id + '">';
      html += '<p class="quiz-stem">' + q.id + '. ' + q.stemHtml + '</p>';
      html += '<div class="quiz-options">';
      for (var j = 0; j < q.options.length; j += 1) {
        var opt = q.options[j];
        html +=
          '<button type="button" class="quiz-option" data-quiz-id="' +
          q.id +
          '" data-option="' +
          opt.key +
          '" data-testid="quiz-opt-' +
          q.id +
          '-' +
          opt.key +
          '">' +
          opt.key +
          '. ' +
          opt.html +
          '</button>';
      }
      html += '</div>';
      html += '<div class="quiz-feedback" id="quiz-feedback-' + q.id + '" data-testid="quiz-feedback-' + q.id + '" hidden></div>';
      html +=
        '<div class="quiz-actions">' +
        '<button type="button" class="quiz-verify-btn" data-quiz-verify="' +
        q.id +
        '" data-testid="quiz-verify-' +
        q.id +
        '">在动画中验证</button>' +
        '</div>';
      html += '</article>';
    }
    dom.quizGrid.innerHTML = html;
  }

  function handleQuizOptionClick(quizId, selectedKey) {
    var quiz = Data.getQuizById(quizId);
    if (!quiz) {
      return;
    }
    quizAnswers[quiz.id] = selectedKey;
    var isCorrect = selectedKey === quiz.answer;
    var card = dom.quizGrid ? dom.quizGrid.querySelector('[data-quiz-card="' + quiz.id + '"]') : null;
    if (!card) {
      return;
    }

    var optBtns = card.querySelectorAll('.quiz-option');
    for (var i = 0; i < optBtns.length; i += 1) {
      var btn = optBtns[i];
      var key = btn.getAttribute('data-option');
      btn.classList.remove('is-correct', 'is-wrong');
      if (key === quiz.answer) {
        btn.classList.add('is-correct');
      } else if (key === selectedKey) {
        btn.classList.add('is-wrong');
      }
      btn.setAttribute('aria-pressed', key === selectedKey ? 'true' : 'false');
    }

    var fb = card.querySelector('[data-testid="quiz-feedback-' + quiz.id + '"]');
    if (fb) {
      fb.hidden = false;
      fb.classList.remove('is-correct', 'is-wrong');
      fb.classList.add(isCorrect ? 'is-correct' : 'is-wrong');
      var prefix = isCorrect
        ? '<strong>回答正确：</strong>'
        : '<strong>解析提示（正确答案为 ' + quiz.answer + '）：</strong>';
      fb.innerHTML = prefix + quiz.explanationHtml;
    }
  }

  function applyConfigToTab(tabId, modulePatch, tVal, playingVal, presetId) {
    if (!VALID_TABS[tabId]) {
      return;
    }
    state.activeTab = tabId;
    state.activePresetId = presetId || null;

    if (tabId === 'shm') {
      sanitizeAndApplyShm(modulePatch);
    } else if (tabId === 'wave') {
      sanitizeAndApplyWave(modulePatch);
    } else if (tabId === 'compare') {
      sanitizeAndApplyCompare(modulePatch);
    } else if (tabId === 'superposition') {
      sanitizeAndApplySuperposition(modulePatch);
    }

    var finiteT = Physics.toFiniteNumber(tVal);
    if (finiteT !== null) {
      state.t = cleanZero(finiteT);
    }
    if (typeof playingVal === 'boolean') {
      state.playing = playingVal;
    }

    syncModuleVisibility();
    syncPresetsBar();
    updateUIAndRender(true);
    ensureAnimationLoop();
  }

  function handleQuizVerifyClick(quizId) {
    var quiz = Data.getQuizById(quizId);
    if (!quiz || !quiz.verifyConfig) {
      return;
    }
    var cfg = quiz.verifyConfig;
    applyConfigToTab(cfg.tab, cfg.state, cfg.t, cfg.playing, null);
    if (dom.stageColumn && typeof dom.stageColumn.scrollIntoView === 'function') {
      dom.stageColumn.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  /* ==================== Core Actions ==================== */

  function getPulseLoopDuration(supParams) {
    var clean = Physics.sanitizeSuperpositionParams(supParams);
    var spd = Math.max(clean.speed, 0.1);
    var tExit1 = (clean.domainLength + 2.4 * clean.sigma - clean.x10) / spd;
    var tExit2 = (clean.x20 + 2.4 * clean.sigma) / spd;
    return Math.max(2.0, Math.max(tExit1, tExit2) + 0.3);
  }

  function ensureVisiblePulseTime() {
    if (state.superposition.mode !== 'pulses') {
      return;
    }
    var clean = Physics.sanitizeSuperpositionParams(state.superposition);
    var spd = Math.max(clean.speed, 0.1);
    var tVisibleEnd = Math.max(
      (clean.domainLength - clean.x10) / spd,
      clean.x20 / spd
    ) - 0.35;
    if (!Number.isFinite(state.t) || state.t < 0 || state.t > tVisibleEnd) {
      var targetT = Math.min(0.45, Math.max(0.25, ((clean.x20 - clean.x10) / (2 * spd)) * 0.28));
      state.t = cleanZero(Math.round(targetT * 100) / 100);
    }
  }

  function setTab(tabId) {
    if (!VALID_TABS[tabId]) {
      return getStateSnapshot();
    }
    if (state.activeTab !== tabId) {
      state.activeTab = tabId;
      state.activePresetId = null;
      if (tabId === 'superposition') {
        ensureVisiblePulseTime();
      }
      syncModuleVisibility();
      syncPresetsBar();
    }
    updateUIAndRender(true);
    return getStateSnapshot();
  }

  function pause() {
    state.playing = false;
    lastFrameTs = null;
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    syncPlayPauseButton();
    return getStateSnapshot();
  }

  function play() {
    state.playing = true;
    lastFrameTs = null;
    syncPlayPauseButton();
    ensureAnimationLoop();
    return getStateSnapshot();
  }

  function togglePlayPause() {
    return state.playing ? pause() : play();
  }

  function setTime(tVal) {
    var finite = Physics.toFiniteNumber(tVal);
    if (finite === null) {
      return getStateSnapshot();
    }
    state.t = cleanZero(Math.max(0, finite));
    updateUIAndRender(false);
    return getStateSnapshot();
  }

  function step(dt) {
    var finite = Physics.toFiniteNumber(dt);
    if (finite === null) {
      return getStateSnapshot();
    }
    state.t = cleanZero(Math.max(0, state.t + finite));
    updateUIAndRender(false);
    return getStateSnapshot();
  }

  function stepBySixteenth(dirSign) {
    pause();
    var period = getActivePeriod();
    var dt = (period / 16) * (dirSign < 0 ? -1 : 1);
    var nextT = state.t + dt;
    if (dirSign < 0 && nextT < 0) {
      nextT = 0;
    }
    state.t = cleanZero(nextT);
    updateUIAndRender(false);
  }

  function jumpToFraction(fraction) {
    pause();
    var f = Physics.toFiniteNumber(fraction);
    if (f === null) {
      return;
    }
    var period = getActivePeriod();
    state.t = cleanZero(Math.max(0, f * period));
    updateUIAndRender(false);
  }

  function setSpeed(rawSpeed) {
    var s = Physics.toFiniteNumber(rawSpeed);
    if (s === null) {
      return;
    }
    var matched = 1;
    for (var i = 0; i < ALLOWED_SPEEDS.length; i += 1) {
      if (Math.abs(ALLOWED_SPEEDS[i] - s) < 1e-6) {
        matched = ALLOWED_SPEEDS[i];
        break;
      }
    }
    state.speed = matched;
    syncSpeedButtons();
  }

  function resetCurrentModule() {
    pause();
    state.t = 0;
    state.speed = 1;
    state.activePresetId = null;

    if (state.activeTab === 'shm') {
      state.shm = createDefaultShmState();
    } else if (state.activeTab === 'wave') {
      state.wave = createDefaultWaveState();
    } else if (state.activeTab === 'compare') {
      state.compare = createDefaultCompareState();
    } else if (state.activeTab === 'superposition') {
      state.superposition = createDefaultSuperpositionState();
    }

    syncPresetsBar();
    updateUIAndRender(true);
    return getStateSnapshot();
  }

  function setProjectionMode(enabled) {
    state.projectionMode = Boolean(enabled);
    syncProjectionModeUI();
    updateUIAndRender(false);
    scheduleResizeRender();
  }

  function setShortcutsPopoverOpen(open) {
    if (!dom.shortcutsPopover || !dom.btnShortcuts) {
      return;
    }
    var isOpen = Boolean(open);
    dom.shortcutsPopover.hidden = !isOpen;
    dom.btnShortcuts.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  }

  /* ==================== Animation Loop & Resize ==================== */

  function onAnimationFrame(ts) {
    rafId = null;
    if (!state.playing) {
      lastFrameTs = null;
      return;
    }
    if (lastFrameTs !== null) {
      var dtSec = (ts - lastFrameTs) / 1000;
      if (Number.isFinite(dtSec) && dtSec > 0) {
        var clampedDt = Math.min(0.05, dtSec);
        var nextT = state.t + clampedDt * state.speed;
        if (state.activeTab === 'superposition' && state.superposition.mode === 'pulses') {
          var loopT = getPulseLoopDuration(state.superposition);
          if (nextT >= loopT) {
            nextT = nextT % loopT;
          }
        }
        state.t = cleanZero(nextT);
        updateUIAndRender(false);
      }
    }
    lastFrameTs = ts;
    rafId = window.requestAnimationFrame(onAnimationFrame);
  }

  function ensureAnimationLoop() {
    if (state.playing && rafId === null) {
      lastFrameTs = null;
      rafId = window.requestAnimationFrame(onAnimationFrame);
    }
  }

  function scheduleResizeRender() {
    if (resizeRafId !== null) {
      return;
    }
    resizeRafId = window.requestAnimationFrame(function () {
      resizeRafId = null;
      renderActiveView();
    });
  }

  function setupResizeObserver() {
    if (typeof window.ResizeObserver === 'function') {
      var observer = new window.ResizeObserver(function () {
        renderActiveView();
      });
      var targets = document.querySelectorAll('.canvas-wrap, .canvas-wrap-dual, .stage-viewport');
      for (var i = 0; i < targets.length; i += 1) {
        observer.observe(targets[i]);
      }
    }

    window.addEventListener('resize', function () {
      renderActiveView();
      scheduleResizeRender();
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        lastFrameTs = null;
      } else {
        lastFrameTs = null;
        renderActiveView();
      }
    });
  }

  /* ==================== Pointer Interaction Binding ==================== */

  var pointerActions = {
    pause: function () {
      pause();
    },
    setTime: function (tVal) {
      setTime(tVal);
    },
    updateShm: function (patch) {
      state.activePresetId = null;
      sanitizeAndApplyShm(patch);
      syncPresetsBar();
      updateUIAndRender(true);
    },
    updateWave: function (patch) {
      state.activePresetId = null;
      sanitizeAndApplyWave(patch);
      syncPresetsBar();
      updateUIAndRender(true);
    },
    updateCompare: function (patch) {
      state.activePresetId = null;
      sanitizeAndApplyCompare(patch);
      syncPresetsBar();
      updateUIAndRender(true);
    },
    updateSuperposition: function () {
      renderActiveView();
    },
    requestRender: function () {
      renderActiveView();
    }
  };

  function bindCanvasPointer(canvasEl, tabId) {
    if (!canvasEl) {
      return;
    }
    var events = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'pointerleave'];
    for (var i = 0; i < events.length; i += 1) {
      (function (evtName) {
        canvasEl.addEventListener(evtName, function (e) {
          if (state.activeTab !== tabId) {
            return;
          }
          var view = Views[tabId];
          if (!view || typeof view.handlePointer !== 'function') {
            return;
          }
          var rect = canvasEl.getBoundingClientRect();
          var cssX = e.clientX - rect.left;
          var cssY = e.clientY - rect.top;
          var res = view.handlePointer(evtName, canvasEl.id, cssX, cssY, state, pointerActions);
          if (res && typeof res.cursor === 'string') {
            canvasEl.style.cursor = res.cursor;
          }
          if (evtName === 'pointerdown' && res && res.handled) {
            e.preventDefault();
            if (typeof canvasEl.setPointerCapture === 'function' && Number.isFinite(e.pointerId)) {
              canvasEl.setPointerCapture(e.pointerId);
            }
          } else if (
            (evtName === 'pointerup' || evtName === 'pointercancel') &&
            typeof canvasEl.hasPointerCapture === 'function' &&
            Number.isFinite(e.pointerId) &&
            canvasEl.hasPointerCapture(e.pointerId)
          ) {
            canvasEl.releasePointerCapture(e.pointerId);
          }
        });
      })(events[i]);
    }
  }

  /* ==================== Event Wiring ==================== */

  function bindEvents() {
    /* Tabs */
    for (var i = 0; i < dom.tabs.length; i += 1) {
      dom.tabs[i].addEventListener('click', function () {
        setTab(this.getAttribute('data-tab'));
      });
    }

    /* Projection mode, drawer & shortcuts help */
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
      dom.btnDrawerClose.addEventListener('click', function () {
        setDrawerOpen(false);
      });
    }
    if (dom.drawerBackdrop) {
      dom.drawerBackdrop.addEventListener('click', function () {
        setDrawerOpen(false);
      });
    }
    if (dom.btnJumpCompareTable) {
      dom.btnJumpCompareTable.addEventListener('click', function () {
        if (dom.deepeningDrawer) {
          dom.deepeningDrawer.open = true;
        }
        var target = dom.compareTableHeading || dom.deepeningDrawer;
        if (target && typeof target.scrollIntoView === 'function') {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }
    if (dom.btnShortcuts) {
      dom.btnShortcuts.addEventListener('click', function (e) {
        e.stopPropagation();
        var currentlyOpen = dom.shortcutsPopover && !dom.shortcutsPopover.hidden;
        setShortcutsPopoverOpen(!currentlyOpen);
      });
    }
    document.addEventListener('click', function (e) {
      if (!dom.shortcutsPopover || dom.shortcutsPopover.hidden) {
        return;
      }
      if (
        !dom.shortcutsPopover.contains(e.target) &&
        (!dom.btnShortcuts || !dom.btnShortcuts.contains(e.target))
      ) {
        setShortcutsPopoverOpen(false);
      }
    });

    /* Global transport */
    if (dom.btnPlayPause) {
      dom.btnPlayPause.addEventListener('click', function () {
        togglePlayPause();
      });
    }
    if (dom.btnStepBack) {
      dom.btnStepBack.addEventListener('click', function () {
        stepBySixteenth(-1);
      });
    }
    if (dom.btnStepForward) {
      dom.btnStepForward.addEventListener('click', function () {
        stepBySixteenth(1);
      });
    }
    if (dom.btnReset) {
      dom.btnReset.addEventListener('click', function () {
        resetCurrentModule();
      });
    }
    for (var j = 0; j < dom.jumpButtons.length; j += 1) {
      dom.jumpButtons[j].addEventListener('click', function () {
        jumpToFraction(Number(this.getAttribute('data-jump')));
      });
    }
    for (var s = 0; s < dom.speedButtons.length; s += 1) {
      dom.speedButtons[s].addEventListener('click', function () {
        setSpeed(Number(this.getAttribute('data-speed')));
      });
    }

    /* Presets bar (event delegation) */
    if (dom.presetBar) {
      dom.presetBar.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('[data-preset-id]') : null;
        if (!btn) {
          return;
        }
        var preset = Data.getPresetById(btn.getAttribute('data-preset-id'));
        if (!preset) {
          return;
        }
        applyConfigToTab(preset.module, preset.state, preset.t, preset.playing, preset.id);
      });
    }

    /* Quiz section (event delegation) */
    if (dom.quizGrid) {
      dom.quizGrid.addEventListener('click', function (e) {
        var target = e.target;
        if (!target || !target.closest) {
          return;
        }
        var optBtn = target.closest('[data-quiz-id][data-option]');
        if (optBtn) {
          handleQuizOptionClick(optBtn.getAttribute('data-quiz-id'), optBtn.getAttribute('data-option'));
          return;
        }
        var verifyBtn = target.closest('[data-quiz-verify]');
        if (verifyBtn) {
          handleQuizVerifyClick(verifyBtn.getAttribute('data-quiz-verify'));
        }
      });
    }

    /* ---- Module 1: SHM ---- */
    for (var sm = 0; sm < dom.shmModeBtns.length; sm += 1) {
      dom.shmModeBtns[sm].addEventListener('click', function () {
        state.activePresetId = null;
        sanitizeAndApplyShm({ oscillatorType: this.getAttribute('data-shm-mode') });
        syncPresetsBar();
        updateUIAndRender(true);
      });
    }

    function bindShmSlider(el, key) {
      if (!el) return;
      var handler = function () {
        state.activePresetId = null;
        var patch = {};
        patch[key] = el.value;
        sanitizeAndApplyShm(patch);
        syncPresetsBar();
        updateUIAndRender(true);
      };
      el.addEventListener('input', handler);
      el.addEventListener('change', handler);
    }

    bindShmSlider(dom.sliderShmA, 'A');
    bindShmSlider(dom.sliderShmK, 'k');
    bindShmSlider(dom.sliderShmM, 'm');
    bindShmSlider(dom.sliderShmL, 'length');
    bindShmSlider(dom.sliderShmG, 'gravity');
    bindShmSlider(dom.sliderShmTheta, 'thetaMaxDeg');
    bindShmSlider(dom.sliderShmPhi0, 'phi0');

    var phiMap = {
      '0': 0,
      'pi/2': Math.PI / 2,
      pi: Math.PI,
      '3pi/2': (3 * Math.PI) / 2
    };
    for (var pb = 0; pb < dom.phiButtons.length; pb += 1) {
      dom.phiButtons[pb].addEventListener('click', function () {
        var token = this.getAttribute('data-phi0');
        var rad = Object.prototype.hasOwnProperty.call(phiMap, token) ? phiMap[token] : 0;
        state.activePresetId = null;
        sanitizeAndApplyShm({ phi0: rad });
        syncPresetsBar();
        updateUIAndRender(true);
      });
    }

    function bindShmToggle(el, key) {
      if (!el) return;
      el.addEventListener('change', function () {
        var patch = {};
        patch[key] = Boolean(el.checked);
        sanitizeAndApplyShm(patch);
        updateUIAndRender(true);
      });
    }
    bindShmToggle(dom.toggleShmRefCircle, 'showRefCircle');
    bindShmToggle(dom.toggleShmVectors, 'showVectors');
    bindShmToggle(dom.toggleShmVaGraphs, 'showVaGraphs');
    bindShmToggle(dom.toggleShmEnergy, 'showEnergy');

    /* ---- Module 2: Wave Formation ---- */
    for (var wt = 0; wt < dom.waveTypeBtns.length; wt += 1) {
      dom.waveTypeBtns[wt].addEventListener('click', function () {
        state.activePresetId = null;
        sanitizeAndApplyWave({ waveType: this.getAttribute('data-wave-type') });
        syncPresetsBar();
        updateUIAndRender(true);
      });
    }
    for (var wr = 0; wr < dom.waveRegimeBtns.length; wr += 1) {
      dom.waveRegimeBtns[wr].addEventListener('click', function () {
        state.activePresetId = null;
        sanitizeAndApplyWave({ waveMode: this.getAttribute('data-wave-regime') });
        syncPresetsBar();
        updateUIAndRender(true);
      });
    }
    for (var ws = 0; ws < dom.waveStartBtns.length; ws += 1) {
      dom.waveStartBtns[ws].addEventListener('click', function () {
        state.activePresetId = null;
        sanitizeAndApplyWave({ sourceInitialDir: Number(this.getAttribute('data-start-dir')) });
        syncPresetsBar();
        updateUIAndRender(true);
      });
    }
    for (var wd = 0; wd < dom.waveDirBtns.length; wd += 1) {
      dom.waveDirBtns[wd].addEventListener('click', function () {
        state.activePresetId = null;
        sanitizeAndApplyWave({ direction: Number(this.getAttribute('data-wave-dir')) });
        syncPresetsBar();
        updateUIAndRender(true);
      });
    }

    function bindWaveSlider(el, key) {
      if (!el) return;
      var handler = function () {
        state.activePresetId = null;
        var patch = {};
        patch[key] = el.value;
        sanitizeAndApplyWave(patch);
        syncPresetsBar();
        updateUIAndRender(true);
      };
      el.addEventListener('input', handler);
      el.addEventListener('change', handler);
    }
    bindWaveSlider(dom.sliderWaveV, 'speed');
    bindWaveSlider(dom.sliderWaveT, 'period');
    bindWaveSlider(dom.sliderWaveA, 'amplitude');
    bindWaveSlider(dom.sliderWaveProbeX, 'probeX');

    function bindWaveToggle(el, key) {
      if (!el) return;
      el.addEventListener('change', function () {
        var patch = {};
        patch[key] = Boolean(el.checked);
        sanitizeAndApplyWave(patch);
        updateUIAndRender(true);
      });
    }
    bindWaveToggle(dom.toggleWaveRails, 'showRails');
    bindWaveToggle(dom.toggleWavePhaseRuler, 'showPhaseRuler');

    /* ---- Module 3: Dual-Graph Compare ---- */
    for (var cd = 0; cd < dom.compareDirBtns.length; cd += 1) {
      dom.compareDirBtns[cd].addEventListener('click', function () {
        var desiredDir = Number(this.getAttribute('data-compare-dir')) < 0 ? -1 : 1;
        if (desiredDir === state.compare.direction) {
          return;
        }
        state.activePresetId = null;
        var flipped = Physics.flipWaveDirectionKeepSnapshot(state.compare, state.t);
        sanitizeAndApplyCompare({
          direction: flipped.direction,
          phi0: flipped.phi0
        });
        syncPresetsBar();
        updateUIAndRender(true);
      });
    }

    function bindCompareSlider(el, key) {
      if (!el) return;
      var handler = function () {
        state.activePresetId = null;
        var patch = {};
        patch[key] = el.value;
        sanitizeAndApplyCompare(patch);
        syncPresetsBar();
        updateUIAndRender(true);
      };
      el.addEventListener('input', handler);
      el.addEventListener('change', handler);
    }
    bindCompareSlider(dom.sliderCompareV, 'speed');
    bindCompareSlider(dom.sliderCompareT, 'period');
    bindCompareSlider(dom.sliderCompareA, 'amplitude');
    bindCompareSlider(dom.sliderCompareXP, 'xP');
    bindCompareSlider(dom.sliderCompareXQ, 'xQ');

    function bindCompareToggle(el, key) {
      if (!el) return;
      el.addEventListener('change', function () {
        var patch = {};
        patch[key] = Boolean(el.checked);
        sanitizeAndApplyCompare(patch);
        updateUIAndRender(true);
      });
    }
    bindCompareToggle(dom.toggleMethodMicroshift, 'showMicroshift');
    bindCompareToggle(dom.toggleMethodSameSide, 'showSameSide');
    bindCompareToggle(dom.toggleMethodSlope, 'showSlope');
    bindCompareToggle(dom.toggleCompareQ, 'showQ');

    for (var qb = 0; qb < dom.qTargetBtns.length; qb += 1) {
      dom.qTargetBtns[qb].addEventListener('click', function () {
        var targetType = this.getAttribute('data-q-target');
        var wavelength = state.compare.speed * state.compare.period;
        var targetXQ = Physics.computeTargetQPosition(
          state.compare.xP,
          wavelength,
          targetType,
          state.compare.domainLength
        );
        state.activePresetId = null;
        sanitizeAndApplyCompare({
          showQ: true,
          xQ: targetXQ
        });
        syncPresetsBar();
        updateUIAndRender(true);
      });
    }

    /* ---- Module 4: Superposition & Standing Wave ---- */
    for (var m4 = 0; m4 < dom.supModeBtns.length; m4 += 1) {
      dom.supModeBtns[m4].addEventListener('click', function () {
        state.activePresetId = null;
        var nextMode = this.getAttribute('data-sup-mode');
        sanitizeAndApplySuperposition({ mode: nextMode });
        if (nextMode === 'pulses') {
          ensureVisiblePulseTime();
        }
        syncPresetsBar();
        updateUIAndRender(true);
      });
    }
    for (var p4 = 0; p4 < dom.supPolarityBtns.length; p4 += 1) {
      dom.supPolarityBtns[p4].addEventListener('click', function () {
        state.activePresetId = null;
        sanitizeAndApplySuperposition({ polarity: Number(this.getAttribute('data-sup-polarity')) });
        syncPresetsBar();
        updateUIAndRender(true);
      });
    }

    function bindSupSlider(el, key) {
      if (!el) return;
      var handler = function () {
        state.activePresetId = null;
        var patch = {};
        patch[key] = el.value;
        sanitizeAndApplySuperposition(patch);
        syncPresetsBar();
        updateUIAndRender(true);
      };
      el.addEventListener('input', handler);
      el.addEventListener('change', handler);
    }
    bindSupSlider(dom.sliderSupA1, 'A1');
    bindSupSlider(dom.sliderSupA2, 'A2');
    bindSupSlider(dom.sliderSupV, 'speed');
    bindSupSlider(dom.sliderSupT, 'period');

    function bindSupToggle(el, key) {
      if (!el) return;
      el.addEventListener('change', function () {
        var patch = {};
        patch[key] = Boolean(el.checked);
        sanitizeAndApplySuperposition(patch);
        updateUIAndRender(true);
      });
    }
    bindSupToggle(dom.toggleSupComponents, 'showComponents');
    bindSupToggle(dom.toggleSupVelocity, 'showVelocity');
    bindSupToggle(dom.toggleSupEnvelope, 'showEnvelope');

    /* ---- Pointer bindings on all 5 canvases ---- */
    bindCanvasPointer(dom.canvases['canvas-shm'], 'shm');
    bindCanvasPointer(dom.canvases['canvas-wave'], 'wave');
    bindCanvasPointer(dom.canvases['canvas-compare-yx'], 'compare');
    bindCanvasPointer(dom.canvases['canvas-compare-yt'], 'compare');
    bindCanvasPointer(dom.canvases['canvas-superposition'], 'superposition');

    /* ---- Keyboard shortcuts ---- */
    document.addEventListener('keydown', function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }
      var target = e.target;
      var tag = target && target.tagName ? target.tagName.toUpperCase() : '';
      var isTextEntry =
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        (target && target.isContentEditable) ||
        (tag === 'INPUT' && target.type !== 'range' && target.type !== 'checkbox' && target.type !== 'button');
      if (isTextEntry) {
        return;
      }

      if (e.key === 'Escape') {
        if (dom.shortcutsPopover && !dom.shortcutsPopover.hidden) {
          e.preventDefault();
          setShortcutsPopoverOpen(false);
        } else if (state.projectionMode && drawerOpen) {
          e.preventDefault();
          setDrawerOpen(false);
        }
        return;
      }

      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        togglePlayPause();
        return;
      }

      if (e.key === 'ArrowLeft') {
        if (tag === 'INPUT' && target.type === 'range') {
          return;
        }
        e.preventDefault();
        stepBySixteenth(-1);
        return;
      }

      if (e.key === 'ArrowRight') {
        if (tag === 'INPUT' && target.type === 'range') {
          return;
        }
        e.preventDefault();
        stepBySixteenth(1);
        return;
      }

      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        resetCurrentModule();
        return;
      }

      if (e.key === '1') {
        e.preventDefault();
        setTab('shm');
      } else if (e.key === '2') {
        e.preventDefault();
        setTab('wave');
      } else if (e.key === '3') {
        e.preventDefault();
        setTab('compare');
      } else if (e.key === '4') {
        e.preventDefault();
        setTab('superposition');
      }
    });
  }

  /* ==================== Deterministic Bridge (window.__EDU_SIM__) ==================== */

  function getStateSnapshot() {
    var computed = computeAllTelemetry();
    return cloneJsonSafe({
      activeTab: state.activeTab,
      playing: state.playing,
      projectionMode: state.projectionMode,
      t: state.t,
      speed: state.speed,
      activePresetId: state.activePresetId,
      shm: state.shm,
      wave: state.wave,
      compare: state.compare,
      superposition: state.superposition,
      computed: computed
    });
  }

  function getRenderMetricsSnapshot() {
    return cloneJsonSafe(renderMetrics);
  }

  function getVersion() {
    return { app: 'shm-and-waves', schema: 1 };
  }

  var bridge = Object.freeze({
    getState: getStateSnapshot,
    getRenderMetrics: getRenderMetricsSnapshot,
    pause: pause,
    play: play,
    setTime: setTime,
    step: step,
    reset: resetCurrentModule,
    setTab: setTab,
    getVersion: getVersion
  });

  function init() {
    cacheDom();
    renderQuizSection();
    syncModuleVisibility();
    syncPresetsBar();
    bindEvents();
    setupResizeObserver();
    updateUIAndRender(true);
    ensureAnimationLoop();
  }

  root.EduWaveLab = root.EduWaveLab || {};
  root.EduWaveLab.App = bridge;
  root.__EDU_SIM__ = bridge;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
