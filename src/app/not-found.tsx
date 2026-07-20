import Link from "next/link";

export default function PaginaNoEncontrada() {
  return (
    <main>
      <section className="estado-vacio">
        <strong>Esta página no existe</strong>
        <p>La dirección puede estar incompleta o el contenido ya no está disponible.</p>
        <Link className="button" href="/">
          Volver al inicio
        </Link>
      </section>
    </main>
  );
}
