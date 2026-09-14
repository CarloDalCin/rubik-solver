import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CubeColor, FaceletState } from '../types/cube';
import { CUBE_COLOR_HEX } from '../utils/cubeConstants';

interface Cube3DProps {
  facelets: FaceletState;
  selectedColor?: CubeColor;
  onStickerClick?: (index: number) => void;
  animatingMove?: string | null;
}

// Map facelet index to position in 3x3 grid (-1, 0, 1) and normal direction vector
const getFaceletInfo = (index: number) => {
  const faceIdx = Math.floor(index / 9);
  const posInFace = index % 9;
  const row = Math.floor(posInFace / 3); // 0, 1, 2
  const col = posInFace % 3;             // 0, 1, 2

  let x = 0, y = 0, z = 0;
  let normal = new THREE.Vector3();

  // Faces: 0:U (+Y), 1:R (+X), 2:F (+Z), 3:D (-Y), 4:L (-X), 5:B (-Z)
  switch (faceIdx) {
    case 0: // U (+Y)
      x = col - 1;
      y = 1;
      z = row - 1;
      normal.set(0, 1, 0);
      break;
    case 1: // R (+X)
      x = 1;
      y = 1 - row;
      z = col - 1;
      normal.set(1, 0, 0);
      break;
    case 2: // F (+Z)
      x = col - 1;
      y = 1 - row;
      z = 1;
      normal.set(0, 0, 1);
      break;
    case 3: // D (-Y)
      x = col - 1;
      y = -1;
      z = 1 - row;
      normal.set(0, -1, 0);
      break;
    case 4: // L (-X)
      x = col - 1;
      y = 1 - row;
      z = -1;
      normal.set(-1, 0, 0);
      break;
    case 5: // B (-Z)
      x = 1 - col;
      y = 1 - row;
      z = -1;
      normal.set(0, 0, -1);
      break;
  }

  return { x, y, z, normal, faceIdx };
};

