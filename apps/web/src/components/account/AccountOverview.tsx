'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { Collapse } from '@/components/ui/Presence';
import { format } from '@/i18n/dictionaries';
import { ApiError } from '@/lib/api';
import { accountApi, type CustomerProfile } from '@/lib/account';
import { KOSOVO_CITIES } from '@/lib/checkout';
import { AccountOrders } from './AccountOrders';
import styles from './account.module.css';

/** Profile (prefills checkout), latest orders and sign-out. */
export function AccountOverview() {
  const { t, href } = useI18n();
  const router = useRouter();
  const [profile, setProfile] = useState<CustomerProfile>();
  const [form, setForm] = useState({ name: '', phone: '', address: '', city: '' });
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  useEffect(() => {
    accountApi
      .me()
      .then((p) => {
        setProfile(p);
        setForm({
          name: p.name,
          phone: p.phone ?? '',
          address: p.address ?? '',
          city: p.city ?? '',
        });
      })
      .catch((e) => {
        if (e instanceof ApiError && e.status === 401) {
          router.push(`${href('/login')}?next=${encodeURIComponent(href('/account'))}`);
        }
      });
  }, [href, router]);

  if (!profile) return <div className={styles.placeholder} aria-hidden />;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setState('saving');
    try {
      const p = await accountApi.updateMe({
        name: form.name.trim() || profile!.name,
        phone: form.phone.trim() || null,
        address: form.address.trim() || null,
        city: form.city.trim() || null,
      });
      setProfile(p);
      setState('saved');
    } catch {
      setState('error');
    }
  }

  async function signOut() {
    await accountApi.logout().catch(() => undefined);
    // A full load drops every private page the client router has cached.
    window.location.assign(href('/'));
  }

  const input = (
    k: keyof typeof form,
    label: string,
    props: React.ComponentProps<'input'> = {},
  ) => (
    <div className={styles.field}>
      <label htmlFor={`profile-${k}`}>{label}</label>
      <input
        id={`profile-${k}`}
        value={form[k]}
        onChange={(e) => {
          setForm((f) => ({ ...f, [k]: e.target.value }));
          setState('idle');
        }}
        {...props}
      />
    </div>
  );

  return (
    <div className={`${styles.overview} fade-in`}>
      <section>
        <p className={styles.hint}>{format(t.account.hello, { name: profile.name })}</p>
        <h2 className={styles.heading}>{t.account.orders}</h2>
        <AccountOrders limit={5} />
        <Link href={href('/account/orders')} className={styles.link}>
          {t.account.allOrders}
        </Link>
      </section>
      <section>
        <h2 className={styles.heading}>{t.account.details}</h2>
        <form onSubmit={save} className={styles.form}>
          <p className={styles.hint}>{profile.email}</p>
          {input('name', t.account.fullName, { autoComplete: 'name', maxLength: 120 })}
          {input('phone', t.account.phone, {
            type: 'tel',
            autoComplete: 'tel',
            placeholder: '+383 44 123 456',
            maxLength: 20,
          })}
          {input('address', t.account.address, { autoComplete: 'street-address', maxLength: 300 })}
          {input('city', t.account.city, {
            autoComplete: 'address-level2',
            list: 'account-cities',
            maxLength: 100,
          })}
          <datalist id="account-cities">
            {KOSOVO_CITIES.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <button type="submit" className="btn btn-dark" disabled={state === 'saving'}>
            {t.account.save}
          </button>
          <div role="status">
            <Collapse>
              {(state === 'saved' || state === 'error') && (
                <p className={state === 'error' ? styles.error : styles.hint}>
                  {state === 'saved' ? t.account.saved : t.account.failed}
                </p>
              )}
            </Collapse>
          </div>
        </form>
        <button type="button" className={styles.signOut} onClick={signOut}>
          {t.account.signOut}
        </button>
      </section>
    </div>
  );
}
