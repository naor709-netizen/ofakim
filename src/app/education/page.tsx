import { redirect } from "next/navigation";
import StaffGantt from "@/components/StaffGantt";
import { getServerAppUser } from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

export default async function EducationPage() {
  // Checked here on the server, before any of the Gantt is sent to the
  // browser. RLS enforces the same rule again on every write.
  const user = await getServerAppUser();
  if (!user || !user.active) redirect("/login?next=%2Feducation");
  if (user.role !== "admin" && user.department !== "education") redirect("/youth");

  return <StaffGantt department="education" />;
}
