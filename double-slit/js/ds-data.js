/**
 * Pedagogical Data Catalog for Young's Double-Slit Interference Interactive Lab.
 * Includes module metadata, 14 classroom presets (4/3/4/3), and 8 Gaokao misconception micro-checks.
 * Classic <script defer> UMD dual-export attaching to window.EduDsLab.Data.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.EduDsLab = root.EduDsLab || {};
    root.EduDsLab.Data = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function () {
    'use strict';

    var TAB_ORDER = Object.freeze(['bench', 'spectrum', 'measure', 'envelope']);

    var MODULE_META = Object.freeze({
      bench: Object.freeze({
        id: 'bench',
        title: '杨氏双缝光路与光程差：等间距条纹 Δx = (l/d)λ',
        subtitle: '在右侧观察屏拖动探测点 P，直观查看 d sinθ 光程差构造、介质折射率压缩与上缝插玻璃片平移效应',
        canvasIds: Object.freeze(['canvas-ds-bench'])
      }),
      spectrum: Object.freeze({
        id: 'spectrum',
        title: '单色光光谱对比与白光双缝干涉：中央白纹与「内紫、外红」',
        subtitle: '31 波长真实光谱积分呈现白光彩色条纹，对比紫/绿/红光条纹间距差异或双单色光上下同屏对照',
        canvasIds: Object.freeze(['canvas-ds-spectrum'])
      }),
      measure: Object.freeze({
        id: 'measure',
        title: '实验：用双缝干涉测量光的波长（分划板与螺旋测微器读数）',
        subtitle: '拖动目镜手轮对齐亮纹中心，依次记录起始位置 a₁ 与间隔 N 条后的 a₂，练习累积法测波长与盲测挑战',
        canvasIds: Object.freeze(['canvas-ds-measure'])
      }),
      envelope: Object.freeze({
        id: 'envelope',
        title: '双缝干涉 vs 单缝衍射：有限缝宽衍射包络、遮缝对比与缺级现象',
        subtitle: '对比双缝等距亮纹与单缝宽大中央亮纹，遮住一缝验证中央光强降为 1/4，并调节 d/a 观察整数倍缺级',
        canvasIds: Object.freeze(['canvas-ds-envelope'])
      })
    });

    var PRESETS = Object.freeze([
      /* ---- Module 1: Optical Bench (4 presets) ---- */
      Object.freeze({
        id: 'ds-hene-red',
        module: 'bench',
        labelHtml: '氦氖红光标准 <span class="preset-meta">(633 nm)</span>',
        description: '经典氦氖激光（λ = 633 nm，d = 0.30 mm，l = 1.00 m），P 位于第 1 级亮纹 Δr = λ',
        state: Object.freeze({
          lambdaNm: 633,
          dMm: 0.30,
          lM: 1.00,
          nMedium: 1.00,
          plateShiftLam: 0.0,
          probeXMm: 2.11,
          showZoomInset: true,
          showSpacingBracket: true,
          showOrderLabels: true
        })
      }),
      Object.freeze({
        id: 'ds-violet-narrow',
        module: 'bench',
        labelHtml: '紫光窄条纹 <span class="preset-meta">(420 nm)</span>',
        description: '换用短波长紫光（420 nm）：条纹间距 Δx 明显变密，P 停在第一级暗纹处（Δr = 0.5λ）',
        state: Object.freeze({
          lambdaNm: 420,
          dMm: 0.30,
          lM: 1.00,
          nMedium: 1.00,
          plateShiftLam: 0.0,
          probeXMm: 0.70,
          showZoomInset: true,
          showSpacingBracket: true,
          showOrderLabels: true
        })
      }),
      Object.freeze({
        id: 'ds-water-medium',
        module: 'bench',
        labelHtml: '水中双缝干涉 <span class="preset-meta">(n = 1.33)</span>',
        description: '双缝与光屏间充满清水（n = 1.33）：光频率不变、波长缩为 λ₀/n，条纹间距同步压缩为 1/n',
        state: Object.freeze({
          lambdaNm: 633,
          dMm: 0.30,
          lM: 1.00,
          nMedium: 1.33,
          plateShiftLam: 0.0,
          probeXMm: 1.586,
          showZoomInset: true,
          showSpacingBracket: true,
          showOrderLabels: true
        })
      }),
      Object.freeze({
        id: 'ds-glass-plate',
        module: 'bench',
        labelHtml: '上缝插玻璃片 <span class="preset-meta">(条纹上移)</span>',
        description: '在上缝 S₁ 后插入透明玻璃薄片引入 1.5λ 附加光程：中央零级亮纹向被遮挡的上缝一侧整体平移！',
        state: Object.freeze({
          lambdaNm: 532,
          dMm: 0.30,
          lM: 1.00,
          nMedium: 1.00,
          plateShiftLam: 1.5,
          probeXMm: 2.66,
          showZoomInset: true,
          showSpacingBracket: true,
          showOrderLabels: true
        })
      }),

      /* ---- Module 2: Spectrum & White Light (3 presets) ---- */
      Object.freeze({
        id: 'sp-white-classic',
        module: 'spectrum',
        labelHtml: '经典白光彩色条纹',
        description: '中央 k = 0 为纯白亮纹，两侧出现彩色条纹（靠近中央为紫、远离中央为红），高级次相互重叠淡化',
        state: Object.freeze({
          mode: 'white',
          dMm: 0.32,
          lM: 1.00,
          lambdaANm: 650,
          lambdaBNm: 440,
          cursorXMm: 1.66,
          showOrders: true,
          showRgbCurves: true
        })
      }),
      Object.freeze({
        id: 'sp-white-wide',
        module: 'spectrum',
        labelHtml: '小缝距展开色带 <span class="preset-meta">(d = 0.20 mm)</span>',
        description: '减小缝距 d 使各色条纹间距整体拉宽，清晰观察第 1 级色带内紫外红的色散展开',
        state: Object.freeze({
          mode: 'white',
          dMm: 0.20,
          lM: 1.10,
          lambdaANm: 650,
          lambdaBNm: 440,
          cursorXMm: 2.85,
          showOrders: true,
          showRgbCurves: true
        })
      }),
      Object.freeze({
        id: 'sp-red-vs-violet',
        module: 'spectrum',
        labelHtml: '红光 vs 紫光同屏对照',
        description: '相同 d、l 下红光（650 nm）与紫光（420 nm）上下同屏对照，直观验证 Δx_红 / Δx_紫 = λ_红 / λ_紫 ≈ 1.55',
        state: Object.freeze({
          mode: 'dualMono',
          dMm: 0.32,
          lM: 1.00,
          lambdaANm: 650,
          lambdaBNm: 420,
          cursorXMm: 2.03,
          showOrders: true,
          showRgbCurves: true
        })
      }),

      /* ---- Module 3: Wavelength Measurement Lab (4 presets) ---- */
      Object.freeze({
        id: 'ms-sodium-demo',
        module: 'measure',
        labelHtml: '钠黄光标准示范 <span class="preset-meta">(589 nm)</span>',
        description: '已示范记下 N = 5 个亮纹间距起止读数，展示累积法求 Δx 与螺旋测微器精读流程',
        state: Object.freeze({
          blindMode: false,
          trueLambdaNm: 589,
          dMm: 0.25,
          lM: 0.80,
          reticleMm: 11.270,
          fringeSpanN: 5,
          a1Mm: 1.846,
          a2Mm: 11.270,
          revealed: true,
          tiltedReticle: false
        })
      }),
      Object.freeze({
        id: 'ms-red-practice',
        module: 'measure',
        labelHtml: '红光手轮对准练习 <span class="preset-meta">(650 nm)</span>',
        description: '清零记录，拖动目镜分划板手轮练习对准两条亮纹中心并测出红光波长',
        state: Object.freeze({
          blindMode: false,
          trueLambdaNm: 650,
          dMm: 0.30,
          lM: 0.90,
          reticleMm: 3.600,
          fringeSpanN: 5,
          a1Mm: null,
          a2Mm: null,
          revealed: false,
          tiltedReticle: false
        })
      }),
      Object.freeze({
        id: 'ms-blind-challenge',
        module: 'measure',
        labelHtml: '未知滤光片盲测挑战',
        description: '隐藏真实波长，请移动分划板测量 N = 5 个条纹间距并自行算出波长后揭晓相对误差！',
        state: Object.freeze({
          blindMode: true,
          trueLambdaNm: 546,
          dMm: 0.25,
          lM: 0.85,
          reticleMm: 4.100,
          fringeSpanN: 5,
          a1Mm: null,
          a2Mm: null,
          revealed: false,
          tiltedReticle: false
        })
      }),
      Object.freeze({
        id: 'ms-tilted-error',
        module: 'measure',
        labelHtml: '分划板倾斜误差演示',
        description: '展示分划板中心刻线未与亮纹平行时的目镜现象，理解实验前调节拨杆使单缝与双缝平行的原因',
        state: Object.freeze({
          blindMode: false,
          trueLambdaNm: 532,
          dMm: 0.25,
          lM: 0.80,
          reticleMm: 7.500,
          fringeSpanN: 5,
          a1Mm: null,
          a2Mm: null,
          revealed: false,
          tiltedReticle: true
        })
      }),

      /* ---- Module 4: Diffraction Envelope & Blocking One Slit (3 presets) ---- */
      Object.freeze({
        id: 'env-missing-4',
        module: 'envelope',
        labelHtml: '整数倍缺级 <span class="preset-meta">(d/a = 4)</span>',
        description: 'd = 0.40 mm、a = 0.10 mm（d/a = 4）：第 ±4 级干涉主极大恰好落在单缝衍射第一级暗纹处而消失（缺级）！',
        state: Object.freeze({
          mode: 'double',
          dMm: 0.40,
          aMm: 0.10,
          lambdaNm: 532,
          lM: 1.00,
          showEnvelope: true,
          showMissingOrders: true
        })
      }),
      Object.freeze({
        id: 'env-block-one',
        module: 'envelope',
        labelHtml: '遮住一缝变单缝衍射',
        description: '挡住双缝中的任意一条缝：等距细干涉条纹立即消失，变为中央极宽极亮、两侧急剧变暗的单缝衍射图样，中央光强降为 1/4',
        state: Object.freeze({
          mode: 'single',
          dMm: 0.40,
          aMm: 0.10,
          lambdaNm: 532,
          lM: 1.00,
          showEnvelope: true,
          showMissingOrders: false
        })
      }),
      Object.freeze({
        id: 'env-split-compare',
        module: 'envelope',
        labelHtml: '双缝 vs 单缝上下辨析',
        description: '高考高频图像辨析：上屏双缝干涉（等宽等间距、亮度缓变）与下屏单缝衍射（中央最宽最亮、两侧变窄变暗）直接对照',
        state: Object.freeze({
          mode: 'compare',
          dMm: 0.36,
          aMm: 0.12,
          lambdaNm: 633,
          lM: 1.00,
          showEnvelope: true,
          showMissingOrders: true
        })
      })
    ]);

    var QUIZZES = Object.freeze([
      Object.freeze({
        id: 'q1-spacing-formula',
        stemHtml: '1. 在杨氏双缝干涉实验中，若仅将双缝间距 <span class="var">d</span> 增大一倍，则屏上相邻亮条纹间距 <span class="op-greek">Δ</span><span class="var">x</span> 将如何变化？',
        options: Object.freeze([
          '增大为原来的 2 倍',
          '减小为原来的 1/2',
          '增大为原来的 4 倍',
          '保持不变'
        ]),
        correctIndex: 1,
        explanationHtml:
          '<strong>公式判别：</strong>由 <span class="op-greek">Δ</span><span class="var">x</span> = (<span class="var">l</span>/<span class="var">d</span>)<span class="var">λ</span> 可知，条纹间距与双缝间距 <span class="var">d</span> 成反比；<span class="var">d</span> 加倍，条纹变密，间距减半。',
        verifyPresetId: 'ds-hene-red'
      }),
      Object.freeze({
        id: 'q2-water-medium',
        stemHtml: '2. 将整套杨氏双缝干涉装置浸没在折射率 <span class="var">n</span> = 1.33 的清水中（光源波长不变），观察到的条纹间距将？',
        options: Object.freeze([
          '变宽，因为光在水中速度变慢',
          '变窄，变为空气中的 1/n',
          '保持不变，因为光源频率不变',
          '条纹完全消失'
        ]),
        correctIndex: 1,
        explanationHtml:
          '<strong>介质波长压缩：</strong>光进入介质后频率 <span class="var">f</span> 不变，波速变为 <span class="var">c</span>/<span class="var">n</span>，故波长缩短为 <span class="var">λ</span><sub>n</sub> = <span class="var">λ</span><sub>0</sub>/<span class="var">n</span>，条纹间距 <span class="op-greek">Δ</span><span class="var">x</span> 同步缩小为原来的 1/<span class="var">n</span>！',
        verifyPresetId: 'ds-water-medium'
      }),
      Object.freeze({
        id: 'q3-glass-plate-shift',
        stemHtml: '3. 在双缝干涉装置中，若在上缝 <span class="var">S</span><sub>1</sub> 后方紧贴放置一块均匀透明薄玻璃片，屏上中央零级亮纹将？',
        options: Object.freeze([
          '向下（远离 S₁ 一侧）平移',
          '向上（朝向被遮挡的 S₁ 一侧）平移，条纹间距不变',
          '位置不动，仅亮度变暗',
          '条纹间距显著变宽'
        ]),
        correctIndex: 1,
        explanationHtml:
          '<strong>等光程追踪：</strong>薄玻璃片使上缝光束光程增加 (<span class="var">n</span>−1)<span class="var">e</span>；为保持两束光总光程相等，几何路程必须满足 <span class="var">r</span><sub>1</sub> &lt; <span class="var">r</span><sub>2</sub>，故零级亮纹向<strong>上缝 <span class="var">S</span><sub>1</sub> 一侧</strong>平移，且间距不变。',
        verifyPresetId: 'ds-glass-plate'
      }),
      Object.freeze({
        id: 'q4-white-light-order',
        stemHtml: '4. 用白光做杨氏双缝干涉实验，屏上看到的条纹特征是？',
        options: Object.freeze([
          '中央为黑色暗纹，两侧为黑白相间条纹',
          '中央为白色亮纹，两侧彩色条纹靠近中央为红、远离中央为紫',
          '中央为白色亮纹，两侧彩色条纹靠近中央为紫、远离中央为红',
          '全屏均匀发白，不出现任何条纹'
        ]),
        correctIndex: 2,
        explanationHtml:
          '<strong>「内紫、外红」规律：</strong>中央处光程差恒为 0，所有色光同时加强合成为白光；两侧各级条纹位置满足 <span class="var">x</span><sub>k</sub> = <span class="var">k</span>(<span class="var">l</span>/<span class="var">d</span>)<span class="var">λ</span>，紫光波长短更靠近中央，红光波长长更偏外侧。',
        verifyPresetId: 'sp-white-classic'
      }),
      Object.freeze({
        id: 'q5-single-slit-role',
        stemHtml: '5. 在高中「用双缝干涉测量光的波长」实验光具座中，光源与双缝之间放置「单缝」的核心作用是？',
        options: Object.freeze([
          '把白光过滤成单色光',
          '获得线光源，使照到双缝上的两束光成为频率与相位关系稳定的相干光',
          '放大条纹间距便于读数',
          '消除玻璃镜片的反射杂光'
        ]),
        correctIndex: 1,
        explanationHtml:
          '<strong>相干光来源：</strong>滤光片负责得到单色光；单缝把扩展光源限制为极窄线光源，确保入射到双缝 <span class="var">S</span><sub>1</sub>、<span class="var">S</span><sub>2</sub> 的光波前相干，从而产生清晰干涉条纹。',
        verifyPresetId: 'ds-hene-red'
      }),
      Object.freeze({
        id: 'q6-measure-n-fringes',
        stemHtml: '6. 用测量头测量条纹间距时，为何要测出第 1 条亮纹到第 6 条亮纹的总距离 <span class="var">a</span><sub>6</sub> − <span class="var">a</span><sub>1</sub> 再除以 5，而不是直接测相邻两条亮纹间距？',
        options: Object.freeze([
          '因为相邻两条亮纹之间无法移动手轮',
          '累积测量多个间距再求平均，可显著减小单次读数与对准带来的偶然误差',
          '因为第 1 条到第 6 条之间恰好有 6 个间距',
          '为了抵消单缝衍射带来的系统误差'
        ]),
        correctIndex: 1,
        explanationHtml:
          '<strong>实验误差与计数陷阱：</strong>第 1 条到第 <span class="var">n</span> 条亮纹之间共有 <strong>(<span class="var">n</span> − 1)</strong> 个间距（第 1 到第 6 条共 5 个间距），累积法能将单次对准与读数偶然误差缩小为 1/5！',
        verifyPresetId: 'ms-sodium-demo'
      }),
      Object.freeze({
        id: 'q7-block-one-slit',
        stemHtml: '7. 若在双缝干涉实验进行中，用不透明纸片挡住双缝中的一条缝，屏上将看到什么现象？',
        options: Object.freeze([
          '屏上完全变黑，不再有明暗条纹',
          '干涉条纹不变，只是整体亮度减半',
          '等间距干涉条纹消失，变为中央宽而亮、两侧窄而暗的单缝衍射条纹',
          '条纹间距增大为原来的 2 倍'
        ]),
        correctIndex: 2,
        explanationHtml:
          '<strong>经典辨析：</strong>挡住一条缝后仅剩单缝通过光线，两束干涉消失，取而代之的是单缝衍射图样（中央亮纹最宽最亮，且中央光强降为双缝时的 1/4）。',
        verifyPresetId: 'env-block-one'
      }),
      Object.freeze({
        id: 'q8-missing-order',
        stemHtml: '8. 当双缝间距 <span class="var">d</span> 与单缝宽度 <span class="var">a</span> 满足 <span class="var">d</span>/<span class="var">a</span> = 4 时，屏上干涉亮纹会出现什么特殊现象？',
        options: Object.freeze([
          '所有偶数级亮纹全部消失',
          '第 ±4、±8 级干涉主极大因落在单缝衍射暗纹处而「缺级」',
          '中央亮纹变为暗纹',
          '条纹间距不再均匀'
        ]),
        correctIndex: 1,
        explanationHtml:
          '<strong>缺级条件：</strong>双缝真实光强 <span class="var">I</span> ∝ cos<sup>2</sup><span class="var">α</span> · sinc<sup>2</sup><span class="var">β</span>。当干涉极大（<span class="var">d</span>sin<span class="var">θ</span> = <span class="var">kλ</span>）与单缝衍射极小（<span class="var">a</span>sin<span class="var">θ</span> = <span class="var">mλ</span>）重合时，即 <span class="var">k</span> = <span class="var">m</span>(<span class="var">d</span>/<span class="var">a</span>) = ±4, ±8 级亮纹被包络压零消失！',
        verifyPresetId: 'env-missing-4'
      })
    ]);

    function getPresetsForModule(moduleId) {
      var out = [];
      for (var i = 0; i < PRESETS.length; i += 1) {
        if (PRESETS[i].module === moduleId) out.push(PRESETS[i]);
      }
      return out;
    }

    function getPresetById(id) {
      for (var i = 0; i < PRESETS.length; i += 1) {
        if (PRESETS[i].id === id) return PRESETS[i];
      }
      return null;
    }

    return Object.freeze({
      TAB_ORDER: TAB_ORDER,
      MODULE_META: MODULE_META,
      PRESETS: PRESETS,
      QUIZZES: QUIZZES,
      getPresetsForModule: getPresetsForModule,
      getPresetById: getPresetById
    });
  }
);
