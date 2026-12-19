import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Upload,
  X,
  AlertCircle,
  Sparkles,
  ArrowLeft,
  ArrowRight,
  ArrowDown,
  ArrowUp,
  Wand2,
} from 'lucide-react';
import { CubeColor, Face, FaceletState } from '../types/cube';
import { CUBE_COLOR_HEX, CUBE_COLOR_NAMES, FACE_OFFSETS, FACE_SHORT_NAMES } from '../utils/cubeConstants';
import {
  autoOrientScannedFaces,
  classifyCapturedFaces,
  classifyCellLive,
  LabColor,
  rotateFaceGridCW,
  sampleFaceGridFromImageSource,
  SCAN_FACE_EXPECTED_CENTER,
  SCAN_FACE_ORDER,
  SCAN_STEPS,
  STANDARD_CUBE_LAB,
  TurnDirection,
} from '../utils/colorClassifier';
import { validateCubeState } from '../utils/cubeValidator';

interface CameraScannerBaseProps {
  onApplyScannedState: (state: FaceletState, autoSolve?: boolean) => void;
  onAfterApply?: () => void;
}

interface CameraScannerViewProps extends CameraScannerBaseProps {
  isActive: boolean;
}

interface CameraScannerModalProps extends CameraScannerBaseProps {
  isOpen: boolean;
  onClose: () => void;
}

const PALETTE: CubeColor[] = ['W', 'Y', 'G', 'B', 'O', 'R'];

const renderTurnArrow = (dir: TurnDirection, className = 'w-5 h-5') => {
  switch (dir) {
    case 'left':
      return <ArrowLeft className={className} aria-hidden="true" />;
    case 'right':
      return <ArrowRight className={className} aria-hidden="true" />;
    case 'down':
      return <ArrowDown className={className} aria-hidden="true" />;
    case 'up':
      return <ArrowUp className={className} aria-hidden="true" />;
    default:
      return <Camera className={className} aria-hidden="true" />;
  }
};

