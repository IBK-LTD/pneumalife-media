"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";

export default function AdminSidebar() {
  const pathname = usePathname();

  const links = [
    { href: "/admin", label: "Services" },
    { href: "/admin/qr", label: "QR code" },
    { href: "/admin/settings", label: "Settings" },
  ];

  return (
    <aside className="w-64 bg-[#212A3E] text-white flex flex-col p-6 shrink-0 h-screen sticky top-0 overflow-hidden">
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
        {links.map((link) => {
          const active =
            link.href === "/admin"
              ? pathname === "/admin" || pathname.startsWith("/admin/service")
              : pathname === link.href;

          return (
            <Link
              key={link.href}
              href={link.href}
              className={`px-4 py-3 rounded-xl transition ${
                active
                  ? "bg-[#394867] text-white font-semibold"
                  : "text-white/80 hover:bg-white/10 hover:text-white"
              }`}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}