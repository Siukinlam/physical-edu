/**
 * Main application controller for Wave Optics Interactive Lab (High School Edition).
 * Manages reactive state store, smooth rAF animation loop, DOM controls, pointer interactions,
 * presets, misconception quizzes, projection mode drawer, shortcuts, and window.__EDU_WO_SIM__ bridge.
 * Classic <script defer> attaching to window.EduWoLab.App and window.__EDU_WO_SIM__.
 */
(function (root) {
  'use strict';

  var WoLab = root.EduWoLab || {};
  var WaveLab = root.EduWaveLab || {};
  var Physics = WoLab.Physics;
  var WoMath = WoLab.MathFormat;
  var CoreMath = WaveLab.MathFormat;
  var Views = WoLab.Views || {};
  var Data = WoLab.Data;

  if (!Physics || !WoMath || !CoreMath || !Data) {
    return;
  }

  var VALID_TABS = {
    film: true,
    wedge: true,
    diffraction: true,
    polarization: true
  };

  function cloneJson(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createDefaultState() {
    return {
      activeTab: 'film',
      playing: true,
      projectionMode: false,
      t: 0,
      activePresetId: 'film-soap-mono',
      film: cloneJson(Physics.DEFAULTS.film),
      wedge: cloneJson(Physics.DEFAULTS.wedge),
      diffraction: cloneJson(Physics.DEFAULTS.diffraction),
      polarization: cloneJson(Physics.DEFAULTS.polarization)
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
      film: byId('panel-film'),
      wedge: byId('panel-wedge'),
      diffraction: byId('panel-diffraction'),
      polarization: byId('panel-polarization')
    };
    dom.canvases = {
      film: byId('canvas-wo-film'),
      wedge: byId('canvas-wo-wedge'),
      diffraction: byId('canvas-wo-diffraction'),
      polarization: byId('canvas-wo-polarization')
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

    /* Film */
    dom.filmModeBtns = Array.prototype.slice.call(document.querySelectorAll('[data-film-mode]'));
    dom.filmLightBtns = Array.prototype.slice.call(document.querySelectorAll('[data-film-light]'));
    dom.filmProfileBtns = Array.prototype.slice.call(document.querySelectorAll('[data-film-profile]'));
    dom.filmSoapControls = byId('film-soap-controls');
    dom.filmArControls = byId('film-ar-controls');
    dom.sliderFilmLambda = byId('slider-film-lambda');
    dom.sliderFilmN = byId('slider-film-n');
    dom.sliderFilmProbe = byId('slider-film-probe');
    dom.sliderArD = byId('slider-ar-d');
    dom.sliderArNf = byId('slider-ar-nf');
    dom.sliderArLambda = byId('slider-ar-lambda');
    dom.btnArSnapMin = byId('btn-ar-snap-min');
    dom.toggleFilmDrain = byId('toggle-film-drain');
    dom.toggleFilmPhase = byId('toggle-film-phase');
    dom.valFilmLambda = byId('val-film-lambda');
    dom.valFilmN = byId('val-film-n');
    dom.valFilmProbe = byId('val-film-probe');
    dom.valArD = byId('val-ar-d');
    dom.valArNf = byId('val-ar-nf');
    dom.valArLambda = byId('val-ar-lambda');
    dom.roFilmL1 = byId('ro-film-l1');
    dom.roFilmL2 = byId('ro-film-l2');
    dom.roFilmL3 = byId('ro-film-l3');
    dom.roFilmL4 = byId('ro-film-l4');
    dom.roFilm1 = byId('readout-film-1');
    dom.roFilm2 = byId('readout-film-2');
    dom.roFilm3 = byId('readout-film-3');
    dom.roFilm4 = byId('readout-film-4');

    /* Wedge */
    dom.wedgeDefectBtns = Array.prototype.slice.call(document.querySelectorAll('[data-wedge-defect]'));
    dom.sliderWedgeSpacer = byId('slider-wedge-spacer');
    dom.sliderWedgeDepth = byId('slider-wedge-depth');
    dom.sliderWedgeLambda = byId('slider-wedge-lambda');
    dom.sliderWedgeOrder = byId('slider-wedge-order');
    dom.toggleWedgeContour = byId('toggle-wedge-contour');
    dom.toggleWedgeLabels = byId('toggle-wedge-labels');
    dom.valWedgeSpacer = byId('val-wedge-spacer');
    dom.valWedgeDepth = byId('val-wedge-depth');
    dom.valWedgeLambda = byId('val-wedge-lambda');
    dom.valWedgeOrder = byId('val-wedge-order');
    dom.roWedgeDx = byId('readout-wedge-dx');
    dom.roWedgeX = byId('readout-wedge-x');
    dom.roWedgeDepth = byId('readout-wedge-depth');
    dom.roWedgeRule = byId('readout-wedge-rule');

    /* Diffraction */
    dom.diffModeBtns = Array.prototype.slice.call(document.querySelectorAll('[data-diff-mode]'));
    dom.diffLightBtns = Array.prototype.slice.call(document.querySelectorAll('[data-diff-light]'));
    dom.diffLightBlock = byId('diff-light-block');
    dom.diffWlRow = byId('diff-wl-row');
    dom.diffSlitControls = byId('diff-slit-controls');
    dom.diffAiryControls = byId('diff-airy-controls');
    dom.diffPoissonControls = byId('diff-poisson-controls');
    dom.diffGratingControls = byId('diff-grating-controls');
    dom.sliderDiffLambda = byId('slider-diff-lambda');
    dom.sliderDiffA = byId('slider-diff-a');
    dom.sliderDiffL = byId('slider-diff-l');
    dom.sliderDiffD = byId('slider-diff-D');
    dom.sliderDiffDiskD = byId('slider-diff-diskD');
    dom.sliderDiffDiskL = byId('slider-diff-diskL');
    dom.sliderDiffN = byId('slider-diff-N');
    dom.sliderDiffGratingD = byId('slider-diff-d');
    dom.toggleDiffBoost = byId('toggle-diff-boost');
    dom.toggleDiffShadow = byId('toggle-diff-shadow');
    dom.rowDiffShadow = byId('row-diff-shadow');
    dom.valDiffLambda = byId('val-diff-lambda');
    dom.valDiffA = byId('val-diff-a');
    dom.valDiffL = byId('val-diff-l');
    dom.valDiffD = byId('val-diff-D');
    dom.valDiffDiskD = byId('val-diff-diskD');
    dom.valDiffDiskL = byId('val-diff-diskL');
    dom.valDiffN = byId('val-diff-N');
    dom.valDiffGratingD = byId('val-diff-d');
    dom.roDiffL1 = byId('ro-diff-l1');
    dom.roDiffL2 = byId('ro-diff-l2');
    dom.roDiffL3 = byId('ro-diff-l3');
    dom.roDiffL4 = byId('ro-diff-l4');
    dom.roDiff1 = byId('readout-diff-1');
    dom.roDiff2 = byId('readout-diff-2');
    dom.roDiff3 = byId('readout-diff-3');
    dom.roDiff4 = byId('readout-diff-4');

    /* Polarization */
    dom.polModeBtns = Array.prototype.slice.call(document.querySelectorAll('[data-pol-mode]'));
    dom.polAnalyzerControls = byId('pol-analyzer-controls');
    dom.polGlareControls = byId('pol-glare-controls');
    dom.polCinemaControls = byId('pol-cinema-controls');
    dom.sliderPolP1 = byId('slider-pol-p1');
    dom.sliderPolP2 = byId('slider-pol-p2');
    dom.polRelChips = Array.prototype.slice.call(document.querySelectorAll('[data-pol-rel]'));
    dom.togglePolAnalogy = byId('toggle-pol-analogy');
    dom.polMediumBtns = Array.prototype.slice.call(document.querySelectorAll('[data-pol-medium]'));
    dom.sliderPolInc = byId('slider-pol-inc');
    dom.sliderPolLens = byId('slider-pol-lens');
    dom.polViewerBtns = Array.prototype.slice.call(document.querySelectorAll('[data-pol-viewer]'));
    dom.sliderPolTilt = byId('slider-pol-tilt');
    dom.valPolP1 = byId('val-pol-p1');
    dom.valPolP2 = byId('val-pol-p2');
    dom.valPolInc = byId('val-pol-inc');
    dom.valPolLens = byId('val-pol-lens');
    dom.valPolTilt = byId('val-pol-tilt');
    dom.roPolL1 = byId('ro-pol-l1');
    dom.roPolL2 = byId('ro-pol-l2');
    dom.roPolL3 = byId('ro-pol-l3');
    dom.roPolL4 = byId('ro-pol-l4');
    dom.roPol1 = byId('readout-pol-1');
    dom.roPol2 = byId('readout-pol-2');
    dom.roPol3 = byId('readout-pol-3');
    dom.roPol4 = byId('readout-pol-4');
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
          '">去上方实验实时验证 →</button></div>'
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
    Object.keys(dom.panels).forEach(function (k) {
      if (dom.panels[k]) dom.panels[k].hidden = k !== state.activeTab;
    });
    dom.telemetryGroups.forEach(function (g) { g.hidden = g.getAttribute('data-module') !== state.activeTab; });
    dom.controlsGroups.forEach(function (g) { g.hidden = g.getAttribute('data-module') !== state.activeTab; });
    dom.keypointsGroups.forEach(function (g) { g.hidden = g.getAttribute('data-module') !== state.activeTab; });

    var meta = Data.MODULE_META[state.activeTab];
    if (meta && dom.moduleTitle) dom.moduleTitle.textContent = meta.title;
    if (meta && dom.moduleSubtitle) dom.moduleSubtitle.textContent = meta.subtitle;
    if (dom.btnAnimToggle) {
      dom.btnAnimToggle.textContent = state.playing ? '暂停动画' : '播放动画';
      dom.btnAnimToggle.setAttribute('aria-pressed', state.playing ? 'true' : 'false');
    }

    /* Module 1: Film */
    var f = state.film;
    setSegActive(dom.filmModeBtns, 'data-film-mode', f.mode);
    setSegActive(dom.filmLightBtns, 'data-film-light', f.lightMode);
    setSegActive(dom.filmProfileBtns, 'data-film-profile', f.profile);
    if (dom.filmSoapControls) dom.filmSoapControls.hidden = f.mode !== 'soap';
    if (dom.filmArControls) dom.filmArControls.hidden = f.mode !== 'ar';
    dom.sliderFilmLambda.value = String(Math.round(f.lambdaNm));
    dom.sliderFilmN.value = String(f.nFilm);
    dom.sliderFilmProbe.value = String(Math.round(f.probeU * 100));
    dom.sliderArD.value = String(Math.round(f.arThicknessNm));
    dom.sliderArNf.value = String(f.nArFilm);
    dom.sliderArLambda.value = String(Math.round(f.lambdaNm));
    dom.toggleFilmDrain.checked = Boolean(f.draining);
    dom.toggleFilmPhase.checked = Boolean(f.showPhaseDiagram);
    dom.valFilmLambda.textContent = Math.round(f.lambdaNm) + ' nm';
    dom.valFilmN.textContent = f.nFilm.toFixed(2);
    dom.valFilmProbe.textContent = Math.round(f.probeU * 100) + '%';
    dom.valArD.textContent = Math.round(f.arThicknessNm) + ' nm';
    dom.valArNf.textContent = f.nArFilm.toFixed(2);
    dom.valArLambda.textContent = Math.round(f.lambdaNm) + ' nm';

    /* Module 2: Wedge */
    var w = state.wedge;
    setSegActive(dom.wedgeDefectBtns, 'data-wedge-defect', w.defectType);
    dom.sliderWedgeSpacer.value = String(w.spacerUm);
    dom.sliderWedgeDepth.value = String(w.defectHalfLam);
    dom.sliderWedgeLambda.value = String(Math.round(w.lambdaNm));
    dom.sliderWedgeOrder.value = String(w.contourOrder);
    dom.toggleWedgeContour.checked = Boolean(w.showContour);
    dom.toggleWedgeLabels.checked = Boolean(w.showSurfaceLabels);
    dom.valWedgeSpacer.textContent = w.spacerUm.toFixed(1) + ' μm';
    dom.valWedgeDepth.textContent = w.defectHalfLam.toFixed(1) + ' · λ/2';
    dom.valWedgeLambda.textContent = Math.round(w.lambdaNm) + ' nm';
    dom.valWedgeOrder.textContent = 'k = ' + w.contourOrder;

    /* Module 3: Diffraction */
    var d = state.diffraction;
    setSegActive(dom.diffModeBtns, 'data-diff-mode', d.mode);
    setSegActive(dom.diffLightBtns, 'data-diff-light', d.lightMode);
    if (dom.diffLightBlock) dom.diffLightBlock.hidden = d.mode === 'poissonSpot';
    if (dom.diffSlitControls) dom.diffSlitControls.hidden = d.mode !== 'singleSlit';
    if (dom.diffAiryControls) dom.diffAiryControls.hidden = d.mode !== 'circularAperture';
    if (dom.diffPoissonControls) dom.diffPoissonControls.hidden = d.mode !== 'poissonSpot';
    if (dom.diffGratingControls) dom.diffGratingControls.hidden = d.mode !== 'grating';
    if (dom.rowDiffShadow) dom.rowDiffShadow.hidden = d.mode !== 'poissonSpot';
    dom.sliderDiffLambda.value = String(Math.round(d.lambdaNm));
    dom.sliderDiffA.value = String(d.aMm);
    dom.sliderDiffL.value = String(d.lM);
    dom.sliderDiffD.value = String(d.apertureDMm);
    dom.sliderDiffDiskD.value = String(d.diskDMm);
    dom.sliderDiffDiskL.value = String(d.diskLM);
    dom.sliderDiffN.value = String(d.slitCountN);
    dom.sliderDiffGratingD.value = String(d.gratingDUm);
    dom.toggleDiffBoost.checked = Boolean(d.boostSideLobes);
    dom.toggleDiffShadow.checked = Boolean(d.showShadowBoundary);
    dom.valDiffLambda.textContent = Math.round(d.lambdaNm) + ' nm';
    dom.valDiffA.textContent = d.aMm.toFixed(2) + ' mm';
    dom.valDiffL.textContent = d.lM.toFixed(2) + ' m';
    dom.valDiffD.textContent = d.apertureDMm.toFixed(2) + ' mm';
    dom.valDiffDiskD.textContent = d.diskDMm.toFixed(2) + ' mm';
    dom.valDiffDiskL.textContent = d.diskLM.toFixed(2) + ' m';
    dom.valDiffN.textContent = d.slitCountN + ' 条';
    dom.valDiffGratingD.textContent = d.gratingDUm.toFixed(1) + ' μm';

    /* Module 4: Polarization */
    var pol = state.polarization;
    setSegActive(dom.polModeBtns, 'data-pol-mode', pol.mode);
    setSegActive(dom.polMediumBtns, 'data-pol-medium', pol.medium);
    setSegActive(dom.polViewerBtns, 'data-pol-viewer', pol.viewerMode);
    if (dom.polAnalyzerControls) dom.polAnalyzerControls.hidden = pol.mode !== 'analyzer';
    if (dom.polGlareControls) dom.polGlareControls.hidden = pol.mode !== 'glare';
    if (dom.polCinemaControls) dom.polCinemaControls.hidden = pol.mode !== 'cinema3d';
    dom.sliderPolP1.value = String(Math.round(pol.p1Deg));
    dom.sliderPolP2.value = String(Math.round(pol.p2Deg));
    dom.togglePolAnalogy.checked = Boolean(pol.showMechanicalAnalogy);
    dom.sliderPolInc.value = String(Math.round(pol.incidenceDeg));
    dom.sliderPolLens.value = String(Math.round(pol.lensAxisDeg));
    dom.sliderPolTilt.value = String(Math.round(pol.tiltDeg));
    dom.valPolP1.textContent = Math.round(pol.p1Deg) + '°';
    dom.valPolP2.textContent = Math.round(pol.p2Deg) + '°';
    dom.valPolInc.textContent = Math.round(pol.incidenceDeg) + '°';
    dom.valPolLens.textContent = Math.round(pol.lensAxisDeg) + '°' + (pol.lensAxisDeg >= 78 ? '（竖直）' : pol.lensAxisDeg <= 12 ? '（水平）' : '');
    dom.valPolTilt.textContent = Math.round(pol.tiltDeg) + '°';

    renderPresetBar();
    updateAllRangeFills();
    updateTelemetryAndFormula();
  }

  function updateTelemetryAndFormula() {
    if (state.activeTab === 'film') {
      var fp = Physics.sanitizeFilmParams(state.film);
      if (fp.mode === 'ar') {
        var arEv = Physics.evalArCoating(fp, fp.lambdaNm);
        dom.liveFormula.innerHTML = WoMath.formatFilmEquation(arEv);
        dom.roFilmL1.innerHTML = '<span class="sem-dot dot-violet"></span>当前膜厚 d';
        dom.roFilmL2.innerHTML = '<span class="sem-dot dot-teal"></span>最佳膜厚 λ₀/(4n)';
        dom.roFilmL3.innerHTML = '<span class="sem-dot dot-amber"></span>目标波段反射率';
        dom.roFilmL4.innerHTML = '<span class="sem-dot dot-crimson"></span>反射降幅';
        dom.roFilm1.textContent = Math.round(arEv.dNm) + ' nm';
        dom.roFilm2.textContent = arEv.dMinNm.toFixed(1) + ' nm';
        dom.roFilm3.textContent = (arEv.fresnelR * 100).toFixed(2) + '%';
        dom.roFilm4.textContent = arEv.reductionPct >= 0 ? '降低 ' + Math.round(arEv.reductionPct) + '%' : '增反';
      } else {
        var drain = fp.draining ? ((state.t * 140) % 700) : 0;
        var sEv = Physics.evalSoapFilm(fp.probeU, fp, drain);
        dom.liveFormula.innerHTML = WoMath.formatFilmEquation(sEv);
        dom.roFilmL1.innerHTML = '<span class="sem-dot dot-violet"></span>探测点膜厚 d';
        dom.roFilmL2.innerHTML = '<span class="sem-dot dot-teal"></span>有效光程差';
        dom.roFilmL3.innerHTML = '<span class="sem-dot dot-amber"></span>反射相对光强';
        dom.roFilmL4.innerHTML = '<span class="sem-dot dot-crimson"></span>条纹性质';
        dom.roFilm1.textContent = Math.round(sEv.dNm) + ' nm';
        dom.roFilm2.textContent = Math.round(sEv.opdEffNm) + ' nm';
        dom.roFilm3.textContent = Math.round(sEv.relIntensity * 100) + '%';
        dom.roFilm4.textContent = sEv.dNm < 20 ? '顶部暗纹区' : sEv.fringeType === 'bright' ? '亮纹区' : sEv.fringeType === 'dark' ? '暗纹区' : '过渡区';
      }
      return;
    }

    if (state.activeTab === 'wedge') {
      var wp = Physics.sanitizeWedgeParams(state.wedge);
      var sp = Physics.wedgeFringeSpacingMm(wp);
      dom.liveFormula.innerHTML = WoMath.formatWedgeEquation(wp, sp);
      dom.roWedgeDx.textContent = sp.toFixed(2) + ' mm';
      dom.roWedgeX.textContent = Math.round(wp.defectX * 100) + '%';
      dom.roWedgeDepth.textContent = wp.defectHalfLam.toFixed(1) + ' · λ/2';
      dom.roWedgeRule.textContent =
        wp.defectType === 'concave' ? '向劈棱（左）弯' : wp.defectType === 'convex' ? '向厚端（右）弯' : wp.defectType === 'both' ? '上左弯 · 下右弯' : '笔直等距';
      return;
    }

    if (state.activeTab === 'diffraction') {
      var dp = Physics.sanitizeDiffractionParams(state.diffraction);
      if (dp.mode === 'singleSlit') {
        var se = Physics.evalSingleSlit(0, dp);
        dom.liveFormula.innerHTML = WoMath.formatDiffractionEquation(dp, se);
        dom.roDiffL1.textContent = '单缝宽度 a';
        dom.roDiffL2.textContent = '中央亮纹全宽 w₀';
        dom.roDiffL3.textContent = '一级暗纹位置';
        dom.roDiffL4.textContent = '规律特征';
        dom.roDiff1.textContent = dp.aMm.toFixed(2) + ' mm';
        dom.roDiff2.textContent = se.centralWidthMm.toFixed(2) + ' mm';
        dom.roDiff3.textContent = '±' + se.firstDarkMm.toFixed(2) + ' mm';
        dom.roDiff4.textContent = '缝窄 → 变宽变暗';
      } else if (dp.mode === 'circularAperture') {
        var ae = Physics.evalCircularAperture(0, dp);
        dom.liveFormula.innerHTML = WoMath.formatDiffractionEquation(dp, ae);
        dom.roDiffL1.textContent = '圆孔直径 D';
        dom.roDiffL2.textContent = '艾里斑半径 r₁';
        dom.roDiffL3.textContent = '艾里斑直径';
        dom.roDiffL4.textContent = '物理意义';
        dom.roDiff1.textContent = dp.apertureDMm.toFixed(2) + ' mm';
        dom.roDiff2.textContent = ae.airyRadiusMm.toFixed(2) + ' mm';
        dom.roDiff3.textContent = ae.airyDiameterMm.toFixed(2) + ' mm';
        dom.roDiff4.textContent = '决定光学分辨极限';
      } else if (dp.mode === 'poissonSpot') {
        var lut = Physics.computePoissonRadialLUT(dp, 64);
        var infoP = { fresnelN: lut.fresnelN, centerIntensity: lut.intensity[0] };
        dom.liveFormula.innerHTML = WoMath.formatDiffractionEquation(dp, infoP);
        dom.roDiffL1.textContent = '圆盘直径 D';
        dom.roDiffL2.textContent = '菲涅耳数 NF';
        dom.roDiffL3.textContent = '阴影中心光强';
        dom.roDiffL4.textContent = '历史意义';
        dom.roDiff1.textContent = dp.diskDMm.toFixed(2) + ' mm';
        dom.roDiff2.textContent = lut.fresnelN.toFixed(2);
        dom.roDiff3.textContent = Math.round(lut.intensity[0] * 100) + '% I₀';
        dom.roDiff4.textContent = '证实光的波动性';
      } else {
        var ge = Physics.evalGrating(0, dp);
        dom.liveFormula.innerHTML = WoMath.formatDiffractionEquation(dp, ge);
        dom.roDiffL1.textContent = '狭缝条数 N';
        dom.roDiffL2.textContent = '刻线密度';
        dom.roDiffL3.textContent = '1 级偏转 sinθ₁';
        dom.roDiffL4.textContent = '主极大增益';
        dom.roDiff1.textContent = dp.slitCountN + ' 条';
        dom.roDiff2.textContent = Math.round(ge.linesPerMm) + ' 条/mm';
        dom.roDiff3.textContent = ge.order1SinTheta.toFixed(3);
        dom.roDiff4.textContent = ge.peakEnhancement + '× 尖锐亮峰';
      }
      return;
    }

    /* Polarization */
    var pp = Physics.sanitizePolarizationParams(state.polarization);
    if (pp.mode === 'analyzer') {
      var evA = Physics.evalAnalyzer(pp);
      dom.liveFormula.innerHTML = WoMath.formatPolarizationEquation(pp, evA);
      dom.roPolL1.textContent = '起偏器 P₁';
      dom.roPolL2.textContent = '检偏器 P₂ (夹角)';
      dom.roPolL3.textContent = '透射比 I₂/I₁';
      dom.roPolL4.textContent = '透射状态';
      dom.roPol1.textContent = Math.round(pp.p1Deg) + '° (I₁=50%I₀)';
      dom.roPol2.textContent = Math.round(pp.p2Deg % 180) + '° (' + Math.round(evA.acuteThetaDeg) + '°)';
      dom.roPol3.textContent = (evA.i2OverI1 * 100).toFixed(1) + '%';
      dom.roPol4.textContent = evA.isExtinction ? '完全消光（横波）' : evA.isMax ? '最大亮纹' : '部分透射';
    } else if (pp.mode === 'glare') {
      var evG = Physics.evalGlare(pp);
      dom.liveFormula.innerHTML = WoMath.formatPolarizationEquation(pp, evG);
      dom.roPolL1.textContent = '入射角 / 布儒斯特角';
      dom.roPolL2.textContent = '镜片透振轴';
      dom.roPolL3.textContent = '眩光抑制率';
      dom.roPolL4.textContent = '水下清晰度';
      dom.roPol1.textContent = Math.round(evG.incidenceDeg) + '° / ' + evG.brewsterDeg.toFixed(1) + '°';
      dom.roPol2.textContent = Math.round(evG.lensAxisDeg) + '°';
      dom.roPol3.textContent = Math.round(evG.glareSuppressionPct) + '%';
      dom.roPol4.textContent = Math.round(evG.clarityScore) + ' 分';
    } else {
      var evC = Physics.evalCinema3d(pp);
      dom.liveFormula.innerHTML = WoMath.formatPolarizationEquation(pp, evC);
      dom.roPolL1.textContent = '观影模式';
      dom.roPolL2.textContent = '歪头倾角 φ';
      dom.roPolL3.textContent = '串扰占比';
      dom.roPolL4.textContent = '视觉体验';
      dom.roPol1.textContent = pp.viewerMode === 'glasses' ? '佩戴3D眼镜' : pp.viewerMode === 'naked' ? '裸眼直看' : '闭单眼';
      dom.roPol2.textContent = Math.round(pp.tiltDeg) + '°';
      dom.roPol3.textContent = Math.round(evC.crosstalkPct) + '%';
      dom.roPol4.textContent = evC.effectLabel;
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
    if (presets.length > 0) state.activePresetId = presets[0].id;
    syncControlsFromState();
    renderActiveView();
  }

  function applyPreset(presetId) {
    var pr = Data.getPresetById(presetId);
    if (!pr) return;
    state.activeTab = pr.module;
    state.activePresetId = pr.id;
    var target = state[pr.module];
    Object.keys(pr.state).forEach(function (k) {
      target[k] = pr.state[k];
    });
    syncControlsFromState();
    renderActiveView();
  }

  function resetCurrentModule() {
    state[state.activeTab] = cloneJson(Physics.DEFAULTS[state.activeTab]);
    var presets = Data.getPresetsForModule(state.activeTab);
    state.activePresetId = presets.length > 0 ? presets[0].id : null;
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
      Object.keys(patch).forEach(function (k) {
        state[tabId][k] = patch[k];
      });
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

  function bindEvents() {
    dom.tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        switchTab(tab.getAttribute('data-tab'));
      });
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
          applyPreset(verify.getAttribute('data-verify-preset'));
          window.scrollTo({ top: 0, behavior: 'smooth' });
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
    if (dom.btnProjection) {
      dom.btnProjection.addEventListener('click', function () {
        setProjectionMode(!state.projectionMode);
      });
    }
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

    /* Module 1: Film */
    dom.filmModeBtns.forEach(function (b) {
      b.addEventListener('click', function () { state.film.mode = b.getAttribute('data-film-mode'); state.activePresetId = null; syncControlsFromState(); renderActiveView(); });
    });
    dom.filmLightBtns.forEach(function (b) {
      b.addEventListener('click', function () { state.film.lightMode = b.getAttribute('data-film-light'); state.activePresetId = null; syncControlsFromState(); renderActiveView(); });
    });
    dom.filmProfileBtns.forEach(function (b) {
      b.addEventListener('click', function () { state.film.profile = b.getAttribute('data-film-profile'); state.activePresetId = null; syncControlsFromState(); renderActiveView(); });
    });
    dom.sliderFilmLambda.addEventListener('input', function () { state.film.lambdaNm = Number(this.value); syncControlsFromState(); renderActiveView(); });
    dom.sliderFilmN.addEventListener('input', function () { state.film.nFilm = Number(this.value); syncControlsFromState(); renderActiveView(); });
    dom.sliderFilmProbe.addEventListener('input', function () { state.film.probeU = Number(this.value) / 100; syncControlsFromState(); renderActiveView(); });
    dom.sliderArD.addEventListener('input', function () { state.film.arThicknessNm = Number(this.value); syncControlsFromState(); renderActiveView(); });
    dom.sliderArNf.addEventListener('input', function () { state.film.nArFilm = Number(this.value); syncControlsFromState(); renderActiveView(); });
    dom.sliderArLambda.addEventListener('input', function () { state.film.lambdaNm = Number(this.value); syncControlsFromState(); renderActiveView(); });
    if (dom.btnArSnapMin) {
      dom.btnArSnapMin.addEventListener('click', function () {
        state.film.arThicknessNm = Math.round(state.film.lambdaNm / (4 * state.film.nArFilm));
        syncControlsFromState();
        renderActiveView();
      });
    }
    dom.toggleFilmDrain.addEventListener('change', function () { state.film.draining = this.checked; syncControlsFromState(); renderActiveView(); });
    dom.toggleFilmPhase.addEventListener('change', function () { state.film.showPhaseDiagram = this.checked; renderActiveView(); });

    /* Module 2: Wedge */
    dom.wedgeDefectBtns.forEach(function (b) {
      b.addEventListener('click', function () { state.wedge.defectType = b.getAttribute('data-wedge-defect'); state.activePresetId = null; syncControlsFromState(); renderActiveView(); });
    });
    dom.sliderWedgeSpacer.addEventListener('input', function () { state.wedge.spacerUm = Number(this.value); syncControlsFromState(); renderActiveView(); });
    dom.sliderWedgeDepth.addEventListener('input', function () { state.wedge.defectHalfLam = Number(this.value); syncControlsFromState(); renderActiveView(); });
    dom.sliderWedgeLambda.addEventListener('input', function () { state.wedge.lambdaNm = Number(this.value); syncControlsFromState(); renderActiveView(); });
    dom.sliderWedgeOrder.addEventListener('input', function () { state.wedge.contourOrder = Number(this.value); syncControlsFromState(); renderActiveView(); });
    dom.toggleWedgeContour.addEventListener('change', function () { state.wedge.showContour = this.checked; renderActiveView(); });
    dom.toggleWedgeLabels.addEventListener('change', function () { state.wedge.showSurfaceLabels = this.checked; renderActiveView(); });

    /* Module 3: Diffraction */
    dom.diffModeBtns.forEach(function (b) {
      b.addEventListener('click', function () { state.diffraction.mode = b.getAttribute('data-diff-mode'); state.activePresetId = null; syncControlsFromState(); renderActiveView(); });
    });
    dom.diffLightBtns.forEach(function (b) {
      b.addEventListener('click', function () { state.diffraction.lightMode = b.getAttribute('data-diff-light'); state.activePresetId = null; syncControlsFromState(); renderActiveView(); });
    });
    dom.sliderDiffLambda.addEventListener('input', function () { state.diffraction.lambdaNm = Number(this.value); syncControlsFromState(); renderActiveView(); });
    dom.sliderDiffA.addEventListener('input', function () { state.diffraction.aMm = Number(this.value); syncControlsFromState(); renderActiveView(); });
    dom.sliderDiffL.addEventListener('input', function () { state.diffraction.lM = Number(this.value); syncControlsFromState(); renderActiveView(); });
    dom.sliderDiffD.addEventListener('input', function () { state.diffraction.apertureDMm = Number(this.value); syncControlsFromState(); renderActiveView(); });
    dom.sliderDiffDiskD.addEventListener('input', function () { state.diffraction.diskDMm = Number(this.value); syncControlsFromState(); renderActiveView(); });
    dom.sliderDiffDiskL.addEventListener('input', function () { state.diffraction.diskLM = Number(this.value); syncControlsFromState(); renderActiveView(); });
    dom.sliderDiffN.addEventListener('input', function () { state.diffraction.slitCountN = Number(this.value); syncControlsFromState(); renderActiveView(); });
    dom.sliderDiffGratingD.addEventListener('input', function () { state.diffraction.gratingDUm = Number(this.value); syncControlsFromState(); renderActiveView(); });
    dom.toggleDiffBoost.addEventListener('change', function () { state.diffraction.boostSideLobes = this.checked; renderActiveView(); });
    dom.toggleDiffShadow.addEventListener('change', function () { state.diffraction.showShadowBoundary = this.checked; renderActiveView(); });

    /* Module 4: Polarization */
    dom.polModeBtns.forEach(function (b) {
      b.addEventListener('click', function () { state.polarization.mode = b.getAttribute('data-pol-mode'); state.activePresetId = null; syncControlsFromState(); renderActiveView(); });
    });
    dom.sliderPolP1.addEventListener('input', function () { state.polarization.p1Deg = Number(this.value); syncControlsFromState(); renderActiveView(); });
    dom.sliderPolP2.addEventListener('input', function () { state.polarization.p2Deg = Number(this.value); syncControlsFromState(); renderActiveView(); });
    dom.polRelChips.forEach(function (c) {
      c.addEventListener('click', function () {
        state.polarization.p2Deg = (state.polarization.p1Deg + Number(c.getAttribute('data-pol-rel'))) % 360;
        syncControlsFromState();
        renderActiveView();
      });
    });
    dom.togglePolAnalogy.addEventListener('change', function () { state.polarization.showMechanicalAnalogy = this.checked; renderActiveView(); });
    dom.polMediumBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        state.polarization.medium = b.getAttribute('data-pol-medium');
        state.polarization.incidenceDeg = state.polarization.medium === 'glass' ? 56 : 53;
        syncControlsFromState();
        renderActiveView();
      });
    });
    dom.sliderPolInc.addEventListener('input', function () { state.polarization.incidenceDeg = Number(this.value); syncControlsFromState(); renderActiveView(); });
    dom.sliderPolLens.addEventListener('input', function () { state.polarization.lensAxisDeg = Number(this.value); syncControlsFromState(); renderActiveView(); });
    dom.polViewerBtns.forEach(function (b) {
      b.addEventListener('click', function () { state.polarization.viewerMode = b.getAttribute('data-pol-viewer'); syncControlsFromState(); renderActiveView(); });
    });
    dom.sliderPolTilt.addEventListener('input', function () { state.polarization.tiltDeg = Number(this.value); syncControlsFromState(); renderActiveView(); });

    ['film', 'wedge', 'diffraction', 'polarization'].forEach(bindPointerForCanvas);

    document.addEventListener('keydown', function (e) {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.key === '1') switchTab('film');
      else if (e.key === '2') switchTab('wedge');
      else if (e.key === '3') switchTab('diffraction');
      else if (e.key === '4') switchTab('polarization');
      else if (e.key === ' ') {
        e.preventDefault();
        state.playing = !state.playing;
        syncControlsFromState();
      } else if (e.key === 'r' || e.key === 'R') {
        resetCurrentModule();
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        var delta = e.key === 'ArrowRight' ? 2 : -2;
        if (state.activeTab === 'polarization' && state.polarization.mode === 'analyzer') {
          state.polarization.p2Deg = (state.polarization.p2Deg + delta + 360) % 360;
          syncControlsFromState();
          renderActiveView();
        } else if (state.activeTab === 'film' && state.film.mode === 'soap') {
          state.film.probeU = Physics.clamp(state.film.probeU + delta * 0.01, 0, 1);
          syncControlsFromState();
          renderActiveView();
        }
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
      state.t += dt;
      if (state.activeTab === 'film' || (state.activeTab === 'polarization' && state.polarization.mode === 'analyzer')) {
        if (state.activeTab === 'film' && state.film.draining) {
          updateTelemetryAndFormula();
        }
        renderActiveView();
      }
    }
    rafId = window.requestAnimationFrame(tick);
  }

  function init() {
    cacheDom();
    renderQuizGrid();
    syncControlsFromState();
    bindEvents();
    renderActiveView();

    root.__EDU_WO_SIM__ = {
      getState: function () { return cloneJson(state); },
      switchTab: switchTab,
      applyPreset: applyPreset,
      reset: resetCurrentModule
    };

    WoLab.App = root.__EDU_WO_SIM__;
    if (rafId === null) rafId = window.requestAnimationFrame(tick);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
