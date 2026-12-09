import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useId } from 'react';
import { Button } from '../ui';

export interface PaginationBarProps {
  currentPage: number;
  totalPage: number;
  totalData: number;
  perPage: number;
  isDisabled?: boolean;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
}

type PageToken = number | 'ellipsis-left' | 'ellipsis-right';

const LIMIT_OPTIONS = [10, 25, 50, 100] as const;

function buildPageTokens(currentPage: number, totalPage: number): PageToken[] {
  if (totalPage <= 5) {
    return Array.from({ length: totalPage }, (_, index) => index + 1);
  }
  const tokens: PageToken[] = [1];
  const windowStart = Math.max(2, currentPage - 1);
  const windowEnd = Math.min(totalPage - 1, currentPage + 1);

  if (windowStart > 2) {
    tokens.push('ellipsis-left');
  }
  for (let page = windowStart; page <= windowEnd; page += 1) {
    tokens.push(page);
  }
  if (windowEnd < totalPage - 1) {
    tokens.push('ellipsis-right');
  }
  tokens.push(totalPage);
  return tokens;
}

function formatRangeSummary(currentPage: number, perPage: number, totalData: number): string {
  if (totalData === 0) {
    return 'Menampilkan 0 dari 0 pengguna';
  }
  const start = (currentPage - 1) * perPage + 1;
  const end = Math.min(currentPage * perPage, totalData);
  return `Menampilkan ${start}-${end} dari ${totalData} pengguna`;
}

function PageNumbersGroup({
  tokens,
  currentPage,
  isDisabled,
  onPageChange
}: {
  tokens: readonly PageToken[];
  currentPage: number;
  isDisabled?: boolean;
  onPageChange: (page: number) => void;
}) {
  return (
    <div className="hidden items-center gap-1 sm:flex">
      {tokens.map((token) =>
        typeof token === 'number' ? (
          <Button
            key={token}
            variant={token === currentPage ? 'primary' : 'ghost'}
            size="sm"
            disabled={isDisabled}
            aria-label={`Halaman ${token}`}
            aria-current={token === currentPage ? 'page' : undefined}
            className="min-w-9 font-mono tabular-nums"
            onClick={() => onPageChange(token)}
          >
            {token}
          </Button>
        ) : (
          <span key={token} aria-hidden="true" className="px-1.5 text-xs text-ink-muted">
            ...
          </span>
        )
      )}
    </div>
  );
}

function LimitAndSummary({
  currentPage,
  perPage,
  totalData,
  isDisabled,
  onLimitChange
}: {
  currentPage: number;
  perPage: number;
  totalData: number;
  isDisabled: boolean;
  onLimitChange: (limit: number) => void;
}) {
  const limitSelectId = useId();
  return (
    <div className="flex flex-wrap items-center gap-4">
      <p className="text-xs text-ink-muted tabular-nums">
        {formatRangeSummary(currentPage, perPage, totalData)}
      </p>
      <div className="flex items-center gap-2">
        <label htmlFor={limitSelectId} className="text-xs font-medium text-ink-muted">
          Baris per halaman
        </label>
        <select
          id={limitSelectId}
          value={perPage}
          disabled={isDisabled}
          onChange={(event) => onLimitChange(Number(event.target.value))}
          className="min-h-11 rounded-md border border-border-strong bg-surface px-2.5 py-1 text-xs font-medium text-ink tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-55 sm:min-h-9"
        >
          {LIMIT_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

function PaginationNav({
  tokens,
  currentPage,
  totalPage,
  isDisabled,
  onPageChange
}: {
  tokens: readonly PageToken[];
  currentPage: number;
  totalPage: number;
  isDisabled: boolean;
  onPageChange: (page: number) => void;
}) {
  return (
    <nav aria-label="Navigasi halaman" className="flex items-center gap-1.5">
      <Button
        variant="secondary"
        size="sm"
        disabled={isDisabled || currentPage <= 1}
        onClick={() => onPageChange(currentPage - 1)}
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        <span>Sebelumnya</span>
      </Button>
      <PageNumbersGroup
        tokens={tokens}
        currentPage={currentPage}
        isDisabled={isDisabled}
        onPageChange={onPageChange}
      />
      <Button
        variant="secondary"
        size="sm"
        disabled={isDisabled || totalPage === 0 || currentPage >= totalPage}
        onClick={() => onPageChange(currentPage + 1)}
      >
        <span>Berikutnya</span>
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </Button>
    </nav>
  );
}

export function PaginationBar({
  currentPage,
  totalPage,
  totalData,
  perPage,
  isDisabled = false,
  onPageChange,
  onLimitChange
}: PaginationBarProps) {
  const tokens = buildPageTokens(currentPage, totalPage);

  return (
    <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <LimitAndSummary
        currentPage={currentPage}
        perPage={perPage}
        totalData={totalData}
        isDisabled={isDisabled}
        onLimitChange={onLimitChange}
      />
      <PaginationNav
        tokens={tokens}
        currentPage={currentPage}
        totalPage={totalPage}
        isDisabled={isDisabled}
        onPageChange={onPageChange}
      />
    </div>
  );
}
