import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

const VERTEX_SHADER = `
  uniform float uTime;
  uniform float uWaveSpeed;
  uniform float uDomeHeight;
  uniform float uPixelRatio;

  attribute vec3 aGrid;
  attribute vec3 aScatter;

  varying vec2 vUv;
  varying float vBrightness;
  varying float vDepthFade;
  varying float vKind;
  varying float vEdgeFade;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  vec3 domePosition(float u, float v, float t, out float waveVal) {
    float spanX = 22.0;
    float x = u * spanX;
    float z = mix(7.2, -17.5, v);

    float archX = x / 13.25;
    float archZ = (z + 7.5) / 14.7;
    float domeShape = 1.0 - 0.56 * archX * archX - 0.38 * archZ * archZ;

    float w1 = sin(x * 0.42 - t * 0.72 + z * 0.22);
    float w2 = cos(x * 0.24 + z * 0.34 - t * 0.48);
    float w3 = sin((x * 0.16 - z * 0.28) + t * 0.36);
    waveVal = w1 * 0.48 + w2 * 0.34 + w3 * 0.18;

    float y = (domeShape * 4.2 - 4.45) * uDomeHeight + waveVal * 0.28 * uDomeHeight;
    return vec3(x, y, z);
  }

  void main() {
    vUv = uv;
    float t = uTime * uWaveSpeed;
    float kind = aGrid.z;
    vKind = kind;

    float uRaw = aGrid.x + t * 0.011;
    float u = fract(uRaw * 0.5 + 0.5) * 2.0 - 1.0;
    float v = aGrid.y;

    float edgeFade = smoothstep(1.0, 0.72, abs(u));

    if (kind > 0.5) {
      float su = fract(aScatter.x + t * 0.008) * 2.0 - 1.0;
      float sv = clamp(aScatter.y, 0.72, 1.08);
      float wVal;
      vec3 basePos = domePosition(su, min(sv, 1.0), t, wVal);
      float lift = (sv - 0.76) * 2.1 + 0.25 + sin(t * 0.9 + aScatter.z * 6.2831) * 0.12;
      vec3 worldPos = basePos + vec3(0.0, lift, -sv * 1.4);

      float size = mix(0.08, 0.13, fract(aScatter.z * 13.7));
      vec3 right = vec3(1.0, 0.0, 0.0) * size;
      vec3 up = vec3(0.0, 1.0, 0.0) * size * 1.15;

      vec3 displaced = worldPos + right * position.x + up * position.y;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);

      float twinkle = 0.45 + 0.55 * sin(t * 1.4 + aScatter.z * 25.0);
      vBrightness = 0.35 * twinkle;
      vDepthFade = smoothstep(1.12, 0.74, sv) * 0.68;
      vEdgeFade = smoothstep(1.0, 0.65, abs(su));
      return;
    }

    float waveVal;
    vec3 center = domePosition(u, v, t, waveVal);

    float shimmerWave = 0.5 + 0.5 * sin(u * 14.0 - t * 1.05 + v * 7.0);
    float randPhase = hash12(vec2(floor(aGrid.x * 180.0), floor(v * 90.0)));
    float localPulse = 0.5 + 0.5 * sin(t * 1.55 + randPhase * 6.2831);

    float perspScale = mix(1.0, 0.72, v);
    float width = 0.068 * perspScale;
    float height = 0.215 * perspScale * (0.92 + 0.18 * waveVal);

    vec3 upAxis = normalize(vec3(center.x * 0.012, 1.0, 0.18));
    vec3 rightAxis = normalize(cross(upAxis, vec3(0.0, 0.0, 1.0)));

    vec3 vertexPos = center + rightAxis * (position.x * width) + upAxis * (position.y * height);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vertexPos, 1.0);

    float band = smoothstep(-0.35, 0.75, waveVal);
    float brightness = mix(0.28, 1.0, band * 0.68 + shimmerWave * 0.2 + localPulse * 0.12);
    float horizonDissolve = smoothstep(1.02, 0.78, v + (randPhase - 0.5) * 0.14);

    vBrightness = brightness;
    vDepthFade = mix(1.0, 0.22, pow(v, 1.25)) * horizonDissolve;
    vEdgeFade = edgeFade;
  }
`;

