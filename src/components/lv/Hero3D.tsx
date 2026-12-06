import { useEffect, useRef, useState } from "react";
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PerspectiveCamera,
  PMREMGenerator,
  PointLight,
  Points,
  Quaternion,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
  type Texture,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createProceduralEarthTextures } from "./globe/earthTexture";
import { buildGreatCircleArcPoints, LINGUISTIC_HUBS, latLonToVector3 } from "./globe/geoData";
import { createAtmosphereMaterial, createInnerRimMaterial, createStarfieldMaterial } from "./globe/shaders";

const GLOBE_RADIUS = 1.68;
const INITIAL_Y_ROTATION = -2.27; // Centers Europe, Mediterranean, Israel & Georgia toward camera

interface OrbitSpec {
  radius: number;
  tiltX: number;
  tiltY: number;
  tiltZ: number;
  precessSpeed: number;
  travelSpeed: number;
  tubeRadius: number;
  opacity: number;
  color: string;
}

// Three refined, tightly proportioned orbital paths (subtle champagne-gold & soft white)
const ORBIT_SPECS: OrbitSpec[] = [
  { radius: 1.96, tiltX: 1.18, tiltY: 0.25, tiltZ: 0.34, precessSpeed: 0.025, travelSpeed: 0.24, tubeRadius: 0.0036, opacity: 0.42, color: "#E8C783" },
  { radius: 2.09, tiltX: 1.92, tiltY: -0.35, tiltZ: -0.44, precessSpeed: -0.018, travelSpeed: -0.19, tubeRadius: 0.003, opacity: 0.3, color: "#F5F1E8" },
  { radius: 2.21, tiltX: 0.88, tiltY: 0.6, tiltZ: -0.78, precessSpeed: 0.014, travelSpeed: 0.14, tubeRadius: 0.0026, opacity: 0.24, color: "#C9A96E" },
];

interface OrbitTraveler {
  pivot: Group;
  angle: number;
  speed: number;
  radius: number;
  mesh: Mesh;
}

interface IntersectionPulse {
  pair: [number, number];
  radius: number;
  sign: 1 | -1;
  mesh: Mesh;
  haloMat: MeshBasicMaterial;
  coreMat: MeshBasicMaterial;
}

// Reusable module-scope math objects (zero GC allocations inside render loop)
const _vecA = new Vector3();
const _vecB = new Vector3();
const _cross = new Vector3();
const _worldPos = new Vector3();
const _quat = new Quaternion();
const _localZ = new Vector3(0, 0, 1);

function detectReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function detectCompactDevice(): boolean {
  if (typeof window === "undefined") return false;
  const cores = typeof navigator !== "undefined" ? (navigator.hardwareConcurrency ?? 8) : 8;
  const mem = typeof navigator !== "undefined" ? ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) : 8;
  return window.innerWidth < 640 || cores <= 4 || mem <= 2;
}

function detectSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const rendererName = String(gl.getParameter(param) ?? "");
    return /SwiftShader|llvmpipe|softpipe|Software|WARP|Basic Render/i.test(rendererName);
  } catch {
    return false;
  }
}

