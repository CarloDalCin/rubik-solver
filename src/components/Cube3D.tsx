import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Move, Paintbrush, RotateCcw } from 'lucide-react';
import { AnimatingMove, CubeColor, FaceletState } from '../types/cube';
import { CUBE_COLOR_HEX } from '../utils/cubeConstants';
import { FACELET_GEOMETRY, MOVE_TRANSFORMS, vec3Dot } from '../utils/linearAlgebra';

interface Cube3DProps {
  facelets: FaceletState;
  selectedColor?: CubeColor;
  onStickerClick?: (index: number) => void;
  animatingMove?: AnimatingMove | null;
  interactivePaint?: boolean;
  onInteractionModeChange?: (paint: boolean) => void;
  compact?: boolean;
}

interface CubieEntry {
  group: THREE.Group;
  logicalPos: [number, number, number];
  stickers: { faceletIndex: number; material: THREE.MeshStandardMaterial; mesh: THREE.Mesh }[];
}

const DEFAULT_CAM_POS = new THREE.Vector3(4.6, 3.8, 5.4);

const createRoundedStickerGeometry = (size: number, radius: number): THREE.ShapeGeometry => {
  const half = size / 2;
  const r = Math.min(radius, half * 0.4);
  const shape = new THREE.Shape();
  shape.moveTo(-half + r, -half);
  shape.lineTo(half - r, -half);
  shape.quadraticCurveTo(half, -half, half, -half + r);
  shape.lineTo(half, half - r);
  shape.quadraticCurveTo(half, half, half - r, half);
  shape.lineTo(-half + r, half);
  shape.quadraticCurveTo(-half, half, -half, half - r);
  shape.lineTo(-half, -half + r);
  shape.quadraticCurveTo(-half, -half, -half + r, -half);
  return new THREE.ShapeGeometry(shape, 5);
};

