"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase";

type Service = {
  id: string;
  title: string;
  service_date: string;
  published: boolean;
};

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function AdminServicesPage() {
  const router = useRouter();
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState("Sunday Service");
  const [date, setDate] = useState("");
  const [creating, setCreating] = useState(false);
  const [retentionDays, setRetentionDays] = useState(21);

  useEffect(() => {
    const saved = localStorage.getItem("retentionDays");
    if (saved !== null) setRetentionDays(Number(saved));
  }, []);

  const oldServices = services.filter((s) => {
    const created = new Date(s.service_date);
    const daysOld = (Date.now() - created.getTime()) / (1000 * 60 * 60 * 24);
    return s.published && daysOld > retentionDays;
  });

  async function loadServices() {
    setLoading(true);
    const { data, error } = await supabase
      .from("services")
      .select("*")
      .order("service_date", { ascending: false });

    if (error) {
      console.error("Failed to load services:", JSON.stringify(error));
    } else {
      setServices(data || []);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadServices();
  }, []);

  async function createService(e: React.FormEvent) {
    e.preventDefault();
    if (!date || creating) return;
    setCreating(true);

    const { data, error } = await supabase
      .from("services")
      .insert({
        title: title || "Sunday Service",
        service_date: date,
        published: false,
      })
      .select()
      .single();

    setCreating(false);

    if (error || !data) {
      console.error("Create service failed:", error);
      alert("Could not create service. Check console.");
      return;
    }

    setShowNew(false);
    setDate("");
    router.push(`/admin/service/${data.id}`);
  }

  async function deleteService(s: Service) {
    if (
      !confirm(
        `Delete ${s.title}, ${formatDate(s.service_date)} and all its photos?`
      )
    ) {
      return;
    }

    const { data: photoRows } = await supabase
      .from("photos")
      .select("image_path")
      .eq("service_id", s.id);

    if (photoRows && photoRows.length) {
      const marker = "/service-photos/";
      const paths = photoRows
        .map((p) => {
          const idx = p.image_path.indexOf(marker);
          return idx >= 0 ? p.image_path.slice(idx + marker.length) : null;
        })
        .filter((x): x is string => !!x);

      if (paths.length) {
        const { error: storageError } = await supabase.storage
          .from("service-photos")
          .remove(paths);
        if (storageError) {
          console.error("Storage delete failed:", storageError);
        }
      }
    }

    const { error } = await supabase.from("services").delete().eq("id", s.id);
    if (error) {
      console.error("Delete failed:", error);
      alert("Could not delete service.");
      return;
    }
    setServices((prev) => prev.filter((x) => x.id !== s.id));
  }

  return (
    <div className="p-4 sm:p-6 md:p-10">
      {oldServices.length > 0 && (
        <div className="mb-6 bg-amber-50 border border-amber-300 text-amber-900 rounded-2xl px-5 py-4">
          <p className="font-semibold mb-1">Storage cleanup reminder</p>
          <p className="text-sm">
            {oldServices.length} service
            {oldServices.length > 1 ? "s are" : " is"} older than{" "}
            {retentionDays} days. Delete old photos to free up Supabase storage.
          </p>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-4xl font-bold text-[#212A3E]">Services</h1>
          <p className="text-slate-500 mt-1">Manage photos for each service</p>
        </div>
        <button
          type="button"
          onClick={() => setShowNew((s) => !s)}
          className="bg-[#212A3E] text-white font-semibold px-6 py-3 rounded-full hover:bg-[#2d364a] transition"
        >
          + New service
        </button>
      </div>

      {showNew && (
        <form
          onSubmit={createService}
          className="bg-white rounded-2xl p-6 mb-8 border border-[#9BA4B5]/40 flex flex-col sm:flex-row gap-4 items-end"
        >
          <div className="flex-1 w-full">
            <label className="block text-sm font-medium mb-1">Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full border border-[#9BA4B5]/40 rounded-xl px-4 py-2.5"
              placeholder="Sunday Service"
            />
          </div>
          <div className="flex-1 w-full">
            <label className="block text-sm font-medium mb-1">Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="w-full border border-[#9BA4B5]/40 rounded-xl px-4 py-2.5"
            />
          </div>
          <button
            type="submit"
            disabled={creating}
            className="bg-[#394867] text-white font-semibold px-6 py-2.5 rounded-full disabled:opacity-50 w-full sm:w-auto"
          >
            {creating ? "Creating..." : "Create"}
          </button>
        </form>
      )}

      {loading ? (
        <p className="text-slate-500">Loading services...</p>
      ) : services.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center border border-[#9BA4B5]/40">
          <p className="text-slate-500">
            No services yet. Click <strong>+ New service</strong> to create one.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {services.map((s) => (
            <div
              key={s.id}
              className="bg-white rounded-2xl px-4 sm:px-6 py-4 sm:py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border border-[#9BA4B5]/40 hover:border-[#394867] transition"
            >
              <Link href={`/admin/service/${s.id}`} className="flex-1">
                <p className="text-base sm:text-lg font-bold text-[#212A3E]">
                  {s.title}, {formatDate(s.service_date)}
                </p>
              </Link>

              <div className="flex items-center gap-3">
                <span
                  className={`text-xs font-semibold px-3 py-1 rounded-full ${
                    s.published
                      ? "bg-green-100 text-green-700"
                      : "bg-[#E2E9EF] text-[#212A3E]"
                  }`}
                >
                  {s.published ? "Published" : "Draft"}
                </span>

                <button
                  type="button"
                  onClick={() => deleteService(s)}
                  className="text-slate-400 hover:text-red-600 text-sm font-semibold transition"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}