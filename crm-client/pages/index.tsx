import { FormEvent, useEffect, useState } from "react";

const crmApi = process.env.NEXT_PUBLIC_CRM_API_URL || "http://localhost:3003";
const authUrl = process.env.NEXT_PUBLIC_AUTH_CLIENT_URL || "http://localhost:3000";
const authApi = process.env.NEXT_PUBLIC_AUTH_API_URL || "http://localhost:3001";

type Contact = { _id: string; name: string; email: string; company?: string; status: string };

export default function CRM() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [authorized, setAuthorized] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");

  const load = async () => {
    const response = await fetch(`${crmApi}/api/crm/contacts`, { credentials: "include" });
    if (response.ok) {
      setAuthorized(true);
      const body = await response.json();
      setContacts(body.data);
    } else {
      window.location.assign(authUrl);
    }
  };

  useEffect(() => { load(); }, []);

  const addContact = async (event: FormEvent) => {
    event.preventDefault();
    const response = await fetch(`${crmApi}/api/crm/contacts`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, company }),
    });
    if (response.ok) {
      setName(""); setEmail(""); setCompany(""); load();
    }
  };

  const removeContact = async (id: string) => {
    await fetch(`${crmApi}/api/crm/contacts/${id}`, { method: "DELETE", credentials: "include" });
    load();
  };

  const signOut = async () => {
    await fetch(`${crmApi}/api/crm/logout`, { method: "POST", credentials: "include" });
    await fetch(`${authApi}/api/users/logout`, { method: "POST", credentials: "include" });
    window.location.assign(authUrl);
  };

  if (!authorized) return <main className="crm-shell"><p>Verifying CRM access...</p></main>;

  return (
    <main className="crm-shell">
      <aside><div className="crm-logo">CRM</div><nav><span className="active">Contacts</span></nav></aside>
      <section className="crm-main">
        <header><div><p className="eyebrow">CRM</p><h1>Customer relationships</h1></div><button onClick={signOut}>Sign out</button></header>
        <form className="contact-form" onSubmit={addContact}>
          <input placeholder="Full name" value={name} onChange={(event) => setName(event.target.value)} required />
          <input type="email" placeholder="Email address" value={email} onChange={(event) => setEmail(event.target.value)} required />
          <input placeholder="Company" value={company} onChange={(event) => setCompany(event.target.value)} />
          <button type="submit">Add contact</button>
        </form>
        <div className="table-card">
          <table><thead><tr><th>Name</th><th>Company</th><th>Status</th><th></th></tr></thead>
            <tbody>{contacts.map((contact) => <tr key={contact._id}><td><strong>{contact.name}</strong><small>{contact.email}</small></td><td>{contact.company || "-"}</td><td><span className="status">{contact.status}</span></td><td><button className="delete" onClick={() => removeContact(contact._id)}>Delete</button></td></tr>)}</tbody>
          </table>
          {contacts.length === 0 && <p className="empty">No contacts yet.</p>}
        </div>
      </section>
    </main>
  );
}