export default function Hero3D() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(detectReducedMotion);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: WebGLRenderer;
    try {
      const probeCanvas = document.createElement("canvas");
      const probeCtx = probeCanvas.getContext("webgl2") ?? probeCanvas.getContext("webgl");
      if (!probeCtx) {
        setWebglFailed(true);
        return;
      }
      const isSoftwareGl = detectSoftwareWebGL(probeCtx);
      probeCtx.getExtension("WEBGL_lose_context")?.loseContext();

      // Use isSoftwareGl ONLY for rendering cost (DPR, AA, frame pacing); keep scene content identical.
      const compactTexture = detectCompactDevice();
      const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, compactTexture ? 1.5 : 2);

      renderer = new WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: compactTexture ? "default" : "high-performance",
      });
      renderer.setPixelRatio(dpr);
      renderer.outputColorSpace = SRGBColorSpace;
      renderer.toneMapping = ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.14;
      renderer.setClearColor(0x000000, 0);

      const width = Math.max(1, container.clientWidth);
      const height = Math.max(1, container.clientHeight);
      renderer.setSize(width, height, false);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      renderer.domElement.style.display = "block";
      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      const scene = new Scene();
      const camera = new PerspectiveCamera(38, width / height, 0.1, 45);
      camera.position.set(0, 0.1, 6.85);

      const disposables: {
        geometries: BufferGeometry[];
        materials: Material[];
        textures: Texture[];
      } = { geometries: [], materials: [], textures: [] };

      const trackGeo = <T extends BufferGeometry>(g: T): T => {
        disposables.geometries.push(g);
        return g;
      };
      const trackMat = <T extends Material>(m: T): T => {
        disposables.materials.push(m);
        return m;
      };

      // Studio environment reflections (PMREM RoomEnvironment) on every device for realistic brushed gold & ocean sheen
      const pmrem = new PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      const envRT = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.56;
      roomEnv.dispose();
      pmrem.dispose();

      // Calibrated 3-point cinema lighting rig: warm champagne key + cool sapphire fill/rim
      const hemi = new HemisphereLight("#9EC3FF", "#081226", 0.52);
      scene.add(hemi);

      const keyLight = new DirectionalLight("#FFE8BC", 2.45);
      keyLight.position.set(4.6, 2.5, 4.0);
      scene.add(keyLight);

      const rimLight = new DirectionalLight("#4C8DFF", 1.55);
      rimLight.position.set(-4.8, -1.5, -2.8);
      scene.add(rimLight);

      const goldRimAccent = new PointLight("#E8C783", 1.85, 11, 1.5);
      goldRimAccent.position.set(2.8, 1.7, -2.4);
      scene.add(goldRimAccent);

      // Subtle, sparse distant starfield (~58 crisp stars — no clutter)
      const starCount = 58;
      const starGeo = trackGeo(new BufferGeometry());
      const starPos = new Float32Array(starCount * 3);
      const starSize = new Float32Array(starCount);
      const starPhase = new Float32Array(starCount);
      const starSpeed = new Float32Array(starCount);
      const starColor = new Float32Array(starCount * 3);
      const warmGold = new Color("#F7E4B6");
      const coolIce = new Color("#C8DEFF");
      const tmpColor = new Color();

      for (let i = 0; i < starCount; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const r = 7.2 + Math.random() * 5.2;
        starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        starPos[i * 3 + 1] = r * Math.cos(phi) * 0.72;
        starPos[i * 3 + 2] = -Math.abs(r * Math.sin(phi) * Math.sin(theta)) - 1.5;
        starSize[i] = 1.2 + Math.random() * 1.6;
        starPhase[i] = Math.random() * Math.PI * 2;
        starSpeed[i] = 0.55 + Math.random() * 1.1;
        tmpColor.copy(i % 3 === 0 ? warmGold : coolIce);
        starColor[i * 3] = tmpColor.r;
        starColor[i * 3 + 1] = tmpColor.g;
        starColor[i * 3 + 2] = tmpColor.b;
      }
      starGeo.setAttribute("position", new BufferAttribute(starPos, 3));
      starGeo.setAttribute("aSize", new BufferAttribute(starSize, 1));
      starGeo.setAttribute("aPhase", new BufferAttribute(starPhase, 1));
      starGeo.setAttribute("aSpeed", new BufferAttribute(starSpeed, 1));
      starGeo.setAttribute("aColor", new BufferAttribute(starColor, 3));

      const starMat = trackMat(createStarfieldMaterial(dpr));
      const stars = new Points(starGeo, starMat);
      scene.add(stars);

      // Root interactive pivot for pointer/touch tilt
      const interactionPivot = new Group();
      scene.add(interactionPivot);

      // Realistic axial tilt group
      const axialTiltGroup = new Group();
      axialTiltGroup.rotation.z = 0.22;
      axialTiltGroup.rotation.x = 0.15;
      interactionPivot.add(axialTiltGroup);

      // Smoothly rotating Earth assembly
      const earthSpinner = new Group();
      earthSpinner.rotation.y = INITIAL_Y_ROTATION;
      axialTiltGroup.add(earthSpinner);

      // Synchronized PBR Earth texture maps
      const textures = createProceduralEarthTextures({
        lightweight: compactTexture,
        anisotropy: renderer.capabilities.getMaxAnisotropy(),
      });
      disposables.textures.push(
        textures.map,
        textures.normalMap,
        textures.roughnessMap,
        textures.metalnessMap,
        textures.emissiveMap,
      );

      const earthGeo = trackGeo(new SphereGeometry(GLOBE_RADIUS, 64, 48));
      earthGeo.computeTangents();
      const earthMat = trackMat(
        new MeshPhysicalMaterial({
          map: textures.map,
          normalMap: textures.normalMap,
          normalScale: new Vector2(0.85, 0.85),
          roughnessMap: textures.roughnessMap,
          roughness: 1.0,
          metalnessMap: textures.metalnessMap,
          metalness: 1.0,
          emissive: new Color("#D4AF63"),
          emissiveMap: textures.emissiveMap,
          emissiveIntensity: 0.24,
          clearcoat: 0.22,
          clearcoatRoughness: 0.34,
          envMapIntensity: 1.15,
        }),
      );
      const earthMesh = new Mesh(earthGeo, earthMat);
      earthSpinner.add(earthMesh);

      // Inner atmospheric horizon scatter
      const lightDir = keyLight.position.clone().normalize();
      const innerRimGeo = trackGeo(new SphereGeometry(GLOBE_RADIUS * 1.012, 64, 48));
      const innerRimMat = trackMat(createInnerRimMaterial(lightDir));
      interactionPivot.add(new Mesh(innerRimGeo, innerRimMat));

      // Outer Fresnel atmospheric halo
      const atmoGeo = trackGeo(new SphereGeometry(GLOBE_RADIUS * 1.085, 64, 48));
      const atmoMat = trackMat(createAtmosphereMaterial(lightDir));
      interactionPivot.add(new Mesh(atmoGeo, atmoMat));

      // Clean pinpoint markers on Earth surface (Georgia & Israel + key world cities)
      const primaryPinGeo = trackGeo(new SphereGeometry(0.022, 12, 12));
      const secondaryPinGeo = trackGeo(new SphereGeometry(0.013, 10, 10));
      const primaryPinMat = trackMat(new MeshBasicMaterial({ color: "#FFF6DB" }));
      const secondaryPinMat = trackMat(new MeshBasicMaterial({ color: "#E8C783", transparent: true, opacity: 0.72 }));

      for (const hub of LINGUISTIC_HUBS) {
        const pos = latLonToVector3(hub.lat, hub.lon, GLOBE_RADIUS + 0.012);
        const pin = new Mesh(hub.primary ? primaryPinGeo : secondaryPinGeo, hub.primary ? primaryPinMat : secondaryPinMat);
        pin.position.copy(pos);
        earthSpinner.add(pin);
      }

      // Single refined golden linguistic bridge arc linking Georgia <-> Israel
      const georgiaHub = LINGUISTIC_HUBS[0]!;
      const israelHub = LINGUISTIC_HUBS[1]!;
      const bridgePts = buildGreatCircleArcPoints(georgiaHub, israelHub, GLOBE_RADIUS + 0.014, 40, 0.16);
      const bridgeCurve = new CatmullRomCurve3(bridgePts);
      const bridgeGeo = trackGeo(new TubeGeometry(bridgeCurve, 40, 0.0045, 6, false));
      const bridgeMat = trackMat(
        new MeshBasicMaterial({
          color: "#F5DFAD",
          transparent: true,
          opacity: 0.52,
          blending: AdditiveBlending,
          depthWrite: false,
        }),
      );
      earthSpinner.add(new Mesh(bridgeGeo, bridgeMat));

      const bridgeSpark = new Mesh(
        trackGeo(new SphereGeometry(0.019, 10, 10)),
        trackMat(new MeshBasicMaterial({ color: "#FFF9E8" })),
      );
      const bridgeSparkHalo = new Mesh(
        trackGeo(new SphereGeometry(0.044, 10, 10)),
        trackMat(
          new MeshBasicMaterial({
            color: "#E8C783",
            transparent: true,
            opacity: 0.45,
            blending: AdditiveBlending,
            depthWrite: false,
          }),
        ),
      );
      bridgeSpark.add(bridgeSparkHalo);
      earthSpinner.add(bridgeSpark);

      // 3 refined orbital paths + smooth luminous traveler particles
      const orbitPivots: { group: Group; speed: number }[] = [];
      const orbitTravelers: OrbitTraveler[] = [];
      const travelerCoreGeo = trackGeo(new SphereGeometry(0.02, 12, 12));
      const travelerHaloGeo = trackGeo(new SphereGeometry(0.048, 12, 12));
      const travelerCoreMat = trackMat(new MeshBasicMaterial({ color: "#FFFDF5" }));
      const travelerHaloMat = trackMat(
        new MeshBasicMaterial({
          color: "#E8C783",
          transparent: true,
          opacity: 0.48,
          blending: AdditiveBlending,
          depthWrite: false,
        }),
      );

      ORBIT_SPECS.forEach((spec, idx) => {
        const pivot = new Group();
        pivot.rotation.set(spec.tiltX, spec.tiltY, spec.tiltZ);
        interactionPivot.add(pivot);

        const torusGeo = trackGeo(new TorusGeometry(spec.radius, spec.tubeRadius, 10, 144));
        const torusMat = trackMat(
          new MeshBasicMaterial({
            color: spec.color,
            transparent: true,
            opacity: spec.opacity,
            blending: AdditiveBlending,
            depthWrite: false,
          }),
        );
        pivot.add(new Mesh(torusGeo, torusMat));
        orbitPivots.push({ group: pivot, speed: spec.precessSpeed });

        const count = idx < 2 ? 2 : 1;
        for (let n = 0; n < count; n++) {
          const node = new Mesh(travelerCoreGeo, travelerCoreMat);
          node.add(new Mesh(travelerHaloGeo, travelerHaloMat));
          pivot.add(node);
          orbitTravelers.push({
            pivot,
            angle: idx * 2.1 + n * Math.PI,
            speed: spec.travelSpeed * (n === 0 ? 1 : 0.88),
            radius: spec.radius,
            mesh: node,
          });
        }
      });

      // Subtle light pulses right where orbital paths intersect
      const intersectionPulses: IntersectionPulse[] = [];
      const pulseCoreGeo = trackGeo(new SphereGeometry(0.022, 10, 10));
      const pulseHaloGeo = trackGeo(new SphereGeometry(0.075, 12, 12));
      const pulsePairs: Array<[number, number, number]> = [
        [0, 1, (ORBIT_SPECS[0]!.radius + ORBIT_SPECS[1]!.radius) * 0.5],
        [1, 2, (ORBIT_SPECS[1]!.radius + ORBIT_SPECS[2]!.radius) * 0.5],
      ];
      for (const [a, b, r] of pulsePairs) {
        for (const sign of [1, -1] as const) {
          const coreMat = trackMat(
            new MeshBasicMaterial({
              color: "#FFF6DB",
              transparent: true,
              opacity: 0,
              blending: AdditiveBlending,
              depthWrite: false,
            }),
          );
          const haloMat = trackMat(
            new MeshBasicMaterial({
              color: "#E8C783",
              transparent: true,
              opacity: 0,
              blending: AdditiveBlending,
              depthWrite: false,
            }),
          );
          const mesh = new Mesh(pulseCoreGeo, coreMat);
          mesh.add(new Mesh(pulseHaloGeo, haloMat));
          interactionPivot.add(mesh);
          intersectionPulses.push({ pair: [a, b], radius: r, sign, mesh, haloMat, coreMat });
        }
      }

      // Pre-compile shaders cleanly on GPU devices
      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      // Smooth pointer parallax (desktop) & gentle touch interaction (mobile, non-blocking for vertical scroll)
      let targetPointerX = 0;
      let targetPointerY = 0;
      let currentTiltX = 0;
      let currentTiltY = 0;
      let isTouchDragging = false;
      let touchStartX = 0;
      let touchStartY = 0;

      const updatePointerNormalized = (clientX: number, clientY: number) => {
        const rect = container.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((clientY - rect.top) / rect.height) * 2 - 1;
        targetPointerX = Math.max(-1, Math.min(1, nx));
        targetPointerY = Math.max(-1, Math.min(1, ny));
      };

      const onPointerMove = (e: PointerEvent) => {
        if (e.pointerType === "touch") return;
        updatePointerNormalized(e.clientX, e.clientY);
      };
      const onPointerLeave = () => {
        targetPointerX = 0;
        targetPointerY = 0;
      };
      const onTouchStart = (e: TouchEvent) => {
        const touch = e.touches[0];
        if (!touch) return;
        isTouchDragging = true;
        touchStartX = touch.clientX;
        touchStartY = touch.clientY;
      };
      const onTouchMove = (e: TouchEvent) => {
        if (!isTouchDragging) return;
        const touch = e.touches[0];
        if (!touch) return;
        const dx = (touch.clientX - touchStartX) / Math.max(110, container.clientWidth * 0.42);
        const dy = (touch.clientY - touchStartY) / Math.max(110, container.clientHeight * 0.42);
        targetPointerX = Math.max(-1, Math.min(1, dx));
        targetPointerY = Math.max(-1, Math.min(1, dy));
      };
      const onTouchEnd = () => {
        isTouchDragging = false;
        targetPointerX = 0;
        targetPointerY = 0;
      };

      container.addEventListener("pointermove", onPointerMove, { passive: true });
      container.addEventListener("pointerleave", onPointerLeave, { passive: true });
      container.addEventListener("touchstart", onTouchStart, { passive: true });
      container.addEventListener("touchmove", onTouchMove, { passive: true });
      container.addEventListener("touchend", onTouchEnd, { passive: true });
      container.addEventListener("touchcancel", onTouchEnd, { passive: true });

      // Frustum-exact responsive camera fit so globe & orbital paths look generous without clipping on mobile or desktop
      const updateCameraFit = (w: number, h: number) => {
        const aspect = w / Math.max(1, h);
        camera.aspect = aspect;
        const halfFovRad = (38 * Math.PI) / 360;
        const tanHalfFov = Math.tan(halfFovRad);
        const neededHalfExtent = 2.34;
        const fitZ = neededHalfExtent / (tanHalfFov * Math.min(1, aspect));
        camera.position.z = Math.max(6.75, Math.min(8.4, fitZ));
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      };
      updateCameraFit(width, height);

      const resizeObserver =
        typeof ResizeObserver !== "undefined"
          ? new ResizeObserver((entries) => {
              const entry = entries[0];
              if (!entry) return;
              const nw = Math.max(1, Math.round(entry.contentRect.width));
              const nh = Math.max(1, Math.round(entry.contentRect.height));
              updateCameraFit(nw, nh);
            })
          : null;
      resizeObserver?.observe(container);

      let isVisible = true;
      const intersectionObserver =
        typeof IntersectionObserver !== "undefined"
          ? new IntersectionObserver(
              (entries) => {
                isVisible = entries[0]?.isIntersecting ?? true;
              },
              { threshold: 0.05 },
            )
          : null;
      intersectionObserver?.observe(container);

      const onContextLost = (e: Event) => {
        e.preventDefault();
        setWebglFailed(true);
      };
      renderer.domElement.addEventListener("webglcontextlost", onContextLost);

      // Animation loop with software-WebGL afterDraw pacing
      let frameId = 0;
      let disposed = false;
      let lastTime = performance.now();
      let elapsed = 0;
      let isReduced = detectReducedMotion();
      const motionMq = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
      const onMotionChange = () => {
        isReduced = Boolean(motionMq?.matches);
      };
      motionMq?.addEventListener("change", onMotionChange);

      const afterDraw = (cb: () => void) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync === "function") {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) return;
            const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
            if (state === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(cb, 80);
            }
          };
          frameId = window.setTimeout(poll, 5);
        } else {
          frameId = window.setTimeout(cb, 80);
        }
      };

      const updateFrame = (delta: number) => {
        if (!isReduced) {
          elapsed += delta;
          earthSpinner.rotation.y += delta * 0.115;
        }

        // Subtle dynamic key-light variation for natural 3D contour shading
        const lightAngle = elapsed * 0.28;
        keyLight.position.set(
          4.6 * Math.cos(lightAngle * 0.2) + 0.4,
          2.4 + Math.sin(elapsed * 0.32) * 0.32,
          4.0 + Math.sin(lightAngle * 0.2) * 0.5,
        );
        keyLight.intensity = 2.38 + Math.sin(elapsed * 0.45) * 0.16;
        _vecA.copy(keyLight.position).normalize();
        atmoMat.uniforms["uLightDir"]!.value.copy(_vecA);
        atmoMat.uniforms["uTime"]!.value = elapsed;
        innerRimMat.uniforms["uLightDir"]!.value.copy(_vecA);

        starMat.uniforms["uTime"]!.value = isReduced ? 0.5 : elapsed;

        // Smooth orbital rotation & particle motion
        for (const op of orbitPivots) {
          if (!isReduced) {
            op.group.rotation.z += delta * op.speed;
          }
        }
        for (const ot of orbitTravelers) {
          if (!isReduced) {
            ot.angle += delta * ot.speed;
          }
          ot.mesh.position.set(Math.cos(ot.angle) * ot.radius, Math.sin(ot.angle) * ot.radius, 0);
        }

        // Gentle spark along Georgia <-> Israel bridge
        const bridgeT = isReduced ? 0.5 : 0.5 - 0.5 * Math.cos(elapsed * 0.65);
        bridgeCurve.getPointAt(bridgeT, bridgeSpark.position);

        // Occasional subtle light pulses where orbital paths intersect
        for (const ip of intersectionPulses) {
          const pA = orbitPivots[ip.pair[0]]!.group;
          const pB = orbitPivots[ip.pair[1]]!.group;
          _vecA.copy(_localZ).applyQuaternion(_quat.copy(pA.quaternion)).normalize();
          _vecB.copy(_localZ).applyQuaternion(_quat.copy(pB.quaternion)).normalize();
          _cross.crossVectors(_vecA, _vecB);
          if (_cross.lengthSq() < 1e-4) {
            ip.coreMat.opacity = 0;
            ip.haloMat.opacity = 0;
            continue;
          }
          _cross.normalize().multiplyScalar(ip.radius * ip.sign);
          ip.mesh.position.copy(_cross);

          // Flare subtly when any traveler on either intersecting orbit nears the crossing
          let proximity = 0;
          if (!isReduced) {
            for (const ot of orbitTravelers) {
              _worldPos.copy(ot.mesh.position).applyQuaternion(ot.pivot.quaternion);
              const d = _worldPos.distanceTo(_cross);
              if (d < 0.72) {
                proximity = Math.max(proximity, 1 - d / 0.72);
              }
            }
          }
          const pulseStrength = isReduced ? 0.12 : Math.pow(proximity, 1.8) * 0.78;
          const s = 0.8 + pulseStrength * 0.85;
          ip.mesh.scale.set(s, s, s);
          ip.coreMat.opacity = pulseStrength * 0.85;
          ip.haloMat.opacity = pulseStrength * 0.42;
        }

        // Smooth damped pointer / touch parallax (returns gently to neutral)
        const goalX = isReduced ? 0 : targetPointerY * 0.14;
        const goalY = isReduced ? 0 : targetPointerX * 0.2;
        currentTiltX = MathUtils.damp(currentTiltX, goalX, 4.2, delta);
        currentTiltY = MathUtils.damp(currentTiltY, goalY, 4.2, delta);
        interactionPivot.rotation.x = currentTiltX;
        interactionPivot.rotation.y = currentTiltY;
        camera.position.x = MathUtils.damp(camera.position.x, isReduced ? 0 : targetPointerX * 0.18, 3.6, delta);
        camera.position.y = MathUtils.damp(camera.position.y, isReduced ? 0.08 : 0.08 - targetPointerY * 0.14, 3.6, delta);
        camera.lookAt(0, 0, 0);
      };

      // Render first frame immediately
      updateFrame(0.016);
      renderer.render(scene, camera);

      const tick = () => {
        if (disposed) return;
        const now = performance.now();
        const delta = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        if (isVisible && document.visibilityState !== "hidden") {
          updateFrame(delta);
          renderer.render(scene, camera);
        }

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = window.requestAnimationFrame(tick);
        }
      };

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }

      return () => {
        disposed = true;
        window.cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
        motionMq?.removeEventListener("change", onMotionChange);
        resizeObserver?.disconnect();
        intersectionObserver?.disconnect();
        container.removeEventListener("pointermove", onPointerMove);
        container.removeEventListener("pointerleave", onPointerLeave);
        container.removeEventListener("touchstart", onTouchStart);
        container.removeEventListener("touchmove", onTouchMove);
        container.removeEventListener("touchend", onTouchEnd);
        container.removeEventListener("touchcancel", onTouchEnd);
        renderer.domElement.removeEventListener("webglcontextlost", onContextLost);

        disposables.geometries.forEach((g) => g.dispose());
        disposables.materials.forEach((m) => m.dispose());
        disposables.textures.forEach((t) => t.dispose());
        envRT.dispose();
        renderer.dispose();
      };
    } catch {
      setWebglFailed(true);
      return;
    }
  }, []);

  return (
    <div
      dir="ltr"
      data-testid="hero-globe"
      className="relative h-full w-full select-none overflow-hidden rounded-3xl"
      style={{ touchAction: "pan-y" }}
      aria-label="LinguaVision interactive 3D language globe connecting Hebrew and Georgian"
    >
      {/* Subtle deep-sapphire & champagne-gold atmospheric backdrop behind Earth */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(34,76,148,0.22)_0%,rgba(14,24,48,0.14)_46%,transparent_72%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-48 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(232,199,131,0.14)_0%,transparent_70%)] sm:h-64 sm:w-64"
      />

      {/* Isolated WebGL mount OR clean SVG fallback */}
      {webglFailed ? (
        <FallbackGlobeSVG reducedMotion={reducedMotion} />
      ) : (
        <div ref={mountRef} className="relative z-10 h-full w-full cursor-grab active:cursor-grabbing" />
      )}

      {/* Subtle singular light filament connecting Hebrew and Georgian labels around Earth's perimeter */}
      <svg
        aria-hidden="true"
        viewBox="0 0 400 400"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 z-20 h-full w-full"
      >
        <defs>
          <linearGradient id="lv-stream-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#E8C783" stopOpacity="0.1" />
            <stop offset="50%" stopColor="#F5DFAD" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#E8C783" stopOpacity="0.1" />
          </linearGradient>
          <linearGradient id="lv-pulse-beam" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#E8C783" stopOpacity="0" />
            <stop offset="50%" stopColor="#FFF7DC" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#E8C783" stopOpacity="0" />
          </linearGradient>
        </defs>

        <path
          d="M 78 36 C 258 8, 386 124, 332 362"
          fill="none"
          stroke="url(#lv-stream-grad)"
          strokeWidth="1"
          opacity="0.7"
        />
        {!reducedMotion && (
          <path
            d="M 78 36 C 258 8, 386 124, 332 362"
            fill="none"
            stroke="url(#lv-pulse-beam)"
            strokeWidth="1.8"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="14 86"
            className="lv-light-stream"
          />
        )}
      </svg>

      {/* Glass-like dark luxury language labels positioned cleanly at outer corners */}
      <div className="pointer-events-none absolute inset-0 z-30">
        {/* Hebrew Language Label */}
        <div
          data-testid="globe-label-he"
          className={`absolute left-2 top-2 sm:left-4 sm:top-4 ${reducedMotion ? "" : "lv-float-a"}`}
        >
          <div className="relative flex items-center gap-2 rounded-xl border border-[#E8C783]/35 bg-[linear-gradient(155deg,rgba(25,31,49,0.88),rgba(13,17,29,0.94))] px-3 py-1.5 shadow-[inset_0_1px_0_rgba(255,245,214,0.16),0_10px_24px_-8px_rgba(0,0,0,0.7),0_0_20px_-6px_rgba(232,199,131,0.22)] sm:rounded-2xl sm:px-3.5 sm:py-2">
            <span aria-hidden="true" className="h-3 w-0.5 rounded-full bg-gradient-to-b from-[#F5DFAD] to-[#C9A96E]" />
            <span
              dir="rtl"
              lang="he"
              className="font-read text-sm font-semibold tracking-wide text-[#FAF5E9] sm:text-base"
            >
              עברית
            </span>
          </div>
        </div>

        {/* Georgian Language Label */}
        <div
          data-testid="globe-label-ka"
          className={`absolute bottom-2 right-2 sm:bottom-4 sm:right-4 ${reducedMotion ? "" : "lv-float-b"}`}
        >
          <div className="relative flex items-center gap-2 rounded-xl border border-[#E8C783]/35 bg-[linear-gradient(155deg,rgba(25,31,49,0.88),rgba(13,17,29,0.94))] px-3 py-1.5 shadow-[inset_0_1px_0_rgba(255,245,214,0.16),0_10px_24px_-8px_rgba(0,0,0,0.7),0_0_20px_-6px_rgba(232,199,131,0.22)] sm:rounded-2xl sm:px-3.5 sm:py-2">
            <span
              dir="ltr"
              lang="ka"
              className="font-sans text-xs font-semibold tracking-[0.03em] text-[#FAF5E9] sm:text-sm"
            >
              ქართული
            </span>
            <span aria-hidden="true" className="h-3 w-0.5 rounded-full bg-gradient-to-b from-[#F5DFAD] to-[#C9A96E]" />
          </div>
        </div>
      </div>
    </div>
  );
}

