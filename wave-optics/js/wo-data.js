/**
 * Pedagogical Data Catalog for Wave Optics Interactive Lab (High School Edition).
 * Includes 4 module headers, 14 classroom presets (4/3/4/3), and 8 Gaokao misconception quizzes.
 * Classic <script defer> UMD attaching to window.EduWoLab.Data.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.EduWoLab = root.EduWoLab || {};
    root.EduWoLab.Data = api;
  }
})(
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof window !== 'undefined'
      ? window
      : this,
  function () {
    'use strict';

    var TAB_ORDER = Object.freeze(['film', 'wedge', 'diffraction', 'polarization']);

    var MODULE_META = Object.freeze({
      film: Object.freeze({
        id: 'film',
        title: '薄膜干涉：肥皂膜水平条纹、重力流淌与镜头增透膜',
        subtitle: '对比前后表面反射的半波损失规律，观察肥皂膜上疏下密条纹、顶部暗纹及相机镜头淡紫色增透原理',
        canvasIds: Object.freeze(['canvas-wo-film'])
      }),
      wedge: Object.freeze({
        id: 'wedge',
        title: '空气劈尖干涉：等厚条纹与工件表面平整度检测',
        subtitle: '拖动下方工件缺陷位置或切换凹陷/凸起模式，对照等厚线理解「凹向劈棱、凸向厚端」的判据',
        canvasIds: Object.freeze(['canvas-wo-wedge'])
      }),
      diffraction: Object.freeze({
        id: 'diffraction',
        title: '光的衍射与衍射光栅：单缝、艾里斑、泊松亮斑与分光',
        subtitle: '直观验证窄缝变宽变暗、圆孔艾里斑、圆盘阴影中心泊松亮斑（精确菲涅耳积分）及多缝光栅锐化分光',
        canvasIds: Object.freeze(['canvas-wo-diffraction'])
      }),
      polarization: Object.freeze({
        id: 'polarization',
        title: '光的偏振：证明光是横波、马吕斯定律与生活应用',
        subtitle: '旋转检偏器 P₂ 验证 I₂ = I₁cos²θ，体验竖直偏振太阳镜消水面眩光与偏振 3D 电影歪头重影现象',
        canvasIds: Object.freeze(['canvas-wo-polarization'])
      })
    });

    var PRESETS = Object.freeze([
      /* ---- Module 1: Thin-Film Interference (4 presets) ---- */
      Object.freeze({
        id: 'film-soap-mono',
        module: 'film',
        labelHtml: '肥皂膜单色条纹 <span class="preset-meta">(550 nm)</span>',
        description: '绿光照射竖直肥皂膜：在重力作用下呈上薄下厚楔形（上疏下密），相邻条纹水平平行且顶部最薄处为暗纹',
        state: Object.freeze({
          mode: 'soap',
          lightMode: 'mono',
          lambdaNm: 550,
          nFilm: 1.33,
          profile: 'gravity',
          dTopNm: 0,
          dBotNm: 1400,
          probeU: 0.36,
          draining: false,
          showPhaseDiagram: true
        })
      }),
      Object.freeze({
        id: 'film-soap-white',
        module: 'film',
        labelHtml: '白光彩色肥皂膜 <span class="preset-meta">(流淌演示)</span>',
        description: '白光照射肥皂膜呈现彩虹色水平条纹，开启重力流淌后固定高度膜变薄，等厚条纹持续向下移动',
        state: Object.freeze({
          mode: 'soap',
          lightMode: 'white',
          lambdaNm: 550,
          nFilm: 1.33,
          profile: 'gravity',
          dTopNm: 0,
          dBotNm: 1400,
          probeU: 0.42,
          draining: true,
          showPhaseDiagram: true
        })
      }),
      Object.freeze({
        id: 'film-soap-top-dark',
        module: 'film',
        labelHtml: '顶部极薄暗纹 <span class="preset-meta">(半波损失)</span>',
        description: '将探测点移至肥皂膜最顶端 d ≈ 0 处：光程差仅剩前表面空气→膜引入的 λ/2 半波损失，两束反射光反相抵消呈暗纹',
        state: Object.freeze({
          mode: 'soap',
          lightMode: 'mono',
          lambdaNm: 589,
          nFilm: 1.33,
          profile: 'wedge',
          dTopNm: 0,
          dBotNm: 1200,
          probeU: 0.0,
          draining: false,
          showPhaseDiagram: true
        })
      }),
      Object.freeze({
        id: 'film-ar-lens',
        module: 'film',
        labelHtml: '相机镜头增透膜 <span class="preset-meta">(淡紫色)</span>',
        description: 'MgF₂ 膜厚 d = λ₀/(4n) ≈ 100 nm 针对人眼最敏感的绿光（550 nm）相消减反，剩余红紫光反射使镜头呈淡紫色',
        state: Object.freeze({
          mode: 'ar',
          lightMode: 'white',
          lambdaNm: 550,
          nArFilm: 1.38,
          nGlass: 1.52,
          arThicknessNm: 100,
          showPhaseDiagram: true
        })
      }),

      /* ---- Module 2: Air Wedge Flatness Inspection (3 presets) ---- */
      Object.freeze({
        id: 'wedge-concave',
        module: 'wedge',
        labelHtml: '凹陷缺陷检测 <span class="preset-meta">(向劈棱弯)</span>',
        description: '工件表面存在凹陷坑，该处空气膜厚度突然增大，等厚条纹须向左侧薄端（劈棱）弯曲才能保持厚度相同',
        state: Object.freeze({
          lambdaNm: 589,
          spacerUm: 3.0,
          defectType: 'concave',
          defectHalfLam: 1.2,
          defectX: 0.48,
          showContour: true,
          contourOrder: 4,
          showSurfaceLabels: true
        })
      }),
      Object.freeze({
        id: 'wedge-convex',
        module: 'wedge',
        labelHtml: '凸起缺陷检测 <span class="preset-meta">(向厚端弯)</span>',
        description: '工件表面存在凸起包，该处空气膜厚度突然变薄，等厚条纹须向右侧厚端（垫片）弯曲才能保持厚度相同',
        state: Object.freeze({
          lambdaNm: 589,
          spacerUm: 3.0,
          defectType: 'convex',
          defectHalfLam: 1.2,
          defectX: 0.48,
          showContour: true,
          contourOrder: 4,
          showSurfaceLabels: true
        })
      }),
      Object.freeze({
        id: 'wedge-both-compare',
        module: 'wedge',
        labelHtml: '上凹下凸同屏对比',
        description: '上半区为凹陷坑、下半区为凸起包，开启等厚线一目了然对比「凹向左（劈棱）、凸向右（厚端）」',
        state: Object.freeze({
          lambdaNm: 589,
          spacerUm: 3.0,
          defectType: 'both',
          defectHalfLam: 1.3,
          defectX: 0.50,
          showContour: true,
          contourOrder: 5,
          showSurfaceLabels: true
        })
      }),

      /* ---- Module 3: Diffraction & Grating (4 presets) ---- */
      Object.freeze({
        id: 'diff-single-white',
        module: 'diffraction',
        labelHtml: '白光单缝衍射 <span class="preset-meta">(宽白心)</span>',
        description: '白光通过窄缝：中央为最宽的白色亮纹，两侧出现内紫外红彩色衍射条纹；把缝调窄则中央亮纹变宽、亮度减弱',
        state: Object.freeze({
          mode: 'singleSlit',
          lightMode: 'white',
          lambdaNm: 532,
          aMm: 0.14,
          lM: 1.00,
          boostSideLobes: true
        })
      }),
      Object.freeze({
        id: 'diff-airy-disk',
        module: 'diffraction',
        labelHtml: '圆孔衍射 · 艾里斑',
        description: '单色光通过小圆孔后呈明暗相间的同心圆环，中央明亮圆形区域即艾里斑（r₁ = 1.22lλ/D），决定光学仪器分辨率',
        state: Object.freeze({
          mode: 'circularAperture',
          lightMode: 'mono',
          lambdaNm: 532,
          apertureDMm: 0.30,
          lM: 1.00,
          boostSideLobes: true
        })
      }),
      Object.freeze({
        id: 'diff-poisson-spot',
        module: 'diffraction',
        labelHtml: '泊松亮斑 <span class="preset-meta">(圆盘衍射)</span>',
        description: '红光照射不透光小圆盘，几何阴影正中心出现明亮小圆点——边缘各点到中心波程差为零，有力证实光的波动性',
        state: Object.freeze({
          mode: 'poissonSpot',
          lightMode: 'mono',
          lambdaNm: 633,
          diskDMm: 1.20,
          diskLM: 0.25,
          showShadowBoundary: true,
          boostSideLobes: true
        })
      }),
      Object.freeze({
        id: 'diff-grating-spectrum',
        module: 'diffraction',
        labelHtml: '衍射光栅分光 <span class="preset-meta">(N=8)</span>',
        description: '多条等距狭缝叠加使主极大变得又细又亮（峰值 ∝ N²），白光照射时清晰分出第 1、2 级锐利彩虹光谱',
        state: Object.freeze({
          mode: 'grating',
          lightMode: 'white',
          lambdaNm: 532,
          slitCountN: 8,
          gratingDUm: 4.0,
          boostSideLobes: true
        })
      }),

      /* ---- Module 4: Polarization (3 presets) ---- */
      Object.freeze({
        id: 'pol-crossed-proof',
        module: 'polarization',
        labelHtml: '正交消光 <span class="preset-meta">(横波铁证)</span>',
        description: 'P₁ 竖直（90°）、P₂ 水平（0°）相互垂直时透射光强降为零，配合下方绳波/弹簧波类比证明光波是横波',
        state: Object.freeze({
          mode: 'analyzer',
          p1Deg: 90,
          p2Deg: 0,
          showMechanicalAnalogy: true
        })
      }),
      Object.freeze({
        id: 'pol-water-glare',
        module: 'polarization',
        labelHtml: '湖面消眩光太阳镜 <span class="preset-meta">(布儒斯特角)</span>',
        description: '阳光以接近布儒斯特角（53°）斜射湖面，反射眩光几乎全为水平偏振；竖直透振轴（90°）太阳镜可大幅消除眩光',
        state: Object.freeze({
          mode: 'glare',
          medium: 'water',
          incidenceDeg: 53,
          lensAxisDeg: 90
        })
      }),
      Object.freeze({
        id: 'pol-cinema-3d',
        module: 'polarization',
        labelHtml: '偏振 3D 电影原理',
        description: '双投影仪以正交偏振（0°/90°）投射左右眼画面，佩戴偏振眼镜后左右眼各取所需，歪头时会出现串扰重影',
        state: Object.freeze({
          mode: 'cinema3d',
          viewerMode: 'glasses',
          tiltDeg: 0
        })
      })
    ]);

    var QUIZZES = Object.freeze([
      Object.freeze({
        id: 'q1-soap-drift',
        stemHtml: '1. 竖直放置的肥皂膜在重力作用下形成上薄下厚的薄膜，观察其干涉条纹的形状与流淌时的移动方向为？',
        options: Object.freeze([
          '竖直条纹，且向上移动',
          '水平条纹，上疏下密，流淌时向下移动',
          '水平条纹，上密下疏，流淌时向上移动',
          '同心圆环，位置保持不变'
        ]),
        correctIndex: 1,
        explanationHtml:
          '<strong>等厚线水平：</strong>同一高度处膜厚相同，故条纹呈水平状；下部重力挤压厚度变化更快，故条纹<strong>上疏下密</strong>。液体向下流淌使固定高度膜变薄，原来某厚度的位置下移，因此条纹整体<strong>向下移动</strong>。',
        verifyPresetId: 'film-soap-white'
      }),
      Object.freeze({
        id: 'q2-ar-thickness',
        stemHtml: '2. 相机镜头表面常镀一层折射率为 <span class="var">n</span> 的 MgF₂ 增透膜，要使波长为 <span class="var">λ</span><sub>0</sub> 的绿光反射最弱，膜厚至少应为？',
        options: Object.freeze([
          'λ₀ / (2n)',
          'λ₀ / (4n)',
          'λ₀ / n',
          'n λ₀ / 4'
        ]),
        correctIndex: 1,
        explanationHtml:
          '<strong>双界面半波损失抵消：</strong>空气 &lt; 增透膜 &lt; 玻璃，前后表面均发生半波损失而相互抵消，仅剩几何光程差 2<span class="var">nd</span>。当 2<span class="var">nd</span> = <span class="var">λ</span><sub>0</sub>/2 即 <strong><span class="var">d</span><sub>min</sub> = <span class="var">λ</span><sub>0</sub>/(4<span class="var">n</span>)</strong> 时绿光相消，剩余红紫光反射使镜头呈淡紫色。',
        verifyPresetId: 'film-ar-lens'
      }),
      Object.freeze({
        id: 'q3-wedge-concave',
        stemHtml: '3. 用空气劈尖检测工件表面平整度（左端劈棱、右端垫片），若某处条纹明显向<strong>左侧（劈棱）</strong>弯曲，说明该处表面？',
        options: Object.freeze([
          '向上凸起',
          '向下凹陷',
          '高度绝对平整',
          '折射率突然增大'
        ]),
        correctIndex: 1,
        explanationHtml:
          '<strong>等厚判据：</strong>同一条条纹对应空气膜厚度 <span class="var">d</span> 相等。条纹向左（劈棱）弯曲说明该点在更靠左的位置就达到了原本右侧才有的大厚度，因此工件此处必然<strong>向下凹陷</strong>。',
        verifyPresetId: 'wedge-concave'
      }),
      Object.freeze({
        id: 'q4-wedge-spacer',
        stemHtml: '4. 在空气劈尖实验中，若将右端垫片的厚度 <span class="var">H</span> 增大一倍（板长 <span class="var">L</span> 和波长不变），干涉条纹将如何变化？',
        options: Object.freeze([
          '条纹变疏，间距增大为原来的 2 倍',
          '条纹变密，间距减小为原来的 1/2',
          '条纹间距不变，整体向右平移',
          '条纹消失'
        ]),
        correctIndex: 1,
        explanationHtml:
          '<strong>劈尖间距公式：</strong><span class="op-greek">Δ</span><span class="var">l</span> = <span class="var">Lλ</span><sub>0</sub>/(2<span class="var">H</span>)。垫片加厚使劈角增大，厚度每增加 <span class="var">λ</span><sub>0</sub>/2 所需的水平距离减半，故条纹<strong>变密（间距减半）</strong>。',
        verifyPresetId: 'wedge-both-compare'
      }),
      Object.freeze({
        id: 'q5-slit-narrow',
        stemHtml: '5. 在光的单缝衍射实验中，若逐渐减小狭缝宽度 <span class="var">a</span>，屏上的中央亮纹会发生什么变化？',
        options: Object.freeze([
          '变窄且变亮',
          '变窄且变暗',
          '变宽且变亮',
          '变宽且变暗'
        ]),
        correctIndex: 3,
        explanationHtml:
          '<strong>经典高频陷阱：</strong>中央亮纹全宽 <span class="var">w</span><sub>0</sub> = 2<span class="var">lλ</span>/<span class="var">a</span>，缝越窄衍射越明显、条纹<strong>越宽</strong>；同时透光能量减少并分散在更大面积上，因此亮度明显<strong>变暗</strong>。',
        verifyPresetId: 'diff-single-white'
      }),
      Object.freeze({
        id: 'q6-poisson-spot',
        stemHtml: '6. 用激光照射不透光的小圆盘，在其后面的几何阴影正中心出现一个明亮的圆点（泊松亮斑），它说明了？',
        options: Object.freeze([
          '光只能沿直线传播',
          '圆盘中间必然存在看不见的小孔',
          '光发生了衍射，有力证明光具有波动性',
          '光波一定是纵波'
        ]),
        correctIndex: 2,
        explanationHtml:
          '<strong>波动史经典：</strong>圆盘边缘各点到阴影正中心的距离完全相等，绕射过来的光波程差 <span class="op-greek">Δ</span><span class="var">r</span> = 0 同相加强，形成中央亮斑。这彻底推翻了泊松对波动说的质疑。',
        verifyPresetId: 'diff-poisson-spot'
      }),
      Object.freeze({
        id: 'q7-pol-p1-vs-p2',
        stemHtml: '7. 一束自然光依次通过起偏器 P₁ 和检偏器 P₂。若保持 P₂ 不动而单独旋转 P₁ 一周，光屏上的光强将？',
        options: Object.freeze([
          '始终保持不变（恒为 I₀/2）',
          '出现两次最亮和两次最暗，遵循马吕斯定律',
          '始终为零',
          '变成彩色条纹'
        ]),
        correctIndex: 1,
        explanationHtml:
          '<strong>注意！</strong>自然光通过 P₁ 后强度恒为 <span class="var">I</span><sub>自然</sub>/2，但偏振方向随 P₁ 同步转动，因此 P₁ 与 P₂ 的夹角 <span class="var">θ</span> 仍在变化！透射光强 <span class="var">I</span><sub>2</sub> = <span class="var">I</span><sub>1</sub>cos<sup>2</sup><span class="var">θ</span> 会出现<strong>两次最亮和两次消光（最暗）</strong>。',
        verifyPresetId: 'pol-crossed-proof'
      }),
      Object.freeze({
        id: 'q8-sunglasses-axis',
        stemHtml: '8. 阳光斜射水面产生刺眼的水平偏振反射眩光。为了有效滤除眩光、看清水下鱼群，偏振太阳镜镜片的透振方向应沿？',
        options: Object.freeze([
          '水平方向（0°）',
          '竖直方向（90°）',
          '与水面成 45° 方向',
          '任意方向均可'
        ]),
        correctIndex: 1,
        explanationHtml:
          '<strong>正交消光应用：</strong>水面反射的眩光主要为<strong>水平方向</strong>偏振光；将偏振太阳镜透振轴设为<strong>竖直方向（90°）</strong>即可大幅阻挡水平眩光，同时让水下散射光的一半顺利进入眼睛。',
        verifyPresetId: 'pol-water-glare'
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
