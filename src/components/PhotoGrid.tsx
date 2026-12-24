type PhotoItem = {
  id: string;
  url?: string;
  thumb?: string;
  bg?: string;
};

const FALLBACK_BG = ["#DCE5EE", "#E6EDF4", "#D4DEE8"];

export default function PhotoGrid({
  photos = [],
  label = "Photo",
  onTap,
  columns = 3,
}: {
  photos?: PhotoItem[];
  label?: string;
  onTap?: (photo: PhotoItem) => void;
  columns?: 2 | 3;
}) {
  if (!photos.length) {
    return (
      <p className="text-center text-slate-500 py-12 text-sm">
        No photos here yet.
      </p>
    );
  }

  return (
    <div
      className={`grid gap-3 px-4 sm:px-8 ${
        columns === 2
          ? "grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
          : "grid-cols-3 sm:grid-cols-4 md:grid-cols-5"
      }`}
    >
      {photos.map((photo, i) => (
        <button
          key={photo.id}
          type="button"
          onClick={() => onTap && onTap(photo)}
          className="aspect-square rounded-2xl overflow-hidden flex items-center justify-center text-sm text-[#212A3E]/80 transition active:scale-95"
          style={{ backgroundColor: photo.bg || FALLBACK_BG[i % 3] }}
        >
          {photo.url ? (
            <img
              src={photo.thumb || photo.url}
              alt=""
              className="w-full h-full object-cover"
            />
          ) : (
            label
          )}
        </button>
      ))}
    </div>
  );
}
