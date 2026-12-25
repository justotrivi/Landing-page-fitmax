import Link from "next/link";

export default function NoEncontrada() {
  return (
    <main className="indice">
      <h1>Esta página no existe</h1>
      <p>
        <Link href="/">Volver al inicio</Link>
      </p>
    </main>
  );
}