const FRAGMENT_SHADER = `
  uniform vec3 uDashColor;
  uniform vec3 uMidColor;
  uniform vec3 uHorizonColor;
  uniform float uGlowIntensity;
  uniform float uFadeIn;

  varying vec2 vUv;
  varying float vBrightness;
  varying float vDepthFade;
  varying float vKind;
  varying float vEdgeFade;

  void main() {
    vec2 p = vUv - 0.5;

    if (vKind > 0.5) {
      float d = length(p);
      float core = smoothstep(0.32, 0.06, d);
      float halo = exp(-d * d * 18.0) * 0.45 * uGlowIntensity;
      vec3 col = mix(uHorizonColor, uMidColor, vBrightness);
      float alpha = (core + halo) * vBrightness * vDepthFade * vEdgeFade * uFadeIn;
      if (alpha < 0.004) discard;
      gl_FragColor = vec4(col * alpha, alpha);
      return;
    }

    float segHalf = 0.27;
    vec2 q = vec2(p.x, p.y - clamp(p.y, -segHalf, segHalf));
    float d = length(q);

    float core = smoothstep(0.14, 0.035, d);
    float halo = exp(-d * d * 28.0) * 0.32 * uGlowIntensity * (0.4 + 0.6 * vDepthFade);

    vec3 baseCol = mix(uHorizonColor, uMidColor, smoothstep(0.15, 0.65, vDepthFade));
    vec3 finalCol = mix(baseCol, uDashColor, smoothstep(0.55, 1.0, vBrightness * (0.45 + 0.55 * vDepthFade)));

    float alpha = (core * 0.92 + halo) * (0.28 + 0.72 * vBrightness) * vDepthFade * vEdgeFade * uFadeIn;
    if (alpha < 0.004) discard;

    gl_FragColor = vec4(finalCol * alpha, alpha);
  }
`;

