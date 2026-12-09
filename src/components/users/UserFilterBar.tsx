import { Download, RotateCcw, UserPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import type { Role } from '../../types/auth';
import type { UserStatusFilter } from '../../types/user';
import { Button, Card, InputField, SelectField, type SelectOption } from '../ui';

export interface UserFilterBarProps {
  activeSearch: string;
  role: Role | '';
  status: UserStatusFilter;
  createdFrom: string;
  createdTo: string;
  isDateRangeValid: boolean;
  canExport: boolean;
  canCreate: boolean;
  isExporting: boolean;
  onSearchChange: (value: string) => void;
  onRoleChange: (value: Role | '') => void;
  onStatusChange: (value: UserStatusFilter) => void;
  onCreatedFromChange: (value: string) => void;
  onCreatedToChange: (value: string) => void;
  onResetFilters: () => void;
  onExportCsv: () => void;
  onCreateClick: () => void;
}

const ROLE_FILTER_OPTIONS: readonly SelectOption[] = [
  { value: '', label: 'Semua Peran' },
  { value: 'admin', label: 'Admin' },
  { value: 'user', label: 'User' }
];

const STATUS_FILTER_OPTIONS: readonly SelectOption[] = [
  { value: 'active', label: 'Aktif' },
  { value: 'deleted', label: 'Terhapus' },
  { value: 'all', label: 'Semua' }
];

function FilterInputsGrid({
  searchInput,
  role,
  status,
  createdFrom,
  createdTo,
  dateRangeError,
  onSearchInputChange,
  onRoleChange,
  onStatusChange,
  onCreatedFromChange,
  onCreatedToChange
}: {
  searchInput: string;
  role: Role | '';
  status: UserStatusFilter;
  createdFrom: string;
  createdTo: string;
  dateRangeError?: string;
  onSearchInputChange: (value: string) => void;
  onRoleChange: (value: Role | '') => void;
  onStatusChange: (value: UserStatusFilter) => void;
  onCreatedFromChange: (value: string) => void;
  onCreatedToChange: (value: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <InputField
        label="Cari pengguna"
        type="search"
        value={searchInput}
        onChange={(event) => onSearchInputChange(event.target.value)}
        placeholder="Cari nama atau username"
      />
      <SelectField
        label="Peran"
        value={role}
        options={ROLE_FILTER_OPTIONS}
        onChange={(event) => onRoleChange(event.target.value as Role | '')}
      />
      <SelectField
        label="Status"
        value={status}
        options={STATUS_FILTER_OPTIONS}
        onChange={(event) => onStatusChange(event.target.value as UserStatusFilter)}
      />
      <InputField
        label="Dari tanggal"
        type="date"
        value={createdFrom}
        onChange={(event) => onCreatedFromChange(event.target.value)}
      />
      <InputField
        label="Sampai tanggal"
        type="date"
        value={createdTo}
        error={dateRangeError}
        onChange={(event) => onCreatedToChange(event.target.value)}
      />
    </div>
  );
}

function PrimaryActionButtons({
  canExport,
  canCreate,
  isExporting,
  isDateRangeValid,
  onExportCsv,
  onCreateClick
}: {
  canExport: boolean;
  canCreate: boolean;
  isExporting: boolean;
  isDateRangeValid: boolean;
  onExportCsv: () => void;
  onCreateClick: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {canExport ? (
        <Button
          variant="secondary"
          size="sm"
          isLoading={isExporting}
          disabled={!isDateRangeValid}
          onClick={onExportCsv}
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>Ekspor CSV</span>
        </Button>
      ) : null}
      {canCreate ? (
        <Button variant="primary" size="sm" onClick={onCreateClick}>
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah Pengguna</span>
        </Button>
      ) : null}
    </div>
  );
}

function FilterActionsRow({
  hasActiveFilters,
  canExport,
  canCreate,
  isExporting,
  isDateRangeValid,
  onReset,
  onExportCsv,
  onCreateClick
}: {
  hasActiveFilters: boolean;
  canExport: boolean;
  canCreate: boolean;
  isExporting: boolean;
  isDateRangeValid: boolean;
  onReset: () => void;
  onExportCsv: () => void;
  onCreateClick: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
      <div>
        {hasActiveFilters ? (
          <Button variant="ghost" size="sm" onClick={onReset}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Reset Filter</span>
          </Button>
        ) : null}
      </div>
      <PrimaryActionButtons
        canExport={canExport}
        canCreate={canCreate}
        isExporting={isExporting}
        isDateRangeValid={isDateRangeValid}
        onExportCsv={onExportCsv}
        onCreateClick={onCreateClick}
      />
    </div>
  );
}

export function UserFilterBar(props: UserFilterBarProps) {
  const { activeSearch, onSearchChange } = props;
  const [searchInput, setSearchInput] = useState(activeSearch);
  const debouncedSearch = useDebouncedValue(searchInput, 400);

  useEffect(() => {
    const trimmed = debouncedSearch.trim();
    if (trimmed !== activeSearch) {
      onSearchChange(trimmed);
    }
  }, [debouncedSearch, activeSearch, onSearchChange]);

  const dateRangeError = props.isDateRangeValid
    ? undefined
    : 'Tanggal akhir tidak boleh lebih awal dari tanggal awal';
  const hasActiveFilters = Boolean(
    searchInput.trim() ||
    props.role ||
    props.status !== 'active' ||
    props.createdFrom ||
    props.createdTo
  );
  const showActionsRow = hasActiveFilters || props.canExport || props.canCreate;

  const handleReset = () => {
    setSearchInput('');
    props.onResetFilters();
  };

  return (
    <Card padding="sm">
      <div className="space-y-3">
        <FilterInputsGrid
          searchInput={searchInput}
          role={props.role}
          status={props.status}
          createdFrom={props.createdFrom}
          createdTo={props.createdTo}
          dateRangeError={dateRangeError}
          onSearchInputChange={setSearchInput}
          onRoleChange={props.onRoleChange}
          onStatusChange={props.onStatusChange}
          onCreatedFromChange={props.onCreatedFromChange}
          onCreatedToChange={props.onCreatedToChange}
        />
        {showActionsRow ? (
          <FilterActionsRow
            hasActiveFilters={hasActiveFilters}
            canExport={props.canExport}
            canCreate={props.canCreate}
            isExporting={props.isExporting}
            isDateRangeValid={props.isDateRangeValid}
            onReset={handleReset}
            onExportCsv={props.onExportCsv}
            onCreateClick={props.onCreateClick}
          />
        ) : null}
      </div>
    </Card>
  );
}
