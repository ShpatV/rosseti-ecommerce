'use client';

import { useI18n } from '@/components/i18n/I18nProvider';
import { Select } from '@/components/ui/Select';
import { SORTS, type Sort } from '@/lib/filters';
import { useFilters } from './FilterProvider';
import styles from './SortSelect.module.css';

export function SortSelect() {
  const { filters, go } = useFilters();
  const { t } = useI18n();
  const labels: Record<Sort, string> = {
    newest: t.catalog.newest,
    'price-asc': t.catalog.priceAsc,
    'price-desc': t.catalog.priceDesc,
  };
  return (
    <label className={styles.sort}>
      <span className={styles.label}>{t.catalog.sort}</span>
      <Select
        value={filters.sort}
        options={SORTS.map((value) => ({ value, label: labels[value] }))}
        onValueChange={(sort) => go({ ...filters, sort, page: 1 })}
      />
    </label>
  );
}
