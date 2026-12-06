import { Link } from 'react-router-dom';
import { PageHeader } from '../components/PageHeader';

export function NotFoundPage() {
  return (
    <>
      <PageHeader title="Pantalla no encontrada" />
      <main className="px-5">
        <Link to="/" className="font-semibold text-violet-700">
          Ir al inicio
        </Link>
      </main>
    </>
  );
}
