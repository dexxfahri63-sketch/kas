import * as faceapi from '@vladmandic/face-api';
import { analyzeFrameLumaAndVariance } from './securityLogLogic';

const MODELS_URI = '/models';

export interface FaceDetectionResult {
  detected: boolean;
  confidence: number; // 0 to 100
  reason?: string;
}

let modelLoadPromise: Promise<void> | null = null;

export async function ensureFaceModelsLoaded(): Promise<void> {
  if (!modelLoadPromise) {
    modelLoadPromise = (async () => {
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODELS_URI),
        faceapi.nets.faceLandmark68TinyNet.loadFromUri(MODELS_URI),
      ]);
    })().catch((err) => {
      modelLoadPromise = null;
      throw err;
    });
  }
  return modelLoadPromise;
}

export async function verifyHumanFaceInCanvas(
  canvas: HTMLCanvasElement
): Promise<FaceDetectionResult> {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      detected: false,
      confidence: 0,
      reason: 'Tidak dapat membaca gambar kamera.',
    };
  }

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { meanLuminance, stdDev } = analyzeFrameLumaAndVariance(imageData.data);

  if (meanLuminance < 14) {
    return {
      detected: false,
      confidence: 0,
      reason: 'Kamera terlalu gelap atau tertutup. Pastikan wajah terlihat terang di depan kamera.',
    };
  }

  if (stdDev < 7) {
    return {
      detected: false,
      confidence: 0,
      reason: 'Tidak ada wajah di depan kamera (hanya latar polos). Posisikan wajah Anda ke bingkai.',
    };
  }

  await ensureFaceModelsLoaded();

  const detection = await faceapi
    .detectSingleFace(
      canvas,
      new faceapi.TinyFaceDetectorOptions({
        inputSize: 320,
        scoreThreshold: 0.48,
      })
    )
    .withFaceLandmarks(true);

  if (!detection) {
    return {
      detected: false,
      confidence: 0,
      reason:
        'Wajah manusia tidak terdeteksi! Jangan arahkan kamera ke tembok/benda lain. Hadapkan wajah Anda dengan jelas.',
    };
  }

  const box = detection.detection.box;
  const minDimension = Math.min(canvas.width, canvas.height);
  if (box.width < minDimension * 0.14 || box.height < minDimension * 0.14) {
    return {
      detected: false,
      confidence: Math.round(detection.detection.score * 100),
      reason: 'Wajah terlalu jauh dari kamera. Dekatkan wajah Anda ke dalam bingkai Face ID.',
    };
  }

  const confidence = Math.min(99, Math.max(50, Math.round(detection.detection.score * 100)));
  return {
    detected: true,
    confidence,
  };
}

export async function detectHumanFaceInVideo(
  video: HTMLVideoElement
): Promise<FaceDetectionResult> {
  if (!video.videoWidth || !video.videoHeight || video.readyState < 2) {
    return { detected: false, confidence: 0 };
  }

  const tempCanvas = document.createElement('canvas');
  const scale = video.videoWidth > 320 ? 320 / video.videoWidth : 1;
  tempCanvas.width = Math.max(160, Math.round(video.videoWidth * scale));
  tempCanvas.height = Math.max(120, Math.round(video.videoHeight * scale));

  const ctx = tempCanvas.getContext('2d');
  if (!ctx) return { detected: false, confidence: 0 };

  ctx.drawImage(video, 0, 0, tempCanvas.width, tempCanvas.height);
  return verifyHumanFaceInCanvas(tempCanvas);
}

export function renderVideoToVerificationCanvas(
  video: HTMLVideoElement,
  maxWidth = 360
): HTMLCanvasElement {
  const sourceWidth = video.videoWidth || 640;
  const sourceHeight = video.videoHeight || 480;
  const scale = sourceWidth > maxWidth ? maxWidth / sourceWidth : 1;

  const targetWidth = Math.max(160, Math.round(sourceWidth * scale));
  const targetHeight = Math.max(120, Math.round(sourceHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Gagal menyiapkan kanvas verifikasi kamera.');
  }

  ctx.translate(targetWidth, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
  return canvas;
}
