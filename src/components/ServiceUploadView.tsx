"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { supabase } from "../lib/supabase";

type ExistingPhoto = {
  id: string;
  image_path: string;
};

type SelectedPhoto = {
  id: string;
  file: File;
  previewUrl: string;
};

export default function ServiceUploadView({
  serviceId,
  title,
  date,
}: {
  serviceId: string;
  title: string;
  date: string;
}) {
  const [published, setPublished] = useState(false);
  const [existingPhotos, setExistingPhotos] = useState<ExistingPhoto[]>([]);
  const [selected, setSelected] = useState<SelectedPhoto[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [loaded, setLoaded] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const faceapiRef = useRef<typeof import("@vladmandic/face-api") | null>(null);
  const modelsRef = useRef(false);

  // 1. Load service state + existing photos
  useEffect(() => {
    async function load() {
      const { data: service } = await supabase
        .from("services")
        .select("published")
        .eq("id", serviceId)
        .single();
      if (service) setPublished(service.published);

      const { data: photos } = await supabase
        .from("photos")
        .select("id, image_path")
        .eq("service_id", serviceId)
        .order("created_at", { ascending: true });
      setExistingPhotos(photos || []);
      setLoaded(true);
    }
    load();
  }, [serviceId]);

  // 2. Load face-api models in the background
  useEffect(() => {
    let cancelled = false;
    async function loadModels() {
      if (modelsRef.current) return;
      const faceapi = await import("@vladmandic/face-api");
      await faceapi.nets.tinyFaceDetector.loadFromUri("/models");
      await faceapi.nets.faceLandmark68Net.loadFromUri("/models");
      await faceapi.nets.faceRecognitionNet.loadFromUri("/models");
      if (cancelled) return;
      faceapiRef.current = faceapi;
      modelsRef.current = true;
    }
    loadModels().catch((e) => console.error("Models failed:", e));
    return () => {
      cancelled = true;
    };
  }, []);

  function addFiles(fileList: FileList | null) {
    if (!fileList) return;
    const images = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
    const newPhotos: SelectedPhoto[] = images.map((file) => ({
      id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`,
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setSelected((prev) => [...prev, ...newPhotos]);
  }

  function removeSelected(id: string) {
    setSelected((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  }

  async function togglePublish() {
    const next = !published;
    const { error } = await supabase
      .from("services")
      .update({ published: next })
      .eq("id", serviceId);
    if (error) {
      console.error("Publish toggle failed:", error);
      alert("Could not update publish status.");
      return;
    }
    setPublished(next);
  }

  // 3. Compress, upload, detect faces
  async function processSelected() {
    if (!selected.length || processing) return;
    if (!modelsRef.current || !faceapiRef.current) {
      alert("Face models still loading. Give it a few seconds and try again.");
      return;
    }

    const faceapi = faceapiRef.current;
    setProcessing(true);
    setProgress({ done: 0, total: selected.length });

    const remaining: SelectedPhoto[] = [];

    for (let i = 0; i < selected.length; i++) {
      const item = selected[i];
      try {
        // Compress to max 1600px JPEG
        const bitmap = await createImageBitmap(item.file);
        const maxW = 1600;
        const scale = Math.min(1, maxW / bitmap.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

        const blob: Blob = await new Promise((res) =>
          canvas.toBlob((b) => res(b!), "image/jpeg", 0.75)
        );

        // Detect all faces in the compressed image
        const detections = await faceapi
          .detectAllFaces(
            canvas,
            new faceapi.TinyFaceDetectorOptions({
              inputSize: 416,
              scoreThreshold: 0.45,
            })
          )
          .withFaceLandmarks()
          .withFaceDescriptors();

        // Upload compressed image
        const fileName = `${serviceId}/${crypto.randomUUID()}.jpg`;
        const { error: uploadError } = await supabase.storage
          .from("service-photos")
          .upload(fileName, blob, { contentType: "image/jpeg" });

        if (uploadError) throw uploadError;

        // Public URL for viewing
        const { data: urlData } = supabase.storage
          .from("service-photos")
          .getPublicUrl(fileName);

        // Save photo row
        const { data: photoRow, error: photoError } = await supabase
          .from("photos")
          .insert({
            service_id: serviceId,
            image_path: urlData.publicUrl,
          })
          .select("id, image_path")
          .single();

        if (photoError || !photoRow) throw photoError;

        // Save face rows (if any)
        if (detections.length) {
          const faceRows = detections.map((d) => ({
            photo_id: photoRow.id,
            service_id: serviceId,
            descriptor: Array.from(d.descriptor),
          }));
          const { error: faceError } = await supabase
            .from("faces")
            .insert(faceRows);
          if (faceError) throw faceError;
        }

        setExistingPhotos((prev) => [...prev, photoRow]);
        URL.revokeObjectURL(item.previewUrl);
            } catch (err: any) {
        console.error(
          "Failed on",
          item.file.name,
          err?.message || JSON.stringify(err),
          err?.statusCode || "",
          err?.error || ""
        );
        remaining.push(item);
      }
      setProgress({ done: i + 1, total: selected.length });
    }

    setSelected(remaining);
    setProcessing(false);
  }

  if (!loaded) {
    return <div className="p-10 text-slate-500">Loading service...</div>;
  }

  return (
    <div className="p-10 overflow-y-auto flex-1">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-8">
        <div>
          <h1 className="text-4xl font-serif text-[#0A192F]">
            {title}, {date}
          </h1>
          <p className="text-slate-500 mt-1">
            {published
              ? "Published. Members can see it now."
              : "Draft. Members can't see it yet."}
          </p>
        </div>

        <div className="flex gap-3 shrink-0">
          <Link
            href="/admin/qr"
            className="bg-white text-[#0A192F] font-semibold px-6 py-3 rounded-full border border-slate-200 hover:bg-slate-50 transition"
          >
            Show QR code
          </Link>
          <button
            type="button"
            onClick={togglePublish}
            className="bg-[#0A192F] text-white font-semibold px-6 py-3 rounded-full hover:bg-[#132a4d] transition"
          >
            {published ? "Unpublish" : "Publish photos"}
          </button>
        </div>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          addFiles(e.dataTransfer.files);
        }}
        className={`border-2 border-dashed rounded-2xl bg-white py-14 flex flex-col items-center justify-center mb-8 transition ${
          isDragging ? "border-[#0A192F] bg-[#EAE6DC]" : "border-[#C49A45]"
        }`}
      >
        <p className="text-2xl font-serif text-[#0A192F] mb-5">
          Drop service photos here
        </p>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => addFiles(e.target.files)}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="bg-[#C49A45] text-[#0A192F] font-semibold px-8 py-3 rounded-full hover:brightness-95 transition"
        >
          Choose photos
        </button>
      </div>

      {/* Selected photos waiting to upload */}
      {selected.length > 0 && !processing && (
        <div className="mb-8">
          <div className="flex justify-between items-center mb-2">
            <p className="font-semibold text-[#0A192F]">
              Ready to upload & find faces
            </p>
            <p className="text-sm text-slate-500">{selected.length} photos</p>
          </div>
          <div className="h-3 bg-[#EAE6DC] rounded-full overflow-hidden mb-4">
            <div className="h-full bg-[#C49A45]" style={{ width: "100%" }} />
          </div>
          <button
            type="button"
            onClick={processSelected}
            className="bg-[#0A192F] text-white font-semibold px-6 py-3 rounded-full hover:bg-[#132a4d] transition"
          >
            Upload & Find Faces
          </button>
        </div>
      )}

      {/* Progress */}
      {processing && (
        <div className="mb-8">
          <div className="flex justify-between items-center mb-2">
            <p className="font-semibold text-[#0A192F]">
              Uploading and finding faces
            </p>
            <p className="text-sm text-slate-500">
              {progress.done} of {progress.total}
            </p>
          </div>
          <div className="h-3 bg-[#EAE6DC] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#C49A45] rounded-full transition-all"
              style={{
                width: `${(progress.done / Math.max(1, progress.total)) * 100}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Existing uploaded photos */}
      {existingPhotos.length > 0 && (
        <div className="mb-8">
          <p className="font-semibold text-[#0A192F] mb-3">
            Uploaded photos ({existingPhotos.length})
          </p>
          <div className="grid grid-cols-5 gap-4">
            {existingPhotos.map((photo) => (
              <div
                key={photo.id}
                className="aspect-square rounded-2xl overflow-hidden relative group bg-[#EAE6DC]"
              >
                <img
                  src={photo.image_path}
                  alt=""
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!confirm("Delete this photo and its faces?")) return;
                    const { error } = await supabase
                      .from("photos")
                      .delete()
                      .eq("id", photo.id);
                    if (error) {
                      console.error(error);
                      alert("Delete failed");
                      return;
                    }
                    setExistingPhotos((prev) =>
                      prev.filter((p) => p.id !== photo.id)
                    );
                  }}
                  className="absolute top-2 right-2 w-6 h-6 rounded-full bg-white/90 text-[#0A192F] text-xs font-bold shadow flex items-center justify-center hover:bg-white transition"
                  aria-label="Remove photo"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Selected photo previews */}
      {selected.length > 0 && (
        <div>
          <p className="font-semibold text-[#0A192F] mb-3">
            Selected (not uploaded yet)
          </p>
          <div className="grid grid-cols-5 gap-4">
            {selected.map((photo) => (
              <div
                key={photo.id}
                className="aspect-square rounded-2xl overflow-hidden relative group bg-[#EAE6DC]"
              >
                <img
                  src={photo.previewUrl}
                  alt={photo.file.name}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => removeSelected(photo.id)}
                  className="absolute top-2 right-2 w-6 h-6 rounded-full bg-white/90 text-[#0A192F] text-xs font-bold shadow flex items-center justify-center hover:bg-white transition"
                  aria-label="Remove photo"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}