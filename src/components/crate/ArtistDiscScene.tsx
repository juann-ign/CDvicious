"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  AdditiveBlending, BackSide, CircleGeometry, ClampToEdgeWrapping, CylinderGeometry, Group, RingGeometry,
  ShaderMaterial, SRGBColorSpace, TextureLoader, Vector3, type Mesh, type Texture,
} from "three";
import { LIFT_DURATION_MS, LIFT_HANDOFF_MS, sampleLift } from "@/lib/artistDiscLift";
import { DISC_LIFT_DELAY_MS, retargetDiscScroll, sampleDiscScroll, type DiscNavigation } from "@/lib/artistDiscScroll";
import type { AlbumItem } from "@/types/crate";
import { spotifyAlbumUrl } from "@/lib/spotifyArtwork";

export function discCover(album: AlbumItem) {
  if (spotifyAlbumUrl(album.id)) return undefined;
  const images = album.images.filter(({ url }) => Boolean(url));
  return images.find(({ width }) => width && width >= 300 && width <= 480)?.url ?? images[0]?.url;
}

const HALF_THICKNESS = .01;
const CAMERA_DISTANCE = 9;
const CAMERA_FOV = 2 * Math.atan(Math.tan(33 * Math.PI / 360) * 5.8 / CAMERA_DISTANCE) * 180 / Math.PI;
const CENTER_YAW = Math.PI * 18 / 180;
const CAMERA_AXIS = new Vector3(0, 0, 1);
// The camera uses Y-up coordinates, so a positive Z roll tilts the top left.
const CAMERA_ROLL = 7 * Math.PI / 180;
const LIFT_PITCH = Math.PI / 2;
const LIFT_HEIGHT = .10;
const LIFT_DEPTH = .045;

function makeShine() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { sweep: { value: 0 }, intensity: { value: 0 } },
    vertexShader: `
      varying vec2 discUv;
      void main() {
        discUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 discUv;
      uniform float sweep;
      uniform float intensity;
      void main() {
        float diagonal = dot(discUv, vec2(.72, .28));
        float distanceToBand = abs(diagonal - sweep);
        float core = 1.0 - smoothstep(.006, .035, distanceToBand);
        float shoulder = 1.0 - smoothstep(.025, .11, distanceToBand);
        gl_FragColor = vec4(.77, .85, .81, intensity * (.8 * core + .2 * shoulder));
      }
    `,
  });
}

const makeGeometry = () => ({
  face: new RingGeometry(.24, .994, 96),
  label: new RingGeometry(.24, .975, 96),
  back: new RingGeometry(.14, 1, 96),
  rim: new CylinderGeometry(1, 1, 2 * HALF_THICKNESS, 96, 1, true),
  hole: new CylinderGeometry(.14, .14, 2 * HALF_THICKNESS, 64, 1, true),
  hubHit: new CircleGeometry(.14, 48),
  clear: new RingGeometry(.14, .18, 64),
  silver: new RingGeometry(.18, .207, 64),
  outer: new RingGeometry(.207, .24, 64),
  bevel: new RingGeometry(.994, 1, 96),
});
type Geometry = ReturnType<typeof makeGeometry>;

function useCover(url: string | undefined) {
  const [loaded, setLoaded] = useState<{ url: string; texture: Texture }>();
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    if (!url) return;
    let active = true;
    const source = new TextureLoader().setCrossOrigin("anonymous").load(url, (texture) => {
      if (!active) return;
      const { width, height } = texture.image;
      const x = Math.min(1, height / width);
      const y = Math.min(1, width / height);
      texture.repeat.set(x, y);
      texture.offset.set((1 - x) / 2, (1 - y) / 2);
      texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
      texture.colorSpace = SRGBColorSpace;
      setLoaded({ url, texture });
      invalidate();
    }, undefined, () => invalidate());
    return () => { active = false; source.dispose(); };
  }, [invalidate, url]);
  return loaded?.url === url ? loaded?.texture : undefined;
}

