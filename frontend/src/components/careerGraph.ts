// The 3D network behind components/Career.tsx: jobs, the systems built there,
// and the technologies that link them across the years. Scrolling flies from
// job to job; the reader can also drag it and point at a node. It moves only
// around an interaction and comes to rest a few seconds later.
import {
  AdditiveBlending,
  AmbientLight,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Fog,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NormalBlending,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
  WebGLRenderer,
} from "three";

export interface GraphJob {
  label: string;
  systems: { name: string; tech: string[] }[];
}

export interface CareerGraph {
  // -1 = overview before the first job, n = job n, above the last = overview.
  setProgress: (p: number) => void;
  setActive: (visible: boolean) => void;
  resize: () => void;
  recolor: () => void;
  dispose: () => void;
}

type Kind = "job" | "system" | "tech";
interface GraphNode {
  kind: Kind;
  name: string;
  jobs: Set<number>;
  links: Set<number>;
  at: Vector3;
  size: number;
}

const REST_AFTER = 4500;
const SIZE: Record<Kind, number> = { job: 0.34, system: 0.18, tech: 0.105 };
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// Same picture for every visitor.
const random = (() => {
  let seed = 20060401;
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
})();

function layout(jobs: GraphJob[]) {
  const nodes: GraphNode[] = [];
  const edges: [number, number][] = [];
  const add = (kind: Kind, name: string, near: Vector3) => {
    const jitter = new Vector3(random() - 0.5, random() - 0.5, random() - 0.5);
    nodes.push({ kind, name, jobs: new Set(), links: new Set(), at: near.clone().add(jitter), size: SIZE[kind] });
    return nodes.length - 1;
  };
  const link = (a: number, b: number) => {
    if (nodes[a].links.has(b)) return;
    nodes[a].links.add(b);
    nodes[b].links.add(a);
    edges.push([a, b]);
  };

  const homes = jobs.map((_, k) => {
    const angle = (k / jobs.length) * Math.PI * 2;
    return new Vector3(Math.sin(angle) * 3.5, (k - (jobs.length - 1) / 2) * 0.95, Math.cos(angle) * 3.5);
  });
  const techs = new Map<string, number>();
  let previous = -1;
  jobs.forEach((job, k) => {
    const j = add("job", job.label, homes[k]);
    nodes[j].jobs.add(k);
    if (previous >= 0) link(previous, j);
    previous = j;
    job.systems.forEach(({ name, tech }) => {
      const s = add("system", name, homes[k].clone().multiplyScalar(1.25));
      nodes[s].jobs.add(k);
      link(j, s);
      tech.forEach((t) => {
        if (!techs.has(t)) techs.set(t, add("tech", t, homes[k].clone().multiplyScalar(1.1)));
        const n = techs.get(t)!;
        nodes[n].jobs.add(k);
        link(s, n);
      });
    });
  });
  nodes.forEach((n) => {
    if (n.kind === "tech") n.size += Math.min(n.links.size, 7) * 0.014;
  });

  // Plain force layout: nodes push each other away, links pull, jobs stay near home.
  const push = nodes.map(() => new Vector3());
  const d = new Vector3();
  for (let step = 0; step < 320; step++) {
    const heat = 0.09 * (1 - step / 320) + 0.01;
    push.forEach((v) => v.set(0, 0, 0));
    for (let a = 0; a < nodes.length; a++) {
      for (let b = a + 1; b < nodes.length; b++) {
        d.subVectors(nodes[a].at, nodes[b].at);
        const far = Math.max(d.length(), 0.15);
        d.multiplyScalar(1.5 / (far * far * far));
        push[a].add(d);
        push[b].sub(d);
      }
    }
    edges.forEach(([a, b]) => {
      d.subVectors(nodes[b].at, nodes[a].at);
      const far = Math.max(d.length(), 0.01);
      const jobsOnly = nodes[a].kind === "job" && nodes[b].kind === "job";
      d.multiplyScalar(((far - (jobsOnly ? 3.8 : 1.35)) / far) * (jobsOnly ? 0.3 : 1.5));
      push[a].add(d);
      push[b].sub(d);
    });
    let jobIndex = 0;
    nodes.forEach((n, i) => {
      if (n.kind === "job") push[i].add(d.subVectors(homes[jobIndex++], n.at).multiplyScalar(3));
      else push[i].addScaledVector(n.at, -0.12);
      push[i].clampLength(0, 4);
      n.at.addScaledVector(push[i], heat);
    });
  }
  return { nodes, edges };
}

