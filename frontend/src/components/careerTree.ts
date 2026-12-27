// The 3D career tree behind components/Career.tsx: a trunk that grows with the
// years, one stage per job, one branch per system. It only draws while the
// reader scrolls it into a new position, never on its own.
import {
  AmbientLight,
  CatmullRomCurve3,
  Color,
  DirectionalLight,
  Group,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
} from "three";

export interface TreeStage {
  systems: string[];
}

export interface CareerTree {
  // -1 = nothing grown, n = stage n fully grown, above the last stage = overview.
  setProgress: (p: number) => void;
  setActive: (visible: boolean) => void;
  resize: () => void;
  recolor: () => void;
  dispose: () => void;
}

const STAGE_HEIGHT = 2.7;
const GOLDEN = 2.39996;
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const ease = (t: number) => 1 - (1 - t) ** 3;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
// A gentle sway, so the trunk looks grown rather than drawn with a ruler.
const trunkAt = (y: number) => new Vector3(Math.sin(y * 0.55) * 0.16, y, Math.cos(y * 0.45) * 0.16);

interface Limb {
  mesh: Mesh<TubeGeometry>;
  // Growth of the whole stage (0..1) at which this limb starts and ends.
  from: number;
  to: number;
}
interface Bud {
  mesh: Mesh;
  size: number;
  at: number;
  label?: HTMLElement;
}

