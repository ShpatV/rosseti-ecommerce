'use client';

import { useI18n } from '@/components/i18n/I18nProvider';
import { IconAction } from '@/components/ui/IconAction';

/** Account as a person icon. No prefetch: a signed-out prefetch would cache the sign-in redirect. */
export function AccountLink({ className, withLabel }: { className?: string; withLabel?: boolean }) {
  const { t, href } = useI18n();
  return (
    <IconAction
      href={href('/account')}
      icon="user"
      text={t.nav.account}
      label={t.nav.account}
      withLabel={withLabel}
      className={className}
      prefetch={false}
    />
  );
}
