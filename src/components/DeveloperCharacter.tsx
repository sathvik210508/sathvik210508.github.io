import { useEffect, useRef } from "react";
import * as THREE from "three";

interface DeveloperCharacterProps {
  onReady?: () => void;
}

interface KeyframePose {
  posX: number;
  posY: number;
  camZ: number;
  rotY: number;
  rotX: number;
  scale: number;
  opacity: number;
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(t: number) {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

/**
 * Generates a subtle glossy fabric/skin procedural roughness bump texture
 * so surfaces feel soft and sculpted like a Pixar-style 3D vinyl figure.
 */
function createSubtleNoiseTexture(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const img = ctx.createImageData(size, size);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = 122 + Math.floor((Math.random() - 0.5) * 14);
      img.data[i] = n;
      img.data[i + 1] = n;
      img.data[i + 2] = n;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

/**
 * Creates a crisp glowing IDE screen texture for the laptop display.
 */
function createScreenTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 320;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, "#12172a");
  grad.addColorStop(0.55, "#191c36");
  grad.addColorStop(1, "#122933");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Window bar
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.fillRect(0, 0, w, 26);
  ["#ff6b7a", "#f7c95c", "#65d9c2"].forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(20 + i * 16, 13, 4.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Sidebar
  ctx.fillStyle = "rgba(255,255,255,0.03)";
  ctx.fillRect(0, 26, 78, h - 26);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i === 1 ? "rgba(169,156,255,0.45)" : "rgba(255,255,255,0.12)";
    ctx.fillRect(14, 48 + i * 24, 44 - (i % 2) * 10, 7);
  }

  // Stylized code lines
  const lines = [
    { x: 96, w: 120, c: "#a99cff" },
    { x: 114, w: 175, c: "#65d9c2" },
    { x: 114, w: 140, c: "#e6e3ff" },
    { x: 132, w: 205, c: "#88a8ff" },
    { x: 132, w: 155, c: "#f4b998" },
    { x: 114, w: 110, c: "#65d9c2" },
    { x: 96, w: 80, c: "#a99cff" },
    { x: 96, w: 160, c: "#88a8ff" },
    { x: 114, w: 195, c: "#e6e3ff" },
    { x: 114, w: 125, c: "#65d9c2" }
  ];

  lines.forEach((line, i) => {
    ctx.fillStyle = line.c;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.roundRect(line.x, 48 + i * 22, line.w, 8, 4);
    ctx.fill();
  });
  ctx.globalAlpha = 1;

  // Soft bottom status line
  ctx.fillStyle = "rgba(101,217,194,0.22)";
  ctx.fillRect(0, h - 18, w, 18);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates a rounded rectangle lid back logo ("sK.")
 */
function createLidLogoTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#181d2c";
  ctx.fillRect(0, 0, size, size);

  // Subtle metallic sheen
  const sheen = ctx.createRadialGradient(90, 80, 10, 128, 128, 150);
  sheen.addColorStop(0, "rgba(169,156,255,0.22)");
  sheen.addColorStop(0.6, "rgba(101,217,194,0.06)");
  sheen.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, size, size);

  // Glowing emblem
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.font = "700 58px 'Space Grotesk', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(169,156,255,0.92)";
  ctx.shadowColor = "rgba(169,156,255,0.75)";
  ctx.shadowBlur = 18;
  ctx.fillText("sK", -8, 4);
  ctx.fillStyle = "rgba(101,217,194,0.98)";
  ctx.shadowColor = "rgba(101,217,194,0.8)";
  ctx.fillText(".", 36, 4);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export default function DeveloperCharacter({ onReady }: DeveloperCharacterProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const readyCalledRef = useRef(false);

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
      if (!readyCalledRef.current) {
        readyCalledRef.current = true;
        onReady?.();
      }
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      34,
      (host.clientWidth || window.innerWidth) / (host.clientHeight || window.innerHeight),
      0.1,
      40
    );
    camera.position.set(0, 1.05, 6.2);
    camera.lookAt(0, 0.72, 0);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(host.clientWidth || window.innerWidth, host.clientHeight || window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);

    const microBump = createSubtleNoiseTexture(128);
    const screenTex = createScreenTexture();
    const lidTex = createLidLogoTexture();

