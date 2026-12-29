// Isolated /verify/test renderer. The parent dialog owns grading and round lifetime.
export function mount(root, scene, sprite, { submit, hint }) {
  root.innerHTML = /* HTML */ `<style>
      :host {
        color-scheme: light;
        --ink: #202326;
        --sub: #596269;
        --edge: #d7d9d8;
        --gold: #ba9356;
        font:
          16px/1.45 system-ui,
          -apple-system,
          BlinkMacSystemFont,
          'PingFang SC',
          'Microsoft Yahei',
          sans-serif;
      }
      * {
        box-sizing: border-box;
      }
      :host {
        display: block;
        color: var(--ink);
      }
      button {
        font: inherit;
        cursor: pointer;
        touch-action: manipulation;
        color: inherit;
      }
      button:focus-visible,
      canvas:focus-visible {
        outline: 3px solid #41716e;
        outline-offset: 2px;
      }
      button:disabled {
        cursor: default;
      }
      .stage {
        position: relative;
        background: #192022;
        overflow: hidden;
        isolation: isolate;
        border-radius: 8px;
      }
      canvas {
        display: block;
        width: 100%;
        height: clamp(214px, 33dvh, 308px);
        touch-action: none;
        cursor: grab;
      }
      canvas:active {
        cursor: grabbing;
      }
      .view {
        position: absolute;
        top: 12px;
        color: #d7ded9;
        font:
          650 11px/1.2 ui-monospace,
          monospace;
        pointer-events: none;
        letter-spacing: 0.08em;
      }
      .view {
        right: 14px;
        color: #c5d1c8;
      }
      .nav {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        background: #252c2c;
        border-top: 1px solid #3b4341;
        padding: 6px 9px;
        min-height: 42px;
        color: #e1e4dc;
      }
      .nav span {
        font-size: 13px;
        color: #c1c6bf;
        margin: 0 4px;
      }
      .nav .keys {
        display: flex;
        gap: 3px;
        align-items: center;
      }
      .keys button {
        background: #303837;
        color: inherit;
        border: 1px solid #4a5450;
        min-width: 35px;
        min-height: 34px;
        padding: 3px 8px;
        border-radius: 5px;
        line-height: 1;
      }
      .keys button:hover {
        background: #48524d;
      }
      .tools {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 10px 0 8px;
        flex-wrap: wrap;
      }
      .slots {
        display: flex;
        gap: 5px;
        align-items: center;
      }
      .slot {
        border: 1px solid var(--edge);
        background: white;
        border-radius: 6px;
        padding: 2px 5px;
        min-width: 48px;
        height: 34px;
        display: flex;
        gap: 5px;
        align-items: center;
        justify-content: center;
        color: #59605f;
      }
      .slot.current {
        outline: 2px solid #404e4d;
        outline-offset: -2px;
      }
      .slot .roman {
        font:
          700 12px ui-serif,
          Georgia,
          serif;
      }
      .slot svg {
        width: 19px;
        height: 19px;
      }
      .count {
        font-size: 13px;
        color: var(--sub);
        margin-left: auto;
      }
      .choices {
        display: grid;
        grid-template-columns: repeat(8, minmax(0, 1fr));
        gap: 5px;
      }
      .choice {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 1px;
        min-height: 45px;
        padding: 3px 1px;
        border: 1px solid var(--edge);
        border-radius: 6px;
        background: #fff;
      }
      .choice svg {
        width: 21px;
        height: 21px;
      }
      .choice span {
        font-weight: 600;
        font-size: 11px;
      }
      .choice:hover:not(:disabled) {
        background: #eeeee8;
        border-color: #848d83;
      }
      .stage {
        border-radius: 13px;
      }
      .view {
        font-size: 13px;
        letter-spacing: 0;
        color: #ffe0a1;
      }
      .nav {
        padding: 5px 7px;
      }
      .keys button {
        min-width: 40px;
        min-height: 40px;
        font-size: 18px;
      }
      .slot {
        height: 40px;
        min-width: 52px;
        font-size: 14px;
      }
      .slot.current {
        border-color: #906623;
        outline-color: #906623;
        color: #654915;
        background: #fff7e6;
      }
      .slot:disabled {
        color: #808780;
      }
      .choice {
        min-height: 50px;
      }
      .choice:disabled {
        color: #7a8183;
        background: #f7f8f9;
      }
      .choice span {
        font-size: 12px;
      }
      .choice svg {
        width: 24px;
        height: 24px;
      }
      @media (max-width: 505px) {
        .choices {
          grid-template-columns: repeat(4, minmax(0, 1fr));
        }
        .choice {
          flex-direction: row;
          min-height: 42px;
          gap: 3px;
        }
        .choice svg {
          width: 21px;
          height: 21px;
        }
        .choice span {
          font-size: 13px;
        }
        .nav span {
          font-size: 12px;
          margin-left: 0;
        }
        .tools {
          gap: 4px;
        }
        .count {
          font-size: 12px;
        }
      }
      @media (max-width: 365px) {
        .keys button {
          min-width: 36px;
        }
        .nav span {
          font-size: 11px;
        }
        .choice span {
          font-size: 12px;
        }
        .choice {
          gap: 0;
        }
        .slot {
          min-width: 46px;
        }
      }
      @media (max-height: 670px) {
        canvas {
          height: clamp(155px, 29dvh, 195px);
        }
        .keys button {
          min-height: 35px;
        }
        .slot {
          height: 35px;
        }
        .choice {
          min-height: 38px;
        }
        .tools {
          padding: 6px 0;
        }
      }
    </style>
    <div class="stage" id="stage">
      <span id="view" class="view" aria-hidden="true">自由观察</span
      ><canvas id="scene" tabindex="0" aria-label="可旋转的三维机芯。拖动观察，也可使用四个转向按钮或方向键。"
        >此浏览器无法显示三维画布。</canvas
      >
      <div class="nav">
        <span>拖动或按箭头</span>
        <div class="keys" role="group" aria-label="转动机芯">
          <button id="left" aria-label="向左转一面" title="向左转一面">←</button
          ><button id="right" aria-label="向右转一面" title="向右转一面">→</button
          ><button id="up" aria-label="向上看一面" title="向上看一面">↑</button
          ><button id="down" aria-label="向下看一面" title="向下看一面">↓</button>
        </div>
      </div>
    </div>
    <div class="tools">
      <div id="slots" class="slots" role="group" aria-label="依次填入三个编号窗的图形"></div>
      <span class="count" id="count">已对准 0 / 3</span>
    </div>
    <div class="choices" id="choices" role="group" aria-label="选择图形"></div>`;
  const el = (s) => root.getElementById(s),
    cv = el('scene'),
    ct = cv.getContext('2d', { alpha: false });
  const V = (x, y, z) => [x, y, z],
    add = (a, b) => a.map((v, i) => v + b[i]),
    scale = (a, s) => a.map((v) => v * s),
    dot = (a, b) => a.reduce((v, x, i) => v + x * b[i], 0),
    norm = (a) => scale(a, 1 / Math.hypot(...a)),
    clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const side = [
    { n: V(0, 0, 1), u: V(1, 0, 0), v: V(0, 1, 0) },
    { n: V(1, 0, 0), u: V(0, 0, -1), v: V(0, 1, 0) },
    { n: V(0, 0, -1), u: V(-1, 0, 0), v: V(0, 1, 0) },
    { n: V(-1, 0, 0), u: V(0, 0, 1), v: V(0, 1, 0) },
    { n: V(0, 1, 0), u: V(1, 0, 0), v: V(0, 0, -1) },
    { n: V(0, -1, 0), u: V(1, 0, 0), v: V(0, 0, 1) }
  ];
  const pair = (x, y) => [x, y],
    pi = Math.PI,
    tau = 2 * pi,
    loop = (n, cb) => Array.from({ length: n }, (_, i) => cb(i)),
    ring = (r, n = 48, cx = 0, cy = 0) =>
      loop(n + 1, (i) => pair(cx + r * Math.cos((i * tau) / n), cy + r * Math.sin((i * tau) / n))),
    shape = (n, r, a) =>
      loop(n + 1, (i) => pair(r * Math.cos(a + (i * tau) / n), r * Math.sin(a + (i * tau) / n))),
    ln = (...a) => a;
  const marks = [
    { name: '双环', s: [ring(0.84, 32), ring(0.39, 24)] },
    { name: '三角', s: [shape(3, 0.95, pi / 2)] },
    { name: '十字', s: [ln([-0.78, 0], [0.78, 0]), ln([0, -0.78], [0, 0.78])] },
    {
      name: '星形',
      s: [
        loop(11, (i) => {
          let r = i % 2 ? 0.44 : 0.92;
          return pair(r * Math.cos(pi / 2 + (i * pi) / 5), r * Math.sin(pi / 2 + (i * pi) / 5));
        })
      ]
    },
    {
      name: '波纹',
      s: [-0.35, 0.35].map((y) =>
        loop(23, (i) => [-0.85 + (i * 1.7) / 22, y + 0.18 * Math.sin((i * 1.5 * tau) / 22)])
      )
    },
    { name: '双菱', s: [shape(4, 0.88, 0), shape(4, 0.42, 0)] },
    {
      name: '雪晶',
      s: loop(6, (i) => {
        let a = (i * pi) / 3;
        return ln([0, 0], [0.85 * Math.cos(a), 0.85 * Math.sin(a)]);
      })
    },
    { name: '双杠', s: [-0.35, 0.35].map((x) => ln([x, -0.77], [x, 0.77])) }
  ];
  const roman = ['Ⅰ', 'Ⅱ', 'Ⅲ'];
  function sigSVG(k) {
    if (k == null)
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 12h8" stroke="#a4aaa5" stroke-width="1.3"/></svg>';
    return (
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      marks[k].s
        .map(
          (arr) =>
            '<path d="' +
            arr
              .map(([x, y], i) => (i ? 'L' : 'M') + (12 + x * 9).toFixed(1) + ' ' + (12 - y * 9).toFixed(1))
              .join(' ') +
            '"/>'
        )
        .join('') +
      '</svg>'
    );
  }
  const round = scene,
    picks = [null, null, null],
    seen = new Set();
  let focus = -1,
    aligned = -1,
    locked = false,
    yaw = pi * (0.135 + Math.floor(Math.random() * 4) / 2),
    pitch = Math.random() > 0.5 ? 0.36 : -0.36;
  let frame = 0,
    w = 0,
    h = 0,
    cenX,
    cenY,
    zoom,
    cam,
    right,
    up,
    drag = null;
  const D = 6.6,
    light = norm([-1, 1.7, 2.5]),
    bevel = 0.17,
    half = 1 - bevel;
  function basis() {
    cam = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    right = V(Math.cos(yaw), 0, -Math.sin(yaw));
    up = V(-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch));
  }
  function p(a) {
    let z = D - dot(a, cam),
      s = (zoom * D) / z;
    return [cenX + s * dot(a, right), cenY - s * dot(a, up)];
  }
  function path(points, closed = true) {
    ct.beginPath();
    points.forEach(([x, y], i) => (i ? ct.lineTo(x, y) : ct.moveTo(x, y)));
    if (closed) ct.closePath();
  }
  function fill(points, c) {
    path(points);
    ct.fillStyle = c;
    ct.fill();
  }
  function line(points, c, width = 1.2) {
    path(points, false);
    ct.lineWidth = width;
    ct.lineCap = 'round';
    ct.lineJoin = 'round';
    ct.strokeStyle = c;
    ct.stroke();
  }
  const shade = (v, b) => {
    let l = clamp(dot(v, light) * 0.34 + 0.8, 0.49, 1.23);
    return 'rgb(' + b.map((x) => Math.round(clamp(x * l, 0, 255))).join(',') + ')';
  };
  function paintFace(i) {
    const f = side[i],
      to = (x, y, d = 1) => add(scale(f.n, d), add(scale(f.u, x), scale(f.v, y))),
      pr = (x, y, d = 1) => p(to(x, y, d)),
      map = (s, d = 1) => s.map(([x, y]) => pr(x, y, d)),
      slot = round.faceBySlot.indexOf(i),
      target = slot >= 0;
    const rect = (x, y, a, b, d = 1) =>
      map(
        [
          [x, y],
          [a, y],
          [a, b],
          [x, b]
        ],
        d
      );
    fill(rect(-half, -half, half, half), shade(f.n, [104, 117, 115]));
    line([...rect(-half, -half, half, half), pr(-half, -half)], 'rgba(207,222,209,.31)', 0.9);
    const oct = (r, c = 0.21) => [
      [-r + c, -r],
      [r - c, -r],
      [r, -r + c],
      [r, r - c],
      [r - c, r],
      [-r + c, r],
      [-r, r - c],
      [-r, -r + c]
    ];
    fill(map(oct(0.72, 0.12)), shade(f.n, [55, 68, 68]));
    line([...map(oct(0.72, 0.12)), pr(-0.6, -0.72)], '#9aa69c', 0.7);
    fill(map(ring(0.596)), shade(f.n, target ? [184, 153, 101] : [133, 146, 137]));
    fill(map(ring(0.563)), shade(f.n, target ? [109, 93, 70] : [74, 86, 84]));
    for (let j = 0; j < 24; j++) {
      let a = (j * tau) / 24;
      if (j % 2 && !target) continue;
      line(
        [pr(0.554 * Math.cos(a), 0.554 * Math.sin(a)), pr(0.583 * Math.cos(a), 0.583 * Math.sin(a))],
        target ? '#382e26' : '#414947',
        0.7
      );
    }
    const mouth = ring(0.52, 40);
    ct.save();
    path(map(mouth));
    ct.clip();
    fill(map(mouth), '#0d171a');
    const depth = 0.31,
      rear = ring(0.45, 40);
    // A true line of sight passes through both the front rim and the inner baffle.
    for (let j = 0; j < 40; j++) {
      let a = mouth[j],
        b = mouth[j + 1],
        c = rear[j + 1],
        e = rear[j];
      let an = ((j + 0.5) * tau) / 40,
        wall = norm(add(scale(f.u, -Math.cos(an)), scale(f.v, -Math.sin(an))));
      fill([pr(...a), pr(...b), pr(...c, depth), pr(...e, depth)], shade(wall, [51, 61, 59]));
    }
    const midway = ring(0.425, 40);
    ct.save();
    path(map(midway, 0.68));
    ct.clip();
    fill(map(rear, depth), '#172321');
    const backing = ring(0.388, 40);
    fill(map(backing, depth + 0.008), target ? '#303831' : '#2b332f');
    line(map(ring(0.353, 48), depth + 0.013), '#63716a', 0.85);
    // Project the tile into the aperture using its local horizontal and vertical axes.
    const a = pr(-0.3, 0.3, depth + 0.024),
      b = pr(0.3, 0.3, depth + 0.024),
      c = pr(-0.3, -0.3, depth + 0.024);
    ct.save();
    ct.transform((b[0] - a[0]) / 64, (b[1] - a[1]) / 64, (c[0] - a[0]) / 64, (c[1] - a[1]) / 64, a[0], a[1]);
    if (!target) ct.globalAlpha = 0.55;
    ct.drawImage(sprite, i * 64, 0, 64, 64, 0, 0, 64, 64);
    ct.restore();
    ct.restore();
    ct.restore();
    line(map(ring(0.521, 48)), target ? '#edce93' : '#b2bcb2', clamp(zoom * 0.012, 0.9, 1.4));
    // Engraved number on front of each optical port, not a screen-space overlay.
    if (target) {
      fill(rect(-0.245, 0.605, 0.245, 0.791, 1.004), '#312f28');
      for (let j = 0; j <= slot; j++) {
        let x = (j - slot / 2) * 0.089;
        line(
          map(
            [
              [x, 0.64],
              [x, 0.75]
            ],
            1.008
          ),
          '#ffe2a8',
          clamp(zoom * 0.025, 1.55, 3)
        );
        line(
          map(
            [
              [x - 0.027, 0.64],
              [x + 0.027, 0.64]
            ],
            1.008
          ),
          '#ffe2a8',
          1.2
        );
        line(
          map(
            [
              [x - 0.027, 0.75],
              [x + 0.027, 0.75]
            ],
            1.008
          ),
          '#ffe2a8',
          1.2
        );
      }
    } else
      line(
        map(
          [
            [-0.12, 0.69],
            [0.12, 0.69]
          ],
          1.007
        ),
        '#94a199',
        1.6
      );
    for (const [x, y] of [
      [-0.665, -0.65],
      [0.665, -0.65],
      [-0.665, 0.65],
      [0.665, 0.65]
    ]) {
      fill(map(ring(0.037, 10, x, y)), '#293532');
      line(
        map([
          [x - 0.018, y - 0.012],
          [x + 0.018, y + 0.012]
        ]),
        '#a7b5a7',
        0.8
      );
    }
    const rail = target ? '#a49570' : '#66716c';
    for (let j = 0; j < 7; j++) {
      let x = (j - 3) * 0.07;
      line(
        map([
          [x, -0.633],
          [x, -0.674]
        ]),
        rail,
        1
      );
    }
  }
  function buildBevels() {
    let out = [];
    for (let a = 0; a < 3; a++)
      for (let b = a + 1; b < 3; b++)
        for (const x of [-1, 1])
          for (const y of [-1, 1]) {
            let c = 3 - a - b,
              n = V(0, 0, 0);
            n[a] = x;
            n[b] = y;
            let pts = [];
            for (const [m, v] of [
              [0, -1],
              [0, 1],
              [1, 1],
              [1, -1]
            ]) {
              let q = V(0, 0, 0);
              q[a] = m ? half * x : x;
              q[b] = m ? y : half * y;
              q[c] = v * half;
              pts.push(q);
            }
            out.push({ n: norm(n), pts });
          }
    for (const x of [-1, 1])
      for (const y of [-1, 1])
        for (const z of [-1, 1]) {
          let n = V(x, y, z);
          out.push({
            n: norm(n),
            pts: [V(x, half * y, half * z), V(half * x, y, half * z), V(half * x, half * y, z)]
          });
        }
    return out;
  }
  const edges = buildBevels();
  function readView() {
    let i = side.reduce((a, f, j) => (dot(cam, f.n) > dot(cam, side[a].n) ? j : a), 0),
      d = dot(cam, side[i].n),
      s = round.faceBySlot.indexOf(i);
    return { i, s, d };
  }
  function draw() {
    frame = 0;
    let rect = cv.getBoundingClientRect();
    w = rect.width;
    h = rect.height;
    if (w < 1 || h < 1) return;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    ct.setTransform(dpr, 0, 0, dpr, 0, 0);
    cenX = w * 0.5;
    cenY = h * 0.52;
    zoom = Math.min(w * 0.262, h * 0.299);
    basis();
    let bg = ct.createRadialGradient(w * 0.5, h * 0.47, 5, w * 0.5, h * 0.47, w * 0.64);
    bg.addColorStop(0, '#394341');
    bg.addColorStop(1, '#1a2324');
    ct.fillStyle = bg;
    ct.fillRect(0, 0, w, h);
    ct.save();
    ct.translate(cenX, h * 0.902);
    ct.scale(1, 0.15);
    let sh = ct.createRadialGradient(0, 0, 0, 0, 0, zoom * 1.54);
    sh.addColorStop(0, 'rgba(5,11,12,.65)');
    sh.addColorStop(1, 'rgba(5,11,12,0)');
    ct.fillStyle = sh;
    ct.fillRect(-zoom * 1.6, -zoom * 1.6, zoom * 3.2, zoom * 3.2);
    ct.restore();
    for (const x of [15, w - 15])
      for (const y of [33, h - 14]) {
        line(
          [
            [x - 3, y],
            [x + 3, y]
          ],
          '#66726c',
          0.65
        );
        line(
          [
            [x, y - 3],
            [x, y + 3]
          ],
          '#66726c',
          0.65
        );
      }
    let jobs = [];
    const eye = scale(cam, D);
    side.forEach((f, i) => {
      if (dot(f.n, eye) > 1.001) jobs.push({ z: dot(cam, f.n), draw: () => paintFace(i) });
    });
    edges.forEach((e) => {
      if (dot(e.n, eye) <= dot(e.n, e.pts[0])) return;
      const pts = e.pts.map(p);
      jobs.push({
        z: e.pts.reduce((s, v) => s + dot(v, cam), 0) / e.pts.length,
        draw: () => {
          fill(pts, shade(e.n, [112, 125, 120]));
          line([...pts, pts[0]], 'rgba(207,220,209,.30)', 0.7);
        }
      });
    });
    jobs.sort((a, b) => a.z - b.z).forEach((a) => a.draw());
    const q = readView(),
      slot = q.d > 0.963 ? q.s : -1;
    el('view').textContent =
      q.d <= 0.963 ? '自由观察' : slot >= 0 ? '已对准 ' + roman[slot] + ' 号窗' : '无编号';
    if (!locked && aligned !== slot) {
      aligned = slot;
      if (slot >= 0) {
        seen.add(slot);
        focus = slot;
      }
      update();
    }
  }
  function request() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  const slots = picks.map((_, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.id = 'slot-' + i;
    b.className = 'slot';
    b.onclick = () => {
      focus = i;
      update();
    };
    el('slots').append(b);
    return b;
  });
  const choices = marks.map((m, k) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'choice';
    b.id = 'glyph-' + k;
    b.setAttribute('aria-label', '填入' + m.name);
    b.innerHTML = sigSVG(k) + '<span>' + m.name + '</span>';
    b.onclick = () => choose(k);
    el('choices').append(b);
    return b;
  });
  function update() {
    slots.forEach((b, i) => {
      const k = picks[i];
      b.classList.toggle('current', focus === i && !locked);
      b.setAttribute('aria-pressed', String(i === focus));
      b.setAttribute(
        'aria-label',
        roman[i] + ' 号窗，' + (k == null ? (seen.has(i) ? '待填写' : '未对准') : marks[k].name)
      );
      b.innerHTML = '<span class="roman">' + roman[i] + '</span>' + sigSVG(k);
      b.disabled = locked || !seen.has(i);
    });
    choices.forEach((b, k) => {
      b.disabled = locked || focus < 0 || picks.includes(k);
    });
    el('count').textContent = '已对准 ' + seen.size + ' / 3';
    if (!locked) {
      if (focus < 0)
        hint(seen.size ? '转动机芯，寻找下一个金色编号窗' : '先对准一个金色编号窗，填满 3 格自动判题');
      else if (picks[focus] !== null) hint('可改选 ' + roman[focus] + ' 号窗，或转向下一个编号窗');
      else hint('选择 ' + roman[focus] + ' 号窗的图形，填满 3 格自动判题');
    }
  }
  function choose(k) {
    if (locked || focus < 0 || picks.includes(k)) return;
    picks[focus] = k;
    locked = picks.every((x) => x !== null);
    focus = picks.findIndex((x, i) => x === null && seen.has(i));
    update();
    if (locked) submit(picks.slice());
  }
  function step(k) {
    if (k === 'left' || k === 'right') {
      if (Math.abs(pitch) > 1.1) {
        pitch = 0;
        yaw = (Math.round(yaw / (pi / 2)) * pi) / 2;
      } else {
        yaw = (Math.round(yaw / (pi / 2)) * pi) / 2 + ((k === 'left' ? -1 : 1) * pi) / 2;
        pitch = 0;
      }
    } else {
      yaw = (Math.round(yaw / (pi / 2)) * pi) / 2;
      if (k === 'up') pitch = pitch < -0.7 ? 0 : pi / 2;
      else pitch = pitch > 0.7 ? 0 : -pi / 2;
    }
    request();
  }
  ['left', 'right', 'up', 'down'].forEach((k) => (el(k).onclick = () => step(k)));
  cv.onkeydown = (e) => {
    let k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.key];
    if (k) {
      e.preventDefault();
      step(k);
    }
  };
  cv.onpointerdown = (e) => {
    if (drag || e.button !== 0) return;
    drag = { i: e.pointerId, x: e.clientX, y: e.clientY, ya: yaw, pi: pitch };
    cv.setPointerCapture(e.pointerId);
  };
  cv.onpointermove = (e) => {
    if (!drag || drag.i !== e.pointerId) return;
    let k = 3.65 / Math.min(w, h);
    yaw = drag.ya - (e.clientX - drag.x) * k;
    pitch = clamp(drag.pi + (e.clientY - drag.y) * k, -pi / 2, pi / 2);
    request();
  };
  cv.onpointerup =
    cv.onpointercancel =
    cv.onlostpointercapture =
      (e) => {
        if (drag && drag.i === e.pointerId) drag = null;
      };
  update();
  request();
  const observer = new ResizeObserver(request);
  observer.observe(cv);
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
  };
}
