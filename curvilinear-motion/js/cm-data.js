/**
 * Pedagogical Data Catalog for Curvilinear Motion & Projectile Interactive Lab.
 * Includes 4 module headers, 15 classroom presets (4/4/3/4), and 8 Gaokao / Lecture 13-14 quizzes.
 * Classic <script defer> UMD attaching to window.EduCmLab.Data.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.EduCmLab = root.EduCmLab || {};
    root.EduCmLab.Data = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function () {
    'use strict';

    var TAB_ORDER = Object.freeze(['condition', 'boat', 'constraint', 'projectile']);

    var MODULE_META = Object.freeze({
      condition: Object.freeze({
        id: 'condition',
        title: '曲线运动条件：切线速度、凹侧合力与夹角判速率',
        subtitle: '拖动红色合力箭头末端改变初夹角，直观验证“轨迹夹在 v₀ 与 F 之间、合力指向凹侧、锐角加速钝角减速”',
        canvasIds: Object.freeze(['canvas-cm-condition'])
      }),
      boat: Object.freeze({
        id: 'boat',
        title: '运动的合成与分解：小船渡河极值与速度矢量圆',
        subtitle: '切换最短时间/最短位移或拖动右侧矢量圆上的船头箭头，对比 v船 > v水 与 v船 < v水 及江心急流',
        canvasIds: Object.freeze(['canvas-cm-boat'])
      }),
      constraint: Object.freeze({
        id: 'constraint',
        title: '绳 / 杆末端关联速度：实际速度沿绳与垂直正交分解',
        subtitle: '直接拖动小船、汽车或滑杆观察夹角演变，勾选错误分解对比破除“把绳速当合速度”的高频易错点',
        canvasIds: Object.freeze(['canvas-cm-constraint'])
      }),
      projectile: Object.freeze({
        id: 'projectile',
        title: '平抛运动规律与斜面模型：频闪分运动、中点推论与 Δv 三角形',
        subtitle: '观察等时水平/竖直分运动、反向延长过水平位移中点、斜面落点恒定速度偏角与斜抛互补角同射程',
        canvasIds: Object.freeze(['canvas-cm-projectile'])
      })
    });

    var PRESETS = Object.freeze([
      /* ---- Module 1: Condition (4 presets) ---- */
      Object.freeze({
        id: 'cond-obtuse-120',
        module: 'condition',
        labelHtml: '钝角 120° 恒力 <span class="preset-meta">(先减后增)</span>',
        description: '恒力 F 与初速度 v₀ 成 120° 钝角（第13讲练1）：速率先减小到 v₀sin120°，过垂直点后夹角变锐角速率增大',
        defaultProgress: 0.42,
        state: Object.freeze({
          mode: 'constantForce',
          v0: 6,
          forceN: 4,
          massKg: 1,
          angleDeg: 120,
          showDecomp: true,
          showTriClamp: true
        })
      }),
      Object.freeze({
        id: 'cond-acute-60',
        module: 'condition',
        labelHtml: '锐角 60° 恒力 <span class="preset-meta">(全程加速)</span>',
        description: '恒力 F 与 v₀ 成 60° 锐角：Fτ 始终与 v 同向，速率持续增大且轨迹不断向凹侧 F 方向贴近',
        defaultProgress: 0.52,
        state: Object.freeze({
          mode: 'constantForce',
          v0: 6,
          forceN: 4,
          massKg: 1,
          angleDeg: 60,
          showDecomp: true,
          showTriClamp: true
        })
      }),
      Object.freeze({
        id: 'cond-uniform-circle',
        module: 'condition',
        labelHtml: '匀速圆周运动 <span class="preset-meta">(F ⊥ v)</span>',
        description: '合外力始终垂直于瞬时速度（Fτ = 0），只改变速度方向不改变速率大小，是变加速曲线运动',
        defaultProgress: 0.35,
        state: Object.freeze({
          mode: 'centripetal',
          circV: 5,
          circR: 3.5,
          massKg: 1,
          showDecomp: true,
          showTriClamp: false
        })
      }),
      Object.freeze({
        id: 'cond-two-accel',
        module: 'condition',
        labelHtml: '两匀加速合成 <span class="preset-meta">(看共线)</span>',
        description: '两个匀加速直线运动合成：v₀ = (4, 2)，a = (2, -2) 不共线 ⇒ 匀变速曲线运动（第13讲作1辨析）',
        defaultProgress: 0.55,
        state: Object.freeze({
          mode: 'composition',
          compVx0: 4,
          compAx: 2,
          compVy0: 2,
          compAy: -2,
          showDecomp: true,
          showTriClamp: true
        })
      }),

      /* ---- Module 2: River Boat (4 presets) ---- */
      Object.freeze({
        id: 'boat-min-time',
        module: 'boat',
        labelHtml: '最短时间 <span class="preset-meta">(例5·24s)</span>',
        description: '河宽 120 m、v船 = 5 m/s、v水 = 3 m/s（第14讲例5）：船头垂直河岸，tmin = 24 s，下游漂移 72 m',
        defaultProgress: 0.58,
        state: Object.freeze({
          riverWidth: 120,
          vBoat: 5,
          vWater: 3,
          strategy: 'minTime',
          headingDeg: 90,
          flowProfile: 'uniform',
          showGhostCompare: true,
          showVectorCircle: true
        })
      }),
      Object.freeze({
        id: 'boat-min-dist-fast',
        module: 'boat',
        labelHtml: '正对岸 53° <span class="preset-meta">(例5·30s)</span>',
        description: 'v船 = 5 > v水 = 3：船头斜向上游 cosθ = 3/5 ≈ 53.1° 抵消水流，合速度 4 m/s 垂直到达正对岸，耗时 30 s',
        defaultProgress: 0.58,
        state: Object.freeze({
          riverWidth: 120,
          vBoat: 5,
          vWater: 3,
          strategy: 'minDist',
          headingDeg: 53.13,
          flowProfile: 'uniform',
          showGhostCompare: true,
          showVectorCircle: true
        })
      }),
      Object.freeze({
        id: 'boat-min-dist-slow',
        module: 'boat',
        labelHtml: '船慢水急 <span class="preset-meta">(例3·200m)</span>',
        description: '河宽 120 m、v船 = 3 < v水 = 5（第13讲例3）：无法正对岸，当 v船 ⊥ v合（相切）时位移最短 smin = 200 m',
        defaultProgress: 0.55,
        state: Object.freeze({
          riverWidth: 120,
          vBoat: 3,
          vWater: 5,
          strategy: 'minDist',
          headingDeg: 53.13,
          flowProfile: 'uniform',
          showGhostCompare: true,
          showVectorCircle: true
        })
      }),
      Object.freeze({
        id: 'boat-nonuniform-river',
        module: 'boat',
        labelHtml: '江心急流 <span class="preset-meta">(曲线渡河)</span>',
        description: '越靠近江心水流越快，船头始终垂直河岸：渡河时间仍等于 d/v船，但实际合运动轨迹变成 S 形曲线！',
        defaultProgress: 0.62,
        state: Object.freeze({
          riverWidth: 120,
          vBoat: 5,
          vWater: 6,
          strategy: 'minTime',
          headingDeg: 90,
          flowProfile: 'parabolic',
          showGhostCompare: false,
          showVectorCircle: true
        })
      }),

      /* ---- Module 3: Constraint Velocity (3 presets) ---- */
      Object.freeze({
        id: 'cons-pull-boat',
        module: 'constraint',
        labelHtml: '岸边拉小船 <span class="preset-meta">(例4·37°)</span>',
        description: '恒速拉绳 v₀ = 2.4 m/s，θ = 37° 时（第13讲例4）：小船实际水平速度 v船 = v₀/cosθ ≈ 3.0 m/s，靠岸加速且 a 增大',
        defaultAngle: 37,
        state: Object.freeze({
          scenario: 'pullBoat',
          driveSpeed: 2.4,
          geomSize: 6,
          angleDeg: 37,
          showWrongDecomp: false,
          showCurve: true
        })
      }),
      Object.freeze({
        id: 'cons-car-lift',
        module: 'constraint',
        labelHtml: '汽车吊重物 <span class="preset-meta">(练3·60°)</span>',
        description: '汽车匀速向右 v车 = 6 m/s，α = 60° 时（第13讲练3）：重物上升 vA = v车cos60° = 3.0 m/s，加速上升处于超重状态',
        defaultAngle: 60,
        state: Object.freeze({
          scenario: 'carLift',
          driveSpeed: 6.0,
          geomSize: 6,
          angleDeg: 60,
          showWrongDecomp: false,
          showCurve: true
        })
      }),
      Object.freeze({
        id: 'cons-sliding-rod',
        module: 'constraint',
        labelHtml: '墙角下滑杆 <span class="preset-meta">(作3·37°)</span>',
        description: '细杆 AB 靠墙下滑，vB = 3 m/s，θ = 37° 时（第13讲作3）：两端沿杆分速度相等，vA = vB cot37° ≈ 4.0 m/s',
        defaultAngle: 37,
        state: Object.freeze({
          scenario: 'slidingRod',
          driveSpeed: 3.0,
          geomSize: 6,
          angleDeg: 37,
          showWrongDecomp: false,
          showCurve: true
        })
      }),

      /* ---- Module 4: Projectile Motion (4 presets) ---- */
      Object.freeze({
        id: 'proj-flat-midpoint',
        module: 'projectile',
        labelHtml: '平抛中点推论 <span class="preset-meta">(tanα=2tanθ)</span>',
        description: 'v₀ = 10 m/s，h = 20 m（T = 2 s）：速度反向延长线必过水平位移中点，任意时刻均满足 tanα = 2tanθ',
        defaultProgress: 0.72,
        state: Object.freeze({
          mode: 'flat',
          v0: 10,
          heightM: 20,
          strobeDt: 0.4,
          showProjections: true,
          showMidpoint: true,
          showStrobe: true,
          showDeltaV: true
        })
      }),
      Object.freeze({
        id: 'proj-incline-land',
        module: 'projectile',
        labelHtml: '顺斜面落点 <span class="preset-meta">(37° 斜面)</span>',
        description: '从斜面顶端平抛落回斜面：t = T/2 时离斜面最远（v ∥ 斜面）；不同初速度落点速度方向彼此严格平行',
        defaultProgress: 1.0,
        state: Object.freeze({
          mode: 'incline',
          inclineType: 'landOnIncline',
          v0: 10,
          inclineDeg: 37,
          showCompareAngle: true,
          showDeltaV: true
        })
      }),
      Object.freeze({
        id: 'proj-incline-perp',
        module: 'projectile',
        labelHtml: '垂直撞斜面 <span class="preset-meta">(90° 正撞)</span>',
        description: '水平抛出正对斜坡：当 vy = v₀cotβ（t = v₀/(g·tanβ)）时速度恰好垂直斜面，撞击速度 v = v₀/sinβ',
        defaultProgress: 1.0,
        state: Object.freeze({
          mode: 'incline',
          inclineType: 'hitPerpendicular',
          v0: 10,
          inclineDeg: 37,
          showDeltaV: true
        })
      }),
      Object.freeze({
        id: 'proj-oblique-apex',
        module: 'projectile',
        labelHtml: '斜抛互补角 <span class="preset-meta">(例4·先减后增)</span>',
        description: '斜抛运动是恒定重力下的匀变速曲线运动（第14讲例4）：上升钝角减速、最高点 v ≠ 0 且 a = g、30° 与 60° 同射程',
        defaultProgress: 0.5,
        state: Object.freeze({
          mode: 'oblique',
          v0: 16,
          launchDeg: 35,
          showCompareAngle: true,
          showDeltaV: true
        })
      })
    ]);

    var QUIZZES = Object.freeze([
      {
        id: 'q-cm-1',
        stemHtml: '1. 某无人机在水平面内沿曲线飞行且速率逐渐减小，关于其所受合外力 <span class="var">F</span> 的方向判断正确的是？',
        options: [
          '沿速度切线方向指向前方',
          '指向轨迹凸侧且与 v 成钝角',
          '指向轨迹凹侧且与 v 成锐角',
          '指向轨迹凹侧且与 v 成钝角'
        ],
        correctIndex: 3,
        explanationHtml: '曲线运动合力一定指向轨迹<strong>凹侧</strong>；速率减小说明切向分力 Fτ 与速度反向，即 F 与 v 成<strong>钝角</strong>（第13讲例1）。',
        verifyPresetId: 'cond-obtuse-120',
        verifyProgress: 0.12
      },
      {
        id: 'q-cm-2',
        stemHtml: '2. 关于曲线运动与匀变速运动，下列说法中正确的是？',
        options: [
          '速度大小不变的曲线运动加速度为零',
          '匀变速运动不可能是曲线运动',
          '两个匀速直线运动的合运动一定是直线运动',
          '两个匀加速直线运动的合运动一定是曲线运动'
        ],
        correctIndex: 2,
        explanationHtml: '两个匀速运动的合加速度为零，必为匀速直线运动（选 C）。平抛是匀变速曲线运动；两匀加速若 v₀ 与 a 共线仍做直线运动（第13讲作1）。',
        verifyPresetId: 'cond-two-accel',
        verifyProgress: 0.55
      },
      {
        id: 'q-cm-3',
        stemHtml: '3. 河宽 120 m，船静水速 5 m/s，水速 3 m/s。船头偏向上游垂直到正对岸时，合速度与渡河时间为？',
        options: [
          '√34 m/s，约 20.6 s',
          '4 m/s，30 s',
          '5 m/s，24 s',
          '2 m/s，60 s'
        ],
        correctIndex: 1,
        explanationHtml: '垂直到正对岸时<strong>船速是斜边</strong>：v合 = √(5² − 3²) = 4 m/s，t = 120/4 = <strong>30 s</strong>；切忌算成 √(5²+3²)（第14讲例5）。',
        verifyPresetId: 'boat-min-dist-fast',
        verifyProgress: 0.65
      },
      {
        id: 'q-cm-4',
        stemHtml: '4. 汛期水速暴涨到 10 m/s（大于船速 6 m/s），若船头始终保持垂直河岸行驶，渡河时间会如何变化？',
        options: [
          '时间不变，仍为 d/v船，且仍可正对岸',
          '时间不变，但无法垂直到达正对岸',
          '时间明显变长，因为水流阻力变大',
          '时间明显变短，因为合速度变大了'
        ],
        correctIndex: 1,
        explanationHtml: '由<strong>运动独立性</strong>，渡河时间 t = d/v船 与水速完全无关；但因 v船 &lt; v水，船向上游的最大分速度也抵消不了水流，无法正对岸（第14讲练4-1）。',
        verifyPresetId: 'boat-min-dist-slow',
        verifyProgress: 0.55
      },
      {
        id: 'q-cm-5',
        stemHtml: '5. 岸边定滑轮匀速拉绳使小船靠岸，轻绳与水面夹角为 <span class="var">θ</span> 时，小船水平速度 <span class="var">v</span><sub class="sub-zh">船</sub> 与绳速 <span class="var">v</span><sub>0</sub> 满足？',
        options: [
          'v船 = v₀ cosθ，靠岸过程减速',
          'v船 = v₀ / cosθ，靠岸过程加速且 a 增大',
          'v船 = v₀ sinθ，靠岸过程加速',
          'v船 = v₀，全程匀速靠岸'
        ],
        correctIndex: 1,
        explanationHtml: '小船水平向左才是<strong>实际合速度</strong>，沿绳分解得 v船 cosθ = v₀ ⇒ <strong>v船 = v₀/cosθ</strong>。靠岸时 θ 增大、cosθ 减小，故加速且加速度增大（第13讲例4）。',
        verifyPresetId: 'cons-pull-boat',
        verifyProgress: 0.45
      },
      {
        id: 'q-cm-6',
        stemHtml: '6. 汽车匀速向右拉重物 A 上升（轻绳绕定滑轮），重物 A 的运动状态以及绳拉力与重力关系是？',
        options: [
          '减速上升，处于失重状态',
          '匀速上升，T = mg',
          '加速上升，处于超重状态',
          '先加速后减速上升'
        ],
        correctIndex: 2,
        explanationHtml: '汽车右移是实际速度，分解得 vA = v车 cosα。右移时 α 减小、cosα 增大，故重物<strong>加速上升</strong>（aA &gt; 0），处于<strong>超重</strong>状态（第13讲练3）。',
        verifyPresetId: 'cons-car-lift',
        verifyProgress: 0.45
      },
      {
        id: 'q-cm-7',
        stemHtml: '7. 同一斜面顶端先后以初速度 <span class="var">v</span><sub>0</sub> 和 2<span class="var">v</span><sub>0</sub> 水平抛出两球并均落回斜面，下列说法正确的是？',
        options: [
          '落在斜面上的速度偏角之比为 1:2',
          '落在斜面上的速度方向彼此平行',
          '飞行时间之比为 1:4',
          '落点到斜面顶端的距离之比为 1:2'
        ],
        correctIndex: 1,
        explanationHtml: '斜面落点满足 <strong>tanα = 2tanβ</strong>，速度偏角 α 仅由斜面倾角 β 决定、<strong>与 v₀ 无关</strong>，因此两球落到斜面时速度方向完全平行。',
        verifyPresetId: 'proj-incline-land',
        verifyProgress: 1.0
      },
      {
        id: 'q-cm-8',
        stemHtml: '8. 斜向上抛出的小球在空中只受重力（不计阻力），关于最高点 <span class="var">P</span> 处的速度与加速度正确的是？',
        options: [
          '速度为零，加速度也为零',
          '速度为零，加速度为 g',
          '速率最小但不为零，加速度仍为 g 向下',
          '速度最大，加速度指向轨迹切线'
        ],
        correctIndex: 2,
        explanationHtml: '最高点竖直分速度 vy = 0，但水平分速度 vx = v₀cosθ 仍在，所以<strong>速率最小但不为零</strong>；重力始终不变，加速度仍为 <strong>g 竖直向下</strong>（第14讲例4）。',
        verifyPresetId: 'proj-oblique-apex',
        verifyProgress: 0.5
      }
    ]);

    function getPresetsForModule(tabId) {
      return PRESETS.filter(function (p) { return p.module === tabId; });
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