const glowTexture = () => {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,0.9)");
  r.addColorStop(0.35, "rgba(255,255,255,0.28)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
};

export function createCareerGraph(canvas: HTMLCanvasElement, layer: HTMLElement, jobs: GraphJob[]): CareerGraph {
  const { nodes, edges } = layout(jobs);
  const last = jobs.length - 1;
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new Scene();
  const fog = new Fog(0x000000, 6, 24);
  scene.fog = fog;
  const camera = new PerspectiveCamera(42, 1, 0.1, 100);
  const light = new DirectionalLight(0xffffff, 1.9);
  camera.add(light);
  light.position.set(-2, 4, 3);
  scene.add(new AmbientLight(0xffffff, 1.7), camera);
  const world = new Group();
  scene.add(world);

  const ball = new SphereGeometry(1, 24, 18);
  const rod = new CylinderGeometry(1, 1, 1, 6, 1, true);
  const texture = glowTexture();
  const up = new Vector3(0, 1, 0);
  const tmp = new Vector3();

  const dots = nodes.map((node) => {
    const material = new MeshStandardMaterial({ roughness: 0.38 });
    const mesh = new Mesh(ball, material);
    mesh.position.copy(node.at);
    const halo = new Sprite(new SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
    halo.position.copy(node.at);
    world.add(mesh, halo);
    const label = document.createElement("span");
    label.className = `career-label ${node.kind}`;
    label.textContent = node.name;
    layer.appendChild(label);
    return { node, mesh, material, halo, label, glow: 0, w: 0, h: 0 };
  });
  const lines = edges.map(([a, b]) => {
    const material = new MeshBasicMaterial();
    const mesh = new Mesh(rod, material);
    const from = nodes[a].at;
    const to = nodes[b].at;
    const length = tmp.subVectors(to, from).length();
    mesh.quaternion.setFromUnitVectors(up, tmp.normalize());
    mesh.position.lerpVectors(from, to, 0.5);
    mesh.scale.set(0.01, length, 0.01);
    world.add(mesh);
    return { a, b, mesh, material, glow: 0 };
  });
  // Small signals that travel along the lit links.
  const sparkMaterial = new MeshBasicMaterial();
  const sparks = Array.from({ length: 16 }, (_, i) => {
    const mesh = new Mesh(ball, sparkMaterial);
    mesh.scale.setScalar(0.05);
    mesh.visible = false;
    world.add(mesh);
    return { mesh, offset: i * 0.37, pick: i };
  });

  const centers = jobs.map((_, k) => {
    const own = nodes.filter((n) => n.kind !== "tech" && n.jobs.has(k));
    return own.reduce((sum, n) => sum.add(n.at), new Vector3()).divideScalar(own.length);
  });
  // Distance at which a job and all its systems fit into view.
  const reaches = centers.map((c, k) =>
    Math.max(...nodes.filter((n) => n.kind !== "tech" && n.jobs.has(k)).map((n) => n.at.distanceTo(c))),
  );
  const fits = reaches.map((r) => clamp(r * 2.75 + 1.4, 6, 13));
  const middle = nodes.reduce((sum, n) => sum.add(n.at), new Vector3()).divideScalar(nodes.length);
  const whole = Math.max(...nodes.map((n) => n.at.distanceTo(middle))) * 2.5;
  // One steady turn around the network, a fifth per job.
  const yaws = centers.map((_, k) => (k / jobs.length) * Math.PI * 2);

  const paint = {
    back: new Color(),
    line: new Color(),
    job: new Color(),
    system: new Color(),
    tech: new Color(),
  };
  let dark = true;
  let width = 0;
  let height = 0;
  let target = -1;
  let current = -1;
  let spin = 0;
  let spinSpeed = 0;
  let tilt = 0;
  let hovered = -1;
  let visible = false;
  let frame = 0;
  let wake = 0;
  let before = 0;
  const eye = new Vector3();
  const look = new Vector3();
  const screen = new Vector3();

  const request = () => {
    if (!frame && visible) frame = requestAnimationFrame(tick);
  };
  const stir = () => {
    wake = performance.now();
    request();
  };

  function tick(now: number) {
    frame = 0;
    if (!visible) return;
    const dt = Math.min((now - before) / 1000, 0.05);
    before = now;
    const awake = clamp((wake + REST_AFTER - now) / 1200);
    current += (target - current) * (1 - Math.exp(-dt * 7));
    if (!drag) {
      spin += spinSpeed * dt + 0.09 * awake * dt * (hovered < 0 ? 1 : 0);
      spinSpeed *= Math.exp(-dt * 3);
    }
    const settling = draw(now / 1000, dt, awake);
    if (awake > 0 || settling || drag || Math.abs(target - current) > 0.001) request();
  }

  function draw(time: number, dt: number, awake: number) {
    const p = current;
    const out = Math.max(smooth(clamp(-p)), smooth(clamp((p - last) / 0.6)));
    const at = clamp(p, 0, last);
    const k = Math.min(Math.floor(at), Math.max(last - 1, 0));
    const t = smooth(at - k);
    look.lerpVectors(centers[k], centers[Math.min(k + 1, last)], t).lerp(middle, out);
    look.y -= 0.25;
    const slim = Math.max(1, 1.02 / (width / Math.max(height, 1)));
    const yaw = mix(yaws[k], yaws[Math.min(k + 1, last)], t) + Math.min(p, 0) * 0.8 + Math.max(p - last, 0) * 0.8 + spin;
    const distance = mix(mix(fits[k], fits[Math.min(k + 1, last)], t), whole, out) * slim;
    eye.set(Math.sin(yaw), 0.2 + tilt, Math.cos(yaw)).normalize().multiplyScalar(distance).add(look);
    camera.position.copy(eye);
    camera.lookAt(look);
    fog.near = distance * 0.85;
    fog.far = distance + mix(8.5, 13, out);

    let moving = false;
    const step = 1 - Math.exp(-dt * 8);
    const follow = (from: number, to: number) => {
      if (Math.abs(to - from) < 0.004) return to;
      moving = true;
      return from + (to - from) * step;
    };
    const weight = (n: GraphNode) => {
      let w = 0;
      n.jobs.forEach((j) => (w = Math.max(w, clamp(1 - Math.abs(p - j) * 1.5))));
      return mix(w, 0.8, out);
    };
    const near = hovered >= 0 ? nodes[hovered].links : null;
    dots.forEach((dot, i) => {
      const goal = near ? (i === hovered || near.has(i) ? 1 : 0.05) : weight(dot.node);
      dot.glow = follow(dot.glow, goal);
      const g = dot.glow;
      dot.material.color.copy(paint.back).lerp(paint[dot.node.kind], 0.24 + g * 0.76);
      dot.mesh.scale.setScalar(dot.node.size * (0.72 + g * 0.4 + (i === hovered ? 0.25 : 0)));
      dot.halo.material.color.copy(paint[dot.node.kind]);
      dot.halo.material.opacity = g * (dark ? 0.5 : 0.22);
      dot.halo.scale.setScalar(dot.node.size * 7);
    });
    const lit: typeof lines = [];
    lines.forEach((line) => {
      const goal = near
        ? line.a === hovered || line.b === hovered ? 1 : 0
        : Math.min(weight(nodes[line.a]), weight(nodes[line.b])) * (1 - out * 0.45);
      line.glow = follow(line.glow, goal);
      line.material.color.copy(paint.back).lerp(paint.line, 0.2 + line.glow * 0.7);
      const thick = 0.007 + line.glow * 0.012;
      line.mesh.scale.x = thick;
      line.mesh.scale.z = thick;
      if (line.glow > 0.4) lit.push(line);
    });
    sparks.forEach(({ mesh, offset, pick }) => {
      mesh.visible = lit.length > 0 && awake > 0.02;
      if (!mesh.visible) return;
      const run = time * 0.45 + offset;
      const line = lit[(pick * 5 + Math.floor(run) * 3) % lit.length];
      mesh.position.lerpVectors(nodes[line.a].at, nodes[line.b].at, run % 1);
      mesh.scale.setScalar(0.045 * awake * Math.sin((run % 1) * Math.PI));
    });
    renderer.render(scene, camera);
    placeLabels(out, near);
    return moving;
  }

  // Most important names first; one that would cover another is left out.
  function placeLabels(out: number, near: Set<number> | null) {
    const taken: [number, number, number, number][] = [];
    const rank = { job: 0, system: 1, tech: 2 };
    const spots = dots
      .map((dot, i) => {
        screen.copy(dot.node.at).project(camera);
        return { dot, i, x: ((screen.x + 1) / 2) * width, y: ((1 - screen.y) / 2) * height, z: screen.z, order: i === hovered ? -1 : rank[dot.node.kind] };
      })
      .sort((a, b) => a.order - b.order || a.z - b.z);
    spots.forEach(({ dot, i, x, y, z }) => {
      const wanted = near ? i === hovered || near.has(i) : dot.glow > 0.55 && (out < 0.4 || dot.node.kind !== "system");
      let show = wanted && z < 1 && x > 0 && x < width && y > 0 && y < height;
      if (show) {
        const depth = camera.position.distanceTo(dot.node.at);
        const radius = (dot.mesh.scale.x / (depth * Math.tan((camera.fov * Math.PI) / 360))) * (height / 2);
        const left = clamp(x - dot.w / 2, 4, Math.max(4, width - dot.w - 4));
        const top = y + radius + 5;
        const box: [number, number, number, number] = [left - 3, top - 2, left + dot.w + 3, top + dot.h + 2];
        show = box[3] < height && !taken.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]);
        if (show) {
          taken.push(box);
          dot.label.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
        }
      }
      dot.label.style.opacity = show ? "1" : "0";
    });
  }

  // Dragging turns it sideways; up and down still scrolls the page on touch.
  let drag: { id: number; x: number; y: number; time: number } | null = null;
  const nearest = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    const px = event.clientX - box.left;
    const py = event.clientY - box.top;
    let best = -1;
    let reach = 26;
    dots.forEach((dot, i) => {
      screen.copy(dot.node.at).project(camera);
      if (screen.z > 1) return;
      const far = Math.hypot(((screen.x + 1) / 2) * width - px, ((1 - screen.y) / 2) * height - py);
      if (far < reach) {
        reach = far;
        best = i;
      }
    });
    return best;
  };
  const point = (i: number) => {
    if (i === hovered) return;
    hovered = i;
    canvas.style.cursor = i >= 0 ? "pointer" : "grab";
    stir();
  };
  const onDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp };
    spinSpeed = 0;
    canvas.setPointerCapture(event.pointerId);
    point(nearest(event));
    stir();
  };
  const onMove = (event: PointerEvent) => {
    if (!drag) {
      if (event.pointerType === "mouse") point(nearest(event));
      return;
    }
    if (event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    const turn = -dx * 0.007;
    spin += turn;
    tilt = clamp(tilt + (event.clientY - drag.y) * 0.004, -0.7, 0.9);
    spinSpeed = clamp(turn / Math.max((event.timeStamp - drag.time) / 1000, 0.008), -4, 4);
    drag = { ...drag, x: event.clientX, y: event.clientY, time: event.timeStamp };
    stir();
  };
  const onUp = () => {
    drag = null;
    stir();
  };
  const onLeave = () => {
    if (!drag) point(-1);
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("pointerleave", onLeave);

  const recolor = () => {
    const css = getComputedStyle(document.documentElement);
    const read = (color: Color, name: string, fallback: string) => color.set(css.getPropertyValue(name).trim() || fallback);
    dark = document.documentElement.dataset.theme !== "light";
    read(paint.back, "--graph-back", "#0f1623");
    read(paint.line, "--graph-line", "#7f93b5");
    read(paint.job, "--graph-job", "#f0c05a");
    read(paint.system, "--graph-system", "#48c6b6");
    read(paint.tech, "--graph-tech", "#7aa2ff");
    fog.color.copy(paint.back);
    sparkMaterial.color.copy(paint.job);
    dots.forEach(({ halo }) => (halo.material.blending = dark ? AdditiveBlending : NormalBlending));
    stir();
  };
  const resize = () => {
    const box = canvas.parentElement!.getBoundingClientRect();
    if (!box.width || !box.height) return;
    width = box.width;
    height = box.height;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    dots.forEach((dot) => {
      dot.w = dot.label.offsetWidth;
      dot.h = dot.label.offsetHeight;
    });
    stir();
  };

  recolor();
  resize();
  document.fonts?.ready.then(resize);
  return {
    setProgress: (p) => {
      if (p === target) return;
      target = p;
      // Scrolling takes over again from wherever it was dragged.
      if (!drag) {
        spin *= 0.96;
        tilt *= 0.96;
      }
      if (hovered >= 0 && !drag) point(-1);
      stir();
    },
    setActive: (on) => {
      visible = on;
      if (on) stir();
    },
    resize,
    recolor,
    dispose: () => {
      visible = false;
      cancelAnimationFrame(frame);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
      layer.textContent = "";
      dots.forEach(({ material, halo }) => {
        material.dispose();
        halo.material.dispose();
      });
      lines.forEach(({ material }) => material.dispose());
      sparkMaterial.dispose();
      texture.dispose();
      ball.dispose();
      rod.dispose();
      renderer.dispose();
    },
  };
}
