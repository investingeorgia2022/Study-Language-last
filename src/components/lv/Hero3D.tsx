// 3D hero scene: a glowing "lens" orb with orbiting Hebrew, Georgian and English glyphs.
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, MeshDistortMaterial, Sparkles } from "@react-three/drei";
import { useMemo, useRef, type MutableRefObject } from "react";
import { Vector3, type Group, type Mesh } from "three";

const GLYPHS = ["א", "ბ", "A", "ש", "ლ", "W", "מ", "ქ", "R", "ת", "ა", "L", "ה", "ვ", "E", "ל", "ს", "V"];

function Orb() {
  const ref = useRef<Mesh>(null);
  useFrame((s) => {
    if (!ref.current) return;
    ref.current.rotation.y = s.clock.elapsedTime * 0.15;
    ref.current.rotation.x = Math.sin(s.clock.elapsedTime * 0.2) * 0.2;
  });
  return (
    <Float speed={1.4} rotationIntensity={0.4} floatIntensity={0.8}>
      <mesh ref={ref}>
        <icosahedronGeometry args={[1.35, 64]} />
        <MeshDistortMaterial color="#f2b347" emissive="#7a3cff" emissiveIntensity={0.35} roughness={0.15} metalness={0.6} distort={0.38} speed={1.6} />
      </mesh>
      <mesh rotation={[Math.PI / 2.2, 0, 0]}>
        <torusGeometry args={[2.1, 0.012, 16, 200]} />
        <meshBasicMaterial color="#f7d38a" transparent opacity={0.55} />
      </mesh>
      <mesh rotation={[Math.PI / 1.7, 0.4, 0]}>
        <torusGeometry args={[2.6, 0.008, 16, 200]} />
        <meshBasicMaterial color="#b58cff" transparent opacity={0.4} />
      </mesh>
    </Float>
  );
}

function GlyphRing({ labelRefs }: { labelRefs: MutableRefObject<(HTMLSpanElement | null)[]> }) {
  const group = useRef<Group>(null);
  const anchors = useRef<(Group | null)[]>([]);
  const worldPos = useMemo(() => new Vector3(), []);
  const projected = useMemo(() => new Vector3(), []);
  const items = useMemo(
    () =>
      GLYPHS.map((g, i) => {
        const a = (i / GLYPHS.length) * Math.PI * 2;
        const r = 3 + (i % 3) * 0.45;
        return { g, pos: [Math.cos(a) * r, Math.sin(i * 1.7) * 1.1, Math.sin(a) * r] as [number, number, number] };
      }),
    [],
  );

  useFrame((s) => {
    if (!group.current) return;
    group.current.rotation.y = s.clock.elapsedTime * 0.12;
    group.current.rotation.x = s.pointer.y * 0.25;
    group.current.rotation.z = s.pointer.x * -0.1;
    group.current.updateMatrixWorld(true);
    s.camera.updateMatrixWorld();

    for (let i = 0; i < items.length; i++) {
      const node = anchors.current[i];
      const el = labelRefs.current[i];
      if (!node || !el) continue;
      worldPos.setFromMatrixPosition(node.matrixWorld);
      projected.copy(worldPos).project(s.camera);
      if (projected.z > 1) {
        el.style.display = "none";
        continue;
      }
      const x = (projected.x * 0.5 + 0.5) * s.size.width;
      const y = (-projected.y * 0.5 + 0.5) * s.size.height;
      const dist = s.camera.position.distanceTo(worldPos);
      const scale = Math.max(0.55, Math.min(1.35, 7.2 / Math.max(2, dist)));
      el.style.display = "block";
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)})`;
      el.style.zIndex = String(Math.max(0, Math.min(5, Math.round((1 - projected.z) * 5))));
    }
  });

  return (
    <group ref={group}>
      {items.map(({ pos }, i) => (
        <group key={i} ref={(el) => { anchors.current[i] = el; }} position={pos} />
      ))}
    </group>
  );
}

export default function Hero3D() {
  const labelRefs = useRef<(HTMLSpanElement | null)[]>([]);
  return (
    <div className="relative h-full w-full">
      <Canvas camera={{ position: [0, 0.4, 7.5], fov: 50 }} dpr={[1, 2]} gl={{ antialias: true, alpha: true }}>
        <ambientLight intensity={0.4} />
        <pointLight position={[5, 5, 5]} intensity={60} color="#ffd38a" />
        <pointLight position={[-5, -3, 2]} intensity={40} color="#9b6bff" />
        <Orb />
        <GlyphRing labelRefs={labelRefs} />
        <Sparkles count={160} scale={[14, 8, 8]} size={2.2} speed={0.35} color="#ffe2a8" />
      </Canvas>
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {GLYPHS.map((g, i) => (
          <span
            key={i}
            ref={(el) => { labelRefs.current[i] = el; }}
            style={{ display: "none" }}
            className="absolute top-0 left-0 select-none font-read text-5xl font-semibold text-gold opacity-90 drop-shadow-[0_0_12px_var(--primary)]"
          >
            {g}
          </span>
        ))}
      </div>
    </div>
  );
}
