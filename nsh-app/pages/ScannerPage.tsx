import { computed, effect, Image, Picker, Scroll, signal, Text, View, WebView, token, type WebViewRef } from "nsh";
import { Button as BaseButton, NavPage } from "nsh/base";
import { hapticImpact, hapticSelection } from "../utils/haptics";
import type { CubeColor, Face, FaceletState } from "../../src/types/cube";
import { CUBE_COLOR_HEX, CUBE_COLOR_NAMES, FACE_OFFSETS, FACE_SHORT_NAMES } from "../../src/utils/cubeConstants";
import {
  autoOrientScannedFaces,
  classifyCapturedFaces,
  getScanStep,
  rotateFaceGridCW,
  SCAN_FACE_EXPECTED_CENTER,
  SCAN_FACE_ORDER,
  SCAN_STEPS,
  type LabColor,
  type TurnDirection,
} from "../../src/utils/scanOrientation";
import { validateCubeState } from "../../src/utils/cubeValidator";
import { applyScannedCube } from "../store";
import { AppButton } from "../ui/Button";
import { Badge, Card, CardHeader, PageHeader } from "../ui/Card";
import { svgDataUri, type IconName } from "../ui/Icons";

const PALETTE: CubeColor[] = ["W", "Y", "G", "B", "O", "R"];

function arrowIconFor(dir: TurnDirection): IconName {
  switch (dir) {
    case "left":
      return "arrowLeft";
    case "right":
      return "arrowRight";
    case "down":
      return "arrowDown";
    case "up":
      return "arrowUp";
    default:
      return "camera";
  }
}

function uint8ToBase64(bytes: Uint8Array): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const triple = (a << 16) | (b << 8) | c;
    out += chars[(triple >> 18) & 63];
    out += chars[(triple >> 12) & 63];
    out += i + 1 < bytes.length ? chars[(triple >> 6) & 63] : "=";
    out += i + 2 < bytes.length ? chars[triple & 63] : "=";
  }
  return out;
}

