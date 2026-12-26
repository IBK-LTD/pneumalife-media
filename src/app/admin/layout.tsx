import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import AdminSidebar from "../../components/AdminSidebar";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const session = cookieStore.get("admin_session");

  if (!session) {
    redirect("/admin-login");
  }

  return (
    <div className="min-h-screen md:h-screen md:flex md:overflow-hidden bg-[#F1F6F9]">
      <AdminSidebar />
      <main className="flex-1 md:overflow-y-auto">{children}</main>
    </div>
  );
}