function Disc({ album, index, geometry, onChoose }: {
  album: AlbumItem; index: number; geometry: Geometry; onChoose: (index: number) => void;
}) {
  const texture = useCover(discCover(album));
  const shine = useMemo(makeShine, []);
  useEffect(() => () => shine.dispose(), [shine]);
  return <group visible={false} name={String(index)} onClick={(event) => {
    event.stopPropagation();
    onChoose(index);
  }} onPointerOver={(event) => {
    event.stopPropagation();
    if (event.nativeEvent.target instanceof HTMLElement) event.nativeEvent.target.style.cursor = "pointer";
  }} onPointerOut={(event) => {
    if (event.nativeEvent.target instanceof HTMLElement) event.nativeEvent.target.style.cursor = "";
  }}>
    <mesh geometry={geometry.face} position-z={HALF_THICKNESS}>
      <meshStandardMaterial color="#667c72" metalness={.67} roughness={.31} />
    </mesh>
    {texture && <mesh geometry={geometry.label} position-z={HALF_THICKNESS + .002}>
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>}
    <mesh name="shine" visible={false} geometry={geometry.label} material={shine} position-z={HALF_THICKNESS + .004} />
    <mesh geometry={geometry.back} position-z={-HALF_THICKNESS}>
      <meshStandardMaterial side={BackSide} color="#384842" metalness={.85} roughness={.28} />
    </mesh>
    <mesh geometry={geometry.rim} rotation-x={Math.PI / 2}>
      <meshStandardMaterial color="#d9e4df" metalness={.72} roughness={.25} />
    </mesh>
    <mesh geometry={geometry.hole} rotation-x={Math.PI / 2}>
      <meshStandardMaterial side={BackSide} color="#c8d8d0" metalness={.5} roughness={.31} />
    </mesh>
    <mesh geometry={geometry.bevel} position-z={HALF_THICKNESS + .001}>
      <meshStandardMaterial color="#ecf8ee" metalness={.6} roughness={.23} />
    </mesh>
    {/* Keep the transparent hole clickable without painting over it. */}
    <mesh geometry={geometry.hubHit} position-z={HALF_THICKNESS + .003}>
      <meshBasicMaterial colorWrite={false} depthWrite={false} />
    </mesh>
    <mesh geometry={geometry.clear} position-z={HALF_THICKNESS + .003}>
      <meshPhysicalMaterial color="#d5e5dc" roughness={.16} transparent opacity={.46} depthWrite={false} />
    </mesh>
    <mesh geometry={geometry.silver} position-z={HALF_THICKNESS + .003}>
      <meshStandardMaterial color="#839d90" metalness={.72} roughness={.27} />
    </mesh>
    <mesh geometry={geometry.outer} position-z={HALF_THICKNESS + .003}>
      <meshPhysicalMaterial color="#a5bbaf" roughness={.19} transparent opacity={.55} depthWrite={false} />
    </mesh>
  </group>;
}

type Props = {
  albums: AlbumItem[]; selected: number; active: boolean; reduced: boolean;
  animateSelection: boolean; navigation: DiscNavigation;
  onPosition: (position: number) => void;
  onChoose: (index: number) => void; onPresent: (id: string) => void; onUnavailable: () => void;
};

