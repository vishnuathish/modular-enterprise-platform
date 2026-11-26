import { useEffect, useState } from "react";
import { useRouter } from "next/router";

const authUrl = process.env.NEXT_PUBLIC_AUTH_API_URL || "http://localhost:3001";
const crmUrl = process.env.NEXT_PUBLIC_CRM_CLIENT_URL || "http://localhost:3002";

export default function LandingPage() {
  const router = useRouter();
  const [user, setUser] = useState<{ name: string; email: string; hasAccessFor: string[] } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${authUrl}/api/users/me`, { credentials: "include" })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const body = await response.json();
        setUser(body.data.user);
      })
      .catch(() => router.replace("/"))
      .finally(() => setLoading(false));
  }, [router]);

  const openCRM = async () => {
    const response = await fetch(`${authUrl}/api/users/module-access`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ module: "CRM" }),
    });
    const body = await response.json();
    if (response.ok) window.location.assign(body.data.redirectUrl || crmUrl);
  };

  const logout = async () => {
    await fetch(`${authUrl}/api/users/logout`, { method: "POST", credentials: "include" });
    router.replace("/");
  };

  if (loading) return <main className="auth-shell"><p>Loading workspace...</p></main>;

  return (
    <main className="dashboard-shell">
      <nav className="topbar">
        <div className="brand"><span className="brand-mark small">M</span> Modular Enterprise</div>
        <div className="profile"><span>{user?.name}</span><button onClick={logout}>Sign out</button></div>
      </nav>
      <section className="dashboard">
        <p className="eyebrow">Workspace</p>
        <h1>Good to see you, {user?.name?.split(" ")[0]}</h1>
        <p className="muted">Choose an available module to continue.</p>
        <div className="module-grid">
          {user?.hasAccessFor?.includes("CRM") ? (
            <button className="module-card" onClick={openCRM}>
              <span className="module-icon">CRM</span><h2>Customer Relationship</h2>
              <p>Manage customers and sales relationships.</p><strong>Open module →</strong>
            </button>
          ) : <div className="module-card unavailable"><span className="module-icon">CRM</span><h2>CRM</h2><p>Not assigned to your account.</p></div>}
          {["RECRUITMENT", "FINANCE", "ERP"].map((module) => (
            <div className="module-card unavailable" key={module}><span className="module-icon">{module.slice(0, 2)}</span><h2>{module}</h2><p>Module coming soon</p></div>
          ))}
        </div>
      </section>
    </main>
  );
}
