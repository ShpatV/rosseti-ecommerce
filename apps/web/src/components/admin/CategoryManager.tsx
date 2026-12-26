'use client';

import { Fragment, useState, type FormEvent } from 'react';
import { ImageIcon, Languages, Plus, Trash2 } from 'lucide-react';
import { Select } from '@/components/ui/Select';
import { ApiError, isStaleEdit } from '@/lib/api';
import { adminApi, type AdminCategory } from '@/lib/admin-api';
import { slugify } from '@/lib/admin-forms';
import { adminKeys, invalidateAdmin, useAdminQuery } from '@/lib/admin-query';
import { IMAGE_SLOTS } from '@/lib/image-slots';
import { AdminForm } from './AdminForm';
import { AdminHeader } from './AdminHeader';
import { useStaff } from './AdminShell';
import { Dialog } from './Dialog';
import { ImageSlotField } from './ImageSlotField';
import { Thumb } from './ListParts';
import { FormFooter, Message } from './Message';
import { RowMenu } from './RowMenu';
import { TableSkeleton } from './TableSkeleton';
import { notify } from './Toaster';
import styles from './admin.module.css';

type Task = { kind: 'add' } | { kind: 'names' | 'photo'; category: AdminCategory };

const failed = (err: unknown, fallback: string) =>
  isStaleEdit(err)
    ? 'Someone else changed this category a moment ago. The list now shows their change.'
    : fallback;

/** The shop's categories, each one under its parent. Forms open over the list. */
export function CategoryManager() {
  const staff = useStaff();
  const { data: categories, isError } = useAdminQuery(
    adminKeys.categories,
    adminApi.listCategories,
  );
  // The task stays after closing, so the dialog does not go blank while it fades out.
  const [task, setTask] = useState<Task>({ kind: 'add' });
  const [open, setOpen] = useState(false);
  const start = (next: Task) => {
    setTask(next);
    setOpen(true);
  };
  const close = () => setOpen(false);

  // Category names also show in product lists and the storefront menu.
  const reload = () => invalidateAdmin('categories', 'products');

  async function save(c: AdminCategory, change: Partial<AdminCategory>, fallback: string) {
    try {
      await adminApi.updateCategory(c.id, c.version, change);
      notify('Saved.');
    } catch (err) {
      notify(failed(err, fallback), 'error');
    }
    close();
    await reload();
  }

  async function onDelete(c: AdminCategory) {
    try {
      await adminApi.deleteCategory(c.id);
      notify(`${c.name} deleted.`);
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Could not delete the category.', 'error');
    }
    await reload();
  }

  const roots = categories?.filter((c) => !c.parentId) ?? [];
  const childrenOf = (id: string) => categories?.filter((c) => c.parentId === id) ?? [];

  const row = (c: AdminCategory, nested = false) => (
    <tr key={c.id} aria-label={c.name}>
      <td data-label="Category">
        <div className={`${styles.rowMain} ${nested ? styles.nested : ''}`}>
          <Thumb url={c.imageUrl}>
            <ImageIcon size={16} />
          </Thumb>
          <div className={styles.rowText}>
            <strong>{c.name}</strong>
            <span className={styles.sub}>/{c.slug}</span>
          </div>
        </div>
      </td>
      <td data-label="Albanian name">
        {c.nameSq ? (
          <span lang="sq">{c.nameSq}</span>
        ) : (
          <span className={`${styles.badge} ${styles.badgeLow}`}>Not translated</span>
        )}
      </td>
      <td data-label="Order" className={styles.num}>
        {c.sortOrder}
      </td>
      <td className={styles.menuCell}>
        <RowMenu
          label={`Actions for ${c.name}`}
          items={[
            {
              label: 'Edit names',
              icon: Languages,
              onSelect: () => start({ kind: 'names', category: c }),
            },
            {
              label: c.imageUrl ? 'Change photo' : 'Add photo',
              icon: ImageIcon,
              onSelect: () => start({ kind: 'photo', category: c }),
            },
            ...(staff?.role === 'ADMIN'
              ? [
                  {
                    label: 'Delete',
                    icon: Trash2,
                    danger: true,
                    confirm: { title: `Delete ${c.name}?`, action: 'Yes, delete' },
                    onSelect: () => onDelete(c),
                  },
                ]
              : []),
          ]}
        />
      </td>
    </tr>
  );

  return (
    <>
      <AdminHeader
        title="Categories"
        actions={
          <button type="button" className={styles.primary} onClick={() => start({ kind: 'add' })}>
            <Plus size={16} aria-hidden />
            Add category
          </button>
        }
      />
      <Message>{isError && 'Could not load categories.'}</Message>
      {!categories && !isError && <TableSkeleton columns={3} />}
      {categories && (
        <div className={styles.tableWrap}>
          <table className={`${styles.table} ${styles.stackTable}`}>
            <thead>
              <tr>
                <th>Category</th>
                <th>Albanian name</th>
                <th className={styles.num}>Order</th>
                <th>
                  <span className={styles.visuallyHidden}>Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {roots.map((c) => (
                <Fragment key={c.id}>
                  {row(c)}
                  {childrenOf(c.id).map((child) => row(child, true))}
                </Fragment>
              ))}
            </tbody>
          </table>
          {categories.length === 0 && <p className={styles.muted}>No categories yet.</p>}
        </div>
      )}

      <Dialog
        open={open}
        onClose={close}
        wide={task.kind === 'photo'}
        title={
          task.kind === 'add'
            ? 'New category'
            : task.kind === 'names'
              ? `Edit ${task.category.name}`
              : `Photo for ${task.category.name}`
        }
      >
        {task.kind === 'add' && (
          <AddForm
            roots={roots}
            onCancel={close}
            onAdded={async () => {
              close();
              await reload();
            }}
          />
        )}
        {task.kind === 'names' && (
          <NamesForm
            c={task.category}
            onCancel={close}
            onSave={(names) => save(task.category, names, 'Could not rename the category.')}
          />
        )}
        {task.kind === 'photo' && (
          <PhotoForm
            c={task.category}
            onCancel={close}
            onSave={(imageUrl) => save(task.category, { imageUrl }, 'Could not save the photo.')}
          />
        )}
      </Dialog>
    </>
  );
}

