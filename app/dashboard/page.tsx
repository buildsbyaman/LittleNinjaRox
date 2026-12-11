import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ACCESS_COOKIE, decodeAccessToken, REFRESH_COOKIE } from "@/lib/auth-session";
import { revokeRefreshToken } from "@/lib/auth-session";
import { openEvents, parentChildren, parentRegistrations } from "@/lib/parent-registrations";
import { SiteHeader } from "@/components/site/site-header";
import { DashboardTabs } from "@/components/dashboard-tabs";
import "./dashboard.css";

export const metadata = { title: "Parent dashboard", robots: { index: false, follow: false } };

export default async function Dashboard() {
  const jar = await cookies();
  const parent = decodeAccessToken(jar.get(ACCESS_COOKIE)?.value);
  if (!parent) {
    if (jar.get(REFRESH_COOKIE)?.value) redirect("/api/auth/refresh?returnTo=%2Fdashboard");
    redirect("/");
  }
  const [entries, children, events] = await Promise.all([
    parentRegistrations(parent).catch(() => null),
    parentChildren(parent).catch(() => null),
    openEvents().catch(() => null),
  ]);
  return <main className="parent-page site-shell">
    <SiteHeader standalone initialAccount={{ name: parent.name, email: parent.email, picture: parent.picture }} signOutAction={async () => {
      "use server";
      const jar = await cookies();
      await revokeRefreshToken(jar.get(REFRESH_COOKIE)?.value).catch(() => {});
      jar.delete(ACCESS_COOKIE);
      jar.delete(REFRESH_COOKIE);
      redirect("/");
    }} />
    <section className="parent-banner"><div><p>Parent dashboard</p><h1>Welcome, {parent.name.split(" ")[0]}</h1><span>{parent.email}</span></div></section>
    <DashboardTabs entries={entries} children={children} events={events} loadError={entries === null || children === null} /></main>;
}
