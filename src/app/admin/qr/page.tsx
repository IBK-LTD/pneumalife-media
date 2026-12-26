"use client";

import { QRCodeCanvas } from "qrcode.react";

export default function AdminQRPage() {
  const siteUrl =
    typeof window !== "undefined" ? window.location.origin : "";

  return (
    <div className="p-4 sm:p-6 md:p-10 flex flex-col items-center justify-center min-h-full text-center">
      <h1 className="text-2xl sm:text-4xl font-bold text-[#212A3E] mb-2">
        Scan for service photos
      </h1>
      <p className="text-slate-500 mb-8">
        Members scan this to open today’s published photos.
      </p>

      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-[#9BA4B5]/40 shadow-sm">
        <QRCodeCanvas
          value={siteUrl}
          size={240}
          bgColor="#FFFFFF"
          fgColor="#212A3E"
          level="H"
          includeMargin
        />
      </div>

      <p className="text-sm text-slate-500 mt-6 break-all max-w-md">
        {siteUrl}
      </p>
    </div>
  );
}