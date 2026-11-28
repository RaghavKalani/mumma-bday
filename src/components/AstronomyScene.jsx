import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Stars } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  calculateSolarSystem,
  VISUALIZATION_DATE,
} from "../services/astronomy";

const PLANET_STYLE = {
  Mercury: { size: 0.085, color: "#aaa59b", roughness: 0.96 },
  Venus: { size: 0.14, color: "#c9a86e", roughness: 0.88 },
  Earth: { size: 0.22, color: "#4d86a8", roughness: 0.72 },
  Moon: { size: 0.055, color: "#aaa79e", roughness: 0.96 },
  Mars: { size: 0.12, color: "#a85f48", roughness: 0.9 },
  Jupiter: { size: 0.36, color: "#bda183", roughness: 0.82 },
  Saturn: { size: 0.31, color: "#d1bd91", roughness: 0.86 },
  Uranus: { size: 0.21, color: "#84b4bd", roughness: 0.78 },
  Neptune: { size: 0.21, color: "#3f668f", roughness: 0.78 },
  Pluto: { size: 0.07, color: "#94877a", roughness: 0.96 },
};

function seededNoise(index, seed) {
  const value = Math.sin(index * 12.9898 + seed * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

function createNoiseGrid(columns, rows, seed) {
  const values = new Float32Array(columns * rows);
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      values[y * columns + x] = seededNoise(x + y * columns, seed);
    }
  }
  return { columns, rows, values };
}

function sampleNoise(grid, x, y) {
  const gridX = x * grid.columns;
  const gridY = y * (grid.rows - 1);
  const x0 = Math.floor(gridX) % grid.columns;
  const x1 = (x0 + 1) % grid.columns;
  const y0 = Math.floor(gridY);
  const y1 = Math.min(y0 + 1, grid.rows - 1);
  const tx = gridX - Math.floor(gridX);
  const ty = gridY - y0;
  const smoothX = tx * tx * (3 - 2 * tx);
  const smoothY = ty * ty * (3 - 2 * ty);
  const at = (column, row) => grid.values[row * grid.columns + column];
  const top = THREE.MathUtils.lerp(at(x0, y0), at(x1, y0), smoothX);
  const bottom = THREE.MathUtils.lerp(at(x0, y1), at(x1, y1), smoothX);
  return THREE.MathUtils.lerp(top, bottom, smoothY);
}

function createEarthTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  const image = context.createImageData(canvas.width, canvas.height);
  const continents = createNoiseGrid(9, 6, 4);
  const terrain = createNoiseGrid(38, 20, 17);
  const detail = createNoiseGrid(112, 56, 23);

  for (let y = 0; y < canvas.height; y += 1) {
    const latitude = Math.abs((y / canvas.height) * 2 - 1);
    for (let x = 0; x < canvas.width; x += 1) {
      const u = x / canvas.width;
      const v = y / canvas.height;
      const elevation = sampleNoise(continents, u, v) * 0.64
        + sampleNoise(terrain, u, v) * 0.25
        + sampleNoise(detail, u, v) * 0.11;
      const surface = sampleNoise(detail, u, v);
      let red;
      let green;
      let blue;

      if (elevation > 0.53) {
        const height = THREE.MathUtils.clamp((elevation - 0.53) * 7, 0, 1);
        red = 54 + height * 104 + surface * 18;
        green = 91 + height * 60 + surface * 24;
        blue = 45 + height * 28 + surface * 12;
        if (latitude > 0.83) {
          red = 205 + surface * 25;
          green = 211 + surface * 25;
          blue = 205 + surface * 25;
        }
      } else {
        const depth = THREE.MathUtils.clamp((0.53 - elevation) * 3, 0, 1);
        red = 16 + surface * 18;
        green = 67 + surface * 32 - depth * 25;
        blue = 120 + surface * 48 - depth * 34;
      }

      const pixel = (y * canvas.width + x) * 4;
      image.data[pixel] = red;
      image.data[pixel + 1] = green;
      image.data[pixel + 2] = blue;
      image.data[pixel + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function createEarthCloudTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  const image = context.createImageData(canvas.width, canvas.height);
  const clouds = createNoiseGrid(48, 24, 53);
  const wisps = createNoiseGrid(110, 56, 31);

  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      const u = x / canvas.width;
      const v = y / canvas.height;
      const coverage = sampleNoise(clouds, u, v) * 0.72 + sampleNoise(wisps, u, v) * 0.28;
      const alpha = THREE.MathUtils.clamp((coverage - 0.58) * 3.8, 0, 0.58);
      const pixel = (y * canvas.width + x) * 4;
      image.data[pixel] = 245;
      image.data[pixel + 1] = 248;
      image.data[pixel + 2] = 255;
      image.data[pixel + 3] = alpha * 255;
    }
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function createSaturnRingTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  const image = context.createImageData(canvas.width, canvas.height);
  const bands = [188, 171, 148, 204, 165, 133];

  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      const radius = Math.hypot((x / canvas.width - 0.5) * 2, (y / canvas.height - 0.5) * 2);
      const radialPosition = radius * 42 + Math.sin(radius * 19) * 0.7;
      const band = Math.floor(radialPosition) % bands.length;
      const ripple = Math.sin(radialPosition * 1.8) * 9 + Math.sin(radialPosition * 0.42) * 10;
      const gap = Math.sin(radius * 126) > 0.96 || Math.sin(radius * 37) > 0.985;
      const pixel = (y * canvas.width + x) * 4;
      image.data[pixel] = bands[band] + ripple;
      image.data[pixel + 1] = bands[band] - 11 + ripple;
      image.data[pixel + 2] = bands[band] - 35 + ripple;
      image.data[pixel + 3] = gap ? 34 : 205;
    }
  }
  context.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function createPlanetTexture(name) {
  if (name === "Earth") return createEarthTexture();

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  const style = PLANET_STYLE[name];

  context.fillStyle = style.color;
  context.fillRect(0, 0, canvas.width, canvas.height);

  if (name === "Moon") {
    context.fillStyle = "#9c9b95";
    context.fillRect(0, 0, canvas.width, canvas.height);
    drawCraters(context, 190, 11, 0.32);
  } else if (name === "Jupiter" || name === "Saturn") {
    const jupiter = name === "Jupiter";
    const palette = jupiter
      ? ["#b88863", "#e0c49d", "#8c654d", "#d4b28a", "#ad7958", "#e8d2ae"]
      : ["#b99f75", "#d5c49e", "#8f8067", "#e0d0a6", "#af9872", "#d4c29c"];
    for (let y = 0; y < canvas.height; y += 2) {
      const band = Math.floor((y + Math.sin(y * 0.035) * 10) / 18) % palette.length;
      const noise = seededNoise(y, name.length) * 0.16;
      context.globalAlpha = 0.72 + noise;
      context.fillStyle = palette[band];
      context.fillRect(0, y, canvas.width, 2 + seededNoise(y, 20) * 4);
    }
    context.globalAlpha = 1;
    if (jupiter) {
      context.fillStyle = "rgba(153,76,53,0.82)";
      context.beginPath();
      context.ellipse(346, 148, 34, 15, -0.08, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = "rgba(239,193,142,0.62)";
      context.lineWidth = 5;
      context.beginPath();
      context.ellipse(346, 148, 39, 19, -0.08, 0, Math.PI * 2);
      context.stroke();
    }
  } else if (name === "Mars") {
    for (let y = 0; y < canvas.height; y += 3) {
      const tone = Math.floor(seededNoise(y, 22) * 24);
      context.fillStyle = `rgba(${120 + tone},${60 + tone * 0.45},${42 + tone * 0.3},0.34)`;
      context.fillRect(0, y, canvas.width, 3);
    }
    context.fillStyle = "rgba(77,42,34,0.34)";
    for (let i = 0; i < 34; i += 1) {
      context.beginPath();
      context.ellipse(
        seededNoise(i, 22) * canvas.width,
        seededNoise(i, 24) * canvas.height,
        5 + seededNoise(i, 26) * 20,
        3 + seededNoise(i, 28) * 10,
        seededNoise(i, 30),
        0,
        Math.PI * 2,
      );
      context.fill();
    }
    drawCraters(context, 95, 32, 0.2);
    context.fillStyle = "rgba(241,222,195,0.75)";
    context.fillRect(0, 0, canvas.width, 6);
    context.fillRect(0, canvas.height - 6, canvas.width, 6);
  } else if (name === "Mercury") {
    context.fillStyle = "#aaa59b";
    context.fillRect(0, 0, canvas.width, canvas.height);
    drawCraters(context, 165, 31, 0.25);
  } else if (name === "Uranus" || name === "Neptune") {
    const palette = name === "Uranus"
      ? ["#77aeb6", "#8dc1c5", "#6d9fa9", "#a0c9c8"]
      : ["#244b78", "#376b9c", "#274e80", "#5186ae"];
    for (let y = 0; y < canvas.height; y += 3) {
      const band = Math.floor((y + Math.sin(y * 0.05) * 4) / 20) % palette.length;
      context.fillStyle = palette[band];
      context.globalAlpha = 0.44 + seededNoise(y, name.length) * 0.3;
      context.fillRect(0, y, canvas.width, 3);
    }
    context.globalAlpha = 1;
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function drawCraters(context, count, seed, opacity) {
  for (let i = 0; i < count; i += 1) {
    const x = seededNoise(i, seed) * context.canvas.width;
    const y = seededNoise(i, seed + 2) * context.canvas.height;
    const radius = 1.5 + seededNoise(i, seed + 4) * 9;
    context.fillStyle = `rgba(35,34,31,${opacity})`;
    context.beginPath();
    context.ellipse(x, y, radius * 1.2, radius, seededNoise(i, seed + 6), 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = "rgba(231,226,210,0.28)";
    context.lineWidth = Math.max(1, radius * 0.12);
    context.beginPath();
    context.ellipse(x - radius * 0.12, y - radius * 0.12, radius * 0.92, radius * 0.72, 0, Math.PI * 1.05, Math.PI * 1.85);
    context.stroke();
  }
}

function Planet({ name, position, reducedMotion }) {
  const mesh = useRef();
  const texture = useMemo(() => createPlanetTexture(name), [name]);
  const ringTexture = useMemo(() => name === "Saturn" ? createSaturnRingTexture() : null, [name]);
  const style = PLANET_STYLE[name];

  useEffect(() => () => {
    texture.dispose();
    ringTexture?.dispose();
  }, [ringTexture, texture]);

  useFrame((_, delta) => {
    if (mesh.current && !reducedMotion) {
      const speed = name === "Jupiter" ? 0.13 : name === "Saturn" ? 0.11 : 0.045;
      mesh.current.rotation.y += delta * speed;
    }
  });

  return (
    <mesh ref={mesh} position={position}>
      <sphereGeometry args={[style.size, 48, 40]} />
      <meshStandardMaterial map={texture} roughness={style.roughness} metalness={0.02} />
      {name === "Saturn" && (
        <mesh rotation={[Math.PI / 2.2, 0, 0]}>
          <ringGeometry args={[0.38, 0.92, 96]} />
          <meshStandardMaterial
            map={ringTexture}
            transparent
            opacity={0.9}
            side={THREE.DoubleSide}
            roughness={0.95}
            depthWrite={false}
          />
        </mesh>
      )}
    </mesh>
  );
}

function OrbitPath({ radius, tilt = 0 }) {
  const points = useMemo(() => {
    return Array.from({ length: 129 }, (_, i) => {
      const angle = (i / 128) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
    });
  }, [radius]);
  const geometry = useMemo(() => new THREE.BufferGeometry().setFromPoints(points), [points]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <line geometry={geometry} rotation={[0, 0, tilt]}>
      <lineBasicMaterial color="#8792a5" transparent opacity={0.13} depthWrite={false} />
    </line>
  );
}

function Sun({ reducedMotion }) {
  const sun = useRef();
  useFrame((_, delta) => {
    if (sun.current && !reducedMotion) sun.current.rotation.y += delta * 0.025;
  });
  return (
    <group>
      <mesh ref={sun}>
        <sphereGeometry args={[0.52, 36, 36]} />
        <meshBasicMaterial color="#fff1b9" />
      </mesh>
      <mesh scale={1.28}>
        <sphereGeometry args={[0.52, 24, 24]} />
        <meshBasicMaterial color="#d7a84b" transparent opacity={0.09} side={THREE.BackSide} />
      </mesh>
      <pointLight position={[0, 0, 0]} intensity={38} distance={28} decay={1.5} color="#fff4cf" />
    </group>
  );
}

function EarthAndMoon({ earthPosition, moonRelative, reducedMotion }) {
  const earth = useRef();
  const clouds = useRef();
  const moon = useRef();
  const earthTexture = useMemo(() => createPlanetTexture("Earth"), []);
  const cloudTexture = useMemo(() => createEarthCloudTexture(), []);
  const moonTexture = useMemo(() => createPlanetTexture("Moon"), []);

  useEffect(() => () => {
    earthTexture.dispose();
    cloudTexture.dispose();
    moonTexture.dispose();
  }, [cloudTexture, earthTexture, moonTexture]);

  useFrame((_, delta) => {
    if (!reducedMotion) {
      if (earth.current) earth.current.rotation.y += delta * 0.09;
      if (clouds.current) clouds.current.rotation.y += delta * 0.095;
      if (moon.current) moon.current.rotation.y += delta * 0.018;
    }
  });

  const moonOffset = new THREE.Vector3(
    moonRelative.x * 0.62,
    moonRelative.y * 0.62,
    moonRelative.z * 0.62,
  );

  return (
    <group position={earthPosition}>
      <mesh ref={earth} rotation={[0, 0, THREE.MathUtils.degToRad(-23.4)]}>
        <sphereGeometry args={[0.22, 48, 40]} />
        <meshStandardMaterial map={earthTexture} roughness={0.68} metalness={0.02} />
      </mesh>
      <mesh ref={clouds} rotation={[0, 0, THREE.MathUtils.degToRad(-23.4)]} scale={1.012}>
        <sphereGeometry args={[0.22, 48, 40]} />
        <meshStandardMaterial map={cloudTexture} transparent opacity={0.64} depthWrite={false} roughness={1} />
      </mesh>
      <mesh ref={moon} position={moonOffset}>
        <sphereGeometry args={[0.055, 32, 28]} />
        <meshStandardMaterial map={moonTexture} roughness={0.96} metalness={0} />
      </mesh>
    </group>
  );
}

function CameraRig({ reducedMotion }) {
  const { camera, size } = useThree();
  const elapsed = useRef(0);
  useEffect(() => {
    const isMobile = size.width < 680;
    if (camera.isPerspectiveCamera) {
      camera.fov = isMobile ? 50 : 42;
      camera.updateProjectionMatrix();
    }
  }, [camera, size.width]);
  useFrame((_, delta) => {
    if (reducedMotion) return;
    elapsed.current += delta;
    const phase = elapsed.current % 24;
    const mobile = size.width < 680;
    const mobilePullback = mobile ? 5.5 : 0;
    const earthPullback = mobile ? 1.6 : 0;
    let target = new THREE.Vector3(0, 0.2, 0);
    let position = new THREE.Vector3(0, 7.5 + mobilePullback * 0.25, 15 + mobilePullback);

    if (phase > 6 && phase <= 14) {
      target = new THREE.Vector3(3.9, 0.1, 0);
      position = new THREE.Vector3(3.9, 2.7, 7.2 + earthPullback);
    } else if (phase > 14) {
      target = new THREE.Vector3(3.9, 0.1, 0);
      position = new THREE.Vector3(4.35, 1.4, 4.6 + earthPullback);
    }

    camera.position.lerp(position, 0.012);
    camera.lookAt(target);
  });
  return null;
}

function Scene({ reducedMotion }) {
  const [simulatedDate, setSimulatedDate] = useState(VISUALIZATION_DATE);
  useEffect(() => {
    if (reducedMotion) return undefined;
    let frame;
    const start = performance.now();
    const tick = (now) => {
      const elapsedDays = ((now - start) / 1000) * 2.5;
      setSimulatedDate(new Date(VISUALIZATION_DATE.getTime() + elapsedDays * 86400000));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reducedMotion]);

  const data = useMemo(() => calculateSolarSystem(simulatedDate), [simulatedDate]);
  const earth = data.planets.find((planet) => planet.name === "Earth");

  return (
    <>
      <ambientLight intensity={0.025} />
      <Sun reducedMotion={reducedMotion} />
      <Stars radius={42} depth={18} count={850} factor={1.35} saturation={0} fade speed={reducedMotion ? 0 : 0.08} />
      {[2.15, 3.05, 3.9, 4.75, 6.15, 7.55, 8.85, 10.05, 11.1].map((radius) => (
        <OrbitPath key={radius} radius={radius} tilt={(radius * 0.015) % 0.12} />
      ))}
      {data.planets.map((planet) =>
        planet.name === "Earth" ? null : (
          <Planet
            key={planet.name}
            name={planet.name}
            position={planet.position}
            reducedMotion={reducedMotion}
          />
        ),
      )}
      {earth && (
        <EarthAndMoon
          earthPosition={earth.position}
          moonRelative={data.moonRelative}
          reducedMotion={reducedMotion}
        />
      )}
      <CameraRig reducedMotion={reducedMotion} />
      <OrbitControls
        makeDefault
        enablePan={false}
        enableZoom
        enableDamping
        dampingFactor={0.04}
        rotateSpeed={0.32}
        zoomSpeed={0.45}
        minDistance={3}
        maxDistance={26}
      />
    </>
  );
}

export default function AstronomyScene() {
  const [reducedMotion, setReducedMotion] = useState(false);
  const [hasWebGl, setHasWebGl] = useState(true);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener?.("change", update);

    try {
      const canvas = document.createElement("canvas");
      setHasWebGl(Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl") || canvas.getContext("experimental-webgl")));
    } catch {
      setHasWebGl(false);
    }
    return () => media.removeEventListener?.("change", update);
  }, []);

  if (!hasWebGl) {
    return (
      <div className="astronomy-fallback" role="img" aria-label="Moon and Earth astronomy fallback">
        <div className="fallback-orbit fallback-orbit-one" />
        <div className="fallback-orbit fallback-orbit-two" />
        <div className="fallback-earth" />
        <div className="fallback-moon" />
        <p>29 November 1980 · Saharanpur</p>
      </div>
    );
  }

  return (
    <div className="astronomy-canvas" role="img" aria-label="Calculated 3D solar system for 29 November 1980">
      <Suspense fallback={<div className="scene-loading">Setting the sky in place...</div>}>
        <Canvas
          camera={{ position: [0, 7.5, 15], fov: 42, near: 0.1, far: 100 }}
          dpr={[1, 1.5]}
          gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        >
          <Scene reducedMotion={reducedMotion} />
        </Canvas>
      </Suspense>
    </div>
  );
}
