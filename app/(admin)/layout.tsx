import AdminHeader from "@/features/admin/header/AdminHeader";
import AdminSidebar from "@/features/admin/sidebar/AdminSidebar";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AdminHeader />
      <AdminSidebar />
      <div className="px-10 pb-10 mx-auto pt-24 md:mr-52">{children}</div>
    </>
  );
}
