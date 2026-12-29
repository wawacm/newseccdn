// Isolated /verify/test renderer. The parent dialog owns grading and round lifetime.
export function mount(root, scene, sprite, { submit, hint }) {
  root.innerHTML = /* HTML */ `<style>
      :host {
        display: block;
        color-scheme: light;
        color: #19232e;
        font:
          15px/1.45 -apple-system,
          BlinkMacSystemFont,
          'PingFang SC',
          'Microsoft YaHei',
          sans-serif;
      }
      * {
        box-sizing: border-box;
      }
      button {
        font: inherit;
        touch-action: manipulation;
        cursor: pointer;
        -webkit-tap-highlight-color: transparent;
      }
      button:focus-visible,
      [tabindex]:focus-visible {
        outline: 3px solid #268de8;
        outline-offset: 2px;
      }
      button:disabled {
        cursor: default;
      }
      .icon {
        width: 15px;
        height: 15px;
        flex: none;
        fill: none;
        stroke: currentColor;
        stroke-width: 1.7;
        stroke-linecap: round;
        stroke-linejoin: round;
        pointer-events: none;
      }
      .stage {
        position: relative;
        overflow: hidden;
        isolation: isolate;
        border-radius: 13px;
        background: #1d2b3c;
      }
      canvas {
        display: block;
        width: 100%;
        cursor: grab;
        touch-action: pan-y;
        user-select: none;
        -webkit-user-select: none;
      }
      canvas.grabbing {
        cursor: grabbing;
      }
      #scene {
        height: clamp(244px, 36dvh, 330px);
      }
      .station {
        position: absolute;
        display: flex;
        align-items: center;
        gap: 4px;
        transform: translate(-50%, -100%);
        padding: 3px 6px;
        white-space: nowrap;
        width: max-content;
        line-height: 1.35;
        font-weight: 600;
        font-size: 12px;
        background: #273746f0;
        color: #e8eff8;
        border: 1px solid #a5b1bb69;
        border-radius: 8px;
        box-shadow: 0 2px 7px #111c3133;
        pointer-events: none;
      }
      .station:after {
        content: '';
        position: absolute;
        left: 50%;
        top: 100%;
        height: 8px;
        border-left: 1px solid #b9c7dc88;
      }
      .controlcam {
        display: flex;
        gap: 4px;
        padding: 5px 7px;
        align-items: center;
        background: #243447;
        color: #e1eaf4;
        border-top: 1px solid #354859;
      }
      .controlcam span {
        margin: 0 auto 0 4px;
        font-size: 13px;
        color: #cad8e7;
      }
      .controlcam button {
        color: inherit;
        min-height: 40px;
        min-width: 42px;
        border-radius: 6px;
        border: 1px solid #506277;
        background: #314459;
        font-size: 17px;
        line-height: 1;
        padding: 3px 9px;
      }
      #cam-reset {
        font-size: 14px;
      }
      .controlcam button:hover {
        background: #47647d;
      }
      .pin:not([hidden]) {
        display: grid;
        place-items: center;
        position: absolute;
        transform: translate(-50%, -50%);
        border-radius: 50%;
        width: 24px;
        height: 24px;
        border: 1px solid #f0f7ff;
        background: #2c5876;
        color: white;
        font-weight: 650;
        font-size: 12px;
        box-shadow: 0 1px 4px #12202c79;
        pointer-events: none;
      }
      .pin:after {
        content: '';
        position: absolute;
        left: 50%;
        top: 100%;
        height: 8px;
        border-left: 1px solid #59758a;
      }
      .console {
        display: grid;
        grid-template-columns: minmax(100px, 29%) minmax(0, 1fr);
        gap: 12px;
        margin-top: 10px;
      }
      .lens {
        position: relative;
        min-width: 0;
        background: #f2eee6;
        border: 1px solid #dedcd5;
        border-radius: 12px;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
      }
      .lens-t {
        font-size: 12px;
        line-height: 16px;
        color: #5b5c53;
        font-weight: 600;
      }
      #parcel {
        height: 78px;
      }
      .rows {
        display: grid;
        gap: 7px;
      }
      .row {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) minmax(0, 1fr);
        align-items: center;
        gap: 5px;
      }
      .row-label {
        display: flex;
        align-items: center;
        gap: 4px;
        color: #454e59;
        font-size: 14px;
        font-weight: 600;
        white-space: nowrap;
      }
      .row-label i {
        font-style: normal;
        border: 1px solid #929da7;
        color: #596774;
        display: grid;
        place-content: center;
        border-radius: 50%;
        width: 16px;
        height: 16px;
        line-height: 1;
        font-size: 11px;
      }
      .route {
        border: 1px solid #dce1e6;
        background: #f8f9fb;
        color: #354352;
        border-radius: 10px;
        min-height: 44px;
        display: flex;
        justify-content: center;
        align-items: center;
        padding: 4px;
        gap: 4px;
        font-weight: 550;
      }
      .route:not(:disabled):hover {
        border-color: #82a5c7;
      }
      .route:disabled {
        color: #798494;
      }
      .route[aria-pressed='true'] {
        background: #e6f1ff;
        border-color: #196cd2;
        color: #11569e;
      }
      @media (max-width: 440px) {
        .station {
          font-size: 11px;
          padding: 2px 4px;
          gap: 3px;
        }
        .icon {
          width: 13px;
          height: 13px;
        }
        .console {
          grid-template-columns: minmax(87px, 31%) minmax(0, 1fr);
          gap: 7px;
        }
        .row {
          gap: 3px;
        }
        .row-label {
          font-size: 12px;
          gap: 2px;
        }
        .row-label i {
          width: 14px;
          height: 14px;
          font-size: 10px;
        }
        .route {
          font-size: 14px;
          gap: 2px;
          padding: 3px;
        }
        .pin:not([hidden]) {
          width: 22px;
          height: 22px;
        }
        #scene {
          height: clamp(212px, 32dvh, 285px);
        }
      }
      @media (max-width: 365px) {
        .row .icon {
          display: none;
        }
        .controlcam span {
          font-size: 11px;
          margin-left: 0;
        }
        .controlcam button {
          min-width: 36px;
        }
      }
      @media (max-height: 670px) {
        #scene {
          height: clamp(176px, 35dvh, 230px);
        }
        .controlcam button {
          min-height: 34px;
        }
        .console {
          margin-top: 7px;
        }
        .rows {
          gap: 5px;
        }
        #parcel {
          height: 66px;
        }
        .row .route {
          min-height: 40px;
        }
      }
    </style>
    <div id="game">
      <div
        class="stage"
        id="stage"
        tabindex="0"
        aria-label="月面沙盘，可左右拖动。也可按左右方向键转动视角。"
      >
        <canvas id="scene" aria-hidden="true"></canvas>
        <div class="controlcam" role="group" aria-label="转动视角">
          <span>拖动或按箭头</span><button type="button" id="cam-left" aria-label="向左转动视角">←</button
          ><button type="button" id="cam-reset" aria-label="回正视角">回正</button
          ><button type="button" id="cam-right" aria-label="向右转动视角">→</button>
        </div>
        <span class="station" id="port-0"></span><span class="station" id="port-1"></span
        ><span class="station" id="port-2"></span><span class="station" id="port-3"></span>
        <span class="pin" id="switch-main" aria-hidden="true">1</span>
        <span class="pin" id="switch-branch" aria-hidden="true" hidden>2</span>
      </div>
      <div class="console">
        <div class="lens">
          <span class="lens-t">包裹特写</span
          ><canvas id="parcel" role="img" aria-label="随视角转动的三维包裹，可拖动查看不同箱面"></canvas>
        </div>
        <div class="rows">
          <div class="row" role="group" aria-label="第一岔：选分区">
            <span class="row-label"><i>1</i>主岔</span
            ><button class="route" type="button" id="main-left">左线</button
            ><button class="route" type="button" id="main-right">右线</button>
          </div>
          <div class="row" role="group" aria-label="第二岔：选站台">
            <span class="row-label"><i>2</i>支岔</span
            ><button class="route" type="button" id="branch-low">低台</button
            ><button class="route" type="button" id="branch-high">高台</button>
          </div>
        </div>
      </div>
    </div>`;
  const $ = (s) => root.getElementById(s),
    C = $('scene'),
    ctx = C.getContext('2d', { alpha: false }),
    cache = document.createElement('canvas'),
    bg = cache.getContext('2d', { alpha: false }),
    lens = $('parcel'),
    lg = lens.getContext('2d');
  const paths = {
    moon: '<path d="M20.5 14.1A8.6 8.6 0 0 1 9.9 3.5a8.65 8.65 0 1 0 10.6 10.6Z"/>',
    star: '<path d="m12 2.9 2.75 5.58 6.16.9-4.45 4.34 1.05 6.13-5.51-2.9-5.51 2.9 1.05-6.13L3.1 9.38l6.15-.9Z"/>',
    orbit:
      '<circle cx="12" cy="12" r="6.5"/><path d="M4.75 11.8c-2.1 2.7-3.1 4.8-2.4 5.7 1.24 1.6 6.55.26 11.85-2.98S22.95 7.34 21.7 5.75c-.7-.9-2.6-.86-5.14-.03"/>',
    sun: '<circle cx="12" cy="12" r="4.3"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
    left: '<path d="M17.5 20v-5.2c0-5.2-6.2-5-11.2-10M6 11V4h7"/>',
    right: '<path d="M6.5 20v-5.2c0-5.2 6.2-5 11.2-10M18 11V4h-7"/>'
  };
  function icon(k) {
    return '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">' + paths[k] + '</svg>';
  }
  const stations = [
    { i: 'star', n: '星星站' },
    { i: 'moon', n: '月牙站' },
    { i: 'orbit', n: '土星站' },
    { i: 'sun', n: '太阳站' }
  ];
  const ids = scene.stations,
    stampSide = scene.side,
    seed = (Math.random() * 4294967296) >>> 0;
  let primary = 0,
    secondary = 0,
    selected = false,
    phase = 'idle',
    progress = 0,
    seen = false,
    anim = 0,
    redraw = 0,
    skyDirty = true,
    geo = null,
    terrain = null;
  let w = 0,
    h = 0,
    dpr = 1,
    lw = 112,
    lh = 78,
    pitch = 0.58,
    yaw = 0,
    cp = 1,
    sp = 0,
    cy = 1,
    sy = 0,
    scale = 1,
    baseY = 0;
  const D = 19,
    TAU = 2 * Math.PI,
    clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n)),
    lerp = (a, b, t) => a + (b - a) * t,
    mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
  function randomSeed(n) {
    return () => {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      return n / 4294967296;
    };
  }
  function color(c, n = 1) {
    let v = parseInt(c.substring(1), 16);
    return (
      'rgb(' + [v >> 16, (v >> 8) & 255, v & 255].map((q) => Math.round(clamp(q * n, 0, 255))).join(',') + ')'
    );
  }
  function P(p) {
    const a = cy * p[0] - sy * p[2],
      z = sy * p[0] + cy * p[2],
      b = cp * p[1] - sp * z,
      d = sp * p[1] + cp * z,
      q = D / (D - d);
    return [w * 0.5 + a * q * scale, baseY - b * q * scale, d];
  }
  function polygon(g, pts, col, stroke = false) {
    if (!pts.length) return;
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    g.fillStyle = col;
    g.fill();
    if (stroke) {
      g.strokeStyle = col;
      g.lineWidth = 0.55;
      g.lineJoin = 'round';
      g.stroke();
    }
  }
  const light = [-0.38, 0.84, 0.39];
  function face(L, p, c, shade = true) {
    let a = p[0],
      b = p[1],
      d = p[2],
      ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2],
      vx = d[0] - a[0],
      vy = d[1] - a[1],
      vz = d[2] - a[2],
      nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx,
      Ln = Math.hypot(nx, ny, nz) || 1;
    const dot = (nx * light[0] + ny * light[1] + nz * light[2]) / Ln;
    L.push({ p, c: shade ? color(c, 0.8 + 0.19 * Math.max(-0.32, dot)) : c });
  }
  function drawFaces(g, L) {
    const mapped = L.map((f) => {
      const p = f.p.map(P);
      return { p, c: f.c, z: p.reduce((s, a) => s + a[2], 0) / p.length };
    });
    mapped.sort((a, b) => a.z - b.z);
    for (const f of mapped) polygon(g, f.p, f.c, true);
  }
  function ring(cx, y, cz, rx, rz, n, off = 0) {
    return Array.from({ length: n }, (_, i) => {
      let a = (TAU * i) / n + off;
      return [cx + rx * Math.cos(a), y, cz + rz * Math.sin(a)];
    });
  }
  function sides(L, a, b, c, alternates) {
    for (let i = 0; i < a.length; i++) {
      let j = (i + 1) % a.length;
      face(L, [a[i], b[i], b[j], a[j]], alternates ? alternates[i % alternates.length] : c);
    }
  }
  function spindle(L, x, z, layers, n = 12, off = 0) {
    let prior = null;
    for (const l of layers) {
      const r = ring(x, l[0], z, l[1], l[2], n, off);
      if (prior) sides(L, prior, r, l[3]);
      prior = r;
    }
    face(L, prior.slice().reverse(), layers[layers.length - 1][3]);
  }
  function block(L, x, y, z, sx, syy, sz, c, ang = 0) {
    const co = Math.cos(ang),
      si = Math.sin(ang),
      ft = (a, b, zz) => [x + co * a + si * zz, y + b, z - si * a + co * zz],
      A = ft(-sx / 2, -syy / 2, -sz / 2),
      B = ft(sx / 2, -syy / 2, -sz / 2),
      E = ft(-sx / 2, -syy / 2, sz / 2),
      F = ft(sx / 2, -syy / 2, sz / 2),
      U = ft(-sx / 2, syy / 2, -sz / 2),
      V = ft(sx / 2, syy / 2, -sz / 2),
      I = ft(-sx / 2, syy / 2, sz / 2),
      J = ft(sx / 2, syy / 2, sz / 2);
    for (const p of [
      [A, U, V, B],
      [E, F, J, I],
      [A, E, I, U],
      [B, V, J, F],
      [U, I, J, V]
    ])
      face(L, p, c);
  }
  function rod(L, a, b, r, c, n = 6) {
    const d = b.map((v, i) => v - a[i]),
      length = Math.hypot(...d);
    if (!length) return;
    const u = d.map((v) => v / length),
      ref = Math.abs(u[1]) < 0.85 ? [0, 1, 0] : [1, 0, 0],
      cross = (x, y) => [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]],
      ar = cross(u, ref),
      an = Math.hypot(...ar),
      A = ar.map((x) => x / an),
      B = cross(A, u);
    const rb = (p) =>
      Array.from({ length: n }, (_, j) => {
        let t = (TAU * j) / n;
        return p.map((v, i) => v + r * (A[i] * Math.cos(t) + B[i] * Math.sin(t)));
      });
    let aa = rb(a),
      bb = rb(b);
    sides(L, aa, bb, c);
    face(L, bb.slice().reverse(), c);
    face(L, aa, c);
  }
  function quad(g, ps, col) {
    polygon(g, ps.map(P), col);
  }
  function flatEllipse(g, x, y, z, rx, rz, c, n = 30) {
    polygon(g, ring(x, y, z, rx, rz, n).map(P), c);
  }
  function stroke3(g, points, c, sz) {
    const s = points.map(P);
    g.beginPath();
    g.moveTo(s[0][0], s[0][1]);
    for (let i = 1; i < s.length; i++) g.lineTo(s[i][0], s[i][1]);
    g.strokeStyle = c;
    g.lineWidth = sz;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.stroke();
  }

  function makeStage() {
    const rng = randomSeed(seed),
      n = 28,
      top = [],
      mid = [],
      bottom = [],
      outer = [],
      r1 = [],
      r2 = [],
      surface = [],
      wall = [],
      craters = [],
      rocks = [];
    for (let i = 0; i < n; i++) {
      const a = (TAU * i) / n,
        shape = 1 + 0.036 * Math.cos(3 * a + 0.1) + 0.028 * Math.sin(5 * a + 1) + 0.026 * (rng() - 0.5),
        x = 4.65 * Math.cos(a) * shape,
        z = 3.02 * Math.sin(a) * shape;
      top.push([x, -0.055 + rng() * 0.04, z]);
      mid.push([x * (1.0 + rng() * 0.018), -0.29 - rng() * 0.1, z * (1.0 + rng() * 0.018)]);
      bottom.push([x * (0.88 + rng() * 0.045), -0.58 - rng() * 0.1, z * (0.88 + rng() * 0.045)]);
      r1.push([x * 0.69, -0.025 + rng() * 0.024, z * 0.7]);
      r2.push([x * 0.36, -0.018 + rng() * 0.02, z * 0.36]);
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n,
        co = ['#d6d2c9', '#d9d5ce', '#dcd8cf', '#dedbd3', '#d5d1c9'];
      for (const f of [
        [top[i], r1[i], r1[j]],
        [top[i], r1[j], top[j]],
        [r1[i], r2[i], r2[j]],
        [r1[i], r2[j], r1[j]],
        [r2[i], [0, -0.01, 0], r2[j]]
      ])
        face(surface, f, co[Math.floor(rng() * co.length)], false);
      for (const f of [
        [bottom[i], mid[i], mid[j]],
        [bottom[i], mid[j], bottom[j]]
      ])
        face(wall, f, ['#8e8e94', '#929299', '#878991', '#969298'][Math.floor(rng() * 4)]);
      for (const f of [
        [mid[i], top[i], top[j]],
        [mid[i], top[j], mid[j]]
      ])
        face(wall, f, ['#b1ada9', '#b7b3b0', '#aba9a9', '#bcb7b1'][Math.floor(rng() * 4)]);
    }
    const cr = (x, z, rx, rz) => {
      const nr = 15,
        o = ring(x, 0.006, z, rx, rz, nr, 0.12),
        ii = ring(x, 0.047, z, rx * 0.76, rz * 0.76, nr, 0.12),
        b = ring(x + 0.025, -0.031, z - 0.01, rx * 0.53, rz * 0.53, nr, 0.12);
      for (let i = 0; i < nr; i++) {
        let j = (i + 1) % nr,
          aa = (TAU * (i + 0.5)) / nr,
          lit = Math.cos(aa - 0.72),
          v = lit > 0 ? '#b3afa9' : '#c7c3ba',
          ri = lit > 0 ? '#ddd9d0' : '#e4e0d7';
        face(craters, [o[i], ii[i], ii[j], o[j]], ri, false);
        face(craters, [ii[i], b[i], b[j], ii[j]], v, false);
      }
      face(craters, b, '#c3c0b9', false);
    };
    for (const a of [
      [-3.25, 1.32, 0.68, 0.47],
      [2.76, 1.57, 0.57, 0.4],
      [-1.96, 1.92, 0.24, 0.17],
      [3.8, -0.15, 0.32, 0.25],
      [-3.86, -0.14, 0.32, 0.25],
      [-0.62, -2.3, 0.36, 0.21],
      [1.28, -2.1, 0.24, 0.18]
    ])
      cr(a[0] + (rng() - 0.5) * 0.2, a[1] + (rng() - 0.5) * 0.22, a[2], a[3]);
    function rock(x, z, sz) {
      let low = ring(x, -0.01, z, sz, sz * 0.67, 6, rng()),
        high = ring(x - sz * 0.08, sz * 0.42, z - 0.015, sz * 0.6, sz * 0.48, 6, rng() * 0.3);
      sides(rocks, low, high, '#aeaba9');
      const peak = [x - 0.08 * sz, sz * 0.66, z + 0.05 * sz];
      for (let i = 0; i < 6; i++)
        face(rocks, [high[i], peak, high[(i + 1) % 6]], i % 3 === 0 ? '#d4d0c7' : '#c7c3bb');
    }
    for (const g of [
      [-3.1, -0.25, 0.19],
      [3.63, 0.85, 0.24],
      [-1.5, 2.2, 0.13],
      [1.75, 0.93, 0.15],
      [0.65, -2.55, 0.16],
      [-3.8, 0.46, 0.13],
      [2.53, 2.1, 0.11]
    ])
      for (let j = 0; j < 3; j++) {
        rock(g[0] + (rng() - 0.5) * 0.63, g[1] + (rng() - 0.5) * 0.4, g[2] * (0.5 + rng()));
      }
    return { wall, surface, craters, rocks, top };
  }
  function sky(g) {
    let a = g.createLinearGradient(0, 0, w * 0.65, h);
    a.addColorStop(0, '#29394d');
    a.addColorStop(0.63, '#233247');
    a.addColorStop(1, '#182633');
    g.fillStyle = a;
    g.fillRect(0, 0, w, h);
    const r = randomSeed(seed + 83);
    for (let i = 0; i < 48; i++) {
      const x = r() * w,
        y = r() * h * 0.88,
        rad = 0.36 + 0.57 * r();
      g.fillStyle = 'rgba(213,229,245,' + (0.22 + r() * 0.52) + ')';
      g.beginPath();
      g.arc(x, y, rad, 0, TAU);
      g.fill();
    }
    const xx = w * 0.116,
      yy = h * 0.18,
      rr = clamp(w * 0.032, 9, 16);
    g.save();
    const o = g.createRadialGradient(
      xx - rr * 0.35,
      yy - rr * 0.42,
      0.2,
      xx + rr * 0.1,
      yy + rr * 0.15,
      rr * 1.13
    );
    o.addColorStop(0, '#b0cad4');
    o.addColorStop(0.52, '#88a9b7');
    o.addColorStop(0.83, '#5e8195');
    o.addColorStop(1, '#455f73');
    g.beginPath();
    g.arc(xx, yy, rr, 0, TAU);
    g.fillStyle = o;
    g.fill();
    g.clip();
    function patch(p, c) {
      polygon(
        g,
        p.map((q) => [xx + q[0] * rr, yy + q[1] * rr]),
        c
      );
    }
    patch(
      [
        [-1, 0.02],
        [-0.75, -0.16],
        [-0.48, -0.17],
        [-0.49, -0.38],
        [-0.16, -0.5],
        [0.06, -0.34],
        [-0.06, -0.13],
        [0.03, 0],
        [-0.2, 0.25],
        [-0.55, 0.2],
        [-0.44, 0.45],
        [-0.56, 0.62],
        [-0.81, 0.34]
      ],
      '#b6c6be'
    );
    patch(
      [
        [0.2, -0.73],
        [0.55, -0.7],
        [0.7, -0.56],
        [0.83, -0.45],
        [0.62, -0.29],
        [0.41, -0.35],
        [0.28, -0.18],
        [0.12, -0.38]
      ],
      '#bbc9c3'
    );
    g.strokeStyle = '#e1edf164';
    g.lineWidth = rr * 0.11;
    g.beginPath();
    g.moveTo(xx - rr, yy + rr * 0.12);
    g.bezierCurveTo(xx - rr * 0.3, yy - rr * 0.26, xx + rr * 0.15, yy + rr * 0.34, xx + rr, yy - rr * 0.15);
    g.stroke();
    g.restore();
    const gl = g.createRadialGradient(w * 0.515, h * 0.88, 0, w * 0.515, h * 0.88, w * 0.37);
    gl.addColorStop(0, '#91a3bd26');
    gl.addColorStop(1, '#91a3bd00');
    g.fillStyle = gl;
    g.fillRect(0, h * 0.45, w, h * 0.55);
  }

  const signed = (s) => (s ? 1 : -1),
    choice = () => primary * 2 + secondary;
  function cubic(a, b, c, d, t) {
    const u = 1 - t;
    return a.map((v, i) => u * u * u * v + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]);
  }
  function stem(t) {
    return [0, 0.14, lerp(2.43, 1, t)];
  }
  function mid(s, t) {
    const k = signed(s);
    return cubic([0, 0.14, 1], [0, 0.14, 0.6], [k * 0.87, 0.14, 0.21], [k * 1.31, 0.14, -0.0], t);
  }
  function end(s, b, t) {
    const k = signed(s),
      a = [k * 1.31, 0.14, 0];
    return b
      ? cubic(a, [k * 1.83, 0.15, -0.21], [k * 1.65, 0.59, -0.8], [k * 1.67, 0.65, -1.48], t)
      : cubic(a, [k * 1.94, 0.14, -0.2], [k * 2.63, 0.14, 0.91], [k * 3.27, 0.14, 0.68], t);
  }
  function curve(fn, t) {
    const p = fn(clamp(t)),
      a = fn(clamp(t - 0.001)),
      b = fn(clamp(t + 0.001)),
      dx = b[0] - a[0],
      dz = b[2] - a[2],
      len = Math.hypot(dx, dz) || 1;
    return { p, tx: dx / len, tz: dz / len, nx: -dz / len, nz: dx / len };
  }
  function at(c, off, y) {
    return [c.p[0] + c.nx * off, c.p[1] + y - 0.14, c.p[2] + c.nz * off];
  }
  function tracks(L, fn, active, trunk) {
    const count = trunk ? 8 : 14,
      tt = trunk ? 6 : 7;
    function ribbon(q, width, y, col) {
      for (let i = 0; i < count; i++) {
        const a = curve(fn, i / count),
          b = curve(fn, (i + 1) / count);
        face(
          L,
          [
            at(a, q - width / 2, y),
            at(a, q + width / 2, y),
            at(b, q + width / 2, y),
            at(b, q - width / 2, y)
          ],
          col,
          false
        );
      }
    }
    ribbon(0, 0.44, 0.045, '#aaa9a4');
    for (let j = 0; j <= tt; j++) {
      const a = curve(fn, j / tt);
      block(L, a.p[0], a.p[1] - 0.07, a.p[2], 0.47, 0.05, 0.061, '#76818a', Math.atan2(-a.tx, -a.tz));
    }
    for (const i of [-0.161, 0.161]) {
      ribbon(i, 0.052, 0.11, '#64717b');
      ribbon(i, 0.041, 0.143, '#cbd4d4');
    }
    if (active) {
      ribbon(0, 0.079, 0.128, '#297dab');
      for (const t of [0.32, 0.75]) {
        const a = curve(fn, t);
        function ct(off, lt) {
          return [a.p[0] + a.nx * off + a.tx * lt, a.p[1] + 0.014, a.p[2] + a.nz * off + a.tz * lt];
        }
        face(L, [ct(-0.11, -0.055), ct(0, 0.1), ct(0.11, -0.055), ct(0, 0.005)], '#175e8a', false);
      }
    }
  }
  function terminal(L, x, z, id, lit) {
    const q = '#cdd6d7',
      white = '#efefea',
      dark = '#536571',
      win = '#476070',
      signal = lit ? '#78c8ee' : '#87969b',
      k = stations[id].i;
    spindle(
      L,
      x,
      z,
      [
        [0.025, 0.75, 0.56, q],
        [0.15, 0.84, 0.6, '#a4acae'],
        [0.21, 0.78, 0.57, white]
      ],
      14
    );
    if (k === 'star' || k === 'sun') {
      spindle(
        L,
        x,
        z,
        [
          [0.18, 0.64, 0.48, white],
          [0.28, 0.65, 0.49, q],
          [0.63, 0.6, 0.47, white],
          [0.69, 0.61, 0.49, '#89969c'],
          [0.76, 0.6, 0.49, white],
          [0.95, 0.55, 0.44, '#d9e0dd'],
          [1.09, 0.39, 0.31, white],
          [1.15, 0.15, 0.12, white]
        ],
        14,
        Math.PI / 14
      );
      block(L, x, 0.52, z + 0.46, 0.66, 0.18, 0.06, win);
      for (const d of [-0.21, 0, 0.21]) block(L, x + d, 0.52, z + 0.494, 0.024, 0.18, 0.014, '#acb7b6');
      rod(L, [x + 0.13, 1.12, z], [x + 0.13, 1.49, z], 0.025, dark);
      spindle(
        L,
        x + 0.13,
        z,
        [
          [1.45, 0.063, 0.063, signal],
          [1.53, 0.063, 0.063, signal],
          [1.56, 0.04, 0.04, signal]
        ],
        8
      );
    } else {
      spindle(
        L,
        x,
        z,
        [
          [0.18, 0.63, 0.47, q],
          [0.29, 0.64, 0.48, white],
          [0.52, 0.62, 0.46, white],
          [0.56, 0.63, 0.47, dark],
          [0.68, 0.62, 0.46, win],
          [0.72, 0.67, 0.51, '#8799a2'],
          [0.78, 0.65, 0.5, white],
          [1.01, 0.51, 0.39, '#e3e9e6'],
          [1.15, 0.27, 0.21, white],
          [1.2, 0.065, 0.05, white]
        ],
        16
      );
      // External ribs over the dome make it read as a small observatory, not a flat icon.
      for (const a of [0.38, 1.02, 1.68, 2.34, 2.87]) {
        const ca = Math.cos(a),
          sa = Math.sin(a);
        rod(
          L,
          [x + ca * 0.63, 0.78, z + sa * 0.48],
          [x + ca * 0.48, 1.005, z + sa * 0.37],
          0.016,
          '#abb7b8',
          4
        );
        rod(
          L,
          [x + ca * 0.48, 1.005, z + sa * 0.37],
          [x + ca * 0.255, 1.15, z + sa * 0.2],
          0.013,
          '#b4bfc0',
          4
        );
      }
      rod(L, [x, 1.19, z], [x, 1.43, z], 0.021, dark);
    }
    // A short cargo bay facing the track, and its own little lamp.
    const sx = x + (x < 0 ? 0.51 : -0.51);
    block(L, sx, 0.29, z + 0.19, 0.46, 0.27, 0.52, '#dbe0dd');
    block(L, sx, 0.43, z + 0.19, 0.5, 0.055, 0.55, '#b5c0c1');
    block(L, sx, 0.27, z + 0.455, 0.27, 0.17, 0.03, '#687d87');
    const lx = x + (x < 0 ? -0.7 : 0.7),
      lz = z + 0.27;
    spindle(
      L,
      lx,
      lz,
      [
        [0.025, 0.105, 0.105, dark],
        [0.09, 0.12, 0.12, '#9ea5a4'],
        [0.12, 0.07, 0.07, q],
        [0.76, 0.045, 0.045, '#929fa3'],
        [0.78, 0.121, 0.121, dark],
        [0.84, 0.113, 0.113, '#808e91'],
        [1.01, 0.1, 0.1, signal],
        [1.06, 0.048, 0.048, signal]
      ],
      10
    );
    return [lx, 0.945, lz];
  }

  function portPos(i) {
    const b = i % 2,
      s = signed(i >> 1);
    return b ? [s * 1.68, 0.51, -2.03] : [s * 3.38, 0, 0.08];
  }
  function shift(L, sc, x, y, z) {
    return L.map((f) => ({ c: f.c, p: f.p.map((p) => [x + p[0] * sc, y + p[1] * sc, z + p[2] * sc]) }));
  }
  function switchObj(L, x, z, state, high) {
    const cc = high ? '#4280a2' : '#82929b',
      a = [x, 0.13, z],
      b = [x + (state ? 0.12 : -0.12), 0.42, z - 0.01];
    block(L, x, 0.078, z, 0.27, 0.13, 0.28, '#8d989a');
    block(L, x, 0.15, z, 0.23, 0.052, 0.23, '#cad1cb');
    rod(L, a, b, 0.028, '#536470');
    spindle(
      L,
      b[0],
      b[2],
      [
        [0.385, 0.041, 0.041, cc],
        [0.41, 0.066, 0.066, cc],
        [0.47, 0.059, 0.059, cc],
        [0.49, 0.038, 0.038, cc]
      ],
      7
    );
    return [b[0], 0.52, b[2]];
  }
  function createGeo() {
    const L = [],
      posts = [],
      rails = [],
      knobs = [];
    for (let i = 0; i < 4; i++) {
      const p = portPos(i),
        s = i >> 1,
        b = i % 2,
        t = 0.8,
        features = [];
      if (b)
        spindle(
          posts,
          p[0],
          p[2],
          [
            [0.01, 0.72, 0.65, '#8e969d'],
            [0.15, 0.86, 0.67, '#9fa7a9'],
            [0.41, 0.81, 0.65, '#a6adae'],
            [0.51, 0.77, 0.62, '#d5d4c9']
          ],
          12
        );
      terminal(features, 0, 0, ids[i], false);
      L.push(...shift(features, t, ...p));
    }
    tracks(rails, stem, true, true);
    for (let s = 0; s < 2; s++) {
      tracks(rails, (t) => mid(s, t), selected && s === primary, false);
      for (let b = 0; b < 2; b++) {
        if (b) {
          for (const t of [0.44, 0.67, 0.89]) {
            const c = curve((x) => end(s, b, x), t),
              yy = c.p[1] - 0.071;
            for (const q of [-0.13, 0.13]) {
              const p = at(c, q, 0.14),
                hh = Math.max(0.01, yy);
              block(posts, p[0], hh / 2, p[2], 0.06, hh, 0.085, '#8e999e');
            }
            block(posts, c.p[0], yy, c.p[2], 0.46, 0.069, 0.11, '#a7b1b4');
          }
        }
        tracks(rails, (t) => end(s, b, t), phase !== 'idle' && s === primary && b === secondary, false);
      }
    }
    knobs.push(switchObj(L, 0.34, 1.25, primary, true));
    for (let s = 0; s < 2; s++) {
      const k = signed(s);
      const p = switchObj(L, k * 1.42, 0.35, s === primary ? secondary : 0, s === primary);
      if (s === primary) knobs[1] = p;
    }
    return { station: L, posts, rails, knobs };
  }
  function camera() {
    cp = Math.cos(pitch);
    sp = Math.sin(pitch);
    cy = Math.cos(yaw);
    sy = Math.sin(yaw);
  }
  function placeLabels() {
    const placed = [];
    const items = [0, 1, 2, 3]
      .map((i) => {
        const p = portPos(i);
        return { i, q: P([p[0], p[1] + 1.37, p[2]]), el: $('port-' + i) };
      })
      .sort((a, b) => a.q[1] - b.q[1]);
    for (const obj of items) {
      const el = obj.el,
        ww = el.offsetWidth || 51,
        hh = el.offsetHeight || 21;
      let x = clamp(obj.q[0], ww / 2 + 3, w - ww / 2 - 3),
        y = Math.max(hh + 4, obj.q[1] - 4);
      for (let k = 0; k < 6; k++) {
        const hit = placed.find(
          (p) => Math.abs(x - p.x) < (ww + p.w) / 2 + 2 && Math.abs(y - hh / 2 - p.y) < (hh + p.h) / 2 + 2
        );
        if (!hit) break;
        y = hit.y + hit.h / 2 + hh + 2;
      }
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      placed.push({ x, y: y - hh / 2, w: ww, h: hh });
    }
    const q0 = P(geo.knobs[0]),
      q1 = P(geo.knobs[1]);
    for (let i = 0; i < 2; i++) {
      let q = i ? q1 : q0;
      const el = $(i ? 'switch-branch' : 'switch-main');
      el.style.left = q[0] + (i ? signed(primary) * 3 : 0) + 'px';
      el.style.top = q[1] - 12 + 'px';
    }
  }
  function resize() {
    const r = C.getBoundingClientRect(),
      rr = lens.getBoundingClientRect();
    if (!r.width || !r.height) return;
    w = r.width;
    h = r.height;
    lw = rr.width || 112;
    lh = rr.height || 78;
    dpr = Math.min(devicePixelRatio || 1, 1.7);
    C.width = cache.width = Math.max(1, Math.round(w * dpr));
    C.height = cache.height = Math.max(1, Math.round(h * dpr));
    lens.width = Math.round(lw * dpr);
    lens.height = Math.round(lh * dpr);
    scale = Math.min((w - 14) / 9.95, (h - 42) / 5.65);
    baseY = h * 0.594;
    skyDirty = true;
    camera();
    paint();
  }
  function paintBase() {
    bg.setTransform(dpr, 0, 0, dpr, 0, 0);
    sky(bg);
    if (!terrain) terrain = makeStage();
    if (!geo) geo = createGeo();
    const t = terrain;
    drawFaces(bg, t.wall);
    quad(bg, t.top, '#d6d2ca');
    drawFaces(bg, t.surface);
    drawFaces(bg, t.craters);
    drawFaces(bg, geo.posts);
    drawFaces(bg, geo.rails);
    drawFaces(bg, t.rocks.concat(geo.station));
    placeLabels();
    skyDirty = false;
  }
  function roverMesh() {
    const L = [];
    block(L, 0, 0.3, 0, 0.76, 0.13, 1.09, '#69757c');
    block(L, 0, 0.43, 0, 0.8, 0.18, 1.12, '#c9d1cf');
    block(L, 0, 0.515, 0.08, 0.85, 0.07, 0.99, '#f0f1e9');
    for (const ss of [-1, 1])
      for (const zz of [-0.37, 0.37]) {
        rod(L, [ss * 0.315, 0.255, zz], [ss * 0.5, 0.255, zz], 0.18, '#384652', 12);
        rod(L, [ss * 0.5, 0.255, zz], [ss * 0.519, 0.255, zz], 0.111, '#a5b0b3', 10);
        rod(L, [ss * 0.519, 0.255, zz], [ss * 0.531, 0.255, zz], 0.051, '#526574', 8);
      }
    // Slanted forward canopy and a parcel strapped into the rear cargo rack.
    block(L, 0, 0.65, -0.32, 0.7, 0.25, 0.39, '#e7ebe3');
    block(L, 0, 0.73, -0.49, 0.65, 0.15, 0.09, '#526c76');
    block(L, 0, 0.82, -0.34, 0.67, 0.09, 0.37, '#dfe6e3');
    for (const ss of [-1, 1]) {
      block(L, ss * 0.354, 0.69, -0.32, 0.022, 0.12, 0.21, '#65828a');
      block(L, ss * 0.23, 0.47, -0.56, 0.14, 0.07, 0.035, '#fff1ce');
      block(L, ss * 0.33, 0.49, 0.535, 0.1, 0.055, 0.035, '#d69a6d');
    }
    rod(L, [-0.23, 0.83, -0.34], [-0.23, 1.08, -0.34], 0.017, '#697b84');
    rod(L, [-0.23, 1.07, -0.34], [-0.23, 1.11, -0.34], 0.027, '#caced0');
    return L;
  }

  const body = roverMesh(),
    carton = [];
  block(carton, 0, 0, 0, 0.68, 0.53, 0.69, '#d8af75');
  block(carton, 0, 0.268, 0, 0.126, 0.015, 0.692, '#f6d9a3');
  block(carton, 0, 0, 0.349, 0.124, 0.53, 0.01, '#f3d49e');
  block(carton, 0, 0, -0.349, 0.124, 0.53, 0.01, '#efca92');
  block(carton, 0.217, -0.1, 0.35, 0.095, 0.018, 0.008, '#897657');
  block(carton, 0.217, -0.13, 0.35, 0.095, 0.012, 0.008, '#897657');
  function samples(s, b) {
    const pp = [];
    let last,
      len = 0;
    for (const fn of [stem, (t) => mid(s, t), (t) => end(s, b, t)]) {
      for (let j = 0; j <= 32; j++) {
        if (j === 0 && last) continue;
        const a = curve(fn, j / 32);
        if (last) {
          len += Math.hypot(...last.p.map((v, i) => v - a.p[i]));
        }
        pp.push({ ...a, d: len });
        last = a;
      }
    }
    return { pp, len };
  }
  const routes = [samples(0, 0), samples(0, 1), samples(1, 0), samples(1, 1)];
  function pose(i, t) {
    const r = routes[i],
      v = t * r.len,
      j = r.pp.findIndex((s) => s.d >= v);
    if (j < 1) return j === 0 ? r.pp[0] : r.pp.at(-1);
    const a = r.pp[j - 1],
      b = r.pp[j],
      m = (v - a.d) / (b.d - a.d || 1);
    return { p: mix(a.p, b.p, m), tx: lerp(a.tx, b.tx, m), tz: lerp(a.tz, b.tz, m) };
  }
  function unitFace(tf) {
    const k = stampSide,
      x = 0.347 * k;
    return [
      [x, 0.224, k * 0.294],
      [x, 0.224, -k * 0.294],
      [x, -0.224, k * 0.294]
    ].map(tf);
  }
  function facing(tf, eye) {
    const c = tf([0.347 * stampSide, 0, 0]),
      n = tf([1.347 * stampSide, 0, 0]).map((v, i) => v - c[i]),
      q = eye.map((v, i) => v - c[i]);
    return n.reduce((a, v, i) => a + v * q[i], 0) / (Math.hypot(...n) * Math.hypot(...q));
  }
  function stamp(g, project, tf, eye) {
    const dot = facing(tf, eye);
    if (dot <= 0.024) return dot;
    const q = unitFace(tf).map(project),
      [a, b, c] = q;
    g.save();
    g.transform((b[0] - a[0]) / 24, (b[1] - a[1]) / 24, (c[0] - a[0]) / 24, (c[1] - a[1]) / 24, a[0], a[1]);
    g.fillStyle = '#fff4d9';
    g.fillRect(0, 0, 24, 24);
    g.strokeStyle = '#a58e6a';
    g.lineWidth = 0.48;
    g.strokeRect(0.7, 0.7, 22.6, 22.6);
    g.drawImage(sprite, 0, 0, 24, 24);
    g.restore();
    return dot;
  }
  const id = (p) => p;
  function drawLens() {
    lg.setTransform(dpr, 0, 0, dpr, 0, 0);
    lg.clearRect(0, 0, lw, lh);
    const za = 0.35,
      cs = Math.cos(za),
      sn = Math.sin(za),
      s = Math.min((lw - 9) / 0.96, (lh - 5) / 0.79),
      eye = [10 * cs * sy, 10 * sn, 10 * cs * cy];
    function lp(p) {
      const a = cy * p[0] - sy * p[2],
        z = sy * p[0] + cy * p[2],
        b = cs * p[1] - sn * z,
        d = sn * p[1] + cs * z,
        q = 10 / (10 - d);
      return [lw * 0.5 + a * s * q, lh * 0.515 - b * s * q, d];
    }
    lg.beginPath();
    lg.ellipse(lw * 0.51, lh * 0.865, s * 0.34, s * 0.041, 0, 0, TAU);
    lg.fillStyle = '#59574826';
    lg.fill();
    const f = carton.map((o) => ({ p: o.p.map(lp), c: o.c }));
    f.sort(
      (a, b) =>
        a.p.reduce((n, p) => n + p[2], 0) / a.p.length - b.p.reduce((n, p) => n + p[2], 0) / b.p.length
    );
    for (const o of f) polygon(lg, o.p, o.c, true);
    const d = stamp(lg, lp, id, eye);
    if (d > 0.45 && !seen) {
      seen = true;
      renderUI();
      hint('先选左线或右线，再选高台或低台');
    }
  }
  function paint() {
    if (!w) return;
    if (skyDirty) paintBase();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.drawImage(cache, 0, 0, w, h);
    const o = pose(choice(), progress),
      an = Math.atan2(-o.tx, -o.tz),
      co = Math.cos(an),
      si = Math.sin(an),
      dy = phase === 'travel' ? 0.012 * Math.sin(progress * 72) : 0,
      x = o.p[0],
      z = o.p[2],
      y = o.p[1] - 0.09 + dy;
    const sf = 0.9,
      tf = (p) => [x + sf * (co * p[0] + si * p[2]), y + sf * p[1], z + sf * (-si * p[0] + co * p[2])],
      ct = (p) => tf([p[0], p[1] + 0.79, p[2] + 0.19]);
    flatEllipse(ctx, x + 0.04, o.p[1], z + 0.04, 0.43, 0.39, '#34404e30');
    const faces = body
      .map((f) => ({ p: f.p.map(tf), c: f.c }))
      .concat(carton.map((f) => ({ p: f.p.map(ct), c: f.c })));
    drawFaces(ctx, faces);
    stamp(ctx, P, ct, [D * cp * sy, D * sp, D * cp * cy]);
    drawLens();
  }
  const controls = ['main-left', 'main-right', 'branch-low', 'branch-high'];
  controls.forEach((id, i) => {
    const b = $(id);
    if (i < 2) b.innerHTML = icon(i ? 'right' : 'left') + b.textContent;
    b.onclick = () => pick(i >> 1, i % 2);
  });
  for (let i = 0; i < 4; i++) {
    const st = stations[ids[i]],
      e = $('port-' + i);
    e.innerHTML = icon(st.i) + st.n;
    e.setAttribute('aria-label', (i >> 1 ? '右线' : '左线') + '，' + (i % 2 ? '高台' : '低台') + '，' + st.n);
  }
  function renderUI() {
    $('switch-branch').hidden = !selected;
    controls.forEach((id, i) => {
      const b = $(id);
      const active = i < 2 ? selected && primary === i : phase !== 'idle' && secondary === i % 2;
      b.setAttribute('aria-pressed', String(active));
      b.disabled = !seen || phase !== 'idle' || (i >= 2 && !selected);
    });
  }
  function pick(branch, value) {
    if (phase !== 'idle' || !seen) return;
    if (!branch) {
      selected = true;
      primary = value;
      hint('选择高台或低台，小车会自动发车');
    } else {
      if (!selected) return;
      secondary = value;
      phase = 'travel';
    }
    geo = null;
    skyDirty = true;
    renderUI();
    paint();
    if (branch) {
      submit([choice()]);
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        finish();
        return;
      }
      let start = null;
      function travel(t) {
        if (start === null) start = t;
        const f = clamp((t - start) / 1250);
        progress = f * f * (3 - 2 * f);
        if (f >= 1) {
          finish();
          return;
        }
        paint();
        anim = requestAnimationFrame(travel);
      }
      anim = requestAnimationFrame(travel);
    }
  }
  function finish() {
    progress = 1;
    phase = 'arrived';
    anim = 0;
    paint();
  }
  function orbit(az, raise = pitch) {
    const next = clamp(az, -0.73, 0.73),
      p = clamp(raise, 0.48, 0.73);
    if (Math.abs(yaw - next) < 0.00015 && Math.abs(pitch - p) < 0.00015) return;
    yaw = next;
    pitch = p;
    camera();
    if (!seen)
      hint(
        Math.abs(yaw) > 0.55 && yaw * stampSide < 0
          ? '这面没有印记，试试另一侧'
          : '左右拖动小包裹，找到印记后选路线'
      );
    skyDirty = true;
    if (!redraw)
      redraw = requestAnimationFrame(() => {
        redraw = 0;
        paint();
      });
  }
  function bindDrag(el, isMap) {
    let g = null;
    el.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      g = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        az: yaw,
        p: pitch,
        drag: false,
        vert: false,
        type: e.pointerType
      };
    });
    el.addEventListener('pointermove', (e) => {
      if (!g || g.id !== e.pointerId || g.vert) return;
      const dx = e.clientX - g.x,
        dy = e.clientY - g.y;
      if (!g.drag) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
        if (g.type === 'touch' && Math.abs(dy) > 1.15 * Math.abs(dx)) {
          g.vert = true;
          return;
        }
        g.drag = true;
        try {
          el.setPointerCapture(e.pointerId);
        } catch {}
        el.classList.add('grabbing');
      }
      if (g.type !== 'touch' || Math.abs(dx) > 0.8 * Math.abs(dy)) e.preventDefault();
      const width = isMap ? w : lw;
      orbit(
        g.az + (dx / (isMap ? Math.max(88, width * 0.31) : Math.max(58, width * 0.62))) * 0.73,
        g.type === 'touch' ? g.p : g.p + dy * 0.0022
      );
    });
    function up(e) {
      if (!g || g.id !== e.pointerId) return;
      g = null;
      el.classList.remove('grabbing');
    }
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', (e) => {
      if (g && g.id === e.pointerId) {
        g = null;
        el.classList.remove('grabbing');
      }
    });
  }
  $('cam-left').onclick = () => orbit(-0.73);
  $('cam-right').onclick = () => orbit(0.73);
  $('cam-reset').onclick = () => orbit(0, 0.58);
  bindDrag(C, true);
  bindDrag(lens, false);
  $('game').addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home') {
      e.preventDefault();
      orbit(e.key === 'Home' ? 0 : e.key === 'ArrowLeft' ? -0.73 : 0.73);
    }
  });
  renderUI();
  hint('左右拖动小包裹，找到印记后选路线');
  resize();
  const observer = new ResizeObserver(() => {
    const r = C.getBoundingClientRect(),
      l = lens.getBoundingClientRect();
    if (
      Math.abs(r.width - w) > 0.5 ||
      Math.abs(r.height - h) > 0.5 ||
      Math.abs(l.width - lw) > 0.5 ||
      Math.abs(l.height - lh) > 0.5
    )
      resize();
  });
  observer.observe(C);
  observer.observe(lens);
  return () => {
    observer.disconnect();
    cancelAnimationFrame(anim);
    cancelAnimationFrame(redraw);
    cache.width = cache.height = 0;
  };
}