export function createCareerTree(canvas: HTMLCanvasElement, labels: HTMLElement[][], stages: TreeStage[]): CareerTree {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new Scene();
  const camera = new PerspectiveCamera(38, 1, 0.1, 80);
  const light = new DirectionalLight(0xffffff, 2.2);
  light.position.set(4, 8, 6);
  scene.add(new AmbientLight(0xffffff, 2.1), light);

  const tree = new Group();
  scene.add(tree);
  const last = stages.length - 1;
  const ball = new SphereGeometry(1, 28, 20);
  const bark = new MeshStandardMaterial({ roughness: 0.65 });
  const geometries: { dispose: () => void }[] = [ball];
  const materials: MeshStandardMaterial[] = [bark];

  const tube = (points: Vector3[], radius: number, material: MeshStandardMaterial, segments = 28) => {
    const geometry = new TubeGeometry(new CatmullRomCurve3(points), segments, radius, 8, false);
    geometries.push(geometry);
    const mesh = new Mesh(geometry, material);
    tree.add(mesh);
    return mesh;
  };

  const built = stages.map((stage, k) => {
    const y = k * STAGE_HEIGHT;
    const material = new MeshStandardMaterial({ roughness: 0.35 });
    materials.push(material);
    const limbs: Limb[] = [];
    const buds: Bud[] = [];
    const bud = (position: Vector3, size: number, at: number, label?: HTMLElement) => {
      const mesh = new Mesh(ball, material);
      mesh.position.copy(position);
      tree.add(mesh);
      buds.push({ mesh, size, at, label });
    };

    // The trunk from the stage below up to this one.
    const start = k === 0 ? -1.5 : y - STAGE_HEIGHT;
    const points = Array.from({ length: 7 }, (_, i) => trunkAt(mix(start, y, i / 6)));
    limbs.push({ mesh: tube(points, 0.075 - k * 0.008, bark), from: 0, to: 0.55 });
    bud(trunkAt(y), 0.2, 0.45);

    const count = stage.systems.length;
    stage.systems.forEach((_, j) => {
      const angle = k * 1.1 + j * GOLDEN;
      const reach = 1.35 + (j % 2) * 0.35;
      const root = trunkAt(y);
      const tip = new Vector3(
        Math.cos(angle) * reach,
        y + 0.35 + (j - (count - 1) / 2) * 0.46,
        Math.sin(angle) * reach,
      );
      const bend = root.clone().lerp(tip, 0.55);
      bend.y -= 0.16;
      const from = 0.5 + (j / count) * 0.22;
      limbs.push({ mesh: tube([root, bend, tip], 0.026, material), from, to: from + 0.2 });
      bud(tip, 0.115, from + 0.18, labels[k]?.[j]);
      // Small unnamed twigs give the crown some depth.
      for (let n = 0; n < 3; n++) {
        const a = angle + (n - 1) * 0.85;
        const leaf = tip.clone().add(new Vector3(Math.cos(a) * 0.42, 0.12 + n * 0.13, Math.sin(a) * 0.42));
        limbs.push({ mesh: tube([tip, leaf], 0.01, material, 4), from: from + 0.2, to: from + 0.27 });
        bud(leaf, 0.042, from + 0.25);
      }
    });
    return { y, material, limbs, buds };
  });

  const accent = new Color();
  const quiet = new Color();
  let width = 0;
  let height = 0;
  let target = -1;
  let current = -1;
  let visible = false;
  let dirty = true;
  let frame = 0;
  const look = new Vector3();
  const screen = new Vector3();

  const draw = () => {
    const p = current;
    const overview = ease(clamp((p - last) / 0.6));
    built.forEach(({ y, material, limbs, buds }, k) => {
      const growth = clamp(p - k + 1);
      const focus = Math.max(clamp(1 - Math.abs(p - k) * 1.4), overview);
      material.color.copy(quiet).lerp(accent, 0.25 + focus * 0.75);
      limbs.forEach(({ mesh, from, to }) => {
        const t = clamp((growth - from) / (to - from));
        mesh.visible = t > 0;
        const total = mesh.geometry.index?.count || 0;
        // Whole rings only: 8 sides, 6 indices each.
        mesh.geometry.setDrawRange(0, Math.ceil((total * t) / 48) * 48);
      });
      buds.forEach(({ mesh, size, at }) => {
        const t = ease(clamp((growth - at) / 0.12));
        mesh.visible = t > 0;
        mesh.scale.setScalar(Math.max(size * t, 0.0001));
      });
    });

    const at = clamp(p, 0, last) * STAGE_HEIGHT;
    const middle = (last * STAGE_HEIGHT) / 2;
    const lookY = mix(at + 0.3, middle, overview);
    const narrow = Math.max(1, 1.02 / (width / Math.max(height, 1)));
    const distance = mix(7 * narrow, 21 * Math.max(1, narrow * 0.6), overview);
    const turn = 0.9 + p * 0.75;
    camera.position.set(Math.sin(turn) * distance, lookY + mix(1.1, 1.6, overview), Math.cos(turn) * distance);
    look.set(0, lookY, 0);
    camera.lookAt(look);
    renderer.render(scene, camera);

    built.forEach(({ buds }, k) => {
      const near = clamp(1.6 - Math.abs(p - k) * 3.2) * (1 - clamp(overview * 3));
      buds.forEach(({ mesh, label, at: born }) => {
        if (!label) return;
        const shown = near * clamp((clamp(p - k + 1) - born) / 0.12);
        label.style.opacity = shown.toFixed(2);
        if (shown <= 0) return;
        screen.copy(mesh.position).project(camera);
        const x = ((screen.x + 1) / 2) * width;
        const left = screen.x < 0;
        const w = label.offsetWidth;
        const wish = left ? x - w - 14 : x + 14;
        const lx = clamp(wish, 4, Math.max(4, width - w - 4));
        // Pushed in from the edge: move it below its node instead of over it.
        const drop = Math.abs(lx - wish) > 6 ? 24 : 0;
        label.style.transform = `translate(${lx.toFixed(1)}px, ${(((1 - screen.y) / 2) * height - 13 + drop).toFixed(1)}px)`;
      });
    });
  };

  const tick = () => {
    frame = 0;
    if (!visible) return;
    const gap = target - current;
    if (Math.abs(gap) > 0.0008) {
      current += gap * 0.14;
      dirty = true;
    } else if (gap !== 0) {
      current = target;
      dirty = true;
    }
    if (dirty) {
      dirty = false;
      draw();
      request();
    }
  };
  const request = () => {
    if (!frame && visible) frame = requestAnimationFrame(tick);
  };
  const redraw = () => {
    dirty = true;
    request();
  };

  const recolor = () => {
    const css = getComputedStyle(document.documentElement);
    const read = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
    accent.set(read("--primary-color", "#48c6b6"));
    quiet.set(read("--tree-quiet", "#5b6678"));
    bark.color.copy(quiet);
    redraw();
  };
  const resize = () => {
    const box = canvas.parentElement!.getBoundingClientRect();
    if (!box.width || !box.height) return;
    width = box.width;
    height = box.height;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    redraw();
  };

  recolor();
  resize();
  return {
    setProgress: (p) => {
      target = p;
      request();
    },
    setActive: (on) => {
      visible = on;
      if (on) redraw();
    },
    resize,
    recolor,
    dispose: () => {
      visible = false;
      cancelAnimationFrame(frame);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      renderer.dispose();
    },
  };
}
