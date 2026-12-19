/**
 * Main application controller for Curvilinear Motion & Projectile Interactive Lab.
 * Manages reactive state store, smooth rAF animation loop, streamlined timeline scrubber,
 * qualitative status pill, DOM controls, pointer dragging, presets, quizzes, projection mode,
 * shortcuts, and window.__EDU_CM_SIM__ test bridge.
 * Classic <script defer> attaching to window.EduCmLab.App and window.__EDU_CM_SIM__.
 */
(function (root) {
  'use strict';

  var CmLab = root.EduCmLab || {};
  var WaveLab = root.EduWaveLab || {};
  var Physics = CmLab.Physics;
  var CoreMath = WaveLab.MathFormat;
  var Views = CmLab.Views || {};
  var Data = CmLab.Data;

  if (!Physics || !CoreMath || !Data) {
    return;
  }

  var VALID_TABS = {
    condition: true,
    boat: true,
    constraint: true,
    projectile: true
  };

  function cloneJson(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function fmtNum(val) {
    var n = Number(val);
    if (!Number.isFinite(n)) return '0';
    return Number(n.toFixed(1)).toString();
  }

  function createDefaultState() {
    var initState = {
      activeTab: 'condition',
      playing: true,
      speed: 1,
      projectionMode: false,
      t: 0,
      activePresetId: 'cond-obtuse-120',
      condition: cloneJson(Physics.DEFAULTS.condition),
      boat: cloneJson(Physics.DEFAULTS.boat),
      constraint: cloneJson(Physics.DEFAULTS.constraint),
      projectile: cloneJson(Physics.DEFAULTS.projectile)
    };
    initState.t = Physics.getModuleDuration('condition', initState) * 0.42;
    return initState;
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
      condition: byId('panel-condition'),
      boat: byId('panel-boat'),
      constraint: byId('panel-constraint'),
      projectile: byId('panel-projectile')
    };
    dom.canvases = {
      condition: byId('canvas-cm-condition'),
      boat: byId('canvas-cm-boat'),
      constraint: byId('canvas-cm-constraint'),
      projectile: byId('canvas-cm-projectile')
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
    dom.statusPill = byId('status-pill');
    dom.btnPlayPause = byId('btn-play-pause');
    dom.btnStepBack = byId('btn-step-back');
    dom.btnStepForward = byId('btn-step-forward');
    dom.btnReset = byId('btn-reset');
    dom.sliderTimeline = byId('slider-timeline');
    dom.speedBtns = Array.prototype.slice.call(document.querySelectorAll('.speed-btn[data-speed]'));

    dom.controlsGroups = Array.prototype.slice.call(document.querySelectorAll('.controls-group[data-module]'));
    dom.keypointsGroups = Array.prototype.slice.call(document.querySelectorAll('.keypoints-group[data-module]'));
    dom.presetBar = byId('preset-bar');
    dom.quizGrid = byId('quiz-grid');

    /* Condition */
    dom.condModeBtns = Array.prototype.slice.call(document.querySelectorAll('[data-cond-mode]'));
    dom.condConstControls = byId('cond-const-controls');
    dom.condCircControls = byId('cond-circ-controls');
    dom.condCompControls = byId('cond-comp-controls');
    dom.sliderCondV0 = byId('slider-cond-v0');
    dom.sliderCondForce = byId('slider-cond-force');
    dom.sliderCondAngle = byId('slider-cond-angle');
    dom.condAngleChips = Array.prototype.slice.call(document.querySelectorAll('[data-cond-angle]'));
    dom.sliderCondCircV = byId('slider-cond-circv');
    dom.sliderCondCircR = byId('slider-cond-circr');
    dom.sliderCondVx0 = byId('slider-cond-vx0');
    dom.sliderCondAx = byId('slider-cond-ax');
    dom.sliderCondVy0 = byId('slider-cond-vy0');
    dom.sliderCondAy = byId('slider-cond-ay');
    dom.toggleCondDecomp = byId('toggle-cond-decomp');
    dom.toggleCondClamp = byId('toggle-cond-clamp');
    dom.valCondV0 = byId('val-cond-v0');
    dom.valCondForce = byId('val-cond-force');
    dom.valCondAngle = byId('val-cond-angle');
    dom.valCondCircV = byId('val-cond-circv');
    dom.valCondCircR = byId('val-cond-circr');
    dom.valCondVx0 = byId('val-cond-vx0');
    dom.valCondAx = byId('val-cond-ax');
    dom.valCondVy0 = byId('val-cond-vy0');
    dom.valCondAy = byId('val-cond-ay');

    /* Boat */
    dom.boatStratBtns = Array.prototype.slice.call(document.querySelectorAll('[data-boat-strategy]'));
    dom.boatFlowBtns = Array.prototype.slice.call(document.querySelectorAll('[data-boat-flow]'));
    dom.sliderBoatWidth = byId('slider-boat-width');
    dom.sliderBoatVb = byId('slider-boat-vb');
    dom.sliderBoatVw = byId('slider-boat-vw');
    dom.sliderBoatHeading = byId('slider-boat-heading');
    dom.toggleBoatGhost = byId('toggle-boat-ghost');
    dom.toggleBoatCircle = byId('toggle-boat-circle');
    dom.valBoatWidth = byId('val-boat-width');
    dom.valBoatVb = byId('val-boat-vb');
    dom.valBoatVw = byId('val-boat-vw');
    dom.valBoatHeading = byId('val-boat-heading');

    /* Constraint */
    dom.consScenarioBtns = Array.prototype.slice.call(document.querySelectorAll('[data-cons-scenario]'));
    dom.sliderConsSpeed = byId('slider-cons-speed');
    dom.sliderConsSize = byId('slider-cons-size');
    dom.sliderConsAngle = byId('slider-cons-angle');
    dom.consAngleChips = Array.prototype.slice.call(document.querySelectorAll('[data-cons-angle]'));
    dom.toggleConsWrong = byId('toggle-cons-wrong');
    dom.valConsSpeed = byId('val-cons-speed');
    dom.valConsSize = byId('val-cons-size');
    dom.valConsAngle = byId('val-cons-angle');

    /* Projectile */
    dom.projModeBtns = Array.prototype.slice.call(document.querySelectorAll('[data-proj-mode]'));
    dom.projInclineGroup = byId('proj-incline-type-group');
    dom.projInclineBtns = Array.prototype.slice.call(document.querySelectorAll('[data-proj-incline]'));
    dom.sliderProjV0 = byId('slider-proj-v0');
    dom.rowProjHeight = byId('row-proj-height');
    dom.sliderProjHeight = byId('slider-proj-height');
    dom.rowProjIncline = byId('row-proj-incline');
    dom.sliderProjIncline = byId('slider-proj-incline');
    dom.rowProjLaunch = byId('row-proj-launch');
    dom.sliderProjLaunch = byId('slider-proj-launch');
    dom.rowToggleProjProjections = byId('row-toggle-proj-projections');
    dom.rowToggleProjMidpoint = byId('row-toggle-proj-midpoint');
    dom.rowToggleProjStrobe = byId('row-toggle-proj-strobe');
    dom.rowToggleProjCompare = byId('row-toggle-proj-compare');
    dom.toggleProjProjections = byId('toggle-proj-projections');
    dom.toggleProjMidpoint = byId('toggle-proj-midpoint');
    dom.toggleProjStrobe = byId('toggle-proj-strobe');
    dom.toggleProjCompare = byId('toggle-proj-compare');
    dom.valProjV0 = byId('val-proj-v0');
    dom.valProjHeight = byId('val-proj-height');
    dom.valProjIncline = byId('val-proj-incline');
    dom.valProjLaunch = byId('val-proj-launch');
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
    dom.allRangeInputs.forEach(updateRangeFill);
  }

  function setDrawerOpen(open) {
    drawerOpen = Boolean(open && state.projectionMode);
    document.body.classList.toggle('drawer-open', drawerOpen);
    if (dom.btnDrawerToggle) dom.btnDrawerToggle.setAttribute('aria-expanded', drawerOpen ? 'true' : 'false');
    if (dom.drawerBackdrop) dom.drawerBackdrop.hidden = !drawerOpen;
  }

  function setProjectionMode(enabled) {
    state.projectionMode = Boolean(enabled);
    document.body.classList.toggle('projection-mode', state.projectionMode);
    if (dom.btnProjection) dom.btnProjection.setAttribute('aria-pressed', state.projectionMode ? 'true' : 'false');
    if (!state.projectionMode) setDrawerOpen(false);
    scheduleResizeRender();
  }

  function setSegActive(buttons, attr, val) {
    buttons.forEach(function (btn) {
      var on = btn.getAttribute(attr) === val;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function currentDuration() {
    return Physics.getModuleDuration(state.activeTab, state);
  }

  function clampCurrentTime() {
    var dur = currentDuration();
    if (state.activeTab === 'condition' && state.condition.mode === 'centripetal') {
      state.t = ((state.t % dur) + dur) % dur;
    } else {
      state.t = Physics.clamp(state.t, 0, dur);
    }
    return dur;
  }

  function setStatusPill(text, tone) {
    if (!dom.statusPill) return;
    dom.statusPill.textContent = text;
    dom.statusPill.className = 'cm-status-pill is-' + (tone || 'emerald');
  }

  function renderPresetBar() {
    if (!dom.presetBar) return;
    var presets = Data.getPresetsForModule(state.activeTab);
    dom.presetBar.innerHTML = presets
      .map(function (pr) {
        var active = state.activePresetId === pr.id ? ' is-active' : '';
        return (
          '<button type="button" class="preset-btn' +
          active +
          '" data-preset-id="' +
          pr.id +
          '" title="' +
          CoreMath.escapeHtml(pr.description) +
          '">' +
          pr.labelHtml +
          '</button>'
        );
      })
      .join('');
  }

  function renderQuizGrid() {
    if (!dom.quizGrid) return;
    dom.quizGrid.innerHTML = Data.QUIZZES.map(function (q) {
      var picked = quizAnswers[q.id];
      var answered = typeof picked === 'number';
      var isCorrect = answered && picked === q.correctIndex;
      var opts = q.options
        .map(function (opt, oi) {
          var cls = 'quiz-option';
          if (answered) {
            if (oi === q.correctIndex) cls += ' is-correct';
            else if (oi === picked) cls += ' is-wrong';
          }
          return (
            '<button type="button" class="' +
            cls +
            '" data-quiz-id="' +
            q.id +
            '" data-opt-index="' +
            oi +
            '">' +
            String.fromCharCode(65 + oi) +
            '. ' +
            CoreMath.escapeHtml(opt) +
            '</button>'
          );
        })
        .join('');
      var fb = answered
        ? '<div class="quiz-feedback ' +
          (isCorrect ? 'is-correct' : 'is-wrong') +
          '">' +
          (isCorrect ? '回答正确！' : '再想一想：') +
          q.explanationHtml +
          '</div>'
        : '';
      var verify = q.verifyPresetId
        ? '<div class="quiz-actions"><button type="button" class="quiz-verify-btn" data-verify-preset="' +
          q.verifyPresetId +
          '" data-verify-progress="' +
          (q.verifyProgress !== undefined ? q.verifyProgress : 0.5) +
          '">在动画中验证 →</button></div>'
        : '';
      return '<article class="quiz-card" data-quiz-id="' + q.id + '"><p class="quiz-stem">' + q.stemHtml + '</p><div class="quiz-options">' + opts + '</div>' + fb + verify + '</article>';
    }).join('');
  }

  function syncControlsFromState() {
    dom.tabs.forEach(function (tab) {
      var on = tab.getAttribute('data-tab') === state.activeTab;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    // Unhide active panel BEFORE rendering so canvas reads non-zero bounding rect
    Object.keys(dom.panels).forEach(function (k) {
      if (dom.panels[k]) dom.panels[k].hidden = k !== state.activeTab;
    });
    dom.controlsGroups.forEach(function (g) { g.hidden = g.getAttribute('data-module') !== state.activeTab; });
    dom.keypointsGroups.forEach(function (g) { g.hidden = g.getAttribute('data-module') !== state.activeTab; });

    var meta = Data.MODULE_META[state.activeTab];
    if (meta && dom.moduleTitle) dom.moduleTitle.textContent = meta.title;
    if (meta && dom.moduleSubtitle) dom.moduleSubtitle.textContent = meta.subtitle;
    if (dom.btnPlayPause) {
      dom.btnPlayPause.textContent = state.playing ? '暂停' : '播放';
      dom.btnPlayPause.setAttribute('aria-pressed', state.playing ? 'true' : 'false');
    }
    dom.speedBtns.forEach(function (btn) {
      var on = Math.abs(parseFloat(btn.getAttribute('data-speed')) - state.speed) < 1e-4;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    /* Module 1: Condition */
    var c = state.condition;
    setSegActive(dom.condModeBtns, 'data-cond-mode', c.mode);
    dom.condConstControls.hidden = c.mode !== 'constantForce';
    dom.condCircControls.hidden = c.mode !== 'centripetal';
    dom.condCompControls.hidden = c.mode !== 'composition';
    dom.sliderCondV0.value = String(c.v0);
    dom.sliderCondForce.value = String(c.forceN);
    dom.sliderCondAngle.value = String(Math.round(c.angleDeg));
    dom.sliderCondCircV.value = String(c.circV);
    dom.sliderCondCircR.value = String(c.circR);
    dom.sliderCondVx0.value = String(c.compVx0);
    dom.sliderCondAx.value = String(c.compAx);
    dom.sliderCondVy0.value = String(c.compVy0);
    dom.sliderCondAy.value = String(c.compAy);
    dom.toggleCondDecomp.checked = Boolean(c.showDecomp);
    dom.toggleCondClamp.checked = Boolean(c.showTriClamp);
    dom.valCondV0.textContent = fmtNum(c.v0) + ' m/s';
    dom.valCondForce.textContent = fmtNum(c.forceN) + ' N';
    dom.valCondAngle.textContent = Math.round(c.angleDeg) + '°';
    dom.valCondCircV.textContent = fmtNum(c.circV) + ' m/s';
    dom.valCondCircR.textContent = fmtNum(c.circR) + ' m';
    dom.valCondVx0.textContent = fmtNum(c.compVx0) + ' m/s';
    dom.valCondAx.textContent = fmtNum(c.compAx) + ' m/s²';
    dom.valCondVy0.textContent = fmtNum(c.compVy0) + ' m/s';
    dom.valCondAy.textContent = fmtNum(c.compAy) + ' m/s²';

    /* Module 2: Boat */
    var b = state.boat;
    var bm = Physics.getBoatMeta(b);
    setSegActive(dom.boatStratBtns, 'data-boat-strategy', b.strategy);
    setSegActive(dom.boatFlowBtns, 'data-boat-flow', b.flowProfile);
    dom.sliderBoatWidth.value = String(b.riverWidth);
    dom.sliderBoatVb.value = String(b.vBoat);
    dom.sliderBoatVw.value = String(b.vWater);
    dom.sliderBoatHeading.value = String(Math.round(bm.headingDeg));
    dom.toggleBoatGhost.checked = Boolean(b.showGhostCompare);
    dom.toggleBoatCircle.checked = Boolean(b.showVectorCircle);
    dom.valBoatWidth.textContent = Math.round(b.riverWidth) + ' m';
    dom.valBoatVb.textContent = fmtNum(b.vBoat) + ' m/s';
    dom.valBoatVw.textContent = fmtNum(b.vWater) + ' m/s';
    dom.valBoatHeading.textContent = Math.round(bm.headingDeg) + '°';

    /* Module 3: Constraint */
    var k = state.constraint;
    var km = Physics.getConstraintMeta(k);
    var ke = Physics.evalConstraint(k, state.t);
    setSegActive(dom.consScenarioBtns, 'data-cons-scenario', k.scenario);
    dom.sliderConsSpeed.value = String(k.driveSpeed);
    dom.sliderConsSize.value = String(k.geomSize);
    dom.sliderConsAngle.min = String(km.minDeg);
    dom.sliderConsAngle.max = String(km.maxDeg);
    dom.sliderConsAngle.value = String(Math.round(ke.angleDeg));
    dom.toggleConsWrong.checked = Boolean(k.showWrongDecomp);
    dom.valConsSpeed.textContent = fmtNum(k.driveSpeed) + ' m/s';
    dom.valConsSize.textContent = fmtNum(k.geomSize) + ' m';
    dom.valConsAngle.textContent = Math.round(ke.angleDeg) + '°';

    /* Module 4: Projectile */
    var pr = state.projectile;
    setSegActive(dom.projModeBtns, 'data-proj-mode', pr.mode);
    setSegActive(dom.projInclineBtns, 'data-proj-incline', pr.inclineType);
    dom.projInclineGroup.hidden = pr.mode !== 'incline';
    dom.rowProjHeight.hidden = pr.mode !== 'flat';
    dom.rowProjIncline.hidden = pr.mode !== 'incline';
    dom.rowProjLaunch.hidden = pr.mode !== 'oblique';
    dom.rowToggleProjProjections.hidden = pr.mode !== 'flat';
    dom.rowToggleProjMidpoint.hidden = pr.mode !== 'flat';
    dom.rowToggleProjStrobe.hidden = pr.mode !== 'flat';
    dom.rowToggleProjCompare.hidden = pr.mode === 'flat' || (pr.mode === 'incline' && pr.inclineType === 'hitPerpendicular');
    dom.sliderProjV0.value = String(pr.v0);
    dom.sliderProjHeight.value = String(pr.heightM);
    dom.sliderProjIncline.value = String(pr.inclineDeg);
    dom.sliderProjLaunch.value = String(pr.launchDeg);
    dom.toggleProjProjections.checked = Boolean(pr.showProjections);
    dom.toggleProjMidpoint.checked = Boolean(pr.showMidpoint);
    dom.toggleProjStrobe.checked = Boolean(pr.showStrobe);
    dom.toggleProjCompare.checked = Boolean(pr.showCompareAngle);
    dom.valProjV0.textContent = fmtNum(pr.v0) + ' m/s';
    dom.valProjHeight.textContent = Math.round(pr.heightM) + ' m';
    dom.valProjIncline.textContent = Math.round(pr.inclineDeg) + '°';
    dom.valProjLaunch.textContent = Math.round(pr.launchDeg) + '°';

    renderPresetBar();
    updateAllRangeFills();
    updateStatusAndScrubber();
  }

  function updateStatusAndScrubber() {
    var dur = clampCurrentTime();
    var prog = dur > 0 ? state.t / dur : 0;
    if (dom.sliderTimeline) {
      dom.sliderTimeline.value = String(Math.round(prog * 1000));
      updateRangeFill(dom.sliderTimeline);
    }

    if (state.activeTab === 'condition') {
      var ev = Physics.evalCondition(state.condition, state.t);
      var tone = ev.speedTrend === 'accelerating' ? 'emerald' : ev.speedTrend === 'decelerating' ? 'crimson' : 'amber';
      setStatusPill(ev.trendLabel, tone);
      return;
    }

    if (state.activeTab === 'boat') {
      var bm = Physics.getBoatMeta(state.boat);
      if (bm.regime === 'minTime') {
        setStatusPill(state.boat.flowProfile === 'parabolic' ? '江心急流 · 时间不变' : '最短时间渡河', 'emerald');
      } else if (bm.regime === 'perpendicular') {
        setStatusPill('船速 > 水速 · 垂直正对岸', 'emerald');
      } else if (bm.regime === 'tangent') {
        setStatusPill('船慢水急 · 相切最短位移', 'amber');
      } else if (bm.regime === 'equal_edge') {
        setStatusPill('船速等于水速 · 无法正对岸', 'crimson');
      } else {
        setStatusPill('自由操控船头方向', 'blue');
      }
      return;
    }

    if (state.activeTab === 'constraint') {
      var kev = Physics.evalConstraint(state.constraint, state.t);
      if (dom.valConsAngle) dom.valConsAngle.textContent = Math.round(kev.angleDeg) + '°';
      if (dom.sliderConsAngle) {
        dom.sliderConsAngle.value = String(Math.round(kev.angleDeg));
        updateRangeFill(dom.sliderConsAngle);
      }
      if (kev.weightState) {
        setStatusPill('加速上升 · 超重状态', 'crimson');
      } else if (kev.meta.scenario === 'pullBoat') {
        setStatusPill('靠岸加速 · 加速度增大', 'blue');
      } else {
        setStatusPill('沿墙下滑加速', 'blue');
      }
      return;
    }

    var pev = Physics.evalProjectile(state.projectile, state.t);
    if (pev.meta.mode === 'flat') {
      setStatusPill('反向延长线过水平中点', 'amber');
    } else if (pev.meta.mode === 'incline' && pev.meta.inclineType === 'landOnIncline') {
      setStatusPill('落点速度方向与初速无关', 'emerald');
    } else if (pev.meta.mode === 'incline') {
      setStatusPill('垂直撞击斜面', 'crimson');
    } else {
      setStatusPill(pev.trendLabel, pev.vy > 0.08 ? 'crimson' : pev.vy < -0.08 ? 'emerald' : 'amber');
    }
  }

  function renderActiveView() {
    var view = Views[state.activeTab];
    var canvas = dom.canvases[state.activeTab];
    if (view && canvas && typeof view.render === 'function') {
      view.render(canvas, state, { projectionMode: state.projectionMode });
    }
  }

  function scheduleResizeRender() {
    if (resizeRafId !== null) return;
    resizeRafId = window.requestAnimationFrame(function () {
      resizeRafId = null;
      renderActiveView();
    });
  }

  function switchTab(tabId) {
    if (!VALID_TABS[tabId]) return;
    state.activeTab = tabId;
    var presets = Data.getPresetsForModule(tabId);
    if (presets.length > 0) {
      applyPreset(presets[0].id);
      return;
    }
    state.t = 0;
    syncControlsFromState();
    renderActiveView();
  }

  function applyPreset(presetId, overrideProgress) {
    var pr = Data.getPresetById(presetId);
    if (!pr) return;
    state.activeTab = pr.module;
    state.activePresetId = pr.id;
    var target = state[pr.module];
    Object.keys(pr.state).forEach(function (k) {
      target[k] = pr.state[k];
    });
    if (pr.module === 'constraint' && pr.defaultAngle !== undefined) {
      state.t = Physics.constraintAngleToTime(state.constraint, pr.defaultAngle);
    } else {
      var frac = overrideProgress !== undefined ? overrideProgress : (pr.defaultProgress !== undefined ? pr.defaultProgress : 0.45);
      state.t = Physics.getModuleDuration(pr.module, state) * Physics.clamp(frac, 0, 1);
    }
    syncControlsFromState();
    renderActiveView();
  }

  function setProgress(frac) {
    var dur = currentDuration();
    state.t = dur * Physics.clamp(frac, 0, 1);
    updateStatusAndScrubber();
    renderActiveView();
  }

  function resetCurrentModule() {
    state[state.activeTab] = cloneJson(Physics.DEFAULTS[state.activeTab]);
    var presets = Data.getPresetsForModule(state.activeTab);
    if (presets.length > 0) {
      applyPreset(presets[0].id);
      return;
    }
    state.t = 0;
    syncControlsFromState();
    renderActiveView();
  }

  function bindPointerForCanvas(tabId) {
    var canvas = dom.canvases[tabId];
    var view = Views[tabId];
    if (!canvas || !view) return;

    function localXY(e) {
      var rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function applyPatch(patch) {
      var resetT = Boolean(patch._resetTime);
      var syncAng = Boolean(patch._syncAngleToTime);
      Object.keys(patch).forEach(function (k) {
        if (k.charAt(0) === '_') return;
        state[tabId][k] = patch[k];
      });
      if (resetT) state.t = 0;
      if (syncAng && tabId === 'constraint') {
        state.playing = false;
        state.t = Physics.constraintAngleToTime(state.constraint, state.constraint.angleDeg);
      }
      state.activePresetId = null;
      syncControlsFromState();
      renderActiveView();
    }

    canvas.addEventListener('pointerdown', function (e) {
      var pt = localXY(e);
      if (view.handlePointerDown && view.handlePointerDown(pt.x, pt.y, applyPatch)) {
        if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
        e.preventDefault();
      }
    });
    canvas.addEventListener('pointermove', function (e) {
      var pt = localXY(e);
      if (view.handlePointerMove) {
        var res = view.handlePointerMove(pt.x, pt.y, applyPatch);
        if (res && res.cursor) canvas.style.cursor = res.cursor;
      }
    });
    canvas.addEventListener('pointerup', function () {
      if (view.handlePointerUp) view.handlePointerUp();
    });
    canvas.addEventListener('pointercancel', function () {
      if (view.handlePointerUp) view.handlePointerUp();
    });
  }

  function togglePlay() {
    var dur = currentDuration();
    if (!state.playing && state.t >= dur - 1e-3 && !(state.activeTab === 'condition' && state.condition.mode === 'centripetal')) {
      state.t = 0;
    }
    state.playing = !state.playing;
    syncControlsFromState();
  }

  function stepBy(dir) {
    var dur = currentDuration();
    state.playing = false;
    state.t = state.t + dir * (dur / 16);
    clampCurrentTime();
    syncControlsFromState();
    renderActiveView();
  }

  function bindEvents() {
    dom.tabs.forEach(function (tab) {
      tab.addEventListener('click', function () { switchTab(tab.getAttribute('data-tab')); });
    });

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
          quizAnswers[opt.getAttribute('data-quiz-id')] = Number(opt.getAttribute('data-opt-index'));
          renderQuizGrid();
          return;
        }
        var verify = e.target.closest('[data-verify-preset]');
        if (verify) {
          var pFrac = parseFloat(verify.getAttribute('data-verify-progress'));
          state.playing = false;
          applyPreset(verify.getAttribute('data-verify-preset'), Number.isFinite(pFrac) ? pFrac : 0.5);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    }

    if (dom.btnPlayPause) dom.btnPlayPause.addEventListener('click', togglePlay);
    if (dom.btnStepBack) dom.btnStepBack.addEventListener('click', function () { stepBy(-1); });
    if (dom.btnStepForward) dom.btnStepForward.addEventListener('click', function () { stepBy(1); });
    if (dom.btnReset) dom.btnReset.addEventListener('click', resetCurrentModule);
    if (dom.sliderTimeline) {
      dom.sliderTimeline.addEventListener('input', function () {
        state.playing = false;
        if (dom.btnPlayPause) {
          dom.btnPlayPause.textContent = '播放';
          dom.btnPlayPause.setAttribute('aria-pressed', 'false');
        }
        setProgress(Number(this.value) / 1000);
      });
    }
    dom.speedBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.speed = parseFloat(btn.getAttribute('data-speed'));
        syncControlsFromState();
      });
    });

    if (dom.btnProjection) dom.btnProjection.addEventListener('click', function () { setProjectionMode(!state.projectionMode); });
    if (dom.btnDrawerToggle) dom.btnDrawerToggle.addEventListener('click', function () { setDrawerOpen(!drawerOpen); });
    if (dom.btnDrawerClose) dom.btnDrawerClose.addEventListener('click', function () { setDrawerOpen(false); });
    if (dom.drawerBackdrop) dom.drawerBackdrop.addEventListener('click', function () { setDrawerOpen(false); });
    if (dom.btnShortcuts && dom.shortcutsPopover) {
      dom.btnShortcuts.addEventListener('click', function (e) {
        e.stopPropagation();
        var next = dom.shortcutsPopover.hidden;
        dom.shortcutsPopover.hidden = !next;
        dom.btnShortcuts.setAttribute('aria-expanded', next ? 'true' : 'false');
      });
      document.addEventListener('click', function (e) {
        if (!dom.shortcutsPopover.hidden && !dom.shortcutsPopover.contains(e.target) && e.target !== dom.btnShortcuts) {
          dom.shortcutsPopover.hidden = true;
          dom.btnShortcuts.setAttribute('aria-expanded', 'false');
        }
      });
    }

    /* Module 1: Condition */
    dom.condModeBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        state.condition.mode = b.getAttribute('data-cond-mode');
        state.activePresetId = null;
        state.t = Physics.getModuleDuration('condition', state) * 0.35;
        syncControlsFromState();
        renderActiveView();
      });
    });
    dom.sliderCondV0.addEventListener('input', function () { state.condition.v0 = Number(this.value); state.activePresetId = null; syncControlsFromState(); renderActiveView(); });
    dom.sliderCondForce.addEventListener('input', function () { state.condition.forceN = Number(this.value); state.activePresetId = null; syncControlsFromState(); renderActiveView(); });
    dom.sliderCondAngle.addEventListener('input', function () { state.condition.angleDeg = Number(this.value); state.activePresetId = null; syncControlsFromState(); renderActiveView(); });
    dom.condAngleChips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        state.condition.angleDeg = Number(chip.getAttribute('data-cond-angle'));
        state.activePresetId = null;
        state.t = 0;
        state.playing = true;
        syncControlsFromState();
        renderActiveView();
      });
    });
    dom.sliderCondCircV.addEventListener('input', function () { state.condition.circV = Number(this.value); state.activePresetId = null; syncControlsFromState(); renderActiveView(); });
    dom.sliderCondCircR.addEventListener('input', function () { state.condition.circR = Number(this.value); state.activePresetId = null; syncControlsFromState(); renderActiveView(); });
    dom.sliderCondVx0.addEventListener('input', function () { state.condition.compVx0 = Number(this.value); state.activePresetId = null; syncControlsFromState(); renderActiveView(); });
    dom.sliderCondAx.addEventListener('input', function () { state.condition.compAx = Number(this.value); state.activePresetId = null; syncControlsFromState(); renderActiveView(); });
    dom.sliderCondVy0.addEventListener('input', function () { state.condition.compVy0 = Number(this.value); state.activePresetId = null; syncControlsFromState(); renderActiveView(); });
    dom.sliderCondAy.addEventListener('input', function () { state.condition.compAy = Number(this.value); state.activePresetId = null; syncControlsFromState(); renderActiveView(); });
    dom.toggleCondDecomp.addEventListener('change', function () { state.condition.showDecomp = this.checked; renderActiveView(); });
    dom.toggleCondClamp.addEventListener('change', function () { state.condition.showTriClamp = this.checked; renderActiveView(); });

    /* Module 2: Boat */
    dom.boatStratBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        state.boat.strategy = b.getAttribute('data-boat-strategy');
        state.activePresetId = null;
        syncControlsFromState();
        renderActiveView();
      });
    });
    dom.boatFlowBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        state.boat.flowProfile = b.getAttribute('data-boat-flow');
        state.activePresetId = null;
        syncControlsFromState();
        renderActiveView();
      });
    });
    dom.sliderBoatWidth.addEventListener('input', function () { state.boat.riverWidth = Number(this.value); state.activePresetId = null; syncControlsFromState(); renderActiveView(); });
    dom.sliderBoatVb.addEventListener('input', function () { state.boat.vBoat = Number(this.value); state.activePresetId = null; syncControlsFromState(); renderActiveView(); });
    dom.sliderBoatVw.addEventListener('input', function () { state.boat.vWater = Number(this.value); state.activePresetId = null; syncControlsFromState(); renderActiveView(); });
    dom.sliderBoatHeading.addEventListener('input', function () {
      state.boat.strategy = 'manual';
      state.boat.headingDeg = Number(this.value);
      state.activePresetId = null;
      syncControlsFromState();
      renderActiveView();
    });
    dom.toggleBoatGhost.addEventListener('change', function () { state.boat.showGhostCompare = this.checked; renderActiveView(); });
    dom.toggleBoatCircle.addEventListener('change', function () { state.boat.showVectorCircle = this.checked; renderActiveView(); });

    /* Module 3: Constraint */
    dom.consScenarioBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        state.constraint.scenario = b.getAttribute('data-cons-scenario');
        state.activePresetId = null;
        var defAng = state.constraint.scenario === 'carLift' ? 60 : 37;
        state.constraint.angleDeg = defAng;
        state.t = Physics.constraintAngleToTime(state.constraint, defAng);
        syncControlsFromState();
        renderActiveView();
      });
    });
    dom.sliderConsSpeed.addEventListener('input', function () { state.constraint.driveSpeed = Number(this.value); state.activePresetId = null; syncControlsFromState(); renderActiveView(); });
    dom.sliderConsSize.addEventListener('input', function () { state.constraint.geomSize = Number(this.value); state.activePresetId = null; syncControlsFromState(); renderActiveView(); });
    dom.sliderConsAngle.addEventListener('input', function () {
      state.playing = false;
      state.constraint.angleDeg = Number(this.value);
      state.t = Physics.constraintAngleToTime(state.constraint, state.constraint.angleDeg);
      state.activePresetId = null;
      syncControlsFromState();
      renderActiveView();
    });
    dom.consAngleChips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        state.playing = false;
        state.constraint.angleDeg = Number(chip.getAttribute('data-cons-angle'));
        state.t = Physics.constraintAngleToTime(state.constraint, state.constraint.angleDeg);
        state.activePresetId = null;
        syncControlsFromState();
        renderActiveView();
      });
    });
    dom.toggleConsWrong.addEventListener('change', function () { state.constraint.showWrongDecomp = this.checked; renderActiveView(); });

    /* Module 4: Projectile */
    dom.projModeBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        state.projectile.mode = b.getAttribute('data-proj-mode');
        state.activePresetId = null;
        state.t = Physics.getModuleDuration('projectile', state) * (state.projectile.mode === 'incline' ? 1.0 : 0.65);
        syncControlsFromState();
        renderActiveView();
      });
    });
    dom.projInclineBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        state.projectile.inclineType = b.getAttribute('data-proj-incline');
        state.activePresetId = null;
        state.t = Physics.getModuleDuration('projectile', state);
        syncControlsFromState();
        renderActiveView();
      });
    });
    dom.sliderProjV0.addEventListener('input', function () { state.projectile.v0 = Number(this.value); state.activePresetId = null; syncControlsFromState(); renderActiveView(); });
    dom.sliderProjHeight.addEventListener('input', function () { state.projectile.heightM = Number(this.value); state.activePresetId = null; syncControlsFromState(); renderActiveView(); });
    dom.sliderProjIncline.addEventListener('input', function () { state.projectile.inclineDeg = Number(this.value); state.activePresetId = null; syncControlsFromState(); renderActiveView(); });
    dom.sliderProjLaunch.addEventListener('input', function () { state.projectile.launchDeg = Number(this.value); state.activePresetId = null; syncControlsFromState(); renderActiveView(); });
    dom.toggleProjProjections.addEventListener('change', function () { state.projectile.showProjections = this.checked; renderActiveView(); });
    dom.toggleProjMidpoint.addEventListener('change', function () { state.projectile.showMidpoint = this.checked; renderActiveView(); });
    dom.toggleProjStrobe.addEventListener('change', function () { state.projectile.showStrobe = this.checked; renderActiveView(); });
    dom.toggleProjCompare.addEventListener('change', function () { state.projectile.showCompareAngle = this.checked; renderActiveView(); });

    ['condition', 'boat', 'constraint', 'projectile'].forEach(bindPointerForCanvas);

    document.addEventListener('keydown', function (e) {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.key === '1') switchTab('condition');
      else if (e.key === '2') switchTab('boat');
      else if (e.key === '3') switchTab('constraint');
      else if (e.key === '4') switchTab('projectile');
      else if (e.key === ' ') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepBy(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepBy(-1);
      } else if (e.key === 'r' || e.key === 'R') {
        resetCurrentModule();
      }
    });

    if (typeof ResizeObserver === 'function') {
      var ro = new ResizeObserver(scheduleResizeRender);
      Object.keys(dom.canvases).forEach(function (k) {
        if (dom.canvases[k] && dom.canvases[k].parentElement) {
          ro.observe(dom.canvases[k].parentElement);
        }
      });
    } else {
      window.addEventListener('resize', scheduleResizeRender);
    }
  }

  function tick(ts) {
    if (lastFrameTs === null) lastFrameTs = ts;
    var dt = Math.min(0.05, Math.max(0, (ts - lastFrameTs) / 1000));
    lastFrameTs = ts;
    if (state.playing) {
      var dur = currentDuration();
      var scaleRate = state.activeTab === 'boat' ? Math.max(1, dur / 7.5) : 1.0;
      state.t += dt * state.speed * scaleRate;
      if (state.activeTab === 'condition' && state.condition.mode === 'centripetal') {
        state.t = ((state.t % dur) + dur) % dur;
      } else if (state.t >= dur) {
        state.t = dur;
        state.playing = false;
        if (dom.btnPlayPause) {
          dom.btnPlayPause.textContent = '播放';
          dom.btnPlayPause.setAttribute('aria-pressed', 'false');
        }
      }
      updateStatusAndScrubber();
      renderActiveView();
    }
    rafId = window.requestAnimationFrame(tick);
  }

  function init() {
    cacheDom();
    renderQuizGrid();
    syncControlsFromState();
    bindEvents();
    renderActiveView();

    root.__EDU_CM_SIM__ = {
      getState: function () { return cloneJson(state); },
      switchTab: switchTab,
      applyPreset: applyPreset,
      setProgress: function (f) { state.playing = false; setProgress(f); syncControlsFromState(); },
      reset: resetCurrentModule
    };

    CmLab.App = root.__EDU_CM_SIM__;
    if (rafId === null) rafId = window.requestAnimationFrame(tick);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