export const CameraScannerView: React.FC<CameraScannerViewProps> = ({
  isActive,
  onApplyScannedState,
  onAfterApply,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const arrowTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [stepIdx, setStepIdx] = useState(0);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [showArrowOverlay, setShowArrowOverlay] = useState(false);

  const [faceLabs, setFaceLabs] = useState<Partial<Record<Face, LabColor[]>>>({});
  const [manualOverrides, setManualOverrides] = useState<Partial<Record<Face, Record<number, CubeColor>>>>({});
  const [livePreview, setLivePreview] = useState<CubeColor[]>(Array(9).fill('G'));
  const [brushColor, setBrushColor] = useState<CubeColor>('W');

  const activeStep = SCAN_STEPS[stepIdx];
  const activeFace = activeStep.face;

  const triggerArrowFlash = useCallback(() => {
    if (arrowTimerRef.current) clearTimeout(arrowTimerRef.current);
    setShowArrowOverlay(true);
    arrowTimerRef.current = setTimeout(() => setShowArrowOverlay(false), 2600);
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      stopCamera();
      setCameraError(null);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError('Fotocamera non disponibile in questo browser. Usa "Foto / Galleria" per acquisire le 6 facce.');
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: mode },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);
      } catch {
        setCameraError('Permesso fotocamera negato o dispositivo assente. Puoi caricare o scattare una foto dal dispositivo.');
      }
    },
    [stopCamera]
  );

  useEffect(() => {
    if (isActive) {
      startCamera(facingMode);
    } else {
      stopCamera();
      if (arrowTimerRef.current) clearTimeout(arrowTimerRef.current);
    }
    return () => {
      stopCamera();
      if (arrowTimerRef.current) clearTimeout(arrowTimerRef.current);
    };
  }, [isActive, facingMode, startCamera, stopCamera]);

  // Live 3x3 reticle sampling while camera is running
  useEffect(() => {
    if (!isActive || !cameraActive) return;
    const anchors: Partial<Record<CubeColor, LabColor>> = { ...STANDARD_CUBE_LAB };
    for (const f of SCAN_FACE_ORDER) {
      const labs = faceLabs[f];
      if (labs && labs.length === 9) {
        anchors[SCAN_FACE_EXPECTED_CENTER[f]] = labs[4];
      }
    }
    const id = setInterval(() => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) return;
      const cells = sampleFaceGridFromImageSource(video, 0.72);
      if (!cells) return;
      setLivePreview(cells.map((c) => classifyCellLive(c.lab, anchors).color));
    }, 180);
    return () => clearInterval(id);
  }, [isActive, cameraActive, faceLabs]);

  const classifiedFaces = useMemo(() => classifyCapturedFaces(faceLabs), [faceLabs]);

  const getFaceColors = useCallback(
    (face: Face): CubeColor[] | null => {
      const base = classifiedFaces[face]?.colors;
      if (!base) return null;
      const ov = manualOverrides[face];
      if (!ov) return base;
      return base.map((c, idx) => ov[idx] ?? c);
    },
    [classifiedFaces, manualOverrides]
  );

  const capturedCount = useMemo(
    () => SCAN_FACE_ORDER.filter((f) => Boolean(faceLabs[f])).length,
    [faceLabs]
  );

  const rawAssembledState = useMemo<FaceletState | null>(() => {
    if (capturedCount < 6) return null;
    const state: CubeColor[] = Array(54).fill('W');
    for (const face of SCAN_FACE_ORDER) {
      const cols = getFaceColors(face);
      if (!cols) return null;
      const offset = FACE_OFFSETS[face];
      for (let i = 0; i < 9; i++) state[offset + i] = cols[i];
    }
    return state;
  }, [capturedCount, getFaceColors]);

  const autoOrientResult = useMemo(
    () => (rawAssembledState ? autoOrientScannedFaces(rawAssembledState) : null),
    [rawAssembledState]
  );

  const assembledState = autoOrientResult?.state ?? rawAssembledState;

  const scanValidation = useMemo(
    () => (assembledState ? validateCubeState(assembledState) : null),
    [assembledState]
  );

  const autoFixMessage = useMemo(() => {
    if (!autoOrientResult?.fixed) return null;
    const list = (Object.keys(autoOrientResult.rotations) as Face[])
      .filter((f) => autoOrientResult.rotations[f] !== 0)
      .map((f) => `${f} (${autoOrientResult.rotations[f] * 90}°)`);
    return `Orientamento corretto automaticamente: ${list.join(', ')}`;
  }, [autoOrientResult]);

  const advanceToNextStep = useCallback(
    (fromIdx: number) => {
      const nextIdx = SCAN_FACE_ORDER.findIndex((f, i) => i > fromIdx && !faceLabs[f]);
      if (nextIdx !== -1) {
        setStepIdx(nextIdx);
        triggerArrowFlash();
      }
    },
    [faceLabs, triggerArrowFlash]
  );

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return;
    const cells = sampleFaceGridFromImageSource(video, 0.72);
    if (!cells) return;

    setFaceLabs((prev) => ({ ...prev, [activeFace]: cells.map((c) => c.lab) }));
    setManualOverrides((prev) => {
      const next = { ...prev };
      delete next[activeFace];
      return next;
    });

    advanceToNextStep(stepIdx);
  };

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const cells = sampleFaceGridFromImageSource(img, 0.78);
      URL.revokeObjectURL(url);
      if (cells) {
        setFaceLabs((prev) => ({ ...prev, [activeFace]: cells.map((c) => c.lab) }));
        setManualOverrides((prev) => {
          const next = { ...prev };
          delete next[activeFace];
          return next;
        });
        advanceToNextStep(stepIdx);
      }
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
    e.target.value = '';
  };

  const handleRotateCapturedFace = (quarterTurnsCW: number) => {
    const labs = faceLabs[activeFace];
    if (!labs) return;
    setFaceLabs((prev) => ({ ...prev, [activeFace]: rotateFaceGridCW(labs, quarterTurnsCW) }));
    setManualOverrides((prev) => {
      const next = { ...prev };
      delete next[activeFace];
      return next;
    });
  };

  const handleOverrideCell = (cellIdx: number) => {
    if (!faceLabs[activeFace] || cellIdx === 4) return;
    setManualOverrides((prev) => ({
      ...prev,
      [activeFace]: {
        ...(prev[activeFace] || {}),
        [cellIdx]: brushColor,
      },
    }));
  };

  const handleJumpStep = (nextIdx: number) => {
    setStepIdx(nextIdx);
    triggerArrowFlash();
  };

  const handleApply = (autoSolve: boolean) => {
    if (!assembledState) return;
    onApplyScannedState(assembledState, autoSolve);
    onAfterApply?.();
  };

  const currentFaceColors = getFaceColors(activeFace);

  return (
    <div className="scanner-view-body">
      {/* 6-face progress pills */}
      <div className="scanner-steps" role="tablist" aria-label="Fasi di scansione">
        {SCAN_STEPS.map((step, i) => {
          const isCaptured = Boolean(faceLabs[step.face]);
          const isCurr = i === stepIdx;
          return (
            <button
              key={step.face}
              type="button"
              role="tab"
              aria-selected={isCurr}
              className={`scanner-step-pill ${isCurr ? 'is-current' : ''} ${isCaptured ? 'is-done' : ''}`}
              onClick={() => handleJumpStep(i)}
            >
              <span
                className="step-dot"
                style={{ backgroundColor: CUBE_COLOR_HEX[step.centerColor] }}
              />
              <span>{step.face}</span>
              {isCaptured && <Check className="w-3 h-3" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      {/* Prominent Directional Turn-Arrow Guide Banner */}
      <div className="scanner-turn-banner" role="status" aria-live="polite">
        <div className="scanner-turn-icon-box" aria-hidden="true">
          {renderTurnArrow(activeStep.turnFromPrev, 'w-5 h-5')}
        </div>
        <div className="scanner-turn-copy">
          <div className="scanner-turn-top">
            <strong>{activeStep.arrowLabel}</strong>
            <span className="m3-badge">{capturedCount}/6</span>
          </div>
          <p>{activeStep.instruction}</p>
          <div className="scanner-turn-refs">
            {activeStep.prevFace && (
              <span>
                Prec: <strong>{activeStep.prevFace}</strong> ({CUBE_COLOR_NAMES[SCAN_FACE_EXPECTED_CENTER[activeStep.prevFace]]})
              </span>
            )}
            {activeStep.nextFace && (
              <span className="is-next">
                Pross: <strong>{activeStep.nextFace}</strong> ({CUBE_COLOR_NAMES[SCAN_FACE_EXPECTED_CENTER[activeStep.nextFace]]})
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Viewfinder + Controls */}
      <div className="scanner-grid">
        <div className="scanner-camera-col">
          <div className="scanner-viewport">
            <video ref={videoRef} playsInline muted className="scanner-video" />

            {/* 4-edge neighbor color guide pills */}
            <div className="scanner-edge-guide is-top">
              <span className="edge-dot" style={{ backgroundColor: CUBE_COLOR_HEX[activeStep.neighbors.top.color] }} />
              ↑ {FACE_SHORT_NAMES[activeStep.neighbors.top.face]}
            </div>
            <div className="scanner-edge-guide is-bottom">
              <span className="edge-dot" style={{ backgroundColor: CUBE_COLOR_HEX[activeStep.neighbors.bottom.color] }} />
              ↓ {FACE_SHORT_NAMES[activeStep.neighbors.bottom.face]}
            </div>
            <div className="scanner-edge-guide is-left">
              <span className="edge-dot" style={{ backgroundColor: CUBE_COLOR_HEX[activeStep.neighbors.left.color] }} />
              {activeStep.prevFace ? `Prec: ${activeStep.neighbors.left.face}` : activeStep.neighbors.left.face}
            </div>
            <div className="scanner-edge-guide is-right">
              <span className="edge-dot" style={{ backgroundColor: CUBE_COLOR_HEX[activeStep.neighbors.right.color] }} />
              {activeStep.nextFace ? `${activeStep.neighbors.right.face} (Pross)` : activeStep.neighbors.right.face}
            </div>

            {cameraActive && (
              <div className="scanner-reticle" aria-hidden="true">
                {livePreview.map((col, idx) => (
                  <div key={idx} className="reticle-cell">
                    <span className="reticle-badge" style={{ backgroundColor: CUBE_COLOR_HEX[col] }} />
                  </div>
                ))}
              </div>
            )}

            {/* Animated directional arrow overlay */}
            {showArrowOverlay && activeStep.turnFromPrev !== 'start' && (
              <div className="scanner-arrow-overlay" aria-hidden="true">
                <div className="scanner-arrow-chip">
                  {renderTurnArrow(activeStep.turnFromPrev, 'w-5 h-5')}
                  <span>{activeStep.arrowLabel}</span>
                </div>
              </div>
            )}

            {cameraError && (
              <div className="scanner-fallback">
                <AlertCircle className="w-7 h-7" aria-hidden="true" />
                <p>{cameraError}</p>
                <div className="scanner-fallback-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => startCamera(facingMode)}
                  >
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    <span>Riprova fotocamera</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-tonal btn-sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    <span>Foto / Galleria</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleUploadFile}
            style={{ display: 'none' }}
          />

          <div className="scanner-controls-bar">
            <button
              type="button"
              className="btn btn-outlined btn-sm"
              onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
              title="Cambia fotocamera"
              aria-label="Cambia fotocamera"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              className="btn btn-primary"
              style={{ flex: 1 }}
              onClick={handleCapture}
              disabled={!cameraActive}
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
              <span>Scatta Faccia {activeFace}</span>
            </button>

            <button
              type="button"
              className="btn btn-tonal btn-sm"
              onClick={() => fileInputRef.current?.click()}
              title="Scatta o carica una foto"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>Foto</span>
            </button>

            <button
              type="button"
              className="btn btn-outlined btn-sm"
              onClick={triggerArrowFlash}
              title="Mostra freccia di rotazione"
              aria-label="Mostra freccia di rotazione"
            >
              {renderTurnArrow(activeStep.turnFromPrev, 'w-4 h-4')}
            </button>
          </div>

          <div className="scanner-nav-row">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => handleJumpStep(Math.max(0, stepIdx - 1))}
              disabled={stepIdx === 0}
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              <span>Faccia prec.</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => handleJumpStep(Math.min(SCAN_STEPS.length - 1, stepIdx + 1))}
              disabled={stepIdx === SCAN_STEPS.length - 1}
            >
              <span>Prossima faccia</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Review & Orientation Controls Column */}
        <div className="scanner-review-col">
          <div className="scanner-review-card">
            <div className="scanner-review-head">
              <div>
                <strong>Faccia {activeFace} — {activeStep.faceTitle}</strong>
                <span>{currentFaceColors ? 'Ruota se necessario o tocca per correggere' : 'Inquadra o carica una foto'}</span>
              </div>
              {currentFaceColors && (
                <button
                  type="button"
                  className="btn btn-tonal btn-sm"
                  onClick={() => {
                    setFaceLabs((prev) => {
                      const next = { ...prev };
                      delete next[activeFace];
                      return next;
                    });
                  }}
                >
                  Riscatta
                </button>
              )}
            </div>

            <div className="scanner-neighbor-wrap">
              <span className="neighbor-pill">
                <span className="edge-dot" style={{ backgroundColor: CUBE_COLOR_HEX[activeStep.neighbors.top.color] }} />
                ↑ Sopra: {FACE_SHORT_NAMES[activeStep.neighbors.top.face]} ({CUBE_COLOR_NAMES[activeStep.neighbors.top.color]})
              </span>

              <div className="scanner-neighbor-mid">
                <span
                  className="neighbor-side-bar"
                  title={`Sinistra: ${FACE_SHORT_NAMES[activeStep.neighbors.left.face]}`}
                  style={{ backgroundColor: CUBE_COLOR_HEX[activeStep.neighbors.left.color] }}
                />
                <div className="scanner-mini-grid">
                  {Array.from({ length: 9 }, (_, i) => {
                    const color = currentFaceColors?.[i] ?? null;
                    const isCenter = i === 4;
                    return (
                      <button
                        key={i}
                        type="button"
                        className={`mini-cell ${color ? '' : 'is-empty'} ${isCenter ? 'is-center' : ''}`}
                        style={color ? { backgroundColor: CUBE_COLOR_HEX[color] } : undefined}
                        disabled={!color || isCenter}
                        onClick={() => handleOverrideCell(i)}
                        aria-label={`Faccia ${activeFace} cella ${i + 1}`}
                      >
                        {isCenter && <span>{activeFace}</span>}
                      </button>
                    );
                  })}
                </div>
                <span
                  className="neighbor-side-bar"
                  title={`Destra: ${FACE_SHORT_NAMES[activeStep.neighbors.right.face]}`}
                  style={{ backgroundColor: CUBE_COLOR_HEX[activeStep.neighbors.right.color] }}
                />
              </div>

              <span className="neighbor-pill">
                <span className="edge-dot" style={{ backgroundColor: CUBE_COLOR_HEX[activeStep.neighbors.bottom.color] }} />
                ↓ Sotto: {FACE_SHORT_NAMES[activeStep.neighbors.bottom.face]} ({CUBE_COLOR_NAMES[activeStep.neighbors.bottom.color]})
              </span>
            </div>

            <div className="scanner-rotate-row">
              <button
                type="button"
                className="btn btn-outlined btn-sm"
                style={{ flex: 1 }}
                disabled={!faceLabs[activeFace]}
                onClick={() => handleRotateCapturedFace(-1)}
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Ruota -90°</span>
              </button>
              <button
                type="button"
                className="btn btn-outlined btn-sm"
                style={{ flex: 1 }}
                disabled={!faceLabs[activeFace]}
                onClick={() => handleRotateCapturedFace(1)}
              >
                <RotateCw className="w-4 h-4" aria-hidden="true" />
                <span>Ruota +90°</span>
              </button>
            </div>

            <div className="scanner-brush-row" role="group" aria-label="Colore correzione rapida">
              {PALETTE.map((col) => (
                <button
                  key={col}
                  type="button"
                  className={`brush-dot ${brushColor === col ? 'is-active' : ''}`}
                  style={{ backgroundColor: CUBE_COLOR_HEX[col] }}
                  onClick={() => setBrushColor(col)}
                  aria-label={`Pennello ${CUBE_COLOR_NAMES[col]}`}
                  title={CUBE_COLOR_NAMES[col]}
                />
              ))}
            </div>
          </div>

          {autoFixMessage && (
            <div className="scanner-autofix-note">
              <Wand2 className="w-4 h-4" aria-hidden="true" />
              <span>{autoFixMessage}</span>
            </div>
          )}

          {capturedCount === 6 && scanValidation && !scanValidation.isValid && (
            <div className="scanner-error-note">
              <AlertCircle className="w-4 h-4" aria-hidden="true" />
              <span>{scanValidation.errors[0]}</span>
            </div>
          )}

          <div className="scanner-apply-row">
            <button
              type="button"
              className="btn btn-tonal"
              style={{ flex: 1 }}
              disabled={!assembledState}
              onClick={() => handleApply(false)}
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Applica</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              style={{ flex: 1 }}
              disabled={!scanValidation?.isValid}
              onClick={() => handleApply(true)}
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>Applica e Risolvi</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const CameraScannerModal: React.FC<CameraScannerModalProps> = ({
  isOpen,
  onClose,
  onApplyScannedState,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      className="scanner-dialog"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      aria-labelledby="scanner-dialog-title"
    >
      <div className="scanner-sheet">
        <div className="scanner-head">
          <div>
            <h2 id="scanner-dialog-title">Scanner Fotocamera Guidato</h2>
            <p className="subtle-note">Segui la freccia di rotazione e verifica i colori adiacenti</p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Chiudi scanner"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <CameraScannerView
          isActive={isOpen}
          onApplyScannedState={onApplyScannedState}
          onAfterApply={onClose}
        />
      </div>
    </dialog>
  );
};
