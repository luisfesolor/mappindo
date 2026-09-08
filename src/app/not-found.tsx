import Link from "next/link";
export default function NotFound() {
  return (
    <section className="wrap narrow">
      <h1>No encontramos esta página.</h1>
      <Link href="/experiences">Explorar experiencias</Link>
    </section>
  );
}
