import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '../components/ui';

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
      <Card className="w-full max-w-md text-center" padding="md">
        <p className="font-mono text-sm font-medium text-ink-muted tabular-nums">404</p>
        <h1 className="mt-2 text-xl font-semibold text-ink">Halaman tidak ditemukan</h1>
        <p className="mt-1.5 text-sm text-ink-muted">
          Tautan yang Anda buka tidak tersedia atau alamatnya keliru.
        </p>
        <div className="mt-5 flex justify-center">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-md bg-accent px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-10"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </Link>
        </div>
      </Card>
    </div>
  );
}
