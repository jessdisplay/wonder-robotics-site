/* The taco machine, live (Jesse, 3 Dec 2026: "Full 3D model", "Yes, build it"). CONCEPT.
   The 3D film's machine, drawn in the browser the way the film draws it: flat fills in the film's colours under one
   cocoa line, 2.6 px where the film's main view is 1234 px wide, finer on the food. Every part and every move comes
   from taqueria_web.py, which samples the film's own Blender scene, so the page and the film cannot disagree.

   The line is found on the graphics card, not drawn as strokes: each part is painted once in its colour and once as its
   number, its facing and its depth; a line runs wherever the number changes (an outline), the depth jumps (a part over
   itself) or the facing turns by more than 40 degrees (a crease, the film's 140 degree crease angle), and is widened to
   the film's weight by a distance pass. The food takes no creases and a finer line, as in the film.

   The street glass's panes are ghosts, so the line and the bag window read through the shopfront: the film draws only
   their outlines, the lit model clear glass. They live on their own layer, out of every other pass.
   What stands behind the doors is drawn as the out stage's drawing draws it (7 Dec, for Jesse: "Things behind the doors
   or not designed are dashed, as in the 2D drawing"): a part the motion marks hide, the lift and the order riding it, is
   painted a second time on its own layer, and wherever its edges lie behind something else they are drawn dashed.

   Use: const m = await loadMachine({motion, parts, three}); const p = new Painter(m, canvas); m.pose(t);
        p.view(camera, rect, {line, food, circle}). */

let THREE;

const B = (x, y, z) => [x, z, -y];          // Blender (z up) to three.js (y up)
const GHOST = /^out_ghost/, GHOSTS = 1;      // the street glass's panes, and the layer they are drawn on
const HIDES = 2;                             // the parts drawn dashed where they are hidden, on a layer of their own too

// the line drawing sends the film's hex values to the screen as they are; the lit model works in linear light. three.js
// keeps one such switch for the whole page, and a page can hold both looks, the film and the lit model, so each look
// sets it before it makes a colour or draws one.
const colours = (T, look) => { T.ColorManagement.enabled = look === "lit"; };

export async function loadMachine(src) {
  // every path is the page's, as fetch reads them; a bare import would read three.js's path from this file instead
  THREE = await import(new URL(src.three, document.baseURI).href);
  const look = src.look || "line";
  const [motion, bin] = await Promise.all([
    fetch(src.motion).then((r) => { if (!r.ok) throw new Error(`motion ${r.status}`); return r.json(); }),
    fetch(look === "lit" ? src.lit : src.parts).then((r) => { if (!r.ok) throw new Error(`parts ${r.status}`); return r.arrayBuffer(); }),
  ]);
  // each food's picture, laid on its cut face; a picture that will not load leaves that food in its flat colour
  const food = {};
  if (look === "lit" && src.food) {
    const loader = new THREE.TextureLoader();
    await Promise.all(motion.stations.map(({ key }) => loader.loadAsync(`${src.food}${key}.jpg`).then(
      (t) => { food[key] = t; }, () => console.warn(`no picture of the ${key}; it shows in its own colour`))));
  }
  // the sleeve's print, the die line's own wall and end; a picture that will not load leaves the sleeve in its flat colours
  const prints = {};
  if (look === "lit" && src.print) {
    const loader = new THREE.TextureLoader();
    await Promise.all(["wall", "end"].map((k) => loader.loadAsync(`${src.print}sleeve-${k}.jpg`).then(
      (t) => { prints[k] = t; }, () => console.warn(`no print for the sleeve's ${k}; it shows in its own colour`))));
  }
  // blank: the sleeves in plain board, no print on them; the food stays, since it names nobody
  return new Machine(motion, bin, look, food, src.blank ? {} : prints, !!src.blank);
}

const WET = /^(guac|aioli|salsa|onion|pico)$/;          // foods with a sheen; the rest are matte
const HOPPER_BODY = /^(jacket|tube|cart|cone|valve|nozzle|flange|gearbox|motor|col_)/;   // what a pointer finds a hopper by

/* ---- the lit model's finishes: real materials lit in the client's colours, as Jesse asked on 3 Dec. Food contact is
   stainless, as the spec sheet has it; the rest wears the client's colours the way its arms do: rose pink bodies, cocoa caps, terracotta
   at the working joints, cream at the mounts. Every finish matte or satin; nothing glossy. */
const FINISH = [
  [/^(tube|cart|cone|nozzle|valve|blade|linevwall|linetray|plate_|head_plate|head_rod|head_post|bar$|bar_rod|follower|guide|mag_screw|mag_guide|linerail|linerunner|linesled|linecounter|press_post|press_top)/, "steel"],
  [/^jacket/, "rose"],
  [/^(motor|gearbox|mag_motor|press_cyl|bar_cyl|feed_motor|sleeve_lip)/, "cocoa"],
  [/^feed_(screw|guide)/, "steel"],
  [/^nest_in/, "board"],
  [/^(actuator|lug)/, "terracotta"],
  [/^(flange|post|arm|head_beam|head_carriage|mag_lift)/, "cream"],
  [/^linecell/, "aluminium"],
  [/^stack/, "tortilla"],
  // the out stage (4 Dec): the lift and the check station's kit in steel, the camera's head cocoa, the order in its fibre
  // tray and kraft bag, the heated doors and the bag window warm; the counter and the bank cream, its band terracotta
  [/^out_(mast|carriage|printer|campost|bagger)/, "steel"],
  [/^out_camhead/, "cocoa"],
  [/^out_band/, "terracotta"],
  [/^out_tray/, "fibre"],
  [/^out_lid/, "lid"],
  [/^out_label/, "board"],
  [/^out_bag$/, "kraft"],
  [/^out_(door|window)/, "glow"],
  // the street glass (8 Dec): the doors flush in one stainless shopfront, as the renders have it, its panes clear
  [/^out_(frame|street_)/, "steel"],
  [GHOST, "glass"],
  [/^tortilla_b/, "tortilla"],
];
const SURFACE = {
  steel: { color: "#E2E0DC", metalness: 1, roughness: 0.24 },
  aluminium: { color: "#D4D6D8", metalness: 1, roughness: 0.4 },
  rose: { color: "#DCA3A5", metalness: 0, roughness: 0.58 },
  cocoa: { color: "#3A1515", metalness: 0, roughness: 0.55 },
  terracotta: { color: "#BB7256", metalness: 0, roughness: 0.58 },
  cream: { color: "#FBF4ED", metalness: 0, roughness: 0.6 },
  tortilla: { color: "#E6CF9C", metalness: 0, roughness: 0.85 },
  board: { color: "#FBF4ED", metalness: 0, roughness: 0.85 },
  fibre: { color: "#E7D8C2", metalness: 0, roughness: 0.9 },
  lid: { color: "#D9C3A3", metalness: 0, roughness: 0.88 },
  kraft: { color: "#C9A27A", metalness: 0, roughness: 0.85 },
  glow: { color: "#F6E3B8", metalness: 0, roughness: 0.55 },
  glass: { color: "#F1F7F4", metalness: 0, roughness: 0.05, transparent: true, opacity: 0.16, depthWrite: false },
};

/* the nest of sleeves from the side: each lip's cocoa edge a pitch apart, and between them the next sleeve's print, rose
   along the walls, terracotta at the ends; its top and bottom are lips, cocoa. One column of the picture for each. */
