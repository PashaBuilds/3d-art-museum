import Link from "next/link";

export default function NotFound() {
  return (
    <div
      style={{
        height: "100dvh",
        display: "grid",
        placeItems: "center",
        textAlign: "center",
      }}
    >
      <div>
        <h1
          style={{
            fontFamily: "var(--font-display)",
            fontSize: 30,
            letterSpacing: "0.06em",
          }}
        >
          This wing is closed
        </h1>
        <p style={{ marginTop: 10, fontSize: 13, color: "var(--starlight-dim)" }}>
          No museum hangs here.{" "}
          <Link href="/" style={{ color: "var(--brass-bright)" }}>
            Return to the Timeline
          </Link>
        </p>
      </div>
    </div>
  );
}
