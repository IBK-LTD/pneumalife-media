"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AdminLoginPage() {
  const router = useRouter();
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const res = await fetch("/api/admin-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        passcode,
        storedPasscode: localStorage.getItem("adminPasscode") || "",
      }),
    });

    setLoading(false);

    if (!res.ok) {
      setError("Wrong passcode. Try again.");
      return;
    }

    router.push("/admin");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F1F6F9] px-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl p-8 w-full max-w-sm border border-[#E2E9EF]"
      >
        <h1 className="text-2xl font-serif text-[#212A3E] mb-1">
          Media team login
        </h1>
        <p className="text-sm text-slate-500 mb-6">
          Enter the admin passcode to manage services.
        </p>

        <input
          type="password"
          value={passcode}
          onChange={(e) => setPasscode(e.target.value)}
          placeholder="Admin passcode"
          required
          className="w-full border border-slate-200 rounded-xl px-4 py-3 mb-3"
        />

        {error && <p className="text-red-600 text-sm mb-3">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-[#212A3E] text-white font-semibold py-3 rounded-full disabled:opacity-50"
        >
          {loading ? "Checking..." : "Enter"}
        </button>
      </form>
    </div>
  );
}