function nestSides() {
  const c = document.createElement("canvas");
  c.width = 3; c.height = 10;
  const x = c.getContext("2d");
  [["#DCA3A5", 0], ["#BB7256", 1], ["#3A1515", 2]].forEach(([col, k]) => { x.fillStyle = col; x.fillRect(k, 0, 1, 10); });
  x.fillStyle = "#3A1515";
  x.fillRect(0, 0, 2, 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = false;
  t.minFilter = THREE.LinearFilter;
  return new THREE.MeshStandardMaterial({ map: t, metalness: 0, roughness: 0.6, side: THREE.DoubleSide });
}
const finishOf = (name) => (FINISH.find(([re]) => re.test(name)) || [0, "cream"])[1];

class Machine {
  constructor(m, bin, look, food = {}, prints = {}, blank = false) {
    const lit = look === "lit";
    colours(THREE, look);
    const pad = (n) => n + ((4 - (n % 4)) % 4);
    const size = lit ? m.lit_corners * 12 + pad(m.lit_corners * 3) + m.lit_numbers * 4 : m.corners * 12 + m.numbers * 4;
    if (bin.byteLength !== size) throw new Error("the parts file does not match its motion");
    this.m = m;
    this.look = look;
    this.THREE = THREE;
    const nc = lit ? m.lit_corners : m.corners;
    const corners = new Float32Array(bin, 0, nc * 3);
    const facings = lit ? new Int8Array(bin, nc * 12, nc * 3) : null;
    const numbers = new Uint32Array(bin, lit ? nc * 12 + pad(nc * 3) : nc * 12, lit ? m.lit_numbers : m.numbers);
    this.scene = new THREE.Scene();
    this.mats = {};
    const surfaces = {};
    if (lit) for (const [k, s] of Object.entries(SURFACE)) surfaces[k] = new THREE.MeshStandardMaterial({ ...s, side: THREE.DoubleSide });
    for (const [name, hex] of Object.entries(m.materials)) {
      this.mats[name] = lit ? new THREE.MeshStandardMaterial({ color: hex, roughness: 0.7, metalness: 0, side: THREE.DoubleSide })
        : new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide });
    }
    this.surfaces = surfaces;
    // the sleeve: printed outside, matte; inside, bare board, where the food is
    const printed = {};
    for (const [k, t] of Object.entries(prints)) {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      printed[k] = new THREE.MeshStandardMaterial({ map: t, metalness: 0, roughness: 0.62, side: THREE.FrontSide });
    }
    const bare = lit ? new THREE.MeshStandardMaterial({ ...SURFACE.board, side: THREE.BackSide }) : null;
    let nest = null;
    this.parts = [];
    let id = 1;
    for (const [name, p] of Object.entries(m.parts)) {
      const geo = lit ? p.lit : p;
      if (!geo.groups.length) continue;
      const g = new THREE.BufferGeometry();
      const v = corners.subarray(geo.v[0] * 3, (geo.v[0] + geo.v[1]) * 3);
      const pos = new Float32Array(v.length);
      for (let i = 0; i < v.length; i += 3) { pos[i] = v[i]; pos[i + 1] = v[i + 2]; pos[i + 2] = -v[i + 1]; }
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      if (lit) {
        const f = facings.subarray(geo.v[0] * 3, (geo.v[0] + geo.v[1]) * 3);
        const nrm = new Int8Array(f.length);
        for (let i = 0; i < f.length; i += 3) { nrm[i] = f[i]; nrm[i + 1] = f[i + 2]; nrm[i + 2] = -f[i + 1]; }
        g.setAttribute("normal", new THREE.BufferAttribute(nrm, 3, true));
      }
      g.setIndex(new THREE.BufferAttribute(numbers.slice(geo.i[0], geo.i[0] + geo.i[1]), 1));
      const pid = id + (p.food ? 32768 : 0);
      g.setAttribute("pid", new THREE.BufferAttribute(new Float32Array(geo.v[1]).fill(pid), 1));
      for (const [start, count, slot] of geo.groups) g.addGroup(start, count, slot);
      let mats = p.slots.map((n) => this.mats[n]);
      if (p.mat0 && !lit) mats[0] = this.mats[p.mat0];
      if (lit && !p.food && !/^(meat_col|strip_|drop_)/.test(name)) mats = mats.map(() => surfaces[finishOf(name)]);
      const tex = lit && p.face && food[p.key];
      if (tex) {
        // the picture across the cut face's width and up it at its own scale, repeating where a column is taller;
        // each picture is cut so its top runs on from its bottom
        const [x0, x1] = p.face, w = x1 - x0, tall = w * tex.image.height / tex.image.width;
        const uv = new Float32Array((pos.length / 3) * 2);
        for (let i = 0, j = 0; i < pos.length; i += 3, j += 2) { uv[j] = (pos[i] - x0) / w; uv[j + 1] = pos[i + 1] / tall; }
        g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = 8;
        const pictured = new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 3, metalness: 0,
          roughness: WET.test(p.key) ? 0.38 : 0.72, side: THREE.DoubleSide });
        mats = mats.map(() => pictured);
      }
      const print = lit && p.print && printed[p.print[0]];
      if (print) {
        // the die line's picture, upright as a customer sees the face from outside: across it from a0 to a1, up it
        // from the fold to the lip
        const [, axis, a0, a1, z0, z1] = p.print;
        const uv = new Float32Array((pos.length / 3) * 2);
        for (let i = 0, j = 0; i < pos.length; i += 3, j += 2) {
          uv[j] = ((axis === "x" ? pos[i] : -pos[i + 2]) - a0) / (a1 - a0);
          uv[j + 1] = (pos[i + 1] - z0) / (z1 - z0);
        }
        g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
        mats = mats.map(() => print);
      }
      const plain = blank && /^(sleeve_|nest_|out_band)/.test(name);
      if (plain) mats = mats.map(() => (lit ? surfaces.board : (this.board ||= new THREE.MeshBasicMaterial({ color: m.cream, side: THREE.DoubleSide }))));
      if (lit && p.stripes && !plain) {
        // up the nest a lip a pitch; across, the column for the way the face looks: wall, end, or a lip's top
        const [pitch, z0] = p.stripes;
        const nrm = g.getAttribute("normal");
        const uv = new Float32Array((pos.length / 3) * 2);
        for (let i = 0, j = 0, k = 0; i < pos.length; i += 3, j += 2, k += 1) {
          const nx = Math.abs(nrm.getX(k)), ny = Math.abs(nrm.getY(k)), nz = Math.abs(nrm.getZ(k));
          uv[j] = ny > 0.7 ? 5 / 6 : nz > nx ? 3 / 6 : 1 / 6;
          uv[j + 1] = (pos[i + 1] - z0) / pitch;
        }
        g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
        nest ||= nestSides();
        mats = mats.map(() => nest);
      }
      const mesh = new THREE.Mesh(g, mats);
      if (print) {
        const inside = new THREE.Mesh(g, bare);
        inside.frustumCulled = false;
        inside.castShadow = inside.receiveShadow = true;
        mesh.add(inside);
      }
      mesh.frustumCulled = false;                       // parts stretch and travel; nothing is worth culling
      mesh.castShadow = mesh.receiveShadow = lit;
      if (GHOST.test(name)) {                           // drawn by its own pass; a clear panel casts no shadow
        mesh.layers.set(GHOSTS);
        mesh.castShadow = mesh.receiveShadow = false;
      }
      if (p.hide) mesh.layers.enable(HIDES);            // drawn as usual, and again where it is hidden, dashed
      mesh.position.set(...B(...p.loc0));
      mesh.scale.set(p.scl0[0], p.scl0[2], p.scl0[1]);
      const [w, x, y, z] = p.rot0;
      mesh.quaternion.set(x, z, -y, w);
      mesh.visible = !!p.vis0;
      this.scene.add(mesh);
      const part = { name, p, mesh, pid, plain };
      if (name === m.tortilla.name) this.tortilla = part;
      this.parts.push(part);
      id += 1;
    }
    if (id >= 32768) throw new Error("too many parts to number");
    this.ghosts = this.parts.filter(({ name }) => GHOST.test(name)).map(({ mesh }) => mesh);
    this.hides = this.parts.filter(({ p }) => p.hide).map(({ mesh }) => mesh);
    if (!this.tortilla) throw new Error("no tortilla among the parts");
    this.frame = -1;
    // each hopper's reach, at rest, for a pointer to find it by
    this.scene.updateMatrixWorld(true);
    this.hoppers = (m.stations || []).map((s, i) => {
      const box = new THREE.Box3();
      for (const { name, p, mesh } of this.parts) if (p.station === i && HOPPER_BODY.test(name)) box.expandByObject(mesh);
      return { ...s, i, box: box.expandByScalar(0.004) };
    }).filter((h) => !h.box.isEmpty());
    // the sleeves a pointer finds: the magazine's nest and its feed, which barely move, and the one sleeve that drops and
    // rides the cradle, found wherever it is when asked
    this.stack = new THREE.Box3();
    for (const { name, mesh } of this.parts) if (/^(nest_|feed_)/.test(name)) this.stack.expandByObject(mesh);
    this.stack.expandByScalar(0.004);
    this.sleeve = this.parts.filter(({ name }) => /^sleeve_/.test(name)).map(({ mesh }) => mesh);
    this.cell = this.parts.find(({ name }) => name === "linecell");
  }

  // the hopper a ray meets first, or null
  hopperOn(ray) {
    let best = null, near = Infinity;
    const hit = new THREE.Vector3();
    for (const h of this.hoppers) {
      if (ray.intersectBox(h.box, hit)) {
        const d = hit.distanceTo(ray.origin);
        if (d < near) { near = d; best = h; }
      }
    }
    return best;
  }

  // what a ray meets first, a hopper or a sleeve, as the words its label shows, or null
  labelOn(ray) {
    let best = null, near = Infinity;
    const hit = new THREE.Vector3();
    const meet = (box, words) => {
      if (box.isEmpty() || !ray.intersectBox(box, hit)) return;
      const d = hit.distanceTo(ray.origin);
      if (d < near) { near = d; best = words; }
    };
    const taco = filmTaco(this.m);
    for (const h of this.hoppers) meet(h.box, () => hopperLabel(h, taco));
    const sl = this.m.timeline && this.m.timeline.sleeve;
    if (sl) {
      meet(this.stack, () => sleeveLabel("stack", sl));
      const box = new THREE.Box3();
      for (const mesh of this.sleeve) if (mesh.visible) box.expandByObject(mesh);
      meet(box.expandByScalar(0.004), () => sleeveLabel("cradle", sl));
    }
    return best && best();
  }

  // the film's frames as a time line: positions between two frames are mixed, what shows and its colour are not
  at(t) {
    const { fps, frames } = this.m;
    const f = Math.min(Math.max(t * fps, 0), frames - 1);
    const f0 = Math.floor(f);
    return { f0, f1: Math.min(f0 + 1, frames - 1), u: f - f0, fn: Math.round(f) };
  }

  pose(t) {
    this.moved = true;                                         // the lit stage's shadow is stale
    const { tracks } = this.m;
    const { f0, f1, u, fn } = this.at(t);
    const mix = (a, b) => a + (b - a) * u;
    const qa = (this.qa ||= new THREE.Quaternion()), qb = (this.qb ||= new THREE.Quaternion());
    // the film holds the out stage back until the taco is out (held: that second); the model shows it all the time
    const held = t < (this.held ?? -Infinity);
    for (const { p, mesh, plain } of this.parts) {
      if (p.loc !== undefined) {
        const a = tracks[p.loc][f0], b = tracks[p.loc][f1];
        mesh.position.set(...B(mix(a[0], b[0]), mix(a[1], b[1]), mix(a[2], b[2])));
      }
      if (p.scl !== undefined) {
        const a = tracks[p.scl][f0], b = tracks[p.scl][f1];
        mesh.scale.set(mix(a[0], b[0]), mix(a[2], b[2]), mix(a[1], b[1]));
      }
      if (p.rot !== undefined) {                               // a door on its hinge: Blender's w x y z, turned to y up
        const a = tracks[p.rot][f0], b = tracks[p.rot][f1];
        mesh.quaternion.slerpQuaternions(qa.set(a[1], a[3], -a[2], a[0]), qb.set(b[1], b[3], -b[2], b[0]), u);
      }
      if (p.vis !== undefined || p.out) mesh.visible = (p.vis !== undefined ? !!tracks[p.vis][fn] : !!p.vis0) && !(p.out && held);
      if (p.mat !== undefined && this.look !== "lit" && !plain) mesh.material[0] = this.mats[tracks[p.mat][fn]];
    }
    this.bendTortilla(f0, f1, u);
  }

  // the tortilla is a disc bent along its fold line, as taqueria_anim.py's set_tortilla bends it
  bendTortilla(f0, f1, u) {
    const { paths, tortilla: tt, cy } = this.m;
    let path = paths[u < 0.5 ? f0 : f1];
    const a = paths[f0], b = paths[f1];
    if (a && b && a.length === b.length) path = a.map((q, i) => [q[0] + (b[i][0] - q[0]) * u, q[1] + (b[i][1] - q[1]) * u]);
    const mesh = this.tortilla.mesh;
    mesh.visible = !!path;
    if (!path) return;
    const R = tt.r;
    const mid = Math.floor(path.length / 2);
    const arms = [path.slice(0, mid + 1).reverse(), path.slice(mid)];
    const rings = arms.map((arm) => {
      const pts = [];
      let s = 0;
      for (let k = 0; k + 1 < arm.length; k += 1) {
        const [ax, az] = arm[k], [bx, bz] = arm[k + 1];
        const seg = Math.hypot(bx - ax, bz - az);
        const n = Math.max(2, Math.floor(seg / 0.006));
        for (let i = 0; i < n; i += 1) {
          const w = i / n;
          pts.push([s + seg * w, ax + (bx - ax) * w, az + (bz - az) * w]);
        }
        s += seg;
      }
      const last = arm[arm.length - 1];
      pts.push([Math.min(s, R), last[0], last[1]]);
      return pts;
    });
    const line = rings[0].reverse().concat(rings[1].slice(1));
    const pos = new Float32Array(line.length * 6);
    line.forEach(([s, x, z], i) => {
      const h = Math.sqrt(Math.max(R * R - s * s, 0));
      pos.set([...B(x, cy - h, z), ...B(x, cy + h, z)], i * 6);
    });
    const idx = [];
    for (let i = 0; i + 1 < line.length; i += 1) idx.push(2 * i, 2 * i + 2, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("pid", new THREE.BufferAttribute(new Float32Array(line.length * 2).fill(this.tortilla.pid), 1));
    g.setIndex(idx);
    g.addGroup(0, idx.length, 0);
    if (this.look === "lit") g.computeVertexNormals();
    mesh.geometry.dispose();
    mesh.geometry = g;
    mesh.position.set(0, 0, 0);
    mesh.scale.set(1, 1, 1);
    mesh.quaternion.identity();
    mesh.material = [this.look === "lit" ? this.surfaces.tortilla : this.mats[tt.material]];
  }

  // a shot as the film frames it: centre x and z in metres on the machine's centre line, and the width it shows
  shot(view, t) {
    const s = this.m.shots[view];
    const { f0, f1, u } = this.at(t);
    return s[f0].map((v, i) => v + (s[f1][i] - v) * u);
  }
}

/* ---- the painter: four passes a view, all in the view's own pixels */
const QUAD_V = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";

