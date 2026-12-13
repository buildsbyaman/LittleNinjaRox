export function DashboardLoading({ admin = false }: { admin?: boolean }) {
  return (
    <main className="parent-page site-shell dashboard-loading" aria-label={admin ? "Loading admin dashboard" : "Loading parent dashboard"} aria-busy="true">
      <div className="dashboard-loading-header"><span className="dashboard-skeleton dashboard-loading-brand" /><span className="dashboard-skeleton dashboard-loading-nav" /></div>
      <section className="dashboard-loading-banner">
        <span className="dashboard-skeleton dashboard-loading-kicker" />
        <span className="dashboard-skeleton dashboard-loading-title" />
        <span className="dashboard-skeleton dashboard-loading-email" />
      </section>
      <section className="dashboard-loading-content">
        <div className="dashboard-loading-tabs">{(admin ? ["Registrations", "Events", "Children", "Certificates"] : ["Registrations", "Children", "Certificates", "Events"]).map((tab) => <span className="dashboard-skeleton dashboard-loading-tab" key={tab} />)}</div>
        <div className="dashboard-loading-cards">{[0, 1, 2].map((card) => <article className="dashboard-loading-card" key={card}><span className="dashboard-skeleton dashboard-loading-card-title" /><span className="dashboard-skeleton dashboard-loading-line" /><span className="dashboard-skeleton dashboard-loading-line short" /><span className="dashboard-skeleton dashboard-loading-line" /></article>)}</div>
      </section>
    </main>
  );
}
