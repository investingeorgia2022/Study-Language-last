import { AdditiveBlending, BackSide, Color, FrontSide, ShaderMaterial, Vector3 } from "three";

/**
 * Outer Fresnel atmospheric glow: crisp sapphire rim transitioning smoothly into
 * warm champagne-gold scatter on the sunlit limb.
 */
export function createAtmosphereMaterial(lightDir = new Vector3(1, 0.5, 0.8).normalize()): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uLightDir: { value: lightDir.clone() },
      uGoldColor: { value: new Color("#E8C783") },
      uBlueColor: { value: new Color("#3A7AE0") },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uLightDir;
      uniform vec3 uGoldColor;
      uniform vec3 uBlueColor;
      uniform float uTime;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      void main() {
        vec3 n = normalize(vWorldNormal);
        vec3 v = normalize(vViewDir);
        float rim = pow(clamp(0.61 - dot(n, -v), 0.0, 1.0), 3.6);
        float sunBias = clamp(dot(n, normalize(uLightDir)) * 0.5 + 0.5, 0.0, 1.0);
        vec3 tint = mix(uBlueColor, uGoldColor, smoothstep(0.32, 0.92, sunBias));
        float dayFalloff = mix(0.45, 1.0, smoothstep(0.1, 0.78, sunBias));
        float breathe = 0.96 + 0.04 * sin(uTime * 0.9);
        gl_FragColor = vec4(tint * 1.08, rim * 0.62 * dayFalloff * breathe);
      }
    `,
    side: BackSide,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
}

/**
 * Subtle inner atmospheric veil hugging the Earth's horizon edge for soft 3D depth.
 */
export function createInnerRimMaterial(lightDir = new Vector3(1, 0.5, 0.8).normalize()): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uLightDir: { value: lightDir.clone() },
      uGoldColor: { value: new Color("#F5DFAD") },
      uBlueColor: { value: new Color("#4F8FEF") },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uLightDir;
      uniform vec3 uGoldColor;
      uniform vec3 uBlueColor;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      void main() {
        vec3 n = normalize(vWorldNormal);
        vec3 v = normalize(vViewDir);
        float fresnel = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 4.2);
        float sun = clamp(dot(n, normalize(uLightDir)) * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uBlueColor, uGoldColor, smoothstep(0.38, 0.92, sun));
        float terminator = mix(0.28, 1.0, smoothstep(0.15, 0.82, sun));
        gl_FragColor = vec4(col, fresnel * 0.30 * terminator);
      }
    `,
    side: FrontSide,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
}

/**
 * Delicate distant starfield (tiny pinpoint stars with restrained slow twinkle).
 */
export function createStarfieldMaterial(pixelRatio: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      attribute float aSpeed;
      attribute vec3 aColor;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vTwinkle;
      varying vec3 vColor;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vTwinkle = 0.45 + 0.55 * (0.5 + 0.5 * sin(uTime * aSpeed + aPhase));
        vColor = aColor;
        gl_PointSize = clamp(aSize * uPixelRatio * (8.5 / max(2.0, -mvPosition.z)), 1.2, 5.2);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vTwinkle;
      varying vec3 vColor;
      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c) * 2.0;
        if (d > 1.0) discard;
        float core = exp(-d * d * 5.8);
        gl_FragColor = vec4(vColor, core * vTwinkle * 0.62);
      }
    `,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
}
