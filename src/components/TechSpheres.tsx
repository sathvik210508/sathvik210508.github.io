import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

export interface TechItem {
  name: string;
  icon: string;
}

interface TechSpheresProps {
  technologies: TechItem[];
  onReady?: () => void;
  onTextureProgress?: (loaded: number, total: number) => void;
}

interface SphereBody {
  mesh: THREE.Mesh;
  name: string;
  radius: number;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  rotSpeed: THREE.Vector3;
  phase: number;
}

const FALLBACK_COLORS: Record<string, { bg: string; fg: string; label: string }> = {
  "C++": { bg: "#00599c", fg: "#fff", label: "C++" },
  Python: { bg: "#3776ab", fg: "#ffd43b", label: "Py" },
  Java: { bg: "#ea2d2e", fg: "#fff", label: "Jv" },
  JavaScript: { bg: "#f7df1e", fg: "#111", label: "JS" },
  React: { bg: "#20232a", fg: "#61dafb", label: "Re" },
  "Node.js": { bg: "#339933", fg: "#fff", label: "JS" },
  Express: { bg: "#1a1d24", fg: "#fff", label: "ex" },
  MongoDB: { bg: "#13aa52", fg: "#fff", label: "M" },
  MySQL: { bg: "#00758f", fg: "#f29111", label: "SQL" },
  Git: { bg: "#f05032", fg: "#fff", label: "Git" },
  GitHub: { bg: "#181717", fg: "#fff", label: "GH" },
  HTML5: { bg: "#e34f26", fg: "#fff", label: "5" },
  CSS3: { bg: "#1572b6", fg: "#fff", label: "3" },
  TensorFlow: { bg: "#ff6f00", fg: "#fff", label: "TF" }
};

/**
 * Generates an equirectangular ceramic-white sphere texture with the real
 * technology logo painted crisply on BOTH front and back hemispheres so
 * rotating spheres always display an unmistakable icon.
 */
function buildSphereTexture(techName: string, img?: HTMLImageElement): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  // Smooth matte-ceramic off-white gradient matching Ref 3
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, "#ffffff");
  baseGrad.addColorStop(0.5, "#f3f4fa");
  baseGrad.addColorStop(0.85, "#e2e5f0");
  baseGrad.addColorStop(1, "#cfd4e3");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle decorative equatorial tint ring
  ctx.strokeStyle = "rgba(169, 156, 255, 0.14)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.5);
  ctx.lineTo(w, h * 0.5);
  ctx.stroke();

  const drawLogoAt = (cx: number, cy: number) => {
    const iconSize = 186;
    if (img && img.complete) {
      // Soft halo plate behind dark/thin icons
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, iconSize * 0.62, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.72)";
      ctx.fill();
      ctx.restore();

      // Keep true logo aspect ratio (default to 1:1 for SVGs without explicit px dims)
      const natW = img.naturalWidth;
      const natH = img.naturalHeight;
      const aspect = natW > 0 && natH > 0 ? natW / natH : 1;
      let dw = iconSize;
      let dh = iconSize;
      if (aspect > 1) {
        dh = iconSize / aspect;
      } else {
        dw = iconSize * aspect;
      }
      try {
        ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
      } catch {
        // Ignore broken image decode errors and keep ceramic sphere clean
      }
    } else {
      const fb = FALLBACK_COLORS[techName] || { bg: "#5c6bc0", fg: "#fff", label: techName.slice(0, 2) };
      ctx.save();
      ctx.fillStyle = fb.bg;
      ctx.beginPath();
      ctx.roundRect(cx - 82, cy - 82, 164, 164, 34);
      ctx.fill();
      ctx.fillStyle = fb.fg;
      ctx.font = "800 68px 'Space Grotesk', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(fb.label, cx, cy + 4);
      ctx.restore();
    }
  };

  // Paint on both opposite faces of the sphere so it's readable from any angle
  drawLogoAt(w * 0.25, h * 0.5);
  drawLogoAt(w * 0.75, h * 0.5);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

