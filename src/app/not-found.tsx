import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Página não encontrada — Siept IT",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: "2rem 1.25rem",
        textAlign: "center",
        background: "var(--bg)",
        color: "var(--text)",
      }}
    >
      <div>
        <p style={{ margin: "0 0 0.5rem", fontSize: "0.85rem", letterSpacing: "0.14em", textTransform: "uppercase" }}>
          Siept IT
        </p>
        <h1 style={{ margin: 0, fontSize: "1.4rem", fontWeight: 600 }}>Página não encontrada</h1>
      </div>
    </main>
  );
}
