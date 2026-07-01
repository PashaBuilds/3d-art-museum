import { getMuseumData } from "@/db/queries";
import { TimelineCanvas } from "@/components/timeline/TimelineCanvas";

export const revalidate = 3600;

export default async function Home() {
  const data = await getMuseumData();

  if (data.periods.length === 0) {
    return (
      <main
        style={{
          height: "100dvh",
          display: "grid",
          placeItems: "center",
          textAlign: "center",
          fontFamily: "var(--font-display)",
        }}
      >
        <div>
          <h1 style={{ fontSize: "2rem", letterSpacing: "0.08em" }}>
            The museum is empty
          </h1>
          <p style={{ marginTop: 8, opacity: 0.6, fontFamily: "var(--font-ui)", fontSize: 14 }}>
            Run <code>npm run seed</code> to gather the collection from Wikipedia.
          </p>
        </div>
      </main>
    );
  }

  return <TimelineCanvas data={data} />;
}