export default function TechSpheres({
  technologies,
  onReady,
  onTextureProgress
}: TechSpheresProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<{ name: string; x: number; y: number } | null>(null);
  const readyRef = useRef(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "high-performance"
      });
    } catch {
      if (!readyRef.current) {
        readyRef.current = true;
        onReady?.();
      }
      return;
    }

    const scene = new THREE.Scene();
    const width = host.clientWidth || 640;
    const height = host.clientHeight || 460;

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 80);
    camera.position.set(0, 0, width < 520 ? 11.2 : 9.4);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);

    // Realistic ceramic studio reflections via PMREM + RoomEnvironment (matches Ref 3!)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.72;

    // Studio three-point lighting for rich 3D ball shading + soft contact shadows
    const hemi = new THREE.HemisphereLight(0xffffff, 0x3b3d59, 0.9);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffffff, 1.55);
    key.position.set(4.5, 6.2, 6.8);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    scene.add(key);

    const coolRim = new THREE.DirectionalLight(0xa99cff, 1.05);
    coolRim.position.set(-5.5, -2.5, -3.5);
    scene.add(coolRim);

    const mintRim = new THREE.DirectionalLight(0x65d9c2, 0.75);
    mintRim.position.set(5.2, -3.8, -2.8);
    scene.add(mintRim);

    const clusterGroup = new THREE.Group();
    scene.add(clusterGroup);

    const sphereGeo = new THREE.SphereGeometry(1, 44, 44);
    const bodies: SphereBody[] = [];
    const textures: THREE.CanvasTexture[] = [];

    // Seed positions in a lush clustered formation matching Ref 3
    technologies.forEach((tech, i) => {
      const radius = 0.64 + (i % 3) * 0.085;
      const goldenAngle = i * 2.3999632;
      const dist = 0.55 + Math.sqrt(i + 0.5) * 0.68;
      const tex = buildSphereTexture(tech.name);
      textures.push(tex);

      const mat = new THREE.MeshPhysicalMaterial({
        map: tex,
        color: 0xffffff,
        roughness: 0.24,
        metalness: 0.06,
        clearcoat: 0.78,
        clearcoatRoughness: 0.16,
        reflectivity: 0.85,
        envMapIntensity: 0.9
      });

      const mesh = new THREE.Mesh(sphereGeo, mat);
      mesh.scale.setScalar(radius);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = { index: i, name: tech.name };

      const pos = new THREE.Vector3(
        Math.cos(goldenAngle) * dist,
        Math.sin(goldenAngle) * dist * 0.72,
        ((i % 5) - 2) * 0.36
      );
      mesh.position.copy(pos);
      // Initial yaw so logo faces roughly forward toward camera
      mesh.rotation.y = (i % 2 === 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.45;
      mesh.rotation.x = (Math.random() - 0.5) * 0.25;

      clusterGroup.add(mesh);
      bodies.push({
        mesh,
        name: tech.name,
        radius,
        position: pos,
        velocity: new THREE.Vector3(
          (Math.random() - 0.5) * 0.015,
          (Math.random() - 0.5) * 0.015,
          (Math.random() - 0.5) * 0.008
        ),
        rotSpeed: new THREE.Vector3(
          (Math.random() - 0.5) * 0.003,
          (Math.random() - 0.5) * 0.005,
          (Math.random() - 0.5) * 0.002
        ),
        phase: Math.random() * Math.PI * 2
      });
    });

    // Load actual devicon SVGs asynchronously and update textures seamlessly
    let cancelled = false;
    let settledCount = 0;
    const total = technologies.length;

    technologies.forEach((tech, i) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      const finishOne = (loadedImg?: HTMLImageElement) => {
        if (cancelled) return;
        if (loadedImg) {
          const nextTex = buildSphereTexture(tech.name, loadedImg);
          const oldTex = textures[i];
          textures[i] = nextTex;
          const mat = bodies[i].mesh.material as THREE.MeshPhysicalMaterial;
          mat.map = nextTex;
          mat.needsUpdate = true;
          oldTex?.dispose();
        }
        settledCount += 1;
        onTextureProgress?.(settledCount, total);
      };

      img.onload = () => finishOne(img);
      img.onerror = () => finishOne(undefined);
      img.src = `https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/${tech.icon}.svg`;
    });

    // Interactive pointer repulsion + hover tooltip raycasting
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2(99, 99);
    const pointerWorld = new THREE.Vector3(99, 99, 0);
    const planeZ0 = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    let pointerActive = false;

    const updatePointer = (clientX: number, clientY: number) => {
      const rect = host.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      raycaster.ray.intersectPlane(planeZ0, pointerWorld);
      pointerActive = true;

      const hits = raycaster.intersectObjects(clusterGroup.children, false);
      if (hits.length > 0) {
        const hitMesh = hits[0].object as THREE.Mesh;
        setHovered({
          name: String(hitMesh.userData.name || ""),
          x: clientX - rect.left,
          y: clientY - rect.top
        });
        host.style.cursor = "grab";
      } else {
        setHovered(null);
        host.style.cursor = "default";
      }
    };

    const onPointerMove = (e: PointerEvent) => updatePointer(e.clientX, e.clientY);
    const onPointerLeave = () => {
      pointerActive = false;
      setHovered(null);
      host.style.cursor = "default";
    };
    const onPointerDown = (e: PointerEvent) => {
      // Gentle impulse kick on click/tap!
      updatePointer(e.clientX, e.clientY);
      bodies.forEach((b) => {
        const diff = b.position.clone().sub(pointerWorld);
        const dist = diff.length();
        if (dist < 2.8 && dist > 0.001) {
          diff.normalize();
          b.velocity.addScaledVector(diff, (2.8 - dist) * 0.065);
        }
      });
    };

    host.addEventListener("pointermove", onPointerMove);
    host.addEventListener("pointerleave", onPointerLeave);
    host.addEventListener("pointerdown", onPointerDown);

    const resize = () => {
      const w = host.clientWidth || 640;
      const h = host.clientHeight || 460;
      camera.aspect = w / h;
      camera.position.z = w < 520 ? 11.4 : w < 780 ? 10.2 : 9.1;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObs = new ResizeObserver(resize);
    resizeObs.observe(host);

    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const tempDiff = new THREE.Vector3();
    const clock = new THREE.Clock();
    let raf = 0;

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      // Gentle magnetic center cluster attraction + buoyancy + pointer repulsion
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];

        // Pull toward center elliptically so spheres cluster tightly like Ref 3
        b.velocity.x += -b.position.x * 0.0038;
        b.velocity.y += -b.position.y * 0.0052;
        b.velocity.z += -b.position.z * 0.0068;

        if (!prefersReduced) {
          b.velocity.x += Math.sin(t * 0.75 + b.phase) * 0.00045;
          b.velocity.y += Math.cos(t * 0.92 + b.phase * 1.3) * 0.00055;
        }

        // Smooth cursor push-away!
        if (pointerActive) {
          tempDiff.copy(b.position).sub(pointerWorld);
          tempDiff.z *= 0.35;
          const dist = tempDiff.length();
          const pushRadius = 2.05;
          if (dist < pushRadius && dist > 0.001) {
            tempDiff.normalize();
            const strength = (1 - dist / pushRadius) * 0.032;
            b.velocity.addScaledVector(tempDiff, strength);
          }
        }

        b.velocity.multiplyScalar(0.945);
        b.position.add(b.velocity);

        // Soft outer boundary
        b.position.x = THREE.MathUtils.clamp(b.position.x, -4.4, 4.4);
        b.position.y = THREE.MathUtils.clamp(b.position.y, -2.55, 2.55);
        b.position.z = THREE.MathUtils.clamp(b.position.z, -1.7, 1.7);
      }

      // Pairwise sphere-to-sphere elastic collision resolution (prevents clipping!)
      for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) {
          const a = bodies[i];
          const b = bodies[j];
          tempDiff.copy(b.position).sub(a.position);
          const dist = tempDiff.length();
          const minDist = a.radius + b.radius + 0.08;
          if (dist < minDist && dist > 0.0001) {
            const overlap = (minDist - dist) * 0.5;
            tempDiff.normalize();
            a.position.addScaledVector(tempDiff, -overlap);
            b.position.addScaledVector(tempDiff, overlap);

            const relVel = tempDiff.dot(b.velocity) - tempDiff.dot(a.velocity);
            if (relVel < 0) {
              const impulse = relVel * 0.58;
              a.velocity.addScaledVector(tempDiff, impulse);
              b.velocity.addScaledVector(tempDiff, -impulse);
            }
          }
        }
      }

      // Apply transforms & keep logos subtly facing camera with gentle sway
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        b.mesh.position.copy(b.position);
        if (!prefersReduced) {
          b.mesh.rotation.y += b.rotSpeed.y + b.velocity.x * 0.28;
          b.mesh.rotation.x += b.rotSpeed.x - b.velocity.y * 0.24;
          b.mesh.rotation.z += b.rotSpeed.z;
          // Gentle return toward readable frontal yaw so icons stay recognizable
          const targetYaw = Math.round(b.mesh.rotation.y / Math.PI) * Math.PI;
          b.mesh.rotation.y = THREE.MathUtils.lerp(b.mesh.rotation.y, targetYaw, 0.008);
          b.mesh.rotation.x = THREE.MathUtils.lerp(b.mesh.rotation.x, 0, 0.015);
          b.mesh.rotation.z = THREE.MathUtils.lerp(b.mesh.rotation.z, 0, 0.015);
        }
      }

      renderer.render(scene, camera);

      if (!readyRef.current) {
        readyRef.current = true;
        onReady?.();
      }
    };

    animate();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      resizeObs.disconnect();
      host.removeEventListener("pointermove", onPointerMove);
      host.removeEventListener("pointerleave", onPointerLeave);
      host.removeEventListener("pointerdown", onPointerDown);
      sphereGeo.dispose();
      textures.forEach((tex) => tex.dispose());
      bodies.forEach((b) => (b.mesh.material as THREE.Material).dispose());
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [technologies, onReady, onTextureProgress]);

  return (
    <div className="tech-spheres-wrap">
      <div
        ref={hostRef}
        className="tech-spheres-canvas"
        aria-label="Interactive 3D technology spheres"
      />
      {hovered && (
        <div
          className="tech-sphere-tooltip"
          style={{
            left: `${hovered.x}px`,
            top: `${Math.max(12, hovered.y - 36)}px`
          }}
        >
          {hovered.name}
        </div>
      )}
    </div>
  );
}
