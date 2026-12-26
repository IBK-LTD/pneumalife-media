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
  const folderInputRef = useRef<HTMLInputElement>(null);
  const faceapiRef = useRef<typeof import("@vladmandic/face-api") | null>(null);
  const modelsRef = useRef(false);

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

  async function collectFilesFromDataTransfer(dt: DataTransfer): Promise<File[]> {
    const files: File[] = [];
    const items = Array.from(dt.items || []);
    const entries = items
      .map((item) => (item.webkitGetAsEntry ? item.webkitGetAsEntry() : null))
      .filter((e): e is FileSystemEntry => !!e);

    async function readEntry(entry: FileSystemEntry) {
      if (entry.isFile) {
        const file = await new Promise<File>((resolve, reject) =>
          (entry as FileSystemFileEntry).file(resolve, reject)
        );
        if (file.type.startsWith("image/")) files.push(file);
      } else if (entry.isDirectory) {
        const reader = (entry as FileSystemDirectoryEntry).createReader();
        const readAll = (): Promise<FileSystemEntry[]> =>
          new Promise((resolve, reject) => reader.readEntries(resolve, reject));

        let batch: FileSystemEntry[] = [];
        do {
          batch = await readAll();
          for (const child of batch) await readEntry(child);
        } while (batch.length > 0);
      }
    }

    if (entries.length) {
      for (const entry of entries) await readEntry(entry);
    } else {
      for (const f of Array.from(dt.files)) {
        if (f.type.startsWith("image/")) files.push(f);
      }
    }
    return files;
  }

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

        const fileName = `${serviceId}/${crypto.randomUUID()}.jpg`;
        const { error: uploadError } = await supabase.storage
          .from("service-photos")
          .upload(fileName, blob, { contentType: "image/jpeg" });

        if (uploadError) throw uploadError;

        const { data: urlData } = supabase.storage
          .from("service-photos")
          .getPublicUrl(fileName);

        const { data: photoRow, error: photoError } = await supabase
          .from("photos")
          .insert({
            service_id: serviceId,
            image_path: urlData.publicUrl,
          })
          .select("id, image_path")
          .single();

        if (photoError || !photoRow) throw photoError;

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
      } catch (err) {
        console.error("Failed on", item.file.name, err);
        remaining.push(item);
      }
      setProgress({ done: i + 1, total: selected.length });
    }

    setSelected(remaining);
    setProcessing(false);
  }

  async function deleteExistingPhoto(photo: ExistingPhoto) {
    if (!confirm("Delete this photo and its faces?")) return;

    const marker = "/service-photos/";
    const idx = photo.image_path.indexOf(marker);
    const filePath =
      idx >= 0 ? photo.image_path.slice(idx + marker.length) : null;

    if (filePath) {
      const { error: storageError } = await supabase.storage
        .from("service-photos")
        .remove([filePath]);
      if (storageError) {
        console.error("Storage delete failed:", storageError);
      }
    }

    const { error } = await supabase
      .from("photos")
      .delete()
      .eq("id", photo.id);
    if (error) {
      console.error(error);
      alert("Delete failed");
      return;
    }
    setExistingPhotos((prev) => prev.filter((p) => p.id !== photo.id));
  }

  if (!loaded) {
    return <div className="p-4 sm:p-10 text-slate-500">Loading service...</div>;
  }

  return (
    <div className="p-4 sm:p-6 md:p-10 overflow-y-auto flex-1">
      <div className="mb-6">
        <Link
          href="/admin"
          className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-white border border-[#9BA4B5]/40 text-[#212A3E] hover:bg-[#E2E9EF] transition"
          aria-label="Back to services"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M19 12H5" />
            <path d="m12 19-7-7 7-7" />
          </svg>
        </Link>
      </div>

      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-4xl font-bold text-[#212A3E]">
            {title}, {date}
          </h1>
          <p className="text-slate-500 mt-1">
            {published
              ? "Published. Members can see it now."
              : "Draft. Members can't see it yet."}
          </p>
        </div>

        <div className="flex flex-wrap gap-3 shrink-0">
          <Link
            href="/admin/qr"
            className="bg-white text-[#212A3E] font-semibold px-5 sm:px-6 py-2.5 sm:py-3 rounded-full border border-[#9BA4B5]/40 hover:bg-slate-50 transition text-sm sm:text-base"
          >
            Show QR code
          </Link>
          <button
            type="button"
            onClick={togglePublish}
            className="bg-[#212A3E] text-white font-semibold px-5 sm:px-6 py-2.5 sm:py-3 rounded-full hover:bg-[#2d364a] transition text-sm sm:text-base"
          >
            {published ? "Unpublish" : "Publish photos"}
          </button>
        </div>
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={async (e) => {
          e.preventDefault();
          setIsDragging(false);
          const files = await collectFilesFromDataTransfer(e.dataTransfer);
          const newPhotos: SelectedPhoto[] = files.map((file) => ({
            id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`,
            file,
            previewUrl: URL.createObjectURL(file),
          }));
          setSelected((prev) => [...prev, ...newPhotos]);
        }}
        className={`border-2 border-dashed rounded-2xl bg-white py-8 sm:py-14 px-4 flex flex-col items-center justify-center mb-8 transition ${
          isDragging ? "border-[#212A3E] bg-[#E2E9EF]" : "border-[#394867]"
        }`}
      >
        <p className="text-xl sm:text-2xl font-bold text-[#212A3E] mb-5 text-center">
          Drop service photos or a folder here
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => addFiles(e.target.files)}
        />

        <input
          ref={folderInputRef}
          type="file"
          
          webkitdirectory=""
          multiple
          className="hidden"
          onChange={(e) => addFiles(e.target.files)}
        />

        <div className="flex flex-wrap gap-3 justify-center">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="bg-[#394867] text-white font-semibold px-6 sm:px-8 py-3 rounded-full hover:brightness-95 transition"
          >
            Choose photos
          </button>
          <button
            type="button"
            onClick={() => folderInputRef.current?.click()}
            className="bg-white text-[#212A3E] border border-[#9BA4B5]/40 font-semibold px-6 sm:px-8 py-3 rounded-full hover:bg-slate-50 transition"
          >
            Choose folder
          </button>
        </div>
      </div>

      {selected.length > 0 && !processing && (
        <div className="mb-8">
          <div className="flex justify-between items-center mb-2">
            <p className="font-semibold text-[#212A3E]">
              Ready to upload & find faces
            </p>
            <p className="text-sm text-slate-500">{selected.length} photos</p>
          </div>
          <div className="h-3 bg-[#E2E9EF] rounded-full overflow-hidden mb-4">
            <div className="h-full bg-[#394867]" style={{ width: "100%" }} />
          </div>
          <button
            type="button"
            onClick={processSelected}
            className="bg-[#212A3E] text-white font-semibold px-6 py-3 rounded-full hover:bg-[#2d364a] transition"
          >
            Upload & Find Faces
          </button>
        </div>
      )}

      {processing && (
        <div className="mb-8">
          <div className="flex justify-between items-center mb-2">
            <p className="font-semibold text-[#212A3E]">
              Uploading and finding faces
            </p>
            <p className="text-sm text-slate-500">
              {progress.done} of {progress.total}
            </p>
          </div>
          <div className="h-3 bg-[#E2E9EF] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#394867] rounded-full transition-all"
              style={{
                width: `${(progress.done / Math.max(1, progress.total)) * 100}%`,
              }}
            />
          </div>
        </div>
      )}

      {existingPhotos.length > 0 && (
        <div className="mb-8">
          <p className="font-semibold text-[#212A3E] mb-3">
            Uploaded photos ({existingPhotos.length})
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-4">
            {existingPhotos.map((photo) => (
              <div
                key={photo.id}
                className="aspect-square rounded-2xl overflow-hidden relative group bg-[#E2E9EF]"
              >
                <img
                  src={photo.image_path}
                  alt=""
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => deleteExistingPhoto(photo)}
                  className="absolute top-2 right-2 w-6 h-6 rounded-full bg-white/90 text-[#212A3E] text-xs font-bold shadow flex items-center justify-center hover:bg-white transition"
                  aria-label="Remove photo"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {selected.length > 0 && (
        <div>
          <p className="font-semibold text-[#212A3E] mb-3">
            Selected (not uploaded yet)
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-4">
            {selected.map((photo) => (
              <div
                key={photo.id}
                className="aspect-square rounded-2xl overflow-hidden relative group bg-[#E2E9EF]"
              >
                <img
                  src={photo.previewUrl}
                  alt={photo.file.name}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => removeSelected(photo.id)}
                  className="absolute top-2 right-2 w-6 h-6 rounded-full bg-white/90 text-[#212A3E] text-xs font-bold shadow flex items-center justify-center hover:bg-white transition"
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