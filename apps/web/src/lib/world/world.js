/* eslint-disable @typescript-eslint/no-unused-expressions, @typescript-eslint/no-unused-vars */
/**
 * The electric grid as one 3D world, in metres, from the power station (x < 0) to a socket in a flat (x = 545), and the
 * facility around its transformer station (x = 600 to 700). Everything is built from code: no model files. Distances are
 * shortened. Only lib/world/engine.ts loads this file, so that three.js stays out of every page's first load.
 * Types: world.d.ts. How to add a model or a camera stop: docs/ARCHITECTURE.md, "The 3D world".
 */
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  EdgesGeometry,
  Euler,
  Float32BufferAttribute,
  FogExp2,
  Group,
  HalfFloatType,
  HemisphereLight,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PMREMGenerator,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Quaternion,
  SRGBColorSpace,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  WebGLRenderer,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import * as Mimic from "./mimic";

/** Lets the page answer a tap or draw a frame between two parts of the building. */
const breathe = () => new Promise((done) => setTimeout(done));

export async function createWorld(canvas, opt = {}) {
  const V = (x, y, z) => new Vector3(x, y, z),
    PI = Math.PI;
  // ---------- colours ----------
  // the site's own colours: electric blue for the grid, yellow for standby power, green for batteries
  const VC = { 400: "#2f86ff", 161: "#2f8cff", 22: "#2f9dff", 0.4: "#3aa6ff", 0.23: "#4bb0ff" },
    LVW = "#f0963c";
  const C = {
    steel: "#b9c8ea",
    dark: "#1b2747",
    tank: "#6f8fbd",
    fin: "#4c6a9a",
    porc: "#b4532f",
    grey: "#b4bac6",
    cu: "#d08a4e",
    conc: "#3c4a6b",
    white: "#c9cfdb",
    black: "#0c1224",
    wood: "#6d5240",
    red: "#d8483f",
    green: "#3fae62",
    wall: "#1d3a70",
    floor: "#16305f",
    glass: "#3a66b0",
  };
  // ---------- geometry builder ----------
  const X = V(1, 0, 0),
    Y = V(0, 1, 0),
    Z = V(0, 0, 1);
  function Build() {
    const solid = [],
      glow = [],
      edge = [],
      m = new Matrix4(),
      q = new Quaternion(),
      one = V(1, 1, 1);
    const put = (g, c, x, y, z, o = {}) => {
      q.setFromEuler(new Euler(o.rx || 0, o.ry || 0, o.rz || 0));
      if (o.q) q.copy(o.q);
      m.compose(V(x, y, z), q, one);
      if (o.e) {
        const e = new EdgesGeometry(g, o.e === 1 ? 28 : o.e);
        e.applyMatrix4(m);
        edge.push(e);
      }
      const n = g.index ? g.toNonIndexed() : g;
      n.deleteAttribute("uv");
      n.applyMatrix4(m);
      const k = new Color(c),
        a = new Float32Array(n.attributes.position.count * 3);
      for (let i = 0; i < a.length; i += 3) {
        a[i] = k.r;
        a[i + 1] = k.g;
        a[i + 2] = k.b;
      }
      n.setAttribute("color", new BufferAttribute(a, 3));
      n.setAttribute("rk", new BufferAttribute(new Float32Array(a.length / 3).fill(o.rk ?? (g.type == "BoxGeometry" ? 0.07 : 1)), 1));
      (o.glow ? glow : solid).push(n);
    };
    const b = {
      put,
      box: (w, h, d, x, y, z, c, o) => put(new BoxGeometry(w, h, d), c, x, y, z, { e: 1, ...o }),
      cyl: (r1, r2, h, x, y, z, c, o = {}) =>
        put(new CylinderGeometry(r1, r2, h, o.s || 16, 1, o.open || false), c, x, y, z, { ...o, rz: o.ax == "x" ? PI / 2 : o.rz || 0, rx: o.ax == "z" ? PI / 2 : o.rx || 0 }),
      ball: (r, x, y, z, c, o) => put(new SphereGeometry(r, 16, 10), c, x, y, z, o),
      ring: (R, r, x, y, z, c, o) => put(new TorusGeometry(R, r, 6, 24), c, x, y, z, o),
      // straight member between two points
      bar: (a, p, r, c, s = 4) => {
        const d = p.clone().sub(a),
          L = d.length(),
          mid = a.clone().add(p).multiplyScalar(0.5);
        put(new CylinderGeometry(r, r, L, s, 1, true), c, mid.x, mid.y, mid.z, { q: new Quaternion().setFromUnitVectors(Y, d.normalize()) });
      },
      // shedded insulator from a to p
      ins: (a, p, r, n, c = C.porc, core = 0.42) => {
        const d = p.clone().sub(a),
          u = d.clone().normalize(),
          k = new Quaternion().setFromUnitVectors(Y, u),
          L = d.length(),
          mid = a.clone().add(p).multiplyScalar(0.5);
        put(new CylinderGeometry(r * core, r * core, L, 10, 1), c, mid.x, mid.y, mid.z, { q: k });
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) / n,
            P = a.clone().addScaledVector(d, t);
          put(new CylinderGeometry(r * 0.5, r, (L / n) * 0.5, 12, 1), c, P.x, P.y, P.z, { q: k });
        }
      },
      done(par) {
        const grp = new Group();
        if (solid.length) {
          const me = new Mesh(mergeGeometries(solid), b.mat || MAT);
          grp.add(me);
        }
        if (glow.length) grp.add(new Mesh(mergeGeometries(glow), GLOW));
        if (edge.length) grp.add(new LineSegments(mergeGeometries(edge), b.emat || EDGE));
        par.add(grp);
        return grp;
      },
    };
    return b;
  }
  // ---------- materials ----------
  const time = { value: 0 },
    RIM = { value: new Color("#4f7dff") };
  const MAT = new MeshStandardMaterial({ vertexColors: true, color: "#aab3c8", metalness: 0.35, roughness: 0.45, side: DoubleSide });
  MAT.onBeforeCompile = (s) => {
    s.uniforms.rim = RIM;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float rk;varying float vrk;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvrk=rk;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 rim;varying float vrk;")
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\nfloat fr=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),3.);totalEmissiveRadiance+=rim*fr*.7*vrk;",
      );
  };
  const GLOW = new MeshBasicMaterial({ vertexColors: true });
  const EDGE = new LineBasicMaterial({ color: "#5f93ff", transparent: true, opacity: 0.62, blending: AdditiveBlending, depthWrite: false });
  const GLASS = new MeshStandardMaterial({ vertexColors: true, metalness: 0.1, roughness: 0.1, transparent: true, opacity: 0.1, depthWrite: false, side: DoubleSide });
  // ---------- energy: filaments that stay tight around a conductor ----------
  const AC = { value: 0 },
    px = { value: 0.001 },
    calm = { value: opt.still ? 0 : 1 };
  function energy(pts, { c, w = 0.05, min = 1.5, phase = 0, speed = 1, k = 0.18, amp = 1, strands = 4, ghost = false, jt = 1 }) {
    {
      let T = 0;
      const d = pts.map((p, i) => (i ? (T += p.distanceTo(pts[i - 1])) : 0)),
        n = Math.min(1500, Math.max(24, Math.ceil(T / Math.max(w * 3.2, 0.02)))),
        out = [];
      let j = 1;
      for (let i = 0; i <= n; i++) {
        const q = (T * i) / n;
        while (j < d.length - 1 && d[j] < q) j++;
        const a = (q - d[j - 1]) / Math.max(1e-6, d[j] - d[j - 1]);
        out.push(pts[j - 1].clone().lerp(pts[j], Math.min(1, a)));
      }
      pts = out;
      var STEP = T / n;
    }
    const N = pts.length,
      S = strands,
      pos = [],
      tan = [],
      dat = [],
      idx = [];
    let L = 0;
    const len = pts.map((p, i) => (i ? (L += p.distanceTo(pts[i - 1])) : 0));
    for (let s = 0; s < S; s++)
      for (let i = 0; i < N; i++) {
        const t = pts[Math.min(N - 1, i + 1)]
          .clone()
          .sub(pts[Math.max(0, i - 1)])
          .normalize();
        for (const d of [-1, 1]) {
          pos.push(pts[i].x, pts[i].y, pts[i].z);
          tan.push(t.x, t.y, t.z);
          dat.push(d, len[i], s, 0);
        }
        if (i < N - 1) {
          const a = (s * N + i) * 2;
          idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(pos, 3));
    g.setAttribute("tan", new Float32BufferAttribute(tan, 3));
    g.setAttribute("dat", new Float32BufferAttribute(dat, 4));
    g.setIndex(idx);
    const u = {
      time,
      px,
      calm,
      col: { value: new Color(c) },
      w: { value: w },
      mn: { value: min },
      ph: { value: phase },
      sp: { value: speed },
      k: { value: k },
      amp: { value: amp },
      on: { value: 1 },
      heat: { value: 0 },
      ac: AC,
      st: { value: STEP },
      jt: { value: jt },
      len: { value: L },
    };
    const m = new ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      depthTest: !ghost,
      blending: AdditiveBlending,
      side: DoubleSide,
      vertexShader: `attribute vec3 tan;attribute vec4 dat;uniform float time,px,w,mn,calm,st,jt,len;varying float vd,vu,vs,vz;
 float h(float n){return fract(sin(n*12.9898)*43758.5453);}
 float n1(float x,float s){float i=floor(x),f=fract(x);return mix(h(i+s),h(i+1.+s),f)-.5;}
 float nn(float x,float s){float T=time*5.*calm,i=floor(T),f=smoothstep(0.,1.,fract(T));return mix(n1(x,s+i*7.1),n1(x,s+(i+1.)*7.1),f);}
 void main(){vec4 mv=modelViewMatrix*vec4(position,1.);float z=max(.05,-mv.z),wp=max(w,mn*z*px);float s=dat.z;vec3 t=normalize((modelViewMatrix*vec4(tan,0.)).xyz);vec3 sd=normalize(cross(t,normalize(mv.xyz)));vec3 up=cross(sd,t);
 if(s>.5){float f=min(.3/wp,.42/st),j=min(wp*3.2,.9)*jt*smoothstep(0.,wp*14.,min(dat.y,len-dat.y));float a=nn(dat.y*f*.35,s*31.)+.55*nn(dat.y*f,s*57.),b=nn(dat.y*f*.35,s*83.)+.55*nn(dat.y*f,s*91.);mv.xyz+=(sd*a+up*b)*j*2.;}
 float ww=s<.5?wp*4.6:wp*.6;mv.xyz+=sd*dat.x*ww;vd=dat.x;vu=dat.y;vs=s;vz=z;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `uniform vec3 col;uniform float time,ph,sp,k,amp,on,heat,ac;varying float vd,vu,vs,vz;
 void main(){float d=abs(vd),p=mix(pow(.5+.5*sin(vu*k-time*sp*1.6+ph),6.),pow(abs(sin(time*2.+ph)),1.5)*(.62+.2*sin(vu*k*5.+2.2*sin(time*2.+ph))),ac);p=mix(p,.22,heat);vec3 c=mix(col,vec3(1.,.22,.08),heat);float a;
 if(vs<.5){float core=smoothstep(.16,.0,d);a=core*(.55+1.5*p)+pow(1.-d,3.)*(.2+.6*p);c=mix(c,vec3(1.),core*(.25+.6*p));}
 else{a=smoothstep(1.,.1,d)*(.25+.95*p);c=mix(c,vec3(1.),.45);}
 a*=exp(-vz*.0022);gl_FragColor=vec4(c*a*amp*on,1.);}`,
    });
    const me = new Mesh(g, m);
    me.frustumCulled = !ghost;
    g.computeBoundingSphere();
    g.boundingSphere.radius += 1;
    me.renderOrder = 5;
    me.u = u;
    return me;
  }
  const samp = (a, b, n) => [...Array(n + 1)].map((_, i) => a.clone().lerp(b, i / n));
  const sag = (a, b, s, n = 28) =>
    [...Array(n + 1)].map((_, i) => {
      const t = i / n,
        p = a.clone().lerp(b, t);
      p.y -= 4 * s * t * (1 - t);
      return p;
    });
  const path = (...ps) => ps.flatMap((p, i) => (i ? samp(ps[i - 1], p, Math.max(1, Math.ceil(p.distanceTo(ps[i - 1]) / 2.5))).slice(1) : [p]));
  const PH = [0, 2.094, 4.189];
  // ---------- scene ----------
  const scene = new Scene(),
    cam = new PerspectiveCamera(38, 1, 0.08, 1600);
  scene.fog = new FogExp2("#070b1c", 0.0021);
  scene.add(new HemisphereLight("#7f9cff", "#05081a", 0.55));
  const sun = new DirectionalLight("#bcd0ff", 1.15);
  sun.position.set(-60, 90, 80);
  scene.add(sun);
  const back = new DirectionalLight("#2f6bff", 0.9);
  back.position.set(80, 30, -90);
  scene.add(back);
  const LIVE = [],
    live = (o) => {
      LIVE.push(o);
      scene.add(o);
      return o;
    },
    wireG = Build();
  // conductor: a dark wire with energy around it
  const wire = (pts, kv, i, o = {}) => {
    const r = o.r || 0.03;
    if (!o.ghost) for (let j = 1; j < pts.length; j++) wireG.bar(pts[j - 1], pts[j], r, "#5d6f96", 5);
    return live(energy(pts, { c: VC[kv], phase: PH[i % 3], w: o.w || r * 1.3, ...o }));
  };
  {
    // sky, ground, hills
    const sky = new Mesh(
      new SphereGeometry(1200, 32, 16),
      new ShaderMaterial({
        side: BackSide,
        depthWrite: false,
        fog: false,
        vertexShader: "varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec3 p;float h(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5);}
 void main(){float y=p.y;vec3 c=mix(vec3(.018,.050,.16),vec3(.002,.006,.022),smoothstep(-.02,.38,y));c+=vec3(.03,.15,.46)*exp(-abs(y)*13.)*.38;vec2 g=vec2(atan(p.z,p.x)*150.,y*150.);vec2 i=floor(g);float s=step(.9965,h(i))*smoothstep(.05,.3,y)*smoothstep(.45,.0,length(fract(g)-.5));c+=s*vec3(.7,.8,1.)*h(i+3.);gl_FragColor=vec4(c,1.);}`,
      }),
    );
    sky.renderOrder = -10;
    scene.add(sky);
    scene.sky = sky;
    const gr = new Mesh(new PlaneGeometry(2600, 1400), new MeshStandardMaterial({ color: "#070c1f", roughness: 0.95, metalness: 0 }));
    gr.rotation.x = -PI / 2;
    gr.position.set(150, -0.02, 0);
    // opening in the ground plane is not needed: the cable is drawn through it
    scene.add(gr);
    const sh = [],
      N = 300;
    for (let k = 0; k < 2; k++) {
      const z = -420 + k * 130,
        ps = [];
      for (let i = 0; i <= N; i++) {
        const x = -1100 + i * 10,
          y = (k ? 16 : 34) + (k ? 9 : 20) * Math.sin(i * 0.07 + k * 2) + (k ? 5 : 11) * Math.sin(i * 0.19 + k) + 2.2 * Math.sin(i * 0.61);
        ps.push(x, -1, z, x, Math.max(2, y), z);
      }
      const ix = [];
      for (let i = 0; i < N; i++) {
        const a = i * 2;
        ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      const g = new BufferGeometry();
      g.setAttribute("position", new Float32BufferAttribute(ps, 3));
      g.setIndex(ix);
      scene.add(new Mesh(g, new MeshBasicMaterial({ color: k ? "#040817" : "#091129", side: DoubleSide, fog: false })));
    }
    // light that the energised equipment throws on the ground
    for (const [x, z, a, c, d, k] of [
      [-142, 0, 70, "#2f7dff", 50, 0.5],
      [-30, 0, 46, "#2f7dff", 34, 0.42],
      [140, 0, 46, "#2f7dff", 34, 0.42],
      [300, 0, 90, "#2f7dff", 52, 0.55],
      [440, 0, 110, "#2f9dff", 22, 0.32],
      [541, 12, 34, "#ffb84d", 16, 0.3],
    ]) {
      const m = new Mesh(
        new PlaneGeometry(a * 2, d * 2),
        new ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: AdditiveBlending,
          uniforms: { c: { value: new Color(c) }, k: { value: k } },
          vertexShader: "varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
          fragmentShader: "varying vec2 u;uniform vec3 c;uniform float k;void main(){float d=max(0.,1.-length(u));gl_FragColor=vec4(c*d*d*k*.55,1.);}",
        }),
      );
      m.rotation.x = -PI / 2;
      m.position.set(x, 0.03, z);
      scene.add(m);
    }
  }
  await breathe();
  // ---------- power station ----------
  {
    const b = Build();
    b.box(64, 24, 34, -212, 12, -26, C.wall);
    b.box(66, 1, 36, -212, 24.4, -26, C.dark);
    for (let i = 0; i < 9; i++) b.box(4.2, 1.1, 0.2, -238 + i * 6.5, 18, -8.9, "#ffd98a", { glow: 1, e: 0 });
    for (let i = 0; i < 14; i++) b.box(0.5, 23, 0.5, -242 + i * 4.6, 11.5, -8.8, C.steel, { e: 0 });
    for (const x of [-226, -198]) {
      b.box(15, 20, 13, x, 34, -28, C.tank);
      b.cyl(3, 3.4, 62, x, 31, -46, C.grey, { s: 28 });
      for (let k = 0; k < 2; k++) b.cyl(3.15, 3.15, 2.6, x, 54 - k * 8, -46, C.red, { s: 28 });
      b.ring(3.3, 0.12, x, 61.5, -46, "#ff5a4d", { rx: PI / 2, glow: 1 });
      b.box(8, 7, 6, x, 30, -40, C.fin);
    }
    b.done(scene);
  }
  // transformer. L = length along z, open = glass front showing the core; hv/lv: [count, spacing, height, radius]
  const CORES = [];
  function trafo(x, z, { w = 4, h = 4.4, L = 10, hv = [3, 3.4, 4.6, 0.34], lv = [3, 1.6, 1.3, 0.2], cHV = 400, cLV = 161, base = 0.7, fins = true, cons = true } = {}) {
    const b = Build(),
      y0 = base,
      top = y0 + h;
    b.box(w + 3.4, 0.5, L + 3.4, x, 0.25, z, C.conc);
    b.box(w * 0.8, 0.25, L * 0.9, x, y0 - 0.1, z, C.dark);
    // tank: back and floor are solid, the near side is glass so the core is visible
    const t = 0.12;
    b.box(w, t, L, x, y0 + t / 2, z, C.tank);
    b.box(w, t * 1.6, L + 0.1, x, top, z, C.tank);
    b.box(t, h, L, x - w / 2, y0 + h / 2, z, C.tank);
    b.box(t, h, L, x + w / 2, y0 + h / 2, z, C.tank);
    b.box(w, h, t, x, y0 + h / 2, z - L / 2, C.tank);
    const gl = Build();
    gl.mat = GLASS;
    gl.box(w, h, t, x, y0 + h / 2, z + L / 2, "#9cc4ff");
    gl.done(scene);
    // three-limb core with a winding on each limb, seen from the glass side (limbs along x)
    const lx = w * 0.3,
      cy = y0 + h * 0.48,
      ch = h * 0.66,
      zc = z + L / 2 - w * 0.24,
      cw = w * 0.09;
    [-1, 0, 1].forEach((i) => b.box(cw, ch, cw * 1.3, x + i * lx, cy, zc, C.steel));
    for (const s of [-1, 1]) b.box(lx * 2 + cw, cw, cw * 1.3, x, cy + (s * ch) / 2, zc, C.steel);
    [-1, 0, 1].forEach((i, k) => {
      const mk = (r, hh, col, ph) => {
        const m = new ShaderMaterial({
          uniforms: { time, calm, c: { value: new Color(col) }, ph: { value: ph } },
          vertexShader:
            "varying vec3 n,v;varying float y;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=p.xyz;y=position.y;gl_Position=projectionMatrix*p;}",
          fragmentShader: `uniform vec3 c;uniform float time,ph;varying vec3 n,v;varying float y;void main(){float f=abs(dot(normalize(n),normalize(v)));float t=.62+.38*sin(y*${(140 / h).toFixed(1)});float p=.55+.45*sin(time*2.+ph);gl_FragColor=vec4(c*(.18+.75*f*t)*(.45+.75*p),1.);}`,
        });
        const o = new Mesh(new CylinderGeometry(r, r, hh, 28, 1), m);
        o.position.set(x + i * lx, cy, zc);
        scene.add(o);
      };
      mk(cw * 1.0, ch * 0.78, LVW, PH[k] + 0.6);
      /* outer winding in two halves so the inner one shows */ mk(cw * 1.45, ch * 0.34, VC[cHV], PH[k]);
    });
    if (fins) {
      const n = Math.floor(L / 1.5);
      for (const s of [-1, 1])
        for (let i = 0; i < n; i++)
          for (let j = 0; j < 4; j++) b.box(0.9, h * 0.74, 0.06, x + s * (w / 2 + 0.62), y0 + h * 0.5, z - L / 2 + 0.7 + i * 1.5 + j * 0.24, C.fin, { e: 0 });
      for (const s of [-1, 1]) for (let i = 0; i < n; i++) b.cyl(0.5, 0.5, 0.1, x + s * (w / 2 + 1.14), y0 + h * 0.5, z - L / 2 + 1.05 + i * 1.5, C.dark, { ax: "x" });
    }
    if (cons) {
      b.cyl(h * 0.13, h * 0.13, L * 0.5, x - w * 0.34, top + h * 0.34, z - L * 0.1, C.tank, { ax: "z", s: 20, e: 1 });
      for (const s of [-1, 1]) b.box(0.15, h * 0.3, 0.15, x - w * 0.34, top + h * 0.12, z - L * 0.1 + s * L * 0.18, C.steel, { e: 0 });
      b.cyl(0.08, 0.08, h * 0.3, x - w * 0.34, top + h * 0.16, z - L * 0.1, C.steel);
    }
    const H = [],
      Lw = [];
    const row = (a, sx, out, c) => {
      for (let i = 0; i < a[0]; i++) {
        const zz = z + (i - (a[0] - 1) / 2) * a[1],
          p = V(x + sx * w * 0.26, top, zz),
          q = V(x + sx * w * 0.26 + sx * a[2] * 0.22, top + a[2], zz);
        b.cyl(a[3] * 1.1, a[3] * 1.2, a[2] * 0.14, p.x, top + a[2] * 0.07, zz, C.tank);
        b.ins(p.clone().setY(top + a[2] * 0.14), q, a[3], Math.round(a[2] * 3.4) + 3);
        b.cyl(a[3] * 0.22, a[3] * 0.22, a[2] * 0.1, q.x, q.y + a[2] * 0.04, zz, C.grey);
        if (a[2] > 3) b.ring(a[3] * 1.6, 0.05, q.x, q.y - a[2] * 0.05, zz, C.grey, { rx: PI / 2 });
        out.push(V(q.x, q.y + a[2] * 0.08, zz));
      }
    };
    row(hv, -1, H);
    row(lv, 1, Lw);
    b.done(scene);
    return { H, L: Lw, x, z, top };
  }
  await breathe();
  // ---------- lattice ----------
  function gantry(x, zs, h, { half = 3.2, c = C.steel, beam = 1.1 } = {}) {
    const b = Build(),
      z0 = zs[0] - half,
      z1 = zs[zs.length - 1] + half;
    for (const z of [z0, z1]) {
      const w = h * 0.07;
      for (const [a, d] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ])
        b.bar(V(x + a * w, 0, z + d * w), V(x + a * 0.35, h + beam, z + d * 0.35), 0.07, c);
      const n = 6;
      for (let i = 0; i < n; i++) {
        const p = (q) => {
            const k = w + (0.35 - w) * q;
            return k;
          },
          y = (q) => q * (h + beam);
        for (const s of [-1, 1]) {
          b.bar(V(x - p(i / n), y(i / n), z + s * p(i / n)), V(x + p((i + 1) / n), y((i + 1) / n), z + s * p((i + 1) / n)), 0.04, c);
          b.bar(V(x + s * p(i / n), y(i / n), z - p(i / n)), V(x + s * p((i + 1) / n), y((i + 1) / n), z + p((i + 1) / n)), 0.04, c);
        }
      }
      b.bar(V(x, h + beam, z), V(x, h + beam + h * 0.16, z), 0.05, c);
    }
    const n = Math.round((z1 - z0) / 1.6);
    for (const [a, y] of [
      [-0.45, 0],
      [0.45, 0],
      [-0.45, beam],
      [0.45, beam],
    ])
      b.bar(V(x + a, h + y, z0), V(x + a, h + y, z1), 0.06, c);
    for (let i = 0; i < n; i++) {
      const a = z0 + ((z1 - z0) * i) / n,
        d = z0 + ((z1 - z0) * (i + 1)) / n;
      for (const s of [-0.45, 0.45]) b.bar(V(x + s, h + (i % 2 ? beam : 0), a), V(x + s, h + (i % 2 ? 0 : beam), d), 0.035, c);
      b.bar(V(x - 0.45, h, a), V(x + 0.45, h, d), 0.03, c);
    }
    b.done(scene);
  }
  // suspension tower for two circuits. Returns the six conductor points
  const LV = [27.5, 36.5, 45.5],
    RE = [8.2, 9.4, 7.6];
  function tower(x, det = true) {
    const b = Build(),
      c = C.steel,
      half = (y) => (y < 27 ? 5 - ((5 - 1.3) * y) / 27 : 1.3 - ((y - 27) / 24) * 0.35),
      P = (a, d, y) => V(x + a * half(y), y, d * half(y));
    const ys = [0, 8, 15, 20.5, 24.5, 27.5, 30, 33, 36.5, 39, 42, 45.5, 48, 51];
    for (const [a, d] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      for (let i = 0; i < ys.length - 1; i++) b.bar(P(a, d, ys[i]), P(a, d, ys[i + 1]), ys[i] < 27 ? 0.17 : 0.12, c);
      b.box(1.2, 0.8, 1.2, x + a * 5, 0.3, d * 5, C.conc, { e: 0 });
    }
    for (let i = 0; i < ys.length - 1; i++) {
      const a = ys[i],
        d = ys[i + 1];
      for (const s of [-1, 1]) {
        b.bar(P(-1, s, a), P(1, s, d), 0.07, c);
        b.bar(P(1, s, a), P(-1, s, d), 0.07, c);
        b.bar(P(s, -1, a), P(s, 1, d), 0.07, c);
        b.bar(P(s, 1, a), P(s, -1, d), 0.07, c);
        b.bar(P(-1, s, d), P(1, s, d), 0.06, c);
        b.bar(P(s, -1, d), P(s, 1, d), 0.06, c);
      }
      if (det && i < 4)
        for (const s of [-1, 1]) {
          const m = (a + d) / 2,
            q = (a + m) / 2;
          b.bar(P(-1, s, m), V(x, m, s * half(m)), 0.045, c);
          b.bar(P(1, s, m), V(x, m, s * half(m)), 0.045, c);
          b.bar(P(s, -1, m), V(x + s * half(m), m, 0), 0.045, c);
          b.bar(P(s, 1, m), V(x + s * half(m), m, 0), 0.045, c);
        }
    }
    b.bar(V(x, 51, -1), V(x, 54, 0), 0.08, c);
    b.bar(V(x, 51, 1), V(x, 54, 0), 0.08, c);
    b.bar(V(x - 1, 51, 0), V(x, 54, 0), 0.08, c);
    b.bar(V(x + 1, 51, 0), V(x, 54, 0), 0.08, c);
    const out = [];
    for (const s of [1, -1])
      LV.forEach((y, i) => {
        const r = s * RE[i],
          tip = V(x, y + 0.25, r);
        for (const a of [-1, 1]) {
          b.bar(P(a, s, y), tip, 0.09, c);
          b.bar(P(a, s, y + 2.6), tip, 0.08, c);
        }
        for (let k = 1; k < 5; k++) {
          const t = k / 5,
            lo = (a) => P(a, s, y).lerp(tip, t),
            hi = (a) => P(a, s, y + 2.6).lerp(tip, t),
            lp = (a) => P(a, s, y).lerp(tip, t - 0.2);
          for (const a of [-1, 1]) {
            b.bar(lo(a), hi(a), 0.04, c);
            b.bar(lp(a), hi(a), 0.04, c);
          }
          b.bar(lo(-1), lo(1), 0.04, c);
          b.bar(lp(-1), lo(1), 0.04, c);
        }
        b.bar(tip, V(x, y - 0.1, r), 0.05, C.grey);
        b.ins(V(x, y - 0.1, r), V(x, y - 4, r), 0.19, 22, "#9fc0d8", 0.3);
        b.box(0.9, 0.09, 0.55, x, y - 4.15, r, C.grey, { e: 0 });
        out.push(V(x, y - 4.3, r));
      });
    b.done(scene);
    return out;
  }
  await breathe();
  // ---------- 400 kV line ----------
  const ZS = [3, 9, 15],
    GS = [...ZS, ...ZS.map((z) => -z)];
  const sA = trafo(-142, 9, { hv: [3, 3.4, 4.6, 0.34], lv: [3, 3, 1.1, 0.22], cLV: 22 }),
    sB = trafo(-142, -9, { hv: [3, 3.4, 4.6, 0.34], lv: [3, 3, 1.1, 0.22], cLV: 22 });
  {
    const b = Build();
    for (const t of [sA, sB])
      for (let i = 0; i < 3; i++) {
        const z = t.z + (i - 1) * 3;
        b.cyl(0.45, 0.45, 26, -166 + 5, 6.6, z, C.grey, { ax: "x", s: 18 });
        b.cyl(0.45, 0.45, 1.4, -149, 6.4, z, C.grey, { s: 18 });
        for (let k = 0; k < 3; k++) b.box(0.2, 6, 0.2, -172 + k * 9, 3, z, C.steel, { e: 0 });
      }
    b.done(scene);
  }
  gantry(-116, [-15, -9, -3, 3, 9, 15], 17);
  gantry(246, [-15, -9, -3, 3, 9, 15], 19);
  const T1 = tower(-30),
    T2 = tower(140),
    end = (x, y, z, s) => V(x + s * 4.6, y - 0.5, z);
  {
    const b = Build();
    [
      [sA, 0],
      [sB, 3],
    ].forEach(([t, o]) =>
      [0, 1, 2].forEach((i) => {
        const zi = o ? -ZS[2 - i] : ZS[i],
          a = t.H[i],
          g1 = end(-116, 17, zi, 1),
          g2 = end(246, 19, zi, -1),
          k = o + (o ? 2 - i : i),
          p1 = T1[k],
          p2 = T2[k];
        b.ins(V(-115.5, 17.4, zi), V(-111.6, 16.6, zi), 0.19, 20, "#9fc0d8", 0.3);
        b.ins(V(-116.5, 17.4, zi), V(-120.4, 16.6, zi), 0.19, 20, "#9fc0d8", 0.3);
        b.ins(V(245.5, 19.4, zi), V(241.6, 18.6, zi), 0.19, 20, "#9fc0d8", 0.3);
        b.ins(V(246.5, 19.4, zi), V(250.4, 18.6, zi), 0.19, 20, "#9fc0d8", 0.3);
        const main = [
          ...path(a, V(-120.4, 16.5, zi)),
          ...sag(V(-120.4, 16.5, zi), V(-111.4, 16.5, zi), 1.6, 6).slice(1),
          ...sag(V(-111.4, 16.5, zi), p1, 3, 26).slice(1),
          ...sag(p1, p2, 7, 46).slice(1),
          ...sag(p2, V(241.4, 18.5, zi), 4, 28).slice(1),
          ...sag(V(241.4, 18.5, zi), V(250.6, 18.5, zi), 1.6, 6).slice(1),
          ...sag(V(250.6, 18.5, zi), V(258, 7, zi), 0.8, 6).slice(1),
        ];
        wire(main, 400, i, { r: 0.045, w: 0.07, min: 1.7, k: 0.11, speed: 2.2 });
        // second wire of the bundle, with spacers
        const tw = main.slice(8, -8).map((p) => V(p.x, p.y - 0.42, p.z));
        for (let j = 1; j < tw.length; j++) {
          b.bar(tw[j - 1], tw[j], 0.03, "#5d6f96", 4);
          if (j % 9 == 4) b.bar(tw[j], V(tw[j].x, tw[j].y + 0.42, tw[j].z), 0.05, C.grey, 4);
        }
      }),
    );
    for (const g of [sag(V(-116, 21, -18), V(-30, 54, 0), 3, 20), sag(V(-30, 54, 0), V(140, 54, 0), 5, 30), sag(V(140, 54, 0), V(246, 23, -18), 3, 20)])
      for (let j = 1; j < g.length; j++) b.bar(g[j - 1], g[j], 0.022, "#44547c", 4);
    b.done(scene);
  }
  await breathe();
  // ---------- substation ----------
  const post = (b, x, z, h, y0 = 2.5, r = 0.16) => {
    b.box(0.9, 0.25, 0.9, x, 0.12, z, C.conc, { e: 0 });
    for (const [a, d] of [
      [-1, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
    ])
      b.bar(V(x + a * 0.28, 0.2, z + d * 0.28), V(x + a * 0.16, y0, z + d * 0.16), 0.04, C.steel);
    b.box(0.5, 0.08, 0.5, x, y0, z, C.steel, { e: 0 });
    b.ins(V(x, y0, z), V(x, y0 + h, z), r, Math.round(h * 6));
  };
  const tu = (b, a, p, r = 0.06) => b.bar(a, p, r, C.grey, 10);
  const AT = [];
  {
    const b = Build(),
      y = 6.9;
    for (const s of [1, -1]) {
      const t = trafo(306, s * 9, { w: 5, h: 4.8, L: 11, hv: [3, 3.6, 4.2, 0.34], lv: [3, 3, 2.2, 0.24], cHV: 400, cLV: 161 });
      AT.push(t);
      ZS.forEach((z0, i) => {
        const z = s * z0;
        // disconnector: two posts and a horizontal arm
        for (const x of [258, 263]) {
          post(b, x, z, 4.1);
        }
        tu(b, V(258, y, z), V(263, y, z), 0.07);
        b.ball(0.16, 260.5, y, z, C.cu);
        // current transformer
        post(b, 269, z, 3.1, 2.5, 0.2);
        b.cyl(0.48, 0.4, 0.9, 269, 6.1, z, C.tank, { s: 20, e: 1 });
        b.cyl(0.2, 0.48, 0.3, 269, 6.7, z, C.tank, { s: 20 });
        // SF6 breaker, T shape: column and two interrupters
        b.box(1, 2.4, 1, 277, 1.2, z, C.steel);
        b.ins(V(277, 2.5, z), V(277, 6.5, z), 0.24, 20, C.grey);
        b.ball(0.34, 277, 6.75, z, C.tank);
        b.ins(V(276.7, 6.85, z), V(274.5, 7.1, z), 0.22, 10, C.grey);
        b.ins(V(277.3, 6.85, z), V(279.5, 7.1, z), 0.22, 10, C.grey);
        b.cyl(0.2, 0.2, 0.16, 274.4, 7.1, z, C.grey, { ax: "x" });
        b.cyl(0.2, 0.2, 0.16, 279.6, 7.1, z, C.grey, { ax: "x" });
        // surge arrester beside the line: tapped, not in series
        post(b, 290, z + 1.3, 3.6, 2.5, 0.15);
        b.ring(0.5, 0.05, 290, 6.2, z + 1.3, C.grey, { rx: PI / 2 });
        b.bar(V(290, 6.2, z + 1.3), V(290, y + 0.6, z), 0.03, "#5d6f96");
        const h = t.H[s > 0 ? i : 2 - i];
        wire(path(V(258, 7, z), V(263, y, z), V(268.5, y, z), V(269.5, y, z), V(274.4, 7.1, z), V(277, 6.9, z), V(279.6, 7.1, z), V(290, y + 0.6, z), h), 400, i, {
          r: 0.05,
          w: 0.07,
          min: 1.7,
          k: 0.2,
          speed: 2.2,
        });
        // 161 kV side: breaker, disconnector, busbar i
        const q = t.L[s > 0 ? i : 2 - i],
          bx = 336 + i * 3,
          Y1 = 6.1;
        b.box(0.8, 2.2, 0.8, 317, 1.1, z, C.steel);
        b.ins(V(317, 2.3, z), V(317, 4.1, z), 0.18, 11, C.grey);
        b.ins(V(317, 4.2, z), V(317, 5.9, z), 0.22, 10, C.grey);
        b.cyl(0.12, 0.12, 0.2, 317, 6, z, C.grey);
        for (const x of [323, 326]) {
          post(b, x, z, 1.7 + 1.5, 2.4, 0.13);
        }
        tu(b, V(323, 5.75, z), V(326, 5.75, z));
        wire([...path(q, V(317, Y1, z), V(323, 5.8, z), V(326, 5.8, z)), ...sag(V(326, 5.8, z), V(bx, 8.1, z), 0.5, 8).slice(1)], 161, i, {
          r: 0.04,
          w: 0.055,
          min: 1.6,
          k: 0.3,
          speed: 2,
        });
      });
    }
    // 161 kV busbars along z on posts, and the fence walls between transformers
    [0, 1, 2].forEach((i) => {
      const x = 336 + i * 3;
      for (const z of [-17, -5.5, 5.5, 17]) {
        post(b, x, z, 1.7, 6.2, 0.13);
      }
      wire(samp(V(x, 8.05, -17.5), V(x, 8.05, 17.5), 14), 161, i, { r: 0.06, w: 0.07, min: 1.6, k: 0.3, speed: 2 });
    });
    b.box(8, 6.5, 0.4, 306, 3.25, 0, C.conc);
    b.done(scene);
  }
  const T22 = trafo(357, 0, { w: 3.6, h: 3.4, L: 7.6, hv: [3, 2.3, 2.1, 0.24], lv: [3, 1, 0.7, 0.13], cHV: 161, cLV: 22 });
  {
    const b = Build();
    [0, 1, 2].forEach((i) => {
      const x = 336 + i * 3,
        z = (i - 1) * 2.3;
      b.box(0.7, 2.2, 0.7, 348, 1.1, z, C.steel);
      b.ins(V(348, 2.3, z), V(348, 4, z), 0.18, 11, C.grey);
      b.ins(V(348, 4.1, z), V(348, 5.8, z), 0.22, 10, C.grey);
      wire([...sag(V(x, 8, z), V(348, 5.95, z), 0.4, 8), ...path(V(348, 5.95, z), T22.H[i]).slice(1)], 161, i, { r: 0.04, w: 0.055, min: 1.6, k: 0.3, speed: 2 });
    });
    // control building
    b.box(12, 4, 7, 328, 2, -31, C.wall);
    for (let i = 0; i < 4; i++) b.box(1.6, 1, 0.1, 324 + i * 2.7, 2.5, -27.4, "#ffd98a", { glow: 1, e: 0 });
    for (let i = 0; i < 31; i++) {
      const x = 250 + i * 4;
      b.box(0.08, 2.4, 0.08, x, 1.2, 24, C.steel, { e: 0 });
    }
    for (const y of [0.5, 1.3, 2.1]) b.bar(V(250, y, 24), V(370, y, 24), 0.02, C.steel);
    b.done(scene);
  }
  await breathe();
  // ---------- 22 kV line ----------
  const PX = [380, 424, 468, 506],
    PZ = [-1, 0, 1],
    ppt = (x, i) => V(x, 11.2 + (i == 1 ? 0.75 : 0), PZ[i]);
  {
    const b = Build();
    PX.forEach((x, n) => {
      b.cyl(0.11, 0.17, 11.4, x, 5.7, 0, C.wood, { s: 14 });
      b.box(0.14, 0.16, 2.5, x, 10.75, 0, C.steel);
      for (const s of [-1, 1]) b.bar(V(x, 9.9, 0), V(x, 10.7, s * 0.75), 0.03, C.steel);
      PZ.forEach((z, i) => {
        const p = ppt(x, i);
        b.ins(V(x, p.y - 0.36, z), V(x, p.y - 0.04, z), 0.11, 4);
        if (i == 1) b.cyl(0.03, 0.03, 0.5, x, 11.5, 0, C.steel);
      });
      b.box(0.3, 0.22, 0.02, x, 2.6, 0.18, "#ffd23a", { e: 0 });
    });
    // H-pole transformer station for a village beside the line
    const hx = 446,
      hz = -9;
    for (const z of [hz - 1.3, hz + 1.3]) b.cyl(0.13, 0.18, 10, hx, 5, z, C.wood, { s: 12 });
    b.box(1.2, 0.16, 3.1, hx, 4.5, hz, C.steel);
    b.box(0.8, 1.25, 1.3, hx, 5.25, hz, C.tank);
    for (let i = 0; i < 9; i++) b.box(1.05, 1, 0.03, hx, 5.2, hz - 0.56 + i * 0.14, C.fin, { e: 0 });
    b.cyl(0.14, 0.14, 0.8, hx - 0.2, 6.1, hz, C.tank, { ax: "z" });
    b.box(0.12, 0.14, 3.3, hx, 9, hz, C.steel);
    [-1, 0, 1].forEach((k) => {
      b.ins(V(hx, 9.1, hz + k), V(hx, 9.45, hz + k), 0.11, 4);
      b.ins(V(hx + 0.1, 5.9, hz + k * 0.38), V(hx + 0.1, 6.35, hz + k * 0.38), 0.09, 4);
      b.ins(V(hx, 8, hz + k), V(hx, 7.5, hz + k), 0.07, 3);
      b.bar(V(hx, 9.45, hz + k), V(hx, 8, hz + k), 0.015, "#5d6f96");
      b.bar(V(hx, 7.5, hz + k), V(hx + 0.1, 6.35, hz + k * 0.38), 0.015, "#5d6f96");
    });
    // dark houses with lit windows behind the line
    for (let i = 0; i < 9; i++) {
      const x = 392 + i * 12.5,
        z = -26 - ((i * 7) % 13),
        h = 5 + ((i * 5) % 4) * 3;
      b.box(8, h, 8, x, h / 2, z, C.wall);
      for (let f = 0; f < Math.floor(h / 3); f++)
        for (let k = 0; k < 3; k++)
          if ((i * 3 + f * 5 + k * 7) % 4) b.box(1.1, 1.1, 0.06, x - 2.5 + k * 2.5, 1.6 + f * 3, z + 4.02, (i + k) % 3 ? "#ffcf7a" : "#8fd0ff", { glow: 1, e: 0 });
    }
    // cable termination on the last pole
    const lx = 506;
    [0, 1, 2].forEach((i) => {
      b.ins(V(lx + 0.45, 9.9, PZ[i] * 0.5), V(lx + 0.45, 9.35, PZ[i] * 0.5), 0.1, 5);
      b.bar(V(lx + 0.45, 9.35, PZ[i] * 0.5), V(lx + 0.3, 8.3, PZ[i] * 0.08), 0.03, C.black, 8);
    });
    b.bar(V(lx + 0.3, 8.3, 0), V(lx + 0.3, 0.1, 0), 0.07, C.black, 12);
    b.cyl(0.11, 0.11, 2.5, lx + 0.3, 1.25, 0, C.grey, { s: 14 });
    b.done(scene);
    [0, 1, 2].forEach((i) => {
      const ln = [...path(T22.L[i], V(366, 8, PZ[i])), ...path(V(366, 8, PZ[i]), ppt(PX[0], i)).slice(1)];
      PX.slice(1).forEach((x, n) => ln.push(...sag(ppt(PX[n], i), ppt(x, i), 0.8, 18).slice(1)));
      ln.push(...path(ppt(506, i), V(506.45, 9.95, PZ[i] * 0.5)).slice(1));
      wire(ln, 22, i, { r: 0.018, w: 0.026, min: 1.6, k: 0.45, speed: 1.9 });
      wire(path(V(506.45, 9.35, PZ[i] * 0.5), V(506.3, 8.3, PZ[i] * 0.05), V(506.3, -0.9, PZ[i] * 0.05)), 22, i, { r: 0.004, w: 0.03, min: 1, k: 0.6, speed: 1.9, amp: 0.7 });
      // underground cable, drawn through the ground
      wire(path(V(506.3, -0.9, PZ[i] * 0.12), V(524.9 + i * 0.2, -0.9, PZ[i] * 0.12 + 5.9), V(526.9 + i * 0.2, -0.9, 5.9), V(528.4 + i * 0.2, -0.9, 5.9)), 22, i, {
        ghost: true,
        w: 0.035,
        min: 1.45,
        k: 0.6,
        speed: 1.9,
        amp: 0.6,
      });
    });
  }
  await breathe();
  // ---------- the building: cut open at the front (z=8) ----------
  const BX0 = 526,
    BX1 = 556,
    BZ0 = -8,
    BZ1 = 8,
    FL = 3.2,
    G0 = 4.2,
    cx = (BX0 + BX1) / 2;
  {
    const b = Build(),
      W = BX1 - BX0,
      D = BZ1 - BZ0,
      H = G0 + FL * 6;
    b.box(W, 0.25, D, cx, 0.02, 0, C.floor);
    b.box(0.3, H, D, BX0, H / 2, 0, C.wall);
    b.box(0.3, H, D, BX1, H / 2, 0, C.wall);
    b.box(W, H, 0.3, cx, H / 2, BZ0, C.wall);
    for (let f = 0; f <= 6; f++) b.box(W + 0.3, 0.28, D, cx, G0 + f * FL, 0, C.dark);
    // closed storeys: facade with windows and balconies
    for (let f = 0; f < 6; f++) {
      const y = G0 + f * FL;
      if (f != 1) {
        b.box(W, FL, 0.2, cx, y + FL / 2, BZ1 - 0.4, C.wall, { e: 0 });
        for (let k = 0; k < 7; k++) {
          const x = BX0 + 2.6 + k * 4.15,
            on = (f * 5 + k * 3) % 5;
          b.box(2, 1.6, 0.06, x, y + 1.75, BZ1 - 0.27, on > 1 ? (on == 3 ? "#8fc8ff" : "#ffcf7a") : "#1c2b55", { glow: on > 1, e: 0 });
          b.box(2.3, 0.1, 0.9, x, y + 0.55, BZ1 + 0.2, C.grey, { e: 0 });
          b.box(2.3, 0.5, 0.05, x, y + 0.85, BZ1 + 0.62, C.glass, { e: 1 });
        }
      }
    }
    // flat storey: windows on both sides of the open room
    {
      const y = G0 + FL;
      for (const [a, d] of [
        [BX0, 540.2],
        [552.2, BX1],
      ])
        b.box(d - a, FL, 0.2, (a + d) / 2, y + FL / 2, BZ1 - 0.4, C.wall);
      for (const x of [529, 533, 537]) b.box(2, 1.6, 0.06, x, y + 1.75, BZ1 - 0.27, "#ffcf7a", { glow: 1, e: 0 });
      b.box(12, FL, 0.16, 546.2, y + FL / 2, 3, "#1c2747", { e: 0 });
      b.box(0.16, FL, 5, 540.2, y + FL / 2, 5.5, C.wall);
      b.box(0.16, FL, 5, 552.2, y + FL / 2, 5.5, C.wall);
      b.box(12, 0.05, 5, 546.2, y + 0.17, 5.4, "#5a4a4a", { e: 0 });
    }
    // ground storey: back wall and the wall between transformer room and board room
    b.box(W, G0, 0.16, cx, G0 / 2, 2.6, "#18233f", { e: 0 });
    b.box(0.16, G0, 5.3, 538.6, G0 / 2, 5.3, C.wall);
    b.box(0.16, G0, 5.3, 550.4, G0 / 2, 5.3, C.wall);
    // solar panels
    for (let i = 0; i < 6; i++) b.box(3.6, 0.08, 2.2, 530 + i * 4.3, H + 0.9, 2, "#1f4fae", { rx: 0.42 });
    b.done(scene);
  }
  const rm = new PointLight("#a9c4ff", 9, 14, 1.5);
  rm.position.set(533, 3.7, 8.6);
  scene.add(rm);
  const rm2 = new PointLight("#a9c4ff", 9, 14, 1.5);
  rm2.position.set(545, 3.7, 9);
  scene.add(rm2);
  // ring main unit
  {
    const b = Build(),
      x0 = 528,
      z = 5.9;
    [0, 1, 2].forEach((i) => {
      const x = x0 + 0.3 + i * 0.55;
      b.box(0.53, 1.7, 0.8, x, 1, z - 0.05, C.white);
      b.box(0.4, 0.5, 0.02, x, 1.5, z + 0.36, "#16264f", { e: 0 });
      const g = { glow: 1, e: 0 },
        y = "#60b4fa";
      b.box(0.4, 0.014, 0.01, x, 1.7, z + 0.375, y, g);
      b.box(0.014, 0.1, 0.01, x, 1.65, z + 0.375, y, g);
      b.box(0.022, 0.15, 0.01, x, 1.55, z + 0.375, y, g);
      b.box(0.014, 0.16, 0.01, x, 1.41, z + 0.375, y, g);
      if (i == 2) {
        b.box(0.06, 0.1, 0.01, x, 1.4, z + 0.376, y, g);
      }
      for (let k = 0; k < 3; k++) b.cyl(0.016, 0.016, 0.02, x - 0.07 + k * 0.07, 1.14, z + 0.36, "#ffb03a", { ax: "z", glow: 1 });
      b.cyl(0.05, 0.05, 0.03, x - 0.12, 1.02, z + 0.36, C.dark, { ax: "z" });
      b.cyl(0.05, 0.05, 0.03, x + 0.12, 1.02, z + 0.36, C.dark, { ax: "z" });
      b.box(0.46, 0.62, 0.02, x, 0.5, z + 0.36, C.grey);
    });
    b.done(scene);
  }
  // oil transformer 22/0.4 kV, and the cables to the main board
  const DT = { x: 534, z: 5.6, H: [], L: [] };
  {
    const { x, z } = DT,
      b = Build();
    b.box(2.4, 0.16, 1.5, x, 0.2, z, C.conc);
    b.box(1.5, 0.1, 0.8, x, 0.38, z, C.dark);
    const w = 1.5,
      h = 1.1,
      d = 0.85,
      y = 0.45;
    b.box(w, 0.05, d, x, y, z, C.tank);
    b.box(w + 0.1, 0.06, d + 0.1, x, y + h, z, C.tank);
    b.box(w, h, 0.05, x, y + h / 2, z - d / 2, C.tank);
    for (const s of [-1, 1]) b.box(0.05, h, d, x + (s * w) / 2, y + h / 2, z, C.tank);
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) b.box(0.2, h * 0.8, 0.02, x + s * (w / 2 + 0.1), y + h / 2, z - 0.34 + i * 0.11, C.fin, { e: 0 });
    const gl = Build();
    gl.mat = GLASS;
    gl.box(w, h, 0.03, x, y + h / 2, z + d / 2, "#9cc4ff");
    gl.done(scene);
    [-1, 0, 1].forEach((i, k) => {
      b.box(0.12, 0.86, 0.16, x + i * 0.46, y + 0.55, z + 0.08, C.steel);
      for (const [r, hh, col, ph] of [
        [0.15, 0.66, LVW, 0.6],
        [0.2, 0.3, VC[22], 0],
      ]) {
        const o = new Mesh(
          new CylinderGeometry(r, r, hh, 28),
          new ShaderMaterial({
            uniforms: { time, c: { value: new Color(col) }, ph: { value: PH[k] + ph } },
            vertexShader:
              "varying vec3 n,v;varying float y;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=p.xyz;y=position.y;gl_Position=projectionMatrix*p;}",
            fragmentShader:
              "uniform vec3 c;uniform float time,ph;varying vec3 n,v;varying float y;void main(){float f=abs(dot(normalize(n),normalize(v)));float t=.62+.38*sin(y*170.);float p=.55+.45*sin(time*2.+ph);gl_FragColor=vec4(c*(.18+.75*f*t)*(.45+.75*p),1.);}",
          }),
        );
        o.position.set(x + i * 0.46, y + 0.55, z + 0.08);
        scene.add(o);
      }
    });
    for (const s of [-1, 1]) b.box(1.04, 0.12, 0.16, x, y + 0.55 + s * 0.46, z + 0.08, C.steel);
    for (let i = 0; i < 3; i++) {
      const p = V(x - 0.45 + i * 0.3, y + h, z - 0.2);
      b.ins(p, V(p.x, p.y + 0.34, p.z), 0.07, 4);
      b.cyl(0.03, 0.03, 0.09, p.x, p.y + 0.365, p.z, C.cu);
      DT.H.push(V(p.x, p.y + 0.38, p.z));
    }
    for (let i = 0; i < 4; i++) {
      const p = V(x - 0.2 + i * 0.24, y + h, z + 0.22);
      b.ins(p, V(p.x, p.y + 0.14, p.z), 0.055, 2, C.grey);
      b.cyl(0.042, 0.042, 0.1, p.x, p.y + 0.17, p.z, C.cu);
      DT.L.push(V(p.x, p.y + 0.18, p.z));
    }
    b.done(scene);
    [0, 1, 2].forEach((i) =>
      wire(
        path(V(529.3 + i * 0.05, 0.3, 6), V(529.6 + i * 0.05, 0.2, 5.2), V(531.6 + i * 0.08, 0.3, 4.4), V(531.9 + i * 0.08, 2.5, 4.4), V(DT.H[i].x, 2.5, DT.H[i].z), DT.H[i]),
        22,
        i,
        { r: 0.016, w: 0.022, min: 1.45, k: 2, speed: 2 },
      ),
    );
  }
  // main low-voltage board: five sections, main breaker, busbars behind glass
  const LBX = 541.4,
    LBZ = 5.6;
  {
    const b = Build(),
      gl = Build();
    gl.mat = GLASS;
    for (let i = 0; i < 5; i++) {
      const x = LBX + 0.5 + i * 0.9;
      b.box(0.88, 0.1, 0.7, x, 0.2, LBZ, C.dark);
      b.box(0.88, 2.1, 0.05, x, 1.3, LBZ - 0.33, C.grey);
      b.box(0.88, 0.05, 0.7, x, 2.35, LBZ, C.grey);
      b.box(0.03, 2.1, 0.7, x - 0.44, 1.3, LBZ, C.grey);
      gl.box(0.86, 2.1, 0.02, x, 1.3, LBZ + 0.35, "#9cc4ff");
      if (!i) {
        b.box(0.5, 0.62, 0.4, x, 1.15, LBZ, C.dark);
        b.box(0.3, 0.2, 0.03, x, 1.25, LBZ + 0.21, C.grey);
        b.box(0.1, 0.05, 0.03, x, 1.0, LBZ + 0.215, "#ff4a3a", { glow: 1, e: 0 });
      } else
        for (let r = 0; r < 2; r++)
          for (let k = 0; k < 2; k++) {
            b.box(0.28, 0.34, 0.22, x - 0.2 + k * 0.4, 1.35 - r * 0.6, LBZ, C.dark);
            b.box(0.06, 0.1, 0.05, x - 0.2 + k * 0.4, 1.37 - r * 0.6, LBZ + 0.13, C.grey, { e: 0 });
            b.box(0.05, 0.03, 0.02, x - 0.2 + k * 0.4, 1.24 - r * 0.6, LBZ + 0.115, "#ff4a3a", { glow: 1, e: 0 });
          }
    }
    b.box(0.03, 2.1, 0.7, LBX + 4.55, 1.3, LBZ, C.grey);
    ["#8a5a3a", "#3a4254", "#9aa3b5"].forEach((c, i) => b.box(4.4, 0.07, 0.03, LBX + 2.3, 2.14 - i * 0.16, LBZ - 0.1, c, { e: 0 }));
    b.box(4.4, 0.07, 0.03, LBX + 2.3, 1.66, LBZ - 0.1, "#3f8cff", { e: 0 });
    b.box(4.4, 0.05, 0.03, LBX + 2.3, 0.36, LBZ - 0.1, "#58b868", { e: 0 });
    b.done(scene);
    gl.done(scene);
    [0, 1, 2].forEach((i) => {
      const a = DT.L[i];
      wire(path(a, V(a.x, 2.95 + i * 0.1, a.z), V(LBX + 0.38 + i * 0.12, 2.95 + i * 0.1, a.z - 0.1), V(LBX + 0.38 + i * 0.12, 1.46, LBZ)), 0.4, i, {
        r: 0.035,
        w: 0.03,
        min: 1.45,
        k: 1.6,
        speed: 2,
        jt: 0.55,
        amp: 0.8,
      });
      wire(
        path(
          V(LBX + 0.38 + i * 0.12, 0.84, LBZ),
          V(LBX + 0.38 + i * 0.12, 0.7, LBZ - 0.2),
          V(LBX + 0.1 + i * 0.02, 0.7, LBZ - 0.2),
          V(LBX + 0.1 + i * 0.02, 2.14 - i * 0.16, LBZ - 0.07),
        ),
        0.4,
        i,
        { r: 0.03, w: 0.022, min: 1.3, k: 1.6, speed: 2, jt: 0.35, amp: 0.6 },
      );
      wire(samp(V(LBX + 0.12, 2.14 - i * 0.16, LBZ - 0.07), V(LBX + 4.5, 2.14 - i * 0.16, LBZ - 0.07), 8), 0.4, i, {
        r: 0.01,
        w: 0.016,
        min: 1.2,
        k: 1.6,
        speed: 2,
        jt: 0.35,
        amp: 0.55,
      });
    });
    const n = DT.L[3];
    wireG.bar(n, V(n.x, 3.3, n.z), 0.035, "#3f8cff", 8);
    wireG.bar(V(n.x, 3.3, n.z), V(LBX + 0.8, 3.3, n.z - 0.1), 0.035, "#3f8cff", 8);
    wireG.bar(V(LBX + 0.8, 3.3, n.z - 0.1), V(LBX + 0.8, 1.66, LBZ - 0.1), 0.035, "#3f8cff", 8);
  }
  await breathe();
  // ---------- the flat ----------
  const FY = G0 + FL + 0.2,
    FZ = 3.1,
    CU = V(547.9, FY + 1.55, FZ),
    SO = V(545.2, FY + 0.98, FZ),
    LA = V(549.9, FY + 2.05, 5.2);
  {
    const b = Build(),
      o = { e: 0 }; // consumer unit
    b.box(0.46, 0.34, 0.1, CU.x, CU.y, CU.z + 0.04, C.white);
    b.box(0.4, 0.1, 0.02, CU.x, CU.y + 0.06, CU.z + 0.095, "#c9d6ee", o);
    b.box(0.4, 0.1, 0.02, CU.x, CU.y - 0.08, CU.z + 0.095, "#c9d6ee", o);
    const md = (i, r, w, c, h = "#1f3f8f") => {
      const x = CU.x - 0.18 + i * 0.018 + w * 0.009;
      b.box(w * 0.018 - 0.002, 0.085, 0.05, x, CU.y + 0.06 - r * 0.14, CU.z + 0.1, c, o);
      b.box(w * 0.018 - 0.007, 0.026, 0.022, x, CU.y + 0.064 - r * 0.14, CU.z + 0.13, h, o);
    };
    md(0, 0, 2, "#eef3fc", "#c8322b");
    md(3, 0, 4, "#eef3fc", "#1f3f8f");
    b.box(0.012, 0.012, 0.01, CU.x - 0.18 + 6.4 * 0.018, CU.y + 0.035, CU.z + 0.128, "#ffb03a", { glow: 1, e: 0 });
    for (let i = 8; i < 18; i++) md(i, 0, 1, "#eef3fc");
    for (let i = 0; i < 16; i++) md(i, 1, 1, "#eef3fc");
    b.bar(V(CU.x - 0.14, CU.y - 0.16, CU.z + 0.1), V(CU.x - 0.14, CU.y - 0.27, CU.z + 0.1), 0.006, "#4fc26a", 8);
    b.box(0.24, 0.028, 0.012, CU.x - 0.06, CU.y - 0.28, CU.z + 0.1, C.cu, { e: 1 });
    b.bar(V(CU.x - 0.1, CU.y - 0.29, CU.z + 0.1), V(CU.x - 0.1, FY + 0.25, CU.z + 0.1), 0.008, "#4fc26a", 8);
    b.bar(V(CU.x - 0.1, CU.y - 0.29, CU.z + 0.109), V(CU.x - 0.1, FY + 0.25, CU.z + 0.109), 0.002, "#ffe14a", 6);
    // sockets, Israeli type: two upper holes 19 mm apart, earth hole below, offset 9.5 mm... holes are round with a narrow slot
    const sock = (x, y) => {
      b.box(0.084, 0.084, 0.012, x, y, FZ + 0.086, "#f2f6ff");
      b.cyl(0.0215, 0.0215, 0.004, x, y, FZ + 0.0935, "#dbe4f5", { ax: "z", s: 32 });
      for (const [a, d] of [
        [-0.0095, 0.0048],
        [0.0095, 0.0048],
        [0, -0.0095],
      ]) {
        b.cyl(0.0027, 0.0027, 0.004, x + a, y + d, FZ + 0.0945, "#05070f", { ax: "z", s: 14 });
        b.box(a ? 0.0016 : 0.0016, 0.008, 0.004, x + a, y + d, FZ + 0.0945, "#05070f", { ...o, rz: a ? (a < 0 ? -1 : 1) * 0.9 : 0 });
      }
    };
    sock(SO.x, SO.y);
    sock(SO.x + 0.1, SO.y);
    // kitchen counter, kettle and its plug
    b.box(5.4, 0.05, 0.62, 544.8, FY + 0.86, FZ + 0.38, C.grey);
    for (let i = 0; i < 6; i++) {
      b.box(0.88, 0.78, 0.58, 542.55 + i * 0.9, FY + 0.42, FZ + 0.36, "#24386c");
      b.box(0.2, 0.02, 0.02, 542.55 + i * 0.9, FY + 0.72, FZ + 0.67, C.grey, o);
    }
    for (let i = 0; i < 4; i++) {
      b.box(0.95, 0.7, 0.36, 542.6 + i * 0.98, FY + 2.05, FZ + 0.24, "#20325f");
    }
    const kx = 544.55,
      kz = FZ + 0.36,
      ky = FY + 0.885;
    b.cyl(0.1, 0.1, 0.03, kx, ky + 0.015, kz, C.dark, { s: 28 });
    b.cyl(0.068, 0.092, 0.2, kx, ky + 0.13, kz, C.steel, { s: 32 });
    b.cyl(0.02, 0.068, 0.03, kx, ky + 0.245, kz, C.dark, { s: 32 });
    b.ball(0.014, kx, ky + 0.27, kz, C.dark);
    b.box(0.03, 0.16, 0.035, kx + 0.125, ky + 0.14, kz, C.dark, o);
    b.box(0.06, 0.025, 0.03, kx + 0.095, ky + 0.215, kz, C.dark, o);
    b.box(0.05, 0.02, 0.035, kx - 0.08, ky + 0.2, kz, C.steel, { ...o, rz: 0.6 });
    b.ring(0.1, 0.004, kx, ky + 0.032, kz, "#4fb4ff", { rx: PI / 2, glow: 1 });
    // table, sofa, picture
    b.box(1.5, 0.05, 0.8, 549.9, FY + 0.74, 5.2, C.wood);
    for (const [a, d] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ])
      b.box(0.05, 0.74, 0.05, 549.9 + a * 0.68, FY + 0.37, 5.2 + d * 0.33, C.wood, o);
    for (const s of [-1, 1]) {
      b.box(0.42, 0.04, 0.42, 549.9 + s * 0.98, FY + 0.45, 5.2, "#24386c");
      b.box(0.04, 0.5, 0.42, 549.9 + s * 1.18, FY + 0.7, 5.2, "#24386c");
      for (const d of [-0.18, 0.18]) b.box(0.03, 0.45, 0.03, 549.9 + s * 0.98, FY + 0.22, 5.2 + d, C.steel, o);
    }
    // pendant lamp with a bulb
    b.bar(V(LA.x, FY + 2.95, LA.z), V(LA.x, LA.y + 0.12, LA.z), 0.006, C.black, 6);
    b.cyl(0.06, 0.24, 0.18, LA.x, LA.y + 0.06, LA.z, C.dark, { s: 32, open: true });
    b.ball(0.045, LA.x, LA.y - 0.02, LA.z, "#fff1c9", { glow: 1 });
    // switch
    b.box(0.08, 0.08, 0.012, 548.65, FY + 1.15, FZ + 0.086, "#f2f6ff");
    b.box(0.035, 0.05, 0.012, 548.65, FY + 1.15, FZ + 0.094, "#dbe4f5");
    b.done(scene);
    const z = FZ + 0.1,
      w = (p, o) => wire(p, 0.23, 0, { r: 0.008, w: 0.011, min: 1.6, k: 3, speed: 2.2, ...o });
    wire(path(V(LBX + 4.1, 1.5, LBZ - 0.1), V(551.2, 1.5, LBZ - 0.1), V(551.2, 3.4, 4.4), V(551.2, FY + 0.2, 4.4)), 0.4, 0, {
      r: 0.02,
      w: 0.03,
      min: 1.45,
      ghost: true,
      amp: 0.7,
      k: 1.6,
    });
    wire(path(V(551.2, FY + 0.2, 4.4), V(551.2, FY + 0.3, z), V(CU.x + 0.12, FY + 0.3, z), V(CU.x + 0.12, CU.y - 0.17, z)), 0.23, 0, { r: 0.012, w: 0.016, min: 1.45, k: 3 });
    w(path(V(CU.x - 0.1, CU.y + 0.17, z), V(CU.x - 0.1, FY + 2.5, z), V(SO.x + 0.05, FY + 2.5, z), V(SO.x + 0.05, SO.y + 0.045, z)));
    w(path(V(CU.x + 0.05, CU.y + 0.17, z), V(CU.x + 0.05, FY + 2.7, z), V(548.65, FY + 2.7, z), V(548.65, FY + 1.2, z)));
    w(path(V(548.6, FY + 1.2, z), V(548.6, FY + 2.88, z), V(LA.x, FY + 2.88, z), V(LA.x, FY + 2.94, LA.z), V(LA.x, LA.y + 0.1, LA.z)));
  }
  const lamp = new PointLight("#ffc97a", 4.5, 9, 1.4);
  lamp.position.copy(LA).add(V(0, -0.1, 0));
  scene.add(lamp);
  const kit = new PointLight("#a9c0ff", 2.2, 7, 1.4);
  kit.position.set(544.4, FY + 1.9, 5.3);
  scene.add(kit);
  await breathe();
  // ---------- models for the simulators page, far from the line ----------
  {
    const b = Build(),
      x = 720; // diesel generating set
    b.box(5, 0.3, 1.7, x, 0.3, 0, C.dark);
    b.box(2.1, 1.05, 1.05, x - 0.7, 1.1, 0, "#c79a2a");
    b.box(1.9, 0.3, 0.7, x - 0.7, 1.78, 0, C.steel);
    for (let i = 0; i < 6; i++) b.cyl(0.1, 0.1, 0.24, x - 1.5 + i * 0.32, 1.98, 0, C.grey);
    b.cyl(0.07, 0.07, 1.9, x - 0.7, 1.72, 0.5, C.cu, { ax: "x" });
    b.cyl(0.1, 0.1, 1.5, x - 0.05, 2.6, 0.5, C.steel);
    b.cyl(0.22, 0.22, 1.1, x - 0.05, 3.3, 0.5, C.steel, { e: 1 });
    b.box(0.25, 1.9, 1.7, x - 2.15, 1.4, 0, C.dark);
    for (let i = 0; i < 16; i++) b.box(0.03, 1.7, 0.03, x - 2.3, 1.4, -0.72 + i * 0.096, C.steel, { e: 0 });
    b.cyl(0.62, 0.62, 0.08, x - 1.95, 1.4, 0, C.grey, { ax: "x", s: 28 });
    b.cyl(0.62, 0.62, 1.5, x + 1.2, 1.15, 0, C.tank, { ax: "x", s: 32, e: 1 });
    b.cyl(0.66, 0.66, 0.12, x + 0.42, 1.15, 0, C.dark, { ax: "x", s: 32, e: 1 });
    b.cyl(0.5, 0.5, 0.2, x + 2.02, 1.15, 0, C.dark, { ax: "x", s: 32, e: 1 });
    b.box(0.9, 0.55, 0.7, x + 1.25, 1.95, 0, C.white);
    b.box(0.5, 0.26, 0.02, x + 1.25, 2, 0.36, "#60b4fa", { glow: 1, e: 0 });
    for (let i = 0; i < 4; i++) b.box(0.05, 0.5, 0.05, x - 2 + i * 1.35, 0.1, 0.7, C.steel, { e: 0 });
    b.box(7, 0.1, 3.4, x, 0.05, 0, C.conc);
    b.done(scene);
    [0, 1, 2].forEach((i) =>
      wire(path(V(x + 1.5 + i * 0.12, 2.2, 0), V(x + 1.5 + i * 0.12, 3.2, 0), V(x + 5, 3.2 + i * 0.12, 0)), 0.4, i, { r: 0.035, w: 0.04, k: 1.4, speed: 2 }),
    );
  }
  {
    const b = Build(),
      x = 800; // runway lights in one series circuit
    {
      const f = Build();
      f.mat = new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
      f.box(120, 0.04, 24, x + 20, 0.02, -14, "#1a2138", { e: 0 });
      f.done(scene);
    }
    for (let i = 0; i < 12; i++) b.box(5, 0.02, 0.5, x - 30 + i * 9, 0.06, -14, "#c9d6f2", { e: 0 });
    for (let i = 0; i < 14; i++)
      for (const z of [0, -28]) {
        const X = x - 24 + i * 8;
        b.cyl(0.3, 0.34, 0.1, X, 0.08, z, C.dark, { s: 20 });
        b.cyl(0.05, 0.05, 0.28, X, 0.26, z, "#e7b03a");
        b.cyl(0.13, 0.1, 0.12, X, 0.44, z, C.dark, { s: 18 });
        b.ball(0.12, X, 0.55, z, "#fff3cf", { glow: 1 });
      }
    for (let i = 0; i < 7; i++) b.ball(0.14, x + 88, 0.5, -27 + i * 4.3, "#58ff9a", { glow: 1 });
    b.done(scene);
    for (const z of [0, -28]) live(energy(samp(V(x - 26, -0.05, z), V(x + 84, -0.05, z), 60), { c: VC[0.23], w: 0.03, min: 1.3, k: 0.5, speed: 2, ghost: true, amp: 0.7 })).rw = 1;
  }
  {
    const b = Build(),
      x = 900; // controller on a DIN rail, with relays and a motor
    b.box(14, 7, 0.1, x, 1.2, -0.25, "#18233f", { e: 0 });
    b.box(14, 0.1, 6, x, -0.3, 2.6, "#141d38", { e: 0 });
    b.box(1.5, 0.95, 0.04, x, 1.3, 0, "#24304f");
    b.box(1.4, 0.035, 0.02, x, 1.42, 0.03, C.grey);
    b.box(0.3, 0.22, 0.13, x - 0.42, 1.42, 0.1, C.white);
    b.box(0.13, 0.07, 0.01, x - 0.42, 1.46, 0.168, "#60b4fa", { glow: 1, e: 0 });
    for (let r = 0; r < 2; r++)
      for (let i = 0; i < 8; i++) {
        b.box(0.022, 0.022, 0.02, x - 0.52 + i * 0.03, 1.515 - r * 0.19, 0.16, C.dark, { e: 0 });
        b.box(0.008, 0.008, 0.01, x - 0.52 + i * 0.03, 1.49 - r * 0.14, 0.168, (i * 3 + r) % 4 < 2 ? "#58ff9a" : "#24406a", { glow: 1, e: 0 });
      }
    for (let i = 0; i < 4; i++) {
      b.box(0.045, 0.2, 0.11, x - 0.2 + i * 0.055, 1.42, 0.09, i % 2 ? C.tank : C.white);
      b.box(0.02, 0.02, 0.01, x - 0.2 + i * 0.055, 1.47, 0.15, i < 2 ? "#58ff9a" : "#24406a", { glow: 1, e: 0 });
    }
    for (let i = 0; i < 2; i++) {
      b.box(0.13, 0.17, 0.12, x + 0.14 + i * 0.18, 1.42, 0.09, C.dark);
      b.box(0.09, 0.05, 0.02, x + 0.14 + i * 0.18, 1.42, 0.155, C.grey, { e: 0 });
    }
    b.box(1.4, 0.06, 0.07, x, 1.63, 0.05, C.grey);
    b.box(1.4, 0.06, 0.07, x, 1.2, 0.05, C.grey);
    for (let i = 0; i < 20; i++) b.box(0.03, 0.07, 0.05, x - 0.55 + i * 0.034, 1.02, 0.05, i % 5 == 4 ? "#58b868" : C.white);
    b.box(0.6, 0.02, 0.01, x - 0.24, 0.97, 0.05, C.grey, { e: 0 });
    b.done(scene);
    [0, 1, 2].forEach((i) => wire(path(V(x + 0.1 + i * 0.035, 2.6, 0.13), V(x + 0.1 + i * 0.035, 1.51, 0.13)), 0.4, i, { r: 0.006, w: 0.006, min: 1.2, k: 9, speed: 2, jt: 0.5 }));
    [0, 1, 2].forEach((i) =>
      wire(path(V(x + 0.1 + i * 0.035, 1.33, 0.1), V(x + 0.1 + i * 0.035, 1.12, 0.1), V(x + 0.38 + i * 0.03, 1.12, 0.1), V(x + 0.38 + i * 0.03, 0.5, 0.12)), 0.4, i, {
        r: 0.006,
        w: 0.007,
        min: 1.3,
        k: 9,
        speed: 2,
      }),
    );
  }
  const pl = new PointLight("#bcd0ff", 1.3, 4, 1.4);
  pl.position.set(900.4, 1.9, 1.4);
  scene.add(pl);
  // ---------- the facility: 22 kV switchgear, dry transformers, main board, standby sets, UPS, servers, chillers, pumps, control room ----------
  const TAG = {},
    tag = (m, ...k) => {
      k.forEach((n) => (TAG[n] ||= []).push(m));
      return m;
    },
    SPIN = [],
    SCR = [];
  // a live screen: a canvas on a plane
  const scr = (w, h, x, y, z, f, o = {}) => {
    const c = document.createElement("canvas");
    c.width = o.px || 512;
    c.height = Math.round((c.width * h) / w);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: t, toneMapped: false, color: o.dim || "#b8b8b8" }));
    m.position.set(x, y, z);
    m.rotation.set(o.rx || 0, o.ry || 0, 0, "YXZ");
    scene.add(m);
    const s = {
      m,
      t,
      draw: (...a) => {
        f(c.getContext("2d"), c.width, c.height, ...a);
        t.needsUpdate = true;
      },
    };
    s.draw();
    SCR.push(s);
    return s;
  };
  const PZ0 = -5.2;
  // indicator lamps that follow the state, one merged mesh for each signal
  const DL = {},
    dl = (k) => {
      if (!DL[k]) {
        const q = Build(),
          box = q.box,
          cyl = q.cyl;
        q.mat = new MeshBasicMaterial({ toneMapped: false });
        DL[k] = {
          box: (w, h, d, x, y, z) => box.call(q, w, h, d, x, y, z, "#fff", { e: 0 }),
          cyl: (a, c, h, x, y, z, col, o) => cyl.call(q, a, c, h, x, y, z, col, { ...o, e: 0 }),
          mat: q.mat,
          done: () => q.done(scene),
        };
      }
      return DL[k];
    };
  {
    const b = Build(),
      z = PZ0,
      fl = Build();
    fl.mat = new MeshStandardMaterial({ vertexColors: true, color: "#8aa2cf", roughness: 1, metalness: 0 });
    // shells: floor slabs, back walls, partitions, roofs. The front (z=0) is open
    const room = (x0, x1, h, y = 0, d = 8) => {
        const w = x1 - x0,
          cx = (x0 + x1) / 2;
        fl.box(w, 0.24, d, cx, y - 0.02, -d / 2, C.floor);
        fl.box(w, h, 0.2, cx, y + h / 2, -d, C.wall);
        fl.box(w, 0.24, d, cx, y + h, -d / 2, C.dark);
      },
      side = (x, h, y = 0, d = 8) => fl.box(0.2, h, d, x, y + h / 2, -d / 2, C.wall);
    room(600, 676, 4.8);
    [600, 616.6, 627, 653, 660.5, 676].forEach((x) => side(x, 4.8));
    fl.box(0.2, 4.8, 4.6, 608.5, 2.4, -5.7, C.wall);
    room(606, 627, 4.4, 4.9);
    [606, 627].forEach((x) => side(x, 4.4, 4.9));
    room(682, 702, 5.2);
    [682, 697.6, 702].forEach((x) => side(x, 5.2));
    // 22 kV switchgear: relay compartment, breaker door with window and mimic, cable compartment
    const G = { glow: 1, e: 0 },
      on = "#60b4fa",
      of = "#55648a";
    for (let i = 0; i < 5; i++) {
      const x = 603.6 + i * 0.84,
        f = z + 0.72,
        k = ["in", "m", "t", "t", "sp"][i],
        c = k == "sp" ? of : on;
      b.box(0.8, 2.25, 1.4, x, 1.25, z, C.white);
      b.box(0.74, 0.44, 0.02, x, 2.13, f, "#aab2c2");
      b.box(0.3, 0.14, 0.02, x - 0.12, 2.17, f + 0.02, "#0b1430");
      b.box(0.26, 0.1, 0.01, x - 0.12, 2.17, f + 0.035, k == "sp" ? "#1e438a" : "#93d0fd", G);
      for (let j = 0; j < 3; j++) dl(k == "sp" ? "sp" : "mv").cyl(0.014, 0.014, 0.02, x + 0.14 + j * 0.06, 2.17, f + 0.02, "#fff", { ax: "z" });
      b.box(0.74, 0.98, 0.02, x, 1.38, f, "#d7dbe4");
      b.box(0.36, 0.62, 0.015, x, 1.44, f + 0.012, "#0e1a3d");
      b.box(0.74, 0.68, 0.02, x, 0.5, f, "#aab2c2");
      b.box(0.26, 0.1, 0.02, x, 0.64, f + 0.012, "#0b1430");
      b.box(0.03, 0.2, 0.04, x + 0.31, 1.38, f + 0.02, C.dark);
      b.cyl(0.028, 0.028, 0.03, x - 0.28, 1.02, f + 0.01, C.dark, { ax: "z" });
      const m = (w, h, X1, Y1, o = {}, q = c) => b.box(w, h, 0.008, x + X1, Y1, f + 0.026, q, { ...G, ...o });
      m(0.34, 0.014, 0, 1.7);
      m(0.014, 0.07, 0, 1.665);
      if (k == "sp") {
        m(0.014, 0.15, 0.035, 1.56, { rz: -0.5 });
        m(0.014, 0.3, 0, 1.31);
      } else {
        m(0.016, 0.16, 0, 1.56);
        if (k == "m") {
          for (const d of [0, 0.09]) {
            b.ring(0.05, 0.007, x, 1.42 - d, f + 0.026, c, G);
          }
        } else {
          m(0.07, 0.07, 0, 1.45);
          m(0.014, 0.16, 0, 1.34);
        }
      }
      // earthing switch, open
      if (k != "m") {
        m(0.1, 0.01, 0.06, 1.24, {}, of);
        m(0.01, 0.06, 0.11, 1.2, { rz: 0.5 }, of);
        m(0.07, 0.01, 0.11, 1.15, {}, of);
      }
    }
    // two dry-type transformers, cast-resin windings
    for (const x of [610.4, 614.4]) {
      const y = 0.35;
      b.box(2.1, 0.14, 1.1, x, 0.2, z, C.dark);
      for (const s of [-1, 1]) b.box(1.9, 0.2, 0.34, x, y + (s < 0 ? 0.1 : 1.72), z, "#5b6b8c");
      for (const i of [-1, 0, 1]) {
        const X = x + i * 0.66;
        b.box(0.26, 1.5, 0.3, X, y + 0.9, z, "#5b6b8c", { e: 0 });
        b.cyl(0.2, 0.2, 1.42, X, y + 0.91, z, "#d98a3d", { s: 28 });
        b.cyl(0.3, 0.3, 1.12, X, y + 0.91, z, "#a14a35", { s: 36 });
        for (const q of [-1, 1]) b.cyl(0.303, 0.303, 0.02, X, y + 0.91 + q * 0.5, z, "#7c3527", { s: 36 });
        b.box(0.1, 0.5, 0.03, X, y + 0.91, z + 0.3, "#8f4130");
        for (let j = 0; j < 4; j++) b.ball(0.018, X, y + 0.74 + j * 0.11, z + 0.325, C.cu);
        b.box(0.07, 0.34, 0.03, X + 0.06, y + 1.72, z - 0.24, C.cu, { e: 0 });
        b.cyl(0.05, 0.05, 0.3, X - 0.14, 0.34, z + 0.36, C.grey, { ax: "x" });
      }
      for (const i of [-1, 0]) b.bar(V(x + i * 0.66, y + 1.42, z + 0.33), V(x + (i + 1) * 0.66, y + 0.4, z + 0.33), 0.014, C.cu);
      b.bar(V(x + 0.66, y + 1.42, z + 0.36), V(x - 0.66, y + 1.5, z + 0.36), 0.014, C.cu);
      // mesh barrier
      for (const q of [0.55, 1.05]) b.box(2.9, 0.03, 0.03, x, q, -2.9, "#facc15", { e: 0 });
      for (let q = 0; q < 4; q++) b.box(0.04, 1.1, 0.04, x - 1.45 + q * 0.966, 0.55, -2.9, C.steel, { e: 0 });
    }
    // main low-voltage board: eight sections
    const X0 = 618.1,
      K = ["QG", "Q1", "f", "f", "QC", "f", "f", "Q2"];
    K.forEach((k, i) => {
      const x = X0 + i * 0.94,
        f = z + 0.5;
      b.box(0.92, 2.2, 1, x, 1.22, z, C.white);
      b.box(0.86, 0.3, 0.02, x, 2.14, f, "#1d2f63");
      b.box(0.86, 1.72, 0.02, x, 1.08, f, "#d7dbe4");
      if (k != "f") {
        b.box(0.5, 0.52, 0.1, x, 1.12, f + 0.03, "#26365f");
        b.box(0.34, 0.2, 0.03, x, 1.2, f + 0.09, "#93a6cb");
        dl(k).box(0.1, 0.055, 0.02, x - 0.1, 0.98, f + 0.09);
        b.cyl(0.03, 0.03, 0.03, x + 0.1, 0.98, f + 0.08, "#3b93f6", { ax: "z" });
        b.box(0.26, 0.16, 0.02, x, 1.68, f + 0.02, "#0b1430");
        b.box(0.22, 0.11, 0.01, x, 1.68, f + 0.035, "#93d0fd", G);
      } else
        for (let r = 0; r < 3; r++)
          for (let c = 0; c < 2; c++) {
            const X1 = x - 0.2 + c * 0.4,
              Y1 = 1.66 - r * 0.48;
            b.box(0.26, 0.34, 0.08, X1, Y1, f + 0.03, "#26365f");
            b.box(0.06, 0.12, 0.06, X1, Y1 + 0.03, f + 0.08, "#dbe5f5", { e: 0 });
            dl({ 2: "ups", 3: "chill", 5: "light", 6: "pump" }[i]).box(0.07, 0.03, 0.01, X1, Y1 - 0.11, f + 0.075);
          }
    });
    // three standby sets on one skid each: radiator, engine, alternator, silencer
    [631.6, 638.8, 646].forEach((x) => {
      const y = 0.12,
        q = -3.9;
      b.box(4.9, 0.28, 1.5, x, y + 0.24, q, C.dark);
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) b.cyl(0.09, 0.11, 0.12, x - 2 + i * 1.33, y + 0.06, q + s * 0.55, C.grey);
      b.box(2.1, 1, 0.95, x - 0.5, y + 1, q, "#eab308");
      b.box(1.95, 0.26, 0.66, x - 0.5, y + 1.62, q, "#64748b");
      for (let i = 0; i < 6; i++) b.cyl(0.085, 0.085, 0.2, x - 1.3 + i * 0.32, y + 1.82, q, C.grey);
      b.cyl(0.07, 0.07, 1.9, x - 0.5, y + 1.52, q + 0.5, "#b45f2f", { ax: "x" });
      b.cyl(0.14, 0.14, 0.34, x - 1.1, y + 0.8, q + 0.55, "#1e438a", { ax: "x" });
      b.box(0.3, 1.85, 1.5, x - 2.05, y + 1.3, q, C.dark);
      for (let i = 0; i < 14; i++) b.box(0.03, 1.6, 0.03, x - 2.22, y + 1.3, q - 0.65 + i * 0.1, C.steel, { e: 0 });
      b.cyl(0.6, 0.6, 0.06, x - 1.85, y + 1.3, q, C.grey, { ax: "x", s: 30 });
      b.cyl(0.55, 0.55, 1.35, x + 1.35, y + 1.0, q, "#3b82c4", { ax: "x", s: 34, e: 1 });
      b.cyl(0.6, 0.6, 0.12, x + 0.64, y + 1, q, C.dark, { ax: "x", s: 34 });
      b.cyl(0.44, 0.44, 0.16, x + 2.08, y + 1, q, C.dark, { ax: "x", s: 30 });
      b.box(0.7, 0.5, 0.6, x + 1.4, y + 1.75, q, C.white);
      b.box(0.38, 0.2, 0.02, x + 1.4, y + 1.8, q + 0.31, "#fde047", G);
      b.cyl(0.09, 0.09, 1.3, x - 0.5, y + 2.3, q + 0.45, C.grey);
      b.cyl(0.26, 0.26, 1.7, x + 0.3, y + 3.1, q + 0.45, C.grey, { ax: "x", s: 26, e: 1 });
      b.cyl(0.1, 0.1, 2.4, x + 1.3, y + 4.1, q + 0.45, C.grey);
      b.cyl(0.11, 0.11, 1.8, x + 1.3, 5.9, q + 0.45, C.grey);
    });
    // synchronising panel: a section for every set, and the synchroscope above the middle one
    for (let i = 0; i < 3; i++) {
      const x = 650.3 + i * 0.84 - 0.0,
        f = z + 0.42;
      b.box(0.82, 2.2, 0.8, x, 1.22, z, C.white);
      b.box(0.76, 0.56, 0.02, x, 0.5, f, "#aab2c2");
      b.box(0.34, 0.24, 0.03, x, 1.3, f + 0.01, "#0b1430");
      b.box(0.3, 0.2, 0.01, x, 1.3, f + 0.035, "#1f6ce0", G);
      for (let j = 0; j < 2; j++) dl((j ? "c" : "r") + i).cyl(0.024, 0.024, 0.03, x - 0.06 + j * 0.12, 1.06, f + 0.01, "#fff", { ax: "z" });
      b.box(0.16, 0.09, 0.04, x, 0.9, f + 0.01, "#26365f");
    }
    // UPS: two cabinets, then battery cabinets behind glass
    const gl = Build();
    gl.mat = GLASS;
    for (let i = 0; i < 2; i++) {
      const x = 654.3 + i * 1.52,
        f = z + 0.46;
      b.box(1.48, 2, 0.9, x, 1.12, z, "#2b3b63");
      for (let r = 0; r < 9; r++) b.box(1.1, 0.022, 0.012, x - 0.06, 0.35 + r * 0.075, f, "#0b1430", { e: 0 });
      b.box(0.34, 0.24, 0.02, x + 0.35, 1.66, f, "#0b1430");
      dl("uo").box(0.3, 0.2, 0.01, x + 0.35, 1.66, f + 0.014);
      b.box(1.3, 0.01, 0.012, x, 1.34, f, "#60b4fa", G);
    }
    for (let i = 0; i < 3; i++) {
      const x = 657.75 + i * 0.84;
      b.box(0.8, 2, 0.05, x, 1.12, z - 0.4, "#2b3b63");
      for (const s of [-1, 1]) b.box(0.03, 2, 0.85, x + s * 0.39, 1.12, z, "#2b3b63");
      b.box(0.8, 0.04, 0.85, x, 2.12, z, "#2b3b63");
      for (let r = 0; r < 5; r++) {
        b.box(0.76, 0.03, 0.8, x, 0.2 + r * 0.38, z, C.steel, { e: 0 });
        for (let q = 0; q < 4; q++) {
          b.box(0.165, 0.22, 0.6, x - 0.27 + q * 0.18, 0.335 + r * 0.38, z + 0.04, "#1b2747", { e: 0 });
          b.box(0.05, 0.02, 0.05, x - 0.3 + q * 0.18, 0.455 + r * 0.38, z + 0.28, "#d8483f", { e: 0 });
          b.box(0.05, 0.02, 0.05, x - 0.24 + q * 0.18, 0.455 + r * 0.38, z + 0.28, "#3b93f6", { e: 0 });
        }
      }
      gl.box(0.78, 1.96, 0.02, x, 1.12, z + 0.44, "#9cc4ff");
    }
    // server hall: four rows, fronts face each other over the cold aisles
    [
      [662.2, 1],
      [664.7, -1],
      [667.1, 1],
      [669.6, -1],
      [672, 1],
      [674.5, -1],
    ].forEach(([x, s], ri) => {
      for (let i = 0; i < 10; i++) {
        const q = -7.2 + i * 0.62;
        b.box(1.15, 2.1, 0.6, x, 1.18, q, "#16213f");
        for (let r = 0; r < 9; r++) {
          const p = (i * 7 + r * 5 + ri * 3) % 11;
          b.box(0.012, 0.012, 0.3, x + s * 0.584, 0.4 + r * 0.21, q - 0.04, p > 7 ? "#60b4fa" : p > 1 ? "#3b93f6" : "#34d399", G);
          if (i == 9 && r % 2) b.box(0.8, 0.012, 0.012, x, 0.42 + r * 0.21, q + 0.306, "#1e438a", G);
        }
      }
    });
    for (const x of [663.45, 668.35, 673.25]) {
      b.box(1.2, 0.02, 6.4, x, 0.12, -4.4, "#1d4f9a", { e: 0 });
      for (let i = 0; i < 9; i++) b.box(1, 0.01, 0.06, x, 0.14, -7.2 + i * 0.7, "#60b4fa", G);
      for (const s of [-1, 1]) b.box(0.03, 0.03, 6.2, x + s * 0.64, 2.3, -4.4, "#60b4fa", { e: 0 });
    }
    // two air-cooled chillers on the roof: V coils, fans on top, evaporator and compressors below
    [662, 671].forEach((cx) => {
      const y = 5.05,
        q = -4;
      b.box(7.8, 0.16, 2.1, cx, y + 0.15, q, C.dark);
      for (let i = 0; i < 4; i++) {
        const x = cx - 2.88 + i * 1.92;
        for (const s of [-1, 1]) {
          b.box(1.72, 1.25, 0.12, x, y + 1.72, q + s * 0.62, "#8fa6cc", { rx: s * 0.42 });
          for (let r = 0; r < 5; r++) b.box(1.66, 0.014, 0.014, x, y + 1.28 + r * 0.22, q + s * (0.52 + r * 0.1) + s * 0.07, "#5b6b8c", { e: 0 });
        }
        b.box(1.9, 0.16, 2.2, x, y + 2.36, q, C.white);
        for (const s of [-1, 1]) {
          b.cyl(0.46, 0.5, 0.16, x, y + 2.5, q + s * 0.52, C.dark, { s: 28, open: true });
          b.ring(0.48, 0.03, x, y + 2.58, q + s * 0.52, C.grey, { rx: PI / 2 });
          const f = Build();
          for (let j = 0; j < 4; j++) f.box(0.4, 0.02, 0.15, Math.cos((j * PI) / 2) * 0.22, 0, Math.sin((j * PI) / 2) * 0.22, "#93d0fd", { ry: (-j * PI) / 2, rx: 0.0, e: 0 });
          const g = f.done(scene);
          g.position.set(x, y + 2.5, q + s * 0.52);
          SPIN.push([g, "y", 7, "chill"]);
        }
      }
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.box(0.08, 2.1, 0.08, cx - 3.84 + i * 1.92, y + 1.25, q + s * 1.02, C.steel, { e: 0 });
      b.cyl(0.34, 0.34, 4.4, cx - 0.9, y + 0.62, q, "#2f6fb5", { ax: "x", s: 28, e: 1 });
      for (const i of [0, 1]) {
        b.cyl(0.24, 0.24, 1, cx + 2 + i * 1.1, y + 0.56, q, "#1e438a", { ax: "x", s: 24, e: 1 });
      }
      b.box(0.5, 1.5, 0.3, cx + 3.55, y + 1, q + 1.0, C.white);
      b.box(0.24, 0.16, 0.02, cx + 3.55, y + 1.3, q + 1.16, "#93d0fd", G);
      for (const s of [0, 1]) {
        b.cyl(0.13, 0.13, 0.9, cx - 2.6 + s * 0.5, y + 0.5, q + 1.2, s ? "#3b93f6" : "#93d0fd", { ax: "z", s: 18 });
        b.cyl(0.13, 0.13, 1.4, cx - 2.6 + s * 0.5, y + 0.02, q + 1.65, s ? "#3b93f6" : "#93d0fd", { s: 18 });
      }
    });
    // pumping station: four sets in parallel. Suction from below, check valve and isolating valve on the discharge
    const PP = "#3b7fb8";
    for (let i = 0; i < 4; i++) {
      const x = 684.6 + i * 3.35,
        q = -3.2,
        y = 0.95;
      b.box(2.3, 0.2, 0.8, x + 0.2, 0.22, q, C.conc);
      b.cyl(0.33, 0.33, 0.95, x + 0.85, y, q, "#1f6ce0", { ax: "x", s: 28, e: 1 });
      for (let r = 0; r < 12; r++) b.box(0.85, 0.05, 0.014, x + 0.85, y + Math.sin((r * PI) / 6) * 0.35, q + Math.cos((r * PI) / 6) * 0.35, "#1e438a", { e: 0, rx: (-r * PI) / 6 });
      b.cyl(0.2, 0.2, 0.12, x + 1.4, y, q, C.dark, { ax: "x", s: 20 });
      b.box(0.22, 0.16, 0.2, x + 0.85, y + 0.4, q, C.white);
      b.box(0.8, 0.35, 0.5, x + 0.85, 0.5, q, C.dark);
      b.box(0.42, 0.34, 0.34, x + 0.16, y, q, "#eab308");
      b.box(0.26, 0.5, 0.4, x + 0.0, 0.55, q, C.dark, { e: 0 });
      b.cyl(0.36, 0.36, 0.26, x - 0.24, y, q, PP, { ax: "x", s: 32, e: 1 });
      b.ring(0.3, 0.06, x - 0.24, y, q, PP, { ry: PI / 2 });
      b.cyl(0.13, 0.13, 0.4, x - 0.56, y, q, PP, { ax: "x", s: 20 });
      b.cyl(0.19, 0.19, 0.05, x - 0.44, y, q, C.grey, { ax: "x", s: 20 });
      b.ball(0.14, x - 0.78, y, q, PP);
      b.cyl(0.13, 0.13, 0.85, x - 0.78, y - 0.43, q, PP, { s: 20 });
      const d = q + 0.28;
      b.cyl(0.1, 0.1, 2.2, x - 0.24, y + 1.35, d, PP, { s: 20 });
      for (const [h, r] of [
        [0.5, 0.16],
        [0.92, 0.16],
        [1.1, 0.16],
        [1.55, 0.16],
      ])
        b.cyl(r, r, 0.05, x - 0.24, y + h, d, C.grey, { s: 20 });
      b.box(0.3, 0.34, 0.3, x - 0.24, y + 0.7, d, "#1e438a");
      b.cyl(0.05, 0.05, 0.3, x - 0.06, y + 0.72, d + 0.0, C.grey, { ax: "x" });
      b.cyl(0.13, 0.13, 0.3, x - 0.24, y + 1.32, d, "#1e438a", { s: 20 });
      b.cyl(0.025, 0.025, 0.34, x - 0.24, y + 1.32, d + 0.25, C.grey, { ax: "z" });
      b.ring(0.17, 0.02, x - 0.24, y + 1.32, d + 0.42, "#d8483f");
      b.cyl(0.06, 0.06, 0.03, x - 0.24, y + 1.85, d + 0.12, C.white, { ax: "z" });
      const f = Build();
      f.box(0.05, 0.3, 0.05, 0, 0, 0, "#93a6cb", { e: 0 });
      f.box(0.05, 0.05, 0.3, 0, 0, 0, "#93a6cb", { e: 0 });
      const g = f.done(scene);
      g.position.set(x + 1.48, y, q);
      SPIN.push([g, "x", 9, "pump"]);
    }
    b.cyl(0.24, 0.24, 13.6, 689.8, 3.42, -2.92, PP, { ax: "x", s: 28 });
    b.cyl(0.24, 0.24, 2, 696.5, 3.42, -3.9, PP, { ax: "z", s: 28 });
    for (let i = 0; i < 4; i++) b.cyl(0.29, 0.29, 0.06, 686 + i * 3.35, 3.42, -2.92, C.grey, { ax: "x", s: 28 });
    for (let i = 0; i < 5; i++) b.box(0.08, 3.1, 0.08, 683.3 + i * 3.25, 1.7, -3.3, C.steel, { e: 0 });
    for (let i = 0; i < 4; i++) {
      const x = 698.3 + i * 0.94;
      b.box(0.86, 2, 0.7, x, 1.12, z, C.white);
      b.box(0.3, 0.34, 0.03, x, 1.5, z + 0.36, "#0b1430");
      b.box(0.24, 0.14, 0.01, x, 1.58, z + 0.38, "#93d0fd", G);
      for (let r = 0; r < 6; r++) b.box(0.5, 0.02, 0.01, x, 0.35 + r * 0.07, z + 0.355, "#26365f", { e: 0 });
    }
    // control room
    const cy = 4.9;
    for (let i = 0; i < 3; i++) {
      const x = 611 + i * 5.4;
      b.box(3, 0.06, 0.95, x, cy + 0.8, -3.1, "#2b3b63");
      for (const s of [-1, 1]) b.box(0.06, 0.75, 0.8, x + s * 1.4, cy + 0.42, -3.1, C.dark);
      b.box(2.8, 0.5, 0.04, x, cy + 0.5, -3.5, "#1b2747", { e: 0 });
      b.box(0.6, 0.1, 0.55, x, cy + 0.56, -1.9, "#26365f");
      b.box(0.55, 0.7, 0.1, x, cy + 1, -1.62, "#26365f");
      b.cyl(0.04, 0.04, 0.4, x, cy + 0.34, -1.9, C.grey);
      b.cyl(0.3, 0.3, 0.05, x, cy + 0.15, -1.9, C.dark, { s: 5 });
      b.box(0.5, 0.02, 0.18, x, cy + 0.84, -2.85, "#0b1430");
    }
    b.box(13.4, 3.3, 0.14, 616.5, cy + 2.2, -7.7, "#0b1430");
    for (const x of [607.6, 625.4]) b.box(0.5, 2.1, 0.6, x, cy + 1.15, -7.2, "#1b2747");
    for (let i = 0; i < 5; i++) b.box(2.6, 0.03, 0.3, 609 + i * 3.8, cy + 4.2, -3.6, "#bfe2fe", G);
    b.done(scene);
    gl.done(scene);
    fl.done(scene);
    Object.values(DL).forEach((q) => q.done());
    K.forEach(
      (k, i) =>
        k != "f" &&
        scr(
          0.3,
          0.13,
          X0 + i * 0.94,
          1.86,
          z + 0.515,
          (c, w, h) => {
            c.fillStyle = "#fff";
            c.fillRect(0, 0, w, h);
            c.fillStyle = "#0d1a4a";
            c.font = "800 92px Heebo,Arial";
            c.textAlign = "center";
            c.textBaseline = "middle";
            c.fillText(k, w / 2, h * 0.54);
          },
          { px: 256, dim: "#ffffff" },
        ),
    );
  }
  const ST0 = Mimic.normal(),
    wall = scr(13, 3.1, 616.5, 7.1, -7.61, (c, w, h, S = ST0) => Mimic.draw(c, w, h, S, 0), { px: 1800, dim: "#d0d0d0" });
  // operator monitors: trend, alarms, equipment
  for (let i = 0; i < 3; i++)
    for (let j = -1; j < 2; j++)
      scr(
        0.86,
        0.5,
        611 + i * 5.4 + j * 0.94,
        6.05,
        -3.3 + Math.abs(j) * 0.12,
        (c, w, h) => {
          c.fillStyle = "#0b1430";
          c.fillRect(0, 0, w, h);
          c.strokeStyle = "#1e438a";
          c.lineWidth = 2;
          c.strokeRect(8, 8, w - 16, h - 16);
          if (j) {
            c.strokeStyle = j < 0 ? "#60b4fa" : "#facc15";
            c.lineWidth = 5;
            c.beginPath();
            for (let q = 0; q <= 40; q++) c.lineTo(24 + (q * (w - 48)) / 40, h * 0.55 - Math.sin(q * 0.3 + i) * h * 0.12 - Math.sin(q * 0.9 + j) * h * 0.05);
            c.stroke();
            c.fillStyle = "#1f6ce0";
            for (let q = 0; q < 9; q++) c.fillRect(30 + q * 52, h - 26 - ((q * 13 + i * 7) % 34), 30, (q * 13 + i * 7) % 34);
          } else
            for (let q = 0; q < 6; q++) {
              c.fillStyle = q == 1 ? "#facc15" : "#34d399";
              c.beginPath();
              c.arc(36, 44 + q * 40, 8, 0, 7);
              c.fill();
              c.fillStyle = "#93a6cb";
              c.fillRect(64, 38 + q * 40, 180 + ((q * 97 + i * 31) % 200), 11);
            }
        },
        { ry: -j * 0.22, px: 512 },
      );
  // synchroscope: angle 0 = twelve o'clock
  const syn = scr(
    0.54,
    0.54,
    651.14,
    1.76,
    PZ0 + 0.435,
    (c, w, h, a = 0, on = false) => {
      const r = w / 2;
      // out of use it rests away from 12 o'clock, where it would seem in step
      if (!on) a = (PI * 7) / 6;
      c.fillStyle = "#26365f";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#0b1430";
      c.beginPath();
      c.arc(r, r, r * 0.94, 0, 7);
      c.fill();
      c.strokeStyle = "#dbeefe";
      c.lineWidth = 7;
      c.beginPath();
      c.arc(r, r, r * 0.86, 0, 7);
      c.stroke();
      c.strokeStyle = on ? "#34d399" : "#1f4f52";
      c.lineWidth = 18;
      c.beginPath();
      c.arc(r, r, r * 0.76, -PI / 2 - 0.17, -PI / 2 + 0.17);
      c.stroke();
      for (let i = 0; i < 12; i++) {
        const q = (i * PI) / 6;
        c.strokeStyle = "#93a6cb";
        c.lineWidth = i % 3 ? 4 : 8;
        c.beginPath();
        c.moveTo(r + Math.sin(q) * r * 0.68, r - Math.cos(q) * r * 0.68);
        c.lineTo(r + Math.sin(q) * r * 0.84, r - Math.cos(q) * r * 0.84);
        c.stroke();
      }
      c.fillStyle = "#dbeefe";
      c.font = "700 40px Heebo,Arial";
      c.textAlign = "center";
      c.fillText("מהר", r + r * 0.42, r + r * 0.34);
      c.fillText("לאט", r - r * 0.42, r + r * 0.34);
      if (!on) c.fillText("לא פעיל", r, r - r * 0.3);
      c.save();
      c.translate(r, r);
      c.rotate(a);
      c.fillStyle = on ? "#facc15" : "#64748b";
      c.beginPath();
      c.moveTo(-9, r * 0.2);
      c.lineTo(9, r * 0.2);
      c.lineTo(3, -r * 0.72);
      c.lineTo(-3, -r * 0.72);
      c.fill();
      c.restore();
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(r, r, 15, 0, 7);
      c.fill();
    },
    { px: 512, dim: "#cfcfcf" },
  );
  {
    const z = PZ0,
      w = (p, i, t, o = {}) => {
        const m = wire(path(...p), 0.4, i, { r: 0.03, w: 0.02, min: 1.4, k: 1.4, speed: 2, jt: 0.5, amp: 0.8, ...o });
        t.split(" ").forEach((k) => tag(m, k));
        return m;
      },
      X0 = 618.1,
      sx = (i) => X0 + i * 0.94;
    [0, 1, 2].forEach((i) => {
      const d = i - 1;
      // 22 kV: underground from the last pole, through the switchgear, to the two transformers
      w([V(528.4 + i * 0.2, -0.9, 5.9), V(560, -0.9, 7 + d * 0.3), V(603.3 + i * 0.12, -0.9, 1), V(603.5 + d * 0.1, -0.3, z + 0.9)], i, "hv", { ghost: true, w: 0.03, amp: 0.6 });
      w([V(603.5 + d * 0.09, -0.25, z - 0.3), V(603.5 + d * 0.09, 0.35, z - 0.3)], i, "hv", { r: 0.02 });
      [
        [605.28, 610.4],
        [606.12, 614.4],
      ].forEach(([a, x], q) =>
        w(
          [
            V(a + d * 0.09, 2.38, z - 0.35 + q * 0.3),
            V(a + d * 0.09, 3.5 + q * 0.35 + i * 0.1, z - 0.35 + q * 0.3),
            V(x + d * 0.66, 3.5 + q * 0.35 + i * 0.1, z + 0.34),
            V(x + d * 0.66, 1.78, z + 0.34),
          ],
          i,
          "hv",
          { r: 0.018, w: 0.014 },
        ),
      );
      // transformer low-voltage bars to the incomers
      [
        [610.4, 1],
        [614.4, 7],
      ].forEach(([x, s], q) =>
        w(
          [
            V(x + d * 0.66 + 0.06, 2.2, z - 0.24),
            V(x + d * 0.66 + 0.06, 2.75 + i * 0.11 + q * 0.02, z - 0.24),
            V(sx(s) + d * 0.18, 2.75 + i * 0.11 + q * 0.02 - (q ? -0.4 : 0), z - 0.2),
            V(sx(s) + d * 0.18, 2.34, z - 0.2),
          ],
          i,
          "tr",
          { r: 0.03 },
        ),
      );
      // busbars in the top chamber, one run for each section of the board
      w([V(sx(0) - 0.35, 2.22 - i * 0.07, z + 0.53), V(sx(3) + 0.4, 2.22 - i * 0.07, z + 0.53)], i, "ba", { r: 0.014, w: 0.014 });
      w([V(sx(5) - 0.4, 2.22 - i * 0.07, z + 0.53), V(sx(7) + 0.35, 2.22 - i * 0.07, z + 0.53)], i, "bb", { r: 0.014, w: 0.014 });
      w([V(sx(3) + 0.42, 2.22 - i * 0.07, z + 0.53), V(sx(5) - 0.42, 2.22 - i * 0.07, z + 0.53)], i, "bc", { r: 0.014, w: 0.014 });
      // standby sets to their busbar, and on to QG
      [631.6, 638.8, 646].forEach((x, g) =>
        w(
          [
            V(x + 1.4 + d * 0.14, 2.14, -3.9),
            V(x + 1.4 + d * 0.14, 3 + g * 0.18 + i * 0.05, -3.9),
            V(x + 1.4 + d * 0.14, 3 + g * 0.18 + i * 0.05, z - 1),
            V(650.3 + g * 0.84 + d * 0.12, 3 + g * 0.18 + i * 0.05, z - 1),
            V(650.3 + g * 0.84 + d * 0.12, 2.36, z),
          ],
          i,
          "g" + (g + 1),
          { r: 0.028 },
        ),
      );
      w([V(649.95, 2.22 - i * 0.07, z + 0.45), V(652.3, 2.22 - i * 0.07, z + 0.45)], i, "gb", { r: 0.014, w: 0.014 });
      w([V(649.9, 2.5 + i * 0.09, z - 0.3), V(649.2, 3.9 + i * 0.1, z - 1.6), V(sx(0) + d * 0.16, 3.9 + i * 0.1, z - 1.6), V(sx(0) + d * 0.16, 2.34, z - 0.2)], i, "gb", {
        r: 0.028,
      });
      // pump drives to the motors
    });
    const o = { r: 0.03, w: 0.022, amp: 0.8 };
    w([V(sx(2), 2.34, z - 0.3), V(sx(2), 4.35, z - 0.3), V(654.3, 4.35, z - 0.5), V(654.3, 2.14, z - 0.2)], 0, "ui", o);
    w([V(657.75, 2.2, z - 0.1), V(657.75, 2.6, z - 0.1), V(655.9, 2.6, z - 0.1), V(655.9, 2.14, z - 0.1)], 1, "dc", o);
    w([V(657.75, 2.6, z - 0.1), V(659.43, 2.6, z - 0.1), V(659.43, 2.16, z - 0.1)], 1, "dc", o);
    w([V(655.5, 2.14, z + 0.2), V(655.5, 3.4, z + 0.2), V(662.2, 3.4, -4)], 2, "uo", o);
    w([V(662.2, 3.4, -4), V(674.5, 3.4, -4)], 2, "uo", o);
    [662.2, 664.7, 667.1, 669.6, 672, 674.5].forEach((x, i) => w([V(x, 3.4, -4), V(x, 2.5, -4), V(x, 2.5, -1.4)], i, "uo", { r: 0.02, w: 0.018 }));
    w([V(sx(3), 2.34, z - 0.1), V(sx(3), 4.5, z - 0.1), V(660.9, 4.5, -7.2), V(660.9, 5.4, -6.2), V(665.55, 5.4, -3.1), V(665.55, 5.8, -3.1)], 1, "chill", o);
    w([V(665.55, 5.4, -3.1), V(674.55, 5.4, -3.1), V(674.55, 5.8, -3.1)], 1, "chill", o);
    w([V(sx(6), 2.34, z - 0.3), V(sx(6), 4.6, z - 0.4), V(675.8, 4.6, -7.4)], 2, "pump", o);
    w([V(676, 1, -0.6), V(677, 0.06, -0.2), V(681.6, 0.06, -0.2), V(682.2, 0.3, -0.4)], 2, "pump", o);
    [0, 1, 2, 3].forEach((i) =>
      w([V(698.3 + i * 0.94, 2.14, z), V(698.3 + i * 0.94, 2.9 + i * 0.12, z), V(685.45 + i * 3.35, 2.9 + i * 0.12, z), V(685.45 + i * 3.35, 1.5, -3.2)], i, "pump", {
        r: 0.024,
        w: 0.02,
      }),
    );
  }
  // lights that follow the camera stop, so that the rooms do not cost a light each
  const POOL = [0, 1, 2].map(() => {
    const l = new PointLight("#f2f5ff", 0, 15, 1.35);
    scene.add(l);
    return l;
  });
  let stF = {},
    now0 = 0;
  const SYS = {
      t: {},
      set(S) {
        const P = Mimic.SRC,
          bA = S.q1 && S.mains ? "grid" : S.qg ? "gen" : "off",
          bB = S.q2 && S.mains ? "grid" : S.qc ? bA : "off",
          gb = S.g.some((x) => x == 3) ? "gen" : "off",
          ui = S.f.ups ? bA : "off",
          uo = S.ups == "bat" ? "bat" : ui;
        this.t = {
          hv: S.mains ? "grid" : "off",
          tr: S.mains ? "grid" : "off",
          ba: bA,
          bb: bB,
          bc: S.qc ? bA : "off",
          g1: S.g[0] > 1 ? "gen" : "off",
          g2: S.g[1] > 1 ? "gen" : "off",
          g3: S.g[2] > 1 ? "gen" : "off",
          gb,
          ui,
          dc: S.ups == "bat" ? "bat" : "off",
          uo,
          chill: S.f.chill ? bA : "off",
          pump: S.f.pump ? bB : "off",
        };
        this.S = S;
        const g = S.g,
          on = {
            Q1: S.q1 && (S.mains ? "grid" : "off"),
            Q2: S.q2 && (S.mains ? "grid" : "off"),
            QG: S.qg && gb,
            QC: S.qc && bA,
            ups: ui,
            chill: this.t.chill,
            pump: this.t.pump,
            light: S.f.light && bB,
            uo,
            mv: S.mains && "grid",
            r0: g[0] >= 1 && "gen",
            r1: g[1] >= 1 && "gen",
            r2: g[2] >= 1 && "gen",
            c0: g[0] == 3 && "gen",
            c1: g[1] == 3 && "gen",
            c2: g[2] == 3 && "gen",
          };
        for (const k in DL) DL[k].mat.color.set(P[on[k] || "off"]);
        wall.draw(S);
      },
      step(dt) {
        const e = opt.still || !this.ok ? 1 : Math.min(1, dt * 5);
        this.ok = 1;
        for (const k in this.t) {
          const s = this.t[k];
          (TAG[k] || []).forEach((m) => {
            m.u.on.value += ((s == "off" ? 0 : 1) - m.u.on.value) * e;
            if (s != "off") m.u.col.value.lerp(tmpC.set(SCOL[s]), e);
          });
        }
        SPIN.forEach((p) => {
          const on = this.t[p[3]] != "off";
          p[4] = (p[4] ?? (on ? 1 : 0)) + ((on ? 1 : 0) - (p[4] ?? 0)) * Math.min(1, dt * 1.2);
          if (!opt.still) p[0].rotation[p[1]] += dt * p[2] * p[4];
        });
      },
    },
    tmpC = new Color(),
    SCOL = { grid: VC[0.4], gen: "#ffc21a", bat: "#2fe0a0" };
  SYS.set(ST0);
  wireG.done(scene);
  await breathe();
  // ---------- camera stops: position, target, and equipment labels ----------
  const STOPS = {
    station: {
      p: [606, 2.6, 10],
      t: [606.9, 1.95, -4.6],
      rim: 22,
      li: [
        [605, 3.9, -2.4, 16],
        [610.4, 3.9, -2, 16],
        [614.6, 3.9, -2, 14],
      ],
      l: [
        ["מסדר מתח גבוה 22 קילו־וולט", 605, 2.45, -4.4],
        ["שנאי יבש", 610.4, 2.35, -4.8],
      ],
    },
    mv: { p: [606.8, 1.75, -0.6], t: [605.4, 1.35, -4.6], rim: 22, li: [[605.4, 3.7, -2, 14]], l: [] },
    dry: {
      p: [609, 1.9, -0.4],
      t: [610.8, 1.3, -5],
      rim: 22,
      li: [
        [610.4, 3.7, -2, 14],
        [614, 3.7, -2, 10],
      ],
      l: [],
    },
    lv: {
      p: [620.6, 2, 2.7],
      t: [621.4, 1.5, -4.7],
      rim: 0.4,
      li: [
        [619.5, 3.9, -2, 15],
        [624, 3.9, -2, 15],
      ],
      l: [],
    },
    backup: {
      p: [640.5, 5, 17.5],
      t: [646.5, 2.1, -4.2],
      rim: 0.4,
      li: [
        [634, 4.2, -1.6, 20],
        [643, 4.2, -1.6, 20],
        [654, 4.2, -2, 20],
      ],
      l: [
        ["גנרטור גיבוי", 645.6, 2.6, -3.9],
        ["גנרטור גיבוי", 638.4, 2.6, -3.9],
        ["לוח סנכרון", 651.1, 2.5, -4.8],
        ["אל־פסק ומצברים", 656.5, 2.4, -4.8],
      ],
    },
    gens: {
      p: [635.2, 3.3, 6.4],
      t: [638.6, 1.4, -4],
      rim: 0.4,
      li: [
        [633, 3.6, 2.2, 15],
        [640, 3.6, 2.2, 15],
      ],
      l: [],
    },
    sync: { p: [650.5, 1.85, -1.9], t: [651.1, 1.55, -4.8], rim: 0.4, li: [[651, 3.8, -2.2, 11]], l: [] },
    ups: {
      p: [656.1, 1.8, 1.3],
      t: [656.6, 1.25, -4.8],
      rim: 0.4,
      li: [
        [655, 3.8, -2.4, 13],
        [658.5, 3.8, -2.4, 13],
      ],
      l: [],
    },
    loads: {
      p: [673, 13, 50],
      t: [680.5, 3.4, -4],
      rim: 0.4,
      li: [
        [666, 11, 6, 45],
        [668, 4, 1, 40],
        [690, 4.4, 1, 45],
      ],
      l: [
        ["חוות שרתים", 668.3, 2.9, -1.2],
        ["צ׳ילרים על הגג", 671, 7.9, -4],
        ["מכון שאיבה", 690, 3.9, -2.9],
      ],
    },
    servers: {
      p: [669, 1.75, 1.1],
      t: [667.5, 1.3, -4.4],
      rim: 0.4,
      li: [
        [663.4, 2.9, -2, 12],
        [668.3, 2.9, -2.5, 14],
        [673.2, 2.9, -2, 12],
      ],
      l: [],
    },
    chill: {
      p: [659.6, 9.4, 5.6],
      t: [664.2, 6.3, -4],
      rim: 0.4,
      li: [
        [661, 9, 1, 24],
        [668, 9, 1, 24],
      ],
      l: [],
    },
    pumps: {
      p: [684.2, 3, 3.2],
      t: [687.6, 1.6, -3.4],
      rim: 0.4,
      li: [
        [685, 4.3, -0.8, 17],
        [691, 4.3, -0.8, 17],
      ],
      l: [],
    },
    scada: {
      p: [615.3, 7.3, 6],
      t: [616.4, 6.7, -6],
      rim: 0.4,
      li: [
        [611, 8.8, -2.6, 13],
        [616.5, 8.8, -2.6, 13],
        [622, 8.8, -2.6, 13],
      ],
      l: [],
    },
    site: {
      p: [640, 9.5, 26],
      t: [652, 2.6, -5],
      rim: 0.4,
      li: [
        [618, 7, 5, 75],
        [645, 7, 5, 80],
        [676, 9, 6, 80],
      ],
      l: [],
    },
    hero: {
      p: [26, 5, 64],
      t: [-52, 25, -4],
      rim: 400,
      l: [
        ["שנאי מעלה", -142, 11, 9],
        ["מגדל 400 קילו־וולט", -30, 38, 9.4],
      ],
    },
    sub: {
      p: [262, 17, 50],
      t: [304, 4, 3],
      rim: 161,
      l: [
        ["מנתק", 260.5, 7.4, 15],
        ["משנה זרם", 269, 7.4, 15],
        ["מפסק SF₆", 277, 7.8, 15],
        ["כולא ברק", 290, 6.8, 16.3],
        ["שנאי 400/161 קילו־וולט", 306, 5.8, 11.5],
        ["שנאי 161/22 קילו־וולט", 357, 5.2, 2],
      ],
    },
    pole: {
      p: [498, 5.2, 15],
      t: [481, 7.6, -1],
      rim: 22,
      l: [
        ["מבודד", 468, 11.5, 1],
        ["שנאי על עמודים", 446, 6.4, -9],
        ["סופיות כבל", 506.4, 9.6, 0.5],
      ],
    },
    room: {
      p: [539.6, 2.9, 22.5],
      t: [539.2, 1.9, 5],
      rim: 0.4,
      l: [
        ["מסדר 22 קילו־וולט", 528.8, 2.05, 6.3],
        ["שנאי 22/0.4 קילו־וולט", 534, 2.2, 6],
        ["מפסק ראשי", 541.9, 1.7, 6],
        ["פסי צבירה", 544.5, 2.25, 6],
      ],
    },
    flat: {
      p: [547.2, FY + 1.55, 9.9],
      t: [546.9, FY + 1.32, 3],
      rim: 0.23,
      l: [
        ["לוח דירתי", CU.x, CU.y + 0.22, CU.z + 0.1],
        ["מפסק תאורה", 548.65, FY + 1.08, FZ + 0.1],
        ["שקע", SO.x + 0.05, SO.y + 0.06, FZ + 0.1],
      ],
    },
    // close views for the other pages
    genset: { p: [724, 3.4, 8], t: [720, 1.5, 0], rim: 0.4 },
    runway: { p: [783, 2.1, 4.2], t: [797, 0.1, -5], rim: 0.23 },
    plc: { p: [900.5, 1.5, 2.35], t: [900.05, 1.28, 0], rim: 22 },
    house: { p: [531, 11, 47], t: [540, 9.5, 0], rim: 0.23 },
    tower: { p: [-2, 20, 46], t: [-30, 31, 0], rim: 400 },
    line: { p: [62, 24, 78], t: [52, 24, 0], rim: 400 },
    breaker: { p: [271, 8.6, 31], t: [276, 5, 15], rim: 400 },
    trafo: { p: [319, 7.5, 31], t: [306, 4.6, 9], rim: 161 },
    small: { p: [533.1, 1.9, 10], t: [534, 1.25, 5.6], rim: 22 },
    rmu: { p: [529.6, 1.55, 9.2], t: [528.9, 1.1, 5.8], rim: 22 },
    board: { p: [543.2, 1.8, 10.4], t: [543.7, 1.32, 5.6], rim: 0.4 },
    unit: { p: [CU.x - 0.25, CU.y + 0.06, 4.2], t: [CU.x - 0.02, CU.y - 0.01, 3.1], rim: 0.23 },
    socket: { p: [545.46, SO.y + 0.1, 3.62], t: [545.25, SO.y - 0.005, 3.15], rim: 0.23 },
    kettle: { p: [544.95, FY + 1.22, 4.35], t: [544.82, FY + 1.02, 3.4], rim: 0.23 },
    plant: { p: [-96, 20, 76], t: [-178, 20, -8], rim: 400 },
  };
  await breathe();
  // ---------- renderer ----------
  const R = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: !!opt.keep });
  R.toneMapping = ACESFilmicToneMapping;
  R.toneMappingExposure = 1.05;
  const pm = new PMREMGenerator(R);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.12;
  const comp = new EffectComposer(R, new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: opt.samples ?? 4 }));
  comp.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new Vector2(4, 4), 0.85, 0.62, 0.6);
  comp.addPass(bloom);
  comp.addPass(new OutputPass());
  let W = 1,
    H = 1,
    q = opt.dpr || Math.min(devicePixelRatio, 1.5),
    sh = [0, 0];
  const A = {
    scene,
    cam,
    AC,
    STOPS,
    VC,
    LIVE,
    R,
    bloom,
    useBloom: true,
    size(w, h) {
      W = w;
      H = h;
      R.setPixelRatio(q);
      R.setSize(w, h, false);
      comp.setPixelRatio(q);
      comp.setSize(w, h);
      cam.aspect = w / h;
      A.fov();
    },
    fov() {
      cam.fov = W / H < 0.85 ? 56 : 38;
      cam.updateProjectionMatrix();
      px.value = (2 * Math.tan((cam.fov * PI) / 360)) / H;
    },
    quality(v) {
      q = v;
      A.size(W, H);
    },
    // shift moves the subject sideways/up as a part of the frame, to leave room for text
    shift(x, y) {
      sh = [x, y];
      cam.setViewOffset(W, H, W * x, H * y, W, H);
    },
    look(p, t) {
      cam.position.copy(p);
      cam.lookAt(t);
      scene.sky.position.copy(p);
    },
    stop(k) {
      const s = STOPS[k];
      A.lit(s);
      LIVE.forEach((l) => {
        if (l.rw) l.visible = k == "runway";
      });
      A.look(V(...s.p), V(...s.t));
      RIM.value.set(VC[s.rim]);
      EDGE.color.copy(RIM.value).lerp(new Color("#6aa0ff"), 0.5);
    },
    // travel between stops: f = index + fraction
    go(keys, f, drift = 0) {
      LIVE.forEach((l) => {
        if (l.rw) l.visible = false;
      });
      const i = Math.max(0, Math.min(keys.length - 1, Math.floor(f))),
        j = Math.min(keys.length - 1, i + 1),
        r = f - i,
        e = r * r * (3 - 2 * r),
        a = STOPS[keys[i]],
        b = STOPS[keys[j]],
        nl = A.lit(r < 0.5 ? a : b),
        p = V(...a.p).lerp(V(...b.p), e),
        t = V(...a.t).lerp(V(...b.t), e),
        d = V(...a.p).distanceTo(V(...b.p));
      const arc = Math.sin(e * PI);
      if (d > 60) ((p.y += arc * 14), (p.z += arc * 18));
      const D = p.distanceTo(t);
      p.x += Math.sin(drift * 0.13) * D * 0.018;
      p.y += Math.sin(drift * 0.19) * D * 0.008;
      A.look(p, t);
      RIM.value.set(VC[a.rim]).lerp(new Color(VC[b.rim]), e);
      EDGE.color.copy(RIM.value).lerp(new Color("#6aa0ff"), 0.5);
    },
    // any point of view; used while the camera flies from one piece of equipment to another
    view(s, a = 0, b = 0) {
      A.lit(s);
      RIM.value.set(VC[s.rim]);
      LIVE.forEach((l) => {
        if (l.rw) l.visible = false;
      });
      A.orbit(s, a, b);
    },
    lit(s) {
      if (stF === s) return;
      stF = s;
      POOL.forEach((l, i) => {
        const q = s.li && s.li[i];
        l.intensity = q ? q[3] * 1.5 : 0;
        if (q) l.position.set(q[0], q[1], q[2]);
      });
    },
    sys(S) {
      SYS.set(S);
    },
    sync(a, on) {
      syn.draw(a, on);
    },
    tint(k, c) {
      SYS.t[k] = c;
    },
    SYS,
    // turn around the target of a stop
    orbit(s, a, b) {
      const t = V(...s.t),
        d = V(...s.p).sub(t),
        r = Math.hypot(d.x, d.z),
        h = Math.atan2(d.x, d.z) + a,
        e = Math.min(1.3, Math.max(0.01, Math.atan2(d.y, r) + b)),
        L = d.length();
      A.look(V(t.x + Math.sin(h) * Math.cos(e) * L, Math.max(0.25, t.y + Math.sin(e) * L), t.z + Math.cos(h) * Math.cos(e) * L), t);
    },
    project(x, y, z) {
      const v = V(x, y, z).project(cam);
      return [(v.x * 0.5 + 0.5) * W, (0.5 - v.y * 0.5) * H, v.z < 1];
    },
    still(v) {
      opt.still = v;
      calm.value = v ? 0 : 1;
    },
    dispose() {
      comp.dispose();
      pm.dispose();
      R.dispose();
      R.forceContextLoss();
    },
    render(t) {
      time.value = t;
      SYS.step(Math.min(0.1, Math.max(0, t - now0)));
      now0 = t;
      A.useBloom ? comp.render() : R.render(scene, cam);
    },
  };
  // the graphics card prepares its programs beside the page where the browser can do that, and not all at the first frame
  await breathe();
  await R.compileAsync(scene, cam);
  return A;
}
