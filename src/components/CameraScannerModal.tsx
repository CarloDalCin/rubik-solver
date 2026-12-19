import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Upload,
  X,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { CubeColor, Face, FaceletState } from '../types/cube';
import { CUBE_COLOR_HEX, CUBE_COLOR_NAMES, FACE_OFFSETS, FACE_SHORT_NAMES } from '../utils/cubeConstants';
import {
  classifyCapturedFaces,
  classifyCellLive,
  LabColor,
  sampleFaceGridFromImageSource,
  SCAN_FACE_EXPECTED_CENTER,
  SCAN_FACE_ORDER,
  STANDARD_CUBE_LAB,
} from '../utils/colorClassifier';
import { validateCubeState } from '../utils/cubeValidator';

interface CameraScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyScannedState: (state: FaceletState, autoSolve?: boolean) => void;
}

const GUIDE_HINTS: Record<Face, string> = {
  F: 'Tieni il cubo con il centro VERDE davanti e il BIANCO in alto.',
  R: 'Ruota il cubo verso sinistra per mostrare la faccia ROSSA (BIANCO sempre in alto).',
  B: 'Ruota ancora verso sinistra per mostrare la faccia BLU (BIANCO sempre in alto).',
  L: 'Ruota ancora verso sinistra per mostrare la faccia ARANCIONE (BIANCO sempre in alto).',
  U: 'Torna al VERDE davanti, poi inclina verso il basso per mostrare la faccia BIANCA.',
  D: 'Dal VERDE davanti, inclina verso l’alto per mostrare la faccia GIALLA.',
};

const PALETTE: CubeColor[] = ['W', 'Y', 'G', 'B', 'O', 'R'];

