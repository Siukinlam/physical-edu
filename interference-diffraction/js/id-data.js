/**
 * Pedagogical data catalog for Mechanical Wave Interference & Diffraction Interactive Lab.
 * Includes module metadata, 14 classroom presets (4/3/4/3), and 8 misconception micro-checks.
 * Classic <script defer> UMD dual-export attaching to window.EduIdLab.Data.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.EduIdLab = root.EduIdLab || {};
    root.EduIdLab.Data = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function () {
    'use strict';

    var TAB_ORDER = Object.freeze(['interference', 'coherence', 'singleSlit', 'synthesis']);

    var MODULE_META = Object.freeze({
      interference: Object.freeze({
        id: 'interference',
        title: '双波源二维干涉：波程差判别与加强减弱区',
        subtitle: '在波槽中拖动探测质点 P，对比教科书波峰/波谷圆弧、加强减弱双曲线与右侧 P 点实时合成振动',
        canvasIds: Object.freeze(['canvas-interference'])
      }),
      coherence: Object.freeze({
        id: 'coherence',
        title: '稳定干涉的相干条件：同频恒相差 vs 异频条纹漂移',
        subtitle: '对比同频相干波的稳定双曲线与异频波的条纹漂移、拍频交替强弱，理解频率相同与相位差恒定的必要性',
        canvasIds: Object.freeze(['canvas-coherence'])
      }),
      singleSlit: Object.freeze({
        id: 'singleSlit',
        title: '单缝衍射与明显衍射条件：波绕过狭缝的惠更斯叠加',
        subtitle: '直接拖动缝口挡板或调节缝宽 a 与波长 λ，观察 λ ≳ a 时的扇形绕射与右侧屏幕振幅分布 A(y)',
        canvasIds: Object.freeze(['canvas-single-slit'])
      }),
      synthesis: Object.freeze({
        id: 'synthesis',
        title: '障碍物衍射与双缝综合：绕射阴影与干涉衍射调制',
        subtitle: '切换障碍物绕射与双缝综合实验，直接拖动障碍物尺寸 b 或调节双缝间距 d 与缝宽 a 观察衍射包络',
        canvasIds: Object.freeze(['canvas-synthesis'])
      })
    });

    /**
     * 14 curated classroom teaching presets across the 4 modules (4 / 3 / 4 / 3).
     */
    var PRESETS = Object.freeze([
      /* ---- Module 1: Two-Source Interference (4 presets) ---- */
      Object.freeze({
        id: 'int-standard',
        module: 'interference',
        labelHtml: '标准同相双源 <span class="preset-meta">(中央加强)</span>',
        description: '同相双波源（d = 6.0 m，λ = 2.0 m），质点 P 位于中垂线 Δr = 0 处，观察振幅叠加为 2A 且仍周期性经过波谷与平衡位置',
        t: 0,
        playing: true,
        state: Object.freeze({
          lambda: 2.0,
          d: 6.0,
          period: 1.6,
          A1: 2.0,
          A2: 2.0,
          phaseMode: 'inphase',
          displayMode: 'wave',
          probeX: 0.0,
          probeY: 2.2,
          showWavefronts: true,
          showHyperbolas: true,
          showRays: true
        })
      }),
      Object.freeze({
        id: 'int-destructive',
        module: 'interference',
        labelHtml: '半波程差减弱 <span class="preset-meta">(<span class="op-greek">Δ</span><span class="var">r</span> = <span class="var">λ</span>/2)</span>',
        description: '质点 P 位于第一条减弱双曲线（Δr = 0.5λ），两列等幅波在 P 点始终反相抵消，合成位移恒为零',
        t: 0,
        playing: true,
        state: Object.freeze({
          lambda: 2.0,
          d: 6.0,
          period: 1.6,
          A1: 2.0,
          A2: 2.0,
          phaseMode: 'inphase',
          displayMode: 'wave',
          probeX: 0.6181,
          probeY: 2.15,
          showWavefronts: true,
          showHyperbolas: true,
          showRays: true
        })
      }),
      Object.freeze({
        id: 'int-antiphase',
        module: 'interference',
        labelHtml: '反相双波源 <span class="preset-meta">(<span class="op-greek">Δ</span><span class="var">φ</span><sub>0</sub> = <span class="var">π</span>)</span>',
        description: '两波源起振步调完全相反：中垂线（Δr = 0）由加强变为减弱，半奇数倍波长处反而成为振动加强区',
        t: 0,
        playing: true,
        state: Object.freeze({
          lambda: 2.0,
          d: 6.0,
          period: 1.6,
          A1: 2.0,
          A2: 2.0,
          phaseMode: 'antiphase',
          displayMode: 'wave',
          probeX: 0.0,
          probeY: 2.2,
          showWavefronts: true,
          showHyperbolas: true,
          showRays: true
        })
      }),
      Object.freeze({
        id: 'int-unequal-amp',
        module: 'interference',
        labelHtml: '不等幅减弱点 <span class="preset-meta">(<span class="var">A</span><sub>1</sub> ≠ <span class="var">A</span><sub>2</sub>)</span>',
        description: 'A1 = 2.0 cm、A2 = 1.0 cm：即使 P 处于 Δr = 0.5λ 的减弱点，合成振幅仍为 |A1 - A2| = 1.0 cm，并非静止不动',
        t: 0,
        playing: true,
        state: Object.freeze({
          lambda: 2.0,
          d: 6.0,
          period: 1.6,
          A1: 2.0,
          A2: 1.0,
          phaseMode: 'inphase',
          displayMode: 'wave',
          probeX: 0.6181,
          probeY: 2.15,
          showWavefronts: false,
          showHyperbolas: true,
          showRays: true
        })
      }),

      /* ---- Module 2: Coherence Explorer (3 presets) ---- */
      Object.freeze({
        id: 'coh-stable',
        module: 'coherence',
        labelHtml: '同频相干稳定',
        description: 'f1 = f2 = 0.60 Hz、Δφ0 = 0：空间加强与减弱双曲线位置恒定不变，P 点保持恒定振幅振动',
        t: 0,
        playing: true,
        state: Object.freeze({
          mode: 'coherent',
          f1: 0.6,
          f2: 0.6,
          v: 1.5,
          d: 5.6,
          deltaPhi0: 0,
          A: 2.0,
          displayMode: 'wave',
          probeX: 0.0,
          probeY: 2.2
        })
      }),
      Object.freeze({
        id: 'coh-phase-shift',
        module: 'coherence',
        labelHtml: '恒定相差平移 <span class="preset-meta">(<span class="op-greek">Δ</span><span class="var">φ</span><sub>0</sub> = <span class="var">π</span>/2)</span>',
        description: '同频但存在恒定初相位差 π/2：稳定干涉图样依然形成，但整组加强/减弱双曲线发生整体平移',
        t: 0,
        playing: true,
        state: Object.freeze({
          mode: 'coherent',
          f1: 0.6,
          f2: 0.6,
          v: 1.5,
          d: 5.6,
          deltaPhi0: Math.PI / 2,
          A: 2.0,
          displayMode: 'wave',
          probeX: 0.0,
          probeY: 2.2
        })
      }),
      Object.freeze({
        id: 'coh-beats',
        module: 'coherence',
        labelHtml: '异频条纹漂移 <span class="preset-meta">(<span class="var">f</span><sub>1</sub> ≠ <span class="var">f</span><sub>2</sub>)</span>',
        description: 'f1 = 0.60 Hz、f2 = 0.78 Hz：相位差随时间持续变化，干涉条纹不停滑动，P 点呈现周期性拍频起伏，无法形成稳定干涉',
        t: 0,
        playing: true,
        state: Object.freeze({
          mode: 'incoherent',
          f1: 0.6,
          f2: 0.78,
          v: 1.5,
          d: 5.6,
          deltaPhi0: 0,
          A: 2.0,
          displayMode: 'wave',
          probeX: 0.0,
          probeY: 2.2
        })
      }),

      /* ---- Module 3: Single-Slit Diffraction (4 presets) ---- */
      Object.freeze({
        id: 'diff-narrow',
        module: 'singleSlit',
        labelHtml: '窄缝明显衍射 <span class="preset-meta">(<span class="var">a</span> &lt; <span class="var">λ</span>)</span>',
        description: '缝宽 a = 0.8 m 小于波长 λ = 2.0 m：狭缝近似成为新点波源，波呈半圆形向两侧阴影区显著扩散',
        t: 0,
        playing: true,
        state: Object.freeze({
          slitWidth: 0.8,
          lambda: 2.0,
          period: 1.6,
          A: 2.0,
          displayMode: 'wave',
          showShadow: true,
          showHuygens: true,
          showScreenProfile: true
        })
      }),
      Object.freeze({
        id: 'diff-comparable',
        module: 'singleSlit',
        labelHtml: '缝宽波长相当 <span class="preset-meta">(<span class="var">a</span> = <span class="var">λ</span>)</span>',
        description: '缝宽 a = 2.0 m 与波长 λ = 2.0 m 相等：满足明显衍射条件，大量波能量绕入几何阴影区',
        t: 0,
        playing: true,
        state: Object.freeze({
          slitWidth: 2.0,
          lambda: 2.0,
          period: 1.6,
          A: 2.0,
          displayMode: 'wave',
          showShadow: true,
          showHuygens: true,
          showScreenProfile: true
        })
      }),
      Object.freeze({
        id: 'diff-wide',
        module: 'singleSlit',
        labelHtml: '宽缝直线传播 <span class="preset-meta">(<span class="var">a</span> ≫ <span class="var">λ</span>)</span>',
        description: '缝宽 a = 5.0 m 远大于波长 λ = 0.9 m：衍射依然存在但极不明显，波近似沿直线前进，两侧阴影分明',
        t: 0,
        playing: true,
        state: Object.freeze({
          slitWidth: 5.0,
          lambda: 0.9,
          period: 1.4,
          A: 2.0,
          displayMode: 'wave',
          showShadow: true,
          showHuygens: false,
          showScreenProfile: true
        })
      }),
      Object.freeze({
        id: 'diff-long-wave',
        module: 'singleSlit',
        labelHtml: '增大波长增强衍射',
        description: '保持较宽狭缝 a = 2.6 m 不变，将波长增大至 λ = 3.2 m：λ/a > 1 后衍射重新变得极其明显',
        t: 0,
        playing: true,
        state: Object.freeze({
          slitWidth: 2.6,
          lambda: 3.2,
          period: 2.0,
          A: 2.0,
          displayMode: 'wave',
          showShadow: true,
          showHuygens: true,
          showScreenProfile: true
        })
      }),

      /* ---- Module 4: Obstacle Diffraction & Double-Slit Synthesis (3 presets) ---- */
      Object.freeze({
        id: 'syn-small-obs',
        module: 'synthesis',
        labelHtml: '小障碍物明显绕射',
        description: '障碍物宽度 b = 0.8 m 小于波长 λ = 2.2 m：波绕过障碍物后迅速合拢，后方几乎没有静水阴影区',
        t: 0,
        playing: true,
        state: Object.freeze({
          submode: 'obstacle',
          obstacleWidth: 0.8,
          slitWidth: 0.9,
          slitSep: 3.4,
          lambda: 2.2,
          period: 1.6,
          A: 2.0,
          displayMode: 'wave',
          showShadow: true,
          showEnvelope: true
        })
      }),
      Object.freeze({
        id: 'syn-large-obs',
        module: 'synthesis',
        labelHtml: '大障碍物清晰阴影',
        description: '障碍物宽度 b = 4.6 m 远大于波长 λ = 0.9 m：后方形成宽大的静水几何阴影区（类比可见光遇墙体）',
        t: 0,
        playing: true,
        state: Object.freeze({
          submode: 'obstacle',
          obstacleWidth: 4.6,
          slitWidth: 0.9,
          slitSep: 3.4,
          lambda: 0.9,
          period: 1.4,
          A: 2.0,
          displayMode: 'wave',
          showShadow: true,
          showEnvelope: true
        })
      }),
      Object.freeze({
        id: 'syn-double-slit',
        module: 'synthesis',
        labelHtml: '双缝衍射与干涉综合',
        description: '平面波经双窄缝先各自衍射展宽，再在后方交叠干涉，屏幕呈现受单缝衍射包络调制的明暗干涉条纹',
        t: 0,
        playing: true,
        state: Object.freeze({
          submode: 'doubleSlit',
          obstacleWidth: 1.4,
          slitWidth: 0.9,
          slitSep: 3.4,
          lambda: 1.4,
          period: 1.6,
          A: 2.0,
          displayMode: 'amplitude',
          showShadow: true,
          showEnvelope: true
        })
      })
    ]);

    /**
     * 8 high-frequency high-school physics misconception micro-checks.
     */
    var QUIZZES = Object.freeze([
      Object.freeze({
        id: 'q1-constructive-always-crest',
        stemHtml: '1. 两列同相相干波发生干涉时，关于某「振动加强点」的运动状态，下列说法正确的是？',
        options: Object.freeze([
          '该点位移始终保持最大，一直停留在波峰处',
          '该点以最大振幅 A1 + A2 做简谐振动，也会经过平衡位置与波谷',
          '该点在波峰与波谷间跳动，但不会经过平衡位置',
          '该点振幅随时间周期性在 0 与 2A 之间变化'
        ]),
        correctIndex: 1,
        explanationHtml:
          '<strong>易错辨析：</strong>「加强」指的是<strong>振幅最大</strong>（<span class="var">A</span><sub>合</sub> = <span class="var">A</span><sub>1</sub> + <span class="var">A</span><sub>2</sub>），而不是位移始终最大！加强点仍以原频率做简谐运动，在每一周期内都会经过波峰、平衡位置（瞬时位移为 0）与波谷。',
        verifyPresetId: 'int-standard'
      }),
      Object.freeze({
        id: 'q2-destructive-unequal-amp',
        stemHtml: '2. 两列同频相干波振幅分别为 <span class="var">A</span><sub>1</sub> = 2.0 cm、<span class="var">A</span><sub>2</sub> = 1.0 cm，则干涉减弱点处的质点将如何运动？',
        options: Object.freeze([
          '始终静止在平衡位置不动',
          '以 1.0 cm 的振幅持续做简谐振动',
          '以 3.0 cm 的振幅持续做简谐振动',
          '交替处于加强和减弱状态'
        ]),
        correctIndex: 1,
        explanationHtml:
          '<strong>关键结论：</strong>减弱点的合成振幅为 |<span class="var">A</span><sub>1</sub> − <span class="var">A</span><sub>2</sub>|。只有两列波<strong>等幅</strong>（<span class="var">A</span><sub>1</sub> = <span class="var">A</span><sub>2</sub>）时减弱点才始终静止；不等幅时减弱点仍以 1.0 cm 的较小振幅振动。',
        verifyPresetId: 'int-unequal-amp'
      }),
      Object.freeze({
        id: 'q3-antiphase-bisector',
        stemHtml: '3. 若两个相干波源 <span class="var">S</span><sub>1</sub>、<span class="var">S</span><sub>2</sub> 频率相同但起振方向始终相反（初相差 <span class="op-greek">Δ</span><span class="var">φ</span><sub>0</sub> = <span class="var">π</span>），则 <span class="var">S</span><sub>1</sub><span class="var">S</span><sub>2</sub> 中垂线上各点是？',
        options: Object.freeze([
          '全部为振动加强点',
          '全部为振动减弱点',
          '交替出现加强点与减弱点',
          '无法形成稳定的干涉图样'
        ]),
        correctIndex: 1,
        explanationHtml:
          '<strong>波程差判别陷阱：</strong>中垂线上各点波程差 <span class="op-greek">Δ</span><span class="var">r</span> = 0，但由于两波源本身反相，两列波传到中垂线时相位差恒为 <span class="var">π</span>，故中垂线上处处为<strong>振动减弱点</strong>！',
        verifyPresetId: 'int-antiphase'
      }),
      Object.freeze({
        id: 'q4-different-freq',
        stemHtml: '4. 同一介质中两列频率不同的机械波相遇时，下列描述最准确的是？',
        options: Object.freeze([
          '两列波互不叠加，各自独立穿过',
          '满足叠加原理，但相位差随时间变化，无法形成稳定干涉图样',
          '可以形成稳定干涉，只是条纹间距随频率差变化',
          '相遇区所有质点振幅恒为零'
        ]),
        correctIndex: 1,
        explanationHtml:
          '<strong>叠加 vs 干涉：</strong>任何两列波相遇都满足<strong>叠加原理</strong>；但只有频率相同、相位差恒定的相干波才能形成强弱分布固定的<strong>稳定干涉图样</strong>。异频波相遇时强弱区不停漂移，单个质点出现拍频起伏。',
        verifyPresetId: 'coh-beats'
      }),
      Object.freeze({
        id: 'q5-diffraction-always',
        stemHtml: '5. 当水波通过宽度远大于波长的宽缝（<span class="var">a</span> ≫ <span class="var">λ</span>）时，关于衍射现象的正确认识是？',
        options: Object.freeze([
          '完全不发生衍射现象',
          '依然发生衍射，但衍射不明显，波近似沿直线传播',
          '只发生反射，不发生透射与衍射',
          '水波波长会自动增大到与缝宽相等'
        ]),
        correctIndex: 1,
        explanationHtml:
          '<strong>高频误区纠正：</strong>衍射是波的固有属性，<strong>任何尺度下都会发生衍射</strong>！<span class="var">a</span> ≲ <span class="var">λ</span> 是发生<strong>「明显衍射」</strong>的条件，而不是发生衍射的条件。',
        verifyPresetId: 'diff-wide'
      }),
      Object.freeze({
        id: 'q6-enhance-diffraction',
        stemHtml: '6. 在单缝水波衍射实验中，若要使观察到的衍射现象更加明显，可采取的措施是？',
        options: Object.freeze([
          '增大缝宽 a，同时增大波源频率 f',
          '减小缝宽 a，或降低波源频率 f（使波长 λ 增大）',
          '增大缝宽 a，并增大波源振幅 A',
          '减小波长 λ，同时保持缝宽不变'
        ]),
        correctIndex: 1,
        explanationHtml:
          '<strong>决定比值 <span class="var">λ</span>/<span class="var">a</span>：</strong>介质不变时波速 <span class="var">v</span> 恒定，降低波源频率 <span class="var">f</span> 会增大波长 <span class="var">λ</span> = <span class="var">v</span>/<span class="var">f</span>；再配合减小缝宽 <span class="var">a</span>，比值 <span class="var">λ</span>/<span class="var">a</span> 显著提高，绕射更加明显。',
        verifyPresetId: 'diff-long-wave'
      }),
      Object.freeze({
        id: 'q7-hear-not-see',
        stemHtml: '7. 生活中常说「闻其声而不见其人」，墙后说话能听到却看不到人，其核心波动原因是？',
        options: Object.freeze([
          '声波传播速度比光波快，先绕过墙体',
          '声波是纵波能衍射，光波是横波不能衍射',
          '声波波长与墙体门窗尺度相当容易明显衍射，而可见光波长极短几乎直线传播',
          '墙体只吸收光波，完全不吸收声波'
        ]),
        correctIndex: 2,
        explanationHtml:
          '<strong>尺度对比：</strong>常见声波波长约 0.2 m–5 m，与门窗、柱子尺寸相近，易绕过障碍物；可见光波长约 400–700 nm，远小于日常障碍物，因此后方阴影边界清晰。',
        verifyPresetId: 'syn-small-obs'
      }),
      Object.freeze({
        id: 'q8-double-slit-role',
        stemHtml: '8. 在平面波入射的双缝实验中，单缝衍射与双缝干涉之间存在怎样的内在联系？',
        options: Object.freeze([
          '两者完全无关，双缝实验只涉及干涉不涉及衍射',
          '每条窄缝先发生衍射使波扇形展开交叠，两束相干波再叠加形成受衍射包络调制的干涉条纹',
          '只要两条缝越宽，两束波越容易交叠形成更多清晰条纹',
          '单缝衍射只在障碍物边缘出现，不影响中央条纹强度'
        ]),
        correctIndex: 1,
        explanationHtml:
          '<strong>统一图景：</strong>窄缝首先通过<strong>衍射</strong>把平面波展宽为相干柱面波并相互交叠，随后两束波发生<strong>干涉</strong>；屏幕上的实际振幅分布等于双缝干涉因子与单缝衍射包络的乘积！',
        verifyPresetId: 'syn-double-slit'
      })
    ]);

    function getPresetsForModule(moduleId) {
      var list = [];
      for (var i = 0; i < PRESETS.length; i += 1) {
        if (PRESETS[i].module === moduleId) {
          list.push(PRESETS[i]);
        }
      }
      return list;
    }

    function getPresetById(id) {
      for (var i = 0; i < PRESETS.length; i += 1) {
        if (PRESETS[i].id === id) {
          return PRESETS[i];
        }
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
