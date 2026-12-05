import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';
import { Camera, ImageUp, Keyboard, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDetected: (barcode: string) => void;
}

export function BarcodeScannerModal({
  isOpen,
  onClose,
  onDetected,
}: BarcodeScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const detectedRef = useRef(false);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualBarcode, setManualBarcode] = useState('');
  const [isScanningPhoto, setIsScanningPhoto] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    detectedRef.current = false;
    let cancelled = false;
    const videoEl = videoRef.current;

    const hints = new Map();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8,
      BarcodeFormat.UPC_A,
      BarcodeFormat.UPC_E,
      BarcodeFormat.CODE_128,
    ]);

    const reader = new BrowserMultiFormatReader(hints);

    async function startCamera() {
      if (!videoEl) return;
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Камера недоступна в этом браузере — можно выбрать фото или ввести код вручную.');
        return;
      }

      try {
        setCameraError(null);
        const controls = await reader.decodeFromConstraints(
          {
            video: {
              facingMode: { ideal: 'environment' },
            },
          },
          videoEl,
          (result) => {
            if (cancelled || detectedRef.current) return;
            if (result) {
              const code = result.getText().trim();
              if (code) {
                detectedRef.current = true;
                controlsRef.current?.stop();
                onDetected(code);
              }
            }
          },
        );
        if (cancelled) {
          controls.stop();
        } else {
          controlsRef.current = controls;
        }
      } catch {
        if (!cancelled) {
          setCameraError(
            'Не получилось открыть камеру (проверь доступ к камере для Safari) — можно выбрать фото этикетки или ввести цифры вручную.',
          );
        }
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      controlsRef.current?.stop();
      controlsRef.current = null;
      const stream = videoEl?.srcObject as MediaStream | null | undefined;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [isOpen, onDetected]);

  if (!isOpen) return null;

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsScanningPhoto(true);
    setCameraError(null);
    const objectUrl = URL.createObjectURL(file);
    try {
      const reader = new BrowserMultiFormatReader();
      const result = await reader.decodeFromImageUrl(objectUrl);
      const code = result.getText().trim();
      if (code) {
        onDetected(code);
      } else {
        setCameraError('Штрихкод на фото не распознался — попробуй ближе или введи цифры.');
      }
    } catch {
      setCameraError('Не удалось распознать штрихкод на фото — попробуй ещё раз или введи цифры.');
    } finally {
      URL.revokeObjectURL(objectUrl);
      setIsScanningPhoto(false);
      e.target.value = '';
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = manualBarcode.replace(/\D/g, '');
    if (clean.length >= 6) {
      onDetected(clean);
    }
  };

  return (
    <div
      className="animate-backdrop fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        className="animate-modal-pop app-card relative w-full max-w-md rounded-3xl p-4 space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4" style={{ color: 'var(--accent-mint)' }} />
            <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              Сканер штрихкода
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть сканер"
            className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/10"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Camera preview (playsInline + muted required for iOS Safari) */}
        <div className="relative overflow-hidden rounded-2xl bg-black aspect-[4/3]">
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className="h-full w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div
              className="h-28 w-56 rounded-2xl border-2"
              style={{
                borderColor: 'var(--accent-mint)',
                boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.35)',
              }}
            />
          </div>
        </div>

        {cameraError ? (
          <div
            className="rounded-2xl p-3 text-xs leading-relaxed"
            style={{
              backgroundColor: 'var(--accent-peach-soft)',
              color: 'var(--accent-peach)',
            }}
          >
            {cameraError}
          </div>
        ) : (
          <p className="text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
            Наведи камеру на штрихкод на упаковке
          </p>
        )}

        {/* Photo fallback + manual barcode */}
        <div className="flex gap-2">
          <button
            type="button"
            disabled={isScanningPhoto}
            onClick={() => fileInputRef.current?.click()}
            className="app-elevated flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-medium transition active:scale-95"
            style={{ color: 'var(--text-primary)' }}
          >
            <ImageUp className="h-4 w-4" style={{ color: 'var(--accent-lavender)' }} />
            {isScanningPhoto ? 'Читаю фото...' : 'Загрузить фото'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handlePhotoUpload}
            className="hidden"
          />
        </div>

        <form onSubmit={handleManualSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Keyboard
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              inputMode="numeric"
              placeholder="Или введи цифры штрихкода"
              value={manualBarcode}
              onChange={(e) => setManualBarcode(e.target.value.replace(/\D/g, ''))}
              className="app-input w-full rounded-xl py-2 pl-9 pr-3"
            />
          </div>
          <button
            type="submit"
            disabled={manualBarcode.length < 6}
            className="rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-40"
            style={{
              backgroundColor: 'var(--accent-mint)',
              color: '#15131b',
            }}
          >
            Найти
          </button>
        </form>
      </div>
    </div>
  );
}