const ID_V = `
attribute float pid;
varying float vPid;
varying vec3 vView;
void main(){
  vPid = pid;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vView = mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;
const ID_F = `
varying float vPid;
varying vec3 vView;
vec2 enc(vec3 n){
  n /= abs(n.x) + abs(n.y) + abs(n.z);
  vec2 e = n.xy;
  if (n.z < 0.) e = (1. - abs(e.yx)) * vec2(e.x >= 0. ? 1. : -1., e.y >= 0. ? 1. : -1.);
  return e * .5 + .5;
}
void main(){
  vec3 n = normalize(cross(dFdx(vView), dFdy(vView)));   // the face's own facing, whatever the part's shading
  float p = floor(vPid + .5);
  gl_FragColor = vec4(mod(p, 256.) / 255., floor(p / 256.) / 255., enc(n));
}`;

// a pane's number where nothing drawn stands in front of it: the scene's own depth, read pixel for pixel
const GHOST_F = `
uniform sampler2D tDepth;
uniform vec2 size;
varying float vPid;
void main(){
  if (gl_FragCoord.z > texture2D(tDepth, gl_FragCoord.xy / size).x + 1e-5) discard;
  float p = floor(vPid + .5);
  gl_FragColor = vec4(mod(p, 256.) / 255., floor(p / 256.) / 255., 0., 1.);
}`;

const EDGE_F = `
uniform sampler2D tId, tDepth, tG, tH, tHDepth;
uniform vec2 px;
uniform float near, far, cosCrease, zThr, ghost, hide, dash;
uniform mat4 unview;
varying vec2 vUv;
float gid(vec2 uv){ vec2 a = texture2D(tG, uv).rg * 255. + .5; return floor(a.r) + floor(a.g) * 256.; }
float num(sampler2D t, vec2 uv){ vec4 a = texture2D(t, uv); return floor(a.r * 255. + .5) + mod(floor(a.g * 255. + .5), 128.) * 256.; }
// a hidden part's edge at uv, where its own pass found one: dashed where the scene shows something else there. The dash
// runs along the part in the world, so each edge keeps its own rhythm as the model turns
bool hidden(vec2 uv){
  float h = num(tH, uv);
  if (h == 0. || num(tId, uv) == h) return false;
  vec4 w = unview * vec4(uv * 2. - 1., texture2D(tHDepth, uv).x * 2. - 1., 1.);
  return fract(dot(w.xyz / w.w, vec3(1.)) / dash) < .58;
}
vec3 dec(vec2 e){
  e = e * 2. - 1.;
  vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y));
  float t = max(-n.z, 0.);
  n.x += n.x >= 0. ? -t : t;
  n.y += n.y >= 0. ? -t : t;
  return normalize(n);
}
void read(vec2 uv, out float id, out bool food, out float z, out vec3 n){
  vec4 a = texture2D(tId, uv);
  float g = floor(a.g * 255. + .5);
  id = floor(a.r * 255. + .5) + mod(g, 128.) * 256.;
  food = g >= 128.;
  z = near + texture2D(tDepth, uv).x * (far - near);
  n = dec(a.ba);
}
void main(){
  float ia, ib, za, zb; bool fa, fb; vec3 na, nb;
  read(vUv, ia, fa, za, na);
  float em = 0., ef = 0.;
  ${[[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, y]) => `
  read(vUv + vec2(${x}., ${y}.) * px, ib, fb, zb, nb);
  if (ia != ib) {
    bool f = ia == 0. ? fb : ib == 0. ? fa : (za <= zb ? fa : fb);
    if (f) ef = 1.; else em = 1.;
  } else if (ia != 0.) {
    if (abs(za - zb) > zThr) { if (fa) ef = 1.; else em = 1.; }
    else if (!fa && dot(na, nb) < cosCrease) em = 1.;
  }`).join("")}
  if (ghost > 0.) {                                   // a pane's outline: only where its number changes
    float ga = gid(vUv);${[[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, y]) => `
    if (gid(vUv + vec2(${x}., ${y}.) * px) != ga) em = 1.;`).join("")}
  }
  float ed = 0.;
  if (hide > 0.) {                                    // the hidden parts' own outlines, steps and creases, each owned by
    float ha = num(tH, vUv), hb, hza, hzb;            // the nearer side, dashed where the scene does not show that side
    vec3 hna, hnb;
    hza = near + texture2D(tHDepth, vUv).x * (far - near); hna = dec(texture2D(tH, vUv).ba);${[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => `
    { vec2 q = vUv + vec2(${x}., ${y}.) * px;
      hb = num(tH, q); hzb = near + texture2D(tHDepth, q).x * (far - near); hnb = dec(texture2D(tH, q).ba);
      bool e = ha != hb || (ha != 0. && (abs(hza - hzb) > zThr || dot(hna, hnb) < cosCrease));
      if (e && hidden(ha == 0. || (hb != 0. && hzb < hza) ? q : vUv)) ed = 1.; }`).join("")}
  }
  gl_FragColor = vec4(em, ef, ed, 1.);
}`;

const REACH = 8;                                // the widest half line, in device pixels, the passes can draw
const ROW_F = `
uniform sampler2D tE;
uniform vec2 px;
uniform float reach;
varying vec2 vUv;
void main(){
  float dm = reach + 1., df = reach + 1., dd = reach + 1.;
  for (int i = -${REACH}; i <= ${REACH}; i++) {
    float d = abs(float(i));
    if (d > reach) continue;
    vec3 e = texture2D(tE, vUv + vec2(float(i), 0.) * px).rgb;
    if (e.r > .5) dm = min(dm, d);
    if (e.g > .5) df = min(df, d);
    if (e.b > .5) dd = min(dd, d);
  }
  gl_FragColor = vec4(dm / 255., df / 255., dd / 255., 1.);
}`;
const INK_F = `
uniform sampler2D tRow, tCol, tId;
uniform vec2 px;
uniform float reach, hm, hf, hd, circle;
uniform vec3 cocoa, cream;
varying vec2 vUv;
void main(){
  if (circle > 0.) { vec2 q = vUv * 2. - 1.; if (dot(q, q) > 1.) discard; }
  float dm = 1e4, df = 1e4, dd = 1e4;
  for (int j = -${REACH}; j <= ${REACH}; j++) {
    float y = float(j);
    if (abs(y) > reach) continue;
    vec3 h = texture2D(tRow, vUv + vec2(0., y) * px).rgb * 255.;
    dm = min(dm, h.r * h.r + y * y);
    df = min(df, h.g * h.g + y * y);
    dd = min(dd, h.b * h.b + y * y);
  }
  float ink = max(max(clamp(hm - sqrt(dm), 0., 1.), clamp(hf - sqrt(df), 0., 1.)), clamp(hd - sqrt(dd), 0., 1.));
  vec4 a = texture2D(tId, vUv);
  vec3 fill = a.r + a.g < .5 / 255. ? cream : texture2D(tCol, vUv).rgb;
  gl_FragColor = vec4(mix(fill, cocoa, ink), 1.);
}`;

export class Painter {
  constructor(machine, canvas) {
    const T = machine.THREE;
    colours(T, "line");
    this.T = T;
    this.m = machine;
    this.r =new T.WebGLRenderer({ canvas, antialias: false, alpha: false });
    this.r.outputColorSpace = T.LinearSRGBColorSpace;
    this.r.autoClear = false;
    this.r.setClearColor(new T.Color(machine.m.cream), 1);
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.flat = new T.Scene();
    this.flat.add(this.quad);
    this.qcam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.idMat = new T.ShaderMaterial({ vertexShader: ID_V, fragmentShader: ID_F, side: T.DoubleSide });
    this.ghostMat = new T.ShaderMaterial({ vertexShader: ID_V, fragmentShader: GHOST_F, side: T.DoubleSide, depthTest: false,
      depthWrite: false, uniforms: { tDepth: { value: null }, size: { value: new T.Vector2() } } });
    const sh = (frag, uniforms) => new T.ShaderMaterial({ vertexShader: QUAD_V, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
    this.edge = sh(EDGE_F, { tId: { value: null }, tDepth: { value: null }, tG: { value: null }, px: { value: new T.Vector2() },
      near: { value: 0.1 }, far: { value: 60 }, cosCrease: { value: Math.cos((180 - machine.m.crease_deg) * Math.PI / 180) }, zThr: { value: 0.02 },
      ghost: { value: 0 }, tH: { value: null }, tHDepth: { value: null }, hide: { value: 0 }, dash: { value: 1 },
      unview: { value: new T.Matrix4() } });
    this.row = sh(ROW_F, { tE: { value: null }, px: { value: new T.Vector2() }, reach: { value: 3 } });
    this.ink = sh(INK_F, { tRow: { value: null }, tCol: { value: null }, tId: { value: null }, px: { value: new T.Vector2() },
      reach: { value: 3 }, hm: { value: 1.3 }, hf: { value: 0.55 }, hd: { value: 0 }, circle: { value: 0 },
      cocoa: { value: new T.Color(machine.m.cocoa) }, cream: { value: new T.Color(machine.m.cream) } });
    this.targets = {};
  }

  size(w, h, dpr) {
    this.dpr = dpr;
    this.r.setPixelRatio(dpr);
    this.r.setSize(w, h, false);
    this.r.setScissorTest(false);
    this.r.setRenderTarget(null);
    this.r.clear();
  }

  // the render targets for a view of w x h device pixels, made once and kept
  set(key, w, h) {
    const T = this.T;
    let s = this.targets[key];
    if (s && s.w === w && s.h === h) return s;
    if (s) for (const t of [s.col, s.id, s.g, s.e, s.row, s.h]) { t.dispose(); if (t.depthTexture) t.depthTexture.dispose(); }
    const opt = { minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false };
    s = { w, h, col: new T.WebGLRenderTarget(w, h, opt), id: new T.WebGLRenderTarget(w, h, opt),
          g: new T.WebGLRenderTarget(w, h, { ...opt, depthBuffer: false }),
          e: new T.WebGLRenderTarget(w, h, { ...opt, depthBuffer: false }), row: new T.WebGLRenderTarget(w, h, { ...opt, depthBuffer: false }),
          h: new T.WebGLRenderTarget(w, h, opt) };
    s.id.depthTexture = new T.DepthTexture(w, h);
    s.h.depthTexture = new T.DepthTexture(w, h);
    this.targets[key] = s;
    return s;
  }

  // one view into a rect of the canvas, in CSS pixels from its top left; line and food are full line widths in CSS px
  view(key, camera, rect, { line, food, circle = false }) {
    colours(this.T, "line");
    const { r, T } = this;
    const dpr = this.dpr;
    const w = Math.max(1, Math.round(rect.w * dpr)), h = Math.max(1, Math.round(rect.h * dpr));
    const s = this.set(key, w, h);
    const px = new T.Vector2(1 / w, 1 / h);
    const scene = this.m.scene;
    r.setScissorTest(false);
    r.setRenderTarget(s.col); r.setClearColor(0xffffff, 1); r.clear(); r.render(scene, camera);
    scene.overrideMaterial = this.idMat;
    r.setRenderTarget(s.id); r.setClearColor(0x000000, 0); r.clear(); r.render(scene, camera);
    // the panes' numbers on their own, behind whatever the scene stands in front of them
    const ghost = this.m.ghosts.some((mesh) => mesh.visible);
    if (ghost) {
      const g = this.ghostMat.uniforms, mask = camera.layers.mask;
      g.tDepth.value = s.id.depthTexture; g.size.value.set(w, h);
      scene.overrideMaterial = this.ghostMat;
      camera.layers.set(GHOSTS);
      r.setRenderTarget(s.g); r.clear(); r.render(scene, camera);
      camera.layers.mask = mask;
    }
    // the parts behind the doors and the glass on their own, so their edges can be drawn dashed where the scene hides them
    const hide = this.m.hides.some((mesh) => mesh.visible);
    if (hide) {
      const mask = camera.layers.mask;
      scene.overrideMaterial = this.idMat;
      camera.layers.set(HIDES);
      r.setRenderTarget(s.h); r.setClearColor(0x000000, 0); r.clear(); r.render(scene, camera);
      camera.layers.mask = mask;
    }
    scene.overrideMaterial = null;
    const pass = (mat, target) => { this.quad.material = mat; r.setRenderTarget(target); r.render(this.flat, this.qcam); };
    this.edge.uniforms.tG.value = s.g.texture; this.edge.uniforms.ghost.value = ghost ? 1 : 0;
    this.edge.uniforms.tId.value = s.id.texture; this.edge.uniforms.tDepth.value = s.id.depthTexture;
    this.edge.uniforms.px.value.copy(px); this.edge.uniforms.near.value = camera.near; this.edge.uniforms.far.value = camera.far;
    // a face at a slant steps in depth from pixel to pixel by its slope times a pixel's size, so a step is a line only
    // when no flat face could make it: the end faces, 73 degrees off the line of sight, step 4.5 pixels' worth across a
    // diagonal. 4 Dec: the whole front at 1512 wide, 6 mm a pixel, filled its end faces in cocoa at a fixed 20 mm.
    this.edge.uniforms.zThr.value = Math.max(0.02, 6 * (camera.right - camera.left) / w);
    const e = this.edge.uniforms;
    e.hide.value = hide ? 1 : 0; e.tH.value = s.h.texture; e.tHDepth.value = s.h.depthTexture;
    e.unview.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert();
    // a dash and its gap together about 12 CSS pixels, the 2D drawing's hidden line at the page's own scale
    e.dash.value = 12 * dpr * (camera.right - camera.left) / camera.zoom / w;
    pass(this.edge, s.e);
    const hm = line * dpr / 2, hf = food * dpr / 2;
    const reach = Math.min(REACH, Math.ceil(Math.max(hm, hf)) + 1);
    this.row.uniforms.tE.value = s.e.texture; this.row.uniforms.px.value.copy(px); this.row.uniforms.reach.value = reach;
    pass(this.row, s.row);
    const u = this.ink.uniforms;
    u.tRow.value = s.row.texture; u.tCol.value = s.col.texture; u.tId.value = s.id.texture; u.px.value.copy(px);
    u.reach.value = reach; u.hm.value = hm; u.hf.value = hf; u.hd.value = hm * 0.75; u.circle.value = circle ? 1 : 0;
    this.quad.material = this.ink;
    r.setRenderTarget(null);
    const H = r.domElement.height / dpr;
    r.setViewport(rect.x, H - rect.y - rect.h, rect.w, rect.h);
    r.setScissor(rect.x, H - rect.y - rect.h, rect.w, rect.h);
    r.setScissorTest(true);
    r.render(this.flat, this.qcam);
    r.setScissorTest(false);
    r.setViewport(0, 0, r.domElement.width / dpr, H);
    r.setClearColor(new T.Color(this.m.m.cream), 1);
  }
}

/* ---- the lit stage, lit the way the client's established arm livery render is lit, the one filed with the job as
   arm livery A with cocoa caps: one big soft
   box above and in front to the left, a blush room that fills the shadows warm, a dark card off to the right so the
   steel shows its bands. The light comes mostly from the room; a weak key from the soft box's direction draws the soft
   shadow under the machine, and a contact pass darkens where parts meet, as a real machine is darker in its corners.
   Colours are left as lit, no film curve: the client's hex values are what a face square to the light shows. */
function studio(T) {
  const room = new T.Scene();
  const basic = (c) => new T.MeshBasicMaterial({ color: c, side: T.DoubleSide });
  const walls = new T.Mesh(new T.BoxGeometry(18, 9, 18), basic(new T.Color(0xc9aaa6)));
  walls.material.side = T.BackSide;
  walls.position.y = 4;
  room.add(walls);
  const floor = new T.Mesh(new T.PlaneGeometry(18, 18), basic(new T.Color(0x9c8a86)));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.49;
  room.add(floor);
  const card = (w, h, colour, at, aim) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), basic(colour));
    m.position.set(...at);
    m.lookAt(...aim);
    room.add(m);
  };
  card(6, 4, new T.Color(9, 8.8, 8.5), [-4, 6, 5], [0, 0, 0]);       // the soft box, above and in front to the left
  card(1.2, 5, new T.Color(3, 2.9, 2.8), [7, 3, -3], [0, 1, 0]);     // a strip behind right: the rim
  card(3, 5, new T.Color(0x2a1a1a), [6, 2.5, 5], [0, 1, 0]);         // the dark card off to the right
  return room;
}

const AO_F = `
uniform sampler2D tId, tDepth;
uniform vec2 halfSize;
uniform float near, far, radius, texel;
uniform vec3 kernel[16];
varying vec2 vUv;
vec3 dec(vec2 e){
  e = e * 2. - 1.;
  vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y));
  float t = max(-n.z, 0.);
  n.x += n.x >= 0. ? -t : t;
  n.y += n.y >= 0. ? -t : t;
  return normalize(n);
}
vec3 at(vec2 uv){ return vec3((uv * 2. - 1.) * halfSize, -(near + texture2D(tDepth, uv).x * (far - near))); }
void main(){
  if (texture2D(tDepth, vUv).x >= 1.) { gl_FragColor = vec4(1.); return; }
  vec3 p = at(vUv), n = dec(texture2D(tId, vUv).ba);
  vec2 cell = mod(floor(gl_FragCoord.xy), 4.);
  float turn = (cell.x + cell.y * 4.) / 16. * 6.2832;               // a 4 by 4 turn of the kernel, smoothed away after
  vec3 r = vec3(cos(turn), sin(turn), 0.);
  vec3 t = normalize(r - n * dot(r, n)), b = cross(n, t);
  float occ = 0.;
  for (int i = 0; i < 16; i++) {
    vec3 k = kernel[i];
    vec3 s = p + (t * k.x + b * k.y + n * k.z) * radius;
    vec2 uv = s.xy / halfSize * .5 + .5;
    // a sample off the edge of the view reads the edge's depth, which closes in a floor running away at the top:
    // the view knows nothing past its edge, so it counts as open
    if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) continue;
    float z = at(uv).z;
    // the allowance grows with a sample's size on the floor: a small view, a phone's slide, spans a centimetre a sample,
    // and a fixed 1.5 mm let the tilted floor shade itself in stripes (4 Dec)
    occ += step(s.z + .0015 + 1.5 * texel, z) * smoothstep(0., 1., radius / max(abs(p.z - z), 1e-4));
  }
  gl_FragColor = vec4(vec3(1. - occ / 16.), 1.);
}`;
const SOFT_F = `
uniform sampler2D tAo, tDepth;
uniform vec2 px;
uniform float near, far, strength;
varying vec2 vUv;
void main(){
  float z0 = texture2D(tDepth, vUv).x * (far - near), sum = 0., w = 0.;
  for (int j = -2; j < 2; j++) for (int i = -2; i < 2; i++) {
    vec2 uv = vUv + (vec2(float(i), float(j)) + .5) * px;
    float k = step(abs(texture2D(tDepth, uv).x * (far - near) - z0), .03);
    sum += texture2D(tAo, uv).r * k; w += k;
  }
  float ao = w > 0. ? sum / w : 1.;
  gl_FragColor = vec4(vec3(mix(1., ao, strength)), 1.);
}`;

export class Stage {
  constructor(machine, canvas, { exposure = 1, ao = 0.85, radius = 0.05 } = {}) {
    const T = machine.THREE;
    colours(T, "lit");
    this.T = T;
    this.m = machine;
    const r = (this.r = new T.WebGLRenderer({ canvas, antialias: true, alpha: false }));
    r.outputColorSpace = T.SRGBColorSpace;
    r.toneMapping = T.NoToneMapping;
    r.toneMappingExposure = exposure;
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.VSMShadowMap;
    // the shadow is drawn once a pose, in view(), not in every render: each frame renders the scene four times, two
    // passes for each of two views, and each drew the same soft shadow map again. 4 Dec, on an M4: 50 fps at 3440 by
    // 1190 and on a 2x laptop's 1512 by 982, then 60 at both, every pixel the same
    r.shadowMap.autoUpdate = false;
    r.autoClear = false;
    this.cream = new T.Color(machine.m.cream);
    const scene = machine.scene;
    const pm = new T.PMREMGenerator(r);
    scene.environment = pm.fromScene(studio(T), 0.03).texture;
    pm.dispose();
    for (const mat of new Set(machine.parts.flatMap(({ mesh }) => mesh.material))) mat.envMapIntensity = exposure;

    // the floor and the key, fitted to the machine as it stands at rest
    scene.updateMatrixWorld(true);
    const box = new T.Box3();
    for (const { mesh, p } of machine.parts) if (!p.food && mesh.visible) box.expandByObject(mesh);
    this.box = box;
    const c = box.getCenter(new T.Vector3()), size = box.getSize(new T.Vector3());
    const reach = size.length() / 2 + 0.3;
    const ground = new T.Mesh(new T.PlaneGeometry(reach * 6, reach * 6), new T.ShadowMaterial({ color: new T.Color(machine.m.cocoa), opacity: 0.22 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(c.x, box.min.y + 0.0005, c.z);
    ground.receiveShadow = true;
    scene.add(ground);
    const key = new T.DirectionalLight(0xffffff, 0.9 * exposure);
    key.position.copy(c).add(new T.Vector3(-4, 6, 5).normalize().multiplyScalar(reach * 3));
    key.target.position.copy(c);
    key.castShadow = true;
    const sc = key.shadow.camera;
    // the far plane past the floor's farthest corner from the key: three reaches to the machine and 4.3 more to a corner.
    // At six it crossed the floor as a hairline once the street glass widened the view (8 Dec)
    sc.left = sc.bottom = -reach; sc.right = sc.top = reach; sc.near = 0.1; sc.far = reach * 8;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.radius = 10;
    key.shadow.blurSamples = 16;
    key.shadow.bias = -0.0005;
    scene.add(key, key.target);
    this.key = key;

    // the contact pass: each part's facing and depth, then how much of the hemisphere above each point is closed in
    this.normalMat = new T.ShaderMaterial({ vertexShader: ID_V, fragmentShader: ID_F, side: T.DoubleSide });
    const kernel = [];
    for (let i = 0; i < 16; i += 1) {
      const a = (i * 2.399963) % (2 * Math.PI), z = 0.15 + 0.85 * ((i * 0.618034) % 1);
      const v = new T.Vector3(Math.cos(a) * Math.sqrt(1 - z * z), Math.sin(a) * Math.sqrt(1 - z * z), z);
      v.multiplyScalar(0.15 + 0.85 * ((i + 1) / 16) ** 2);
      kernel.push(v);
    }
    const sh = (frag, uniforms, extra = {}) => new T.ShaderMaterial({ vertexShader: QUAD_V, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...extra });
    this.aoMat = sh(AO_F, { tId: { value: null }, tDepth: { value: null }, halfSize: { value: new T.Vector2() },
      near: { value: 0.1 }, far: { value: 60 }, radius: { value: radius }, texel: { value: 0 }, kernel: { value: kernel } });
    this.softMat = sh(SOFT_F, { tAo: { value: null }, tDepth: { value: null }, px: { value: new T.Vector2() },
      near: { value: 0.1 }, far: { value: 60 }, strength: { value: ao } },
      { blending: T.MultiplyBlending, premultipliedAlpha: true, transparent: true });
    // cream round a circle view, written as the page's own hex: a shader's colour goes to the screen unconverted
    const page = new T.Color(machine.m.cream).convertLinearToSRGB();
    this.cornerMat = sh(`uniform vec3 cream; varying vec2 vUv;
      void main(){ vec2 q = vUv * 2. - 1.; if (dot(q, q) <= 1.) discard; gl_FragColor = vec4(cream, 1.); }`, { cream: { value: page } });
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.flat = new T.Scene();
    this.flat.add(this.quad);
    this.qcam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.targets = {};
  }

  size(w, h, dpr) {
    this.dpr = dpr;
    this.r.setPixelRatio(dpr);
    this.r.setSize(w, h, false);
    this.r.setScissorTest(false);
    this.r.setClearColor(this.cream, 1);
    this.r.clear();
  }

  // the contact pass works at one sample a CSS pixel and is smoothed up; made once a view size and kept
  set(key, w, h) {
    const T = this.T;
    let s = this.targets[key];
    if (s && s.w === w && s.h === h) return s;
    if (s) for (const t of [s.id, s.ao]) t.dispose();
    const opt = { minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false };
    s = { w, h, id: new T.WebGLRenderTarget(w, h, opt), ao: new T.WebGLRenderTarget(w, h, { ...opt, depthBuffer: false }) };
    s.id.depthTexture = new T.DepthTexture(w, h);
    this.targets[key] = s;
    return s;
  }

  // the hopper under a point given in CSS pixels from the canvas's top left, seen through a view's camera and rect
  hopperAt(camera, rect, x, y) {
    const T = this.T;
    const ndc = new T.Vector2(((x - rect.x) / rect.w) * 2 - 1, -((y - rect.y) / rect.h) * 2 + 1);
    if (Math.abs(ndc.x) > 1 || Math.abs(ndc.y) > 1) return null;
    this.caster ||= new T.Raycaster();
    this.caster.setFromCamera(ndc, camera);
    return this.m.hopperOn(this.caster.ray);
  }

  // one view into a rect of the canvas, in CSS pixels from its top left; a circle view paints the rect's corners cream
  view(camera, rect, key = "main", circle = false) {
    colours(this.T, "lit");
    const { r } = this;
    const scene = this.m.scene;
    if (this.m.moved) { r.shadowMap.needsUpdate = true; this.m.moved = false; }
    const s = this.set(key, Math.max(1, Math.round(rect.w)), Math.max(1, Math.round(rect.h)));
    scene.overrideMaterial = this.normalMat;
    r.setRenderTarget(s.id); r.setClearColor(0x000000, 0); r.clear(); r.render(scene, camera);
    scene.overrideMaterial = null;
    const u = this.aoMat.uniforms;
    u.tId.value = s.id.texture; u.tDepth.value = s.id.depthTexture;
    u.halfSize.value.set((camera.right - camera.left) / 2, (camera.top - camera.bottom) / 2);
    u.near.value = camera.near; u.far.value = camera.far; u.texel.value = (camera.right - camera.left) / s.w;
    this.quad.material = this.aoMat;
    r.setRenderTarget(s.ao); r.render(this.flat, this.qcam);

    r.setRenderTarget(null);
    const H = r.domElement.height / this.dpr;
    r.setViewport(rect.x, H - rect.y - rect.h, rect.w, rect.h);
    r.setScissor(rect.x, H - rect.y - rect.h, rect.w, rect.h);
    r.setScissorTest(true);
    r.setClearColor(this.cream, 1);
    r.clear();
    camera.layers.enable(GHOSTS);                      // the panes clear over the machine, out of the contact pass
    r.render(scene, camera);
    camera.layers.disable(GHOSTS);
    const v = this.softMat.uniforms;
    v.tAo.value = s.ao.texture; v.tDepth.value = s.id.depthTexture; v.px.value.set(1 / s.w, 1 / s.h);
    v.near.value = camera.near; v.far.value = camera.far;
    this.quad.material = this.softMat;
    r.render(this.flat, this.qcam);
    if (circle) { this.quad.material = this.cornerMat; r.render(this.flat, this.qcam); }
    r.setScissorTest(false);
  }
}

/* ---- the film's line, in CSS pixels, for a view shown `shown` CSS pixels wide. Freestyle draws a 2.6 line 6 px wide:
   measured on the film's own frames at 12 s, dark runs across every line of the main view and of the close view. */
const FREESTYLE = 6 / 2.6;
export function lineWidths(machine, view, shown) {
  const { line_px: lp, views } = machine.m;
  const k = FREESTYLE * shown / (view === "main" ? views.main : views.close);
  return { line: lp.machine * k, food: (view === "main" ? lp.food_main : lp.food_close) * k };
}

/* ---- a camera on a shot, looking along the film's line of sight, or the one given, unless it has been turned: yaw about
   the upright and pitch, in radians, added to the film's */
export function aimCamera(T, cam, machine, shot, aspect, turn = { yaw: 0, pitch: 0 }, sight = machine.m.look) {
  const [x, z, width, y = machine.m.cy] = shot;                // a point, so any side can aim at it
  const m = machine.m;
  let [lx, ly, lz] = sight;
  if (turn.yaw || turn.pitch) {
    const r = Math.hypot(lx, ly), yaw = Math.atan2(ly, lx) + turn.yaw;
    const pitch = Math.min(Math.max(Math.atan2(lz, r) + turn.pitch, -0.2), 1.45);
    lx = Math.cos(pitch) * Math.cos(yaw); ly = Math.cos(pitch) * Math.sin(yaw); lz = Math.sin(pitch);
  }
  const look = new T.Vector3(...B(lx, ly, lz)).normalize();
  const centre = new T.Vector3(...B(x, y, z));
  const f = look.clone().negate();
  const hint = Math.abs(f.y) < 0.9 ? new T.Vector3(0, 1, 0) : new T.Vector3(0, 0, -1);
  const right = f.clone().cross(hint).normalize();
  const up = right.clone().cross(f);
  cam.position.copy(centre).addScaledVector(look, 20);
  cam.up.copy(up);
  cam.lookAt(centre);
  cam.left = -width / 2; cam.right = width / 2;
  cam.top = width / 2 * aspect; cam.bottom = -width / 2 * aspect;
  cam.near = 0.1; cam.far = 60;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
}

/* ---- where the machine and the close view go in a box (Jesse, 4 Dec: "this is cut off"). A shot narrower than the
   box shows more line either side of it, and on this oblique view that line climbs out of the top and the bottom; so
   the whole machine is held, in the space the readings and the page's furniture leave it, and no window shape and no
   turn can cut a hopper or slide one under a reading. The close view, a circle as in the film, follows the taco so
   every portion is still seen falling large. The circle goes under the scale, beside it, or under the machine: the
   way that shows the machine largest, so long as the circle is large enough to watch a portion fall.
   In CSS pixels from the box's top left. steps, scale: the readings' rects {x0, y0, x1, y1}; floor: the line the
   page's furniture at the bottom starts at, less a gap; aspect: the machine's width over its height as the camera
   sees it; narrow: the readings stacked at the top of a small box; foot: the height the film's panel keeps under the
   circle on a phone. Returns { main: {x, y, w, h}, close: {x, y, d}, panel: the panel's top on a phone }. */
export function frame({ w, h, pad, gap, em, steps, scale, floor, aspect, narrow, foot = 0 }) {
  const dmax = Math.min(18.5 * em, w - 2 * pad), dmin = 0.75 * dmax, edge = 8;
  // the machine as large as it fits in a space, centred in it, kept off the space's edges by the line's own spill
  const fit = (x0, y0, x1, y1) => {
    const W = x1 - x0 - 2 * edge, H = y1 - y0 - 2 * edge;
    if (W < 40 || H < 40) return null;
    const mw = Math.min(W, H * aspect), mh = mw / aspect;
    return { x: x0 + (x1 - x0 - mw) / 2, y: y0 + (y1 - y0 - mh) / 2, w: mw, h: mh };
  };
  const ways = [];
  if (!narrow) {
    // under the scale
    const du = Math.min(scale.x1 - scale.x0, floor - scale.y1 - gap);
    ways.push({ main: fit(pad, steps.y1 + gap, scale.x0 - gap, floor), close: { x: (scale.x0 + scale.x1) / 2, y: scale.y1 + gap + du / 2, d: du } });
    // beside the scale, at its top, or under the steps where the steps reach that far
    let top = scale.y0, db = Math.min(dmax, floor - top);
    if (scale.x0 - gap - db < steps.x1 + gap) { top = steps.y1 + gap; db = Math.min(dmax, floor - top); }
    const left = scale.x0 - gap - db;
    ways.push({ main: fit(pad, steps.y1 + gap, left - gap, floor), close: { x: left + db / 2, y: top + db / 2, d: db } });
  }
  // under the machine, the two centred together in the space under the readings
  const top = Math.max(steps.y1, scale.y1) + gap, room = floor - top;
  const natural = (w - 2 * pad - 2 * edge) / aspect + 2 * edge;
  if (narrow) {
    // a phone (Jesse, 8 Dec: "Yes, make it bigger"; at 390 wide the circle at its least held the machine to 170 px):
    // the machine first, across the width inside the gutter, then the circle in what is left, then the film's panel,
    // the three centred together under the steps. A circle under 120 px shows no fall, so it goes
    const shelf = foot ? foot + gap : 0, mh = Math.max(0, Math.min(natural, room - shelf));
    let dn = Math.min(dmax, room - shelf - mh - gap);
    if (dn < 120) dn = 0;
    const y0 = top + (room - shelf - mh - (dn ? gap + dn : 0)) / 2, y1 = y0 + mh + (dn ? gap + dn : 0);
    return { main: fit(pad, y0, w - pad, y0 + mh) || { x: 0, y: 0, w, h }, close: dn ? { x: w / 2, y: y0 + mh + gap + dn / 2, d: dn } : null,
      panel: foot ? y1 + gap : null };
  }
  const dt = Math.min(dmax, Math.max(dmin, room - gap - natural));
  const mh = Math.min(natural, room - gap - dt), y0 = top + (room - mh - gap - dt) / 2;
  ways.push({ main: fit(pad, y0, w - pad, y0 + mh), close: { x: w / 2, y: y0 + mh + gap + dt / 2, d: dt } });
  // the machine's width, less as the circle falls short of its full size; a circle under 120 px shows no fall at all
  const ok = ways.filter((v) => v.main && v.close.d >= 120);
  const score = (v) => v.main.w * Math.min(1, v.close.d / dmax);
  if (ok.length) return ok.reduce((a, b) => (score(b) > score(a) ? b : a));
  // a box with no room for both: the machine alone, under the readings
  return { main: fit(pad, top, w - pad, floor) || { x: 0, y: 0, w, h }, close: null };
}

/* ---- what the camera can see of the machine: every part's box at five moments of the film, so the taco's run is
   inside it, and on the lit stage where each of those corners throws its shadow on the floor. A flat list of x, y, z.
   times: other moments, for one part of the film alone */
function bounds(mc, stage, times = [0, 0.25, 0.5, 0.75, 1].map((f) => mc.m.end * f)) {
  const T = mc.THREE, b = new T.Box3(), pts = [];
  for (const t of times) {
    mc.pose(t);
    mc.scene.updateMatrixWorld(true);
    for (const { mesh } of mc.parts) {
      if (!mesh.visible) continue;
      b.setFromObject(mesh);
      if (b.isEmpty()) continue;
      for (let i = 0; i < 8; i += 1) pts.push(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z);
    }
  }
  if (stage) {
    const d = stage.key.target.position.clone().sub(stage.key.position).normalize(), floor = stage.box.min.y;
    for (let i = 0, n = pts.length; i < n; i += 3) {
      const s = (floor - pts[i + 1]) / d.y;
      pts.push(pts[i] + d.x * s, floor, pts[i + 2] + d.z * s);
    }
  }
  return new Float32Array(pts);
}

// those points' spread across a camera's view, in its own metres
function spread(pts, cam) {
  const e = cam.matrixWorldInverse.elements;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < pts.length; i += 3) {
    const x = pts[i], y = pts[i + 1], z = pts[i + 2];
    const u = e[0] * x + e[4] * y + e[8] * z + e[12], v = e[1] * x + e[5] * y + e[9] * z + e[13];
    if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v;
  }
  return { x0, x1, y0, y1 };
}

/* ---- what a hopper's label says: its food, the portion a taco takes, how it is held, from the ingredient sheet; then,
   once the data carries the time line, the second on the clock the film's taco had that portion weighed, or that the
   film's taco passes it by (Jesse, 4 Dec: "time tooltips") */
export function hopperLabel(h, taco) {
  const words = [h.name, `${h.g} g a taco`, `Held at ${h.held}`];
  if (h.weighed === undefined) return words;
  return [...words, h.weighed === null ? `Not on the ${taco} taco` : `Weighed at ${h.weighed.toFixed(1)} s`];
}

/* ---- the sleeves' labels (Jesse, 4 Dec: "need the packaging"): the magazine, how many it holds and why it costs a taco
   no time; the sleeve in the cradle, its board, and that the scale is zeroed with it in place, so it weighs only food.
   Every figure is taqueria_line.py's. */
export function sleeveLabel(which, s) {
  return which === "stack"
    ? ["Sleeves", `${s.n} in the magazine`, "No time added: it drops during the press"]
    : ["Sleeve", "One taco a sleeve", `${s.g} g of ${s.gsm} gsm board`, "Tared on the scale as it lands"];
}

// the film's taco by its filling, as a reader says it: "pulled pork"
function filmTaco(m) {
  const key = m.scale && m.scale.film_taco[0];
  const s = (m.stations || []).find((st) => st.key === key);
  return s ? s.name.toLowerCase() : "";
}

/* ---- the readings over the model (Jesse, 4 Dec: "need the packaging and time tooltips and weigh faller please so its
   obvious how it works"), in the 3D film's own words and colours so the film and the model read the same: the six steps
   with the one playing marked and filling; the scale, with the clock for the whole taco, each portion's grams and the
   second it settled, and what is in the taco; and under the cradle the load cell's own reading, counting up as each
   portion lands, from the first portion until the taco is out. The films show a portion's weight only until the cradle
   moves on, a fraction of a second for a topping; this one stays with the cradle, so every landing can be seen. */
const READ_CSS = `
.live-read{position:absolute;inset:0;z-index:1;pointer-events:none;--pad:var(--gut,clamp(16px,2.4vw,48px));
  --pl:calc(var(--pad) + var(--cl,0px));--pr:calc(var(--pad) + var(--cr,0px));
  font-size:clamp(16px,1.05vw,30px);line-height:1.3;color:#3A1515;--mono-f:var(--mono,ui-monospace,Menlo,monospace)}
.live-read p{margin:0}
.live-read [hidden]{display:none!important}
.live-read .rd-lens{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible}
.live-read .rd-lens circle,.live-read .rd-lens line{fill:none;stroke:#3A1515}
.live-read .rd-steps{position:absolute;left:var(--pl);top:var(--pad);display:flex;flex-wrap:wrap;gap:.4em 1.4em;
  list-style:none;margin:0;padding:.7em 1.05em .55em;max-width:calc(100% - var(--pl) - var(--pr) - 20em);box-sizing:border-box;
  background:#FBF4ED;border-radius:14px;box-shadow:0 0 0 1px #EEE0DE}
.live-read .rd-steps li{position:relative;color:#8A6A62;white-space:nowrap;font-size:1.15em;padding-bottom:.35em}
.live-read .rd-steps b{font:500 max(16px,.72em)/1 var(--mono-f);letter-spacing:.04em;margin-right:.5em}
.live-read .rd-steps .on{color:#3A1515}
.live-read .rd-steps .on b{color:#BA4618}
.live-read .rd-steps .on::after{content:"";position:absolute;left:0;bottom:0;height:3px;width:calc(var(--u,0) * 100%);background:#BA4618}
.live-read .rd-scale{position:absolute;right:var(--pr);top:var(--pad);width:18.5em;box-sizing:border-box;padding:.85em 1.05em .9em;
  background:#FBF4ED;border-radius:14px;box-shadow:0 0 0 1px #EEE0DE}
.live-read .rd-head{display:flex;justify-content:space-between;align-items:baseline;gap:1em;padding-bottom:.5em;border-bottom:1px solid #3A1515}
.live-read .rd-head span{font:500 max(16px,.75em)/1 var(--mono-f);letter-spacing:.08em;text-transform:uppercase;color:#8A6A62;white-space:nowrap}
.live-read .rd-head b{font:500 1.8em/1 var(--mono-f);font-variant-numeric:tabular-nums;white-space:nowrap}
.live-read .rd-rows span,.live-read .rd-total span{white-space:nowrap}
.live-read .rd-rows{list-style:none;margin:.45em 0 0;padding:0}
.live-read .rd-rows li,.live-read .rd-total{display:grid;grid-template-columns:1fr 3.4em 4.6em;gap:.4em;align-items:baseline;line-height:1.6}
.live-read .rd-rows b,.live-read .rd-rows i,.live-read .rd-total b,.live-read .rd-total i{font:400 1em/1.6 var(--mono-f);font-style:normal;text-align:right;
  font-variant-numeric:tabular-nums;white-space:nowrap}
.live-read .rd-rows i,.live-read .rd-total i{font-size:max(16px,.85em);color:#5A3A34}
.live-read .rd-rows .off{color:#8A6A62}
.live-read .rd-rows .reading b{color:#BA4618}
.live-read .rd-total{margin-top:.35em;padding-top:.4em;border-top:1px solid #EEE0DE}
.live-read .rd-total.off{color:#8A6A62}
.live-read .rd-total.done b,.live-read .rd-total.done i{color:#BA4618}
.live-read .is-run{color:#3A1515}.live-read .is-off{color:#8A6A62}.live-read .is-done{color:#BA4618}
.live-read .rd-weigh{position:absolute;left:0;top:0;display:flex;align-items:center;will-change:transform}
.live-read .rd-weigh.left{flex-direction:row-reverse}
.live-read .rd-weigh::before{content:"";flex:none;width:10px;height:10px;border-radius:50%;background:#BA4618}
.live-read .rd-weigh i{flex:none;width:1.4em;height:2px;background:#BA4618}
.live-read .rd-weigh b{font:500 1.6em/1 var(--mono-f);font-variant-numeric:tabular-nums;padding:.3em .5em;border-radius:10px;
  background:#FBF4ED;box-shadow:0 0 0 1px #EEE0DE;white-space:nowrap}
.live-read .rd-weigh.reading b{color:#BA4618}
.live-read .rd-weigh.rim::before,.live-read .rd-weigh.rim i{display:none}
.live-read.narrow .rd-steps li:not(.on),.live-read.narrow .rd-rows,.live-read.narrow .rd-total{display:none}
.live-read.narrow .rd-scale{width:auto;right:auto;left:var(--pl);top:var(--below,calc(var(--pad) + 3em))}
.live-read.narrow .rd-steps{max-width:calc(100% - var(--pl) - var(--pr))}
.live-read.tight .rd-scale{left:auto;right:var(--pr);top:var(--pad)}
.live-read.tight .rd-head{padding-bottom:0;border-bottom:0}
.live-read.tight .rd-head span{display:none}
.live-read .rd-drop{position:absolute;right:var(--pr);top:var(--pad);width:18.5em}
.live-read .rd-size,.live-read .rd-card{box-sizing:border-box;padding:.85em 1.05em .9em;background:#FBF4ED;border-radius:14px;
  box-shadow:0 0 0 1px #EEE0DE}
.live-read .rd-size{visibility:hidden}
.live-read .rd-card{position:absolute;left:0;top:0;width:100%;opacity:0;transform:translateY(-.75em);transition:opacity .3s,transform .3s}
.live-read .rd-card.rd-on{opacity:1;transform:none}
.live-read.still .rd-card{transition:none}
.live-read .rd-lines{list-style:none;margin:0;padding:0}
.live-read .rd-lines li,.live-read .rd-out{display:grid;grid-template-columns:1fr 4.2em 3.4em;gap:.4em;align-items:baseline;line-height:1.6}
.live-read .rd-lines span,.live-read .rd-out span{white-space:nowrap}
.live-read .rd-lines b,.live-read .rd-lines i,.live-read .rd-out b,.live-read .rd-out i{font:400 1em/1.6 var(--mono-f);font-style:normal;
  text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.live-read .rd-lines .now b{color:#BA4618}
.live-read .rd-out{margin-top:.35em;padding-top:.4em;border-top:1px solid #3A1515}
.live-read .rd-out b,.live-read .rd-out i{color:#BA4618}
.live-read.narrow .rd-drop{right:var(--pr);left:var(--pl);margin:0 auto;top:var(--foot,var(--below,calc(var(--pad) + 3em)));width:min(18.5em,calc(100% - var(--pl) - var(--pr)))}
@media print{.live-read{display:none}}`;

function readings(box, mc, film = false, line = false) {
  const m = mc.m, tl = m.timeline;
  if (!document.getElementById("live-read-css")) {
    document.head.append(Object.assign(document.createElement("style"), { id: "live-read-css", textContent: READ_CSS }));
  }
  const el = (tag, cls, text) => Object.assign(document.createElement(tag), cls ? { className: cls } : {}, text ? { textContent: text } : {});
  const root = el("div", "live-read");
  root.setAttribute("aria-hidden", "true");
  const steps = el("ol", "rd-steps");
  const stepEls = tl.steps.map(([nm], j) => {
    const li = el("li");
    li.append(el("b", "", String(j + 1).padStart(2, "0")), nm);
    steps.append(li);
    return li;
  });
  // the steps in pages (Jesse, 4 Dec, the out stage: "both missing in the 3d animations"): the line's own six, then
  // from the taco out to the driver's door, so the bar never holds eleven at once. line: the line's six alone, for the
  // section film, which ends at the taco out
  const cut = tl.cut ?? Infinity, all = tl.steps.map((_, j) => j);
  const pages = [all.filter((j) => tl.steps[j][2] <= cut + 1e-6)];
  if (!line && pages[0].length < all.length) pages.push(all.filter((j) => j >= pages[0].length - 1));
  let shown = -1;
  const page = (t) => {
    const k = pages.length > 1 && t >= cut ? 1 : 0;
    if (k === shown) return false;
    shown = k;
    stepEls.forEach((li, j) => { li.hidden = !pages[k].includes(j); });
    return true;
  };
  page(0);
  const names = m.scale.film_taco.map((k) => (m.stations.find((s) => s.key === k) || { name: k }).name.split(",")[0]);
  // beside the steps, the scale and the reading under the cradle; in the film, the panel that drops in with each portion.
  // On a phone the load cell's reading sits on the close view's rim, where it covers none of the machine
  let lensAt = null, rimmed = false;
  const side = film ? dropPanel(el, m, names, root, pages.length > 1) : scalePanel(el, mc, names, () => (rimmed ? lensAt : undefined));
  const svg = (tag) => document.createElementNS("http://www.w3.org/2000/svg", tag);
  const lensSvg = svg("svg"), lensG = svg("g"), outline = svg("circle"), ringEl = svg("circle"), wire = svg("line");
  lensSvg.setAttribute("class", "rd-lens");
  lensG.append(ringEl, wire, outline);
  lensSvg.append(lensG);
  lensG.style.display = "none";
  let lensBox = null, clipL = 0;
  root.append(lensSvg, steps, side.box, ...side.more);
  box.append(root);
  // in the box's own pixels, which a transform on the box, such as a page's slow zoom on a slide, does not change
  const rel = (e) => ({ x0: e.offsetLeft, y0: e.offsetTop, x1: e.offsetLeft + e.offsetWidth, y1: e.offsetTop + e.offsetHeight });
  // the readings' own boxes and the close view's, in CSS pixels from the box's top left, for a label to keep off
  const blocks = () => [rel(steps), rel(side.box)].concat(lensBox ? [lensBox] : []);

  return {
    blocks,
    els: [steps, side.box],
    // the readings where they stand in this box, what frame() needs: a narrow box stacks the scale, its clock alone,
    // under the steps; a tight one, a phone's slide in the deck, puts the clock beside the step
    measure(w, tight = false) {
      const narrow = w < 760;
      root.classList.toggle("narrow", narrow);
      root.classList.toggle("tight", tight);
      rimmed = narrow;
      const st = rel(steps);
      if (narrow) root.style.setProperty("--below", `${(st.y1 + 8).toFixed(1)}px`);
      // the out stage's page has no panel, so its room goes to the machine and the circle (4 Dec: on a phone the whole
      // front stood 120 px wide under 250 px of empty room)
      const bare = film && shown === 1, em = parseFloat(getComputedStyle(root).fontSize);
      // on a phone the film's panel stands under the machine and the circle, where frame() puts it (8 Dec: kept under
      // the steps at its fullest, it left an empty band over the machine), so the steps alone stand over them; foot is
      // the room it keeps, its height at its fullest
      const low = narrow && film && !bare;
      const sc = bare || low ? { x0: w - st.x0, y0: st.y0, x1: w - st.x0, y1: st.y0 } : rel(side.box);
      // band: the foot of the readings as they stand through the film's drops, the steps and the panel counting one
      // portion; only the drop panel has one
      const band = bare ? st.y1 : side.row ? Math.max(st.y1, sc.y0 + side.row()) : Math.max(st.y1, sc.y1);
      return { steps: st, scale: sc, band, pad: st.x0 - clipL, em, gap: Math.round(Math.max(12, em * 0.6)), narrow,
        foot: low ? side.box.offsetHeight : 0 };
    },
    // the film's panel on a phone: its top, in the box's pixels, or null to leave it under the steps
    foot(y) {
      const v = y == null ? "" : `${y.toFixed(1)}px`;
      if (root.style.getPropertyValue("--foot") === v) return;
      if (v) root.style.setProperty("--foot", v);
      else root.style.removeProperty("--foot");
    },
    // the box's own pixels past the window's left and right edges, which the readings keep clear of: a deck's slide
    // opens at 106% and eases to its size over 9 s, and the scale stood 7 px past a 1512 window's edge as it did
    // (Jesse, 8 Dec). The machine is left to the zoom, as a picture is.
    clip(l, r) {
      clipL = l;
      const cl = `${l.toFixed(1)}px`, cr = `${r.toFixed(1)}px`;
      if (root.style.getPropertyValue("--cl") !== cl) root.style.setProperty("--cl", cl);
      if (root.style.getPropertyValue("--cr") !== cr) root.style.setProperty("--cr", cr);
    },
    // the close view's circle, the ring on the machine where it looks and the line between them, as the film draws them
    lens(c, ring) {
      lensAt = c;
      lensBox = c && { x0: c.x - c.d / 2, y0: c.y - c.d / 2, x1: c.x + c.d / 2, y1: c.y + c.d / 2 };
      lensG.style.display = c ? "" : "none";
      if (!c) return;
      const em = parseFloat(getComputedStyle(root).fontSize), fine = Math.max(1.5, em * 0.075).toFixed(2);
      const at = (e, a) => { for (const k in a) { const v = typeof a[k] === "number" ? a[k].toFixed(1) : a[k]; if (e.getAttribute(k) !== v) e.setAttribute(k, v); } };
      at(outline, { cx: c.x, cy: c.y, r: c.d / 2, "stroke-width": Math.max(2, em * 0.12).toFixed(2) });
      at(ringEl, { cx: ring.x, cy: ring.y, r: ring.r, "stroke-width": fine });
      const dx = c.x - ring.x, dy = c.y - ring.y, n = Math.hypot(dx, dy) || 1;
      at(wire, { x1: ring.x + dx / n * ring.r, y1: ring.y + dy / n * ring.r, x2: c.x - dx / n * c.d / 2, y2: c.y - dy / n * c.d / 2, "stroke-width": fine });
      wire.style.display = n > ring.r + c.d / 2 ? "" : "none";
    },
    // the page of steps for a moment; true when it turns, so the caller measures the band again
    page,
    update(t, cam, w, h) {
      const ours = pages[Math.max(shown, 0)], last = ours[ours.length - 1];
      tl.steps.forEach(([, a, b], j) => {
        const on = (a <= t && t < b) || (j === last && t >= b);
        stepEls[j].classList.toggle("on", on);
        if (on) stepEls[j].style.setProperty("--u", Math.min(Math.max((t - a) / (b - a), 0), 1).toFixed(3));
      });
      side.update(t, cam, w, h, blocks);
    },
  };
}

/* ---- the scale over the turnable model (Jesse, 8 Dec: "it stil ldoes not have the timer as per fall lioke 23 s for
   this much weight its just a long counter"): each fall timed on its own, as the film's panel times it. The head's
   clock starts from nothing as a portion starts to fall and stops as it is in the taco, then starts again for the next.
   Each row keeps its portion's grams and its own fall time. What is in the taco, and once the taco is out, the whole
   taco's time. Every second is the time line's, taqueria_line.drop() by way of the motion file, at the film's panel's
   two places, so one fall reads one number wherever it is shown. Under the cradle, the load cell's own reading.
   rim(): on a phone, the close view's circle the reading sits on, or null where there is none; undefined elsewhere */
function scalePanel(el, mc, names, rim = () => undefined) {
  const m = mc.m, tl = m.timeline;
  const scale = el("div", "rd-scale");
  const head = el("p", "rd-head");
  const clock = el("b");
  head.append(el("span", "", "On the scale"), clock);
  const rows = el("ol", "rd-rows");
  const rowEls = names.map((nm) => {
    const li = el("li"), g = el("b"), s = el("i");
    li.append(el("span", "", nm), g, s);
    rows.append(li);
    return { li, g, s };
  });
  const total = el("p", "rd-total");
  const sum = el("b"), whole = el("i");
  total.append(el("span", "", "In the taco"), sum, whole);
  scale.append(head, rows, total);
  const weigh = el("div", "rd-weigh");
  const reading = el("b");
  weigh.append(el("i"), reading);
  weigh.hidden = true;
  const [c0, c1] = tl.clock;
  // each portion's fall, the hopper starting to the portion in the taco, in the scale's own order
  const falls = m.scale.film_taco.map((k) => {
    const d = tl.drops.find(([key]) => key === k);
    if (!d) throw new Error(`no drop for ${k} in the time line`);
    return { a: d[1], b: d[2] };
  });
  const secs = (s) => `${s.toFixed(2)} s`;
  const set = (node, prop, v) => { if (node[prop] !== v) node[prop] = v; };
  const cell = new mc.THREE.Box3(), at = new mc.THREE.Vector3();
  return {
    box: scale,
    more: [weigh],
    update(t, cam, w, h, blocks) {
      const f = m.scale.frames[Math.min(Math.max(Math.round(t * m.fps), 0), m.frames - 1)];
      const stopped = t >= c1;
      // the fall the head times: the last to start, counting until it is in, then held until the next starts
      let n = -1;
      falls.forEach(({ a }, j) => { if (t >= a) n = j; });
      const now = n >= 0 ? falls[n] : null, falling = !!now && t < now.b;
      set(clock, "textContent", secs(now ? Math.min(t, now.b) - now.a : 0));
      set(clock, "className", !now ? "is-off" : falling ? "is-run" : "is-done");
      let grams = 0, any = false, live = false;
      f.rows.forEach(([, g, settled], j) => {
        const r = rowEls[j], { a, b } = falls[j], started = t >= a, landed = t >= b;
        if (g !== null) { grams += g; any = true; if (settled === null) live = true; }
        set(r.li, "className", !started ? "off" : !landed || settled === null ? "reading" : "");
        set(r.g, "textContent", g === null ? "" : `${Math.round(g)} g`);
        set(r.s, "textContent", started ? secs(Math.min(t, b) - a) : "");
      });
      set(sum, "textContent", `${Math.round(grams)} g`);
      set(whole, "textContent", stopped ? secs(c1 - c0) : "");
      set(total, "className", `rd-total${stopped ? " done" : any ? "" : " off"}`);
      // the load cell's reading, beside the cradle at the load cell's height, clear of the food falling above it, from
      // the step that brings the first portion until the taco is out: it reads nothing while the first portion falls and
      // jumps as it lands. On the right, or on the left where the right would run into a reading or off the box.
      const show = t >= tl.steps[2][1] && !stopped && mc.cell, c = rim();
      // on a phone it sits on the close view's circle, its foot on the circle's foot, so it covers none of the machine
      // and takes none of the room under the circle (8 Dec, 390 wide: "0 g" stood on the machine; 7 Dec, centred on the
      // rim it touched the page's hint); no dot and no line; without the circle it is not shown
      if (show && c !== undefined) {
        weigh.hidden = !c;
        if (c) {
          set(reading, "textContent", `${Math.round(grams)} g`);
          set(weigh, "className", `rd-weigh rim${live ? " reading" : ""}`);
          weigh.style.transform = `translate(${(c.x - weigh.offsetWidth / 2).toFixed(1)}px, ${(c.y + c.d / 2 - weigh.offsetHeight).toFixed(1)}px)`;
        }
      } else if (show) {
        cell.setFromObject(mc.cell.mesh).getCenter(at).project(cam);
        const x = (at.x + 1) / 2 * w, y = (1 - at.y) / 2 * h;
        const inside = x > 0 && x < w && y > 40 && y < h - 40;
        weigh.hidden = !inside;
        if (inside) {
          set(reading, "textContent", `${Math.round(grams)} g`);
          const r = { width: weigh.offsetWidth, height: weigh.offsetHeight }, half = r.height / 2;
          const hits = (x0, x1) => x1 > w - 12 || blocks().some((k) => x0 < k.x1 && x1 > k.x0 && y - half < k.y1 && y + half > k.y0);
          const left = hits(x - 5, x - 5 + r.width) && !hits(x + 5 - r.width, x + 5);
          set(weigh, "className", `rd-weigh${left ? " left" : ""}${live ? " reading" : ""}`);
          weigh.style.transform = left ? `translate(${(x + 5 - r.width).toFixed(1)}px, ${(y - half).toFixed(1)}px)`
            : `translate(${(x - 5).toFixed(1)}px, ${(y - half).toFixed(1)}px)`;
        }
      } else weigh.hidden = true;
    },
  };
}

/* ---- the film's panel (Jesse, 4 Dec: "the counter is supposed to be times for each ingridiant ddrop", then "will look
   better on a drop iin and out pannel in the page"). It drops in as a hopper starts, with the portion's name and its own
   drop time counting up from nothing, and its grams once the portion is in the taco. It drops out as the cradle moves
   on, held long enough after the landing for the grams to be read, and gone before the next hopper starts: a topping's
   cradle moves on 0.15 s after it lands. At the taco out it drops in once more with all six and the taco's own time and
   grams, and is gone before the film starts again. Every second and every gram is the time line's, taqueria_line.drop()
   by way of the motion file. Its room is the scale's, kept clear in the layout at its fullest, so it never covers the
   machine. Anyone who asks for less motion gets it in place, without the slide. */
function dropPanel(el, m, names, root, out = false) {
  const tl = m.timeline, [c0, c1] = tl.clock, grams = tl.drops.map(([k]) => m.scale.grams[k]), lineEnd = tl.cut ?? m.end;
  // the six and the total stand until 0.9 s after the line's end, where the film ends there; where it goes on to the
  // out stage they leave at the cut, with the line
  const gone = out ? lineEnd : lineEnd + 0.9;
  const total = grams.reduce((a, b) => a + b, 0);
  const HOLD = 0.7, CLEAR = 0.35;          // seconds: the grams on show at least; gone this long before the next drop
  const spans = tl.drops.map(([, a, b, on], n) => {
    const next = n + 1 < tl.drops.length ? tl.drops[n + 1][1] : c1;
    return { a, b, out: Math.min(Math.max(on, b + HOLD), next - CLEAR) };
  });
  const set = (node, prop, v) => { if (node[prop] !== v) node[prop] = v; };
  const secs = (s) => `${s.toFixed(2)} s`;
  const lines = () => {
    const ol = el("ol", "rd-lines"), out = el("p", "rd-out"), os = el("b"), og = el("i");
    const rows = names.map((nm) => {
      const li = el("li"), s = el("b"), g = el("i");
      li.append(el("span", "", nm), s, g);
      ol.append(li);
      return { li, s, g };
    });
    out.append(el("span", "", "Taco out"), os, og);
    return { ol, out, rows, os, og };
  };
  // the panel at its fullest, unseen, which keeps the room; and the one that drops in and out over it
  const box = el("div", "rd-drop"), size = el("div", "rd-size"), card = el("div", "rd-card"), full = lines(), live = lines();
  full.rows.forEach((r, j) => { r.s.textContent = secs(spans[j].b - spans[j].a); r.g.textContent = `${grams[j]} g`; });
  full.os.textContent = secs(c1 - c0);
  full.og.textContent = `${total} g`;
  size.append(full.ol, full.out);
  card.append(live.ol, live.out);
  box.append(size, card);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) root.classList.add("still");
  return {
    box,
    more: [],
    // the panel's height while it counts one portion, which is all it shows until the taco is out
    row() {
      const li = full.rows[0].li;
      return li.offsetTop + li.offsetHeight + parseFloat(getComputedStyle(size).paddingBottom);
    },
    update(t) {
      const n = spans.findIndex((s) => t >= s.a && t < s.out);
      const now = t >= c1 && t < gone ? "all" : n >= 0 ? n : null;
      card.classList.toggle("rd-on", now !== null);
      if (now === null) return;                      // the panel keeps its words while it drops out
      live.rows.forEach((r, j) => {
        const on = now === "all" || now === j;
        set(r.li, "hidden", !on);
        if (!on) return;
        const { a, b } = spans[j], landed = t >= b;
        set(r.li, "className", landed ? "" : "now");
        set(r.s, "textContent", secs(Math.min(Math.max(t - a, 0), b - a)));
        set(r.g, "textContent", landed ? `${grams[j]} g` : "");
      });
      set(live.out, "hidden", now !== "all");
      set(live.os, "textContent", secs(c1 - c0));
      set(live.og, "textContent", `${total} g`);
    },
  };
}

/* ---- only the drawing on screen runs: a quarter of its box in the window, or of the window when the box is taller.
   Both pages hold two models a slide apart, and a neighbour's edge always shows: the deck's next plate waits at 106%,
   34 px into the window at 3440 by 1190. On 4 Dec, with any edge counting, both drew every frame on both pages, 35 to
   42 fps on an M4. change(on) hears each time that turns. */
function watch(box, change) {
  const share = Array.from({ length: 21 }, (_, i) => i / 20);
  new IntersectionObserver(([e]) => {
    const room = Math.min(e.boundingClientRect.height, e.rootBounds ? e.rootBounds.height : innerHeight);
    change(e.isIntersecting && e.intersectionRect.height >= 0.25 * room);
  }, { threshold: share }).observe(box);
}

/* ---- the model on a page (Jesse, 3 Dec: "wtf happened to the 3d model", "get the animations in there"). It holds the
   whole machine in its box, with the film's close view on the taco beside it, plays the film's time line while it is
   on screen, turns when dragged, and names the hopper or the sleeve under the pointer or a tap; over it run the film's
   steps, its scale and the reading under the cradle. keep: the page's own furniture over the box's foot, the hint and
   any buttons, which the machine stays above. Anyone who asks for less motion gets it still, at the middle of the
   film. If the browser cannot draw it, the box keeps the picture it was given and the reason goes to the console: a
   page never shows a broken model.
   film: the film itself, in place of the film's mp4. It plays from the top each time it comes into view, the panel that
   drops in with each portion stands where the scale was, and nothing turns it or names a part; held still, it stands
   at the taco out with all six portions in its panel.
   Use: mountLive(box, { three, motion, parts, lit, food, print, blank }, { look, keep, film }) */
export async function mountLive(box, src, { look = "line", keep = [], film = false } = {}) {
  const canvas = document.createElement("canvas");
  canvas.className = "live-canvas";
  canvas.setAttribute("aria-hidden", "true");
  let m, paint;
  try {
    m = await loadMachine({ ...src, look });
    paint = look === "lit" ? new Stage(m, canvas) : new Painter(m, canvas);
  } catch (e) {
    console.warn("the live model will not draw here, so the picture stays", e);
    return null;
  }
  const T = m.THREE;
  box.append(canvas);
  box.classList.add("is-live");
  const tip = document.createElement("div");
  tip.className = "live-tip";
  tip.hidden = true;
  box.append(tip);
  // the steps, the scale and the reading under the cradle, where the data carries the time line
  // in the film, the panel that drops in with each portion in place of the scale, where the data carries the drops
  const run = film && !!(m.m.timeline && m.m.timeline.drops);
  const rd = m.m.timeline && m.m.scale ? readings(box, m, run) : null;

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cam = new T.OrthographicCamera(), near = new T.OrthographicCamera();
  const home = m.shot("main", 0);                              // the film's opening shot, the whole line
  // the film holds the line alone until the taco is out, then cuts to the whole front, the line on its counter and the
  // out stage to the driver's door (the builder and Jesse, 4 Dec): two framings, each held whole, and a hard cut between.
  // The turnable model shows the whole front all the time.
  const cut = run && m.m.timeline.cut, st = look === "lit" ? paint : null;
  if (cut) m.held = cut;
  const reach = (stage) => (cut ? [bounds(m, stage, [0, 0.25, 0.5, 0.75, 0.999].map((f) => f * cut)),
    bounds(m, stage, [0, 0.25, 0.5, 0.75, 1].map((f) => cut + f * (m.m.end - cut)))] : [bounds(m, stage)]);
  // on a phone the lit stage is framed on the machine alone and its shadow runs off the side (8 Dec, 390 wide: held
  // with its shadow, the machine stood 220 px wide and the doors did not read)
  const pts = reach(st), own = st ? reach(null) : pts;
  const turn = { yaw: 0, pitch: 0 };
  // held still, the film stands at the taco out with all six in its panel; the model at the middle of the film
  let t = still ? (run ? m.m.timeline.clock[1] + 0.5 : m.m.end / 2) : 0, w = 0, h = 0, rect = null, geo = null, lay = null, ext = null, laid = "";
  let seen = false, raf = 0, last = 0, drag = null;

  function fit() {
    w = box.clientWidth; h = box.clientHeight;
    if (!w || !h) return false;
    // at most about 8 million pixels drawn, so a 3440 screen at 2x stays smooth
    const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(8e6 / (w * h)));
    paint.size(w, h, dpr);
    rect = { x: 0, y: 0, w, h };
    place();
    return true;
  }
  // the readings as they stand, and the line the page's furniture at the bottom starts at: the hint, any buttons. The
  // furniture is measured on the screen and brought into the box's own pixels, so a zoom on the box does not move it.
  let seenAs = "";
  function place() {
    const pad = Math.min(48, Math.max(16, w * 0.024));
    const b = box.getBoundingClientRect(), sx = b.width / w || 1, sy = b.height / h || 1;
    if (rd) rd.clip(Math.max(0, -b.left / sx), Math.max(0, (b.right - document.documentElement.clientWidth) / sx));
    geo = rd ? rd.measure(w) : { steps: { x0: pad, y0: 0, x1: pad, y1: 0 }, scale: { x0: w - pad, y0: 0, x1: w - pad, y1: 0 },
      pad, em: 16, gap: 12, narrow: true };
    seenAs = `${b.width} ${b.height}`;
    geo.furniture = keep.map((e) => e && e.getBoundingClientRect()).filter((r) => r && r.width && r.left < b.right && r.right > b.left
      && r.top < b.bottom && r.bottom > b.top).map((r) => ({ x0: (r.left - b.left) / sx, y0: (r.top - b.top) / sy, x1: (r.right - b.left) / sx, y1: (r.bottom - b.top) / sy }));
    geo.floor = Math.min(h - geo.pad, ...geo.furniture.map((k) => k.y0 - geo.gap));
    // a short narrow box, a phone's slide in the deck, has no room under the stacked readings for the machine at its
    // width (4 Dec, 41 px left in a 390 by 220 slide): the clock goes up beside the step
    if (rd && geo.narrow && geo.floor - Math.max(geo.steps.y1, geo.scale.y1) - geo.gap < 0.4 * (w - 2 * geo.pad)) Object.assign(geo, rd.measure(w, true));
    lay = null;
  }
  function draw() {
    if (!rect) return;
    m.pose(t);
    // the whole machine, as turned, in the space frame() gives it; laid out again only when the box, its size on the
    // screen or the turn changes
    // the page of steps turns every frame it is due, even while the box changes size: a deck's slide eases from 106%
    // over 9 s, and on 8 Dec a phone's film held the line's page past the cut while it did
    const v = box.getBoundingClientRect(), paged = !!rd && rd.page(t);
    if (`${v.width} ${v.height}` !== seenAs || paged) place();
    // from the cut the film looks at the out stage from the tortilla end, as the drawing's section does
    const part = cut && t >= cut ? 1 : 0, phone = !!rd && geo.narrow, turned = `${turn.yaw} ${turn.pitch} ${part} ${phone}`;
    const sight = part && m.m.timeline.outLook || m.m.look;
    aimCamera(T, cam, m, home, 1, turn, sight);
    if (turned !== laid) { ext = spread((phone ? own : pts)[part], cam); laid = turned; lay = null; }
    if (!lay) {
      lay = rd ? frame({ w, h, ...geo, aspect: (ext.x1 - ext.x0) / (ext.y1 - ext.y0) })
        : { main: { x: geo.pad, y: geo.pad, w: w - 2 * geo.pad, h: geo.floor - geo.pad }, close: null };
      // the out stage's page has no panel, and the panel fading out at the cut stays where it stood
      if (rd && lay.panel != null) rd.foot(lay.panel);
    }
    const R = lay.main, k = Math.max((ext.x1 - ext.x0) / R.w, (ext.y1 - ext.y0) / R.h);     // metres a CSS pixel
    const ux = (ext.x0 + ext.x1) / 2, uy = (ext.y0 + ext.y1) / 2, rx = R.x + R.w / 2, ry = R.y + R.h / 2;
    cam.left = ux - rx * k; cam.right = ux + (w - rx) * k; cam.top = uy + ry * k; cam.bottom = uy - (h - ry) * k;
    cam.updateProjectionMatrix();
    if (look === "lit") paint.view(cam, rect);
    else paint.view("main", cam, rect, lineWidths(m, "main", home[2] / k));
    // the close view on the taco, in its circle, and the ring on the machine where it looks
    const c = lay.close;
    if (c) {
      const shot = m.shot("close", t), r = { x: c.x - c.d / 2, y: c.y - c.d / 2, w: c.d, h: c.d };
      aimCamera(T, near, m, shot, 1, turn, sight);
      if (look === "lit") paint.view(near, r, "close", true);
      else paint.view("close", near, r, { ...lineWidths(m, "close", c.d), circle: true });
      const p = new T.Vector3(...B(shot[0], shot[3] ?? m.m.cy, shot[1])).project(cam);
      rd.lens(c, { x: (p.x + 1) / 2 * w, y: (1 - p.y) / 2 * h, r: shot[2] / 2 / k });
    } else if (rd) rd.lens(null);
    if (rd) rd.update(t, cam, w, h);
  }
  function tick(now) {
    raf = 0;
    if (!seen) return;
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
    last = now;
    if (!still) t = (t + dt) % (m.m.end + 1.5);                 // a breath at the end before the next taco
    draw();
    if (!still) raf = requestAnimationFrame(tick);
  }
  const wake = () => { if (seen && !raf) { last = 0; raf = requestAnimationFrame(tick); } };

  new ResizeObserver(() => { if (fit()) draw(); }).observe(box);
  // the readings and the furniture change size when their type arrives, which can be after fonts.ready: the mono type
  // is asked for only once the readings draw. On 4 Dec at 3440 by 1440 the scale grew 31 px after the layout and the
  // close view sat under it.
  const sized = new ResizeObserver(() => { if (rect) { place(); draw(); } });
  for (const e of [...(rd ? rd.els : []), ...keep]) if (e) sized.observe(e);
  // the film goes back to its first frame as it leaves, so it comes back in on it
  watch(box, (on) => {
    const was = seen;
    seen = on;
    if (was && !seen && run && !still) { t = 0; draw(); }
    if (seen) wake();
  });

  // to look at a moment: the page's tests and its stills
  const seek = (s) => { t = s; draw(); };
  // the film is watched, not handled: nothing turns it and nothing names a part under the pointer
  if (run) {
    canvas.style.cursor = "default";
    if (fit()) draw();
    return { machine: m, turn, seek, get t() { return t; } };
  }

  // the hopper or the sleeve under a point in the box, and its label
  const caster = new T.Raycaster();
  function label(x, y) {
    const c = lay && lay.close;
    if (c && Math.hypot(x - c.x, y - c.y) < c.d / 2) caster.setFromCamera(new T.Vector2((x - c.x) / c.d * 2, -(y - c.y) / c.d * 2), near);
    else caster.setFromCamera(new T.Vector2((x / w) * 2 - 1, -(y / h) * 2 + 1), cam);
    const words = m.labelOn(caster.ray);
    if (!words) { tip.hidden = true; box.style.cursor = ""; return; }
    const [name, ...facts] = words;
    tip.replaceChildren(Object.assign(document.createElement("b"), { textContent: name }),
      ...facts.map((f) => Object.assign(document.createElement("span"), { textContent: f })));
    tip.hidden = false;
    // its width measured from the box's left edge, where it has the whole box to take, and never wider than the box: on
    // a phone a long fact wraps instead of running off the side (4 Dec, 420 px of label in a 390 px box)
    tip.style.left = "0px";
    tip.style.maxWidth = `${w - 24}px`;
    tip.style.whiteSpace = "normal";
    const r = { width: tip.offsetWidth, height: tip.offsetHeight };
    // above the point and to its right, else below it, else to its left; for a point inside the close view, beside or
    // under the circle; the first spot clear of the readings, the circle and the page's furniture, else the one that
    // covers least of them
    // the page's own furniture counts far more than a reading: on a phone's slide there is no clear spot (4 Dec, 132 px
    // between the readings and the hint for a 133 px label), and a passing label may cover the step, never the page's hint
    const blocks = (rd ? rd.blocks().map((k) => ({ ...k, cost: 1 })) : []).concat(geo.furniture.map((k) => ({ ...k, cost: 1000 })));
    const inside = blocks.filter((k) => x >= k.x0 && x <= k.x1 && y >= k.y0 && y <= k.y1);
    const spots = [[x + 20, y - r.height - 20], [x + 20, y + 28], [x - r.width - 20, y - r.height - 20], [x - r.width - 20, y + 28],
      ...inside.flatMap((k) => [[k.x0 - r.width - 20, y - r.height / 2], [x - r.width / 2, k.y1 + 20], [k.x1 + 20, y - r.height / 2]])]
      .map(([l, tp]) => [Math.max(12, Math.min(l, w - r.width - 12)), Math.max(12, Math.min(tp, h - r.height - 12))]);
    const cover = ([l, tp]) => blocks.reduce((sum, k) => sum + k.cost * Math.max(0, Math.min(l + r.width, k.x1) - Math.max(l, k.x0))
      * Math.max(0, Math.min(tp + r.height, k.y1) - Math.max(tp, k.y0)), 0);
    const [l, tp] = spots.reduce((a, c) => (cover(c) < cover(a) ? c : a));
    tip.style.left = l + "px";
    tip.style.top = tp + "px";
    box.style.cursor = "pointer";
  }
  const at = (e) => { const b = box.getBoundingClientRect(); return [(e.clientX - b.left) * w / b.width, (e.clientY - b.top) * h / b.height]; };
  canvas.addEventListener("pointerdown", (e) => {
    drag = { x: e.clientX, y: e.clientY, yaw: turn.yaw, pitch: turn.pitch, moved: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) { if (e.pointerType === "mouse") label(...at(e)); return; }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    drag.moved = true;
    tip.hidden = true;
    turn.yaw = drag.yaw - (dx / w) * Math.PI;
    turn.pitch = Math.max(-0.5, Math.min(0.8, drag.pitch + (dy / h) * 1.5));
    if (still) draw();
  });
  const end = (e) => { if (drag && !drag.moved) label(...at(e)); drag = null; };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", () => { drag = null; });
  canvas.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse" && !drag) tip.hidden = true; });
  canvas.addEventListener("dblclick", () => { turn.yaw = 0; turn.pitch = 0; if (still) draw(); });
  if (fit()) draw();
  return { machine: m, turn, seek, get t() { return t; } };
}

/* ---- the section film on a page (Jesse, 4 Dec: "Keep it moving"): the line cut through the middle, one taco across
   it, drawn from taqueria-section.json at the window's own shape, as taqueria_film.py draws it. The camera keeps the
   film's moves, wide, in on the tortilla, the meat and the onion, following the taco, then wide again, and each shot
   holds its subject whole in the room the steps and the panel leave it, beside the panel or under it, whichever shows
   it larger. The steps and the panel are the 3D film's own, on the same seconds and grams. It plays from the top each
   time it comes into view; held still, it stands at the taco out with all six in its panel. If the data cannot be had
   or the browser cannot draw, the box keeps the picture it was given and the reason goes to the console.
   Use: mountSection(box, { motion, section }) */
export async function mountSection(box, src) {
  const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
  let m, sec;
  try {
    if (!ctx) throw new Error("no 2D canvas");
    [m, sec] = await Promise.all([src.motion, src.section].map((u) => fetch(u).then((r) => {
      if (!r.ok) throw new Error(`${u} ${r.status}`);
      return r.json();
    })));
  } catch (e) {
    console.warn("the section film will not draw here, so the picture stays", e);
    return null;
  }
  canvas.className = "live-canvas";
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cursor = "default";
  box.append(canvas);
  box.classList.add("is-live");
  const rd = readings(box, { m }, true, true);
  const end = m.timeline.cut ?? m.end;                           // the section film ends at the taco out, its own end
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b), mix = (a, b, u) => a + (b - a) * u, smooth = (u) => u * u * (3 - 2 * u);
  const last = sec.frames.length - 1;
  let t = still ? m.timeline.clock[1] + 0.5 : 0, w = 0, h = 0, dpr = 1, geo = null, shown = "", seen = false, raf = 0, then = 0;

  function fit() {
    w = box.clientWidth; h = box.clientHeight;
    if (!w || !h) return false;
    dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(8e6 / (w * h)));
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    place();
    return true;
  }
  // the readings as they stand; a short narrow box puts the clock beside the step, as the 3D film does
  function place() {
    geo = rd.measure(w);
    geo.floor = h - geo.pad;
    if (geo.narrow && geo.floor - Math.max(geo.steps.y1, geo.scale.y1) - geo.gap < 0.4 * (w - 2 * geo.pad)) Object.assign(geo, rd.measure(w, true));
    rd.foot(geo.foot ? h - geo.pad - geo.foot : null);
    shown = "";
  }
  // the film plays under the readings' band and never behind it (the peer, 4 Dec, from Jesse's "the timer cuts the
  // machine off"): the band is cream, and the line fades into it over its edge, so a hopper's top leaving the picture
  // there reads as the frame. On a phone the band holds the steps, and the panel stands at the box's foot, the line
  // fading the same way into a cream band over it: base, where that band starts; floor, the foot of the shots' room
  function under() {
    const { gap, em, steps, scale, band, narrow, pad, foot } = geo, fade = Math.round(Math.max(gap, em));
    const edge = narrow ? Math.max(steps.y1, scale.y1) : band, base = foot ? h - pad - foot - gap : h;
    return { edge, top: edge + fade, base, floor: foot ? base - fade : geo.floor };
  }
  // a shot's subject, in metres, as large as it fits whole under the band: across the full width for the close views,
  // since the panel counting one portion sits in the band; the wide view keeps the panel's column clear for the six
  // lines it ends on, or sits under the panel whole. Where that would show cream past an end of the line, the shot
  // slides along the line, as far as its subject stays whole: at 3440 by 1190 the tortilla, centred, left a third of
  // the window empty before the line began
  function view(S, wide) {
    const { pad, gap, steps, scale, narrow } = geo, ways = [], [L0, , L1] = sec.subjects.wide, { top, floor } = under();
    if (narrow) ways.push([pad, top, w - pad, floor]);
    else if (wide) ways.push([pad, top, scale.x0 - gap, floor], [pad, Math.max(top, steps.y1 + gap, scale.y1 + gap), w - pad, floor]);
    else ways.push([pad, top, w - pad, floor]);
    let best = null;
    for (const [x0, y0, x1, y1] of ways) {
      if (x1 - x0 < 40 || y1 - y0 < 40) continue;
      const s = Math.min((x1 - x0) / (S[2] - S[0]), (y1 - y0) / (S[3] - S[1]));
      if (best && s <= best.s) continue;
      const wx = (S[0] + S[2]) / 2, X = (x) => (x0 + x1) / 2 + (x - wx) * s;
      let sx = (x0 + x1) / 2;
      if (X(L0) > x0 && X(L1) > x1) sx -= Math.min(X(L0) - x0, X(S[0]) - x0);
      else if (X(L1) < x1 && X(L0) < x0) sx += Math.min(x1 - X(L1), x1 - X(S[2]));
      best = { s, wx, wz: (S[1] + S[3]) / 2, sx, sy: (y0 + y1) / 2 };
    }
    return best || { s: Math.min(w / (S[2] - S[0]), h / (S[3] - S[1])), wx: (S[0] + S[2]) / 2, wz: (S[1] + S[3]) / 2, sx: w / 2, sy: h / 2 };
  }
  function subject(name, i) {
    const S = sec.subjects[name];
    if (name !== "follow") return S;
    const x = clamp(sec.cradle.x[i], ...sec.cradle.keep);
    return [x + S[0], S[1], x + S[2], S[3]];
  }
  // taqueria_film.camera(): held between keys of one shot, eased between two, the zoom eased on a log scale
  function camera(i) {
    const K = sec.shots, at = i / sec.fps;
    let k = 0;
    for (let j = 0; j < K.length; j += 1) if (at >= K[j][0]) k = j;
    const a = view(subject(K[k][1], i), K[k][1] === "wide");
    if (k === K.length - 1) return a;
    const b = view(subject(K[k + 1][1], i), K[k + 1][1] === "wide"), u = K[k][1] === K[k + 1][1] ? 0 : smooth(clamp((at - K[k][0]) / (K[k + 1][0] - K[k][0]), 0, 1));
    return { s: Math.exp(mix(Math.log(a.s), Math.log(b.s), u)), wx: mix(a.wx, b.wx, u), wz: mix(a.wz, b.wz, u), sx: mix(a.sx, b.sx, u), sy: mix(a.sy, b.sy, u) };
  }
  // one frame of the film: its shapes in order, a line as wide as the film's at 1920 across, scaled with the window
  function paint(i) {
    const v = camera(i), k = clamp(w / 1920, 0.75, 1.8), col = sec.colours;
    const X = (x) => v.sx + (x - v.wx) * v.s, Y = (z) => v.sy - (z - v.wz) * v.s;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = sec.ground;
    ctx.fillRect(0, 0, w, h);
    const runs = sec.frames[i];
    for (let r = 0; r < runs.length; r += 2) {
      for (let j = runs[r]; j < runs[r] + runs[r + 1]; j += 1) {
        const op = sec.ops[j], [kind, fill, stroke, width, dashed] = op;
        ctx.beginPath();
        if (kind === 2) ctx.arc(X(op[5]), Y(op[6]), op[7] * v.s, 0, 2 * Math.PI);
        else {
          ctx.moveTo(X(op[5]), Y(op[6]));
          for (let q = 7; q < op.length; q += 2) ctx.lineTo(X(op[q]), Y(op[q + 1]));
          if (kind === 0) ctx.closePath();
        }
        ctx.setLineDash(dashed ? [5 * k, 4 * k] : []);
        if (kind === 3 || kind === 4) {
          // a tortilla, its own thickness with an edge; a sleeve's board, drawn thicker than life with an edge
          const inner = kind === 3 ? sec.tortilla_t * v.s : width * k, edge = inner + (kind === 3 ? width : 2.4) * k;
          ctx.lineJoin = "round"; ctx.lineCap = kind === 3 ? "round" : "butt";
          ctx.strokeStyle = col[stroke]; ctx.lineWidth = edge; ctx.stroke();
          ctx.strokeStyle = col[fill]; ctx.lineWidth = inner; ctx.stroke();
          continue;
        }
        ctx.lineJoin = "miter"; ctx.lineCap = "butt";
        if (fill >= 0) { ctx.fillStyle = col[fill]; ctx.fill(); }
        if (stroke >= 0) { ctx.strokeStyle = col[stroke]; ctx.lineWidth = width * k; ctx.stroke(); }
      }
    }
    // the band: cream down to its edge, then the line fading in to where the shots begin; on a phone the same at the
    // foot, over the panel
    const { edge, top, base, floor } = under(), fade = ctx.createLinearGradient(0, edge, 0, top);
    fade.addColorStop(0, sec.ground);
    fade.addColorStop(1, `${sec.ground}00`);
    ctx.setLineDash([]);
    ctx.fillStyle = sec.ground;
    ctx.fillRect(0, 0, w, edge);
    ctx.fillStyle = fade;
    ctx.fillRect(0, edge, w, top - edge);
    if (base < h) {
      const rise = ctx.createLinearGradient(0, base, 0, floor);
      rise.addColorStop(0, sec.ground);
      rise.addColorStop(1, `${sec.ground}00`);
      ctx.fillStyle = sec.ground;
      ctx.fillRect(0, base, w, h - base);
      ctx.fillStyle = rise;
      ctx.fillRect(0, floor, w, base - floor);
    }
  }
  // the picture moves as one at the film's own frames; the panel counts on the clock
  function draw() {
    if (!geo) return;
    const i = Math.min(Math.round(t * sec.fps), last), key = `${i} ${w} ${h}`;
    if (key !== shown) { paint(i); shown = key; }
    rd.update(t);
  }
  function tick(now) {
    raf = 0;
    if (!seen) return;
    const dt = then ? Math.min((now - then) / 1000, 0.1) : 0;
    then = now;
    if (!still) t = (t + dt) % (end + 1.5);                       // a breath at the end before the next taco
    draw();
    if (!still) raf = requestAnimationFrame(tick);
  }
  const wake = () => { if (seen && !raf) { then = 0; raf = requestAnimationFrame(tick); } };
  new ResizeObserver(() => { if (fit()) draw(); }).observe(box);
  // the readings change size when their type arrives, which can be after fonts.ready
  const sized = new ResizeObserver(() => { if (geo) { place(); draw(); } });
  for (const e of rd.els) sized.observe(e);
  watch(box, (on) => {
    const was = seen;
    seen = on;
    if (was && !seen && !still) { t = 0; draw(); }
    if (seen) wake();
  });
  if (fit()) draw();
  // to look at a moment: the page's tests and the pack's recording
  return { m, seek: (s) => { t = s; draw(); }, get t() { return t; } };
}
