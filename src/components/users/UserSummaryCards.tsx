import { Shield, UserCheck, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useUsersSummary } from '../../hooks/useUsersQueries';
import { AlertBanner, Button, Card, Skeleton } from '../ui';

export interface UserSummaryCardsProps {
  enabled?: boolean;
}

const numberFormatter = new Intl.NumberFormat('id-ID');

function SummaryTile({
  label,
  value,
  icon: Icon,
  accentClass
}: {
  label: string;
  value: number;
  icon: LucideIcon;
  accentClass: string;
}) {
  return (
    <Card padding="sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-ink-muted">{label}</p>
          <p className="mt-1 font-mono text-2xl font-semibold tracking-tight text-ink tabular-nums">
            {numberFormatter.format(value)}
          </p>
        </div>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${accentClass}`}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>
    </Card>
  );
}

function SummarySkeletonRow() {
  return (
    <div
      role="status"
      aria-label="Memuat ringkasan pengguna"
      className="grid grid-cols-1 gap-4 sm:grid-cols-3"
    >
      {[0, 1, 2].map((index) => (
        <Card key={index} padding="sm">
          <div className="flex items-center justify-between gap-3">
            <div className="space-y-2">
              <Skeleton variant="text" width="6rem" />
              <Skeleton variant="rect" width="4rem" height="1.75rem" />
            </div>
            <Skeleton variant="rect" width="2.5rem" height="2.5rem" />
          </div>
        </Card>
      ))}
    </div>
  );
}

export function UserSummaryCards({ enabled = true }: UserSummaryCardsProps) {
  const { data, isLoading, isError, refetch } = useUsersSummary({ enabled });

  if (isLoading) {
    return <SummarySkeletonRow />;
  }

  if (isError) {
    return (
      <AlertBanner variant="warning" title="Ringkasan pengguna gagal dimuat">
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <span>Data statistik tidak tersedia untuk sementara.</span>
          <Button variant="secondary" size="sm" onClick={() => void refetch()}>
            Muat Ulang
          </Button>
        </div>
      </AlertBanner>
    );
  }

  const items = data?.data ?? [];
  const adminTotal = items.find((item) => item.role === 'admin')?.total ?? 0;
  const userTotal = items.find((item) => item.role === 'user')?.total ?? 0;
  const activeTotal = adminTotal + userTotal;

  return (
    <section
      aria-label="Ringkasan pengguna aktif"
      className="grid grid-cols-1 gap-4 sm:grid-cols-3"
    >
      <SummaryTile
        label="Total Aktif"
        value={activeTotal}
        icon={Users}
        accentClass="bg-accent-soft text-accent-hover"
      />
      <SummaryTile
        label="Admin"
        value={adminTotal}
        icon={Shield}
        accentClass="bg-surface-muted text-ink"
      />
      <SummaryTile
        label="User"
        value={userTotal}
        icon={UserCheck}
        accentClass="bg-success-bg text-success"
      />
    </section>
  );
}
