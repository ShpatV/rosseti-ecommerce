'use client';

import { useState } from 'react';
import { Menu } from '@base-ui/react/menu';
import { Ellipsis, type LucideIcon } from 'lucide-react';
import { ConfirmDialog } from './Dialog';
import styles from './RowMenu.module.css';

export interface RowAction {
  label: string;
  icon?: LucideIcon;
  danger?: boolean;
  disabled?: boolean;
  /** Ask first: for steps that cannot be undone. */
  confirm?: { title: string; text?: string; action: string; keep?: string };
  onSelect: () => void | Promise<unknown>;
}

/** Everything that can be done with one row, behind a single quiet button. */
export function RowMenu({ label, items }: { label: string; items: RowAction[] }) {
  const [asking, setAsking] = useState(false);
  // Kept after closing, so the text stays while the dialog fades out.
  const [asked, setAsked] = useState<RowAction>();

  return (
    <>
      <Menu.Root modal={false}>
        <Menu.Trigger className={styles.trigger} aria-label={label}>
          <Ellipsis size={18} aria-hidden />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner className={styles.positioner} align="end" sideOffset={4}>
            <Menu.Popup className={styles.popup}>
              {items.map((item) => (
                <Menu.Item
                  key={item.label}
                  className={styles.item}
                  data-danger={item.danger || undefined}
                  disabled={item.disabled}
                  onClick={() => {
                    if (item.confirm) {
                      setAsked(item);
                      setAsking(true);
                    } else void item.onSelect();
                  }}
                >
                  {item.icon && <item.icon size={16} strokeWidth={1.75} aria-hidden />}
                  {item.label}
                </Menu.Item>
              ))}
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      {asked?.confirm && (
        <ConfirmDialog
          open={asking}
          onClose={() => setAsking(false)}
          title={asked.confirm.title}
          text={asked.confirm.text}
          confirm={asked.confirm.action}
          keep={asked.confirm.keep}
          onConfirm={asked.onSelect}
        />
      )}
    </>
  );
}
