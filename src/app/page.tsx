"use client";

import { useEffect, useState } from "react";
import MemberHeader from "../components/MemberHeader";
import PhotoGrid from "../components/PhotoGrid";
import FaceScanner from "../components/FaceScanner";
import PhotoModal from "../components/PhotoModal";
import { supabase } from "../lib/supabase";

type Service = {
  id: string;
  title: string;
  service_date: string;
};

type PhotoRow = {
  id: string;
  image_path: string;
};

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function MemberPage() {
  const [service, setService] = useState<Service | null>(null);
  const [photos, setPhotos] = useState<PhotoRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"all" | "mine">("all");
  const [matches, setMatches] = useState<PhotoRow[] | null>(null);
  const [scanning, setScanning] = useState(false);
  const [activePhotoUrl, setActivePhotoUrl] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const { data: svc } = await supabase
        .from("services")
        .select("id, title, service_date")
        .eq("published", true)
        .order("service_date", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (svc) {
        setService(svc);
        const { data: ph } = await supabase
          .from("photos")
          .select("id, image_path")
          .eq("service_id", svc.id)
          .order("created_at", { ascending: true });
        setPhotos(ph || []);
      }
      setLoading(false);
    }
    load();
  }, []);

  function openMine() {
    setTab("mine");
    if (matches === null) setScanning(true);
  }

  async function downloadAll(list: PhotoRow[]) {
    for (const p of list) {
      try {
        const res = await fetch(p.image_path);
        const blob = await res.blob();
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `pneumalife-${p.id}.jpg`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(a.href);
      } catch {
        window.open(p.image_path, "_blank");
      }
    }
  }

  return (
    <main className="min-h-screen bg-[#F1F6F9] pb-16 w-full">
      <div className="max-w-6xl mx-auto">
        <MemberHeader
          title={service?.title || "No service yet"}
          date={service ? formatDate(service.service_date) : "Check back soon"}
        />

        <div className="flex gap-3 px-4 sm:px-8 mt-6 max-w-md">
          <button
            type="button"
            onClick={() => setTab("all")}
            className={`flex-1 py-3 rounded-full font-semibold text-sm transition whitespace-nowrap ${
              tab === "all"
                ? "bg-[#212A3E] text-white"
                : "bg-white text-[#212A3E]"
            }`}
          >
            All photos
          </button>
          <button
            type="button"
            onClick={openMine}
            className={`flex-1 py-3 rounded-full font-semibold text-sm transition whitespace-nowrap ${
              tab === "mine"
                ? "bg-[#212A3E] text-white"
                : "bg-white text-[#212A3E]"
            }`}
          >
            Find my photos
          </button>
        </div>

        {loading && (
          <p className="px-4 sm:px-8 mt-6 text-slate-500">Loading photos...</p>
        )}

        {!loading && !service && (
          <p className="px-4 sm:px-8 mt-6 text-slate-500">
            No published service yet. Check back after the media team uploads
            photos.
          </p>
        )}

        {!loading && service && tab === "all" && (
          <div className="mt-6">
            <PhotoGrid
              photos={photos.map((p) => ({ id: p.id, url: p.image_path }))}
              label="Photo"
              onTap={(photo) => photo.url && setActivePhotoUrl(photo.url)}
            />
          </div>
        )}

        {tab === "mine" && scanning && (
          <div className="px-4 sm:px-8 max-w-md mt-6">
            <FaceScanner
              onDone={async (descriptor) => {
                if (!service) {
                  setMatches([]);
                  setScanning(false);
                  return;
                }

                

                const { data: faces, error } = await supabase
                  .from("faces")
                  .select("photo_id, descriptor")
                  .eq("service_id", service.id);

                if (error || !faces) {
                  console.error("Face fetch error:", error);
                  setMatches([]);
                  setScanning(false);
                  return;
                }

                  function euclideanDistance(a: number[], b: number[]) {
                  let sum = 0;
                  for (let i = 0; i < a.length; i++) {
                    const diff = a[i] - b[i];
                    sum += diff * diff;
                  }
                  return Math.sqrt(sum);
                }

                console.log(
                  "Selfie vs faces distances:",
                  faces.map((f) => ({
                    photo_id: f.photo_id,
                    dist: euclideanDistance(descriptor, f.descriptor as number[]),
                  }))
                );

                

                const THRESHOLD = 0.48;

                const scored = faces
                  .map((face) => ({
                    photo_id: face.photo_id,
                    distance: euclideanDistance(
                      descriptor,
                      face.descriptor as number[]
                    ),
                  }))
                  .filter((x) => x.distance < THRESHOLD)
                  .sort((a, b) => a.distance - b.distance);

                const best = scored[0]?.distance ?? 1;
                const confident = scored.filter(
                  (x) => x.distance <= Math.min(THRESHOLD, best + 0.08)
                );

                const matchedPhotoIds = new Set<string>(
                  confident.map((x) => x.photo_id)
                );

                const matchedPhotos = photos.filter((p) =>
                  matchedPhotoIds.has(p.id)
                );

                setMatches(matchedPhotos);
                setScanning(false);
              }}
              onCancel={() => {
                setScanning(false);
                setTab("all");
              }}
            />
          </div>
        )}

        {tab === "mine" && !scanning && matches && (
          <div className="mt-6 px-4 sm:px-8">
            <h2 className="text-2xl font-bold mb-4 text-[#212A3E]">
              We found {matches.length} photos of you
            </h2>
            <div className="max-w-2xl">
              <PhotoGrid
                photos={matches.map((p) => ({ id: p.id, url: p.image_path }))}
                label="Your photo"
                columns={2}
                onTap={(photo) => photo.url && setActivePhotoUrl(photo.url)}
              />
            </div>
            <div className="flex gap-3 mt-6 max-w-md">
              <button
                type="button"
                onClick={() => downloadAll(matches)}
                className="flex-[2] bg-[#394867] text-white font-semibold py-3.5 rounded-full"
              >
                Download all
              </button>
              <button
                type="button"
                onClick={() => setScanning(true)}
                className="flex-1 bg-white text-[#212A3E] font-semibold py-3.5 rounded-full"
              >
                Scan again
              </button>
            </div>
          </div>
        )}
      </div>

      {activePhotoUrl && (
        <PhotoModal
          url={activePhotoUrl}
          onClose={() => setActivePhotoUrl(null)}
        />
      )}
    </main>
  );
}