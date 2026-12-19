import { Canvas, Image, signal, effect, Text, View, token, type CanvasRenderingContext2D, type GestureResponderEvent } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { AnimatingMove, CubeColor, FaceletState, MoveNotation, Vec3 } from "../../src/types/cube";
import { CUBE_COLOR_HEX } from "../../src/utils/cubeConstants";
import { FACELET_GEOMETRY, MOVE_TRANSFORMS, rodriguesMatrix, mat3MulVec3, vec3Dot } from "../../src/utils/linearAlgebra";
import { svgDataUri } from "../ui/Icons";

interface CubeCanvas3DProps {
  facelets: () => FaceletState;
  selectedColor: () => CubeColor;
  paintMode: () => boolean;
  onTogglePaintMode: (paint: boolean) => void;
  onStickerTap: (index: number) => void;
  animatingMove: () => AnimatingMove | null;
  overlayMove: () => MoveNotation | null;
  height?: number;
}

interface ProjectedSticker {
  faceletIndex: number;
  depth: number;
  pts: [number, number][];
  colorHex: string;
  shade: number;
}

const DEFAULT_YAW = -0.62;
const DEFAULT_PITCH = 0.48;

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace("#", "");
  const r = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `rgb(${r},${g},${b})`;
}

function pointInQuad(px: number, py: number, pts: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], yi = pts[i][1];
    const xj = pts[j][0], yj = pts[j][1];
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function rotateCamera(v: Vec3, yaw: number, pitch: number): Vec3 {
  // Rotate around Y (yaw) then around X (pitch)
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const x1 = v[0] * cy + v[2] * sy;
  const y1 = v[1];
  const z1 = -v[0] * sy + v[2] * cy;

  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  return [x1, y1 * cp - z1 * sp, y1 * sp + z1 * cp];
}

function projectPoint(v: Vec3, cx: number, cy: number, scale: number, camDist: number): [number, number] {
  const f = camDist / (camDist - v[2]);
  return [cx + v[0] * f * scale, cy - v[1] * f * scale];
}

function buildStickerQuad(pos: Vec3, normal: Vec3, half: number): Vec3[] {
  // Construct orthonormal tangent basis (u, v) on sticker plane
  let u: Vec3;
  let w: Vec3;
  if (Math.abs(normal[1]) > 0.5) {
    u = [1, 0, 0];
    w = [0, 0, normal[1] > 0 ? 1 : -1];
  } else if (Math.abs(normal[0]) > 0.5) {
    u = [0, 0, normal[0] > 0 ? -1 : 1];
    w = [0, 1, 0];
  } else {
    u = [normal[2] > 0 ? 1 : -1, 0, 0];
    w = [0, 1, 0];
  }

  const dist = 0.505;
  const c: Vec3 = [pos[0] + normal[0] * dist, pos[1] + normal[1] * dist, pos[2] + normal[2] * dist];
  return [
    [c[0] - u[0] * half - w[0] * half, c[1] - u[1] * half - w[1] * half, c[2] - u[2] * half - w[2] * half],
    [c[0] + u[0] * half - w[0] * half, c[1] + u[1] * half - w[1] * half, c[2] + u[2] * half - w[2] * half],
    [c[0] + u[0] * half + w[0] * half, c[1] + u[1] * half + w[1] * half, c[2] + u[2] * half + w[2] * half],
    [c[0] - u[0] * half + w[0] * half, c[1] - u[1] * half + w[1] * half, c[2] - u[2] * half + w[2] * half],
  ];
}

function drawRoundedQuad(ctx: CanvasRenderingContext2D, pts: [number, number][], radiusRatio = 0.14) {
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const prev = pts[(i + 3) % 4];
    const curr = pts[i];
    const next = pts[(i + 1) % 4];
    const p1x = curr[0] + (prev[0] - curr[0]) * radiusRatio;
    const p1y = curr[1] + (prev[1] - curr[1]) * radiusRatio;
    const p2x = curr[0] + (next[0] - curr[0]) * radiusRatio;
    const p2y = curr[1] + (next[1] - curr[1]) * radiusRatio;
    if (i === 0) ctx.moveTo(p1x, p1y);
    else ctx.lineTo(p1x, p1y);
    ctx.quadraticCurveTo(curr[0], curr[1], p2x, p2y);
  }
  ctx.closePath();
}

