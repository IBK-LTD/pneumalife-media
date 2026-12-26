"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  onDone: (descriptor: number[]) => void;
  onCancel: () => void;
};

export default function FaceScanner({ onDone, onCancel }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const faceapiRef = useRef<typeof import("@vladmandic/face-api") | null>(null);
  const [status, setStatus] = useState("Loading face models...");
  const [modelsReady, setModelsReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function setup() {
      try {
        const faceapi = await import("@vladmandic/face-api");
        faceapiRef.current = faceapi;

        await faceapi.nets.tinyFaceDetector.loadFromUri("/models");
        await faceapi.nets.faceLandmark68Net.loadFromUri("/models");
        await faceapi.nets.faceRecognitionNet.loadFromUri("/models");
        if (cancelled) return;
        setModelsReady(true);
        setStatus("Starting camera...");

        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user" },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          try {
            await videoRef.current.play();
          } catch (playErr) {
            console.warn("Autoplay blocked:", playErr);
          }
        }
        setStatus("Position your face and tap Scan face");
      } catch (err) {
        console.error(err);
        setStatus("Could not load camera or models.");
      }
    }

    setup();

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

      async function handleScan() {
    const faceapi = faceapiRef.current;
    if (!videoRef.current || !modelsReady || !faceapi) return;

    if (videoRef.current.paused) {
      try {
        await videoRef.current.play();
      } catch (e) {
        console.warn("Could not start video:", e);
        setStatus("Tap the camera preview, then tap Scan face.");
        return;
      }
    }

    setStatus("Scanning...");

    try {
      const detectionPromise = faceapi
        .detectAllFaces(
          videoRef.current,
          new faceapi.TinyFaceDetectorOptions({
            inputSize: 224,
            scoreThreshold: 0.45,
          })
        )
        .withFaceLandmarks()
        .withFaceDescriptors() as unknown as Promise<any[]>;

      let timeoutId: ReturnType<typeof setTimeout> | undefined;
      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error("timeout")), 10000);
      });

      const detections = await Promise.race([
        detectionPromise,
        timeoutPromise,
      ]).finally(() => {
        if (timeoutId) clearTimeout(timeoutId);
      });

      if (!detections.length) {
        setStatus("No face found. Try better lighting.");
        return;
      }

      const descriptor = Array.from(detections[0].descriptor);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      onDone(descriptor);
    } catch (err) {
      console.error("Scan error:", err);
      setStatus("Scan took too long. Try again.");
    }
  }

  return (
    <div className="bg-white rounded-2xl p-5 border border-[#9BA4B5]/40">
      <p className="font-semibold text-lg text-[#212A3E] mb-3">
        Find your photos
      </p>
      <p className="text-xs text-slate-500 mb-4">
        We only scan your face on your phone. Your selfie is never uploaded or saved.
      </p>

      <div className="relative rounded-xl overflow-hidden bg-black aspect-square mb-4 max-w-sm mx-auto">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          onClick={() => videoRef.current?.play()}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 border-2 border-[#C49A45]/60 rounded-xl m-6 pointer-events-none" />
      </div>

      <p className="text-sm text-slate-600 mb-4 text-center">{status}</p>

      <div className="flex gap-3 max-w-sm mx-auto">
        <button
          type="button"
          onClick={handleScan}
          disabled={!modelsReady}
          className="flex-1 bg-[#394867] text-white font-semibold py-3 rounded-full disabled:opacity-50"
        >
          Scan face
        </button>
        <button
          type="button"
          onClick={() => {
            streamRef.current?.getTracks().forEach((t) => t.stop());
            onCancel();
          }}
          className="flex-1 bg-[#E2E9EF] text-[#212A3E] font-semibold py-3 rounded-full"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}