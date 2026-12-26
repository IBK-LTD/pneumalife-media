"use client";

import { useEffect, useState } from "react";

export default function AdminSettingsPage() {
  const [retentionDays, setRetentionDays] = useState("21");
  const [saved, setSaved] = useState(false);
  const [newPasscode, setNewPasscode] = useState("");
  const [passSaved, setPassSaved] = useState(false);

  useEffect(() => {
    const savedDays = localStorage.getItem("retentionDays");
    if (savedDays !== null) setRetentionDays(savedDays);
  }, []);

  function save() {
    localStorage.setItem("retentionDays", retentionDays);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  function savePasscode() {
    if (!newPasscode || newPasscode.length < 4) {
      alert("Passcode should be at least 4 characters.");
      return;
    }
    localStorage.setItem("adminPasscode", newPasscode);
    setNewPasscode("");
    setPassSaved(true);
    setTimeout(() => setPassSaved(false), 2000);
  }

  return (
    <div className="p-4 sm:p-6 md:p-10 max-w-xl">
      <h1 className="text-2xl sm:text-4xl font-bold text-[#212A3E] mb-2">Settings</h1>
      <p className="text-slate-500 mb-8">Simple controls for the media team.</p>

      <div className="bg-white rounded-2xl p-4 sm:p-6 border border-[#9BA4B5]/40 mb-6">
        <label className="block font-semibold text-[#212A3E] mb-1">
          Photo cleanup reminder (days)
        </label>
        <p className="text-sm text-slate-500 mb-3">
          Show a reminder in Admin when a service is older than this many days
          so you can delete old photos and free up storage.
        </p>
        <div className="flex flex-wrap gap-3 items-center">
          <input
            type="number"
            min={1}
            value={retentionDays}
            onChange={(e) => setRetentionDays(e.target.value)}
            className="w-24 border border-[#9BA4B5]/40 rounded-xl px-4 py-2.5"
          />
          <button
            type="button"
            onClick={save}
            className="bg-[#212A3E] text-white font-semibold px-5 py-2.5 rounded-full"
          >
            Save
          </button>
          {saved && (
            <span className="text-sm text-green-600 font-medium">Saved</span>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl p-4 sm:p-6 border border-[#9BA4B5]/40">
        <p className="font-semibold text-[#212A3E] mb-1">
          Change admin passcode
        </p>
        <p className="text-sm text-slate-500 mb-3">
          This passcode is saved on this browser and used on the login screen.
        </p>
        <div className="flex flex-wrap gap-3 items-center">
          <input
            type="text"
            value={newPasscode}
            onChange={(e) => setNewPasscode(e.target.value)}
            placeholder="New passcode"
            className="w-48 border border-[#9BA4B5]/40 rounded-xl px-4 py-2.5"
          />
          <button
            type="button"
            onClick={savePasscode}
            className="bg-[#212A3E] text-white font-semibold px-5 py-2.5 rounded-full"
          >
            Update
          </button>
          {passSaved && (
            <span className="text-sm text-green-600 font-medium">Updated</span>
          )}
        </div>
      </div>
    </div>
  );
}