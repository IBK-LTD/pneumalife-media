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
    if (!confirm(`Delete ${s.title}, ${formatDate(s.service_date)} and all its photos?`)) {
      return;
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
    <div className="p-10">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-4xl font-serif text-[#0A192F]">Services</h1>
          <p className="text-slate-500 mt-1">Manage photos for each service</p>
        </div>
        <button
          type="button"
          onClick={() => setShowNew((s) => !s)}
          className="bg-[#0A192F] text-white font-semibold px-6 py-3 rounded-full hover:bg-[#132a4d] transition"
        >
          + New service
        </button>
      </div>

      {showNew && (
        <form
          onSubmit={createService}
          className="bg-white rounded-2xl p-6 mb-8 border border-[#EAE6DC] flex flex-col sm:flex-row gap-4 items-end"
        >
          <div className="flex-1">
            <label className="block text-sm font-medium mb-1">Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5"
              placeholder="Sunday Service"
            />
          </div>
          <div className="flex-1">
            <label className="block text-sm font-medium mb-1">Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="w-full border border-slate-200 rounded-xl px-4 py-2.5"
            />
          </div>
          <button
            type="submit"
            disabled={creating}
            className="bg-[#C49A45] text-[#0A192F] font-semibold px-6 py-2.5 rounded-full disabled:opacity-50"
          >
            {creating ? "Creating..." : "Create"}
          </button>
        </form>
      )}

      {loading ? (
        <p className="text-slate-500">Loading services...</p>
      ) : services.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center border border-[#EAE6DC]">
          <p className="text-slate-500">
            No services yet. Click <strong>+ New service</strong> to create one.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {services.map((s) => (
            <div
              key={s.id}
              className="bg-white rounded-2xl px-6 py-5 flex items-center justify-between border border-[#EAE6DC] hover:border-[#C49A45] transition"
            >
              <Link href={`/admin/service/${s.id}`} className="flex-1">
                <p className="text-lg font-serif text-[#0A192F]">
                  {s.title}, {formatDate(s.service_date)}
                </p>
              </Link>

              <div className="flex items-center gap-3">
                <span
                  className={`text-xs font-semibold px-3 py-1 rounded-full ${
                    s.published
                      ? "bg-green-100 text-green-700"
                      : "bg-[#EAE6DC] text-[#0A192F]"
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