function Discs({ albums, selected, reduced, animateSelection, navigation, onChoose, onPresent, onPosition }: Props) {
  const geometry = useMemo(makeGeometry, []);
  useEffect(() => () => Object.values(geometry).forEach((shape) => shape.dispose()), [geometry]);
  const group = useRef<Group>(null);
  const [anchor, setAnchor] = useState(selected);
  const lastAnchor = useRef(selected);
  const cursor = useRef({ index: selected, velocity: 0 });
  const motion = useRef<ReturnType<typeof retargetDiscScroll> | null>(null);
  const selectedId = albums[selected]?.id;
  const lastSelection = useRef({ index: selected, id: selectedId });
  const presented = useRef(selectedId);
  const lift = useRef<{ id: string; startedAt: number } | null>(null);
  const settlingLifts = useRef(new Map<string, { level: number; sweep: number; startedAt: number }>());
  const invalidate = useThree((state) => state.invalidate);
  const lastIndex = albums.length - 1;

  useLayoutEffect(() => {
    const last = lastSelection.current;
    lastSelection.current = { index: selected, id: selectedId };
    const changed = last.index !== selected || last.id !== selectedId;
    if (reduced || !animateSelection) {
      cursor.current = { index: selected, velocity: 0 };
      motion.current = null;
      lift.current = null;
      settlingLifts.current.clear();
      lastAnchor.current = selected;
      setAnchor(selected);
    } else if (changed && selectedId) {
      const now = performance.now();
      const outgoing = lift.current;
      if (outgoing && now > outgoing.startedAt) {
        const sample = sampleLift({ startedAt: outgoing.startedAt, previous: null }, now);
        if (sample.level > 0) settlingLifts.current.set(outgoing.id, { ...sample, startedAt: now });
      }
      const travel = retargetDiscScroll(cursor.current.index, cursor.current.velocity, selected, now, lastIndex, navigation);
      motion.current = travel;
      const extraTravel = Math.max(0, Math.abs(selected - cursor.current.index) - 1);
      const liftDelay = navigation === "seek" ? travel.duration - 125
        : DISC_LIFT_DELAY_MS + Math.min(200, extraTravel * 45);
      lift.current = { id: selectedId, startedAt: now + liftDelay };
    }
    invalidate();
  }, [animateSelection, invalidate, lastIndex, navigation, reduced, selected, selectedId]);

  useFrame(({ viewport }) => {
    const now = performance.now();
    if (motion.current) {
      const frame = sampleDiscScroll(motion.current, now);
      cursor.current = frame;
      if (frame.finished) motion.current = null;
    }
    const center = cursor.current.index;
    onPosition(center);
    const nearest = Math.round(center);
    if (nearest !== lastAnchor.current) {
      lastAnchor.current = nearest;
      setAnchor(nearest);
    }
    if (selectedId && selectedId !== presented.current && (navigation === "seek" ? !motion.current : Math.abs(center - selected) <= .5)) {
      presented.current = selectedId;
      onPresent(selectedId);
    }

    const nextLift = lift.current;
    const elapsed = nextLift ? now - nextLift.startedAt : Infinity;
    const peak = nextLift && elapsed >= 0 && elapsed < LIFT_DURATION_MS
      ? sampleLift({ startedAt: nextLift.startedAt, previous: null }, now) : null;
    if (elapsed >= LIFT_DURATION_MS) lift.current = null;
    for (const [id, pose] of settlingLifts.current) {
      if (now - pose.startedAt >= LIFT_HANDOFF_MS) settlingLifts.current.delete(id);
    }
    if (motion.current || lift.current || settlingLifts.current.size) invalidate();

    const edge = viewport.aspect >= 1.35 ? 2 : 1;
    const radius = Math.min(1.43, viewport.width * .29);
    for (const disc of group.current?.children ?? []) {
      const offset = Number(disc.name) - center;
      const distance = Math.abs(offset);
      const id = albums[Number(disc.name)]?.id;
      const edgeDistance = Math.max(0, distance - edge);
      const angle = Math.max(-1.36, Math.min(1.36, offset * .69));
      const x = (Math.sin(angle) * .55 + Math.sign(offset) * edgeDistance * .66) * viewport.width;
      // Round the center of the depth curve while preserving every resting slot.
      const curveDistance = distance < 1 ? distance ** 2 * (2 - distance) : distance;
      const z = -Math.min(3, curveDistance) * 1.95 - (1 - Math.cos(angle)) * .98;
      const cameraYaw = Math.atan2(-x, CAMERA_DISTANCE - z);
      const sideYaw = Math.min(2, curveDistance) * .07;
      const outgoing = id ? settlingLifts.current.get(id) : undefined;
      const release = outgoing ? (now - outgoing.startedAt) / LIFT_HANDOFF_MS : 1;
      const tail = outgoing ? outgoing.level * (1 - release ** 2 * (3 - 2 * release)) : 0;
      const incoming = id === nextLift?.id ? peak : null;
      const elevation = Math.max(tail, incoming?.level ?? 0);
      const shine = disc.getObjectByName("shine") as Mesh<Geometry["label"], ShaderMaterial>;
      shine.visible = elevation > 0;
      shine.material.uniforms.sweep.value = (tail > (incoming?.level ?? 0) ? outgoing?.sweep : incoming?.sweep) ?? -.18;
      shine.material.uniforms.intensity.value = elevation * .23;
      disc.position.set(x, .02 - Math.min(2, curveDistance) * .23 + elevation * LIFT_HEIGHT, z + elevation * LIFT_DEPTH);
      disc.rotation.set(-.13 + Math.min(2, curveDistance) * .035, cameraYaw - CENTER_YAW - sideYaw, 0);
      disc.rotateOnWorldAxis(CAMERA_AXIS, CAMERA_ROLL + angle * .018);
      if (elevation > 0) disc.rotateX(-elevation * LIFT_PITCH);
      disc.scale.setScalar(radius / (1 + curveDistance * .19));
      disc.visible = edgeDistance < 1.35;
    }
  });
  const preload = navigation === "seek" ? 6 : 4;
  const windowStart = Math.max(0, anchor - preload);
  const windowEnd = Math.min(albums.length - 1, anchor + preload);
  const slots = Array.from({ length: windowEnd - windowStart + 1 }, (_, offset) => windowStart + offset);
  // Start loading the destination immediately and keep the same mesh as it enters the window.
  if (selected < windowStart || selected > windowEnd) slots.push(selected);
  return <group ref={group}>
    {slots.map((index) => <Disc key={albums[index].id} album={albums[index]} geometry={geometry}
      index={index} onChoose={onChoose} />)}
  </group>;
}

export function ArtistDiscScene({ onUnavailable, ...props }: Props) {
  const [visible, setVisible] = useState(true);
  const [canvas, setCanvas] = useState<HTMLCanvasElement>();
  useEffect(() => {
    const update = () => setVisible(document.visibilityState === "visible");
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  useEffect(() => {
    if (!canvas) return;
    const lose = (event: Event) => { event.preventDefault(); onUnavailable(); };
    canvas.addEventListener("webglcontextlost", lose);
    return () => canvas.removeEventListener("webglcontextlost", lose);
  }, [canvas, onUnavailable]);
  return <Canvas aria-hidden="true" camera={{ position: [0, 0, CAMERA_DISTANCE], fov: CAMERA_FOV }} dpr={[1, 1.5]}
    frameloop={props.active && visible ? "demand" : "never"} gl={{ alpha: true, antialias: true }}
    resize={{ offsetSize: true }} onCreated={({ gl }) => setCanvas(gl.domElement)}>
    <hemisphereLight args={["#e3f0ec", "#4a564f", 2.2]} />
    <directionalLight position={[-3, 5, 4]} intensity={2.7} />
    <Suspense fallback={null}>
      <Environment files="/hdri/studio_small_03_1k.hdr" environmentIntensity={.47} />
    </Suspense>
    <Discs {...props} onUnavailable={onUnavailable} />
  </Canvas>;
}
