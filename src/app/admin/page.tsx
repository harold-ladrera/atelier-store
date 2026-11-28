import { requireAdmin } from "@/lib/auth/session";

// Placeholder: no admin features yet. Admin Server Actions must call
// requireAdmin() first and revalidateTag("products") after catalog writes.
export default async function AdminPage() {
  const { user } = await requireAdmin();

  return (
    <section aria-labelledby="admin-title" className="container-page stack gap-3 py-section">
      <p className="eyebrow">Atelier admin</p>
      <h1 id="admin-title" className="text-h1">
        Admin
      </h1>
      <p className="text-ink-muted">Signed in as {user.email}.</p>
    </section>
  );
}
