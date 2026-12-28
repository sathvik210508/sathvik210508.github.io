import * as THREE from "three";

export function createScene(host: HTMLDivElement) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0, 7);

  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(host.clientWidth, host.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  host.appendChild(renderer.domElement);

  const group = new THREE.Group();
  scene.add(group);

  const blue = new THREE.MeshPhysicalMaterial({
    color: 0x2368ff, metalness: 0.72, roughness: 0.16,
    clearcoat: 1, clearcoatRoughness: 0.08
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xa9c8ff, metalness: 0.18, roughness: 0.08,
    transmission: 0.35, thickness: 0.8, transparent: true, opacity: 0.82
  });

  const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(1.05, 0.29, 180, 24, 2, 3), blue);
  knot.rotation.set(0.3, 0.2, 0.1);
  group.add(knot);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.025, 16, 180), glass);
  ring.rotation.set(1.08, 0.35, 0.2);
  group.add(ring);

  const ringTwo = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.018, 12, 160), blue);
  ringTwo.rotation.set(0.3, 1.05, 0.6);
  group.add(ringTwo);

  const ambient = new THREE.AmbientLight(0xffffff, 1.6);
  scene.add(ambient);
  const key = new THREE.PointLight(0x6b9cff, 55, 20);
  key.position.set(3, 3, 4);
  scene.add(key);
  const fill = new THREE.PointLight(0xffffff, 28, 20);
  fill.position.set(-3, -2, 3);
  scene.add(fill);

  const stars = new THREE.Group();
  for (let i = 0; i < 18; i++) {
    const dot = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.035 + Math.random() * 0.045, 1),
      new THREE.MeshStandardMaterial({ color: 0x7da9ff, metalness: 0.4, roughness: 0.25 })
    );
    dot.position.set((Math.random() - 0.5) * 5.4, (Math.random() - 0.5) * 4.2, (Math.random() - 0.5) * 1.5);
    stars.add(dot);
  }
  scene.add(stars);

  let frame = 0;
  let pointerX = 0;
  let pointerY = 0;
  const onPointer = (event: PointerEvent) => {
    const rect = host.getBoundingClientRect();
    pointerX = ((event.clientX - rect.left) / rect.width - 0.5) * 0.5;
    pointerY = ((event.clientY - rect.top) / rect.height - 0.5) * 0.35;
  };
  host.addEventListener("pointermove", onPointer);

  const resize = () => {
    const width = host.clientWidth || 1;
    const height = host.clientHeight || 1;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);

  const animate = () => {
    frame = requestAnimationFrame(animate);
    group.rotation.y += 0.003;
    group.rotation.x += (pointerY - group.rotation.x) * 0.018;
    group.rotation.z += (pointerX - group.rotation.z) * 0.018;
    stars.rotation.y -= 0.0005;
    renderer.render(scene, camera);
  };
  animate();

  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    host.removeEventListener("pointermove", onPointer);
    renderer.dispose();
    scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => material.dispose());
      }
    });
    renderer.domElement.remove();
  };
}