export const Cube3D: React.FC<Cube3DProps> = ({
  facelets,
  selectedColor = 'W',
  onStickerClick,
  animatingMove,
  interactivePaint,
  onInteractionModeChange,
  compact = false,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webGlError, setWebGlError] = useState<string | null>(null);
  const [internalPaintMode, setInternalPaintMode] = useState(false);

  const isPaintMode = interactivePaint !== undefined ? interactivePaint : internalPaintMode;
  const setPaintMode = (next: boolean) => {
    if (onInteractionModeChange) onInteractionModeChange(next);
    else setInternalPaintMode(next);
  };

  // Refs kept fresh without re-creating the WebGL context
  const onStickerClickRef = useRef(onStickerClick);
  const isPaintModeRef = useRef(isPaintMode);
  const faceletsRef = useRef(facelets);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cubeRootRef = useRef<THREE.Group | null>(null);
  const materialsRef = useRef<Record<number, THREE.MeshStandardMaterial>>({});
  const cubiesRef = useRef<CubieEntry[]>([]);
  const animStateRef = useRef<{
    pivot: THREE.Group;
    attached: CubieEntry[];
    axis: THREE.Vector3;
    targetAngle: number;
    startTime: number;
    durationMs: number;
    moveId: number;
  } | null>(null);
  const lastAnimIdRef = useRef<number>(-1);

  useEffect(() => {
    onStickerClickRef.current = onStickerClick;
  }, [onStickerClick]);

  useEffect(() => {
    isPaintModeRef.current = isPaintMode;
  }, [isPaintMode]);

  useEffect(() => {
    faceletsRef.current = facelets;
  }, [facelets]);

  const syncMaterials = (state: FaceletState) => {
    for (let i = 0; i < 54; i++) {
      const mat = materialsRef.current[i];
      const col = state[i];
      if (mat && col) {
        mat.color.set(CUBE_COLOR_HEX[col] || '#F8FAFC');
      }
    }
  };

  const resetCubieHomePositions = () => {
    const cubeRoot = cubeRootRef.current;
    if (!cubeRoot) return;
    for (const entry of cubiesRef.current) {
      cubeRoot.attach(entry.group);
      entry.group.position.set(entry.logicalPos[0], entry.logicalPos[1], entry.logicalPos[2]);
      entry.group.rotation.set(0, 0, 0);
      entry.group.updateMatrix();
    }
  };

  const finishActiveAnimation = () => {
    const active = animStateRef.current;
    if (!active) return;
    const cubeRoot = cubeRootRef.current;
    if (cubeRoot) {
      for (const entry of active.attached) {
        cubeRoot.attach(entry.group);
        entry.group.position.set(entry.logicalPos[0], entry.logicalPos[1], entry.logicalPos[2]);
        entry.group.rotation.set(0, 0, 0);
        entry.group.updateMatrix();
      }
      cubeRoot.remove(active.pivot);
    }
    animStateRef.current = null;
    syncMaterials(faceletsRef.current);
  };

  // Initialize Three.js scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let animFrameId = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let controls: OrbitControls | null = null;
    let resizeObserver: ResizeObserver | null = null;

    try {
      const getWidth = () => Math.max(container.clientWidth || 360, 200);
      const getHeight = () => Math.max(container.clientHeight || 360, 200);

      const width = getWidth();
      const height = getHeight();

      const scene = new THREE.Scene();
      sceneRef.current = scene;

      const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
      camera.position.copy(DEFAULT_CAM_POS);
      cameraRef.current = camera;

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.domElement.style.touchAction = 'none';
      renderer.domElement.style.display = 'block';

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.enablePan = false;
      controls.rotateSpeed = 0.85;
      controls.minDistance = 4.6;
      controls.maxDistance = 11.5;
      controlsRef.current = controls;

      // Clean studio lighting
      const hemi = new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 1.3);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
      keyLight.position.set(7, 10, 8);
      scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0xcbd5e1, 0.7);
      fillLight.position.set(-7, -4, 6);
      scene.add(fillLight);

      const rimLight = new THREE.DirectionalLight(0x94a3b8, 0.8);
      rimLight.position.set(-6, 5, -9);
      scene.add(rimLight);

      const cubeRoot = new THREE.Group();
      scene.add(cubeRoot);
      cubeRootRef.current = cubeRoot;

      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x0f141c,
        roughness: 0.42,
        metalness: 0.08,
      });
      const boxGeo = new THREE.BoxGeometry(0.955, 0.955, 0.955);
      const stickerGeo = createRoundedStickerGeometry(0.82, 0.11);

      const cubieMap = new Map<string, CubieEntry>();
      const allCubies: CubieEntry[] = [];

      for (let x = -1; x <= 1; x++) {
        for (let y = -1; y <= 1; y++) {
          for (let z = -1; z <= 1; z++) {
            const g = new THREE.Group();
            g.position.set(x, y, z);
            const body = new THREE.Mesh(boxGeo, bodyMat);
            g.add(body);
            cubeRoot.add(g);

            const entry: CubieEntry = {
              group: g,
              logicalPos: [x, y, z],
              stickers: [],
            };
            cubieMap.set(`${x},${y},${z}`, entry);
            allCubies.push(entry);
          }
        }
      }

      // Attach all 54 stickers using exact FACELET_GEOMETRY coordinates from linearAlgebra.ts
      const defaultNormal = new THREE.Vector3(0, 0, 1);
      const stickerOffset = 0.484;

      for (const fg of FACELET_GEOMETRY) {
        const entry = cubieMap.get(`${fg.pos[0]},${fg.pos[1]},${fg.pos[2]}`);
        if (!entry) continue;

        const mat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(CUBE_COLOR_HEX[faceletsRef.current[fg.index]] || '#F8FAFC'),
          roughness: 0.24,
          metalness: 0.02,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        });
        materialsRef.current[fg.index] = mat;

        const mesh = new THREE.Mesh(stickerGeo, mat);
        mesh.userData = { faceletIndex: fg.index };

        const normalVec = new THREE.Vector3(fg.normal[0], fg.normal[1], fg.normal[2]);
        mesh.position.copy(normalVec).multiplyScalar(stickerOffset);
        mesh.quaternion.setFromUnitVectors(defaultNormal, normalVec);

        entry.group.add(mesh);
        entry.stickers.push({ faceletIndex: fg.index, material: mat, mesh });
      }

      cubiesRef.current = allCubies;

      // Tap vs drag discrimination for sticker painting
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let downX = 0;
      let downY = 0;
      let pointerMoved = false;

      const onPointerDown = (e: PointerEvent) => {
        downX = e.clientX;
        downY = e.clientY;
        pointerMoved = false;
      };

      const onPointerMove = (e: PointerEvent) => {
        if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) {
          pointerMoved = true;
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        if (pointerMoved || !isPaintModeRef.current || !onStickerClickRef.current || !renderer) return;
        if (animStateRef.current) return;

        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.setFromCamera(pointer, camera);
        const stickerMeshes = cubiesRef.current.flatMap((c) => c.stickers.map((s) => s.mesh));
        const hits = raycaster.intersectObjects(stickerMeshes, false);

        if (hits.length > 0) {
          const idx = hits[0].object.userData?.faceletIndex;
          if (typeof idx === 'number') {
            onStickerClickRef.current(idx);
          }
        }
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

      const updateSize = () => {
        if (!container || !renderer) return;
        const w = getWidth();
        const h = getHeight();
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };

      resizeObserver = new ResizeObserver(updateSize);
      resizeObserver.observe(container);

      const animate = (now: number) => {
        animFrameId = requestAnimationFrame(animate);

        const active = animStateRef.current;
        if (active) {
          const t = Math.min(1, (now - active.startTime) / active.durationMs);
          // Smooth cubic ease-out
          const eased = 1 - Math.pow(1 - t, 3);
          active.pivot.setRotationFromAxisAngle(active.axis, active.targetAngle * eased);
          active.pivot.updateMatrixWorld(true);

          if (t >= 1) {
            finishActiveAnimation();
          }
        }

        controls?.update();
        if (renderer) renderer.render(scene, camera);
      };
      animFrameId = requestAnimationFrame(animate);

      return () => {
        cancelAnimationFrame(animFrameId);
        resizeObserver?.disconnect();
        if (renderer) {
          renderer.domElement.removeEventListener('pointerdown', onPointerDown);
          renderer.domElement.removeEventListener('pointermove', onPointerMove);
          renderer.domElement.removeEventListener('pointerup', onPointerUp);
          if (container.contains(renderer.domElement)) {
            container.removeChild(renderer.domElement);
          }
          renderer.dispose();
        }
        controls?.dispose();
        boxGeo.dispose();
        stickerGeo.dispose();
        bodyMat.dispose();
        Object.values(materialsRef.current).forEach((m) => m.dispose());
        materialsRef.current = {};
        cubiesRef.current = [];
        animStateRef.current = null;
      };
    } catch (err: any) {
      setWebGlError(err?.message || 'WebGL non supportato dal browser.');
    }
  }, []);

  // Trigger smooth SO(3) layer animation when animatingMove updates
  useEffect(() => {
    if (!animatingMove || animatingMove.id === lastAnimIdRef.current) return;
    lastAnimIdRef.current = animatingMove.id;

    const cubeRoot = cubeRootRef.current;
    if (!cubeRoot) {
      syncMaterials(facelets);
      return;
    }

    // Finish any in-progress animation cleanly before starting next
    if (animStateRef.current) {
      finishActiveAnimation();
    } else {
      resetCubieHomePositions();
    }

    const transform = MOVE_TRANSFORMS[animatingMove.move];
    if (!transform) return;

    const pivot = new THREE.Group();
    cubeRoot.add(pivot);

    const attached: CubieEntry[] = [];
    for (const entry of cubiesRef.current) {
      if (vec3Dot(entry.logicalPos, transform.layerNormal) === 1) {
        pivot.attach(entry.group);
        attached.push(entry);
      }
    }

    animStateRef.current = {
      pivot,
      attached,
      axis: new THREE.Vector3(transform.axis[0], transform.axis[1], transform.axis[2]),
      targetAngle: transform.angleRad,
      startTime: performance.now(),
      durationMs: animatingMove.durationMs ?? 210,
      moveId: animatingMove.id,
    };
  }, [animatingMove, facelets]);

  // Sync facelet colors immediately when NOT animating
  useEffect(() => {
    if (!animStateRef.current) {
      syncMaterials(facelets);
    }
  }, [facelets]);

  const handleResetView = () => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    cam.position.copy(DEFAULT_CAM_POS);
    ctrl.target.set(0, 0, 0);
    ctrl.update();
  };

  if (webGlError) {
    return (
      <div className="cube-stage cube-stage-error">
        <p className="error-title">Rendering 3D non disponibile</p>
        <p className="error-sub">{webGlError}</p>
        <p className="error-sub">Puoi continuare a usare l&apos;editor colori 2D e il risolutore.</p>
      </div>
    );
  }

  return (
    <div className={`cube-stage ${compact ? 'is-compact' : ''} ${isPaintMode ? 'is-paint-cursor' : ''}`}>
      <div ref={mountRef} className="cube-canvas-host" aria-label="Modello 3D interattivo del Cubo di Rubik" />

      {/* Viewport top-right controls */}
      <div className="cube-hud-top">
        {onStickerClick && (
          <div className="hud-segmented" role="group" aria-label="Modalità interazione 3D">
            <button
              type="button"
              className={`hud-seg-btn ${!isPaintMode ? 'is-active' : ''}`}
              onClick={() => setPaintMode(false)}
              title="Trascina per ruotare la vista"
            >
              <Move className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ruota</span>
            </button>
            <button
              type="button"
              className={`hud-seg-btn ${isPaintMode ? 'is-active' : ''}`}
              onClick={() => setPaintMode(true)}
              title="Tocca una faccetta per colorarla"
            >
              <Paintbrush className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Dipingi</span>
              {isPaintMode && (
                <span
                  className="color-dot-xs"
                  style={{ backgroundColor: CUBE_COLOR_HEX[selectedColor] }}
                />
              )}
            </button>
          </div>
        )}

        <button
          type="button"
          className="hud-icon-btn"
          onClick={handleResetView}
          aria-label="Reimposta angolazione 3D"
          title="Reimposta vista"
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Minimal contextual hint */}
      <div className="cube-hud-bottom" aria-hidden="true">
        <span>{isPaintMode ? 'Tocca un tassello per colorarlo' : 'Trascina per ruotare la visuale'}</span>
      </div>
    </div>
  );
};
