import { redirect } from "next/navigation";
import { getServerAppUser } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

/**
 * One guard for every admin route. Checked on the server before any admin
 * markup is produced — the dashboard, the user list and the audit log never
 * reach a browser that isn't entitled to them. RLS enforces it again on the
 * data itself, so a bypass here still returns nothing.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getServerAppUser();
  if (!user || !user.active || user.role !== "admin") {
    redirect("/login?next=%2Fadmin");
  }
  return <>{children}</>;
}
