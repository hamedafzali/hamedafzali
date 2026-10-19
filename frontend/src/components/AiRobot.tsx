import React, { useEffect, useMemo, useRef, useState } from "react";
import { CharacterActor } from "pixel-wizards-charachters/react";
import type { ActorRig, EmotionName, Facing, Gesture, Locomotion } from "pixel-wizards-charachters";
import type { ThreeActor } from "pixel-wizards-charachters/three";

/**
 * ربو, the robot from pixel-wizards-charachters, used as the site's AI icon.
 * It renders as the library's three.js model. three.js is loaded on demand,
 * so the SVG robot shows first, stays while the 3D one gets its skin, and is
 * kept on devices without WebGL. The props below are its frame, and `cue`
 * plays a one-shot gesture whenever its `key` changes. Reduced motion is
 * honoured by both renderers.
 */
export interface RobotCue {
  gesture: Gesture;
  key: number;
}

export type RobotMood = EmotionName;

const webgl = (() => {
  let ok: boolean | undefined;
  return () => {
    if (ok === undefined) {
      try {
        const c = document.createElement("canvas");
        ok = Boolean(c.getContext("webgl2") || c.getContext("webgl"));
      } catch {
        ok = false;
      }
    }
    return ok;
  };
})();

// One download of three.js and the 3D renderer for every robot on the page.
let threeModule: Promise<typeof import("pixel-wizards-charachters/three")> | null = null;
const loadThree = () => (threeModule ??= import("pixel-wizards-charachters/three"));

const AiRobot: React.FC<{
  size: number;
  mood?: EmotionName;
  cue?: RobotCue | null;
  locomotion?: Locomotion;
  facing?: Facing;
  gaze?: { x: number; y: number };
  /** -1..1, turns the 3D body toward a three-quarter view */
  yaw?: number;
  /** keeps the SVG robot, for icon sizes where 3D adds nothing */
  flat?: boolean;
  className?: string;
}> = ({ size, mood = "happy", cue, locomotion = "idle", facing = "right", gaze, yaw = 0, flat = false, className }) => {
  const rig = useRef<ActorRig | null>(null);
  const host = useRef<HTMLSpanElement>(null);
  const actor = useRef<ThreeActor | null>(null);
  const [solid, setSolid] = useState(false);
  const gx = gaze?.x ?? 0;
  const gy = gaze?.y ?? 0;
  const frame = useMemo(
    () => ({ emotion: mood, intensity: 0.8, locomotion, facing, gaze: { x: gx, y: gy }, yaw }),
    [mood, locomotion, facing, gx, gy, yaw],
  );
  const latest = useRef(frame);
  latest.current = frame;

  // Mount the 3D model once; size changes resize the same canvas.
  useEffect(() => {
    if (flat || !webgl()) return;
    let gone = false;
    let poll = 0;
    Promise.all([loadThree(), import("pixel-wizards-charachters")])
      .then(([{ ThreeActor }, { CHARACTERS }]) => {
        if (gone || !host.current) return;
        const a = new ThreeActor(CHARACTERS.robo, { size, background: null }).mount(host.current);
        a.apply(latest.current);
        a.finish();
        actor.current = a;
        // The model is hidden until its 2D art is on; switch over then.
        const ready = () => {
          if (gone) return;
          if (a.actor?.object.visible) setSolid(true);
          else poll = requestAnimationFrame(ready);
        };
        ready();
      })
      .catch(() => {
        // No 3D: the SVG robot stays.
      });
    return () => {
      gone = true;
      cancelAnimationFrame(poll);
      actor.current?.destroy();
      actor.current = null;
      setSolid(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    actor.current?.resize(size);
  }, [size]);

  useEffect(() => {
    actor.current?.apply(frame);
  }, [frame]);

  useEffect(() => {
    if (!cue) return;
    rig.current?.playGesture(cue.gesture);
    actor.current?.playGesture(cue.gesture);
  }, [cue]);

  return (
    <span
      className={`ai-robot ${solid ? "is-3d" : ""} ${className ?? ""}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {!solid && <CharacterActor character="robo" frame={frame} size={size} rigRef={rig} />}
      <span ref={host} className="ai-robot-3d" />
    </span>
  );
};

/** True while `query` matches; follows changes such as rotating a phone. */
export const useMedia = (query: string) => {
  const get = () => typeof window !== "undefined" && Boolean(window.matchMedia?.(query).matches);
  const [matches, setMatches] = useState(get);
  useEffect(() => {
    const list = window.matchMedia?.(query);
    if (!list) return;
    const onChange = () => setMatches(list.matches);
    onChange();
    list.addEventListener("change", onChange);
    return () => list.removeEventListener("change", onChange);
  }, [query]);
  return matches;
};

export default AiRobot;
