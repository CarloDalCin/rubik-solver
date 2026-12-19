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

interface CameraScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyScannedState: (state: FaceletState, autoSolve?: boolean) => void;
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

export const CameraScannerModal: React.FC<CameraScannerModalProps> = ({
  isOpen,
  onClose,
  onApplyScannedState,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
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
        setCameraError('Fotocamera non disponibile in questo browser. Usa "Foto" per acquisire le 6 facce.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);
      } catch (err: any) {
        const msg =
          err?.name === 'NotAllowedError'
            ? 'Permesso fotocamera negato. Abilita la fotocamera oppure usa "Foto".'
            : 'Impossibile accedere alla fotocamera. Usa "Foto" per acquisire le 6 facce.';
        setCameraError(msg);
      }
    },
    [stopCamera]
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) dialog.showModal();
      startCamera(facingMode);
    } else {
      stopCamera();
      if (dialog.open) dialog.close();
    }
  }, [isOpen, facingMode, startCamera, stopCamera]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      stopCamera();
      onClose();
    };

    dialog.addEventListener('close', handleClose);

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e) && !('closedBy' in HTMLDialogElement.prototype)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);

    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, [onClose, stopCamera]);

  useEffect(
    () => () => {
      stopCamera();
      if (arrowTimerRef.current) clearTimeout(arrowTimerRef.current);
    },
    [stopCamera]
  );

  useEffect(() => {
    if (!isOpen || !cameraActive) return;

    const anchors: Partial<Record<CubeColor, LabColor>> = { ...STANDARD_CUBE_LAB };
    for (const f of SCAN_FACE_ORDER) {
      const labs = faceLabs[f];
      if (labs && labs.length === 9) {
        anchors[SCAN_FACE_EXPECTED_CENTER[f]] = labs[4];
      }
    }

    const timer = setInterval(() => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) return;
      const cells = sampleFaceGridFromImageSource(video, 0.72);
      if (!cells) return;
      setLivePreview(cells.map((c) => classifyCellLive(c.lab, anchors).color));
    }, 180);

    return () => clearInterval(timer);
  }, [isOpen, cameraActive, faceLabs]);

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
    () => SCAN_FACE_ORDER.filter((f) => !!faceLabs[f]).length,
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

  const saveLabsForFace = useCallback(
    (face: Face, labs: LabColor[]) => {
      setFaceLabs((prev) => ({ ...prev, [face]: labs }));
      setManualOverrides((prev) => {
        const next = { ...prev };
        delete next[face];
        return next;
      });
      const nextIdx = SCAN_FACE_ORDER.findIndex((f, i) => i > stepIdx && !faceLabs[f]);
      if (nextIdx !== -1) {
        setStepIdx(nextIdx);
        triggerArrowFlash();
      }
    },
    [faceLabs, stepIdx, triggerArrowFlash]
  );

  const rotateCapturedFace = (quarterTurns: number) => {
    setFaceLabs((prev) => {
      const labs = prev[activeFace];
      if (!labs) return prev;
      return { ...prev, [activeFace]: rotateFaceGridCW(labs, quarterTurns) };
    });
    setManualOverrides((prev) => {
      const next = { ...prev };
      delete next[activeFace];
      return next;
    });
  };

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return;
    const cells = sampleFaceGridFromImageSource(video, 0.72);
    if (!cells) return;
    saveLabsForFace(activeFace, cells.map((c) => c.lab));
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const cells = sampleFaceGridFromImageSource(img, 0.8);
      URL.revokeObjectURL(url);
      if (cells) saveLabsForFace(activeFace, cells.map((c) => c.lab));
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
    e.target.value = '';
  };

  const handleCellOverride = (idx: number) => {
    if (idx === 4) return;
    setManualOverrides((prev) => ({
      ...prev,
      [activeFace]: { ...(prev[activeFace] || {}), [idx]: brushColor },
    }));
  };

  const handleApply = (autoSolve: boolean) => {
    if (!assembledState) return;
    onApplyScannedState(assembledState, autoSolve);
    dialogRef.current?.close();
  };

  const activeColors = getFaceColors(activeFace);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="scanner-dialog-title"
      className="scanner-dialog"
      {...({ closedby: 'any' } as any)}
    >
      <div className="scanner-shell">
        <div className="scanner-header">
          <div>
            <h1 id="scanner-dialog-title" className="scanner-title">
              <Camera className="w-5 h-5 icon-accent" aria-hidden="true" />
              Scansiona Cubo
            </h1>
            <p className="scanner-subtitle">
              Acquisizione guidata ({capturedCount}/6) con frecce di rotazione e calibrazione automatica
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={() => dialogRef.current?.close()}
            aria-label="Chiudi scanner"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="scanner-face-pills" role="group" aria-label="Fasi scansione">
          {SCAN_STEPS.map((s, idx) => {
            const done = !!faceLabs[s.face];
            const isCurrent = idx === stepIdx;
            return (
              <button
                key={s.face}
                type="button"
                className={`face-pill ${isCurrent ? 'is-current' : ''} ${done ? 'is-done' : ''}`}
                onClick={() => {
                  setStepIdx(idx);
                  triggerArrowFlash();
                }}
              >
                <span className="color-dot" style={{ backgroundColor: CUBE_COLOR_HEX[s.centerColor] }} />
                <span>{s.face}</span>
                {done && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        {/* Directional Turn Instruction Banner */}
        <div className="scanner-guide">
          <div className="scanner-arrow-badge">{renderTurnArrow(activeStep.turnFromPrev)}</div>
          <div style={{ flex: 1 }}>
            <p style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{activeStep.arrowLabel}</p>
            <p>{activeStep.instruction}</p>
            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.2rem', fontSize: '0.74rem' }}>
              {activeStep.prevFace && (
                <span>
                  Prec: <strong>{activeStep.prevFace}</strong> ({CUBE_COLOR_NAMES[SCAN_FACE_EXPECTED_CENTER[activeStep.prevFace]]})
                </span>
              )}
              {activeStep.nextFace && (
                <span style={{ color: 'var(--accent)' }}>
                  Pross: <strong>{activeStep.nextFace}</strong> ({CUBE_COLOR_NAMES[SCAN_FACE_EXPECTED_CENTER[activeStep.nextFace]]})
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="scanner-body">
          <div className="scanner-viewport">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={`scanner-video ${cameraActive ? 'is-live' : ''}`}
            />

            {/* 4-edge neighbor reference pills around the viewport */}
            <div className="vp-edge vp-top">
              <span className="color-dot-xs" style={{ backgroundColor: CUBE_COLOR_HEX[activeStep.neighbors.top.color] }} />
              <span>↑ {FACE_SHORT_NAMES[activeStep.neighbors.top.face]}</span>
            </div>
            <div className="vp-edge vp-bottom">
              <span className="color-dot-xs" style={{ backgroundColor: CUBE_COLOR_HEX[activeStep.neighbors.bottom.color] }} />
              <span>↓ {FACE_SHORT_NAMES[activeStep.neighbors.bottom.face]}</span>
            </div>
            <div className="vp-edge vp-left">
              <span className="color-dot-xs" style={{ backgroundColor: CUBE_COLOR_HEX[activeStep.neighbors.left.color] }} />
              <span>{activeStep.prevFace ? `Prec: ${activeStep.neighbors.left.face}` : activeStep.neighbors.left.face}</span>
            </div>
            <div className="vp-edge vp-right">
              <span className="color-dot-xs" style={{ backgroundColor: CUBE_COLOR_HEX[activeStep.neighbors.right.color] }} />
              <span>{activeStep.nextFace ? `${activeStep.neighbors.right.face} (Pross)` : activeStep.neighbors.right.face}</span>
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

            {showArrowOverlay && activeStep.turnFromPrev !== 'start' && (
              <div className="scanner-turn-overlay" aria-hidden="true">
                <div className="scanner-turn-pill">
                  {renderTurnArrow(activeStep.turnFromPrev, 'w-6 h-6')}
                  <span>{activeStep.arrowLabel}</span>
                </div>
              </div>
            )}

            {cameraError && (
              <div className="scanner-error">
                <AlertCircle className="w-6 h-6 icon-warning" aria-hidden="true" />
                <p>{cameraError}</p>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => startCamera(facingMode)}>
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  Riprova fotocamera
                </button>
              </div>
            )}
          </div>

          <div className="scanner-review">
            <div className="scanner-review-head">
              <span>{activeColors ? 'Ruota o tocca per correggere' : 'Non ancora acquisita'}</span>
              {activeColors && (
                <button
                  type="button"
                  className="text-btn"
                  onClick={() =>
                    setFaceLabs((prev) => {
                      const next = { ...prev };
                      delete next[activeFace];
                      return next;
                    })
                  }
                >
                  Riscatta
                </button>
              )}
            </div>

            <div className="scanner-grid-3x3">
              {Array.from({ length: 9 }, (_, idx) => {
                const col = activeColors ? activeColors[idx] : idx === 4 ? activeStep.centerColor : null;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!activeColors || idx === 4}
                    onClick={() => handleCellOverride(idx)}
                    className={`scanner-sticker ${idx === 4 ? 'is-center' : ''}`}
                    style={col ? { backgroundColor: CUBE_COLOR_HEX[col] } : undefined}
                    aria-label={col ? `Faccetta ${idx + 1}: ${CUBE_COLOR_NAMES[col]}` : `Faccetta ${idx + 1} vuota`}
                  >
                    {idx === 4 ? <span className="sticker-tag">{activeFace}</span> : null}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm flex-1"
                disabled={!faceLabs[activeFace]}
                onClick={() => rotateCapturedFace(-1)}
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                -90°
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm flex-1"
                disabled={!faceLabs[activeFace]}
                onClick={() => rotateCapturedFace(1)}
              >
                <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                +90°
              </button>
            </div>

            <div className="scanner-brush-row" role="group" aria-label="Colore per correzione rapida">
              {PALETTE.map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setBrushColor(col)}
                  className={`brush-swatch ${brushColor === col ? 'is-selected' : ''}`}
                  style={{ backgroundColor: CUBE_COLOR_HEX[col] }}
                  aria-label={`Correggi con ${CUBE_COLOR_NAMES[col]}`}
                  title={CUBE_COLOR_NAMES[col]}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="scanner-actions-row">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setStepIdx((i) => Math.max(0, i - 1));
              triggerArrowFlash();
            }}
            disabled={stepIdx === 0}
            aria-label="Faccia precedente"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <button type="button" className="btn btn-primary flex-1" onClick={handleCaptureFrame} disabled={!cameraActive}>
            <Camera className="w-4 h-4" aria-hidden="true" />
            Scatta Faccia {activeFace}
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => fileInputRef.current?.click()}
            title="Carica una foto della faccia"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span className="hide-xs">Foto</span>
          </button>
          <input ref={fileInputRef} type="file" accept="image/*" capture="environment" hidden onChange={handlePhotoUpload} />

          <button
            type="button"
            className="btn btn-secondary"
            onClick={triggerArrowFlash}
            title="Mostra freccia di rotazione"
          >
            {renderTurnArrow(activeStep.turnFromPrev, 'w-4 h-4')}
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
            aria-label="Cambia fotocamera"
            title="Cambia fotocamera"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setStepIdx((i) => Math.min(SCAN_STEPS.length - 1, i + 1));
              triggerArrowFlash();
            }}
            disabled={stepIdx === SCAN_STEPS.length - 1}
            aria-label="Faccia successiva"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {autoFixMessage && (
          <div className="scanner-guide" style={{ borderColor: 'rgba(20,184,166,0.45)', color: 'var(--accent)' }}>
            <Wand2 className="w-4 h-4" aria-hidden="true" />
            <span>{autoFixMessage}</span>
          </div>
        )}

        <div className="scanner-footer">
          {scanValidation ? (
            <div className={`scanner-status ${scanValidation.isValid ? 'is-ok' : 'is-err'}`}>
              {scanValidation.isValid ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Cubo valido e pronto da risolvere!</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4" aria-hidden="true" />
                  <span>{scanValidation.errors[0]}</span>
                </>
              )}
            </div>
          ) : (
            <span className="scanner-hint">Scansiona tutte e 6 le facce per applicare lo stato.</span>
          )}

          <div className="scanner-footer-btns">
            <button type="button" className="btn btn-secondary" disabled={!assembledState} onClick={() => handleApply(false)}>
              Applica al Cubo
            </button>
            <button type="button" className="btn btn-accent" disabled={!scanValidation?.isValid} onClick={() => handleApply(true)}>
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              Applica e Risolvi
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
};