export function CubeCanvas3D(props: CubeCanvas3DProps) {
  const yaw = signal(DEFAULT_YAW);
  const pitch = signal(DEFAULT_PITCH);
  const animProgress = signal(0);
  const activeAnim = signal<AnimatingMove | null>(null);

  let lastAnimId = -1;
  let rafId: number | null = null;
  let lastHitQuads: ProjectedSticker[] = [];

  // Touch drag state
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let movedDist = 0;

  effect(() => {
    const next = props.animatingMove();
    if (!next || next.id === lastAnimId) return;
    lastAnimId = next.id;

    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }

    activeAnim.set(next);
    animProgress.set(0);
    const startTime = Date.now();
    const duration = next.durationMs ?? 220;

    const tick = () => {
      const t = Math.min(1, (Date.now() - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      animProgress.set(eased);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = null;
        activeAnim.set(null);
        animProgress.set(0);
      }
    };
    rafId = requestAnimationFrame(tick);
  });

  const handleTouchStart = (e: GestureResponderEvent) => {
    startX = e.locationX;
    startY = e.locationY;
    lastX = e.locationX;
    lastY = e.locationY;
    movedDist = 0;
  };

  const handleTouchMove = (e: GestureResponderEvent) => {
    const dx = e.locationX - lastX;
    const dy = e.locationY - lastY;
    lastX = e.locationX;
    lastY = e.locationY;
    movedDist += Math.hypot(dx, dy);

    if (movedDist > 4) {
      yaw.update((v) => v + dx * 0.011);
      pitch.update((v) => Math.max(-1.25, Math.min(1.25, v + dy * 0.011)));
    }
  };

  const handleTouchEnd = (e: GestureResponderEvent) => {
    if (movedDist <= 8 && props.paintMode()) {
      const tx = e.locationX;
      const ty = e.locationY;
      // Search front-to-back
      for (let i = lastHitQuads.length - 1; i >= 0; i--) {
        if (pointInQuad(tx, ty, lastHitQuads[i].pts)) {
          props.onStickerTap(lastHitQuads[i].faceletIndex);
          break;
        }
      }
    }
  };

  const drawCube = (cx: CanvasRenderingContext2D, size: { width: number; height: number }) => {
    const { width, height } = size;
    if (width <= 0 || height <= 0) return;

    const currentYaw = yaw();
    const currentPitch = pitch();
    const state = props.facelets();
    const anim = activeAnim();
    const prog = animProgress();
    const nextMove = props.overlayMove();

    const centerX = width / 2;
    const centerY = height / 2 + 4;
    const scale = Math.min(width, height) * 0.215;
    const camDist = 7.2;

    // Subtle soft ambient shadow ellipse underneath cube
    cx.clearRect(0, 0, width, height);
    const shadowGrad = cx.createRadialGradient(centerX, centerY + scale * 1.95, 6, centerX, centerY + scale * 1.95, scale * 1.9);
    shadowGrad.addColorStop(0, "rgba(0,0,0,0.28)");
    shadowGrad.addColorStop(1, "rgba(0,0,0,0)");
    cx.fillStyle = shadowGrad;
    cx.beginPath();
    cx.ellipse(centerX, centerY + scale * 1.95, scale * 1.7, scale * 0.42, 0, 0, Math.PI * 2);
    cx.fill();

    // Compute optional layer animation rotation matrix (exact Rodrigues SO(3) formula!)
    let animNormal: Vec3 | null = null;
    let animMat = null as ReturnType<typeof rodriguesMatrix> | null;
    if (anim) {
      const tr = MOVE_TRANSFORMS[anim.move];
      animNormal = tr.layerNormal;
      // Rotate from -angle*(1-prog) back to 0 so the final frame snaps seamlessly to new state
      animMat = rodriguesMatrix(tr.axis, -tr.angleRad * (1 - prog));
    }

    // Light direction in camera space
    const lightDir: Vec3 = [0.42, 0.72, 0.85];
    const lightLen = Math.hypot(lightDir[0], lightDir[1], lightDir[2]);

    const bodyQuads: ProjectedSticker[] = [];
    const stickerQuads: ProjectedSticker[] = [];

    for (const fg of FACELET_GEOMETRY) {
      let pos = fg.pos;
      let normal = fg.normal;
      let baseCorners = buildStickerQuad(pos, normal, 0.49);
      let stickerCorners = buildStickerQuad(pos, normal, 0.425);

      if (animMat && animNormal && vec3Dot(pos, animNormal) === 1) {
        normal = mat3MulVec3(animMat, normal);
        baseCorners = baseCorners.map((p) => mat3MulVec3(animMat!, p));
        stickerCorners = stickerCorners.map((p) => mat3MulVec3(animMat!, p));
      }

      const camNorm = rotateCamera(normal, currentYaw, currentPitch);
      // Backface culling (camera looks from +Z toward origin)
      if (camNorm[2] <= 0.02) continue;

      const camBase = baseCorners.map((p) => rotateCamera(p, currentYaw, currentPitch));
      const avgDepth = (camBase[0][2] + camBase[1][2] + camBase[2][2] + camBase[3][2]) / 4;

      const diff = Math.max(0, (camNorm[0] * lightDir[0] + camNorm[1] * lightDir[1] + camNorm[2] * lightDir[2]) / lightLen);
      const shade = 0.76 + diff * 0.28;

      bodyQuads.push({
        faceletIndex: fg.index,
        depth: avgDepth - 0.03,
        pts: camBase.map((p) => projectPoint(p, centerX, centerY, scale, camDist)),
        colorHex: "#151a22",
        shade: 0.9,
      });

      const camSticker = stickerCorners.map((p) => rotateCamera(p, currentYaw, currentPitch));
      stickerQuads.push({
        faceletIndex: fg.index,
        depth: avgDepth,
        pts: camSticker.map((p) => projectPoint(p, centerX, centerY, scale, camDist)),
        colorHex: CUBE_COLOR_HEX[state[fg.index]] || "#F8FAFC",
        shade,
      });
    }

    // Painter's algorithm sort (back to front)
    bodyQuads.sort((a, b) => a.depth - b.depth);
    stickerQuads.sort((a, b) => a.depth - b.depth);
    lastHitQuads = stickerQuads;

    // Draw dark plastic body faces first
    for (const q of bodyQuads) {
      drawRoundedQuad(cx, q.pts, 0.08);
      cx.fillStyle = "#11161e";
      cx.fill();
      cx.strokeStyle = "#090c10";
      cx.lineWidth = 1.2;
      cx.stroke();
    }

    // Draw rounded high-contrast stickers
    for (const q of stickerQuads) {
      drawRoundedQuad(cx, q.pts, 0.16);
      cx.fillStyle = shadeHex(q.colorHex, q.shade);
      cx.fill();
      cx.strokeStyle = "rgba(0,0,0,0.42)";
      cx.lineWidth = 1;
      cx.stroke();
    }

    // Draw 3D move direction arrow overlay on the active face layer for the next solver move!
    if (nextMove && !anim) {
      const tr = MOVE_TRANSFORMS[nextMove];
      const n = tr.layerNormal;
      const camN = rotateCamera(n, currentYaw, currentPitch);

      // Draw a curved directional arc along the active layer plane
      const startPt: Vec3 =
        Math.abs(n[0]) > 0.5
          ? [n[0] * 1.1, 0, 1.58]
          : Math.abs(n[1]) > 0.5
          ? [0, n[1] * 1.1, 1.58]
          : [0, 1.58, n[2] * 1.1];

      const sign = tr.angleRad >= 0 ? 1 : -1;
      const steps = 16;
      const arcPts: [number, number][] = [];
      for (let s = 0; s <= steps; s++) {
        const theta = sign * (-0.52 + (s / steps) * 1.04);
        const rm = rodriguesMatrix(tr.axis, theta);
        const p3 = mat3MulVec3(rm, startPt);
        const cp = rotateCamera(p3, currentYaw, currentPitch);
        arcPts.push(projectPoint(cp, centerX, centerY, scale, camDist));
      }

      const accent = token("primary");
      cx.save();
      cx.strokeStyle = camN[2] >= -0.35 ? accent : "rgba(20,184,166,0.65)";
      cx.lineWidth = 4.5;
      cx.lineCap = "round";
      cx.lineJoin = "round";
      cx.beginPath();
      arcPts.forEach((p, idx) => (idx === 0 ? cx.moveTo(p[0], p[1]) : cx.lineTo(p[0], p[1])));
      cx.stroke();

      // Arrowhead
      const tip = arcPts[arcPts.length - 1];
      const prev = arcPts[arcPts.length - 3];
      const ang = Math.atan2(tip[1] - prev[1], tip[0] - prev[0]);
      const headLen = 12;
      cx.fillStyle = accent;
      cx.beginPath();
      cx.moveTo(tip[0], tip[1]);
      cx.lineTo(tip[0] - headLen * Math.cos(ang - 0.52), tip[1] - headLen * Math.sin(ang - 0.52));
      cx.lineTo(tip[0] - headLen * Math.cos(ang + 0.52), tip[1] - headLen * Math.sin(ang + 0.52));
      cx.closePath();
      cx.fill();
      cx.restore();
    }
  };

  return (
    <View class="relative rounded-(--radius-xl) border border-border bg-stage overflow-hidden">
      <Canvas
        style={{ width: "100%", height: props.height ?? 300 }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        draw={drawCube}
      />

      {/* Top floating controls: Ruota / Dipingi + Reset camera */}
      <View class="absolute top-3 right-3 flex-row items-center gap-2">
        <View class="flex-row items-center rounded-full border border-border bg-card/90 p-0.5">
          <BaseButton
            onPress={() => props.onTogglePaintMode(false)}
            class={`flex-row items-center gap-1.5 rounded-full px-3 py-1.5 ${!props.paintMode() ? "bg-primary" : ""}`}
            accessibilityLabel="Modalità ruota cubo"
          >
            <Image
              src={svgDataUri("move", !props.paintMode() ? token("primary-foreground") : token("muted-foreground"))}
              style={{ width: 14, height: 14 }}
            />
            <Text class={`text-xs font-semibold ${!props.paintMode() ? "text-primary-foreground" : "text-muted-foreground"}`}>
              Ruota
            </Text>
          </BaseButton>
          <BaseButton
            onPress={() => props.onTogglePaintMode(true)}
            class={`flex-row items-center gap-1.5 rounded-full px-3 py-1.5 ${props.paintMode() ? "bg-primary" : ""}`}
            accessibilityLabel="Modalità dipingi tasselli"
          >
            <Image
              src={svgDataUri("paint", props.paintMode() ? token("primary-foreground") : token("muted-foreground"))}
              style={{ width: 14, height: 14 }}
            />
            <Text class={`text-xs font-semibold ${props.paintMode() ? "text-primary-foreground" : "text-muted-foreground"}`}>
              Dipingi
            </Text>
          </BaseButton>
        </View>

        <BaseButton
          onPress={() => {
            yaw.set(DEFAULT_YAW);
            pitch.set(DEFAULT_PITCH);
          }}
          accessibilityLabel="Reimposta vista 3D"
          class="size-8 items-center justify-center rounded-full border border-border bg-card/90 active:opacity-70"
        >
          <Image src={svgDataUri("rotateCcw", token("foreground"))} style={{ width: 15, height: 15 }} />
        </BaseButton>
      </View>

      {/* Bottom contextual hint */}
      <View class="absolute bottom-2.5 left-3 rounded-full border border-border bg-card/85 px-2.5 py-1 pointer-events-none">
        <Text class="text-[11px] font-medium text-muted-foreground">
          {props.paintMode() ? "Tocca un tassello per colorarlo" : "Trascina per ruotare il cubo 3D"}
        </Text>
      </View>

      {/* Next move pill badge if solving */}
      <If when={!!props.overlayMove()}>
        <View class="absolute bottom-2.5 right-3 rounded-full bg-primary px-3 py-1 pointer-events-none">
          <Text class="font-mono text-xs font-bold text-primary-foreground">
            {`Prossima: ${props.overlayMove() ?? ""}`}
          </Text>
        </View>
      </If>
    </View>
  );
}