export const Cube3D: React.FC<Cube3DProps> = ({ facelets, onStickerClick }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const materialsRef = useRef<Record<number, THREE.MeshStandardMaterial>>({});
  const [webGlError, setWebGlError] = useState<string | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let animId: number;
    let renderer: THREE.WebGLRenderer | null = null;
    let controls: OrbitControls | null = null;
    let resizeObserver: ResizeObserver | null = null;

    try {
      const getWidth = () => Math.max(container.clientWidth || 400, 200);
      const getHeight = () => Math.max(container.clientHeight || 400, 200);

      const width = getWidth();
      const height = getHeight();

      // Scene
      const scene = new THREE.Scene();

      // Camera
      const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
      camera.position.set(4.5, 4, 6);

      // WebGL Renderer setup
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      // Orbit Controls
      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.05;
      controls.rotateSpeed = 0.8;
      controls.minDistance = 3.5;
      controls.maxDistance = 10;

      // Studio Lighting
      const ambientLight = new THREE.AmbientLight(0xffffff, 1.4);
      scene.add(ambientLight);

      const dirLight1 = new THREE.DirectionalLight(0xffffff, 1.6);
      dirLight1.position.set(8, 12, 10);
      dirLight1.castShadow = true;
      scene.add(dirLight1);

      const dirLight2 = new THREE.DirectionalLight(0xffffff, 0.5);
      dirLight2.position.set(-8, -8, -10);
      scene.add(dirLight2);

      // Rubik's Cube Main Group
      const cubeGroup = new THREE.Group();
      scene.add(cubeGroup);

      // Dark plastic body material for inner cubie core
      const bodyMaterial = new THREE.MeshStandardMaterial({
        color: 0x111827,
        roughness: 0.6,
        metalness: 0.05
      });

      // Cubie geometry: size 0.94 with 1.0 spacing prevents any z-fighting
      const boxGeo = new THREE.BoxGeometry(0.94, 0.94, 0.94);

      // Create 27 cubie meshes
      for (let x = -1; x <= 1; x++) {
        for (let y = -1; y <= 1; y++) {
          for (let z = -1; z <= 1; z++) {
            const cubieMesh = new THREE.Mesh(boxGeo, bodyMaterial);
            cubieMesh.position.set(x * 1.0, y * 1.0, z * 1.0);
            cubieMesh.castShadow = true;
            cubieMesh.receiveShadow = true;
            cubeGroup.add(cubieMesh);
          }
        }
      }

      // Create 54 facelet sticker plane meshes
      const planeGeo = new THREE.PlaneGeometry(0.84, 0.84);

      for (let i = 0; i < 54; i++) {
        const info = getFaceletInfo(i);
        const hexColor = CUBE_COLOR_HEX[facelets[i]] || '#FFFFFF';

        // PolygonOffset guarantees sticker planes render 100% cleanly in front of cubie faces
        const stickerMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(hexColor),
          roughness: 0.15,
          metalness: 0.0,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2
        });
        materialsRef.current[i] = stickerMat;

        const stickerMesh = new THREE.Mesh(planeGeo, stickerMat);
        stickerMesh.userData = { faceletIndex: i };

        // Position sticker plane floating 0.008 units above cubie surface (0.470 + 0.008 = 0.478)
        const offsetFactor = 0.478;
        stickerMesh.position.set(
          info.x * 1.0 + info.normal.x * offsetFactor,
          info.y * 1.0 + info.normal.y * offsetFactor,
          info.z * 1.0 + info.normal.z * offsetFactor
        );

        if (info.normal.x === 1) stickerMesh.rotation.y = Math.PI / 2;
        else if (info.normal.x === -1) stickerMesh.rotation.y = -Math.PI / 2;
        else if (info.normal.y === 1) stickerMesh.rotation.x = -Math.PI / 2;
        else if (info.normal.y === -1) stickerMesh.rotation.x = Math.PI / 2;
        else if (info.normal.z === -1) stickerMesh.rotation.y = Math.PI;

        cubeGroup.add(stickerMesh);
      }

      // Raycaster for sticker click selection
      const raycaster = new THREE.Raycaster();
      const mouse = new THREE.Vector2();

      const handlePointerDown = (event: MouseEvent) => {
        if (!onStickerClick || !renderer) return;
        const rect = renderer.domElement.getBoundingClientRect();
        mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.setFromCamera(mouse, camera);
        const intersects = raycaster.intersectObjects(cubeGroup.children);

        for (const hit of intersects) {
          if (hit.object.userData && hit.object.userData.faceletIndex !== undefined) {
            onStickerClick(hit.object.userData.faceletIndex);
            break;
          }
        }
      };

      renderer.domElement.addEventListener('pointerdown', handlePointerDown);

      // Resize observer
      const updateDimensions = () => {
        if (!container || !renderer) return;
        const w = getWidth();
        const h = getHeight();
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      };

      resizeObserver = new ResizeObserver(() => {
        updateDimensions();
      });
      resizeObserver.observe(container);

      // Animation loop
      const animate = () => {
        animId = requestAnimationFrame(animate);
        if (controls) controls.update();
        if (renderer && scene && camera) {
          renderer.render(scene, camera);
        }
      };
      animate();

      return () => {
        cancelAnimationFrame(animId);
        if (resizeObserver) resizeObserver.disconnect();
        if (renderer && renderer.domElement) {
          renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
          if (container.contains(renderer.domElement)) {
            container.removeChild(renderer.domElement);
          }
          renderer.dispose();
        }
        if (controls) controls.dispose();
        boxGeo.dispose();
        planeGeo.dispose();
        bodyMaterial.dispose();
        Object.values(materialsRef.current).forEach((m) => m.dispose());
      };
    } catch (err: any) {
      console.error('Error initializing 3D Rubik Canvas:', err);
      setWebGlError(err?.message || 'WebGL non supportato dal browser.');
    }
  }, []);

  // Sync color changes dynamically
  useEffect(() => {
    for (let i = 0; i < 54; i++) {
      const mat = materialsRef.current[i];
      if (mat && facelets && facelets[i]) {
        const hexColor = CUBE_COLOR_HEX[facelets[i]] || '#FFFFFF';
        mat.color.setHex(parseInt(hexColor.replace('#', '0x'), 16));
      }
    }
  }, [facelets]);

  if (webGlError) {
    return (
      <div className="w-full h-full min-h-[380px] rounded-2xl glass-container flex flex-col items-center justify-center p-6 text-center text-rose-300">
        <p className="font-bold text-sm">⚠️ Errore di rendering 3D</p>
        <p className="text-xs opacity-80 mt-1">{webGlError}</p>
        <p className="text-xs text-slate-400 mt-3">Puoi continuare ad usare l'Editor Colori 2D a destra.</p>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className="w-full h-full min-h-[380px] relative rounded-2xl overflow-hidden glass-container flex items-center justify-center"
    >
      <div className="absolute bottom-3 left-3 text-[11px] text-slate-300 bg-slate-900/80 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-700/60 pointer-events-none shadow-md flex items-center gap-1.5 z-10">
        <span>🖱️ Trascina per ruotare 3D</span>
        <span className="opacity-40">•</span>
        <span>🎨 Clicca sui tasselli 3D per dipingere</span>
      </div>
    </div>
  );
};
