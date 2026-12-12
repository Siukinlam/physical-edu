/**
 * Pedagogical data catalog for SHM and Mechanical Waves Interactive Lab.
 * Includes module metadata, 14 classroom presets (4/3/4/3), and 8 misconception micro-checks.
 * Zero external dependencies; classic <script defer> UMD export attaching to window.EduWaveLab.Data.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.EduWaveLab = root.EduWaveLab || {};
    root.EduWaveLab.Data = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function () {
    'use strict';

    var TAB_ORDER = Object.freeze(['shm', 'wave', 'compare', 'superposition']);

    var MODULE_META = Object.freeze({
      shm: Object.freeze({
        id: 'shm',
        title: '简谐运动全景：弹簧振子与参考圆投影',
        subtitle: '拖动振子、参考圆质点或在图像上点选时刻，观察位移、速度、加速度与能量的同步关系',
        canvasIds: Object.freeze(['canvas-shm'])
      }),
      wave: Object.freeze({
        id: 'wave',
        title: '从简谐运动到机械波：质点振动与波形传播',
        subtitle: '对比波源起振与稳态行波，观察质点沿垂直导轨原地振动及纵波疏密部移动规律',
        canvasIds: Object.freeze(['canvas-wave'])
      }),
      compare: Object.freeze({
        id: 'compare',
        title: '波动图像与振动图像联动：双图辨析与方向判别',
        subtitle: '点击或拖动曲线选定质点 P，切换传播方向并对比微平移法、同侧法与上下坡法',
        canvasIds: Object.freeze(['canvas-compare-yx', 'canvas-compare-yt'])
      }),
      superposition: Object.freeze({
        id: 'superposition',
        title: '波的叠加、独立传播与相干驻波',
        subtitle: '观察双脉冲相遇叠加与相消瞬间的质点速度，以及相干驻波的波节、波腹与包络线结构',
        canvasIds: Object.freeze(['canvas-superposition'])
      })
    });

    /**
     * 14 curated classroom teaching presets across the 4 modules (4 / 3 / 4 / 3).
     * Every preset uses semantic HTML math formatting with zero Unicode subscripts or banned copy.
     */
    var PRESETS = Object.freeze([
      /* ---- Module 1: SHM (4 presets) ---- */
      Object.freeze({
        id: 'shm-standard',
        module: 'shm',
        labelHtml: '标准弹簧振子',
        description: '默认参数：A = 5.0 cm，k = 16 N/m，m = 1.0 kg，从平衡位置正向起振',
        t: 0,
        playing: true,
        state: Object.freeze({
          oscillatorType: 'spring',
          A: 5.0,
          k: 16.0,
          m: 1.0,
          phi0: 0,
          showRefCircle: true,
          showVectors: true,
          showVaGraphs: true,
          showEnergy: true
        })
      }),
      Object.freeze({
        id: 'shm-max-disp',
        module: 'shm',
        labelHtml: '最大位移释放 <span class="preset-meta">(<span class="var">φ</span><sub>0</sub> = <span class="var">π</span>/2)</span>',
        description: '从正向最大位移静止释放：瞬时速度为零，加速度与回复力最大，机械能全为势能',
        t: 0,
        playing: false,
        state: Object.freeze({
          oscillatorType: 'spring',
          A: 6.0,
          k: 16.0,
          m: 1.0,
          phi0: Math.PI / 2,
          showRefCircle: true,
          showVectors: true,
          showVaGraphs: true,
          showEnergy: true
        })
      }),
      Object.freeze({
        id: 'shm-pendulum',
        module: 'shm',
        labelHtml: '小角度单摆 <span class="preset-meta">(<span class="var">l</span> = 1.0 <span class="unit">m</span>)</span>',
        description: '小角度单摆（最大摆角 5°）：周期由摆长与重力加速度决定，与质量及小摆角无关',
        t: 0,
        playing: true,
        state: Object.freeze({
          oscillatorType: 'pendulum',
          length: 1.0,
          gravity: 9.8,
          thetaMaxDeg: 5.0,
          phi0: 0,
          showRefCircle: true,
          showVectors: true,
          showVaGraphs: true,
          showEnergy: true
        })
      }),
      Object.freeze({
        id: 'shm-high-freq',
        module: 'shm',
        labelHtml: '大劲度高频 <span class="preset-meta">(<span class="var">k</span> = 64)</span>',
        description: '劲度系数增大为 4 倍：角频率加倍、周期减半，同等振幅下最大回复力与总机械能显著增加',
        t: 0,
        playing: true,
        state: Object.freeze({
          oscillatorType: 'spring',
          A: 4.0,
          k: 64.0,
          m: 1.0,
          phi0: 0,
          showRefCircle: true,
          showVectors: true,
          showVaGraphs: true,
          showEnergy: true
        })
      }),

      /* ---- Module 2: Wave Formation & Transverse/Longitudinal (3 presets) ---- */
      Object.freeze({
        id: 'wave-causal-up',
        module: 'wave',
        labelHtml: '波源向上起振',
        description: '因果波前演示：波源由平衡位置向上起振，后方质点依次滞后重复波源运动',
        t: 1.5,
        playing: true,
        state: Object.freeze({
          waveType: 'transverse',
          waveMode: 'causal',
          sourceInitialDir: 1,
          direction: 1,
          speed: 2.0,
          period: 2.0,
          amplitude: 3.0,
          phi0: 0,
          probeX: 2.0,
          showRails: true,
          showPhaseRuler: true
        })
      }),
      Object.freeze({
        id: 'wave-causal-down',
        module: 'wave',
        labelHtml: '波源向下起振',
        description: '波源向下起振时，波前刚到达的每个质点起振方向均向下',
        t: 1.5,
        playing: true,
        state: Object.freeze({
          waveType: 'transverse',
          waveMode: 'causal',
          sourceInitialDir: -1,
          direction: 1,
          speed: 2.0,
          period: 2.0,
          amplitude: 3.0,
          phi0: 0,
          probeX: 2.0,
          showRails: true,
          showPhaseRuler: true
        })
      }),
      Object.freeze({
        id: 'wave-longitudinal',
        module: 'wave',
        labelHtml: '纵波疏密传播',
        description: '纵波中质点沿传播方向往复振动，上方质点疏密部与下方位移图零点严格对应',
        t: 0.5,
        playing: true,
        state: Object.freeze({
          waveType: 'longitudinal',
          waveMode: 'steady',
          sourceInitialDir: 1,
          direction: 1,
          speed: 2.0,
          period: 2.0,
          amplitude: 4.0,
          phi0: 0,
          probeX: 2.0,
          showRails: true,
          showPhaseRuler: true
        })
      }),

      /* ---- Module 3: Dual-Graph Compare (4 presets) ---- */
      Object.freeze({
        id: 'compare-right-methods',
        module: 'compare',
        labelHtml: '向右传播三法判向',
        description: '同时开启微平移法、同侧法与上下坡法，对照验证三种判向方法结论一致',
        t: 0.25,
        playing: false,
        state: Object.freeze({
          direction: 1,
          speed: 2.0,
          period: 2.0,
          amplitude: 4.0,
          phi0: 0,
          xP: 2.0,
          xQ: 4.0,
          showMicroshift: true,
          showSameSide: true,
          showSlope: true,
          showQ: false
        })
      }),
      Object.freeze({
        id: 'compare-left-flip',
        module: 'compare',
        labelHtml: '向左传播对比',
        description: '波沿 -x 方向传播，观察同位置质点 P 振动方向及 y-t 图像斜率的变化',
        t: 0.25,
        playing: false,
        state: Object.freeze({
          direction: -1,
          speed: 2.0,
          period: 2.0,
          amplitude: 4.0,
          phi0: 0,
          xP: 2.0,
          xQ: 4.0,
          showMicroshift: true,
          showSameSide: true,
          showSlope: false,
          showQ: false
        })
      }),
      Object.freeze({
        id: 'compare-in-phase',
        module: 'compare',
        labelHtml: '同相点 <span class="preset-meta">(<span class="op-greek">Δ</span><span class="var">x</span> = <span class="var">λ</span>)</span>',
        description: '质点 P 与 Q 相距一个波长 λ，任意时刻位移、速度与加速度完全同步',
        t: 0.4,
        playing: true,
        state: Object.freeze({
          direction: 1,
          speed: 2.0,
          period: 2.0,
          amplitude: 4.0,
          phi0: 0,
          xP: 1.5,
          xQ: 5.5,
          showMicroshift: true,
          showSameSide: false,
          showSlope: false,
          showQ: true
        })
      }),
      Object.freeze({
        id: 'compare-anti-phase',
        module: 'compare',
        labelHtml: '反相点 <span class="preset-meta">(<span class="op-greek">Δ</span><span class="var">x</span> = <span class="var">λ</span>/2)</span>',
        description: '质点 P 与 Q 相距半个波长 λ/2，任意时刻位移与速度均大小相等、方向相反',
        t: 0.4,
        playing: true,
        state: Object.freeze({
          direction: 1,
          speed: 2.0,
          period: 2.0,
          amplitude: 4.0,
          phi0: 0,
          xP: 2.0,
          xQ: 4.0,
          showMicroshift: true,
          showSameSide: false,
          showSlope: false,
          showQ: true
        })
      }),

      /* ---- Module 4: Superposition & Standing Wave (3 presets) ---- */
      Object.freeze({
        id: 'sup-constructive',
        module: 'superposition',
        labelHtml: '同向脉冲相遇增强',
        description: '两列同向高斯脉冲在中心完全重合，合成位移达到 A1 + A2，随后独立穿行',
        t: 1.5,
        playing: false,
        state: Object.freeze({
          mode: 'pulses',
          polarity: 1,
          A1: 3.0,
          A2: 3.0,
          speed: 2.0,
          period: 2.0,
          showComponents: true,
          showVelocity: true,
          showEnvelope: true
        })
      }),
      Object.freeze({
        id: 'sup-destructive',
        module: 'superposition',
        labelHtml: '反向脉冲相消瞬间',
        description: '等幅反向脉冲完全重合时合位移处处为零，但质点速度非零，能量以动能形式存在',
        t: 1.5,
        playing: false,
        state: Object.freeze({
          mode: 'pulses',
          polarity: -1,
          A1: 3.0,
          A2: 3.0,
          speed: 2.0,
          period: 2.0,
          showComponents: true,
          showVelocity: true,
          showEnvelope: true
        })
      }),
      Object.freeze({
        id: 'sup-standing',
        module: 'superposition',
        labelHtml: '相干驻波 <span class="preset-meta">(波节与波腹)</span>',
        description: '等幅同频反向行波叠加形成驻波：波节静止不动（间距 λ/2），波腹振幅达 2A',
        t: 0,
        playing: true,
        state: Object.freeze({
          mode: 'standing',
          polarity: 1,
          A1: 3.0,
          A2: 3.0,
          speed: 2.0,
          period: 2.0,
          showComponents: true,
          showVelocity: true,
          showEnvelope: true
        })
      })
    ]);

    /**
     * 8 high-frequency Gaokao misconception micro-checks spanning Modules 1–4.
     */
    var QUIZZES = Object.freeze([
      Object.freeze({
        id: 1,
        module: 'shm',
        stemHtml:
          '弹簧振子的劲度系数 <span class="var">k</span> 与质量 <span class="var">m</span> 保持不变，将振幅 <span class="var">A</span> 增大为原来的 2 倍，下列说法正确的是？',
        options: Object.freeze([
          Object.freeze({ key: 'A', html: '振动周期 <span class="var">T</span> 变为原来的 2 倍' }),
          Object.freeze({ key: 'B', html: '周期 <span class="var">T</span> 保持不变，最大速度与总机械能均增大' }),
          Object.freeze({ key: 'C', html: '周期 <span class="var">T</span> 减半，最大加速度保持不变' }),
          Object.freeze({ key: 'D', html: '最大回复力不变，弹性势能最大值不变' })
        ]),
        answer: 'B',
        explanationHtml:
          '弹簧振子的固有周期 <span class="var">T</span> = 2<span class="var">π</span><span class="sqrt"><span class="sqrt-sign" aria-hidden="true">√</span><span class="sqrt-body"><span class="frac"><span class="frac-num"><span class="var">m</span></span><span class="frac-den"><span class="var">k</span></span></span></span></span> 仅由自身属性 <span class="var">m</span> 与 <span class="var">k</span> 决定，与振幅 <span class="var">A</span> 无关。振幅加倍后，最大速度 <span class="var">v</span><sub>m</sub> = <span class="var">A</span><span class="var">ω</span> 变为 2 倍，总机械能 <span class="var">E</span><sub class="sub-zh">总</sub> = <span class="frac"><span class="frac-num">1</span><span class="frac-den">2</span></span><span class="var">k</span><span class="var">A</span><sup>2</sup> 变为原来的 4 倍。',
        verifyConfig: Object.freeze({
          tab: 'shm',
          t: 0,
          playing: true,
          state: Object.freeze({
            oscillatorType: 'spring',
            A: 8.0,
            k: 16.0,
            m: 1.0,
            phi0: 0,
            showRefCircle: true,
            showVectors: true,
            showVaGraphs: true,
            showEnergy: true
          })
        })
      }),
      Object.freeze({
        id: 2,
        module: 'shm',
        stemHtml:
          '做简谐运动的振子运动到正向最大位移处（<span class="var">x</span> = +<span class="var">A</span>）的瞬间，其速度与加速度的特征为？',
        options: Object.freeze([
          Object.freeze({ key: 'A', html: '速度最大，加速度也最大' }),
          Object.freeze({ key: 'B', html: '速度为零，加速度也为零' }),
          Object.freeze({ key: 'C', html: '速度为零，加速度达到最大值且指向平衡位置' }),
          Object.freeze({ key: 'D', html: '速度方向正向最大，回复力为零' })
        ]),
        answer: 'C',
        explanationHtml:
          '在最大位移处，振子即将折返，瞬时速度 <span class="var">v</span> = 0（动能 <span class="var">E</span><sub>k</sub> = 0）；同时由 <span class="var">F</span><sub class="sub-zh">回</sub> = -<span class="var">k</span><span class="var">x</span> 与 <span class="var">a</span> = -<span class="var">ω</span><sup>2</sup><span class="var">x</span> 可知，回复力与加速度均达到最大值且指向平衡位置。',
        verifyConfig: Object.freeze({
          tab: 'shm',
          t: 0,
          playing: false,
          state: Object.freeze({
            oscillatorType: 'spring',
            A: 5.0,
            k: 16.0,
            m: 1.0,
            phi0: Math.PI / 2,
            showRefCircle: true,
            showVectors: true,
            showVaGraphs: true,
            showEnergy: true
          })
        })
      }),
      Object.freeze({
        id: 3,
        module: 'wave',
        stemHtml:
          '一列简谐横波沿 +<span class="var">x</span> 方向在均匀介质中传播，介质中某质点 <span class="var">P</span> 在一个周期 <span class="var">T</span> 内的运动情况是？',
        options: Object.freeze([
          Object.freeze({ key: 'A', html: '沿 +<span class="var">x</span> 方向随波平移一个波长 <span class="var">λ</span>' }),
          Object.freeze({ key: 'B', html: '仅在平衡位置附近上下完成一次全振动，水平位置不变' }),
          Object.freeze({ key: 'C', html: '沿传播方向匀速移动，速度大小等于波速 <span class="var">v</span>' }),
          Object.freeze({ key: 'D', html: '水平向右移动一个振幅 <span class="var">A</span>' })
        ]),
        answer: 'B',
        explanationHtml:
          '机械波在介质中传播的是振动形式与能量，各质点只在各自的平衡位置附近做受迫简谐振动，并不随波迁移（水平位移 <span class="op-greek">Δ</span><span class="var">x</span> = 0），一个周期内通过的振动路程为 4<span class="var">A</span>。',
        verifyConfig: Object.freeze({
          tab: 'wave',
          t: 1.0,
          playing: true,
          state: Object.freeze({
            waveType: 'transverse',
            waveMode: 'steady',
            sourceInitialDir: 1,
            direction: 1,
            speed: 2.0,
            period: 2.0,
            amplitude: 3.0,
            phi0: 0,
            probeX: 2.0,
            showRails: true,
            showPhaseRuler: true
          })
        })
      }),
      Object.freeze({
        id: 4,
        module: 'wave',
        stemHtml:
          '机械波由一种均匀介质传播进入另一种介质时（波源振动情况不变），下列物理量中保持不变的是？',
        options: Object.freeze([
          Object.freeze({ key: 'A', html: '波速 <span class="var">v</span>' }),
          Object.freeze({ key: 'B', html: '波长 <span class="var">λ</span>' }),
          Object.freeze({ key: 'C', html: '频率 <span class="var">f</span> 与周期 <span class="var">T</span>' }),
          Object.freeze({ key: 'D', html: '波长与波速之积' })
        ]),
        answer: 'C',
        explanationHtml:
          '机械波的周期 <span class="var">T</span> 和频率 <span class="var">f</span> 由波源本身决定，进入不同介质时保持不变；波速 <span class="var">v</span> 由介质性质决定，因此波长 <span class="var">λ</span> = <span class="var">v</span><span class="var">T</span> 随介质波速同步变化。',
        verifyConfig: Object.freeze({
          tab: 'wave',
          t: 1.5,
          playing: true,
          state: Object.freeze({
            waveType: 'transverse',
            waveMode: 'causal',
            sourceInitialDir: 1,
            direction: 1,
            speed: 4.0,
            period: 2.0,
            amplitude: 3.0,
            phi0: 0,
            probeX: 2.0,
            showRails: true,
            showPhaseRuler: true
          })
        })
      }),
      Object.freeze({
        id: 5,
        module: 'compare',
        stemHtml:
          '关于波动图像（<span class="var">y</span>-<span class="var">x</span>）与振动图像（<span class="var">y</span>-<span class="var">t</span>）的辨析，下列说法正确的是？',
        options: Object.freeze([
          Object.freeze({ key: 'A', html: '两图横轴均为空间坐标，均可直接读出波长 <span class="var">λ</span>' }),
          Object.freeze({ key: 'B', html: '仅凭单张 <span class="var">y</span>-<span class="var">x</span> 图无需传播方向即可确定各质点振速方向' }),
          Object.freeze({ key: 'C', html: '<span class="var">y</span>-<span class="var">t</span> 图记录单质点随时间位移，沿时间增大方向上升表示向上振动' }),
          Object.freeze({ key: 'D', html: '波向右传播时，<span class="var">y</span>-<span class="var">x</span> 图中处于上坡段的质点正向上振动' })
        ]),
        answer: 'C',
        explanationHtml:
          '<span class="var">y</span>-<span class="var">t</span> 图描述单个质点在不同时刻的位移，其时间切线斜率 d<span class="var">y</span>/d<span class="var">t</span> 直接等于瞬时振速 <span class="var">v</span><sub>y</sub>，图像上升即向上振动；而 <span class="var">y</span>-<span class="var">x</span> 图需结合传播方向判向，沿传播方向“上坡向下、下坡向上”。',
        verifyConfig: Object.freeze({
          tab: 'compare',
          t: 0.25,
          playing: false,
          state: Object.freeze({
            direction: 1,
            speed: 2.0,
            period: 2.0,
            amplitude: 4.0,
            phi0: 0,
            xP: 2.0,
            xQ: 4.0,
            showMicroshift: true,
            showSameSide: true,
            showSlope: true,
            showQ: false
          })
        })
      }),
      Object.freeze({
        id: 6,
        module: 'compare',
        stemHtml:
          '在简谐横波传播方向上，平衡位置间距为 <span class="op-greek">Δ</span><span class="var">x</span> = <span class="var">λ</span>/2 的两个质点 <span class="var">P</span> 与 <span class="var">Q</span>，其振动关系满足？',
        options: Object.freeze([
          Object.freeze({ key: 'A', html: '任意时刻位移相同，速度相反' }),
          Object.freeze({ key: 'B', html: '任意时刻位移与瞬时速度均大小相等、方向相反' }),
          Object.freeze({ key: 'C', html: '仅在经过平衡位置时速度方向一致' }),
          Object.freeze({ key: 'D', html: '其中一个质点在任意时刻都静止不动' })
        ]),
        answer: 'B',
        explanationHtml:
          '间距为半波长的奇数倍时，两质点相位差 <span class="op-greek">Δ</span><span class="var">φ</span> = <span class="var">π</span>（反相点），因此在任意时刻两者的位移、速度与加速度均大小相等、方向相反。',
        verifyConfig: Object.freeze({
          tab: 'compare',
          t: 0.4,
          playing: true,
          state: Object.freeze({
            direction: 1,
            speed: 2.0,
            period: 2.0,
            amplitude: 4.0,
            phi0: 0,
            xP: 2.0,
            xQ: 4.0,
            showMicroshift: true,
            showSameSide: false,
            showSlope: false,
            showQ: true
          })
        })
      }),
      Object.freeze({
        id: 7,
        module: 'superposition',
        stemHtml:
          '两个形状相同、振幅相等但极性相反的脉冲相向传播，在完全重合、合位移处处为零的瞬间，下列说法正确的是？',
        options: Object.freeze([
          Object.freeze({ key: 'A', html: '两列脉冲能量已完全抵消消失，绳子此后静止' }),
          Object.freeze({ key: 'B', html: '绳上所有质点的位移与速度在该瞬间均为零' }),
          Object.freeze({ key: 'C', html: '合位移虽处处为零，但质点速度并不为零，随后两脉冲各自独立穿行' }),
          Object.freeze({ key: 'D', html: '两脉冲在中心碰撞反弹，各自沿原路返回' })
        ]),
        answer: 'C',
        explanationHtml:
          '反向等幅脉冲重合瞬间，合成位移 <span class="var">y</span> = <span class="var">y</span><sub>1</sub> + <span class="var">y</span><sub>2</sub> = 0（弹性势能为零），但速度叠加 <span class="var">v</span><sub>y</sub> = <span class="var">v</span><sub>y1</sub> + <span class="var">v</span><sub>y2</sub> ≠ 0，全部机械能转化为动能，随后两列脉冲保持原波形与波速独立传播。',
        verifyConfig: Object.freeze({
          tab: 'superposition',
          t: 1.5,
          playing: false,
          state: Object.freeze({
            mode: 'pulses',
            polarity: -1,
            A1: 3.0,
            A2: 3.0,
            speed: 2.0,
            period: 2.0,
            showComponents: true,
            showVelocity: true,
            showEnvelope: true
          })
        })
      }),
      Object.freeze({
        id: 8,
        module: 'superposition',
        stemHtml:
          '两列振幅均为 <span class="var">A</span>、波长均为 <span class="var">λ</span> 的相干波相向传播叠加形成稳定驻波，相邻两个波节的间距及波腹最大振幅分别为？',
        options: Object.freeze([
          Object.freeze({ key: 'A', html: '<span class="var">λ</span> 与 <span class="var">A</span>' }),
          Object.freeze({ key: 'B', html: '<span class="var">λ</span>/2 与 2<span class="var">A</span>' }),
          Object.freeze({ key: 'C', html: '<span class="var">λ</span>/4 与 2<span class="var">A</span>' }),
          Object.freeze({ key: 'D', html: '<span class="var">λ</span>/2 与 <span class="var">A</span>' })
        ]),
        answer: 'B',
        explanationHtml:
          '由驻波方程 <span class="var">y</span>(<span class="var">x</span>, <span class="var">t</span>) = 2<span class="var">A</span> <span class="fn">sin</span>(<span class="var">k</span><span class="var">x</span>)<span class="fn">cos</span>(<span class="var">ω</span><span class="var">t</span>) 可知，包络振幅为 2<span class="var">A</span>|<span class="fn">sin</span>(<span class="var">k</span><span class="var">x</span>)|：波节出现在 <span class="var">x</span> = <span class="var">n</span><span class="var">λ</span>/2（间距 <span class="var">λ</span>/2），波腹位于相邻两波节中点，最大振幅达 2<span class="var">A</span>。',
        verifyConfig: Object.freeze({
          tab: 'superposition',
          t: 0,
          playing: true,
          state: Object.freeze({
            mode: 'standing',
            polarity: 1,
            A1: 3.0,
            A2: 3.0,
            speed: 2.0,
            period: 2.0,
            showComponents: true,
            showVelocity: true,
            showEnvelope: true
          })
        })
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

    function getPresetById(presetId) {
      for (var i = 0; i < PRESETS.length; i += 1) {
        if (PRESETS[i].id === presetId) {
          return PRESETS[i];
        }
      }
      return null;
    }

    function getQuizById(quizId) {
      var idNum = Number(quizId);
      for (var i = 0; i < QUIZZES.length; i += 1) {
        if (QUIZZES[i].id === idNum) {
          return QUIZZES[i];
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
      getPresetById: getPresetById,
      getQuizById: getQuizById
    });
  }
);