function AddForm(props: {
  roots: AdminCategory[];
  onCancel: () => void;
  onAdded: () => Promise<void>;
}) {
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get('name')).trim();
    setBusy(true);
    try {
      await adminApi.createCategory({
        name,
        nameSq: String(f.get('nameSq') ?? '').trim() || null,
        slug: slugify(name),
        parentId: String(f.get('parentId')) || null,
        sortOrder: Number(f.get('sortOrder') || 0),
      });
      notify(`${name} added.`);
      await props.onAdded();
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === 'CONFLICT'
          ? 'That category already exists.'
          : 'Could not save.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminForm onEdit={() => setError(undefined)} onSubmit={onSubmit}>
      <label className={styles.field}>
        <span>Name (English)</span>
        <input name="name" required maxLength={100} />
      </label>
      <label className={styles.field}>
        <span>Name (Albanian)</span>
        <input name="nameSq" maxLength={100} placeholder="Optional" />
      </label>
      <div className={styles.grid2}>
        <label className={styles.field}>
          <span>Inside</span>
          <Select
            name="parentId"
            defaultValue=""
            options={[
              { value: '', label: 'Top level' },
              ...props.roots.map((c) => ({ value: c.id, label: c.name })),
            ]}
          />
        </label>
        <label className={styles.field}>
          <span>Order (lowest first)</span>
          <input name="sortOrder" type="number" min={0} defaultValue={0} />
        </label>
      </div>
      <FormFooter error={error}>
        <button type="button" className={styles.secondary} onClick={props.onCancel}>
          Cancel
        </button>
        <button type="submit" className={styles.primary} disabled={busy}>
          Add category
        </button>
      </FormFooter>
    </AdminForm>
  );
}

function NamesForm(props: {
  c: AdminCategory;
  onCancel: () => void;
  onSave: (names: { name: string; nameSq: string | null }) => Promise<void>;
}) {
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get('name')).trim();
    const nameSq = String(f.get('nameSq') ?? '').trim() || null;
    if (!name) return;
    if (name === props.c.name && nameSq === props.c.nameSq) return props.onCancel();
    await props.onSave({ name, nameSq });
  }

  return (
    <AdminForm onSubmit={onSubmit}>
      <label className={styles.field}>
        <span>Name (English)</span>
        <input name="name" required maxLength={100} defaultValue={props.c.name} />
      </label>
      <label className={styles.field}>
        <span>Name (Albanian)</span>
        <input
          name="nameSq"
          maxLength={100}
          defaultValue={props.c.nameSq ?? ''}
          placeholder="Uses the English name"
        />
      </label>
      <FormFooter>
        <button type="button" className={styles.secondary} onClick={props.onCancel}>
          Cancel
        </button>
        <button type="submit" className={styles.primary}>
          Save
        </button>
      </FormFooter>
    </AdminForm>
  );
}

function PhotoForm(props: {
  c: AdminCategory;
  onCancel: () => void;
  onSave: (imageUrl: string | null) => Promise<void>;
}) {
  const [photo, setPhoto] = useState(props.c.imageUrl);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void props.onSave(photo);
      }}
    >
      <ImageSlotField
        slot={{ ...IMAGE_SLOTS.categoryTile, label: 'Homepage tile' }}
        value={photo}
        onChange={setPhoto}
      />
      <FormFooter>
        <button type="button" className={styles.secondary} onClick={props.onCancel}>
          Cancel
        </button>
        <button type="submit" className={styles.primary}>
          Save photo
        </button>
      </FormFooter>
    </form>
  );
}
