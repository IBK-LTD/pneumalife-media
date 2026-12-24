"use client";

export default function PhotoModal({
  url,
  onClose,
}: {
  url: string;
  onClose: () => void;
}) {
  async function download() {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `pneumalife-${Date.now()}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(a.href);
    } catch {
      window.open(url, "_blank");
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl overflow-hidden max-w-lg w-full"
        onClick={(e) => e.stopPropagation()}
      >
        <img src={url} alt="" className="w-full max-h-[70vh] object-contain bg-black" />
        <div className="flex gap-3 p-4">
          <button
            type="button"
            onClick={download}
            className="flex-1 bg-[#C49A45] text-[#0A192F] font-semibold py-3 rounded-full"
          >
            Download photo
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 bg-[#EAE6DC] text-[#0A192F] font-semibold py-3 rounded-full"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}