export const CameraScannerModal: React.FC<CameraScannerModalProps> = ({
  isOpen,
  onClose,
  onApplyScannedState,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [stepIdx, setStepIdx] = useState(0);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);

  const [faceLabs, setFaceLabs] = useState<Partial<Record<Face, LabColor[]>>>({});
  const [manualOverrides, setManualOverrides] = useState<Partial<Record<Face, Record<number, CubeColor>>>>({});
  const [livePreview, setLivePreview] = useState<CubeColor[]>(Array(9).fill('G'));
  const [brushColor, setBrushColor] = useState<CubeColor>('W');

  const activeFace = SCAN_FACE_ORDER[stepIdx];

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
        setCameraError('Fotocamera non disponibile in questo browser. Usa "Carica Foto" in alternativa.');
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
            ? 'Permesso fotocamera negato. Abilita la fotocamera oppure usa "Carica Foto".'
            : 'Impossibile accedere alla fotocamera. Usa "Carica Foto" per acquisire le 6 facce.';
        setCameraError(msg);
      }
    },
    [stopCamera]
  );

  // Sync native <dialog> open/close state with React prop
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
      startCamera(facingMode);
    } else {
      stopCamera();
      if (dialog.open) {
        dialog.close();
      }
    }
  }, [isOpen, facingMode, startCamera, stopCamera]);

  // Pointer-outside light-dismiss fallback for browsers without closedby="any"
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

  // Cleanup camera on unmount
  useEffect(() => () => stopCamera(), [stopCamera]);

  // Live viewfinder sampling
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

  const assembledState = useMemo<FaceletState | null>(() => {
    if (capturedCount < 6) return null;
    const state: CubeColor[] = Array(54).fill('W');
    for (const face of SCAN_FACE_ORDER) {
      const cols = getFaceColors(face);
      if (!cols) return null;
      const offset = FACE_OFFSETS[face];
      for (let i = 0; i < 9; i++) {
        state[offset + i] = cols[i];
      }
    }
    return state;
  }, [capturedCount, getFaceColors]);

  const scanValidation = useMemo(
    () => (assembledState ? validateCubeState(assembledState) : null),
    [assembledState]
  );

  const saveLabsForFace = useCallback(
    (face: Face, labs: LabColor[]) => {
      setFaceLabs((prev) => ({ ...prev, [face]: labs }));
      setManualOverrides((prev) => {
        const next = { ...prev };
        delete next[face];
        return next;
      });
      // Advance to the next uncaptured face if available
      const nextIdx = SCAN_FACE_ORDER.findIndex((f, i) => i > stepIdx && !faceLabs[f]);
      if (nextIdx !== -1) {
        setStepIdx(nextIdx);
      }
    },
    [faceLabs, stepIdx]
  );

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return;
    const cells = sampleFaceGridFromImageSource(video, 0.72);
    if (!cells) return;
    saveLabsForFace(
      activeFace,
      cells.map((c) => c.lab)
    );
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const cells = sampleFaceGridFromImageSource(img, 0.8);
      URL.revokeObjectURL(url);
      if (cells) {
        saveLabsForFace(
          activeFace,
          cells.map((c) => c.lab)
        );
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
    };
    img.src = url;
    e.target.value = '';
  };

  const handleCellOverride = (idx: number) => {
    if (idx === 4) return; // keep center calibrated anchor intact
    setManualOverrides((prev) => ({
      ...prev,
      [activeFace]: {
        ...(prev[activeFace] || {}),
        [idx]: brushColor,
      },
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
        {/* Header */}
        <div className="scanner-header">
          <div>
            <h1 id="scanner-dialog-title" className="scanner-title">
              <Camera className="w-5 h-5 icon-accent" aria-hidden="true" />
              Scansiona Cubo
            </h1>
            <p className="scanner-subtitle">
              Acquisisci le 6 facce ({capturedCount}/6) con calibrazione cromatica CIE L*a*b*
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

        {/* 6-face progress pills */}
        <div className="scanner-face-pills" role="group" aria-label="Fasi scansione">
          {SCAN_FACE_ORDER.map((face, idx) => {
            const done = !!faceLabs[face];
            const isCurrent = idx === stepIdx;
            const centerCol = SCAN_FACE_EXPECTED_CENTER[face];
            return (
              <button
                key={face}
                type="button"
                className={`face-pill ${isCurrent ? 'is-current' : ''} ${done ? 'is-done' : ''}`}
                onClick={() => setStepIdx(idx)}
              >
                <span
                  className="color-dot"
                  style={{ backgroundColor: CUBE_COLOR_HEX[centerCol] }}
                />
                <span>{face}</span>
                {done && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        {/* Instruction */}
        <div className="scanner-guide">
          <span
            className="guide-swatch"
            style={{ backgroundColor: CUBE_COLOR_HEX[SCAN_FACE_EXPECTED_CENTER[activeFace]] }}
          />
          <p>
            <strong>
              Faccia {activeFace} ({FACE_SHORT_NAMES[activeFace]} — centro{' '}
              {CUBE_COLOR_NAMES[SCAN_FACE_EXPECTED_CENTER[activeFace]]}):
            </strong>{' '}
            {GUIDE_HINTS[activeFace]}
          </p>
        </div>

        {/* Main camera + preview grid */}
        <div className="scanner-body">
          <div className="scanner-viewport">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={`scanner-video ${cameraActive ? 'is-live' : ''}`}
            />

            {cameraActive && (
              <div className="scanner-reticle" aria-hidden="true">
                {livePreview.map((col, idx) => (
                  <div key={idx} className="reticle-cell">
                    <span
                      className="reticle-badge"
                      style={{ backgroundColor: CUBE_COLOR_HEX[col] }}
                    />
                  </div>
                ))}
              </div>
            )}

            {cameraError && (
              <div className="scanner-error">
                <AlertCircle className="w-6 h-6 icon-warning" aria-hidden="true" />
                <p>{cameraError}</p>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => startCamera(facingMode)}
                >
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  Riprova fotocamera
                </button>
              </div>
            )}
          </div>

          {/* Captured face review & quick correction */}
          <div className="scanner-review">
            <div className="scanner-review-head">
              <span>{activeColors ? 'Faccia acquisita (tocca per correggere)' : 'Non ancora acquisita'}</span>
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
                const col = activeColors ? activeColors[idx] : idx === 4 ? SCAN_FACE_EXPECTED_CENTER[activeFace] : null;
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

            {/* Brush colors for rapid 1-tap fix */}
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

        {/* Camera controls */}
        <div className="scanner-actions-row">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            disabled={stepIdx === 0}
            aria-label="Faccia precedente"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            className="btn btn-primary flex-1"
            onClick={handleCaptureFrame}
            disabled={!cameraActive}
          >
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
            <span className="hide-xs">Carica Foto</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={handlePhotoUpload}
          />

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
            onClick={() => setStepIdx((i) => Math.min(SCAN_FACE_ORDER.length - 1, i + 1))}
            disabled={stepIdx === SCAN_FACE_ORDER.length - 1}
            aria-label="Faccia successiva"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Footer apply */}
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
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!assembledState}
              onClick={() => handleApply(false)}
            >
              Applica al Cubo
            </button>
            <button
              type="button"
              className="btn btn-accent"
              disabled={!scanValidation?.isValid}
              onClick={() => handleApply(true)}
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              Applica e Risolvi
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
};
