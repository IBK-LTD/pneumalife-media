import Link from "next/link";
import Image from "next/image";

export default function AdminSidebar() {
  return (
    <aside className="w-64 bg-[#0A192F] text-white flex flex-col p-6 shrink-0 h-screen sticky top-0 overflow-hidden">
      <div className="flex flex-col items-start gap-3 mb-10">
        <div className="w-14 h-14 flex items-center justify-center">
          <Image
            src="/images/logo.png"
            alt="Pneumalife"
            width={56}
            height={56}
            className="w-full h-full object-contain"
          />
        </div>
        <div>
          <p className="text-lg leading-tight font-medium">Pneumalife</p>
          <p className="text-lg leading-tight font-medium">Media team</p>
        </div>
      </div>

      <nav className="flex flex-col gap-2">
        <Link
          href="/admin"
          className="bg-[#C49A45] text-[#0A192F] font-semibold px-4 py-3 rounded-xl"
        >
          Services
        </Link>
        <Link
          href="/admin/qr"
          className="text-white/90 hover:bg-white/10 px-4 py-3 rounded-xl transition"
        >
          QR code
        </Link>
        <Link
          href="/admin/settings"
          className="text-white/90 hover:bg-white/10 px-4 py-3 rounded-xl transition"
        >
          Settings
        </Link>
      </nav>
    </aside>
  );
}