function FallbackGlobeSVG({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <div className="relative z-10 grid h-full w-full place-items-center">
      <svg
        viewBox="0 0 320 320"
        className="h-[82%] w-[82%] max-h-[340px] max-w-[340px]"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="lv-fb-ocean" cx="38%" cy="34%" r="68%">
            <stop offset="0%" stopColor="#1A386D" />
            <stop offset="55%" stopColor="#0D1E3E" />
            <stop offset="100%" stopColor="#071022" />
          </radialGradient>
          <radialGradient id="lv-fb-halo" cx="50%" cy="50%" r="50%">
            <stop offset="76%" stopColor="#E8C783" stopOpacity="0" />
            <stop offset="93%" stopColor="#E8C783" stopOpacity="0.26" />
            <stop offset="100%" stopColor="#2D68C4" stopOpacity="0" />
          </radialGradient>
        </defs>

        <circle cx="160" cy="160" r="142" fill="url(#lv-fb-halo)" />
        <circle cx="160" cy="160" r="106" fill="url(#lv-fb-ocean)" stroke="#E8C783" strokeOpacity="0.55" strokeWidth="1.5" />

        <ellipse cx="160" cy="160" rx="106" ry="38" fill="none" stroke="#E8C783" strokeOpacity="0.14" />
        <ellipse cx="160" cy="160" rx="52" ry="106" fill="none" stroke="#E8C783" strokeOpacity="0.14" />
        <path
          d="M118 96 Q142 84 166 94 T206 112 Q220 132 198 148 Q174 154 156 140 Q138 158 148 188 Q166 208 152 228 Q132 214 126 178 Q112 140 118 96 Z"
          fill="#C5A261"
          fillOpacity="0.72"
          stroke="#F7E3B2"
          strokeWidth="1.1"
        />
        <path
          d="M174 114 Q198 108 214 126 Q226 148 206 168 Q186 158 178 140 Z"
          fill="#DEC082"
          fillOpacity="0.72"
          stroke="#F7E3B2"
          strokeWidth="1.1"
        />

        <ellipse
          cx="160"
          cy="160"
          rx="132"
          ry="42"
          transform="rotate(-22 160 160)"
          fill="none"
          stroke="#E8C783"
          strokeOpacity="0.4"
          strokeWidth="0.9"
          className={reducedMotion ? "" : "origin-center animate-pulse"}
        />
        <ellipse
          cx="160"
          cy="160"
          rx="142"
          ry="48"
          transform="rotate(28 160 160)"
          fill="none"
          stroke="#F5F1E8"
          strokeOpacity="0.24"
          strokeWidth="0.8"
        />
      </svg>
    </div>
  );
}