const SCANNER_HTML = `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #0c1017; color: #f3f5f8; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
  .wrap { position: relative; width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; }
  video, #snapshot { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  #snapshot { display: none; }
  .scrim { position: absolute; inset: 0; background: rgba(6,9,14,0.28); pointer-events: none; }
  .guide-top, .guide-bottom, .guide-left, .guide-right {
    position: absolute; z-index: 6; pointer-events: none;
    display: flex; align-items: center; gap: 5px;
    background: rgba(12,16,23,0.82); border: 1px solid rgba(255,255,255,0.22);
    border-radius: 999px; padding: 3px 8px; font-size: 11px; font-weight: 700;
    backdrop-filter: blur(6px); white-space: nowrap;
  }
  .guide-top { top: 8px; left: 50%; transform: translateX(-50%); }
  .guide-bottom { bottom: 54px; left: 50%; transform: translateX(-50%); }
  .guide-left { left: 8px; top: 44%; transform: translateY(-50%); writing-mode: horizontal-tb; }
  .guide-right { right: 8px; top: 44%; transform: translateY(-50%); }
  .dot { width: 10px; height: 10px; border-radius: 50%; border: 1px solid rgba(0,0,0,0.45); flex-shrink: 0; }
  .reticle {
    position: relative; z-index: 4; width: min(42vw, 148px); aspect-ratio: 1;
    display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px;
    margin-bottom: 34px; pointer-events: none;
  }
  .cell {
    border: 2px solid rgba(255,255,255,0.86); border-radius: 7px;
    display: flex; align-items: flex-end; justify-content: flex-end; padding: 3px;
    box-shadow: inset 0 0 0 1px rgba(0,0,0,0.4);
  }
  .badge { width: 11px; height: 11px; border-radius: 50%; border: 1.5px solid #fff; box-shadow: 0 1px 3px rgba(0,0,0,0.7); }
  .arrow-overlay {
    position: absolute; z-index: 9; inset: 0; display: none;
    align-items: center; justify-content: center; pointer-events: none;
    padding-bottom: 34px;
  }
  .arrow-chip {
    background: rgba(13,148,136,0.94); color: #fff; border-radius: 999px;
    padding: 8px 14px; display: flex; align-items: center; gap: 8px;
    font-size: 13px; font-weight: 800; box-shadow: 0 8px 24px rgba(0,0,0,0.45);
    border: 1.5px solid rgba(255,255,255,0.45);
    animation: pulse 1.6s ease-in-out infinite;
  }
  @keyframes pulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.06); } }
  .controls {
    position: absolute; z-index: 10; bottom: 8px; left: 8px; right: 8px;
    display: flex; gap: 8px; align-items: center;
  }
  .btn {
    border: 0; border-radius: 12px; padding: 10px 14px; font-size: 13px; font-weight: 700;
    cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  }
  .btn-main { flex: 1; background: #14b8a6; color: #04201c; }
  .btn-main:disabled { opacity: 0.45; }
  .btn-sec { background: rgba(20,25,34,0.88); color: #f3f5f8; border: 1px solid rgba(255,255,255,0.2); }
  .fallback {
    position: absolute; inset: 0; z-index: 8; display: none;
    flex-direction: column; align-items: center; justify-content: center;
    gap: 10px; padding: 48px 24px 72px; text-align: center; color: #e2e8f0; font-size: 13px;
    background: radial-gradient(circle at 50% 40%, #1a2433, #0c1017);
  }
</style>
</head>
<body>
<div class="wrap">
  <video id="video" playsinline muted autoplay></video>
  <img id="snapshot" alt="Anteprima foto" />
  <div class="scrim"></div>

  <div class="fallback" id="fallback">
    <div id="fallbackMsg" style="max-width:260px;line-height:1.4">Fotocamera non attiva. Tocca "Foto" o "Galleria" per acquisire questa faccia.</div>
  </div>

  <div class="guide-top" id="gTop"><span class="dot" id="dTop"></span><span id="lTop">Sopra</span></div>
  <div class="guide-bottom" id="gBot"><span class="dot" id="dBot"></span><span id="lBot">Sotto</span></div>
  <div class="guide-left" id="gLeft"><span class="dot" id="dLeft"></span><span id="lLeft">←</span></div>
  <div class="guide-right" id="gRight"><span class="dot" id="dRight"></span><span id="lRight">→</span></div>

  <div class="reticle" id="reticle"></div>

  <div class="arrow-overlay" id="arrowOverlay">
    <div class="arrow-chip">
      <svg id="arrowSvg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></svg>
      <span id="arrowText"></span>
    </div>
  </div>

  <div class="controls">
    <button class="btn btn-sec" id="flipBtn" title="Cambia fotocamera">↻</button>
    <button class="btn btn-main" id="snapBtn" disabled>Scatta Faccia</button>
    <label class="btn btn-sec" style="cursor:pointer">
      Foto
      <input id="fileIn" type="file" accept="image/*" capture="environment" hidden />
    </label>
  </div>
</div>

<script>
(function() {
  const HEX = { W:'#F8FAFC', Y:'#FFD500', G:'#00A651', B:'#0051BA', O:'#FF6B00', R:'#D4202F' };
  const STD_LAB = { W:[96,0,-2], Y:[87,-8,86], G:[60,-54,34], B:[36,16,-62], O:[64,52,72], R:[44,66,38] };
  const REF_X = 95.047, REF_Y = 100.0, REF_Z = 108.883;
  const srgb = c => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const piv = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16/116;
  function rgbToLab(r, g, b) {
    const rl = srgb(r), gl = srgb(g), bl = srgb(b);
    const x = (rl*0.4124 + gl*0.3576 + bl*0.1805)*100;
    const y = (rl*0.2126 + gl*0.7152 + bl*0.0722)*100;
    const z = (rl*0.0193 + gl*0.1192 + bl*0.9505)*100;
    const fx = piv(x/REF_X), fy = piv(y/REF_Y), fz = piv(z/REF_Z);
    return [116*fy - 16, 500*(fx - fy), 200*(fy - fz)];
  }
  function classify(lab) {
    let best = 'W', bestD = 1e9;
    for (const k of Object.keys(STD_LAB)) {
      const ref = STD_LAB[k];
      const d = Math.hypot(lab[0]-ref[0], lab[1]-ref[1], lab[2]-ref[2]);
      if (d < bestD) { bestD = d; best = k; }
    }
    return best;
  }

  const reticle = document.getElementById('reticle');
  const badges = [];
  for (let i = 0; i < 9; i++) {
    const cell = document.createElement('div'); cell.className = 'cell';
    const b = document.createElement('span'); b.className = 'badge';
    cell.appendChild(b); reticle.appendChild(cell); badges.push(b);
  }

  const video = document.getElementById('video');
  const snapshot = document.getElementById('snapshot');
  const fallback = document.getElementById('fallback');
  const fallbackMsg = document.getElementById('fallbackMsg');
  const snapBtn = document.getElementById('snapBtn');
  const flipBtn = document.getElementById('flipBtn');
  const fileIn = document.getElementById('fileIn');
  const arrowOverlay = document.getElementById('arrowOverlay');
  const arrowSvg = document.getElementById('arrowSvg');
  const arrowText = document.getElementById('arrowText');

  let stream = null;
  let facing = 'environment';
  let arrowTimer = null;

  function post(obj) {
    if (window.nsh && window.nsh.postMessage) {
      window.nsh.postMessage(JSON.stringify(obj));
    }
  }

  function sampleSource(src, ratio) {
    const w = src.videoWidth || src.naturalWidth || src.width;
    const h = src.videoHeight || src.naturalHeight || src.height;
    if (!w || !h) return null;
    const side = Math.min(w, h) * ratio;
    const sx = (w - side) / 2, sy = (h - side) / 2;
    const c = document.createElement('canvas');
    c.width = 180; c.height = 180;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(src, sx, sy, side, side, 0, 0, 180, 180);
    const labs = [], colors = [];
    for (let r = 0; r < 3; r++) {
      for (let col = 0; col < 3; col++) {
        const d = ctx.getImageData(col*60 + 18, r*60 + 18, 24, 24).data;
        const px = [];
        for (let i = 0; i < d.length; i += 4) {
          px.push([d[i], d[i+1], d[i+2], 0.2126*d[i]+0.7152*d[i+1]+0.0722*d[i+2]]);
        }
        px.sort((a,b) => a[3] - b[3]);
        const trim = Math.floor(px.length * 0.15);
        const kept = px.slice(trim, px.length - trim || px.length);
        let sr=0, sg=0, sb=0;
        for (const p of kept) { sr+=p[0]; sg+=p[1]; sb+=p[2]; }
        const n = kept.length || 1;
        const lab = rgbToLab(Math.round(sr/n), Math.round(sg/n), Math.round(sb/n));
        labs.push(lab); colors.push(classify(lab));
      }
    }
    return { labs, colors };
  }

  async function startCamera() {
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      fallback.style.display = 'flex';
      snapBtn.disabled = true;
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
      video.srcObject = stream;
      await video.play();
      snapshot.style.display = 'none';
      fallback.style.display = 'none';
      snapBtn.disabled = false;
    } catch (e) {
      fallback.style.display = 'flex';
      fallbackMsg.textContent = 'Permesso fotocamera non concesso. Usa "Foto" o "Galleria" per acquisire.';
      snapBtn.disabled = true;
    }
  }

  setInterval(() => {
    if (stream && video.readyState >= 2) {
      const res = sampleSource(video, 0.7);
      if (res) res.colors.forEach((col, i) => { badges[i].style.background = HEX[col]; });
    }
  }, 200);

  snapBtn.addEventListener('click', () => {
    if (!stream || video.readyState < 2) return;
    const res = sampleSource(video, 0.7);
    if (res) {
      post({ type: 'captured', labs: res.labs });
    }
  });

  flipBtn.addEventListener('click', () => {
    facing = facing === 'environment' ? 'user' : 'environment';
    startCamera();
  });

  function analyzeDataUrl(dataUrl) {
    const img = new Image();
    img.onload = () => {
      snapshot.src = dataUrl;
      snapshot.style.display = 'block';
      fallback.style.display = 'none';
      const res = sampleSource(img, 0.78);
      if (res) {
        res.colors.forEach((col, i) => { badges[i].style.background = HEX[col]; });
        post({ type: 'captured', labs: res.labs });
      }
    };
    img.src = dataUrl;
  }

  fileIn.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => analyzeDataUrl(reader.result);
    reader.readAsDataURL(file);
    e.target.value = '';
  });

  const ARROW_PATHS = {
    left: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    right: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    down: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
    up: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>'
  };

  function applyStep(msg) {
    document.getElementById('dTop').style.background = HEX[msg.neighbors.top.color];
    document.getElementById('lTop').textContent = '↑ ' + msg.neighbors.top.label;
    document.getElementById('dBot').style.background = HEX[msg.neighbors.bottom.color];
    document.getElementById('lBot').textContent = '↓ ' + msg.neighbors.bottom.label;
    document.getElementById('dLeft').style.background = HEX[msg.neighbors.left.color];
    document.getElementById('lLeft').textContent = msg.prevPrefix + msg.neighbors.left.label;
    document.getElementById('dRight').style.background = HEX[msg.neighbors.right.color];
    document.getElementById('lRight').textContent = msg.neighbors.right.label + msg.nextSuffix;
    snapBtn.textContent = 'Scatta ' + msg.face;

    if (msg.showArrow && ARROW_PATHS[msg.turnFromPrev]) {
      arrowSvg.innerHTML = ARROW_PATHS[msg.turnFromPrev];
      arrowText.textContent = msg.arrowLabel;
      arrowOverlay.style.display = 'flex';
      if (arrowTimer) clearTimeout(arrowTimer);
      arrowTimer = setTimeout(() => { arrowOverlay.style.display = 'none'; }, 2800);
    } else {
      arrowOverlay.style.display = 'none';
    }
  }

  window.addEventListener('message', (e) => {
    try {
      const msg = JSON.parse(e.data);
      if (msg.type === 'step') applyStep(msg);
      else if (msg.type === 'analyzeImage') analyzeDataUrl(msg.dataUrl);
      else if (msg.type === 'showArrow') applyStep(msg);
    } catch {}
  });

  post({ type: 'ready' });
  startCamera();
})();
</script>
</body>
</html>`;

