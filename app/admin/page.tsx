import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ACCESS_COOKIE, decodeAccessToken, REFRESH_COOKIE, revokeRefreshToken } from "@/lib/auth-session";
import { isAdminEmail } from "@/lib/admin-auth";
import { loadAdminDashboardData } from "@/lib/admin-data";
import { SiteHeader } from "@/components/site/site-header";
import { AdminDashboard } from "@/components/admin-dashboard";
import "../dashboard/dashboard.css";
import "./admin.css";

export const metadata = { title: "Admin portal", robots: { index: false, follow: false } };

export default async function AdminPage() {
  const jar = await cookies();
  const parent = decodeAccessToken(jar.get(ACCESS_COOKIE)?.value);
  if (!parent) {
    if (jar.get(REFRESH_COOKIE)?.value) redirect("/api/auth/refresh?returnTo=%2Fadmin");
    redirect("/");
  }
  const allowed = await isAdminEmail(parent.email);
  if (!allowed) redirect("/dashboard");

  const adminLocked = process.env.NEXT_PUBLIC_ADMIN_LOCKED === "true";
  const data = adminLocked ? null : await loadAdminDashboardData().catch(() => null);

  return (
    <main className="parent-page site-shell">
      <SiteHeader
        standalone
        initialAccount={{ name: parent.name, email: parent.email, picture: parent.picture }}
        signOutAction={async () => {
          "use server";
          const actionJar = await cookies();
          await revokeRefreshToken(actionJar.get(REFRESH_COOKIE)?.value);
          actionJar.delete(ACCESS_COOKIE);
          actionJar.delete(REFRESH_COOKIE);
          redirect("/");
        }}
      />
      <section className="parent-banner">
        <div>
          <p>Admin portal</p>
          <h1>Welcome, {parent.name.split(" ")[0]}</h1>
          <span>{parent.email}</span>
        </div>
      </section>
      <AdminDashboard initialData={data} currentAdminEmail={parent.email} />
    </main>
  );
}
