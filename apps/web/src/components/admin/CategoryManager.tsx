'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, isStaleEdit } from '@/lib/api';
import { adminApi, type AdminCategory } from '@/lib/admin-api';
import { slugify } from '@/lib/admin-forms';
import { useStaff } from './AdminShell';
import styles from './admin.module.css';

export function CategoryManager() {
  const staff = useStaff();
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [error, setError] = useState<string>();

  const reload = () => adminApi.listCategories().then(setCategories);
  useEffect(() => {
    reload().catch(() => setError('Could not load categories.'));
  }, []);

  async function onCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const name = String(f.get('name')).trim();
    try {
      await adminApi.createCategory({
        name,
        slug: slugify(name),
        parentId: String(f.get('parentId')) || null,
        sortOrder: Number(f.get('sortOrder') || 0),
        imageUrl: String(f.get('imageUrl') ?? '').trim() || null,
      });
      form.reset();
      setError(undefined);
      await reload();
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === 'CONFLICT'
          ? 'That category already exists.'
          : 'Could not save.',
      );
    }
  }

  async function onRename(c: AdminCategory) {
    const name = window.prompt('New name', c.name)?.trim();
    if (!name || name === c.name) return;
    try {
      await adminApi.updateCategory(c.id, c.version, { name });
      setError(undefined);
    } catch (err) {
      setError(
        isStaleEdit(err)
          ? 'Someone else changed this category a moment ago. The list now shows their change.'
          : 'Could not rename the category.',
      );
    }
    await reload();
  }

  async function onDelete(c: AdminCategory) {
    await adminApi.deleteCategory(c.id);
    await reload();
  }

  const roots = categories.filter((c) => !c.parentId);
  const childrenOf = (id: string) => categories.filter((c) => c.parentId === id);

  return (
    <>
      <form className={`${styles.card}`} onSubmit={onCreate}>
        <h2>New category</h2>
        <div className={styles.toolbar}>
          <label className={styles.field}>
            <span>Name</span>
            <input name="name" required />
          </label>
          <label className={styles.field}>
            <span>Inside</span>
            <select name="parentId" defaultValue="">
              <option value="">Top level</option>
              {roots.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            <span>Order</span>
            <input name="sortOrder" type="number" min={0} defaultValue={0} style={{ width: 80 }} />
          </label>
          <label className={styles.field}>
            <span>Tile image URL (homepage)</span>
            <input name="imageUrl" placeholder="https://…" />
          </label>
          <button type="submit" className={styles.primary}>
            Add
          </button>
        </div>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
      </form>
      <ul className={styles.card} style={{ listStyle: 'none' }}>
        {roots.map((c) => (
          <li key={c.id}>
            <CategoryRow
              c={c}
              canDelete={staff?.role === 'ADMIN'}
              onRename={onRename}
              onDelete={onDelete}
            />
            <ul style={{ listStyle: 'none', paddingLeft: 'var(--space-6)' }}>
              {childrenOf(c.id).map((child) => (
                <li key={child.id}>
                  <CategoryRow
                    c={child}
                    canDelete={staff?.role === 'ADMIN'}
                    onRename={onRename}
                    onDelete={onDelete}
                  />
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </>
  );
}

function CategoryRow(props: {
  c: AdminCategory;
  canDelete: boolean;
  onRename: (c: AdminCategory) => void;
  onDelete: (c: AdminCategory) => void;
}) {
  return (
    <div
      style={{
        display: 'flex',
        gap: 'var(--space-3)',
        alignItems: 'center',
        padding: 'var(--space-1) 0',
      }}
    >
      <strong>{props.c.name}</strong>
      <span className={styles.muted}>/{props.c.slug}</span>
      <button type="button" className={styles.secondary} onClick={() => props.onRename(props.c)}>
        Rename
      </button>
      {props.canDelete && (
        <button type="button" className={styles.danger} onClick={() => props.onDelete(props.c)}>
          Delete
        </button>
      )}
    </div>
  );
}