    // ----- Materials tuned to match the stylized 3D vinyl/Pixar look in Ref 2 -----
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xd9a384,
      roughness: 0.56,
      metalness: 0.02,
      bumpMap: microBump,
      bumpScale: 0.008
    });

    const cheekMat = new THREE.MeshStandardMaterial({
      color: 0xd68478,
      roughness: 0.72,
      metalness: 0,
      transparent: true,
      opacity: 0.34
    });

    const shirtMat = new THREE.MeshStandardMaterial({
      color: 0x20232e,
      roughness: 0.78,
      metalness: 0.04,
      bumpMap: microBump,
      bumpScale: 0.015
    });

    const pantsMat = new THREE.MeshStandardMaterial({
      color: 0x161923,
      roughness: 0.82,
      metalness: 0.03
    });

    const capWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xe6e7ef,
      roughness: 0.48,
      metalness: 0.03,
      bumpMap: microBump,
      bumpScale: 0.01
    });

    const capTrimMat = new THREE.MeshStandardMaterial({
      color: 0x262936,
      roughness: 0.55,
      metalness: 0.08
    });

    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x15151d,
      roughness: 0.7,
      metalness: 0.05
    });

    const eyeWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xfbfbff,
      roughness: 0.12,
      metalness: 0.02
    });

    const irisMat = new THREE.MeshStandardMaterial({
      color: 0x22263a,
      roughness: 0.08,
      metalness: 0.12
    });

    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x090a10 });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const teethMat = new THREE.MeshStandardMaterial({
      color: 0xf8f9ff,
      roughness: 0.18,
      metalness: 0.02
    });

    const mouthInnerMat = new THREE.MeshStandardMaterial({
      color: 0x522127,
      roughness: 0.85
    });

    const lipMat = new THREE.MeshStandardMaterial({
      color: 0xba7c6b,
      roughness: 0.55
    });

    const deskMat = new THREE.MeshStandardMaterial({
      color: 0x1a1f2d,
      roughness: 0.42,
      metalness: 0.3
    });

    const deskEdgeMat = new THREE.MeshStandardMaterial({
      color: 0x3b425c,
      roughness: 0.34,
      metalness: 0.55
    });

    const chairMat = new THREE.MeshStandardMaterial({
      color: 0x181c28,
      roughness: 0.65,
      metalness: 0.18
    });

    const chairAccentMat = new THREE.MeshStandardMaterial({
      color: 0x7464d8,
      roughness: 0.45,
      metalness: 0.3,
      emissive: 0x2a205c,
      emissiveIntensity: 0.35
    });

    const laptopBodyMat = new THREE.MeshStandardMaterial({
      color: 0x2a3145,
      roughness: 0.28,
      metalness: 0.72
    });

    const laptopScreenMat = new THREE.MeshStandardMaterial({
      map: screenTex,
      emissiveMap: screenTex,
      emissive: new THREE.Color(0x9ea8ff),
      emissiveIntensity: 0.95,
      roughness: 0.15,
      metalness: 0.1
    });

    const laptopLidBackMat = new THREE.MeshStandardMaterial({
      map: lidTex,
      roughness: 0.3,
      metalness: 0.55
    });

    // ----- Root stage group (moves smoothly on scroll) -----
    const root = new THREE.Group();
    scene.add(root);

    // Subtle glowing platform halo beneath desk
    const haloGeo = new THREE.CircleGeometry(2.2, 48);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0x7464d8,
      transparent: true,
      opacity: 0.085,
      depthWrite: false
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(0, -0.82, 0.1);
    root.add(halo);

    // Secondary crisp ring around base
    const ringGeo = new THREE.RingGeometry(1.78, 1.82, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x65d9c2,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const baseRing = new THREE.Mesh(ringGeo, ringMat);
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.set(0, -0.81, 0.1);
    root.add(baseRing);

    // ----- Character Group (seated!) -----
    const developer = new THREE.Group();
    root.add(developer);

    // Chair
    const chairGroup = new THREE.Group();
    developer.add(chairGroup);

    // Chair cushion
    const seatGeo = new THREE.BoxGeometry(1.06, 0.14, 0.92);
    const seat = new THREE.Mesh(seatGeo, chairMat);
    seat.position.set(0, -0.26, -0.26);
    seat.castShadow = true;
    seat.receiveShadow = true;
    chairGroup.add(seat);

    // Rounded seat rim
    const seatLip = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.06, 16), chairMat);
    seatLip.rotation.z = Math.PI / 2;
    seatLip.position.set(0, -0.26, 0.2);
    chairGroup.add(seatLip);

    // Ergonomic backrest
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.38, 0.16), chairMat);
    backrest.position.set(0, 0.5, -0.78);
    backrest.rotation.x = -0.09;
    backrest.castShadow = true;
    chairGroup.add(backrest);

    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.26, 0.18), chairMat);
    headrest.position.set(0, 1.24, -0.84);
    headrest.rotation.x = 0.08;
    chairGroup.add(headrest);

    // Accent stripes on chair
    const chairStripeL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.95, 0.03), chairAccentMat);
    chairStripeL.position.set(-0.37, 0.55, -0.69);
    chairStripeL.rotation.x = -0.09;
    chairGroup.add(chairStripeL);

    const chairStripeR = chairStripeL.clone();
    chairStripeR.position.x = 0.37;
    chairGroup.add(chairStripeR);

    // Chair pedestal & base
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.55, 16), deskEdgeMat);
    stem.position.set(0, -0.58, -0.28);
    chairGroup.add(stem);

    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.52), deskEdgeMat);
      spoke.position.set(Math.sin(angle) * 0.22, -0.8, -0.28 + Math.cos(angle) * 0.22);
      spoke.rotation.y = angle;
      chairGroup.add(spoke);
    }

    // Seated Legs (tucked naturally beneath desk)
    const thighGeo = new THREE.CapsuleGeometry(0.165, 0.55, 12, 16);
    const leftThigh = new THREE.Mesh(thighGeo, pantsMat);
    leftThigh.rotation.x = Math.PI / 2;
    leftThigh.position.set(-0.22, -0.11, 0.14);
    developer.add(leftThigh);

    const rightThigh = leftThigh.clone();
    rightThigh.position.x = 0.22;
    developer.add(rightThigh);

    const shinGeo = new THREE.CapsuleGeometry(0.135, 0.48, 12, 16);
    const leftShin = new THREE.Mesh(shinGeo, pantsMat);
    leftShin.position.set(-0.22, -0.5, 0.42);
    developer.add(leftShin);

    const rightShin = leftShin.clone();
    rightShin.position.x = 0.22;
    developer.add(rightShin);

    // Torso group (subtle breathing)
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 0.02, -0.22);
    developer.add(torsoGroup);

    // Rounded stylized barrel chest/sweatshirt matching Ref 2
    const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 0.42, 16, 24), shirtMat);
    chest.scale.set(1.16, 1.0, 0.82);
    chest.position.set(0, 0.46, 0);
    chest.castShadow = true;
    chest.receiveShadow = true;
    torsoGroup.add(chest);

    // Soft broad shoulders
    const shoulderBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.72, 14, 20), shirtMat);
    shoulderBar.rotation.z = Math.PI / 2;
    shoulderBar.position.set(0, 0.76, -0.02);
    shoulderBar.scale.set(1, 1, 0.92);
    shoulderBar.castShadow = true;
    torsoGroup.add(shoulderBar);

    // Crewneck collar rim
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.045, 14, 32), new THREE.MeshStandardMaterial({
      color: 0x2c3040,
      roughness: 0.72
    }));
    collar.rotation.x = Math.PI / 2 + 0.12;
    collar.position.set(0, 0.96, 0.03);
    torsoGroup.add(collar);

    // Neck
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.175, 0.24, 20), skinMat);
    neck.position.set(0, 1.04, 0.02);
    torsoGroup.add(neck);

    // ----- Head Group (tracks cursor subtly!) -----
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.44, 0.05);
    torsoGroup.add(headGroup);

    // Smooth rounded head matching Ref 2 proportions
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.46, 36, 36), skinMat);
    headMesh.scale.set(1.02, 1.04, 0.98);
    headMesh.castShadow = true;
    headGroup.add(headMesh);

    // Soft rosy cheeks
    const cheekGeo = new THREE.SphereGeometry(0.1, 16, 16);
    const cheekL = new THREE.Mesh(cheekGeo, cheekMat);
    cheekL.scale.set(1.1, 0.65, 0.45);
    cheekL.position.set(-0.24, -0.08, 0.37);
    headGroup.add(cheekL);

    const cheekR = cheekL.clone();
    cheekR.position.x = 0.24;
    headGroup.add(cheekR);

    // Ears
    const earGeo = new THREE.SphereGeometry(0.115, 16, 16);
    const earL = new THREE.Mesh(earGeo, skinMat);
    earL.scale.set(0.55, 1.0, 0.85);
    earL.position.set(-0.46, -0.02, 0.0);
    headGroup.add(earL);

    const earR = earL.clone();
    earR.position.x = 0.46;
    headGroup.add(earR);

    // Rounded cute nose
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.082, 20, 20), skinMat);
    nose.scale.set(1.15, 0.95, 1.05);
    nose.position.set(0, -0.03, 0.455);
    headGroup.add(nose);

    // Eyes (expressive white rounded globes + dark irises tracking pointer)
    const eyeSocketGroup = new THREE.Group();
    headGroup.add(eyeSocketGroup);

    const buildEye = (xOffset: number) => {
      const socket = new THREE.Group();
      socket.position.set(xOffset, 0.095, 0.375);

      const white = new THREE.Mesh(new THREE.SphereGeometry(0.118, 24, 24), eyeWhiteMat);
      white.scale.set(1.06, 0.94, 0.65);
      socket.add(white);

      const pupilGroup = new THREE.Group();
      pupilGroup.position.set(0, 0, 0.068);
      socket.add(pupilGroup);

      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.062, 20, 20), irisMat);
      iris.scale.set(1, 1, 0.45);
      pupilGroup.add(iris);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 16), pupilMat);
      pupil.scale.set(1, 1, 0.45);
      pupil.position.set(0, 0, 0.016);
      pupilGroup.add(pupil);

      const glintBig = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 10), glintMat);
      glintBig.position.set(0.022, 0.024, 0.032);
      pupilGroup.add(glintBig);

      const glintSmall = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), glintMat);
      glintSmall.position.set(-0.018, -0.018, 0.032);
      pupilGroup.add(glintSmall);

      // Subtle upper eyelid arc
      const lid = new THREE.Mesh(
        new THREE.TorusGeometry(0.118, 0.014, 8, 24, Math.PI),
        hairMat
      );
      lid.rotation.z = 0.06 * Math.sign(xOffset);
      lid.scale.set(1.06, 0.88, 0.72);
      lid.position.set(0, 0.012, 0.012);
      socket.add(lid);

      return { socket, pupilGroup };
    };

    const leftEye = buildEye(-0.165);
    const rightEye = buildEye(0.165);
    eyeSocketGroup.add(leftEye.socket, rightEye.socket);

    // Bold expressive eyebrows (like Ref 2!)
    const browGeo = new THREE.CapsuleGeometry(0.036, 0.175, 10, 14);
    const browL = new THREE.Mesh(browGeo, hairMat);
    browL.rotation.z = Math.PI / 2 - 0.12;
    browL.position.set(-0.175, 0.245, 0.405);
    headGroup.add(browL);

    const browR = new THREE.Mesh(browGeo, hairMat);
    browR.rotation.z = Math.PI / 2 + 0.12;
    browR.position.set(0.175, 0.245, 0.405);
    headGroup.add(browR);

    // Friendly wide grin with white teeth (matching Ref 2!)
    const mouthGroup = new THREE.Group();
    mouthGroup.position.set(0, -0.2, 0.39);
    headGroup.add(mouthGroup);

    const mouthCavity = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.048, 0.2, 10, 14),
      mouthInnerMat
    );
    mouthCavity.rotation.z = Math.PI / 2;
    mouthCavity.scale.set(1.0, 1.0, 0.4);
    mouthGroup.add(mouthCavity);

    const teeth = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.056, 0.045),
      teethMat
    );
    teeth.position.set(0, 0.016, 0.018);
    mouthGroup.add(teeth);

    const smileCurve = new THREE.Mesh(
      new THREE.TorusGeometry(0.145, 0.018, 10, 24, Math.PI),
      lipMat
    );
    smileCurve.rotation.z = Math.PI;
    smileCurve.scale.set(1.08, 0.48, 0.8);
    smileCurve.position.set(0, 0.005, 0.015);
    mouthGroup.add(smileCurve);

    // Subtle short hair peeking around sides & temples beneath the backwards cap
    const sideHairGeo = new THREE.SphereGeometry(0.14, 16, 16);
    const hairL = new THREE.Mesh(sideHairGeo, hairMat);
    hairL.scale.set(0.62, 1.15, 1.1);
    hairL.position.set(-0.38, 0.16, 0.14);
    headGroup.add(hairL);

    const hairR = hairL.clone();
    hairR.position.x = 0.38;
    headGroup.add(hairR);

    // Front hair fringe peeking slightly under cap edge
    const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.075, 0.12), hairMat);
    fringe.position.set(0, 0.31, 0.36);
    fringe.rotation.x = 0.25;
    headGroup.add(fringe);

    // ----- Iconic Backwards White Baseball Cap (signature feature of Ref 2!) -----
    const capGroup = new THREE.Group();
    capGroup.position.set(0, 0.22, -0.02);
    capGroup.rotation.x = -0.14;
    headGroup.add(capGroup);

    // Main rounded cap dome
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.495, 36, 24, 0, Math.PI * 2, 0, Math.PI * 0.54),
      capWhiteMat
    );
    capDome.scale.set(1.02, 0.96, 1.02);
    capDome.castShadow = true;
    capGroup.add(capDome);

    // Dark front sweatband/rim trim like Ref 2
    const capRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.478, 0.032, 12, 48),
      capTrimMat
    );
    capRim.rotation.x = Math.PI / 2;
    capRim.position.set(0, 0.02, 0);
    capRim.scale.set(1.02, 1.02, 0.95);
    capGroup.add(capRim);

    // Subtle white seam ridges across cap dome
    for (let i = 0; i < 6; i++) {
      const seam = new THREE.Mesh(
        new THREE.TorusGeometry(0.486, 0.006, 6, 32, Math.PI * 0.52),
        new THREE.MeshStandardMaterial({ color: 0xcbd0dc, roughness: 0.6 })
      );
      seam.rotation.y = (i * Math.PI) / 3;
      seam.rotation.z = Math.PI * 0.01;
      seam.scale.set(1.02, 0.96, 1.02);
      capGroup.add(seam);
    }

    // Cap top button
    const capButton = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), capWhiteMat);
    capButton.scale.set(1, 0.55, 1);
    capButton.position.set(0, 0.475, 0);
    capGroup.add(capButton);

    // Backwards visor/brim pointing backward!
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.44, 0.042, 28, 1, false, Math.PI * 0.55, Math.PI * 0.9),
      capWhiteMat
    );
    brim.position.set(0, 0.0, -0.34);
    brim.rotation.x = 0.08;
    brim.scale.set(1.05, 1, 1.08);
    capGroup.add(brim);

    // Front arch cutout & dark strap detail (classic backwards cap silhouette from Ref 2)
    const frontArch = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.022, 10, 20, Math.PI),
      capTrimMat
    );
    frontArch.position.set(0, 0.055, 0.468);
    frontArch.rotation.x = -0.15;
    capGroup.add(frontArch);

    // ----- Arms & Hands Reaching Forward to Type on the Laptop -----
    const buildArm = (side: -1 | 1) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.58, 0.72, -0.02);

      // Upper sleeve
      const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.44, 12, 16), shirtMat);
      upperArm.position.set(side * 0.06, -0.22, 0.14);
      upperArm.rotation.x = -0.58;
      upperArm.rotation.z = side * 0.14;
      upperArm.castShadow = true;
      shoulder.add(upperArm);

      // Elbow pivot for smooth typing motion
      const forearmPivot = new THREE.Group();
      forearmPivot.position.set(side * 0.09, -0.44, 0.34);
      shoulder.add(forearmPivot);

      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.46, 12, 16), shirtMat);
      forearm.position.set(-side * 0.1, -0.02, 0.25);
      forearm.rotation.x = Math.PI / 2 - 0.12;
      forearm.rotation.z = side * 0.34;
      forearm.castShadow = true;
      forearmPivot.add(forearm);

      // Cuff
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.022, 10, 20), new THREE.MeshStandardMaterial({
        color: 0x2c3040,
        roughness: 0.7
      }));
      cuff.position.set(-side * 0.19, -0.05, 0.48);
      cuff.rotation.y = -side * 0.32;
      forearmPivot.add(cuff);

      // Hand + subtle fingers resting on keyboard
      const hand = new THREE.Group();
      hand.position.set(-side * 0.23, -0.06, 0.57);
      forearmPivot.add(hand);

      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 14), skinMat);
      palm.scale.set(1.12, 0.65, 1.25);
      hand.add(palm);

      for (let f = -1.5; f <= 1.5; f += 1) {
        const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.065, 6, 8), skinMat);
        finger.rotation.x = Math.PI / 2 + 0.28;
        finger.position.set(f * 0.036, -0.024, 0.1);
        hand.add(finger);
      }

      return { shoulder, forearmPivot, hand };
    };

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);
    torsoGroup.add(leftArm.shoulder, rightArm.shoulder);

    // ----- Minimalist Sleek Desk + Glowing Modern Laptop -----
    const deskGroup = new THREE.Group();
    deskGroup.position.set(0, 0.08, 0.72);
    root.add(deskGroup);

    // Desktop slab
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.09, 1.05), deskMat);
    deskTop.position.set(0, 0, 0);
    deskTop.receiveShadow = true;
    deskTop.castShadow = true;
    deskGroup.add(deskTop);

    // Subtle glowing front trim strip along desk edge
    const deskTrim = new THREE.Mesh(
      new THREE.BoxGeometry(2.76, 0.02, 0.02),
      new THREE.MeshBasicMaterial({
        color: 0xa99cff,
        transparent: true,
        opacity: 0.48
      })
    );
    deskTrim.position.set(0, 0.02, 0.525);
    deskGroup.add(deskTrim);

    // Desk legs
    const legGeo = new THREE.BoxGeometry(0.08, 0.88, 0.08);
    [
      [-1.16, -0.46, -0.35],
      [1.16, -0.46, -0.35],
      [-1.16, -0.46, 0.35],
      [1.16, -0.46, 0.35]
    ].forEach(([lx, ly, lz]) => {
      const leg = new THREE.Mesh(legGeo, deskEdgeMat);
      leg.position.set(lx, ly, lz);
      deskGroup.add(leg);
    });

    // Laptop sitting directly in front of the developer (facing HIM, showing glowing lid to viewer!)
    const laptopGroup = new THREE.Group();
    laptopGroup.position.set(0, 0.052, 0.05);
    deskGroup.add(laptopGroup);

    // Laptop keyboard deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.032, 0.74), laptopBodyMat);
    deck.position.set(0, 0.016, 0);
    deck.castShadow = true;
    deck.receiveShadow = true;
    laptopGroup.add(deck);

    // Subtle illuminated keyboard panel
    const keyboard = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.36),
      new THREE.MeshBasicMaterial({
        color: 0x65d9c2,
        transparent: true,
        opacity: 0.16
      })
    );
    keyboard.rotation.x = -Math.PI / 2;
    keyboard.position.set(0, 0.034, -0.06);
    laptopGroup.add(keyboard);

    // Lid hinge positioned toward the front/viewer edge, screen angled toward developer
    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.032, 0.36);
    lidPivot.rotation.x = 0.24; // slightly tilted open toward developer
    laptopGroup.add(lidPivot);

    const lidBody = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.74, 0.028), laptopBodyMat);
    lidBody.position.set(0, 0.37, 0);
    lidBody.castShadow = true;
    lidPivot.add(lidBody);

    // Inner glowing screen facing developer (-Z)
    const screenPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.66), laptopScreenMat);
    screenPlane.position.set(0, 0.37, -0.016);
    screenPlane.rotation.y = Math.PI;
    lidPivot.add(screenPlane);

    // Outer sleek lid facing viewer (+Z) with glowing "sK." emblem
    const lidBackPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.68), laptopLidBackMat);
    lidBackPlane.position.set(0, 0.37, 0.016);
    lidPivot.add(lidBackPlane);

    // Coffee mug accessory on desk corner for warm human touch
    const mugGroup = new THREE.Group();
    mugGroup.position.set(0.95, 0.145, 0.08);
    deskGroup.add(mugGroup);

    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.095, 0.2, 20),
      new THREE.MeshStandardMaterial({ color: 0xe6e5f5, roughness: 0.35 })
    );
    mug.castShadow = true;
    mugGroup.add(mug);

    const mugHandle = new THREE.Mesh(
      new THREE.TorusGeometry(0.06, 0.016, 8, 16, Math.PI * 1.15),
      new THREE.MeshStandardMaterial({ color: 0xe6e5f5, roughness: 0.35 })
    );
    mugHandle.rotation.z = -Math.PI * 0.56;
    mugHandle.position.set(0.1, 0, 0);
    mugGroup.add(mugHandle);

    // Floating holographic ambient micro-accents around desk
    const orbitParticles = new THREE.Group();
    root.add(orbitParticles);
    const particleGeo = new THREE.OctahedronGeometry(0.045, 0);
    const particleColors = [0xa99cff, 0x65d9c2, 0xe8e5ff];
    const particleData: Array<{ mesh: THREE.Mesh; angle: number; radius: number; y: number; speed: number }> = [];
    for (let i = 0; i < 9; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: particleColors[i % particleColors.length],
        emissive: particleColors[i % particleColors.length],
        emissiveIntensity: 0.55,
        roughness: 0.25,
        metalness: 0.4
      });
      const mesh = new THREE.Mesh(particleGeo, mat);
      const s = 0.65 + (i % 3) * 0.38;
      mesh.scale.setScalar(s);
      const angle = (i / 9) * Math.PI * 2;
      const radius = 1.65 + (i % 3) * 0.32;
      const y = 0.35 + (i % 4) * 0.48;
      orbitParticles.add(mesh);
      particleData.push({ mesh, angle, radius, y, speed: 0.14 + (i % 3) * 0.06 });
    }

    // ----- Studio Lighting (cinematic lavender + teal glow matching midnight palette!) -----
    const hemi = new THREE.HemisphereLight(0xd9d4ff, 0x161928, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1e4, 1.55);
    keyLight.position.set(2.8, 4.4, 4.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    // Cool laptop screen bounce light illuminating face, cap & chest!
    const screenBounce = new THREE.PointLight(0x7ee9d4, 3.8, 4.8, 1.5);
    screenBounce.position.set(0, 0.78, 0.56);
    root.add(screenBounce);

    // Lavender rim light from behind-left (dramatic 3D silhouette separation!)
    const rimLeft = new THREE.PointLight(0xa99cff, 16, 12);
    rimLeft.position.set(-2.9, 2.3, -2.4);
    scene.add(rimLeft);

    // Teal rim light from behind-right
    const rimRight = new THREE.PointLight(0x65d9c2, 11, 10);
    rimRight.position.set(2.8, 1.5, -2.0);
    scene.add(rimRight);

    // Subtle soft fill light on viewer side so front face stays crisp
    const fill = new THREE.DirectionalLight(0xc2baff, 0.55);
    fill.position.set(-2.2, 1.4, 3.8);
    scene.add(fill);

    // ----- Scroll-driven choreography (keeps character visible on EVERY section!) -----
    const getPoses = (isMobile: boolean): KeyframePose[] => {
      if (isMobile) {
        return [
          { posX: 0.0, posY: -0.78, camZ: 7.4, rotY: -0.22, rotX: 0.06, scale: 0.86, opacity: 0.42 },
          { posX: 0.42, posY: -0.62, camZ: 8.2, rotY: -0.5, rotX: 0.05, scale: 0.72, opacity: 0.2 },
          { posX: -0.36, posY: -0.56, camZ: 8.4, rotY: 0.48, rotX: 0.04, scale: 0.7, opacity: 0.17 },
          { posX: 0.4, posY: -0.68, camZ: 8.8, rotY: -0.38, rotX: 0.04, scale: 0.65, opacity: 0.14 },
          { posX: -0.32, posY: -0.55, camZ: 8.3, rotY: 0.35, rotX: 0.04, scale: 0.72, opacity: 0.18 },
          { posX: 0.18, posY: -0.45, camZ: 7.9, rotY: -0.2, rotX: 0.04, scale: 0.78, opacity: 0.26 }
        ];
      }
      // Desktop: Hero right-side hero presence -> smoothly stays visible in every section!
      return [
        // Hero (#home) — prominent right-center hero showcase facing slightly left toward headline
        { posX: 1.52, posY: -0.42, camZ: 6.15, rotY: -0.34, rotX: 0.04, scale: 1.04, opacity: 0.96 },
        // About (#about) — slides smoothly to right margin with deeper 3/4 view
        { posX: 2.05, posY: -0.5, camZ: 7.2, rotY: -0.68, rotX: 0.06, scale: 0.86, opacity: 0.36 },
        // Projects (#projects) — gently glides across to left side atmosphere
        { posX: -2.05, posY: -0.48, camZ: 7.6, rotY: 0.56, rotX: 0.05, scale: 0.82, opacity: 0.26 },
        // Skills (#skills) — tucked subtly lower-left/back so 3D spheres shine cleanly
        { posX: -2.25, posY: -0.62, camZ: 8.1, rotY: 0.42, rotX: 0.04, scale: 0.74, opacity: 0.22 },
        // Experience (#experience) — glides back to right side facing timeline
        { posX: 2.1, posY: -0.48, camZ: 7.35, rotY: -0.58, rotX: 0.04, scale: 0.84, opacity: 0.3 },
        // Contact (#contact) — returns warmly into focus on right-bottom
        { posX: 1.65, posY: -0.42, camZ: 6.75, rotY: -0.26, rotX: 0.02, scale: 0.9, opacity: 0.46 }
      ];
    };

    let currentPose: KeyframePose = {
      ...getPoses(window.innerWidth <= 768)[0]
    };

    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    const onPointerMove = (e: PointerEvent) => {
      pointer.targetX = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.targetY = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const resize = () => {
      const w = host.clientWidth || window.innerWidth;
      const h = host.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObs = new ResizeObserver(resize);
    resizeObs.observe(host);

    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const clock = new THREE.Clock();
    let raf = 0;

    // Sample scroll pose continuously based on viewport scroll fraction
    const getTargetPose = (): KeyframePose => {
      const poses = getPoses(window.innerWidth <= 768);
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const progress = clamp01(window.scrollY / maxScroll);
      const scaled = progress * (poses.length - 1);
      const idx = Math.min(poses.length - 2, Math.floor(scaled));
      const localT = smoothstep(scaled - idx);
      const a = poses[idx];
      const b = poses[idx + 1];
      return {
        posX: lerp(a.posX, b.posX, localT),
        posY: lerp(a.posY, b.posY, localT),
        camZ: lerp(a.camZ, b.camZ, localT),
        rotY: lerp(a.rotY, b.rotY, localT),
        rotX: lerp(a.rotX, b.rotX, localT),
        scale: lerp(a.scale, b.scale, localT),
        opacity: lerp(a.opacity, b.opacity, localT)
      };
    };

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      pointer.x = lerp(pointer.x, pointer.targetX, 0.06);
      pointer.y = lerp(pointer.y, pointer.targetY, 0.06);

      const target = getTargetPose();
      currentPose.posX = lerp(currentPose.posX, target.posX, 0.055);
      currentPose.posY = lerp(currentPose.posY, target.posY, 0.055);
      currentPose.camZ = lerp(currentPose.camZ, target.camZ, 0.055);
      currentPose.rotY = lerp(currentPose.rotY, target.rotY, 0.055);
      currentPose.rotX = lerp(currentPose.rotX, target.rotX, 0.055);
      currentPose.scale = lerp(currentPose.scale, target.scale, 0.055);
      currentPose.opacity = lerp(currentPose.opacity, target.opacity, 0.07);

      host.style.opacity = currentPose.opacity.toFixed(3);

      root.position.set(currentPose.posX, currentPose.posY, 0);
      root.scale.setScalar(currentPose.scale);
      root.rotation.y = currentPose.rotY + pointer.x * 0.08;
      root.rotation.x = currentPose.rotX - pointer.y * 0.03;
      camera.position.z = currentPose.camZ;

      if (!prefersReduced) {
        // Gentle breathing torso & subtle head tracking toward pointer
        torsoGroup.position.y = 0.02 + Math.sin(t * 1.9) * 0.022;
        headGroup.rotation.y = pointer.x * 0.24 + Math.sin(t * 0.85) * 0.05;
        headGroup.rotation.x = -pointer.y * 0.14 + 0.04 + Math.sin(t * 1.35) * 0.025;
        headGroup.rotation.z = Math.sin(t * 0.7) * 0.02;

        // Eye pupil tracking
        leftEye.pupilGroup.position.x = pointer.x * 0.034;
        leftEye.pupilGroup.position.y = pointer.y * 0.024;
        rightEye.pupilGroup.position.x = pointer.x * 0.034;
        rightEye.pupilGroup.position.y = pointer.y * 0.024;

        // Subtle typing hands animation!
        leftArm.forearmPivot.rotation.x = Math.sin(t * 9.5) * 0.045;
        rightArm.forearmPivot.rotation.x = Math.sin(t * 10.7 + 1.8) * 0.048;
        leftArm.hand.position.y = -0.06 + Math.abs(Math.sin(t * 11.2)) * 0.022;
        rightArm.hand.position.y = -0.06 + Math.abs(Math.cos(t * 12.1)) * 0.022;

        // Periodic natural eye blink
        const blinkCycle = t % 4.6;
        const blinkScale =
          blinkCycle > 4.4 && blinkCycle < 4.56
            ? 0.12
            : 1;
        eyeSocketGroup.scale.y = lerp(eyeSocketGroup.scale.y, blinkScale, 0.35);

        // Laptop screen subtle pulse glow
        screenBounce.intensity = 3.5 + Math.sin(t * 2.4) * 0.45;
        baseRing.rotation.z = t * 0.08;

        // Floating ambient crystals
        particleData.forEach((p, idx) => {
          const a = p.angle + t * p.speed;
          p.mesh.position.set(
            Math.cos(a) * p.radius,
            p.y + Math.sin(t * 1.4 + idx) * 0.16,
            Math.sin(a) * p.radius * 0.68
          );
          p.mesh.rotation.x = t * 0.6 + idx;
          p.mesh.rotation.y = t * 0.4 + idx;
        });
      }

      renderer.render(scene, camera);

      if (!readyCalledRef.current) {
        readyCalledRef.current = true;
        onReady?.();
      }
    };

    animate();

    return () => {
      cancelAnimationFrame(raf);
      resizeObs.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => m.dispose());
        }
      });
      microBump.dispose();
      screenTex.dispose();
      lidTex.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [onReady]);

  return (
    <div
      ref={hostRef}
      className="developer-3d-backdrop"
      aria-hidden="true"
    />
  );
}