export function ScannerPage() {
  const stepIdx = signal(0);
  const faceLabs = signal<Partial<Record<Face, LabColor[]>>>({});
  const manualOverrides = signal<Partial<Record<Face, Record<number, CubeColor>>>>({});
  const brushColor = signal<CubeColor>("W");
  const webReady = signal(false);
  const autoFixNotice = signal<string | null>(null);
  const lastTurnFlag = signal(false);

  let webRef: WebViewRef | undefined;

  const activeStep = () => SCAN_STEPS[stepIdx()];
  const activeFace = () => activeStep().face;

  const pushStepToWeb = (showArrow: boolean) => {
    if (!webRef || !webReady()) return;
    const s = activeStep();
    webRef.postMessage(
      JSON.stringify({
        type: "step",
        face: s.face,
        turnFromPrev: s.turnFromPrev,
        arrowLabel: s.arrowLabel,
        showArrow,
        prevPrefix: s.prevFace ? "Prec: " : "",
        nextSuffix: s.nextFace ? " (Pross)" : "",
        neighbors: {
          top: { color: s.neighbors.top.color, label: FACE_SHORT_NAMES[s.neighbors.top.face] },
          bottom: { color: s.neighbors.bottom.color, label: FACE_SHORT_NAMES[s.neighbors.bottom.face] },
          left: { color: s.neighbors.left.color, label: s.neighbors.left.face },
          right: { color: s.neighbors.right.color, label: s.neighbors.right.face },
        },
      })
    );
  };

  effect(() => {
    // Re-sync step overlay whenever active face or ready state changes
    stepIdx();
    webReady();
    pushStepToWeb(lastTurnFlag());
  });

  const classified = computed(() => classifyCapturedFaces(faceLabs()));

  const getFaceColors = (face: Face): CubeColor[] | null => {
    const base = classified()[face]?.colors;
    if (!base) return null;
    const ov = manualOverrides()[face];
    if (!ov) return base;
    return base.map((c, idx) => ov[idx] ?? c);
  };

  const capturedCount = computed(() => SCAN_FACE_ORDER.filter((f) => !!faceLabs()[f]).length);

  const rawAssembled = computed<FaceletState | null>(() => {
    if (capturedCount() < 6) return null;
    const arr: CubeColor[] = Array(54).fill("W");
    for (const face of SCAN_FACE_ORDER) {
      const cols = getFaceColors(face);
      if (!cols) return null;
      const offset = FACE_OFFSETS[face];
      for (let i = 0; i < 9; i++) arr[offset + i] = cols[i];
    }
    return arr;
  });

  const autoOriented = computed(() => {
    const raw = rawAssembled();
    if (!raw) return null;
    return autoOrientScannedFaces(raw);
  });

  const finalState = computed<FaceletState | null>(() => {
    const ao = autoOriented();
    return ao ? ao.state : rawAssembled();
  });

  const scanValidation = computed(() => {
    const st = finalState();
    return st ? validateCubeState(st) : null;
  });

  effect(() => {
    const ao = autoOriented();
    if (ao && ao.fixed) {
      const rotated = (Object.keys(ao.rotations) as Face[])
        .filter((f) => ao.rotations[f] !== 0)
        .map((f) => `${f} (${ao.rotations[f] * 90}°)`);
      autoFixNotice.set(`Orientamento corretto automaticamente: ${rotated.join(", ")}`);
    } else {
      autoFixNotice.set(null);
    }
  });

  const saveLabsForActive = (labs: LabColor[]) => {
    const face = activeFace();
    faceLabs.update((prev) => ({ ...prev, [face]: labs }));
    manualOverrides.update((prev) => {
      const next = { ...prev };
      delete next[face];
      return next;
    });
    hapticImpact("medium");

    const curIdx = stepIdx();
    const nextIdx = SCAN_FACE_ORDER.findIndex((f, i) => i > curIdx && !faceLabs()[f]);
    if (nextIdx !== -1) {
      lastTurnFlag.set(true);
      stepIdx.set(nextIdx);
    }
  };

  const rotateCapturedFace = (quarterTurns: number) => {
    const face = activeFace();
    const labs = faceLabs()[face];
    if (!labs) return;
    faceLabs.update((prev) => ({ ...prev, [face]: rotateFaceGridCW(labs, quarterTurns) }));
    // Clear overrides for this face so indices stay aligned
    manualOverrides.update((prev) => {
      const next = { ...prev };
      delete next[face];
      return next;
    });
    hapticSelection();
  };

  const handleGalleryPick = async () => {
    try {
      const picked = await Picker.pickImages({ multiple: false, maxDimension: 960, quality: 0.88, format: "compatible" });
      if (!picked.length) return;
      const file = picked[0].file;
      const bytes = new Uint8Array(await file.arrayBuffer());
      const b64 = uint8ToBase64(bytes);
      const dataUrl = `data:${file.type || "image/jpeg"};base64,${b64}`;
      webRef?.postMessage(JSON.stringify({ type: "analyzeImage", dataUrl }));
    } catch {
      // User cancelled or picker unavailable
    }
  };

  return (
    <NavPage title="Scansiona Cubo" headerLargeTitle={false} header={<PageHeader title="Scansiona Cubo" />}>
      <Scroll class="flex-1 bg-background" contentClass="px-4 pt-3 pb-28 gap-3.5 max-w-[760px] w-full self-center">
        {/* 6-face progress pills */}
        <View class="flex-row gap-1.5">
          <Each of={[...SCAN_STEPS]} key={(s) => s.face}>
            {(s, idx) => {
              const isCurr = () => idx() === stepIdx();
              const isDone = () => !!faceLabs()[s().face];
              return (
                <BaseButton
                  onPress={() => {
                    lastTurnFlag.set(true);
                    stepIdx.set(idx());
                  }}
                  class={`flex-1 flex-row items-center justify-center gap-1 rounded-(--radius-md) border py-2 ${
                    isCurr()
                      ? "border-primary bg-accent"
                      : isDone()
                      ? "border-success/50 bg-success/10"
                      : "border-border bg-card"
                  }`}
                >
                  <View
                    class="size-2.5 rounded-full border border-black/30"
                    style={{ backgroundColor: CUBE_COLOR_HEX[s().centerColor] }}
                  />
                  <Text
                    class={`font-mono text-xs font-bold ${
                      isCurr() ? "text-accent-foreground" : isDone() ? "text-success" : "text-foreground"
                    }`}
                  >
                    {s().face}
                  </Text>
                </BaseButton>
              );
            }}
          </Each>
        </View>

        {/* Big Directional Turn-Arrow Banner */}
        <Card class="bg-accent/60 border-primary/30 py-3">
          <View class="flex-row items-center gap-3">
            <View class="size-11 rounded-full bg-primary items-center justify-center">
              <Image
                src={svgDataUri(arrowIconFor(activeStep().turnFromPrev), token("primary-foreground"))}
                style={{ width: 22, height: 22 }}
              />
            </View>
            <View class="flex-1 gap-0.5">
              <View class="flex-row items-center gap-2 flex-wrap">
                <Text class="text-sm font-bold text-foreground">{activeStep().arrowLabel}</Text>
                <Badge label={`${capturedCount()}/6`} variant="primary" />
              </View>
              <Text class="text-xs text-muted-foreground">{activeStep().instruction}</Text>
              <View class="flex-row items-center gap-3 mt-0.5 flex-wrap">
                <If when={!!activeStep().prevFace}>
                  <Text class="text-[11px] font-semibold text-foreground">
                    {`Prec: ${activeStep().prevFace} (${CUBE_COLOR_NAMES[SCAN_FACE_EXPECTED_CENTER[activeStep().prevFace!]]})`}
                  </Text>
                </If>
                <If when={!!activeStep().nextFace}>
                  <Text class="text-[11px] font-semibold text-primary">
                    {`Pross: ${activeStep().nextFace} (${CUBE_COLOR_NAMES[SCAN_FACE_EXPECTED_CENTER[activeStep().nextFace!]]})`}
                  </Text>
                </If>
              </View>
            </View>
          </View>
        </Card>

        {/* Embedded Camera + Directional Overlay Viewfinder */}
        <View class="overflow-hidden rounded-(--radius-xl) border border-border bg-stage" style={{ height: 300 }}>
          <WebView
            ref={(el) => {
              webRef = el;
            }}
            html={SCANNER_HTML}
            scrollable={false}
            style={{ width: "100%", height: 300 }}
            onMessage={(e) => {
              try {
                const msg = JSON.parse(e.data);
                if (msg.type === "ready") {
                  webReady.set(true);
                } else if (msg.type === "captured" && Array.isArray(msg.labs) && msg.labs.length === 9) {
                  saveLabsForActive(msg.labs as LabColor[]);
                }
              } catch {
                // Ignore malformed message
              }
            }}
          />
        </View>

        {/* Native gallery picker + directional overlay trigger */}
        <View class="flex-row items-center gap-2">
          <AppButton
            label="Galleria"
            icon="upload"
            variant="secondary"
            size="md"
            class="flex-1"
            onPress={handleGalleryPick}
          />
          <AppButton
            label="Mostra freccia"
            icon={arrowIconFor(activeStep().turnFromPrev)}
            variant="outline"
            size="md"
            class="flex-1"
            onPress={() => pushStepToWeb(true)}
          />
        </View>

        {/* Step prev/next buttons */}
        <View class="flex-row items-center gap-2">
          <AppButton
            label="Faccia precedente"
            icon="chevronLeft"
            variant="outline"
            size="sm"
            class="flex-1"
            disabled={stepIdx() === 0}
            onPress={() => {
              lastTurnFlag.set(true);
              stepIdx.update((i) => Math.max(0, i - 1));
            }}
          />
          <AppButton
            label="Prossima faccia"
            iconRight="chevronRight"
            variant="outline"
            size="sm"
            class="flex-1"
            disabled={stepIdx() === SCAN_STEPS.length - 1}
            onPress={() => {
              lastTurnFlag.set(true);
              stepIdx.update((i) => Math.min(SCAN_STEPS.length - 1, i + 1));
            }}
          />
        </View>

        {/* Captured face review with 4-edge neighbor colors & 1-tap ±90° rotate */}
        <Card>
          <CardHeader
            title={`Faccia ${activeFace()} — ${activeStep().faceTitle}`}
            subtitle={getFaceColors(activeFace()) ? "Verifica e ruota se necessario, o tocca per correggere" : "Inquadra la faccia o carica una foto"}
            trailing={
              <If when={!!getFaceColors(activeFace())}>
                <BaseButton
                  onPress={() => {
                    const f = activeFace();
                    faceLabs.update((prev) => {
                      const next = { ...prev };
                      delete next[f];
                      return next;
                    });
                  }}
                  class="px-2.5 py-1 rounded-full bg-muted active:opacity-70"
                >
                  <Text class="text-xs font-semibold text-primary">Riscatta</Text>
                </BaseButton>
              </If>
            }
          />

          <View class="items-center gap-1.5">
            <Badge
              label={`↑ Sopra: ${FACE_SHORT_NAMES[activeStep().neighbors.top.face]} (${CUBE_COLOR_NAMES[activeStep().neighbors.top.color]})`}
              variant="neutral"
            />
            <View class="flex-row items-center gap-2">
              <View
                class="w-3.5 h-36 rounded-full border border-black/25"
                style={{ backgroundColor: CUBE_COLOR_HEX[activeStep().neighbors.left.color] }}
              />
              <View class="grid grid-cols-3 gap-1.5 rounded-(--radius-lg) border border-border bg-muted p-2">
                <Each of={[0, 1, 2, 3, 4, 5, 6, 7, 8]} key={(i) => i}>
                  {(i) => {
                    const col = () => {
                      const cols = getFaceColors(activeFace());
                      if (cols) return cols[i()];
                      return i() === 4 ? activeStep().centerColor : null;
                    };
                    const isCenter = i() === 4;
                    return (
                      <BaseButton
                        disabled={!getFaceColors(activeFace()) || isCenter}
                        onPress={() => {
                          const f = activeFace();
                          manualOverrides.update((prev) => ({
                            ...prev,
                            [f]: { ...(prev[f] || {}), [i()]: brushColor() },
                          }));
                          hapticSelection();
                        }}
                        class={`size-12 items-center justify-center rounded-(--radius-sm) border-2 ${
                          isCenter ? "border-foreground/70" : "border-black/25"
                        }`}
                        style={{ backgroundColor: col() ? CUBE_COLOR_HEX[col()!] : token("card") }}
                      >
                        <If when={isCenter}>
                          <View class="rounded bg-black/60 px-1">
                            <Text class="font-mono text-[10px] font-bold text-white">{activeFace()}</Text>
                          </View>
                        </If>
                      </BaseButton>
                    );
                  }}
                </Each>
              </View>
              <View
                class="w-3.5 h-36 rounded-full border border-black/25"
                style={{ backgroundColor: CUBE_COLOR_HEX[activeStep().neighbors.right.color] }}
              />
            </View>
            <Badge
              label={`↓ Sotto: ${FACE_SHORT_NAMES[activeStep().neighbors.bottom.face]} (${CUBE_COLOR_NAMES[activeStep().neighbors.bottom.color]})`}
              variant="neutral"
            />
          </View>

          {/* 1-tap rotation buttons to fix photo orientation */}
          <View class="flex-row gap-2">
            <AppButton
              label="Ruota foto -90°"
              icon="rotateCcw"
              variant="outline"
              size="sm"
              class="flex-1"
              disabled={!faceLabs()[activeFace()]}
              onPress={() => rotateCapturedFace(-1)}
            />
            <AppButton
              label="Ruota foto +90°"
              icon="rotateCw"
              variant="outline"
              size="sm"
              class="flex-1"
              disabled={!faceLabs()[activeFace()]}
              onPress={() => rotateCapturedFace(1)}
            />
          </View>

          {/* Brush colors for rapid sticker correction */}
          <View class="flex-row justify-center gap-2.5 pt-1">
            <Each of={PALETTE} key={(c) => c}>
              {(col) => (
                <BaseButton
                  onPress={() => {
                    brushColor.set(col());
                    hapticSelection();
                  }}
                  class={`size-8 rounded-full border-2 ${
                    brushColor() === col() ? "border-primary scale-110" : "border-black/30"
                  }`}
                  style={{ backgroundColor: CUBE_COLOR_HEX[col()] }}
                  accessibilityLabel={`Pennello ${CUBE_COLOR_NAMES[col()]}`}
                />
              )}
            </Each>
          </View>
        </Card>

        {/* Automatic orientation fix notice */}
        <If when={!!autoFixNotice()}>
          <Card class="border-primary/40 bg-accent py-3">
            <View class="flex-row items-center gap-2">
              <Image src={svgDataUri("wand", token("primary"))} style={{ width: 16, height: 16 }} />
              <Text class="text-xs font-semibold text-accent-foreground flex-1">{autoFixNotice()}</Text>
            </View>
          </Card>
        </If>

        {/* Final Validation & Apply Actions */}
        <If when={!!scanValidation()}>
          <Card
            class={
              scanValidation()!.isValid
                ? "border-success/40 bg-success/10 py-3"
                : "border-destructive/40 bg-destructive/10 py-3"
            }
          >
            <View class="flex-row items-center gap-2">
              <Image
                src={svgDataUri(
                  scanValidation()!.isValid ? "check" : "alert",
                  scanValidation()!.isValid ? token("success") : token("destructive")
                )}
                style={{ width: 17, height: 17 }}
              />
              <Text
                class={`text-xs font-semibold flex-1 ${
                  scanValidation()!.isValid ? "text-success" : "text-destructive"
                }`}
              >
                {scanValidation()!.isValid
                  ? "Tutte e 6 le facce valide e orientate correttamente!"
                  : scanValidation()!.errors[0]}
              </Text>
            </View>
          </Card>
        </If>

        <View class="flex-row gap-2.5">
          <AppButton
            label="Applica"
            variant="secondary"
            size="lg"
            class="flex-1"
            disabled={!finalState()}
            onPress={() => {
              const st = finalState();
              if (st) applyScannedCube(st, false);
            }}
          />
          <AppButton
            label="Applica e Risolvi"
            icon="sparkles"
            variant="success"
            size="lg"
            class="flex-1"
            disabled={!scanValidation()?.isValid}
            onPress={() => {
              const st = finalState();
              if (st) applyScannedCube(st, true);
            }}
          />
        </View>
      </Scroll>
    </NavPage>
  );
}
