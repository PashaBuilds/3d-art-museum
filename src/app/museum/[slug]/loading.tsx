export default function Loading() {
  return (
    <div
      style={{
        height: "100dvh",
        display: "grid",
        placeItems: "center",
        background: "#040404",
        fontFamily: "var(--font-display)",
        fontSize: 22,
        letterSpacing: "0.2em",
        color: "var(--starlight-dim)",
      }}
    >
      Hanging the collection…
    </div>
  );
}