export default function DashDomeField({
  dashColor = "#f2f2f2",
  midColor = "#8a8a8f",
  horizonColor = "#3a3a3f",
  glowIntensity = 1,
  waveSpeed = 1,
  domeHeight = 1,
  className = "",
}) {
  const containerRef = useRef(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const uniformsRef = useRef(null);
  const propsRef = useRef({
    dashColor,
    midColor,
    horizonColor,
    glowIntensity,
    waveSpeed,
    domeHeight,
  });

  propsRef.current = {
    dashColor,
    midColor,
    horizonColor,
    glowIntensity,
    waveSpeed,
    domeHeight,
  };

  useEffect(() => {
    if (!uniformsRef.current) return;
    uniformsRef.current.uDashColor.value.set(dashColor);
    uniformsRef.current.uMidColor.value.set(midColor);
    uniformsRef.current.uHorizonColor.value.set(horizonColor);
    uniformsRef.current.uGlowIntensity.value = glowIntensity;
    uniformsRef.current.uWaveSpeed.value = waveSpeed;
    uniformsRef.current.uDomeHeight.value = domeHeight;
  }, [dashColor, midColor, horizonColor, glowIntensity, waveSpeed, domeHeight]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return undefined;
    }

    if (!renderer || !renderer.getContext()) {
      setWebglFailed(true);
      return undefined;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x000000, 0);

    const canvas = renderer.domElement;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    canvas.style.pointerEvents = "none";
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 120);
    camera.position.set(0, 2.2, 12.0);
    camera.lookAt(0, 0.2, -10.0);

    const cols = 148;
    const rows = 48;
    const gridCount = cols * rows;
    const scatterCount = 1100;
    const totalCount = gridCount + scatterCount;

    const baseGeo = new THREE.PlaneGeometry(1, 1);
    const gridAttr = new Float32Array(totalCount * 3);
    const scatterAttr = new Float32Array(totalCount * 3);

    let idx = 0;
    for (let r = 0; r < rows; r += 1) {
      const v = r / (rows - 1);
      for (let c = 0; c < cols; c += 1) {
        const u = (c / cols) * 2 - 1;
        const jitterU = ((Math.sin(c * 12.9898 + r * 78.233) * 43758.5453) % 1) * 0.003;
        gridAttr[idx * 3] = u + jitterU;
        gridAttr[idx * 3 + 1] = v;
        gridAttr[idx * 3 + 2] = 0;
        idx += 1;
      }
    }

    const seed = (n) => {
      const s = Math.sin(n * 12.9898 + 4.1414) * 43758.5453;
      return s - Math.floor(s);
    };

    for (let i = 0; i < scatterCount; i += 1) {
      gridAttr[idx * 3] = 0;
      gridAttr[idx * 3 + 1] = 0;
      gridAttr[idx * 3 + 2] = 1;

      scatterAttr[idx * 3] = seed(i * 3 + 1) * 2 - 1;
      scatterAttr[idx * 3 + 1] = 0.74 + seed(i * 3 + 2) * 0.32;
      scatterAttr[idx * 3 + 2] = seed(i * 3 + 3);
      idx += 1;
    }

    baseGeo.setAttribute("aGrid", new THREE.InstancedBufferAttribute(gridAttr, 3));
    baseGeo.setAttribute("aScatter", new THREE.InstancedBufferAttribute(scatterAttr, 3));

    const motionQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : { matches: false, addEventListener: () => {}, removeEventListener: () => {} };

    const uniforms = {
      uTime: { value: 0 },
      uWaveSpeed: { value: propsRef.current.waveSpeed },
      uDomeHeight: { value: propsRef.current.domeHeight },
      uPixelRatio: { value: dpr },
      uDashColor: { value: new THREE.Color(propsRef.current.dashColor) },
      uMidColor: { value: new THREE.Color(propsRef.current.midColor) },
      uHorizonColor: { value: new THREE.Color(propsRef.current.horizonColor) },
      uGlowIntensity: { value: propsRef.current.glowIntensity },
      uFadeIn: { value: motionQuery.matches ? 1 : 0 },
    };
    uniformsRef.current = uniforms;

    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const mesh = new THREE.InstancedMesh(baseGeo, material, totalCount);
    mesh.frustumCulled = false;
    scene.add(mesh);

    const updateSize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.fov = w < 640 ? 52 : 44;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
    };

    updateSize();

    let resizeObserver = null;
    if (typeof ResizeObserver === "function") {
      resizeObserver = new ResizeObserver(updateSize);
      resizeObserver.observe(container);
    } else {
      window.addEventListener("resize", updateSize);
    }

    let rafId = 0;
    let lastNow = performance.now();
    let elapsed = 0;
    let fadeProgress = motionQuery.matches ? 1 : 0;
    let disposed = false;

    const renderFrame = (now) => {
      if (disposed) return;
      const dt = Math.min((now - lastNow) / 1000, 0.05);
      lastNow = now;

      if (!motionQuery.matches) {
        elapsed += dt;
        if (fadeProgress < 1) {
          fadeProgress = Math.min(1, fadeProgress + dt / 0.75);
          uniforms.uFadeIn.value = fadeProgress * (2 - fadeProgress);
        }
        uniforms.uTime.value = elapsed;
        renderer.render(scene, camera);
        if (!document.hidden) {
          rafId = window.requestAnimationFrame(renderFrame);
        }
      } else {
        uniforms.uFadeIn.value = 1;
        renderer.render(scene, camera);
      }
    };

    const startLoop = () => {
      if (disposed || document.hidden) return;
      lastNow = performance.now();
      if (motionQuery.matches) {
        renderer.render(scene, camera);
      } else if (!rafId) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    const handleMotionChange = () => {
      stopLoop();
      startLoop();
    };

    document.addEventListener("visibilitychange", handleVisibility);
    motionQuery.addEventListener("change", handleMotionChange);
    startLoop();

    return () => {
      disposed = true;
      stopLoop();
      document.removeEventListener("visibilitychange", handleVisibility);
      motionQuery.removeEventListener("change", handleMotionChange);
      if (resizeObserver) {
        resizeObserver.disconnect();
      } else {
        window.removeEventListener("resize", updateSize);
      }
      baseGeo.dispose();
      material.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
      uniformsRef.current = null;
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`rp-dash-field ${webglFailed ? "rp-dash-fallback" : ""} ${className}`}
    />
  );
}
